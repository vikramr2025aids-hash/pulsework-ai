import test from "node:test";
import assert from "node:assert/strict";
import { summarizeWithProvider } from "../server/routes/ai.js";
import { createUserRateLimiter } from "../server/rateLimit.js";

test("summary requests are limited per user and reset after the window", () => {
  let currentTime = 1000;
  const limiter = createUserRateLimiter({ limit: 2, windowMs: 60_000, now: () => currentTime });
  const calls = [];
  const request = (userId) => {
    let error;
    let retryAfter;
    limiter(
      { user: { _id: userId } },
      { set: (name, value) => { if (name === "Retry-After") retryAfter = value; } },
      (nextError) => { error = nextError; },
    );
    calls.push({ error, retryAfter });
  };

  request("user-a");
  request("user-a");
  request("user-b");
  request("user-a");
  assert.equal(calls[0].error, undefined);
  assert.equal(calls[1].error, undefined);
  assert.equal(calls[2].error, undefined);
  assert.equal(calls[3].error.code, "RATE_LIMITED");
  assert.equal(calls[3].retryAfter, "60");

  currentTime += 60_000;
  request("user-a");
  assert.equal(calls[4].error, undefined);
});

test("AI provider proxy returns validated summaries without exposing provider failures", async () => {
  const previousApiKey = process.env.OPENAI_API_KEY;
  const previousModel = process.env.OPENAI_MODEL;
  const previousFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = "test-api-key";
  process.env.OPENAI_MODEL = "test-model";
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Review and ship the dashboard." } }] }),
    };
  };

  try {
    const summary = await summarizeWithProvider({ title: "Ship dashboard", description: "Finish final review." });
    assert.equal(summary, "Review and ship the dashboard.");
    assert.equal(requestUrl, "https://api.openai.com/v1/chat/completions");
    assert.equal(requestOptions.headers.Authorization, "Bearer test-api-key");
    assert.equal(JSON.parse(requestOptions.body).model, "test-model");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousApiKey;
    if (previousModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = previousModel;
  }
});

test("AI provider proxy rejects malformed and overlong summaries", async (context) => {
  const previousApiKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = "test-api-key";
  context.after(() => {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousApiKey;
  });

  for (const content of [42, "x".repeat(241)]) {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    });
    await assert.rejects(
      summarizeWithProvider({ title: "Ship dashboard", description: "" }),
      { code: "AI_PROVIDER_ERROR" },
    );
  }
});
