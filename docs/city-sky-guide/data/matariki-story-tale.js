// Cue times follow the concatenated MiniMax audio, including the practice pause.
const cues = {
  dawn: 0.000,
  cluster: 8.370,
  tradition: 18.620,
  compare: 43.030,
  practice: 51.480,
  end: 62.910,
};

const beats = [
  { start: 0.000, text: "我们来到新西兰惠灵顿的冬日清晨。天还没亮，先转向东北。找那一小簇挨得很近的亮点。" },
  { start: 8.370, text: "在许多毛利传统里，这团星叫 Matariki。用肉眼可以分出几颗亮星。天文学上，它们同属一个星团，叫昴星团。" },
  { start: 18.620, text: "新西兰国家博物馆记下了一种传说。天地分开后，风神把自己的双眼抛向天空，变成这团星。" },
  { start: 25.880, text: "当这团星在冬天黎明重新升起，许多毛利部族迎接新年。家人相聚，纪念离世的人，珍惜当下，也为来年作打算。" },
  { start: 37.560, text: "不同部族的传统各有特色。有些部族观察的是 Puanga，也就是参宿七。" },
  { start: 43.030, text: "把惠灵顿和北京放在同一时刻看。两地的地平线和天色不同。在北京的冬季夜晚，也有机会找到昴星团。" },
  { start: 51.480, text: "现在试着换时间和地点。先看昴星团在地平线上方还是下方，再看天够不够暗。" },
];

export const matarikiStoryGuide = {
  id: "story-matariki",
  title: "昴星团迎来毛利新年",
  cues,
  beats,
  narration: beats.map(({ text }) => text).join(""),
};
