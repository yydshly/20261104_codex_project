import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { MOON_FEELINGS_STEPS } from "../data/moon-feelings-story.js";
import { LIBAI_SENTENCES } from "../data/libai-lines.js";

// Match the natural, calm narrator used by the existing learning guides.
const voice = {
  model: "speech-2.8-hd",
  voice_setting: { voice_id: "Chinese (Mandarin)_Gentle_Senior", emotion: "calm", speed: 0.94, vol: 1, pitch: 0 },
  audio_setting: { format: "mp3", sample_rate: 32000, bitrate: 128000, channel: 1 },
};
const output = new URL("../assets/tour/", import.meta.url);
const manifestUrl = new URL("moon-feelings-voice-manifest.json", output);
const arguments_ = process.argv.slice(2);
const verifyOnly = arguments_.includes("--verify");
const libaiLines = arguments_.includes("--libai-lines");
const requested = arguments_.filter((argument) => !["--verify", "--libai-lines"].includes(argument));
const catalog = libaiLines ? LIBAI_SENTENCES.map((line) => ({id: line.id, narration: line.text})) : MOON_FEELINGS_STEPS;
const selected = requested.length ? catalog.filter(({ id }) => requested.includes(id)) : catalog;
if (!selected.length || requested.some((id) => !selected.some((clip) => clip.id === id)))
  throw new Error("Unknown moon feelings voice clip");
for (const clip of selected) {
  if (!/^moon-feelings-[a-z0-9-]+$/.test(clip.id) || typeof clip.narration !== "string" || !clip.narration.trim())
    throw new Error("Invalid moon feelings voice clip");
}

function fingerprint(clip) {
  return createHash("sha256").update(JSON.stringify({ narration: clip.narration, ...voice,
    ...(clip.pronunciation ? { pronunciation: clip.pronunciation } : {}) })).digest("hex");
}

// Inspect MPEG Layer III frames without writing unencoded audio to another location.
// Both MPEG-1 and MPEG-2/2.5 are supported, including an optional ID3 header.
function inspectMp3(encoded) {
  if (typeof encoded !== "string" || encoded.length < 2000 || !/^[\w+/=]+$/.test(encoded))
    throw new Error("Audio is not a base64 MP3");
  const bytes = Buffer.from(encoded, "base64");
  let offset = 0, frames = 0, seconds = 0, sampleRate = 0;
  if (bytes.subarray(0, 3).toString() === "ID3") {
    const size = ((bytes[6] & 127) << 21) | ((bytes[7] & 127) << 14) | ((bytes[8] & 127) << 7) | (bytes[9] & 127);
    offset = 10 + size + ((bytes[5] & 16) ? 10 : 0);
  }
  while (offset + 4 <= bytes.length) {
    const first = bytes[offset], second = bytes[offset + 1], third = bytes[offset + 2];
    if (first !== 255 || (second & 224) !== 224) { offset++; continue; }
    const version = (second >> 3) & 3, layer = (second >> 1) & 3;
    const bitrateIndex = (third >> 4) & 15, rateIndex = (third >> 2) & 3;
    if (version === 1 || layer !== 1 || !bitrateIndex || bitrateIndex === 15 || rateIndex === 3) { offset++; continue; }
    const mpeg1 = version === 3;
    const rates = mpeg1 ? [44100, 48000, 32000] : version === 2 ? [22050, 24000, 16000] : [11025, 12000, 8000];
    const bitrates = mpeg1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    const rate = rates[rateIndex], bitrate = bitrates[bitrateIndex] * 1000;
    const length = Math.floor((mpeg1 ? 144 : 72) * bitrate / rate) + ((third >> 1) & 1);
    if (offset + length > bytes.length) break;
    sampleRate ||= rate;
    seconds += (mpeg1 ? 1152 : 576) / rate;
    frames++;
    offset += length;
  }
  if (frames < 30 || seconds < 3 || seconds > 100 || sampleRate !== 32000)
    throw new Error("MP3 frame validation failed");
  return { bytes: bytes.length, durationMs: Math.round(seconds * 1000), sampleRate, frames };
}

let manifest;
try { manifest = JSON.parse(await readFile(manifestUrl, "utf8")); }
catch { manifest = { provider: "MiniMax", ...voice, clips: {} }; }
manifest.clips ??= {};
let manifestWrite = Promise.resolve();
let endpoint, config;
if (!verifyOnly) {
  const shared = process.env.MINIMAX_ENV_FILE ? parseEnv(await readFile(process.env.MINIMAX_ENV_FILE, "utf8")) : {};
  config = { ...shared, ...process.env };
  if (!config.MINIMAX_API_KEY?.trim()) throw new Error("MiniMax API key is unavailable");
  endpoint = new URL(config.MINIMAX_BASE_URL || config.MINIMAX_API_BASE || "https://api.minimax.cn/v1");
  if (endpoint.protocol !== "https:" || !["api.minimax.cn", "api.minimaxi.chat", "api.minimax.io"].includes(endpoint.hostname) ||
      endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
    throw new Error("Expected an official MiniMax HTTPS endpoint");
  endpoint.pathname = (endpoint.pathname.replace(/\/$/, "").replace(/\/t2a_v2$/, "") || "/v1") + "/t2a_v2";
  await mkdir(output, { recursive: true });
}

const results = [];
async function processClip(clip) {
  const url = new URL(clip.id + ".json", output), hash = fingerprint(clip);
  let existing;
  try { existing = inspectMp3(JSON.parse(await readFile(url, "utf8"))); } catch {}
  if (existing && manifest.clips[clip.id]?.fingerprint === hash) {
    results.push({ id: clip.id, ...existing, reused: true });
    console.log(clip.id, existing.durationMs, "ms", verifyOnly ? "verified" : "reused");
    return;
  }
  if (verifyOnly) throw new Error(clip.id + " missing, invalid, or out of date");
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(65000),
        headers: { Authorization: "Bearer " + config.MINIMAX_API_KEY.trim(), "Content-Type": "application/json" },
        body: JSON.stringify({ ...voice, text: clip.narration, stream: false, language_boost: "Chinese", output_format: "hex",
          pronunciation_dict: clip.pronunciation ? { tone: clip.pronunciation } : undefined }),
      });
      if (!response.ok) throw new Error("voice HTTP " + response.status);
      const payload = await response.json(), hex = payload?.data?.audio;
      if (payload?.base_resp?.status_code !== 0 || payload?.data?.status !== 2 || typeof hex !== "string" ||
          hex.length < 2000 || hex.length % 2 || !/^[\da-f]+$/i.test(hex))
        throw new Error("voice rejected (" + Number(payload?.base_resp?.status_code) + ")");
      const encoded = Buffer.from(hex, "hex").toString("base64"), info = inspectMp3(encoded);
      await writeFile(url, JSON.stringify(encoded));
      manifest.clips[clip.id] = { fingerprint: hash, ...info, generatedAt: new Date().toISOString() };
      // Write after each successful clip so interrupted runs can resume without duplicate synthesis.
      manifestWrite = manifestWrite.then(() => writeFile(manifestUrl, JSON.stringify(manifest, null, 2) + "\n"));
      await manifestWrite;
      results.push({ id: clip.id, ...info, reused: false });
      console.log(clip.id, info.durationMs, "ms", "generated");
      return;
    } catch (error) {
      console.log(clip.id, "attempt", attempt, "failed:", error.name === "TimeoutError" ? "timeout" : error.message);
      if (attempt === 3) throw new Error(clip.id + " synthesis failed after 3 attempts");
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

let cursor = 0;
async function worker() {
  while (cursor < selected.length) await processClip(selected[cursor++]);
}
await Promise.all(Array.from({ length: Math.min(2, selected.length) }, () => worker()));
console.log(JSON.stringify({ clips: results.length, totalDurationMs: results.reduce((total, clip) => total + clip.durationMs, 0), verified: verifyOnly }));
