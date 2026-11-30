import { planetFacts } from "./data/solar.js";
import { moonCycle, moonSample } from "./moon-cycle.js";
import { drawMoonCycle } from "./moon-view.js";
import { direction, formatHour, instant, localNow, makeSky } from "./sky.js";
import { createCosmicSpace } from "./cosmic-space.js";

const dayMs = 86_400_000;
export const solarDiscoveryRoute = "tour/planet-discovery";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function spatialScene(title, mode, note) {
  const details = element("details", "lesson-sky");
  details.append(element("summary", "", title));
  const canvas = element("canvas", "solar-moon-canvas scale-space-canvas");
  const caption = element("p", "fine", note);
  let renderer;
  details.ontoggle = () => {
    if (!details.open || renderer) return;
    details.append(caption, canvas);
    renderer = createCosmicSpace(canvas);
    renderer.show(mode);
  };
  return {
    details,
    dispose() {
      renderer?.dispose();
    },
  };
}

function beijingTime(date) {
  const { day, minutes } = localNow(date.getTime());
  return day + " " + formatHour(minutes);
}

function dateCaption(date) {
  const { day } = localNow(date.getTime());
  return Number(day.slice(5, 7)) + "月" + Number(day.slice(8)) + "日";
}

function moonSection() {
  const cycle = moonCycle();
  const firstQuarter = cycle.quarters[1];
  const article = element("article", "panel solar-moon");
  const header = element("header", "solar-section-head");
  const heading = element("h2", "", "月亮为什么会变");
  heading.id = "solar-moon-title";
  article.setAttribute("aria-labelledby", heading.id);
  header.append(
    heading,
    element("p", "", "太阳照亮月球朝向它的一半。月球绕地球运行时，我们从地球看到的亮面比例会改变。"),
  );

  const figure = element("figure", "solar-moon-figure");
  const visuals = element("div", "solar-moon-visuals");
  const orbit = element("canvas", "solar-moon-canvas solar-orbit-preview");
  orbit.id = "solar-moon-orbit";
  orbit.hidden = true;
  const canvas = element("canvas", "solar-moon-canvas");
  canvas.setAttribute("role", "img");
  visuals.append(orbit, canvas);
  const caption = element("figcaption", "solar-moon-caption");
  const phaseName = element("strong");
  const phaseTime = element("span");
  const fraction = element("span");
  const orbitToggle = element("button", "soft-button solar-orbit-toggle", "3D 轨道");
  orbitToggle.type = "button";
  orbitToggle.setAttribute("aria-controls", orbit.id);
  orbitToggle.setAttribute("aria-pressed", "false");
  caption.append(phaseName, phaseTime, fraction, orbitToggle);
  figure.append(visuals, caption);

  const controls = element("div", "solar-moon-controls");
  const label = element("label", "", "拖动时间看月相");
  label.htmlFor = "solar-moon-range";
  const slider = element("input", "solar-moon-range");
  slider.id = label.htmlFor;
  slider.type = "range";
  slider.min = "0";
  slider.max = String(cycle.durationDays);
  slider.step = "any";
  slider.value = String(firstQuarter.offset);
  const explanation = element(
    "p", "solar-moon-note",
    "北半球月相示意。图中的天体大小与距离经过简化，时刻使用北京时间。",
  );
  const orbitHint = element("p", "solar-moon-note", "金色虚线沿阳光方向。拖动 3D 轨道或用方向键换角度。左右画面使用同一时刻。");
  orbitHint.id = "solar-orbit-hint";
  orbitHint.hidden = true;
  orbit.setAttribute("aria-describedby", orbitHint.id);
  slider.setAttribute("aria-describedby", "solar-moon-note");
  explanation.id = "solar-moon-note";
  const moonSource = element("a", "solar-planet-source", "NASA 月相资料");
  moonSource.href = "https://science.nasa.gov/moon/moon-phases/";
  moonSource.target = "_blank";
  moonSource.rel = "noreferrer";
  explanation.append(" ", moonSource);

  const presets = element("div", "solar-moon-presets");
  presets.setAttribute("role", "group");
  presets.setAttribute("aria-label", "选择一个关键月相");
  const buttons = cycle.quarters.map((quarter, index) => {
    const button = element("button", "solar-moon-preset");
    button.type = "button";
    button.dataset.quarter = String(index);
    button.append(element("strong", "", quarter.name), element("span", "", dateCaption(quarter.date)));
    button.onclick = () => {
      slider.value = String(quarter.offset);
      update(quarter.date);
    };
    presets.append(button);
    return button;
  });

  let sample;
  let renderer;
  function repaint() {
    if (sample) drawMoonCycle(canvas, sample, { includeOrbit: orbit.hidden });
  }
  orbitToggle.onclick = () => {
    const spatial = orbit.hidden;
    orbit.hidden = orbitHint.hidden = !spatial;
    visuals.toggleAttribute("data-spatial", spatial);
    orbitToggle.setAttribute("aria-pressed", String(spatial));
    if (spatial) {
      renderer ??= createCosmicSpace(orbit);
      renderer.show("moon");
      if (sample) renderer.setPhase(sample.phase / 360);
    }
    repaint();
  }
  function update(date) {
    sample = moonSample(date);
    if (!orbit.hidden) renderer.setPhase(sample.phase / 360);
    const lit = Number((sample.fraction * 100).toFixed(1)) + "%";
    const time = beijingTime(date);
    phaseName.textContent = sample.name;
    phaseTime.textContent = time;
    fraction.textContent = "亮面占比 " + lit;
    slider.setAttribute("aria-valuetext", time + " " + sample.name + "，亮面占 " + lit);
    canvas.setAttribute("aria-label", sample.name + "示意，从地球看亮面占可见月面的 " + lit);
    cycle.quarters.forEach((quarter, index) => {
      const nearby = Math.abs(date.getTime() - quarter.date.getTime()) < 60_000;
      buttons[index].setAttribute("aria-pressed", String(nearby));
    });
    repaint();
  }

  slider.oninput = () => update(new Date(cycle.start.getTime() + Number(slider.value) * dayMs));
  controls.append(label, slider, presets, explanation, orbitHint);
  article.append(header, figure, controls);
  const observer = new ResizeObserver(repaint);
  return {
    article,
    dispose() {
      observer.disconnect();
      renderer?.dispose();
    },
    activate() {
      update(firstQuarter.date);
      observer.observe(canvas);
    },
  };
}

function planetCard(body, onLocate) {
  const info = planetFacts[body.id];
  const above = body.alt >= 0;
  const article = element("article", "solar-planet");
  const heading = element("h3", "", body.name);
  const bearing = direction(body.az) + " " + Number(body.az.toFixed(1)) + "°";
  const elevation = Math.abs(body.alt).toFixed(1) + "°";
  const location = element(
    "p", "solar-planet-loc",
    above ? bearing + " · 仰角 " + elevation : "地平线下 " + elevation,
  );
  if (above) location.dataset.above = "true";
  const description = element("p", "solar-planet-description", info.description);
  const footer = element("div", "solar-planet-actions");
  const locate = element(
    "button", "solar-planet-locate",
    above ? "在观星台找它" : "在观星台查看",
  );
  locate.type = "button";
  locate.setAttribute("aria-label", "在观星台查看" + body.name);
  locate.onclick = () => onLocate(body.id);
  footer.append(locate);
  if (info.source) {
    const source = element("a", "solar-planet-source", "资料");
    source.href = info.source.url;
    source.target = "_blank";
    source.rel = "noreferrer";
    source.setAttribute("aria-label", info.source.label);
    footer.append(source);
  }
  article.append(heading, location, description, footer);
  return article;
}

function planetSection(city, day, minutes, onLocate) {
  const planets = makeSky(instant(day, minutes), city).planets.filter(({ kind }) => kind === "行星");
  const byId = new Map(planets.map((body) => [body.id, body]));
  const section = element("section", "panel solar-planets");
  const header = element("header", "solar-section-head");
  const heading = element("h2", "", "肉眼可辨的五颗行星");
  heading.id = "solar-planets-title";
  section.setAttribute("aria-labelledby", heading.id);
  header.append(heading, element("p", "", city.name + " · " + day + " " + formatHour(minutes) + "（北京时间）"));
  const grid = element("div", "solar-planet-grid");
  for (const id of Object.keys(planetFacts)) {
    const planet = byId.get(id);
    if (planet) grid.append(planetCard(planet, onLocate));
  }
  section.append(
    header,
    grid,
    element("p", "solar-moon-note", "仰角以地平线为起点。实际能否看见，也受天光、天气和遮挡影响。"),
  );
  return section;
}

function discoveryEntry() {
  const link = element("a", "solar-discovery");
  link.href = "#" + solarDiscoveryRoute;
  const play = element("span", "solar-discovery-play");
  const icon = element("i");
  icon.dataset.lucide = "play";
  play.setAttribute("aria-hidden", "true");
  play.append(icon);
  const copy = element("span", "solar-discovery-copy");
  const title = element("strong", "", "行星是怎么发现的");
  title.id = "solar-discovery-title";
  const detail = element("span", "", "看天王星如何被发现，再拖动试算海王星的位置。");
  detail.id = "solar-discovery-detail";
  copy.append(title, detail);
  link.setAttribute("aria-labelledby", title.id);
  link.setAttribute("aria-describedby", detail.id);
  link.append(play, copy);
  return link;
}

export function renderSolarLibrary(container, { city, day, minutes, onLocate }) {
  const layout = element("div", "solar-library");
  const moon = moonSection();
  const planets = planetSection(city, day, minutes, onLocate);
  const orbits = spatialScene("拖动看八大行星的 3D 轨道", 1,
    "中间的金色球是太阳，彩色小球是八颗行星，细圈是它们各自的轨道。最外一圈属于海王星。拖动画面可换角度。行星位置与大小为示意。");
  planets.append(orbits.details);
  layout.append(discoveryEntry(), moon.article, planets);
  container.replaceChildren(layout);
  moon.activate();
  return () => {
    moon.dispose();
    orbits.dispose();
  };
}
