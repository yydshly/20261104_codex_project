const auKm = 149_597_870.7;
const lightYearKm = 299_792.458 * 365.25 * 24 * 60 * 60;
const auPerLightYear = lightYearKm / auKm;

// Approximate mean heliocentric distances from the NASA/JPL reference below.
export const planetOrbits = [
  { id: "mercury", name: "水星", au: 0.39, color: "#cfc4b5" },
  { id: "venus", name: "金星", au: 0.72, color: "#eed2a2" },
  { id: "earth", name: "地球", au: 1, color: "#89c9ee" },
  { id: "mars", name: "火星", au: 1.52, color: "#ea9379" },
  { id: "jupiter", name: "木星", au: 5.20, color: "#e6b28b" },
  { id: "saturn", name: "土星", au: 9.54, color: "#ead29c" },
  { id: "uranus", name: "天王星", au: 19.20, color: "#9bdecf" },
  { id: "neptune", name: "海王星", au: 30.06, color: "#8faefa" },
];

export const cosmicFacts = {
  auKm,
  auPerLightYear,
  proximaLightYears: 4.24,
  milkyWayDiameterLightYears: 100_000,
  sunGalacticRadiusLightYears: 26_000,
  andromedaDistanceLightYears: 2_500_000,
  andromedaDiameterLightYears: 152_000,
  unitsNote: "1 天文单位（AU）约等于日地平均距离，约 1.5 亿公里。1 光年是光在真空中走一年的距离，约合 6.3 万天文单位。",
  diagramNote: "各场景使用独立比例尺，天体大小、轨道形状和星系外观为示意。",
};

export const cosmicStops = [
  {
    id: "earth",
    title: "地球与太阳",
    distanceLy: planetOrbits[2].au / auPerLightYear,
    distanceLabel: "约 1 天文单位",
    metricLabel: "地球到太阳",
    description: "地球绕太阳公转，两者的距离在一年中略有变化。按约 1 天文单位计算，太阳光走到地球需要约 8 分 20 秒。",
    source: { label: "NASA · 日地距离", url: "https://science.nasa.gov/earth/facts/" },
  },
  {
    id: "solar-system",
    title: "太阳系",
    distanceLy: planetOrbits.at(-1).au / auPerLightYear,
    distanceLabel: "约 30 天文单位",
    metricLabel: "太阳到海王星轨道",
    description: "八颗行星都绕太阳运行。最远的行星是海王星，阳光要走约 4.2 小时才能到达它的轨道。再往外还有柯伊伯带等区域。",
    source: { label: "NASA JPL · 行星距离", url: "https://www.jpl.nasa.gov/edu/pdfs/scaless_reference.pdf" },
  },
  {
    id: "nearby-stars",
    title: "最近邻星",
    distanceLy: cosmicFacts.proximaLightYears,
    distanceLabel: "约 4.24 光年",
    metricLabel: "太阳到比邻星",
    description: "比邻星是太阳最近的恒星邻居。它离太阳约 4.24 光年，相当于太阳到海王星轨道距离的近 9000 倍。太阳和比邻星都在银河系中。",
    source: { label: "NASA · 比邻星与光年", url: "https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/" },
  },
  {
    id: "milky-way",
    title: "银河系",
    distanceLy: cosmicFacts.milkyWayDiameterLightYears,
    distanceLabel: "约 10 万光年",
    metricLabel: "银河系主盘直径",
    description: "银河系有一个扁平的主盘。太阳位于猎户支臂，距银心约 2.6 万光年。我们从盘内沿盘面望去，会看到银河的光带。",
    source: { label: "NASA · 银河系与太阳的位置", url: "https://imagine.gsfc.nasa.gov/science/featured_science/milkyway/" },
  },
  {
    id: "andromeda",
    title: "仙女座星系",
    distanceLy: cosmicFacts.andromedaDistanceLightYears,
    distanceLabel: "约 250 万光年",
    metricLabel: "地球到仙女座星系",
    description: "仙女座是从地球看去的一片天区。沿着这个方向，能看到银河系之外的仙女座星系 M31。如今抵达地球的光，大约在 250 万年前离开那里。",
    source: { label: "NASA 哈勃 · 仙女座星系 M31", url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/" },
  },
];
