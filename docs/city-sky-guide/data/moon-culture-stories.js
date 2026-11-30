import { LIBAI_NARRATION } from "./libai-lines.js";
import { LIBAI_TIMING } from "./libai-timing.generated.js";

// Cultural scenes are literary/history illustrations, never historical ephemerides.
// All Chinese paraphrases below are original explanatory prose, not translations
// presented as the authors' own words. Ancient excerpts use the cited editions.
export const MOON_CULTURE_THEMES = [
  { id: "family", title: "亲情", description: "月亮让我们想到正在牵挂的人，也试着从对方的处境看一看。", prompt: "最近，有谁的一句问候让你想起了家？" },
  { id: "home", title: "故乡", description: "熟悉的月亮，会让远行的人想起一个地方、一段生活。", prompt: "哪个地方，或哪件小事，会让你觉得回到了家？" },
  { id: "parting", title: "离别", description: "故事里的告别，给未说出口的感谢、不舍与惦记一个位置。", prompt: "如果能补上一句话，你想对谁说谢谢，或好好道别？" },
  { id: "wish", title: "祝愿", description: "不能时时相聚，也可以把挂念写成一句愿你安好的祝福。", prompt: "今晚，你想把怎样的祝愿留给一个人、一个地方，或自己？" },
];

const sources = {
  libai: { id: "libai-edb", title: "香港教育局 · 《静夜思》原文与赏析", url: "https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/primary/lang/jilei_shi_pdf/jilei_shi_031.pdf", kind: "原作与文学研究" },
  dufuText: { id: "dufu-text-edb", title: "香港教育局 · 《月夜》原文", url: "https://cd.edb.gov.hk/chi/resource/ncs/download/js_list/JS_yueye.pdf", kind: "原作" },
  dufuHistory: { id: "dufu-history-edb", title: "香港教育局 · 杜甫诗中的人伦关怀（第21—26页）", url: "https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/chi-edu/resources/secondary-edu/lang/CDI020221719_ppt1.pdf", kind: "历史背景与文学研究" },
  xian: { id: "xian-location", title: "GeoNames · 西安现代城市参考点（CC BY 4.0）", url: "https://www.geonames.org/1790630/xi-an.html", kind: "地理参考" },
  fuxian: { id: "fuxian-location", title: "陕西省地方志 · 富县志的位置与疆域", url: "https://dfz.shaanxi.gov.cn/zslm/fzzlk/xbsxsxz/sxdelpdf/dyas_16203/202105/P020240923627201928074.pdf", kind: "地理参考" },
  nakamaro: { id: "nakamaro-kyohaku", title: "京都国立博物馆 · 千三百年前的月亮", url: "https://www.kyohaku.go.jp/jp/learn/home/yomimono_data/0123/", kind: "原作与历史背景" },
  kaguya: { id: "kaguya-loc", title: "美国国会图书馆 · 《竹取物语》藏本与故事介绍", url: "https://www.loc.gov/item/2021667427/", kind: "古典虚构与馆藏文献" },
  kaguyaMet: { id: "kaguya-met", title: "大都会艺术博物馆 · 《竹取物语》17世纪插图本（公有领域）", url: "https://www.metmuseum.org/art/collection/search/45361", kind: "古典虚构与实物图像" },
};

function cultureStep(step) {
  const kinds = {
    dufu: ["背景说明", "原作摘句", "原作摘句", "本项目原创提问"],
    libai: ["原作摘句", "原作摘句", "原作摘句", "本项目原创提问"],
    nakamaro: ["背景说明", "和歌原文摘句", "本项目原创意译", "本项目原创提问"],
    kaguya: ["作品介绍", "故事情节转述", "故事情节转述", "本项目原创提问"],
  };
  const frames = step.culture.frames.map((frame, index) => ({ ...frame, kind: kinds[step.culture.id][index] }));
  return {
    ...step,
    scene: "culture",
    culture: { ...step.culture, frames },
    cues: frames.map((frame) => ({ fraction: frame.at, label: frame.caption, view: "culture-" + frame.focus, focus: frame.focus })),
  };
}

export const MOON_CULTURE_STEPS = [
  cultureStep({
    id: "moon-feelings-dufu", theme: "family", title: "亲情 · 杜甫想念远方妻儿", kind: "有据的历史背景 · 诗中的想象", pronunciation: ["鄜州/(fu1)(zhou1)"],
    quote: "今夜鄜州月，闺中只独看。",
    narration: "七五六年，战乱把杜甫和妻儿分在两地。杜甫身在长安，家人在鄜州，也就是今天陕西富县一带。他在月夜里写下：今夜鄜州月，闺中只独看。诗里的目光，落在想象中独自望月的妻子身上。远方的人，也许同样在挂念着你。那么今晚，你也想问问谁，最近过得好不好？",
    evidence: "《月夜》作于756年杜甫陷于长安时期，家人在鄜州。妻子独自望月、雾湿云鬟等是诗中的想象，不是妻子的观测记录。地点取现代西安与富县范围的示意点，不声称是古代住处；不复原当夜月相、天气或人物动作。",
    sources: [sources.dufuText, sources.dufuHistory, sources.xian, sources.fuxian],
    culture: {
      id: "dufu", author: "杜甫", work: "《月夜》", period: "唐 · 756年", type: "history", theme: "亲情", title: "把目光转向牵挂你的人",
      places: [
        { name: "长安 · 今西安一带", lat: 34.25833, lon: 108.92861, role: "作者杜甫所在" },
        { name: "鄜州 · 今陕西富县一带", lat: 35.99, lon: 109.38, role: "妻儿所在 · 诗中悬想" },
      ],
      frames: [
        { at: 0, quote: "杜甫 ·《月夜》", caption: "756年 · 作者在长安", focus: "place", placeIndex: 0 },
        { at: 0.05, quote: "今夜鄜州月，闺中只独看。", caption: "转向鄜州 · 妻儿所在", focus: "place", placeIndex: 1 },
        { at: 0.50, quote: "遥怜小儿女，未解忆长安。", caption: "诗人的想象 · 妻子与儿女", focus: "relationship", placeIndex: 1 },
        { at: 0.84, quote: "那个挂念你的人，过得好吗？", caption: "回到生活 · 也问问对方近况", focus: "return" },
      ],
      disclaimer: "有据的历史背景；妻儿望月为诗中想象。两地仅作地理关系示意，不复原756年天象或住处。",
    },
  }),
  cultureStep({
    id: "moon-feelings-libai", theme: "home", title: "故乡 · 李白的一次抬头与低头", kind: "原作与文学理解 · 非生平现场复原",
    quote: "举头望明月，低头思故乡。",
    narration: LIBAI_NARRATION,
    evidence: "采用香港教育局材料所录《静夜思》通行本，理解其客途中见月思乡的意境。现有材料不足以在本体验中确认具体写作日期、地点与房间陈设，因此不给写作地点坐标，不将文学画面当作历史现场。尾句对日常生活的联想为本产品原创提示。",
    sources: [sources.libai],
    culture: {
      id: "libai", author: "李白", work: "《静夜思》", period: "唐 · 具体写作时地不在此确指", type: "poem", theme: "故乡", title: "从眼前的月光，想起心里的地方",
      places: [],
      frames: [
        { at: 0, quote: "床前明月光，疑是地上霜。", caption: "诗中意象 · 身边的月光", focus: "relationship" },
        { at: LIBAI_TIMING.lines[2].start / LIBAI_TIMING.durationSeconds, quote: "举头望明月", caption: "跟着诗意抬头 · 看向月亮", focus: "moon" },
        { at: LIBAI_TIMING.lines[4].start / LIBAI_TIMING.durationSeconds, quote: "低头思故乡", caption: "故乡在记忆里 · 不指定写作地点", focus: "relationship" },
        { at: LIBAI_TIMING.lines[6].start / LIBAI_TIMING.durationSeconds, quote: "什么小事，会让你想起家？", caption: "回到生活 · 一条路、一顿饭、一个声音", focus: "return" },
      ],
      disclaimer: "文学意象示意，不是李白写作现场；具体写作时地未确指。生活联想为原创引导。",
    },
  }),
  cultureStep({
    id: "moon-feelings-nakamaro", theme: "home", title: "故乡 · 阿倍仲麻吕遥望奈良", kind: "有据的生平 · 传承中的和歌",
    quote: "天の原 ふりさけ見れば 春日なる 三笠の山に 出でし月かも",
    narration: "有些思念，会在异乡停留很多年。日本的阿倍仲麻吕，七一七年来到唐朝，最终没能回到故乡。古今和歌集收录的一首歌，传为他在唐所作。仰望天空的月亮，他想起奈良春日三笠山的月。这是对和歌的中文意译，具体作歌地点并未在这里确指。不同语言，也留得住那种身在远方、心里有家的感觉。",
    evidence: "京都国立博物馆记载阿倍仲麻吕717年来唐、770年卒于唐，并介绍《古今和歌集》中的望乡歌，使用“传为在唐所作”的表述。具体作歌地点与场合不作确定复原；奈良点只示意作品指向的春日、三笠山一带，不代表作歌现场。中文解释为本产品原创意译。",
    sources: [sources.nakamaro],
    culture: {
      id: "nakamaro", author: "阿倍仲麻吕", work: "《古今和歌集》所收「天之原」歌", period: "日本奈良时代 · 8世纪", type: "poem", theme: "故乡", title: "异国的月亮，记忆里的故乡",
      places: [{ name: "奈良春日 · 三笠山一带", lat: 34.68, lon: 135.84, role: "歌中思念的故乡 · 非作歌地点" }],
      frames: [
        { at: 0, quote: "阿倍仲麻吕 · 717年来唐", caption: "远行者的经历 · 在唐生活", focus: "relationship" },
        { at: 0.52, quote: "春日なる 三笠の山に", caption: "奈良春日 · 歌中思念的地方", focus: "place", placeIndex: 0 },
        { at: 0.64, quote: "异国的月，唤起故乡的月。", caption: "中文原创意译 · 作歌地点未确证", focus: "moon", placeIndex: 0 },
        { at: 0.81, quote: "你把哪个地方，带在了心里？", caption: "回到生活 · 说说心中的故乡", focus: "return" },
      ],
      disclaimer: "有据生平与传承中的和歌；奈良仅标诗中故乡，中文为原创意译，不复原作歌地点与当夜天象。",
    },
  }),
  cultureStep({
    id: "moon-feelings-kaguya", theme: "parting", title: "离别 · 辉夜姬归月的故事", kind: "日本古典虚构 · 非历史与月球事实",
    quote: "《竹取物语》 · 辉夜姬归月",
    narration: "日本古典小说竹取物语里，老人从发光的竹子中发现辉夜姬，和妻子把她养大。后来，月上的使者来接她离开。故事里的归月是一种想象，留下的离别，却能让今天的人想到陪伴与感谢。也许有的人不能一直留在身边，那些一起度过的普通日子，仍会留在心里。如果有一句感谢还没来得及说，你想留给谁？",
    evidence: "美国国会图书馆与大都会艺术博物馆介绍了《竹取物语》的古典虚构性质、竹中发现辉夜姬、养育与归月情节。馆藏插图本为17世纪，不等于故事创作年代；本体验不指定故事发生的真实村落。关于感谢与个人告别的提问是原创情绪引导，不是原作引文。",
    sources: [sources.kaguya, sources.kaguyaMet],
    culture: {
      id: "kaguya", author: "作者不详", work: "日本古典小说《竹取物语》", period: "古典虚构 · 此处不指定故事发生年代", type: "legend", theme: "离别", title: "离别之前，把感谢说出来",
      places: [],
      frames: [
        { at: 0, quote: "《竹取物语》 · 古典虚构", caption: "进入故事 · 不是真实月球", focus: "moon" },
        { at: 0.18, quote: "竹中相遇，抚育成人。", caption: "故事情节 · 老人夫妇与辉夜姬", focus: "relationship" },
        { at: 0.37, quote: "辉夜姬随使者归月。", caption: "归月的想象 · 不是天文事件", focus: "moon" },
        { at: 0.79, quote: "有一句感谢，想留给谁？", caption: "回到生活 · 写给陪伴过你的人", focus: "return" },
      ],
      disclaimer: "日本古典虚构，非历史、非月球事实；画面为故事意象，末段生活提问为原创。",
    },
  }),
];
