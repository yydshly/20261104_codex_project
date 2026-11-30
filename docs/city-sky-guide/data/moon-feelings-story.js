import { MOON_CULTURE_STEPS, MOON_CULTURE_THEMES } from "./moon-culture-stories.js";
import { MOON_WESTERN_STEPS } from "./moon-western-stories.js";
import { MOON_THEME_GUIDES } from "./moon-listening-paths.js";
import { SUSHI_STORY } from "./sushi-story.js";
export { MOON_CULTURE_THEMES };

// Scientific positions belong to moon-feelings-data.js. This file provides
// narration and explicitly distinguishes documented history from original prose.
export const MOON_FEELINGS_SOURCES = [
  { id: "moon-phases", title: "NASA · 月相的成因", url: "https://science.nasa.gov/moon/moon-phases/", kind: "科学解释" },
  { id: "moon-questions", title: "NASA · 月亮为什么会移动、何时能看见", url: "https://science.nasa.gov/moon/top-moon-questions/", kind: "科学解释" },
  { id: "sushi-edb", title: "香港教育局 · 重读《水调歌头》原作与背景（第4—7页）", url: "https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/secondary-edu/lang/CDI020221738_ppt.pdf", kind: "原作与文学研究" },
  { id: "mizhou-location", title: "GeoNames · 诸城现代城市参考点", url: "https://www.geonames.org/1783988/zhucheng.html", kind: "地理参考 · CC BY 4.0" },
];
const science = MOON_FEELINGS_SOURCES.slice(0, 2);
const history = [MOON_FEELINGS_SOURCES[2], MOON_FEELINGS_SOURCES[3]];

const MOON_FEELINGS_CORE_STEPS = [
  {
    id: "moon-feelings-tonight", title: "从你这里的今晚开始", scene: "sky", kind: "真实星位预演",
    narration: "先回到你选的城市，看看今晚的天空。画面上的日期和钟点，都是当地时间；金色的线是地平线，月亮的名字标在它的位置旁。如果这段时间它还没有升起，我们就沿着时间找一找。先知道它在哪里，再让今晚的月亮，慢慢走近你。",
    evidence: "月亮方位与高度按所选地点和时刻计算。今晚的观测窗口只依据太阳与月亮高度，不能保证实际云层、地形或楼房不会遮挡。",
    sources: science,
    cues: [
      { fraction: 0, label: "先认出观测城市与当地时间", view: "moon-wide", focus: "city-time" },
      { fraction: 0.24, label: "金线是地平线，方向写在画面上", view: "moon-wide", focus: "horizon" },
      { fraction: 0.49, label: "沿着月亮标记，看它在地平线上还是下", view: "moon-close", focus: "moon" },
      { fraction: 0.76, label: "这是真实星位的预演，现场还要看云和遮挡", view: "moon-wide", focus: "local-time" },
    ],
  },
  {
    id: "moon-feelings-position", title: "看懂该朝哪里抬头", scene: "sky", kind: "真实位置与运动",
    narration: "现在顺着月亮旁边的标识看。方位告诉你该朝哪边转身，仰角告诉你从地平线往上抬头多高。让时间慢慢往前，月亮在天空中的位置也会改变；这一晚的整体移动，主要来自地球自转。你也可以暂停，亲手拖动时间，找一个适合自己出门的时刻。",
    evidence: "方位角从正北起向东增加；仰角以地平线为零度。一晚中的周日运动主要由地球自转造成，同时月球自身公转也在改变其位置。",
    sources: science,
    cues: [
      { fraction: 0, label: "月亮标记旁，读出方位与仰角", view: "moon-close", focus: "azimuth-altitude" },
      { fraction: 0.29, label: "从地平线向上读仰角", view: "moon-wide", focus: "altitude" },
      { fraction: 0.48, label: "时间前进，对照月亮沿天空移动", view: "moon-track", focus: "track" },
      { fraction: 0.81, label: "可暂停后拖动当地时间，自己对照位置", view: "moon-track", focus: "time-control" },
    ],
  },
  {
    id: "moon-feelings-phase", title: "月亮为什么有圆有缺", scene: "phase", kind: "科学解释 · 尺度示意",
    narration: "把视线拉远，认出太阳、地球和月球。月亮反射太阳光，太阳通常照亮它的一半。月球绕地球运行，我们从地球看见的亮面比例随之改变，就有了月相。看清这条从地球望向月亮的视线，再对照旁边今晚的月面；月亮并没有缺掉，只是我们看见的光变了。",
    evidence: "月相主要由日地月的相对位置决定，通常不是地球影子遮住月亮；地球影子造成的是月食。示意模型分别缩放天体大小与距离，旁边月面对应所示时刻的照明比例。",
    sources: [MOON_FEELINGS_SOURCES[0]],
    cues: [
      { fraction: 0, label: "先分清太阳、地球、月球", view: "phase-orbit", focus: "three-bodies" },
      { fraction: 0.24, label: "阳光照亮月球的一半", view: "phase-moon", focus: "sunlight" },
      { fraction: 0.48, label: "沿地球视线，看见不同的亮面比例", view: "phase-earth", focus: "sightline" },
      { fraction: 0.77, label: "对照今晚月相；这不是月食演示", view: "phase-moon", focus: "tonight-phase" },
    ],
  },
  { ...SUSHI_STORY, sources: history },
  {
    id: "moon-feelings-letter", title: "一小段写给此刻的想象", scene: "reflection", kind: "现代情境创作 · 非历史经历",
    quote: "有些挂念，藏在一句“到家了吗”里。",
    narration: "试着想象一个今天的普通夜晚。你在异乡收好晾着的衣服，想起家里有人，总会在天黑前问一句，吃饭了吗。窗外的月亮未必正圆，那句熟悉的问候却让你停了一会儿。这是一段为此刻写的想象，也许它会让你想起，属于自己的某个人。",
    evidence: "本段为星野手记原创情境文字，不是历史事件、苏轼原话或用户真实经历。它邀请用户联想，不预设用户应当感到思乡或悲伤。",
    sources: [],
    cues: [
      { fraction: 0, label: "情境创作 · 一个普通的现代夜晚", view: "reflection-local", focus: "imagined-night" },
      { fraction: 0.28, label: "熟悉的问候，有时比远方更具体", view: "moon-close", focus: "ordinary-care" },
      { fraction: 0.55, label: "今晚可以不是满月，挂念也可以说出口", view: "reflection-local", focus: "memory" },
      { fraction: 0.82, label: "这是想象片段，把余下的故事留给你", view: "reflection-local", focus: "your-person" },
    ],
  },
  {
    id: "moon-feelings-your-words", title: "把今晚留给自己的话", scene: "reflection", kind: "你的随想",
    narration: "现在回到你选的城市，和画面标出的今晚。月亮有自己的轨道，你也有自己的生活。不论眼前能否见到它，都可以留下一句想说的话：写给家人，写给一个地方，也写给以后的自己。可以是一声问候，一个还没说出口的感谢，或者只是，今晚我想起了你。",
    evidence: "保存的是用户主动写下的学习随想。可同时保留本次地点、当地预演时刻与月相；模拟预演不自动标记为实地看见。文字与观察结果由用户决定。",
    sources: [],
    cues: [
      { fraction: 0, label: "回到你的城市与今晚的月亮", view: "reflection-local", focus: "return-local" },
      { fraction: 0.27, label: "眼前看见与否，都如实保留", view: "moon-wide", focus: "actual-conditions" },
      { fraction: 0.49, label: "写给一个人、一个地方，或未来的自己", view: "moon-close", focus: "your-words" },
      { fraction: 0.79, label: "轮到你的故事了 · 在下方留一句话", view: "reflection-write", focus: "write" },
    ],
  },
];

const culturalSteps = [...MOON_CULTURE_STEPS,
  ...MOON_FEELINGS_CORE_STEPS.filter(step => step.id === SUSHI_STORY.id), ...MOON_WESTERN_STEPS];

export const MOON_FEELINGS_STEPS = [
  ...MOON_FEELINGS_CORE_STEPS.slice(0, 3),
  ...MOON_CULTURE_THEMES.flatMap((theme) => culturalSteps.filter((step) => step.theme === theme.id)),
  ...MOON_FEELINGS_CORE_STEPS.filter(step => step.scene === "reflection"),
  ...MOON_THEME_GUIDES,
];

export const MOON_FEELINGS_HISTORY = {
  year: 1076,
  period: "北宋 · 丙辰中秋",
  place: { name: "密州", modernName: "今山东诸城一带", lat: 35.99472, lon: 119.3975, geonamesId: 1783988 },
  author: "苏轼", person: "苏辙", relation: "弟弟，字子由",
  disclaimer: "地点与亲情关系示意；不复原当夜月位、天气、宴席，或苏辙当天的确切位置。",
};
