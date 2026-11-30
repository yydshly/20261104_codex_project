export const scaleLessonSteps = [
  {
    name: "日地距离",
    question: "阳光多久到地球？",
    answer: "约 8 分 20 秒",
    cue: "虚线连着太阳和地球。先把这段平均距离当作一格。",
    elements: {
      flat: [
        { label: "金色圆", description: "太阳，阳光从这里出发。", color: "#ffce85" },
        { label: "蓝色圆", description: "地球，接收阳光的一端。", color: "#8bc6ef" },
        { label: "下方刻度线", description: "两端对应太阳和地球，量的是平均日地距离。", color: "#8fb0cd" },
      ],
      spatial: [
        { label: "金色球与蓝色球", description: "金色是太阳，蓝色是地球。", color: "#ffd387" },
        { label: "两球间的刻度线", description: "量的是平均日地距离，约 1 天文单位。", color: "#b1c2d7" },
        { label: "淡蓝椭圆", description: "辅助辨认三维转动方向的参考线。", color: "#6a89a6" },
      ],
    },
  },
  {
    name: "行星轨道",
    destination: "到海王星",
    question: "阳光到海王星要多久？",
    answer: "约 4 小时 10 分钟",
    cue: "图里那圈蓝色轨道属于海王星。用刚才的日地距离量，从太阳到这里约有 30 格。",
    elements: {
      flat: [
        { label: "中央金点", description: "太阳，八颗行星的轨道都围绕它。", color: "#ffce85" },
        { label: "彩色小点", description: "示意行星所在的位置，标出的蓝点是地球。", color: "#89c9ee" },
        { label: "一圈圈椭圆", description: "行星绕太阳的轨道，最外层浅蓝圈属于海王星。", color: "#9bbee8" },
        { label: "下方刻度线", description: "从中央的太阳量到海王星轨道。", color: "#8fb0cd" },
      ],
      spatial: [
        { label: "中央金球", description: "太阳，距离测量的起点。", color: "#ffd387" },
        { label: "彩色小球", description: "八颗行星，球的位置为轨道上的示意位置。", color: "#89c9ee" },
        { label: "同心轨道圈", description: "从斜角看这些轨道会像椭圆，最外层浅蓝圈属于海王星。", color: "#98b9ef" },
        { label: "刻度虚线", description: "沿轨道平面从太阳量到最外圈。", color: "#b1c2d7" },
      ],
    },
  },
  {
    name: "比邻星",
    destination: "到比邻星",
    question: "下一颗恒星离太阳多远？",
    answer: "光要走约 4.24 年",
    cue: "左边还是太阳，右边是比邻星。光走一年经过的距离，叫一光年。",
    comparison: "这段距离约是太阳到海王星轨道的 9,000 倍。上一段缩到几乎贴着起点。",
    elements: {
      flat: [
        { label: "金色亮点", description: "太阳，也是我们太阳系的恒星。", color: "#ffce85" },
        { label: "红橙亮点", description: "比邻星，距离太阳最近的另一颗恒星。", color: "#f3a48d" },
        { label: "下方刻度线", description: "量的是两颗恒星之间的距离，约 4.24 光年。", color: "#8fb0cd" },
      ],
      spatial: [
        { label: "金球与红橙球", description: "金球是太阳，红橙球是比邻星。", color: "#dc956a" },
        { label: "两球间的刻度线", description: "两颗恒星相隔约 4.24 光年。", color: "#b1c2d7" },
        { label: "淡蓝椭圆", description: "辅助辨认三维转动方向的参考线。", color: "#6a89a6" },
      ],
    },
  },
  {
    name: "银河系",
    destination: "看整个银河系",
    question: "整个银河系有多宽？",
    answer: "主盘横跨约 10 万光年",
    cue: "金点是太阳系。这里沿着银盘从一侧量到另一侧。接下来用这个宽度当作一格。",
    comparison: "太阳到比邻星的距离放到这把尺子上，几乎缩成起点的一个点。",
    elements: {
      flat: [
        { label: "旋涡状光点", description: "银河系主盘里的恒星分布示意。", color: "#b2c7dc" },
        { label: "中心亮点", description: "银心，也就是银河系的中心。", color: "#f8e3cb" },
        { label: "偏离中心的金点", description: "太阳系所在的位置，我们就住在这里。", color: "#ffce85" },
        { label: "下方刻度线", description: "从主盘一侧量到另一侧，得到主盘直径。", color: "#8fb0cd" },
      ],
      spatial: [
        { label: "扁平旋涡", description: "银河系的主盘，转到侧面可以看出它很薄。", color: "#dce6f6" },
        { label: "中心亮点", description: "银心，也就是银河系的中心。", color: "#ebd9b6" },
        { label: "偏离中心的金球", description: "太阳系在银河系里的位置。", color: "#ffd387" },
        { label: "横跨圆盘的刻度线", description: "沿主盘量出的直径约 10 万光年。", color: "#b1c2d7" },
      ],
    },
  },
  {
    name: "仙女座星系",
    destination: "到另一个星系",
    question: "仙女座星系有多远？",
    answer: "距地球约 250 万光年",
    cue: "左边的蓝点是银河系里的地球。沿着尺子往右，就量到了 M31。",
    comparison: "短条的长度是银河系主盘的宽度。用同样的尺子量到 M31，长条约占 25 格。",
    elements: {
      flat: [
        { label: "左侧光盘", description: "银河系，光盘上的蓝点标出地球。", color: "#8bc6ef" },
        { label: "右侧暖色光盘", description: "仙女座星系 M31，是另一个星系。", color: "#f2d2a2" },
        { label: "下方刻度线", description: "从地球量到 M31 中心。这段距离约等于 25 个银河系主盘的宽度。", color: "#8fb0cd" },
      ],
      spatial: [
        { label: "偏蓝光盘与蓝球", description: "光盘是银河系，蓝球标出地球所在的一端。", color: "#7db7ef" },
        { label: "偏金光盘", description: "仙女座星系 M31，刻度线指向它的中心。", color: "#e9d8ba" },
        { label: "星系之间的刻度线", description: "从地球到 M31 约 250 万光年，分成 25 格供对照。", color: "#b1c2d7" },
      ],
    },
  },
  {
    name: "回到地球",
    destination: "回地球看方向",
    question: "星图上该往哪儿找 M31？",
    answer: "在仙女座这片天区里",
    cue: "金色边界圈出仙女座，蓝圈标出 M31 的方向。星图把远近不同的天体投到同一片天空上。",
    elements: {
      flat: [
        { label: "金色边界", description: "仙女座在全天所占的一块天区。", color: "#e7c68c" },
        { label: "蓝色小圆圈", description: "从地球望向仙女座星系 M31 的方向。", color: "#90d6f6" },
        { label: "亮点与浅蓝折线", description: "亮点是恒星，折线连接其中几颗，帮助认出仙女座的图案。", color: "#8ecef2" },
      ],
      spatial: [
        { label: "淡蓝球面网格", description: "用一个球面记录从地球朝四周看的方向。", color: "#698ead" },
        { label: "球面上的小亮点", description: "恒星在天空中的方向。远近不同的恒星画在同一球面上。", color: "#e6f0ff" },
        { label: "金色边界", description: "仙女座在球面上所占的天区。", color: "#efd399" },
        { label: "蓝色小圆圈", description: "M31 的方向。旋转到有金色边界的一侧就能看到它。", color: "#95d7f4" },
      ],
    },
  },
];
