// Cue times follow the concatenated MiniMax audio, including the practice pause.
const cues = {
    winter: 0.000,
    chinese: 8.610,
    summer: 24.230,
    greek: 32.100,
    compare: 43.730,
    practice: 55.230,
    end: 69.190,
};

const beats = [
  ["winter", "先看北京一月的夜空。三颗排成一线的亮星，是猎户座的腰带。附近偏红的那颗亮星，叫参宿四。"],
  ["chinese", "《左传》里说，阏伯和实沈是兄弟。两人总争斗，就被迁到两地，一个主辰，一个主参。杜甫后来写，人生不相见，动如参与商。他借参商，说故人很难相见。"],
  ["summer", "换到同一时间的七月夜里。镜头转向天蝎座。偏红的那颗亮星叫心宿二，位置像蝎子的心。"],
  ["greek", "古地中海流传着一种说法。猎人俄里翁夸口能杀尽地上的动物，大地女神盖娅派来一只蝎子。传说蝎子升起时，猎人就落下。"],
  ["compare", "两次都选北京晚上九点。地球绕太阳公转，冬夜和夏夜朝向的天空不同。有些地点和时刻，两颗亮星也会同时在地平线上方。"],
  ["practice", "换一换日期和时刻，再对照北京和悉尼。这里都用北京时间。看看哪颗星在地平线上方，天色和遮挡也会影响你能不能看见它。"],
].map(([cue, text]) => ({ start: cues[cue], text }));

export const orionScorpiusGuide = {
  id: "story-orion-scorpius",
  title: "参商与俄里翁",
  cues,
  beats,
  narration: beats.map(({ text }) => text).join(""),
};
