import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema({
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  authorName: { type: String, required: true, trim: true, maxlength: 80 },
  authorColor: { type: String, default: "profile", enum: ["profile", "sam", "morgan", "alex"] },
  text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
}, { timestamps: true, versionKey: false });

chatMessageSchema.index({ createdAt: -1 });

export default mongoose.model("ChatMessage", chatMessageSchema);
