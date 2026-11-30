import { andromedaJ2000 } from "./constellation-view.js";
import { cities } from "./data/cities.js";
import { galaxyValues } from "./data/galaxy-history.js";
import { galaxyCases, galaxyCaseFor, galaxyRecordImage } from "./data/galaxy-cases.js";
import { createObjectStage } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { direction, equatorialView, instant } from "./sky.js";

const sampleDay = "2026-10-10";
const sampleTime = "21:00";
const beijing = cities.find(({ id }) => id === "beijing");
const sydney = cities.find(({ id }) => id === "sydney");

const questions = {
  "milky-way": "从内部测绘",
  andromeda: "用变星量距离",
  m51: "认出旋臂和伴星系",
  m87: "从喷流追到星系中心",
};
export function galaxyVoiceKey(id) {
  const selected = galaxyCaseFor(id)?.id;
  if (!selected) return "galaxy-overview";
  return selected === "andromeda" ? "galaxies" : `galaxy-${selected}`;
}

function citations(sources) {
  return sources.filter(Boolean).map(({ label, url }) =>
    `<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`).join("");
}

function imageCredit(image) {
  const licenseTitle = image.license?.includes("by-sa") ? "CC BY-SA 3.0 IGO"
    : image.license?.includes("publicdomain") ? "公有领域" : "CC BY 4.0";
  return `${image.credit} · ${citations([
    { label: "原图", url: image.source },
    image.license && { label: licenseTitle, url: image.license },
  ])}`;
}

export function renderGalaxyLesson(host, { city, id } = {}) {
  const entry = galaxyCaseFor(id);
  const { photo, records, facts } = entry;
  const isAndromeda = entry.id === "andromeda";
  const photoLabel = photo.label ?? (entry.id === "milky-way" ? "盖亚全天观测" : "哈勃实拍");
  host.innerHTML = `
    <div class="galaxy-lesson">
      <a class="galaxy-back" href="#learn/galaxies">← 星系总览</a>
      <nav class="galaxy-cases" aria-label="选择发现案例">
        ${galaxyCases.map((item) => `<a href="#learn/galaxies/${item.id}"${item === entry ? ' aria-current="page"' : ""}>
          <strong>${item.title}</strong><span>${questions[item.id]}</span></a>`).join("")}
      </nav>
      <header class="galaxy-heading">
        <h2>${entry.question}</h2>
        <p>${entry.answer}</p>
      </header>
      <figure class="galaxy-view" aria-label="${entry.title}的实际观测与三维示意">
        <div class="galaxy-visual-controls" role="group" aria-label="星系视图">
          <button type="button" class="soft-button" id="galaxy-photo-view" aria-pressed="true">${photoLabel}</button>
          <button type="button" class="soft-button" id="galaxy-model-view" aria-pressed="false">3D 结构示意</button>
        </div>
        <div class="galaxy-picture">
          <img id="galaxy-photo" src="./assets/${photo.file}" alt="${photo.alt}">
          <canvas id="galaxy-model" role="img" tabindex="0" hidden aria-label="${entry.title}的三维示意模型，可拖动或按方向键旋转"></canvas>
        </div>
        <figcaption>
          <span id="galaxy-photo-credit">${imageCredit(photo)}</span>
          <span id="galaxy-model-caption" hidden>拖动或按方向键换角度。${entry.model.note}</span>
        </figcaption>
      </figure>
      <section class="galaxy-identity" aria-label="辨认这座星系">
        ${facts.map(({ title, text, link }) => `<article><h3>${title}</h3><p>${text}</p>${link ? `<a href="${link[1]}">${link[0]} →</a>` : ""}</article>`).join("")}
      </section>
      <section class="galaxy-history" aria-labelledby="galaxy-history-title">
        <h3 id="galaxy-history-title">发现过程与原始记录</h3>
        <p>按年份查看谁做了什么、证据说明了什么，或打开原始记录。</p>
        <div class="galaxy-history-layout">
          <div id="galaxy-timeline" class="galaxy-timeline" role="group" aria-label="${entry.title}发现史"></div>
          <article class="galaxy-record" aria-labelledby="galaxy-record-title">
            <p class="galaxy-record-person" id="galaxy-record-person"></p>
            <h4 id="galaxy-record-title" aria-live="polite"></h4>
            <dl>
              <dt>观测或文献</dt><dd id="galaxy-record-evidence"></dd>
              <dt>它支持的结论</dt><dd id="galaxy-record-inference"></dd>
            </dl>
            <div class="galaxy-sources" id="galaxy-record-sources"></div>
            <figure class="galaxy-plates" id="galaxy-plates" hidden></figure>
          </article>
        </div>
      </section>
      ${isAndromeda ? `<section class="galaxy-distance" aria-labelledby="galaxy-distance-title">
        <div>
          <h3 id="galaxy-distance-title">一颗变星，为什么能用来测距？</h3>
          <p>先观察亮暗重复的周期，用校准后的周期与光度关系估计星本身的亮度。再和地球上测到的亮度比较，可估出距离。右侧用同样发光强度的星演示距离的影响。</p>
          <div class="galaxy-sources">${citations([
            { label: "勒维特 1912 年论文", url: "https://imagine.gsfc.nasa.gov/educators/programs/cosmictimes/downloads/lessons/1929/leavitt_paper.pdf" },
            { label: "哈佛原始观测档案", url: "https://platestacks.cfa.harvard.edu/henrietta-swan-leavitt/variable-stars" },
          ])}</div>
        </div>
        <div class="galaxy-distance-control">
          <div class="galaxy-light" aria-hidden="true"><span></span></div>
          <label for="galaxy-distance">改变距离（示意）</label>
          <input id="galaxy-distance" type="range" min="1" max="5" step="1" value="1">
          <output for="galaxy-distance" id="galaxy-light-readout"></output>
        </div>
      </section>
      <section class="galaxy-values" aria-labelledby="galaxy-values-title">
        <h3 id="galaxy-values-title">研究星系能回答什么？</h3>
        <div class="galaxy-value-list">${galaxyValues.map(({ title, text, source }) =>
          `<article><h4>${title}</h4><p>${text}</p><div class="galaxy-sources">${citations([source])}</div></article>`).join("")}</div>
      </section>
      <section class="galaxy-finder" id="galaxy-finder" aria-labelledby="galaxy-finder-title">
        <h3 id="galaxy-finder-title">同一个时刻，换座城市找 M31</h3>
        <p>选择城市和北京时间。北京、悉尼一起对照，读数使用各地自己的地平线。</p>
        <div class="galaxy-finder-controls">
          <label for="galaxy-city">对照城市 <select id="galaxy-city"></select></label>
          <label for="galaxy-day">日期 <input id="galaxy-day" type="date" value="${sampleDay}"></label>
          <label for="galaxy-time">北京时间 <input id="galaxy-time" type="time" value="${sampleTime}"></label>
        </div>
        <p id="galaxy-time-status" role="status" hidden>请输入完整的日期和北京时间。</p>
        <div class="galaxy-position-table">
          <table aria-label="同一时刻仙女座星系中心的地平坐标">
            <thead><tr><th scope="col">城市</th><th scope="col">方位</th><th scope="col">仰角</th><th scope="col">观测条件</th></tr></thead>
            <tbody id="galaxy-city-results"></tbody>
          </table>
        </div>
        <p class="fine">读数为几何位置。中心高于地平线时，能否看见仍受光污染、月光、云层和遮挡影响。肉眼在暗空看到的通常是淡淡的核心光斑。<a href="https://science.nasa.gov/solar-system/skywatching/night-sky-network/catch-andromeda-rising/" target="_blank" rel="noreferrer">NASA 的观测说明 ↗</a></p>
        <a class="soft-button" href="#learn/north">换到另一座城市，怎么找北？ →</a>
      </section>` : ""}
    </div>`;

  const find = (selector) => host.querySelector(selector);
  const timeline = find("#galaxy-timeline");
  const plates = find("#galaxy-plates");
  const buttons = new Map();
  const canvas = find("#galaxy-model");
  let model;

  function showModel(visible) {
    canvas.hidden = !visible;
    find("#galaxy-photo").hidden = visible;
    find("#galaxy-photo-credit").hidden = visible;
    find("#galaxy-model-caption").hidden = !visible;
    find("#galaxy-model-view").setAttribute("aria-pressed", String(visible));
    find("#galaxy-photo-view").setAttribute("aria-pressed", String(!visible));
    if (visible && !model) {
      model = createObjectStage(canvas);
      model.show(entry.model.id);
    }
  }
  find("#galaxy-photo-view").onclick = () => showModel(false);
  find("#galaxy-model-view").onclick = () => showModel(true);

  function selectRecord(record) {
    for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(id === record.id));
    find("#galaxy-record-person").textContent = `${record.year} · ${record.person}`;
    find("#galaxy-record-title").textContent = record.title;
    find("#galaxy-record-evidence").textContent = record.evidence;
    find("#galaxy-record-inference").textContent = record.inference;
    find("#galaxy-record-sources").innerHTML = citations([record.source, record.extraSource, record.finalSource]);
    const media = galaxyRecordImage(record);
    plates.hidden = !media;
    plates.innerHTML = media ? `
      <a href="${media.source}" target="_blank" rel="noreferrer"><img src="./assets/${media.file}" loading="lazy" alt="${media.alt}"></a>
      <figcaption>${media.note ?? ""}<span>${imageCredit(media)}</span></figcaption>` : "";
  }
  for (const record of records) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.record = record.id;
    const time = document.createElement("strong");
    time.textContent = record.year;
    button.append(time, record.person);
    button.onclick = () => selectRecord(record);
    timeline.append(button);
    buttons.set(record.id, button);
  }
  selectRecord(records[0]);
  if (isAndromeda) bindAndromedaControls(find, city);

  function archive(at, record, text, image = false) {
    return { at, text, target: image ? "#galaxy-plates" : ".galaxy-record", run: () => buttons.get(record).click() };
  }

  function turn(at, text, yaw, pitch, duration) {
    let progress = 0;
    return {
      at, text, target: "#galaxy-model",
      run() {
        showModel(true);
        model.show(entry.model.id);
        progress = 0;
      },
      update({ currentTime, reducedMotion }) {
        const t = reducedMotion ? 1 : clamp((currentTime - at) / duration, 0, 1);
        const next = t * t * (3 - 2 * t);
        if (next === progress) return;
        model.rotate(yaw * (next - progress), pitch * (next - progress));
        progress = next;
      },
    };
  }

  const paths = {
    "milky-way": {
      opening: "盖亚全天观测 · 从银盘内部看银河",
      scenes: [
        archive(4.77, "galileo", "伽利略用望远镜从光带里辨出恒星"),
        archive(8.17, "shapley", "沙普利用球状星团推断银心方向"),
        turn(11.92, "转到星盘侧面 · 看银心和太阳系的位置", -0.38, -0.66, 4.0),
      ],
    },
    andromeda: {
      opening: "哈勃实拍 · 距地球约 250 万光年",
      scenes: [
        archive(3.54, "hubble", "多张底片揭示了造父变星的亮暗周期", true),
        turn(9.67, "转动 M31 · 看中央隆起、薄星盘和伴星系", 0.65, -0.72, 3.2),
      ],
    },
    m51: {
      opening: "哈勃实拍 · 两条主要旋臂和一座伴星系",
      scenes: [
        archive(3.91, "rosse", "帕森斯先辨认旋臂，再发表绘图", true),
        turn(8.69, "转动星盘 · 看旋臂的平面和伴星系的位置", 0.42, -0.64, 4.8),
      ],
    },
    m87: {
      opening: "哈勃实拍 · 圆润的星光与细长的喷流",
      scenes: [
        archive(5.37, "curtis", "柯蒂斯用底片辨出喷流"),
        turn(9.33, "转动椭球 · 从喷流回看它的起点", 0.69, -0.19, 2.7),
        archive(12.45, "eht", "毫米波观测 · 亮环和中心黑洞阴影", true),
      ],
    },
  };
  const path = paths[entry.id];
  const practice = isAndromeda ? {
    voice: "galaxies-practice", target: "#galaxy-city", cues: [
      { at: 0, target: "#galaxy-city", text: "选择对照城市" },
      { at: 1.8, target: "#galaxy-time", text: "把时间拨到另一个时刻" },
      { at: 3.9, target: ".galaxy-position-table", text: "比较仰角和各地的观测条件" },
    ],
  } : {
    voice: `galaxy-${entry.id}-practice`,
    target: "#galaxy-model",
    prepare: () => showModel(true),
    cues: [{ at: 0, text: "拖动模型，换个角度看结构" }],
  };
  if (entry.id === "m51") practice.cues.push({ at: 5.67, target: "#galaxy-photo-view", text: "切回实拍，看看能不能找到同样的结构" });
  if (entry.id === "m87") practice.cues.push({ at: 4.04, target: '[data-record="eht"]', text: "再打开事件视界望远镜的记录" });

  return {
    voice: {
      introCues: [{ at: 0, target: ".galaxy-view", text: path.opening, run: () => showModel(false) }, ...path.scenes],
      steps: [practice],
    },
    dispose() { model?.dispose(); },
  };
}

function bindAndromedaControls(find, city) {
  const distance = find("#galaxy-distance");
  function drawBrightness() {
    const multiple = distance.valueAsNumber;
    const fraction = multiple ** 2;
    find(".galaxy-light span").style.opacity = String(1 / fraction);
    const label = `距离 ${multiple} 倍 · 接收的光 ${fraction === 1 ? "不变" : `为原来的 1/${fraction}`}`;
    find("#galaxy-light-readout").value = label;
    distance.setAttribute("aria-valuetext", label);
  }
  distance.oninput = drawBrightness;
  drawBrightness();

  const cityPicker = find("#galaxy-city");
  const day = find("#galaxy-day");
  const time = find("#galaxy-time");
  const results = find("#galaxy-city-results");
  const timeStatus = find("#galaxy-time-status");
  const places = [...cities];
  if (city && !places.some(({ id }) => id === city.id)) places.push(city);
  for (const place of places) cityPicker.add(new Option(place.name, place.id));
  cityPicker.value = city?.id ?? beijing.id;

  function compare() {
    const [hour, minute] = time.value.split(":").map(Number);
    const date = day.value && time.value ? instant(day.value, hour * 60 + minute) : null;
    timeStatus.hidden = Number.isFinite(date?.getTime());
    if (!timeStatus.hidden) {
      results.replaceChildren();
      return;
    }
    const selected = places.find(({ id }) => id === cityPicker.value) ?? beijing;
    const samples = Array.from(new Map([selected, beijing, sydney].map((place) => [place.id, place])).values());
    const { ra, dec } = andromedaJ2000;
    results.replaceChildren(...samples.map((place) => {
      const { alt, az, sunAlt } = equatorialView(ra, dec, date, place);
      const condition = alt <= 0 ? "中心在地平线下" : sunAlt >= 0 ? "白昼" : sunAlt > -18 ? "暮光或晨光" : alt < 15 ? "夜间低空" : "夜间高于地平线";
      const row = document.createElement("tr");
      const name = document.createElement("th");
      name.scope = "row";
      name.textContent = place.name;
      row.append(name);
      for (const value of [`${direction(az)} ${az.toFixed(1)}°`, `${alt.toFixed(1)}°`, condition]) {
        row.insertCell().textContent = value;
      }
      return row;
    }));
  }
  cityPicker.onchange = day.oninput = time.oninput = compare;
  compare();
}
