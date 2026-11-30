const preferenceKey = "xingye-observing-red";

export function createObservingRed() {
  const root = document.documentElement;
  const dialog = document.getElementById("phone-sky");
  const prompt = document.getElementById("phone-sky-red-prompt");
  const context = document.getElementById("phone-sky-red-context");
  const phoneToggle = document.getElementById("phone-sky-red");
  const toggles = document.querySelectorAll("[data-observing-red-toggle]");
  let preference;
  try { preference = localStorage.getItem(preferenceKey); } catch {}
  let enabled = preference === "on";
  let prompted = enabled || preference === "off";

  function remember() {
    prompted = true;
    try { localStorage.setItem(preferenceKey, enabled ? "on" : "off"); } catch {}
  }

  function render() {
    root.toggleAttribute("data-observing-red", enabled);
    context.hidden = !enabled;
    toggles.forEach((button) => button.setAttribute("aria-pressed", String(enabled)));
  }

  function hidePrompt() {
    prompt.hidden = true;
    dialog.removeAttribute("aria-describedby");
  }

  function setMode(on) {
    enabled = on;
    remember();
    render();
    hidePrompt();
  }

  toggles.forEach((button) => button.addEventListener("click", () => setMode(!enabled)));
  document.getElementById("phone-sky-enable-red").onclick = () => {
    setMode(true);
    phoneToggle.focus();
  };
  document.getElementById("phone-sky-dismiss-red").onclick = () => {
    hidePrompt();
    phoneToggle.focus();
  };
  render();

  return {
    prepareFieldOpen() {
      if (prompted) {
        hidePrompt();
        return;
      }
      prompt.hidden = false;
      dialog.setAttribute("aria-describedby", "phone-sky-red-tip");
      remember();
    },
  };
}
