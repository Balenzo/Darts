(()=>{'use strict';
const SUPABASE_URL='https://yqrmubeihisuasgnvahn.supabase.co',SUPABASE_KEY='sb_publishable_vxx5T3477wTrysXB2P7Srg_AAgsCASD';
const APP_URL='https://balenzo.github.io/Darts/';const TEST_BOARD_MODE=new URLSearchParams(location.search).get('test')==='3';const TOKEN_KEY='balenzo_dartboard_device_token_v1'+(TEST_BOARD_MODE?'_test3':'');
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sb,token,board,players=[],matches=[],match=null,activeMatchInfo=null,localFree=null,localFreeHistory=[],activeMatchId=null,revision=0,entry='',checkoutAttempts='Auto',dartsThrown=3,manualBust=false,refreshTimer,lastTabletInteraction=Date.now(),trainingState=null;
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
    !match && !cricket && !localFree && !trainingState &&
    Date.now()-lastTabletInteraction>=60000;
}
const ACTIVE_MATCH_STATUSES = new Set(['awaiting_start_confirmation','pending_start_confirmation','in_progress','paused','awaiting_result_confirmation']);
function isActiveMatchState(value){return ACTIVE_MATCH_STATUSES.has(String(value?.status||''));}
function isChallengeMatch(value){return String(value?.competition||value?.competition_type||'').toLowerCase()==='challenge';}
function home(){
match=null;
const canResume=!!activeMatchId&&['in_progress','paused','awaiting_result_confirmation'].includes(String(activeMatchInfo?.status||''));
const canReset=!!activeMatchId&&isChallengeMatch(activeMatchInfo)&&isActiveMatchState(activeMatchInfo);
const activeActions=`${canResume?'<button class="home-tool resume-match-tool" id="resume-match" aria-label="Hervat actieve wedstrijd" title="Hervat actieve wedstrijd">Hervat</button>':''}${canReset?'<button class="home-tool challenge-reset-tool" id="reset-challenge" aria-label="Reset actieve Challenge Match" title="Reset actieve Challenge Match">Reset</button>':''}`;
const action=`${activeActions}<button class="home-tool" id="refresh" aria-label="Verversen" title="Verversen">⟳</button><button class="smallbtn admin-exit" id="manage-exit">Beheer · Uitgang</button>`;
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
    <button class="game-card" id="challenge"><span class="game-icon challenge-icon" aria-hidden="true">⚔</span><strong>Challenge match</strong><span class="game-description">Daag een clubspeler uit en<br>hou je statistieken bij.</span><span class="game-start">Starten <b>›</b></span></button>
    <button class="game-card" id="league"><span class="game-icon trophy-icon" aria-hidden="true">♜<b>★</b></span><strong>League</strong><span class="game-description">Speel je wedstrijd binnen<br>de Bal Enzo League.</span><span class="game-start">Starten <b>›</b></span></button>
  </section>
  <button class="league-help-link hidden" id="league-help" type="button">Uitleg opnieuw bekijken</button>
  <h2 class="exercise-heading">Trainingsoefeningen</h2>
  <section class="exercise-grid" aria-label="Trainingsoefeningen">
    <button class="exercise-card" data-exercise="Scoring"><span>◎</span><b>Scoring</b><small>Train hoge scores (20, 19, 18).</small><em>Starten ›</em></button>
    <button class="exercise-card" data-exercise="Dubbels"><span>◉</span><b>Dubbels</b><small>Verbeter je nauwkeurigheid op dubbels.</small><em>Starten ›</em></button>
    <button class="exercise-card" data-exercise="Checkouts"><span>⚑</span><b>Checkouts</b><small>Oefen finishes van 41 tot 170.</small><em>Starten ›</em></button>
    <button class="exercise-card" data-exercise="Bullseye"><span>◎</span><b>Bullseye</b><small>Train op 25 en 50 punten.</small><em>Starten ›</em></button>
  </section>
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
$('#refresh').onclick=loadHome;$('#free').onclick=()=>choosePlayers(false);$('#challenge').onclick=()=>showTabletTeaser('challenge');$('#league').onclick=()=>showTabletTeaser('league');$('#league-help').onclick=()=>showTabletTeaser('league',true);$('#manage-exit').onclick=adminExit;document.querySelectorAll('[data-exercise]').forEach(b=>b.onclick=()=>exerciseInfo(b.dataset.exercise));
const leagueIntroCount=Number(localStorage.getItem('balenzo_tablet_league_intro_count_v1')||0);if(leagueIntroCount>=5)$('#league-help')?.classList.remove('hidden');if(activeMatchId){$('#resume-match')?.addEventListener('click',resumeActiveMatch);$('#reset-challenge')?.addEventListener('click',resetActiveChallenge);}
}
function showTabletTeaser(kind,manual=false){
 if(kind==='league'&&!manual){
  const key='balenzo_tablet_league_intro_count_v1';
  const count=Number(localStorage.getItem(key)||0);
  if(count>=5){showCompetitionMatches('league');return;}
  const next=count+1;localStorage.setItem(key,String(next));
  if(next>=5)$('#league-help')?.classList.remove('hidden');
 }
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
 if(!opts){alert('Er zijn geen actieve clubspelers met een gekoppeld app-account.');return;}
 const d=modal(`<h2>Nieuwe challenge ter plekke</h2><div class="field"><label>Speler 1</label><select id="p1">${opts}</select></div><div class="field"><label>Speler 2</label><select id="p2">${opts}</select></div><div class="field"><label>Startscore</label><select id="start"><option>501</option><option>301</option><option>701</option></select></div><div class="field"><label>Best of</label><select id="best"><option value="1">1</option><option value="3">3</option><option value="5" selected>5</option><option value="7">7</option><option value="9">9</option><option value="11">11</option><option value="13">13</option><option value="15">15</option><option value="17">17</option></select></div><div class="field"><label><input type="checkbox" id="double" checked style="width:auto;min-height:auto"> Double out</label></div><p class="notice">Alle actieve spelers met een app-account zijn zichtbaar. Een persoonlijke PIN is nodig om de Challenge te starten. Ontbreekt die? Stel hem eerst in via de app bij Profiel → Persoonlijke scorebord-PIN.</p><p class="status" id="challenge-pin-hint" role="status"></p><div class="actions"><button id="cancel">Annuleren</button><button id="start-match">Start challenge</button></div>`);
 d.querySelector('#cancel').onclick=()=>d.remove();
 const updateChallengePinHint=()=>{const missing=[d.querySelector('#p1'),d.querySelector('#p2')].filter(sel=>sel.value&&sel.selectedOptions[0]?.dataset.hasPin==='false').map(sel=>sel.selectedOptions[0].textContent.replace(' (PIN ontbreekt)',''));d.querySelector('#challenge-pin-hint').textContent=missing.length?'PIN ontbreekt bij: '+missing.join(' en ')+'. Stel de PIN in via Profiel → Persoonlijke scorebord-PIN.':'';};d.querySelector('#p1').onchange=updateChallengePinHint;d.querySelector('#p2').onchange=updateChallengePinHint;
 d.querySelector('#start-match').onclick=async()=>{const s1=d.querySelector('#p1').selectedOptions[0],s2=d.querySelector('#p2').selectedOptions[0],p1=d.querySelector('#p1').value,p2=d.querySelector('#p2').value;if(!p1||!p2||p1===p2){alert('Kies twee verschillende spelers.');return;}const missing=[s1,s2].filter(o=>o?.dataset.hasPin==='false');if(missing.length){alert('Deze speler(s) hebben nog geen persoonlijke PIN: '+missing.map(o=>o.textContent.replace(' (PIN ontbreekt)','')).join(', ')+'.\n\nOpen de Bal Enzo Darts-app → Profiel → Persoonlijke scorebord-PIN. Stel daar eerst een PIN van 4 cijfers in.');return;}const b=d.querySelector('#start-match');b.disabled=true;try{const r=await rpc('create_board_challenge_match',{p_device_token:token,p_player1_id:p1,p_player2_id:p2,p_starting_score:Number(d.querySelector('#start').value),p_best_of:Number(d.querySelector('#best').value),p_double_out:d.querySelector('#double').checked,p_starting_side:1});activeMatchId=r.match_id;activeMatchInfo={...r,competition:'challenge'};d.remove();await openMatch(r.match_id,r);}catch(e){b.disabled=false;alert(e.message||'Challenge kon niet gestart worden.');}};
}
function choosePlayers(training,mode='practice'){
 const isFree=!training;
 const freeForm=`<h2>Vrij spelen</h2><div class="field"><label>Aantal spelers</label><select id="player-count"><option value="2">2 spelers</option><option value="3">3 spelers</option><option value="4">4 spelers</option></select></div><div id="free-player-fields"><div class="field"><label>Naam speler 1</label><input id="guest1" maxlength="100" placeholder="Naam speler 1" autocomplete="off"></div><div class="field"><label>Naam speler 2</label><input id="guest2" maxlength="100" placeholder="Naam speler 2" autocomplete="off"></div></div><div class="field"><label>Speltype</label><select id="gametype"><option value="501">501</option><option value="301">301</option><option value="701">701</option><option value="cricket">Cricket</option></select></div><div id="x01-options"><div class="field"><label>Best of</label><select id="best"><option value="1">1</option><option value="3">3</option><option value="5" selected>5</option><option value="7">7</option><option value="9">9</option><option value="11">11</option><option value="13">13</option><option value="15">15</option><option value="17">17</option></select></div><div class="field"><label><input type="checkbox" id="double" checked style="width:auto;min-height:auto"> Double out</label></div></div><p class="notice">Vul de namen in. Een account of PIN is niet nodig. Vrij spelen wordt niet opgenomen in persoonlijke statistieken.</p><div class="actions"><button id="cancel">Annuleren</button><button id="start-match">Start wedstrijd</button></div>`;
 const trainingForm=`<h2>${mode==='challenge'?'Challenge match':'Training met statistieken'}</h2><div class="field"><label>Speler 1</label><select id="p1">${playerOptions()}</select></div><div class="field"><label>Speler 2</label><select id="p2">${playerOptions()}</select></div><div class="field"><label>Startscore</label><select id="start"><option>501</option><option>301</option><option>701</option></select></div><div class="field"><label>Best of</label><select id="best"><option value="1">1</option><option value="3">3</option><option value="5" selected>5</option><option value="7">7</option><option value="9">9</option><option value="11">11</option><option value="13">13</option><option value="15">15</option><option value="17">17</option></select></div><div class="field"><label><input type="checkbox" id="double" checked style="width:auto;min-height:auto"> Double out</label></div><p class="notice">${mode==='challenge'?'Beide spelers loggen in met hun persoonlijke PIN-code. Zo worden de wedstrijd en jullie statistieken aan de juiste profielen gekoppeld.':'Training met statistieken vereist twee clubspelers met een persoonlijke PIN.'}</p><div class="actions"><button id="cancel">Annuleren</button><button id="start-match">Start wedstrijd</button></div>`;
 const d=modal(isFree?freeForm:trainingForm);
 d.querySelector('#cancel').onclick=()=>d.remove();
 if(isFree){
  const fields=d.querySelector('#free-player-fields'),count=d.querySelector('#player-count'),type=d.querySelector('#gametype'),opts=d.querySelector('#x01-options');
  const drawNames=()=>{const n=Number(count.value);fields.innerHTML=Array.from({length:n},(_,i)=>`<div class="field"><label>Naam speler ${i+1}</label><input id="guest${i+1}" maxlength="100" placeholder="Naam speler ${i+1}" autocomplete="off"></div>`).join('');};
  count.onchange=drawNames;type.onchange=()=>opts.classList.toggle('hidden',type.value==='cricket');
 }
 d.querySelector('#start-match').onclick=async()=>{
  if(training){const p1=d.querySelector('#p1').value,p2=d.querySelector('#p2').value;if(!p1||!p2||p1===p2){alert('Kies twee verschillende clubspelers.');return;}try{const result=await rpc('create_practice_match',{p_device_token:token,p_player1_id:p1,p_player2_id:p2,p_guest1_name:'Gast 1',p_guest2_name:'Gast 2',p_starting_score:Number(d.querySelector('#start').value),p_best_of:Number(d.querySelector('#best').value),p_double_out:d.querySelector('#double').checked,p_starting_side:1,p_count_statistics:true});d.remove();await openMatch(result.match_id||result.id,result);}catch(e){alert(e.message);}}
  else{const names=Array.from({length:Number(d.querySelector('#player-count').value)},(_,i)=>d.querySelector(`#guest${i+1}`).value.trim());if(names.some(x=>!x)){alert('Vul de namen van alle spelers in.');return;}if(new Set(names.map(x=>x.toLowerCase())).size!==names.length){alert('Elke speler moet een verschillende naam hebben.');return;}const game=d.querySelector('#gametype').value,best=Number(d.querySelector('#best')?.value||1),doubleOut=!!d.querySelector('#double')?.checked;if(game==='cricket'){d.remove();startCricket(names);}else if(names.length===2){try{const result=await rpc('create_practice_match',{p_device_token:token,p_player1_id:null,p_player2_id:null,p_guest1_name:names[0],p_guest2_name:names[1],p_starting_score:Number(game),p_best_of:best,p_double_out:doubleOut,p_starting_side:1,p_count_statistics:false});d.remove();await openMatch(result.match_id||result.id,result);}catch(e){alert(e.message);}}else{d.remove();startLocalFree(names,Number(game),best,doubleOut);}}
 };
}
const TRAINING_LABELS={scoring:'Scoring',doubles:'Dubbels',checkouts:'Checkouts',bullseye:'Bullseye'};
const TRAINING_TARGETS={scoring:['20','19','18'],doubles:Array.from({length:20},(_,i)=>'D'+(i+1)),bullseye:['25','50']};
const TRAINING_CHECKOUT_TARGETS=Array.from({length:130},(_,i)=>i+41).filter(n=>![159,162,163,165,166,168,169].includes(n));
function exerciseInfo(label){
 const type=Object.keys(TRAINING_LABELS).find(k=>TRAINING_LABELS[k].toLowerCase()===String(label).toLowerCase());
 if(!type){alert('Deze trainingsoefening is niet beschikbaar.');return;}
 const available=players.filter(p=>p.available!==false);
 if(!available.length){alert('Er zijn geen actieve clubspelers met een gekoppeld app-account.');return;}
 const options=available.map(p=>{const name=p.display_name||p.player_name||[p.first_name,p.last_name].filter(Boolean).join(' ');return `<option value="${esc(p.player_id||p.id)}" data-has-pin="${p.has_pin===false?'false':'true'}">${esc(name)}${p.has_pin===false?' (PIN ontbreekt)':''}</option>`;}).join('');
 const d=modal(`<h2>${TRAINING_LABELS[type]} starten</h2><p>Je traint individueel. Iedere beurt wordt aan jouw spelersprofiel gekoppeld en verschijnt nadien bij Profiel → Mijn dartsstatistieken → Trainingsoefeningen.</p><div class="field"><label>Speler</label><select id="training-player">${options}</select></div><div class="field"><label>Persoonlijke PIN (4 cijfers)</label><input id="training-pin" type="password" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="4 cijfers"></div><p class="notice" id="training-pin-help">Een persoonlijke PIN is nodig om je identiteit te bevestigen en de training veilig aan jouw statistieken te koppelen.</p><div class="actions"><button id="training-cancel">Annuleren</button><button id="training-start" class="primary">Training starten</button></div>`);
 const player=d.querySelector('#training-player'),hint=d.querySelector('#training-pin-help'),start=d.querySelector('#training-start');
 const refreshHint=()=>{const missing=player.selectedOptions[0]?.dataset.hasPin==='false';hint.textContent=missing?'Deze speler heeft nog geen PIN. Stel die eerst in via de Bal Enzo Darts-app → Profiel → Persoonlijke scorebord-PIN.':'Je persoonlijke PIN is nodig om je identiteit te bevestigen en de training aan jouw statistieken te koppelen.';start.disabled=missing;};
 player.onchange=refreshHint;refreshHint();
 d.querySelector('#training-cancel').onclick=()=>d.remove();
 start.onclick=async()=>{const playerId=player.value,pin=d.querySelector('#training-pin').value;if(!/^\d{4}$/.test(pin)){hint.textContent='Vul je persoonlijke PIN van exact 4 cijfers in.';return;}if(player.selectedOptions[0]?.dataset.hasPin==='false'){refreshHint();return;}start.disabled=true;hint.textContent='Training wordt gestart…';try{const r=await rpc('start_dart_training',{p_device_token:token,p_player_id:playerId,p_pin:pin,p_exercise_type:type});if(!r?.success||!r.session_id)throw Error(r?.message||r?.code||'Training kon niet gestart worden.');trainingState={sessionId:r.session_id,playerId,playerName:r.player_name||player.selectedOptions[0].textContent,type,rounds:Number(r.rounds||0),hits:Number(r.hits||0),dartsAttempted:Number(r.darts_attempted||0),successfulCheckouts:Number(r.successful_checkouts||0),target:type==='checkouts'?'41':(TRAINING_TARGETS[type][0]),hitsThisRound:0,checkoutResult:'miss',checkoutDarts:1};d.remove();renderTraining();}catch(e){hint.textContent=e.message;start.disabled=false;}};
}
function renderTraining(){
 const t=trainingState;if(!t)return;const type=t.type,targets=TRAINING_TARGETS[type]||[];
 const targetControl=type==='checkouts'?`<div class="training-target-select"><label>Te oefenen checkout<select id="training-target">${TRAINING_CHECKOUT_TARGETS.map(n=>`<option value="${n}" ${String(n)===String(t.target)?'selected':''}>${n}</option>`).join('')}</select></label></div>`:`<div class="training-target-grid ${type==='doubles'?'training-doubles':''}">${targets.map(v=>`<button type="button" data-training-target="${v}" class="${String(t.target)===String(v)?'selected':''}">${v==='25'?'Outer Bull (25)':v==='50'?'Bullseye (50)':v}</button>`).join('')}</div>`;
 const checkoutControl=type==='checkouts'?`<div class="training-result-grid">${[['miss','Niet uitgegooid'],['1','Gelukt in 1 dart'],['2','Gelukt in 2 darts'],['3','Gelukt in 3 darts']].map(([v,label])=>`<button type="button" data-checkout-result="${v}" class="${String(t.checkoutResult)===v?'selected':''}">${label}</button>`).join('')}</div>`:`<div class="training-hit-grid"><span>Darts geraakt (op 3)</span>${[0,1,2,3].map(n=>`<button type="button" data-training-hits="${n}" class="${t.hitsThisRound===n?'selected':''}">${n}</button>`).join('')}</div>`;
 shell(`${top('Training · '+TRAINING_LABELS[type],'<button class="smallbtn" id="training-stop">Stoppen</button>')}<section class="training-board"><p class="training-player">${esc(t.playerName)}</p><div class="training-target-head"><small>OEFENDOEL</small><strong>${type==='checkouts'?esc(t.target):esc(t.target==='25'?'Outer Bull · 25':t.target==='50'?'Bullseye · 50':t.target)}</strong></div>${targetControl}${checkoutControl}<div class="training-live-stats"><div><b>${t.rounds}</b><small>Beurten</small></div><div><b>${t.hits}</b><small>Treffers / finishes</small></div><div><b>${t.dartsAttempted}</b><small>Darts / pogingen</small></div><div><b>${t.dartsAttempted?Math.round(t.hits/t.dartsAttempted*100):0}%</b><small>Succes</small></div>${type==='checkouts'?`<div><b>${t.successfulCheckouts}</b><small>Checkouts gelukt</small></div>`:''}</div><p id="training-status" class="status" role="status">${esc(t.statusMessage||'Registreer na iedere beurt je resultaat.')}</p><div class="training-actions"><button id="training-save" class="primary">Beurt opslaan</button><button id="training-finish">Training afronden</button></div><p class="training-hint">Je kunt zoveel beurten oefenen als je wilt. Na afronden worden de resultaten aan het profiel van ${esc(t.playerName)} toegevoegd.</p></section>`);
 $('#training-stop').onclick=()=>cancelTraining();
 document.querySelectorAll('[data-training-target]').forEach(b=>b.onclick=()=>{t.target=b.dataset.trainingTarget;renderTraining();});
 document.querySelectorAll('[data-training-hits]').forEach(b=>b.onclick=()=>{t.hitsThisRound=Number(b.dataset.trainingHits);renderTraining();});
 document.querySelectorAll('[data-checkout-result]').forEach(b=>b.onclick=()=>{t.checkoutResult=b.dataset.checkoutResult;renderTraining();});
 const checkoutSelect=$('#training-target');if(checkoutSelect)checkoutSelect.onchange=()=>{t.target=checkoutSelect.value;const head=document.querySelector('.training-target-head strong');if(head)head.textContent=t.target;};
 $('#training-save').onclick=saveTrainingAttempt;$('#training-finish').onclick=finishTraining;
}
async function saveTrainingAttempt(){
 const t=trainingState;if(!t)return;const button=$('#training-save'),message=$('#training-status');button.disabled=true;
 try{
  let args;if(t.type==='checkouts'){const success=t.checkoutResult!=='miss';args={p_device_token:token,p_session_id:t.sessionId,p_target:String(t.target),p_darts_attempted:1,p_hits:success?1:0,p_darts_used:success?Number(t.checkoutResult):null,p_success:success};}
  else{args={p_device_token:token,p_session_id:t.sessionId,p_target:String(t.target),p_darts_attempted:3,p_hits:Number(t.hitsThisRound),p_darts_used:null,p_success:null};}
  const r=await rpc('record_dart_training_attempt',args);t.rounds=Number(r.rounds??t.rounds+1);t.hits=Number(r.hits??t.hits+args.p_hits);t.dartsAttempted+=args.p_darts_attempted;if(t.type==='checkouts'&&args.p_hits===1)t.successfulCheckouts++;t.hitsThisRound=0;t.checkoutResult='miss';t.statusMessage='Beurt opgeslagen.';renderTraining();
 }catch(e){message.textContent=e.message||'Resultaat kon niet worden opgeslagen.';button.disabled=false;}
}
async function cancelTraining(){const t=trainingState;if(!t)return;if(!confirm('Training stoppen zonder de resultaten in je statistieken op te nemen?'))return;try{await rpc('finish_dart_training',{p_device_token:token,p_session_id:t.sessionId,p_cancel:true});trainingState=null;await loadHome();}catch(e){alert(e.message||'Training kon niet gestopt worden.');}}
async function finishTraining(){const t=trainingState;if(!t)return;if(!t.rounds){alert('Registreer eerst minstens één beurt.');return;}const button=$('#training-finish');button.disabled=true;try{const result=await rpc('finish_dart_training',{p_device_token:token,p_session_id:t.sessionId,p_cancel:false});trainingState=null;const pct=Number(result.hit_percentage||0).toFixed(1);const d=modal(`<div class="training-complete"><p class="summary-kicker">BAL ENZO DARTS</p><h2>Training afgerond</h2><h3>${esc(t.playerName)} · ${TRAINING_LABELS[t.type]}</h3><div class="training-complete-stats"><div><b>${esc(result.rounds??t.rounds)}</b><small>Beurten</small></div><div><b>${esc(result.hits??t.hits)}/${esc(result.darts_attempted??t.dartsAttempted)}</b><small>Treffers / pogingen</small></div><div><b>${pct}%</b><small>Succespercentage</small></div>${t.type==='checkouts'?`<div><b>${esc(result.successful_checkouts??t.successfulCheckouts)}</b><small>Checkouts gelukt</small></div>`:''}</div><p>De training is opgeslagen bij de persoonlijke dartsstatistieken van ${esc(t.playerName)}.</p><button id="training-done" class="summary-home">Terug naar startscherm</button></div>`);d.querySelector('#training-done').onclick=async()=>{d.remove();await loadHome();};}catch(e){button.disabled=false;alert(e.message||'Training kon niet afgerond worden.');}}

const CRICKET_TARGETS=[20,19,18,17,16,15,'B'];let cricket=null,cricketMultiplier=1,cricketHistory=[];
function startCricket(names){if(!Array.isArray(names))names=[...arguments];cricket={names:[...names],marks:names.map(()=>({})),points:names.map(()=>0),side:1,darts:0,finished:false};CRICKET_TARGETS.forEach(t=>cricket.marks.forEach(m=>m[t]=0));cricketHistory=[];saveCricket();renderCricket();}
function saveCricket(){}
function cricketOpen(side,t){return Number(cricket.marks[side-1][t]||0)>=3;}
function cricketHit(t,m){if(!cricket||cricket.finished||cricket.darts>=3)return;cricketHistory.push(JSON.stringify(cricket));const i=cricket.side-1,old=Number(cricket.marks[i][t]||0),add=Math.min(3-old,m),overflow=m-add;cricket.marks[i][t]=old+add;if(overflow>0&&cricket.marks.some((marks,j)=>j!==i&&Number(marks[t]||0)<3)){const value=t==='B'?25:Number(t);cricket.points[i]+=value*overflow;}cricket.darts++;if(cricket.darts>=3&&CRICKET_TARGETS.every(x=>cricketOpen(i+1,x))&&cricket.points.every((v,j)=>j===i||cricket.points[i]>=v))cricket.finished=true;saveCricket();renderCricket();}
function cricketUndo(){if(!cricketHistory.length)return;cricket=JSON.parse(cricketHistory.pop());saveCricket();renderCricket();}
function cricketNext(){if(!cricket||cricket.finished)return;cricket.side=cricket.side%cricket.names.length+1;cricket.darts=0;cricketMultiplier=1;saveCricket();renderCricket();}
function renderCricket(){if(!cricket)return;const s=cricket.side-1;const marks=t=>{const n=Number(cricket.marks[s][t]||0);return n>=3?'✕':n===2?'／':n===1?'／':''};const dots=t=>{const n=Number(cricket.marks[s][t]||0);return n===0?'':n===1?'／':n===2?'／／':'✕';};
 shell(`${top('Cricket scorebord',`<button class="smallbtn" id="cricket-exit">Stoppen</button>`)}<section class="cricket-board"><div class="cricket-score-row" style="grid-template-columns:repeat(${cricket.names.length},minmax(0,1fr))">${cricket.names.map((name,i)=>`<div class="cricket-player ${s===i?'turn':''}"><b>${esc(name)}</b><strong>${cricket.points[i]}</strong><small>${s===i?'AAN DE BEURT':' '}</small></div>`).join('')}</div><div class="cricket-darts">Beurt ${Math.floor((cricket.darts)/3)+1} · ${cricket.finished?'Wedstrijd afgelopen':`Darts deze beurt: ${cricket.darts}/3`}</div><div class="cricket-grid" style="grid-template-columns:.65fr repeat(${cricket.names.length},1fr)"><div class="cricket-grid-head">DOEL</div>${cricket.names.map(n=>`<div class="cricket-grid-head">${esc(n)}</div>`).join('')}${CRICKET_TARGETS.map(t=>`<div class="cricket-target">${t==='B'?'BULL':t}</div>${cricket.names.map((_,i)=>`<div class="cricket-mark ${cricketOpen(i+1,t)?'closed':''}">${Number(cricket.marks[i][t])===0?'—':Number(cricket.marks[i][t])===1?'／':Number(cricket.marks[i][t])===2?'／／':'✕'}</div>`).join('')}`).join('')}</div><div class="cricket-rule">Sluit 15–20 en Bull met 3 treffers. Na sluiten scoor je zolang je tegenstander dat doel nog open heeft. Alles dicht? Hoogste score wint.</div>${cricket.finished?`<div class="cricket-winner">🏆 ${esc(cricket.names[s])} wint!</div>`:`<div class="cricket-entry"><div class="cricket-mult"><button data-mult="1" class="${cricketMultiplier===1?'selected':''}">Single</button><button data-mult="2" class="${cricketMultiplier===2?'selected':''}">Double</button><button data-mult="3" class="${cricketMultiplier===3?'selected':''}">Triple</button></div><div class="cricket-target-buttons">${CRICKET_TARGETS.map(t=>`<button data-target="${t}">${t==='B'?'Bull':t}</button>`).join('')}</div><p>Kies het type worp en tik daarna het geraakte doel.</p></div>`}<div class="cricket-actions"><button id="cricket-undo" ${cricketHistory.length?'':'disabled'}>↶ Ongedaan</button><button id="cricket-next" ${cricket.finished||cricket.darts<3?'disabled':''}>Volgende speler</button><button id="cricket-new">Nieuw spel</button></div></section>`);
 $('.screen').classList.add('cricket-screen');
 $('#cricket-exit').onclick=()=>{if(confirm('Cricket beëindigen en terugkeren naar het startscherm?')){cricket=null;home();}};
 $('#cricket-undo').onclick=cricketUndo;$('#cricket-next').onclick=cricketNext;$('#cricket-new').onclick=()=>{if(confirm('Huidig spel wissen en opnieuw beginnen?'))startCricket([...cricket.names]);};
 document.querySelectorAll('[data-mult]').forEach(b=>b.onclick=()=>{cricketMultiplier=Number(b.dataset.mult);renderCricket();});document.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>cricketHit(b.dataset.target,cricketMultiplier));
}
function startLocalFree(names,starting,best,doubleOut){localFree={names:[...names],scores:names.map(()=>starting),legs:names.map(()=>0),starting,best,doubleOut,side:0,darts:0,finished:false,winner:-1,legWinner:-1,summaryEvents:[]};localFreeHistory=[];match=null;entry='';manualBust=false;dartsThrown=3;renderLocalFree();}
function renderLocalFree(){if(!localFree)return;const g=localFree,n=g.names.length;const cards=g.names.map((name,i)=>`<div class="score-card ${g.side===i?'active':''}" style="font-size:clamp(34px,${n===4?'8':'12'}vh,${n===4?'90':'150'}px)"><b style="display:block;font-size:clamp(12px,1.7vh,20px);color:#fff;margin-bottom:8px">${esc(name)}</b><span>${g.scores[i]}</span><small style="font-size:clamp(10px,1.5vh,17px);color:#ffd21c">Legs ${g.legs[i]}</small></div>`).join('');shell(`${top('Vrij spelen','<button class="smallbtn" id="local-exit">Stoppen</button>')}<div class="score-head" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${g.names.map((name,i)=>`<div class="player-head" style="font-size:clamp(12px,1.7vh,20px);border-bottom:${g.side===i?'3px solid #ff8a16':'3px solid transparent'}">${esc(name)}${g.side===i?' · AAN BEURT':''}</div>`).join('')}</div><div class="legs" style="grid-template-columns:repeat(${n},1fr)">${g.legs.map((v,i)=>`<div>${esc(g.names[i])}<br><b>${v}</b></div>`).join('')}</div><div class="scores" style="grid-template-columns:repeat(${n},minmax(0,1fr));gap:4px">${cards}</div>${n===2?checkoutPanelMarkup(g.scores[g.side],g.doubleOut):''}<div class="entry"><div class="entry-value" id="entry">${entry||'Voer score in'}</div><button class="undo" id="local-undo" aria-label="Ongedaan maken" ${localFreeHistory.length?'':'disabled'}>↶</button></div><div class="key-area"><div class="keypad">${['1','2','3','4','5','6','7','8','9','C','0','OK'].map(x=>`<button class="${x==='C'?'clear':x==='OK'?'ok':''}" data-key="${x}">${x}</button>`).join('')}</div><div class="sidekeys"><button id="local-darts">${dartsThrown} darts</button><button id="local-bust">Bust: ${manualBust?'Ja':'Nee'}</button><button id="local-attempts">Dubbel pogingen: ${checkoutAttempts}</button><button id="local-next" disabled>Volgende speler</button><button id="local-new">Nieuw spel</button><button id="local-home">Startscherm</button></div></div><div class="status">${g.finished?`🏆 ${esc(g.names[g.winner])} wint de wedstrijd!`:g.legWinner>=0?`${esc(g.names[g.legWinner])} wint deze leg.`:`Beurt ${Math.floor(g.darts/3)+1} · ${g.darts}/3 darts`}</div>`);document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>localKey(b.dataset.key));$('#local-undo').onclick=undoLocalFree;$('#local-darts').onclick=()=>{dartsThrown=dartsThrown%3+1;renderLocalFree();};$('#local-bust').onclick=()=>{manualBust=!manualBust;renderLocalFree();};$('#local-attempts').onclick=()=>{checkoutAttempts=checkoutAttempts==='Auto'?'0':String((Number(checkoutAttempts)+1)%4);renderLocalFree();};$('#local-next').onclick=()=>{if(g.finished)return;g.side=(g.side+1)%n;g.darts=0;entry='';manualBust=false;renderLocalFree();};$('#local-new').onclick=()=>{if(confirm('Nieuwe wedstrijd starten?'))startLocalFree([...g.names],g.starting,g.best,g.doubleOut);};$('#local-home').onclick=()=>{localFree=null;home();};$('#local-exit').onclick=()=>{if(confirm('Vrij spel beëindigen?')){localFree=null;home();}};}
function localKey(k){if(k==='C'){entry='';manualBust=false;}else if(k==='OK'){submitLocalFree();return;}else if(entry.length<3)entry+=k;const el=$('#entry');if(el)el.textContent=entry||'Voer score in';}
function showLocalFreeSummary(game){
  const winnerName=game.names[game.winner]||'Onbekend';
  const playersHtml=game.names.map((name,i)=>renderDetailedSummaryPlayer(name,Number(game.legs[i]||0),calculateSummaryStats(game.summaryEvents||[],i+1,game.doubleOut))).join('');
  const d=modal(`<div class="match-summary"><p class="summary-kicker">BAL ENZO DARTS</p><h2>Wedstrijdsamenvatting</h2><p class="summary-format">Vrij spelen · ${Number(game.starting)} · Best of ${Number(game.best)}${game.doubleOut?' · Double Out':' · Straight Out'}</p><div class="summary-winner">🏆 ${esc(winnerName)} wint de wedstrijd</div><div class="summary-players">${playersHtml}</div><p class="summary-footnote">Statistieken zijn opgebouwd uit de geregistreerde beurten op dit scorebord. Doubles Hit telt geslaagde checkout-dubbels; losse dubbelhits worden niet afzonderlijk geregistreerd.</p><button id="summary-home" class="summary-home">Terug naar startscherm</button></div>`);
  d.querySelector('#summary-home').onclick=()=>{d.remove();localFree=null;home();};
}
function submitLocalFree(){
 const g=localFree;if(!g||!entry)return;const score=Number(entry);if(score>180){status('Een beurt kan maximaal 180 punten zijn.');return;}
 localFreeHistory.push(JSON.stringify(g));const i=g.side,remain=g.scores[i],next=remain-score;
 const bust=manualBust||next<0||(g.doubleOut&&next===1)||(g.doubleOut&&next===0&&checkoutAttempts==='0');
 const checkout=!bust&&next===0;
 if(!bust)g.scores[i]=next;
 g.darts+=dartsThrown;entry='';manualBust=false;checkoutAttempts='Auto';g.legWinner=-1;
 if(g.scores[i]===0&&!bust){g.legs[i]++;g.legWinner=i;if(g.legs[i]>=Math.ceil(g.best/2)){g.finished=true;g.winner=i;}else{g.scores=g.names.map(()=>g.starting);g.side=(i+1)%g.names.length;g.darts=0;}}
 else if(g.darts>=3){g.side=(i+1)%g.names.length;g.darts=0;}
 g.summaryEvents=g.summaryEvents||[];g.summaryEvents.push({side:i+1,score:bust?0:score,darts:dartsThrown,bust,checkout,checkoutValue:checkout?remain:null,legWinner:g.legWinner>=0?g.legWinner+1:null,doubleOut:g.doubleOut});
 renderLocalFree();if(bust)status('Bust – score blijft behouden.');else if(g.finished)showLocalFreeSummary(g);
}
function undoLocalFree(){if(!localFreeHistory.length)return;localFree=JSON.parse(localFreeHistory.pop());entry='';manualBust=false;renderLocalFree();}
function playerOptions(){return players.filter(p=>p.available!==false).map(p=>{const name=p.display_name||p.player_name||[p.first_name,p.last_name].filter(Boolean).join(' ');const missing=p.has_pin===false;return `<option value="${esc(p.player_id||p.id)}" data-has-pin="${missing?'false':'true'}">${esc(name)}${missing?' (PIN ontbreekt)':''}</option>`;}).join('');}
async function loadHome(){
  try{
    const d=await rpc('app_get_tablet_home',{p_device_token:token});
    board=d.board||board;
    matches=Array.isArray(d.matches)?d.matches:(d.matches?.matches||[]);
    players=Array.isArray(d.players)?d.players:(d.players?.players||[]);
    try{const roster=await rpc('get_board_players_with_pin',{p_device_token:token});if(Array.isArray(roster?.players))players=roster.players;}catch(e){console.warn('PIN-status spelers kon niet worden geladen:',e.message);}
    // Validate both the server's current-board pointer and the last known match.
    // Some home payloads omit a match that is still awaiting the two PINs; keeping
    // the previous ID lets the Challenge-only Reset remain available after Cancel.
    const candidate=board?.current_match||null;
    const candidateId=candidate?.match_id||candidate?.id||null;
    const previousId=activeMatchId;
    const previousInfo=activeMatchInfo;
    const checkIds=[...new Set([candidateId,previousId].filter(Boolean))];
    activeMatchId=null;activeMatchInfo=null;
    for(const id of checkIds){
      try{
        const state=await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});
        const fresh=state.match||state;
        if(isActiveMatchState(fresh)){
          activeMatchId=id;
          activeMatchInfo={...(id===candidateId?candidate||{}:{}),...(id===previousId?previousInfo||{}:{}),...fresh};
          break;
        }
      }catch(_){/* Oude of niet meer actieve verwijzing negeren. */}
    }
    home();
  }catch(e){status(e.message);}
}
async function resumeActiveMatch(){
  if(!activeMatchId)return;
  try{
    const id=activeMatchId;
    const state=await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});
    const fresh=state.match||state;
    if(!isActiveMatchState(fresh)){
      activeMatchId=null;activeMatchInfo=null;
      await loadHome();
      return;
    }
    await openMatch(id,state);
  }catch(e){activeMatchId=null;activeMatchInfo=null;await loadHome();alert(e.message||'Er is geen actieve wedstrijd om te hervatten.');}
}
async function resetActiveChallenge(){
  if(!activeMatchId||!isChallengeMatch(activeMatchInfo)||!isActiveMatchState(activeMatchInfo))return;
  if(!confirm('Deze actieve Challenge Match beëindigen? Er wordt geen uitslag verwerkt. De Challenge wordt geannuleerd en het dartbord komt opnieuw vrij.'))return;
  const b=$('#reset-challenge');if(b)b.disabled=true;
  try{
    const id=activeMatchId;
    const state=await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});
    const fresh=state.match||state;
    if(!isChallengeMatch(fresh)||!isActiveMatchState(fresh))throw Error('Alleen een actieve Challenge Match kan via deze resetknop worden beëindigd.');
    await rpc('reset_board_challenge',{p_device_token:token,p_match_id:id,p_expected_revision:Number(fresh.revision??state.revision??activeMatchInfo.revision??0)});
    activeMatchId=null;activeMatchInfo=null;entry='';manualBust=false;checkoutAttempts='Auto';
    await loadHome();
  }catch(e){if(b)b.disabled=false;alert(e.message||'Challenge resetten is niet gelukt.');}
}
async function reserveMatch(id){try{await rpc('reserve_board_match',{p_device_token:token,p_match_id:id});await openMatch(id);}catch(e){alert(e.message);}}
async function openMatch(id,initial){try{const d=initial?.match_id?await rpc('get_board_match_state',{p_device_token:token,p_match_id:id}):initial||await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});match=d.match||d;revision=Number(match.revision||d.revision||0);if(isActiveMatchState(match)){activeMatchId=id;activeMatchInfo=match;}if(['awaiting_start_confirmation','pending_start_confirmation'].includes(match.status)){await startConfirm();return;}if(match.status==='awaiting_result_confirmation'){await resultConfirm();return;}renderScore();}catch(e){alert(e.message);await loadHome();}}
function currentSide(){return Number(match.current_side||match.active_side||1);}function remaining(side){return Number(match['player'+side+'_remaining']??match['player'+side+'_score']??match.starting_score??501);}function playerName(side){return match['player'+side+'_name']||match['player'+side]?.display_name||`Speler ${side}`;}

const CHECKOUT_TARGETS=(()=>{
  const targets=[];
  for(let n=20;n>=1;n--)targets.push({label:`T${n}`,value:n*3,kind:'triple',rank:20-n});
  for(let n=20;n>=1;n--)targets.push({label:`S${n}`,value:n,kind:'single',rank:30+(20-n)});
  for(let n=20;n>=1;n--)targets.push({label:`D${n}`,value:n*2,kind:'double',rank:55+(20-n)});
  targets.push({label:'25',value:25,kind:'single',rank:85},{label:'Bull',value:50,kind:'double',rank:86});
  return targets;
})();
const CHECKOUT_FINISH_ORDER=['D20','D16','D18','Bull','D12','D10','D8','D14','D6','D4','D2','D1','D19','D17','D15','D13','D11','D9','D7','D5','D3'];
function checkoutSuggestions(score,doubleOut=true){
  score=Number(score);
  if(!Number.isInteger(score)||score<2||score>170)return [];
  const finishTargets=doubleOut?CHECKOUT_TARGETS.filter(t=>t.kind==='double'):CHECKOUT_TARGETS;
  const finishRank=t=>{const i=CHECKOUT_FINISH_ORDER.indexOf(t.label);return i<0?100+t.rank:i;};
  const setupTargets=CHECKOUT_TARGETS.filter(t=>t.kind!=='double').sort((a,b)=>a.rank-b.rank);
  for(let darts=1;darts<=3;darts++){
    const found=[];
    const walk=(left,depth,path)=>{
      if(depth===1){
        const choices=finishTargets.filter(t=>t.value===left).sort((a,b)=>finishRank(a)-finishRank(b));
        for(const target of choices){found.push([...path,target]);}
        return;
      }
      for(const target of setupTargets){
        if(target.value>=left)continue;
        walk(left-target.value,depth-1,[...path,target]);
      }
    };
    walk(score,darts,[]);
    if(found.length){
      found.sort((a,b)=>{
        // Prefer familiar, high-value doubles (D20, D16, D18) before
        // ranking the setup darts, so a mathematically valid but awkward
        // low double is not the first recommendation when a better finish exists.
        const aFinish=finishRank(a[a.length-1]),bFinish=finishRank(b[b.length-1]);
        if(aFinish!==bFinish)return aFinish-bFinish;
        const aSetup=a.slice(0,-1).reduce((sum,t)=>sum+t.rank,0);
        const bSetup=b.slice(0,-1).reduce((sum,t)=>sum+t.rank,0);
        return aSetup-bSetup;
      });
      const unique=[];const seen=new Set();
      for(const route of found){const key=route.map(t=>t.label).join('|');if(!seen.has(key)){seen.add(key);unique.push(route.map(t=>t.label));}if(unique.length===3)break;}
      return unique;
    }
  }
  return [];
}
function checkoutPanelMarkup(score,doubleOut=true){
  score=Number(score);
  if(!Number.isFinite(score)||score<2)return '';
  if(score>170)return `<section class="checkout-panel checkout-waiting"><div class="checkout-panel-heading"><b>MOGELIJKE OUT</b><span>${score} punten</span></div><p class="checkout-none">Checkoutvoorstellen verschijnen zodra je score 170 of lager is.</p></section>`;
  const routes=checkoutSuggestions(score,doubleOut);
  return `<section class="checkout-panel"><div class="checkout-panel-heading"><b>MOGELIJKE OUT</b><span>${score} punten</span></div>${routes.length?`<div class="checkout-routes">${routes.map((r,i)=>`<span class="checkout-route"><small>${i===0?'VOORSTEL':`ALTERNATIEF ${i}`}</small><b>${r.map(esc).join(' <i>›</i> ')}</b></span>`).join('')}</div>`:'<p class="checkout-none">Geen mogelijke checkout met maximaal 3 darts.</p>'}</section>`;
}
function numericStat(source,keys){for(const key of keys){const value=Number(source?.[key]);if(source?.[key]!==null&&source?.[key]!==undefined&&source?.[key]!==''&&Number.isFinite(value))return value;}return null;}
const MATCH_STATS_PREFIX='balenzo_match_stats_v1_';
function matchStatsKey(id){return MATCH_STATS_PREFIX+String(id||'unknown');}
function readMatchSummaryEvents(id){try{const value=JSON.parse(localStorage.getItem(matchStatsKey(id))||'[]');return Array.isArray(value)?value:[];}catch(_){return [];}}
function writeMatchSummaryEvents(id,events){try{localStorage.setItem(matchStatsKey(id),JSON.stringify(events.slice(-2000)));}catch(_){/* Private mode/quota: current match still works without persisted summary stats. */}}
function recordMatchSummaryVisit(id,event){if(!id)return;const events=readMatchSummaryEvents(id);events.push(event);writeMatchSummaryEvents(id,events);}
function undoMatchSummaryVisit(id){if(!id)return;const events=readMatchSummaryEvents(id);events.pop();writeMatchSummaryEvents(id,events);}
function calculateSummaryStats(events,side,doubleOut=true){
 const bands=[['180s',180,180],['160 - 179',160,179],['140 - 159',140,159],['120 - 139',120,139],['100 - 119',100,119],['80 - 99',80,99],['60 - 79',60,79],['0 - 59',0,59]];
 const counts=Object.fromEntries(bands.map(([name])=>[name,0]));
 let points=0,darts=0,visits=0,highest=null,doubles=0,bestLeg=null,played=0,currentLegDarts=[0,0,0,0,0];
 for(const e of (Array.isArray(events)?events:[])){
  const who=Number(e.side);if(![1,2,3,4].includes(who))continue;
  const value=Math.max(0,Math.min(180,Number(e.score)||0)),thrown=Math.max(0,Math.min(3,Number(e.darts)||0));
  if(who===side){visits++;points+=value;darts+=thrown;for(const [name,min,max] of bands)if(value>=min&&value<=max){counts[name]++;break;}currentLegDarts[who]+=thrown;
   if(e.checkout){const checkoutValue=Number(e.checkoutValue)||0;if(checkoutValue>0)highest=Math.max(highest||0,checkoutValue);if(doubleOut&&e.doubleOut!==false)doubles++;}
  }
  if(e.legWinner){
   played++;
   const winner=Number(e.legWinner);if(winner===side){const used=currentLegDarts[side];if(used>0)bestLeg=bestLeg===null?used:Math.min(bestLeg,used);}
   for(const playerSide of [1,2,3,4])currentLegDarts[playerSide]=0;
  }
 }
 return {points,darts,visits,counts,threeDartAverage:darts?points*3/darts:null,oneDartAverage:darts?points/darts:null,highestCheckout:highest,doublesHit:doubles,dartsThrown:darts,bestLegOutIn:bestLeg,playedLegs:played};
}
function summaryValue(value,decimals=0){return value===null||value===undefined||!Number.isFinite(Number(value))?'N.A.':decimals?Number(value).toFixed(decimals):String(value);}
function summaryMetricRow(label,value){return `<div class="summary-stat-row"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;}
function renderDetailedSummaryPlayer(name,legs,stats){
 const amount=Object.entries(stats.counts||{}).map(([label,count])=>summaryMetricRow(label,count)).join('');
 return `<article class="summary-player-card"><header class="summary-player-head"><b>${esc(name)}</b><strong>${Number(legs)||0}</strong><small>legs gewonnen</small></header><section class="summary-stat-group"><h3>GAME AVERAGES</h3>${summaryMetricRow('3 DART',summaryValue(stats.threeDartAverage,2))}${summaryMetricRow('1 DART',summaryValue(stats.oneDartAverage,2))}${stats.legAverage===null?'':summaryMetricRow('LEGGEMIDDELDE',summaryValue(stats.legAverage,2))}</section><section class="summary-stat-group"><h3>AMOUNT</h3>${amount}</section><section class="summary-stat-group"><h3>FINISH</h3>${summaryMetricRow('HIGHEST',summaryValue(stats.highestCheckout))}${summaryMetricRow('DOUBLES HIT',summaryValue(stats.doublesHit))}</section><section class="summary-stat-group"><h3>LEGS</h3>${summaryMetricRow('DARTS THROWN',summaryValue(stats.dartsThrown))}${summaryMetricRow('BEST LEG OUT IN',stats.bestLegOutIn===null?'N.A.':stats.bestLegOutIn+' darts')}${summaryMetricRow('PLAYED LEGS',summaryValue(stats.playedLegs))}</section></article>`;
}
function showMatchSummary(source,finalResult={}){
  const m=source||match||{};
  const p1=Number(m.player1_legs||0),p2=Number(m.player2_legs||0);
  const winner=Number(m.winner_side||finalResult.winner_side||0)||(p1===p2?0:p1>p2?1:2);
  const winnerName=winner===1?playerNameFrom(m,1):winner===2?playerNameFrom(m,2):'';
  const matchId=m.id||m.match_id||activeMatchId;
  const events=readMatchSummaryEvents(matchId);
  const stats1=calculateSummaryStats(events,1,m.double_out!==false);
  const stats2=calculateSummaryStats(events,2,m.double_out!==false);
  // Retain server averages for older matches or when this device has no visit log.
  for(const [side,stats] of [[1,stats1],[2,stats2]]){
    const serverAverage=numericStat(m,[`player${side}_average`,`player${side}_match_average`]);
    if(serverAverage!==null){stats.threeDartAverage=serverAverage;stats.oneDartAverage=serverAverage/3;}
    stats.legAverage=numericStat(m,[`player${side}_leg_average`]);
  }
  const format=Number(m.starting_score||501)+' · Best of '+Number(m.best_of||1)+(m.double_out===false?' · Straight Out':' · Double Out');
  const comp={challenge:'Challenge Match',league:'Bal Enzo League',ladder:'Dartsladder',practice:'Vrij spelen'}[m.competition]||'Wedstrijd';
  const playersHtml=renderDetailedSummaryPlayer(playerNameFrom(m,1),p1,stats1)+renderDetailedSummaryPlayer(playerNameFrom(m,2),p2,stats2);
  const footnote=events.length?'Statistieken zijn opgebouwd uit de beurten die op dit scorebord zijn geregistreerd. Doubles Hit telt geslaagde checkout-dubbels; losse dubbelhits worden niet afzonderlijk geregistreerd.':'Er is geen lokale beurtlog voor deze wedstrijd beschikbaar. Oudere gemiddelden uit de server blijven zichtbaar; ontbrekende details worden als N.A. getoond.';
  const d=modal(`<div class="match-summary"><p class="summary-kicker">BAL ENZO DARTS</p><h2>Wedstrijdsamenvatting</h2><p class="summary-format">${esc(comp)} · ${esc(format)}</p>${winnerName?`<div class="summary-winner">🏆 ${esc(winnerName)} wint de wedstrijd</div>`:'<div class="summary-winner">Wedstrijd beëindigd</div>'}<div class="summary-players">${playersHtml}</div><p class="summary-footnote">${esc(footnote)}</p><button id="summary-home" class="summary-home">Terug naar startscherm</button></div>`);
  d.querySelector('#summary-home').onclick=async()=>{d.remove();if(matchId){try{localStorage.removeItem(matchStatsKey(matchId));}catch(_){}}activeMatchId=null;activeMatchInfo=null;entry='';manualBust=false;checkoutAttempts='Auto';await loadHome();};
}
function playerNameFrom(source,side){return source?.[`player${side}_name`]||source?.[`player${side}`]?.display_name||`Speler ${side}`;}
function renderScore(){const s=currentSide();shell(`${top('Dartbord '+(board?.board_number||''),'<button class="smallbtn" id="home">Terug naar start</button>')}<div class="score-head"><div class="player-head">${esc(playerName(1))} (${Number(match.player1_legs||0)})</div><div class="player-head">${esc(playerName(2))} (${Number(match.player2_legs||0)})</div></div><div class="legs"><span>legs</span><b>${Number(match.player1_legs||0)}</b><b>${Number(match.player2_legs||0)}</b><span></span></div><div class="scores"><div class="score-card ${s===1?'active':''}">${remaining(1)}</div><div class="score-card ${s===2?'active':''}">${remaining(2)}</div></div><div class="averages"><span>wg: ${esc(match.player1_average??'-')} | lg: ${esc(match.player1_leg_average??'-')}</span><span>wg: ${esc(match.player2_average??'-')} | lg: ${esc(match.player2_leg_average??'-')}</span></div>${checkoutPanelMarkup(remaining(s),match.double_out!==false)}<div class="entry"><div class="entry-value" id="entry">${entry||'Voer score in'}</div><button class="undo" id="undo" aria-label="Ongedaan maken">↶</button></div><div class="key-area"><div class="keypad">${['1','2','3','4','5','6','7','8','9','C','0','OK'].map(x=>`<button class="${x==='C'?'clear':x==='OK'?'ok':''}" data-key="${x}">${x}</button>`).join('')}</div><div class="sidekeys"><button id="attempts">Dubbel pogingen<br>${checkoutAttempts}</button><select id="darts"><option value="3">3 darts</option><option value="2">2 darts</option><option value="1">1 dart</option></select><button id="bust">Bust: ${manualBust?'Ja':'Nee'}</button><button id="pause">Pauze</button><button id="finish">Wedstrijdopties</button></div></div><div class="status"></div>`);
$('#home').onclick=home;$('#undo').onclick=undo;$('#darts').value=String(dartsThrown);$('#darts').onchange=e=>dartsThrown=Number(e.target.value);$('#attempts').onclick=()=>{checkoutAttempts=checkoutAttempts==='Auto'?'0':String((Number(checkoutAttempts)+1)%4);$('#attempts').innerHTML=`Dubbel pogingen<br>${checkoutAttempts}`;};$('#bust').onclick=()=>{manualBust=!manualBust;$('#bust').textContent='Bust: '+(manualBust?'Ja':'Nee');};$('#pause').textContent=match.status==='paused'?'Hervatten':'Pauze';$('#pause').onclick=pauseMatch;$('#finish').onclick=matchOptions;document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>key(b.dataset.key));}
function key(k){if(k==='C'){entry='';manualBust=false;}else if(k==='OK'){submitScore();return;}else if(entry.length<3)entry+=k;$('#entry').textContent=entry||'Voer score in';}
async function submitScore(){
  if(entry===''){status('Voer eerst een score in.');return;}
  const score=Number(entry);if(score>180){status('Een beurt kan maximaal 180 punten zijn.');return;}
  try{
    const matchId=match.id||match.match_id,side=currentSide(),remainingBefore=remaining(side),dartsForVisit=dartsThrown,wasManualBust=manualBust,doubleOut=match.double_out!==false;
    const legsBefore1=Number(match.player1_legs||0),legsBefore2=Number(match.player2_legs||0);
    const d=await rpc('submit_darts_score',{p_device_token:token,p_match_id:matchId,p_score:score,p_expected_revision:revision,p_request_id:crypto.randomUUID(),p_darts_thrown:dartsForVisit,p_checkout_attempts:checkoutAttempts==='Auto'?0:Number(checkoutAttempts),p_is_checkout:remainingBefore===score,p_manual_bust:wasManualBust});
    entry='';manualBust=false;checkoutAttempts='Auto';revision=Number(d.revision||revision+1);match={...match,...d};
    let fresh=null;try{fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:matchId});match={...match,...(fresh.match||fresh)};revision=Math.max(revision,Number(match.revision||fresh.revision||0));}catch(_){/* De scorepost is al aanvaard; gebruik de RPC-respons als fallback. */}
    const serverBust=d.bust===true||d.is_bust===true||wasManualBust||remainingBefore-score<0||(doubleOut&&(remainingBefore-score===1||(remainingBefore-score===0&&checkoutAttempts==='0')));
    const legWinner=Number(match.player1_legs||0)>legsBefore1?1:Number(match.player2_legs||0)>legsBefore2?2:null;
    recordMatchSummaryVisit(matchId,{side,score:serverBust?0:score,darts:dartsForVisit,bust:serverBust,checkout:!serverBust&&remainingBefore===score,checkoutValue:!serverBust&&remainingBefore===score?remainingBefore:null,legWinner,doubleOut});
    if(d.status==='awaiting_result_confirmation'||d.match_finished||match.status==='awaiting_result_confirmation'){await resultConfirm();return;}
    renderScore();if(serverBust)status('Bust – score blijft behouden.');
  }catch(e){status(e.message);}
}
async function undo(){try{const id=match.id||match.match_id;const d=await rpc('undo_darts_score',{p_device_token:token,p_match_id:id,p_expected_revision:revision});revision=Number(d.revision||revision+1);const fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});match=fresh.match||fresh;revision=Number(match.revision||revision);undoMatchSummaryVisit(id);entry='';renderScore();}catch(e){status(e.message);}}
async function startConfirm(){
  const d=modal(`<h2>Wedstrijd starten</h2><p>Beide spelers moeten hun persoonlijke PIN bevestigen.</p><div class="field"><label>PIN ${esc(playerName(1))}</label><input id="pin1" type="password" inputmode="numeric" maxlength="4"></div><div class="field"><label>PIN ${esc(playerName(2))}</label><input id="pin2" type="password" inputmode="numeric" maxlength="4"></div><div class="actions"><button id="cancel">Annuleren</button><button id="confirm">Bevestig start</button></div>`);
  d.querySelector('#cancel').onclick=async()=>{d.remove();await loadHome();};
  d.querySelector('#confirm').onclick=async()=>{
    const button=d.querySelector('#confirm'),pin1=d.querySelector('#pin1').value,pin2=d.querySelector('#pin2').value;
    if(!/^\d{4}$/.test(pin1)||!/^\d{4}$/.test(pin2)){d.querySelector('h2').textContent='Vul voor beide spelers een PIN van 4 cijfers in.';return;}
    button.disabled=true;
    try{
      const id=match.id||match.match_id;
      const result=await rpc('confirm_board_match_start_pair',{p_device_token:token,p_match_id:id,p_player1_pin:pin1,p_player2_pin:pin2});
      if(result?.success===false)throw Error(result.message||result.error||'De startbevestiging is niet gelukt.');
      const fresh=await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});
      match={...match,...(fresh.match||fresh)};revision=Math.max(revision,Number(match.revision||fresh.revision||result.revision||0));
      if(!['in_progress','paused'].includes(match.status))throw Error('De startbevestiging is verwerkt, maar de wedstrijd is nog niet gestart. Ververs het scorebord.');
      d.remove();renderScore();
    }catch(e){d.querySelector('h2').textContent=e.message||'Wedstrijd starten is niet gelukt.';button.disabled=false;}
  };
}
async function resultConfirm(){
  const id=match.id||match.match_id;
  if(match.competition==='practice'&&(match.count_statistics===false||match.requires_confirmation===false)){
    const snapshot={...match};
    try{
      try{const state=await rpc('get_board_match_state',{p_device_token:token,p_match_id:id});const latest=state.match||state;Object.assign(snapshot,latest);revision=Math.max(revision,Number(latest.revision||state.revision||0));}catch(_){ }
      const fin=await rpc('finalize_board_match',{p_device_token:token,p_match_id:id,p_expected_revision:revision});
      showMatchSummary(snapshot,fin);
    }catch(e){status(e.message||'Wedstrijd afronden is niet gelukt.');}
    return;
  }
  const d=modal(`<h2>Resultaat bevestigen</h2><p>Beide spelers bevestigen de uitslag met hun PIN.</p><div class="field"><label>PIN ${esc(playerName(1))}</label><input id="pin1" type="password" inputmode="numeric" maxlength="4"></div><div class="field"><label>PIN ${esc(playerName(2))}</label><input id="pin2" type="password" inputmode="numeric" maxlength="4"></div><div class="actions"><button id="confirm">Beide bevestigen</button></div>`);
  d.querySelector('#confirm').onclick=async()=>{
    const button=d.querySelector('#confirm'),pin1=d.querySelector('#pin1').value,pin2=d.querySelector('#pin2').value;
    if(!/^\d{4}$/.test(pin1)||!/^\d{4}$/.test(pin2)){d.querySelector('h2').textContent='Vul voor beide spelers een PIN van 4 cijfers in.';return;}
    button.disabled=true;
    try{
      const result=await rpc('confirm_board_match_result_pair',{p_device_token:token,p_match_id:id,p_player1_pin:pin1,p_player2_pin:pin2});
      if(result?.success===false)throw Error(result.message||result.error||'De resultaatbevestiging is niet gelukt.');
      const state=result.match_state?.match||result.match_state||match;
      const finalResult=result.finalization||result;
      if(finalResult?.success===false)throw Error(finalResult.message||finalResult.error||'De uitslag kon niet definitief worden verwerkt.');
      const snapshot={...match,...state};
      d.remove();showMatchSummary(snapshot,finalResult);
    }catch(e){d.querySelector('h2').textContent=e.message||'Resultaat bevestigen is niet gelukt.';button.disabled=false;}
  };
}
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
function setup(){shell(`${top('Tablet registreren')}<section class="match-panel"><h2>Dit dartbord koppelen</h2><p>Voer de eenmalige activatiecode in die een beheerder in het beheerderspaneel heeft aangemaakt.</p><label>Activatiecode</label><input id="code" type="text" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="64" placeholder="16 tekens (0–9, A–F)" aria-label="Activatiecode"><label>Naam van dit toestel</label><input id="device" value="${TEST_BOARD_MODE?'Bal Enzo Testbord 3 (laptop)':'Bal Enzo Dartbord'}"><button id="activate" style="width:100%;padding:16px;margin-top:12px">Dartbord activeren</button><p class="status" id="setup-status"></p></section>`);$('#code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^0-9A-F]/g,'');});$('#activate').onclick=async()=>{try{const code=$('#code').value.trim().toUpperCase();if(!/^[0-9A-F]{16}$/.test(code))throw Error(`De activatiecode moet exact 16 tekens bevatten. Je hebt er ${code.length} ingevuld.`);const d=await rpc('activate_dartboard',{p_code:code,p_device_name:$('#device').value.trim()});if(!d.device_token)throw Error(d.message||'Activatie mislukt.');token=d.device_token;localStorage.setItem(TOKEN_KEY,token);await loadHome();}catch(e){$('#setup-status').textContent=e.message;}};}
async function boot(){
  // Any touch, click, typing or selection counts as active use. The polling
  // loop below only refreshes the idle home screen, never an active workflow.
  ['pointerdown','click','input','change','keydown'].forEach(type=>app.addEventListener(type,noteTabletInteraction,true));
  if(!window.supabase){app.innerHTML='<p class="loading">Supabase kon niet laden. Controleer de internetverbinding.</p>';return;}sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);token=localStorage.getItem(TOKEN_KEY);if(!token){setup();return;}try{const b=await rpc('get_board_status',{p_device_token:token});if(!b||!b.board_id)throw Error('Tabletregistratie niet geldig.');if(TEST_BOARD_MODE&&Number(b.board_number)!==3){localStorage.removeItem(TOKEN_KEY);token=null;setup();const n=$('#setup-status');if(n)n.textContent='Deze laptoptestpagina moet gekoppeld zijn aan Testbord 3. Maak in Beheer een registratiecode voor Testbord 3.';return;}board=b;await loadHome();refreshTimer=setInterval(async()=>{if(canRefreshTabletHome())await loadHome();},30000);}catch(e){const msg=String(e?.message||e);if(/Ongeldige tabletregistratie|Tablet niet geregistreerd of gedeactiveerd|Dartbord niet beschikbaar/i.test(msg)){localStorage.removeItem(TOKEN_KEY);token=null;setup();return;}shell(`${top('Dartbord verbinden')}<section class="match-panel"><h2>Verbinding tijdelijk niet beschikbaar</h2><p>De permanente tabletregistratie is bewaard. Je hoeft geen nieuwe activatiecode aan te vragen.</p><p class="status">${esc(msg)}</p><button id="retry">Opnieuw proberen</button></section>`);$('#retry').onclick=boot;}}
window.addEventListener('beforeunload',()=>clearInterval(refreshTimer));boot();
})();
