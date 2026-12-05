'use strict';

const deviceKey = 'balenzo-dartboard-v7';
const exitKey = 'balenzo-dartboard-exit-v7';
let device = localStorage.getItem(deviceKey);
sessionStorage.removeItem(exitKey);
const boardTitle = document.querySelector('#board-title');
const boardMessage = document.querySelector('#board-message');
const boardContent = document.querySelector('#board-content');
const exitButton = document.querySelector('#board-exit');
const tabletClient = window.supabase && createDartsClient({
  auth:{persistSession:false, autoRefreshToken:false, detectSessionInUrl:false, storageKey:'balenzo-tablet-play'}
});

let busy = false;
function boardAction(fn) {
  return async event => {
    event?.preventDefault();
    if (busy) return;
    busy = true;
    boardMessage.textContent = '';
    const form = event?.currentTarget?.tagName === 'FORM' ? event.currentTarget : null;
    const values = form ? Object.fromEntries(new FormData(form)) : event?.currentTarget?.dataset;
    const enabled = [...document.querySelectorAll('button,input,select,textarea')].filter(el => !el.disabled);
    enabled.forEach(el => el.disabled = true);
    try {
      await fn(values || {});
    } catch (error) {
      boardMessage.textContent = error.message;
    } finally {
      busy = false;
      enabled.forEach(el => el.disabled = false);
      form?.querySelectorAll('input[type=password]').forEach(el => el.value = '');
    }
  };
}

function boardBind(selector, fn) {
  boardContent.querySelectorAll(selector).forEach(el => {
    el.addEventListener(el.tagName === 'FORM' ? 'submit' : 'click', boardAction(fn));
  });
}

function boardRpc(name, args={}) {
  return dartsRpc(name, {p_device_token:device,...args}, tabletClient);
}

async function setupTablet() {
  if (!sb) throw Error('Verbinding met Supabase ontbreekt.');
  const {data:{session}} = await sb.auth.getSession();
  if (!session && device) {
    boardContent.innerHTML = `<form class="darts-card darts-form" data-recovery>
      <h2>Beheerder aanmelden voor herregistratie</h2>
      <label>E-mailadres<input type="email" name="email" autocomplete="username" required></label>
      <label>Wachtwoord<input type="password" name="password" autocomplete="current-password" required></label>
      <button class="auth-primary">Aanmelden</button></form><button data-retry>Registratie opnieuw controleren</button>`;
    boardBind('[data-recovery]',async v => {
      const {error} = await sb.auth.signInWithPassword({email:v.email,password:v.password});
      if (error) throw Error(error.message);
      await setupTablet();
    });
    boardBind('[data-retry]',initializeBoard);
    return;
  }
  if (!sb || !session || !await dartsRpc('is_darts_admin')) {
    if (device) {
      await sb.auth.signOut({scope:'local'});
      await setupTablet();
      throw Error('Alleen een beheerder kan deze tablet opnieuw registreren.');
    }
    boardContent.innerHTML = '<p>Log in met een beheerdersaccount om deze tablet te registreren.</p><a class="admin-link" href="index.html#profiel">Mijn profiel</a>';
    return;
  }
  boardContent.innerHTML = `<form class="darts-card darts-form">
    <h2>Tablet registreren</h2><label>Eenmalige activatiecode<input name="code" required maxlength="16" pattern="[0-9A-Fa-f]{16}" autocapitalize="characters" autocomplete="off"></label>
    <label>Naam van dit toestel<input name="name" maxlength="100" placeholder="iPad links"></label>
    <button class="auth-primary">Registreren</button></form><a class="admin-link" href="admin.html">Naar tabletbeheer</a>`;
  boardBind('form',async values => {
    const registration = await dartsRpc('v7_activate_dartboard',{p_code:values.code,p_device_name:values.name});
    device = registration.device_token;
    localStorage.setItem(deviceKey,device);
    // Keep the registered tablet's playing client independent of the administrator login.
    await sb.auth.signOut({scope:'local'});
    await loadBoard();
  });
}

async function loadBoard() {
  if (!device) return setupTablet();
  exitButton.hidden = false;
  const {board,matches,players} = await boardRpc('app_get_tablet_home');
  boardTitle.textContent = board.board_name;
  if (board.current_match) return loadMatch(board.current_match.match_id);
  boardContent.innerHTML = `<div class="darts-actions tablet-modes">
    <button data-mode="free">Vrij spelen</button><button data-mode="training">Training met statistieken</button>
    <button data-reload>Verversen</button></div><div data-mode-detail></div>
    <h2>Geplande wedstrijden</h2><label class="darts-field">Competitie<select data-filter>
    ${options([['','Alle'],...Object.entries(competitionNames).filter(([key]) => key !== 'practice')])}</select></label>
    <label class="darts-field">Speler zoeken<input type="search" data-search></label><div data-board-matches></div>`;
  const filter = boardContent.querySelector('[data-filter]');
  const search = boardContent.querySelector('[data-search]');
  const list = boardContent.querySelector('[data-board-matches]');
  function paint() {
    const query = search.value.toLocaleLowerCase().trim();
    const available = matches.matches.filter(m => (!filter.value || filter.value === m.competition) &&
      (m.player1_name + ' ' + m.player2_name).toLocaleLowerCase().includes(query));
    list.innerHTML = available.map(m => `<button class="darts-card tablet-fixture" data-reserve="${esc(m.match_id)}">
      <small>${esc(m.competition_name)}${m.division_name ? ' · ' + esc(m.division_name) : ''}</small>
      <b>${esc(m.player1_name)} – ${esc(m.player2_name)}</b><small>${esc(m.starting_score)} · Best of ${esc(m.best_of)}</small></button>`).join('') || '<p>Geen wedstrijden beschikbaar.</p>';
    boardBind('[data-reserve]',async ({reserve}) => {
      await boardRpc('reserve_board_match',{p_match_id:reserve});
      await loadMatch(reserve);
    });
  }
  filter.onchange = paint;
  search.oninput = paint;
  paint();
  boardBind('[data-reload]',loadBoard);
  boardBind('[data-mode]',({mode}) => renderPractice(mode,players.players));
}

function renderPractice(mode, players) {
  const training = mode === 'training';
  const pool = players.filter(p => p.available && (!training || p.has_pin));
  const selectOptions = options([['',training ? 'Kies een speler' : 'Gast'],...pairs(pool,'player_id','display_name')]);
  const area = boardContent.querySelector('[data-mode-detail]');
  area.innerHTML = `<form class="darts-card darts-form" data-practice><h2>${training ? 'Training met statistieken' : 'Vrij spelen'}</h2>
    ${training && pool.length < 2 ? '<p>Er zijn twee beschikbare clubspelers met een PIN nodig.</p>' : ''}
    <div class="tablet-columns">${[1,2].map(n => `<div><label>Speler ${n}<select name="player${n}" ${training ? 'required' : ''}>${selectOptions}</select></label>
    ${training ? '' : `<label>Naam gast ${n}<input name="guest${n}" maxlength="80" placeholder="Gast ${n}"></label>`}</div>`).join('')}</div>
    <div class="tablet-columns"><label>Startscore<select name="score"><option>501</option><option>301</option><option>701</option></select></label>
    <label>Best of<select name="bestof">${options([1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31].map(n => [n,n]))}</select></label>
    <label>Wie begint?<select name="side"><option value="1">Speler 1</option><option value="2">Speler 2</option></select></label>
    <label><input name="double" type="checkbox" checked> Double out</label></div>
    <button class="auth-primary" ${training && pool.length < 2 ? 'disabled' : ''}>Start wedstrijd</button></form>`;
  area.querySelector('[name=bestof]').value = '5';
  boardBind('[data-practice]',async v => {
    if (v.player1 && v.player1 === v.player2) throw Error('Kies twee verschillende spelers.');
    const {match_id} = await boardRpc('create_practice_match',{
      p_player1_id:v.player1 || null,p_player2_id:v.player2 || null,p_guest1_name:v.guest1 || '',
      p_guest2_name:v.guest2 || '',p_starting_score:Number(v.score),p_best_of:Number(v.bestof),
      p_double_out:!!v.double,p_starting_side:Number(v.side),p_count_statistics:training
    });
    await loadMatch(match_id);
  });
}

async function loadMatch(id) {
  const match = await boardRpc('get_board_match_state',{p_match_id:id});
  const args = {p_match_id:id,p_expected_revision:match.revision};
  const start = match.status === 'awaiting_start_confirmation';
  const result = match.status === 'awaiting_result_confirmation';
  const playing = match.status === 'in_progress';
  const paused = match.status === 'paused';
  const confirmation = result ? await boardRpc('get_match_result_confirmation',{p_match_id:id}) : null;
  boardContent.innerHTML = `<p class="tablet-meta">${esc(competitionNames[match.competition])} · ${esc(statusName(match.status))}
    · ${match.starting_score} · Best of ${match.best_of} · ${match.double_out ? 'Double out' : 'Single out'}${match.leg_number ? ' · Leg ' + match.leg_number : ''}</p>
    <div class="tablet-columns tablet-sides">${[1,2].map(side => `<section class="tablet-player ${playing && match.current_side === side ? 'current-turn' : ''}">
    <h2>${esc(match['player'+side+'_name'])}</h2><b>${match['player'+side+'_remaining']}</b>
    <span>${match['player'+side+'_legs']} legs${playing && match.current_side === side ? ' · Aan beurt' : ''}</span></section>`).join('')}</div>
    ${start || result ? confirmationPanel(match,confirmation) : ''}
    ${playing ? scoringPanel(match) : ''}
    <div class="darts-actions">
      ${playing || paused ? `<button data-pause>${paused ? 'Hervatten' : 'Pauzeren'}</button>` : ''}
      ${match.can_undo ? '<button data-undo>Laatste beurt wissen</button>' : ''}
      ${match.competition === 'practice' && (start || playing || paused || result) ? '<button data-abandon>Stop training of vrij spel</button>' : ''}
      ${start && match.competition !== 'practice' ? '<button data-release>Reservering vrijgeven</button>' : ''}
      ${confirmation?.ready_to_finalize ? '<button class="auth-primary" data-finalize>Uitslag opslaan</button>' : ''}
      ${!start && !result && !playing && !paused ? '<button class="auth-primary" data-home>Naar scorebordmenu</button>' : '<button data-refresh>Verversen</button>'}
    </div>
    ${match.winner_side ? `<p class="notice">Winnaar · ${esc(match['player'+match.winner_side+'_name'])}</p>` : ''}
    ${match.visits.length ? `<details><summary>Beurten huidige leg</summary>
      <ol>${match.visits.map(v => `<li>${esc(match['player'+v.player_side+'_name'])} · ${v.entered_score}${v.is_bust ? ' (bust)' : ''} · over ${v.remaining_after}</li>`).join('')}</ol></details>` : ''}`;

  async function mutate(rpc, extra={}, revision=true) {
    await boardRpc(rpc, revision ? {...args,...extra} : {p_match_id:id,...extra});
    await loadMatch(id);
  }
  boardBind('[data-confirm]',v => mutate(start ? 'confirm_match_start' : 'confirm_match_result',
    {p_player_side:Number(v.side),p_pin:v.pin}));
  boardBind('[data-dispute]',async v => {
    await boardRpc('dispute_board_match',{...args,p_player_side:Number(v.side),p_pin:v.pin,p_reason:v.reason});
    await loadBoard();
    boardMessage.textContent = 'Betwisting doorgestuurd naar het beheer.';
  });
  boardBind('[data-finalize]',async () => {
    await boardRpc('finalize_board_match',args);
    await loadBoard();
    boardMessage.textContent = 'Uitslag opgeslagen.';
  });
  boardBind('[data-start-side]',v => mutate('set_match_starting_side',{p_starting_side:Number(v.side)},false));
  boardBind('[data-release]',async () => {
    if (!confirm('Deze reservering vrijgeven?')) return;
    await boardRpc('release_board_match',{p_match_id:id});
    await loadBoard();
  });
  boardBind('[data-pause]',() => mutate('set_board_match_paused',{p_paused:playing}));
  boardBind('[data-undo]',() => mutate('undo_darts_score'));
  boardBind('[data-abandon]',async () => {
    if (!confirm('Stoppen zonder uitslag op te slaan?')) return;
    await boardRpc('v7_cancel_practice',args);
    await loadBoard();
  });
  boardBind('[data-home]',loadBoard);
  boardBind('[data-refresh]',() => loadMatch(id));
  if (playing) bindScoring(match,mutate);
}

function confirmationPanel(match, result) {
  const canChooseStarter = !result && !match.confirmations.some(c => c.type === 'start');
  return `<h2>${result ? 'Uitslag bevestigen' : 'Start bevestigen'}</h2>
    ${canChooseStarter ? `<form class="darts-card darts-form tablet-inline" data-start-side>
      <label>Wie begint?<select name="side">${options([match.starting_side,3-match.starting_side].map(i => [i,match['player'+i+'_name']]))}</select></label>
      <button>Startspeler instellen</button></form>` : ''}
    <div class="tablet-columns">${[1,2].map(side => {
      const confirmed = result ? result['player'+side+'_confirmed'] : match.confirmations.some(c => c.type === 'start' && c.player_side === side);
      const required = result ? result['player'+side+'_confirmation_required'] : !!match['player'+side+'_id'];
      const label = esc(match['player'+side+'_name']);
      return !required ? '' : confirmed ? `<p class="darts-card">${label} · Bevestigd</p>`
        : `<form class="darts-card darts-form" data-confirm><input type="hidden" name="side" value="${side}">
          <label>Persoonlijke PIN · ${label}<input type="password" inputmode="numeric" name="pin" maxlength="4" pattern="[0-9]{4}" required autocomplete="off"></label>
          <button>Bevestigen</button></form>`;
    }).join('')}</div>
    ${result ? `<details class="darts-card"><summary>Uitslag betwisten</summary><form class="darts-form" data-dispute>
      <label>Speler<select name="side">${options([1,2].map(i => [i,match['player'+i+'_name']]))}</select></label>
      <label>Persoonlijke PIN<input type="password" inputmode="numeric" name="pin" maxlength="4" pattern="[0-9]{4}" required autocomplete="off"></label>
      <label>Reden<input name="reason" required maxlength="500"></label><button>Betwisting indienen</button></form></details>` : ''}`;
}

function scoringPanel(match) {
  return `<form class="darts-card darts-form" data-score>
    <label>Geworpen score<input name="score" type="number" inputmode="numeric" min="0" max="180" required></label>
    <div class="tablet-numbers">${[0,26,41,45,60,81,85,100,121,140,180].map(n => `<button type="button" data-quick="${n}">${n}</button>`).join('')}</div>
    <div class="tablet-columns"><label>Aantal darts<select name="darts"><option selected>3</option><option>2</option><option>1</option></select></label>
    <label>Pogingen op finish<select name="attempts"><option>0</option><option>1</option><option>2</option><option>3</option></select></label>
    <label><input name="bust" type="checkbox"> Handmatige bust</label>
    <label><input name="checkout" type="checkbox"> Geldige checkout</label></div>
    <button class="auth-primary">Score opslaan</button></form>`;
}

function bindScoring(match,mutate) {
  const form = boardContent.querySelector('[data-score]');
  const score = form.elements.score;
  const checkout = form.elements.checkout;
  const bust = form.elements.bust;
  const remaining = match['player'+match.current_side+'_remaining'];
  function updateCheckout() {
    checkout.disabled = bust.checked || score.value === '' || Number(score.value) !== remaining;
    if (checkout.disabled) checkout.checked = false;
  }
  score.oninput = bust.onchange = updateCheckout;
  updateCheckout();
  boardContent.querySelectorAll('[data-quick]').forEach(button => button.onclick = () => {
    score.value = button.dataset.quick;
    updateCheckout();
  });
  let pending;
  boardBind('[data-score]',async v => {
    const signature = JSON.stringify(v);
    if (!pending || signature !== pending.signature) pending = {signature,id:crypto.randomUUID()};
    await mutate('submit_darts_score',{
      p_score:Number(v.score),p_darts_thrown:Number(v.darts),
      p_checkout_attempts:v.checkout ? Math.max(1,Number(v.attempts)) : Number(v.attempts),
      p_is_checkout:!!v.checkout,p_manual_bust:!!v.bust,p_request_id:pending.id
    });
  });
}

exitButton.onclick = boardAction(async () => {
  const admins = await boardRpc('get_tablet_admins');
  if (!admins.length) throw Error('Stel eerst een beheerders-PIN in via het beheerderspaneel.');
  boardContent.innerHTML = `<form class="darts-card darts-form" data-exit>
    <h2>Scorebord verlaten</h2><label>Beheerder<select name="admin">${options(pairs(admins,'admin_id','display_name'))}</select></label>
    <label>Beheerders-PIN<input type="password" inputmode="numeric" name="pin" required pattern="[0-9]{6}" maxlength="6" autocomplete="off"></label>
    <button class="auth-primary">Ontgrendelen</button></form><button data-back>Terug naar wedstrijd</button>`;
  boardBind('[data-back]',loadBoard);
  boardBind('[data-exit]',async v => {
    const {session_token} = await boardRpc('tablet_admin_login',{p_admin_id:v.admin,p_pin:v.pin});
    await boardRpc('tablet_admin_logout',{p_session_token:session_token});
    sessionStorage.setItem(exitKey,String(Date.now()+300000));
    location.replace('./index.html#profiel');
  });
});

async function initializeBoard() {
  try {
    await loadBoard();
  } catch (error) {
    boardMessage.textContent = error.message;
    if (device && /^(Tablet niet geregistreerd of gedeactiveerd|Ongeldige tabletregistratie)\.$/.test(error.message)) {
      try { await setupTablet(); return; } catch (recoveryError) { boardMessage.textContent = recoveryError.message; }
    }
    boardContent.innerHTML = '<button data-retry>Opnieuw proberen</button>';
    boardBind('[data-retry]',initializeBoard);
  }
}
initializeBoard();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(console.warn);
