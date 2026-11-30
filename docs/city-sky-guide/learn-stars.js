import { starProfiles } from "./data/star-profiles.js";
import { catalog, skyColor } from "./sky.js";

const starGuides = new WeakMap();

export function showStarProfile(container, id) {
  starGuides.get(container.querySelector(".star-library"))?.(id);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function starMarker() {
  const dot = element("span", "star-library-dot");
  dot.setAttribute("aria-hidden", "true");
  return dot;
}

function details(profile, onLocate) {
  const star = catalog.get(profile.id);
  const article = element("article", "panel star-library-detail");
  article.setAttribute("aria-labelledby", "star-library-name");
  article.style.setProperty("--star-color", skyColor(star));

  const header = element("header", "star-library-heading");
  const title = element("h2", "", star.name);
  title.id = "star-library-name";
  const english = element("p", "", star.en);
  english.lang = "en";
  const names = element("div");
  names.append(title, english);
  header.append(starMarker(), names);

  const statistics = element("dl", "star-library-stats");
  const facts = [
    ["所属星座", profile.constellation],
    ["距地球", profile.distance],
    ["视星等", star.mag.toFixed(2), "数值越小，从地球上看起来就越亮。"],
  ];
  for (const [label, value, hint] of facts) {
    if (!value) continue;
    const fact = element("div");
    const term = element("dt", "", label);
    if (hint) term.title = hint;
    fact.append(term, element("dd", "", value));
    statistics.append(fact);
  }

  const locate = element("button", "gold-button");
  locate.type = "button";
  const icon = element("i");
  icon.dataset.lucide = "locate-fixed";
  locate.append(icon, "在三维观星台找它");
  locate.onclick = () => onLocate(profile.id);

  const description = element("p", "star-library-summary", profile.description);
  const recognition = element("section", "star-library-section");
  recognition.append(
    element("h3", "", "怎么认出它"),
    element("p", "", profile.observing),
  );
  article.append(header, statistics, description, recognition);

  if (profile.story) {
    const story = element("section", "star-library-section");
    story.append(
      element("h3", "", "名字和故事"),
      element("p", "", profile.story),
    );
    article.append(story);
  }

  const actions = element("div", "star-library-actions");
  actions.append(locate);
  article.append(actions);

  if (profile.sources?.length) {
    const sources = element("details", "star-library-sources");
    const title = element("summary", "", "资料来源");
    const list = element("ul");
    for (const { label, url } of profile.sources) {
      const source = element("li");
      const link = element("a", "", label);
      link.href = url;
      link.target = "_blank";
      link.rel = "noreferrer";
      source.append(link);
      list.append(source);
    }
    sources.append(title, list);
    article.append(sources);
  }
  return article;
}

export function renderStarLibrary(container, { selectedId, onSelect, onLocate }) {
  const profiles = starProfiles.filter(({ id }) => catalog.has(id));
  const current = profiles.find(({ id }) => id === Number(selectedId)) ?? profiles[0];
  if (!current) {
    container.replaceChildren();
    return;
  }

  const layout = element("div", "star-library");
  const directory = element("section", "panel star-library-directory");
  const heading = element("h2", "", "亮星图鉴");
  const atlas = element("a", "soft-button star-library-atlas", "按天区认星");
  atlas.href = "#learn/stars/atlas";
  const grid = element("div", "star-library-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "选择要了解的亮星");
  const previousFocus = document.activeElement;
  const focusedId = container.contains(previousFocus)
    ? Number(previousFocus.dataset.starId)
    : null;
  let restoreFocus;
  for (const profile of profiles) {
    const star = catalog.get(profile.id);
    const button = element("button", "star-library-card");
    button.type = "button";
    button.dataset.starId = profile.id;
    button.setAttribute("aria-pressed", String(profile.id === current.id));
    button.style.setProperty("--star-color", skyColor(star));
    const text = element("span", "star-library-card-text");
    text.append(
      element("strong", "", star.name),
      element("small", "", profile.constellation),
    );
    button.append(starMarker(), text);
    button.onclick = () => onSelect(profile.id);
    if (profile.id === focusedId && profile.id === current.id) restoreFocus = button;
    grid.append(button);
  }
  directory.append(heading, atlas, grid);
  let detail = details(current, onLocate);
  layout.append(directory, detail);
  container.replaceChildren(layout);
  starGuides.set(layout, (id) => {
    const profile = profiles.find((entry) => entry.id === id);
    if (!profile) return;
    const next = details(profile, onLocate);
    detail.replaceWith(next);
    detail = next;
    for (const button of grid.children) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.starId) === id));
    }
    window.lucide?.createIcons();
  });
  restoreFocus?.focus({ preventScroll: true });
}
