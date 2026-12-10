import mongoose from "mongoose";

const activitySchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  actorName: { type: String, required: true, trim: true, maxlength: 80 },
  actorColor: { type: String, default: "profile", enum: ["profile", "sam", "morgan", "alex"] },
  type: {
    type: String,
    required: true,
    enum: ["task_created", "task_updated", "task_completed", "task_reopened", "task_deleted"],
  },
  message: { type: String, required: true, trim: true, maxlength: 200 },
  targetId: { type: String, default: "" },
}, { timestamps: true, versionKey: false });

activitySchema.index({ createdAt: -1 });

export default mongoose.model("Activity", activitySchema);
