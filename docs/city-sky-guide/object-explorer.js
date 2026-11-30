import { cosmicObjects, cosmicObjectPath } from "./data/cosmic-objects.js";
import { createObjectStage } from "./object-stage.js";

const byId = new Map(cosmicObjects.map((entry) => [entry.id, entry]));

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function createObjectExplorer(showScale) {
  const section = element("section", "cosmic-guide object-explorer");
  section.id = "object-explorer";
  section.setAttribute("aria-labelledby", "object-explorer-title");
  const title = element("h3", "object-heading", "逐个看 3D");
  title.id = "object-explorer-title";
  title.tabIndex = -1;
  const heading = element("header", "object-heading-row");
  const overview = element("button", "soft-button", "看尺度总览");
  overview.type = "button";
  overview.onclick = showScale;
  heading.append(title, overview);
  const introduction = element("p", "object-intro", "先认识一个对象，再拉远看它在更大的结构里占什么位置。");
  const toolbar = element("div", "object-toolbar");
  const route = element("div", "object-route");
  route.setAttribute("role", "group");
  route.setAttribute("aria-label", "从地球到可观测宇宙的观察路线");
  const routeButtons = new Map();
  for (const id of cosmicObjectPath) {
    const button = element("button", "soft-button", byId.get(id).name);
    button.type = "button";
    button.onclick = () => show(id);
    routeButtons.set(id, button);
    route.append(button);
  }
  const chooser = element("label", "object-chooser", "选择对象");
  const select = element("select");
  for (const { id, name } of cosmicObjects) {
    const option = element("option", "", name);
    option.value = id;
    select.append(option);
  }
  select.onchange = () => show(select.value);
  chooser.append(select);
  toolbar.append(route, chooser);

  const layout = element("div", "object-layout");
  const figure = element("figure", "object-figure");
  const canvas = element("canvas", "object-canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  const stageActions = element("div", "object-stage-actions");
  const cutaway = element("button", "soft-button", "看地球内部");
  cutaway.type = "button";
  cutaway.setAttribute("aria-pressed", "false");
  const reset = element("button", "soft-button", "复位视角");
  reset.type = "button";
  const out = element("button", "soft-button object-zoom", "−");
  out.type = "button";
  out.setAttribute("aria-label", "缩小当前模型");
  const closer = element("button", "soft-button object-zoom", "+");
  closer.type = "button";
  closer.setAttribute("aria-label", "放大当前模型");
  stageActions.append(cutaway, reset, out, closer);
  const sectionKey = element("div", "object-section-key");
  sectionKey.hidden = true;
  for (const [name, color] of [["地壳", "#c8af7d"], ["地幔", "#a84e3f"], ["外核", "#e18b46"], ["内核", "#f9da90"]]) {
    const item = element("span", "", name);
    item.style.setProperty("--section-color", color);
    sectionKey.append(item);
  }
  const caption = element("figcaption", "object-caption",
    "拖动或用方向键旋转。三维形状为示意，各对象的真实长度见读数。");
  const focusNote = element("p", "object-focus");
  focusNote.hidden = true;
  figure.append(stageActions, focusNote, canvas, sectionKey, caption);

  const details = element("article", "object-description");
  const name = element("h4", "object-name");
  name.setAttribute("aria-live", "polite");
  const scale = element("p", "object-scale");
  const appearance = element("p", "object-appearance");
  const partsTitle = element("h5", "", "里面有什么");
  const parts = element("dl", "object-parts");
  const parent = element("div", "object-parent");
  const relation = element("p", "object-relation");
  const parentTitle = element("h5", "object-parent-title");
  const up = element("button", "gold-button object-next");
  up.type = "button";
  const source = element("a", "object-source");
  source.rel = "noreferrer";
  source.target = "_blank";
  parent.append(parentTitle, relation, up);
  details.append(name, scale, appearance, partsTitle, parts, parent, source);
  layout.append(figure, details);
  section.append(heading, introduction, toolbar, layout);
  const stage = createObjectStage(canvas);
  let selected;
  let inside = false;

  function revealModel() {
    if (figure.getBoundingClientRect().top < 85)
      figure.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function showParts(items) {
    parts.replaceChildren();
    for (const part of items) {
      const group = element("div");
      const term = element("dt");
      term.textContent = part.name;
      if (part.objectId) {
        const objectName = byId.get(part.objectId).name;
        const button = element("button", "object-part-link", "查看" + objectName + " 3D");
        button.type = "button";
        button.onclick = () => {
          show(part.objectId);
          revealModel();
        };
        term.append(button);
      }
      group.append(term, element("dd", "", part.description));
      parts.append(group);
    }
  }

  function show(id, focusId) {
    const object = byId.get(id);
    if (!object) return;
    selected = object;
    select.value = id;
    inside = false;
    cutaway.hidden = id !== "earth";
    cutaway.setAttribute("aria-pressed", "false");
    cutaway.textContent = "看地球内部";
    sectionKey.hidden = true;
    focusNote.hidden = !focusId;
    focusNote.textContent = focusId ? "从" + byId.get(focusId).name + "的位置向外看" : "";
    canvas.setAttribute("aria-label", object.name + "三维示意，拖动或用方向键转动");
    for (const [nodeId, button] of routeButtons)
      button.setAttribute("aria-pressed", String(id === nodeId));
    stage.show(id, { focusId, pullBack: Boolean(focusId) });
    name.textContent = object.name;
    scale.textContent = object.scale;
    appearance.textContent = object.appearance;
    const related = byId.get(object.parentId);
    parentTitle.textContent = related ? "它在上一级哪里" : "这个范围指什么";
    relation.textContent = object.relation;
    up.hidden = !related;
    if (related) up.textContent = "拉远到" + related.name;
    source.href = object.source.url;
    source.textContent = object.source.label;
    partsTitle.textContent = "里面有什么";
    showParts(object.parts);
  }

  reset.onclick = () => stage.reset();
  out.onclick = () => stage.zoom(1 / 1.16);
  closer.onclick = () => stage.zoom(1.16);
  function setInterior(on) {
    if (selected.id !== "earth" || inside === on) return;
    inside = on;
    stage.interior(inside);
    sectionKey.hidden = !inside;
    cutaway.textContent = inside ? "看地球外观" : "看地球内部";
    cutaway.setAttribute("aria-pressed", String(inside));
    canvas.setAttribute("aria-label", inside ? "地球三维剖面，显示地壳、地幔、外核和内核" : "地球三维示意，可拖动转动");
    partsTitle.textContent = inside ? "剖面里有什么" : "里面有什么";
    showParts(inside ? selected.interiorParts : selected.parts);
  }
  function pullBack() {
    if (!selected.parentId) return;
    show(selected.parentId, selected.id);
  }
  cutaway.onclick = () => setInterior(!inside);
  up.onclick = () => {
    pullBack();
    revealModel();
  };
  show("earth");
  return {
    section,
    guide: { show, setInterior, pullBack, rotate: stage.rotate },
    inspect(id) {
      show(id);
      title.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: "instant" });
    },
    dispose: () => stage.dispose(),
  };
}
