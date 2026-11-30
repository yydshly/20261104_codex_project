import assert from "node:assert/strict";
import http from "node:http";
import { createECDH, randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateRequestDetails } from "web-push";
import { createCalendarPushService } from "../calendar-push-service.mjs";
import { makeReminderCalendar } from "../calendar-reminders.js";

const directory = await mkdtemp(join(tmpdir(), "xingye-reminder-check-"));
const dbFile = join(directory, "reminders.sqlite");
const startsAt = Date.parse("2026-12-14T15:00:00Z");
let now = startsAt - 7_200_000;
let service;
const server = http.createServer((req, res) => service.handle(req, res));
server.listen(0, "127.0.0.1");
await once(server, "listening");
const { port } = server.address();
const origin = "http://127.0.0.1:" + port;
const receiver = createECDH("prime256v1");
const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/local-test-only",
  keys: { auth: randomBytes(16).toString("base64url"), p256dh: receiver.generateKeys("base64url") },
};
const slot = "geminids.2026.beijing.2026-12-14";
const guide = "#calendar/geminids-2026/field?city=beijing&night=2026-12-14&at=" + startsAt;
const schedule = { action: "schedule", slot, endpoint: subscription.endpoint, subscription, startsAt,
  city: "beijing", guide, lead: 30 };
const post = (body) => fetch(origin, { method: "POST", headers: { "Content-Type": "application/json", origin },
  body: JSON.stringify(body) });
let attempts = 0;
const options = { port, dbFile, now: () => now, send: async (target, payload, metadata) => {
  assert.equal(target.endpoint, subscription.endpoint);
  const packet = JSON.parse(payload);
  assert.equal(packet.guide, guide);
  assert.equal(packet.slot, slot);
  const request = generateRequestDetails(target, payload, metadata);
  assert.equal(request.headers["Content-Encoding"], "aes128gcm");
  attempts++;
  if (attempts === 1) throw Object.assign(new Error("temporary gateway failure"), { statusCode: 503 });
} };
try {
  service = createCalendarPushService(options);
  const publicKey = (await (await fetch(origin)).json()).publicKey;
  assert.equal(publicKey.length, 87);
  assert.equal((await post({ ...schedule, guide: "#other" })).status, 400);
  assert.equal((await post({ ...schedule, lead: 1440 })).status, 400);
  assert.equal((await post(schedule)).status, 200);
  assert.equal((await post(schedule)).status, 200);
  const later = startsAt + 3600000;
  const duplicate = await (await post({ ...schedule, startsAt: later, guide: guide.replace(String(startsAt), String(later)) })).json();
  assert.equal(duplicate.startsAt, startsAt);
  assert.equal((await (await post({ ...schedule, action: "cancel" })).json()).active, false);
  assert.equal((await (await post({ ...schedule, action: "status" })).json()).active, false);
  assert.equal((await post(schedule)).status, 200);
  service.close();
  service = createCalendarPushService(options);
  assert.equal((await (await fetch(origin)).json()).publicKey, publicKey);
  assert.equal((await (await post({ ...schedule, action: "status" })).json()).due, startsAt - 1_800_000);
  await service.deliver();
  assert.equal(attempts, 0);
  now = startsAt - 1_800_000;
  await service.deliver();
  assert.equal(attempts, 1);
  now += 121_000;
  await Promise.all([service.deliver(), service.deliver()]);
  assert.equal(attempts, 2);
  await service.deliver();
  assert.equal(attempts, 2);
  assert.equal((await (await post({ ...schedule, action: "status" })).json()).active, false);
  const ics = makeReminderCalendar({ title: "双子座流星雨", city: { name: "北京" }, startsAt, slot,
    guideUrl: origin + "/" + guide, lead: 30, now });
  assert(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  const unfolded = ics.replace(/\r\n /g, "");
  assert(unfolded.includes("TRIGGER:-PT30M"));
  assert(unfolded.includes("URL:" + origin + "/" + guide));
  assert(unfolded.includes("DTSTART:20261214T150000Z"));
  console.log("Reminder checks passed: subscribe, cancel, idempotence, persistence, due delivery, encryption, retry and calendar export.");
} finally {
  server.closeAllConnections();
  server.close();
  service?.close();
  await unlink(dbFile);
  await rmdir(directory);
}
