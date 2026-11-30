import { cities } from "./data/cities.js";
import { photoExample as photo } from "./data/photo.js";
import { catalog, direction, formatHour, instant, starAt } from "./sky.js";
import { drawGlobe } from "./globe.js";
import { seasons } from "./data/seasons.js";
import { starStories } from "./data/star-stories.js";
import { worldStarStories } from "./data/world-star-stories.js";
import { dunhuangGuide } from "./data/dunhuang-tale.js";
import { crabNebulaGuide } from "./data/crab-nebula-tale.js";
import { orionScorpiusGuide } from "./data/orion-scorpius-tale.js";
import { qixiStoryGuide } from "./data/qixi-story-tale.js";
import { matarikiStoryGuide } from "./data/matariki-story-tale.js";
import { emuStoryGuide } from "./data/emu-story-tale.js";
import { chapters, observation } from "./data/tour.js";
import { addLessonSky } from "./lesson-sky.js";
import { dunhuangRoute } from "./story-dunhuang.js";
import { crabNebulaRoute } from "./story-crab-nebula.js";
import { orionScorpiusRoute } from "./story-orion-scorpius.js";
import { qixiStoryRoute } from "./story-qixi.js";
import { matarikiStoryRoute } from "./story-matariki.js";
import { emuStoryRoute } from "./story-emu.js";
import { mountPhotoRecognition } from "./photo-recognition.js";

const winter = seasons.find(({ id }) => id === "winter");
const storyChapters = { north: "polaris", summer: "qixi", history: "polaris" };

const articles = {
  north: {
    pattern: "dipper",
    type: "观测方法",
    title: "跟着北斗找北",
    summary: "从斗口的两颗星，找到地理北方。",
    text: "找出大勺子形状的北斗七星。在勺口不连勺柄的一侧，从天璇经过天枢，朝同一个方向延伸约五倍两星间距，便来到北极星附近。面向它时，你大致朝向地理北方。",
    story:
      "地球绕轴自转，北极星恰好位于地轴朝北延伸的方向附近。隔几个小时再看，北斗转过一段弧，北极星却几乎留在原处。这种差别让它成为辨认方向的参照。",
    mapNote: "地平线上的正北在北极星下方。向南旅行时，北极星在天空中的位置会逐渐降低。",
    ids: [53910, 54061, 11767],
    sources: [{
      label: "NASA · 北极星与辨向",
      url: "https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/",
    }],
  },
  ...starStories,
  ...worldStarStories,
};
const link = (url, label) =>
  '<a target="_blank" rel="noreferrer" href="' + url + '">' + label + "</a>";
const storyState = { id: "north", filter: "", skySubject: "", scope: "" };
const regions = {
  matariki: "新西兰 · 毛利",
  "greek-orion": "古地中海",
  "sky-emu": "澳大利亚 · Kamilaroi 与 Euahlayi",
  sopdet: "古埃及",
  hokulea: "夏威夷",
};
const regionLabel = (id) => regions[id] ?? articles[id].regionName;
const inScope = (id, scope) => {
  const worldwide = Boolean(regionLabel(id)) || articles[id].region === "world";
  return !scope || (scope === "world" ? worldwide : !worldwide);
};
const skySubjects = [
  { label: "昴星团", ids: ["matariki", "greek-pleiades", "mesopotamian-mul-apin"] },
  { label: "银河暗带", ids: ["sky-emu", "andean-yacana"] },
  { label: "北极星与北斗", ids: ["north", "history", "sami-sarvva", "dhruva", "hokulea"] },
  { label: "织女星与牛郎星", ids: ["summer", "japanese-tanabata"] },
  { label: "老人星", ids: ["old-man", "arabian-suhayl"] },
  { label: "猎户座与天蝎座", ids: ["shen-shang", "greek-orion", "antares-atmosphere"] },
];
const subjectByStory = (id) => skySubjects.find(({ ids }) => ids.includes(id));
const featuredStories = [
  { route: emuStoryRoute, title: emuStoryGuide.title, description: "从南十字转向暗云，比较悉尼与北京。", world: true },
  { route: matarikiStoryRoute, title: matarikiStoryGuide.title, description: "在新西兰的冬日黎明找星，了解毛利新年。", world: true },
  { route: dunhuangRoute, title: dunhuangGuide.title, description: "敦煌原卷、现代 3D 星图与今晚的城市星空" },
  { route: crabNebulaRoute, title: crabNebulaGuide.title, description: "从宋代客星记录看到哈勃实拍里的气体膨胀" },
  { route: orionScorpiusRoute, title: orionScorpiusGuide.title, description: "两则故事，同一片星空。对照北京和悉尼。", world: true, china: true },
  { route: qixiStoryRoute, title: qixiStoryGuide.title, description: "沿银河找牛郎织女，再拉远看夏季大三角。" },
];
const storyGuideLinks = {
  history: dunhuangRoute, tianguan: crabNebulaRoute, summer: qixiStoryRoute, matariki: matarikiStoryRoute,
  "shen-shang": orionScorpiusRoute, "greek-orion": orionScorpiusRoute, "sky-emu": emuStoryRoute,
};

function showStoryImages(reading, media) {
  if (!media?.length) return;
  const doc = reading.ownerDocument;
  const gallery = doc.createElement("section");
  gallery.className = "story-observation-media";
  gallery.setAttribute("aria-label", "观测图像");
  for (const item of media) {
    const figure = doc.createElement("figure");
    const frame = doc.createElement("div");
    frame.className = "story-observation-frame";
    const image = doc.createElement("img");
    image.src = item.src;
    image.alt = item.alt;
    image.width = item.width;
    image.height = item.height;
    image.decoding = "async";
    frame.append(image);
    for (const { x, y, label } of item.markers ?? []) {
      const pin = doc.createElement("span");
      pin.className = "story-observation-pin";
      pin.style.left = x * 100 + "%";
      pin.style.top = y * 100 + "%";
      pin.textContent = label;
      frame.append(pin);
    }
    const caption = doc.createElement("figcaption");
    const explanation = doc.createElement("p");
    explanation.textContent = item.caption;
    const credit = doc.createElement("small");
    credit.className = "credit";
    for (const [text, url] of [[item.credit, item.sourceUrl], [item.license, item.licenseUrl]]) {
      if (credit.childElementCount) credit.append(" · ");
      const external = doc.createElement("a");
      external.href = url;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      external.textContent = text;
      credit.append(external);
    }
    if (item.changes) credit.append(" · " + item.changes);
    caption.append(explanation, credit);
    figure.append(frame, caption);
    gallery.append(figure);
  }
  reading.querySelector(".story-reading-notes").before(gallery);
}

let compareId = "guangzhou";

function renderStories(el, state, actions) {
  const story = articles[storyState.id];
  const date = instant(state.day, state.minutes);
  const stars = story.ids.map((id) => ({
    id,
    name: story.names?.[id] ?? (catalog.get(id)?.name || "HIP " + id),
    ...starAt(id, date, state.city),
  }));
  const above = stars.find(({ alt }) => alt >= 0);
  const entries = Object.entries(articles).filter(([id]) => inScope(id, storyState.scope));
  const storyTypes = [...new Set(entries.map(([, { type }]) => type))];
  const subjects = skySubjects.filter(({ ids }) => ids.some((id) => articles[id] && inScope(id, storyState.scope)));
  const related = subjectByStory(storyState.id)?.ids.filter((id) => id !== storyState.id && articles[id]) ?? [];
  const features = featuredStories.filter(({ world, china }) => !storyState.scope ||
    (storyState.scope === "world" ? world : !world || china));
  el.innerHTML = `
    <nav class="story-scope" aria-label="按故事地区浏览">
      ${[["", "全部故事"], ["china", "中国故事"], ["world", "世界星空故事"]].map(([scope, label]) => `
        <a class="soft-button" aria-current="${storyState.scope === scope}" href="#learn/stories${scope ? "/" + scope : ""}">${label}</a>
      `).join("")}
    </nav>
    <div class="story-features">${features.map(({ route, title, description }) => `
      <a class="story-feature" href="#${route}" data-story-guide>
        <div><strong>${title}</strong><small>${description}</small></div>
        <span>听讲解 →</span>
      </a>`).join("")}</div>
    <div class="story-toolbar">
      <label>按主题查看 <select id="story-filter"><option value="">全部主题</option>
        ${storyTypes.map((type) => `<option>${type}</option>`).join("")}
      </select></label>
      <label>按星星和天区 <select id="story-subject"><option value="">全部星空</option>
        ${subjects.map(({ label }) => `<option>${label}</option>`).join("")}
      </select></label>
      <p class="fine" id="story-count" aria-live="polite"></p>
    </div>
    <div class="story-list story-collection" aria-label="星空故事">
      ${Object.entries(articles).map(([id, entry]) => `
        <a class="story-card" href="#learn/stories/${id}" data-article="${id}" aria-current="${id === storyState.id}">
          <div><small class="obj-tag">${regionLabel(id) ? regionLabel(id) + " · " : ""}${entry.type}</small><h3>${entry.title}</h3><p>${entry.summary}</p></div>
        </a>`).join("")}
    </div>
    <article class="panel reading">
      <small class="obj-tag">${regionLabel(storyState.id) ? regionLabel(storyState.id) + " · " : ""}${story.type}</small>
      <h2 tabindex="-1">${story.title}</h2>
      <p>${story.text}</p><p>${story.story}</p>
      <div class="callout story-reading-notes">
        <strong>${state.city.name} · ${state.day} ${formatHour(state.minutes)}（北京时间）</strong>
        <p>${story.mapNote}</p>
        <ul class="story-star-list">${stars.map(({ id, name, az, alt }) => {
          if (alt < 0) return `<li>${name} · 地平线以下</li>`;
          const bearing = `${direction(az)} ${Math.round(az) % 360}° · 仰角 ${Math.round(alt)}°`;
          return `<li><button class="soft-button story-star" type="button" data-focus="${id}"
            aria-label="在观星台查看${name}">${name} · ${bearing} ↗</button></li>`;
        }).join("")}</ul>
        ${above ? "" : '<a class="soft-button" href="#sky">去观星台调整城市或时间</a>'}
      </div>
      ${storyState.id === "north" ? '<a class="soft-button" href="#learn/north">对照不同地点怎么找北</a>' : ""}
      ${storyGuideLinks[storyState.id] ? `<a class="soft-button" href="#${storyGuideLinks[storyState.id]}" data-story-guide>打开语音导览</a>` : ""}
      ${related.length ? `<nav class="story-related" aria-label="相关星空故事">
        ${related.map((id) => `<a class="soft-button" href="#learn/stories/${id}">${articles[id].title} →</a>`).join("")}
      </nav>` : ""}
      <details class="story-reading-sources" open>
        <summary>资料与出处</summary>
        <ul>${story.sources.map(({ url, label }) => `<li>${link(url, label)}</li>`).join("")}</ul>
      </details>
    </article>`;
  const filter = el.querySelector("#story-filter");
  const skySubject = el.querySelector("#story-subject");
  const cards = el.querySelectorAll("[data-article]");
  const count = el.querySelector("#story-count");
  const reading = el.querySelector(".reading");
  showStoryImages(reading, story.media);
  function applyFilter() {
    let shown = 0;
    for (const card of cards) {
      const id = card.dataset.article;
      card.hidden = !inScope(id, storyState.scope) ||
        Boolean(storyState.filter && articles[id].type !== storyState.filter) ||
        Boolean(storyState.skySubject && subjectByStory(id)?.label !== storyState.skySubject);
      if (!card.hidden) shown++;
      if (id === storyState.id) reading.hidden = card.hidden;
    }
    count.textContent = shown ? `${shown} 篇故事与观测记录` : "没有符合这组筛选的故事，可以切回全部主题或全部星空。";
  }
  filter.value = storyState.filter;
  filter.onchange = () => {
    storyState.filter = filter.value;
    applyFilter();
  };
  skySubject.value = storyState.skySubject;
  skySubject.onchange = () => {
    storyState.skySubject = skySubject.value;
    applyFilter();
  };
  applyFilter();
  for (const guide of el.querySelectorAll("[data-story-guide]")) guide.onclick = (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !actions.openStory) return;
    event.preventDefault();
    actions.openStory(guide.hash.slice(1));
  };
  for (const card of cards) {
    card.onclick = (event) => {
      if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (storyState.id !== card.dataset.article || card.hidden) {
        chooseStory(card.dataset.article);
        history.pushState(null, "", card.hash);
        renderStories(el, state, actions);
      }
      el.querySelector(".reading h2").focus();
    };
  }
  for (const button of el.querySelectorAll("[data-focus]"))
    button.onclick = () => actions.focus(Number(button.dataset.focus));

  const chapter = chapters.find(({ id }) => id === storyChapters[storyState.id]);
  if (chapter) {
    reading.dataset.skyChapter = chapter.id;
    addLessonSky(reading, "在 3D 夜空里看这个故事", { ...observation, ...chapter });
  } else {
    function addStorySky(title, clock, target, pattern) {
      addLessonSky(reading, title, { ...clock,
        camera: { az: target.az, alt: target.alt, fov: 65 }, target: target.id,
        layers: { patterns: [pattern], labels: story.ids, labelsBelow: story.labelsBelow, names: false, terrain: true },
      });
    }
    if (above) addStorySky("在当前 3D 夜空里看这个故事", state, above, story.pattern);
    for (const { label, cityId, day, minutes, pattern, target: targetId } of story.examples ?? []) {
      const city = cities.find(({ id }) => id === cityId);
      const time = instant(day, minutes);
      const stars = story.ids.map((id) => ({ id, ...starAt(id, time, city) })).filter(({ alt }) => alt >= 0);
      const target = stars.find(({ id }) => id === targetId) ?? stars[0];
      if (target) addStorySky(label, { city, day, minutes }, target, pattern ?? story.pattern);
    }
  }
}
export function renderLesson(tab, el, state, actions) {
  if (tab === "intro") {
    el.innerHTML =
      '<div class="lesson-layout"><article class="panel pad"><div class="overline">读图第一步</div><h2>把天空的方向画在纸上</h2><p>星图上的每个点，都对应从地球望出去的一个方向。两颗星在图上挨得很近，在宇宙中却可能相隔很远。</p><ol><li>找地平线：沿远处的地景左右拖动，留意东、南、西、北的标记。向下拖动让镜头抬高，直到头顶。</li><li>找亮点：通常越亮的恒星画得越大。星等数值越小，天体越亮。</li><li>连图案：连线帮助辨认星群。转向时，屏幕下方的罗盘会显示你面对的方位。</li></ol><div class="actions"><a class="gold-button" href="#sky">去读我的城市星图</a></div></article><article class="panel pad"><h2>三种常见的星图</h2><h3>纸上星图</h3><p>把一片天区的恒星位置固定在纸上，适合反复查找和比对。</p><h3>活动星图</h3><p>转动日期和时间，让窗口露出指定纬度当时位于地平线以上的天区。</p><h3>电子星图</h3><p>利用观测地点、时间和天体坐标即时计算。试着把时间向后拨两小时，看看同一颗星走到了哪里。</p>' +
      link(
        "https://hk.space.museum/sc/web/spm/resources/observation-skills.html",
        "香港太空馆 · 观测指南",
      ) +
      "</article></div>";
    addLessonSky(el.querySelector(".panel"), "在 3D 星图里练习辨方向", winter);
    return;
  }
  if (tab === "earth") {
    if (compareId === state.city.id)
      compareId = cities.find((c) => c.id !== state.city.id).id;
    const other = cities.find((c) => c.id === compareId);
    const date = instant(state.day, state.minutes);
    const selectedCities = [state.city, other];
    const row = (city) => {
      const a = starAt(11767, date, city),
        v = starAt(91262, date, city);
      return (
        "<tr><td>" +
        city.name +
        "</td><td>" +
        Math.abs(city.lat).toFixed(1) +
        "°" +
        (city.lat >= 0 ? "N" : "S") +
        "</td><td>" +
        a.alt.toFixed(1) +
        "°</td><td>" +
        (v.alt < 0
          ? "地平线下"
          : direction(v.az) + " " + v.alt.toFixed(0) + "°") +
        "</td></tr>"
      );
    };
    el.innerHTML =
      '<div class="lesson-layout"><article class="panel pad"><h2>同一时刻，两座城市</h2><canvas class="geo-canvas" id="earth-map" aria-describedby="earth-map-hint"></canvas><p class="fine" id="earth-map-hint">拖动地球或用方向键旋转。金色为观测点，浅蓝为对照点。海岸线来自 Natural Earth。</p><div class="actions"><button id="reset-earth-map" type="button" class="soft-button" style="touch-action:manipulation;min-height:44px">回到双城视角</button></div></article><article class="panel pad"><h2>换个纬度，抬头的角度也变了</h2><p>' +
      state.day +
      " " +
      formatHour(state.minutes) +
      " · 北京时间</p><label>与 " +
      state.city.name +
      ' 对照 <select id="compare-city">' +
      cities
        .filter((c) => c.id !== state.city.id)
        .map(
          (c) =>
            '<option value="' +
            c.id +
            '" ' +
            (c.id === compareId ? "selected" : "") +
            ">" +
            c.name +
            "</option>",
        )
        .join("") +
      '</select></label><div class="table-wrap"><table class="compare"><thead><tr><th>城市</th><th>纬度</th><th>北极星高度</th><th>织女星</th></tr></thead><tbody>' +
      row(state.city) +
      row(other) +
      '</tbody></table></div><div class="skyline-pair">' +
      selectedCities
        .map((city) => {
          const alt = starAt(11767, date, city).alt;
          return (
            '<div class="north-scene"><span class="north-caption">' +
            city.name +
            " · 正北</span>" +
            (alt >= 0
              ? '<span class="pole-position" style="bottom:' +
                Math.min(96, (alt / 90) * 100) +
                '%"><b>✦</b> ' +
                alt.toFixed(1) +
                "°</span>"
              : '<span class="north-caption bottom">北极星在地平线下</span>') +
            "</div>"
          );
        })
        .join("") +
      '</div><p>北极星靠近北天极。在北半球，它高出北方地平线的角度大致等于你的纬度。换城市时，经纬度一起决定头顶的星空。</p><div class="actions"><button id="use-other" class="soft-button">去看' +
      other.name +
      "的天空</button></div></article></div>";
    const resetView = drawGlobe(el.querySelector("#earth-map"), state.city, other, { interactive: true });
    el.querySelector("#reset-earth-map").onclick = resetView;
    const compare = el.querySelector("#compare-city");
    compare.dataset.observerLatitude = state.city.lat;
    compare.onchange = (e) => {
      compareId = e.target.value;
      renderLesson(tab, el, state, actions);
    };
    el.querySelector("#use-other").onclick = () => actions.city(other);
    return;
  }
  if (tab === "stories") {
    renderStories(el, state, actions);
    return;
  }
  el.innerHTML =
    '<section class="panel pad photo-recognition" id="photo-recognition"></section>' +
    '<div class="lesson-layout" id="photo-example"><article class="panel pad"><div class="split-row"><h2>猎户座实拍</h2><label><input id="photo-labels" type="checkbox" checked>标注</label></div><div class="photo-frame"><img src="' +
    photo.src +
    '" alt="猎户座真实星野照片"><div id="photo-marks"></div></div><div class="credit">' +
    photo.credit +
    " · " +
    link(photo.licenseUrl, photo.license) +
    "<br>" +
    photo.changes +
    " " +
    link(photo.sourceUrl, "原始照片") +
    " · " +
    link(photo.referenceUrl, "官方标注") +
    '</div></article><article class="panel pad"><div class="overline">已校准的实拍示例</div><h2>从三颗排成一线的星开始</h2><p>' +
    photo.description +
    '</p><p>点选星名查看它在照片中的位置，再暂时关闭标注，试试自己能否找回来。</p><div class="picker" id="photo-stars"></div><p id="photo-active" class="callout"></p><p>也可以为观星台当前选中的目标写手记，并附上自己的照片。</p><button class="soft-button" id="photo-note">记录观星台当前星图</button></article></div>';
  let active = photo.markers[0];
  const photoSky = addLessonSky(el.querySelector("#photo-example .panel"), "在 3D 夜空里对照这张照片", winter);
  const photoPicker = el.querySelector("#photo-stars");
  for (const marker of photo.markers) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.hip = marker.hip;
    button.textContent = marker.name;
    photoPicker.append(button);
  }
  const update = () => {
    for (const button of photoPicker.children) {
      const selected = Number(button.dataset.hip) === active.hip;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    el.querySelector("#photo-marks").innerHTML = photo.markers
      .map(
        (m) =>
          '<div class="photo-mark" data-hip="' + m.hip + '" style="left:' +
          m.x * 100 +
          "%;top:" +
          m.y * 100 +
          "%;" +
          (m === active ? "box-shadow:0 0 0 6px #e7c68c55;" : "") +
          '">' +
          (m === active ? "<span>" + m.name + "</span>" : "") +
          "</div>",
      )
      .join("");
    el.querySelector("#photo-marks").hidden =
      !el.querySelector("#photo-labels").checked;
    el.querySelector("#photo-active").textContent =
      active.name + " · " + active.en + " · HIP " + active.hip;
    photoSky.select(active.hip);
  };
  photoPicker.onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      active = photo.markers.find((m) => m.hip === Number(b.dataset.hip));
      el.querySelector("#photo-labels").checked = true;
      update();
    }
  };
  el.querySelector("#photo-labels").onchange = update;
  el.querySelector("#photo-note").onclick = actions.note;
  update();
  return mountPhotoRecognition(el.querySelector("#photo-recognition"), {
    onInspect: actions.onInspectPhoto ?? actions.focus,
    onRecord: actions.onRecordPhoto,
    observation: actions.photoObservation,
  });
}
export function chooseStory(id) {
  if (!id || id === "world" || id === "china") {
    storyState.scope = id ?? "";
    storyState.filter = "";
    storyState.skySubject = "";
    if (!inScope(storyState.id, storyState.scope)) storyState.id = id === "world" ? "matariki" : "north";
    return;
  }
  if (!Object.hasOwn(articles, id)) return;
  if (!inScope(id, storyState.scope)) storyState.scope = "";
  storyState.id = id;
  if (storyState.filter && storyState.filter !== articles[id].type) storyState.filter = "";
  if (storyState.skySubject && subjectByStory(id)?.label !== storyState.skySubject) storyState.skySubject = "";
}
