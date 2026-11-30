import { photoExample } from "./data/photo.js";
import { photoRecognitionSamples } from "./data/photo-recognition-samples.js";
import { matchSkyPhoto } from "./orion-photo-match.js";
import { catalog } from "./sky.js";
import { renderStarInsight } from "./star-insight.js";

const maxImageEdge = 960;
const publicSamples = new Map([
  ["orion", photoExample],
  ...photoRecognitionSamples.map((sample) => [sample.id, sample]),
]);
// Keep the File and the result in this tab while the visitor sees the star map.
// Each mount owns its own object URL and releases it when leaving the page.
let photoDraft;

export function hasPhotoRecognitionDraft() {
  return Boolean(photoDraft);
}

const fieldTips = {
  orion: "拍进一线排开的腰带三星，以及腰带上下几颗亮星。",
  dipper: "把斗口的四颗星和弯曲斗柄的三颗星留在同一张照片里。",
  cassiopeia: "保留完整 W 形的五颗亮星，四周也留一点空。",
  summer: "三个角都拍进去，多留一些周围的星。可以把天津四附近的十字也拍进去。",
  crux: "把南十字的四颗亮星和旁边的南门二、马腹一一起拍进去，四周再留一些星点。",
};

function readPhotoPixels(image) {
  // Read from the same EXIF-oriented image that the visitor sees. Keep its aspect ratio and avoid cropping.
  const scale = Math.min(1, maxImageEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = image.ownerDocument.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

export function mountPhotoRecognition(container, { onInspect, onRecord, observation } = {}) {
  container.setAttribute("aria-labelledby", "photo-recognition-title");
  container.innerHTML = `
    <h2 id="photo-recognition-title">拍照识星</h2>
    <p>拍下完整星形和周围的星点。下方的公开实拍列出了目前可试认的星形，照片在本机处理。</p>
    <div class="photo-recognition-actions">
      <button class="gold-button" type="button" data-photo-open="camera">拍摄星空</button>
      <input type="file" accept="image/*" capture="environment" data-photo-file="camera" hidden>
      <button class="soft-button" type="button" data-photo-open="library">选择照片</button>
      <input type="file" accept="image/*" data-photo-file="library" hidden>
    </div>
    <div class="photo-recognition-actions photo-recognition-examples">
      <label for="photo-public-example">公开实拍</label>
      <select id="photo-public-example"></select>
      <button class="soft-button" type="button" data-photo-open="sample">试认公开示例</button>
    </div>
    <p class="photo-recognition-status" role="status"></p>
    <div class="photo-recognition-result" hidden>
      <figure class="photo-recognition-figure">
        <div class="photo-recognition-frame">
          <img class="photo-recognition-image" alt="你选择的夜空照片">
          <div class="photo-recognition-markers" role="group" aria-label="在照片中匹配的星点"></div>
        </div>
        <figcaption class="credit photo-recognition-credit" hidden>
          <a target="_blank" rel="noopener noreferrer" data-photo-credit></a> ·
          <a target="_blank" rel="noopener noreferrer" data-photo-license></a>
          <span data-photo-changes></span>
        </figcaption>
      </figure>
      <div class="photo-recognition-context">
        <div class="photo-recognition-insight" hidden></div>
        <button class="soft-button photo-recognition-inspect" type="button" hidden>在星图里找这颗星</button>
        <button class="gold-button photo-recognition-record" type="button" hidden>把照片记入观测手记</button>
        <section class="photo-recognition-retry" aria-labelledby="photo-retry-title" hidden>
          <h3 id="photo-retry-title"></h3>
          <ul class="photo-recognition-candidates"></ul>
          <p>用后置主摄，尽量稳住手机。避开街灯、树梢和屋檐，让星点保持清晰，星形四周多留一些空间。</p>
          <div class="photo-recognition-actions">
            <button class="soft-button" type="button" data-photo-open="camera">重新拍摄</button>
            <button class="soft-button" type="button" data-photo-open="library">换一张照片</button>
          </div>
        </section>
      </div>
    </div>
    <a class="soft-button photo-recognition-fallback" href="#sky" hidden>按地点和时刻查看星图</a>
    <a class="soft-button photo-recognition-atlas" href="#learn/stars/atlas">按天区认识更多星星</a>`;
  const find = (selector) => container.querySelector(selector);
  const frame = find(".photo-recognition-frame");
  const image = find(".photo-recognition-image");
  const result = find(".photo-recognition-result");
  const markers = find(".photo-recognition-markers");
  const insight = find(".photo-recognition-insight");
  const status = find(".photo-recognition-status");
  const inspect = find(".photo-recognition-inspect");
  const record = find(".photo-recognition-record");
  const fallback = find(".photo-recognition-fallback");
  const retry = find(".photo-recognition-retry");
  const retryTitle = find("#photo-retry-title");
  const candidates = find(".photo-recognition-candidates");
  const samples = find("#photo-public-example");
  const credit = find(".photo-recognition-credit");
  for (const [id, sample] of publicSamples) {
    const option = container.ownerDocument.createElement("option");
    option.value = id;
    option.textContent = sample.title;
    samples.append(option);
  }
  let revision = 0;
  let disposed = false;
  let objectUrl;
  let clearInsight;
  let selectedId;
  let current;

  function discardImage() {
    result.hidden = true;
    image.removeAttribute("src");
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }

  function discardMatches() {
    clearInsight?.();
    clearInsight = undefined;
    selectedId = undefined;
    markers.replaceChildren();
    insight.replaceChildren();
    insight.hidden = true;
    inspect.hidden = true;
    record.hidden = true;
  }

  function select(id, source, sample, field, name) {
    if (id === selectedId) return;
    const star = catalog.get(id);
    if (!star) return;
    selectedId = id;
    current.selectedId = id;
    for (const mark of markers.children) {
      mark.setAttribute("aria-pressed", String(Number(mark.dataset.hip) === id));
    }
    clearInsight?.();
    insight.hidden = false;
    clearInsight = renderStarInsight(insight, { ...star, name, kind: "恒星" }, { source, sample });
    inspect.hidden = !onInspect;
    const imageLabel = source === "sample" ? "公开示例" : "你的照片";
    status.textContent = `在${imageLabel}中认出${field}的 ${markers.children.length} 颗亮星。当前查看${name}，点照片上的星名可切换。`;
  }

  function revealResult(target) {
    if (target.getBoundingClientRect().top + 64 > container.ownerDocument.documentElement.clientHeight) {
      status.scrollIntoView({ block: "start" });
    }
  }

  function showMatches({ stars, patterns }, source, sample) {
    const doc = container.ownerDocument;
    const field = patterns.map(({ name }) => name).join("、");
    for (const { id, name, x, y } of stars) {
      const mark = doc.createElement("button");
      mark.type = "button";
      mark.className = "photo-recognition-mark";
      mark.dataset.hip = String(id);
      mark.dataset.labelSide = x > 0.77 ? "left" : "right";
      mark.style.left = `${x * 100}%`;
      mark.style.top = `${y * 100}%`;
      const label = doc.createElement("span");
      label.textContent = name;
      mark.append(label);
      mark.onclick = () => select(id, source, sample, field, name);
      markers.append(mark);
    }
    const initial = stars.find(({ id }) => id === current.selectedId) ?? stars[0];
    select(initial.id, source, sample, field, initial.name);
    revealResult(insight);
  }

  function showRetry(patterns = []) {
    retry.hidden = false;
    fallback.hidden = false;
    const plausible = patterns.length > 0;
    status.textContent = plausible
      ? "有部分星点与候选星形相似，暂时无法确认星名。"
      : "照片中的星点不足以确认这片星空。";
    retryTitle.textContent = plausible ? "可能拍到了" : "重拍时可以这样取景";
    for (const { id, name } of patterns) {
      const item = container.ownerDocument.createElement("li");
      const title = container.ownerDocument.createElement("strong");
      title.textContent = name;
      item.append(title, " · " + (fieldTips[id] ?? "拍进更多周围星点，方便对照。"));
      candidates.append(item);
    }
    revealResult(retry);
  }

  function snapshot() {
    const { file, sampleId, match, selectedId, observation, receivedAt } = current;
    return { file, sampleId, match, selectedId, observation, receivedAt };
  }

  async function display(draft) {
    if (disposed) return;
    const reading = ++revision;
    current = draft;
    const { file, sampleId } = draft;
    const sample = publicSamples.get(sampleId);
    if (sample) samples.value = sampleId;
    discardMatches();
    discardImage();
    candidates.replaceChildren();
    retry.hidden = true;
    fallback.hidden = true;
    const progress = sample ? "正在比对公开实拍中的星点…" : "正在读取照片并比对星点…";
    status.textContent = draft.match === undefined ? progress : "正在恢复这次识星结果…";
    try {
      if (!sample) objectUrl = URL.createObjectURL(file);
      image.alt = sample ? sample.title : "你选择的夜空照片";
      image.src = sample ? sample.src : objectUrl;
      await image.decode();
    } catch {
      if (reading !== revision) return;
      if (photoDraft === draft) photoDraft = undefined;
      current = undefined;
      discardImage();
      status.textContent = "无法读取这张照片。可以换成 JPG、PNG 或 WebP 再试。";
      fallback.hidden = false;
      return;
    }
    if (reading !== revision) return;
    frame.style.setProperty("--photo-ratio", String(image.naturalWidth / image.naturalHeight));
    credit.hidden = !sample;
    if (sample) {
      const creditLink = credit.querySelector("[data-photo-credit]");
      const licenseLink = credit.querySelector("[data-photo-license]");
      creditLink.href = sample.sourceUrl;
      creditLink.textContent = sample.credit;
      licenseLink.href = sample.licenseUrl;
      licenseLink.textContent = sample.license;
      credit.querySelector("[data-photo-changes]").textContent = sample.changes ? " · " + sample.changes : "";
    }
    result.hidden = false;
    record.hidden = !file || !onRecord;

    if (draft.match === undefined) {
      try {
        const pixels = readPhotoPixels(image);
        draft.match = pixels ? matchSkyPhoto(pixels) : null;
      } catch {
        draft.match = null;
      }
    }
    const match = draft.match;
    if (!match) {
      status.textContent = "这张照片暂时无法处理。可以换一张，或按地点和时刻查看星图。";
      fallback.hidden = false;
      return;
    }
    if (match?.status !== "matched") {
      showRetry(match?.patterns);
      return;
    }
    showMatches(match, sample ? "sample" : "photo", sample);
  }

  function recognize(file, sampleId) {
    if (disposed) return;
    photoDraft = {
      file,
      sampleId,
      receivedAt: file ? new Date().toISOString() : undefined,
      observation: file ? observation : undefined,
    };
    void display(photoDraft);
  }

  for (const choice of ["camera", "library"]) {
    const input = find(`[data-photo-file="${choice}"]`);
    for (const button of container.querySelectorAll(`[data-photo-open="${choice}"]`)) {
      button.onclick = () => input.click();
    }
    input.onchange = () => {
      const file = input.files?.[0];
      input.value = "";
      if (file) recognize(file);
    };
  }
  find('[data-photo-open="sample"]').onclick = () => recognize(null, samples.value);
  inspect.onclick = () => {
    if (current && selectedId !== undefined) onInspect?.(selectedId, snapshot());
  };
  record.onclick = () => {
    if (current?.file) onRecord?.(snapshot());
  };
  if (photoDraft) void display(photoDraft);

  return () => {
    if (disposed) return;
    disposed = true;
    ++revision;
    discardMatches();
    discardImage();
  };
}
