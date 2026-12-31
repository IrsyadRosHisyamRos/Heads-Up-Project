(() => {
const $ = id => document.getElementById(id);
const builtIn = window.HEADSUP_ITEMS || [];
const themes = ["Gaming","Anime","Movies & TV","Cartoons","Superheroes","General Knowledge","Music & Celebrities"];
const icons = {"Gaming":"🎮","Anime":"⛩️","Movies & TV":"🎬","Cartoons":"🧽","Superheroes":"🦸","General Knowledge":"🧠","Music & Celebrities":"🎤","Random":"🎲"};
let custom = JSON.parse(localStorage.getItem("hu_custom") || "[]");
let language = localStorage.getItem("hu_lang") || "en";
let duration = Number(localStorage.getItem("hu_duration") || 60);
let sound = localStorage.getItem("hu_sound") !== "false";
let selectedTheme = "Gaming", deck = [], current = null, timeLeft = duration, score = 0, passed = 0, played = 0, interval = null, history = [], audioCtx = null;
let msLeft = 0, lastTick = 0, wakeLock = null;
let transitionLock = false, transitionTimer = null, imageRequest = 0;
const allItems = () => [...builtIn,...custom];
const isMs = () => language === "ms";
const DANBOORU = "https://danbooru.donmai.us/posts.json";
// Explicit canonical tags prevent ambiguous names (e.g. Sonic, Link, Tom) from
// returning unrelated search results. Unknown/custom cards intentionally show a placeholder.
const characterTags = window.HEADSUP_TAGS || {};
function show(id){document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));$(id).classList.add("active");}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2100);}
// Square/saw waves through a compressor carry much better on phone speakers than a quiet sine.
function beep(freq=660,ms=100,type="square",delay=0){if(!sound)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state!=="running")audioCtx.resume();const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain(),k=audioCtx.createDynamicsCompressor();o.type=type;o.frequency.value=freq;o.connect(g);g.connect(k);k.connect(audioCtx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.7,t+.012);g.gain.setValueAtTime(.7,t+ms*.7/1000);g.gain.exponentialRampToValueAtTime(.0001,t+ms/1000);o.start(t);o.stop(t+ms/1000+.02);}catch(e){}}
function playFeedback(correct){if(correct){beep(988,130);beep(1319,260,"square",.13);}else{beep(784,150);beep(523,300,"square",.15);}}
function renderThemes(){
 const grid=$("themeGrid"), customThemes=[...new Set(custom.map(x=>x.theme))];
 const names=[...themes,...customThemes.filter(t=>!themes.includes(t))];grid.innerHTML="";
 names.forEach(t=>{const count=allItems().filter(x=>x.theme===t).length;const b=document.createElement("button");b.className="theme-tile";b.innerHTML=`<span class="emoji">${icons[t]||"✨"}</span><b>${escapeHtml(t)}</b><small>${count} ${isMs()?"kad":"cards"}</small>`;b.onclick=()=>prepare(t);grid.appendChild(b);});
 const r=document.createElement("button");r.className="theme-tile random";r.innerHTML=`<span class="emoji">🎲</span><b>Random</b><small>${isMs()?"Campur semua tema":"Mix all themes"}</small>`;r.onclick=()=>prepare("Random");grid.appendChild(r);
 $("themeCount").textContent=`${allItems().length} ${isMs()?"kad tersedia":"cards available"}`;$("chooseTitle").textContent=isMs()?"Pilih tema":"Choose a theme";
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function prepare(theme){selectedTheme=theme;const pool=allItems().filter(x=>theme==="Random"||x.theme===theme);if(!pool.length){toast("No cards in this theme yet.");return;}deck=shuffle(pool.slice());$("readyTitle").textContent=theme;$("readyDesc").textContent=isMs()?"Letakkan telefon secara melintang dan halakan skrin kepada rakan anda.":"Turn your phone sideways (landscape) and face the screen towards your friends.";$("startBtn").textContent=isMs()?"Saya bersedia →":"I'm ready →";show("ready");}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
async function enterImmersive(){
 // Request fullscreen first, while the Start button's user gesture is still active.
 try{if(!document.fullscreenElement){const fs=document.documentElement.requestFullscreen?.();if(fs)await fs;}}catch(e){}
 try{if(window.AndroidGameBridge?.setGameMode)window.AndroidGameBridge.setGameMode(true);}catch(e){}
 try{if(screen.orientation?.lock)if(document.body.classList.contains("playing"))await screen.orientation.lock("landscape");}catch(e){}
}
function leaveImmersive(){
 try{if(window.AndroidGameBridge?.setGameMode)window.AndroidGameBridge.setGameMode(false);}catch(e){}
 try{if(screen.orientation?.unlock)screen.orientation.unlock();}catch(e){}
 try{if(document.fullscreenElement)document.exitFullscreen?.();}catch(e){}
}
let paused=false, unlockTimer=null;
function endTransition(){$("answerFeedback").classList.remove("show");transitionLock=false;if(msLeft<=0){finish();return;}nextCard();}
function pause(){if(paused||!document.body.classList.contains("playing"))return;paused=true;clearTimeout(transitionTimer);$("pauseMenu").classList.remove("hidden");const q=$("quitBtn");let n=3;q.disabled=true;q.textContent=`Exit (${n})`;clearInterval(unlockTimer);unlockTimer=setInterval(()=>{n--;q.textContent=n>0?`Exit (${n})`:"✕ Exit game";if(n<=0){q.disabled=false;clearInterval(unlockTimer);}},1000);}
function resume(){if(!paused)return;paused=false;clearInterval(unlockTimer);$("pauseMenu").classList.add("hidden");lastTick=performance.now();if(transitionLock)transitionTimer=setTimeout(endTransition,2000);}
function start(){paused=false;$("pauseMenu").classList.add("hidden");score=passed=played=0;history=[];msLeft=duration*1000;timeLeft=duration;transitionLock=false;clearTimeout(transitionTimer);$("answerFeedback").className="answer-feedback";show("game");document.body.classList.add("playing");document.activeElement?.blur();enterImmersive();keepAwake();beep(520,80);nextCard();$("timer").textContent=timeLeft;lastTick=performance.now();clearInterval(interval);interval=setInterval(tick,100);}
// Counts only unlocked time, so the 2s handoff never eats into the round.
function tick(){const now=performance.now(),delta=Math.min(now-lastTick,1000);lastTick=now;if(transitionLock||paused)return;msLeft-=delta;timeLeft=Math.max(0,Math.ceil(msLeft/1000));if(msLeft<=0)finish();$("timer").textContent=timeLeft;}
async function keepAwake(){try{const l=await navigator.wakeLock?.request("screen");if(!l)return;if(document.body.classList.contains("playing"))wakeLock=l;else l.release();}catch(e){}}
function stopRound(){clearInterval(interval);interval=null;clearTimeout(transitionTimer);clearInterval(unlockTimer);paused=false;$("pauseMenu").classList.add("hidden");transitionLock=false;current=null;imageRequest++;try{wakeLock?.release();}catch(e){}wakeLock=null;leaveImmersive();document.body.classList.remove("playing");}
function nextCard(){if(!deck.length)deck=shuffle(allItems().filter(x=>selectedTheme==="Random"||x.theme===selectedTheme));current=deck.pop();if(!current){finish();return;}renderCard(current);}
function danbooruTags(item){return characterTags[item.name]||null;}
async function loadCharacterImage(item){
 const img=$("characterImage"),placeholder=$("loadingImage"),request=++imageRequest;
 img.classList.add("hidden");img.removeAttribute("src");img.parentElement.style.removeProperty("--art");placeholder.classList.remove("hidden");placeholder.textContent="✦";
 const tags=danbooruTags(item);const note=m=>{if(request===imageRequest&&current===item)placeholder.textContent=m;};
 if(!window.HEADSUP_TAGS){note("Picture error: tags.js is missing");return;}
 if(!tags)return;
 note("Loading picture…");let why="no suitable picture found";
 // Anonymous searches allow only 2 tags (character + solo); rating: does not count.
 const blocked=/(^| )(swimsuit|bikini|underwear|panties|bra|lingerie|cleavage|nude|ass|blood|gore|guro|comic|meme|trading_card|card_\(medium\))( |$)/;
 for(const [tag,extra] of [...tags.map(t=>[t," close-up"]),...tags.map(t=>[t,""])]){
  try{
   const q=new URLSearchParams({tags:`${tag}${extra} rating:g`,limit:"100",only:"id,tag_string,score,rating,file_ext,large_file_url,file_url,preview_file_url"});
   // Vary the results by picking one of the first 3 pages; rarer characters fall back to page 1.
   q.set("page",String(1+Math.floor(Math.random()*3)));
   let response=await fetch(`${DANBOORU}?${q}`),posts=response.ok?await response.json():[];
   if(response.ok&&!posts.length&&q.get("page")!=="1"){q.set("page","1");response=await fetch(`${DANBOORU}?${q}`);posts=response.ok?await response.json():[];}
   if(!response.ok){why=`Danbooru replied ${response.status}`;continue;}
   if(request!==imageRequest||current!==item)return;
   const safe=posts.filter(p=>p.rating==="g"&&p.score>=0&&/^(jpg|jpeg|png|webp)$/.test(p.file_ext)&&(p.large_file_url||p.file_url)&&String(p.tag_string).split(" ").includes(tag)&&!blocked.test(p.tag_string));
   if(!safe.length)continue;
   // solo would be a third tag, so prefer it (and tight framing) here instead.
   const has=(p,t)=>String(p.tag_string).split(" ").includes(t);
   let pool=safe;
   for(const want of [p=>has(p,"solo"),p=>has(p,"close-up")||has(p,"portrait")||has(p,"upper_body")]){const m=pool.filter(want);if(m.length)pool=m;}
   const chosen=pool[Math.floor(Math.random()*pool.length)];
   const urls=[chosen.large_file_url||chosen.file_url,chosen.preview_file_url].filter(Boolean);
   img.onload=()=>{if(request!==imageRequest)return;placeholder.classList.add("hidden");img.classList.remove("hidden");img.parentElement.style.setProperty("--art",`url("${img.src}")`);item.sourceUrl=`https://danbooru.donmai.us/posts/${chosen.id}`;};
   img.onerror=()=>{if(request!==imageRequest)return;urls.shift();if(urls.length)img.src=urls[0];else note("Picture error: image file would not load");};
   img.src=urls[0];return;
  }catch(e){why=`search failed (${e.name})`;}
 }
 note("Picture error: "+why);
}
function renderCard(item){
 $("word").textContent=isMs()?(item.nameMs||item.name):item.name;$("franchise").textContent=item.franchise||"";$("cardTheme").textContent=selectedTheme;
 // The character's own theme only adds information in a Random round.
 $("subtext").textContent=selectedTheme==="Random"?item.theme:"";
 loadCharacterImage(item);
}
function answer(correct){
 if(!current||paused||transitionLock||timeLeft<=0)return;
 transitionLock=true;played++;if(correct)score++;else passed++;
 history.push({item:current,name:isMs()?(current.nameMs||current.name):current.name,correct});
 playFeedback(correct);const feedback=$("answerFeedback");feedback.textContent=correct?(isMs()?"BETUL!":"CORRECT!"):(isMs()?"LALU!":"PASS!");feedback.className="answer-feedback show "+(correct?"is-correct":"is-pass");
 // Freeze the round timer and reject every additional input during the two-second handoff.
 transitionTimer=setTimeout(endTransition,2000);
}
function finish(){stopRound();$("finalScore").textContent=score;$("passedCount").textContent=passed;$("playedCount").textContent=played;$("answerReview").innerHTML=history.slice(-12).map(x=>`<div class="review-item">${escapeHtml(x.name)}${x.item.sourceUrl?`<a href="${x.item.sourceUrl}" target="_blank" rel="noopener noreferrer" style="color:#d8caff">Danbooru</a>`:""}<span>${x.correct?"✓":"↷"}</span></div>`).join("");show("results");beep(520,180);}
function exitGame(){stopRound();show("home");renderThemes();}
function bindZone(id,correct){$(id).addEventListener("pointerdown",e=>{e.preventDefault();if(e.button<=0)answer(correct);});}
bindZone("passZone",false);bindZone("correctZone",true);
$("pauseBtn").onclick=pause;$("resumeBtn").onclick=resume;$("quitBtn").onclick=exitGame;
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
$("game").addEventListener("contextmenu",e=>e.preventDefault());
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&document.body.classList.contains("playing"))keepAwake();});
function renderCustom(){const list=$("customList");list.innerHTML=custom.length?custom.map((x,i)=>`<div class="custom-list-item"><span><b>${escapeHtml(x.name)}</b> · ${escapeHtml(x.theme)}</span><button data-del="${i}">Remove</button></div>`).join(""):"<p class='muted'>No custom entries yet.</p>";list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{custom.splice(Number(b.dataset.del),1);saveCustom();});}
function saveCustom(){localStorage.setItem("hu_custom",JSON.stringify(custom));renderCustom();renderThemes();}
$("startBtn").onclick=start;$("againBtn").onclick=()=>prepare(selectedTheme);$("homeBtn").onclick=()=>{show("home");renderThemes();};
$("customBtn").onclick=()=>{renderCustom();show("custom");};$("settingsBtn").onclick=()=>show("settings");
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show(b.dataset.back));
$("customForm").onsubmit=e=>{e.preventDefault();const theme=$("newTheme").value.trim(),name=$("newWord").value.trim();if(!theme||!name)return;custom.push({id:"custom-"+Date.now(),theme,name,nameMs:name,franchise:$("newSource").value.trim(),subtext:$("newSubtext").value.trim()||theme,subtextMs:$("newSubtext").value.trim()||theme});saveCustom();e.target.reset();toast("Entry added!");};
$("duration").value=String(duration);$("language").value=language;$("soundToggle").checked=sound;
$("duration").onchange=e=>{duration=Number(e.target.value);localStorage.setItem("hu_duration",duration);toast("Timer updated.");};
$("language").onchange=e=>{language=e.target.value;localStorage.setItem("hu_lang",language);renderThemes();};
$("soundToggle").onchange=e=>{sound=e.target.checked;localStorage.setItem("hu_sound",sound);};
$("langBtn").onclick=()=>{language=language==="en"?"ms":"en";localStorage.setItem("hu_lang",language);$("language").value=language;renderThemes();};
document.addEventListener("keydown",e=>{if(!$("game").classList.contains("active"))return;if(e.repeat)return;if(e.key==="Escape"){paused?resume():pause();return;}if(e.key==="ArrowUp"||e.key===" "){e.preventDefault();answer(true);}if(e.key==="ArrowDown"||e.key==="Backspace"){e.preventDefault();answer(false);}});
window.addEventListener("headsUpKey",e=>{if(!$("game").classList.contains("active"))return;if(e.detail?.action==="correct")answer(true);if(e.detail?.action==="pass")answer(false);});
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderThemes();
})();
