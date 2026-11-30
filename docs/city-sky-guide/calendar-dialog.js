import { calendarCity, calendarLink } from "./sky-calendar-route.js";

export function createCalendarDialog(dialog, { getCity, pauseBackground, onExpand }) {
  const content = dialog.querySelector(".cal-preview-body");
  const dismiss = dialog.querySelector(".cal-preview-close");
  let session, backdropPressed = false;

  function close(restore = true) {
    const previous = session;
    session = null;
    if (dialog.open) dialog.close();
    if (!previous) return;
    previous.dispose?.();
    content.replaceChildren();
    if (!restore || previous.originHash !== location.hash) return;
    const original = previous.opener;
    const replacement = original?.id ? document.getElementById(original.id) :
      [...document.querySelectorAll("a[data-calendar-preview]")].find((a) =>
        a.hash.split("?")[0] === original?.hash?.split("?")[0] && a.getClientRects().length);
    (original?.isConnected ? original : replacement)?.focus({ preventScroll: true });
    previous.resume?.();
  }

  function open(hash, opener) {
    if (session) close(false);
    const [path, query] = hash.slice(1).split("?");
    const params = new URLSearchParams(query);
    const city = calendarCity(params, getCity());
    const origin = { opener, originHash: location.hash, scrollY: window.scrollY };
    const active = { ...origin, resume: pauseBackground() };
    session = active;
    content.innerHTML = '<p role="status">正在计算当地观测条件…</p>';
    content.scrollTop = 0;
    dialog.showModal();
    dismiss.focus({ preventScroll: true });
    import("./sky-calendar-preview.js").then(({ mountCalendarPreview }) => {
      if (session !== active || !dialog.open) return;
      active.dispose = mountCalendarPreview(content, {
        city, eventId: path.split("/")[1], params,
        onClose: () => close(),
        onExpand({ eventId, mode, night, time }) {
          if (session !== active) return;
          const destination = calendarLink(city, eventId, mode, night, time);
          const same = location.hash === destination;
          close(same);
          if (!same) onExpand(destination, origin);
        },
      });
    }).catch((error) => {
      if (session !== active) return;
      console.error("天象预览加载失败", error);
      content.innerHTML = '<div class="cal-preview-error"><p>天象预览暂时无法加载。</p><button class="soft-button" type="button">重试</button></div>';
      content.querySelector("button").onclick = () => { close(); open(hash, opener); };
    });
  }

  dismiss.onclick = () => close();
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
  dialog.addEventListener("close", () => { if (!dialog.open) close(); });
  const outside = (event) => {
    const r = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom);
  };
  dialog.addEventListener("pointerdown", (event) => { backdropPressed = outside(event); });
  dialog.addEventListener("click", (event) => {
    if (backdropPressed && outside(event)) close();
    backdropPressed = false;
  });
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const opener = event.target.closest("a[data-calendar-preview]");
    if (!opener || !opener.hash.startsWith("#calendar")) return;
    event.preventDefault();
    open(opener.hash, opener);
  });
  return { open, close };
}
