import { isIP } from "node:net";
import { roomStars } from "./data/room-betelgeuse.js";

function privateAddress(ip) {
  if (isIP(ip) !== 4) return false;
  const [first, second] = ip.split(".").map(Number);
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

export function createRoomLightBridge(port, env = process.env, send = fetch) {
  const ip = env.STARFIELD_WLED_IP?.trim();
  const pixels = env.STARFIELD_WLED_PIXELS?.trim();
  const indices = /^\d{1,4}(?:\s*,\s*\d{1,4}){3}$/.test(pixels ?? "") ? pixels.split(",").map(Number) : [];
  const configured = privateAddress(ip) && indices.length === roomStars.length && new Set(indices).size === indices.length;
  const commands = new Set(["rest", "off", ...roomStars.map(({ key }) => key)]);

  return async function roomLightRequest(request, response) {
    const reply = (status, payload) => {
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(JSON.stringify(payload));
    };
    const { host, origin } = request.headers;
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(host)) return reply(403, { error: "Local server only" });
    if (request.method === "GET") return reply(200, { configured });
    if (request.method !== "POST") return reply(405, { error: "Method not supported" });
    if (origin !== "http://" + host || request.headers["content-type"] !== "application/json")
      return reply(403, { error: "Same-origin request required" });
    if (!configured) return reply(503, { error: "Room light controller has not been configured" });

    let target;
    try {
      let body = "";
      for await (const chunk of request) {
        body += chunk;
        if (body.length > 120) return reply(413, { error: "Command is too long" });
      }
      ({ target } = JSON.parse(body) ?? {});
    } catch {
      return reply(400, { error: "Invalid room light command" });
    }
    if (!commands.has(target)) return reply(400, { error: "Unknown light cue" });

    const lights = roomStars.flatMap(({ color, key }, index) => {
      const scale = target === key ? 0.52 : target === "off" ? 0 : 0.035;
      const hex = color.slice(1).match(/../g).map((part) => Math.round(parseInt(part, 16) * scale).toString(16).padStart(2, "0")).join("");
      return [indices[index], hex];
    });
    try {
      const result = await send(`http://${ip}/json/state`, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(1600),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(target === "off" ? {} : { on: true }), udpn: { nn: true }, tt: 0, seg: { id: 0, i: lights } }),
      });
      if (!result.ok || (await result.json()).success !== true) throw new Error("Controller rejected the cue");
      reply(200, { sent: true });
    } catch {
      reply(502, { error: "Room light controller did not respond" });
    }
  };
}
