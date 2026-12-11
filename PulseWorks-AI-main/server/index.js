import dotenv from "dotenv";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });

const [{ default: app }, { createRealtimeServer }] = await Promise.all([
  import("./app.js"),
  import("./realtime.js"),
]);

const port = Number(process.env.PORT ?? 3000);
const mongoUri = process.env.MONGO_URI;

if (!mongoUri) {
  throw new Error("MONGO_URI must be configured before starting the API.");
}

try {
  await mongoose.connect(mongoUri);
  const server = createServer(app);
  createRealtimeServer(server);
  server.listen(port, () => {
    console.log(`PulseWorks API listening on port ${port}`);
  });
} catch (error) {
  console.error("Unable to start the PulseWorks API:", error);
  process.exitCode = 1;
}
