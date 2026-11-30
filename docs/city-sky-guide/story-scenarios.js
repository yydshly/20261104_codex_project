// These are original visual interpretations. They add no biographical evidence.
const scenarios = {
  libai: {
    title: "一次抬头，一次低头", boundary: "文学场景 · 原创演绎，非李白真实房间",
    reflect: "写下让你想起家的小事",
    actions: [
      { id: "moon", label: "抬头望月", view: "near", hits: ["moon", "window"], feedback: "抬头看窗外的月亮，对照“举头望明月”。窗与房间是文学意象。" },
      { id: "memory", label: "低头看月光", view: "other", hits: ["person", "floor"], feedback: "视线落回地面的月光。从眼前的一束光，想到记忆里的家。" },
    ],
  },
  dufu: {
    title: "换到牵挂你的那一侧", boundary: "原创双舞台 · 妻儿望月为诗中悬想，非756年现场",
    geographic: true, reflect: "给牵挂你的人留一句问候",
    actions: [
      { id: "author", label: "看长安的杜甫", view: "near", perspective: "author", hits: ["author"], feedback: "作者身在长安。这里只用剪影表示人物，不是历史肖像或住处复原。" },
      { id: "family", label: "看鄜州的妻儿", view: "other", perspective: "family", hits: ["family", "child"], feedback: "换到诗中妻儿一侧：这是杜甫的悬想，不是妻子当夜的观测记录。" },
      { id: "both", label: "把两地放在一起", view: "far", hits: ["moon"], feedback: "两座舞台并置，是为了理解诗的视角；间距不代表真实地理比例。" },
    ],
  },
  sushi: {
    title: "给挂念留一个位置", boundary: "原创庭院意象 · 空座象征牵挂，非真实宴席复原",
    geographic: true, reflect: "把挂念写成一句祝愿",
    actions: [
      { id: "seat", label: "看看空着的座位", view: "near", hits: ["seat", "person", "table"], feedback: "空座是本项目的原创象征，并非苏辙当晚的座位。把未能相聚的牵挂放在这里。" },
      { id: "moon", label: "从庭院望向月亮", view: "far", hits: ["moon"], feedback: "由眼前的座位转向月亮，对照词里从不舍走向祝愿的变化。" },
    ],
  },
  nakamaro: {
    title: "人在远方，家在记忆里", boundary: "原创望乡场景 · 山影来自诗意，非作歌地点复原",
    geographic: true, reflect: "记下心里的故乡",
    actions: [
      { id: "traveller", label: "站到远行者身旁", view: "near", hits: ["person", "author"], feedback: "站到远行者一侧。人物与栏杆为原创意象，不指定真实作歌地点。" },
      { id: "home", label: "望向诗中的故乡", view: "far", hits: ["home", "mountain", "moon"], feedback: "山影表示歌中思念的奈良春日、三笠山，不是复原他当时眼前的景色。" },
    ],
  },
  stevenson: {
    title: "让夜晚走进一句晚安", boundary: "西方诗歌 · 原创夜晚场景，非作者家庭实录",
    reflect: "留一句自己的晚安",
    actions: [
      { id: "town", label: "看月光下的小镇", view: "far", hits: ["moon", "home", "tree"], feedback: "街道、树和房屋把诗中夜晚变成可观看的小景，不指定真实城市。" },
      { id: "window", label: "走近窗里的晚安", view: "near", hits: ["window", "child", "bed"], feedback: "从天空靠近房间和入睡的孩子。这是对原作的场景化演绎。" },
      { id: "light", label: "调暗故事里的窗灯", effect: "light", feedback: "只调暗这个故事里的窗灯，月亮仍表示反射太阳光的天体。" },
    ],
  },
  shelley: {
    title: "陪一个诗意的旅人走一段", boundary: "原创道路与人物 · 诗歌拟人，非雪莱的真实行程",
    reflect: "写一句还没说出口的话",
    actions: [
      { id: "walk", label: "往前走一步", effect: "walk", hits: ["person", "path"], feedback: "按自己的节奏，沿原创的小路走一步。人物不代表雪莱本人，也不预设你的心情。" },
      { id: "moon", label: "抬头看诗中的月亮", view: "far", hits: ["moon"], feedback: "月亮的“独行”是诗人的拟人。把人的感受借给天空，再回到自己的生活。" },
    ],
  },
  selene: {
    title: "分清神话中的两个人物", boundary: "希腊神话意象 · 原创人物剪影，非历史或真实月球",
    reflect: "写一个今天的平安祝愿",
    actions: [
      { id: "moon", label: "看塞勒涅的象征", view: "near", hits: ["moon", "selene"], feedback: "塞勒涅是月亮的人格化。光轮和剪影是神话象征，并非月球上真实的人。" },
      { id: "person", label: "看恩底弥翁", view: "other", hits: ["person", "endymion"], feedback: "恩底弥翁是神话人物；此处沿用《书库》1.7.5中他选择永眠的版本。" },
      { id: "relation", label: "看人物之间的关系", view: "far", feedback: "场景只帮助辨认人物与牵挂，不添加“每夜探望”等本版本未载的情节。" },
    ],
  },
  kaguya: {
    title: "从人间这一侧看告别", boundary: "日本古典虚构 · 原创竹林与人物意象，非历史场景",
    reflect: "给陪伴过你的人留一句话",
    actions: [
      { id: "earth", label: "留在人间这一侧", view: "near", hits: ["person", "family", "bamboo"], feedback: "从养育与陪伴的一侧看离别。竹林与人物是本项目对物语的原创演绎。" },
      { id: "moon", label: "仰望故事里的月亮", view: "far", hits: ["moon"], feedback: "归月是物语的虚构情节；这里的光与空间不是现实中的月球通道。" },
    ],
  },
};

export function getStoryScenario(step) {
  if (!["culture", "history"].includes(step?.scene)) return undefined;
  const raw = step.culture?.id ?? String(step.id ?? "").replace(/^moon-feelings-/, "");
  const id = raw === "wish" ? "sushi" : raw;
  return scenarios[id] ? { ...scenarios[id], id } : undefined;
}
