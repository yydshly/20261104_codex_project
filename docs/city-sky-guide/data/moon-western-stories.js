// Western moon literature and one explicitly identified ancient myth version.
// Chinese paraphrases, interpretations and personal prompts are original to this
// project. They are never displayed as the historical author's own Chinese words.
const sources = {
  selene: {
    id: "selene-apollodorus-perseus",
    title: "伪阿波罗多洛斯《书库》1.7.5 · Perseus / 塔夫茨大学（Frazer 1921年英译）",
    url: "https://beta.perseus.tufts.edu/urn:cts:greekLit:tlg0548.tlg001.perseus-eng2/section:1.7.5/",
    kind: "古典原典 · 特定神话版本",
  },
  stevenson: {
    id: "stevenson-1885-upenn",
    title: "史蒂文森《儿童诗园》1885年版扫描 · 宾夕法尼亚大学（含 The Moon）",
    url: "https://web.english.upenn.edu/~cavitch/pdf-library/Stevenson_Child_s_Garden_of_Verses_1885.pdf",
    kind: "公版原作与出版记录",
  },
  stevensonText: {
    id: "stevenson-gutenberg",
    title: "Project Gutenberg · A Child’s Garden of Verses 公版全文",
    url: "https://www.gutenberg.org/ebooks/19722",
    kind: "公版原作",
  },
  shelley: {
    id: "shelley-poets",
    title: "美国诗人学会 · To the Moon [fragment] 原文（1824年发表、公版）",
    url: "https://poets.org/poem/moon-fragment/print",
    kind: "公版原作与发表记录",
  },
};

function story(step) {
  return {
    ...step,
    scene: "culture",
    cues: step.culture.frames.map((frame) => ({
      fraction: frame.at, label: frame.caption, view: "culture-" + frame.focus, focus: frame.focus,
    })),
  };
}

export const MOON_WESTERN_STEPS = [
  story({
    id: "moon-feelings-stevenson", theme: "family", title: "亲情 · 史蒂文森写给夜晚的月亮",
    kind: "西方公版诗歌 · 原作与文学理解",
    quote: "And flowers and children close their eyes",
    narration: "史蒂文森在儿童诗园中的月亮，把月面比作门厅的钟脸。月光越过街道、田野和港口，也照着树上安睡的鸟；结尾，孩子和花儿合上眼睛。我们沿着诗里的目光，从天空回到家门口。也许最温柔的亲情，就是在忙碌一天后，给家人留一句：晚安，今天辛苦了。",
    evidence: "《The Moon》收于1885年出版的《A Child’s Garden of Verses》，原作已进入公版。月面像钟脸、孩子与花儿闭眼均为诗中意象；月光来自反射太阳光。亲情与晚安的联系是本项目的原创阅读引导，不声称作者写诗时发生过一场具体的家庭告别或谈话，不推定写作地点。",
    sources: [sources.stevenson, sources.stevensonText],
    culture: {
      id: "stevenson", author: "罗伯特·路易斯·史蒂文森", work: "《The Moon》·《儿童诗园》",
      period: "苏格兰作家 · 诗集1885年出版", type: "poem", visual: "bedtime-poem", theme: "亲情",
      title: "从天空回到一句家人的晚安", places: [],
      frames: [
        { at: 0, quote: "The moon has a face\nlike the clock in the hall", kind: "公版原作摘句", caption: "诗中比喻 · 月面像门厅的钟脸", focus: "moon" },
        { at: 0.24, quote: "On streets and fields\nand harbour quays", kind: "公版原作摘句", caption: "诗里的目光 · 街道、田野与港口", focus: "relationship" },
        { at: 0.43, quote: "孩子和花儿合上眼睛", kind: "本项目原创意译", caption: "诗的结尾 · 从夜空回到生活", focus: "return" },
        { at: 0.76, quote: "晚安，今天辛苦了。", kind: "本项目原创祝愿", caption: "回到亲情 · 今晚想向谁道晚安", focus: "return" },
      ],
      disclaimer: "1885年诗集中的文学意象，非作者生平现场复原。钟脸是比喻，月亮反射太阳光；中文意译与晚安引导为原创。地月大小距离非比例。",
    },
  }),
  story({
    id: "moon-feelings-shelley", theme: "parting", title: "离别 · 雪莱笔下独行的月亮",
    kind: "西方公版诗歌 · 拟人与原创生活联想",
    quote: "Art thou pale for weariness\nWandering companionless",
    narration: "雪莱的致月亮，把月亮写成独自穿行天空的旅人。诗里问，它是否因为疲倦而苍白。月亮并不会孤独，这是诗把人的感受借给了天空。离别之后，熟悉的路有时会安静下来。你可以在这里停一会儿，想想今晚最想联系谁；也可以先写下一句，等自己准备好了再说。",
    evidence: "本体验使用《To the Moon》以“Art thou pale for weariness”开头的六行片段。美国诗人学会标记其1824年发表、公版；此处1824是发表年份，非确认的写作日期。将其联系到离别后的独处，是本项目原创阅读场景，不把拟人意象当作月亮具有情绪，也不声称这是作者某次离别的事实记录。",
    sources: [sources.shelley],
    culture: {
      id: "shelley", author: "珀西·比希·雪莱", work: "《To the Moon》片段",
      period: "英国诗歌 · 片段1824年发表", type: "poem", visual: "lonely-poem", theme: "离别",
      title: "给暂时的独处，留一句可以说的话", places: [],
      frames: [
        { at: 0, quote: "Wandering companionless", kind: "公版原作摘句", caption: "诗中的月亮 · 独行的旅人", focus: "relationship" },
        { at: 0.21, quote: "Art thou pale for weariness", kind: "公版原作摘句", caption: "诗人的提问 · 是否因疲倦而苍白", focus: "moon" },
        { at: 0.34, quote: "把人的感受，借给天空。", kind: "本项目原创文学理解", caption: "拟人手法 · 月亮没有人的情绪", focus: "relationship" },
        { at: 0.73, quote: "今晚，你最想联系谁？", kind: "本项目原创提问", caption: "回到生活 · 想好再说，也可以先写下", focus: "return" },
      ],
      disclaimer: "诗歌拟人意象，非月亮的真实情绪或作者生平实录。1824为片段发表年；离别联想、中文解释与提问为本项目原创。地月大小距离非比例。",
    },
  }),
  story({
    id: "moon-feelings-selene", theme: "wish", title: "祝愿 · 塞勒涅与恩底弥翁",
    kind: "希腊神话 · 指定古典版本 · 非史实",
    quote: "塞勒涅与恩底弥翁 · 《书库》1.7.5",
    narration: "在希腊神话里，月亮被人格化为塞勒涅。古代《书库》记载，她爱上恩底弥翁；宙斯让他选择，他选择长眠，保持不老不死。这里讲的是这个版本的故事。时间停住的想象，能让我们想到长久的牵挂；而今天的一句祝愿，也可以很平常：愿你平安，愿你醒来时，仍有喜欢的生活。",
    evidence: "采用伪阿波罗多洛斯《书库》1.7.5的特定版本：月亮爱上恩底弥翁，宙斯准他选择，他选择永眠而不老不死。神话有其他传承版本，本体验不混入“塞勒涅施法”“宙斯惩罚”或每夜探望等本段未载细节。神话人物与不老永眠不是历史或天文事实；由此转入现代平安祝愿，是本项目原创理解。",
    sources: [sources.selene],
    culture: {
      id: "selene", author: "古希腊神话传承", work: "伪阿波罗多洛斯《书库》1.7.5",
      period: "古典文献所载版本 · 非历史事件", type: "myth", visual: "moon-visit", theme: "祝愿",
      title: "让长久的挂念，回到今天的平安", places: [],
      frames: [
        { at: 0, quote: "塞勒涅与恩底弥翁", kind: "神话版本转述", caption: "希腊神话 · 月亮被人格化", focus: "relationship" },
        { at: 0.30, quote: "他选择长眠，不老不死。", kind: "神话版本转述", caption: "《书库》此版本 · 非史实与天文", focus: "moon" },
        { at: 0.61, quote: "长久的牵挂，可以怎样说？", kind: "本项目原创文学理解", caption: "从神话走出 · 想想今天的挂念", focus: "relationship" },
        { at: 0.83, quote: "愿你平安，也好好生活。", kind: "本项目原创祝愿", caption: "回到今晚 · 把祝愿留给心里的人", focus: "return" },
      ],
      disclaimer: "希腊神话，非史实、非真实月球与生命机制。只转述《书库》1.7.5版本；人物关系和月亮人格化均为神话意象。现代祝愿为本项目原创。",
    },
  }),
];
