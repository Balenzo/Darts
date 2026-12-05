'use strict';
const db=window.supabase?.createClient('https://yqrmubeihisuasgnvahn.supabase.co','sb_publishable_vxx5T3477wTrysXB2P7Srg_AAgsCASD');
const $=s=>document.querySelector(s), detail=$('#detail'),tiles=$('#tiles'),statusEl=$('#status');
let current='',generation=0,admin;
function el(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=String(text);return n;}
async function requireAdmin(){if(!db)throw Error('Supabase niet beschikbaar');const {data,error}=await db.auth.getUser();if(error||!data.user)throw Error('Log eerst in via Mijn profiel.');const r=await db.rpc('is_darts_admin');if(r.error||r.data!==true)throw Error('Alleen beheerders hebben toegang.');return data.user;}
async function rpc(name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw error;if(data?.success===false)throw Error(data.message||data.code||'Actie geweigerd');return data;}
async function read(table,cols='*',limit=200){const {data,error}=await db.from(table).select(cols).limit(limit);if(error)throw error;return data;}
function button(label,fn,parent=detail){const b=el('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){statusEl.textContent=e.message||String(e);}finally{b.disabled=false;}};parent.append(b);return b;}
function heading(t,p=detail){p.append(el('h3',t));}
function show(data,p=detail){const pre=el('pre',JSON.stringify(data,null,2));p.append(pre);}
function table(rows,fields,p=detail){if(!rows?.length){p.append(el('p','Geen gegevens.'));return;}const wrap=el('div');wrap.className='table-wrap';const t=el('table'),h=el('tr');fields.forEach(([k,l])=>h.append(el('th',l||k)));t.append(h);for(const r of rows){const tr=el('tr');fields.forEach(([k])=>tr.append(el('td',typeof r[k]==='object'&&r[k]!==null?JSON.stringify(r[k]):r[k]??'—')));t.append(tr);}wrap.append(t);p.append(wrap);}
function form(title,fields,submit,p=detail){const f=el('form');f.className='panel';f.append(el('h3',title));for(const [key,label,type='text',value='',opts] of fields){const l=el('label',label);let i;if(opts){i=el('select');for(const [v,t] of opts){const o=el('option',t);o.value=v;i.append(o);}}else{i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;}i.name=key;i.value=value??'';if(type==='password'){i.autocomplete='off';i.inputMode='numeric';i.pattern=key==='adminpin'?'[0-9]{6}':'[0-9]{4}';}l.append(i);f.append(l);}const b=el('button','Opslaan / uitvoeren');f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await requireAdmin();await submit(Object.fromEntries(new FormData(f)));statusEl.textContent='Actie uitgevoerd.';}catch(e){statusEl.textContent=e.message||String(e);}finally{f.querySelectorAll('input[type=password]').forEach(i=>i.value='');b.disabled=false;}};p.append(f);return f;}
const bool=v=>v==='true', yes=[['true','Ja'],['false','Nee']], num=v=>v===''?null:Number(v), nullable=v=>v||null;
const playerRows=async()=> (await rpc('admin_get_club_players')).players;
const playerOpts=rows=>rows.map(p=>[p.player_id,p.display_name]);
const select=(key,label,opts,value='')=>[key,label,'select',value||opts[0]?.[0]||'',opts];
async function action(name,args,warning){if(warning&&!confirm(warning))return;await rpc(name,args);await open(current);}
const modules=[['players','Clubspelers','Toevoegen, wijzigen en importeren'],['accounts','Accounts','Accountkoppelingen'],['pins','PIN-beheer','Spelers en beheerders'],['ladder','Dartsladder','Ranking en speelrondes'],['league','League','Divisies en seizoenen'],['challenges','Challenges','Uitdagingen bekijken'],['matches','Wedstrijden','Planning en correcties'],['disputes','Betwistingen','Geschillen en forfaits'],['tablets','Tablets','Dartborden en activatiecodes'],['settings','Instellingen','Competitieregels'],['history','Historiek','Afgesloten seizoenen'],['stats','Statistieken','Spelersprestaties'],['audit','Auditlog','Administratieve wijzigingen']];
async function open(key){const ticket=++generation;current=key;tiles.hidden=true;detail.hidden=false;detail.replaceChildren();button('‹ Beheerdersdashboard',home);detail.append(el('h2',modules.find(m=>m[0]===key)?.[1]||key));const p=el('section');detail.append(p);try{await requireAdmin();if(ticket!==generation)return;await handlers[key](p);}catch(e){p.append(el('p',e.message||String(e)));}window.scrollTo(0,0);}
function home(){generation++;current='';detail.hidden=true;detail.replaceChildren();tiles.hidden=false;}
const handlers={
players:async p=>{const rows=await playerRows();table(rows,[['display_name','Naam'],['active','Actief'],['ado_player_id','ADO'],['profile_id','Account']],p);button('ADO-spelers importeren',()=>action('admin_import_ado_players',{},'ADO-spelers importeren?'),p);form('Nieuwe speler',[['first','Voornaam'],['last','Achternaam']],v=>action('admin_save_club_player',{p_first_name:v.first,p_last_name:v.last}),p);if(rows.length){form('Speler wijzigen',[select('id','Speler',playerOpts(rows)),['first','Voornaam'],['last','Achternaam'],select('active','Actief',yes)],v=>action('admin_save_club_player',{p_player_id:v.id,p_first_name:v.first,p_last_name:v.last,p_active:bool(v.active)},'Speler wijzigen?'),p);
  renderPlayerDeletion(p,rows);
}},
accounts:async p=>{const rows=await playerRows(),accounts=(await rpc('admin_get_unlinked_accounts')).accounts;table(await read('profiles','display_name,first_name,last_name,role,ado_player_id'),[['display_name','Naam'],['role','Rol'],['ado_player_id','ADO']],p);table(accounts,[['display_name','Niet gekoppeld'],['profile_id','Account-ID']],p);if(rows.length&&accounts.length)form('Account koppelen',[select('player','Speler',playerOpts(rows)),select('account','Account',accounts.map(a=>[a.profile_id||a.id,a.display_name]))],v=>action('admin_link_player_account',{p_player_id:v.player,p_profile_id:v.account}),p);if(rows.length)form('Account ontkoppelen',[select('player','Speler',playerOpts(rows)),['reason','Reden']],v=>action('admin_unlink_player_account',{p_player_id:v.player,p_reason:v.reason},'Account ontkoppelen?'),p);},
pins:async p=>{p.append(el('p','PIN-codes zijn niet uitleesbaar. Je kunt ze opnieuw instellen.'));form('Eigen beheerders-PIN',[['adminpin','Nieuwe 6-cijferige PIN','password']],v=>action('set_admin_pin',{p_pin:v.adminpin},'Eigen PIN vervangen?'),p);const rows=await playerRows();if(rows.length)form('Spelers-PIN',[select('id','Speler',playerOpts(rows)),['pin','Nieuwe 4-cijferige PIN','password']],v=>action('set_player_pin',{p_player_id:v.id,p_pin:v.pin},'Spelers-PIN vervangen?'),p);},
ladder:p=>seasonModule(p,'ladder'),league:p=>seasonModule(p,'league'),
challenges:async p=>{table(await read('challenges'),[['id','ID'],['challenger_id','Uitdager'],['opponent_id','Tegenstander'],['status','Status'],['scheduled_at','Planning']],p);button('Wedstrijdbeheer openen',()=>open('matches'),p);},
matches:async p=>{let offset=0;const result=el('section');const filter=form('Wedstrijden zoeken',[select('competition','Competitie',[['','Alle'],['ladder','Ladder'],['league','League'],['challenge','Challenge'],['practice','Training']]),['search','Speler zoeken'],['status','Status (optioneel)']],async v=>{offset=0;await load(v);},p);p.append(result);async function load(v){const r=await rpc('admin_get_darts_matches',{p_competition:nullable(v.competition),p_search:nullable(v.search),p_status:nullable(v.status),p_limit:50,p_offset:offset});result.replaceChildren();for(const m of r.matches){const box=el('section');box.className='panel';box.append(el('h3',`${m.player1_name||'Speler 1'} – ${m.player2_name||'Speler 2'}`),el('p',`${m.status} · ${m.player1_legs??0}–${m.player2_legs??0}`));button('Beheren',()=>matchActions(box,m),box);result.append(box);}if(offset)button('Vorige pagina',async()=>{offset-=50;await load(v);},result);if(r.has_more)button('Volgende pagina',async()=>{offset+=50;await load(v);},result);}await load({});},
disputes:async p=>{const r=await rpc('admin_get_match_disputes');table(r.disputes,[['created_at','Ingediend'],['player_name','Speler'],['reason','Reden'],['status','Status'],['match_id','Wedstrijd']],p);button('Wedstrijdbeheer openen',()=>open('matches'),p);},
tablets:async p=>{
  p.append(el('p','Maak de code op je eigen toestel. Meld je daarna als beheerder aan op de iPad en registreer die via het scorebord.'));
  const [boards,devices]=await Promise.all([read('dartboards'),rpc('v7_list_board_devices')]);
  for(const board of boards.sort((a,b)=>a.board_number-b.board_number)){
    const card=el('section');card.className='panel';p.append(card);
    heading(board.name,card);
    const assigned=devices.filter(d=>d.board_id===board.id);
    table(assigned.map(d=>({...d,active:d.active?'Actief':'Ingetrokken'})),
      [['device_name','Toestel'],['active','Status'],['last_seen_at','Laatst gezien']],card);
    if(!board.active)continue;
    const output=el('p');output.setAttribute('role','status');
    async function pairing(replacement){
      await requireAdmin();
      const code=await rpc(replacement?'create_board_replacement_code':'create_board_pairing_code',{p_board_id:board.id});
      output.textContent='Eenmalige activatiecode · '+code;
    }
    button('Nieuwe activatiecode',()=>pairing(false),card);
    button('Vervangcode voor actieve wedstrijd',()=>pairing(true),card);
    for(const device of assigned.filter(d=>d.active)){
      button('Registratie intrekken · '+device.device_name,()=>action('revoke_board_device',
        {p_device_id:device.id},'Deze tabletregistratie intrekken?'),card);
    }
    card.append(output);
  }
  const link=el('a','Scorebordtablet openen');link.href='tablet.html';p.append(link);
},
settings:async p=>{const r=await rpc('admin_get_competition_settings');for(const c of r.competitions){form(c.competition,[['settings','Instellingen (JSON)','textarea',JSON.stringify(c.settings,null,2)],select('enabled','Ingeschakeld',yes,String(c.enabled??true))],v=>{const settings=JSON.parse(v.settings);if(c.competition==='ladder'&&'max_players' in settings)throw Error('De ladder heeft geen deelnemerslimiet.');return action('admin_update_competition_settings',{p_competition:c.competition,p_settings:settings,p_enabled:bool(v.enabled)},'Competitie-instellingen wijzigen?');},p);}},
history:async p=>{const r=await rpc('admin_get_darts_seasons');const rows=r.seasons.filter(s=>s.status==='finished');table(rows,[['name','Seizoen'],['competition','Competitie'],['start_date','Start'],['end_date','Einde']],p);for(const s of rows)button(s.name,async()=>show(await rpc('admin_get_season_management',{p_season_id:s.id}),p),p);},
stats:async p=>{const rows=await playerRows();if(rows.length)form('Spelerstatistieken',[select('id','Speler',playerOpts(rows)),select('competition','Competitie',[['','Alle'],['ladder','Ladder'],['league','League'],['challenge','Challenge'],['practice','Training']])],async v=>{const old=p.querySelector('pre');old?.remove();show(await rpc('get_player_darts_statistics',{p_player_id:v.id,p_competition:nullable(v.competition)}),p);},p);},
audit:async p=>{const {data,error}=await db.from('darts_admin_audit').select('created_at,action,reason,admin_id,match_id,player_id,details').order('created_at',{ascending:false}).limit(100);if(error)throw error;table(data,[['created_at','Datum'],['action','Actie'],['reason','Reden'],['admin_id','Beheerder'],['details','Details']],p);}
};
async function seasonModule(p,competition){const r=await rpc('admin_get_darts_seasons',{p_competition:competition}),players=await playerRows();form('Nieuw seizoen',[['name','Naam'],['start','Startdatum','date'],['end','Einddatum (optioneel)','date']],v=>action('admin_create_signup_season',{p_competition:competition,p_name:v.name,p_start_date:v.start,p_end_date:nullable(v.end)}),p);const area=el('section');for(const s of r.seasons)button(`${s.name} · ${s.status}`,async()=>{area.replaceChildren();await seasonDetail(area,s,players);},p);p.append(area);}
async function seasonDetail(p,s,players){const r=await rpc('admin_get_season_management',{p_season_id:s.id}),base={p_season_id:s.id};heading(s.name,p);const ladder=s.competition==='ladder',draft=s.status==='draft',active=s.status==='active';if((ladder&&(draft||active))||(!ladder&&draft))bulkEnroll(p,s,r,players);if(draft){form('Seizoen wijzigen',[['name','Naam','text',s.name],['start','Start','date',s.start_date],['end','Einde','date',s.end_date]],v=>action('admin_update_darts_season',{...base,p_name:v.name,p_start_date:v.start,p_end_date:nullable(v.end),p_settings:{}}),p);button('Seizoen activeren',()=>action('admin_activate_darts_season',base,'Seizoen activeren?'),p);}if(ladder){const entries=r.ladder_entries;if(draft||active)renderLadderRemoval(p,s,entries,players);table(entries,[['position','Positie'],['display_name','Speler'],['active','Actief'],['skip_next_round','Overslaan'],['unavailable_until','Afwezig tot']],p);if(draft||active){if(players.length)form('Inschrijving wijzigen',[select('id','Speler',playerOpts(players)),select('active','Ingeschreven',yes)],v=>action('admin_save_ladder_entry',{...base,p_player_id:v.id,p_active:bool(v.active)}),p);const opts=entries.filter(e=>e.active).map(e=>[e.player_id,e.display_name]);if(opts.length){form('Ranking verplaatsen',[select('id','Speler',opts),['position','Nieuwe positie','number'],['reason','Reden']],v=>action('admin_move_ladder_player',{...base,p_player_id:v.id,p_new_position:num(v.position),p_reason:v.reason}),p);form('Beschikbaarheid',[select('id','Speler',opts),select('skip','Volgende ronde overslaan',yes,'false'),['until','Afwezig tot','date']],v=>action('admin_set_ladder_availability',{...base,p_player_id:v.id,p_skip_next_round:bool(v.skip),p_unavailable_until:nullable(v.until)}),p);if(draft){const list=el('ol');const order=entries.map(e=>({...e}));function draw(){list.replaceChildren();order.forEach((e,i)=>{const li=el('li',e.display_name+(e.active?' ':' (inactief) '));button('↑',()=>{if(i){[order[i-1],order[i]]=[order[i],order[i-1]];draw();}},li);button('↓',()=>{if(i<order.length-1){[order[i+1],order[i]]=[order[i],order[i+1]];draw();}},li);list.append(li);});}heading('Initiële ranking',p);p.append(list);draw();button('Ranking opslaan',()=>action('admin_set_initial_ladder_ranking',{...base,p_player_ids:order.map(e=>e.player_id)}),p);}}}if(active){form('Nieuwe ronde',[['start','Startdatum','date']],v=>action('admin_generate_ladder_round',{...base,p_start_date:v.start},'Nieuwe ronde genereren?'),p);button('Seizoen afsluiten',()=>action('admin_finish_ladder_season',base,'Seizoen definitief afsluiten?'),p);}}else{table(r.league_divisions,[['division_number','Divisie'],['name','Naam'],['max_players','Capaciteit']],p);table(r.league_entries,[['display_name','Speler'],['division_id','Divisie-ID'],['active','Actief']],p);for(const d of r.league_divisions)button(`Klassement ${d.name}`,async()=>show(await rpc('get_league_standings',{p_division_id:d.id}),p),p);if(draft){form('Divisie instellen',[['number','Divisienummer','number'],['name','Naam'],['max','Capaciteit','number','8']],v=>action('admin_save_league_division',{...base,p_division_number:num(v.number),p_name:v.name,p_max_players:num(v.max)}),p);if(players.length&&r.league_divisions.length)form('Speler indelen',[select('id','Speler',playerOpts(players)),select('division','Divisie',r.league_divisions.map(d=>[d.id,d.name])),select('active','Actief',yes),['seed','Startpositie (optioneel)','number']],v=>action('admin_save_league_entry',{...base,p_player_id:v.id,p_division_id:v.division,p_active:bool(v.active),p_seed_position:num(v.seed)}),p);}if(active){button('Wedstrijdschema genereren',()=>action('admin_generate_league_schedule',base,'Schema genereren?'),p);form('Seizoen afsluiten',[['name','Naam volgend seizoen'],['start','Start volgend seizoen','date']],v=>action('admin_finish_league_season',{...base,p_new_season_name:v.name,p_new_start_date:nullable(v.start)},'Seizoen afsluiten en nieuw concept maken?'),p);}}}
function matchActions(p,m){if(p.querySelector('.match-actions'))return;const a=el('section');a.className='match-actions';p.append(a);const base={p_match_id:m.match_id||m.id};form('Planning',[select('action','Actie',[['postpone','Uitstellen'],['cancel','Annuleren']]),['reason','Reden'],['deadline','Nieuwe deadline','datetime-local']],v=>action('admin_change_match_schedule',{...base,p_action:v.action,p_reason:v.reason,p_new_deadline:v.deadline?new Date(v.deadline).toISOString():null},'Planning wijzigen?'),a);form('Uitslag corrigeren',[['one','Legs speler 1','number',m.player1_legs],['two','Legs speler 2','number',m.player2_legs],['reason','Reden']],v=>action('admin_correct_darts_result',{...base,p_player1_legs:num(v.one),p_player2_legs:num(v.two),p_reason:v.reason,p_expected_revision:m.revision},'Uitslag corrigeren?'),a);form('Forfait of betwisting',[select('action','Actie',[['forfeit','Forfait'],['approve_dispute','Betwisting goedkeuren']]),select('winner','Winnaar',[['1','Speler 1'],['2','Speler 2']]),['reason','Reden']],v=>action('admin_finalize_darts_match',{...base,p_action:v.action,p_winner_side:num(v.winner),p_reason:v.reason,p_expected_revision:m.revision},'Resultaat administratief verwerken?'),a);form('Wedstrijd resetten',[['reason','Reden']],v=>action('admin_reset_darts_match',{...base,p_reason:v.reason},'Wedstrijd resetten?'),a);button('Correctiehistoriek',async()=>show(await rpc('admin_get_match_corrections',base),a),a);}
(async()=>{try{admin=await requireAdmin();statusEl.textContent='Ingelogd als beheerder · V6.2';for(const [key,name,desc] of modules){const b=button('',()=>open(key),tiles);b.append(el('strong',name),el('span',desc));}$('#dashboard').hidden=false;home();db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){generation++;$('#dashboard').hidden=true;detail.replaceChildren();statusEl.textContent='Je bent uitgelogd.';}});}catch(e){statusEl.textContent=e.message;}})();

function bulkEnroll(parent, season, management, players) {
  const league = season.competition === 'league';
  const entries = league ? management.league_entries : management.ladder_entries;
  const enrolled = new Set(entries.filter(entry => entry.active).map(entry => entry.player_id));
  const candidates = players.filter(player => player.active && !enrolled.has(player.player_id));
  const formEl = el('form');
  formEl.className = 'panel enroll-panel';
  heading('Spelers toevoegen', formEl);
  const division = el('select');
  const list = el('div');
  list.className = 'enroll-list';
  const selected = new Set();
  const status = el('p');
  status.setAttribute('role','status');

  if (league) {
    for (const row of management.league_divisions) {
      const occupied = entries.filter(entry => entry.active && entry.division_id === row.id).length;
      const option = el('option',row.name + ' · ' + occupied + '/' + row.max_players);
      option.value = row.id;
      division.append(option);
    }
    const label = el('label','Reeks');
    label.append(division);
    formEl.append(label);
  }

  if (!candidates.length || (league && !division.options.length)) {
    formEl.append(el('p',league && !division.options.length ? 'Maak eerst een reeks aan.' : 'Alle actieve clubspelers zijn ingeschreven.'));
    parent.append(formEl);
    return;
  }
  const filter = el('input');
  filter.type = 'search';
  filter.placeholder = 'Zoek op naam';
  filter.setAttribute('aria-label','Zoek een clubspeler');
  const save = el('button');
  const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const searchable = candidates.map(player => ({...player,searchName:normalize(player.display_name)}));
  const visiblePlayers = () => searchable.filter(player => player.searchName.includes(normalize(filter.value)));
  function refreshStatus() {
    const row = management.league_divisions.find(row => row.id === division.value);
    const available = row ? row.max_players - entries.filter(entry => entry.active && entry.division_id === row.id).length : Infinity;
    save.textContent = selected.size === 1 ? '1 speler toevoegen' : selected.size + ' spelers toevoegen';
    save.disabled = !selected.size || selected.size > available || selected.size > 500;
    status.textContent = league ? available + ' vrije plaatsen · ' + selected.size + ' geselecteerd' : selected.size + ' geselecteerd';
  }
  function paint() {
    const visible = visiblePlayers();
    list.replaceChildren();
    for (const player of visible) {
      const row = el('label');
      const box = el('input');
      box.type = 'checkbox';
      box.checked = selected.has(player.player_id);
      box.onchange = () => {
        if (box.checked) selected.add(player.player_id);
        else selected.delete(player.player_id);
        refreshStatus();
      };
      row.append(box,el('span',player.display_name));
      list.append(row);
    }
    if (!visible.length) list.append(el('p','Geen spelers gevonden.'));
    refreshStatus();
  }
  filter.oninput = paint;
  division.onchange = refreshStatus;
  formEl.append(filter,list,status,save);
  formEl.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    const locked = [...formEl.querySelectorAll('input,button,select')];
    locked.forEach(control => control.disabled = true);
    try {
      const result = await rpc('admin_batch_enroll_players',{
        p_season_id:season.id,p_player_ids:[...selected],p_division_id:league ? division.value : null
      });
      statusEl.textContent = result.added + ' toegevoegd.' + (result.skipped ? ' ' + result.skipped + ' al ingeschreven.' : '');
      parent.replaceChildren();
      try {
        await seasonDetail(parent,season,await playerRows());
      } catch (error) {
        parent.append(el('p','Inschrijvingen bewaard. Open het seizoen opnieuw om de lijst te laden.'));
      }
    } catch (error) {
      locked.forEach(control => control.disabled = false);
      refreshStatus();
      status.textContent = error.message.includes('admin_batch_enroll_players')
        ? 'Voer eerst v7.1-inschrijvingen.sql uit in Supabase.' : error.message;
    }
  };
  parent.append(formEl);
  paint();
}


function renderPlayerDeletion(parent, players) {
  const panel = el('details');
  panel.className = 'panel';
  panel.append(el('summary','Speler definitief verwijderen'));
  panel.append(el('p','De speler verdwijnt uit de clubspelerslijst. Zijn naam in wedstrijden wordt vervangen door “Verwijderde speler”. Onvoltooide wedstrijden worden geannuleerd. Gespeelde uitslagen en het loginaccount blijven bewaard.'));
  const label = el('label','Clubspeler');
  const picker = el('select');
  const placeholder = el('option','Kies een speler');
  placeholder.value = '';
  picker.append(placeholder);
  for (const player of players) {
    const option = el('option',player.display_name);
    option.value = player.player_id;
    picker.append(option);
  }
  label.append(picker);
  panel.append(label);
  const remove = button('Definitief verwijderen',async () => {
    const player = players.find(row => row.player_id === picker.value);
    if (!player || !confirm(player.display_name + ' definitief verwijderen uit de clubspelerslijst? Onvoltooide wedstrijden worden geannuleerd. Gespeelde uitslagen blijven bewaard als “Verwijderde speler”.')) return;
    picker.disabled = true;
    try {
      await rpc('admin_delete_club_player',{p_player_id:player.player_id});
    } catch (error) {
      if (error.code === 'PGRST202') throw Error('Voer eerst v7.6-speler-met-historiek-verwijderen.sql uit in Supabase.');
      throw error;
    } finally {
      picker.disabled = false;
    }
    await open('players');
    statusEl.textContent = player.display_name + ' is definitief verwijderd.';
  },panel);
  remove.disabled = true;
  picker.onchange = () => { remove.disabled = !picker.value; };
  parent.append(panel);
}

function renderLadderRemoval(parent, season, entries, players) {
  const panel = el('details');
  panel.className = 'panel';
  panel.append(el('summary','Inschrijving of seizoen verwijderen'));
  const seasonArgs = {p_season_id:season.id};
  if (entries.length) {
    panel.append(el('p','Verwijder een inschrijving die nog niet in een ronde of wedstrijd staat.'));
    const label = el('label','Speler');
    const picker = el('select');
    for (const entry of entries) {
      const option = el('option',entry.display_name);
      option.value = entry.player_id;
      picker.append(option);
    }
    label.append(picker);
    panel.append(label);
    button('Ladderinschrijving verwijderen',async () => {
      const player = entries.find(entry=>entry.player_id === picker.value);
      if (!confirm(player.display_name + ' uit ' + season.name + ' verwijderen?')) return;
      await rpc('admin_remove_ladder_setup',{...seasonArgs,p_player_id:player.player_id});
      parent.replaceChildren();
      await seasonDetail(parent,season,players);
      statusEl.textContent = 'Ladderinschrijving verwijderd.';
    },panel);
  }
  panel.append(el('p','Een ladderseizoen wissen verwijdert ook zijn inschrijvingen en startranking. Dit kan zolang er geen rondes of wedstrijden zijn.'));
  button('Ladderseizoen definitief verwijderen',async () => {
    if (!confirm('Ladderseizoen “' + season.name + '” en alle inschrijvingen definitief verwijderen?')) return;
    await rpc('admin_remove_ladder_setup',{...seasonArgs,p_player_id:null});
    await open('ladder');
    statusEl.textContent = 'Ladderseizoen verwijderd.';
  },panel);
  parent.append(panel);
}
