import { Server } from "socket.io";
import Activity from "./models/Activity.js";
import ChatMessage from "./models/ChatMessage.js";
import User from "./models/User.js";
import { allowedOrigins } from "./cors.js";
import { getSessionToken, verifySessionToken } from "./auth.js";
import { chatMessageSchema } from "./validation.js";

const workspaceRoom = "workspace";
let realtimeServer;

export function createRealtimeServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error("This origin is not allowed."));
      },
      credentials: true,
    },
    allowRequest(request, callback) {
      const origin = request.headers.origin;
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback("ORIGIN_NOT_ALLOWED", false);
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = getSessionToken({ headers: { cookie: socket.handshake.headers.cookie } });
      if (!token) throw new Error("Missing session.");
      const userId = verifySessionToken(token);
      const user = await User.findById(userId).select("_id name email avatarColor role").lean();
      if (!user) throw new Error("Unknown account.");
      socket.data.user = user;
      return next();
    } catch (error) {
      if (error.message !== "Missing session." && error.message !== "Unknown account.") {
        console.error("Socket authentication failed:", error);
      }
      return next(new Error("Authentication required."));
    }
  });

  io.on("connection", (socket) => {
    socket.join(workspaceRoom);
    const user = socket.data.user;

    Promise.all([
      Activity.find().sort({ createdAt: -1 }).limit(30).lean(),
      ChatMessage.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]).then(([activity, messages]) => {
      if (socket.connected) {
        socket.emit("workspace:initial", {
          activity,
          messages: messages.reverse(),
        });
      }
    }).catch((error) => {
      console.error("Unable to load workspace activity:", error);
      socket.emit("workspace:error", { message: "Workspace activity could not be loaded." });
    });

    socket.on("chat:send", async (payload, acknowledge) => {
      const result = chatMessageSchema.safeParse(payload);
      if (!result.success) {
        if (typeof acknowledge === "function") {
          acknowledge({ ok: false, message: "Messages must contain 1–500 characters." });
        }
        return;
      }

      try {
        const message = await ChatMessage.create({
          authorId: user._id,
          authorName: user.name,
          authorColor: user.avatarColor,
          text: result.data.text,
        });
        const savedMessage = message.toObject();
        io.to(workspaceRoom).emit("chat:new", savedMessage);
        if (typeof acknowledge === "function") acknowledge({ ok: true, data: savedMessage });
      } catch (error) {
        console.error("Unable to save workspace chat message:", error);
        if (typeof acknowledge === "function") {
          acknowledge({ ok: false, message: "Your message could not be sent. Please try again." });
        }
      }
    });
  });

  realtimeServer = io;
  return io;
}

export async function publishActivity({ actor, type, message, targetId = "" }) {
  const activity = await Activity.create({
    actorId: actor._id,
    actorName: actor.name,
    actorColor: actor.avatarColor,
    type,
    message,
    targetId,
  });
  const savedActivity = activity.toObject();
  realtimeServer?.to(workspaceRoom).emit("activity:new", savedActivity);
  return savedActivity;
}
