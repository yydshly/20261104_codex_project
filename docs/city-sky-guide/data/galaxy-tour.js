// Cue times are measured in seconds against the generated MiniMax clips.
const galaxyDistanceCues = {
  earth: 0, solar: 4.500, milkyOut: 12.150, milkyWay: 17.760,
  fromEarth: 23.620, andromeda: 28.860, m51: 32.800, m87: 36.480,
  handoff: 40.950, end: 44.640,
};
const galaxyDistanceBeats = [
  ["earth", "先看这颗蓝色的行星。这里是地球，也是我们出发的地方。"],
  ["solar", "把镜头拉远。地球沿着轨道绕太阳运行。太阳和绕它转的行星，都在太阳系里。"],
  ["milkyOut", "再往外拉。太阳系缩成一个小点，银河系的星盘慢慢露出来。"],
  ["milkyWay", "太阳系在银河系的星盘里，离银河系中心约两万六千六百光年。"],
  ["fromEarth", "接下来去看银河系以外的星系。这三段距离，都从地球量起。"],
  ["andromeda", "从地球到仙女座星系，约两百五十万光年。"],
  ["m51", "从地球到涡状星系，约三千一百万光年。"],
  ["m87", "从地球到巨椭圆星系，约五千五百万光年。"],
  ["handoff", "现在回到银河系。先看看我们是怎么认识这座星系的。"],
].map(([cue, text]) => ({ start: galaxyDistanceCues[cue], text }));

export const galaxyPrelude = [
  {
    id: "galaxy-intro-types",
    title: "转一圈，看懂星系形状",
    narration: "先把画面转到正面，再看侧面。旋涡星系有扁平的星盘，旋臂绕着中心展开。椭圆星系像一团鼓起来的星光，换个角度也没有清楚的旋臂。透镜星系有星盘和中央隆起，旋臂不明显，侧面像一枚透镜。最后看不规则星系，亮区散在各处，轮廓不对称。",
    cues: { overview: 0, spiral: 3.455, elliptical: 8.240, lenticular: 14.105, irregular: 20.212, end: 24.624 },
  },
  {
    id: "galaxy-intro-distances",
    title: "拉远，看四站的距离差",
    narration: galaxyDistanceBeats.map(({ text }) => text).join(""),
    cues: galaxyDistanceCues,
    beats: galaxyDistanceBeats,
  },
];

const milkyWayCues = {
  band: 0, disk: 5.205, thin: 14.030,
  parallax: 17.823, shift: 25.407, drag: 31.913, hold: 43.208,
  points: 47.608, arms: 57.663,
  shapley: 67.047, sunCross: 71.446, clusterCenter: 73.141,
  s2: 80.831, s2Angle: 89.391,
  s2Spectrum: 96.451, s2Red: 101.321, s2Blue: 105.391, s2Velocity: 110.881,
  s2Physical: 113.261, s2Scale: 125.551, s2Hold: 130.561,
  s2Unit: 135.061, s2Result: 139.461, solar: 149.861, end: 161.076,
};
const milkyWayBeats = [
  ["band", "先站在地球上看。夜空中横过的一条浅白光带，就是银河。"],
  ["disk", "现在把镜头抬高。刚才的光带，是因为我们在银河系里面，沿着盘面看过去，许多远近恒星的光叠在了一起。"],
  ["thin", "换到侧面看，恒星大多分布在扁薄的银盘里。"],
  ["parallax", "要给银盘画地图，得先量出星星有多远。地球绕太阳公转，隔半年就到轨道另一侧。"],
  ["shift", "从两侧看同一颗近星，它在远处背景星前会挪一点。这就叫视差。"],
  ["drag", "沿着轨道拖动地球，从一侧到另一侧。盯住近处的亮星，看看它相对背景星偏了多少。偏得越多，这颗星就越近。"],
  ["points", "把星星的方向和距离合起来，就能画出它在空间中的位置。这里每个亮点，都是用射电视差量过距离的恒星形成区。"],
  ["arms", "沿着这些点聚集的弧带拟合曲线，就能看出旋臂的走向。银河系远侧的测量点较少，那里的旋臂还在修正。"],
  ["shapley", "一九一八年，沙普利画出了球状星团的方向和距离。"],
  ["sunCross", "图上的十字是太阳。"],
  ["clusterCenter", "星团大多集中在太阳的一侧。沙普利由此推断，银心在人马座方向，离太阳很远。"],
  ["s2", "先看地球视角。蓝点是 S2 的实测星位。两次标出的位置，差约零点一八九角秒。"],
  ["s2Angle", "半长轴就是椭圆最长直径的一半。计入轨道倾斜，拟合出约零点一二五角秒。"],
  ["s2Spectrum", "现在看光谱。先找这条吸收线静止时的波长。"],
  ["s2Red", "向长波偏，是红移。这时，S2 正在远离我们。"],
  ["s2Blue", "向短波偏，是蓝移。这时，它正在靠近我们。"],
  ["s2Velocity", "光谱给出沿着视线的速度。"],
  ["s2Physical", "S2 绕一圈约十六年。同样的时间，轨道越大，速度就越快。把多次速度和星位一起拟合，实际半长轴约一千零二十三天文单位。"],
  ["s2Scale", "拖动同一条三维轨道。对照金色半长轴和它在蓝色平面上的投影。"],
  ["s2Unit", "在一秒差距外看，一个天文单位张开一角秒。"],
  ["s2Result", "一千零二十三天文单位，除以零点一二五角秒，约八千二百秒差距。换成光年，就是约两万六千六百光年。"],
  ["solar", "回到银河系地图。太阳在猎户臂，也叫本地臂，位于人马臂和英仙臂之间。从这里沿着标出的线，就能指向银心。"],
].map(([cue, text]) => ({ start: milkyWayCues[cue], text }));

export const galaxyTour = [
  {
    id: "galaxy-tour-milky-way",
    caseId: "milky-way",
    title: "从银河光带量到太阳的位置",
    narration: milkyWayBeats.map(({ text }) => text).join(""),
    evidence: "shapley",
    cues: milkyWayCues,
    beats: milkyWayBeats,
  },
  {
    id: "galaxy-tour-andromeda",
    caseId: "andromeda",
    title: "用变星量出另一座星系",
    narration: "拉远到银河系之外。眼前是离地球约两百五十万光年的仙女座星系。哈勃在多张底片上认出了造父变星，用它的明暗周期估算距离。这个距离把仙女座星系放在了银河系之外。转动模型，看中央隆起、扁平的星盘和旁边的伴星系。",
    evidence: "hubble",
    cues: { arrival: 3.9, evidence: 6.19, model: 14.68, end: 19.944 },
  },
  {
    id: "galaxy-tour-m51",
    caseId: "m51",
    title: "从图纸上认出旋臂",
    narration: "再把视野拉远，来到距地球约三千一百万光年的涡状星系。帕森斯用望远镜辨认出弯曲的旋臂，把观测画进论文。哈勃的实拍还记录了旁边的伴星系。现在转到侧面，看看旋臂怎样铺在薄薄的星盘里。",
    evidence: "rosse",
    cues: { arrival: 3.7, evidence: 5.31, model: 12.63, end: 16.704 },
  },
  {
    id: "galaxy-tour-m87",
    caseId: "m87",
    title: "从喷流追到黑洞阴影",
    narration: "继续拉远，来到约五千五百万光年外的巨椭圆星系。事件视界望远镜通过毫米波观测，分辨出中心的亮环和黑洞阴影。转动模型，看喷流怎样从椭球的中心伸出。每看远一点，我们就看到了更早以前的星光。",
    evidence: "eht",
    cues: { arrival: 3.74, evidence: 5.74, model: 11.53, end: 18.9 },
  },
];
