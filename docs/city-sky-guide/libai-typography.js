const captions = new WeakMap();
const keyWords = /月光|远行人|远方|明月|故乡|家常饭|回家的声音|挂念|想说的话/g;

// The sentence boundaries come from the generated audio's PCM samples.
// The emphasis within a sentence is an editorial visual rhythm, not word ASR.
export function renderKineticCaption(element, { text = '', seconds = 0, line, playing = false } = {}) {
  if (!element) return;
  const identity = `${line?.id ?? 'reflection'}:${text}`;
  let state = captions.get(element);
  if (state?.identity !== identity) {
    state?.animations.forEach(animation => animation.cancel());
    const phrases = String(text).match(/[^，。！？：；]+[，。！？：；]?/g) ?? [String(text)];
    const nodes = phrases.map(phrase => {
      const span = document.createElement('span'); span.className = 'mf-caption-phrase';
      let at = 0;
      for (const match of phrase.matchAll(keyWords)) {
        span.append(document.createTextNode(phrase.slice(at, match.index)));
        const mark = document.createElement('em'); mark.textContent = match[0]; span.append(mark);
        at = match.index + match[0].length;
      }
      span.append(document.createTextNode(phrase.slice(at))); return span;
    });
    element.replaceChildren(...nodes);
    element.dataset.beat = line?.beat ?? 'reflection';
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animations = [];
    if (!reduced && element.animate) {
      // The whole sentence is readable immediately. Only a gentle settling
      // motion changes; there is no flashing, typewriter or hidden phrase.
      animations.push(element.animate([
        { opacity: .72, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 750, easing: 'cubic-bezier(.2,.65,.3,1)' }));
    }
    state = { identity, nodes, animations, playing }; captions.set(element, state);
  }
  const progress = line ? Math.max(0, Math.min(1, (seconds - line.start) / Math.max(.001, line.end - line.start))) : 1;
  element.style.setProperty('--line-progress', String(progress));
  element.dataset.playing = String(playing);
  // Reading weight moves between phrases without claiming phoneme alignment.
  const active = Math.min(state.nodes.length - 1, Math.floor(progress * state.nodes.length));
  state.nodes.forEach((node, index) => {
    node.dataset.current = String(!line || index === active);
    node.dataset.read = String(!line || index < active);
  });
  for (const animation of state.animations) {
    if (!playing && ['running', 'paused'].includes(animation.playState)) animation.finish();
    else if (playing && animation.playState === 'paused') animation.play();
  }
  state.playing = playing;
}
