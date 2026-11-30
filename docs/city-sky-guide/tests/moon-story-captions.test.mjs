import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAmbientTimeline, splitAmbientPhrases, renderAmbientCaptions, clearAmbientCaptions } from '../ambient-captions.js';

class Element {
  constructor(tag = 'div') { this.tagName = tag; this.children = []; this.dataset = {}; this.style = {}; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  replaceChildren(...nodes) { for (const node of this.children) node.parent = undefined; this.children = []; this.append(...nodes); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(node => node !== this); this.parent = undefined; }
  get textContent() { return this.value ?? this.children.map(node => node.textContent).join(''); }
  set textContent(value) { this.children = []; this.value = value; }
}

function line(id, text, start, end) { return {id, text, start, end, resumeAt: Math.max(0, start - .02)}; }

test('switching stories and rewinding cannot retain a previous or future story caption', () => {
  const formerDocument = globalThis.document, formerStyle = globalThis.getComputedStyle;
  globalThis.document = {
    createElement: tag => new Element(tag),
    createTextNode: text => { const node = new Element('#text'); node.textContent = text; return node; },
  };
  globalThis.getComputedStyle = () => ({getPropertyValue: () => '30'});
  const host = new Element();
  const a = [line('sushi-1', '苏轼在密州，挂念弟弟。', 0, 4)];
  const b = [line('dufu-1', '杜甫望月，想念家人。', 0, 5), line('dufu-2', '隔着距离，也能关心彼此。', 5.12, 10)];
  try {
    renderAmbientCaptions(host, {clipId:'sushi', seconds:3, line:a[0], timeline:buildAmbientTimeline(a)});
    assert.match(host.textContent, /苏轼/);
    renderAmbientCaptions(host, {clipId:'dufu', seconds:0, line:b[0], timeline:buildAmbientTimeline(b)});
    assert.match(host.textContent, /杜甫/);
    assert.doesNotMatch(host.textContent, /苏轼|隔着距离/);
    assert.equal(host.dataset.clipId, 'dufu');
    renderAmbientCaptions(host, {clipId:'dufu', seconds:9, line:b[1], timeline:buildAmbientTimeline(b)});
    assert.match(host.textContent, /隔着距离/);
    renderAmbientCaptions(host, {clipId:'dufu', seconds:.4, line:b[0], timeline:buildAmbientTimeline(b)});
    assert.doesNotMatch(host.textContent, /隔着距离/);
    assert.ok(host.children.length <= 3);
    renderAmbientCaptions(host, {clipId:'unknown', seconds:0, timeline:[]});
    assert.equal(host.textContent, '');
    renderAmbientCaptions(host, {clipId:'missing-timeline', seconds:0, line:b[0]});
    assert.equal(host.textContent, '');
  } finally {
    clearAmbientCaptions(host);
    if (formerDocument === undefined) delete globalThis.document; else globalThis.document = formerDocument;
    if (formerStyle === undefined) delete globalThis.getComputedStyle; else globalThis.getComputedStyle = formerStyle;
  }
});

test('long multilingual narration stays complete while every short phrase fits the caption row', () => {
  for (const text of [
    '斯蒂文森笔下的月亮照过港湾屋顶和熟睡的人们，让夜晚仍然有人陪伴。',
    '天の原ふりさけ見れば春日なる三笠の山に出でし月かも。',
    'The Moon has her own journey, and people remember someone far away.',
    '  月光，落在窗前。想念的人，也许正在远方。  ',
    '月亮🌙与远方的人相伴，慢慢把牵挂留给今晚。',
  ]) {
    const phrases = splitAmbientPhrases(text);
    assert.equal(phrases.join(''), text);
    assert.ok(phrases.every(part => Array.from(part).length <= 18));
  }
});
