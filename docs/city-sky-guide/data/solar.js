const skywatching = {
  label: "NASA · 肉眼怎样看行星",
  url: "https://science.nasa.gov/solar-system/skywatching/planetary-alignments-and-planet-parades/",
};

export const planetFacts = {
  Mercury: {
    id: "Mercury",
    description: "水星在天空中总靠近太阳，适合在黎明或黄昏留意低空。",
    source: skywatching,
  },
  Venus: {
    id: "Venus",
    description: "金星常是晨昏中格外亮的一点。晨间出现时常叫启明星，傍晚出现时叫长庚星。",
    source: {
      label: "北京天文馆 · 金星的晨昏身份",
      url: "https://www.bjp.org.cn/xwzx/gndt/4028c136a0a18ac401a0a3bf9387001a.shtml",
    },
  },
  Mars: {
    id: "Mars",
    description: "火星常带橙红色。持续几晚对照附近的恒星，可以追踪它在星空中的移动。",
    source: {
      label: "NASA · 火星概况",
      url: "https://science.nasa.gov/mars/facts/",
    },
  },
  Jupiter: {
    id: "Jupiter",
    description: "木星通常很亮。通过小型望远镜可以分辨云带，也能观察几颗伽利略卫星的位置变化。",
    source: {
      label: "NASA · 怎样看木星",
      url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/dec2024-night-sky-notes/",
    },
  },
  Saturn: {
    id: "Saturn",
    description: "肉眼看到的土星像一颗亮星。通过望远镜，可看出它著名的环。",
    source: {
      label: "NASA · 卡西尼号观测土星环",
      url: "https://science.nasa.gov/mission/cassini/science/rings/",
    },
  },
};
