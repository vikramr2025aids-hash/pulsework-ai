import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { io as createSocketClient } from "socket.io-client";
import app from "../server/app.js";
import { createRealtimeServer } from "../server/realtime.js";

test("Socket.IO rejects connections without an authenticated session", async (context) => {
  const httpServer = createServer(app);
  const realtimeServer = createRealtimeServer(httpServer);
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const socket = createSocketClient(`http://127.0.0.1:${httpServer.address().port}`, {
    reconnection: false,
    timeout: 3000,
  });

  context.after(() => new Promise((resolve) => {
    socket.disconnect();
    realtimeServer.close(resolve);
  }));

  const connectionError = await new Promise((resolve, reject) => {
    socket.once("connect_error", resolve);
    socket.once("connect", () => reject(new Error("Unauthenticated socket unexpectedly connected.")));
  });
  assert.equal(connectionError.message, "Authentication required.");
});
