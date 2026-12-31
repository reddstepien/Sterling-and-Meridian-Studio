// Sterling: the tracking logic with no screen or camera in it, so it can be tested on its own.
const TrackCore=(()=>{
// One Euro filter: steady when still, quick to follow when moving.
class Euro{constructor(){this.x=null;this.d=0}
  step(v,dt,minCut,beta){if(this.x===null){this.x=v;return v}const k=c=>1/(1+1/(6.283*c*dt));
    this.d+=k(1)*((v-this.x)/dt-this.d);this.x+=k(minCut+beta*Math.abs(this.d))*(v-this.x);return this.x}}
const DEFAULTS={camera:"",mode:"hand",area:null,sensitivity:1,smoothing:.5,pinchOn:.32,pinchOff:.48,
  select:"pinch",scroll:"two",toggle:"palm",resize:"off",bodyGestures:false,startActive:false,preview:true,videoStrength:.3,handSkeleton:true,bodySkeleton:false,diagnostics:false,calibrated:false,lostMs:500};
const dist=(a,b,vw,vh)=>Math.hypot((a.x-b.x)*vw,(a.y-b.y)*vh);
const inFrame=p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
function features(lm,vw,vh){const d=(a,b)=>dist(lm[a],lm[b],vw,vh),size=d(0,9)||1;
  const ext=[[8,6],[12,10],[16,14],[20,18]].map(([tip,pip])=>d(tip,0)>d(pip,0)*1.18);
  const span=Math.max(size,d(5,17)*1.15),pinch=d(4,8)/span,reach=d(8,0)/(d(5,0)||1),open=[[8,5],[12,9],[16,13],[20,17]].reduce((t,[tip,base])=>t+Math.min(Math.max((d(tip,0)/(d(base,0)||1)-1.1)/.75,0),1),0)/4;
  return{size,ext,pinch,reach,open,
    point:ext[0]&&!ext[1]&&!ext[2]&&!ext[3],two:ext[0]&&ext[1]&&!ext[2]&&!ext[3],
    palm:ext.every(Boolean)&&d(4,5)/size>.55&&pinch>.8,fist:!ext.some(Boolean)&&open<.18&&reach<1.2}}
// Keeps each hand's identity from frame to frame, smooths its joints and admits when it cannot see it.
class Tracker{constructor(){this.tracks=[];this.next=1;this.lost=[]}
  update(found,t,vw,vh,profile){
    this.lost=[];const usable=found.filter(h=>(h.score??1)>=.5&&dist(h.lm[0],h.lm[9],vw,vh)>vh*.05&&h.lm.filter(inFrame).length>=12);
    const pairs=[];
    for(const k of this.tracks){const dt=(t-k.seen)/1000;
      const px=k.wrist.x+k.vel.x*Math.min(dt,.2),py=k.wrist.y+k.vel.y*Math.min(dt,.2);
      usable.forEach((h,i)=>{const far=Math.hypot(h.lm[0].x-px,(h.lm[0].y-py)*vh/vw),swap=h.label&&h.label!==k.side?.06:0;
        if(far<.28+dt*.4)pairs.push([far+swap,k,i])})}
    pairs.sort((a,b)=>a[0]-b[0]);const usedK=new Set(),usedI=new Set(),match=new Map();
    for(const[,k,i]of pairs)if(!usedK.has(k)&&!usedI.has(i)){usedK.add(k);usedI.add(i);match.set(k,i)}
    usable.forEach((h,i)=>{if(usedI.has(i))return;const k={id:this.next++,born:t,seen:t,wrist:{x:h.lm[0].x,y:h.lm[0].y},vel:{x:0,y:0},votes:[],side:h.label,filters:h.lm.map(()=>[new Euro(),new Euro()])};
      this.tracks.push(k);match.set(k,i);usedK.add(k)});
    const minCut=3.2-profile.smoothing*2.8,beta=14-profile.smoothing*8;
    for(const k of this.tracks){
      if(!match.has(k)){k.state="coasting";continue}
      const h=usable[match.get(k)],dt=Math.min(Math.max((t-k.seen)/1000,.008),.1);
      // Coming back after a gap: start the smoothing afresh rather than sliding in from the old spot.
      if(t-k.seen>150)k.filters=h.lm.map(()=>[new Euro(),new Euro()]);
      const vx=(h.lm[0].x-k.wrist.x)/dt,vy=(h.lm[0].y-k.wrist.y)/dt;k.vel={x:k.vel.x*.5+vx*.5,y:k.vel.y*.5+vy*.5};k.speed=Math.hypot(k.vel.x,k.vel.y*vh/vw);
      k.wrist={x:h.lm[0].x,y:h.lm[0].y};k.seen=t;k.state="tracked";k.score=h.score??1;
      // Left or right is decided by the last twenty pictures, so one wrong label changes nothing.
      if(h.label){k.votes.push(h.label);if(k.votes.length>20)k.votes.shift();k.side=k.votes.filter(v=>v==="Left").length*2>k.votes.length?"Left":"Right"}
      k.lm=h.lm.map((p,i)=>({x:k.filters[i][0].step(p.x,dt,minCut,beta),y:k.filters[i][1].step(p.y,dt,minCut,beta),z:p.z||0,seen:inFrame(p)}))}
    this.tracks=this.tracks.filter(k=>{if(t-k.seen<=(+profile.lostMs||500))return true;this.lost.push(k);return false});
    return this.tracks}}
// A pinch with separate on and off levels and a short wait, so a flicker never counts.
class Pinch{constructor(){this.on=false;this.since=0;this.blocked=false}
  // Stop holding, and wait to see the fingers apart before another pinch can begin.
  block(){this.on=false;this.since=0;this.blocked=true}
  step(value,t,profile,allowed){
    if(this.blocked){if(value>profile.pinchOff&&value<2)this.blocked=false;return ""}
    const want=this.on?value>profile.pinchOff:value<profile.pinchOn&&allowed;
    if(!want)this.since=0;else{this.since=this.since||t;if(t-this.since>=(this.on?80:60)){this.on=!this.on;this.since=0;return this.on?"start":"end"}}
    return ""}}
// Camera position to screen position. "hand" keeps the pointer on your fingertip in the picture.
function mapPoint(x,y,vw,vh,W,H,profile){let sx,sy;
  if(profile.mode==="area"&&profile.area){const a=profile.area;sx=(1-(x-a.x0)/(a.x1-a.x0))*W;sy=(y-a.y0)/(a.y1-a.y0)*H}
  else{const s=Math.max(W/vw,H/vh);sx=W/2+(.5-x)*vw*s;sy=H/2+(y-.5)*vh*s}
  const g=profile.sensitivity;return[(sx-W/2)*g+W/2,(sy-H/2)*g+H/2]}
// Which body points are really seen, which the model is only guessing, and which it cannot see.
const BODY={shoulders:[11,12],elbows:[13,14],wrists:[15,16],torso:[11,12,23,24],knees:[25,26],ankles:[27,28]};
const landmarkState=p=>!p||!inFrame(p)||(p.visibility??0)<.3?"unavailable":(p.visibility??0)<.65?"inferred":"visible";
function bodyState(pose){return Object.fromEntries(Object.entries(BODY).map(([n,ids])=>{const s=ids.map(i=>landmarkState(pose?.[i]));
  return[n,s.every(v=>v==="visible")?"visible":s.every(v=>v==="unavailable")?"unavailable":s.some(v=>v==="visible")?"partly visible":"inferred"]}))}
return{Euro,DEFAULTS,features,Tracker,Pinch,mapPoint,landmarkState,bodyState,dist,inFrame}})();
if(typeof module!=="undefined")module.exports=TrackCore;
