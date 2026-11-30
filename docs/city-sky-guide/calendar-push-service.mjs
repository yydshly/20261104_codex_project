import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { cities } from "./data/cities.js";

const minute = 60_000;
const day = 24 * 60 * minute;
const cityNames = new Map([...cities.map((city) => [city.id, city.name]), ["device", "你所在的位置"]]);

function validEndpoint(raw) {
  if (typeof raw !== "string" || raw.length > 2500) return false;
  try {
    const url = new URL(raw);
    const host = url.hostname;
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
      (host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" ||
        host.endsWith(".push.services.mozilla.com") || host.endsWith(".push.apple.com") ||
        host.endsWith(".notify.windows.com"));
  } catch { return false; }
}

function subscriptionRecord(subscription) {
  const { endpoint, keys } = subscription || {};
  if (!validEndpoint(endpoint) || !/^[A-Za-z0-9_-]{87}$/.test(keys?.p256dh) ||
      !/^[A-Za-z0-9_-]{22}$/.test(keys?.auth)) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

function safeGuide(hash, city) {
  if (typeof hash !== "string" || hash.length > 650 ||
      !/^#calendar\/geminids-\d{4}\/field\?/.test(hash) || /[\s<>"'\\]/.test(hash)) return false;
  const params = new URLSearchParams(hash.slice(hash.indexOf("?") + 1));
  return params.get("city") === city && /^\d{4}-\d\d-\d\d$/.test(params.get("night")) &&
    /^\d{13}$/.test(params.get("at"));
}

export function createCalendarPushService({ port, env = process.env, dbFile, send = sendNotification, now = Date.now } = {}) {
  const publicOrigin = env.STARFIELD_PUBLIC_ORIGIN ? new URL(env.STARFIELD_PUBLIC_ORIGIN).origin : null;
  const allowedOrigins = new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
  if (publicOrigin?.startsWith("https://")) allowedOrigins.add(publicOrigin);
  const folder = path.join(env.LOCALAPPDATA || homedir(), ".xingye", "sky-calendar");
  dbFile ??= path.join(folder, "reminders.sqlite");
  if (dbFile !== ":memory:") mkdirSync(path.dirname(dbFile), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dbFile);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY, revision TEXT NOT NULL, slot TEXT NOT NULL, subscription TEXT NOT NULL,
      city TEXT NOT NULL, guide TEXT NOT NULL, lead INTEGER NOT NULL, starts INTEGER NOT NULL,
      due INTEGER NOT NULL, retry INTEGER NOT NULL, expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reminders_due ON reminders(retry);`);
  let keysRow = db.prepare("SELECT value FROM settings WHERE name='vapid'").get();
  if (!keysRow) {
    db.prepare("INSERT OR IGNORE INTO settings VALUES ('vapid', ?)").run(JSON.stringify(generateVAPIDKeys()));
    keysRow = db.prepare("SELECT value FROM settings WHERE name='vapid'").get();
  }
  const keys = JSON.parse(keysRow.value);
  const vapidDetails = { ...keys, subject: env.STARFIELD_VAPID_SUBJECT || publicOrigin || "mailto:postmaster@localhost" };
  let delivering = false;
  async function deliver() {
    if (delivering) return;
    delivering = true;
    try {
      const time = now();
      db.prepare("DELETE FROM reminders WHERE expires <= ?").run(time);
      const pending = db.prepare("SELECT * FROM reminders WHERE retry <= ? ORDER BY retry LIMIT 12").all(time);
      for (const row of pending) {
        const claimed = db.prepare("UPDATE reminders SET retry=? WHERE id=? AND revision=? AND retry<=?")
          .run(now() + 2 * minute, row.id, row.revision, now()).changes;
        if (!claimed) continue;
        const remaining = Math.ceil((row.expires - now()) / 1000);
        if (remaining <= 0) continue;
        try {
          const payload = JSON.stringify({ title: "双子座流星雨 · " + cityNames.get(row.city),
            body: row.lead === 1440 && now() < row.starts - 60 * minute
              ? "你订阅的观测时段即将到来。点开查看当地时段和现场观测方法。"
              : "临近你选的观测时段。找一片开阔、避开强光的天空，点开查看现场指南。",
            guide: row.guide, slot: row.slot, tag: "xingye-" + row.id.slice(0, 20) });
          await send(JSON.parse(row.subscription), payload, {
            vapidDetails, TTL: remaining, urgency: "normal", timeout: 10_000,
            topic: row.id.slice(0, 28),
          });
          db.prepare("DELETE FROM reminders WHERE id=? AND revision=?").run(row.id, row.revision);
        } catch (error) {
          if ([400, 404, 410].includes(error.statusCode)) {
            db.prepare("DELETE FROM reminders WHERE id=? AND revision=?").run(row.id, row.revision);
          }
        }
      }
    } finally { delivering = false; }
  }
  const timer = setInterval(() => deliver().catch(() => {}), 15_000);
  timer.unref();

  async function handle(req, res) {
    const reply = (code, value) => {
      res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      res.end(JSON.stringify(value));
    };
    if (req.method === "GET") return reply(200, { publicKey: keys.publicKey });
    if (req.method !== "POST") return reply(405, { error: "method" });
    const origin = req.headers.origin;
    if (!allowedOrigins.has(origin) || (origin !== publicOrigin && new URL(origin).host !== req.headers.host) ||
        !/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) return reply(403, { error: "origin" });
    let body;
    try {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 7200) return reply(413, { error: "size" });
      }
      body = JSON.parse(raw);
    } catch { return reply(400, { error: "json" }); }
    const { action, slot, endpoint, city, guide, startsAt, lead } = body || {};
    if (!validEndpoint(endpoint) || typeof slot !== "string" ||
        !/^geminids\.[a-z0-9.-]{1,95}$/.test(slot)) return reply(400, { error: "slot" });
    const id = createHash("sha256").update([origin, endpoint, slot].join("|")).digest("hex");
    if (action === "cancel") {
      db.prepare("DELETE FROM reminders WHERE id=?").run(id);
      return reply(200, { active: false });
    }
    if (action === "status") {
      const row = db.prepare("SELECT lead, due, starts AS startsAt FROM reminders WHERE id=? AND expires>?").get(id, now());
      return reply(200, row ? { active: true, ...row } : { active: false });
    }
    const subscription = subscriptionRecord(body.subscription);
    const current = now();
    if (action !== "schedule" || subscription?.endpoint !== endpoint || !cityNames.has(city) ||
        !safeGuide(guide, city) || ![0, 30, 1440].includes(lead) || !Number.isSafeInteger(startsAt) ||
        startsAt <= current || startsAt > current + 32 * day || startsAt - lead * minute <= current) {
      return reply(400, { error: "schedule" });
    }
    if (db.prepare("SELECT COUNT(*) AS count FROM reminders").get().count >= 5000 &&
        !db.prepare("SELECT id FROM reminders WHERE id=?").get(id)) return reply(429, { error: "capacity" });
    const due = startsAt - lead * minute;
    const expires = lead === 1440 ? startsAt : startsAt + 60 * minute;
    db.prepare("DELETE FROM reminders WHERE id=? AND expires<=?").run(id, current);
    db.prepare("INSERT OR IGNORE INTO reminders VALUES(?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, randomUUID(), slot, JSON.stringify(subscription), city, guide, lead, startsAt, due, due, expires);
    const record = db.prepare("SELECT lead, due, starts AS startsAt FROM reminders WHERE id=?").get(id);
    return reply(200, { active: true, ...record });
  }
  return { handle, deliver, close() { clearInterval(timer); db.close(); } };
}
