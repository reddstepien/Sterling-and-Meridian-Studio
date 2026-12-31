// Sterling: jobs. The agents plan a piece of work, pass it between them, check it and hand back the result.
// It runs beside everything else, so Sterling can still be used while they work.
// Nothing a job produces changes your data until you press the button for it.
let jobs=read("jobs",[]),running=null,stopJob=0,jobStop=null;
// A job cannot carry on across a closed window.
for(const j of jobs)if(j.status==="working"||j.status==="waiting"){j.status="stopped";j.note="Sterling was closed before this finished."}
// Closing or reloading the window is not a failure of the job: it is left to show as stopped, and its program is closed.
let leaving=false;
addEventListener("beforeunload",()=>{leaving=true;if(running)fetch("/stop",{method:"POST",keepalive:true,headers:{"X-Sterling":window.TOKEN||""},body:String(running.id)}).catch(()=>{})});
const saveJobs=()=>{jobs=jobs.slice(-8);put("jobs",JSON.stringify(jobs))};
const who_=k=>AGENTS[k][0];
function drawJobs(){const box=$("#jobs");box.textContent="";
  for(const j of [...jobs].reverse()){const c=el("div",undefined,"job");c.append(el("h3",j.goal));
    c.append(el("small",{waiting:"Waiting for the job before it",working:j.now||"Working",done:"Finished "+j.at,failed:"Did not finish",stopped:"Stopped"}[j.status]));
    if(j.note)c.append(el("p",j.note));
    const list=el("ol");for(const s of j.steps){const li=el("li",who_(s.who)+(s.web?" (searching the web)":"")+": "+s.task,s.status);
      if(s.out){const d=el("details");d.append(el("summary","What "+who_(s.who)+" handed over"),el("p",s.out));li.append(d)}list.append(li)}
    if(j.steps.length)c.append(list);
    if(j.check){const d=el("details");d.append(el("summary","What the check found"),el("p",j.check));c.append(d)}
    if(j.result)c.append(el("p",j.result));
    const acts=el("div",undefined,"acts"),act=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;acts.append(b);return b};
    j.actions.forEach(a=>{const b=act((a.done?"Added: ":"Add "+a.type+": ")+a.text,()=>{apply(a);a.done=true;saveJobs();drawJobs()});b.disabled=!!a.done});
    if(j.result){act("Open",()=>showPaper(j));act("Copy",()=>navigator.clipboard.writeText(j.result).then(()=>say("Copied, sir."),()=>say("I could not copy it, sir.")));
      act("Save as a file",()=>{const a=el("a");a.href=URL.createObjectURL(new Blob([j.goal+"\n\n"+j.result],{type:"text/plain"}));a.download="sterling-job-"+day()+".txt";a.click()})}
    if(j.status==="working"||j.status==="waiting")act("Stop this job",()=>cancelJob(j));
    else{if(j.status!=="done")act("Run again",()=>{jobs=jobs.filter(x=>x!==j);startJob(j.goal)});act("Remove",()=>{jobs=jobs.filter(x=>x!==j);saveJobs();drawJobs()})}
    c.append(acts);box.append(c)}}
// The only changes a job can suggest, each made directly and only on your press.
function apply(a){
  if(a.type==="task"){const t=readTask(a.text)||{title:a.text,date:day(),time:"",mins:""};addTask(t.title,t.date,t.time,t.mins)}
  else if(a.type==="lead"){const[business,...rest]=a.text.split(",");leads.push({id:Date.now(),business:business.trim(),contact:"",next:rest.join(",").trim(),follow:"",stage:"New",notes:""});keep()}
  else{const n=$("#notes");n.value=(n.value?n.value+"\n":"")+a.text;put("notes",n.value)}}
function cancelJob(j){if(running===j){stopJob++;running=null;jobStop?.abort();
    // The AI program answering for this job is closed too, so it stops using your allowance.
    fetch("/stop",{method:"POST",headers:{"X-Sterling":window.TOKEN||""},body:String(j.id)}).catch(()=>{})}j.status="stopped";j.steps.forEach(s=>{if(s.status==="run")s.status=""});saveJobs();drawJobs();drawAgents();nextJob()}
function startJob(goal){goal=goal.trim().replace(/[.!?]+$/,"");if(!goal)return;
  if(jobs.filter(j=>j.status==="waiting").length>=3)return say("Three jobs are already waiting, sir.");
  jobs.push({id:Date.now(),goal,model:$("#model").value,status:"waiting",steps:[],actions:[],result:""});saveJobs();open_("agents");drawJobs();
  say(running?"Queued, sir. It starts when this one is done.":"The team has it, sir. You can carry on while they work.");nextJob()}
function nextJob(){if(running)return;const j=jobs.find(j=>j.status==="waiting");if(j)runJob(j)}
const AGENT_NAMES="atlas|harvey|nexus|titan";
function readPlan(text,goal){const steps=[];
  for(const line of text.split("\n")){const m=line.match(new RegExp("^\\W*STEP\\W+("+AGENT_NAMES+")( +search)?\\s*[:\\-] *(.+)$","i"));if(m)steps.push({who:m[1].toLowerCase(),web:!!m[2],task:m[3].trim().slice(0,200),status:"",out:""})}
  if(steps.length)return steps.slice(0,4);
  // A plan that cannot be read still gets the work done by the two best suited.
  return pickTeam(goal).map((who,i)=>({who,web:false,task:i?"Improve and complete the work so far.":"Do the first draft.",status:"",out:""}))}
// Takes the suggested changes off the end of the finished piece.
function readResult(text){const actions=[],body=[];
  for(const line of text.split("\n")){const m=line.match(/^\W{0,3}(TASK|LEAD|NOTE):\s*(.+)$/);if(m){if(actions.length<6)actions.push({type:m[1].toLowerCase(),text:m[2].trim().slice(0,200)})}else body.push(line)}
  return{result:body.join("\n").trim(),actions}}
async function runJob(j){
  running=j;j.status="working";jobStop=new AbortController();const run=++stopJob,stale=()=>run!==stopJob;
  const call=async(who,body,web)=>{const headers={"X-Sterling":window.TOKEN||"","X-Model":j.model,"X-Speed":"full","X-Agent":who,"X-Long":"1"};if(web)headers["X-Web"]="1";
    headers["X-Job"]=String(j.id);const r=await fetch("/ask",{method:"POST",headers,body,signal:jobStop.signal});const t=(await r.text()).trim();if(!r.ok||!t)throw new Error(t||"No answer.");return t};
  const stage=(who,text)=>{j.now=text;working=who;saveJobs();drawJobs();drawAgents()};
  // Your saved details go to the steps that only write. A step that searches the web never gets them.
  const about=briefing(j.goal);
  const handed=()=>j.steps.filter(s=>s.out).map(s=>who_(s.who)+" ("+s.task+"):\n"+s.out).join("\n\n");
  try{
    stage("sterling","Sterling is planning");
    j.steps=readPlan(await call("sterling",about+"\n\nYou are planning work for your team: atlas (business and money), harvey (negotiation and wording), nexus (technical), titan (fitness). The job: "+j.goal+"\n\nQuestion: Reply only with two to four lines, one per step, in order, each written as STEP name: what to do. Write STEP name search: what to do when that step needs current facts from the web. Each step builds on the one before."),j.goal);
    if(stale())return;
    for(const s of j.steps){s.status="run";stage(s.who,who_(s.who)+" is working");
      const can=s.web&&j.model==="claude";
      s.out=await call(s.who,(s.web?"":about+"\n\n")+"The job: "+j.goal+(handed()?"\n\nHanded to you so far:\n"+handed():"")+"\n\nQuestion: Your step: "+s.task+" Hand over only the work itself, ready for the next person."+(can?" Search the web, and name the source and date of each fact.":s.web?" You cannot search, so say which facts need checking.":""),can);
      if(stale())return;s.status="done"}
    stage("sterling","Sterling is checking the work");
    const verdict=await call("sterling","The job: "+j.goal+"\n\n"+handed()+"\n\nQuestion: Check this work. If it is good enough to use, reply PASS. Otherwise reply with one line FIX name: what must change, naming one of the people above, for the most serious problem only.");
    if(stale())return;j.check=verdict.slice(0,600);
    const fix=verdict.match(new RegExp("FIX\\W+("+AGENT_NAMES+")\\s*[:\\-] *(.+)","i")),again=fix&&j.steps.filter(s=>s.who===fix[1].toLowerCase()).pop();
    if(again){stage(again.who,who_(again.who)+" is fixing a problem the check found");
      again.out=await call(again.who,"The job: "+j.goal+"\n\n"+handed()+"\n\nQuestion: The check found this in your part: "+fix[2]+" Hand over your corrected part only.");if(stale())return}
    stage("sterling","Sterling is putting it together");
    Object.assign(j,readResult(await call("sterling",about+"\n\nThe job: "+j.goal+"\n\n"+handed()+"\n\nCheck notes: "+j.check+"\n\nQuestion: Write the finished piece in plain text, ready to use, keeping any sources and saying what still needs checking. Then, only if genuinely useful, add up to four lines at the very end in these forms: TASK: what to do and when | LEAD: business name, next action | NOTE: something to remember.")));
    if(stale())return;
    j.status="done";j.at=stamp();
    // On the Desk or with tracking on, the finished piece comes straight up beside you.
    if(document.body.classList.contains("ar"))showPaper(j);
    say("Sir, the team has finished: "+j.goal+".")}
  catch(e){if(stale()||leaving)return;j.status="failed";j.note=e.message.slice(0,300);j.steps.forEach(s=>{if(s.status==="run")s.status=""});say("Sir, the team could not finish that job.")}
  running=null;working="";saveJobs();drawJobs();drawAgents();nextJob()}
// ---- Reading what was written, in a window that moves like the others ----
const written=()=>jobs.filter(j=>j.result);
function fillPaper(title,text){$("#ptitle").textContent=title;$("#ptext").textContent=text;const box=$("#pacts");box.textContent="";
  const act=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;box.append(b)};
  act("Copy",()=>navigator.clipboard.writeText(text).then(()=>say("Copied, sir."),()=>say("I could not copy it, sir.")));
  act("Save as a file",()=>{const a=el("a");a.href=URL.createObjectURL(new Blob([title+"\n\n"+text],{type:"text/plain"}));a.download="sterling-"+day()+".txt";a.click()});
  // One button to start and stop. Closing the window stops him too.
  const read_=el("button","Read it to me");read_.type="button";box.append(read_);let mine=null,watch=0;
  const quiet=()=>{clearInterval(watch);mine=null;read_.textContent="Read it to me"};
  read_.onclick=()=>{if(mine!==null&&mine===window.sayId&&talking){hush();quiet();$("#log").textContent="Stopped.";return}
    say(plain(text));mine=window.sayId;read_.textContent="Stop reading";$("#log").textContent="Reading it to you. Press Esc to stop.";
    watch=setInterval(()=>{if(mine!==window.sayId||!talking)return quiet();if(!shown($("#m-paper"))){hush();quiet();$("#log").textContent="Stopped."}},300)};
  const list=written(),at=list.findIndex(j=>j.result===text);
  if(at>0)act("Older",()=>fillPaper(list[at-1].goal,list[at-1].result));
  if(at>=0&&at<list.length-1)act("Newer",()=>fillPaper(list[at+1].goal,list[at+1].result));
  $("#ptext").parentElement.scrollTop=0}
function showPaper(j){fillPaper(j.goal,j.result);openScreen("paper")}
const lastAnswer=()=>[...history].reverse().find(m=>m.who!=="You"&&m.who!=="Error");
// "Bring up what the team wrote", "open the salon offer", "show me that".
function paperCommand(q){
  let l=q.toLowerCase().replace(/['’]/g,"").replace(/\b(please|can you|could you)\b/g," ").replace(/\s+/g," ").trim();let m,words;
  // "... in desk" or "... on the desk" opens the Desk first.
  const where=/ (?:on|in|into|onto|to) (?:the )?desk(?: mode| view)?$/,onDesk=where.test(l);l=l.replace(where,"");
  const present=()=>{if(onDesk&&!document.body.classList.contains("ar"))arStart()};
  if(/^what did (?:the )?(?:team|agents|bots|they|atlas|harvey|nexus|titan) (?:write|make|do|come up with|produce)$/.test(l))words="";
  else if((m=l.match(/^(?:open|show|bring|pull|put|display|read)(?: me)?(?: up)? (.+?)(?: up)?(?: on (?:the )?screen)?(?: to me)?$/)))words=m[1];
  else return false;
  words=words.replace(/^(?:the|that|this|my|their|a) /,"");
  const generic=words===""||/^(it|that|this|something|summit|what (?:the )?(?:team|agents|bots|they|atlas|harvey|nexus|titan|you) (?:wrote|made|did|write|came up with)|(?:team|agents|bots|job)s? (?:work|result|writing|document)|(?:finished |last )?(?:work|result|document|doc|paper|write[- ]?up|writing|piece))$/.test(words);
  const answer=/^(?:last |that )?(?:answer|reply|response)$/.test(words);
  let job=null;
  if(!generic&&!answer){
    // Named by what it was about. A screen or a website of that name always comes first.
    if(keyOf(words)||sites[words])return false;
    const bare=words.replace(/ (?:document|doc|one|thing|you wrote|they wrote)$/,""),parts=bare.split(" ").filter(w=>w.length>2&&!/^(the|for|and|about|that|team|wrote)$/.test(w));
    const noun=/^(offer|letter|email|plan|draft|proposal|report|list|script|post|message|quote|pitch)$/;
    if(!parts.length||!(parts.length>1||noun.test(parts[0])))return false;
    job=written().reverse().find(j=>parts.every(w=>j.goal.toLowerCase().includes(w)));
    if(!job&&!(parts.length===1&&noun.test(parts[0])))return false}
  if(!answer&&!job)job=written().pop();
  if(job){present();showPaper(job);say("Here is "+(generic?"what the team wrote":"it")+", sir.");return true}
  const last=lastAnswer();
  if(last){present();fillPaper("Answer from "+last.who.replace(/ \(.*/,""),plain(last.text));openScreen("paper");say("Here you are, sir.");return true}
  say(running?"They are still working on it, sir.":"Nothing has been written yet, sir.");return true}
function jobCommand(q){let m;
  if(paperCommand(q))return true;
  if(m=q.match(/^(?:(?:start|new|run|give the team) (?:a )?job(?: to)?\s*[,:]?|job\s*[,:])\s*(.+)$/i)
    ||q.match(/^(?:get|have|tell) (?:the |my )?(?:team|board|agents|specialists|bots) (?:to )?(.+)$/i)){startJob(m[1]);return true}
  if(/^(stop|cancel) (the |that |this )?job$/i.test(q)){if(running){cancelJob(running);say("Job stopped, sir.")}else say("No job is running, sir.");return true}
  if(/^(show |open |check )?(the |my )?jobs?$/i.test(q)){open_("agents");say(running?running.now+", sir.":jobs.length?"Here they are, sir.":"No jobs yet, sir.");return true}
  return false}
$("#jobgo").onclick=()=>{startJob($("#jobgoal").value);$("#jobgoal").value=""};
$("#jobgoal").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("#jobgo").click()}};
saveJobs();drawJobs();
