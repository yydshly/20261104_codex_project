import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, realpath } from "node:fs/promises";
import { createRoomLightBridge } from "./room-light-bridge.mjs";
const root = await realpath(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT || 4377);
const roomLightRequest = createRoomLightBridge(port);
let reminders;
try {
  const { createCalendarPushService } = await import("./calendar-push-service.mjs");
  reminders = createCalendarPushService({ port });
} catch {
  console.warn("后台推送未启动，天象提醒可通过系统日历保存。");
}
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".md": "text/plain",
  ".txt": "text/plain",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
};
const server = http.createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (name === "/api/room-lights") return await roomLightRequest(req, res);
    if (name === "/api/calendar-reminders") {
      if (reminders) return await reminders.handle(req, res);
      return res.writeHead(503, { "Cache-Control": "no-store" }).end();
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    const file = await realpath(
      path.resolve(root, "." + (name === "/" ? "/index.html" : name)),
    );
    const rel = path.relative(root, file),
      type = types[path.extname(file)];
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || !type) {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, {
      "Content-Type":
        type + (type.startsWith("text/") ? "; charset=utf-8" : ""),
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404).end();
  }
});
server.on("error", (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
server.on("close", () => reminders?.close());
server.listen(port, "127.0.0.1", () =>
  console.log("星野手记 http://127.0.0.1:" + port + "/"),
);
