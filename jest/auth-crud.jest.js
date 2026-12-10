import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import request from "supertest";

const users = new Map();
const tasks = new Map();
let nextId = 1;

function query(value) {
  const result = {
    select: jest.fn(() => result),
    sort: jest.fn(() => result),
    limit: jest.fn(() => result),
    lean: jest.fn(async () => value()),
    then: (resolve, reject) => Promise.resolve(value()).then(resolve, reject),
  };
  return result;
}

function createId() {
  const id = nextId.toString(16).padStart(24, "0");
  nextId += 1;
  return id;
}

const userModel = {
  create: jest.fn(async (fields) => {
    const user = { ...fields, _id: createId(), createdAt: new Date() };
    users.set(user._id, user);
    return user;
  }),
  findOne: jest.fn(({ email }) => query(
    () => [...users.values()].find((user) => user.email === email) ?? null,
  )),
  findById: jest.fn((id) => query(() => users.get(String(id)) ?? null)),
  find: jest.fn(() => query(() => [...users.values()])),
  findByIdAndUpdate: jest.fn((id, fields) => query(() => {
    const user = users.get(String(id));
    if (!user) return null;
    Object.assign(user, fields);
    return { ...user };
  })),
  findByIdAndDelete: jest.fn(async (id) => {
    const user = users.get(String(id)) ?? null;
    users.delete(String(id));
    return user;
  }),
  countDocuments: jest.fn(async ({ role }) => (
    [...users.values()].filter((user) => user.role === role).length
  )),
};

const taskModel = {
  create: jest.fn(async (fields) => {
    const task = { ...fields, _id: createId(), createdAt: new Date() };
    tasks.set(task._id, task);
    return task;
  }),
  find: jest.fn(() => query(() => [...tasks.values()])),
  findById: jest.fn((id) => query(() => tasks.get(String(id)) ?? null)),
  findByIdAndUpdate: jest.fn((id, fields) => query(() => {
    const task = tasks.get(String(id));
    if (!task) return null;
    Object.assign(task, fields);
    return { ...task };
  })),
  findByIdAndDelete: jest.fn(async (id) => {
    const task = tasks.get(String(id)) ?? null;
    tasks.delete(String(id));
    return task;
  }),
};

const activityModel = {
  create: jest.fn(async (fields) => ({
    ...fields,
    _id: createId(),
    toObject() {
      return { ...this };
    },
  })),
};

jest.unstable_mockModule("../server/models/User.js", () => ({ default: userModel }));
jest.unstable_mockModule("../server/models/Task.js", () => ({ default: taskModel }));
jest.unstable_mockModule("../server/models/Activity.js", () => ({ default: activityModel }));

const { default: app } = await import("../server/app.js");
const validUser = {
  name: "Jordan Davis",
  email: "jordan@example.com",
  password: "correct horse battery staple",
};
const validTask = {
  title: "Ship dashboard",
  project: "Website",
  assignee: "Jordan Davis",
  dueDate: "2026-12-10",
};

async function register(overrides = {}) {
  const response = await request(app).post("/api/users/register").send({
    ...validUser,
    ...overrides,
  });
  const sessionCookie = response.headers["set-cookie"]?.[0]?.split(";")[0];
  return { response, sessionCookie };
}

beforeEach(() => {
  users.clear();
  tasks.clear();
  nextId = 1;
  jest.clearAllMocks();
  process.env.JWT_SECRET = "jest-test-secret-with-at-least-32-characters";
});

describe("authentication routes", () => {
  test("registers as a member, authenticates /me, and clears the session on logout", async () => {
    const { response: registered, sessionCookie } = await register({
      email: "  JORDAN@example.com ",
    });

    expect(registered.status).toBe(201);
    expect(registered.body.data).toMatchObject({
      name: validUser.name,
      email: "jordan@example.com",
      role: "member",
    });
    expect(registered.body.data.passwordHash).toBeUndefined();
    expect(registered.headers["set-cookie"][0]).toMatch(/HttpOnly/i);
    expect(registered.headers["set-cookie"][0]).toMatch(/SameSite=Lax/i);
    expect(sessionCookie).toMatch(/^pulseworks_session=/);

    const currentUser = await request(app).get("/api/users/me").set("Cookie", sessionCookie);
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data._id).toBe(registered.body.data._id);

    const login = await request(app).post("/api/users/login").send({
      email: validUser.email,
      password: validUser.password,
    });
    expect(login.status).toBe(200);
    expect(login.headers["set-cookie"][0]).toMatch(/^pulseworks_session=/);

    const invalidLogin = await request(app).post("/api/users/login").send({
      email: validUser.email,
      password: "incorrect password",
    });
    expect(invalidLogin.status).toBe(401);
    expect(invalidLogin.body.error.code).toBe("INVALID_CREDENTIALS");

    const logout = await request(app).post("/api/users/logout");
    expect(logout.status).toBe(204);
    expect(logout.headers["set-cookie"][0]).toMatch(/^pulseworks_session=;/);
  });

  test("rejects privilege escalation, malformed registration, and unauthenticated access", async () => {
    const privilegedRegistration = await request(app).post("/api/users/register").send({
      ...validUser,
      role: "admin",
    });
    expect(privilegedRegistration.status).toBe(400);
    expect(privilegedRegistration.body.error.code).toBe("VALIDATION_ERROR");

    const malformedRegistration = await request(app).post("/api/users/register").send({
      ...validUser,
      email: "not-an-email",
    });
    expect(malformedRegistration.status).toBe(400);

    const currentUser = await request(app).get("/api/users/me");
    expect(currentUser.status).toBe(401);
    expect(currentUser.body.error.code).toBe("UNAUTHENTICATED");

    const taskList = await request(app).get("/api/tasks");
    expect(taskList.status).toBe(401);
  });
});

describe("task CRUD routes", () => {
  test("creates, reads, updates, and deletes a task for an authenticated member", async () => {
    const { response: registered, sessionCookie } = await register();

    const emptyList = await request(app).get("/api/tasks").set("Cookie", sessionCookie);
    expect(emptyList.status).toBe(200);
    expect(emptyList.body.data).toEqual([]);

    const created = await request(app).post("/api/tasks")
      .set("Cookie", sessionCookie)
      .send(validTask);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      title: validTask.title,
      priority: "medium",
      completed: false,
    });
    expect(activityModel.create).toHaveBeenCalledWith(expect.objectContaining({
      actorId: registered.body.data._id,
      type: "task_created",
    }));

    const taskId = created.body.data._id;
    const read = await request(app).get(`/api/tasks/${taskId}`).set("Cookie", sessionCookie);
    expect(read.status).toBe(200);
    expect(read.body.data._id).toBe(taskId);

    const updated = await request(app).patch(`/api/tasks/${taskId}`)
      .set("Cookie", sessionCookie)
      .send({ completed: true });
    expect(updated.status).toBe(200);
    expect(updated.body.data.completed).toBe(true);
    expect(activityModel.create).toHaveBeenLastCalledWith(expect.objectContaining({
      type: "task_completed",
    }));

    const deleted = await request(app).delete(`/api/tasks/${taskId}`).set("Cookie", sessionCookie);
    expect(deleted.status).toBe(204);

    const missingTask = await request(app).get(`/api/tasks/${taskId}`).set("Cookie", sessionCookie);
    expect(missingTask.status).toBe(404);
    expect(missingTask.body.error.code).toBe("NOT_FOUND");
  });

  test("validates task input and resource IDs", async () => {
    const { sessionCookie } = await register();

    const invalidTask = await request(app).post("/api/tasks")
      .set("Cookie", sessionCookie)
      .send({ ...validTask, title: "x", unexpected: true });
    expect(invalidTask.status).toBe(400);
    expect(invalidTask.body.error.code).toBe("VALIDATION_ERROR");

    const invalidId = await request(app).get("/api/tasks/not-an-id").set("Cookie", sessionCookie);
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.error.code).toBe("INVALID_ID");
  });
});

describe("admin user CRUD routes", () => {
  test("restricts user management to admins and supports listing, editing, and deleting users", async () => {
    const { response: memberRegistration, sessionCookie: memberCookie } = await register();
    const memberId = memberRegistration.body.data._id;

    const forbiddenList = await request(app).get("/api/users").set("Cookie", memberCookie);
    expect(forbiddenList.status).toBe(403);
    expect(forbiddenList.body.error.code).toBe("FORBIDDEN");

    users.get(memberId).role = "admin";
    const adminLogin = await request(app).post("/api/users/login").send({
      email: validUser.email,
      password: validUser.password,
    });
    expect(adminLogin.status).toBe(200);
    const adminCookie = adminLogin.headers["set-cookie"][0].split(";")[0];

    const { response: targetRegistration } = await register({
      name: "Casey Morgan",
      email: "casey@example.com",
    });
    const targetId = targetRegistration.body.data._id;

    const listed = await request(app).get("/api/users").set("Cookie", adminCookie);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(2);
    expect(listed.body.data.every((user) => user.passwordHash === undefined)).toBe(true);

    const read = await request(app).get(`/api/users/${targetId}`).set("Cookie", adminCookie);
    expect(read.status).toBe(200);
    expect(read.body.data.email).toBe("casey@example.com");

    const updated = await request(app).patch(`/api/users/${targetId}`)
      .set("Cookie", adminCookie)
      .send({ name: "Casey Taylor" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Casey Taylor");

    const selfDelete = await request(app).delete(`/api/users/${memberId}`).set("Cookie", adminCookie);
    expect(selfDelete.status).toBe(409);
    expect(selfDelete.body.error.code).toBe("CANNOT_DELETE_SELF");

    const deleted = await request(app).delete(`/api/users/${targetId}`).set("Cookie", adminCookie);
    expect(deleted.status).toBe(204);

    const missingUser = await request(app).get(`/api/users/${targetId}`).set("Cookie", adminCookie);
    expect(missingUser.status).toBe(404);
  });
});
