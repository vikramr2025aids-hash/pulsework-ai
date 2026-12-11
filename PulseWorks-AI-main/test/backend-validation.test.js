import test from "node:test";
import assert from "node:assert/strict";
import {
  createTaskSchema,
  chatMessageSchema,
  registerSchema,
  summarizeTaskSchema,
  updateTaskSchema,
  updateUserSchema,
} from "../server/validation.js";

test("chat messages are trimmed, bounded, and reject unsupported fields", () => {
  assert.deepEqual(chatMessageSchema.parse({ text: "  Ship it  " }), { text: "Ship it" });
  assert.equal(chatMessageSchema.safeParse({ text: "   " }).success, false);
  assert.equal(chatMessageSchema.safeParse({ text: "x".repeat(501) }).success, false);
  assert.equal(chatMessageSchema.safeParse({ text: "Hello", authorId: "forged" }).success, false);
});

test("task creation trims allowed fields and applies safe defaults", () => {
  const result = createTaskSchema.parse({
    title: "  Ship dashboard  ",
    project: " Website ",
    assignee: "Jordan Davis",
    dueDate: "2026-12-10",
  });

  assert.equal(result.title, "Ship dashboard");
  assert.equal(result.project, "Website");
  assert.equal(result.description, "");
  assert.equal(result.priority, "medium");
  assert.deepEqual(result.attachments, []);
  assert.equal(result.completed, false);
});

test("task attachment URLs must be secure Cloudinary image URLs", () => {
  const task = {
    title: "Ship dashboard",
    project: "Website",
    assignee: "Jordan Davis",
    dueDate: "2026-12-10",
    attachments: ["https://res.cloudinary.com/demo/image/upload/sample.jpg"],
  };
  assert.equal(createTaskSchema.safeParse(task).success, true);
  assert.equal(createTaskSchema.safeParse({
    ...task,
    attachments: ["http://res.cloudinary.com/demo/image/upload/sample.jpg"],
  }).success, false);
  assert.equal(createTaskSchema.safeParse({
    ...task,
    attachments: ["https://example.com/image.jpg"],
  }).success, false);
});

test("task schemas reject operator keys, unknown fields, and invalid dates", () => {
  assert.equal(createTaskSchema.safeParse({
    title: "Ship dashboard",
    project: "Website",
    assignee: "Jordan Davis",
    dueDate: "2026-12-10",
    "$where": "true",
  }).success, false);
  assert.equal(createTaskSchema.safeParse({
    title: "Ship dashboard",
    project: "Website",
    assignee: "Jordan Davis",
    dueDate: "2026-02-30",
  }).success, false);
  assert.equal(updateTaskSchema.safeParse({}).success, false);
});

test("task summary schema accepts task context and rejects empty or unsupported input", () => {
  assert.deepEqual(summarizeTaskSchema.parse({
    title: "  Ship dashboard  ",
    description: "  Confirm final review  ",
  }), {
    title: "Ship dashboard",
    description: "Confirm final review",
  });
  assert.equal(summarizeTaskSchema.safeParse({ title: "", description: " " }).success, false);
  assert.equal(summarizeTaskSchema.safeParse({ title: "Ship dashboard", extra: true }).success, false);
});

test("registration normalizes email, applies safe defaults, and cannot choose a role", () => {
  const result = registerSchema.parse({
    name: "Jordan Davis",
    email: "  JORDAN@example.com ",
    password: "correct horse battery staple",
  });
  assert.equal(result.email, "jordan@example.com");
  assert.equal(result.avatarColor, "profile");
  assert.equal(registerSchema.safeParse({
    name: "Jordan Davis",
    email: "jordan@example.com",
    password: "correct horse battery staple",
    role: "admin",
  }).success, false);
  assert.equal(registerSchema.safeParse({
    name: "Jordan Davis",
    email: "jordan@example.com",
    password: "short",
  }).success, false);
  assert.equal(updateUserSchema.safeParse({ isAdmin: true }).success, false);
  assert.equal(updateUserSchema.safeParse({ role: "admin" }).success, true);
});
