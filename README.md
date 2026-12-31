# Sterling OS

## Start
- Double-click `Start Sterling.cmd`, or double-click `Add Sterling to Desktop.cmd` once and use the desktop icon.
  Run that again if you move the folder.
- Close with Alt+F4. Opening it again while it is running just brings up its window.
- Needs Windows with Microsoft Edge. Nothing runs at startup unless you turn on clap to open.

## Connect Claude or ChatGPT (once)
Double-click `Connect AI.cmd`, or use Connect in Settings, and sign in with your own account in the browser.
Pick which one answers in Settings, or say "use Claude" / "use ChatGPT". Answers count against your plan's limits.
ChatGPT runs through Codex, read-only here, but it can read files on this PC.
Anything that is not a built-in command goes to the model, with your memory notes, open tasks and recent chat.

## Talking to it
Type in the bar (Ctrl+K), press Talk or Ctrl+Space, or turn Listening on and start with "Sterling" (or "Jarvis").
Follow-ups work for 15 seconds. "Stop listening" ends it. "Help" reads examples.

| For | Say |
|---|---|
| Reminders | remind me in 10 minutes to stretch · remind me at 5pm to call (only while Sterling is open; ones missed in the last day show when you next open it) |
| Dates and times | on 5 January · on the 1st · next week · in 3 days · at noon · at half five · tomorrow morning |
| Alarms and lists | set an alarm for 7am · what are my reminders · what's my next task · cancel the call Sam reminder · undo |
| Tasks | add a 30 minute outreach block tomorrow at 16:00 · show today · mark ... done · move ... to tomorrow |
| Focus | start a 25 minute focus · pause the timer · how long is left · stop the timer |
| Money | add £20 expense for fuel · how much have I made this month |
| Memory and notes | remember that ... · what do you remember about ... · forget ... · undo · note ... · read my notes |
| Review | show review · Goodnight Sterling |
| Weather | what's the weather · will it rain today |
| Screens | close money · undo · put money and today side by side · make notes bigger · move chat to the top left · full screen chat · tidy the screens |
| Leads and money | add a lead Bella Salon · what are my leads · move Bella Salon to contacted · I spent £20 on fuel on Monday · I got paid 150 by Jo · delete the last expense · how much did I make last month |
| Repeats and timers | remind me to post every day at 9am · add task gym every Monday at 5pm · set a timer for 90 seconds · wake me up at 7 |
| Quick answers | time in Tokyo · what is 15% of 240 · how many tasks do I have · how many days until 1 January · say that again · speak slower · move call the gym to Friday at 9am |
| Web | open amazon · search for ... · click the first result · click sign in · type ... · scroll down · go back |
| Video, maps, cameras | play ... · map of ... · wikipedia ... · show me a live camera of Tokyo · next camera |
| Apps | open Notepad / Word / Calculator / VS Code |
| Look | blue theme · forest theme |
| Agents | ask Atlas ... · switch to Harvey (the same AI with a different brief) |
| Jobs | job: write a one-page offer for local salons · get the team to research booking tools · show jobs · stop the job |
| Reading their work | bring it up · show me what the team wrote · open the salon offer · show the last answer · move the document left · make it bigger |
| Windows | minimise money · restore everything · money left half · make it wider / taller · full screen · exit full screen · only show money and notes · open today and money · tile everything · double-click a title |
| Hands | pinch to click and drag · pinch with both hands on one screen to stretch it · fist resizing on / off (off by default) · arm gestures on / off (off by default) · turn tracking on / off |
| Voice | mute · unmute · next voice · change voice to Ryan · deeper voice · speak slower |
| Screen and monitors | look at my screen · what's on my screen · use both monitors · move to the other monitor · one monitor · see through · solid · fade the window |
| Team | ask the team how to price a retainer · ask Atlas and Harvey ... · check that · get Harvey to check that · check that with ChatGPT · stop |

## The screens
The left menu opens each one: Command, Today, Meridian (leads and follow-ups), Money (what you record),
Review, Agents, Chat, Memory, Weather and Notes. Keys 1 to 8 jump between them; Esc goes back.
**Desk** floats them: drag by the title, resize from the bottom-right corner.
**The core:** drag to spin it, click to start or stop talking.

## Browser inside Sterling
A hidden Edge with its own profile shows pages on a Sterling screen. "Open outside" hands a page to your own browser,
or say "... in my browser". Some sites refuse a hidden browser, sound may not play, downloads are blocked.
While it runs, other software on this PC could also control it, so only sign in there to what you are happy with.

## Hand tracking
Press Tracking. Gestures start **paused**. The first time, a four-step setup runs (run it again from Settings).
The **Gestures** button (or "what gestures can I do") lists the movements for your current settings.

| Do this | It does |
|---|---|
| Open palm held still, about 1 second | Gestures on (about 2 seconds to pause) |
| Point with your index finger | Move the pointer |
| Quick pinch | Click |
| Pinch, hold and move | Drag a screen; scroll a web page |
| Pinch with both hands | Resize |
| Fist over a screen, then open (off unless you say fist resizing on) | Right hand grows it, left shrinks it |
| Two fingers up, move | Scroll |
| Both hands above your head / arms straight out (off unless you say arm gestures on) | Wake / close screens |

Esc pauses; Ctrl+Shift+G turns gestures on or off; press Tracking again to turn the camera off.
Camera frames are processed on your PC and not recorded. The recognition files download from jsDelivr and Google.
One webcam cannot give true 3D; poor light, blur and crossed hands reduce accuracy.

## What has and has not been tested
Tested in a Linux browser with typed commands, simulated hands, local test pages and stand-in AI and weather replies.
**Not tested on your PC:** real camera recognition, microphone, spoken voice, AI answers, live cameras, real websites,
opening apps. The voice is a British one from Edge, not the film actor's.

### 3-minute camera check
1. Press Tracking, finish setup, hold an open palm until it says "Gestures on".
2. Pinch a button five times: five clicks. Hold a pinch: nothing repeats.
3. Drag Notes across. Hide your hand mid-drag: it should let go where it is.
4. Play a video and check you can still see yourself.
5. If something is off, use Settings, "Save a 10 second report" (saved to Downloads).

## Your data
Stored by Edge on this PC in `%LOCALAPPDATA%\JarvisScreen`, not encrypted by Sterling.
Back it up with Memory, Export backup. To remove everything, close Sterling and delete that folder and this one.
Family, health, age and faith notes from your brief were not imported.
Weather comes from open-meteo and live cameras from YouTube. Edge's speech recognition may send audio to Microsoft while you talk.

## Not built yet
Reminders while Sterling is closed, calendar, starting with Windows, research-to-document, fitness, study and creative areas.
Sterling cannot control other programs or close your browser's tabs.

## Files
`index.html` screen · `app.js` logic · `ui.js` looks and keys · `tracking.js`, `tracking-core.js`, `track-worker.js` camera ·
`sterling.ps1` local server and allowed apps.

## Jobs

A job is planned by Sterling, passed between the agents, checked, then written up. You can keep using Sterling while it runs. It usually takes five to eight AI requests, so it uses more of your allowance than a question. Research steps can search the web (Claude only) and are not given your saved memory or tasks. Jobs only run while Sterling is open. Nothing is added to your tasks, leads or notes until you press the button for it, and nothing is ever sent or bought.

## Looking at your screen

Only when you ask. Sterling steps out of the way, takes one picture of your monitors, sends it with your question to the AI you have chosen, and deletes the file. It cannot click or type in other programs. Do not ask while passwords or bank details are showing.

While he is talking, say **Sterling, stop** to cut him off. Ask something while he is still answering and he does it next.

## See-through mode

1. Double-click **Set up see-through** once. It downloads Electron 45.8.2 (151 MB, about 350 MB unpacked) from its official release page on GitHub and checks it before opening it.
2. Close Sterling and open it again.
3. Say **see through**. Sterling's panels float over your desktop with everything else clear, and clicks go through to your programs. The main window minimises and keeps listening.
4. Say **solid**, or press **Full Sterling**, to go back. Ctrl+Shift+Space jumps to the typing box from any program, and Ctrl+Shift+X closes the layer. Panels stay where you drag them.

Hand tracking works only in the full window. If you have a drive D, the files go in `D:\Sterling-data` (running setup again moves an earlier copy there). To remove see-through mode, delete `D:\Sterling-data\see-through` or `overlay\runtime`.

## Grabbing screens with your hand
Turn gestures on (open palm, one second). Point at a screen, pinch thumb and finger, move, then open your fingers. Start the pinch with your fingers apart: a hand that arrives already pinched is ignored. Esc stops at once. Settings has how long to keep hold if your hand drops out of view, and "Show measurements" shows what the camera thinks your hand is doing.

## Scenery
Settings: full effects, reduced effects or a still background, northern lights strength, background brightness, and whether the mountains shift with the mouse. It holds still while the camera is on, and steps down by itself on a computer that cannot keep up.

Settings: Scenery (Auto, High, Balanced, Low, Still picture), northern lights strength and speed, background brightness,
mountains shifting with the mouse, and Reduce motion. Auto starts high and only ever steps down, after repeated slow frames.
Developer: frame times (bottom of Settings) shows typical and worst frame times, long frames and stalls on your own PC.

## Clicking and typing by hand
Point at something clickable and keep still: the ring fills and it clicks. Say "click that" to click at once, or pinch. Say "keyboard" for the on-screen keyboard, and "close keyboard" to put it away. Settings can switch point-and-hold off.

## Agents and / commands
The Agents screen groups the five: In charge (Sterling), Your business (Atlas, Harvey), Tech (Nexus), You (Titan).
Type `/` in the box for the list. `/harvey chase this late invoice` asks Harvey once; `/harvey` on its own makes him the one answering.
`/team`, `/money`, `/today`, `/leads`, `/chat`, `/memory`, `/keyboard`, `/help`.

## Bills and spending limits (Money screen)
Sterling never pays anything and never holds card or bank details. "pay phone" shows the amount and website and opens the page; you press Pay.
"add a bill for phone, 15 pounds, on the 3rd", "what bills are due", "mark phone as paid",
"warn me if anything is over £20", "tell me if I spend over £100 this month". Only what you record in Money is counted.

## Controlling this computer
Volume: "turn the volume up", "quieter", "mute the computer". Music: "next song", "pause the music".
Windows: "show the desktop", "close the Chrome window", "maximise the Spotify app", "snap Word to the left".
Open: "open the Spotify app", "open the file called January invoice". Type: "type hello into Notepad" (Enter is not pressed).
Power: "lock my computer"; "shut down / restart / sleep the computer" asks first; "cancel shutdown".
Limits: only your own words do this, never an AI reply. It will not type into terminals, password managers or sign-in and payment windows,
will not delete anything, and only opens documents, pictures, music and video. Apps come from your Start menu.

## Clap to open
Run `Set up clap.cmd` once. Two claps then opens Sterling whenever you are signed in. `Test clap.cmd` shows what it hears
(keys 1, 2, 3 change sensitivity; run Set up clap again afterwards). `Remove clap.cmd` turns it off.
The microphone stays on to listen; nothing is recorded, saved or sent.

## Files and folders (Files screen)
Kept on drive D in `D:\Sterling-data\Files` (Documents\Sterling Files if there is no D drive).
"make a folder called Clients", "open the Clients folder", "show my files", "save that to Clients", "save my notes to Clients",
"save the money spreadsheet to Accounts". Add your own files with the button or by dragging them onto the screen (200 MB each at most).
Text and pictures open inside Sterling; documents, music and video open in their own program; programs are stored but never run.
Bin moves things to the Bin folder. Nothing is deleted or written over.

## Leads found by agents, and lead files
On Meridian, choose an agent, a kind of business and a town and press Find leads, or say "find 5 salon leads in Leeds"
(add "and save them to Clients" to file them). `/harvey find gym leads in York` works too. It searches the web with Claude
(a couple of minutes, uses your allowance), adds only businesses it can show a source for, and marks them not checked.
It collects no people's names, emails or phone numbers.
"To folder" on a lead, or "Save every lead as its own file", makes one text file per business, named after it, in the folder
you name (Leads if blank). Saving again updates the file and puts the old copy in the Bin. "save the Fit Gym lead to Clients".

## Added from the master brief (31 December)

- Delete, Remove, Clear and Bin ask inside Sterling, by mouse, keyboard or pinch. A near miss with a pinch never presses them.
- If a drag fails, type "pinch report". It lists the last 20 pinches: what was under your hand, whether it moved and why it ended. No pictures are kept.
- "show my record" lists finished repeating tasks and focus sessions from now on.
- Business questions include your open leads and this month's recorded money. Gym, faith and family notes are sent only with questions about them, or general planning.
- Stopping a job closes the AI program working on it.
- A phone reminder counts as sent only when Telegram accepts it, and is tried again every five minutes if not. Reminders never place calls.
- Importing a backup checks it, shows what is in it and downloads a copy of your current data first.
- A red notice appears if something could not be saved.

## Leads to delivery, money types and logs (31 December)
- Open a lead: set your price, draft a first message, follow-up or proposal. Sterling never sends it. Press "I sent ..." after you have.
- "They said yes" makes a delivery list. It does not record any payment.
- Or say: "write a proposal for <business>".
- Money: change a line's type under Latest. "Between my accounts" and "My own money in" are not income.
- "log workout: ...", "log study: ...", "log prayer: ...", "log haircut: ...", "log creative: ..."; "show my training log"; "delete last log". Logs stay on this PC.
- "set my home town to <town>" (looks the name up with Open-Meteo).
