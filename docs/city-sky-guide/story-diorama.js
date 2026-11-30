// Small, draggable 3D story stages. Every room, costume and landscape here is
// an original visual interpretation, not a reconstruction of a historical site.
// World-space meshes are projected and depth sorted; no bitmap scene is used.
const TAU = Math.PI * 2;
const cameraMemory = new WeakMap();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v); };
const add = (a, b) => a.map((v, i) => v + b[i]);
const colors = {
  stone: '#27364f', stoneLight: '#526381', floor: '#28364b', wood: '#705745',
  woodLight: '#aa8b61', blue: '#83a4c6', gold: '#d4b67b', paper: '#d9d3b5',
  skin: '#c3a588', purple: '#9a85b6', leaf: '#456d64', glow: '#d9e6f0',
};
const normalizeId = (value) => {
  const id = String(value ?? '').replace(/^moon-feelings-/, '');
  return id === 'wish' ? 'sushi' : id;
};
function rgb(hex) {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((start) => parseInt(value.slice(start, start + 2), 16));
}
function shade(hex, strength, alpha = 1) {
  const c = rgb(hex).map((v) => Math.round(clamp(v * strength, 0, 255)));
  return `rgba(${c.join(',')},${alpha})`;
}
function blendColor(a, b, amount) {
  const aa=rgb(a),bb=rgb(b);
  return '#'+aa.map((value,i)=>Math.round(mix(value,bb[i],amount)).toString(16).padStart(2,'0')).join('');
}
function polygon(model, points, color, { alpha = 1, emissive = false } = {}) {
  model.faces.push({ points, color, alpha, emissive });
}
function box(model, center, size, color = colors.wood, options) {
  const [x, y, z] = center, [w, h, d] = size.map((v) => v / 2);
  const p = [[x-w,y-h,z-d],[x+w,y-h,z-d],[x+w,y+h,z-d],[x-w,y+h,z-d],
    [x-w,y-h,z+d],[x+w,y-h,z+d],[x+w,y+h,z+d],[x-w,y+h,z+d]];
  for (const face of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]])
    polygon(model, face.map((i) => p[i]), color, options);
}
function cone(model, base, radius, height, color, topRadius = 0, sides = 8) {
  const a = [], b = [];
  for (let i = 0; i < sides; i++) {
    const t = i / sides * TAU;
    a.push([base[0] + Math.cos(t) * radius, base[1], base[2] + Math.sin(t) * radius]);
    b.push([base[0] + Math.cos(t) * topRadius, base[1] + height, base[2] + Math.sin(t) * topRadius]);
  }
  for (let i = 0; i < sides; i++) polygon(model, [a[i],a[(i+1)%sides],b[(i+1)%sides],b[i]], color);
  if (topRadius > 0) polygon(model, b, color);
}
function ellipsoid(model, center, radius, color, { emissive = false, sides = 10, rings = 6, alpha = 1 } = {}) {
  const point = (u, v) => [center[0] + radius[0] * Math.cos(v) * Math.cos(u),
    center[1] + radius[1] * Math.sin(v), center[2] + radius[2] * Math.cos(v) * Math.sin(u)];
  for (let y = 0; y < rings; y++) for (let x = 0; x < sides; x++) {
    const u = x / sides * TAU, u2 = (x + 1) / sides * TAU;
    const v = -Math.PI / 2 + y / rings * Math.PI, v2 = -Math.PI / 2 + (y + 1) / rings * Math.PI;
    polygon(model, [point(u,v),point(u2,v),point(u2,v2),point(u,v2)], color, { emissive, alpha });
  }
}
function rail(model, a, b, color = colors.woodLight, thickness = .045) {
  const direction = b.map((v, i) => v - a[i]), length = Math.hypot(...direction) || 1;
  const axis = direction.map((v) => v / length);
  const helper = Math.abs(axis[1]) > .9 ? [1,0,0] : [0,1,0];
  const u = [axis[1]*helper[2]-axis[2]*helper[1],axis[2]*helper[0]-axis[0]*helper[2],axis[0]*helper[1]-axis[1]*helper[0]];
  const ul = Math.hypot(...u) || 1;
  const unit = u.map((v) => v / ul * thickness);
  const normal = [axis[1]*unit[2]-axis[2]*unit[1],axis[2]*unit[0]-axis[0]*unit[2],axis[0]*unit[1]-axis[1]*unit[0]];
  const corners = (p) => [[1,1],[-1,1],[-1,-1],[1,-1]].map(([x,y]) => p.map((v,i) => v + x*unit[i]+y*normal[i]));
  const aa = corners(a), bb = corners(b);
  for (let i = 0; i < 4; i++) polygon(model, [aa[i],aa[(i+1)%4],bb[(i+1)%4],bb[i]], color);
}
function stage(model, center = [0,-.10,0], width = 4.8, depth = 2.8, color = colors.floor) {
  box(model, center, [width,.22,depth], color);
  const [x,y,z] = center;
  for (let i = 1; i < 9; i++) model.lines.push({ points: [[x-width/2+i*width/9,y+.116,z-depth/2],[x-width/2+i*width/9,y+.116,z+depth/2]], color:'#62728a', alpha:.18 });
}
function figure(model, position, { scale = 1, color = colors.blue, sitting = false, child = false, facing = 1, raised = false } = {}) {
  const p = (x,y,z) => add(position,[x*scale,y*scale,z*scale]);
  const torsoY = sitting ? .24 : .28, torsoH = sitting ? .40 : .64;
  cone(model,p(0,torsoY,0),child ? .17*scale : .22*scale,torsoH*scale,color,.12*scale,8);
  const headY = torsoY + torsoH + (raised ? .20 : .15);
  ellipsoid(model,p(0,headY,0),[.105*scale,.13*scale,.105*scale],colors.skin,{sides:8,rings:4});
  ellipsoid(model,p(-.018*facing,headY+.06,-.018),[.103*scale,.075*scale,.104*scale],'#262a39',{sides:8,rings:3});
  rail(model,p(-.12,.68,0),p(-.24,sitting ? .44 : .36,.045),color,.043*scale);
  rail(model,p(.12,.68,0),p(.24,sitting ? .44 : .36,.045),color,.043*scale);
  if (!sitting) {
    box(model,p(-.085,.14,.03),[.09*scale,.26*scale,.10*scale],'#293143');
    box(model,p(.085,.14,.03),[.09*scale,.26*scale,.10*scale],'#293143');
  } else {
    box(model,p(0,.19,.17),[.31*scale,.17*scale,.34*scale],color);
  }
  return p(0,headY,0);
}
function stool(model, position, color = colors.wood) {
  box(model,add(position,[0,.32,0]),[.52,.10,.43],color);
  for (const x of [-.17,.17]) for (const z of [-.13,.13]) box(model,add(position,[x,.15,z]),[.065,.30,.065],color);
}
function table(model, position, width = .9) {
  box(model,add(position,[0,.56,0]),[width,.11,.63],colors.woodLight);
  for (const x of [-width*.37,width*.37]) for (const z of [-.22,.22]) box(model,add(position,[x,.27,z]),[.07,.55,.07],colors.wood);
  box(model,add(position,[.05,.627,0]),[width*.53,.014,.35],colors.paper);
}
function moon(model, position = [1.4,2.4,-1.05], radius = .28, label = '月亮 · 文学意象') {
  ellipsoid(model,position,[radius,radius,radius],'#d4e0e8',{sides:12,rings:7,emissive:true});
  for (const [x,y,r] of [[-.25,.18,.18],[.28,-.16,.11],[-.04,-.4,.13]]) {
    ellipsoid(model,add(position,[radius*x,radius*y,radius*.92]),[radius*r,radius*r,radius*.02],'#a7b6c4',{sides:6,rings:3,emissive:true});
  }
  model.glows.push({ position, radius:radius*2.0, color:'#c3dcec',alpha:.24 });
  model.labels.push({ id:'moon',position:add(position,[0,radius+.15,0]),text:label,color:'#dce7ef',short:'月亮意象' });
  model.hotspots.push({ id:'moon',label:'看向月亮',position,radius:radius });
}
function windowFrame(model, center, width = 1.35, height = 1.55, wood = '#a0835c') {
  const [x,y,z] = center;
  box(model,[x-width/2,y,z],[.10,height,.10],wood);
  box(model,[x+width/2,y,z],[.10,height,.10],wood);
  box(model,[x,y-height/2,z],[width,.10,.14],wood);
  box(model,[x,y+height/2,z],[width,.10,.14],wood);
  box(model,[x,y,z],[.055,height,.075],wood);
  box(model,[x,y+.14,z],[width,.045,.075],wood);
}
function moonbeam(model, from = [.8,.035,-.66], light = 1) {
  const [x,y,z] = from;
  polygon(model,[[x-.34,y,z],[x+.34,y,z],[x+.85,y,z+1.9],[x-.55,y,z+1.9]],'#c4dbe9',{alpha:.12+.20*light,emissive:true});
}
function mountain(model, x, z, width, height, color = '#384b67') {
  const a=[x-width/2,0,z],b=[x+width/2,0,z],c=[x-width*.06,height,z-.16],d=[x-width*.1,0,z-.8];
  polygon(model,[a,b,c],color); polygon(model,[b,d,c],color); polygon(model,[d,a,c],color);
}
function tree(model, position, scale = 1, color = colors.leaf) {
  cone(model,position,.07*scale,.9*scale,colors.wood,.04*scale,6);
  ellipsoid(model,add(position,[0,1.00*scale,0]),[.36*scale,.49*scale,.30*scale],color,{sides:7,rings:5});
}
function bamboo(model, x, z, height = 2) {
  cone(model,[x,0,z],.047,height,'#507e6c',.038,6);
  for (let y = .35; y < height; y += .36) {
    cone(model,[x,y,z],.056,.025,'#729178',.056,6);
    const side = Math.sin(y*9+x)>0 ? 1 : -1;
    polygon(model,[[x,y,z],[x+side*.43,y+.18,z+.025],[x+side*.16,y+.04,z+.08]],'#568470');
    polygon(model,[[x,y,z],[x-side*.27,y+.25,z-.07],[x-side*.10,y+.04,z-.02]],'#6a8f7d');
  }
}
function label(model,id,text,position,color='#dbcbaa') {
  model.labels.push({id,text,position,color});
}
function hotspot(model,id,labelText,position,radius=.25) {
  model.hotspots.push({id,label:labelText,position,radius});
}

// A single pose clock drives the light, articulated figure and camera. The host
// can supply sentence-timed beats; legacy callers still use the original range.
function libaiChoreography(progress, options = {}) {
  const beats = ['moonlight','look-up','look-down','home'];
  let beat = options.choreography?.beat, t = options.choreography?.beatProgress;
  if (!beats.includes(beat)) {
    const starts = [0,.22,.27,.77,1];
    const i = progress < .22 ? 0 : progress < .27 ? 1 : progress < .77 ? 2 : 3;
    beat = beats[i]; t = (progress - starts[i]) / (starts[i+1] - starts[i]);
  }
  t = clamp(Number(t) || 0, 0, 1);
  if (options.view === 'near') { beat = 'look-up'; t = 1; }
  if (options.view === 'other') { beat = 'look-down'; t = 1; }
  const ease = options.reducedMotion ? 1 : smooth(t);
  let headAngle = -7, bodyLean = 6;
  if (beat === 'look-up') { headAngle = mix(-7,34,ease); bodyLean = mix(6,-4,ease); }
  else if (beat === 'look-down') { headAngle = mix(34,-33,ease); bodyLean = mix(-4,20,ease); }
  else if (beat === 'home') { headAngle = mix(-33,-15,ease); bodyLean = mix(20,12,ease); }
  const moonlight = beat === 'moonlight' ? (options.reducedMotion ? 1 : smooth((t-.025)/.85)) : 1;
  return {beat,beatProgress:t,ease,headAngle,bodyLean,moonlight,
    beamLength:mix(.04,2.16,moonlight),dustPhase:options.reducedMotion ? 0 : progress};
}

function addTransformed(model, build, transform) {
  const part = {faces:[],lines:[],labels:[],glows:[],hotspots:[]};
  build(part);
  model.faces.push(...part.faces.map((face) => ({...face,points:face.points.map(transform)})));
  model.lines.push(...part.lines.map((line) => ({...line,points:line.points.map(transform)})));
}

function poetFigure(model, position, pose) {
  const size = .98, rad = Math.PI/180;
  const forward = [.58,0,-.815], right = [.815,0,.58];
  const worldPoint = ([x,y,z]) => add(position,[size*(right[0]*x+forward[0]*z),size*y,size*(right[2]*x+forward[2]*z)]);
  const bodyAngle = pose.bodyLean*rad, ch = Math.cos(bodyAngle), sh = Math.sin(bodyAngle);
  const bodyPoint = ([x,y,z]) => [x,.22+(y-.22)*ch-z*sh,(y-.22)*sh+z*ch];
  const bodyWorld = (p) => worldPoint(bodyPoint(p));
  addTransformed(model,(part) => {
    cone(part,[0,.22,0],.255,.54,'#536683',.145,12);
    box(part,[0,.18,.18],[.38,.17,.41],'#4e607b');
    // A small pale collar catches the same cold light as the window edge.
    rail(part,[-.09,.74,.065],[0,.60,.115],'#a7b8c9',.018);
    rail(part,[.09,.74,.065],[0,.60,.115],'#a7b8c9',.018);
  },bodyWorld);
  const neck = bodyPoint([0,.78,0]);
  const headAngle = -pose.headAngle*rad, c = Math.cos(headAngle), s = Math.sin(headAngle);
  const headPoint = ([x,y,z]) => worldPoint(add(neck,[x,y*c-z*s,y*s+z*c]));
  addTransformed(model,(part) => {
    ellipsoid(part,[0,.12,0],[.125,.157,.127],'#b6a99b',{sides:12,rings:7});
    ellipsoid(part,[0,.208,-.018],[.126,.091,.125],'#263247',{sides:12,rings:5});
    ellipsoid(part,[0,.273,-.05],[.052,.048,.05],'#263247',{sides:9,rings:4});
    // Nose and chin give the head a readable profile as it turns up and down.
    ellipsoid(part,[0,.105,.132],[.027,.037,.045],'#c0b2a2',{sides:7,rings:4});
    ellipsoid(part,[0,.019,.063],[.073,.046,.060],'#aa9e93',{sides:8,rings:4});
    part.lines.push({points:[[-.071,.142,.103],[-.032,.147,.128]],color:'#546176',alpha:.8});
  },headPoint);
  const armForward = pose.bodyLean > 8 ? .29 : .22;
  for (const side of [-1,1]) {
    rail(model,bodyWorld([side*.15,.66,.02]),bodyWorld([side*.25,.44,armForward*.55]),'#526481',.054);
    rail(model,bodyWorld([side*.25,.44,armForward*.55]),worldPoint([side*.18,.28,armForward]),'#697a93',.046);
    ellipsoid(model,worldPoint([side*.18,.28,armForward]),[.047,.034,.047],'#b5a798',{sides:7,rings:4});
  }
  for(const side of [-1,1]) box(model,worldPoint([side*.12,.08,.31]),[.13,.15,.23],'#27364b');
  const head = headPoint([0,.13,.02]);
  const eye = headPoint([0,.14,.14]);
  const direction = [forward[0]*Math.cos(pose.headAngle*rad),Math.sin(pose.headAngle*rad),forward[2]*Math.cos(pose.headAngle*rad)];
  if (pose.beat !== 'moonlight') model.lines.push({points:[eye,add(eye,direction.map((v)=>v*.42))],color:'#bbcddf',alpha:.18,dashed:true});
  hotspot(model,'person','看人物的抬头与低头',head,.23);
  return head;
}

function poeticMoonlight(model, pose) {
  const amount = pose.moonlight;
  if (amount < .002) return;
  const startZ = -.80, length = pose.beamLength, centerX = .51;
  // Thin overlapping strips soften the edge. Their front advances continuously
  // away from the real opening in the scene rather than appearing at random.
  for (let i=0;i<16;i++) {
    const a=i/16,b=(i+1)/16,za=startZ+length*a,zb=startZ+length*b;
    const wa=mix(.28,.80,a),wb=mix(.28,.80,b),alpha=amount*(.16+.14*Math.sin(a*Math.PI));
    for (const [spread,weight] of [[1.10,.19],[1.045,.27],[1,.62]]) {
      polygon(model,[[centerX-wa*spread,.028,za],[centerX+wa*spread,.028,za],
        [centerX+wb*spread,.028,zb],[centerX-wb*spread,.028,zb]],'#c4d9e5',{alpha:alpha*weight,emissive:true});
    }
  }
  // The window lattice interrupts the pool of light on the floor.
  if (amount>.15) {
    polygon(model,[[.478,.032,startZ],[.548,.032,startZ],[.595,.032,startZ+length],[.495,.032,startZ+length]],'#17263b',{alpha:amount*.65,emissive:true});
    const crossZ=startZ+length*.54,w=mix(.28,.8,.54);
    polygon(model,[[centerX-w,.033,crossZ],[centerX+w,.033,crossZ],
      [centerX+w+.025,.033,crossZ+.055],[centerX-w-.025,.033,crossZ+.055]],'#17263b',{alpha:amount*.56,emissive:true});
  }
  // Barely visible suspended planes suggest moonlit air, not magical rays.
  const frontZ=startZ+length;
  for(const side of [-1,1]) polygon(model,[[centerX+side*.63,1.81,-.91],
    [centerX+side*.26,.48,-.91],[centerX+side*.80,.036,frontZ]],'#b5ccdf',{alpha:amount*.025,emissive:true});
  polygon(model,[[centerX-.63,1.81,-.91],[centerX+.63,1.81,-.91],
    [centerX+.80,.036,frontZ],[centerX-.80,.036,frontZ]],'#d1e0e9',{alpha:amount*.018,emissive:true});
  model.glows.push({position:[.5,.13,startZ+length*.60],radius:1.1,color:'#96b5d0',alpha:.09*amount});
  model.dust=[];
  for(let i=0;i<22;i++) {
    const phase=((i*.61803398875)%1),z=startZ+length*phase;
    model.dust.push({position:[centerX+Math.sin(i*2.39)*(.20+phase*.25),
      .09+((Math.sin(i*1.71)*.5+.5)*.92)+Math.sin(pose.dustPhase*2.7+i)*.016,z],
      alpha:amount*(.06+(i%4)*.035),radius:i%5===0?1.05:.65});
  }
}

function makeModel(id, progress, options) {
  const model={faces:[],lines:[],labels:[],glows:[],hotspots:[],title:'故事情景',description:'原创文学场景，不是历史现场复原'};
  const light = clamp(Number.isFinite(options.interaction?.light) ? options.interaction.light : 1,0,1);
  if (id === 'libai') {
    const pose=libaiChoreography(progress,options);model.choreography=pose;
    model.title='月光落地，抬头与低头';
    model.description=pose.beat==='moonlight'?'月光从窗边缓缓落到地面，窗影与人物均为原创文学演绎。'
      :pose.beat==='look-up'?'人物循着月光抬头，镜头一起望向窗外的明月。'
      :pose.beat==='look-down'?'人物慢慢低头，视线落回月光，也把思绪留给故乡。'
      :'从诗意的房间退回片刻安静，把余下的挂念留给你。';
    stage(model,[0,-.12,.08],4.25,3.08,'#1d2b40');
    box(model,[-1.29,.94,-1.01],[1.66,1.90,.12],'#27384f');
    box(model,[1.67,.94,-1.01],[.74,1.90,.12],'#25364d');
    box(model,[.48,.17,-1.01],[1.62,.32,.12],'#293c54');
    box(model,[.48,2.06,-1.01],[1.72,.18,.14],'#293c54');
    // An open side wall makes the room legible as a small 3D stage.
    box(model,[-2.06,.47,-.28],[.12,.94,1.54],'#203047');
    box(model,[-1.28,.085,-.91],[1.70,.07,.065],'#61728b');
    windowFrame(model,[.48,1.17,-.92],1.50,1.65,'#6d7c8f');
    box(model,[.48,.36,-.855],[1.67,.06,.24],'#8b9bb0');
    moon(model,[.79,1.74,-1.85],.215,'窗外明月 · 诗中意象');
    poeticMoonlight(model,pose);
    // The desk and garment are illustrative, without architectural or costume
    // claims about the actual poem's place, date or author portrait.
    box(model,[-1.18,.56,.24],[.79,.085,.64],'#586270');
    for(const x of [-1.46,-.90])for(const z of [.02,.47])box(model,[x,.26,z],[.065,.53,.065],'#354357');
    box(model,[-1.18,.61,.24],[.40,.012,.36],'#aab5bd');
    stool(model,[-.64,0,.63],'#4c586a');
    const head=poetFigure(model,[-.64,.30,.63],pose);
    if(pose.moonlight>.12)label(model,'floor','月光落在身边',[.67,.10,.98],'#c2d5e3');
    if(pose.beat!=='moonlight')label(model,'person',pose.beat==='look-up'?'抬头 · 望明月':pose.beat==='look-down'?'低头 · 思故乡':'人物剪影 · 原创演绎',add(head,[0,.25,0]),'#c8d4e0');
    hotspot(model,'window','抬头看月',[.55,1.25,-.7],.42);
    hotspot(model,'floor','低头看月光',[.65,.04,.8],.46);
  } else if (id === 'dufu') {
    model.title='把目光转向远方家人'; model.description='两个舞台对应诗中两地；家人望月是杜甫的想象，场景距离不按地理比例。';
    stage(model,[-1.36,-.11,0],2.4,2.35,'#263a52');
    stage(model,[1.36,-.11,0],2.4,2.35,'#37364d');
    table(model,[-1.70,0,-.24],.67);
    figure(model,[-1.13,0,.12],{color:'#7c8fae',raised:true});
    windowFrame(model,[-1.38,1.18,-.95],1.32,1.25);
    figure(model,[1.38,0,-.08],{color:'#a48ca7',raised:true});
    figure(model,[.89,0,.35],{color:'#9ca7be',scale:.58,child:true});
    figure(model,[1.85,0,.41],{color:'#bdad8c',scale:.48,child:true});
    moon(model,[.05,2.38,-1.08],.25,'诗中两地 · 一轮月亮');
    model.lines.push({points:[[-1.1,.10,.85],[-.5,.23,1.0],[.4,.23,1.0],[1.35,.10,.85]],color:'#c7accd',alpha:.6,dashed:true});
    label(model,'author','长安 · 作者',[ -1.40,1.80,.05],'#b3cce2');
    label(model,'family','鄜州 · 妻儿（诗中想象）',[1.42,1.80,.05],'#d4b9d3');
    hotspot(model,'author','从作者看家人',[-1.3,.85,.1],.42);
    hotspot(model,'family','从家人一侧看',[1.35,.85,.1],.45);
  } else if (id === 'sushi') {
    model.title='庭院里的一席挂念'; model.description='庭院、空座与桌案是原创场景化表达；不复原苏轼的宴席或弟弟所在。';
    stage(model,[0,-.11,0],4.65,2.85);
    box(model,[0,.19,-1.13],[4.5,.40,.13],'#38475c');
    for (const x of [-1.9,1.9]) box(model,[x,.82,-1.08],[.13,1.62,.13],colors.woodLight);
    rail(model,[-1.98,1.65,-1.08],[1.98,1.65,-1.08],colors.woodLight,.055);
    table(model,[0,0,.15],1.05);
    stool(model,[-.88,0,.40]); stool(model,[.91,0,.40]);
    figure(model,[-.88,.30,.40],{color:'#77839d',sitting:true,scale:.83});
    cone(model,[.21,.63,.18],.07,.12,'#d2c09c',.08,8);
    moon(model,[1.13,2.43,-1.20],.26,'明月 · 原作意象');
    label(model,'seat','空座 · 原创的挂念象征',[1.04,.83,.52],'#d0b9d9');
    hotspot(model,'seat','看看留给挂念的空座',[.94,.45,.45],.36);
    hotspot(model,'person','从庭院望月',[-.90,.90,.40],.36);
  } else if (id === 'nakamaro') {
    model.title='远行者与记忆里的山'; model.description='远行者与山影是和歌的原创意象；不指定作歌地点或重建奈良实景。';
    stage(model,[0,-.10,.25],4.45,2.50,'#2c3c50');
    for (const x of [-1.9,-1.1,-.3,.5,1.3,2.0]) box(model,[x,.40,-.50],[.055,.80,.065],colors.woodLight);
    rail(model,[-2.0,.71,-.50],[2.05,.71,-.50],colors.woodLight,.045);
    figure(model,[-1.02,0,.30],{color:'#7e8da9',raised:true});
    mountain(model,.82,-1.60,1.9,.96,'#3d5375'); mountain(model,1.65,-2.01,1.7,.75,'#30435f');
    moon(model,[.80,2.40,-1.69],.26,'歌中的月亮 · 故乡记忆');
    label(model,'home','三笠山 · 诗中故乡意象',[1.02,1.23,-1.45],'#a9c5dd');
    label(model,'person','远行的人 · 原创意象',[-1.14,1.40,.39]);
    hotspot(model,'person','看看远行者',[-1.02,.86,.32],.34);
    hotspot(model,'home','望向记忆中的故乡',[1.1,.64,-1.30],.4);
  } else if (id === 'stevenson') {
    model.title='月光下的小镇与晚安'; model.description='房屋、树鸟与小床对应诗中夜晚意象；晚安的生活联想是原创。';
    stage(model,[0,-.10,0],5.25,2.80,'#29384d');
    polygon(model,[[-2.6,.025,.7],[2.6,.025,.7],[2.6,.025,1.16],[-2.6,.025,1.16]],'#596578');
    const x=-1.30;
    const warmth=Math.pow(light,.82);
    box(model,[x,.55,-.92],[1.48,1.10,.10],blendColor('#27354a','#a28a5b',warmth));
    box(model,[x-.70,.55,-.40],[.10,1.10,1.05],'#536477');
    box(model,[x+.70,.55,-.40],[.10,1.10,1.05],'#536477');
    box(model,[x,.08,-.40],[1.48,.14,1.05],blendColor('#29364b','#a18459',warmth));
    polygon(model,[[x-.86,1.07,-1.0],[x+.86,1.07,-1.0],[x,1.65,-1.0]],'#79695f');
    polygon(model,[[x-.86,1.07,-1.0],[x,1.65,-1.0],[x,1.65,.22],[x-.86,1.07,.22]],'#6f5e57');
    polygon(model,[[x,1.65,-1.0],[x+.86,1.07,-1.0],[x+.86,1.07,.22],[x,1.65,.22]],'#927760');
    // An open front makes the bed readable from outside the house.
    box(model,[x,.70,.145],[1.1,.69,.025],'#efc77f',{emissive:true,alpha:.02+.34*Math.pow(light,1.3)});
    windowFrame(model,[x,.71,.18],1.12,.72);
    ellipsoid(model,[x-.34,.93,-.83],[.16,.16,.025],blendColor('#56647b','#e4cda0',warmth),{sides:10,rings:4,emissive:true});
    rail(model,[x-.34,.93,-.79],[x-.34,1.04,-.79],'#5d594d',.009);
    rail(model,[x-.34,.93,-.79],[x-.26,.90,-.79],'#5d594d',.009);
    box(model,[x,.27,-.14],[.83,.24,.62],blendColor('#42516c','#bda6a0',warmth));
    box(model,[x-.27,.44,-.18],[.23,.10,.26],blendColor('#77879e','#eee2c4',warmth));
    ellipsoid(model,[x-.23,.50,-.16],[.09,.085,.09],blendColor('#71778b',colors.skin,warmth),{sides:7,rings:4});
    polygon(model,[[x-.45,.037,.22],[x+.45,.037,.22],[x+.72,.037,1.22],[x-.72,.037,1.22]],'#f0c276',
      {emissive:true,alpha:.38*Math.pow(light,1.4)});
    model.glows.push({position:[x,.75,.35],radius:.95,color:'#f1c684',alpha:.025+.30*Math.pow(light,1.5)});
    tree(model,[.42,0,-.45],1.05,'#435f68');
    ellipsoid(model,[.50,1.11,-.21],[.09,.062,.055],'#b1bcc9',{sides:7,rings:4});
    box(model,[1.78,.03,-.36],[1.05,.05,1.6],'#1b4b63',{emissive:true});
    for(const z of [-.83,-.28,.27]) box(model,[1.72,.10,z],[1.20,.10,.20],'#837260');
    for(const xx of [1.26,2.18]) box(model,[xx,.24,.27],[.07,.48,.07],colors.woodLight);
    for(const xx of [-.05,.16,.36]) cone(model,[xx,.03,.4],.05,.20,'#7e9d83',0,5);
    moon(model,[1.36,2.41,-1.06],.24,'月亮 · 西方诗歌意象');
    label(model,'window','窗里的晚安',[x,1.89,.15],'#e6c58f');
    label(model,'town','小镇、树鸟、港口 · 诗意场景',[.90,.49,.78],'#b4c9db');
    hotspot(model,'window','看看窗里的小床',[x,.63,.32],.4);
    hotspot(model,'light','试着调暗窗灯',[x,.94,.24],.24);
  } else if (id === 'shelley') {
    model.title='给独处留一条慢慢走的路'; model.description='路上人物是原创生活意象，不是雪莱本人；月亮的独行是诗中拟人。';
    stage(model,[0,-.11,0],4.8,3.1,'#25364b');
    const path = Array.from({length:17},(_,i)=>{const t=i/16;return [-1.48+t*2.92,.025,1.26-t*2.64];});
    for(let i=0;i<path.length-1;i++) polygon(model,[add(path[i],[-.29,0,0]),add(path[i],[.29,0,0]),add(path[i+1],[.29,0,0]),add(path[i+1],[-.29,0,0])],'#637387');
    const walk=clamp(Number.isFinite(options.interaction?.walk)?options.interaction.walk:progress*.70,0,1);
    const p=[-1.48+walk*2.92,0,1.26-walk*2.64];
    figure(model,p,{color:'#9b92ac',scale:.88});
    tree(model,[-1.82,0,-.55],.95,'#344c60'); tree(model,[1.76,0,.56],.75,'#3c5066');
    moon(model,[1.02,2.42,-1.23],.25,'独行的月 · 诗中拟人');
    label(model,'person','行路的人 · 原创生活意象',add(p,[0,1.37,0]),'#d3bdd6');
    hotspot(model,'person','陪行路的人停一会',add(p,[0,.76,0]),.33);
    hotspot(model,'path','沿着路慢慢走',[.05,.05,.02],.45);
  } else if (id === 'selene') {
    model.title='月神与长眠者的神话舞台'; model.description='人物剪影、山坡和关系光线是神话意象，不是真实人物、轨道或生命机制。';
    stage(model,[0,-.12,0],4.65,2.85,'#30344e');
    mountain(model,-.95,-.42,2.65,.55,'#42475c');
    ellipsoid(model,[-.82,.29,.43],[.88,.20,.35],'#676479',{sides:9,rings:5});
    ellipsoid(model,[-1.36,.56,.52],[.13,.14,.13],colors.skin,{sides:8,rings:4});
    ellipsoid(model,[-.84,.47,.54],[.46,.14,.19],'#a38ba8',{sides:9,rings:5});
    box(model,[-.24,.42,.53],[.55,.13,.16],'#8b8098');
    // A stylised figure under a lunar halo represents personification; it is
    // stationary and never enacts the unsupported "nightly visit" variant.
    figure(model,[1.20,.57,-.46],{color:'#b8c4dd',scale:.75,raised:true});
    moon(model,[1.20,2.28,-.50],.31,'塞勒涅 · 月亮人格化');
    model.lines.push({points:[[-1.18,.75,.50],[-.46,1.03,.42],[.42,1.15,.10],[1.1,1.43,-.3]],color:'#d0b4df',alpha:.55,dashed:true});
    label(model,'person','恩底弥翁 · 长眠者',[-.90,.92,.71],'#d9bfdc');
    label(model,'relation','神话关系 · 非真实轨道',[.04,1.47,.34],'#b9accf');
    hotspot(model,'person','看看神话中的长眠者',[-.96,.54,.5],.42);
  } else if (id === 'kaguya') {
    model.title='竹林中的相遇与告别'; model.description='竹林、人物和光路是《竹取物语》的原创舞台演绎，非真实天文事件。';
    stage(model,[0,-.11,0],4.95,2.85,'#283e43');
    for(const [x,z,h]of[[-2.05,-.65,2.2],[-1.66,-1.0,1.9],[-.63,-1.02,2.35],[.24,-1.10,1.8],[1.65,-.9,2.0],[2.1,-.55,1.9]]) bamboo(model,x,z,h);
    figure(model,[-1.13,0,.50],{color:'#92917f',scale:.85});
    figure(model,[-.59,0,.72],{color:'#9b8c9a',scale:.77});
    const leaving=smooth((progress-.37)/.40)*.58;
    figure(model,[.72,leaving,.13],{color:'#c5bfda',scale:.84});
    model.glows.push({position:[.73,.42+leaving,.15],radius:.53,color:'#dccce8',alpha:.15+leaving*.2});
    if(progress>=.37) model.lines.push({points:[[.78,.85,.08],[1.07,1.31,-.28],[1.32,1.81,-.66]],color:'#d4c8e3',alpha:.52,dashed:true});
    moon(model,[1.28,2.52,-1.0],.26,'归月 · 物语中的远方');
    label(model,'family','老人夫妇 · 故事中的养育者',[-1.0,1.31,.75],'#d7c7af');
    label(model,'person','辉夜姬 · 物语人物',[.74,1.27+leaving,.16],'#d8cee7');
    hotspot(model,'family','从留在人间的一侧看',[-.9,.68,.62],.4);
    hotspot(model,'bamboo','看看相遇的竹林',[-1.68,1.1,-.78],.32);
  } else return null;
  return model;
}

function cameraFor(id, progress, {focus,view,interaction,choreography,reducedMotion}, compact) {
  const zoom = compact ? .95 : 1.0;
  let pose={yaw:-.27,pitch:.22,zoom,target:[0,.83,0],centerY:.63};
  const automaticView=view==='auto'||!view;
  const chosen=automaticView?'auto':view;
  if(id==='libai') {
    const state=libaiChoreography(progress,{view,choreography,reducedMotion});
    const wide={yaw:-.26,pitch:.21,zoom:zoom*.97,target:[-.08,.85,-.03],centerY:.64};
    const upward={yaw:-.08,pitch:.10,zoom:zoom*1.09,target:[.30,1.12,-.39],centerY:.64};
    const downward={yaw:-.33,pitch:.42,zoom:zoom*1.055,target:[-.04,.53,.22],centerY:.64};
    const home={yaw:-.27,pitch:.25,zoom:zoom*.92,target:[-.03,.81,.03],centerY:.64};
    let from=wide,to=wide,amount=state.ease;
    if(state.beat==='look-up'){from=wide;to=upward;}
    else if(state.beat==='look-down'){from=upward;to=downward;}
    else if(state.beat==='home'){from=downward;to=home;}
    else {amount=state.moonlight;from={...wide,zoom:wide.zoom*.97,target:[-.12,.91,-.10]};}
    pose={yaw:mix(from.yaw,to.yaw,amount),pitch:mix(from.pitch,to.pitch,amount),
      zoom:mix(from.zoom,to.zoom,amount),target:to.target.map((v,i)=>mix(from.target[i],v,amount)),centerY:.64};
  } else if(id==='dufu') {
    const perspective=interaction?.perspective;
    const author=chosen==='near'||(chosen==='auto'&&(perspective==='author'||!perspective&&progress<.05));
    const family=chosen==='other'||(chosen==='auto'&&(perspective==='family'||!perspective&&progress>=.05&&progress<.5));
    pose.zoom=zoom*.88;
    if(author) pose={...pose,yaw:-.11,zoom:zoom*1.16,target:[-1.18,.85,0]};
    else if(family) pose={...pose,yaw:.14,zoom:zoom*1.16,target:[1.22,.85,.05]};
  } else if(id==='sushi') {
    if(chosen==='near') pose={...pose,yaw:.14,pitch:.31,zoom:zoom*1.16,target:[.66,.49,.24]};
    else pose={...pose,yaw:-.26+Math.min(progress,.8)*.22,zoom:zoom*.94};
  } else if(id==='nakamaro') {
    if(chosen==='near') pose={...pose,zoom:zoom*1.14,target:[-.90,.83,.21]};
    else if(automaticView&&focus==='moon') pose={...pose,yaw:.04,pitch:.14,zoom:zoom*1.06,target:[.65,1.24,-.64]};
    else if(chosen==='far') pose={...pose,yaw:.09,zoom:zoom*.91,target:[.49,.90,-.54]};
  } else if(id==='stevenson') {
    pose.zoom=zoom*.88;
    if(chosen==='near'||(progress>.43&&automaticView)) pose={...pose,yaw:-.04,pitch:.13,zoom:zoom*1.07,target:[-1.02,.79,.09]};
    else if(automaticView&&focus==='moon') pose={...pose,yaw:-.12,pitch:.12,zoom:zoom*.94,target:[.25,1.09,-.24]};
  } else if(id==='shelley') {
    pose={...pose,yaw:-.15,pitch:.26,zoom:zoom*.94};
    if(chosen==='near') pose={...pose,yaw:-.30,zoom:zoom*1.11,target:[-.50,.89,.32]};
    else if(automaticView&&focus==='moon') pose={...pose,yaw:-.05,pitch:.12,zoom:zoom*1.12,target:[.79,1.36,-.65]};
  } else if(id==='selene') {
    if(chosen==='near'||automaticView&&focus==='moon') pose={...pose,yaw:-.1,pitch:.17,zoom:zoom*1.12,target:[.89,1.17,-.22]};
    else if(chosen==='other') pose={...pose,yaw:.12,pitch:.32,zoom:zoom*1.14,target:[-.91,.57,.41]};
  } else if(id==='kaguya') {
    pose.zoom=zoom*.91;
    if(chosen==='near') pose={...pose,yaw:-.10,zoom:zoom*1.08,target:[-.78,.87,.30]};
    else if(chosen==='far'||automaticView&&focus==='moon') pose={...pose,yaw:.1,zoom:zoom*.86,target:[.17,1.07,-.19]};
  }
  return pose;
}

function createProjection(width,height,camera) {
  const ca=Math.cos(camera.yaw),sa=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
  const target=camera.target??[0,.83,0];
  const focal=Math.min(width*1.28,height*1.9)*camera.zoom;
  return (point) => {
    const [x,y,z]=point.map((v,i)=>v-target[i]);
    const u=x*ca+z*sa, longitudinal=z*ca-x*sa;
    const v=y*cp-longitudinal*sp, depth=y*sp+longitudinal*cp;
    const size=focal/Math.max(1.7,6.6-depth);
    return {x:width/2+u*size,y:height*(camera.centerY??.63)-v*size,depth,size};
  };
}
function drawBackground(ctx,width,height,id) {
  const gradient=ctx.createLinearGradient(0,0,0,height);
  gradient.addColorStop(0,id==='selene'?'#101226':'#0b1529');
  gradient.addColorStop(1,id==='kaguya'?'#193335':'#1a2940');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  for(let i=0;i<45;i++) {
    const x=((Math.sin(i*13.37+8)*43758.55)%1+1)%1*width;
    const y=74+(((Math.sin(i*7.91+1)*18375.37)%1+1)%1)*(height*.56-74);
    ctx.fillStyle=`rgba(196,217,237,${.12+(i%5)*.055})`;
    ctx.beginPath();ctx.arc(x,y,i%7===0?1.3:.65,0,TAU);ctx.fill();
  }
}
function strokeLabel(ctx,text,x,y,color,size=11,align='center') {
  ctx.font=`500 ${size}px "Microsoft YaHei",sans-serif`;
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.strokeStyle='#101a2b';ctx.lineWidth=3.5;ctx.strokeText(text,x,y);
  ctx.fillStyle=color;ctx.fillText(text,x,y);
}

export function supportsStoryDiorama(id) {
  return ['libai','dufu','sushi','nakamaro','stevenson','shelley','selene','kaguya'].includes(normalizeId(id));
}

export function renderStoryDiorama(canvas, options = {}) {
  const id=normalizeId(options.id),progress=clamp(Number(options.progress)||0,0,1);
  const model=makeModel(id,progress,options);
  if(!model) return null;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height) return {sceneId:id,title:model.title,description:model.description,labels:[],hitRegions:[],camera:options.camera};
  const dpr=Math.min(2,typeof window!=='undefined'?window.devicePixelRatio||1:1);
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)) {
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  }
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);drawBackground(ctx,width,height,id);
  const automatic=cameraFor(id,progress,{...options,view:options.view??'auto'},width<500);
  let camera=options.manual ? {...automatic,...options.camera,target:options.camera?.target??automatic.target} : automatic;
  const previous=cameraMemory.get(canvas),view=options.view??'auto';
  const delta=previous ? progress-previous.progress : 0;
  // Ease only ordinary forward narration. An explicit new view, a drag, a
  // seek or a new story should reach the requested pose immediately.
  if(!options.manual&&!options.reducedMotion&&view==='auto'&&previous?.id===id&&
    previous.view==='auto'&&!previous.manual&&delta>0&&delta<=.075) {
    const a=previous.camera,amount=.25;
    const yawDelta=Math.atan2(Math.sin(camera.yaw-a.yaw),Math.cos(camera.yaw-a.yaw));
    camera={...camera,yaw:a.yaw+yawDelta*amount,pitch:mix(a.pitch,camera.pitch,amount),
      zoom:mix(a.zoom,camera.zoom,amount),centerY:mix(a.centerY??.63,camera.centerY??.63,amount),
      target:camera.target.map((value,i)=>mix(a.target[i],value,amount))};
  }
  camera.yaw=Number.isFinite(camera.yaw)?camera.yaw:automatic.yaw;
  camera.pitch=clamp(Number.isFinite(camera.pitch)?camera.pitch:automatic.pitch,-.55,1.05);
  camera.zoom=clamp(Number.isFinite(camera.zoom)?camera.zoom:automatic.zoom,.48,1.75);
  cameraMemory.set(canvas,{id,progress,view,manual:!!options.manual,camera:{...camera,target:[...camera.target]}});
  const project=createProjection(width,height,camera);
  // Soft world-space glow sits behind the meshes. It is an artistic lighting
  // treatment; no lunar phase or current sky position is inferred from it.
  for(const glow of model.glows) {
    const p=project(glow.position),r=p.size*glow.radius;
    const gradient=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,Math.max(1,r));
    gradient.addColorStop(0,shade(glow.color,1,glow.alpha));gradient.addColorStop(1,shade(glow.color,1,0));
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fill();
  }
  const faces=model.faces.map((face)=>{
    const points=face.points.map(project);
    const a=face.points[0],b=face.points[1],c=face.points[2];
    const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
    const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const length=Math.hypot(...normal)||1;
    const illumination=Math.abs((normal[0]*-.35+normal[1]*.78+normal[2]*.51)/length);
    return {...face,points,depth:points.reduce((s,p)=>s+p.depth,0)/points.length,brightness:face.emissive?1:.43+.57*illumination};
  }).sort((a,b)=>a.depth-b.depth);
  for(const face of faces) {
    ctx.beginPath();face.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
    ctx.fillStyle=shade(face.color,face.brightness,face.alpha);ctx.fill();
    if(face.alpha>=.9) {ctx.strokeStyle=shade(face.color,face.brightness*.95,.42);ctx.lineWidth=.45;ctx.stroke();}
  }
  for(const line of model.lines) {
    ctx.beginPath();line.points.map(project).forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    ctx.strokeStyle=shade(line.color,1,line.alpha??.6);ctx.lineWidth=1.2;
    ctx.setLineDash(line.dashed?[4,5]:[]);ctx.stroke();ctx.setLineDash([]);
  }
  if(id==='libai') {
    for(const dust of model.dust??[]) {
      const p=project(dust.position);
      ctx.fillStyle=`rgba(204,223,237,${dust.alpha})`;ctx.beginPath();ctx.arc(p.x,p.y,dust.radius,0,TAU);ctx.fill();
    }
    const veil=ctx.createRadialGradient(width*.52,height*.55,width*.08,width*.52,height*.55,width*.72);
    veil.addColorStop(0,'rgba(7,14,27,0)');veil.addColorStop(.75,'rgba(7,14,27,.055)');veil.addColorStop(1,'rgba(5,11,22,.34)');
    ctx.fillStyle=veil;ctx.fillRect(0,0,width,height);
  }
  const labels=[],occupied=[];
  // Place labels in two bands above the stage and one along its foot. Keeping
  // them out of the top 65px leaves the host's factual classification visible.
  for(const item of model.labels) {
    const p=project(item.position),size=width<500?10:11;
    ctx.font=`500 ${size}px "Microsoft YaHei",sans-serif`;
    let text=item.text,maxWidth=width*.66;
    if(ctx.measureText(text).width>maxWidth&&item.short)text=item.short;
    let x=clamp(p.x,ctx.measureText(text).width/2+12,width-ctx.measureText(text).width/2-12);
    let y=clamp(p.y-12,82,height-20);
    for(const used of occupied) if(Math.abs(used.y-y)<18&&Math.abs(used.x-x)<(used.width+ctx.measureText(text).width)/2+8)y=clamp(used.y+19,82,height-19);
    occupied.push({x,y,width:ctx.measureText(text).width});
    strokeLabel(ctx,text,x,y,item.color,size);
    labels.push({id:item.id,text,x,y});
  }
  const hitRegions=model.hotspots.map((item)=>{
    const p=project(item.position);
    return {id:item.id,label:item.label,x:p.x,y:p.y,radius:clamp(p.size*item.radius,18,52)};
  });
  // A restrained ring makes the touch targets discoverable without hiding the
  // props. The host can use the same returned bounds for pointer hit testing.
  for(const spot of hitRegions) {
    if(spot.x<0||spot.x>width||spot.y<70||spot.y>height-12)continue;
    ctx.strokeStyle='rgba(224,202,159,.43)';ctx.lineWidth=.8;ctx.setLineDash([2,4]);
    ctx.beginPath();ctx.arc(spot.x,spot.y,Math.min(spot.radius,18),0,TAU);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#e0ca9f';ctx.beginPath();ctx.arc(spot.x+12,spot.y-12,2.2,0,TAU);ctx.fill();
  }
  canvas.dataset.diorama=id;canvas.dataset.dioramaView=options.view??'auto';
  canvas.dataset.dioramaCamera=[camera.yaw,camera.pitch,camera.zoom].map((v)=>v.toFixed(3)).join(',');
  canvas.dataset.dioramaFaces=String(model.faces.length);
  if(id==='libai') {
    canvas.dataset.libaiBeat=model.choreography.beat;
    canvas.dataset.libaiBeatProgress=model.choreography.beatProgress.toFixed(3);
    canvas.dataset.libaiHeadAngle=model.choreography.headAngle.toFixed(1);
    canvas.dataset.libaiBodyLean=model.choreography.bodyLean.toFixed(1);
    canvas.dataset.libaiMoonlight=model.choreography.moonlight.toFixed(3);
  } else {
    for(const key of ['libaiBeat','libaiBeatProgress','libaiHeadAngle','libaiBodyLean','libaiMoonlight'])delete canvas.dataset[key];
  }
  return {sceneId:id,title:model.title,description:model.description,labels,hitRegions,
    choreography:model.choreography,camera:{...camera,target:[...camera.target]}};
}
