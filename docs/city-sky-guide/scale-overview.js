import { cosmicBands, cosmicOverview } from "./data/cosmic-overview.js";
import { createCosmicSpace } from "./cosmic-space.js";
import { landmarkObjectIds } from "./data/cosmic-objects.js";
import { createObjectExplorer } from "./object-explorer.js";

function make(tag, name, text) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  if (text) node.textContent = text;
  return node;
}

export function createScaleOverview(openStep) {
  const section = make("section", "panel cosmic-overview");
  section.id = "cosmic-overview";
  section.setAttribute("aria-labelledby", "cosmic-overview-title");
  const head = make("header", "cosmic-overview-head");
  const title = make("h2", "", "从地球到可观测宇宙");
  title.id = "cosmic-overview-title";
  title.tabIndex = -1;
  const start = make("button", "gold-button", "跟着六步看");
  start.type = "button";
  start.onclick = () => openStep(0);
  head.append(title);
  const explanation = make("p", "cosmic-explainer",
    "这张图把 " + cosmicOverview.length + " 个长度从小到大排在一把尺上。先认识这些东西，再看图上的符号。",
  );
  const glossary = make("section", "cosmic-guide");
  glossary.append(make("h3", "", "先认识图里的东西"));
  const groupsIntro = make("div", "cosmic-glossary");
  for (const band of cosmicBands) {
    const entry = make("div", "cosmic-glossary-entry");
    entry.style.setProperty("--band-color", band.color);
    entry.append(make("h4", "", band.colorName + " · " + band.name), make("p", "", band.summary));
    groupsIntro.append(entry);
  }
  glossary.append(groupsIntro);
  const explorer = createObjectExplorer(seeRuler);

  const key = make("section", "cosmic-guide cosmic-key");
  key.append(make("h3", "", "再认尺上的符号"),
    make("p", "cosmic-key-intro", "颜色对应上面的四组。形状告诉你图上量的是什么。"));
  const symbols = make("div", "cosmic-symbols");
  const examples = [
    ["width", "空心圆 · 量宽度", "从同一个东西的一边量到另一边。", "试读地球直径", "earth-diameter"],
    ["distance", "菱形 · 量两点间距离", "从一个天体或位置量到另一个。", "试读地球到月球", "moon-distance"],
    ["tick", "短刻线 · 每格十倍", "从地球直径往可观测宇宙方向，每过一小格，表示的长度乘十。"],
  ];
  for (const [kind, name, hint, action, id] of examples) {
    const cue = make("div", "cosmic-symbol");
    const label = make("h4");
    const icon = make("span", "cosmic-marker");
    icon.dataset.kind = kind;
    icon.setAttribute("aria-hidden", "true");
    label.append(icon, name);
    cue.append(label, make("p", "", hint));
    if (action) {
      const button = make("button", "", action);
      button.type = "button";
      button.onclick = () => {
        select(cosmicOverview.find((entry) => entry.id === id));
        seeRuler();
      };
      cue.append(button);
    }
    symbols.append(cue);
  }
  key.append(symbols, make("p", "cosmic-units",
    "一光年是光在真空中走一年的距离。尺上的标记按长度从小到大排列。"));

  const layout = make("div", "cosmic-overview-layout");
  const figure = make("figure", "cosmic-overview-figure");
  const canvas = make("canvas", "cosmic-overview-canvas");
  const diagramHead = make("header", "cosmic-diagram-head");
  const figureTitle = make("h3", "cosmic-figure-title", "3D 尺度图");
  figureTitle.tabIndex = -1;
  diagramHead.append(figureTitle, start);
  const caption = make("figcaption", "cosmic-overview-caption");
  const reset = make("button", "soft-button", "复位视角");
  reset.type = "button";
  caption.append(make("span", "", "拖动旋转 · 点选标记 · 点图后可用滚轮缩放"), reset);
  figure.append(diagramHead, canvas, caption);

  const details = make("section", "cosmic-landmark");
  const detailName = make("h3", "cosmic-landmark-name");
  detailName.tabIndex = -1;
  const metric = make("p", "cosmic-landmark-metric");
  const distance = make("strong", "cosmic-landmark-distance");
  const description = make("p", "cosmic-landmark-description");
  const actions = make("div", "cosmic-landmark-actions");
  const inspect = make("button", "soft-button", "认识对应的 3D 对象");
  inspect.type = "button";
  const related = make("button", "soft-button", "进入六步中的这一站");
  related.type = "button";
  const source = make("a", "cosmic-landmark-source");
  source.target = "_blank";
  source.rel = "noreferrer";
  actions.append(inspect, related, source);
  details.append(detailName, metric, distance, description, actions);
  layout.append(details, figure);

  const groups = make("div", "cosmic-band-list");
  const buttons = new Map();
  let selected = cosmicOverview[0];
  for (const band of cosmicBands) {
    const group = make("section", "cosmic-band");
    group.dataset.band = band.id;
    group.style.setProperty("--band-color", band.color);
    group.append(make("h3", "", band.name));
    for (const entry of cosmicOverview.filter((item) => item.band === band.id)) {
      const button = make("button", "cosmic-landmark-button");
      button.type = "button";
      button.dataset.landmark = entry.id;
      const name = make("span", "cosmic-list-label", entry.name);
      const icon = make("i", "cosmic-marker");
      icon.dataset.kind = entry.kind;
      icon.setAttribute("aria-hidden", "true");
      name.prepend(icon);
      button.append(name, make("small", "", entry.distanceLabel));
      button.onclick = () => select(entry, true);
      buttons.set(entry.id, button);
      group.append(button);
    }
    groups.append(group);
  }
  section.append(head, explanation, glossary, explorer.section, key, layout, groups);
  const space = createCosmicSpace(canvas, {
    onSelect: (id) => select(cosmicOverview.find((entry) => entry.id === id)),
  });
  space.show("overview");
  reset.onclick = () => space.reset();

  function select(entry, fromList = false) {
    selected = entry;
    for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(id === entry.id));
    detailName.textContent = entry.name;
    metric.textContent = (entry.kind === "width" ? "量宽度" : "量两点间的距离") + " · " + entry.metricLabel;
    distance.textContent = entry.distanceLabel;
    description.textContent = entry.description;
    source.href = entry.source.url;
    source.textContent = entry.source.label;
    related.hidden = entry.lessonStep === undefined;
    related.textContent = "在六步里看这段距离";
    space.select?.(entry.id);
    if (fromList && matchMedia("(max-width: 760px)").matches) {
      detailName.focus({ preventScroll: true });
      details.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function seeRuler() {
    figureTitle.focus({ preventScroll: true });
    layout.scrollIntoView({ block: "start", behavior: "instant" });
  }

  related.onclick = () => openStep(selected.lessonStep);
  inspect.onclick = () => explorer.inspect(landmarkObjectIds[selected.id]);
  select(selected);
  return {
    section,
    title,
    objects: explorer.section,
    objectGuide: explorer.guide,
    dispose() {
      space.dispose();
      explorer.dispose();
    },
  };
}
