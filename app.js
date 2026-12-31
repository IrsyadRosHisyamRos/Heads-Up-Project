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
let transitionLock = false, transitionTimer = null, imageRequest = 0;
const allItems = () => [...builtIn,...custom];
const isMs = () => language === "ms";
const DANBOORU = "https://danbooru.donmai.us/posts.json";
const characterTags = {
 "Mario":["mario_(mario)"],"Link":["link_(the_legend_of_zelda)"],"Lara Croft":["lara_croft"],"Pikachu":["pikachu"],"Sonic":["sonic_(sonic_the_hedgehog)"],"Kirby":["kirby_(character)"],
 "Naruto Uzumaki":["uzumaki_naruto"],"Monkey D. Luffy":["monkey_d._luffy","monkey_d_luffy"],"Son Goku":["son_goku"],"Sailor Moon":["tsukino_usagi"],"Satoru Gojo":["gojou_satoru"],"Tanjiro Kamado":["kamado_tanjirou"],"Eren Yeager":["yeager_eren"],"Izuku Midoriya":["midoriya_izuku"],"Light Yagami":["yagami_light"],"Anya Forger":["anya_forger"],"Levi Ackerman":["ackerman_levi"],"Kakashi Hatake":["hatake_kakashi"],"Roronoa Zoro":["roronoa_zoro"],"Nezuko Kamado":["kamado_nezuko"],"Edward Elric":["edward_elric"],"Totoro":["totoro"],"Nami":["nami_(one_piece)"],"Sasuke Uchiha":["uchiha_sasuke"],"Kyojuro Rengoku":["rengoku_kyojurou"],
 "SpongeBob SquarePants":["spongebob_squarepants"],"Bugs Bunny":["bugs_bunny"],"Mickey Mouse":["mickey_mouse"],"Scooby-Doo":["scooby_doo"],"Tom":["tom_(tom_and_jerry)"],"Jerry":["jerry_(tom_and_jerry)"],"Doraemon":["doraemon"],"Shin-chan":["nono_hara_shinnosuke"],"Ben Tennyson":["ben_tennyson"],"Finn the Human":["finn_(adventure_time)"],"Jake the Dog":["jake_(adventure_time)"],"Rick Sanchez":["rick_sanchez"],"Aang":["aang"],"Po":["po_(kung_fu_panda)"],"Puss in Boots":["puss_in_boots"],"Elsa":["elsa_(frozen)"],"Gru":["gru_(despicable_me)"],"Garfield":["garfield_(character)"],
 "Spider-Man":["spider-man"],"Batman":["batman"],"Superman":["superman"],"Wonder Woman":["wonder_woman"],"Iron Man":["iron_man"],"Captain America":["captain_america"],"Thor":["thor_(marvel)"],"Black Panther":["black_panther_(marvel)"],"The Flash":["the_flash"],"Aquaman":["aquaman"],"Hulk":["hulk"],"Wolverine":["wolverine"],"Deadpool":["deadpool"],"Doctor Strange":["doctor_strange"],"Harley Quinn":["harley_quinn"],
};
function isFullscreen(){
 return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}
function syncFullscreenState(){
 const active = isFullscreen();
 document.body.classList.toggle("is-fullscreen", active);
 const gameEl = $("game");
 if(gameEl) gameEl.dataset.fullscreen = active ? "true" : "false";
 const fsBtn = $("fullscreenBtn");
 if(fsBtn) fsBtn.classList.toggle("hidden", active);
}
function show(id){document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));$(id).classList.add("active");syncFullscreenState();}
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
 try{
  if(!isFullscreen()){
   const target = $("game") || document.documentElement;
   const req = target.requestFullscreen?.() || target.webkitRequestFullscreen?.();
   if(req) await req;
  }
 }catch(e){}
 try{if(window.AndroidGameBridge?.setGameMode)window.AndroidGameBridge.setGameMode(true);}catch(e){}
 try{if(screen.orientation?.lock)await screen.orientation.lock("landscape");}catch(e){}
 syncFullscreenState();
}
function leaveImmersive(){
 try{if(window.AndroidGameBridge?.setGameMode)window.AndroidGameBridge.setGameMode(false);}catch(e){}
 try{if(screen.orientation?.unlock)screen.orientation.unlock();}catch(e){}
 try{
  if(isFullscreen()){
   const exit = document.exitFullscreen?.() || document.webkitExitFullscreen?.();
   if(exit) exit.catch?.(()=>{});
  }
 }catch(e){}
 syncFullscreenState();
}
function start(){score=passed=played=0;history=[];timeLeft=duration;transitionLock=false;clearTimeout(transitionTimer);$("score").textContent="0";show("game");document.body.classList.add("playing");enterImmersive();nextCard();updateTimer();clearInterval(interval);interval=setInterval(()=>{if(transitionLock||!isFullscreen())return;timeLeft=Math.max(0,timeLeft-1);updateTimer();if(timeLeft<=0)finish();},1000);}
function updateTimer(){$("timer").textContent=timeLeft;$("progressBar").style.width=(timeLeft/duration*100)+"%";if(timeLeft<=10)$("timer").style.color="#ff78ae";else $("timer").style.color="";}
function nextCard(){if(!deck.length)deck=shuffle(allItems().filter(x=>selectedTheme==="Random"||x.theme===selectedTheme));current=deck.pop();if(!current){finish();return;}renderCard(current);}
function danbooruTags(item){return characterTags[item.name]||null;}
async function loadCharacterImage(item){
 const img=$("characterImage"),placeholder=$("loadingImage"),source=$("imageSource"),request=++imageRequest;
 img.classList.add("hidden");img.removeAttribute("src");placeholder.classList.remove("hidden");placeholder.textContent="✦";source.classList.add("hidden");source.removeAttribute("href");
 const tags=danbooruTags(item);if(!tags)return;
 for(const tag of tags){
  for(const poseTags of ["solo standing","solo"]){
   try{
    const q=encodeURIComponent(`rating:g ${tag} ${poseTags} order:score`);
    const response=await fetch(`${DANBOORU}?tags=${q}&limit=12&only=id,tag_string,score,rating,large_file_url,file_url,preview_file_url`);
    if(!response.ok)continue;
    const posts=await response.json();
    if(request!==imageRequest||current!==item)return;
    const exact=posts.filter(p=>p.rating==="g"&&String(p.tag_string||"").split(/\s+/).includes(tag)&&p.score>=0);
    exact.sort((a,b)=>{
     const rank=p=>Number(String(p.tag_string).includes("simple_background"))*3+Number(String(p.tag_string).includes("full_body"))*2+Number(String(p.tag_string).includes("standing"));
     return rank(b)-rank(a)||(b.score||0)-(a.score||0);
    });
    const chosen=exact.find(p=>p.large_file_url||p.file_url||p.preview_file_url);
    if(chosen){
     const url=chosen.large_file_url||chosen.file_url||chosen.preview_file_url;
     img.onload=()=>{if(request!==imageRequest)return;placeholder.classList.add("hidden");img.classList.remove("hidden");source.href=`https://danbooru.donmai.us/posts/${chosen.id}`;source.classList.remove("hidden");};
     img.onerror=()=>{if(request===imageRequest){img.classList.add("hidden");placeholder.classList.remove("hidden");source.classList.add("hidden");}};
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
 if(!isFullscreen()){toast(isMs()?"Masuk mod skrin penuh untuk menjawab.":"Enter fullscreen to answer.");return;}
 if(!current||transitionLock||timeLeft<=0)return;
 transitionLock=true;played++;if(correct)score++;else passed++;
 history.push({name:isMs()?(current.nameMs||current.name):current.name,correct});$("score").textContent=score;
 playFeedback(correct);const feedback=$("answerFeedback");feedback.textContent=correct?(isMs()?"BETUL!":"CORRECT!"):(isMs()?"LALU!":"PASS!");feedback.className="answer-feedback show "+(correct?"is-correct":"is-pass");
 transitionTimer=setTimeout(()=>{feedback.classList.remove("show");transitionLock=false;if(timeLeft<=0){finish();return;}nextCard();},2000);
}
function finish(){clearInterval(interval);interval=null;clearTimeout(transitionTimer);transitionLock=false;current=null;leaveImmersive();document.body.classList.remove("playing");$("finalScore").textContent=score;$("passedCount").textContent=passed;$("playedCount").textContent=played;$("answerReview").innerHTML=history.slice(-12).map(x=>`<div class="review-item">${escapeHtml(x.name)}<span>${x.correct?"✓":"↷"}</span></div>`).join("");show("results");beep(520,180);}
function exitGame(){if(confirm(isMs()?"Tamatkan pusingan?":"End this round?")){clearInterval(interval);interval=null;clearTimeout(transitionTimer);transitionLock=false;current=null;leaveImmersive();document.body.classList.remove("playing");show("home");}}
function renderCustom(){const list=$("customList");list.innerHTML=custom.length?custom.map((x,i)=>`<div class="custom-list-item"><span><b>${escapeHtml(x.name)}</b> · ${escapeHtml(x.theme)}</span><button data-del="${i}">Remove</button></div>`).join(""):"<p class='muted'>No custom entries yet.</p>";list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{custom.splice(Number(b.dataset.del),1);saveCustom();});}
function saveCustom(){localStorage.setItem("hu_custom",JSON.stringify(custom));renderCustom();renderThemes();}
$("startBtn").onclick=start;
$("fullscreenBtn")?.addEventListener("click",enterImmersive);
$("correctBtn").onclick=()=>answer(true);$("passBtn").onclick=()=>answer(false);$("correctZone").onclick=()=>answer(true);$("passZone").onclick=()=>answer(false);$("quitBtn").onclick=exitGame;$("againBtn").onclick=()=>prepare(selectedTheme);$("homeBtn").onclick=()=>{show("home");renderThemes();};
$("customBtn").onclick=()=>{renderCustom();show("custom");};$("settingsBtn").onclick=()=>show("settings");
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show(b.dataset.back));
$("customForm").onsubmit=e=>{e.preventDefault();const theme=$("newTheme").value.trim(),name=$("newWord").value.trim();if(!theme||!name)return;custom.push({id:"custom-"+Date.now(),theme,name,nameMs:name,franchise:$("newSource").value.trim(),subtext:$("newSubtext").value.trim()||theme,subtextMs:$("newSubtext").value.trim()||theme});saveCustom();e.target.reset();toast("Entry added!");};
$("duration").value=String(duration);$("language").value=language;$("soundToggle").checked=sound;
$("duration").onchange=e=>{duration=Number(e.target.value);localStorage.setItem("hu_duration",duration);toast("Timer updated.");};
$("language").onchange=e=>{language=e.target.value;localStorage.setItem("hu_lang",language);renderThemes();};
$("soundToggle").onchange=e=>{sound=e.target.checked;localStorage.setItem("hu_sound",sound);};
$("langBtn").onclick=()=>{language=language==="en"?"ms":"en";localStorage.setItem("hu_lang",language);$("language").value=language;renderThemes();};
document.addEventListener("keydown",e=>{if(!$("game").classList.contains("active")||!isFullscreen())return;if(e.key==="ArrowUp"||e.key===" "){e.preventDefault();answer(true);}if(e.key==="ArrowDown"||e.key==="Backspace"){e.preventDefault();answer(false);}});
window.addEventListener("headsUpKey",e=>{if(!$("game").classList.contains("active")||!isFullscreen())return;if(e.detail?.action==="correct")answer(true);if(e.detail?.action==="pass")answer(false);});
document.addEventListener("fullscreenchange",syncFullscreenState);
document.addEventListener("webkitfullscreenchange",syncFullscreenState);
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderThemes();
syncFullscreenState();
})();
```[cite: 2, 4]

### Updated `styles.css` Additions (Append / Replace the Bottom Immersive Block)
Add this button inside `.game-top` in `index.html` right next to `#quitBtn` so users can re-enter fullscreen if a browser exits it[cite: 4]:
```html
<button id="fullscreenBtn" class="ghost small" type="button">⛶ Fullscreen</button>