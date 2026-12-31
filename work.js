// Sterling: taking a lead from first draft to delivery, personal logs, and your home town.
// Writing a draft never changes a lead's stage, and nothing is ever sent from here.
(()=>{
const STEPS=["Brief agreed","Content and pictures received","First version shown","Changes done","Client approved","Website live","Handover and maintenance agreed"];
const KINDS={outreach:"First message",followup:"Follow-up",proposal:"Proposal"};
const lead=()=>leads.find(l=>l.id===openLead);
function note(l,text){(l.events=l.events||[]).push({date:day(),text});l.events=l.events.slice(-60)}
window.leadNote=note;
const named=name=>{const n=name.toLowerCase().replace(/^the /,"");return leads.find(l=>l.business.toLowerCase()===n)||leads.find(l=>l.business.toLowerCase().includes(n))};
const writing=new Set();
async function draft(l,kind){
  if(writing.has(l.id+kind))return;writing.add(l.id+kind);draw_();say("Writing the "+KINDS[kind].toLowerCase()+" for "+l.business+", sir.");
  const offer=mem.filter(m=>/meridian|offer|client|price|website|maintenance/i.test(m.value)).map(m=>"- "+m.value).join("\n");
  const known="Business: "+l.business+(l.contact?"\nContact: "+l.contact:"")+(l.notes?"\nNotes: "+l.notes:"")+(l.next?"\nNext action: "+l.next:"")+(l.price?"\nAgreed or intended price: "+l.price:"")+(l.events?"\nSo far: "+l.events.slice(-6).map(e=>e.date+" "+e.text).join("; "):"");
  const ask={outreach:"Write a short first message to this business offering a website with a maintenance plan. Under 120 words, plain, no flattery.",
    followup:"Write a short, polite follow-up to the earlier message. Under 80 words.",
    proposal:"Write a one page proposal with these headings: What you get, What is not included, How it works, Timeline, Revisions, Maintenance, Price, Next step."}[kind];
  const body="About the studio, from the user's own notes:\n"+offer+"\n\nAbout this lead:\n"+known+"\n\nQuestion: "+ask+" Use only the facts above. Do not invent results, testimonials, past clients, problems with their current site or a price. Where something is needed and not given, write it in [square brackets] for the user to fill in. Reply with the text only.";
  try{const r=await fetch("/ask",{method:"POST",headers:{"X-Sterling":window.TOKEN||"","X-Model":$("#model").value,"X-Speed":"full","X-Agent":"harvey","X-Long":"1"},body});
    const text=(await r.text()).trim();if(!r.ok||!text)throw new Error(text||"No answer.");
    const now=leads.find(x=>x.id===l.id);if(!now)return;(now.drafts=now.drafts||{})[kind]=text.slice(0,6000);note(now,KINDS[kind]+" drafted (not sent)");keep();say("The draft is ready, sir. Nothing has been sent.")}
  catch(e){say("I could not write that, sir. "+e.message.slice(0,160))}
  finally{writing.delete(l.id+kind);draw_()}}
function contacted(l){if(l.stage==="New")l.stage="Contacted";l.follow=shift(day(),4);l.next="Follow up if no reply";note(l,"You said you sent a message");keep();say("Noted. I have set a follow-up for "+spokenDate(l.follow)+".")}
function proposed(l){l.stage="Proposal";l.follow=shift(day(),3);l.next="Ask what they think of the proposal";note(l,"You said the proposal was sent");keep();say("Noted, sir.")}
function won(l){l.stage="Won";l.follow="";l.next="Agree the brief";if(!l.steps)l.steps=STEPS.map(text=>({text,done:false}));note(l,"Marked as won. Payment is not recorded until you add it on Money.");keep();say("Congratulations, sir. The delivery list is ready.")}
async function file(l,kind){try{const r=await fetch("/files",{method:"POST",headers:{"X-Sterling":window.TOKEN||""},body:JSON.stringify({do:"save",folder:$("#leadfolder").value.trim()||"Leads",name:(l.business.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"Lead")+" - "+KINDS[kind]+".txt",text:l.drafts[kind]})});
    if(!r.ok)throw new Error(await r.text());say("Saved, sir.")}catch(e){say("I could not save that, sir.")}}
function draw_(){const box=$("#work");if(!box)return;const l=lead();if(!l)return box.textContent="";
  // Left alone while you are typing in it.
  if(box.contains(document.activeElement)&&/TEXTAREA|INPUT/.test(document.activeElement.tagName))return;
  box.textContent="";const row=()=>{const r=el("div",undefined,"row");box.append(r);return r},button=(r,text,fn)=>{const b=el("button",text);b.type="button";b.onclick=fn;r.append(b);return b};
  const price=el("input");price.placeholder="Price for the proposal, e.g. £400 then £30 a month";price.value=l.price||"";price.setAttribute("aria-label","Price for the proposal");price.onchange=()=>{l.price=price.value.trim();keep()};row().append(price);
  const write=row();for(const k in KINDS){const b=button(write,writing.has(l.id+k)?"Writing...":"Draft "+KINDS[k].toLowerCase(),()=>draft(l,k));b.disabled=writing.has(l.id+k)}
  for(const k in KINDS){if(!l.drafts?.[k])continue;box.append(el("h4",KINDS[k]+" (draft)"));const t=el("textarea");t.value=l.drafts[k];t.rows=7;t.setAttribute("aria-label",KINDS[k]+" draft");t.oninput=()=>{l.drafts[k]=t.value;put("leads",JSON.stringify(leads))};box.append(t);
    const r=row();button(r,"Copy",()=>navigator.clipboard.writeText(t.value).then(()=>say("Copied, sir."),()=>say("I could not copy it, sir.")));button(r,"Save to folder",()=>file(l,k))}
  if(l.stage!=="Won"){const move=row();button(move,"I sent a message",()=>contacted(l));button(move,"I sent the proposal",()=>proposed(l));button(move,"They said yes",()=>won(l))}
  if(l.steps){box.append(el("h4","Delivery: "+l.steps.filter(s=>s.done).length+" of "+l.steps.length));for(const s of l.steps){const label=el("label",undefined,"step"),c=el("input");c.type="checkbox";c.checked=s.done;c.onchange=()=>{s.done=c.checked;note(l,(c.checked?"Done: ":"Reopened: ")+s.text);l.next=l.steps.find(x=>!x.done)?.text||"Delivered. Maintenance as agreed";keep()};label.append(c,el("span",s.text));box.append(label)}}
  if(l.events?.length){box.append(el("h4","What has happened"));const list=el("ul");for(const e of[...l.events].reverse().slice(0,10))list.append(el("li",nice(e.date)+": "+e.text));box.append(list)}}
window.drawWork=draw_;
// ---- Personal logs. They stay on this PC and are never sent to the AI. ----
const LOGS={workout:"Training",training:"Training",gym:"Training",study:"Study",revision:"Study",prayer:"Faith",faith:"Faith",reflection:"Faith",barber:"Barbering",haircut:"Barbering",creative:"Creative"};
const logs=()=>read("logs",[]);
const report=kind=>{const list=logs().filter(x=>!kind||x.kind===kind).slice(-40).reverse();return list.length?list.map(x=>x.date+"  "+x.kind+": "+x.text).join("\n"):"Nothing logged yet. Say, for example, \"log workout: bench 40kg, 3 sets of 8\"."};
// ---- Home town for the weather ----
function useTown(t){const i=places.findIndex(p=>p[0]===t.name);if(i<0)places.push([t.name,t.lat,t.lon,t.tz]);const j=HOMEFIRST.indexOf(t.name);if(j>=0)HOMEFIRST.splice(j,1);HOMEFIRST.unshift(t.name);window.homeTown=t.name}
async function setTown(name){try{const r=await(await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name="+encodeURIComponent(name))).json(),f=r.results?.[0];
    if(!f)return say("I cannot find a town called "+name+", sir.");const t={name:f.name,lat:f.latitude,lon:f.longitude,tz:f.timezone};put("home-town",JSON.stringify(t));useTown(t);fetchWx();say("Home is now "+f.name+(f.admin2?", "+f.admin2:"")+(f.country?", "+f.country:"")+".")}
  catch(e){say("I could not look that up, sir. Check your connection.")}}
const saved=read("home-town",null);if(saved){useTown(saved);fetchWx()}
window.workCommand=q=>{const t=q.trim().replace(/^(?:st[ei]rling|jarvis)[,\s]+/i,"").replace(/[.!?]+$/,"");let m;
  if(m=t.match(/^log (?:a |my )?(workout|training|gym|study|revision|prayer|faith|reflection|barber|haircut|creative)(?: session)?\s*[:,-]?\s+(.+)$/i)){const all=logs();all.push({id:Date.now(),kind:LOGS[m[1].toLowerCase()],text:m[2],date:day()});if(put("logs",JSON.stringify(all.slice(-800))))say("Logged, sir.");return true}
  if(m=t.match(/^(?:show|open)(?: me)?(?: my| the)? (?:(workout|training|gym|study|revision|prayer|faith|reflection|barber|haircut|creative) )?logs?$/i)){showPaper({goal:"Your log",result:report(m[1]&&LOGS[m[1].toLowerCase()])});return true}
  if(/^(remove|undo|delete) (the |my )?last log( entry)?$/i.test(t)){const all=logs(),x=all.pop();if(!x)return say("There is nothing logged, sir."),true;askSure("Delete this entry?\n\n"+x.kind+": "+x.text,"Delete",()=>put("logs",JSON.stringify(logs().filter(y=>y.id!==x.id))));return true}
  if(m=t.match(/^set (?:my )?home(?: town| city)?(?: to| as)? (.+)$/i)){setTown(m[1]);return true}
  if(m=t.match(/^(?:write|draft)(?: me)?(?: a| an| the)? (proposal|follow.?up|outreach|first message|message)(?: message| email)? (?:for|to) (.+)$/i)){const l=named(m[2]);if(!l)return false;openLead=l.id;open_("meridian");draw();draft(l,/proposal/i.test(m[1])?"proposal":/follow/i.test(m[1])?"followup":"outreach");return true}
  return false};
})();
