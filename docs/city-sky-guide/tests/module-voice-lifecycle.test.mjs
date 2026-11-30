import test from 'node:test';
import assert from 'node:assert/strict';
import { createModuleVoice } from '../module-voice.js';

class Emitter {
  constructor(){this.listeners=new Map();}
  addEventListener(type,listener){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(listener);}
  removeEventListener(type,listener){this.listeners.get(type)?.delete(listener);}
  emit(type,event={}){for(const listener of [...(this.listeners.get(type)??[])])listener({target:this,preventDefault(){},...event});}
}
class Node extends Emitter {
  constructor(name='div'){super();this.name=name;this.hidden=false;this.dataset={};this.attributes=new Map();this.classes=new Set();this.classList={add:value=>this.classes.add(value),remove:value=>this.classes.delete(value)};this.textContent='';}
  setAttribute(name,value){this.attributes.set(name,String(value));}
  getAttribute(name){return this.attributes.get(name)??null;}
  removeAttribute(name){this.attributes.delete(name);}
  contains(node){for(let current=node;current;current=current.parent)if(current===this)return true;return false;}
  focus(){document.activeElement=this;}
  getBoundingClientRect(){return this.name==='panel'?{top:600,bottom:780,left:700,right:1000}:{top:80,bottom:200,left:10,right:500};}
  closest(selector){if(selector==='canvas')return this.name==='canvas'?this:null;for(let current=this;current;current=current.parent)if(selector==='#scene'&&current.name==='scene')return current;return null;}
}
class AudioFixture extends EventTarget {
  constructor(){super();this.currentTime=0;this.duration=10;this.ended=false;this.error=null;this.source='';this.sourceAssignments=0;this.playCalls=0;this.pauseCalls=0;}
  get src(){return this.source;}
  set src(value){this.source=value;this.sourceAssignments++;this.currentTime=0;}
  hasAttribute(name){return name==='src'&&Boolean(this.source);}
  removeAttribute(name){if(name==='src')this.source='';}
  load(){this.currentTime=0;}
  pause(){this.pauseCalls++;}
  async play(){this.playCalls++;this.ended=false;}
  finish(){this.currentTime=this.duration;this.ended=true;this.dispatchEvent(new Event('ended'));}
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const clip=id=>({id,title:id,narration:`Narration for ${id}`});

function fixture(t,{fetch:fetcher}={}){
  const names=['document','window','Audio','matchMedia','requestAnimationFrame','cancelAnimationFrame','fetch'];
  const previous=new Map(names.map(name=>[name,{exists:Object.hasOwn(globalThis,name),value:globalThis[name]}]));
  const doc=new Emitter(),win=new Emitter(),audio=new AudioFixture(),frames=new Map();let sequence=0;
  const container=new Node('container'),panel=new Node('panel'),trigger=new Node('trigger'),label=new Node('span');
  panel.hidden=true;panel.parent=trigger.parent=container;label.parent=trigger;
  trigger.querySelector=()=>label;
  const nodes=new Map([['.module-voice-trigger',trigger],['.module-voice-panel',panel]]);
  for(const selector of ['h2','.module-voice-progress','.module-voice-caption','.module-voice-transcript','.module-voice-play','.module-voice-transcript-toggle','.module-voice-follow','.module-voice-next','.module-voice-back','.module-voice-status','.module-voice-close']){const node=new Node(selector);node.parent=panel;nodes.set(selector,node);}
  container.querySelector=selector=>nodes.get(selector);
  const targets=new Map();doc.querySelector=selector=>targets.get(selector);doc.hidden=false;
  globalThis.document=doc;globalThis.window=win;globalThis.Audio=function(){return audio;};
  globalThis.matchMedia=()=>({matches:false});
  globalThis.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence;};
  globalThis.cancelAnimationFrame=id=>frames.delete(id);
  globalThis.fetch=fetcher??(async()=>({ok:true,json:async()=>'voice-fixture'}));
  win.scrollBy=()=>{};
  const guide=createModuleVoice(container);
  t.after(()=>{guide.dispose();for(const [name,prior]of previous){if(prior.exists)globalThis[name]=prior.value;else delete globalThis[name];}});
  return {guide,audio,doc,win,container,panel,trigger,targets,node:selector=>nodes.get(selector),tick(now){const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn(now);}};
}

test('a continuous guide finishes each visual cue and offers its concrete completion action',async t=>{
  const f=fixture(t),runs=[];let action=0;
  f.guide.setContext({key:'complete',continuous:true,intro:clip('module-complete-intro'),introCues:[{at:0,run(){runs.push('intro');}}],steps:[
    {clip:clip('module-complete-practice'),cues:[{at:0,run(){runs.push('practice');}},{at:9.9,run(){runs.push('final-frame');}}]},
  ],completionText:'现在自己转动模型，找到月球。',completionActionLabel:'看看今晚的月亮',onCompleteAction(){action++;}});
  f.trigger.onclick();await settle();f.tick(100);
  f.audio.finish();await settle();f.tick(200);
  assert.equal(f.node('h2').textContent,'module-complete-practice');
  f.audio.finish();
  assert.deepEqual(runs,['intro','practice','final-frame']);
  assert.equal(f.node('.module-voice-play').textContent,'从头再听');
  assert.equal(f.node('.module-voice-next').textContent,'看看今晚的月亮');
  assert.equal(f.node('.module-voice-status').textContent,'现在自己转动模型，找到月球。');
  f.node('.module-voice-next').onclick();
  assert.equal(action,1);assert.equal(f.panel.hidden,true);assert.equal(f.audio.source,'');
});

test('pause, manual exploration and follow-back preserve the same recording and audio position',async t=>{
  const f=fixture(t),runs=[],updates=[];let detached=0;
  const scene=new Node('scene'),canvas=new Node('canvas');canvas.parent=scene;
  f.guide.setContext({key:'follow',intro:clip('module-follow'),introCues:[
    {at:0,run(){runs.push('wide');}},
    {at:4,text:'看月亮的位置',run(){runs.push('moon');},update(event){updates.push(event);}},
  ],detachWithin:'#scene',onDetach(){detached++;}});
  f.trigger.onclick();await settle();f.tick(100);f.audio.currentTime=5;f.tick(200);
  f.node('.module-voice-play').onclick();assert.equal(f.container.dataset.guideState,'paused');
  f.node('.module-voice-play').onclick();await settle();
  assert.equal(f.audio.currentTime,5);assert.equal(f.audio.sourceAssignments,1);
  assert.equal(updates.at(-1).reducedMotion,true,'restoring a paused view jumps to the current spoken frame');
  f.doc.emit('pointerdown',{target:canvas});
  assert.equal(detached,1);assert.equal(f.node('.module-voice-follow').hidden,false);
  const count=updates.length;f.audio.currentTime=6;f.tick(300);
  assert.equal(updates.length,count,'the guide must not move a manually controlled scene');
  assert.equal(f.container.dataset.guideState,'playing');
  f.node('.module-voice-follow').onclick();
  assert.equal(f.audio.currentTime,6);assert.equal(f.audio.sourceAssignments,1);
  assert.equal(f.container.dataset.guideDetached,'false');
  assert.equal(f.node('.module-voice-follow').hidden,true);
  assert.equal(updates.at(-1).currentTime,6);
});

test('same-module route reconstruction restores the current scene without restarting narration',async t=>{
  const f=fixture(t),oldRuns=[],newRuns=[];let cleanup=0;
  const context=runs=>({key:'same-route',continuous:true,intro:clip('module-route-restore'),introCues:[
    {at:0,run(){runs.push('setup');}},{at:3,run(){runs.push('current');}},
  ],onClose(){cleanup++;}});
  f.guide.setContext(context(oldRuns));f.trigger.onclick();await settle();f.audio.currentTime=5;f.tick(100);
  const keep=f.guide.beforeRoute('same-route');assert.equal(keep,true);
  f.guide.setContext(context(newRuns),keep);
  assert.deepEqual(newRuns,['setup','current']);
  assert.equal(f.audio.currentTime,5);assert.equal(f.audio.sourceAssignments,1);assert.equal(f.audio.playCalls,1);
  assert.ok(cleanup>=1);
});

test('hiding the page pauses the guide and a manual continue retains the same position',async t=>{
  const f=fixture(t);f.guide.setContext({key:'visibility',intro:clip('module-visibility')});
  f.trigger.onclick();await settle();f.audio.currentTime=3.5;
  f.doc.hidden=true;f.doc.emit('visibilitychange');
  assert.equal(f.container.dataset.guideState,'paused');
  f.doc.hidden=false;f.doc.emit('visibilitychange');
  assert.equal(f.container.dataset.guideState,'paused','returning to the tab must not play unexpectedly');
  f.node('.module-voice-play').onclick();await settle();
  assert.equal(f.audio.currentTime,3.5);assert.equal(f.audio.sourceAssignments,1);
});

test('closing during a pending audio load prevents late playback and clears highlights',async t=>{
  let resolveFetch;const f=fixture(t,{fetch:()=>new Promise(resolve=>{resolveFetch=resolve;})});
  const target=new Node('target');f.targets.set('#target',target);
  f.guide.setContext({key:'late',intro:clip('module-late-close'),introCues:[{at:0,target:'#target'}]});
  f.trigger.onclick();await settle();
  f.panel.emit('keydown',{key:'Escape'});
  assert.equal(f.panel.hidden,true);assert.equal(document.activeElement,f.trigger);
  resolveFetch({ok:true,json:async()=>'late-voice'});await settle();
  assert.equal(f.audio.playCalls,0);assert.equal(f.audio.sourceAssignments,0);
  assert.equal(target.classes.has('voice-cue'),false);
  assert.equal(f.container.dataset.guideState,undefined);
});

test('a noncontinuous introduction waits for practice and its last practice has a real completion state',async t=>{
  const f=fixture(t);
  f.guide.setContext({key:'manual',intro:clip('module-manual-intro'),steps:[{clip:clip('module-manual-practice')}]});
  f.trigger.onclick();await settle();
  assert.equal(f.node('.module-voice-next').hidden,true);
  f.audio.finish();
  assert.equal(f.node('.module-voice-next').hidden,false);
  assert.equal(f.node('.module-voice-next').textContent,'跟着做');
  assert.match(f.node('.module-voice-caption').textContent,/介绍结束/);
  f.node('.module-voice-next').onclick();await settle();f.audio.finish();
  assert.equal(f.node('.module-voice-play').textContent,'从头再听');
  assert.match(f.node('.module-voice-status').textContent,/已完成/);
  assert.equal(f.node('.module-voice-next').textContent,'结束引导，自己试试');
});

test('closing stops scene motion even when a context only supplies its pause cleanup',async t=>{
  const f=fixture(t);let stops=0;
  f.guide.setContext({key:'motion-cleanup',intro:clip('module-motion-cleanup'),onPause(){stops++;}});
  f.trigger.onclick();await settle();const before=stops;
  f.guide.close();
  assert.equal(stops,before+1);
  assert.equal(f.panel.hidden,true);
});
