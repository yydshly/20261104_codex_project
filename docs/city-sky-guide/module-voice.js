import { createVoicePlayer } from "./voice-controls.js";
import { narrationSource } from "./narration.js";

const controlKeys = new Set(["Enter", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "+", "=", "-"]);
const playLabels = { loading: "暂停", playing: "暂停", paused: "继续", error: "重试播放" };

function findTarget(target) {
  if (typeof target === "function") return target();
  if (typeof target === "string") return document.querySelector(target);
  return target;
}

export function createModuleVoice(container) {
  container.innerHTML = `
    <button type="button" class="module-voice-trigger" aria-controls="module-voice-panel" aria-expanded="false">
      <i data-lucide="volume-2" aria-hidden="true"></i><span>听本页介绍</span>
    </button>
    <section id="module-voice-panel" class="module-voice-panel" aria-labelledby="module-voice-title" hidden>
      <header>
        <div><p class="module-voice-progress" aria-live="polite" hidden></p><h2 id="module-voice-title" tabindex="-1"></h2></div>
        <button type="button" class="iconbtn module-voice-close" aria-label="关闭语音引导">
          <i data-lucide="x" aria-hidden="true"></i>
        </button>
      </header>
      <p class="module-voice-caption" hidden></p>
      <p id="module-voice-transcript" class="module-voice-transcript" hidden></p>
      <div class="module-voice-actions">
        <button type="button" class="soft-button module-voice-play"></button>
        <button type="button" class="module-voice-transcript-toggle" aria-controls="module-voice-transcript" aria-expanded="false">讲稿</button>
        <button type="button" class="soft-button module-voice-follow" hidden>跟回讲解画面</button>
        <button type="button" class="soft-button module-voice-back" hidden>上一步</button>
        <button type="button" class="gold-button module-voice-next" hidden></button>
      </div>
      <p class="module-voice-status" role="status"></p>
    </section>`;

  const find = (selector) => container.querySelector(selector);
  const trigger = find(".module-voice-trigger");
  const triggerLabel = trigger.querySelector("span");
  const panel = find(".module-voice-panel");
  const heading = find("h2");
  const progress = find(".module-voice-progress");
  const caption = find(".module-voice-caption");
  const transcript = find(".module-voice-transcript");
  const play = find(".module-voice-play");
  const transcriptToggle = find(".module-voice-transcript-toggle");
  const follow = find(".module-voice-follow");
  const next = find(".module-voice-next");
  const back = find(".module-voice-back");
  const status = find(".module-voice-status");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let context;
  let stepIndex = -1;
  let cueIndex = -1;
  let highlighted;
  let detached = false;
  let completed = false;
  let frame = 0;
  let lastFrame = -Infinity;

  const player = createVoicePlayer({
    loadingTimeout: 15000,
    onChange(snapshot) {
      render(snapshot);
      cancelAnimationFrame(frame);
      frame = 0;
      if (snapshot.state === "playing") frame = requestAnimationFrame(tick);
      if (snapshot.state === "paused") context?.onPause?.();
    },
    onEnd(snapshot) {
      if (panel.hidden || !context) return;
      updateTimeline(snapshot.currentTime);
      if (context.continuous && context.steps?.[stepIndex + 1]) start(stepIndex + 1, true);
      else if (context.continuous && context.autoAction && !currentStep()) takeAction();
      else if (!context.steps?.[stepIndex + 1]) {
        completed = true;
        highlight(null);
        context.onPause?.();
        render(snapshot);
      } else render(snapshot);
    },
  });

  function currentStep() {
    return context?.steps?.[stepIndex];
  }

  function showCaption(message) {
    caption.textContent = message ?? "";
    caption.hidden = !message;
  }

  function render({ clip, state }) {
    if (!clip || !context) return;
    const step = currentStep();
    const hasDemo = !!context.introCues?.length;
    const following = context.steps?.[stepIndex + 1];
    container.dataset.guideState = state;
    container.dataset.guideDetached = String(detached);
    follow.hidden = !detached || completed;
    heading.textContent = clip.title;
    transcript.textContent = clip.narration;
    progress.hidden = !step && !hasDemo;
    if (context.continuous && context.steps?.length) {
      progress.textContent = `第 ${stepIndex + 2} / ${context.steps.length + 1} 段`;
    } else {
      progress.textContent = step ? `操作 ${stepIndex + 1} / ${context.steps.length}` : "跟着看";
    }
    play.textContent = completed ? "从头再听" : playLabels[state] ?? (step ? "重听" : "重播介绍");
    back.hidden = !step || (!context.continuous && stepIndex === 0);
    if (context.continuous) {
      next.hidden = !following && !(step ? completed || state === "error" : context.onAction || completed);
      if (completed) next.textContent = step ? "结束引导，自己试试" : context.actionLabel ?? "结束引导";
      else if (following) next.textContent = step ? "下一步" : "跳到练习";
      else next.textContent = step ? "结束引导" : context.actionLabel ?? "";
    } else {
      const canContinue = state === "ended" || state === "error";
      next.hidden = !step && (context.steps?.length ? !canContinue : !context.onAction);
      next.textContent = step
        ? following ? "下一步" : completed ? "结束引导，自己试试" : "完成练习"
        : context.steps?.length ? "跟着做" : context.actionLabel ?? "结束引导";
    }
    if (completed && context.onCompleteAction) {
      next.hidden = false;
      next.textContent = context.completionActionLabel ?? "继续探索";
    }
    status.textContent = completed ? context.completionText ?? (step ? "已完成本页引导。可以继续在当前页面自己探索，也可以从头再听。" : "介绍已结束，可以选择下一步，或继续使用当前页面。") : {
      loading: "正在载入语音…",
      error: context.continuous && !next.hidden
        ? `语音暂时无法播放。可以重试、读讲稿，或点「${next.textContent}」。`
        : "语音暂时无法播放，可以重试或读讲稿。",
    }[state] ?? (detached ? state === "paused" ? "画面由你操作，旁白已暂停。点“继续”接着听，也可以跟回讲解画面。" : "画面由你操作，旁白会继续；点“跟回讲解画面”可回到当前讲述的位置。" : state === "paused" ? "已暂停。点“继续”会接着刚才的位置播放。" : "");
    if (state === "error") showTranscript(true);
    if (!context.continuous && state === "ended" && !step && context.steps?.length) showCaption("介绍结束，可以开始练习。");
  }

  function highlight(element) {
    if (element === highlighted) return;
    highlighted?.classList.remove("voice-cue");
    highlighted = element;
    highlighted?.classList.add("voice-cue");
  }

  function revealCue(element) {
    const { top, bottom, left, right } = element.getBoundingClientRect();
    if (bottom <= top) return;
    const guide = panel.getBoundingClientRect();
    const overlap = left < guide.right && right > guide.left;
    const limit = (overlap ? guide.top : window.innerHeight) - 12;
    const outside = bottom <= 16 || top >= limit;
    const covered = top >= 16 && bottom > limit && bottom - top < limit - 16;
    if (outside || covered) {
      window.scrollBy({ top: top - 20, behavior: "instant" });
    }
  }

  function spotlight(target) {
    const element = findTarget(target);
    highlight(element);
    if (element) revealCue(element);
  }

  function updateTimeline(currentTime, restoring = false) {
    if (!context) return;
    const expectedContext = context;
    const step = currentStep();
    const cues = step ? step.cues : context.introCues;
    const index = cues?.findLastIndex(({ at }) => at <= currentTime) ?? -1;
    if (index < 0) return;
    const cue = cues[index];
    const event = { currentTime, reducedMotion: restoring || reduced.matches };
    if (index !== cueIndex) {
      if (!detached) {
        // Apply skipped cues too after a slow frame so the page reaches the correct state.
        for (const missed of cues.slice(cueIndex + 1, index + 1)) {
          missed.run?.(event);
          if (context !== expectedContext || panel.hidden) return;
        }
        if (cue.target) spotlight(cue.target);
      }
      cueIndex = index;
      showCaption(cue.text);
    }
    if (!detached) cue.update?.(event);
  }

  function restoreTimeline(currentTime = player.getState().currentTime) {
    if (!context || panel.hidden) return;
    detached = false;
    cueIndex = -1;
    currentStep()?.prepare?.({reducedMotion:true});
    updateTimeline(currentTime, true);
    render(player.getState());
  }

  function tick(now) {
    frame = 0;
    const { state, currentTime } = player.getState();
    if (state !== "playing" || !context || panel.hidden) return;
    if (now - lastFrame >= 31) {
      lastFrame = now;
      updateTimeline(currentTime);
    }
    frame = requestAnimationFrame(tick);
  }

  function showTranscript(visible) {
    transcript.hidden = !visible;
    transcriptToggle.setAttribute("aria-expanded", String(visible));
    transcriptToggle.textContent = visible ? "收起讲稿" : "讲稿";
  }

  function start(index, continuing = false) {
    context.onPause?.();
    player.stop();
    if (stepIndex === -1) context.onClose?.();
    stepIndex = index;
    cueIndex = -1;
    const step = currentStep();
    detached = continuing && detached && Boolean(step?.detachWithin);
    completed = false;
    follow.hidden = true;
    highlight(null);
    showTranscript(!step && !context.introCues?.length);
    showCaption(step?.text);
    if (!detached) step?.prepare?.({ reducedMotion: reduced.matches });
    player.play(step?.clip ?? context.intro);
    if (step && !detached) spotlight(step.target);
    const following = context.steps?.[index + 1];
    if (following) narrationSource(following.clip.id).catch(() => {});
  }

  function close(restoreFocus = false) {
    if (panel.hidden) return;
    const restore = restoreFocus && panel.contains(document.activeElement);
    context?.onPause?.();
    player.stop();
    context?.onClose?.();
    highlight(null);
    panel.hidden = true;
    detached = false;
    follow.hidden = true;
    delete container.dataset.guideState;
    delete container.dataset.guideDetached;
    trigger.setAttribute("aria-expanded", "false");
    if (restore) trigger.focus({ preventScroll: true });
  }

  function open() {
    if (!context) return;
    if (!panel.hidden) {
      heading.focus({ preventScroll: true });
      return;
    }
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    start(-1);
    heading.focus({ preventScroll: true });
  }

  function takeAction(action = context.onAction) {
    close();
    action?.();
  }

  trigger.onclick = () => {
    if (panel.hidden) open();
    else close();
  };
  play.onclick = () => {
    const { state } = player.getState();
    if (completed) start(-1);
    else if (state === "loading" || state === "playing") player.pause();
    else if (state === "paused" || state === "error") {
      if (!detached) restoreTimeline();
      player.resume();
    }
    else start(stepIndex);
  };
  transcriptToggle.onclick = () => showTranscript(transcript.hidden);
  follow.onclick = () => restoreTimeline();
  next.onclick = () => {
    if (completed && context.onCompleteAction) takeAction(context.onCompleteAction);
    else if (context.steps?.[stepIndex + 1]) {
      start(stepIndex + 1);
      heading.focus({ preventScroll: true });
    } else if (currentStep()) close(true);
    else takeAction();
  };
  back.onclick = () => {
    start(stepIndex - 1);
    heading.focus({ preventScroll: true });
  };
  find(".module-voice-close").onclick = () => close(true);
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close(true);
  });

  function detachOnInput(event) {
    if (panel.hidden || detached || container.contains(event.target)) return;
    const step = currentStep();
    const within = step ? step.detachWithin : context.detachWithin;
    if (within === false || (within && !event.target.closest?.(within))) return;
    if (!within && (step || !context.introCues?.length)) return;
    if (within && event.type === "wheel" && !event.target.closest?.("canvas")) return;
    if (event.type === "keydown" && !controlKeys.has(event.key)) return;
    const { state } = player.getState();
    if (state !== "playing" && state !== "loading" && state !== "paused") return;
    detached = true;
    context.onDetach?.();
    highlight(null);
    showCaption(state === "playing" ? "已交给你操作，旁白继续。" : "已交给你操作。");
    render(player.getState());
  }
  document.addEventListener("pointerdown", detachOnInput, { capture: true });
  document.addEventListener("wheel", detachOnInput, { capture: true, passive: true });
  document.addEventListener("keydown", detachOnInput, { capture: true });
  const pauseWhenHidden = () => { if (document.hidden && !panel.hidden) player.pause(); };
  const pauseOnPageHide = () => { if (!panel.hidden) player.pause(); };
  document.addEventListener("visibilitychange", pauseWhenHidden);
  window.addEventListener("pagehide", pauseOnPageHide);

  return {
    close,
    beforeRoute(key) {
      const keep = !panel.hidden && key === context?.key && (context.continuous || !!currentStep());
      if (keep) {
        highlight(null);
        context.onPause?.();
        context.onClose?.();
      } else close();
      return keep;
    },
    setContext(nextContext, keep = false) {
      if (!keep) close();
      context = nextContext;
      container.hidden = !context;
      triggerLabel.textContent = context?.continuous ? "本页引导" : "听本页介绍";
      if (context) trigger.title = context.intro.title;
      if (context?.continuous) {
        for (const id of [context.intro.id, ...(context.preload ?? [])]) {
          void narrationSource(id).catch(() => {});
        }
      }
      if (keep) {
        const snapshot = player.getState();
        if (!detached && snapshot.clip) restoreTimeline(snapshot.currentTime);
        else render(snapshot);
      }
    },
    dispose() {
      close();
      player.dispose();
      document.removeEventListener("pointerdown", detachOnInput, {capture:true});
      document.removeEventListener("wheel", detachOnInput, {capture:true});
      document.removeEventListener("keydown", detachOnInput, {capture:true});
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      window.removeEventListener("pagehide", pauseOnPageHide);
    },
  };
}
