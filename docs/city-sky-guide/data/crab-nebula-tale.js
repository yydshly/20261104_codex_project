// Cue times follow the MiniMax audio for each exhibit chapter.
const cues = {
    sky: 0.000,
    record: 9.110,
    align: 18.380,
    photo: 28.290,
    evidence: 36.710,
    finish: 56.440,
    end: 65.000,
};

const beats = [
  ["sky", "先看北京一月的夜空。在金牛座里，找到天关。记住它的位置，宋代的观测也用这颗星作参照。"],
  ["record", "一零五四年，宋代史书记录了一颗突然出现的客星，靠近天关。它亮到白天也能看见，后来渐渐淡去。"],
  ["align", "回到现代星图。从天关往西北移大约一度，就到了蟹状星云的位置。你可以切换视图，也可以拖动星图对照。"],
  ["photo", "现在看哈勃望远镜拍下的蟹状星云。画面中这些细丝是气体，来自恒星爆炸后抛出的物质。"],
  ["evidence", "拖动分界线，对照哈勃相隔二十五年拍的两张照片。气体细丝往外移了。用这种变化可以估计爆发年代，推算时还要考虑膨胀速度的变化。方向和年代两条线索，都支持它是那颗客星的遗迹。"],
  ["finish", "回到你的城市星图，可以先找天关。蟹状星云很暗，实际观测通常需要较暗的天空和望远镜。"],
].map(([cue, text]) => ({ start: cues[cue], text }));

export const crabNebulaGuide = {
  id: "story-crab-nebula",
  title: "天关客星与蟹状星云",
  cues,
  beats,
  narration: beats.map(({ text }) => text).join(""),
};
