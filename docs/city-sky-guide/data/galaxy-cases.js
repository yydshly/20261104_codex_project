import { cosmicFacts } from "./cosmic-scale.js";
import { galaxyHistory } from "./galaxy-history.js";
import { milkyWayCase } from "./galaxy-milky-way.js";
import { representativeGalaxyCases } from "./galaxy-representatives.js";

const photoSource = "https://esahubble.org/images/heic2501a/";
const platesSource = "https://esahubble.org/images/opo1115d/";
const license = "https://creativecommons.org/licenses/by/4.0/";

const andromedaCase = {
  id: "andromeda",
  title: "仙女座星系 M31",
  question: "我们怎么知道银河系之外还有星系？",
  answer: "许多模糊的天体曾被统称为星云。仙女座星系的记录显示，天文学家如何从描述形状走到测量距离。",
  photo: {
    file: "m31-hubble-panorama.webp",
    label: "哈勃实拍",
    alt: "哈勃拼接实拍，仙女座星系的椭长星盘、明亮中心和深色尘埃带",
    credit: "NASA, ESA, B. Williams (University of Washington)",
    source: photoSource,
    license,
  },
  model: { id: "andromeda", note: "中央隆起、星盘和伴星系均为结构示意。" },
  facts: [
    { title: "仙女座天区", text: "从地球看去，按边界划分的一片天空。", link: ["看仙女座天区", "#learn/constellations/And"] },
    { title: "仙女座星系 M31", text: "沿着这片天区的一个方向，能看到银河系外由恒星、尘埃和气体组成的星系。", link: ["看星系之间的距离", "#learn/scale/explore"] },
    { title: "约 250 万光年", text: "今天到达地球的这束光，大约在 250 万年前离开 M31。" },
  ],
  records: galaxyHistory,
};
const hubblePlates = {
  file: "m31-v1-plates.webp",
  alt: "左侧是仙女座星系，右上圈出造父变星 V1，右下是哈勃手写 VAR! 的 1923 年玻璃底片影像",
  note: "右下的底片上，哈勃划掉代表新星的 N，改写成 VAR!。右上的现代照片圈出同一颗星 V1。",
  credit: "Illustration Credit: NASA, ESA and Z. Levay (STScI). Credit: NASA, ESA and the Hubble Heritage Team (STScI/AURA). 左幅 R. Gendler，右下 Edwin Hubble（1923）。",
  source: platesSource,
  license,
};

const comparison = {
  "milky-way": {
    kind: "棒旋星系", distanceLy: 26_600,
    distanceSource: "https://arxiv.org/html/1904.05721#S4.SS1",
  },
  andromeda: {
    kind: "旋涡星系", distanceLy: cosmicFacts.andromedaDistanceLightYears,
    distanceSource: "https://science.nasa.gov/asset/hubble/hubble-m31-phat-mosaic-uncropped/",
  },
  m51: {
    kind: "旋涡星系", distanceLy: 31_000_000,
    distanceSource: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/",
  },
  m87: {
    kind: "巨椭圆星系", distanceLy: 55_000_000,
    distanceSource: "https://www.eso.org/public/news/eso1907/",
  },
};

export const galaxyCases = [milkyWayCase, andromedaCase, ...representativeGalaxyCases]
  .map((entry) => ({ ...entry, ...comparison[entry.id] }));

export function galaxyCaseFor(id) {
  return galaxyCases.find((entry) => entry.id === id);
}

export function galaxyRecordImage(record) {
  return record?.image ?? (record?.id === "hubble" ? hubblePlates : null);
}
