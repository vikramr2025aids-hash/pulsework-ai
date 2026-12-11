import { z } from "zod";

const dateOnly = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must use YYYY-MM-DD format.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Due date must be a valid calendar date.");

const cloudinaryImageUrl = z.string().url().refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
}, "Attachments must be HTTPS Cloudinary image URLs.");

const taskFields = {
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(240),
  priority: z.enum(["low", "medium", "high"]),
  attachments: z.array(cloudinaryImageUrl).max(5),
  project: z.string().trim().min(1).max(80),
  assignee: z.string().trim().min(1).max(80),
  dueDate: dateOnly,
  completed: z.boolean(),
};

const userFields = {
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  avatarColor: z.enum(["profile", "sam", "morgan", "alex"]),
};

const password = z.string().min(8).max(128);
const registrationFields = {
  name: userFields.name,
  email: userFields.email,
  password,
};

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskFields.description.default(""),
  priority: taskFields.priority.default("medium"),
  attachments: taskFields.attachments.default([]),
  completed: taskFields.completed.default(false),
}).strict();

export const updateTaskSchema = z.object(taskFields).partial().strict()
  .refine((value) => Object.keys(value).length > 0, "At least one task field is required.");

export const summarizeTaskSchema = z.object({
  title: z.string().trim().max(80).default(""),
  description: z.string().trim().max(240).default(""),
}).strict().refine(({ title, description }) => title.length > 0 || description.length > 0);

export const chatMessageSchema = z.object({
  text: z.string().trim().min(1).max(500),
}).strict();

export const registerSchema = z.object({
  ...registrationFields,
  avatarColor: userFields.avatarColor.default("profile"),
}).strict();

export const loginSchema = z.object({
  email: userFields.email,
  password,
}).strict();

export const updateUserSchema = z.object({ ...userFields, role: z.enum(["admin", "member"]) }).partial().strict()
  .refine((value) => Object.keys(value).length > 0, "At least one user field is required.");

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid resource ID.");

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Request body is invalid.",
        details: result.error.issues.map(({ path, message }) => ({ path, message })),
      });
    }

    req.validatedBody = result.data;
    return next();
  };
}
