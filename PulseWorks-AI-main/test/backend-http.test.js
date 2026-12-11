import test from "node:test";
import assert from "node:assert/strict";
import app from "../server/app.js";

test("API applies security headers, serves health, and enforces CORS", async (context) => {
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const healthResponse = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "http://localhost:5173" },
  });
  assert.equal(healthResponse.status, 200);
  assert.equal(healthResponse.headers.get("x-content-type-options"), "nosniff");
  assert.equal(healthResponse.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.deepEqual(await healthResponse.json(), { status: "ok" });

  const unauthenticatedSummary = await fetch(`${baseUrl}/api/ai/summarize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Summarize this task" }),
  });
  assert.equal(unauthenticatedSummary.status, 401);
  assert.equal((await unauthenticatedSummary.json()).error.code, "UNAUTHENTICATED");

  const deniedResponse = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "https://not-allowed.example" },
  });
  assert.equal(deniedResponse.status, 403);
  assert.equal(deniedResponse.headers.get("access-control-allow-origin"), null);
  assert.deepEqual(await deniedResponse.json(), {
    error: { code: "ORIGIN_NOT_ALLOWED", message: "This origin is not allowed." },
  });

  const invalidBodyResponse = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "x", project: "Website", assignee: "Jordan", dueDate: "2026-12-10" }),
  });
  assert.equal(invalidBodyResponse.status, 401);
  assert.equal((await invalidBodyResponse.json()).error.code, "UNAUTHENTICATED");

  const invalidRegistration = await fetch(`${baseUrl}/api/users/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Jordan Davis",
      email: "jordan@example.com",
      password: "correct horse battery staple",
      role: "admin",
    }),
  });
  assert.equal(invalidRegistration.status, 400);
  assert.equal((await invalidRegistration.json()).error.code, "VALIDATION_ERROR");
});

test("task image uploads enforce file type and the 5 MB limit", async (context) => {
  const cloudinaryKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
  const previousValues = cloudinaryKeys.map((key) => process.env[key]);
  cloudinaryKeys.forEach((key) => { delete process.env[key]; });

  const server = app.listen(0);
  context.after(() => {
    cloudinaryKeys.forEach((key, index) => {
      if (previousValues[index] === undefined) delete process.env[key];
      else process.env[key] = previousValues[index];
    });
    return new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/tasks/attachments`;

  const invalidType = new FormData();
  invalidType.append("attachments", new Blob(["not an image"], { type: "text/plain" }), "notes.txt");
  const invalidTypeResponse = await fetch(baseUrl, { method: "POST", body: invalidType });
  assert.equal(invalidTypeResponse.status, 401);
  assert.equal((await invalidTypeResponse.json()).error.code, "UNAUTHENTICATED");

  const oversized = new FormData();
  oversized.append("attachments", new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }), "large.png");
  const oversizedResponse = await fetch(baseUrl, { method: "POST", body: oversized });
  assert.equal(oversizedResponse.status, 401);
  assert.equal((await oversizedResponse.json()).error.code, "UNAUTHENTICATED");

  const unconfiguredUpload = new FormData();
  unconfiguredUpload.append("attachments", new Blob(["image"], { type: "image/png" }), "image.png");
  const unconfiguredResponse = await fetch(baseUrl, { method: "POST", body: unconfiguredUpload });
  assert.equal(unconfiguredResponse.status, 401);
  assert.equal((await unconfiguredResponse.json()).error.code, "UNAUTHENTICATED");
});
