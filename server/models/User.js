import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true },
  passwordHash: { type: String, required: true, select: false },
  avatarColor: { type: String, default: "profile", enum: ["profile", "sam", "morgan", "alex"] },
  role: { type: String, required: true, enum: ["admin", "member"], default: "member" },
}, { timestamps: true, versionKey: false });

export default mongoose.model("User", userSchema);
