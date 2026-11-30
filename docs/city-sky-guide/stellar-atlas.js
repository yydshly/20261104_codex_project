import { constellations } from "./data/constellations.js";
import { photoRecognitionSamples } from "./data/photo-recognition-samples.js";
import { starProfiles } from "./data/star-profiles.js";
import { stellarRegions } from "./data/stellar-regions.js";
import { catalog, direction, formatHour, instant, starAt } from "./sky.js";
import { renderStellarGuide } from "./stellar-guide.js";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function link(text, href, className) {
  const node = element("a", className, text);
  node.href = href;
  return node;
}

function source(text, href) {
  const node = link(text, href);
  node.target = "_blank";
  node.rel = "noopener noreferrer";
  return node;
}

function fieldPhoto(photo) {
  const figure = element("figure", "stellar-atlas-photo");
  const image = element("img");
  image.src = photo.src;
  image.alt = photo.alt;
  image.decoding = "async";
  const caption = element("figcaption", "credit");
  caption.append(source(photo.credit, photo.sourceUrl), " · ", source(photo.license, photo.licenseUrl));
  if (photo.changes) caption.append(" · " + photo.changes);
  figure.append(image, caption);
  return figure;
}

function starList(stars, { city, day, minutes, onLocate }) {
  const section = element("section", "stellar-atlas-stars");
  const title = element("h4", "", "从这几颗亮星认起");
  const clock = element("p", "fine", city.name + " · " + day + " " + formatHour(minutes) + "（北京时间）");
  const list = element("ul", "stellar-atlas-targets");
  const time = instant(day, minutes);
  for (const { id, cue, name } of stars) {
    const star = catalog.get(id);
    const displayName = star.name || name || "HIP " + id;
    const { az, alt } = starAt(id, time, city);
    const bearing = alt >= 0
      ? direction(az) + " · 仰角 " + Math.round(alt) + "°"
      : "地平线下 " + Math.round(-alt) + "°";
    const row = element("li");
    const target = element("button", "stellar-atlas-target");
    target.type = "button";
    target.setAttribute("aria-label", "在观星台找" + displayName + " · " + bearing);
    target.append(element("strong", "", displayName), element("span", "fine", bearing));
    target.onclick = () => onLocate(id);
    row.append(target, element("p", "", cue));
    list.append(row);
  }
  section.append(title, clock, list);
  return section;
}

function fieldDetails(region, options) {
  const content = element("div", "stellar-atlas-content");
  const overview = element("div", "stellar-atlas-overview");
  overview.append(element("h3", "", region.title), element("p", "", region.overview));
  const observe = element("p", "stellar-atlas-observe");
  observe.append(element("strong", "", "怎么找"), " " + region.observe);
  overview.append(observe);
  const map = link("在观星台查看这片天区", "#sky/constellations/" + region.constellationId, "gold-button");
  overview.append(map);
  const context = element("div", "stellar-atlas-context");
  context.append(fieldPhoto(region.photo), overview);
  content.append(context, starList(region.stars, options));
  const related = element("nav", "stellar-atlas-stories");
  related.setAttribute("aria-label", "这片天区的故事");
  related.append(element("h4", "", "这片天区的故事"));
  const links = element("div", "stellar-atlas-links");
  for (const { id, label } of region.stories) links.append(link(label, "#learn/stories/" + id, "soft-button"));
  related.append(links);
  content.append(related);
  if (region.references?.length) {
    const references = element("details", "star-library-sources");
    const items = element("ul");
    for (const { label, url } of region.references) {
      const item = element("li");
      item.append(source(label, url));
      items.append(item);
    }
    references.append(element("summary", "", "观测资料与出处"), items);
    content.append(references);
  }
  return content;
}

export function renderStellarAtlas(container, options) {
  const atlas = element("section", "panel stellar-atlas");
  const title = element("h2", "", "从地球看银河系");
  const introduction = element("p", "", "太阳也在银河系里。我们从地球向外看，远近不同的恒星会投影在同一片夜空。先用实拍认出几颗亮星，再去观星台查看它们在当前城市的方位。");
  const guide = element("section");
  const coverage = element("ul", "stellar-atlas-coverage");
  for (const item of [
    "星表 " + catalog.size.toLocaleString("zh-CN") + " 颗恒星",
    "全天 " + constellations.length + " 个星座",
    "亮星档案 " + starProfiles.length + " 颗",
    "照片识别 " + (photoRecognitionSamples.length + 1) + " 组星形",
  ]) coverage.append(element("li", "", item));
  const views = element("nav", "stellar-atlas-links");
  views.setAttribute("aria-label", "从不同角度认识银河系");
  views.append(
    link("看银河系全貌和太阳的位置", "#learn/galaxies/milky-way", "soft-button"),
    link("查亮星档案", "#learn/stars", "soft-button"),
    link("拿照片试认", "#learn/photo", "soft-button"),
  );
  const selector = element("div", "stellar-atlas-selector");
  selector.setAttribute("role", "group");
  selector.setAttribute("aria-label", "选择要认识的天区");
  for (const region of stellarRegions) {
    const button = element("button", "soft-button", region.title);
    button.type = "button";
    button.dataset.regionId = region.id;
    button.onclick = () => {
      select(region);
      options.onSelect(region.id);
    };
    selector.append(button);
  }
  const detail = element("div", "stellar-atlas-detail");
  function select(region) {
    for (const button of selector.children) {
      button.setAttribute("aria-pressed", String(button.dataset.regionId === region.id));
    }
    detail.replaceChildren(fieldDetails(region, options));
  }
  select(stellarRegions.find(({ id }) => id === options.selectedId) ?? stellarRegions[0]);
  const skip = element("button", "soft-button stellar-atlas-skip", "直接按天区浏览");
  skip.type = "button";
  skip.onclick = () => {
    selector.scrollIntoView({ block: "start", behavior: "instant" });
    selector.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  };
  atlas.append(title, introduction, skip, guide, coverage, views, selector, detail);
  container.replaceChildren(atlas);
  return renderStellarGuide(guide, {
    startGuide: options.startGuide,
    onObserve: options.onObserve,
    onPractice: options.onPractice,
  });
}
