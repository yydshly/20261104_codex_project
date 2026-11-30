import { LIBAI_TIMING } from './data/libai-timing.generated.js';

const sessions = new WeakMap();
const emphasis = /月光|远行人|远方|明月|故乡|家常饭|回家的声音|挂念|想说的话/g;
const duration = 1800;
const rowOpacity = [.92, .46, .14];
const easing = 'cubic-bezier(.22,.61,.36,1)';

export function splitAmbientPhrases(value) {
  const text = String(value ?? '');
  const clauses = text.match(/[^，。！？：；]+[，。！？：；]?|[，。！？：；]/gu) ?? [];
  const phrases = [];
  let pending = '';
  for (const clause of clauses) {
    const characters = Array.from(clause);
    while (characters.length > 18) {
      if (pending) { phrases.push(pending); pending = ''; }
      phrases.push(characters.splice(0, 18).join(''));
    }
    const rest = characters.join('');
    if (pending && Array.from(pending).length + characters.length > 18) { phrases.push(pending); pending = ''; }
    pending += rest;
    if (Array.from(pending).length >= 8) { phrases.push(pending); pending = ''; }
  }
  if (pending) {
    if (phrases.length && Array.from(phrases.at(-1) + pending).length <= 18) phrases[phrases.length - 1] += pending;
    else phrases.push(pending);
  }
  return phrases;
}

function measuredAnchors(line, value) {
  if (!Array.isArray(value) || !value.length) return undefined;
  let previousStart = -Infinity;
  for (const anchor of value) {
    if (typeof anchor.text !== 'string' || !anchor.text || !Number.isFinite(anchor.start) || !Number.isFinite(anchor.end) ||
      anchor.start < line.start - .025 || anchor.end > line.end + .025 || anchor.end < anchor.start || anchor.start < previousStart)
      return undefined;
    previousStart = anchor.start;
  }
  // Never silently omit a clause or introduce a different transcript. The
  // generator can normalize its provider transcript before saving this data.
  return value.map(anchor => anchor.text).join('') === line.text ? value : undefined;
}

function phrasesFromMeasuredWords(text, words) {
  let offset = 0;
  const spans = words.map(word => {
    const span = {...word, from:offset, to:offset + word.text.length};
    offset = span.to; return span;
  });
  offset = 0;
  return splitAmbientPhrases(text).map(phrase => {
    const from = offset, to = offset + phrase.length;
    offset = to;
    const covered = spans.filter(word => word.to > from && word.from < to);
    return {text:phrase, start:covered[0].start, end:covered.at(-1).end};
  });
}

// Continuous recordings carry their actual short-phrase or word timestamps.
// During a spoken pause there is no newly scheduled phrase: the previous words
// stay on screen. Earlier sentence recordings retain their editorial fallback.
export function buildAmbientTimeline(lines = LIBAI_TIMING.lines) {
  const result = lines.flatMap((line, sentenceIndex) => {
    const chunks = measuredAnchors(line, line.captionChunks);
    const words = measuredAnchors(line, line.words ?? line.anchors);
    let measured, timingSource;
    if (chunks && chunks.every(chunk => Array.from(chunk.text).length <= 18)) {
      measured = chunks; timingSource = 'measured-phrase';
    } else if (words) {
      measured = phrasesFromMeasuredWords(line.text, words); timingSource = 'measured-word';
    } else if (chunks) {
      // A provider may give only a long sentence-level timestamp. Split its
      // display rows together at that observed boundary, never invent internal
      // word timings by dividing its duration by the number of characters.
      measured = chunks.flatMap(chunk => splitAmbientPhrases(chunk.text).map(text => ({...chunk,text})));
      timingSource = 'measured-chunk';
    }
    if (measured) return measured.map((phrase, phraseIndex) => ({
      ...phrase, id:`${line.id}:${phraseIndex}`, sentenceId:line.id, sentenceIndex, phraseIndex,
      beat:line.beat, timingSource,
    }));
    const phrases = splitAmbientPhrases(line.text), length = phrases.reduce((sum, part) => sum + part.length, 0) || 1;
    let consumed = 0;
    return phrases.map((text, phraseIndex) => {
      const start = line.start + (line.end - line.start) * consumed / length;
      consumed += text.length;
      const end = line.start + (line.end - line.start) * consumed / length;
      return { id: `${line.id}:${phraseIndex}`, text, start, end, sentenceId: line.id, sentenceIndex, phraseIndex,
        beat:line.beat, timingSource:'editorial-sentence' };
    });
  });
  return result.map((entry, index) => {
    const next = result.slice(index + 1).find(candidate => candidate.start > entry.start);
    // Keep a quiet drift for older recordings. For measured phrases the fade
    // settles before the next words arrive, so fast speech does not repeatedly
    // cancel a long unfinished animation. A genuine pause permits a longer fade.
    const transitionMs = entry.timingSource.startsWith('measured')
      ? Math.max(260, Math.min(duration, ((next?.start ?? entry.end) - entry.start) * 650))
      : duration;
    return {...entry, transitionMs};
  });
}
const timeline = buildAmbientTimeline();

export function ambientCaptionWindow(seconds, { limit = 3, entries = timeline } = {}) {
  const time = Math.max(0, Number(seconds) || 0);
  return entries.filter(entry => entry.start <= time + .025).slice(-Math.max(1, limit));
}

function makeLine(entry) {
  const node = document.createElement('p'); node.className = 'mf-ambient-line'; node.dataset.captionId = entry.id;
  if (entry.beat) node.dataset.beat = entry.beat;
  node.style.position = 'absolute'; node.style.left = node.style.right = '0'; node.style.margin = '0';
  let offset = 0;
  for (const match of entry.text.matchAll(emphasis)) {
    node.append(document.createTextNode(entry.text.slice(offset, match.index)));
    const mark = document.createElement('em'); mark.textContent = match[0]; node.append(mark);
    offset = match.index + match[0].length;
  }
  node.append(document.createTextNode(entry.text.slice(offset)));
  return node;
}

function cancelAnimations(state) {
  for (const animation of state.animations) animation.cancel();
  state.animations.clear();
  for (const node of state.exitNodes) node.remove();
  state.exitNodes.clear();
}

export function clearAmbientCaptions(element) {
  const state = sessions.get(element);
  if (state) cancelAnimations(state);
  sessions.delete(element); element?.replaceChildren();
}

export function renderAmbientCaptions(element, { text = '', seconds = 0, line, playing = false, completed = false,
  timeline: suppliedTimeline, clipId = LIBAI_TIMING.clipId } = {}) {
  if (!element) return;
  let state = sessions.get(element);
  if (!state) {
    state = { clipId, mode: undefined, seconds: 0, identity: '', staticHistory: [], nodes: new Map(), animations: new Set(), exitNodes: new Set(), staticKey: '', serial: 0 };
    sessions.set(element, state);
  }
  const timed = !completed && (line || suppliedTimeline !== undefined);
  const mode = timed ? 'timed' : 'static';
  const backwards = state.mode === mode && Number(seconds) < state.seconds - .25;
  const restart = state.clipId !== clipId || backwards || mode === 'timed' && state.mode === 'static';
  if (restart) {
    cancelAnimations(state); state.nodes.clear(); element.replaceChildren();
    state.identity = ''; state.staticHistory = []; state.staticKey = '';
  }
  state.clipId = clipId;
  let entries;
  if (timed) {
    entries = ambientCaptionWindow(seconds, {entries: suppliedTimeline ?? (clipId === LIBAI_TIMING.clipId ? timeline : [])});
    state.staticHistory = entries;
  } else {
    const cueKey = `${completed ? 'complete' : 'cue'}:${text}`;
    if (state.staticKey !== cueKey) {
      const addition = splitAmbientPhrases(text).map((phrase, index) => ({ id: `cue-${++state.serial}-${index}`, text: phrase }));
      state.staticHistory = [...state.staticHistory, ...addition].slice(-3); state.staticKey = cueKey;
    }
    entries = state.staticHistory;
  }
  const identity = entries.map(entry => entry.id).join('|');
  element.dataset.playing = String(playing);
  element.dataset.clipId = clipId;
  element.dataset.captionMode = mode;
  element.dataset.beat = entries.at(-1)?.beat ?? '';
  element.dataset.timingSource = entries.at(-1)?.timingSource ?? 'static';
  if (identity === state.identity) { state.seconds = Number(seconds); state.mode = mode; return; }
  cancelAnimations(state);
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = !restart && !reduced && state.identity && typeof element.animate === 'function';
  const alive = new Set(entries.map(entry => entry.id));
  const rowHeight = Math.max(20, parseFloat(getComputedStyle(element).getPropertyValue('--ambient-row-height')) || 30);
  const transitionMs = entries.at(-1)?.transitionMs ?? duration;
  // Cancellation never leaves an older outgoing row in the DOM.
  for (const [id, node] of state.nodes) if (!alive.has(id)) {
    state.nodes.delete(id);
    if (animate && !state.exitNodes.size) {
      state.exitNodes.add(node);
      const animation = node.animate([
        { transform: 'translateY(0)', opacity: Number(node.style.opacity) || .14 },
        { transform: `translateY(-${rowHeight}px)`, opacity: 0 },
      ], { duration:transitionMs, easing });
      state.animations.add(animation);
      const remove = () => { node.remove(); state.exitNodes.delete(node); state.animations.delete(animation); };
      animation.finished.then(remove, remove);
    } else node.remove();
  }
  entries.forEach((entry, index) => {
    const age = entries.length - 1 - index;
    let node = state.nodes.get(entry.id);
    const previousAge = node ? Number(node.dataset.age) : undefined;
    if (!node) { node = makeLine(entry); state.nodes.set(entry.id, node); element.append(node); }
    node.dataset.age = String(age); node.style.bottom = `${age * rowHeight}px`;
    const opacity = rowOpacity[age] ?? .08;
    node.style.opacity = String(opacity);
    if (animate && (previousAge === undefined || previousAge !== age)) {
      const animation = node.animate([
        { transform: `translateY(${previousAge === undefined ? 7 : (age - previousAge) * rowHeight}px)`, opacity: previousAge === undefined ? 0 : rowOpacity[previousAge] ?? .08 },
        { transform: 'translateY(0)', opacity },
      ], { duration:transitionMs, easing });
      state.animations.add(animation);
      animation.finished.then(() => state.animations.delete(animation), () => state.animations.delete(animation));
    }
  });
  // Most lines are reused by stable ID; text and markup do not rebuild per tick.
  state.identity = identity; state.seconds = Number(seconds); state.mode = mode;
}
