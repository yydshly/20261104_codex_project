import { cosmicFacts, cosmicStops } from "./cosmic-scale.js";

const lightYearKm = cosmicFacts.auKm * cosmicFacts.auPerLightYear;

export const cosmicBands = [
  {
    id: "near-earth",
    name: "地球与太阳系",
    color: "#95d7f4",
    colorName: "浅蓝",
    summary: "太阳系由太阳和受它引力束缚的天体组成。地球和海王星是行星，月球是地球的卫星。旅行者 1 号探测器穿过了太阳风与星际空间交界的日球层顶。",
  },
  {
    id: "stellar",
    name: "恒星与银河系",
    color: "#efd399",
    colorName: "金色",
    summary: "恒星会自己发光，太阳和比邻星都是恒星。银河系包含大量恒星，太阳系就在其中。主盘是银河系中扁平的一部分。",
  },
  {
    id: "galaxies",
    name: "星系到宇宙网",
    color: "#bdafea",
    colorName: "浅紫",
    summary: "银河系和仙女座星系 M31 同属本星系群。室女座星系团聚集着更多星系。星系和物质在更大范围连成宇宙网，斯隆长城是其中一段巨大的结构。",
  },
  {
    id: "observable",
    name: "可观测宇宙",
    color: "#a1dfbc",
    colorName: "浅绿",
    summary: "可观测宇宙是迄今有光等信号来得及到达我们的范围。图上量的是这个范围按今天距离估算的直径。",
  },
];

function lessonLandmark(lessonStep, name, band, kind, description) {
  const { id, metricLabel, distanceLabel, distanceLy, source } = cosmicStops[lessonStep];
  return { id, name, description, metricLabel, distanceLabel, distanceLy, band, kind, lessonStep, source };
}

export const cosmicOverview = [
  {
    id: "earth-diameter",
    name: "地球直径",
    description: "在赤道平面上，穿过地球中心，从一侧量到另一侧。这是整张图的第一把尺子。",
    metricLabel: "地球的赤道直径",
    distanceLabel: "约 12,756 公里",
    distanceLy: 12_756 / lightYearKm,
    band: "near-earth",
    kind: "width",
    source: { label: "NASA · 地球数据", url: "https://science.nasa.gov/earth/facts/" },
  },
  {
    id: "moon-distance",
    name: "地球到月球",
    description: "地球和月球的平均间距约等于 30 个地球的宽度，光走这一段大约要 1.3 秒。",
    metricLabel: "地月平均距离",
    distanceLabel: "约 38.44 万公里",
    distanceLy: 384_400 / lightYearKm,
    band: "near-earth",
    kind: "distance",
    source: { label: "NASA · 月球数据", url: "https://science.nasa.gov/moon/facts/" },
  },
  lessonLandmark(
    0, "地球到太阳", "near-earth", "distance",
    "地球绕太阳转一圈时，离太阳的距离略有变化。光走一个平均日地距离约要 8 分 20 秒。",
  ),
  lessonLandmark(
    1, "太阳到海王星", "near-earth", "distance",
    "海王星是距太阳最远的行星。太阳到它轨道的距离约是平均日地距离的 30 倍。",
  ),
  {
    id: "heliopause",
    name: "旅行者 1 号穿越日球层顶",
    description: "2012 年，旅行者 1 号沿这条航线穿过太阳风与星际介质的分界。分界到太阳的距离会随方向变化。",
    metricLabel: "太阳到旅行者 1 号穿越点",
    distanceLabel: "约 122 天文单位",
    distanceLy: 122 / cosmicFacts.auPerLightYear,
    band: "near-earth",
    kind: "distance",
    source: {
      label: "NASA · 旅行者任务研究文献",
      url: "https://science.nasa.gov/mission/voyager/voyager-bibliography/",
    },
  },
  lessonLandmark(
    2, "比邻星", "stellar", "distance",
    "从太阳出发，离它最近的另一颗恒星是比邻星。两颗恒星都在银河系内。",
  ),
  lessonLandmark(
    3, "银河系主盘", "stellar", "width",
    "从银盘的一侧量到另一侧，跨度约 10 万光年。太阳系距银河系中心约 2.6 万光年。",
  ),
  lessonLandmark(
    4, "仙女座星系 M31", "galaxies", "distance",
    "M31 位于银河系之外，是距离银河系最近的大星系。它和银河系同属本星系群。",
  ),
  {
    id: "local-group",
    name: "本星系群",
    description: "银河系、仙女座星系、三角座星系和许多小星系组成了相邻的一群。",
    metricLabel: "成员星系分布跨越的宽度",
    distanceLabel: "约 1,000 万光年",
    distanceLy: 10_000_000,
    band: "galaxies",
    kind: "width",
    source: {
      label: "NASA · 本星系群",
      url: "https://imagine.gsfc.nasa.gov/features/cosmic/local_group_info.html",
    },
  },
  {
    id: "virgo-cluster",
    name: "室女座星系团",
    description: "它是离我们最近的大型星系团，聚集了上千个星系。巨椭圆星系 M87 位于其中。",
    metricLabel: "地球到室女座星系团",
    distanceLabel: "约 5,400 万光年",
    distanceLy: 54_000_000,
    band: "galaxies",
    kind: "distance",
    source: {
      label: "NASA 哈勃 · 室女座星系团",
      url: "https://science.nasa.gov/missions/hubble/globular-clusters-tell-tale-of-star-formation-in-nearby-galaxy-metropolis/",
    },
  },
  {
    id: "sloan-great-wall",
    name: "斯隆长城",
    description: "许多星系在宇宙网中连成大片结构。斯隆长城是其中跨度可达十多亿光年的一个例子。",
    metricLabel: "斯隆长城的跨度",
    distanceLabel: "约 14 亿光年",
    distanceLy: 1_400_000_000,
    band: "galaxies",
    kind: "width",
    source: {
      label: "NASA · 宇宙的大尺度结构",
      url: "https://science.nasa.gov/universe/galaxies/large-scale-structures/",
    },
  },
  {
    id: "observable-universe",
    name: "可观测宇宙",
    description: "宇宙约有 138 亿年的历史。远方的光在路上时，空间也在膨胀。按今天的距离估算，可观测范围的半径约为 465 亿光年。",
    metricLabel: "按今天距离估算的直径",
    distanceLabel: "约 930 亿光年",
    distanceLy: 93_000_000_000,
    band: "observable",
    kind: "width",
    source: {
      label: "NASA · 可观测宇宙有多大",
      url: "https://www.youtube.com/watch?v=DMUk448-734",
    },
  },
];
