// Sterling: "text me ..." and "call me ...", and due reminders sent to your phone.
async function toPhone(kind,text,quiet){
  try{const r=await fetch("/telegram",{method:"POST",headers:{"X-Sterling":window.TOKEN||"","X-Kind":kind},body:text});
    const reply=await r.text();
    // A reminder sent in the background stays silent, so it never talks over the reminder itself.
    if(!quiet)say(reply);return r.ok}
  catch(e){if(!quiet)say("The launcher is not running.");return false}}
const commandBeforePhone=command;
command=function(raw,fromModel){
  const q=String(raw).trim().replace(/^(?:st[ei]rling|jarvis)[,\s]+/i,"").replace(/[.!?]+$/,"");let m;
  // Only your own typed or spoken words can send anything, never the model's.
  if(!fromModel){
    if(/^test telegram$/i.test(q))return toPhone("message","Sterling here. Messages are working.");
    if(/^test (?:a )?call$/i.test(q))return toPhone("call","Sterling here. Calls are working.");
    if(m=q.match(/^(?:text|message|telegram) me(?: (?:that|saying|to say))?:? (.+)$/i))return toPhone("message",m[1]);
    if(m=q.match(/^(?:call|ring|phone) me(?: (?:and (?:say|tell me)|saying|to say|about):? (.+))?$/i))return toPhone("call",m[1]||"Sterling here. You asked me to call, sir.")}
  return commandBeforePhone(raw,fromModel)};
// A reminder counts as sent only when Telegram accepts it. A failure or quiet hours means it is tried again,
// five minutes later at the earliest. No reminder ever places a call by itself.
const phoneWait={};
async function phoneReminders(){
  for(const t of dueNow()){const key=t.id+" "+t.date+" "+t.time;if(missed(t)||read("phoned",[]).includes(key)||Date.now()<(phoneWait[key]||0))continue;
    phoneWait[key]=Date.now()+300000;
    if(await toPhone("message","Reminder: "+t.title+" ("+t.time+")",true))put("phoned",JSON.stringify([...read("phoned",[]),key].slice(-50)))}}
setInterval(phoneReminders,15000);
