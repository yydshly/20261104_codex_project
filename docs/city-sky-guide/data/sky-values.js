// Every source belongs to a named observation, historical record or cultural tradition.
// The 3D scenes are explanatory models; they do not reconstruct local weather or a person's memories.
export const SKY_VALUE_SOURCES = [
  { id: "hko-terms", title: "香港天文台 · 二十四节气", url: "https://www.hko.gov.hk/sc/gts/time/24solarterms.htm", kind: "天文与历法" },
  { id: "nasa-seasons", title: "NASA · 季节为什么变化", url: "https://spaceplace.nasa.gov/seasons/en/", kind: "科学解释" },
  { id: "nasa-moon", title: "NASA · 月相", url: "https://science.nasa.gov/moon/moon-phases/", kind: "科学解释" },
  { id: "polynesian-wayfinding", title: "波利尼西亚航海学会 · 传统航海", url: "https://hokulea.com/polynesian-wayfinding/", kind: "实践与传承" },
  { id: "su-shi", title: "香港教育局 · 苏轼诗词与兄弟亲情", url: "https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/chinese-culture/2025/2526_Classic_sayings_Brief_ul.pdf", kind: "文学资料" },
  { id: "qixi", title: "日本国家文化资源平台 · 七夕", url: "https://jpsearch.go.jp/en/gallery/ndl-VxzwXVG0O2N", kind: "文化资料" },
  { id: "matariki", title: "新西兰 Te Papa 博物馆 · 在家庆祝 Matariki", url: "https://www.tepapa.govt.nz/digital-museum/explore-digital-museum/matariki-maori-new-year/how-celebrate-matariki/how-celebrate", kind: "文化传统" },
  { id: "dunhuang", title: "国际敦煌项目 · 敦煌星图", url: "https://idp.bl.uk/discover/learning/chinese-astronomy/articles/the-chinese-sky/the-dunhuang-star-atlas/", kind: "馆藏与研究" },
  { id: "emu", title: "悉尼植物园 · 原住民的季节知识", url: "https://www.botanicgardens.org.au/teachers-and-schools/teacher-resources/primary-learning-resources/aboriginal-seasons/seasons", kind: "地方知识" },
  { id: "nasa-galileo", title: "NASA · 伽利略发现木星卫星", url: "https://www.nasa.gov/history/410-years-ago-galileo-discovers-jupiters-moons/", kind: "科学史" },
  { id: "nasa-hubble", title: "NASA · 从造父变星认识银河系之外的宇宙", url: "https://science.nasa.gov/missions/hubble/nasa-celebrates-edwin-hubbles-discovery-of-a-new-universe/", kind: "科学史" },
  { id: "nasa-elements", title: "NASA · 我们身体中的元素从哪里来", url: "https://science.nasa.gov/image-article/apod-2026-september-14-where-your-elements-came-from/", kind: "科学解释" },
  { id: "nasa-crab", title: "NASA · 蟹状星云与 1054 年客星", url: "https://science.nasa.gov/missions/hubble/peering-into-the-heart-of-the-crab-nebula/", kind: "观测与科学史" },
  { id: "aavso", title: "AAVSO · 如何开始变星观测", url: "https://aavso.org/getting-started/", kind: "公众科学" },
  { id: "globe-night", title: "国际天文学联合会 astroEDU · Globe at Night 观测指南", url: "https://astroedu.iau.org/activities/globe-at-night-activity-guide/", kind: "公众科学" },
  { id: "globe-clouds", title: "GLOBE Observer · 云的观测与卫星对照", url: "https://www.globe.gov/en/web/globe-observer/do-globe-observer/clouds/science", kind: "公众科学" },
  { id: "nps-darkness", title: "美国国家公园管理局 · 自然夜空与生态", url: "https://www.nps.gov/subjects/nightskies/natural.htm", kind: "环境与生态" },
];

export const SKY_VALUE_THEMES = [
  {
    id: "life", title: "生活与时节", summary: "看懂昼夜、季节和月相，把天空与每天的生活对上。",
    question: "天空怎样帮助人安排生活？", color: "#e6ba75", icon: "sunrise",
    action: { label: "在四季星空里比较", href: "#learn/seasons" },
    task: { kind: "observe", title: "留意今天何时天黑", instruction: "回到你选的城市，比较今天与另一个季节的日落和星空。户外看到的天色还会受天气与周围灯光影响。", prompt: "最近一次感到白天变长或变短，是在什么场景？", placeholder: "例如：下班走出地铁时，天已经黑了。" },
    steps: [
      { id: "value-life-seasons", title: "日照把季节带到身边", scene: "earth", focus: "seasons", fact: "科学解释", narration: "先看太阳照着地球。地球转动，让一座城市经历白天和黑夜；地轴倾斜着绕太阳运行，又让不同季节的日照长短改变。你放学或下班时，天色为什么和上个月不同，可以从这里开始理解。", evidence: "昼夜与地球自转有关；季节变化主要由地轴倾斜及地球公转造成，南北半球季节相反。", sourceIds: ["nasa-seasons"] },
      { id: "value-life-calendar", title: "人们把天象编进日历", scene: "earth", focus: "solar-terms", fact: "天文与历史", narration: "沿着地球一年的轨道走，看看不同月份太阳照向哪里。古人长期观察这些规律，把太阳周年运动划成二十四节气，安排农时和节日。节气名称带着古代中原的气候经验，换到别的城市，还要看当地的实际天气。", evidence: "二十四节气按太阳黄经每十五度划分。部分节气名称反映古代中原地区的天气和农业活动。", sourceIds: ["hko-terms"] },
      { id: "value-life-moon", title: "月亮也有自己的时间表", scene: "moon", focus: "moon-phases", fact: "科学解释", narration: "再看月球绕着地球移动。阳光始终照亮它的一半，我们看见的亮面比例却在改变，这就是月相。想带家人赏月，除了圆不圆，还要看看你所在城市的月出时间、月亮高度和云量，把日历变成一次能出门的安排。", evidence: "月相由太阳、地球、月球的相对位置决定。是否适合现场观看，还受月亮高度、天气和遮挡影响。", sourceIds: ["nasa-moon"] },
    ],
  },
  {
    id: "feelings", title: "情感与挂念", summary: "借月亮与星辰表达牵挂、等待、纪念和愿望。",
    question: "抬头时，你会想起谁？", color: "#b9a8ed", icon: "heart",
    action: { label: "走进七夕的星空", href: "#learn/stories/qixi" },
    task: { kind: "reflection", title: "给这一晚留一句话", instruction: "想起一个人、一个地方，或者一个愿望。可以写下，也可以只在心里停留片刻。这里没有预设的正确情绪。", prompt: "如果把今晚的天空留给一个人，你想说什么？", placeholder: "写给远方的人，也可以写给以后的自己。" },
    steps: [
      { id: "value-feelings-moon", title: "月亮照见远方的亲人", scene: "moon", focus: "moon-earth", fact: "文学与亲情", narration: "看这轮月亮，再想想它照着的地球。苏轼写水调歌头时，序里说兼怀子由，牵挂的是弟弟。月亮可以陪人表达思乡和亲情。两地能否同时看见它，要分别核对时间、地平线和天气，文学里的挂念则不必等待条件齐全。", evidence: "《水调歌头》序有“兼怀子由”，关联苏轼对弟弟苏辙的思念。共同观看需另核对两地观测条件。", sourceIds: ["su-shi", "nasa-moon"] },
      { id: "value-feelings-qixi", title: "银河两侧的等待与心愿", scene: "stars", focus: "vega-altair", fact: "文化传统", narration: "认出银河两侧的织女星和牛郎星。故事把它们写成等待相聚的人，寄托离别、坚持与重逢。七夕也联系乞巧和技艺进步；到了日本，人们把心愿写在短册上。星星承载了愿望，愿望仍需要我们在生活中行动。", evidence: "牛郎织女的相会属于传说；七夕还包含祈愿织作、书写等技艺精进的传统。", sourceIds: ["qixi"] },
      { id: "value-feelings-matariki", title: "纪念过去，也照顾未来", scene: "stars", focus: "pleiades", fact: "毛利文化传统", narration: "现在看这一小簇星，它在天文学里叫昴星团，在许多毛利传统里叫 Matariki。家人会在这个时节纪念离世的亲人、相聚用餐，也谈来年的希望。不同部族的习俗各有特色，我们沿着具体来源，理解他们怎样记住与挂念。", evidence: "Te Papa 将 Matariki 的家庭活动概括为纪念逝者、庆祝当下与规划未来；不同部族存在地域差异。", sourceIds: ["matariki"] },
    ],
  },
  {
    id: "culture", title: "文化与记忆", summary: "同一片天空，可以读出不同地方的人怎样生活和讲述。",
    question: "同一片星空，为何有不同故事？", color: "#d8a678", icon: "scroll-text",
    action: { label: "打开敦煌星图的故事", href: "#learn/stories/dunhuang" },
    task: { kind: "reflection", title: "收集一个家乡的叫法", instruction: "可以问问长辈怎样称呼一颗星、一个星群或一种天象。记录讲述者与地方，保留不同版本；个人回忆和文献依据分开标注。", prompt: "你家乡怎样称呼这些星星？是谁讲给你的？", placeholder: "例如：外婆说……，那是在……" },
    steps: [
      { id: "value-culture-chart", title: "古人把自己的世界画上天空", scene: "stars", focus: "dunhuang", fact: "历史文献", narration: "看看星点之间连出的图案。敦煌星图保存了唐代中国的星官体系，天空里有宫室、器物和官员，也有当时对征兆的解释。它既留下认真观测的痕迹，也留下那个时代理解社会与宇宙的方式，今天可以对照原件慢慢读。", evidence: "敦煌星图保存十三幅星图，包含大量有名称的星官；同卷还包含占候文本。历史信仰不等于天体决定人事。", sourceIds: ["dunhuang"] },
      { id: "value-culture-emu", title: "暗处也可以组成一幅图", scene: "galaxy", focus: "emu", fact: "地方文化知识", narration: "转向银河的暗带，先别只看亮星。有些澳洲原住民传统会用暗区辨认天上的鸸鹋。悉尼植物园介绍的 Wiradjuri 季节知识，把它的变化与鸸鹋繁殖阶段联系起来。这里要记住具体社群和地方，每种传统都有自己的背景。", evidence: "Wiradjuri 的季节资料将天上鸸鹋与鸸鹋的生命周期相联系；不能将一个社群的解释概括为所有原住民传统。", sourceIds: ["emu"] },
      { id: "value-culture-wayfinding", title: "知识沿着航路传给下一代", scene: "earth", focus: "navigation", fact: "实践与传承", narration: "把视线从海岛移到海面和星空。太平洋航海者综合星辰升落、太阳、涌浪和其他自然线索认路。现代航海者继续向老师学习，再训练下一代。掌握这些知识，也让人重新连接祖先走过的航路，以及自己称作家园的地方。", evidence: "波利尼西亚航海学会记录了 Mau Piailug、Nainoa Thompson 及传统航海传承；导航需综合多种自然线索。", sourceIds: ["polynesian-wayfinding"] },
    ],
  },
  {
    id: "exploration", title: "人类探索", summary: "沿着观测、证据和推理，追问我们的位置与来处。",
    question: "我们凭什么知道宇宙是这样？", color: "#79bcd9", icon: "telescope",
    action: { label: "跟着证据探索星系", href: "#learn/galaxies/journey" },
    task: { kind: "reflection", title: "带着一个问题继续探索", instruction: "先分清亲眼观察、仪器测量和模型推断。在星系导览中，留意一次发现使用了什么证据，哪些地方还需要继续研究。", prompt: "你最想弄清哪个结论，以及它的证据？", placeholder: "例如：为什么能从亮度变化推算距离？" },
    steps: [
      { id: "value-exploration-galileo", title: "位置变了，原来的解释也要改", scene: "stars", focus: "galileo", fact: "科学史", narration: "把注意力放到木星和旁边的小光点。伽利略连续观察它们的位置变化，认识到这些是绕木星运行的卫星。有天体围着地球以外的对象运动，这项证据挑战了原来的解释。发现从认真比较开始，也需要愿意修正自己的判断。", evidence: "1610 年伽利略通过连续观测认出木星卫星。它们提供了并非所有天体都围绕地球运动的证据。", sourceIds: ["nasa-galileo"] },
      { id: "value-exploration-distance", title: "一颗会变亮的星，拓宽了宇宙", scene: "galaxy", focus: "andromeda", fact: "科学史", narration: "再拉远到银河系之外。勒维特发现造父变星的周期与光度有关，后来哈勃利用仙女座中的这类恒星测距，帮助确认它是另一座星系。远处没有可以伸过去的尺子，人们用可检验的规律，一步步建立测量的方法。", evidence: "造父变星的周期—光度关系为测距提供基础，哈勃对仙女座变星的观测帮助确立银河系外星系的尺度。", sourceIds: ["nasa-hubble"] },
      { id: "value-exploration-origin", title: "我们和星星有物质上的联系", scene: "stars", focus: "elements", fact: "科学解释", narration: "回到一颗恒星身边，想想身体里的碳和氧。它们的来源与更早的恒星演化有关；氢主要来自早期宇宙，不同元素有不同形成路径。研究星星让我们追问自己的来处，也让遥远的光和眼前的生命，建立起可以研究的联系。", evidence: "元素具有不同宇宙来源：氢主要来自早期宇宙，碳、氧等与恒星核合成有关，不能将全部元素归为超新星产物。", sourceIds: ["nasa-elements"] },
    ],
  },
  {
    id: "participation", title: "参与与发现", summary: "留下自己的观察，练习判断，也认识公众科学。",
    question: "普通人的观察能留下什么？", color: "#8ccbb8", icon: "notebook-pen",
    action: { label: "去观星台记录一次", href: "#sky/tonight" },
    task: { kind: "observe", title: "记录一次真实的看到或没看到", instruction: "到观星台选择地点、时间和目标，把实际情况记入观测记录。模拟练习、肉眼观察和相机拍摄应分别记录；看不见时也写下原因。下方保存的是学习随想，实地结果请到观星台记录。", prompt: "你准备怎样观察，还需要记录哪些条件？", placeholder: "日期、地点、目标、方式，以及需要留意的云量与遮挡。" },
    steps: [
      { id: "value-participation-record", title: "一次记录，可以被后来者重新理解", scene: "stars", focus: "crab-nebula", fact: "观测与科学史", narration: "看向天关附近。公元一零五四年，人们记下了一颗突然出现的客星；今天的天文学把相关记录与蟹状星云联系起来。记录者当时未必知道全部原因，留下时间、位置和变化，却让后来的研究有机会接着往前走。", evidence: "1054 年客星记录与蟹状星云超新星遗迹有关，历史观测可为现代研究提供时间信息。", sourceIds: ["nasa-crab"] },
      { id: "value-participation-variable", title: "普通人也能学习怎样测量", scene: "stars", focus: "variable", fact: "公众科学", narration: "把一颗会变化的星和附近参考星放在一起，学习比较它们的亮度。AAVSO 提供入门方法，让公众按规范提交观测。这里展示的是认识测量的第一步；想参加研究，还要学习校准、误差与项目要求，让数据能够被别人理解和检查。", evidence: "AAVSO 提供变星观测、参考星及数据提交指导。随手拍或体验记录不自动成为经过校准的科研数据。", sourceIds: ["aavso"] },
      { id: "value-participation-clouds", title: "阴天也能认真观察天空", scene: "earth", focus: "clouds", fact: "公众科学", narration: "现在把注意力放到地球的大气和云。GLOBE Observer 邀请公众记录地面看见的云，并与卫星观测对照。天气、月光和遮挡都值得写进手记。一次没有看到星星的经历，也可以帮助你更准确地描述现场，准备下一次观察。", evidence: "GLOBE Clouds 将地面云观测与卫星数据对照。星体不可见的原因需要结合现场条件判断。", sourceIds: ["globe-clouds"] },
    ],
  },
  {
    id: "stewardship", title: "夜空与家园", summary: "理解城市灯光与自然黑夜，关心我们共同生活的地方。",
    question: "为什么有些地方能看到更多星星？", color: "#a4b8dc", icon: "leaf",
    action: { label: "回到当地观星台", href: "#sky/tonight" },
    task: { kind: "compare", title: "比较两处真实的夜空", instruction: "在相近日期、天气和月光条件下，对比两个地点。先记下肉眼能辨认的星群和周围灯光，再讨论差异，避免用一次观察给地点下结论。", prompt: "你想比较哪两个地点，还需要控制哪些条件？", placeholder: "例如：小区与郊外；记录云量、月光、时间和遮挡。" },
    steps: [
      { id: "value-stewardship-visibility", title: "看不见，需要逐项找原因", scene: "stars", focus: "light-pollution", fact: "科学解释与观察方法", narration: "先看同一片星空，再比较明亮背景下留下的亮点。城市灯光会使暗星更难辨认，云、月光和地平线遮挡也会改变实际效果。画面是可见度的示意，我们要把这些因素分开检查，才知道现场为什么和星图不同。", evidence: "人工天光会降低暗弱星体的可见度。该演示不是实时云图，也不计算当前地点的实测极限星等。", sourceIds: ["nps-darkness", "globe-night"] },
      { id: "value-stewardship-ecology", title: "自然黑夜也是生命的环境", scene: "earth", focus: "night-earth", fact: "环境与生态", narration: "把镜头拉到地球的夜侧。黑夜里仍有许多生命在活动，自然的明暗节律是它们生活环境的一部分。国家公园把自然夜空视为需要保护的资源。理解夜间照明，也是在理解人与其他生命怎样共享这个地方。", evidence: "美国国家公园管理局将自然黑夜与夜空作为生态资源保护，关注人工照明对野生生物和自然过程的影响。", sourceIds: ["nps-darkness"] },
      { id: "value-stewardship-action", title: "把关心变成可以比较的记录", scene: "stars", focus: "dark-sky", fact: "公众科学与体验任务", narration: "最后回到你生活的地方。Globe at Night 让参与者按星图比较肉眼能看见的星，记录地点、时间和云量。你也可以先在手记里练习认真描述，再了解项目的正式方法。长期积累，才能更有依据地讨论身边夜空的变化。", evidence: "Globe at Night 提供统一观测方法；本页体验笔记不自动上传外部项目，也不等同经过审核的夜空质量数据。", sourceIds: ["globe-night"] },
    ],
  },
];

export function skyValueTheme(id) {
  return SKY_VALUE_THEMES.find((theme) => theme.id === id) ?? SKY_VALUE_THEMES[0];
}

export function skyValueSteps() {
  return SKY_VALUE_THEMES.flatMap((theme) => theme.steps.map((step, index) => ({
    ...step, themeId: theme.id, themeTitle: theme.title, color: theme.color, indexInTheme: index,
  })));
}
