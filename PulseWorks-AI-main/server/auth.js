import { promisify } from "node:util";
import {
  createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual,
} from "node:crypto";
import User from "./models/User.js";
import { ApiError } from "./errors.js";

const scrypt = promisify(scryptCallback);
const tokenLifetimeSeconds = 7 * 24 * 60 * 60;
const cookieName = "pulseworks_session";

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${Buffer.from(hash).toString("hex")}`;
}

export async function verifyPassword(password, passwordHash) {
  const [algorithm, saltHex, hashHex] = passwordHash.split("$");
  if (algorithm !== "scrypt" || !/^[a-f\d]{32}$/i.test(saltHex) || !/^[a-f\d]{128}$/i.test(hashHex)) {
    return false;
  }
  const expected = Buffer.from(hashHex, "hex");
  const actual = Buffer.from(await scrypt(password, Buffer.from(saltHex, "hex"), expected.length));
  return timingSafeEqual(actual, expected);
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiError(503, "AUTH_NOT_CONFIGURED", "Authentication is not configured.");
  }
  return secret;
}

export function assertAuthConfigured() {
  getJwtSecret();
}

export function createSessionToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub: userId.toString(),
    iat: now,
    exp: now + tokenLifetimeSeconds,
  })).toString("base64url");
  const unsignedToken = `${header}.${payload}`;
  const signature = createHmac("sha256", getJwtSecret()).update(unsignedToken).digest("base64url");
  return `${unsignedToken}.${signature}`;
}

export function verifySessionToken(token) {
  const secret = getJwtSecret();
  const parts = token.split(".");
  if (parts.length !== 3) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");

  const [headerPart, payloadPart, signaturePart] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  const expected = createHmac("sha256", secret).update(`${headerPart}.${payloadPart}`).digest();
  let actual;
  try {
    actual = Buffer.from(signaturePart, "base64url");
  } catch {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (
    header.alg !== "HS256"
    || actual.length !== expected.length
    || !timingSafeEqual(actual, expected)
    || typeof payload.sub !== "string"
    || !Number.isInteger(payload.exp)
    || payload.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  return payload.sub;
}

export function setSessionCookie(res, token) {
  res.cookie(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: tokenLifetimeSeconds * 1000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(cookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });
}

export function getSessionToken(request) {
  const cookie = request.headers.cookie?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  if (!cookie) return null;
  try {
    return decodeURIComponent(cookie.slice(cookieName.length + 1));
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  const token = getSessionToken(req);
  if (!token) return next(new ApiError(401, "UNAUTHENTICATED", "Sign in to continue."));

  let userId;
  try {
    userId = verifySessionToken(token);
  } catch (error) {
    return next(error);
  }

  const user = await User.findById(userId).select("_id name email avatarColor role").lean();
  if (!user) return next(new ApiError(401, "UNAUTHENTICATED", "Sign in to continue."));
  req.user = user;
  return next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return next(new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action."));
    }
    return next();
  };
}

export function publicUser(user) {
  const { _id, name, email, avatarColor, role } = user;
  return { _id, name, email, avatarColor, role };
}
