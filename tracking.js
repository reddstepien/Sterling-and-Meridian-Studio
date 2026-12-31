// Sterling: camera tracking. Hands and body become a pointer, clicks, drags and scrolling inside Sterling only.
const MP=window.TRACK_MP||"https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0",MODELS="https://storage.googleapis.com/mediapipe-models/";
const HAND={path:"hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",options:{numHands:2,minHandDetectionConfidence:.6,minHandPresenceConfidence:.55,minTrackingConfidence:.5}};
const POSE={path:"pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",options:{minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.5}};
let tracking=false,stream=null,engine=null,active=false;
let prof={...TrackCore.DEFAULTS};try{Object.assign(prof,JSON.parse(get("track-profile"))||{})}catch(e){}
// Fist resizing and arm gestures went off by default, including for settings saved before that.
if(get("track-calm")!=="1"){prof.resize="off";prof.bodyGestures=false;put("track-calm","1");put("track-profile",JSON.stringify(prof))}
const saveProfile=()=>put("track-profile",JSON.stringify(prof));
// Point-and-hold clicking is on unless you turn it off again in Settings.
if(get("track-dwell")!=="1"){prof.select="dwell";put("track-dwell","1");saveProfile()}
const tracker=new TrackCore.Tracker(),cursors=new Map(),grabs=new Map();let resize=null,pose=null,cooled=0;
const meter={results:[],ms:[],lat:[],renders:[],width:960,delegate:"",thread:""};

// ---- Recognition engine: a worker if it will start, otherwise this thread ----
function workerEngine(){return new Promise((ok,no)=>{const w=new Worker("track-worker.js",{type:"module"}),timer=setTimeout(()=>{w.terminate();no(new Error("took too long to start"))},45000);
  const e={thread:"separate thread",busy:false,close(){w.terminate()},
    async send(video,width,wantPose,captured){this.busy=true;try{const bitmap=await createImageBitmap(video,{resizeWidth:width,resizeHeight:Math.round(width*video.videoHeight/video.videoWidth),resizeQuality:"low"});
      w.postMessage({type:"frame",bitmap,t:performance.now(),captured,pose:wantPose},[bitmap])}catch(x){this.busy=false}}};
  w.onerror=x=>{clearTimeout(timer);w.terminate();no(new Error(x.message||"worker failed"))};
  w.onmessage=({data:m})=>{
    if(m.type==="ready"){clearTimeout(timer);meter.delegate=m.delegate;ok(e)}
    else if(m.type==="failed"){clearTimeout(timer);w.terminate();no(new Error(m.message))}
    else if(m.type==="result"){e.busy=false;onResult(m)}
    else{e.busy=false;$("#log").textContent="Tracking: "+m.message;if(++errors===3){w.terminate();localEngine().then(l=>{engine=l;meter.thread=l.thread}).catch(x=>{stopTracking();$("#log").textContent="Tracking could not start: "+x.message})}}};
  w.postMessage({type:"init",mp:MP,models:MODELS,hand:HAND,pose:POSE})})}
async function localEngine(){const lib=await import(MP+"/vision_bundle.mjs"),files=await lib.FilesetResolver.forVisionTasks(MP+"/wasm");let delegate="GPU";
  const make=async(Kind,m)=>{const o=d=>({baseOptions:{modelAssetPath:MODELS+m.path,delegate:d},runningMode:"VIDEO",...m.options});try{return await Kind.createFromOptions(files,o(delegate))}catch(e){delegate="CPU";return Kind.createFromOptions(files,o("CPU"))}};
  const h=await make(lib.HandLandmarker,HAND),b=await make(lib.PoseLandmarker,POSE);meter.delegate=delegate;
  return{thread:"screen thread",busy:false,close(){h.close?.();b.close?.()},send(video,width,wantPose,captured){const t=performance.now(),r=h.detectForVideo(video,t);
    const out={t,captured,width:video.videoWidth,hands:r.landmarks.map((lm,i)=>({lm,label:r.handedness?.[i]?.[0]?.categoryName,score:r.handedness?.[i]?.[0]?.score??1}))};
    if(wantPose)out.pose=b.detectForVideo(video,t).landmarks[0]||null;out.ms=performance.now()-t;onResult(out)}}}
async function setup(){try{engine=await workerEngine()}catch(e){console.warn("Tracking worker:",e.message);engine=await localEngine()}meter.thread=engine.thread}

// ---- Frames: only ever the newest one, never a queue ----
let frameCount=0,lastVideo=-1,run=0,errors=0;
function pump(me,now,meta){if(!tracking||me!==run)return;const v=$("#cam");
  if(engine&&!engine.busy&&v.readyState>=2&&v.currentTime!==lastVideo){lastVideo=v.currentTime;
    const ms=average(meter.ms)||25;meter.width=ms>70?480:ms>40?640:960;
    engine.send(v,Math.min(meter.width,v.videoWidth||meter.width),frameCount++%(ms>40?10:5)===0,meta?.captureTime||0)}
  const next=(t,m)=>pump(me,t,m);if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(next);else requestAnimationFrame(next)}
const average=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const sample=(a,v)=>{a.push(v);if(a.length>120)a.shift()};

// ---- Gestures on and off ----
function setActive(on,why){if(active===on)return;active=on;if(!on)dropAll();chip();if(why!=="quiet")say(on?"Gestures on, sir.":"Gestures paused.")}
// What each movement does, matching the settings that are on right now.
function gestureRows(){const r=[];
  if(prof.toggle==="palm")r.push(["Open palm, held still","Start gestures (1 second), pause them (2 seconds)"]);
  r.push(["Point one finger","Move the pointer"],["Pinch thumb and finger","Click"],["Pinch Delete twice","Delete something"],["Pinch a screen and move","Drag it"],["Pinch with both hands","Stretch or shrink a screen"]);
  if(prof.select==="dwell")r.push(["Point and hold still","Click"]);
  if(prof.resize==="fist")r.push(["Fist, then open your right hand","Grow a screen; open fully for full screen"],["Fist, then open your left hand","Shrink it"]);
  if(prof.scroll==="two")r.push(["Two fingers up, move","Scroll"]);
  if(prof.bodyGestures)r.push(["Both hands above your head","Wake Sterling"],["Arms straight out","Close the screens"]);
  r.push(["Esc key","Pause gestures"]);return r}
function guide(show){const g=$("#guide");g.hidden=!show;if(!show)return;const list=$("#guide-list");list.textContent="";
  for(const[move,does]of gestureRows()){const row=document.createElement("div");for(const[tag,text]of[["b",move],["span",does]]){const e=document.createElement(tag);e.textContent=text;row.appendChild(e)}list.appendChild(row)}}
$("#guide-close").onclick=()=>guide(false);$("#guide-btn").onclick=()=>guide($("#guide").hidden);
function chip(){const c=$("#chip");c.hidden=!tracking;$("#guide-btn").hidden=!tracking;c.classList.toggle("on",active);
  c.textContent=active?"Camera on \u00b7 Gestures on \u00b7 Esc to stop":"Camera on \u00b7 Gestures paused \u00b7 "+(prof.toggle==="palm"?"hold an open palm, or click here":"click here or press Ctrl+Shift+G")}
function dropAll(why="you taking over"){for(const id of [...grabs.keys()])release(id,why);resize=null;follow=null;for(const c of cursors.values()){if(c.pinch.on)c.pinch.block();c.hold=null;c.ready=null;c.scroll=null}}
addEventListener("keydown",e=>{if(!tracking||(e.key==="Escape"&&$("#sure")))return;
  if(e.key==="Escape"&&!$("#cal").hidden){e.stopImmediatePropagation();e.preventDefault();return closeCal(false)}
  if(e.key==="Escape"&&active&&$("#cal").hidden){e.stopImmediatePropagation();e.preventDefault();setActive(false)}
  else if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==="g"){e.preventDefault();setActive(!active)}},true);
// Using the mouse or keyboard takes priority: whatever the hand was holding is let go.
addEventListener("pointerdown",e=>{if(tracking&&e.isTrusted)dropAll()},true);
// Leaving the window lets go, so nothing stays stuck to a hand you cannot see.
addEventListener("blur",()=>{if(tracking&&grabs.size)dropAll("the window losing focus")});
document.addEventListener("visibilitychange",()=>{if(tracking&&document.hidden)dropAll("the window being hidden")});

// ---- What is under the pointer ----
const PRESSABLE="button,a[href],input,select,textarea,summary,label,iframe,canvas.page,#orb,[role=button]";
const windowAt=(x,y)=>document.elementFromPoint(x,y)?.closest(".win")||null;
function pressable(x,y){for(const r of[0,12,24,34])for(let i=0;i<(r?8:1);i++){
  const e=document.elementFromPoint(x+r*Math.cos(i*.785),y+r*Math.sin(i*.785))?.closest(PRESSABLE);
  // Something that removes things has to be hit squarely: a near miss never reaches it.
  if(e&&!e.disabled&&!e.matches("#trk,[data-login]")&&!(r&&risky(e)))return e}return null}
const risky=e=>e.dataset.sure!==undefined||e.id==="chatclear"||/^(delete|remove|bin|move to bin|clear)$/i.test(e.textContent.trim());
function ripple(x,y){const r=document.createElement("div");r.className="ripple";r.style.left=x+"px";r.style.top=y+"px";document.body.appendChild(r);setTimeout(()=>r.remove(),450)}
function press(x,y){const now=performance.now(),e=pressable(x,y);if(!e)return;const key=e.closest("#kb");
  // Keys can follow one another quickly, so two hands can type; everything else waits a moment between clicks.
  if(!key){if(now<cooled)return;cooled=now+350}ripple(x,y);
  if(e.matches("canvas.page"))return e.closest(".cam").web?.click(x,y);
  if(e.matches("iframe"))return videoTap(e);
  if(e.matches("#orb"))return $("#mic").click();
  if(e.matches("select")){e.selectedIndex=(e.selectedIndex+1)%e.options.length;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));return}
  if(e.matches("textarea,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=file],[type=range])")){e.focus();return window.keyboard?.(true,e)}
  e.click()}
// YouTube players accept play, pause and sound messages from the page showing them.
function videoTap(f){if(!f.src.startsWith("https://www.youtube.com/embed/"))return say("I cannot click inside that one, sir.");
  const tell=func=>f.contentWindow.postMessage(JSON.stringify({event:"command",func,args:[]}),"https://www.youtube.com");
  if(f.dataset.muted==="1"){f.dataset.muted="";tell("unMute");return say("Sound on.")}
  const stop=f.dataset.paused!=="1";f.dataset.paused=stop?"1":"";tell(stop?"pauseVideo":"playVideo")}
function scrollAt(x,y,dy){const hit=document.elementFromPoint(x,y);if(!hit)return;
  if(hit.matches("canvas.page"))return hit.closest(".cam").web?.scroll(dy);
  for(let e=hit;e&&e!==document.body;e=e.parentElement)if(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY))return e.scrollBy(0,dy);
  const w=hit.closest(".win");if(w)for(const e of w.querySelectorAll(".scroll,.cols,textarea"))if(e.scrollHeight>e.clientHeight+4)return e.scrollBy(0,dy)}

// ---- Grab, drag, resize, click ----
// The last pinches, kept in memory only, so a failed drag can be explained. No pictures.
const pinches=[];
function noted(g,why){if(!g.note)return;Object.assign(g.note,{moved:g.moved,ms:Math.round(performance.now()-g.at),ended:why});delete g.note}
window.pinchReport=()=>pinches.length?pinches.map((p,i)=>(i+1)+". "+p.time+" on "+p.on+(p.control?" (near "+p.control+")":"")+": needed "+p.slop+"px to move, "+(p.ended?(p.moved?"moved":"did not move")+", held "+p.ms+"ms, ended by "+p.ended:"still held")).join("\n"):"No pinches yet. Turn tracking on, pinch something, then ask again.";
function release(id,why="letting go"){const g=grabs.get(id);if(!g)return;grabs.delete(id);noted(g,why);
  if(resize&&resize.ids.includes(id)){const other=resize.ids.find(i=>i!==id),o=grabs.get(other),c=cursors.get(other);resize=null;
    if(o&&c&&o.win){const r=o.win.getBoundingClientRect();o.dx=r.left-c.x;o.dy=r.top-c.y}}
  const c=cursors.get(id);if(c&&g.win)c.freed=performance.now()+700;
  if(g.win&&![...grabs.values()].some(o=>o.win===g.win))dragEnd(g.win)}
function pinchStart(c,now){
  const holder=[...grabs].find(([,g])=>g.win),win=windowAt(c.x,c.y),g={win:null,page:null,dx:0,dy:0,x:c.x,y:c.y,at:now,moved:false,slop:28};grabs.set(c.id,g);
  const page=document.elementFromPoint(c.x,c.y)?.closest("canvas.page");
  if(holder&&!resize&&win===holder[1].win){const[hid,h]=holder,a=cursors.get(hid),r=h.win.getBoundingClientRect();g.win=h.win;
    resize={ids:[hid,c.id],win:h.win,dist:Math.max(Math.hypot(a.x-c.x,a.y-c.y),40),w:r.width,h:r.height,ox:r.left+r.width/2-(a.x+c.x)/2,oy:r.top+r.height/2-(a.y+c.y)/2};return}
  if(page){g.page=page.closest(".cam");g.ly=c.y;if(win)front(win);return}
  // On something clickable a small wobble is still a click; anywhere else the screen follows at once.
  g.slop=!win||pressable(c.x,c.y)?28:6;
  const near=pressable(c.x,c.y);g.note={time:new Date().toLocaleTimeString("en-GB"),on:win?titleOf(win):"nothing that moves",control:near?(near.textContent.trim().slice(0,30)||near.tagName.toLowerCase()):"",slop:g.slop};pinches.push(g.note);if(pinches.length>20)pinches.shift();
  if(win)Object.assign(g,dragStart(win,c.x,c.y))}
function pinchEnd(c,now){const g=grabs.get(c.id);
  // A quick pinch that did not move is one click. Holding it never repeats.
  if(g&&!g.moved&&now-g.at<900&&!resize)press(g.x,g.y);release(c.id);c.spent={x:c.x,y:c.y}}
// Fist, then open the hand: right grows the screen, left shrinks it. A fist again keeps the size.
function sizeHand(c,f,right,now){
  c.o=c.o===undefined?f.open:c.o+(f.open-c.o)*.5;
  const pinching=c.pinch.on||(f.reach>PINCH_REACH&&f.pinch<.6);if(pinching)c.pinched=now;
  if(prof.resize!=="fist"||pinching||grabs.size||now-(c.pinched||-1e9)<1500){c.fist=0;c.ready=null;return}
  if(f.fist&&c.speed<.5){c.fist=c.fist||now;c.fisted=now;
    if(now-c.fist>800){const w=windowAt(c.x,c.y)||topWindow();if(w){front(w);const r=w.getBoundingClientRect();c.ready={w,right,x:r.left+r.width/2,y:r.top+r.height/2,wd:r.width,ht:r.height,most:0,at:now}}}}
  else{c.fist=0;const s=c.ready;
    if(s&&(s.most?c.o>.2:c.o>.45)){const before=s.most;s.most=Math.max(s.most,c.o);c.fisted=now;
      if(s.most>before+.015){const k=s.right?1+1.2*s.most:1-.55*s.most;setBox(s.w,s.x-s.wd*k/2,s.y-s.ht*k/2,s.wd*k,s.ht*k)}
      if(c.o>.9){s.full=s.full||now;if(now-s.full>180){
          if(s.right)setBox(s.w,innerWidth*.01,innerHeight*.09,innerWidth*.98,innerHeight*.82);else setBox(s.w,s.x-110,s.y-75,220,150);
          remember(s.w);c.ready=null;c.latched=true}}else s.full=0}
    // Curling back part of the way ends the resize at the size reached.
    if(c.ready&&c.ready.most&&c.o<c.ready.most-.25){remember(c.ready.w);c.ready=null}
    if(c.ready&&!c.ready.most&&now-c.ready.at>2500)c.ready=null}}

// ---- One recognition result ----
// A natural pinch bends the index finger down to the thumb; only a fist folds its tip back further than this.
const PINCH_REACH=1.02;
// Where you were aiming before your fingers started to close, carried along with however far the hand has since moved.
function aimedAt(trail,now,base){for(let i=trail.length-1;i>=0;i--){const p=trail[i];if(now-p.t>900)break;
    if(p.apart>.7)return{x:p.x+base[0]-p.bx,y:p.y+base[1]-p.by}}
  return[...trail].reverse().find(p=>now-p.t>=130)||trail[0]}
function onResult(m){
  if(!tracking)return;const v=$("#cam"),vw=v.videoWidth||1280,vh=v.videoHeight||720,now=m.now??performance.now();
  sample(meter.results,now);sample(meter.ms,m.ms||0);if(m.captured)sample(meter.lat,now-m.captured);
  if(m.pose!==undefined){pose=m.pose;if(active&&prof.bodyGestures&&!grabs.size)bodyAction(pose,now)}
  const tracks=tracker.update(m.hands,now,vw,vh,prof),ids=new Set(tracks.map(k=>k.id));
  // A hand that is gone lets go safely: the screen stays where it is and nothing is clicked.
  for(const[id,c]of cursors)if(!ids.has(id)){if(grabs.has(id)){release(id,"losing sight of your hand");$("#log").textContent="Lost sight of your hand, so I let go."}c.el.remove();cursors.delete(id)}
  for(const k of tracks){
    let c=cursors.get(k.id);
    if(!c){c={id:k.id,el:document.createElement("div"),pinch:new TrackCore.Pinch(),fx:[new TrackCore.Euro(),new TrackCore.Euro()],x:0,y:0,engaged:0,since:now,trail:[],open:0,at:now,fisted:0,palm:0};
      c.el.className="cursor";c.el.hidden=true;c.pinch.block();document.body.appendChild(c.el);cursors.set(k.id,c)}
    c.side=k.side;c.speed=k.speed||0;c.state=k.state;
    if(k.state!=="tracked"){c.el.classList.add("lost");c.el.dataset.doing="Tracking lost";c.tip=null;c.dwell=null;c.el.style.setProperty("--hold","0deg");continue}
    c.el.classList.remove("lost");
    const f=c.f=TrackCore.features(k.lm,vw,vh),dt=Math.min(Math.max((now-c.at)/1000,.008),.1);c.at=now;
    const map=p=>TrackCore.mapPoint(p.x,p.y,vw,vh,innerWidth,innerHeight,prof),tip=map(k.lm[8]),base=map(k.lm[5]);
    palmToggle(c,k,f,now);
    // Touching your face is not a command.
    const nose=pose?.[0],face=nose&&TrackCore.landmarkState(nose)==="visible"&&TrackCore.dist(k.lm[8],nose,vw,vh)<TrackCore.dist(pose[11],pose[12],vw,vh)*.3;
    // Only a pointing or pinching shape takes the pointer; resting or waving hands do not.
    const pinchShape=f.reach>PINCH_REACH&&f.pinch<1&&!f.palm,two=prof.scroll==="two"&&f.two&&f.pinch>.8,shape=!face&&(f.point||pinchShape||two||c.pinch.on);
    c.engaged=shape?c.engaged||now:0;if(shape)c.shapeAt=now;const steady=c.engaged&&now-c.engaged>=120;
    const change=active&&$("#cal").hidden?c.pinch.step(c.pinch.on||f.reach>PINCH_REACH?f.pinch:2,now,prof,steady&&c.speed<1.4):"";
    let x,y;
    // As the fingers open to let go, the hand shifts: hold the pointer still so a click stays a click.
    if(c.pinch.on&&c.hold&&f.pinch>prof.pinchOff){x=c.x;y=c.y}
    else if(c.pinch.on&&c.hold){x=c.hx[0].step(c.hold.x+base[0]-c.hold.bx,dt,3,.02);y=c.hx[1].step(c.hold.y+base[1]-c.hold.by,dt,3,.02)}
    else{x=c.fx[0].step(tip[0],dt,1.6,.012);y=c.fx[1].step(tip[1],dt,1.6,.012)}
    if(change==="start"){
      // Fingers move as they close, so click where you were pointing just before.
      const before=aimedAt(c.trail,now,base)||{x,y};x=before.x;y=before.y;c.hold={x,y,bx:base[0],by:base[1]};
      c.hx=[new TrackCore.Euro(),new TrackCore.Euro()];c.hx[0].step(x,dt,3,.02);c.hx[1].step(y,dt,3,.02)}
    c.x=Math.min(Math.max(x,0),innerWidth-1);c.y=Math.min(Math.max(y,0),innerHeight-1);
    if(!c.pinch.on){c.trail.push({t:now,x:c.x,y:c.y,bx:base[0],by:base[1],apart:f.pinch});if(c.trail.length>40)c.trail.shift()}
    c.tip=[c.x,c.y];c.reach=f.reach;
    if(active&&$("#cal").hidden){
      sizeHand(c,f,c.side!=="Right",now);
      if(change==="start")pinchStart(c,now);else if(change==="end"){pinchEnd(c,now);c.hold=null;c.fx=[new TrackCore.Euro(),new TrackCore.Euro()]}
      // Two fingers up and moving scrolls whatever is under them.
      if(two&&steady&&!c.pinch.on){c.scroll=c.scroll||{x:c.x,y:c.y,last:c.y};const dy=c.scroll.last-c.y;if(Math.abs(dy)>5){scrollAt(c.scroll.x,c.scroll.y,dy*2.4);c.scroll.last=c.y}}else c.scroll=null;
      // Point at something clickable and keep still: the ring fills, then it clicks. Move off it to click again.
      const aim=prof.select==="dwell"&&steady&&f.point&&!c.pinch.on&&!grabs.has(c.id)&&!c.palm&&!pressable(c.x,c.y)?.dataset.sure?pressable(c.x,c.y):null;
      // Where a pinch or "click that" has just acted, holding still does nothing until you move away.
      if(c.spent&&!c.pinch.on&&Math.hypot(c.x-c.spent.x,c.y-c.spent.y)>40)c.spent=null;
      let filled=0;
      if(!aim)c.dwell=null;
      else if(!c.dwell||c.dwell.e!==aim||Math.hypot(c.x-c.dwell.x,c.y-c.dwell.y)>(aim.closest("#kb")?34:26))c.dwell={e:aim,x:c.x,y:c.y,t:now,done:false};
      else if(!c.dwell.done&&!c.spent){filled=Math.min((now-c.dwell.t)/(aim.closest("#kb")?750:950),1);if(filled>=1){c.dwell.done=true;filled=0;press(c.dwell.x,c.dwell.y)}}
      if(!c.palm)c.el.style.setProperty("--hold",filled*360+"deg")}
    if(!active&&$("#cal").hidden&&f.pinch<prof.pinchOn&&f.reach>PINCH_REACH&&!f.palm)c.why=now+1200;
    const show=active&&(c.pinch.on||c.ready||c.scroll||c.freed>now||(c.shapeAt&&now-c.shapeAt<250)),paused=!active&&c.why>now;
    c.el.hidden=!show&&!paused&&!c.palm;if(!show&&!paused&&c.palm){const p=map(k.lm[9]);c.x=p[0];c.y=p[1]}
    c.el.style.left=c.x+"px";c.el.style.top=c.y+"px";c.el.classList.toggle("pinch",c.pinch.on);c.el.classList.toggle("armed",!!c.ready)}
  for(const[id,g]of grabs){const c=cursors.get(id);if(g.win&&!shown(g.win)){release(id,"the screen closing");continue}if(!c||c.state!=="tracked")continue;
    if(!g.moved&&Math.hypot(c.x-g.x,c.y-g.y)>g.slop)g.moved=true;
    if(g.moved&&g.page&&Math.abs(g.ly-c.y)>6){g.page.web?.scroll((g.ly-c.y)*2);g.ly=c.y}
    if(g.moved&&g.win&&!(resize&&resize.ids.includes(id)))dragMove(g,c.x,c.y)}
  if(resize){const[a,b]=resize.ids.map(i=>cursors.get(i));
    if(a&&b&&a.state==="tracked"&&b.state==="tracked"){const s=Math.hypot(a.x-b.x,a.y-b.y)/resize.dist,w=resize.w*s,h=resize.h*s;
      setBox(resize.win,(a.x+b.x)/2+resize.ox-w/2,(a.y+b.y)/2+resize.oy-h/2,w,h)}}
  if(follow&&active){const at=finger();if(at&&!follow.hidden)setBox(follow,at[0]-follow.offsetWidth/2,at[1]-follow.offsetHeight/2,follow.offsetWidth,follow.offsetHeight)}
  for(const[id,c]of cursors){if(c.state!=="tracked"){c.stage="tracking lost";continue}const g=grabs.get(id);
    const over=!g&&active&&!c.el.hidden?windowAt(c.x,c.y):null,on=!g&&active&&!c.el.hidden?pressable(c.x,c.y):null;
    const[stage,text]=c.palm?["idle",active?"Hold to pause":"Hold to start"]:!active?["idle",c.why>now?"Gestures paused: hold up an open palm":""]
      :resize&&resize.ids.includes(id)?["dragging","Resizing"]:g&&g.page&&g.moved?["dragging","Scrolling"]:g&&g.win?(g.moved?["dragging","Dragging"]:["grabbed","Grabbed"])
      :g?["pinched","Pinched"]:c.scroll?["dragging","Scrolling"]:c.ready?["hovering","Open hand to resize"]:c.freed>now?["released","Released"]
      :on?["hovering",prof.select==="dwell"?"Hold still or pinch":"Pinch to click"]:over?["hovering","Pinch to grab"]:["idle",""];
    c.stage=stage;c.over=g?.win||over;c.el.dataset.doing=text;c.el.classList.toggle("grab",!!g?.win)}
  hover()}
let hovered=null;
function hover(){const c=[...cursors.values()].find(c=>!c.el.hidden&&c.state==="tracked"&&!c.pinch.on&&!c.palm),e=active&&c?pressable(c.x,c.y):null;
  if(e!==hovered){hovered?.classList.remove("tk-hover");e?.classList.add("tk-hover");hovered=e}
  const over=new Set([...cursors.values()].filter(c=>!c.el.hidden).map(c=>windowAt(c.x,c.y)));
  for(const w of Object.values(WINS))w.classList.toggle("hover",over.has(w))}
// An open palm held still and raised switches gestures on or off, once per raise.
function palmToggle(c,k,f,now){
  const ok=prof.toggle==="palm"&&$("#cal").hidden&&f.palm&&k.speed<.12&&k.lm[9].y<.7&&!c.ready&&now-c.fisted>2000&&!grabs.size;
  if(!ok){c.palmSince=0;if(!f.palm)c.latched=false;c.palm=0;return}
  if(c.latched){c.palm=0;return}
  c.palmSince=c.palmSince||now;const need=active?2500:1000;c.palm=Math.min((now-c.palmSince)/need,1);c.el.style.setProperty("--hold",c.palm*360+"deg");
  if(c.palm>=1){c.latched=true;c.palm=0;setActive(!active)}}
// Both arms above your head wakes Sterling; arms straight out closes screens.
function armPose(k){if(![0,11,12,15,16].every(i=>TrackCore.landmarkState(k[i])==="visible"))return"";
  if(k[15].y<k[0].y&&k[16].y<k[0].y)return"up";
  return Math.abs(k[15].x-k[16].x)>2.5*Math.abs(k[11].x-k[12].x)&&Math.abs(k[15].y-k[11].y)<.1&&Math.abs(k[16].y-k[12].y)<.1?"out":""}
let arms="",armsSince=0,armsDone=false;
function bodyAction(k,now){const p=k?armPose(k):"";if(p!==arms){arms=p;armsSince=now;armsDone=false}
  if(!p||armsDone||now-armsSince<1500)return;armsDone=true;if(p==="up")wake();else{home();say("Closed.")}}

// ---- Skeletons and diagnostics, drawn from what was actually detected ----
const BONES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const LIMBS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
function draw2(me){if(!tracking||me!==run)return;requestAnimationFrame(()=>draw2(me));const cv=$("#skel"),g=cv.getContext("2d"),r=devicePixelRatio||1,W=innerWidth,H=innerHeight,v=$("#cam");
  sample(meter.renders,performance.now());
  if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=Math.round(W*r);cv.height=Math.round(H*r)}
  g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,W,H);const vw=v.videoWidth||1280,vh=v.videoHeight||720;
  // The skeleton sits on the picture of you, whatever pointer mapping is chosen.
  const at=p=>TrackCore.mapPoint(p.x,p.y,vw,vh,W,H,{mode:"hand",sensitivity:1});
  const line=(a,b,colour,dashed,width)=>{g.strokeStyle=colour;g.lineWidth=width;g.setLineDash(dashed?[5,6]:[]);g.beginPath();g.moveTo(...at(a));g.lineTo(...at(b));g.stroke()};
  const dot=(p,solid,size,colour)=>{const[x,y]=at(p);g.setLineDash([]);g.beginPath();g.arc(x,y,size,0,7);if(solid){g.fillStyle=colour;g.fill()}else{g.strokeStyle=colour;g.lineWidth=1.5;g.stroke()}};
  if(prof.bodySkeleton&&pose){for(const[a,b]of LIMBS){const s=[a,b].map(i=>TrackCore.landmarkState(pose[i]));if(s.includes("unavailable"))continue;line(pose[a],pose[b],"rgba(161,196,223,.75)",s.includes("inferred"),2)}
    for(let i=11;i<29;i++){const s=TrackCore.landmarkState(pose[i]);if(s!=="unavailable"&&!(i>16&&i<23))dot(pose[i],s==="visible",4,"#A1C4DF")}}
  if(prof.handSkeleton)for(const k of tracker.tracks){if(!k.lm)continue;const lost=k.state!=="tracked",c=lost?"rgba(227,191,120,.55)":active?"rgba(179,240,205,.9)":"rgba(220,230,224,.55)";
    for(const[a,b]of BONES)line(k.lm[a],k.lm[b],c,lost||!k.lm[a].seen||!k.lm[b].seen,2);
    k.lm.forEach((p,i)=>dot(p,p.seen&&!lost,[4,8,12,16,20].includes(i)?4:2.6,c))}}
const rate=a=>{const t=performance.now(),recent=a.filter(x=>t-x<2000);return Math.round(recent.length/2)};
function report(){const v=$("#cam"),sorted=[...meter.ms].sort((a,b)=>a-b);
  return["Camera: "+v.videoWidth+" x "+v.videoHeight+", recognising at "+Math.min(meter.width,v.videoWidth||0)+" wide",
    "Recognition: "+rate(meter.results)+" per second on the "+meter.thread+" ("+(meter.delegate||"unknown")+")",
    "Recognition time: "+(meter.ms.length?Math.round(average(meter.ms))+" ms average, "+Math.round(sorted[Math.floor(sorted.length*.95)])+" ms at worst 1 in 20":"no reading yet"),
    "Camera to response: "+(meter.lat.length?Math.round(average(meter.lat))+" ms":"this browser does not report capture time"),
    "Screen: "+rate(meter.renders)+" frames per second",
    ...tracker.tracks.map(k=>"Hand "+k.id+": "+(k.side==="Left"?"right hand":"left hand")+", "+(k.state==="tracked"?"seen, label confidence "+Math.round((k.score||0)*100)+"%":"lost, holding last position")),
    ...[...cursors.values()].map(c=>"Pointer "+c.id+": "+(c.stage||"idle")+", pinch "+(c.f?c.f.pinch.toFixed(2):"-")+" (grab under "+prof.pinchOn+", let go over "+prof.pinchOff+"), at "+Math.round(c.x)+","+Math.round(c.y)
      +", over "+(c.over?titleOf(c.over):"nothing")+(grabs.get(c.id)?.win?", holding "+titleOf(grabs.get(c.id).win)+" at "+Math.round(parseFloat(grabs.get(c.id).win.style.left))+","+Math.round(parseFloat(grabs.get(c.id).win.style.top)):"")),
    "Body: "+(pose?Object.entries(TrackCore.bodyState(pose)).map(([n,s])=>n+" "+s).join(", "):"not detected"),
    "Positions are 2D picture positions with the model's relative depth, not measured 3D."].join("\n")}
setInterval(()=>{const d=$("#diag");d.hidden=!(tracking&&prof.diagnostics);if(!d.hidden)d.textContent=report()},200);

// ---- Camera on and off ----
function applyView(){$("#cam").style.opacity=prof.preview?"":"0";document.body.style.setProperty("--vid",prof.videoStrength)}
async function startCamera(){const want={width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60}};
  try{stream=await navigator.mediaDevices.getUserMedia({video:prof.camera?{...want,deviceId:{exact:prof.camera}}:want})}
  catch(e){if(!prof.camera)throw e;stream=await navigator.mediaDevices.getUserMedia({video:want})}
  const v=$("#cam");v.srcObject=stream;await v.play();
  stream.getVideoTracks()[0].onended=()=>{stopTracking();say("The camera disconnected, so tracking is off.")}}
function stopTracking(){tracking=false;dropAll();active=false;stream?.getTracks().forEach(t=>t.stop());stream=null;$("#cam").srcObject=null;
  cursors.forEach(c=>c.el.remove());cursors.clear();tracker.tracks=[];pose=null;hovered?.classList.remove("tk-hover");$("#cal").hidden=true;$("#diag").hidden=true;$("#guide").hidden=true;
  $("#skel").getContext("2d").clearRect(0,0,9999,9999);$("#me").hidden=true;$("#trk").textContent="Tracking: off";$("#trk").classList.remove("on");chip();
  if(document.body.classList.contains("ar"))arStop()}
$("#trk").onclick=async()=>{if(tracking){stopTracking();return}
  $("#trk").disabled=true;$("#log").textContent="Starting camera tracking...";
  document.documentElement.requestFullscreen?.().catch(()=>{});
  try{await startCamera();if(!engine)await setup();tracking=true;active=prof.startActive;$("#me").hidden=false;$("#trk").textContent="Tracking: on";$("#trk").classList.add("on");
    arStart();applyView();chip();say(active?"Tracking online, sir.":"Tracking online. Hold up an open palm to take control.");run++;lastVideo=-1;pump(run);draw2(run);if(!prof.calibrated)calibrate()}
  catch(e){stopTracking();$("#log").textContent=e.name==="NotAllowedError"?"The camera is blocked. Allow it for this window and press Tracking again.":"Tracking could not start: "+e.message}
  $("#trk").disabled=false};
$("#chip").onclick=()=>setActive(!active);

// ---- Guided setup ----
let step=0,areaPoints=[],still=null,calTimer=0;
const STEPS=["Camera","Light and position","Reach","Feel"];
function calibrate(){if(!tracking)return say("Turn tracking on first, sir.");setActive(false,"quiet");step=0;areaPoints=[];$("#cal").hidden=false;showStep();clearInterval(calTimer);calTimer=setInterval(liveStep,200)}
function closeCal(save){$("#cal").hidden=true;clearInterval(calTimer);if(save){prof.calibrated=true;saveProfile();say("Saved. Hold up an open palm to take control.")}}
const slider=(key,label,min,max,st)=>{const l=el("label",label),i=el("input");i.type="range";i.min=min;i.max=max;i.step=st;i.value=prof[key];i.oninput=()=>{prof[key]=+i.value;if(key==="pinchOn")prof.pinchOff=+(prof.pinchOn+.16).toFixed(2);saveProfile()};l.append(i);return l};
async function showStep(){const b=$("#cal-body");b.textContent="";$("#cal-title").textContent=(step+1)+" of "+STEPS.length+": "+STEPS[step];$("#cal-back").hidden=!step;$("#cal-next").textContent=step===3?"Save":"Next";
  if(step===0){const s=el("select"),p=el("video");p.muted=true;p.playsInline=true;p.srcObject=stream;p.play();p.className="mirror";
    b.append(el("p","Pick your camera. The preview is mirrored: raise your right hand and it should appear on the right."),s,p);
    const cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput");cams.forEach((d,i)=>s.append(new Option(d.label||"Camera "+(i+1),d.deviceId,false,d.deviceId===stream?.getVideoTracks()[0].getSettings().deviceId)));
    s.onchange=async()=>{prof.camera=s.value;saveProfile();stream.getTracks().forEach(t=>{t.onended=null;t.stop()});await startCamera();p.srcObject=stream;p.play()}}
  if(step===1)b.append(el("p","Sit or stand as you normally would and hold up one hand."),el("p","Checking...","live"));
  if(step===2){const own=el("button","Keep the pointer on my hand (recommended)");own.onclick=()=>{prof.mode="hand";prof.area=null;areaPoints=[];saveProfile();step=3;showStep()};
    b.append(el("p","The pointer normally sits on your fingertip. To reach the whole screen with small movements instead, point at a comfortable top-left spot and hold still, then a bottom-right spot."),el("p","Point at your top-left spot.","live"),own)}
  if(step===3)b.append(slider("sensitivity","Pointer reach",.8,1.8,.05),slider("smoothing","Smoothing",0,1,.05),slider("pinchOn","Pinch: how close your fingers must be",.2,.45,.01),el("p","Pinch a few times.","live"))}
function liveStep(){if($("#cal").hidden)return;const out=$("#cal-body .live");if(!out)return;const c=[...cursors.values()].find(c=>c.state==="tracked"&&c.f),k=c&&tracker.tracks.find(t=>t.id===c.id),v=$("#cam");
  if(step===1){const s=document.createElement("canvas");s.width=32;s.height=18;const g=s.getContext("2d",{willReadFrequently:true});g.drawImage(v,0,0,32,18);const px=g.getImageData(0,0,32,18).data;
    let light=0;for(let i=0;i<px.length;i+=4)light+=(px[i]*.3+px[i+1]*.59+px[i+2]*.11);light/=px.length/4;
    const size=c?c.f.size/(v.videoHeight||720):0;
    out.textContent="Light: "+(light<60?"too dark, add light in front of you":light>215?"very bright, avoid a window behind you":"good")+"\nHand: "+(!c?"not seen yet":size<.09?"seen, but far: move closer":size>.35?"seen, but very close: move back a little":"seen at a good distance")}
  if(step===2){if(!c||!k){still=null;return}const p=k.lm[8],now=performance.now();
    if(!still||Math.hypot(p.x-still.x,p.y-still.y)>.02){still={x:p.x,y:p.y,t:now};return}
    if(now-still.t<1200||!c.f.point)return;
    if(!areaPoints.length){areaPoints=[{x:p.x,y:p.y}];still=null;out.textContent="Got it. Now point at your bottom-right spot."}
    else{const a=areaPoints[0];
      // Mirrored picture: your screen's left is the camera's right.
      if(a.x-p.x<.12||p.y-a.y<.12){still=null;out.textContent="Too close to the first spot. Point further down and to the right.";return}
      prof.mode="area";prof.area={x0:p.x,x1:a.x,y0:a.y,y1:p.y};saveProfile();step=3;showStep()}}
  if(step===3)out.textContent=c?"Pinch a few times. Now: "+(c.f.pinch<prof.pinchOn?"PINCHED":c.f.pinch>prof.pinchOff?"open":"nearly")+" ("+c.f.pinch.toFixed(2)+")":"Hold up a hand to test your pinch."}
$("#cal-next").onclick=()=>{if(step===3)return closeCal(true);step++;still=null;showStep()};
$("#cal-back").onclick=()=>{step--;areaPoints=[];still=null;showStep()};
$("#cal-skip").onclick=()=>closeCal(true);
// Settings switches.
document.querySelectorAll("[data-prof]").forEach(i=>{const key=i.dataset.prof;if(i.type==="checkbox")i.checked=!!prof[key];else i.value=prof[key];
  i.oninput=i.onchange=()=>{prof[key]=i.type==="checkbox"?i.checked:i.value;saveProfile();applyView();chip()}});
$("#cal-open").onclick=()=>{$("#settings").open=false;calibrate()};
$("#cal-report").onclick=()=>{if(!tracking)return say("Turn tracking on first, sir.");$("#settings").open=false;say("Measuring for ten seconds. Move your hands as you normally would.");meter.ms=[];meter.lat=[];
  setTimeout(()=>{if(!tracking)return;const text="Sterling tracking report, "+new Date().toLocaleString("en-GB")+"\n"+report(),a=el("a");a.href=URL.createObjectURL(new Blob([text]));a.download="sterling-tracking-report.txt";a.click();say("Report saved to your downloads, sir.")},10000)};
function trackCommand(q){
  if(/^((show|open)( me)?( the)? (gestures?|gesture (guide|help))|what gestures.*|how do i use (my )?(hands?|gestures?|tracking))$/i.test(q)){guide(true);say("Here are your gestures, sir.");return true}
  if(/^(hide|close)( the)? (gestures?|gesture (guide|help))$/i.test(q)){guide(false);say("Hidden.");return true}
  if(/^(gestures?|hand control) on$|^take control$/i.test(q)){if(!tracking)say("Turn tracking on first, sir.");else setActive(true);return true}
  if(/^(gestures?|hand control) off$|^pause (gestures|tracking|hand control)$/i.test(q)){setActive(false);return true}
  if(/^(calibrate|recalibrate)( tracking| the camera| my hands)?$/i.test(q)){calibrate();return true}
  const turn=q.match(/^(?:turn )?(fist (?:resizing|resize)|arm gestures|body gestures) (on|off)$/i)||q.match(/^turn (on|off) (fist (?:resizing|resize)|arm gestures|body gestures)$/i);
  if(turn){const on=/^on$/i.test(turn[2])||/^on$/i.test(turn[1]),fist=/fist/i.test(turn[0]);
    if(fist)prof.resize=on?"fist":"off";else prof.bodyGestures=on;saveProfile();const box=document.querySelector('[data-prof="'+(fist?"resize":"bodyGestures")+'"]');if(box){if(fist)box.value=prof.resize;else box.checked=on}
    say((fist?"Fist resizing ":"Arm gestures ")+(on?"on, sir.":"off, sir."));return true}
  if(/^(?:turn (?:the )?(?:hand )?tracking on|turn on (?:the )?(?:hand )?tracking|start tracking(?: me| my hands?)?|track my hands?)$/i.test(q)){if(tracking)say("Tracking is already on, sir.");else $("#trk").click();return true}
  if(/^(?:turn (?:the )?(?:hand )?tracking off|turn off (?:the )?(?:hand )?tracking|stop tracking(?: me| my hands?)?)$/i.test(q)){if(tracking){stopTracking();say("Tracking off.")}else say("Tracking is already off.");return true}
  return false}
