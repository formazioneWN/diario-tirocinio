{
const C = window.APP_CONFIG || {};
const DEMO = !C.CLIENT_ID || C.CLIENT_ID.includes('INSERISCI');
const DOMAIN = (C.ALLOWED_DOMAIN || '').toLowerCase().trim();
const ALERT = C.ALERT_MOODS || ['cosi', 'triste', 'arrabbiato'];
const SCOPES = 'openid email profile https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/calendar.events';
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const TAG = 'diario-tirocinio';
const MARK = '#dati-app ';
const KEY = 'diarioTirocinio.v1';

const MOODS = [
  { k: 'ottimo', l: 'Ottimo', c: '#80d7a2', cal: '10' },
  { k: 'bene', l: 'Bene', c: '#9ccbe0', cal: '7' },
  { k: 'cosi', l: 'Così così', c: '#ffc46b', cal: '5' },
  { k: 'triste', l: 'Triste', c: '#7f9db3', cal: '8' },
  { k: 'arrabbiato', l: 'Arrabbiato', c: '#e8674f', cal: '11' }
];
const MOOD = Object.fromEntries(MOODS.map(m => [m.k, m]));

// ---------- utilities ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const longDate = s => parseDay(s).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmtH = m => { const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
const okEmail = e => /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(e);
const TODAY = ymd(new Date());

let S = {};
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
S.days = S.days || {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

let cur = TODAY;
let month = TODAY.slice(0, 7);
const day = k => (S.days[k] = S.days[k] || { mood: '', notes: '', acts: [] });

function toast(msg, ms = 3200) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hide');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hide'), ms);
}
function dialog(title, bodyHtml) {
  $('dlgT').textContent = title; $('dlgB').innerHTML = bodyHtml;
  const d = $('dlg'); if (d.showModal) d.showModal(); else toast(title);
}

// ---------- faces ----------
function face(k) {
  const m = MOOD[k]; if (!m) return '';
  const ink = '#0c1c27';
  const eyes = k === 'ottimo'
    ? `<path d="M17 27q5-7 10 0M37 27q5-7 10 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<circle cx="23" cy="27" r="3.6" fill="${ink}"/><circle cx="41" cy="27" r="3.6" fill="${ink}"/>`;
  const mouth = {
    ottimo: `<path d="M18 37q14 17 28 0z" fill="${ink}"/><path d="M24 42q8 5 16 0" fill="#ff8a8a"/>`,
    bene: `<path d="M20 38q12 11 24 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    cosi: `<path d="M22 42h20" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`,
    triste: `<path d="M20 47q12-11 24 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M44 32q3 6 0 8q-3-2 0-8z" fill="#bfe3ff"/>`,
    arrabbiato: `<path d="M15 18l12 5M49 18l-12 5" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/><path d="M22 47q10-8 20 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
  }[k];
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="33" r="28" fill="${m.c}"/><path d="M12 24a22 22 0 0 1 30-15" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>${eyes}${mouth}</svg>`;
}

// ---------- auth ----------
// Indirizzo a cui Google rimanda dopo l'accesso. Deve essere identico, carattere per carattere,
// a quello in "URI di reindirizzamento autorizzati" su Google Cloud Console.
// Si usa sempre la forma della cartella con la barra finale (…/diario-tirocinio/),
// anche se l'app è stata aperta come …/diario-tirocinio, …/index.html o con ?parametri.
const redirectUri = () => {
  if (C.REDIRECT_URI) return C.REDIRECT_URI;
  let p = location.pathname.replace(/index\.html$/i, '');
  if (!p.endsWith('/')) p += '/';
  return location.origin + p;
};
function login() {
  const st = Math.random().toString(36).slice(2) + Date.now().toString(36);
  S.oauthState = st; save();
  const p = new URLSearchParams({ client_id: C.CLIENT_ID, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPES, include_granted_scopes: 'true', state: st });
  if (DOMAIN) p.set('hd', DOMAIN);
  if (S.user && S.user.email) p.set('login_hint', S.user.email);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p;
}
function reauth(pending) {
  S.pending = pending || null; save();
  toast('Sessione scaduta, accesso in corso…');
  setTimeout(login, 600);
}
async function handleRedirect() {
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  if (h.get('error')) { showLogin(h.get('error') === 'access_denied' ? 'Accesso annullato o permessi non concessi.' : 'Errore di accesso: ' + h.get('error')); return; }
  if (location.pathname !== new URL(redirectUri()).pathname) history.replaceState(null, '', new URL(redirectUri()).pathname);
  if (!h.get('state') || h.get('state') !== S.oauthState) { showLogin('Risposta di accesso non valida, riprova.'); return; }
  S.token = h.get('access_token');
  S.exp = Date.now() + Number(h.get('expires_in') || 3600) * 1000;
  delete S.oauthState;
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + S.token } });
    const u = await r.json();
    const email = String(u.email || '').toLowerCase();
    if (DOMAIN && !email.endsWith('@' + DOMAIN)) {
      revoke(); S.user = null; S.token = null; save();
      showLogin(`L'account ${email} non è un account aziendale (@${DOMAIN}). Accedi con l'account della cooperativa.`);
      return;
    }
    if (S.demo || (S.user && S.user.email === 'tirocinante@' + (DOMAIN || 'esempio.it'))) { S.days = {}; delete S.demo; } // via i dati della modalità prova
    S.user = { email, name: u.name || email }; save();
    showApp();
    const p = S.pending; S.pending = null; save();
    if (p) { cur = p.day || cur; renderDay(); if (p.save) saveDay(); else if (p.tab) showTab(p.tab); }
  } catch (e) { showLogin('Impossibile leggere il profilo Google. Controlla la connessione e riprova.'); }
}
function revoke() { if (S.token && !DEMO) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(S.token), { method: 'POST' }).catch(() => {}); }
const tokenOk = () => DEMO || (S.token && Date.now() < S.exp - 60000);

async function api(url, opt = {}, pending) {
  if (!tokenOk()) { reauth(pending); throw new Error('reauth'); }
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + S.token, 'Content-Type': 'application/json' } });
  if (r.status === 401) { S.token = null; reauth(pending); throw new Error('reauth'); }
  if (!r.ok) throw apiError(r.status, await r.text(), url);
  return r.status === 204 ? null : r.json();
}

// Traduce gli errori di Google in messaggi comprensibili per chi usa l'app.
function apiError(status, text, url) {
  let j = {}; try { j = JSON.parse(text).error || {}; } catch (e) {}
  const msg = j.message || text.slice(0, 160);
  const details = JSON.stringify(j.details || []) + ' ' + msg;
  const service = /gmail/i.test(url) ? 'Gmail' : 'Google Calendar';
  const apiId = service === 'Gmail' ? 'gmail.googleapis.com' : 'calendar-json.googleapis.com';
  let err;
  if (/SERVICE_DISABLED|has not been used in project|is disabled/i.test(details)) {
    const proj = (details.match(/project[ =:"]*(\d{6,})/i) || [])[1] || '';
    err = new Error(`La ${service} API non è attiva nel progetto Google Cloud${proj ? ' n. ' + proj : ''}. Va abilitata da chi gestisce il progetto (API e servizi → Libreria → ${service} API → Abilita). Dopo l'abilitazione possono servire alcuni minuti.`);
    err.link = `https://console.cloud.google.com/apis/library/${apiId}${proj ? '?project=' + proj : ''}`;
  } else if (status === 403 && /insufficient|scope|ACCESS_TOKEN_SCOPE/i.test(details)) {
    err = new Error(`Non hai concesso all'app il permesso per ${service}. Vai in Profilo → Esci, poi accedi di nuovo e consenti tutti i permessi richiesti.`);
  } else if (status === 403 && /admin|policy|domain/i.test(details)) {
    err = new Error(`L'amministratore di Google Workspace non consente all'app di usare ${service}. Va autorizzata nella Console di amministrazione (Sicurezza → Controlli API).`);
  } else if (status === 429 || status >= 500) {
    err = new Error(`${service} non risponde in questo momento (errore ${status}). Riprova tra poco.`);
  } else {
    err = new Error(`Errore ${status} da ${service}: ${msg}`);
  }
  err.status = status;
  return err;
}

// ---------- calendar sync ----------
function describe(k, d) {
  const lines = [`Stato di benessere: ${MOOD[d.mood] ? MOOD[d.mood].l : '-'}`];
  if (d.notes) lines.push('', 'Note: ' + d.notes);
  if (d.acts.length) {
    lines.push('', 'Attività svolte:');
    d.acts.forEach(a => lines.push(`• ${a.from}–${a.to}  ${a.text}`));
    lines.push(`Totale: ${fmtH(total(d))}`);
  }
  const data = { mood: d.mood, notes: d.notes, acts: d.acts, alertFor: d.alertFor || '' };
  return lines.join('\n') + '\n\n' + MARK + JSON.stringify(data);
}
function eventBody(k, d) {
  return {
    summary: `Tirocinio · ${MOOD[d.mood].l}${d.acts.length ? ' · ' + fmtH(total(d)) : ''}`,
    description: describe(k, d),
    start: { date: k }, end: { date: addDays(k, 1) },
    colorId: MOOD[d.mood].cal, transparency: 'transparent',
    reminders: { useDefault: false, overrides: [] },
    extendedProperties: { private: { app: TAG, day: k, mood: d.mood } }
  };
}
async function upsertEvent(k, d) {
  const pend = { day: k, save: true };
  const body = JSON.stringify(eventBody(k, d));
  if (!d.eventId) {
    const q = new URLSearchParams({ privateExtendedProperty: 'app=' + TAG });
    q.append('privateExtendedProperty', 'day=' + k);
    const found = await api(CAL + '?' + q, {}, pend);
    if (found.items && found.items[0]) d.eventId = found.items[0].id;
  }
  if (d.eventId) {
    try { await api(`${CAL}/${encodeURIComponent(d.eventId)}`, { method: 'PATCH', body }, pend); return; }
    catch (e) { if (!/^(404|410)/.test(e.message)) throw e; d.eventId = null; }
  }
  const ev = await api(CAL, { method: 'POST', body }, pend);
  d.eventId = ev.id;
}
async function loadMonth() {
  if (DEMO || !tokenOk()) return;
  const [y, m] = month.split('-').map(Number);
  const q = new URLSearchParams({ privateExtendedProperty: 'app=' + TAG, singleEvents: 'true', maxResults: '100',
    timeMin: new Date(y, m - 1, 1).toISOString(), timeMax: new Date(y, m, 1).toISOString() });
  try {
    const res = await api(CAL + '?' + q);
    (res.items || []).forEach(ev => {
      const p = ev.extendedProperties && ev.extendedProperties.private; if (!p || !p.day) return;
      const local = S.days[p.day];
      if (local && local.dirty) return;
      let data = {};
      const i = (ev.description || '').lastIndexOf(MARK);
      if (i >= 0) { try { data = JSON.parse(ev.description.slice(i + MARK.length)); } catch (e) {} }
      S.days[p.day] = { mood: data.mood || p.mood || '', notes: data.notes || '', acts: Array.isArray(data.acts) ? data.acts : [], alertFor: data.alertFor || '', eventId: ev.id, savedAt: Date.parse(ev.updated) || 0 };
    });
    save(); renderCal(); if (cur.startsWith(month)) renderDay();
  } catch (e) { if (e.message !== 'reauth') toast('Calendario non aggiornato: ' + e.message); }
}

// ---------- alert mail ----------
function b64(str) { return btoa(unescape(encodeURIComponent(str))); }
function alertText(k, d) {
  const name = S.user.name;
  const subject = `[Diario tirocinio] Segnalazione benessere – ${name} – ${longDate(k)}`;
  const body = [
    'Ciao,',
    '',
    `ti scrivo tramite il Diario di tirocinio${C.ORG_NAME ? ' (' + C.ORG_NAME + ')' : ''}.`,
    `Per la giornata di ${longDate(k)} ho indicato come stato di benessere: ${MOOD[d.mood].l.toUpperCase()}.`,
    '',
    'Note:',
    d.notes || '(nessuna nota)',
    '',
    d.acts.length ? 'Attività della giornata:\n' + d.acts.map(a => `- ${a.from}–${a.to} ${a.text}`).join('\n') : 'Nessuna attività registrata.',
    '',
    name,
    S.user.email
  ].join('\n');
  return { subject, body };
}
async function sendAlert(k, d) {
  const { subject, body } = alertText(k, d);
  const raw = [`To: ${S.tutor}`, `Subject: =?UTF-8?B?${b64(subject)}?=`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(body)].join('\r\n');
  const enc = b64(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await api('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', body: JSON.stringify({ raw: enc }) }, { day: k, save: true });
}
const needsAlert = d => ALERT.includes(d.mood) && d.alertFor !== d.mood;

// ---------- day view ----------
const total = d => d.acts.reduce((s, a) => s + Math.max(0, mins(a.to) - mins(a.from)), 0);
function renderDay() {
  const d = day(cur);
  $('dayLbl').textContent = cur === TODAY ? 'Oggi' : longDate(cur).replace(/ \d{4}$/, '');
  $('nextDay').disabled = cur >= TODAY;
  $('moods').innerHTML = MOODS.map(m => `<button class="mood" type="button" data-k="${m.k}" style="--mc:${m.c}" aria-pressed="${d.mood === m.k}">${face(m.k)}<span>${m.l}</span></button>`).join('');
  $('notes').value = d.notes || '';
  const an = $('alertNote');
  if (ALERT.includes(d.mood)) {
    an.classList.remove('hide');
    an.innerHTML = d.alertFor === d.mood
      ? `La tua tutor <b>${esc(S.tutor)}</b> ha già ricevuto la segnalazione per questa giornata.`
      : `Quando salvi, la tua tutor <b>${esc(S.tutor)}</b> riceverà una mail di segnalazione con le tue note. Scrivi pure cosa è successo.`;
  } else an.classList.add('hide');
  $('acts').innerHTML = d.acts.slice().sort((a, b) => a.from.localeCompare(b.from)).map(a =>
    `<li><time>${esc(a.from)}–${esc(a.to)}</time><span>${esc(a.text)}</span><button class="x" type="button" data-id="${esc(a.id)}" aria-label="Elimina attività">×</button></li>`).join('');
  $('noActs').classList.toggle('hide', d.acts.length > 0);
  $('totRow').classList.toggle('hide', !d.acts.length);
  $('tot').textContent = fmtH(total(d));
  $('syncLbl').textContent = d.dirty ? 'Modifiche non ancora salvate' : d.savedAt ? `Salvato ${DEMO ? 'sul telefono' : 'nel calendario'} il ${new Date(d.savedAt).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : '';
}
function touch() { day(cur).dirty = true; save(); $('syncLbl').textContent = 'Modifiche non ancora salvate'; }

async function saveDay() {
  const d = day(cur);
  if (!d.mood) { toast('Scegli prima una faccina per la giornata'); return; }
  if (!S.tutor) { showTab('me'); toast("Inserisci l'email della tutor"); return; }
  const btn = $('saveDay'); btn.disabled = true; btn.textContent = 'Salvataggio…';
  const alertNow = needsAlert(d);
  const k = cur;
  try {
    if (DEMO) {
      if (alertNow) {
        const { subject, body } = alertText(k, d);
        dialog('Segnalazione (modalità prova)', `<p class="muted">Con l'account configurato questa mail partirebbe verso <b>${esc(S.tutor)}</b>:</p><pre>Oggetto: ${esc(subject)}\n\n${esc(body)}</pre>`);
        d.alertFor = d.mood;
      }
      d.dirty = false; d.savedAt = Date.now(); save();
      if (!alertNow) toast('Giornata salvata sul telefono.');
      return;
    }
    // 1) prima il calendario: la giornata resta salvata anche se la mail non parte
    let calErr = null, mailErr = null;
    try { await upsertEvent(k, d); d.dirty = false; d.savedAt = Date.now(); save(); }
    catch (e) { if (e.message === 'reauth') return; calErr = e; }
    // 2) poi la segnalazione alla tutor, solo se serve
    if (alertNow) {
      try {
        await sendAlert(k, d); d.alertFor = d.mood; save();
        if (!calErr) { try { await upsertEvent(k, d); } catch (e) { /* già salvata, non blocca */ } }
      } catch (e) { if (e.message === 'reauth') return; mailErr = e; }
    }
    if (!calErr && !mailErr) { toast(alertNow ? 'Giornata salvata. Segnalazione inviata alla tutor.' : 'Giornata salvata nel calendario.'); return; }
    const parts = [];
    parts.push(calErr ? '<p><b>Calendario:</b> la giornata non è stata salvata nel calendario. I dati restano sul telefono.</p>' + errHtml(calErr)
                      : '<p>La giornata è stata salvata nel calendario.</p>');
    if (alertNow) parts.push(mailErr ? `<p><b>Segnalazione:</b> la mail alla tutor (${esc(S.tutor)}) non è partita.</p>` + errHtml(mailErr)
                                     : '<p>La segnalazione alla tutor è stata inviata.</p>');
    parts.push('<p class="muted">Quando il problema è risolto, tocca di nuovo “Salva la giornata”: l\'app riprova quello che non è riuscito.</p>');
    dialog(calErr && mailErr ? 'Salvataggio non riuscito' : 'Salvataggio riuscito solo in parte', parts.join(''));
  } finally { btn.disabled = false; btn.textContent = 'Salva la giornata'; renderDay(); }
}
function errHtml(e) {
  return `<p class="muted" style="margin-top:4px">${esc(e.message)}</p>` + (e.link ? `<p class="muted"><a href="${esc(e.link)}" target="_blank" rel="noopener">Apri la pagina per abilitarla</a></p>` : '');
}

// ---------- calendar view ----------
function renderCal() {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  $('monthLbl').textContent = first.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  $('nextMonth').disabled = month >= TODAY.slice(0, 7);
  const lead = (first.getDay() + 6) % 7, n = new Date(y, m, 0).getDate();
  let html = ['Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa', 'Do'].map(w => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) html += '<div class="cell out"></div>';
  for (let i = 1; i <= n; i++) {
    const k = `${month}-${pad(i)}`, d = S.days[k];
    const fut = k > TODAY;
    html += `<button class="cell${k === TODAY ? ' today' : ''}" type="button" data-k="${k}" ${fut ? 'disabled style="opacity:.4"' : ''} aria-label="${longDate(k)}${d && d.mood ? ', ' + MOOD[d.mood].l : ''}"><span>${i}</span>${d && d.mood ? face(d.mood) : ''}</button>`;
  }
  $('grid').innerHTML = html;
  $('legend').innerHTML = MOODS.map(mo => `<span>${face(mo.k)}${mo.l}</span>`).join('');
}

// ---------- screens ----------
function showLogin(err) {
  $('app').classList.add('hide'); $('login').classList.remove('hide');
  $('loginErr').textContent = err || '';
  $('tutorEmail').value = S.tutor || '';
  $('domainHint').textContent = DOMAIN ? `Usa l'account che termina con @${DOMAIN}.` : 'Usa il tuo account Google aziendale.';
  $('demoLogin').classList.toggle('hide', !DEMO);
  $('demoInfo').classList.toggle('hide', !DEMO);
  $('redirInfo').textContent = redirectUri();
}
function showApp() {
  $('login').classList.add('hide'); $('app').classList.remove('hide');
  $('demoBar').classList.toggle('hide', !DEMO);
  $('hello').textContent = 'Ciao ' + (S.user.name || '').split(' ')[0] + '!';
  $('todayLbl').textContent = longDate(TODAY).replace(/^./, c => c.toUpperCase());
  $('meEmail').textContent = S.user.email; $('meName').textContent = S.user.name;
  $('tutorEdit').value = S.tutor || '';
  renderDay();
}
function showTab(t) {
  ['day', 'cal', 'me'].forEach(x => $('tab-' + x).classList.toggle('hide', x !== t));
  document.querySelectorAll('nav.tabs button').forEach(b => {
    if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (t === 'cal') { renderCal(); loadMonth(); }
  if (t === 'day') renderDay();
  scrollTo(0, 0);
}

// ---------- events ----------
$('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('tutorEmail').value.trim();
  if (!okEmail(t)) { $('loginErr').textContent = "Inserisci un'email valida per la tutor."; $('tutorEmail').focus(); return; }
  S.tutor = t; save();
  if (DEMO) { $('loginErr').textContent = "L'accesso Google non è ancora configurato (manca il CLIENT_ID in config.js). Puoi provare l'app in modalità prova."; return; }
  login();
});
$('demoLogin').addEventListener('click', () => {
  const t = $('tutorEmail').value.trim();
  if (!okEmail(t)) { $('loginErr').textContent = "Inserisci un'email valida per la tutor."; return; }
  S.tutor = t; S.demo = true; S.user = { email: 'tirocinante@' + (DOMAIN || 'esempio.it'), name: 'Giulia Rossi' };
  // giornate di esempio per vedere il calendario
  const ex = [['ottimo', 'Laboratorio di cucina', '09:00', '12:00'], ['bene', 'Accoglienza utenti e riunione di équipe', '09:00', '13:00'], ['cosi', 'Archivio e schede presenze', '14:00', '17:00'], ['bene', 'Uscita al mercato con il gruppo', '09:30', '12:30'], ['triste', 'Attività di gruppo, giornata difficile', '09:00', '12:00']];
  ex.forEach((x, i) => { const k = addDays(TODAY, -(i + 1)); if (!S.days[k]) S.days[k] = { mood: x[0], notes: 'Giornata di esempio', acts: [{ id: 'ex' + i, from: x[2], to: x[3], text: x[1] }], alertFor: ALERT.includes(x[0]) ? x[0] : '', savedAt: Date.now() }; });
  save(); showApp();
});
$('moods').addEventListener('click', e => {
  const b = e.target.closest('.mood'); if (!b) return;
  const d = day(cur);
  d.mood = d.mood === b.dataset.k ? '' : b.dataset.k; // toccando di nuovo la faccina scelta la si deseleziona
  touch(); renderDay();
});
$('notes').addEventListener('input', () => { day(cur).notes = $('notes').value; touch(); });
$('actForm').addEventListener('submit', e => {
  e.preventDefault();
  const from = $('aFrom').value, to = $('aTo').value, text = $('aText').value.trim();
  if (!from || !to || !text) { $('actErr').textContent = 'Compila orari e descrizione.'; return; }
  if (mins(to) <= mins(from)) { $('actErr').textContent = "L'orario di fine deve essere dopo quello di inizio."; return; }
  $('actErr').textContent = '';
  day(cur).acts.push({ id: Date.now().toString(36), from, to, text });
  $('aText').value = ''; $('aFrom').value = to; $('aTo').value = pad(Math.min(23, Math.floor(mins(to) / 60) + 2)) + ':' + to.slice(3);
  touch(); renderDay();
});
$('acts').addEventListener('click', e => {
  const b = e.target.closest('.x'); if (!b) return;
  const d = day(cur); d.acts = d.acts.filter(a => a.id !== b.dataset.id); touch(); renderDay();
});
$('saveDay').addEventListener('click', saveDay);
$('prevDay').addEventListener('click', () => { cur = addDays(cur, -1); renderDay(); });
$('nextDay').addEventListener('click', () => { if (cur < TODAY) { cur = addDays(cur, 1); renderDay(); } });
const shiftMonth = n => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); month = ymd(d).slice(0, 7); renderCal(); loadMonth(); };
$('prevMonth').addEventListener('click', () => shiftMonth(-1));
$('nextMonth').addEventListener('click', () => { if (month < TODAY.slice(0, 7)) shiftMonth(1); });
$('grid').addEventListener('click', e => { const b = e.target.closest('.cell[data-k]'); if (!b || b.disabled) return; cur = b.dataset.k; showTab('day'); });
document.querySelector('nav.tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
$('tutorForm').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('tutorEdit').value.trim();
  if (!okEmail(t)) { $('tutorErr').textContent = 'Email non valida.'; return; }
  $('tutorErr').textContent = ''; S.tutor = t; save(); toast('Email della tutor aggiornata');
});
$('logout').addEventListener('click', () => {
  revoke();
  const tutor = S.tutor, installHidden = S.installHidden; S = { days: {}, tutor, installHidden }; save();
  showLogin('');
});

// ---------- installazione sul telefono ----------
let installEvt = null; // Android/Chrome: richiesta di installazione da mostrare quando la persona tocca il pulsante
const UA = navigator.userAgent;
const isIOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(UA);
const inAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|Line\/|GSA\/|Gmail|; wv\)/i.test(UA);
const isSamsung = /SamsungBrowser/i.test(UA);
const isIOSSafari = isIOS && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(UA);
let installProblems = [];
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/></svg>';
function installHtml() {
  if (isStandalone()) return '';
  const probs = installProblems.length ? `<div class="warn" style="margin:0 0 12px"><b>Il telefono non può ancora installare l'app</b> perché sul sito manca qualcosa:<ul style="margin:6px 0 0;padding-left:18px">${installProblems.map(p => `<li>${esc(p)}</li>`).join('')}</ul>Carica su GitHub i file indicati, poi ricarica questa pagina.</div>` : '';
  return probs + installSteps();
}
function installSteps() {
  if (inAppBrowser) return `<h2>Installa l'app</h2><p>Hai aperto il link dentro un'altra app (per esempio Gmail o WhatsApp), che non permette l'installazione. Tocca il menu <b>⋮</b> o <b>⋯</b> e scegli <b>Apri in ${isIOS ? 'Safari' : 'Chrome'}</b>, poi installa da lì.</p>`;
  if (installEvt) return `<h2>Installa l'app</h2><p>Aggiungi il Diario alla schermata Home: si apre a schermo intero, come le altre app.</p><button class="btn" type="button" data-install>Installa l'app</button>`;
  if (isIOS) return `<h2>Installa l'app su iPhone</h2><ol class="steps">${isIOSSafari ? '' : '<li>Se non sei in <b>Safari</b>, apri questo indirizzo in Safari: è il modo più sicuro per installarla</li>'}<li>Tocca <b>Condividi</b> ${SHARE_ICON} nella barra di Safari (in basso o in alto)</li><li>Scorri e tocca <b>Aggiungi alla schermata Home</b></li><li>Se compare l'interruttore <b>Apri come app web</b>, lascialo acceso</li><li>Tocca <b>Aggiungi</b>: l'icona compare tra le app e l'app si apre a schermo intero</li></ol>`;
  if (isAndroid && isSamsung) return `<h2>Installa l'app</h2><ol class="steps"><li>Nella barra degli indirizzi tocca l'icona <b>Installa</b> (freccia verso il basso), se c'è</li><li>Altrimenti tocca il menu <b>≡</b> in basso a destra → <b>Aggiungi pagina a</b> → <b>Schermata Home</b></li><li>Conferma con <b>Installa</b> o <b>Aggiungi</b></li></ol><p class="muted" style="margin:10px 0 0">Se non funziona, apri lo stesso indirizzo con Chrome.</p>`;
  if (isAndroid) return `<h2>Installa l'app</h2><ol class="steps"><li>Tocca il menu <b>⋮</b> di Chrome, in alto a destra</li><li>Tocca <b>Installa app</b> (non "Aggiungi a schermata Home", che crea solo un collegamento al sito)</li><li>Conferma con <b>Installa</b>: l'app compare tra le app del telefono</li></ol><p class="muted" style="margin:10px 0 0">Se vedi solo "Aggiungi a schermata Home", aspetta qualche secondo con la pagina aperta e riapri il menu.</p>`;
  return '';
}
function renderInstall() {
  const h = installHtml();
  ['installLogin'].forEach(id => { const el = $(id); if (!el) return; el.innerHTML = h; el.classList.toggle('hide', !h); });
  // barra in cima all'app: sempre visibile finché l'app non è installata (o finché la persona non la chiude)
  $('installBar').classList.toggle('hide', isStandalone() || !!S.installHidden);
}
// Pulsante "Installa" della barra: su Android apre direttamente la richiesta di installazione,
// altrimenti (iPhone, Samsung, browser dentro altre app) mostra i passaggi da fare.
$('installGo').addEventListener('click', async () => {
  if (installEvt) {
    installEvt.prompt();
    try { await installEvt.userChoice; } catch (err) {}
    installEvt = null; renderInstall(); return;
  }
  const steps = installSteps().replace(/<h2>[\s\S]*?<\/h2>/, '');
  dialog("Installa l'app", steps || `<p>Apri questo indirizzo con il browser del telefono (Chrome su Android, Safari su iPhone) e tocca di nuovo <b>Installa</b>:</p><p style="overflow-wrap:anywhere">${esc(location.origin + location.pathname)}</p>`);
});
$('installX').addEventListener('click', () => {
  S.installHidden = true; save(); renderInstall();
  toast('Puoi sempre installare l\'app dal menu del browser');
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
addEventListener('appinstalled', () => { installEvt = null; renderInstall(); toast('App installata: la trovi nella schermata Home'); });
document.addEventListener('click', async e => {
  if (!e.target.closest('[data-install]') || !installEvt) return;
  installEvt.prompt();
  try { await installEvt.userChoice; } catch (err) {}
  installEvt = null; renderInstall();
});
renderInstall();

// Controlla che sul sito ci siano i file che il telefono usa per installare l'app.
async function installCheck() {
  if (isStandalone() || location.protocol === 'file:') return;
  const probs = [];
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (location.protocol !== 'https:' && !local) probs.push("L'indirizzo deve iniziare con https://");
  const ok = async u => { try { return (await fetch(u, { cache: 'no-store' })).ok; } catch (e) { return false; } };
  let m = null;
  try { const r = await fetch('manifest.webmanifest', { cache: 'no-store' }); if (r.ok) m = await r.json(); else probs.push('Manca il file manifest.webmanifest'); }
  catch (e) { probs.push('Il file manifest.webmanifest è danneggiato: ricaricalo'); }
  if (m) {
    const icons = m.icons || [];
    if (!icons.some(i => /192/.test(i.sizes)) || !icons.some(i => /512/.test(i.sizes))) probs.push('Nel file manifest.webmanifest mancano le icone 192 e 512: ricarica quello aggiornato');
    for (const i of icons) if (!(await ok(i.src))) probs.push(`Manca l'icona ${i.src} (oppure manifest.webmanifest è una versione vecchia che la cerca in una sottocartella)`);
  }
  if (!(await ok('sw.js'))) probs.push('Manca il file sw.js');
  if (!(await ok('apple-touch-icon.png'))) probs.push("Manca l'icona apple-touch-icon.png (serve per iPhone)");
  installProblems = probs; renderInstall();
}
setTimeout(installCheck, 1500);

// ---------- boot ----------
$('orgName').textContent = C.ORG_NAME || '';
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash.includes('access_token') || location.hash.includes('error=')) handleRedirect();
else if (!DEMO && (S.demo || (S.user && !S.token && S.user.email === 'tirocinante@' + (DOMAIN || 'esempio.it')))) { S = { days: {}, tutor: S.tutor }; save(); showLogin(''); } // accesso Google ora configurato: si esce dalla prova
else if (S.user && (DEMO || S.token)) showApp();
else showLogin('');
}
