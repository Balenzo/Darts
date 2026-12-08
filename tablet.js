(()=>{'use strict';
const SUPABASE_URL='https://yqrmubeihisuasgnvahn.supabase.co',SUPABASE_KEY='sb_publishable_vxx5T3477wTrysXB2P7Srg_AAgsCASD';
const APP_URL='https://balenzo.github.io/Darts/';const TOKEN_KEY='balenzo_dartboard_device_token_v1';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sb,token,board,players=[],matches=[],match=null,activeMatchId=null,revision=0,entry='',checkoutAttempts='Auto',dartsThrown=3,manualBust=false,refreshTimer,lastTabletInteraction=Date.now();
const app=$('#app');
function rpc(name,args){return sb.rpc(name,args).then(({data,error})=>{if(error)throw error;return data;});}
function shell(content){app.innerHTML=`<section class="screen">${content}</section>`;}
function top(title,action=''){return `<header class="top"><img src="logo.png" alt="Bal Enzo"><h1>${esc(title)}</h1><span class="spacer"></span>${action}</header>`;}
function modal(html){const d=document.createElement('div');d.className='modal';d.innerHTML=`<section class="dialog">${html}</section>`;app.append(d);return d;}
function status(s){const n=$('.status');if(n)n.textContent=s;}
// Tablet-home polling must never redraw the app while a player is using a menu,
// form, training screen, Cricket board or match. Also wait after the last touch
// so an async action that closes a modal has time to finish.
function noteTabletInteraction(){lastTabletInteraction=Date.now();}
function canRefreshTabletHome(){
  return document.visibilityState==='visible' &&
    !!app.querySelector('.home-screen') &&
    !app.querySelector('.modal') &&
    !match && !cricket &&
    Date.now()-lastTabletInteraction>=60000;
}
function home(){
match=null;
const action=`<button class="home-tool" id="refresh" aria-label="Verversen" title="Verversen">↻</button><button class="smallbtn admin-exit" id="manage-exit">Beheer · Uitgang</button>`;
shell(`${top(board?.board_name||board?.name||'Dartbord',action)}
<section class="home-screen-content">
  <header class="brand-hero">
    <div class="brand-darts" aria-hidden="true"><span>➤</span><span>➤</span><span>➤</span></div>
    <img class="brand-mark" src="icon-512.png" alt="Bal Enzo Darts logo">
    <h2>BAL ENZO <em>DARTS</em></h2>
    <p>Jouw club. Jouw wedstrijden. Jouw statistieken.</p>
  </header>
  <div class="choose-heading"><span aria-hidden="true">◎</span><div><h2>Kies je speltype</h2><i></i></div></div>
  <section class="game-grid" aria-label="Kies je speltype">
    <button class="game-card" id="free"><span class="game-icon people-icon" aria-hidden="true">♙<b>♟</b></span><strong>Vrij spelen</strong><span class="game-description">Speel een losse wedstrijd<br>tegen elkaar.</span><span class="game-start">Starten <b>›</b></span></button>
    <button class="game-card" id="challenge"><span class="game-icon challenge-icon" aria-hidden="true">⚔</span><strong>Challenge match</strong><span class="game-description">Daag een clubspeler uit en<br>hou je statistieken bij.</span><span class="pin-note">🔒 Login met je persoonlijke PIN-code</span><span class="game-start">Starten <b>›</b></span></button>
    <button class="game-card" id="league"><span class="game-icon trophy-icon" aria-hidden="true">♜<b>★</b></span><strong>League</strong><span class="game-description">Speel je wedstrijd binnen<br>de Bal Enzo League.</span><span class="game-start">Starten <b>›</b></span></button>
  </section>
  <h2 class="exercise-heading">Trainingsoefeningen</h2>
  <section class="exercise-grid" aria-label="Trainingsoefeningen">
    <button class="exercise-card" data-exercise="Scoring"><span>◎</span><b>Scoring</b><small>Train hoge scores (20, 19, 18).</small><em>Starten ›</em></button>
    <button class="exercise-card" data-exercise="Dubbels"><span>◉</span><b>Dubbels</b><small>Verbeter je nauwkeurigheid op dubbels.</small><em>Starten ›</em></button>
    <button class="exercise-card" data-exercise="Checkouts"><span>⚑</span><b>Checkouts</b><small>Oefen finishes van 41 tot 170.</small><em>Starten ›</em></button>
    <button class="exercise-card" data-exercise="Bullseye"><span>◎</span><b>Bullseye</b><small>Train op 25 en 50 punten.</small><em>Starten ›</em></button>
  </section>
  ${activeMatchId?'<button class="resume-match home-resume" id="resume-match">Verder met actieve wedstrijd</button>':''}
  <footer class="install-footer">
    <div class="install-phone"><img src="icon-512.png" alt="Bal Enzo Darts"></div>
    <div class="install-copy"><h3><em>Download en installeer</em> de clubapp!</h3>
      <ol>
        <li>Scan de QR-code met je smartphone.</li>
        <li>Open Bal Enzo Darts in je browser.</li>
        <li>Tik op <b>‘Toevoegen aan startscherm’</b> (Android: ‘Installeren’).</li>
        <li>Geef de app eventueel een naam, bijvoorbeeld <b>Bal Enzo Darts</b>.</li>
        <li>Bevestig. De app staat nu op je startscherm.</li>
      </ol>
      <p class="install-hint">Daarna open je Bal Enzo Darts rechtstreeks vanaf je startscherm.</p>
    </div>
    <div class="qr-wrap"><div class="qr" id="qr"></div><small>Scan om Bal Enzo Darts te openen</small></div>
  </footer>
</section><div class="status"></div>`);
$('.screen').classList.add('home-screen');
if(window.QRCode)new QRCode($('#qr'),{text:APP_URL,width:240,height:240,colorDark:'#08090b',colorLight:'#ffffff',correctLevel:QRCode.CorrectLevel.M});
$('#refresh').onclick=loadHome;$('#free').onclick=()=>choosePlayers(false);$('#challenge').onclick=()=>showTabletTeaser('challenge');$('#league').onclick=()=>showTabletTeaser('league');$('#manage-exit').onclick=adminExit;document.querySelectorAll('[data-exercise]').forEach(b=>b.onclick=()=>exerciseInfo(b.dataset.exercise));if(activeMatchId)$('#resume-match').onclick=()=>openMatch(activeMatchId);
}
function showTabletTeaser(kind){
 const info={
  league:{icon:'🏆',title:'Bal Enzo League',tag:'Strijd mee voor de titel!',body:'Een echte clubcompetitie met vaste tegenstanders, klassementen en promotie en degradatie. Speel je wedstrijden en probeer kampioen van jouw reeks te worden.',extra:'Nieuwe competitie start op 11 januari 2027.',cta:'Bekijk League-wedstrijden'},
  challenge:{icon:'⚔️',title:'Challenge Match',tag:'Daag iemand uit!',body:'Speel een rechtstreeks duel tegen een andere clubspeler. Kies een geplande uitdaging of start samen ter plekke een nieuwe wedstrijd. Geen competitieklassement, wel eer en persoonlijke statistieken.',extra:'Beide spelers bevestigen met hun persoonlijke PIN.',cta:'Verder naar Challenge Match'},
 }[kind];
 const d=modal(`<div class="tablet-teaser"><div class="teaser-icon">${info.icon}</div><p class="teaser-kicker">BAL ENZO DARTS</p><h2>${info.title}</h2><h3>${info.tag}</h3><p>${info.body}</p><div class="teaser-extra">${info.extra}</div><div class="actions"><button id="teaser-back">Terug</button><button id="teaser-go" class="primary">${info.cta}</button></div></div>`);
 d.querySelector('#teaser-back').onclick=()=>d.remove();
 d.querySelector('#teaser-go').onclick=()=>{d.remove();if(kind==='challenge')showChallengeOptions();else showCompetitionMatches(kind);};
}
function showChallengeOptions(){
 const d=modal(`<h2>Challenge match</h2><p>Kies hoe jullie willen spelen.</p><div class="challenge-choice-list"><button class="challenge-choice" id="planned"><b>Geplande challenge</b><small>Kies een uitdaging die eerder via de mobiele app werd afgesproken.</small><span>Geplande wedstrijden ›</span></button><button class="challenge-choice" id="onsite"><b>Nieuwe challenge ter plekke</b><small>Kies twee clubspelers en start onmiddellijk. Beide spelers bevestigen met hun PIN.</small><span>Nu spelen ›</span></button></div><div class="actions"><button id="close">Terug</button></div>`);
 d.querySelector('#close').onclick=()=>d.remove();
 d.querySelector('#planned').onclick=()=>{d.remove();showCompetitionMatches('challenge');};
 d.querySelector('#onsite').onclick=()=>{d.remove();createOnsiteChallenge();};
}
function showCompetitionMatches(kind){const label=kind==='ladder'?'Ladder':kind==='challenge'?'Challenge match':'Bal Enzo League';const rows=matches.filter(m=>m.competition===kind&&['scheduled','pending'].includes(m.status));const d=modal(`<h2>${label} – geplande wedstrijden</h2><div class="match-list">${rows.length?rows.map(m=>`<button class="match-row" data-match="${esc(m.match_id||m.id)}"><span><b>${esc(m.player1_name||'Speler 1')} – ${esc(m.player2_name||'Speler 2')}</b><small>${esc(m.season_name||label)}${m.division_name?' · '+esc(m.division_name):''}${m.round_number?' · Ronde '+esc(m.round_number):''} · ${esc(m.starting_score||501)} · Best of ${esc(m.best_of||1)}</small></span><b>›</b></button>`).join(''):'<p class="empty">Geen beschikbare '+label.toLowerCase()+'wedstrijden op dit moment.</p>'}</div><div class="actions"><button id="close">Terug</button></div>`);d.querySelector('#close').onclick=()=>d.remove();d.querySelectorAll('[data-match]').forEach(b=>b.onclick=()=>{d.remove();reserveMatch(b.dataset.match);});}
function createOnsiteChallenge(){
 const opts=playerOptions();
 if(!opts){alert('Er zijn geen beschikbare clubspelers met een persoonlijke PIN.');return;}
 const d=modal(`<h2>Nieuwe challenge ter plekke</h2><div class="field"><label>Speler 1</label><select id="p1">${opts}</select></div><div class="field"><label>Speler 2</label><select id="p2">${opts}</select></div><div class="field"><label>Startscore</label><select id="start"><option>501</option><option>301</option><option>701</option></select></div><div class="field"><label>Best of</label><select id="best"><option>1</option><option>3</option><option selected>5</option><option>7</option><option>9</option></select></div><div class="field"><label><input type="checkbox" id="double" checked style="width:auto;min-height:auto"> Double out</label></div><p class="notice">Beide spelers moeten een profiel en persoonlijke PIN hebben. De wedstrijd wordt automatisch aan hun statistieken gekoppeld.</p><div class="actions"><button id="cancel">Annuleren</button><button id="start-match">Start challenge</button></div>`);
 d.querySelector('#cancel').onclick=()=>d.remove();
 d.querySelector('#start-match').onclick=async()=>{const p1=d.querySelector('#p1').value,p2=d.querySelector('#p2').value;if(!p1||!p2||p1===p2){alert('Kies twee verschillende spelers.');return;}const b=d.querySelector('#start-match');b.disabled=true;try{const r=await rpc('create_board_challenge_match',{p_device_token:token,p_player1_id:p1,p_player2_id:p2,p_starting_score:Number(d.querySelector('#start').value),p_best_of:Number(d.querySelector('#best').value),p_double_out:d.querySelector('#double').checked,p_starting_side:1});d.remove();await openMatch(r.match_id,r);}catch(e){b.disabled=false;alert(e.message||'Challenge kon niet gestart worden.');}};
}
function choosePlayers(training,mode='practice'){
 const isFree=!training;
 const d=modal(training?`<h2>${mode==='challenge'?'Challenge match':'Training met statistieken'}</h2><div class="field"><label>Speler 1</label><select id="p1">${playerOptions()}</select></div><div class="field"><label>Speler 2</label><select id="p2">${playerOptions()}</select></div><div class="field"><label>Startscore</label><select id="start"><option>501</option><option>301</option><option>701</option></select></div><div class="field"><label>Best of</label><select id="best"><option>1</option><option>3</option><option selected>5</option><option>7</option><option>9</option></select></div><div class="field"><label><input type="checkbox" id="double" checked style="width:auto;min-height:auto"> Double out</label></div><p class="notice">${mode==='challenge'?'Beide spelers loggen in met hun persoonlijke PIN-code. Zo worden de wedstrijd en jullie statistieken aan de juiste profielen gekoppeld.':'Training met statistieken vereist twee clubspelers met een persoonlijke PIN.'}</p><div class="actions"><button id="cancel">Annuleren</button><button id="start-match">Start wedstrijd</button></div>`:`<h2>Vrij spelen</h2><div class="field"><label>Naam speler 1</label><input id="guest1" maxlength="100" placeholder="Naam speler 1" autocomplete="off"></div><div class="field"><label>Naam speler 2</label><input id="guest2" maxlength="100" placeholder="Naam speler 2" autocomplete="off"></div><div class="field"><label>Speltype</label><select id="gametype"><option value="501">501</option><option value="301">301</option><option value="701">701</option><option value="cricket">Cricket</option></select></div><div id="x01-options"><div class="field"><label>Best of</label><select id="best"><option>1</option><option>3</option><option selected>5</option><option>7</option><option>9</option></select></div><div class="field"><label><input type="checkbox" id="double" checked style="width:auto;min-height:auto"> Double out</label></div></div><p class="notice">Vul zelf de namen in. Een account of PIN is niet nodig. Vrij spelen wordt niet opgenomen in persoonlijke statistieken.</p><div class="actions"><button id="cancel">Annuleren</button><button id="start-match">Start wedstrijd</button></div>`);
 d.querySelector('#cancel').onclick=()=>d.remove();
 if(isFree){const type=d.querySelector('#gametype'),opts=d.querySelector('#x01-options');type.onchange=()=>opts.classList.toggle('hidden',type.value==='cricket');}
 d.querySelector('#start-match').onclick=async()=>{let p1=null,p2=null,g1=null,g2=null;if(training){p1=d.querySelector('#p1').value;p2=d.querySelector('#p2').value;if(!p1||!p2||p1===p2){alert('Kies twee verschillende clubspelers.');return;}}else{g1=d.querySelector('#guest1').value.trim();g2=d.querySelector('#guest2').value.trim();if(!g1||!g2){alert('Vul de namen van beide spelers in.');return;}if(g1.toLowerCase()===g2.toLowerCase()){alert('Vul twee verschillende namen in.');return;}if(d.querySelector('#gametype').value==='cricket'){d.remove();startCricket(g1,g2);return;}}
 try{const result=await rpc('create_practice_match',{p_device_token:token,p_player1_id:p1,p_player2_id:p2,p_guest1_name:g1||'Gast 1',p_guest2_name:g2||'Gast 2',p_starting_score:Number(d.querySelector('#start').value),p_best_of:Number(d.querySelector('#best').value),p_double_out:d.querySelector('#double').checked,p_starting_side:1,p_count_statistics:training});d.remove();await openMatch(result.match_id||result.id,result);}catch(e){alert(e.message);}};
}
const CRICKET_TARGETS=[20,19,18,17,16,15,'B'];let cricket=null,cricketMultiplier=1,cricketHistory=[];
function startCricket(a,b){cricket={names:[a,b],marks:[{},{}],points:[0,0],side:1,darts:0,finished:false};CRICKET_TARGETS.forEach(t=>{cricket.marks[0][t]=0;cricket.marks[1][t]=0;});cricketHistory=[];saveCricket();renderCricket();}
function saveCricket(){}
function cricketOpen(side,t){return Number(cricket.marks[side-1][t]||0)>=3;}
function cricketHit(t,m){if(!cricket||cricket.finished||cricket.darts>=3)return;cricketHistory.push(JSON.stringify(cricket));const i=cricket.side-1,other=1-i,old=Number(cricket.marks[i][t]||0),add=Math.min(3-old,m),overflow=m-add;cricket.marks[i][t]=old+add;if(overflow>0&&!cricketOpen(other+1,t)){const value=t==='B'?25:Number(t);cricket.points[i]+=value*overflow;}cricket.darts++;if(cricket.darts>=3){const won=CRICKET_TARGETS.every(x=>cricketOpen(i+1,x))&&cricket.points[i]>=cricket.points[other];if(won)cricket.finished=true;}saveCricket();renderCricket();}
function cricketUndo(){if(!cricketHistory.length)return;cricket=JSON.parse(cricketHistory.pop());saveCricket();renderCricket();}
function cricketNext(){if(!cricket||cricket.finished)return;cricket.side=3-cricket.side;cricket.darts=0;cricketMultiplier=1;saveCricket();renderCricket();}
function renderCricket(){if(!cricket)return;const s=cricket.side-1,other=1-s;const marks=t=>{const n=Number(cricket.marks[s][t]||0);return n>=3?'✕':n===2?'／':n===1?'／':''};const dots=t=>{const n=Number(cricket.marks[s][t]||0);return n===0?'':n===1?'／':n===2?'／／':'✕';};
 shell(`${top('Cricket scorebord',`<button class="smallbtn" id="cricket-exit">Stoppen</button>`)}<section class="cricket-board"><div class="cricket-score-row"><div class="cricket-player ${s===0?'turn':''}"><b>${esc(cricket.names[0])}</b><strong>${cricket.points[0]}</strong><small>${s===0?'AAN DE BEURT':' '}</small></div><div class="cricket-player ${s===1?'turn':''}"><b>${esc(cricket.names[1])}</b><strong>${cricket.points[1]}</strong><small>${s===1?'AAN DE BEURT':' '}</small></div></div><div class="cricket-darts">Beurt ${Math.floor((cricket.darts)/3)+1} · ${cricket.finished?'Wedstrijd afgelopen':`Darts deze beurt: ${cricket.darts}/3`}</div><div class="cricket-grid"><div class="cricket-grid-head">DOEL</div><div class="cricket-grid-head">${esc(cricket.names[0])}</div><div class="cricket-grid-head">${esc(cricket.names[1])}</div>${CRICKET_TARGETS.map(t=>`<div class="cricket-target">${t==='B'?'BULL':t}</div><div class="cricket-mark ${cricketOpen(1,t)?'closed':''}">${Number(cricket.marks[0][t])===0?'—':Number(cricket.marks[0][t])===1?'／':Number(cricket.marks[0][t])===2?'／／':'✕'}</div><div class="cricket-mark ${cricketOpen(2,t)?'closed':''}">${Number(cricket.marks[1][t])===0?'—':Number(cricket.marks[1][t])===1?'／':Number(cricket.marks[1][t])===2?'／／':'✕'}</div>`).join('')}</div><div class="cricket-rule">Sluit 15–20 en Bull met 3 treffers. Na sluiten scoor je zolang je tegenstander dat doel nog open heeft. Alles dicht? Hoogste score wint.</div>${cricket.finished?`<div class="cricket-winner">🏆 ${esc(cricket.names[s])} wint!</div>`:`<div class="cricket-entry"><div class="cricket-mult"><button data-mult="1" class="${cricketMultiplier===1?'selected':''}">Single</button><button data-mult="2" class="${cricketMultiplier===2?'selected':''}">Double</button><button data-mult="3" class="${cricketMultiplier===3?'selected':''}">Triple</button></div><div class="cricket-target-buttons">${CRICKET_TARGETS.map(t=>`<button data-target="${t}">${t==='B'?'Bull':t}</button>`).join('')}</div><p>Kies het type worp en tik daarna het geraakte doel.</p></div>`}<div class="cricket-actions"><button id="cricket-undo" ${cricketHistory.length?'':'disabled'}>↶ Ongedaan</button><button id="cricket-next" ${cricket.finished||cricket.darts<3?'disabled':''}>Volgende speler</button><button id="cricket-new">Nieuw spel</button></div></section>`);
 $('.screen').classList.add('cricket-screen');
 $('#cricket-exit').onclick=()=>{if(confirm('Cricket beëindigen en terugkeren naar het startscherm?')){cricket=null;home();}};
 $('#cricket-undo').onclick=cricketUndo;$('#cricket-next').onclick=cricketNext;$('#cricket-new').onclick=()=>{if(confirm('Huidig spel wissen en opnieuw beginnen?'))startCricket(cricket.names[0],cricket.names[1]);};
 document.querySelectorAll('[data-mult]').forEach(b=>b.onclick=()=>{cricketMultiplier=Number(b.dataset.mult);renderCricket();});document.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>cricketHit(b.dataset.target,cricketMultiplier));
}
function playerOptions(){return players.filter(p=>p.available!==false&&p.has_pin!==false).map(p=>`<option value="${esc(p.player_id||p.id)}">${esc(p.display_name||p.player_name||[p.first_name,p.last_name].filter(Boolean).join(' '))}</option>`).join('');}
async function loadHome(){try{const d=await rpc('app_get_tablet_home',{p_device_token:token});board=d.board||board;matches=Array.isArray(d.matches)?d.matches:(d.matches?.matches||[]);players=Array.isArray(d.players)?d.players:(d.players?.players||[]);activeMatchId=board?.current_match?.match_id||null;home();}catch(e){status(e.message);}}
async function reserveMatch(id){try{await rpc('reserve_board_match',{p_device_token:token,p_match_id:id});await openMatch(id);}catch(e){alert(e.message);}}
async function openMatch(id,initial){try{const d=initial?.match_id?await rpc('get_board_match_state',{p_device_token:token,p_match_id:id}):initial||await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});match=d.match||d;revision=Number(match.revision||d.revision||0);if(['awaiting_start_confirmation','pending_start_confirmation'].includes(match.status)){await startConfirm();return;}renderScore();}catch(e){alert(e.message);home();}}
function currentSide(){return Number(match.current_side||match.active_side||1);}function remaining(side){return Number(match['player'+side+'_remaining']??match['player'+side+'_score']??match.starting_score??501);}function playerName(side){return match['player'+side+'_name']||match['player'+side]?.display_name||`Speler ${side}`;}
function renderScore(){const s=currentSide();shell(`${top('Dartbord '+(board?.board_number||''),'<button class="smallbtn" id="home">Terug naar start</button>')}<div class="score-head"><div class="player-head">${esc(playerName(1))} (${Number(match.player1_legs||0)})</div><div class="player-head">${esc(playerName(2))} (${Number(match.player2_legs||0)})</div></div><div class="legs"><span>legs</span><b>${Number(match.player1_legs||0)}</b><b>${Number(match.player2_legs||0)}</b><span></span></div><div class="scores"><div class="score-card ${s===1?'active':''}">${remaining(1)}</div><div class="score-card ${s===2?'active':''}">${remaining(2)}</div></div><div class="averages"><span>wg: ${esc(match.player1_average??'-')} | lg: ${esc(match.player1_leg_average??'-')}</span><span>wg: ${esc(match.player2_average??'-')} | lg: ${esc(match.player2_leg_average??'-')}</span></div><div class="entry"><div class="entry-value" id="entry">${entry||'Voer score in'}</div><button class="undo" id="undo" aria-label="Ongedaan maken">↶</button></div><div class="key-area"><div class="keypad">${['1','2','3','4','5','6','7','8','9','C','0','OK'].map(x=>`<button class="${x==='C'?'clear':x==='OK'?'ok':''}" data-key="${x}">${x}</button>`).join('')}</div><div class="sidekeys"><button id="attempts">Dubbel pogingen<br>${checkoutAttempts}</button><select id="darts"><option value="3">3 darts</option><option value="2">2 darts</option><option value="1">1 dart</option></select><button id="bust">Bust: ${manualBust?'Ja':'Nee'}</button><button id="pause">Pauze</button><button id="finish">Wedstrijdopties</button></div></div><div class="status"></div>`);
$('#home').onclick=home;$('#undo').onclick=undo;$('#darts').value=String(dartsThrown);$('#darts').onchange=e=>dartsThrown=Number(e.target.value);$('#attempts').onclick=()=>{checkoutAttempts=checkoutAttempts==='Auto'?'0':String((Number(checkoutAttempts)+1)%4);$('#attempts').innerHTML=`Dubbel pogingen<br>${checkoutAttempts}`;};$('#bust').onclick=()=>{manualBust=!manualBust;$('#bust').textContent='Bust: '+(manualBust?'Ja':'Nee');};$('#pause').textContent=match.status==='paused'?'Hervatten':'Pauze';$('#pause').onclick=pauseMatch;$('#finish').onclick=matchOptions;document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>key(b.dataset.key));}
function key(k){if(k==='C'){entry='';manualBust=false;}else if(k==='OK'){submitScore();return;}else if(entry.length<3)entry+=k;$('#entry').textContent=entry||'Voer score in';}
async function submitScore(){if(entry===''){status('Voer eerst een score in.');return;}const score=Number(entry);if(score>180){status('Een beurt kan maximaal 180 punten zijn.');return;}try{const d=await rpc('submit_darts_score',{p_device_token:token,p_match_id:match.id||match.match_id,p_score:score,p_expected_revision:revision,p_request_id:crypto.randomUUID(),p_darts_thrown:dartsThrown,p_checkout_attempts:checkoutAttempts==='Auto'?0:Number(checkoutAttempts),p_is_checkout:remaining(currentSide())===score,p_manual_bust:manualBust});entry='';manualBust=false;checkoutAttempts='Auto';revision=Number(d.revision||revision+1);match={...match,...d};if(d.status==='awaiting_result_confirmation'||d.match_finished){await resultConfirm();return;}const fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:match.id||match.match_id});match=fresh.match||fresh;revision=Number(match.revision||revision);renderScore();if(d.bust)status('Bust – score blijft behouden.');}catch(e){status(e.message);}}
async function undo(){try{const d=await rpc('undo_darts_score',{p_device_token:token,p_match_id:match.id||match.match_id,p_expected_revision:revision});revision=Number(d.revision||revision+1);const fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:match.id||match.match_id});match=fresh.match||fresh;revision=Number(match.revision||revision);entry='';renderScore();}catch(e){status(e.message);}}
async function startConfirm(){const d=modal(`<h2>Wedstrijd starten</h2><p>Beide spelers moeten hun persoonlijke PIN bevestigen.</p><div class="field"><label>PIN ${esc(playerName(1))}</label><input id="pin1" type="password" inputmode="numeric" maxlength="4"></div><div class="field"><label>PIN ${esc(playerName(2))}</label><input id="pin2" type="password" inputmode="numeric" maxlength="4"></div><div class="actions"><button id="cancel">Annuleren</button><button id="confirm">Bevestig start</button></div>`);d.querySelector('#cancel').onclick=()=>{d.remove();home();};d.querySelector('#confirm').onclick=async()=>{try{let r=await rpc('confirm_match_start',{p_device_token:token,p_match_id:match.id||match.match_id,p_player_side:1,p_pin:d.querySelector('#pin1').value,p_expected_revision:revision});revision=Number(r.revision||revision+1);r=await rpc('confirm_match_start',{p_device_token:token,p_match_id:match.id||match.match_id,p_player_side:2,p_pin:d.querySelector('#pin2').value,p_expected_revision:revision});d.remove();const fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:match.id||match.match_id});match=fresh.match||fresh;revision=Number(match.revision||r.revision||revision);renderScore();}catch(e){d.querySelector('h2').textContent=e.message;}};}
async function resultConfirm(){
// Vrij spelen zonder statistieken is anoniem: geen PIN-bevestiging nodig.
// Training met statistieken en alle competitiewedstrijden behouden hun PIN-controle.
if(match.competition==='practice' && (match.count_statistics===false || match.requires_confirmation===false)){
  try{
    const fin=await rpc('finalize_board_match',{p_device_token:token,p_match_id:match.id||match.match_id,p_expected_revision:revision});
    status(fin.result_processed?'Vrije wedstrijd beëindigd.':'Wedstrijd verwerkt.');
    setTimeout(home,900);
  }catch(e){status(e.message||'Wedstrijd afronden is niet gelukt.');}
  return;
}
const d=modal(`<h2>Resultaat bevestigen</h2><p>Beide spelers bevestigen de uitslag met hun PIN.</p><div class="field"><label>PIN ${esc(playerName(1))}</label><input id="pin1" type="password" inputmode="numeric" maxlength="4"></div><div class="field"><label>PIN ${esc(playerName(2))}</label><input id="pin2" type="password" inputmode="numeric" maxlength="4"></div><div class="actions"><button id="confirm">Beide bevestigen</button></div>`);d.querySelector('#confirm').onclick=async()=>{try{let r=await rpc('confirm_match_result',{p_device_token:token,p_match_id:match.id||match.match_id,p_player_side:1,p_pin:d.querySelector('#pin1').value,p_expected_revision:revision});revision=Number(r.revision||revision+1);r=await rpc('confirm_match_result',{p_device_token:token,p_match_id:match.id||match.match_id,p_player_side:2,p_pin:d.querySelector('#pin2').value,p_expected_revision:revision});revision=Number(r.revision||revision+1);const fin=await rpc('finalize_board_match',{p_device_token:token,p_match_id:match.id||match.match_id,p_expected_revision:revision});d.remove();status(fin.result_processed?'Wedstrijd definitief verwerkt.':'Bevestiging ontvangen.');setTimeout(home,1200);}catch(e){d.querySelector('h2').textContent=e.message;}};}
async function pauseMatch(){try{const paused=match.status!=='paused';const d=await rpc('set_board_match_paused',{p_device_token:token,p_match_id:match.id||match.match_id,p_paused:paused,p_expected_revision:revision});revision=Number(d.revision||revision+1);const fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:match.id||match.match_id});match=fresh.match||fresh;revision=Number(match.revision||revision);renderScore();status(paused?'Wedstrijd gepauzeerd.':'Wedstrijd hervat.');}catch(e){status(e.message);}}
function matchOptions(){const d=modal(`<h2>Wedstrijdopties</h2><p>Je kunt de wedstrijd pauzeren of volledig beëindigen.</p><div class="actions"><button id="cancel">Verder spelen</button><button id="pause">${match.status==='paused'?'Hervatten':'Pauzeren'}</button><button id="stop" class="danger">Wedstrijd stoppen</button></div>`);d.querySelector('#cancel').onclick=()=>d.remove();d.querySelector('#pause').onclick=()=>{d.remove();pauseMatch();};d.querySelector('#stop').onclick=()=>stopMatch(d);}
async function stopMatch(parent){const isPractice=match.competition==='practice';const d=modal(`<h2>Wedstrijd beëindigen?</h2><p>${isPractice?'Deze vrije wedstrijd of training wordt beëindigd. Er wordt geen uitslag verwerkt.':'Deze competitiewedstrijd wordt afgebroken en teruggezet zodat ze later opnieuw gespeeld kan worden.'}</p>${isPractice?'':'<div class="field"><label>Reden (verplicht)</label><textarea id="stop-reason" maxlength=1000 placeholder="Waarom wordt de wedstrijd gestopt?"></textarea></div>'}<p class="notice">Het dartbord komt daarna opnieuw vrij.</p><div class="actions"><button id="keep">Verder spelen</button><button id="confirm-stop" class="danger">Bevestig stoppen</button></div>`);d.querySelector('#keep').onclick=()=>d.remove();d.querySelector('#confirm-stop').onclick=async()=>{const reason=isPractice?null:d.querySelector('#stop-reason').value.trim();if(!isPractice&&!reason){alert('Vul een reden in om deze competitiewedstrijd te stoppen.');return;}const b=d.querySelector('#confirm-stop');b.disabled=true;try{await rpc('stop_board_match',{p_device_token:token,p_match_id:match.id||match.match_id,p_reason:reason,p_expected_revision:revision});d.remove();if(parent?.isConnected)parent.remove();entry='';manualBust=false;checkoutAttempts='Auto';await loadHome();}catch(e){b.disabled=false;alert(e.message||'Wedstrijd stoppen is niet gelukt.');}};}
async function adminExit(){
  const d=modal(`<h2>Beheerderstoegang</h2><p id="admin-access-info">Beheerder controleren…</p><div id="admin-access-fields"></div><div class="actions"><button id="cancel">Annuleren</button><button id="login">Doorgaan</button></div>`);
  const info=d.querySelector('#admin-access-info'),fields=d.querySelector('#admin-access-fields'),go=d.querySelector('#login');
  d.querySelector('#cancel').onclick=()=>d.remove();
  let currentUser=null,hasAdminSession=false;
  try{
    const userResult=await sb.auth.getUser();
    currentUser=userResult?.data?.user||null;
    if(currentUser){
      const adminCheck=await rpc('is_darts_admin');
      hasAdminSession=adminCheck===true;
    }
  }catch(_){currentUser=null;hasAdminSession=false;}
  if(hasAdminSession){
    info.textContent='Je bent al aangemeld als beheerder op deze tablet. Voer alleen je 6-cijferige PIN-code in.';
    fields.innerHTML=`<div class="field"><label>Beheerder-PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6 cijfers"></div>`;
  }else{
    info.textContent='Eenmalig aanmelden op deze tablet. Daarna blijft je beheerdersaccount aangemeld en volstaat bij volgende keren je PIN-code.';
    fields.innerHTML=`<div class="field"><label>E-mailadres beheerder</label><input id="email" type="email" autocomplete="username"></div><div class="field"><label>Wachtwoord</label><input id="password" type="password" autocomplete="current-password"></div><div class="field"><label>Beheerder-PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6 cijfers"></div>`;
  }
  go.onclick=async()=>{
    go.disabled=true;
    try{
      let user=currentUser;
      if(!hasAdminSession){
        const auth=await sb.auth.signInWithPassword({email:fields.querySelector('#email').value.trim(),password:fields.querySelector('#password').value});
        if(auth.error)throw auth.error;
        user=auth.data.user;
        const adminCheck=await rpc('is_darts_admin');
        if(adminCheck!==true)throw Error('Dit account heeft geen beheerdersrechten.');
      }
      if(!user?.id)throw Error('Beheerderssessie niet gevonden. Meld je opnieuw aan.');
      const admins=await rpc('get_tablet_admins',{p_device_token:token});
      const admin=(admins||[]).find(a=>a.admin_id===user.id);
      if(!admin)throw Error('Deze beheerder heeft geen tablettoegang of heeft nog geen beheerders-PIN ingesteld.');
      const pin=fields.querySelector('#pin')?.value||'';
      if(!/^\d{6}$/.test(pin))throw Error('Vul je volledige 6-cijferige beheerders-PIN in.');
      const session=await rpc('tablet_admin_login',{p_device_token:token,p_admin_id:user.id,p_pin:pin});
      if(!session?.success||!session.session_token)throw Error(session?.message||session?.code||'Beheerder-PIN niet aanvaard.');
      // De Supabase-beheerdersaanmelding blijft lokaal bewaard. Alleen de tijdelijke
      // tablettoegang wordt met PIN opnieuw geverifieerd bij elke uitgang naar beheer.
      d.remove();
      location.href='admin.html';
    }catch(e){
      info.textContent=e.message||String(e);
      const pinField=fields.querySelector('#pin');if(pinField){pinField.value='';pinField.focus();}
    }finally{go.disabled=false;}
  };
}
function setup(){shell(`${top('Tablet registreren')}<section class="match-panel"><h2>Dit dartbord koppelen</h2><p>Voer de eenmalige activatiecode in die een beheerder in het beheerderspaneel heeft aangemaakt.</p><label>Activatiecode</label><input id="code" type="text" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="64" placeholder="16 tekens (0–9, A–F)" aria-label="Activatiecode"><label>Naam van dit toestel</label><input id="device" value="Bal Enzo Dartbord"><button id="activate" style="width:100%;padding:16px;margin-top:12px">Dartbord activeren</button><p class="status" id="setup-status"></p></section>`);$('#code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^0-9A-F]/g,'');});$('#activate').onclick=async()=>{try{const code=$('#code').value.trim().toUpperCase();if(!/^[0-9A-F]{16}$/.test(code))throw Error(`De activatiecode moet exact 16 tekens bevatten. Je hebt er ${code.length} ingevuld.`);const d=await rpc('activate_dartboard',{p_code:code,p_device_name:$('#device').value.trim()});if(!d.device_token)throw Error(d.message||'Activatie mislukt.');token=d.device_token;localStorage.setItem(TOKEN_KEY,token);await loadHome();}catch(e){$('#setup-status').textContent=e.message;}};}
async function boot(){
  // Any touch, click, typing or selection counts as active use. The polling
  // loop below only refreshes the idle home screen, never an active workflow.
  ['pointerdown','click','input','change','keydown'].forEach(type=>app.addEventListener(type,noteTabletInteraction,true));
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});if(!window.supabase){app.innerHTML='<p class="loading">Supabase kon niet laden. Controleer de internetverbinding.</p>';return;}sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);token=localStorage.getItem(TOKEN_KEY);if(!token){setup();return;}try{const b=await rpc('get_board_status',{p_device_token:token});if(!b||!b.board_id)throw Error('Tabletregistratie niet geldig.');board=b;await loadHome();refreshTimer=setInterval(async()=>{if(canRefreshTabletHome())await loadHome();},30000);}catch(e){const msg=String(e?.message||e);if(/Ongeldige tabletregistratie|Tablet niet geregistreerd of gedeactiveerd|Dartbord niet beschikbaar/i.test(msg)){localStorage.removeItem(TOKEN_KEY);token=null;setup();return;}shell(`${top('Dartbord verbinden')}<section class="match-panel"><h2>Verbinding tijdelijk niet beschikbaar</h2><p>De permanente tabletregistratie is bewaard. Je hoeft geen nieuwe activatiecode aan te vragen.</p><p class="status">${esc(msg)}</p><button id="retry">Opnieuw proberen</button></section>`);$('#retry').onclick=boot;}}
window.addEventListener('beforeunload',()=>clearInterval(refreshTimer));boot();
})();
