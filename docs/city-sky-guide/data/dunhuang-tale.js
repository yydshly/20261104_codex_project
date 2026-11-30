// Cue times follow the concatenated MiniMax audio, including the practice pause.
const cues = {
    archive: 0.000,
    highlight: 5.740,
    compare: 10.340,
    sky: 17.810,
    pointer: 21.127,
    practice: 30.647,
    hold: 33.587,
    finish: 37.787,
    end: 46.327,
};

const beats = [
  ["archive", "这幅是敦煌星图的北天极图。原卷里，还能认出北斗。"],
  ["highlight", "看圈起来的地方。勺身连着斗柄，就是古人画的北斗。"],
  ["compare", "现在对照现代星图。两幅图的方向和比例有差别，试着按斗形认出同一组星。"],
  ["sky", "用今天的星图，先找斗口不连斗柄的两颗星。"],
  ["pointer", "从天璇经过天枢，再延长约五倍两星间距，就来到北极星附近。往下看到地平线，那里大致是北方。"],
  ["practice", "现在自己拖动星图，沿斗口再找一次。"],
  ["finish", "最后切到你的城市。北斗的位置随地点和时刻而变。先看它是否在地平线上方，再到户外找找看。"],
].map(([cue, text]) => ({ start: cues[cue], text }));

export const dunhuangGuide = {
  id: "story-dunhuang",
  title: "从敦煌星图找到今晚的北斗",
  cues,
  beats,
  narration: beats.map(({ text }) => text).join(""),
};
