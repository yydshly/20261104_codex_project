const pictures = [
  {
    id: "directions",
    title: "三条主线",
    description: "认识星星、星空与情绪、放松与拍照：为什么来，能做什么，获得什么。",
    alt: "星野手记三条主线精简图，含真实产品界面，以及用户需求、功能与价值说明",
    preview: "./assets/product/three-directions-20261130-preview.jpg",
    original: "./assets/product/three-directions-20261130.png",
    filename: "星野手记-三条主线-20261130.png",
    width: 3600,
    height: 2400,
  },
  {
    id: "complete",
    title: "完整长图",
    description: "完整回顾研究范围、产品效果、体验路径、用户价值与当前方向。向下滚动查看。",
    alt: "星野手记完整产品全景长图，含七个真实产品效果窗、研究内容、三条主线、价值与当前范围",
    preview: "./assets/product/complete-panorama-20261130-preview.jpg",
    original: "./assets/product/complete-panorama-20261130.png",
    filename: "星野手记-完整产品全景-20261130.png",
    width: 3200,
    height: 9810,
  },
];

export function createProductOverview({ host, trigger, onOpen }) {
  const dialog = document.createElement("dialog");
  dialog.className = "product-overview-dialog";
  dialog.id = "product-overview-dialog";
  dialog.setAttribute("aria-labelledby", "product-overview-title");
  dialog.setAttribute("aria-describedby", "product-overview-description");
  dialog.innerHTML = `
    <div class="product-overview-heading">
      <h2 id="product-overview-title">星野手记 · 产品全景</h2>
      <button class="soft-button product-overview-close" type="button" autofocus>关闭</button>
    </div>
    <div class="product-overview-toolbar">
      <div class="product-overview-options" role="group" aria-label="选择产品介绍图片">
        ${pictures.map((picture) => `<button class="soft-button" type="button" data-picture="${picture.id}" aria-pressed="false">${picture.title}</button>`).join("")}
      </div>
      <div class="product-overview-actions">
        <button class="soft-button product-overview-zoom" type="button" aria-pressed="false">放大查看</button>
        <a class="soft-button product-overview-original" target="_blank" rel="noopener">打开原图</a>
        <a class="soft-button product-overview-download">下载图片</a>
      </div>
    </div>
    <p id="product-overview-description" class="product-overview-description"></p>
    <p class="product-overview-status" role="status" hidden></p>
    <div class="product-overview-viewport" tabindex="0" role="region" aria-label="产品介绍图片，可滚动查看">
      <img class="product-overview-image" decoding="async" alt="" />
    </div>`;
  host.append(dialog);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", dialog.id);

  const find = (selector) => dialog.querySelector(selector);
  const viewport = find(".product-overview-viewport");
  const image = find(".product-overview-image");
  const zoomButton = find(".product-overview-zoom");
  const originalLink = find(".product-overview-original");
  const downloadLink = find(".product-overview-download");
  const description = find(".product-overview-description");
  const status = find(".product-overview-status");
  const options = [...dialog.querySelectorAll("[data-picture]")];
  let selected = pictures[0];
  let zoomed = false;
  let backdropPressed = false;

  function sizeImage() {
    if (!dialog.open) return;
    const width = Math.max(1, viewport.clientWidth - 32);
    const height = Math.max(1, viewport.clientHeight - 32);
    const fitted = selected.id === "directions" ? Math.min(width, height * selected.width / selected.height) : width;
    image.style.width = `${Math.round(zoomed ? Math.max(width * 1.75, 1200) : fitted)}px`;
  }

  function showPicture(picture) {
    selected = picture;
    zoomed = false;
    zoomButton.textContent = "放大查看";
    zoomButton.setAttribute("aria-pressed", "false");
    for (const option of options) option.setAttribute("aria-pressed", String(option.dataset.picture === picture.id));
    description.textContent = picture.description;
    originalLink.href = picture.original;
    downloadLink.href = picture.original;
    downloadLink.download = picture.filename;
    status.textContent = "正在载入图片…";
    status.hidden = false;
    image.alt = picture.alt;
    image.width = picture.width;
    image.height = picture.height;
    image.src = picture.preview;
    viewport.scrollTop = viewport.scrollLeft = 0;
    sizeImage();
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  function open() {
    if (dialog.open) return;
    onOpen?.();
    dialog.showModal();
    showPicture(pictures[0]);
  }

  trigger.addEventListener("click", open);
  find(".product-overview-close").addEventListener("click", close);
  options.forEach((button) => button.addEventListener("click", () => {
    showPicture(pictures.find((picture) => picture.id === button.dataset.picture));
  }));
  zoomButton.addEventListener("click", () => {
    zoomed = !zoomed;
    zoomButton.textContent = zoomed ? "适应窗口" : "放大查看";
    zoomButton.setAttribute("aria-pressed", String(zoomed));
    description.textContent = selected.description + (zoomed ? " 放大后可上下、左右滑动查看。" : "");
    if (zoomed) {
      status.textContent = "正在载入高清图片…";
      status.hidden = false;
      image.src = selected.original;
    }
    sizeImage();
    viewport.scrollTop = viewport.scrollLeft = 0;
  });
  image.addEventListener("load", () => { status.hidden = true; });
  image.addEventListener("error", () => {
    status.textContent = "图片暂时无法载入，可以重试或点击「打开原图」。";
    status.hidden = false;
  });

  // Keep modal keystrokes from also changing the underlying sky view.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("close", () => {
    image.removeAttribute("src");
    status.hidden = true;
    backdropPressed = false;
  });
  const outside = (event) => {
    const rect = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
  };
  dialog.addEventListener("pointerdown", (event) => { backdropPressed = outside(event); });
  dialog.addEventListener("click", (event) => {
    if (backdropPressed && outside(event)) close();
    backdropPressed = false;
  });
  new ResizeObserver(sizeImage).observe(viewport);
  return { open, close };
}
