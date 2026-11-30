import { dunhuangGuide } from "./dunhuang-tale.js";
import { emuStoryGuide } from "./emu-story-tale.js";
import { orionScorpiusGuide } from "./orion-scorpius-tale.js";
import { qixiStoryGuide } from "./qixi-story-tale.js";

const dipper = [54061, 53910, 58001, 59774, 62956, 65378, 67301];
const cassiopeia = [746, 3179, 4427, 6686, 8886];
const summer = [91262, 97649, 102098];
const orion = [27989, 25336, 26727, 26311, 25930, 27366, 24436];
const southernCross = [61084, 60718, 62434, 59747];
const southernPointers = [71683, 68702];

function excerpt(guide, from, to) {
  const start = guide.cues[from];
  const end = guide.cues[to];
  const narration = guide.beats.filter(({ start: cue }) => cue >= start && cue < end).map(({ text }) => text).join("");
  return { id: guide.id, from: start, to: end, narration };
}

export const photoStarStories = new Map([
  ...dipper.map((id) => [id, {
    key: "history",
    clip: excerpt(dunhuangGuide, "archive", "sky"),
  }]),
  ...cassiopeia.map((id) => [id, {
    key: "sami-sarvva",
    narration: "萨米族的一些故事把仙后座五颗亮星连成鹿角，把北斗的斗柄想成猎人的弓。在一个版本里，猎人拉开弓，却怕射中固定天空的天钉，于是没有射箭。那枚天钉，就是我们今天说的北极星。",
  }]),
  ...summer.map((id) => [id, {
    key: "summer",
    clip: excerpt(qixiStoryGuide, "poem", "rays"),
  }]),
  ...orion.map((id) => [id, {
    key: "shen-shang",
    clip: excerpt(orionScorpiusGuide, "chinese", "summer"),
  }]),
  ...southernCross.map((id) => [id, {
    key: "sky-emu",
    clip: excerpt(emuStoryGuide, "cross", "compare"),
  }]),
  ...southernPointers.map((id) => [id, {
    key: "andean-yacana",
    narration: "南门二和马腹一是一对醒目的亮星，可以领着视线找到南十字。在秘鲁库斯科附近米斯米奈的观星传统里，这两颗亮星也是银河里大羊驼的眼睛。《瓦罗奇里手稿》中有个故事，说天上的大羊驼夜里下来喝海水，让陆地免于被水淹没。天够暗时，可以从这两颗亮星往银河暗带里慢慢找出羊驼的轮廓。",
  }]),
  [80763, {
    key: "antares-atmosphere",
    narration: "你刚认出的橙红色亮点，是天蝎座的心宿二。二零一七年，研究者把三台望远镜收到的光合起来，分辨出这颗红超巨星的星面。气体朝我们靠近或远离时，吸收线会偏向不同的方向。研究者用这些偏移测出气体的运动。速度图上的红色表示远离，蓝色表示靠近。连星面之外的气体也在运动。这些线索帮助我们研究红超巨星晚年怎样失去物质。",
  }],
]);

const skyGuide = {
  dipper: "https://science.nasa.gov/solar-system/what-is-the-north-star-and-how-do-you-find-it/",
  cassiopeia: "https://iauarchive.eso.org/public/images/detail/cas/",
  southernCross: "https://assa.saao.ac.za/wp-content/uploads/sites/23/2024/01/Celestial-direction-finding.pdf",
};

const dipperPositions = [
  "这颗星在北斗斗口。沿着天璇到天枢的方向延伸约五倍两星间距，可以找到北极星。",
  "这颗星在北斗斗口。把它和天枢连起来，就能沿斗口的方向找北极星。",
  "这颗星是组成北斗斗身的四颗亮星之一。它和天璇相连，位于斗身靠近斗柄的一边。",
  "这颗星位于北斗斗身与斗柄相接的位置，是北斗七星中视星等最大的一颗，看上去相对较暗。",
  "这颗星是斗柄上靠近斗身的一颗亮星。沿着玉衡、开阳和摇光连成的弧线向外找，可以找到大角星。",
  "这颗星在斗柄三颗星的中间。夜空够清晰时，可以试着看出它旁边较暗的辅星。",
  "这颗星在北斗斗柄末端。顺着斗柄的弧线，经摇光继续向外找，可以找到大角星。",
];

const cassiopeiaPositions = [
  "这颗星在仙后座五颗亮星折线的一端。顺着它找到王良四和策，可以认出折线的前半段。",
  "这颗星位于仙后座折线靠近王良一的一处转折。王良一、王良四、策依次相连，构成这组星形的一侧。",
  "这颗星位于仙后座五颗亮星折线的中间，可以从这里分别向两边辨认整组星形。",
  "这颗星在策与阁道二之间，是辨认仙后座折线另一侧的参照。",
  "这颗星在仙后座五颗亮星折线的一端，和王良一分别标出这组折线的两个端点。",
];

const southernCrossPositions = [
  "十字架一是南十字长轴的一端。沿它指向十字架二，再把两星间距延长约四倍半，可以粗略找到南天极。",
  "十字架二是南十字的最亮星，在靠近南天极的长轴这一端。用它和十字架一可以辨认长轴。",
  "十字架三是南十字横臂上较亮的一端，接近半人马座两颗指针星所指的区域。",
  "十字架四在南十字横臂较暗的一端。认出它和十字架三，就能把横臂与长轴区分开。",
];

const southernPointerPositions = [
  "南门二是半人马座两颗指针星中离南十字较远的一颗。用视线从南门二经过马腹一继续往前，就能找到南十字附近。",
  "马腹一是半人马座两颗指针星中离南十字较近的一颗。先找同样明亮的南门二，再沿这两颗星的方向辨认南十字。",
];

export const photoStarContext = new Map([
  ...dipper.map((id, index) => [id, {
    constellation: "大熊座",
    description: dipperPositions[index],
    source: { label: "NASA · 用北斗寻找北极星", url: skyGuide.dipper },
  }]),
  ...cassiopeia.map((id, index) => [id, {
    constellation: "仙后座",
    description: cassiopeiaPositions[index],
    source: { label: "国际天文学联合会 · 星座图", url: skyGuide.cassiopeia },
  }]),
  ...southernCross.map((id, index) => [id, {
    constellation: "南十字座",
    description: southernCrossPositions[index],
    source: { label: "南部非洲天文学会 · 用南十字辨认南方", url: skyGuide.southernCross },
  }]),
  ...southernPointers.map((id, index) => [id, {
    constellation: "半人马座",
    description: southernPointerPositions[index],
    source: { label: "南部非洲天文学会 · 用两颗指针星找到南十字", url: skyGuide.southernCross },
  }]),
]);
