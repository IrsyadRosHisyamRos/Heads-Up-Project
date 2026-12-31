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
let msLeft = 0, lastTick = 0, holdTimer = null, wakeLock = null;
let transitionLock = false, transitionTimer = null, imageRequest = 0;
const allItems = () => [...builtIn,...custom];
const isMs = () => language === "ms";
const DANBOORU = "https://danbooru.donmai.us/posts.json";
// Explicit canonical tags prevent ambiguous names (e.g. Sonic, Link, Tom) from
// returning unrelated search results. Unknown/custom cards intentionally show a placeholder.
const characterTags = {
 "Mario":["mario_(mario)"],"Link":["link_(the_legend_of_zelda)"],"Lara Croft":["lara_croft"],"Pikachu":["pikachu"],"Sonic":["sonic_(sonic_the_hedgehog)"],"Kirby":["kirby_(character)"],
 "Naruto Uzumaki":["uzumaki_naruto"],"Monkey D. Luffy":["monkey_d._luffy","monkey_d_luffy"],"Son Goku":["son_goku"],"Sailor Moon":["tsukino_usagi"],"Satoru Gojo":["gojou_satoru"],"Tanjiro Kamado":["kamado_tanjirou"],"Eren Yeager":["yeager_eren"],"Izuku Midoriya":["midoriya_izuku"],"Light Yagami":["yagami_light"],"Anya Forger":["anya_forger"],"Levi Ackerman":["ackerman_levi"],"Kakashi Hatake":["hatake_kakashi"],"Roronoa Zoro":["roronoa_zoro"],"Nezuko Kamado":["kamado_nezuko"],"Edward Elric":["edward_elric"],"Totoro":["totoro"],"Nami":["nami_(one_piece)"],"Sasuke Uchiha":["uchiha_sasuke"],"Kyojuro Rengoku":["rengoku_kyojurou"],
 "SpongeBob SquarePants":["spongebob_squarepants"],"Bugs Bunny":["bugs_bunny"],"Mickey Mouse":["mickey_mouse"],"Scooby-Doo":["scooby_doo"],"Tom":["tom_(tom_and_jerry)"],"Jerry":["jerry_(tom_and_jerry)"],"Doraemon":["doraemon"],"Shin-chan":["nono_hara_shinnosuke"],"Ben Tennyson":["ben_tennyson"],"Finn the Human":["finn_(adventure_time)"],"Jake the Dog":["jake_(adventure_time)"],"Rick Sanchez":["rick_sanchez"],"Aang":["aang"],"Po":["po_(kung_fu_panda)"],"Puss in Boots":["puss_in_boots"],"Elsa":["elsa_(frozen)"],"Gru":["gru_(despicable_me)"],"Garfield":["garfield_(character)"],
 "Spider-Man":["spider-man"],"Batman":["batman"],"Superman":["superman"],"Wonder Woman":["wonder_woman"],"Iron Man":["iron_man"],"Captain America":["captain_america"],"Thor":["thor_(marvel)"],"Black Panther":["black_panther_(marvel)"],"The Flash":["the_flash"],"Aquaman":["aquaman"],"Hulk":["hulk"],"Wolverine":["wolverine"],"Deadpool":["deadpool"],"Doctor Strange":["doctor_strange"],"Harley Quinn":["harley_quinn"],
};
function show(id){document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));$(id).classList.add("active");}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2100);}
function beep(freq=660,ms=100){if(!sound)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type="sine";o.frequency.value=freq;o.connect(g);g.connect(audioCtx.destination);g.gain.setValueAtTime(.0001,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.09,audioCtx.currentTime+.012);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+ms/1000);o.start();o.stop(audioCtx.currentTime+ms/1000+.02);}catch(e){}}
function playFeedback(correct){if(!sound)return;beep(correct?880:300,105);setTimeout(()=>beep(correct?1175:220,115),125);}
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
function start(){score=passed=played=0;history=[];msLeft=duration*1000;timeLeft=duration;transitionLock=false;clearTimeout(transitionTimer);$("answerFeedback").className="answer-feedback";show("game");document.body.classList.add("playing");document.activeElement?.blur();enterImmersive();keepAwake();beep(520,80);nextCard();lastTick=performance.now();clearInterval(interval);interval=setInterval(tick,100);}
// Counts only unlocked time, so the 2s handoff never eats into the round.
function tick(){const now=performance.now(),delta=Math.min(now-lastTick,1000);lastTick=now;if(transitionLock)return;msLeft-=delta;timeLeft=Math.max(0,Math.ceil(msLeft/1000));if(msLeft<=0)finish();}
async function keepAwake(){try{const l=await navigator.wakeLock?.request("screen");if(!l)return;if(document.body.classList.contains("playing"))wakeLock=l;else l.release();}catch(e){}}
function stopRound(){clearInterval(interval);interval=null;clearTimeout(transitionTimer);clearTimeout(holdTimer);transitionLock=false;current=null;imageRequest++;try{wakeLock?.release();}catch(e){}wakeLock=null;leaveImmersive();document.body.classList.remove("playing");}
function nextCard(){if(!deck.length)deck=shuffle(allItems().filter(x=>selectedTheme==="Random"||x.theme===selectedTheme));current=deck.pop();if(!current){finish();return;}renderCard(current);}
function danbooruTags(item){return characterTags[item.name]||null;}
async function loadCharacterImage(item){
 const img=$("characterImage"),placeholder=$("loadingImage"),request=++imageRequest;
 img.classList.add("hidden");img.removeAttribute("src");placeholder.classList.remove("hidden");placeholder.textContent="✦";
 const tags=danbooruTags(item);if(!tags)return;
 // Danbooru's tag search is exact; rating:g excludes sensitive/questionable/explicit posts.
 // Require solo and prefer a simple background so cards remain legible at a glance.
 for(const tag of tags){
  for(const poseTags of ["solo standing","solo"]){
   try{
    const q=encodeURIComponent(`rating:g ${tag} ${poseTags} order:score`);
    const response=await fetch(`${DANBOORU}?tags=${q}&limit=12&only=id,tag_string,score,rating,large_file_url,file_url,preview_file_url`);
    if(!response.ok)continue;
    const posts=await response.json();
    if(request!==imageRequest||current!==item)return;
    const exact=posts.filter(p=>p.rating==="g"&&String(p.tag_string||"").split(/\s+/).includes(tag)&&p.score>=0);
    // Prefer clean, simple compositions and full-body/standing poses; exact character tag is mandatory.
    exact.sort((a,b)=>{
     const rank=p=>Number(String(p.tag_string).includes("simple_background"))*3+Number(String(p.tag_string).includes("full_body"))*2+Number(String(p.tag_string).includes("standing"));
     return rank(b)-rank(a)||(b.score||0)-(a.score||0);
    });
    const chosen=exact.find(p=>p.large_file_url||p.file_url||p.preview_file_url);
    if(chosen){
     const url=chosen.large_file_url||chosen.file_url||chosen.preview_file_url;
     img.onload=()=>{if(request!==imageRequest)return;placeholder.classList.add("hidden");img.classList.remove("hidden");item.sourceUrl=`https://danbooru.donmai.us/posts/${chosen.id}`;};
     img.onerror=()=>{if(request===imageRequest){img.classList.add("hidden");placeholder.classList.remove("hidden");}};
     img.src=url;return;
    }
   }catch(e){}
  }
 }
}
function renderCard(item){
 $("word").textContent=isMs()?(item.nameMs||item.name):item.name;$("franchise").textContent=item.franchise||"";$("subtext").textContent=(isMs()?(item.subtextMs||item.subtext):item.subtext)||item.theme;$("cardTheme").textContent=item.theme;
 loadCharacterImage(item);
}
function answer(correct){
 if(!current||transitionLock||timeLeft<=0)return;
 transitionLock=true;played++;if(correct)score++;else passed++;
 history.push({item:current,name:isMs()?(current.nameMs||current.name):current.name,correct});
 playFeedback(correct);const feedback=$("answerFeedback");feedback.textContent=correct?(isMs()?"BETUL!":"CORRECT!"):(isMs()?"LALU!":"PASS!");feedback.className="answer-feedback show "+(correct?"is-correct":"is-pass");
 // Freeze the round timer and reject every additional input during the two-second handoff.
 transitionTimer=setTimeout(()=>{feedback.classList.remove("show");transitionLock=false;if(timeLeft<=0){finish();return;}nextCard();},2000);
}
function finish(){stopRound();$("finalScore").textContent=score;$("passedCount").textContent=passed;$("playedCount").textContent=played;$("answerReview").innerHTML=history.slice(-12).map(x=>`<div class="review-item">${escapeHtml(x.name)}${x.item.sourceUrl?`<a href="${x.item.sourceUrl}" target="_blank" rel="noopener noreferrer" style="color:#d8caff">Danbooru</a>`:""}<span>${x.correct?"✓":"↷"}</span></div>`).join("");show("results");beep(520,180);}
function exitGame(){stopRound();show("home");renderThemes();}
// Act on release. Holding the left half for 5s exits, and never also counts as a pass.
function bindZone(id,correct){const el=$(id);let pid=null,held=false;
 el.addEventListener("pointerdown",e=>{if(pid!==null||e.button>0)return;e.preventDefault();pid=e.pointerId;held=false;try{el.setPointerCapture(pid);}catch(x){}if(!correct)holdTimer=setTimeout(()=>{held=true;pid=null;exitGame();},5000);});
 const end=(e,tap)=>{if(e.pointerId!==pid)return;pid=null;if(!correct)clearTimeout(holdTimer);if(tap&&!held)answer(correct);};
 // Stops the finger lift after a 5s hold from clicking whatever is now underneath.
 el.addEventListener("touchend",e=>e.preventDefault(),{passive:false});
 el.addEventListener("pointerup",e=>end(e,true));el.addEventListener("pointercancel",e=>end(e,false));el.addEventListener("lostpointercapture",e=>end(e,false));
}
bindZone("passZone",false);bindZone("correctZone",true);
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
document.addEventListener("keydown",e=>{if(!$("game").classList.contains("active"))return;if(e.repeat)return;if(e.key==="Escape")exitGame();if(e.key==="ArrowUp"||e.key===" "){e.preventDefault();answer(true);}if(e.key==="ArrowDown"||e.key==="Backspace"){e.preventDefault();answer(false);}});
window.addEventListener("headsUpKey",e=>{if(!$("game").classList.contains("active"))return;if(e.detail?.action==="correct")answer(true);if(e.detail?.action==="pass")answer(false);});
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderThemes();
})();
