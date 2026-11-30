import { cities } from "./data/cities.js";
import { seasonCityId, seasons } from "./data/seasons.js";
import { catalog, formatHour, instant, makeSky, skyColor } from "./sky.js";
import { createBackdrop } from "./sky-backdrop.js";
import { drawSky } from "./sky-view.js";
import { setupLook } from "./look-controls.js";

const city = cities.find(({ id }) => id === seasonCityId);
const computedSkies = new Map();
const seasonGuides = new WeakMap();
const concepts = [
  ["恒星和行星", "恒星自己发光。我们通常靠反射的太阳光看见行星。"],
  ["星座和星群", "星座是天空的一块区域。几颗亮星连起来，可以形成好认的图案。"],
  ["银河", "从银河系内部望去，密集的星光在夜空中汇成一条光带。"],
];
let chart;

export function showSeasonExample(container, id) {
  seasonGuides.get(container.querySelector(".season-library"))?.show(id);
}

export function guideSeasonExample(container, pose, options) {
  seasonGuides.get(container.querySelector(".season-library"))?.guide(pose, options);
}

export function finishSeasonExample(container) {
  seasonGuides.get(container.querySelector(".season-library"))?.finish();
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function seasonalChart() {
  if (chart) return chart;
  const stage = element("div", "season-chart-stage");
  const backdropCanvas = element("canvas", "season-chart-backdrop");
  backdropCanvas.setAttribute("aria-hidden", "true");
  const chartCanvas = element("canvas", "season-chart-sky");
  chartCanvas.tabIndex = 0;
  stage.append(backdropCanvas, chartCanvas);
  let selection;
  const camera = {};
  const repaint = () => {
    if (!selection) return;
    const { sky, target, layers } = selection;
    drawSky(chartCanvas, sky, target, layers, camera, backdrop);
  };
  const backdrop = createBackdrop(backdropCanvas, repaint);
  const noop = () => {};
  const look = setupLook(chartCanvas, camera, repaint, noop, noop, noop);
  new ResizeObserver(repaint).observe(chartCanvas);
  chart = {
    stage,
    show(season, location) {
      if (!computedSkies.has(season.id)) {
        computedSkies.set(season.id, makeSky(instant(season.day, season.minutes), city));
      }
      selection = { season, sky: computedSkies.get(season.id), target: season.target, layers: season.layers };
      look.stop();
      Object.assign(camera, season.camera);
      chartCanvas.setAttribute("aria-label", location + "的" + season.title + "三维星空，可拖动或用方向键环视");
      repaint();
    },
    guide(pose, { target = selection.target, layers } = {}) {
      selection.target = target;
      if (layers) selection.layers = { ...selection.season.layers, ...layers };
      look.aim(pose, false);
    },
    finish() {
      if (!selection) return;
      selection.target = selection.season.target;
      selection.layers = selection.season.layers;
      repaint();
    },
  };
  return chart;
}

function details(season, onLocate, onInspect) {
  const article = element("article", "panel season-details");
  article.setAttribute("aria-labelledby", "season-title");
  const title = element("h2", "", season.title);
  title.id = "season-title";
  article.append(title, element("p", "season-description", season.description));

  const recognition = element("section", "season-help");
  recognition.append(
    element("h3", "", "怎么认出来"),
    element("p", "", season.observing),
  );
  article.append(recognition);

  const targets = element("div", "season-star-list");
  targets.setAttribute("role", "group");
  targets.setAttribute("aria-label", "查看代表亮星的档案");
  for (const id of season.stars) {
    const star = catalog.get(id);
    if (!star) continue;
    const button = element("button", "season-star");
    button.type = "button";
    button.style.setProperty("--season-star-color", skyColor(star));
    const dot = element("span", "season-star-dot");
    dot.setAttribute("aria-hidden", "true");
    button.append(dot, star.name || star.en || "HIP " + id);
    button.onclick = () => onInspect(id);
    targets.append(button);
  }
  if (targets.childElementCount) article.append(targets);

  const actions = element("div", "season-actions");
  const locate = element("button", "gold-button");
  locate.type = "button";
  const icon = element("i");
  icon.dataset.lucide = "locate-fixed";
  locate.append(icon, "在观星台打开示例");
  locate.onclick = () => onLocate(season);
  actions.append(locate);
  if (season.id === "winter") {
    const meteors = element("a", "soft-button", "在我的城市预演双子座流星雨");
    meteors.href = "#calendar/geminids";
    meteors.dataset.calendarPreview = "";
    meteors.setAttribute("aria-haspopup", "dialog");
    article.append(element("p", "season-description", "十二月，双子座还能帮我们认出一场流星雨。把几条流星轨迹往回延长，看看它们交到哪里。"));
    actions.append(meteors);
  }
  if (season.source) {
    const source = element("a", "season-source", season.source.label);
    source.href = season.source.url;
    source.target = "_blank";
    source.rel = "noreferrer";
    actions.append(source);
  }
  article.append(actions);
  return article;
}

export function renderSeasonLibrary(container, { selectedId, onSelect, onLocate, onInspect }) {
  const current = seasons.find(({ id }) => id === selectedId) ?? seasons[0];
  const focused = container.contains(document.activeElement)
    ? document.activeElement.dataset.seasonId
    : null;
  const intro = element(
    "p",
    "season-intro",
    "地球绕太阳公转，夜晚朝向的天区会随季节变化。用" + city.name + "的四个夜晚，对照容易认出的星群。",
  );
  const guide = element("dl", "season-concepts");
  guide.setAttribute("aria-label", "星空里能看见什么");
  for (const [name, description] of concepts) {
    const item = element("div");
    item.append(element("dt", "", name), element("dd", "", description));
    guide.append(item);
  }
  const picker = element("div", "season-picker");
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-label", "选择季节");
  let restoreFocus;
  for (const season of seasons) {
    const button = element("button", "season-choice");
    button.type = "button";
    button.dataset.seasonId = season.id;
    button.setAttribute("aria-pressed", String(season.id === current.id));
    button.append(
      element("strong", "", season.name),
      element("span", "", season.title),
    );
    button.onclick = () => onSelect(season.id);
    if (season.id === focused) restoreFocus = button;
    picker.append(button);
  }

  const layout = element("div", "season-library");
  const figure = element("figure", "panel season-chart");
  const preview = seasonalChart();
  const caption = element("figcaption");
  const location = element("span");
  caption.append(location, element("span", "", "拖动环视 · 滚轮缩放"));
  figure.append(preview.stage, caption);
  layout.append(figure);
  container.replaceChildren(guide, intro, picker, layout);
  let detail;

  function show(season) {
    location.textContent = city.name + " · " + season.day + " " + formatHour(season.minutes);
    detail?.remove();
    detail = details(season, onLocate, onInspect);
    layout.append(detail);
    for (const button of picker.children) {
      button.setAttribute("aria-pressed", String(button.dataset.seasonId === season.id));
    }
    preview.show(season, location.textContent);
  }

  show(current);
  seasonGuides.set(layout, {
    guide: preview.guide,
    finish: preview.finish,
    show(id) {
      const season = seasons.find((entry) => entry.id === id);
      if (season) {
        show(season);
        window.lucide?.createIcons();
      }
    },
  });
  restoreFocus?.focus({ preventScroll: true });
}
