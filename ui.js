// Sterling: the 3D core, the backdrop, moving screens with the mouse, shortcuts and the specialist board.

// ---- Agents ----
// Each: name, speciality, colour shift, what to bring them, an example.
const AGENTS={sterling:["Sterling","Coordinator, checker and mentor",0,"Everyday questions, checking the others and making the final call","what should I do first today"],
  atlas:["Atlas","Business strategy and money",-.06,"Pricing, offers, finding clients, cash flow","how should I price a monthly retainer"],
  harvey:["Harvey","Negotiation, hiring and wording",0,"Client messages, chasing payment, objections, contract wording","write a polite chaser for a late invoice"],
  nexus:["Nexus","AI, automation and technical systems",.05,"Websites, tools, automations, fixing errors","how could I automate my lead follow-ups"],
  titan:["Titan","Fitness, nutrition and recovery",-.1,"Training around gym and football, food, sleep","plan my recovery after Saturday football"]};
const GROUPS=[["In charge",["sterling"]],["Your business",["atlas","harvey"]],["Tech",["nexus"]],["You",["titan"]]];
let agent=AGENTS[get("agent")]?get("agent"):"sterling",working="";
let said=read("agent-last",{});
function setAgent(k){agent=k;put("agent",k);$("#q").placeholder="Ask "+AGENTS[k][0]+" or give an order\u2026";drawAgents()}
function drawAgents(){const box=$("#board");box.textContent="";
  for(const[title,keys]of GROUPS){box.append(el("h3",title,"agroup"));for(const k of keys){const[name,role]=AGENTS[k];const r=el("div",undefined,"agent"+(k===agent?" on":"")),g=el("div",undefined,"grow"),b=el("button",k===agent?"Answering":"Choose "+name);
    g.append(el("strong",name),el("span",role),el("small","Best for: "+AGENTS[k][3]+".","best"));
    const ex=el("button","\u201c"+AGENTS[k][4]+"\u201d","copy");ex.title="Put this in the box";ex.onclick=()=>{$("#q").value=(k==="sterling"?"":"ask "+name+" ")+AGENTS[k][4];$("#q").focus()};g.append(ex);
    r.title="Best for: "+AGENTS[k][3]+". Type /"+k+" and your question.";g.append(el("code","/"+k,"slash"));const last=said[k];g.append(el("small",working.split(",").includes(k)?"Working on your question":last?"Answered "+last.at+": "+last.text:"Ready. Nothing asked yet.",working.split(",").includes(k)||last?"":"idle"));
    b.disabled=k===agent;b.onclick=()=>{setAgent(k);say(name+" is answering now, sir.")};
    r.append(el("i",name[0]),g,b);box.append(r)}}}
function agentCommand(q){let m;
  // Two or more of them on one question, then Sterling checks what they said.
  if(m=q.match(/^(?:(?:ask|get) )?(atlas|harvey|nexus|titan)(?: and |, ?| & )(atlas|harvey|nexus|titan)(?: to)?[,:]? +(.+)$/i)){if(m[1].toLowerCase()!==m[2].toLowerCase()){teamAsk(m[3],[m[1].toLowerCase(),m[2].toLowerCase()]);return true}}
  if(m=q.match(/^(?:(?:ask|get) )?(?:the |my )?(?:team|board|agents|specialists)(?: work on| help(?: me)?(?: with)?)?[,:]? +(.+)$/i)){teamAsk(m[1]);return true}
  if(m=q.match(/^(?:(?:ask|get|have) (sterling|atlas|harvey|nexus|titan|claude|chat ?gpt) (?:to )?)?(?:double[- ]?)?check (?:that|this|it|the last (?:one|answer))(?: (?:with|using) (sterling|atlas|harvey|nexus|titan|claude|chat ?gpt))?$/i)){checkLast((m[1]||m[2]||"").toLowerCase().replace(/ /g,""));return true}
  if(m=q.match(/^(?:switch to|talk to|use|get) (sterling|atlas|harvey|nexus|titan)$/i)){const k=m[1].toLowerCase();setAgent(k);say(AGENTS[k][0]+" is answering now, sir.");return true}
  if(m=q.match(/^(?:ask )?(atlas|harvey|nexus|titan)[,:]?\s+(.+)$/i)){ask(m[2],undefined,m[1].toLowerCase());return true}
  if(/^(show |open )?(the |my )?(agents|board|specialists|team)$/i.test(q)){open_("agents");say("Your board, sir.");return true}
  return false}
setAgent(agent);

// ---- Slash commands: /harvey chase this invoice ----
const SLASH=[...Object.entries(AGENTS).map(([k,a])=>[k,a[1],true]),["team","Two specialists answer, Sterling checks",true],["agents","Show all the agents"],["today","Your tasks"],["money","Money, bills and limits"],["leads","Meridian leads"],["chat","The conversation"],["memory","What Sterling remembers"],["files","Your folders"],["keyboard","On-screen keyboard"],["help","What you can say"]];
function slashCommand(q){const m=q.match(/^\/([a-z]+)(?:\s+([\s\S]+))?$/i);if(!m)return false;const k=m[1].toLowerCase(),rest=m[2]?.trim();
  if(AGENTS[k]){if(rest&&window.leadFinder?.(rest,k));else if(rest)ask(rest,undefined,k);else{setAgent(k);say(AGENTS[k][0]+" is answering now, sir.")}}
  else if(k==="team"){if(rest)teamAsk(rest);else say("Put your question after slash team, sir.")}
  else if(k==="help"){open_("agents");const box=$("#slash");box.hidden=false;fillSlash("");say("These are the slash commands, sir.")}
  else if(SLASH.some(x=>x[0]===k))command({leads:"show leads",today:"show today",money:"show money",chat:"show chat",memory:"show memory",agents:"show agents",files:"show my files",keyboard:"keyboard"}[k]);
  else say("I do not have a command called "+k+", sir. Type a slash to see them.");
  return true}
function fillSlash(typed){const box=$("#slash");box.textContent="";
  for(const[k,what,takes]of SLASH.filter(x=>x[0].startsWith(typed)).slice(0,8)){const b=el("button");b.type="button";b.append(el("span","/"+k),el("small",what));
    b.onclick=()=>{box.hidden=true;if(takes){$("#q").value="/"+k+" ";$("#q").focus()}else{$("#q").value="";slashCommand("/"+k)}};box.append(b)}
  box.hidden=!box.childElementCount}
$("#q").addEventListener("input",()=>{const m=$("#q").value.match(/^\/([a-z]*)$/i);if(m)fillSlash(m[1].toLowerCase());else $("#slash").hidden=true});
$("#cmd").addEventListener("submit",()=>{$("#slash").hidden=true});
$("#q").addEventListener("keydown",e=>{if(e.key==="Escape")$("#slash").hidden=true});

// ---- The core: a glass sphere with light moving inside it. Drag to spin it, click to talk. ----
(()=>{const cv=$("#orb"),still=matchMedia("(prefers-reduced-motion: reduce)");
  const PACE={ready:.16,wake:.22,listening:.55,processing:1.3,speaking:.8,error:.06,offline:0};
  let yaw=.6,pitch=-.25,vy=0,vx=0,t=0,drawn=0,drag=null,beat=0;
  window.sterlingBeat=()=>beat=1;
  cv.title="Drag to spin. Click to talk.";cv.style.touchAction="none";
  cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,far:0};vx=vy=0;cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.far+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;vy=dx*.012;vx=dy*.012;yaw+=vy;pitch=Math.max(-1.2,Math.min(1.2,pitch+vx))};
  cv.onpointerup=()=>{if(drag&&drag.far<6)$("#mic").click();drag=null};cv.onpointercancel=()=>drag=null;
  let tint="",rgb=[.47,.84,.64];
  const colour=()=>{const v=getComputedStyle(document.documentElement).getPropertyValue("--glow");if(v!==tint){tint=v;rgb=v.split(",").map(n=>n/255)}return rgb};
  const gl=cv.getContext("webgl",{premultipliedAlpha:true,antialias:true});
  let paint;
  if(gl){
    const build=(vs,fs)=>{const p=gl.createProgram();for(const[type,src]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(s));gl.attachShader(p,s)}gl.linkProgram(p);return p};
    const ball=build("attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}",
    `precision mediump float;varying vec2 v;uniform vec3 c;uniform float t,glow,dim;uniform mat3 m;
    float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    void main(){vec2 q=v/.72;float r=length(q);vec3 col=vec3(0.);float a=0.;
      float halo=exp(-max(r-1.,0.)*7.)*.34*glow*smoothstep(1.47,1.05,r);
      if(r<1.){float z=sqrt(1.-r*r);vec3 light=vec3(0.);
        for(int i=0;i<34;i++){float d=z-float(i)/33.*2.*z;vec3 p=m*vec3(q,d);
          float w=n(p*1.7+vec3(0.,t*.45,0.));float f=n(p*2.6+w*1.9+vec3(t*.3,0.,-t*.2));
          float thread=pow(max(0.,1.-abs(f-.5)*6.),3.)+.45*pow(max(0.,1.-abs(w-.52)*9.),4.);float core=exp(-dot(p,p)*9.);
          light+=(c*thread*.75*(1.2-dot(p,p))+mix(c,vec3(1.),.6)*core*1.25)*(2.*z/34.)*glow;}
        float fres=pow(1.-z,2.6);vec3 nrm=vec3(q,z);
        float spec=pow(max(dot(nrm,normalize(vec3(-.45,.55,.7))),0.),48.);
        col=vec3(.012,.04,.03)+light+c*fres*.85+vec3(spec*.45);a=1.;
        float edge=smoothstep(1.,.985,r);col=mix(c*.8,col,edge);}
      else{col=c*halo;a=halo;}
      float l=dot(col,vec3(.33));col=mix(col,vec3(l),dim);gl_FragColor=vec4(col,a);}`);
    const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const U=(p,n)=>gl.getUniformLocation(p,n),A=p=>gl.getAttribLocation(p,"p");
    paint=(mat,glow,dim)=>{const c=colour();gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(ball);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(A(ball));gl.vertexAttribPointer(A(ball),2,gl.FLOAT,false,0,0);
      gl.uniform3fv(U(ball,"c"),c);gl.uniform1f(U(ball,"t"),t);gl.uniform1f(U(ball,"glow"),glow);gl.uniform1f(U(ball,"dim"),dim);gl.uniformMatrix3fv(U(ball,"m"),false,mat);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
  }else{const g=cv.getContext("2d");// no graphics acceleration: a still, plain sphere
    paint=(mat,glow)=>{const c=colour().map(n=>n*255|0),w=cv.width/2,f=g.createRadialGradient(w+30,w+40,4,w,w,w*.68);
      f.addColorStop(0,"rgba("+c+","+.9*glow+")");f.addColorStop(.5,"rgba("+c+",.2)");f.addColorStop(1,"#04100b");g.clearRect(0,0,cv.width,cv.width);g.fillStyle=f;g.beginPath();g.arc(w,w,w*.68,0,7);g.fill()}}
  const loop=now=>{requestAnimationFrame(loop);const ar=document.body.classList.contains("ar"),small=ar||document.body.classList.contains("busy");
    if(now-drawn<(tracking?125:small?66:33))return;
    // Only draw as many pixels as are on screen, so the small core costs almost nothing.
    const size=Math.min(640,Math.round(cv.clientWidth*Math.min(devicePixelRatio,1.5)));if(!size)return;if(cv.width!==size)cv.width=cv.height=size;const dt=Math.min((now-drawn)/1000,.1);drawn=now;const s=document.body.dataset.s||"ready";
    if(!still.matches){const pace=PACE[s]??.16;t+=dt*(pace*1.6+beat*1.2);yaw+=dt*pace*.5;if(!drag){yaw+=vy;vy*=.93;pitch+=vx;vx*=.9;pitch+=(-.25-pitch)*.01}}
    beat*=.86;
    const breathe=still.matches?0:Math.sin(now/1100)*.06,glow=(s==="offline"?.45:1)+breathe+beat*.45+(s==="listening"?.2:0);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    paint(new Float32Array([cy,sy*sp,-sy*cp, 0,cp,sp, sy,-cy*sp,cy*cp]),glow,s==="offline"?.8:0)};
  requestAnimationFrame(loop)})();

// ---- Backdrop: a moonlit mountain range under northern lights ----
(()=>{const cv=$("#aurora"),scene=$("#scene"),layers=[$("#mfar"),$("#mmid"),$("#mnear")],still=matchMedia("(prefers-reduced-motion: reduce)");
  const set={quality:"auto",aurora:1,bright:1,speed:1,parallax:true,calm:false};try{Object.assign(set,JSON.parse(get("scene"))||{})}catch(e){}
  set.quality={full:"auto",reduced:"balanced"}[set.quality]||set.quality;
  let lowered=0,software=false,t=40,last=0,mx=0,my=0,px=0,py=0,draw=null,gl=null,slow=0,prev=0,timer=0;
  // Auto starts high and steps down if this computer cannot keep up; it never steps back up, so it cannot flicker between them.
  const level=()=>set.quality==="static"||set.calm||still.matches?"static":set.quality!=="auto"?set.quality:software||lowered>2?"static":["high","balanced","low"][lowered];
  const mode=()=>({high:"full",balanced:"reduced",low:"reduced",static:"static"})[level()];
  let painted=0;
  const blue=()=>document.documentElement.dataset.theme==="blue";

  // The mountains are painted once for the size of the window, so they never stretch or repeat.
  const rand=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967295};
  const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),a=rand(i,j),b=rand(i+1,j),c=rand(i,j+1),d=rand(i+1,j+1);return a+(b-a)*u+(c-a+(a-b+d-c)*u)*v};
  const fbm=(x,y,n)=>{let s=0,a=.5;for(let k=0;k<n;k++){s+=a*noise(x,y);x=x*2.07+11.3;y=y*2.07+5.1;a*=.5}return s};
  // Summits as fractions of the window. The tall ones sit to the sides, away from the core and the words.
  const RANGES=[
    {peaks:[[0,.64],[.07,.57],[.15,.63],[.27,.66],[.37,.61],[.47,.67],[.58,.65],[.67,.59],[.73,.62],[.84,.52],[.91,.6],[1,.56]],rough:.035,seed:3,rock:[22,52,56],mist:[24,62,56],rim:[120,190,180],light:20},
    {peaks:[[0,.67],[.055,.58],[.11,.49],[.15,.56],[.21,.63],[.3,.73],[.41,.71],[.52,.75],[.62,.72],[.71,.65],[.765,.54],[.8,.47],[.835,.55],[.9,.6],[.95,.56],[1,.66]],rough:.07,seed:19,rock:[9,27,30],mist:[14,42,38],rim:[150,215,200],light:30},
    {peaks:[[0,.76],[.09,.8],[.2,.86],[.31,.84],[.45,.91],[.57,.88],[.68,.9],[.79,.84],[.9,.79],[1,.82]],rough:.03,seed:41,rock:[2,10,11],mist:[2,8,9],rim:[60,120,105],light:7}];
  function ridge(r,u,aspect){const p=r.peaks;let i=1;while(i<p.length-1&&p[i][0]<u)i++;const[x0,y0]=p[i-1],[x1,y1]=p[i],f=Math.min(Math.max((u-x0)/(x1-x0),0),1);
    const x=u*aspect;return y0+(y1-y0)*(f*.75+f*f*(3-2*f)*.25)+(fbm(x*5+r.seed,r.seed,5)-.47)*r.rough*1.6+(1-Math.abs(noise(x*17+r.seed,3)*2-1))*r.rough*-.18}
  function paintRange(c,r,W,H,pad){const k=Math.min(1,1280/W),w=Math.round((W+pad*2)*k),h=Math.round((H+pad*2)*k);c.width=w;c.height=h;
    const g=c.getContext("2d"),img=g.createImageData(w,h),d=img.data,tint=blue()?[.75,.95,1.25]:[1,1,1],aspect=W/H;
    const top=new Float32Array(w+2);for(let x=0;x<w+2;x++)top[x]=(ridge(r,(x/k-pad)/W,aspect)*H+pad)*k;
    const unit=H*k;
    for(let x=0;x<w;x++){const y0=top[x],slope=(top[x+1]-top[Math.max(x-1,0)])/2;
      for(let y=Math.max(0,Math.floor(y0));y<h;y++){const depth=(y-y0)/unit,u=x/unit,v=y/unit;
        // Spurs and gullies run down and away from the summits; the side facing the moon catches light.
        const warp=fbm(u*5+r.seed,v*5,3)*.9,a=fbm((u+warp*.22+depth*.35)*17+r.seed,v*7,4),b=fbm((u+.006+warp*.22+depth*.35)*17+r.seed,v*7,4);
        const face=Math.max(-.6,Math.min(1,(a-b)*16+slope*.35)),lit=Math.max(face,0)*Math.exp(-depth/.13),shade=Math.min(face,0)*Math.exp(-depth/.2)*.35;
        const grain=(noise(x*.6,y*.6)-.5)*3,fog=Math.min(Math.max((depth-.035+(a-.45)*.06)/.2,0),1),edge=Math.exp(-(y-y0)/(1.6*k))*Math.max(.25+slope*.6,0);
        const o=(y*w+x)*4;for(let n=0;n<3;n++){let col=r.rock[n]*(1+shade)+lit*r.light*[.7,1,.98][n]+grain;col+=(r.mist[n]-col)*fog*fog*(3-2*fog);col+=(r.rim[n]-col)*Math.min(edge,.55);d[o+n]=col*tint[n]}
        d[o+3]=Math.min(1,y-y0+1)*255}}
    g.putImageData(img,0,0)}
  function mountains(){const pad=40,from=performance.now();layers.forEach((c,i)=>paintRange(c,RANGES[i],innerWidth,innerHeight,pad));painted=Math.round(performance.now()-from)}

  const FRAG=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float t,blue,power,detail;uniform vec2 res;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=.5*n(p)+.25*n(p*2.03+7.)+.125*n(p*4.1+3.);if(detail>.5)s+=.0625*n(p*8.3);return s;}
// One curtain. Its lower edge is folded; upright rays are tied to the folded shape, so they drift with it.
float fold(float x,float seed){return (fbm(vec2(x*1.25+seed,t*.014+seed))-.5)*.75+.14*sin(x*2.3+t*.031+seed*1.7)+.06*sin(x*5.1-t*.047+seed);}
vec3 curtain(vec2 uv,float x,float base,float slope,float amp,float tall,float mid,float wide,float seed){
 float f=fold(x,seed),xx=x+f*.55;
 // Where the sheet turns edge-on it looks denser.
 float turn=clamp(abs(fold(x+.04,seed)-f)*9.,0.,1.);
 float edge=base+slope*(uv.x-mid)+amp*sin(xx*2.4+t*.043+seed)+amp*.5*sin(xx*5.3-t*.061+seed*2.)+(fbm(vec2(xx*2.2+seed,t*.022))-.5)*.14;
 float d=edge-uv.y;
 float lean=xx+d*.11;
 float broad=smoothstep(.2,.82,fbm(vec2(lean*3.1+seed,t*.019)));
 float rays=smoothstep(.22,.8,n(vec2(lean*17.+seed*3.,t*.11))*.65+n(vec2(lean*37.-seed,t*.17))*.35);
 float fine=detail>.5?.62+.76*n(vec2(lean*84.+seed,t*.23)):1.;
 float height=tall*(.35+1.1*rays*(.4+broad));
 float body=smoothstep(-.012,.016,d)*exp(-max(d,0.)/height)*(.16+1.05*rays*fine);
 float hem=exp(-pow((d-.012)/.017,2.))*(.35+.5*rays);
 float glow=exp(-abs(d-.05)/.11)*.09;
 float swell=smoothstep(.16,.8,fbm(vec2(xx*1.15-t*.017+seed,t*.009)))*1.65;
 float env=exp(-pow((uv.x-mid)/wide,2.));
 vec3 emerald=vec3(.02,.68,.34),mint=vec3(.5,1.,.68),cyan=vec3(.06,.55,.66);
 vec3 col=mix(emerald,mint,exp(-abs(d-.012)/.028)*.85);
 col=mix(col,cyan,clamp((d/height-.55)*.55,0.,.8)+smoothstep(.62,.8,n(vec2(xx*1.1+seed,t*.01)))*.35);
 return col*(body+hem+glow)*(.75+.65*turn)*swell*env;}
void main(){vec2 uv=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y);float x=uv.x*res.x/res.y;
 vec3 c=mix(vec3(.005,.013,.025),vec3(.018,.075,.068),smoothstep(.02,.74,uv.y));
 c+=vec3(.045,.075,.09)*exp(-pow((uv.x-.88)/.3,2.)-pow((uv.y-.06)/.28,2.));
 // A long sweep climbing to the right, a nearer fold on the left and a faint far one.
 vec3 a=curtain(uv,x,.34,-.2,.04,.13,.72,.36,5.)*.95
       +curtain(uv,x,.45,.1,.07,.17,.17,.24,2.)*.85
       +curtain(uv,x,.27,-.07,.05,.09,.48,.5,11.)*.3;
 if(detail>.5)a+=curtain(uv,x,.54,-.04,.03,.06,.9,.2,23.)*.34;
 // Kept low behind the greeting and the core so words stay easy to read.
 a*=1.-.62*exp(-pow((uv.x-.5)/.2,2.)-pow((uv.y-.27)/.22,2.));
 a*=power;
 // Roll off the highlights by brightness, which keeps the colour and the rays inside them.
 float l=max(a.r,max(a.g,a.b));a*=(1.-exp(-l*1.35))/max(l,.0001);
 a=mix(a,a.rbg*vec3(.8,.8,1.2),blue);
 float star=0.;vec2 g=gl_FragCoord.xy/(res.x/62.),id=floor(g);float s=h(id);
 if(s>.8){vec2 at=vec2(h(id+3.1),h(id+7.7))*.8+.1;float dist=length(g-id-at)*res.x/62.;float m=h(id+9.);
  star=smoothstep(1.35,.2,dist)*(.12+.88*m*m*m);if(s>.96)star*=.88+.12*sin(t*(.6+m*1.3)+s*700.);}
 c+=vec3(.78,.87,.93)*star*smoothstep(.68,.28,uv.y)*(1.-clamp(a.g*1.7,0.,.9));
 c=1.-(1.-c)*(1.-clamp(a,0.,1.));
 c+=vec3(.022,.065,.054)*exp(-pow((uv.y-.66)/.085,2.))*(.6+.8*fbm(vec2(x*2.-t*.01,uv.y*9.)));
 if(blue>.5)c*=vec3(.85,.95,1.15);
 c+=(h(gl_FragCoord.xy)-.5)/190.;
 gl_FragColor=vec4(c,1.);}`;
  function setup(){gl=cv.getContext("webgl",{antialias:false,powerPreference:"low-power",preserveDrawingBuffer:false});if(!gl)return;
    const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s},pr=gl.createProgram();
    gl.attachShader(pr,sh(gl.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){console.warn("Sky:",gl.getProgramInfoLog(pr));return}
    // Drawn by the processor rather than a graphics chip, a moving sky would slow everything else down.
    const who=gl.getExtension("WEBGL_debug_renderer_info");software=/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(who?who.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
    gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const at=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
    const u=Object.fromEntries(["t","blue","power","detail","res"].map(n=>[n,gl.getUniformLocation(pr,n)]));
    draw=()=>{const q=level(),k=Math.min(1,({high:1280,balanced:800,low:520,static:software?800:1280})[q]/innerWidth),w=Math.round(innerWidth*k),h=Math.round(innerHeight*k);
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h)}
      gl.uniform2f(u.res,w,h);gl.uniform1f(u.t,t);gl.uniform1f(u.blue,blue()?1:0);gl.uniform1f(u.power,set.aurora);gl.uniform1f(u.detail,q==="low"?0:1);gl.drawArrays(gl.TRIANGLES,0,3)}}
  function shift(){layers.forEach((c,i)=>c.style.transform=`translate(${(-px*[10,22,40][i]).toFixed(1)}px,${(-py*[5,10,18][i]).toFixed(1)}px)`)}
  // One still picture, for reduced or static settings and after anything changes.
  function refresh(){document.body.classList.toggle("calm",set.calm);scene.style.filter=set.bright===1?"":"brightness("+set.bright+")";if(!set.parallax||mode()==="static"){px=py=0;shift()}draw?.()}
  function loop(now){requestAnimationFrame(loop);const gap=now-prev;prev=now;const m=mode();
    // Nothing moves while the camera is busy, the window is hidden or a still background was chosen.
    if(tracking||document.hidden||m==="static"){slow=0;return}
    const q=level();if(now-last<({high:32,balanced:40,low:80})[q])return;
    const step=Math.min((now-last)/1000,.1);last=now;
    // Calmer while you are working in a screen.
    t+=step*set.speed*(document.body.classList.contains("busy")||document.body.classList.contains("ar")?.55:1);
    draw?.();
    if(set.parallax){const ease=1-Math.exp(-step*3);px+=(mx-px)*ease;py+=(my-py)*ease;shift()}
    // Only repeated long frames count, so one hiccup changes nothing.
    slow=gap>30?slow+Math.min(gap,250):Math.max(slow-gap,0);if(slow>2500&&set.quality==="auto"){lowered++;slow=0;refresh()}}
  addEventListener("pointermove",e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});
  addEventListener("resize",()=>{refresh();clearTimeout(timer);timer=setTimeout(()=>{mountains();refresh()},200)});
  new MutationObserver(()=>{mountains();refresh()}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  still.addEventListener?.("change",refresh);
  document.querySelectorAll("[data-scene]").forEach(i=>{const key=i.dataset.scene;if(i.type==="checkbox")i.checked=set[key];else i.value=set[key];
    i.oninput=i.onchange=()=>{set[key]=i.type==="checkbox"?i.checked:i.type==="range"?+i.value:i.value;if(key==="quality"){lowered=0;slow=0}put("scene",JSON.stringify(set));refresh()}});
  window.sceneState=()=>({...set,level:level(),mode:mode(),time:t,paintMs:painted});
  setup();refresh();setTimeout(()=>{mountains();refresh()},30);requestAnimationFrame(loop)})();

// ---- Desk: floating screens without the camera, moved and resized with the mouse ----
function deskMarks(){const on=document.body.classList.contains("ar");$("#desk").textContent=on&&!tracking?"Close desk":"Desk";$("#desk").classList.toggle("on",on&&!tracking)}
$("#desk").onclick=()=>{if(!document.body.classList.contains("ar")){arStart();for(const[k,w]of Object.entries(WINS))w.hidden=!["weather","notes","today","chat"].includes(k);say("Your desk, sir. Drag a screen by its title.")}else if(tracking)say("The screens are already floating, sir.");else arStop()};
new MutationObserver(deskMarks).observe(document.body,{attributes:true,attributeFilter:["class"]});
addEventListener("pointerdown",e=>{if(e.button||!document.body.classList.contains("ar"))return;const w=e.target.closest(".win");if(!w)return;front(w);
  const r=w.getBoundingClientRect(),corner=e.clientX>r.right-28&&e.clientY>r.bottom-28;
  if(!corner&&(e.clientY>r.top+58||e.target.closest("button,input,select,textarea,a,canvas,label")))return;
  e.preventDefault();const x=e.clientX,y=e.clientY,g=corner?null:dragStart(w,x,y);w.classList.add("held");
  const move=m=>{if(g)dragMove(g,m.clientX,m.clientY);else setBox(w,r.left,r.top,r.width+m.clientX-x,r.height+m.clientY-y)};
  const up=()=>{for(const n of["pointerup","pointercancel","blur"])removeEventListener(n,up);removeEventListener("pointermove",move);dragEnd(w)};
  addEventListener("pointermove",move);for(const n of["pointerup","pointercancel","blur"])addEventListener(n,up)});

// ---- An on-screen keyboard you can type on with your hands ----
(()=>{const box=el("div");box.id="kb";box.hidden=true;box.setAttribute("role","group");box.setAttribute("aria-label","On-screen keyboard");
  const line=el("div","","kbline");box.append(line);let target=null,last=null,shift=false;
  const field=e=>e?.matches?.("textarea,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=file],[type=range],[type=password])");
  addEventListener("focusin",e=>{if(field(e.target))last=e.target});
  const show=()=>{const v=target.value;line.textContent=v?v.slice(-70):target.placeholder||target.getAttribute("aria-label")||"Type here"};
  function put_(text,back){const v=target.value;let a=target.selectionStart,b=target.selectionEnd;if(a==null||b==null)a=b=v.length;
    if(back&&a===b)a=Math.max(a-1,0);target.value=v.slice(0,a)+text+v.slice(b);try{target.setSelectionRange(a+text.length,a+text.length)}catch(e){}
    target.dispatchEvent(new Event("input",{bubbles:true}));show()}
  function send(){if(target.matches("textarea"))return put_("\n");target.dispatchEvent(new Event("change",{bubbles:true}));target.form?.requestSubmit();show()}
  const letters=[];
  for(const keys of["1234567890","qwertyuiop","asdfghjkl'",["Shift",..."zxcvbnm","Delete letter"],["Close",",","?","Space",".","@","-","Enter"]]){const row=el("div","","kbrow");box.append(row);
    for(const k of keys){const b=el("button",k==="Delete letter"?"\u232b":k);b.type="button";b.dataset.k=k;if(k.length>1)b.className="wide";if(/^[a-z]$/.test(k))letters.push(b);
      b.onclick=()=>{if(k==="Close")return window.keyboard(false);if(k==="Shift"){shift=!shift;b.classList.toggle("on",shift);letters.forEach(x=>x.textContent=shift?x.dataset.k.toUpperCase():x.dataset.k);return}
        if(k==="Delete letter")return put_("",true);if(k==="Enter")return send();if(k==="Space")return put_(" ");
        put_(shift?k.toUpperCase():k);if(shift&&/[a-z]/.test(k))box.querySelector('[data-k="Shift"]').click()};row.append(b)}}
  // Pressing a key must not take the cursor out of the box you are typing into.
  box.addEventListener("pointerdown",e=>e.preventDefault());document.body.append(box);
  new MutationObserver(()=>box.classList.toggle("up",tracking)).observe($("#trk"),{attributes:true,childList:true});
  window.keyboard=(open,into)=>{if(!open){box.hidden=true;document.body.classList.remove("typing");return}
    const here=document.activeElement;target=into||(field(here)?here:last&&last.getClientRects().length?last:$("#q"));box.hidden=false;box.classList.toggle("up",tracking);document.body.classList.add("typing");target.focus({preventScroll:true});show()};
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!box.hidden)window.keyboard(false)});
  // What you can say: "keyboard", "close keyboard", and "click that" while pointing.
  window.kbVoice=l=>{
    if(/^((bring up|pull up|show|open|give me)( me)? )?(the |a )?keyboard( up)?$|^(i want to|let me) type$/.test(l)){window.keyboard(true);
      if(tracking&&!active)setActive(true,"quiet");say(tracking?"Keyboard up, sir. Point and hold, or pinch a key.":"Keyboard up, sir. Turn on Tracking to type with your hands.");return true}
    if(/^(close|hide|put away|get rid of|dismiss)( the)? keyboard$/.test(l)){window.keyboard(false);say("Keyboard away.");return true}
    if(/^(click|press|tap|select)( on)?( that| it| this| here)?$/.test(l)){const at=tracking&&finger();if(at){press(at[0],at[1]);cursors.forEach(c=>{c.spent={x:c.x,y:c.y}})}else say("Point at something first, sir.");return true}
    return false}})();

// ---- Menu marker and keyboard shortcuts ----
// The header can wrap in a narrow window; the side menu starts wherever it ends.
new ResizeObserver(()=>document.documentElement.style.setProperty("--head",$("header").offsetHeight+"px")).observe($("header"));
function ink(){const b=$("#rail button.on"),i=$("#ink");i.style.opacity=b?1:0;if(b){i.style.height=b.offsetHeight-16+"px";i.style.transform="translateY("+(b.offsetTop+8)+"px)"}}
new MutationObserver(()=>requestAnimationFrame(ink)).observe($("#rail"),{subtree:true,attributes:true,attributeFilter:["class"]});addEventListener("resize",ink);setTimeout(ink,50);
const SCREENS=["today","meridian","money","review","agents","chat","memory"];
addEventListener("keydown",e=>{const typing=e.target.closest?.("input,textarea,select,canvas");
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#q").focus();return}
  if(e.key==="Escape"){if($("#settings").open)$("#settings").open=false;else if(typing)e.target.blur();else if(!document.body.classList.contains("ar"))home();return}
  if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==="1"&&!document.body.classList.contains("ar"))home();else if(SCREENS[e.key-2])open_(SCREENS[e.key-2])});

// ---- Voice controls ----
for(const[id,def]of[["rate",1.04],["pitch",.96]]){const s=$("#"+id);s.value=get(id)||def;s.oninput=()=>put(id,s.value)}
$("#try").onclick=e=>{e.preventDefault();say("Good evening, sir. All systems are ready. What would you like to do first?")};

// ---- Bills and spending limits. Sterling gets a payment ready; you are the one who pays. ----
(()=>{let bills=read("bills",[]),rules=read("money-rules",{});
  const save=()=>{put("bills",JSON.stringify(bills));put("money-rules",JSON.stringify(rules));draw_()};
  const month=()=>day().slice(0,7),ordinal=n=>n+(["th","st","nd","rd"][n%100>10&&n%100<14?0:n%10]||"th");
  function daysLeft(b){const now=new Date(),last=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();return Math.min(b.day,last)-now.getDate()}
  const state=b=>b.paid===month()?"paid this month":daysLeft(b)<0?"overdue since the "+ordinal(b.day):daysLeft(b)===0?"due today":daysLeft(b)<=3?"due in "+daysLeft(b)+(daysLeft(b)===1?" day":" days"):"due on the "+ordinal(b.day);
  const soon=()=>bills.filter(b=>b.paid!==month()&&daysLeft(b)<=3);
  const spent=()=>records.filter(r=>r.kind==="out"&&r.date.startsWith(month())).reduce((t,r)=>t+r.amount,0);
  const web=u=>{try{const a=new URL(u);return a.protocol==="https:"&&!a.username&&!a.password?a:null}catch(e){return null}};
  // The payment card: who, how much and where. The only button that goes there is one you press.
  function ready(b){const box=$("#paybox");box.textContent="";box.hidden=false;const a=web(b.url);
    box.append(el("strong",b.name+": "+pounds(b.amount)),el("div",a?"Payment page: "+a.hostname+". Check the address and amount, then press Pay there yourself.":"No payment page saved. Pay it in your bank, then press Mark paid."));
    if(a){const l=el("a","Open "+a.hostname,"btn");l.href=a.href;l.target="_blank";l.rel="noopener noreferrer";box.append(l)}}
  // A payment already on record for this month is linked, not counted twice. Past months are kept.
  function paid(b){b.paid=month();b.history=[...(b.history||[]).filter(m=>m!==month()),month()].slice(-24);
    const had=records.find(r=>r.kind==="out"&&!r.bill&&r.date.startsWith(month())&&Math.abs(r.amount-b.amount)<.005&&r.what.toLowerCase().includes(b.name.toLowerCase()));
    if(had)had.bill=b.id;else records.push({id:Date.now(),kind:"out",what:b.name,amount:b.amount,date:day(),bill:b.id,manual:true});$("#paybox").hidden=true;save();keep()}
  function draw_(){const box=$("#bills");box.textContent="";
    for(const b of[...bills].sort((x,y)=>daysLeft(x)-daysLeft(y))){const row=el("div",undefined,"bill"+(soon().includes(b)?" due":"")),text=el("span"),pay=el("button","Pay"),done=el("button","Mark paid"),x=el("button","\u00d7");
      text.append(el("strong",b.name+" "+pounds(b.amount)),el("small"," "+state(b)));pay.type=done.type=x.type="button";x.title="Remove "+b.name;
      pay.onclick=()=>ready(b);done.onclick=()=>paid(b);done.disabled=b.paid===month();x.onclick=()=>askSure("Remove the bill "+b.name+"?","Remove",()=>{bills=bills.filter(y=>y.id!==b.id);save()});
      row.append(text,pay,done,x);box.append(row)}
    if(!bills.length)box.append(el("div","No bills yet. Add one below, or say “add a bill for phone, 15 pounds, on the 3rd”.","empty"));
    for(const k of["each","month"])if(document.activeElement!==$("#r-"+k))$("#r-"+k).value=rules[k]||""}
  $("#bill").onsubmit=e=>{e.preventDefault();const url=$("#bu").value.trim();if(url&&!web(url))return say("The payment page needs to start with https, sir.");
    bills.push({id:Date.now(),name:$("#bn").value.trim(),amount:+$("#ba").value,day:Math.min(31,Math.max(1,Math.round(+$("#bd").value))),url});e.target.reset();save()};
  for(const k of["each","month"])$("#r-"+k).onchange=e=>{rules[k]=Math.max(0,+e.target.value||0);save()};
  // Warnings for anything new that goes out, however it was recorded.
  const sign=r=>[r.kind,r.what,r.amount,r.date].join("|");let seen=records.map(sign);
  window.moneyWatch=()=>{const left=[...seen],fresh=records.filter(r=>{const i=left.indexOf(sign(r));if(i<0)return true;left.splice(i,1);return false});seen=records.map(sign);
    const out=fresh.filter(r=>r.kind==="out");if(!out.length)return;const notes=[];
    for(const r of out)if(rules.each&&r.amount>rules.each)notes.push(pounds(r.amount)+" for "+r.what+" is over your "+pounds(rules.each)+" warning.");
    if(rules.month&&out.some(r=>r.date.startsWith(month()))&&spent()>rules.month)notes.push("You have spent "+pounds(spent())+" this month, over your limit of "+pounds(rules.month)+".");
    if(notes.length)setTimeout(()=>say("Careful, sir. "+notes.slice(0,3).join(" ")),1800)};
  window.billCommand=q=>{let m;const t=q.toLowerCase(),find=n=>bills.find(b=>b.name.toLowerCase()===n.trim())||bills.find(b=>b.name.toLowerCase().includes(n.trim()));
    if(m=t.match(/^(?:warn me|tell me) (?:if|when) (?:anything|a payment|something) (?:is |costs )?(?:over|more than) £? ?(\d+(?:\.\d\d)?)(?: pounds?| quid)?$/)){rules.each=+m[1];save();say("I will warn you about anything over "+pounds(rules.each)+", sir.");return true}
    if(m=t.match(/^(?:(?:warn|tell) me (?:if|when) i (?:spend|have spent) (?:over|more than)|set (?:my |a )?(?:monthly )?spending limit (?:to|at|of)) £? ?(\d+(?:\.\d\d)?)(?: pounds?| quid)?(?: (?:this|a|per) month)?$/)){rules.month=+m[1];save();say("Your spending limit is "+pounds(rules.month)+" a month, sir.");return true}
    if(m=q.match(/^add (?:a )?bill (?:for |called )?(.+?),? (?:of )?£? ?(\d+(?:\.\d\d?)?)(?: pounds?| quid)?,? (?:due )?(?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of (?:each|every|the) month)?$/i)){const n=+m[3];if(n<1||n>31)return false;
      bills.push({id:Date.now(),name:m[1].trim(),amount:+m[2],day:n,url:""});save();open_("money");say("Added "+m[1].trim()+", due on the "+ordinal(n)+". Add its payment page on the Money screen.");return true}
    if(/^(?:what|which) bills? (?:are|is) (?:due|coming up)$|^(?:show |open )?(?:my )?bills$/.test(t)){open_("money");const s=soon();say(s.length?s.map(b=>b.name+", "+pounds(b.amount)+", "+state(b)).join("; ")+".":bills.length?"Nothing is due in the next three days.":"You have no bills saved, sir.");return true}
    if(m=t.match(/^mark (?:my |the )?(.+?)(?: bill)? (?:as )?paid$/)){const b=find(m[1]);if(!b)return false;if(b.paid!==month())paid(b);say(b.name+" marked as paid.");return true}
    if(m=t.match(/^pay (?:for )?(?:my |the )?(.+?)(?: bill)?$/)){open_("money");const b=find(m[1]);if(!b){if(!/ bill$/.test(t))return false;say("I have no bill called "+m[1]+". Add it on the Money screen, sir. I will not pay anything myself.");return true}
      ready(b);const a=web(b.url);if(a&&/^[a-z0-9.-]+$/.test(a.hostname)&&!a.search&&!a.hash&&/^[A-Za-z0-9._~\/%-]*$/.test(a.pathname))browse("url:"+a.hostname+a.pathname,a.hostname);
      say(b.name+", "+pounds(b.amount)+(a?", to "+a.hostname:"")+". Check it and press Pay yourself, sir.");return true}
    return false};
  draw_();
  setTimeout(()=>{const s=soon();if(s.length&&get("bills-told")!==day()){put("bills-told",day());say("Bills to look at, sir: "+s.map(b=>b.name+" "+state(b)).join(", ")+".")}},6000)})();

// ---- Your computer: a fixed list of actions, carried out by the launcher on this PC ----
(()=>{let pending=null;
  async function pc(action,arg){try{const r=await fetch("/pc",{method:"POST",headers:{"X-Sterling":window.TOKEN||""},body:JSON.stringify({do:action,arg:arg||""})});
      const text=(r.headers.get("content-type")||"").startsWith("text/plain")?await r.text():"";say(text||"Close Sterling and start it again to use that, sir.")}catch(e){say("The launcher is not running. Start Sterling with Start Sterling.cmd.")}}
  window.pcCommand=q=>{const t=q.toLowerCase().replace(/\s+(?:please|for me)$/,"");let m;
    if(pending&&Date.now()-pending.at<20000&&/^(?:yes|confirm|do it)(?:[, ]+(?:shut ?down|restart|sleep))?$/.test(t)){pc(pending.do);pending=null;return true}
    if(pending&&/^(?:no|cancel|never mind|don'?t)$/.test(t)){pending=null;say("Cancelled.");return true}
    pending=null;
    const screen=n=>typeof keyOf==="function"&&keyOf(n.trim());
    if(m=t.match(/^(?:turn (?:it|the volume|the sound) (up|down)|(?:turn )?(?:the )?volume (up|down)|(louder)|(quieter))(?: on (?:my|the) (?:computer|pc))?$/)){pc((m[1]||m[2])==="up"||m[3]?"volume-up":"volume-down");return true}
    if(/^(?:mute|unmute) (?:the |my )?(?:computer|pc|volume|sound)$/.test(t)){pc("volume-mute");return true}
    if(/^(?:pause|resume|play)(?: the| my)? (?:music|song|video on my (?:computer|pc))$/.test(t)&&!/^play (?:the |my )?video/.test(t)){pc("media-play");return true}
    if(/^(?:next|skip)(?: this| the)? (?:song|track)$/.test(t)){pc("media-next");return true}
    if(/^(?:previous|last) (?:song|track)$/.test(t)){pc("media-previous");return true}
    if(/^lock (?:my |the )?(?:pc|computer|screen)$/.test(t)){pc("lock");return true}
    if(/^(?:show (?:me )?(?:my |the )?desktop|minimi[sz]e everything on (?:my |the )?(?:pc|computer))$/.test(t)){pc("desktop");return true}
    if((m=t.match(/^(close|minimi[sz]e|maximi[sz]e|switch to|go to) (?:the )?(.+?) (?:window|app|on my (?:computer|pc))$/))&&!screen(m[2])){pc(m[1]==="close"?"close":/^mini/.test(m[1])?"minimise":/^maxi/.test(m[1])?"maximise":"focus",m[2]);return true}
    if((m=t.match(/^snap (.+?) (?:to the )?(left|right)$/))&&!screen(m[1])){pc("snap-"+m[2],m[1]);return true}
    if((m=q.match(/^type (.+) (?:in|into) (.+)$/i))&&!screen(m[2])){pc("type",m[2].replace(/ (?:window|app)$/i,"")+"\n"+m[1]);return true}
    if(m=t.match(/^(?:open|find) (?:the |my )?file (?:called |named )?(.+)$|^open my (.+) file$/)){pc("file",m[1]||m[2]);return true}
    if(m=t.match(/^(?:open|launch|start) (?:the )?(?:app (?:called )?(.+)|(.+) app)$/)){pc("app",m[1]||m[2]);return true}
    if(/^cancel (?:the )?(?:shut ?down|restart)$/.test(t)){pc("cancel-shutdown");return true}
    if(m=t.match(/^(shut ?down|turn off|restart|reboot|sleep|put to sleep) (?:my |the )?(?:pc|computer)$/)){const what=/shut|off/.test(m[1])?"shutdown":/sleep/.test(m[1])?"sleep":"restart";
      pending={do:what,at:Date.now()};say("Are you sure, sir? Say yes to "+(what==="shutdown"?"shut down":what)+" the computer, or no.");return true}
    return false}})();

// ---- Developer panel: how smooth it really is ----
(()=>{const box=$("#dev"),out=$("#perf");let on=false,prev=0,frames=[],stalls=[];
  try{new PerformanceObserver(l=>{if(on)for(const e of l.getEntries())stalls.push(e.duration)}).observe({type:"longtask"})}catch(e){}
  const at=(a,p)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(1):"-";
  window.perfReport=()=>{const a=[...frames].sort((x,y)=>x-y),s=window.sceneState?.()||{};
    return{frames:a.length,median:+at(a,.5),p95:+at(a,.95),p99:+at(a,.99),worst:+at(a,1),long:a.filter(x=>x>50).length,stalls:stalls.length,level:s.level,paintMs:s.paintMs}};
  function frame(now){if(!on)return;if(prev&&!document.hidden){frames.push(now-prev);if(frames.length>600)frames.shift()}prev=now;requestAnimationFrame(frame)}
  function show(){if(!on)return;const r=window.perfReport();
    out.textContent=`Frame time, ms (16.7 is 60 a second)\nTypical ${r.median}, slow 5% ${r.p95}, slowest 1% ${r.p99}, worst ${r.worst}\nFrames over 50 ms: ${r.long} of ${r.frames}\nMain thread stalls: ${r.stalls}\nScenery: ${r.level}, mountains painted in ${r.paintMs} ms\n${$("#diag")?.textContent||"For tracking timing, tick Show measurements with tracking on."}`;setTimeout(show,1000)}
  box.ontoggle=()=>{on=box.open;frames=[];stalls=[];prev=0;if(on){requestAnimationFrame(frame);setTimeout(show,1000)}}})();

// ---- Files: folders on drive D that hold what you make here, and your own files ----
(()=>{let folder="",folders=[],items=[];
  const send=async(url,options)=>{const r=await fetch(url,options),type=r.headers.get("content-type")||"";
    if(!r.ok)throw new Error(type.startsWith("text/plain")?await r.text():"Close Sterling and start him again to use Files.");return r.json()};
  const call=(action,more)=>send("/files",{method:"POST",headers:{"X-Sterling":window.TOKEN||""},body:JSON.stringify({do:action,folder,...more})});
  const fail=e=>say(e.message==="Failed to fetch"?"The launcher is not running. Start Sterling with Start Sterling.cmd.":e.message);
  const size=n=>n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
  const join=(a,b)=>a?a+"/"+b:b;
  async function load(to){try{const d=await call("list",{folder:to??folder});folder=d.folder;items=d.items;if(!folder){folders=items.filter(i=>i.folder).map(i=>i.name);$("#folderlist").replaceChildren(...folders.filter(n=>n!=="Bin").map(n=>new Option(n,n)))}$("#fwhere").textContent="Kept in "+d.where+". You can also drag files onto this screen.";draw_();return true}catch(e){$("#fwhere").textContent=e.message;return false}}
  function draw_(){const crumbs=$("#crumbs"),list=$("#flist");crumbs.textContent="";list.textContent="";
    const parts=folder?folder.split("/"):[];
    for(let i=0;i<=parts.length;i++){const b=el("button",i?parts[i-1]:"All files");b.type="button";b.disabled=i===parts.length;b.onclick=()=>load(parts.slice(0,i).join("/"));crumbs.append(b)}
    for(const it of items){const row=el("div",undefined,"frow"),open=el("button",(it.folder?"\ud83d\udcc1 ":"")+it.name),x=el("button","Bin");open.type=x.type="button";
      open.onclick=()=>it.folder?load(join(folder,it.name)):show(it.name);
      x.onclick=()=>askSure("Move "+it.name+" to the Bin folder? Nothing is deleted.","Move to Bin",async()=>{try{await call("bin",{name:it.name});await load()}catch(e){fail(e)}});
      row.append(open,el("small",it.folder?"Folder":size(it.size)),x);list.append(row)}
    if(!items.length)list.append(el("div",folder?"This folder is empty.":"No folders yet. Name one above, or say \u201cmake a folder called Clients\u201d.","empty"))}
  // Writing and pictures open here; anything else opens in its own program.
  async function show(name){try{const d=await call("open",{name});
      if(d.text!==undefined){fillPaper(name,d.text);openScreen("paper")}
      else if(d.picture){fillPaper(name,"");const img=el("img");img.id="preview";img.alt=name;img.src=d.picture;$("#ptext").append(img);openScreen("paper")}
      else say(d.said)}catch(e){fail(e)}}
  async function keepText(name,text,where){try{const d=await call("save",{folder:where,name,text});say("Saved "+d.name+" to "+(where||"your files")+".");await load()}catch(e){fail(e)}}
  const stamp=()=>day()+" "+new Date().toTimeString().slice(0,5).replace(":","");
  function keep_(what,where){
    if(what==="notes"){const t=$("#notes").value;return t.trim()?keepText("Notes "+stamp()+".txt",t,where):say("Your notes are empty, sir.")}
    if(what==="money")return records.length?keepText("Money "+stamp()+".csv",moneyCsv(),where):say("There is nothing to export yet.");
    if(what==="chat")return history.length?keepText("Conversation "+stamp()+".txt",history.map(m=>m.who+": "+m.text).join("\n\n"),where):say("There is no conversation yet, sir.");
    if(what==="paper"){const t=$("#ptext").textContent;return t.trim()&&!/^Nothing written yet/.test(t)?keepText($("#ptitle").textContent.slice(0,60)+".txt",t,where):say("There is no document open, sir.")}
    const last=lastAnswer();return last?keepText("Answer from "+last.who.replace(/ \(.*/,"")+" "+stamp()+".txt",last.text,where):say("Nothing has been answered yet, sir.")}
  async function upload(files){let done=0;const where=folder;
    for(const f of files){if(f.size>200*1048576){say(f.name+" is over 200 MB, so I left it.");continue}
      try{await send("/upload",{method:"POST",headers:{"X-Sterling":window.TOKEN||"","X-Folder":encodeURIComponent(where),"X-Name":encodeURIComponent(f.name)},body:f});done++}catch(e){fail(e);break}}
    await load();if(done)say("Added "+done+(done===1?" file":" files")+" to "+(where||"your files")+".")}
  async function make(name){try{const d=await call("mkdir",{folder:"",name});folder="";await load();open_("files");say("Folder "+d.name+" is ready, sir.")}catch(e){fail(e)}}
  const panel=$("#m-files");
  $("#newfolder").onsubmit=async e=>{e.preventDefault();try{await call("mkdir",{name:$("#nf").value});e.target.reset();await load()}catch(x){fail(x)}};
  $("#fup").onchange=e=>{upload([...e.target.files]);e.target.value=""};
  document.querySelectorAll("[data-keep]").forEach(b=>b.onclick=()=>keep_(b.dataset.keep,folder));
  // A file dropped anywhere else must not replace Sterling with that file.
  addEventListener("dragover",e=>{if([...e.dataTransfer.types].includes("Files")){e.preventDefault();panel.classList.toggle("over",panel.contains(e.target))}});
  addEventListener("drop",e=>{if(![...e.dataTransfer.types].includes("Files"))return;e.preventDefault();panel.classList.remove("over");if(panel.contains(e.target))upload([...e.dataTransfer.files]);else say("Open Files and drop it there, sir.")});
  new MutationObserver(()=>{if(!panel.hidden)load()}).observe(panel,{attributes:true,attributeFilter:["hidden"]});
  const match=n=>folders.find(f=>f.toLowerCase()===n.toLowerCase());
  const openFolder=name=>{open_("files");load(name);say(name+" folder.")};
  // One file for each business, named after it.
  const leadText=l=>["Business: "+l.business,"Stage: "+l.stage,"Contact: "+(l.contact||""),"Next action: "+(l.next||""),"Follow up: "+(l.follow||""),"","Notes:",l.notes||""].join("\r\n");
  window.saveLeads=async(list,where,quiet)=>{where=(where||"").trim()||"Leads";if(!list.length){say("There are no leads to save, sir.");return 0}
    let done=0;const used=new Set();
    for(const l of list){let name=l.business.replace(/[\\/:*?"<>|]/g," ").replace(/\s+/g," ").trim().slice(0,90)||"Lead";
      // Two leads with the same name each keep a file.
      for(let i=2,base=name;used.has(name.toLowerCase());i++)name=base+" "+i;used.add(name.toLowerCase());
      try{await call("save",{folder:where,name:name+".txt",text:leadText(l),replace:true});done++}catch(e){fail(e);break}}
    await load();if(done&&!quiet)say(done===1?"Saved "+list[0].business+" to "+where+".":"Saved "+done+" leads to "+where+", one file each.");return done};
  window.leadFileCommand=q=>{let m;
    if(!(m=q.match(/^(?:save|put|file|store) (?:(all (?:of )?(?:my |the )?leads|my leads|the leads|each lead)|(?:the )?lead (.+?)|(?:the )?(.+?) lead) (?:to|in|into) (?:the |my |a )?(.+?)(?: folder)?$/i)))return false;
    const where=match(m[4])||(/^(files|folders|their own files?|folder)$/i.test(m[4])?"Leads":m[4]);
    if(m[1]){saveLeads(leads,where);return true}
    const want=(m[2]||m[3]).toLowerCase(),exact=leads.filter(l=>l.business.toLowerCase()===want),hits=exact.length?exact:leads.filter(l=>l.business.toLowerCase().includes(want));
    if(!hits.length)return false;if(hits.length>1){say("That matches "+hits.length+" leads. Say the full name, sir.");return true}
    saveLeads(hits,where);return true};
  window.folderNames=()=>folders;
  window.folderCommand=q=>{let m;const t=q.replace(/\s+(?:please|for me)$/i,"");
    if(m=t.match(/^(?:make|create|start|add)(?: me)? (?:a )?(?:new )?folder(?: (?:called|named|for))? (.+)$/i)){make(m[1]);return true}
    if(/^(?:open |show |bring up |pull up )?(?:me )?(?:my |the )?(?:files|folders|file manager)$/i.test(t)){open_("files");load("");say("Your files, sir.");return true}
    if(m=t.match(/^(?:open|show|bring up|pull up)(?: me)? (?:my |the )?folder (?:called |named )?(.+)$/i)){openFolder(match(m[1])||m[1]);return true}
    if(m=t.match(/^(?:open|show|bring up|pull up)(?: me)? (?:my |the )?(.+?) folder$/i)){openFolder(match(m[1])||m[1]);return true}
    if((m=t.match(/^(?:open|show|bring up|pull up)(?: me)? (?:my |the )?(.+)$/i))&&match(m[1])&&!keyOf(m[1].toLowerCase())&&!sites[m[1].toLowerCase()]){openFolder(match(m[1]));return true}
    if(m=t.match(/^(?:save|put|store|file) (?:(this|that|it|the answer|the last answer|that answer)|(?:my |the )?(notes|money(?: spreadsheet)?|chat|conversation|document|job|report))(?: (?:to|in|into) (?:my |the )?(.+?))?( folder)?$/i)){
      const thing=m[2]?.toLowerCase(),what=!thing?(shown($("#m-paper"))?"paper":"answer"):thing.startsWith("money")?"money":thing==="conversation"?"chat":/^(document|job|report)$/.test(thing)?"paper":thing;
      const target=m[3]?.trim();if(!target){keep_(what,"");return true}
      if(/^(files|folders)$/i.test(target)){keep_(what,"");return true}
      // Without the word "folder", only a folder that exists counts, so other "save to" orders are left alone.
      if(!match(target)&&!m[4])return false;keep_(what,match(target)||target);return true}
    return false};
  load("")})();

// ---- An agent looks for businesses to approach and adds them to Meridian ----
(()=>{let looking=false;
  async function find(who,what,place,count,where){if(looking)return say("I am already looking, sir.");
    looking=true;const name=AGENTS[who][0];working=who;drawAgents();say(name+" is searching, sir. This can take a couple of minutes.");
    // Nothing saved about you goes with a web search: only the kind of business and the place.
    const ask_="Search the web for up to "+count+" real "+what+" in or near "+place+" that a small copywriting business could approach. Use only businesses you actually saw in search results; fewer is fine and none is fine. Never invent one. Give no people's names, email addresses or phone numbers.\n\nReply only with one line for each, exactly: LEAD: business name | town | web address where you found it | one short reason they might want help with their wording";
    try{const r=await fetch("/ask",{method:"POST",headers:{"X-Sterling":window.TOKEN||"","X-Model":"claude","X-Speed":"full","X-Agent":who,"X-Long":"1","X-Web":"1"},body:ask_});
      const text=(await r.text()).trim();if(!r.ok)throw new Error(text||"No answer.");
      const plainName=s=>s.toLowerCase().replace(/[^a-z0-9]/g,""),have=new Set(leads.map(l=>plainName(l.business))),added=[];
      for(const line of text.split("\n")){const m=line.match(/^\W{0,3}LEAD:\s*(.+)$/);if(!m)continue;
        const[business,town,source,why]=m[1].split("|").map(x=>x.replace(/[*`\[\]]/g,"").trim());
        // Without somewhere it was seen, it is not added.
        if(!business||!/[a-z0-9-]+\.[a-z]{2,}/i.test(source||"")||have.has(plainName(business))||added.length>=count)continue;
        have.add(plainName(business));
        added.push({id:Date.now()+added.length,business:business.slice(0,90),contact:"",next:"Check they are right for you",follow:"",stage:"New",by:name,
          notes:"Found by "+name+" with a web search on "+day()+". Not checked yet.\nTown: "+(town||"")+"\nSeen at: "+source+"\nWhy: "+(why||"")})}
      if(!added.length){say(name+" found no new businesses with a source to show, sir. Try another town or kind of business.");return}
      leads.push(...added);keep();open_("meridian");
      const filed=where?await saveLeads(added,where,true):0;
      say(name+" added "+added.length+(added.length===1?" lead":" leads")+(filed?" and filed them in "+where:"")+". Check each one before you get in touch, sir.")}
    catch(e){say("The search did not work: "+e.message.slice(0,200))}
    finally{looking=false;working="";drawAgents()}}
  window.leadFinder=(q,who)=>{let m,count,what,place,where;
    const t=q.replace(/\s+(?:please|for me)$/i,"");
    const lead=t.match(/^(?:(?:ask|get|tell) )?(sterling|atlas|harvey|nexus|titan)(?: to)? (.+)$/i);const rest=lead?lead[2]:t;who=lead?lead[1].toLowerCase():who;
    const save=rest.match(/^(.+?),? (?:and )?(?:save|put|file)(?: them| each(?: one)?)? (?:in|into|to) (?:the |my |a )?(?:folder (?:called )?)?(.+?)(?: folder)?$/i),body=save?save[1]:rest;where=save?save[2]:"";
    if(m=body.match(/^(?:find|look for|search for|get)(?: me)? (?:(\d{1,2}) )?(?:some |new |more )*(.*?) ?leads(?: (?:for|of) (.+?))?(?: (?:in|near|around) (.+))?$/i)){count=m[1];what=(m[3]||m[2]||"").trim();place=m[4]}
    else if(m=body.match(/^(?:find|look for|search for|get)(?: me)? (?:(\d{1,2}) )?(.+?) (?:in|near|around) (.+?) (?:as|for) (?:new )?leads$/i)){count=m[1];what=m[2];place=m[3]}
    else return false;
    if(/^(?:my|the|our|all|those|these)\b/i.test(what))return false;
    if(!place){say("Which town, sir? Say: find salon leads in Leeds.");return true}
    find(who||"atlas",what||"salons, gyms, tradespeople, restaurants or clinics",place,Math.min(Math.max(+count||5,1),10),where);return true};
  $("#leadsave").onclick=()=>saveLeads(leads,$("#leadfolder").value);
  $("#leadfind").onsubmit=e=>{e.preventDefault();find($("#fa").value,$("#fk").value.trim(),$("#fp").value.trim(),5,"")}})();
