import { createGalaxyTypeScene } from "./galaxy-type-scene.js";

const types = [
  { id: "spiral", name: "旋涡星系", feature: "有星盘和旋臂。有些中心还有一条恒星组成的棒。", example: "银河系有棒，M51 的旋臂很清楚。" },
  { id: "elliptical", name: "椭圆星系", feature: "星光从中心向外逐渐变淡，外形从近圆到拉长，没有清楚的旋臂。", example: "M87 是一个巨椭圆星系。" },
  { id: "lenticular", name: "透镜星系", feature: "有中央隆起和扁平星盘，看不出清楚的旋臂。", example: "看透镜星系 NGC 274 实拍 ↗", source: "https://science.nasa.gov/missions/hubble/hubble-spies-side-by-side-galaxies/" },
  { id: "irregular", name: "不规则星系", feature: "没有清楚的对称轮廓，亮区分布不均。", example: "看银河系近邻大麦哲伦云 ↗", source: "https://science.nasa.gov/earth/earth-observatory/the-galaxy-next-door/" },
];

const axis = ["1 万", "10 万", "100 万", "1,000 万", "1 亿"];
const distanceNumber = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });

function casePath(id) {
  return `#learn/galaxies/${encodeURIComponent(id)}`;
}

export function renderGalaxyOverview(host, { cases, onStart }) {
  host.innerHTML = `
    <div id="galaxy-overview" class="galaxy-overview">
      <header class="galaxy-overview-hero">
        <div class="galaxy-overview-heading">
          <h2>从银河系到更远的星系</h2>
          <p>跟着语音转动四种星系，再拉远比较距离，接着看完四个发现案例。</p>
        </div>
        <button type="button" id="galaxy-journey-start" class="gold-button"><span aria-hidden="true">▶</span>开始星系导览</button>
      </header>
      <section class="galaxy-overview-section" id="galaxy-journey-types" aria-labelledby="galaxy-overview-types-title">
        <header><h3 id="galaxy-overview-types-title">四种星系的 3D 对照</h3><p>拖动画面或按方向键，一起转动四个模型。上下拖动可从侧面比较星盘和中心隆起。</p></header>
        <figure class="galaxy-overview-models">
          <canvas id="galaxy-overview-types-canvas" aria-describedby="galaxy-overview-types-note"></canvas>
          <figcaption>
            <span id="galaxy-overview-types-note">形状和大小均为示意。</span>
            <button class="soft-button" type="button" id="galaxy-overview-types-reset">复位视角</button>
          </figcaption>
        </figure>
        <div class="galaxy-overview-type-notes">
          <div class="galaxy-overview-kinds">
            ${types.map(({ name, feature, example, source }) => `<article class="galaxy-overview-kind"><h4>${name}</h4><p>${feature}</p><small>${source ? `<a href="${source}" target="_blank" rel="noreferrer">${example}</a>` : example}</small></article>`).join("")}
          </div>
          <figure class="galaxy-overview-photo">
            <img width="1600" height="1110" decoding="async" loading="lazy">
            <figcaption><a class="galaxy-overview-image-source" target="_blank" rel="noreferrer"></a> <span></span> <a class="galaxy-overview-image-license" target="_blank" rel="noreferrer">CC BY 4.0</a></figcaption>
          </figure>
        </div>
        <a class="galaxy-overview-source" href="https://science.nasa.gov/universe/galaxies/types/" target="_blank" rel="noreferrer">NASA 星系类型资料 ↗</a>
      </section>
      <section class="galaxy-overview-section" id="galaxy-journey-distances" aria-labelledby="galaxy-overview-distance-title">
        <header><h3 id="galaxy-overview-distance-title">这四站离我们多远？</h3><p>地球在太阳系里，太阳系在银河系里。第一站从太阳系量到银心，后三站从地球量到其他星系。</p></header>
        <figure class="galaxy-overview-chart">
          <ol class="galaxy-overview-distances" aria-label="四个星系案例的距离，从近到远"></ol>
          <div class="galaxy-overview-chart-axis" aria-hidden="true"><div>${axis.map((label, index) => `<span style="--tick-position:${index * 25}%">${label}</span>`).join("")}</div></div>
          <figcaption>横轴每前进一格，刻度读数乘以 10。单位为光年。点星系名称，可直接打开对应案例。</figcaption>
        </figure>
      </section>
    </div>`;

  const typeScene = createGalaxyTypeScene(host.querySelector("#galaxy-overview-types-canvas"));
  typeScene.render();
  host.querySelector("#galaxy-overview-types-reset").addEventListener("click", () => typeScene.reset());

  const picture = cases.find(({ id }) => id === "m51");
  const image = host.querySelector(".galaxy-overview-photo img");
  image.src = `./assets/${picture.photo.file}`;
  image.alt = picture.photo.alt;
  const photoSource = host.querySelector(".galaxy-overview-image-source");
  photoSource.href = picture.photo.source;
  photoSource.textContent = `${picture.title}原图 ↗`;
  host.querySelector(".galaxy-overview-photo figcaption span").textContent = picture.photo.credit;
  host.querySelector(".galaxy-overview-image-license").href = picture.photo.license;

  const distances = host.querySelector(".galaxy-overview-distances");
  for (const entry of cases) {
    const inside = entry.id === "milky-way";
    const row = document.createElement("li");
    row.className = "galaxy-overview-distance-row";
    if (inside) row.classList.add("is-inside");
    row.innerHTML = `<a class="galaxy-overview-distance-name"><strong></strong><small></small></a><span class="galaxy-overview-distance-meter" aria-hidden="true"><span></span></span><a class="galaxy-overview-distance-value" target="_blank" rel="noreferrer"></a>`;
    const name = row.querySelector("a");
    name.href = casePath(entry.id);
    name.querySelector("strong").textContent = entry.title;
    name.querySelector("small").textContent = inside ? "银河系内 · 太阳系到银心" : `${entry.kind} · 从地球量起`;
    const marker = row.querySelector(".galaxy-overview-distance-meter span");
    marker.style.setProperty("--distance-position", `${25 * (Math.log10(entry.distanceLy) - 4)}%`);
    const value = row.querySelector(".galaxy-overview-distance-value");
    value.textContent = `约 ${distanceNumber.format(entry.distanceLy / 10000)} 万光年`;
    value.setAttribute("aria-label", `${entry.title}的距离资料，${value.textContent}`);
    value.href = entry.distanceSource;
    distances.append(row);
  }
  host.querySelector("#galaxy-journey-start").addEventListener("click", onStart);
  return { dispose: () => typeScene.dispose() };
}
