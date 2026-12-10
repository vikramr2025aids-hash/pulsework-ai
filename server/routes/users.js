import { Router } from "express";
import User from "../models/User.js";
import { ApiError } from "../errors.js";
import {
  assertAuthConfigured, clearSessionCookie, createSessionToken, hashPassword, publicUser, requireAuth, requireRole,
  setSessionCookie, verifyPassword,
} from "../auth.js";
import {
  loginSchema, objectIdSchema, registerSchema, updateUserSchema, validateBody,
} from "../validation.js";

const router = Router();

router.post("/register", validateBody(registerSchema), async (req, res) => {
  assertAuthConfigured();
  const { password, ...userFields } = req.validatedBody;
  const user = await User.create({
    ...userFields,
    passwordHash: await hashPassword(password),
    role: "member",
  });
  const token = createSessionToken(user._id);
  setSessionCookie(res, token);
  res.status(201).json({ data: publicUser(user) });
});

router.post("/login", validateBody(loginSchema), async (req, res) => {
  assertAuthConfigured();
  const { email, password } = req.validatedBody;
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  setSessionCookie(res, createSessionToken(user._id));
  res.json({ data: publicUser(user) });
});

router.post("/logout", (req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ data: publicUser(req.user) });
});

router.use(requireAuth, requireRole("admin"));

router.get("/", async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ data: users.map(publicUser) });
});

router.param("id", (req, res, next, id) => {
  const result = objectIdSchema.safeParse(id);
  if (!result.success) return next(new ApiError(400, "INVALID_ID", "The resource ID is invalid."));
  return next();
});

router.get("/:id", async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  res.json({ data: publicUser(user) });
});

router.patch("/:id", validateBody(updateUserSchema), async (req, res) => {
  if (req.validatedBody.role === "member" && req.params.id.toLowerCase() === req.user._id.toString()) {
    throw new ApiError(409, "CANNOT_DEMOTE_SELF", "You cannot demote your own account.");
  }
  if (req.validatedBody.role === "member") {
    const target = await User.findById(req.params.id).select("role");
    if (!target) throw new ApiError(404, "NOT_FOUND", "User not found.");
    if (target.role === "admin" && await User.countDocuments({ role: "admin" }) <= 1) {
      throw new ApiError(409, "LAST_ADMIN", "The last administrator cannot be demoted.");
    }
  }
  const user = await User.findByIdAndUpdate(req.params.id, req.validatedBody, {
    new: true,
    runValidators: true,
  }).lean();
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  res.json({ data: publicUser(user) });
});

router.delete("/:id", async (req, res) => {
  if (req.params.id.toLowerCase() === req.user._id.toString()) {
    throw new ApiError(409, "CANNOT_DELETE_SELF", "You cannot delete your own account.");
  }
  const target = await User.findById(req.params.id).select("role");
  if (!target) throw new ApiError(404, "NOT_FOUND", "User not found.");
  if (target.role === "admin" && await User.countDocuments({ role: "admin" }) <= 1) {
    throw new ApiError(409, "LAST_ADMIN", "The last administrator cannot be deleted.");
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  res.status(204).end();
});

export default router;
