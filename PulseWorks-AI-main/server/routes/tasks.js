import { Router } from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import Task from "../models/Task.js";
import { ApiError } from "../errors.js";
import { requireAuth } from "../auth.js";
import { createTaskSchema, objectIdSchema, updateTaskSchema, validateBody } from "../validation.js";
import { publishActivity } from "../realtime.js";

const router = Router();
router.use(requireAuth);
const maxAttachmentSize = 5 * 1024 * 1024;
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const attachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxAttachmentSize, files: 5, fields: 0, parts: 5 },
  fileFilter(req, file, callback) {
    if (!allowedImageTypes.has(file.mimetype)) {
      return callback(new ApiError(400, "INVALID_FILE_TYPE", "Attachments must be JPEG, PNG, WebP, GIF, or AVIF images."));
    }
    return callback(null, true);
  },
});

function parseAttachments(req, res, next) {
  attachmentUpload.array("attachments", 5)(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      return next(new ApiError(
        tooLarge ? 413 : 400,
        tooLarge ? "FILE_TOO_LARGE" : "INVALID_UPLOAD",
        tooLarge ? "Each image must be 5 MB or smaller." : "The attachment upload is invalid.",
      ));
    }
    if (error) return next(error);
    return next();
  });
}

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      resource_type: "image",
      folder: "pulseworks/tasks",
      secure: true,
      allowed_formats: ["jpg", "jpeg", "png", "webp", "gif", "avif"],
    }, (error, result) => {
      if (error) return reject(new ApiError(502, "CLOUDINARY_UPLOAD_FAILED", "An image could not be uploaded."));
      if (!result?.secure_url) return reject(new ApiError(502, "CLOUDINARY_UPLOAD_FAILED", "Cloudinary did not return a secure image URL."));
      let url;
      try {
        url = new URL(result.secure_url);
      } catch {
        return reject(new ApiError(502, "CLOUDINARY_UPLOAD_FAILED", "Cloudinary did not return a secure image URL."));
      }
      if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") {
        return reject(new ApiError(502, "CLOUDINARY_UPLOAD_FAILED", "Cloudinary did not return a secure image URL."));
      }
      return resolve(result.secure_url);
    });
    stream.end(file.buffer);
  });
}

router.get("/", async (req, res) => {
  const tasks = await Task.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ data: tasks });
});

router.post("/", validateBody(createTaskSchema), async (req, res) => {
  const task = await Task.create(req.validatedBody);
  await publishActivity({
    actor: req.user,
    type: "task_created",
    message: `created task “${task.title}”`,
    targetId: task._id.toString(),
  });
  res.status(201).json({ data: task });
});

router.post("/attachments", parseAttachments, async (req, res) => {
  if (!req.files?.length) {
    throw new ApiError(400, "MISSING_ATTACHMENTS", "Select at least one image to upload.");
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new ApiError(503, "UPLOAD_NOT_CONFIGURED", "Image uploads are not configured.");
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });

  const urls = await Promise.all(req.files.map(uploadToCloudinary));
  res.status(201).json({ data: urls });
});

router.param("id", (req, res, next, id) => {
  const result = objectIdSchema.safeParse(id);
  if (!result.success) return next(new ApiError(400, "INVALID_ID", "The resource ID is invalid."));
  return next();
});

router.get("/:id", async (req, res) => {
  const task = await Task.findById(req.params.id).lean();
  if (!task) throw new ApiError(404, "NOT_FOUND", "Task not found.");
  res.json({ data: task });
});

router.patch("/:id", validateBody(updateTaskSchema), async (req, res) => {
  const task = await Task.findByIdAndUpdate(req.params.id, req.validatedBody, {
    new: true,
    runValidators: true,
  }).lean();
  if (!task) throw new ApiError(404, "NOT_FOUND", "Task not found.");
  const type = Object.hasOwn(req.validatedBody, "completed")
    ? req.validatedBody.completed ? "task_completed" : "task_reopened"
    : "task_updated";
  const action = type === "task_completed" ? "completed" : type === "task_reopened" ? "reopened" : "updated";
  await publishActivity({
    actor: req.user,
    type,
    message: `${action} task “${task.title}”`,
    targetId: task._id.toString(),
  });
  res.json({ data: task });
});

router.delete("/:id", async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) throw new ApiError(404, "NOT_FOUND", "Task not found.");
  await publishActivity({
    actor: req.user,
    type: "task_deleted",
    message: `deleted task “${task.title}”`,
    targetId: task._id.toString(),
  });
  res.status(204).end();
});

export default router;
