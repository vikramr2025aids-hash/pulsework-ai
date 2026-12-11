import test from "node:test";
import assert from "node:assert/strict";
import {
  clearSessionCookie, createSessionToken, hashPassword, setSessionCookie, verifyPassword, verifySessionToken,
} from "../server/auth.js";

test("password hashes are salted and verify only the matching password", async () => {
  const firstHash = await hashPassword("correct horse battery staple");
  const secondHash = await hashPassword("correct horse battery staple");

  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword("correct horse battery staple", firstHash), true);
  assert.equal(await verifyPassword("incorrect password", firstHash), false);
  assert.equal(await verifyPassword("password", "invalid-hash"), false);
});

test("production session cookies support secure cross-origin deployments", () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    let sessionCookie;
    let clearedCookie;
    setSessionCookie({
      cookie: (name, value, options) => { sessionCookie = { name, value, options }; },
    }, "test-token");
    clearSessionCookie({
      clearCookie: (name, options) => { clearedCookie = { name, options }; },
    });

    for (const cookie of [sessionCookie, clearedCookie]) {
      assert.equal(cookie.name, "pulseworks_session");
      assert.equal(cookie.options.httpOnly, true);
      assert.equal(cookie.options.secure, true);
      assert.equal(cookie.options.sameSite, "none");
      assert.equal(cookie.options.path, "/");
    }
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test("JWT sessions are signed and cookies are HttpOnly", () => {
  const previousSecret = process.env.JWT_SECRET;
  const previousEnvironment = process.env.NODE_ENV;
  process.env.JWT_SECRET = "test-secret-with-at-least-32-characters";
  process.env.NODE_ENV = "test";
  try {
    const token = createSessionToken("user-id");
    assert.equal(verifySessionToken(token), "user-id");
    const signatureStart = token.lastIndexOf(".") + 1;
    const signature = token.slice(signatureStart);
    const tamperedSignature = `${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`;
    const tamperedToken = `${token.slice(0, signatureStart)}${tamperedSignature}`;
    assert.throws(() => verifySessionToken(tamperedToken), { code: "UNAUTHENTICATED" });

    let cookie;
    setSessionCookie({ cookie: (name, value, options) => { cookie = { name, value, options }; } }, token);
    assert.equal(cookie.name, "pulseworks_session");
    assert.equal(cookie.options.httpOnly, true);
    assert.equal(cookie.options.sameSite, "lax");
    assert.equal(cookie.options.path, "/");
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});
