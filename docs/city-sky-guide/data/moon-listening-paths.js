// A listening path is deliberately bounded. Completing one theme or story never
// advances into a different theme; every path ends back in the user's own sky.
const themeTitles = { family: "亲情", home: "故乡", parting: "离别", wish: "祝愿" };
const themeOrder = Object.keys(themeTitles);
const ids = (theme, role) => `moon-feelings-${theme}-${role}`;

function guide(theme, role, title, narration, labels) {
  return {
    id: ids(theme, role), theme, guideRole: role,
    returnToLife: role === "outro", scene: "reflection", kind: "主题导览 · 原创引导",
    title, narration,
    evidence: "本段为星野手记原创导览与生活提问，不是诗人原话或历史事件。画面使用所选城市与时刻的真实月亮计算；能否现场看到仍取决于天气与遮挡。",
    sources: [],
    cues: labels.map((label, index) => ({
      fraction: [0, .34, .72][index], label,
      view: index === 1 ? "moon-close" : "reflection-local",
      focus: index === 0 ? "return-local" : index === 1 ? "care" : "your-words",
    })),
  };
}

export const MOON_THEME_GUIDES = [
  guide("family", "intro", "亲情 · 先想一想牵挂你的人",
    "这一组，我们从亲情出发。先跟着杜甫，把目光转向远方的家人，再读史蒂文森笔下安静的夜晚。听完，只留一个小问题：最近，是谁在用一句平常的问候，牵挂着你？",
    ["亲情短导览 · 从你的今晚出发", "杜甫的妻儿 · 史蒂文森的夜晚", "只听这一组，最后回到你自己的挂念"]),
  guide("family", "outro", "亲情 · 回到你和家人的生活",
    "现在回到你选的城市，和画面里的今晚。诗里的家人，终究要让位给你自己的生活。不必等到月圆，也不必写得动人。想一想那个关心你的人，留一句问候，或者一句一直想说的谢谢。",
    ["回到你的城市与今晚", "诗里的家人，走向你生活里的人", "留一句问候，或一句谢谢"]),
  guide("home", "intro", "故乡 · 一个放在心里的地方",
    "这一组，我们聊聊故乡。李白的一次抬头与低头，阿倍仲麻吕的一首望乡歌，都把眼前的月亮连向记忆里的地方。你可以慢慢听，也可以想一想：对你来说，家究竟是什么样的？",
    ["故乡短导览 · 从眼前走向记忆", "李白与阿倍仲麻吕 · 不同语言的望乡", "听完这一组，写下你心里的家"]),
  guide("home", "outro", "故乡 · 把家的感觉留一句",
    "从诗里的故乡，回到你此刻所在的地方。画面又是你选的城市，和今晚的月亮。家也许是一顿饭、一条路，或者一个熟悉的声音。选一件让你安心的小事，把它写下来，留给现在或以后的自己。",
    ["回到此刻所在的地方", "一顿饭、一条路、一个熟悉的声音", "把家的感觉，留给现在或以后的自己"]),
  guide("parting", "intro", "离别 · 给未说出口的话一个位置",
    "这一组，给离别留一点时间。先走进辉夜姬归月的古典故事，再听雪莱怎样把月亮写成独行者。它们是不同的文学想象。你不必感到难过，也可以只想想，那句还没说出口的话。",
    ["离别短导览 · 不必预设自己的情绪", "辉夜姬的故事 · 雪莱的诗", "听完这一组，给未说出口的话一个位置"]),
  guide("parting", "outro", "离别 · 回到自己愿意留下的话",
    "现在离开故事，回到你自己的今晚。月亮的轨道，和人的告别并不是一回事。你可以写一句感谢、一份不舍，也可以只记下今天的心情。想说多少，都由你决定；这句话可以先留给自己。",
    ["离开故事，回到真实的今晚", "感谢、不舍，或只是今天的心情", "想说多少，由你决定"]),
  guide("wish", "intro", "祝愿 · 把挂念说成一句愿你安好",
    "这一组，我们从挂念走向祝愿。先听苏轼怎样在词里祝愿亲人，再走进希腊神话中对陪伴与长久的想象。词与神话各有自己的边界，最后，还是要回到你想怎样关心一个人的生活。",
    ["祝愿短导览 · 从挂念走向关心", "苏轼的词 · 希腊神话的想象", "听完这一组，写下属于自己的祝愿"]),
  guide("wish", "outro", "祝愿 · 把关心落在今天的小事里",
    "回到你选的城市，看看画面里的今晚。诗和神话中的长久，并不替我们决定生活。你能留下的，是自己的心意：愿一个人平安，愿一个地方安好，或约好下一次见面。把这份具体的祝愿，写下来。",
    ["回到你的城市与今晚", "平安、安好，或下一次见面", "把祝愿落到生活里，留一句自己的话"]),
];

export function buildMoonListeningPaths(steps) {
  if (!Array.isArray(steps)) throw new TypeError("Moon listening catalog must be an array");
  const byId = new Map();
  for (const step of steps) {
    if (!step?.id || byId.has(step.id)) throw new Error("Moon listening catalog contains a missing or duplicate id");
    byId.set(step.id, step);
  }
  const requireStep = (id) => {
    if (!byId.has(id)) throw new Error(`Moon listening catalog is missing ${id}`);
    return id;
  };
  const skyIds = ["moon-feelings-tonight", "moon-feelings-position", "moon-feelings-phase"].map(requireStep);
  const ownWords = requireStep("moon-feelings-your-words");
  const modernLetter = requireStep("moon-feelings-letter");
  const themes = themeOrder.map((theme) => {
    const intro = requireStep(ids(theme, "intro")), outro = requireStep(ids(theme, "outro"));
    const content = steps.filter((step) => step.theme === theme && !step.guideRole && ["culture", "history"].includes(step.scene));
    const grouped = new Map();
    for (const step of content) {
      const storyId = ["moon-feelings-sushi", "moon-feelings-wish"].includes(step.id) ? "moon-feelings-sushi" : step.id;
      if (!grouped.has(storyId)) grouped.set(storyId, []);
      grouped.get(storyId).push(step);
    }
    const stories = [...grouped].map(([id, parts]) => ({
      id, theme,
      title: id === "moon-feelings-sushi" ? "苏轼 · 把挂念写成祝愿" : parts[0].title,
      contentStepIds: parts.map((part) => part.id),
      stepIds: [...parts.map((part) => part.id), ...(parts.at(-1).selfContainedReturn ? [] : [outro])],
      returnStepId: parts.at(-1).selfContainedReturn ? parts.at(-1).id : outro,
    }));
    const contentStepIds = content.map((step) => step.id);
    return { id: theme, title: themeTitles[theme], contentStepIds,
      stepIds: [intro, ...contentStepIds, outro], returnStepId: outro, stories };
  });
  return {
    sky: { id: "sky", title: "先看懂今晚的月亮", contentStepIds: skyIds, stepIds: [...skyIds, ownWords], returnStepId: ownWords },
    themes,
    all: { id: "all", title: "可选 · 连续听完整个月亮专题",
      contentStepIds: [...skyIds, ...themes.flatMap((path) => path.contentStepIds), modernLetter],
      stepIds: [...skyIds, ...themes.flatMap((path) => path.contentStepIds), modernLetter, ownWords], returnStepId: ownWords },
  };
}
