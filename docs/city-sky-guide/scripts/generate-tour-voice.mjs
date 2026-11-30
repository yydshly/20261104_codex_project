import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { chapters } from "../data/tour.js";
import { galaxyPrelude, galaxyTour } from "../data/galaxy-tour.js";
import { detailVoice, moduleVoice, siteIntro } from "../data/site-voice-guide.js";
import { stellarGuideClips } from "../data/stellar-guide-narration.js";
import { roomBetelgeuse } from "../data/room-betelgeuse.js";
import { geminidsGuide } from "../data/geminids-guide.js";
import { betelgeuseMotionVoice } from "../data/betelgeuse-motion-voice.js";
import { skyMotionCompareVoice } from "../data/sky-motion-compare-voice.js";

const requested = process.argv.slice(2);
const siteClips = [...siteIntro, ...Object.values(moduleVoice), ...Object.values(detailVoice)];
const guideClips = [
  ...Object.values(stellarGuideClips), roomBetelgeuse, ...geminidsGuide, ...betelgeuseMotionVoice, ...skyMotionCompareVoice,
];
const gentleVoiceIds = new Set([moduleVoice.learn.id, ...guideClips.map(({ id }) => id)]);
const catalog = [...chapters, ...galaxyPrelude, ...galaxyTour, ...siteClips, ...guideClips];
const selected = requested.length ? catalog.filter((chapter) => requested.includes(chapter.id)) : chapters;
if (requested.some((id) => !selected.some((chapter) => chapter.id === id)))
  throw new Error("Unknown voice clip");

const shared = process.env.MINIMAX_ENV_FILE
  ? parseEnv(await readFile(process.env.MINIMAX_ENV_FILE, "utf8"))
  : {};
const config = { ...shared, ...process.env };
if (!config.MINIMAX_API_KEY?.trim()) throw new Error("MiniMax API key is unavailable");
const endpoint = new URL(config.MINIMAX_BASE_URL || "https://api.minimax.cn/v1");
if (endpoint.protocol !== "https:" ||
    !["api.minimax.cn", "api.minimaxi.chat", "api.minimax.io"].includes(endpoint.hostname) ||
    endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
  throw new Error("Expected an official MiniMax HTTPS endpoint");
endpoint.pathname = endpoint.pathname.replace(/\/$/, "").replace(/\/t2a_v2$/, "") + "/t2a_v2";

const output = new URL("../assets/tour/", import.meta.url);
await mkdir(output, { recursive: true });
for (const chapter of selected) {
  const gentle = gentleVoiceIds.has(chapter.id);
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(gentle ? 65000 : 25000),
    headers: {
      Authorization: "Bearer " + config.MINIMAX_API_KEY.trim(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: gentle ? "speech-2.8-hd" : config.MINIMAX_MODEL || "speech-2.8-hd",
      text: chapter.narration,
      stream: false,
      language_boost: "Chinese",
      output_format: "hex",
      pronunciation_dict: chapter.pronunciation ? { tone: chapter.pronunciation } : undefined,
      voice_setting: gentle
        ? { voice_id: "Chinese (Mandarin)_Gentle_Senior", emotion: "calm", speed: 0.94, vol: 1, pitch: 0 }
        : { voice_id: config.MINIMAX_VOICE_ID || "male-qn-jingying", speed: 0.95, vol: 1, pitch: 0 },
      audio_setting: { format: "mp3", sample_rate: 32000, bitrate: 128000, channel: 1 },
    }),
  });
  if (!response.ok) throw new Error(chapter.id + " voice HTTP " + response.status);
  const payload = await response.json();
  const hex = payload?.data?.audio;
  if (payload?.base_resp?.status_code !== 0 || payload?.data?.status !== 2 ||
      typeof hex !== "string" || hex.length < 2000 || hex.length % 2 || !/^[\da-f]+$/i.test(hex))
    throw new Error(chapter.id + " voice rejected (" + Number(payload?.base_resp?.status_code) + ")");
  await writeFile(new URL(chapter.id + ".json", output), JSON.stringify(Buffer.from(hex, "hex").toString("base64")));
  console.log(chapter.id, payload.extra_info?.audio_length, "ms");
}
