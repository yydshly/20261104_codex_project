import { constellations, constellationSources } from "./data/constellations.js";
import { constellationGuide } from "./data/constellation-guide.js";
import { brightestInConstellation, constellationPattern, constellationsById, drawConstellationChart, horizonLabels, withConstellation } from "./constellation-view.js";
import { constellationAtOverview, drawConstellationOverview } from "./constellation-overview.js";
import { direction, formatHour } from "./sky.js";

const introduction = "国际天文学联合会把全天划分为 88 个星座。金色边界圈出各自的天区，熟悉的星星图案可以帮你在夜里找到它。";
const searchText = (value) => value.toLowerCase().normalize("NFD").replace(/\p{Mark}/gu, "");
const constellationGuides = new WeakMap();

export function showConstellationExample(container, id, overview) {
  constellationGuides.get(container.querySelector(".constellation-library"))?.(id, overview);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function appendSources(parent, sources) {
  for (const { label, url } of sources) {
    const link = element("a", "", label);
    link.href = url;
    link.rel = "noreferrer";
    link.target = "_blank";
    parent.append(link);
  }
}

export function renderConstellationLibrary(container, { selectedId, city, day, minutes, sky, onLocate }) {
  let selected = constellationsById.get(selectedId) ?? constellationsById.get("UMa");
  let withPatternOnly = false;
  let overview = !selectedId;
  const intro = element("p", "constellation-intro", introduction);
  const layout = element("div", "constellation-library");
  const picker = element("section", "panel constellation-picker");
  const heading = element("h2", "", "全天星座");
  picker.setAttribute("aria-label", "搜索和选择星座");
  const field = element("label", "constellation-search", "搜索星座");
  const query = element("input");
  query.type = "search";
  query.placeholder = "中文名、拉丁名或缩写";
  field.append(query);
  const filter = element("div", "constellation-filters");
  const all = element("button", "", "全部 88 个");
  const withPattern = element("button", "", "有星形连线");
  all.type = withPattern.type = "button";
  filter.append(all, withPattern);
  const count = element("p", "constellation-count");
  count.setAttribute("role", "status");
  const list = element("div", "constellation-list");
  picker.append(heading, field, filter, count, list);

  const detail = element("article", "panel constellation-detail");
  const detailHead = element("header", "constellation-detail-head");
  const detailTitle = element("div");
  const name = element("h2");
  name.tabIndex = -1;
  name.id = "constellation-name";
  detail.setAttribute("aria-labelledby", name.id);
  const latin = element("p", "constellation-latin");
  detailTitle.append(name, latin);
  const scope = element("div", "constellation-scope");
  const allSky = element("button", "", "全天分布");
  const oneRegion = element("button", "", "当前天区");
  allSky.type = oneRegion.type = "button";
  scope.append(allSky, oneRegion);
  detailHead.append(detailTitle, scope);
  const figure = element("figure", "constellation-figure");
  const canvas = element("canvas");
  canvas.setAttribute("role", "img");
  const legend = element("span", "constellation-legend", "天区边界");
  const patternLabel = element("span", "constellation-legend constellation-legend-pattern");
  const caption = element("figcaption");
  caption.append(legend, patternLabel);
  figure.append(canvas, caption);
  const brightStar = element("p", "constellation-bright");
  const notes = element("div", "constellation-notes");
  const description = element("p");
  const sources = element("p", "constellation-sources");
  notes.append(description, sources);
  const observation = element("section", "constellation-observation");
  const observationHeading = element("h3", "", "从你的城市看");
  const stamp = element("p", "", city.name + " · " + day + " " + formatHour(minutes) + "（北京时间）");
  const status = element("p", "constellation-horizon");
  const locate = element("button", "gold-button");
  locate.type = "button";
  locate.onclick = () => onLocate(selected.id);
  observation.append(observationHeading, stamp, status, locate);
  detail.append(detailHead, figure, brightStar, notes, observation);
  layout.append(picker, detail);
  const credits = element("p", "constellation-sources constellation-credits");
  appendSources(credits, constellationSources);
  container.replaceChildren(intro, layout, credits);

  function repaint() {
    if (overview) drawConstellationOverview(canvas, selected.id);
    else drawConstellationChart(canvas, selected);
  }

  function showChart() {
    allSky.setAttribute("aria-pressed", String(overview));
    oneRegion.setAttribute("aria-pressed", String(!overview));
    canvas.classList.toggle("is-overview", overview);
    const pattern = constellationPattern(selected);
    patternLabel.hidden = overview || !pattern;
    patternLabel.textContent = pattern?.id === "dipper" ? "北斗七星连线" : "星形连线";
    legend.textContent = overview ? "全天星座边界，可点击地图选星座" : "天区边界";
    canvas.setAttribute("aria-label", overview
      ? "全天 88 个星座的分布，已选" + selected.name + "。也可通过星座列表选择。"
      : selected.name + "的天区边界和周围恒星");
    repaint();
  }

  function show() {
    const guide = constellationGuide[selected.id];
    name.textContent = selected.name;
    latin.textContent = selected.latin + " · " + selected.id;
    const star = brightestInConstellation(selected.id);
    brightStar.hidden = !star;
    if (star) brightStar.textContent = "星表中最亮的恒星 · " +
      (star.name || star.en || "HIP " + star.id) + "（" + star.mag.toFixed(1) + " 等）";
    description.textContent = guide?.description || "";
    notes.hidden = !guide;
    sources.replaceChildren();
    if (guide) appendSources(sources, guide.sources ?? []);
    const { horizon, target } = withConstellation(sky, selected.id);
    status.textContent = horizonLabels[horizon] + (horizon === "below" ? "。" :
      " · " + direction(target.az) + "方 · 仰角约 " + Math.round(target.alt) + "°");
    locate.textContent = horizon === "below" ? "在观星台查看观测时刻" : "在三维星空里找它";
    showChart();
  }

  function select(entry, nextOverview) {
    selected = entry;
    overview = nextOverview;
    for (const button of list.children)
      button.setAttribute("aria-pressed", String(button.dataset.constellationId === entry.id));
    show();
  }

  function choose(entry, drillIn) {
    select(entry, !drillIn);
    history.replaceState(null, "", "#learn/constellations/" + entry.id);
    if (drillIn && matchMedia("(max-width: 700px)").matches) {
      name.focus({ preventScroll: true });
      detail.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  allSky.onclick = () => { overview = true; showChart(); };
  oneRegion.onclick = () => { overview = false; showChart(); };
  canvas.onclick = (event) => {
    if (!overview) return;
    const id = constellationAtOverview(canvas, event.clientX, event.clientY);
    const entry = constellationsById.get(id);
    if (entry) choose(entry, false);
  };

  function listMatches() {
    const match = searchText(query.value.trim());
    const entries = constellations.filter((entry) =>
      (!withPatternOnly || constellationPattern(entry)) &&
      [entry.name, entry.latin, entry.id, ...(entry.aliases ?? [])]
        .some((value) => searchText(value).includes(match)),
    );
    all.setAttribute("aria-pressed", String(!withPatternOnly));
    withPattern.setAttribute("aria-pressed", String(withPatternOnly));
    count.textContent = entries.length ? entries.length + " 个星座" : "没有找到星座，请试试其他名称。";
    list.replaceChildren();
    for (const entry of entries) {
      const button = element("button", "", entry.name);
      button.type = "button";
      button.dataset.constellationId = entry.id;
      button.setAttribute("aria-pressed", String(entry === selected));
      button.onclick = () => choose(entry, true);
      list.append(button);
    }
  }

  query.oninput = listMatches;
  all.onclick = () => { withPatternOnly = false; listMatches(); };
  withPattern.onclick = () => { withPatternOnly = true; listMatches(); };
  const resize = new ResizeObserver(() => {
    if (canvas.isConnected) repaint();
    else resize.disconnect();
  });
  resize.observe(canvas);
  listMatches();
  show();
  constellationGuides.set(layout, (id, seeOverview) => {
    const entry = constellationsById.get(id);
    if (entry) select(entry, seeOverview);
  });
}
