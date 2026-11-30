// Cue times follow the concatenated MiniMax audio, including the practice pause.
const cues = {
  cross: 0.000,
  dark: 7.760,
  story: 19.180,
  compare: 42.270,
  practice: 55.360,
  end: 67.040,
};

const beats = [
  { start: 0.000, text: "先来到澳大利亚悉尼的冬夜。看南十字，十字架一和十字架二是长轴两端的亮星。" },
  { start: 7.760, text: "把视线移到南十字旁边的暗斑，那是煤袋暗星云。" },
  { start: 12.330, text: "这片尘埃遮住了后面许多星星的光，所以看起来很暗。尘埃前面的星星，依然可以看见。" },
  { start: 19.180, text: "在 Kamilaroi 和 Euahlayi 的一些传承里，煤袋是鸸鹋的头。沿银河的暗带看，还能认出它的脖子和身子。鸸鹋的轮廓，是由银河里的暗处组成的。" },
  { start: 31.260, text: "有一种说法，冬夜里的鸸鹋像在坐巢，人们把这和地面上雄鸟孵蛋的时节联系起来。不同地方传承的说法也有差别。" },
  { start: 42.270, text: "现在保持同一时刻，换到北京。刚才两颗参照星和煤袋的中心都落在地平线下。回到悉尼，要辨出银河里的暗带，也得找个光害少、天色够暗的地方。" },
  { start: 55.360, text: "现在自己换时间、换地点，再切换视图。先认南十字，再试着沿银河找出那片暗斑。" },
];

export const emuStoryGuide = {
  id: "story-emu",
  title: "银河的暗处藏着一只鸸鹋",
  cues,
  beats,
  narration: beats.map(({ text }) => text).join(""),
};
