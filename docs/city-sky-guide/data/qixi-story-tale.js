// Cue times follow the concatenated MiniMax audio, including the practice pause.
const cues = {
  vega: 0.000,
  triangle: 6.350,
  poem: 23.565,
  rays: 40.452,
  rotate: 55.212,
  finish: 70.722,
  end: 76.482,
};

const beats = [
  { start: 0.000, text: "先看北京夏末的夜空。抬头看高处，那颗很亮的星叫织女星。" },
  { start: 6.350, text: "织女星是夏季大三角里最亮的一角。" },
  { start: 9.995, text: "现在找第二颗亮星，牛郎星。" },
  { start: 12.645, text: "第三颗是天津四。把这三个亮点连起来，就是夏季大三角。" },
  { start: 18.485, text: "天空足够暗时，你还可以在织女星和牛郎星之间看到银河的光带。" },
  { start: 23.565, text: "《诗经》的《大东》里，已经写到织女和牵牛。" },
  { start: 26.975, text: "到《迢迢牵牛星》，诗里写两人隔着一道天河，彼此望着，却说不上话。" },
  { start: 35.053, text: "后来民间流传，七月初七，喜鹊搭起一座桥，让两人在银河上相会。" },
  { start: 40.452, text: "现在从地球视角拉远。织女星离我们大约二十五光年。光年是光走一年的距离。" },
  { start: 46.512, text: "牛郎星更近，离我们大约十七光年。" },
  { start: 49.632, text: "天津四远得多，在千光年量级。不同研究给出的距离相差不少。" },
  { start: 55.212, text: "现在试着拖动画面。换个方向，三颗星在你眼里排出的形状也变了。" },
  { start: 64.742, text: "打开从地球指向三颗星的视线，再回到地球视角，就又能认出那个三角。" },
  { start: 70.722, text: "现在可以换成你的城市和时刻。先认三颗亮星，再找银河两岸的故事。" },
];

export const qixiStoryGuide = {
  id: "story-qixi",
  title: "银河两岸的七夕",
  cues,
  beats,
  narration: beats.map(({ text }) => text).join(""),
};
