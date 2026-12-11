import cors from "cors";
import express from "express";
import helmet from "helmet";
import aiRouter from "./routes/ai.js";
import tasksRouter from "./routes/tasks.js";
import usersRouter from "./routes/users.js";
import { allowedOrigins } from "./cors.js";
import { ApiError, errorHandler, notFoundHandler } from "./errors.js";

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin:true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
  credentials: true,
}));
app.use(express.json({ limit: "10kb" }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});
app.use("/api/ai", aiRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/users", usersRouter);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
