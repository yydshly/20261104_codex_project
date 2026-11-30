import { photoExample } from "./data/photo.js";
import { catalog } from "./sky.js";

const orionPhoto = {
  ...photoExample,
  alt: "猎户座广域实拍，腰带三星成一条短斜线，猎户座大星云位于短剑中段。",
  caption: "夜空实拍。先看腰带三星，再顺着标记找到短剑中段的猎户座大星云。",
};

const orionBelt = photoExample.markers
  .filter(({ hip }) => [25930, 26311, 26727].includes(hip))
  .map(({ x, y }) => ({ x, y }));
const orionNebula = { x: 0.505, y: 0.710, label: "猎户座大星云" };
const trapezium = { x: 0.567, y: 0.552, label: "四边形星团一带" };
const pleiades = [17702, 17847, 17499, 17573, 17608, 17531].map((id) => catalog.get(id));

const views = {
  m42: [
    { id: "finder", title: "从腰带找短剑" },
    { id: "cloud", title: "看气体、尘埃和星点" },
    { id: "new-stars", title: "放大星云中心" },
    { id: "photo", title: "看多波段实拍" },
  ],
  m45: [
    { id: "group", title: "数一数星团的亮星" },
    { id: "dust", title: "看实拍里的蓝色尘埃" },
  ],
  "mizar-alcor": [
    { id: "pair", title: "比较两颗星的间隔" },
    { id: "close", title: "在实拍里分别找它们" },
  ],
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function external(label, url) {
  const link = element("a", "", label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function control(label, action) {
  const button = element("button", "soft-button", label);
  button.type = "button";
  button.onclick = action;
  return button;
}

function place(node, x, y) {
  node.style.left = x * 100 + "%";
  node.style.top = y * 100 + "%";
}

function photoView(photo, { markers = [], crop, caption = photo.caption } = {}) {
  const figure = element("figure", "stellar-object-figure");
  const frame = element("div", "stellar-object-frame");
  const image = element("img");
  image.src = photo.src;
  image.width = photo.width;
  image.height = photo.height;
  image.alt = photo.alt;
  image.decoding = "async";
  if (crop) {
    image.style.transformOrigin = crop.x * 100 + "% " + crop.y * 100 + "%";
    image.style.transform = "scale(" + crop.scale + ")";
    frame.dataset.zoomed = "true";
  }
  frame.append(image);
  for (const { x, y, label, area } of markers) {
    const pin = element("span", "stellar-object-pin");
    place(pin, x, y);
    if (x > 0.56) pin.dataset.labelSide = "left";
    if (area) pin.classList.add("stellar-object-pin-area");
    if (label) pin.append(element("span", "", label));
    else pin.setAttribute("aria-hidden", "true");
    frame.append(pin);
  }
  const description = element("figcaption", "stellar-object-notes");
  description.append(element("p", "", caption));
  const credits = element("p", "stellar-object-credit fine");
  credits.append(external(photo.credit, photo.sourceUrl), " · ", external(photo.license, photo.licenseUrl));
  if (photo.changes) credits.append(" · " + photo.changes);
  if (crop) credits.append(" · 局部数字放大");
  description.append(credits);
  figure.append(frame, description);
  return figure;
}

const cloudParts = [
  { label: "发亮的气体", x: 312, y: 122, radius: 40, note: "一部分气体受到年轻恒星的辐射而发光。" },
  { label: "尘埃", x: 260, y: 164, radius: 26, note: "密集的尘埃削弱了后面的光，让一些区域看起来偏暗。" },
  { label: "恒星", x: 394, y: 117, radius: 18, note: "恒星看起来像点。中心一带聚着一批年轻的恒星。" },
];

function drawCloud(canvas, index) {
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const { width, height } = canvas;
  pen.fillStyle = "#0d1626";
  pen.fillRect(0, 0, width, height);
  const light = pen.createRadialGradient(330, 130, 8, 300, 143, 165);
  light.addColorStop(0, "#fff0cb");
  light.addColorStop(0.27, "#9f796e");
  light.addColorStop(0.68, "#645c78");
  light.addColorStop(1, "#0d1626");
  pen.fillStyle = light;
  pen.fillRect(0, 0, width, height);
  pen.beginPath();
  pen.moveTo(192, 255);
  pen.bezierCurveTo(235, 196, 280, 153, 274, 102);
  pen.bezierCurveTo(278, 145, 249, 175, 247, 210);
  pen.bezierCurveTo(220, 216, 225, 240, 192, 255);
  pen.fillStyle = "#202333";
  pen.fill();
  pen.fillStyle = "#fff9e9";
  for (const [x, y, radius] of [[128, 89, 3], [201, 75, 2], [312, 142, 4], [336, 133, 4], [394, 117, 4], [421, 215, 3], [484, 150, 2]]) {
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }
  const { x, y, radius, label } = cloudParts[index];
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.setLineDash([5, 4]);
  pen.strokeStyle = "#ffe5a7";
  pen.lineWidth = 2.5;
  pen.stroke();
  pen.setLineDash([]);
  pen.font = "21px sans-serif";
  pen.fillStyle = "#0d1626";
  const tagWidth = pen.measureText(label).width;
  pen.fillRect(x - tagWidth / 2 - 7, y + radius + 7, tagWidth + 14, 32);
  pen.fillStyle = "#fff0cf";
  pen.textAlign = "center";
  pen.fillText(label, x, y + radius + 30);
}

function nebulaDiagram() {
  const figure = element("figure", "stellar-object-figure stellar-object-cloud-diagram");
  const canvas = element("canvas", "stellar-object-chart stellar-object-cloud-canvas");
  canvas.width = 560;
  canvas.height = 300;
  canvas.style.width = "100%";
  canvas.style.height = "auto";
  canvas.setAttribute("role", "img");
  const caption = element("figcaption", "stellar-object-notes");
  const controls = element("div", "stellar-object-controls stellar-object-focus");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "选出示意图里不同的物质");
  const buttons = cloudParts.map(({ label }, i) => control("看" + label, () => show(i)));
  function show(i) {
    const { label, note } = cloudParts[i];
    canvas.setAttribute("aria-label", "星云结构简化示意，当前圈出" + label);
    caption.textContent = "简化示意 · " + note;
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(i === index)));
    drawCloud(canvas, i);
  }
  controls.append(...buttons);
  figure.append(controls, canvas, caption);
  show(0);
  return figure;
}

function eyeGlimpse() {
  const glimpse = element("figure", "stellar-object-eye-demo");
  const sky = element("div", "stellar-object-eye-sky");
  sky.setAttribute("role", "img");
  sky.setAttribute("aria-label", "暗色背景上的星点和柔和的灰白光，示意暗夜中的观测印象");
  sky.append(element("span", "", "暗夜观测印象示意"));
  glimpse.append(sky, element("figcaption", "stellar-object-notes", "用双筒望远镜对比两种光。淡灰白光斑铺开一小片，周围的恒星则像清晰的点。"));
  return glimpse;
}

function renderNebula(view, object, type) {
  if (type === "finder") {
    const comparison = element("div", "stellar-object-comparison");
    const belt = orionBelt.map((point, i) => i === 2 ? { ...point, label: "腰带三星" } : point);
    comparison.append(photoView(orionPhoto, { markers: [...belt, orionNebula] }), eyeGlimpse());
    view.append(comparison);
    return;
  }
  if (type === "cloud") {
    view.append(nebulaDiagram());
    return;
  }
  if (type === "new-stars") {
    const reference = element("p", "stellar-object-notes fine");
    reference.append(external("NASA 哈勃 · 四边形星团的近红外观测", "https://science.nasa.gov/image-detail/appearing-like-glistening-precious-stones-the-trapezium-clusters-central-region-is-here-seen-through-the-eyes-of-the-nasa-esa-hubble-space-telescope-all-of-the-celestial-objects-in-the-trapezium-w/"));
    view.append(photoView(object.image, {
      markers: [{ ...trapezium, area: true }],
      crop: { ...trapezium, scale: 2.2 },
      caption: "放大星云的中心。四边形星团的年轻恒星照亮了周围气体，附近仍有新恒星在形成。",
    }), reference);
    return;
  }
  const legend = element("ul", "stellar-object-band-legend");
  for (const [label, color] of [["蓝光", "#5f91f4"], ["电离氧", "#70bb7f"], ["氢 Hα", "#ec9a65"], ["电离硫", "#dd6658"]]) {
    const entry = element("li", "", label);
    entry.style.setProperty("--stellar-band-color", color);
    legend.append(entry);
  }
  view.append(photoView(object.image, {
    caption: "全幅望远镜实拍。把各波段的观测分配到不同颜色，再叠成一张图。缩小并转为 WebP。",
  }), legend);
}

function renderCluster(view, object, type) {
  if (type === "dust") {
    const cloud = { x: 0.599, y: 0.394, label: "亮星周围的蓝色光", area: true };
    view.append(photoView(object.image, {
      markers: [cloud],
      crop: { ...cloud, scale: 1.55 },
      caption: "局部放大后，亮星仍是一个个星点。附近柔和的蓝光来自尘埃散射星光。",
    }));
    return;
  }
  const chart = element("div", "stellar-object-chart");
  chart.setAttribute("role", "img");
  chart.setAttribute("aria-label", "昴星团六颗较亮的恒星在天球上的相对位置");
  const cosDec = Math.cos(object.dec * Math.PI / 180);
  for (const { id, ra, dec, mag } of pleiades) {
    const point = element("span", "stellar-object-point");
    place(point, 0.5 - (ra - object.ra) * cosDec / 1.65, 0.5 - (dec - object.dec) / 1.12);
    point.style.setProperty("--stellar-point-size", Math.round(5 + (4.4 - mag) * 4) + "px");
    if (id === object.anchorId) point.append(element("span", "", "昴宿六"));
    chart.append(point);
  }
  const notes = element("p", "stellar-object-notes");
  notes.append("这六个星点按星表中的角位置绘制。点的大小用来区分视亮度。", " ",
    external("亮星成员观测", "https://doi.org/10.1093/mnras/stx1050"));
  view.append(chart, notes);
}

function angleRow(label, arcminutes, stars = false) {
  const row = element("div", "stellar-object-angle-row");
  row.append(element("p", "", label));
  const track = element("div", "stellar-object-angle-track");
  const measure = element("span", "stellar-object-angle-measure");
  measure.style.width = arcminutes / 30 * 100 + "%";
  if (stars) measure.classList.add("stellar-object-angle-stars");
  track.append(measure);
  row.append(track);
  return row;
}

function renderPair(view, object, type) {
  if (type === "pair") {
    const chart = element("div", "stellar-object-chart stellar-object-angle-chart");
    chart.setAttribute("role", "img");
    chart.setAttribute("aria-label", "开阳与辅星相隔约十二角分，和满月的约三十角分用同一标尺比较");
    chart.append(angleRow("开阳到辅星 · 约 12 角分", 11.8, true), angleRow("满月宽度 · 约 30 角分", 30));
    view.append(chart, element("p", "stellar-object-notes", "两条线共用同一标尺。用双筒望远镜看斗柄中间，试着分辨这对相距很近的星点。"));
    return;
  }
  const focus = element("div", "stellar-object-controls stellar-object-focus");
  focus.setAttribute("role", "group");
  focus.setAttribute("aria-label", "在实拍里选一颗星放大");
  const photo = element("div", "stellar-object-focus-photo");
  const markers = object.image.markers;
  const controls = [
    control("两颗一起看", () => show(null)),
    ...markers.map((marker) => control("看" + marker.label, () => show(marker))),
  ];
  function show(marker) {
    const chosen = marker ? markers.indexOf(marker) + 1 : 0;
    controls.forEach((button, index) => button.setAttribute("aria-pressed", String(index === chosen)));
    photo.replaceChildren(photoView(object.image, marker ? {
      markers: [marker],
      crop: { ...marker, scale: 1.65 },
      caption: marker.label === "开阳" ? "照片中央偏上的亮点是开阳。" : "照片右下方略暗的一颗是辅星。",
    } : { markers }));
  }
  focus.append(...controls);
  view.append(focus, photo);
  show(null);
}

export function mountStellarObjectView(container, object) {
  const root = element("section", "stellar-object-view");
  root.setAttribute("aria-label", object.title + "的观测画面");
  const controls = element("div", "stellar-object-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "切换天体观测画面");
  const heading = element("h4", "stellar-object-heading");
  const view = element("div", "stellar-object-active-view");
  const steps = views[object.id] ?? [];
  const buttons = steps.map(({ id, title }) => control(title, () => cue(id)));
  controls.append(...buttons);
  controls.hidden = !steps.length;
  root.append(controls, heading, view);
  container.replaceChildren(root);
  let selected;

  function cue(name) {
    const index = steps.findIndex(({ id }) => id === name);
    if (index === -1 || selected === name) return;
    selected = name;
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(index === i)));
    heading.textContent = steps[index].title;
    view.replaceChildren();
    if (object.id === "m42") renderNebula(view, object, name);
    else if (object.id === "m45") renderCluster(view, object, name);
    else renderPair(view, object, name);
  }

  if (steps.length) cue(steps[0].id);
  else {
    heading.textContent = object.title;
    view.append(photoView(object.image));
  }
  return { cue, dispose: () => root.remove() };
}
