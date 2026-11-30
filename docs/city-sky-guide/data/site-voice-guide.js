export const siteIntro = [
  {
    id: "site-overview",
    area: "tour",
    title: "认识星野手记",
    narration: "欢迎来到星野手记。这里的每片天空，都对应地球上的一个地点、一个时刻。现在抬头，我们先看看这张星图怎么用。",
  },
  {
    id: "site-observation",
    area: "sky",
    title: "抬头看城市星空",
    narration: "来到观星台，先沿着地平线转动视角，认出方向。再顺着画面抬头，对准一颗亮星。看到喜欢的星星，可以把那晚的星空留在观测手记里。",
  },
  {
    id: "site-learning",
    area: "learn",
    title: "转动地球，回到夜空",
    narration: "到了星图学堂，看脚下的地球慢慢转动。换到另一座城市抬头，地平线和能看见的星星也会变。现在回到夜空，我们从恒星和行星开始。",
  },
];

export const moduleVoice = {
  tour: {
    id: "module-tour",
    title: "认识星空导览",
    narration: "这是一趟跟着声音走的星空旅程。旁白提到哪颗星，画面就把它指出来。点开始完整导览，先分清恒星和行星，再一路拉远。",
  },
  sky: {
    id: "module-sky",
    title: "认识观星台",
    narration: "你现在站在星图里的观测点。先选城市和时间，再拖动夜空。点中一颗星，就能看到该朝哪边看、从地平线往上看多高。",
  },
  learn: {
    id: "module-learn",
    title: "认识星图学堂",
    narration: "欢迎来到星图学堂。先从银河系上方看，认出太阳系的位置。把镜头拉回北京的冬夜，沿地平线转向东南。再抬头找到猎户座的腰带三星，顺着虚线找到橙红色的参宿四。接下来，我们会走到你所在城市的今晚星空，看看该朝哪边找。",
    target: "#learn/stars/atlas/start",
    actionLabel: "继续参宿四导览",
  },
  journal: {
    id: "module-journal",
    title: "认识观测手记",
    narration: "观测手记帮你记住那一晚的星空。从观星台选中天体，点记录这次观测，就能把当时的地点、时间、星图和自己的照片留在一起。",
    target: "#sky",
    actionLabel: "去观星台找一颗星",
  },
  seasons: {
    id: "module-seasons",
    title: "认识四季星空",
    narration: "先看北京的夏夜。三颗亮星连在一起，是夏季大三角。再切到北京的冬夜，排成一线的三颗星，是猎户座的腰带。你也可以选个季节，拖动星空自己找。",
  },
  intro: {
    id: "module-intro",
    title: "认识星图",
    narration: "星图上的每个亮点，都对应抬头看去的一个方向。先沿地平线转身，读一读方位。现在抬头，看看星星离地平线有多高。拖动画面，你也能自己对准它。",
  },
  earth: {
    id: "module-earth",
    title: "认识地球与城市",
    narration: "同一个时刻，两座城市看到的天空会不同。转动地球，看看两个标出来的观测点。再看看右边的北极星高度。换一座对照城市，星星的位置也会变。",
  },
  constellations: {
    id: "module-constellations",
    title: "认识星座图鉴",
    narration: "全天图上，每一个轮廓都是一片星座天区。现在放大大熊座，看看金色的边界和里面的北斗七星。你也可以在列表里选一个星座，看看它的形状。",
  },
  stars: {
    id: "module-stars",
    title: "认识亮星图鉴",
    narration: "亮星图鉴给每颗亮星一张档案。打开北极星，看看它属于哪个星座、离我们多远。想找它时，点在三维观星台找它，就能回到自己的城市星空。",
  },
  solar: {
    id: "module-solar",
    title: "认识月球与行星",
    narration: "在这里，可以让月亮按真实的月相周期运行。看左侧月球绕着地球移动，再看右侧的月亮从半圆变成满月。下方也能查看肉眼可见的行星。",
  },
  scale: {
    id: "module-scale",
    title: "认识宇宙尺度",
    narration: "这里能逐个看宇宙里的东西。先转动地球，认出海洋和陆地。打开剖面，就能看见地壳、地幔和地核。再拉远到地月系统，看看月球在什么位置。你也可以继续走到银河系。",
    target: "#learn/scale/objects",
    actionLabel: "打开地球模型",
  },
  galaxies: {
    id: "module-galaxies",
    title: "发现仙女座星系",
    narration: "仙女座星系离我们约两百五十万光年。哈勃从多张底片认出一颗造父变星，利用亮暗周期估算距离。现在转动模型，看中央隆起、扁平的星盘和旁边的伴星系。",
  },
  "galaxy-milky-way": {
    id: "module-galaxy-milky-way",
    title: "从内部认识银河系",
    narration: "这条亮带，是盖亚从银河系内部测到的全天星光。伽利略用望远镜看出，这片光里有大量恒星。沙普利用球状星团推断太阳偏离银心。现在从侧面看，找找薄薄的星盘和太阳系的位置。",
  },
  "galaxy-m51": {
    id: "module-galaxy-m51",
    title: "发现涡状星系的旋臂",
    narration: "哈勃实拍里，涡状星系有两条卷曲的旋臂。一八四五年，帕森斯用望远镜认出旋涡，后来把它发表了。转一转模型，看扁平的星盘和伴星系。两个星系的引力相互作用，是解释旋臂特别显眼的一条线索。",
  },
  "galaxy-m87": {
    id: "module-galaxy-m87",
    title: "追到椭圆星系的中心",
    narration: "哈勃实拍里，椭圆星系有个亮中心，伸出一束喷流。一九一八年，柯蒂斯从底片认出了这个结构。转动模型，看看喷流从哪里发出。再看事件视界望远镜的观测，亮环包围的是黑洞的阴影。",
  },
  north: {
    id: "module-north",
    title: "在不同地点用星星找北",
    narration: "在北京，可以沿北斗的斗口找到北极星。到了新加坡，北极星几乎贴着地平线。到了悉尼，可以借南十字找到南，再转身面向北。",
  },
  stories: {
    id: "module-stories",
    title: "认识星空故事",
    narration: "这里能把故事和夜空对起来。选一篇故事，画面会打开对应的三维星空。你可以拖动夜空，再沿着标出的星线认路。",
  },
  photo: {
    id: "module-photo",
    title: "认识照片识星",
    narration: "这里用一张真实的猎户座照片练习识星。看照片上的三颗斜排亮星。点一个名字，照片会标出它的位置，也可以打开三维星空对照。",
  },
};

export const detailVoice = {
  "galaxies-practice": {
    id: "detail-galaxies-practice",
    title: "换个地点找 M31",
    narration: "先选一座城市，再改一下时间。表里的仰角低于零，说明星系的中心在地平线下。仰角为正的时候，还要看天黑了没有，视线有没有被挡住。",
  },
  "galaxy-milky-way-practice": {
    id: "detail-galaxy-milky-way-practice",
    title: "在银河系里找到太阳系",
    narration: "找出模型上标记的太阳系。拖动模型，从侧面看薄薄的星盘，再转回来，比一比太阳系和银心的位置。",
  },
  "galaxy-m51-practice": {
    id: "detail-galaxy-m51-practice",
    title: "对照照片里的旋臂和伴星系",
    narration: "拖动模型，找一条旋臂，再找旁边那团较小的伴星系。切回哈勃实拍，试着在照片里认出它们。",
  },
  "galaxy-m87-practice": {
    id: "detail-galaxy-m87-practice",
    title: "区分星系、喷流和黑洞阴影",
    narration: "先拖动模型，找出椭圆星系和它伸出的喷流。再打开时间线里的黑洞阴影图。那是中心极小的一块范围，和整座星系相差很多。",
  },
  "north-practice": {
    id: "detail-north-practice",
    title: "换个城市找真北",
    narration: "先试着换一座城市。看星图下方的读数，北极星离地平线有多高？如果看不到它，就看这个地点还能用哪组星来辨认方向。",
  },
  "sky-city": {
    id: "detail-sky-city",
    title: "选一座城市",
    narration: "先确认你站在哪里。点选择城市，选你所在的城市。星图会按这座城市和当前观测时间重新计算。",
  },
  "sky-find": {
    id: "detail-sky-find",
    title: "找一颗亮星",
    narration: "点找星。可以输入星名，也可以选列表里今晚能看见的亮星。有方位和仰角的结果，才在地平线以上。",
  },
  "sky-target": {
    id: "detail-sky-target",
    title: "对准这颗星",
    narration: "看选中天体的方向和仰角。点转向选中天体，镜头就会对过去。再拖动星空，试试从地平线自己找回去。",
  },
  "seasons-practice": {
    id: "detail-seasons-practice",
    title: "试着对照两个季节",
    narration: "先点夏季，找到三颗亮星。再点冬季，拖动星空，找排成一线的猎户座腰带。",
  },
  "chart-practice": {
    id: "detail-chart-practice",
    title: "试着读方位和仰角",
    narration: "先沿地平线转动，罗盘上的数字会变。再抬高视线，看仰角变大。按复位视角可以回来看原来的天空。",
  },
  "city-compare": {
    id: "detail-city-compare",
    title: "换一座城市做对照",
    narration: "打开对照城市，选一个更偏南的地方。两地的北极星高度有什么变化？试着转动地球，再对照右边的读数。",
  },
  "constellation-practice": {
    id: "detail-constellation-practice",
    title: "查找猎户座",
    narration: "在搜索框里输入猎户座，点开结果。先看边界，再看看里面三颗排成一线的星。",
  },
  "bright-star-practice": {
    id: "detail-bright-star-practice",
    title: "选一颗星看档案",
    narration: "选一颗想认识的星。看看它的颜色、星等和距离。如果想知道它现在在哪里，点在三维观星台找它。",
  },
  "earth-object": {
    id: "detail-earth-object",
    title: "转动地球",
    narration: "拖动这里的地球，转到你熟悉的一片陆地。蓝色是海洋，陆地分成好几片。转到背面，试试还能找到同一个位置吗？",
  },
  "earth-cutaway": {
    id: "detail-earth-cutaway",
    title: "打开地球剖面",
    narration: "点看地球内部。最外面是薄薄的地壳，下面厚厚的一层是地幔，最里面是地核。转动模型，可以从不同角度看这些层。",
  },
  "earth-moon": {
    id: "detail-earth-moon",
    title: "拉远到地月系统",
    narration: "点拉远到地月系统。蓝色的是地球，浅灰色的是月球。拖动模型看看月球的位置，再读一读标出的平均距离。",
  },
  "moon-interaction": {
    id: "detail-moon-interaction",
    title: "把月相拨到满月",
    narration: "先看日地月的三维轨道。金色的是太阳，蓝色的是地球。现在把时间拨到满月。留意地球和月球怎样排列。你可以继续拖动时间，或者转动模型换个角度。",
  },
  "story-north": {
    id: "detail-story-north",
    title: "试着用北斗找北",
    narration: "我们试着跟北斗找北。勺口的两颗星叫天璇和天枢。沿着从天璇经过天枢的方向延伸约五倍，就能找到北极星。拖动夜空，看看连线怎样帮助你找方向。",
  },
  "orion-practice": {
    id: "detail-orion-practice",
    title: "在照片里找猎户座腰带",
    narration: "先看猎户座的腰带，三颗亮星排成一条斜线。点亮参宿一，看看它在照片中的位置。现在关掉标注，你也试着找回这三颗星。",
  },
};
