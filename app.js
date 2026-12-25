const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* ---------- cover art: a keyboard with a few keys lit like Christmas lights ---------- */
const PALETTES = [['#8f2330', '#ffc95c', '#ffe9d6'], ['#1d5a47', '#ff6b57', '#ffc95c'], ['#1f3f77', '#ffc95c', '#8fd3ff'],
  ['#a8462a', '#ffe08a', '#ffd0bd'], ['#59305f', '#ff9a76', '#ffd166'], ['#15616b', '#ffd166', '#ff8576']];
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; };
const paletteFor = key => PALETTES[(/^\d{4}$/.test(key) ? +key : hash(key)) % PALETTES.length];
function cover(key, { label = '', wide = false, hills = false, pal = hills ? ['#4d9fc9', '#ffd45e', '#fff3d1'] : paletteFor(key) } = {}) {
  let r = hash(key + '~'); const rnd = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const n = wide ? 21 : 7, W = n * 40, H = wide ? 300 : 280, top = H - 96; let s = '';
  if (hills) s += `<ellipse cx="${W * .2}" cy="${H - 40}" rx="${W * .5}" ry="100" fill="#2f7d4f"/><ellipse cx="${W * .85}" cy="${H - 30}" rx="${W * .5}" ry="120" fill="#46a05f"/>`;
  const lit = new Map();
  for (let i = 0; i < n; i++) if (rnd() < .48) lit.set(i, pal[1 + (rnd() > .5)]);
  if (lit.size < 2) { lit.set(1, pal[1]); lit.set(4, pal[2]); }
  for (const [i, c] of lit) {
    const h = 22 + rnd() * (wide ? 22 : 55), y = wide ? 150 + rnd() * (44 - h) : (label ? 112 : 40) + rnd() * (top - h - (label ? 122 : 60));
    s += `<rect x="${i * 40 + 11}" y="${y}" width="18" height="${Math.max(18, Math.min(h, top - y - 10))}" rx="9" fill="${c}"/>`;
  }
  for (let i = 0; i < n; i++) s += `<rect x="${i * 40 + 1}" y="${top}" width="38" height="110" rx="4" fill="${lit.get(i) || '#f4f2e8'}"/>`;
  for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) s += `<rect x="${i * 40 + 28}" y="${top}" width="24" height="56" rx="3" fill="#10201b"/>`;
  if (label) s += `<text x="18" y="${label.length > 6 ? 48 : 74}" font-family="Avenir Next,Segoe UI,system-ui,sans-serif" font-weight="800" letter-spacing="${label.length > 6 ? -.5 : -1.5}" font-size="${label.length > 12 ? 33 : label.length > 6 ? 38 : 66}" fill="#fff">${esc(label)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="${W}" height="${H}" fill="${pal[0]}"/>${s}</svg>`;
}
// small copies everywhere except the banner, playlist header and full player
const pic = (p, size) => p.photo.replace('photos/', 'pics/').replace('.jpg', `-${size}.webp`);
const photo = (p, big) => { const at = esc(p.pos || '50% 50%'); return `<img class="${esc(p.photo.slice(7, -4))}" src="${esc(pic(p, big ? 'l' : 's'))}" alt="" loading="${big ? 'eager' : 'lazy'}" decoding="async" style="object-position:${at};background-position:${at}">`; }; // mini.css shows a mini copy behind it until it loads
const listCover = (l, o = {}) => lib.covers?.[l.id]?.photo ? photo(lib.covers[l.id], o.wide || o.big) : cover(l.id, { label: l.label, hills: l.id === 'sound-of-music', ...o });
const drawn = t => cover(t.id, { pal: paletteFor(t.year || t.id) });

const trackCover = (t, big) => t.photo ? photo(t, big) : drawn(t);
/* a picture that fails to load (weak signal) tries again a few times, and once more when the phone is back online */
const retry = i => { i.src = i.src.split('?')[0] + '?r=' + Date.now(); };
addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG') return; const n = +(i.dataset.tries || 0); if (n < 4) { i.dataset.tries = n + 1; setTimeout(retry, 1000 * 2 ** n, i); } }, true);
const mend = () => { for (const i of document.images) if (i.complete && !i.naturalWidth && i.src) { i.dataset.tries = 0; retry(i); } };
addEventListener('online', mend); document.addEventListener('visibilitychange', () => { if (!document.hidden) mend(); });

/* ---------- library ---------- */
const lib = await fetch('library.json', { cache: 'no-cache' }).then(r => r.json());
const byId = new Map(lib.tracks.map(t => [t.id, t]));
const years = [...new Set(lib.tracks.map(t => t.year).filter(Boolean))].sort((a, b) => b - a);
const lists = [
  ...lib.playlists.map(p => ({ id: p.id, name: p.name, label: p.label || p.name, group: p.group, soon: p.soon, own: p.own, tracks: p.all ? lib.tracks.filter(t => !t.tags.includes('piano')) : lib.tracks.filter(t => t.tags.includes(p.tag)).sort((a, b) => (a.order?.[p.tag] ?? 999) - (b.order?.[p.tag] ?? 999)) })),
  ...years.map(y => ({ id: String(y), name: `Christmas ${y}`, label: String(y), year: true, tracks: lib.tracks.filter(t => t.year === y) })),
].filter(l => l.tracks.length || l.soon).sort((a, b) => (!!a.own - !!b.own) || (!!a.group - !!b.group));
let likes = (store.get('likes') || []).filter(id => byId.has(id));
const firstYear = lists.findIndex(l => l.year || l.group || l.own);
lists.splice(firstYear < 0 ? lists.length : firstYear, 0, { id: 'liked', name: 'Liked', label: 'Liked', get tracks() { return likes.map(id => byId.get(id)); } });
const listById = new Map(lists.map(l => [l.id, l]));
const tagNames = Object.fromEntries(lib.playlists.filter(p => p.tag).map(p => [p.tag, p.short || p.name]));
const sub = t => t.tags.includes('piano') ? t.composer || lib.artist : [t.demo && 'Stand-in', t.year && `Christmas ${t.year}`, ...t.tags.map(x => tagNames[x])].filter(Boolean).join(' · ');
const soon = l => l.soon ? (l.tracks.length ? 'More coming soon' : 'Coming soon') : '';
const count = l => `${l.tracks.length} ${l.tracks.length === 1 ? 'song' : 'songs'}`;
const mins = l => { const m = Math.round(l.tracks.reduce((a, t) => a + t.duration, 0) / 60); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`; };
document.title = lib.title;

/* ---------- playback ---------- */
const audio = new Audio(); audio.preload = 'auto';
const S = { base: [], queue: [], added: [], i: -1, from: '', shuffle: false, repeat: 'off', mixFrom: null, ...store.get('prefs') };
let recent = (store.get('recent') || []).filter(id => byId.has(id) || listById.has(id.slice(5))); // song ids, and "list:" + playlist id
let errors = 0, seeking = false, resumeAt = 0, lastSaved = 0;
const cur = () => byId.get(S.queue[S.i]);
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const savePrefs = () => store.set('prefs', { shuffle: S.shuffle, repeat: S.repeat });
const saveSpot = () => cur() && store.set('spot', { base: S.base, queue: S.queue, added: S.added, i: S.i, from: S.from, mixFrom: S.mixFrom, t: audio.currentTime || resumeAt });

/* ---------- autoplay: when the list runs out, keep going with songs like it ---------- */
const isPiano = t => t.tags.includes('piano'), piece = t => t.title.replace(/\s*\(.*/, '');
function similar() {
  const last = byId.get(S.queue.at(-1)), seed = byId.get(S.base[0]) || last;
  const pool = lib.tracks.filter(t => isPiano(t) === isPiano(last)), gap = Math.floor(pool.length * .7);
  const heard = new Set([...S.queue.slice(-gap), ...S.added]), pieces = new Set(S.queue.slice(-6).map(id => piece(byId.get(id))));
  const score = t => (heard.has(t.id) ? -50 : 0) - (pieces.has(piece(t)) ? 20 : 0) - (recent.indexOf(t.id) + 1 && recent.indexOf(t.id) < 8 ? 2 : 0)
    + t.tags.filter(x => x !== 'piano' && seed.tags.includes(x)).length * 2 + (t.year && t.year === seed.year ? 1 : 0) + (likes.includes(t.id) ? 1 : 0)
    + (t.composer && t.composer === seed.composer ? 2 : 0) - (t.composer && t.composer === last.composer ? 2 : 0) + Math.random() * 3;
  return pool.map(t => [score(t), t.id]).sort((a, b) => b[0] - a[0])[0][1];
}
function topUp() {
  if (S.repeat === 'all' && S.base.length > 1) return;
  S.mixFrom ??= S.queue.length;
  while (S.queue.length < S.i + 13) S.queue.push(similar());
  if (S.i > 150) { S.queue.splice(0, 100); S.i -= 100; S.began = 0; S.mixFrom = Math.max(0, S.mixFrom - 100); }
}
function dropMix() { if (S.mixFrom !== null) S.queue.length = Math.max(S.i + 1, Math.min(S.mixFrom, S.queue.length)); S.mixFrom = null; }

function load(play = true, at = 0) {
  const t = cur(); if (!t) return; topUp();
  resumeAt = at; audio.preload = play ? 'auto' : 'metadata'; audio.src = t.file; // until she presses play, pictures go first
  if (play) start();
  paintTrack(); saveSpot();
}
const start = () => audio.play().catch(e => { if (e.name === 'NotAllowedError') toast('Tap play to start'); });
function playFrom(ids, id, from, shuffle = S.shuffle) {
  S.base = ids; S.from = from; S.shuffle = shuffle; S.mixFrom = null; S.qAt = -1; if (ids.length < 2 && S.repeat === 'all') S.repeat = 'off';
  if (shuffle) { const first = id ?? ids[Math.floor(Math.random() * ids.length)]; S.queue = [first, ...mix(ids.filter(x => x !== first))]; S.i = 0; }
  else { S.queue = [...ids]; S.i = id ? ids.indexOf(id) : 0; }
  S.began = S.i; savePrefs(); load();
}
function next(auto) {
  if (!cur()) return;
  if (S.added.length) { S.queue.splice(++S.i, 0, S.added.shift()); S.qAt = S.i; if (S.mixFrom !== null && S.i <= S.mixFrom) S.mixFrom++; return load(); } // songs she queued go first
  if (auto && S.repeat === 'one') { audio.currentTime = 0; return start(); }
  if (S.i + 1 < S.queue.length) S.i++;
  else { S.queue = S.shuffle ? mix(S.base) : [...S.base]; S.i = 0; S.began = 0; S.mixFrom = null; }
  load();
}
function prev() { if (audio.currentTime > 3 || S.i < 1) { audio.currentTime = 0; return; } S.i--; load(); }
function addToQueue(id) {
  if (!cur()) return playFrom([id], id, 'Queue', false);
  if (S.added.includes(id)) return toast('Already in your queue');
  S.added.push(id); saveSpot(); paintModes(); toast('Added to queue'); return true;
}
const toggle = () => audio.paused ? start() : audio.pause();
function toggleShuffle() {
  S.shuffle = !S.shuffle; const id = S.queue[S.i], wasQueued = S.qAt === S.i;
  if (S.shuffle) { const played = S.queue.slice(Math.min(S.began ?? S.i, S.i), S.i + 1); S.queue = [...played, ...mix(S.base.filter(x => !played.includes(x)))]; S.i = played.length - 1; S.began = 0; } else { S.queue = [...S.base]; S.i = S.base.indexOf(id); if (S.i < 0) { S.queue.unshift(id); S.i = 0; } }
  if (!S.shuffle) S.began = S.i;
  S.qAt = wasQueued ? S.i : -1; S.mixFrom = null; topUp(); savePrefs(); saveSpot(); paintModes(); toast(S.shuffle ? 'Shuffle is on' : 'Shuffle is off');
}
function toggleRepeat() { S.repeat = { all: 'one', one: 'off', off: S.base.length > 1 ? 'all' : 'one' }[S.repeat]; if (S.repeat === 'all' && S.base.length > 1) dropMix(); else topUp(); saveSpot(); savePrefs(); paintModes(); toast({ all: 'Repeating the playlist', one: 'Repeating this song', off: 'Repeat is off' }[S.repeat]); }

const duration = () => Number.isFinite(audio.duration) ? audio.duration : cur()?.duration || 0;
audio.addEventListener('loadedmetadata', () => { if (resumeAt) audio.currentTime = resumeAt; resumeAt = 0; paintTime(); position(); });
audio.addEventListener('timeupdate', () => { paintTime(); if (Math.abs(audio.currentTime - lastSaved) > 5) { lastSaved = audio.currentTime; saveSpot(); } });
audio.addEventListener('playing', () => { errors = 0; const id = cur().id, l = (S.mixFrom === null || S.i < S.mixFrom) && lists.find(l => l.name === S.from), now = l ? ['list:' + l.id, id] : [id]; if (now.some((x, k) => recent[k] !== x)) { recent = [...now, ...recent.filter(x => !now.includes(x))].slice(0, 30); store.set('recent', recent); paintRecent(); } });
audio.addEventListener('ended', () => next(true));
audio.addEventListener('seeked', position);
audio.addEventListener('error', () => { if (!cur()) return; if (++errors >= Math.min(3, S.queue.length)) return toast("Can't load the music. Check your connection."); toast(`Skipped ${cur().title}`); next(); });
for (const e of ['play', 'pause']) audio.addEventListener(e, () => { paintState(); saveSpot(); });
addEventListener('pagehide', saveSpot);

/* lock screen, headphones, car controls */
const ms = navigator.mediaSession;
// iPhone shows previous / next only when the 10-second skip actions are off, and can forget the buttons between songs
function lockButtons() { if (ms) for (const [k, f] of Object.entries({ play: start, pause: () => audio.pause(), nexttrack: () => next(), previoustrack: prev, seekto: d => { audio.currentTime = d.seekTime; position(); }, seekbackward: null, seekforward: null })) try { ms.setActionHandler(k, f); } catch {} }
lockButtons(); audio.addEventListener('playing', () => { lockButtons(); position(); });
for (const e of ['play', 'pause']) audio.addEventListener(e, () => { if (ms) ms.playbackState = audio.paused ? 'paused' : 'playing'; });
function position() { if (ms?.setPositionState && Number.isFinite(audio.duration)) try { ms.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: 1 }); } catch {} }
const square = t => t.photo ? new URL(t.photo.replace('photos/', 'covers/'), location.href.split('#')[0]).href : new URL('home-512.png', location.href.split('#')[0]).href;
let ahead; // the next song's cover, fetched early so it is ready while the phone is locked
function lockScreen(t) {
  if (!ms) return;
  ms.metadata = new MediaMetadata({ title: t.title, artist: lib.artist, album: t.year ? `Christmas ${t.year}` : lib.title, artwork: [{ src: square(t), sizes: t.photo ? '1024x1024' : '512x512', type: t.photo ? 'image/jpeg' : 'image/png' }] });
  const n = byId.get(S.added[0] || S.queue[S.i + 1]); if (n) { ahead = new Image(); ahead.src = square(n); }
}

/* ---------- painting ---------- */
const bar = $('.bar'), player = $('.player');
function paintTrack() {
  const t = cur(); if (!t) return;
  bar.hidden = false;
  $$('[data-title]').forEach(e => e.textContent = t.title);
  $$('[data-sub]').forEach(e => e.textContent = sub(t));
  $('[data-from]').textContent = S.qAt === S.i ? 'Your queue' : S.mixFrom !== null && S.i >= S.mixFrom ? 'Similar songs' : S.from;
  for (const e of $$('.bar .art, .player .art')) e.innerHTML = trackCover(t, !!e.closest('.player'));
  player.style.setProperty('--pbg', `color-mix(in srgb, ${paletteFor(t.year || t.id)[0]} 62%, #0a1713)`);
  $('.np .like').dataset.like = t.id; paintLikes();
  lockScreen(t); paintModes(); paintRows(); paintTime(); paintState();
}
function paintRows() { paintPlays(); paintQueued(); const id = cur()?.id; $$('.row').forEach(r => r.classList.toggle('on', r.dataset.id === id)); }
function paintLikes() { const n = $('[data-count=liked]'); if (n) n.textContent = count(listById.get('liked')); $$('[data-like]').forEach(b => { const on = likes.includes(b.dataset.like); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
function toggleLike(id) { const on = !likes.includes(id); likes = on ? [id, ...likes] : likes.filter(x => x !== id); store.set('likes', likes); paintLikes(); toast(on ? 'Added to Liked' : 'Removed from Liked'); }
/* the queue button is a check for as long as the song is waiting in the queue */
function paintQueued() {
  $$('[data-queue]').forEach(b => {
    const on = S.added.includes(b.dataset.queue); if (on === b.classList.contains('done')) return;
    b.classList.toggle('done', on); b.setAttribute('aria-pressed', on);
    b.innerHTML = on ? '<svg viewBox="0 0 24 24"><path class="tick" d="M5 12.5l4.6 4.6L19 7.5" pathLength="1"/></svg>' : '<svg><use href="#i-queue"/></svg>';
  });
}
function fly(b) { // the song's picture hops into the player bar
  const art = $('.art', b.closest('.item')), to = $('.bar .art');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !art || !to) return;
  const a = art.getBoundingClientRect(), z = to.getBoundingClientRect(), g = art.cloneNode(true), dx = z.left - a.left, dy = z.top - a.top;
  g.classList.add('ghost'); g.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(g);
  g.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: `translate(${dx + 46}px,-22px) scale(1.25) rotate(5deg)`, offset: .35, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: `translate(${dx}px,${dy}px) scale(.55)`, opacity: .85 }], { duration: 620 }).onfinish = () => {
    g.remove(); bar.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
  };
}
function confetti(from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect(), colors = ['#f0523f', '#ffc95c', '#8fd3ff', '#f4f2e8', '#46a05f'];
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 35 + Math.random() * 60, x = Math.cos(a) * d, y = Math.sin(a) * d - 25;
    p.className = 'bit'; p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${colors[i % 5]}`;
    document.body.append(p);
    p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${Math.random() * 400}deg)`, opacity: 1, offset: .55, easing: 'ease-in' }, { transform: `translate(${x * 1.15}px,${y + 70}px) rotate(${Math.random() * 700}deg)`, opacity: 0 }], { duration: 800 + Math.random() * 400, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => p.remove();
  }
}
const isOn = l => !!cur() && S.from === l.name && l.tracks.length > 0 && (S.mixFrom === null || S.i < S.mixFrom);
function paintPlays() {
  $$('[data-playlist]:not([data-mix])').forEach(b => { const l = listById.get(b.dataset.playlist), on = isOn(l) && !audio.paused; $('use', b).setAttribute('href', on ? '#i-pause' : '#i-play'); const s = $('span', b); if (s) s.textContent = on ? 'Pause' : 'Play'; else b.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + l.name); });
}
function paintState() { paintPlays();
  const on = !audio.paused; document.body.classList.toggle('playing', on);
  $$('[data-act=toggle]').forEach(b => { b.setAttribute('aria-label', on ? 'Pause' : 'Play'); $('use', b).setAttribute('href', on ? '#i-pause' : '#i-play'); });
  if (ms) ms.playbackState = on ? 'playing' : 'paused';
}
function paintTime(force) {
  if (seeking && !force) return;
  const d = duration(), t = force ?? (resumeAt || audio.currentTime), p = d ? Math.min(1, t / d) : 0;
  $('.bar-progress').style.transform = `scaleX(${p})`;
  $$('[data-seek]').forEach(s => { s.value = p * 1000; s.style.setProperty('--p', p * 100 + '%'); s.setAttribute('aria-valuetext', `${fmt(t)} of ${fmt(d)}`); });
  $$('[data-cur]').forEach(e => e.textContent = fmt(t)); $$('[data-dur]').forEach(e => e.textContent = fmt(d));
}
function paintModes() {
  const s = $('[data-act=shuffle]'), r = $('[data-act=repeat]');
  s.classList.toggle('on', S.shuffle); s.setAttribute('aria-pressed', S.shuffle);
  r.classList.toggle('on', S.repeat !== 'off'); r.classList.toggle('one', S.repeat === 'one');
  r.setAttribute('aria-label', { all: 'Repeat: playlist', one: 'Repeat: this song', off: 'Repeat: off' }[S.repeat]);
  const n = byId.get(S.added[0] ?? S.queue[S.i + 1]); $('[data-upnext]').textContent = n ? `Next: ${n.title}` : 'Up next'; paintQueue(); paintQueued();
}
const queueEl = $('.queue');
function paintQueue() {
  if (queueEl.hidden) return;
  const item = (id, attr, x) => { const t = byId.get(id); return t ? `<li class="item"><button class="row" ${attr}><span class="art">${trackCover(t)}</span><span class="meta"><b>${esc(t.title)}</b><small>${esc(sub(t))}</small></span></button>${x}<button class="ic grip" aria-label="Move ${esc(t.title)}. Use the up and down arrow keys."><svg><use href="#i-grip"/></svg></button></li>` : ''; };
  const added = S.added.map((id, k) => item(id, `data-qa="${k}"`, `<button class="ic qx" data-qx="${k}" aria-label="Remove ${esc(byId.get(id)?.title)} from queue">×</button>`)).join('');
  const cut = S.mixFrom ?? Infinity, some = (a, b) => S.queue.slice(a, b).map((id, k) => item(id, `data-qu="${a + k}"`, '')).join('');
  const rest = some(S.i + 1, Math.max(S.i + 1, Math.min(cut, S.i + 41))), like = cut < S.i + 41 ? some(Math.max(cut, S.i + 1), S.i + 13) : '';
  $('.queue-list').innerHTML = (added ? `<h3 data-sec="a">In your queue</h3><ul class="list">${added}</ul>` : '') + (rest ? `<h3 data-sec="u">${added ? 'Then from' : 'From'} ${esc(S.from || 'this playlist')}</h3><ul class="list">${rest}</ul>` : '') + (like ? `<h3 data-sec="m">${added || rest ? 'Then similar songs' : 'Similar songs'}</h3><ul class="list">${like}</ul>` : '') || '<p class="empty">Nothing else is lined up.</p>';
}
function showQueue(on) { queueEl.hidden = !on; $('.upnext').setAttribute('aria-expanded', on); if (on) { paintQueue(); $('.queue-list').scrollTop = 0; } }
/* drag a song by its handle to a new place in line */
const qList = $('.queue-list'), qParts = () => $$('h3,.item', qList);
const mixStart = () => Math.max(S.mixFrom ?? Infinity, S.i + 1);
function moveSong(from, to) { // each is [section, place in that section]
  const at = ([s, k]) => s === 'a' ? [S.added, k] : [S.queue, (s === 'u' ? S.i + 1 : mixStart()) + k];
  const [list, k] = at(from), [id] = list.splice(k, 1); if (from[0] === 'u' && S.mixFrom !== null) S.mixFrom--;
  const [dest, j] = at(to); dest.splice(j, 0, id); if (to[0] === 'u' && S.mixFrom !== null) S.mixFrom++;
  saveSpot(); paintModes();
}
const placeOf = (parts, el) => { let s = parts[0].dataset.sec, k = -1; for (const p of parts) { if (p.dataset.sec) { if (p !== parts[0]) { s = p.dataset.sec; k = -1; } } else { k++; if (p === el) return [s, k]; } } };
function grab(e) {
  const el = e.target.closest('.grip')?.closest('.item'); if (!el || e.button) return; e.preventDefault();
  const parts = qParts(), me = parts.indexOf(el), from = placeOf(parts, el), y0 = e.clientY, s0 = qList.scrollTop, gap = el.offsetHeight;
  const mid = parts.map(p => { const r = p.getBoundingClientRect(); return r.top + r.height / 2; }); let y = y0, raf, order = parts;
  el.classList.add('held'); qList.classList.add('sorting'); qList.setPointerCapture(e.pointerId); navigator.vibrate?.(8);
  const step = () => {
    const box = qList.getBoundingClientRect(), edge = y < box.top + 60 ? y - box.top - 60 : y > box.bottom - 60 ? y - box.bottom + 60 : 0;
    if (edge) qList.scrollTop += Math.max(-12, Math.min(12, edge / 4));
    const d = y - y0 + qList.scrollTop - s0, c = mid[me] + d; el.style.transform = `translateY(${d}px) scale(1.02)`;
    const up = [], down = [];
    parts.forEach((p, k) => { if (k === me) return; const above = k > me ? mid[k] < c : mid[k] <= c || k === 0; (above ? up : down).push(p); p.style.transform = k > me && above ? `translateY(${-gap}px)` : k < me && !above ? `translateY(${gap}px)` : ''; });
    order = [...up, el, ...down]; raf = requestAnimationFrame(step);
  };
  const move = ev => { y = ev.clientY; };
  const end = ev => {
    if (ev.type === 'pointerup') y = ev.clientY; cancelAnimationFrame(raf); step(); cancelAnimationFrame(raf); for (const n of ['pointerup', 'pointercancel']) qList.removeEventListener(n, end); qList.removeEventListener('pointermove', move); qList.classList.remove('sorting');
    const to = placeOf(order, el), top = qList.scrollTop; if (ev.type === 'pointerup' && to.join() !== from.join()) moveSong(from, to); else paintQueue(); qList.scrollTop = top;
  };
  qList.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) qList.addEventListener(n, end); step();
}
qList.addEventListener('pointerdown', grab);
qList.addEventListener('keydown', e => {
  const el = e.target.closest('.grip')?.closest('.item'), by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!el || !by) return; e.preventDefault();
  const parts = qParts(), k = parts.indexOf(el); if (k + by < 1 || k + by >= parts.length) return;
  const order = [...parts]; order.splice(k, 1); order.splice(k + by, 0, el); const n = order.filter(p => !p.dataset.sec).indexOf(el);
  moveSong(placeOf(parts, el), placeOf(order, el)); $$('.grip', qList)[n]?.focus();
});
let tt; function toast(m) { const e = $('.toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2400); }

/* ---------- pages ---------- */
const view = $('#view'); let shown = [], shownName = '';
const row = t => `<li class="item"><button class="row" data-id="${esc(t.id)}"><span class="art">${trackCover(t)}</span><span class="meta"><b>${esc(t.title)}</b><small>${esc(sub(t))}</small></span><time>${fmt(t.duration)}</time><span class="eq"><i></i><i></i><i></i></span></button><button class="ic add" data-queue="${esc(t.id)}" aria-label="Add ${esc(t.title)} to queue"><svg><use href="#i-queue"/></svg></button><button class="ic like" data-like="${esc(t.id)}" aria-label="Like ${esc(t.title)}"><svg><use href="#i-heart"/></svg></button></li>`;
const card = l => `<a class="card" href="#/${l.id}"><span class="art">${listCover(l)}</span><b>${esc(l.name)}</b><small data-count="${l.id}">${count(l)}</small></a>`;
const rowsHtml = ts => `<ul class="list">${ts.map(row).join('')}</ul>`;
const recentCards = () => recent.filter(id => byId.has(id) || listById.get(id.slice(5)).tracks.length).slice(0, 12).map(id => { const t = byId.get(id), l = !t && listById.get(id.slice(5)); return l ? `<a class="mini" href="#/${l.id}"><span class="art">${listCover(l)}</span><b>${esc(l.name)}</b><small>Playlist</small></a>` : `<button class="mini" data-recent="${esc(id)}"><span class="art">${trackCover(t)}</span><b>${esc(t.title)}</b></button>`; }).join('');
function paintRecent() { const r = $('#recent'); if (!r) return; r.hidden = !recent.length; $('.strip', r).innerHTML = recentCards(); }
/* Christmas leads from Halloween to January 14; the rest of the year the other piano music does. Add ?date=2027-02-01 to the address to preview a day. */
const today = () => { const d = new URLSearchParams(location.search).get('date'); return d ? new Date(d + 'T12:00') : new Date(); };
const isSeason = d => { const n = (d.getMonth() + 1) * 100 + d.getDate(); return n >= 1031 || n < 115; };
const kind = l => l.own ? 'own' : l.group ? 'piano' : l.year ? 'year' : l.id === 'liked' ? 'liked' : 'xmas';
const inOrder = () => (isSeason(today()) ? ['xmas', 'liked', 'year', 'piano', 'own'] : ['piano', 'liked', 'own', 'xmas', 'year']).flatMap(k => lists.filter(l => kind(l) === k));
function home() {
  const season = isSeason(today()), hero = listById.get(season ? lib.hero : lib.heroRest) || lists[0];
  const grid = (name, ...kinds) => { const ls = inOrder().filter(l => kinds.includes(kind(l))); return ls.length ? `<h3>${name}</h3><div class="grid">${ls.map(card).join('')}</div>` : ''; };
  const own = lists.filter(l => l.own).map(l => `<a class="hero small${lib.covers?.[l.id]?.photo ? ' pic' : ''}" href="#/${l.id}"><span class="art">${listCover(l, { wide: true, label: '' })}</span><span class="hero-t"><span><strong>${esc(l.name)}</strong><span>${l.tracks.length ? `${count(l)} so far, more coming soon` : 'Coming soon'}</span></span></span></a>`).join('');
  view.innerHTML = `<div class="view"><div class="topbar"><div class="top"><h1>${esc(lib.title)}</h1></div>
    <div class="find"><input class="search" type="search" placeholder="Find a song" aria-label="Find a song" autocomplete="off" enterkeyhint="search"><button class="cancel" type="button">Cancel</button></div></div>
    <div id="results" hidden></div><div id="browse">${hero ? `
    <div class="hero${lib.covers?.[hero.id]?.photo ? ' pic' : ''}${lib.covers?.[hero.id]?.titleTop ? ' top' : ''}"><span class="art">${listCover(hero, { wide: true, label: '' })}</span><div class="hero-t"><div><h2>${esc(hero.name)}</h2><p>${count(hero)}, ${mins(hero)}</p></div><a href="#/${hero.id}" aria-label="Open ${esc(hero.name)}"></a><button class="go" data-playlist="${hero.id}" aria-label="Play ${esc(hero.name)}"><svg><use href="#i-play"/></svg></button></div></div>
    <section id="recent"${recent.length ? '' : ' hidden'}><h3>Recently played</h3><div class="strip">${recentCards()}</div></section>
    ${season ? grid('Playlists', 'xmas', 'liked') + grid('Year by year', 'year') + own + grid('Beyond Christmas', 'piano') : grid('Playlists', 'piano', 'liked') + own + grid('Christmas', 'xmas') + grid('Christmas by year', 'year')}` : '<p class="empty">No songs yet. Run the import script to add some.</p>'}</div></div>`;
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '');
  const box = $('.search'), leave = () => { box.value = ''; box.dispatchEvent(new Event('input')); box.blur(); $('.find').classList.remove('on'); scrollTo(0, 0); }; leaveSearch = leave;
  const cancel = () => { leave(); if (history.state?.s) history.back(); };
  box.addEventListener('focus', () => $('.find').classList.add('on'));
  box.addEventListener('blur', () => { if (!box.value.trim()) $('.find').classList.remove('on'); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); if (e.key === 'Enter') box.blur(); });
  $('.cancel').addEventListener('pointerdown', e => e.preventDefault());
  $('.cancel').addEventListener('click', cancel);
  box.addEventListener('input', e => {
    const q = norm(e.target.value.trim()), res = $('#results');
    $('#browse').hidden = !!q; res.hidden = !q; if (!q) return; if (!history.state?.s) history.pushState({ s: 1 }, '');
    shown = lib.tracks.filter(t => norm(`${t.title} ${sub(t)}`).includes(q)); shownName = 'Search';
    res.innerHTML = shown.length ? rowsHtml(shown) : `<p class="empty">No songs match “${esc(e.target.value.trim())}”.</p>`; paintRows(); paintLikes();
  });
}
function listPage(l) {
  shown = l.tracks; shownName = l.name;
  view.innerHTML = `<div class="view"><a class="backlink" href="#/"><svg><use href="#i-back"/></svg>Home</a>
    <div class="head"><span class="art">${listCover(l, { big: true })}</span><div><h1>${esc(l.name)}</h1><p>${l.tracks.length ? `${count(l)}, ${mins(l)}${l.soon ? `. ${soon(l)}.` : ''}` : l.soon ? 'Coming soon' : 'Press the heart next to any song to keep it here.'}</p>
    <div class="acts"${l.tracks.length ? '' : ' hidden'}><button class="pill main" data-playlist="${l.id}"><svg><use href="#i-play"/></svg><span>Play</span></button><button class="pill" data-playlist="${l.id}" data-mix><svg><use href="#i-shuffle"/></svg>Shuffle</button></div></div></div>${rowsHtml(l.tracks)}</div>`;
}
const scrolls = {}; let route = null, leaveSearch = () => {};
function render() {
  if (route !== null) scrolls[route] = scrollY;
  route = decodeURIComponent(location.hash.slice(2)); const l = listById.get(route);
  l ? listPage(l) : home();
  $('.side').innerHTML = `<strong>${esc(lib.title)}</strong><a href="#/" class="${l ? '' : 'on'}">Home</a><hr>` + inOrder().map((x, i, all) => `${i && kind(x) !== kind(all[i - 1]) && kind(x) !== 'liked' ? '<hr>' : ''}<a href="#/${x.id}" class="${x === l ? 'on' : ''}">${esc(x.name)}</a>`).join('');
  scrollTo(0, l ? 0 : scrolls[route] || 0); paintRows(); paintLikes();
}
addEventListener('hashchange', render);
$('.side').addEventListener('click', e => { if (!e.target.closest('a[href="#/"]')) return; scrolls[''] = 0; if (route) return; e.preventDefault(); if (history.state?.s) history.back(); leaveSearch(); scrollTo(0, 0); });

/* ---------- full-screen player ---------- */
const isOpen = () => player.classList.contains('open');
function setPlayer(open) { if (open === isOpen()) return; if (!open) showQueue(false); player.classList.toggle('open', open); player.inert = !open; $('.app').inert = open; bar.inert = open; document.documentElement.style.overflow = open ? 'hidden' : ''; (open ? $('[data-act=close]') : $('.bar-open')).focus({ preventScroll: true, focusVisible: false }); }
const openPlayer = () => { if (!isOpen()) { history.pushState({ np: 1 }, ''); setPlayer(true); } };
const closePlayer = () => { if (history.state?.np) history.back(); setPlayer(false); };
const openQueue = () => { history.pushState({ np: 1, q: 1 }, ''); showQueue(true); };
const closeQueue = () => { if (history.state?.q) history.back(); showQueue(false); };
addEventListener('popstate', () => { const s = history.state || {}; setPlayer(!!s.np && !!cur()); if (isOpen()) showQueue(!!s.q); else if (!s.s && $('.search')?.value) leaveSearch(); });
let drag = null;
player.addEventListener('pointerdown', e => { if (e.button === 0 && e.isPrimary && !e.target.closest('input,.queue')) drag = { y: e.clientY, t: e.timeStamp, d: 0 }; });
player.addEventListener('pointermove', e => { if (!drag) return; drag.d = Math.max(0, e.clientY - drag.y); if (!drag.on) { if (drag.d < 8) return; drag.on = true; player.setPointerCapture(e.pointerId); } player.classList.add('drag'); player.style.transform = `translateY(${drag.d}px)`; });
for (const ev of ['pointerup', 'pointercancel']) player.addEventListener(ev, e => { if (!drag) return; const { d, t } = drag; drag = null; player.classList.remove('drag'); player.style.transform = ''; if (e.type === 'pointerup' && (d > 100 || (d > 40 && d / (e.timeStamp - t) > .5))) closePlayer(); });

/* ---------- swipe a song to the right to queue it ---------- */
document.addEventListener('dragstart', e => e.preventDefault());
let sw = null;
view.addEventListener('pointerdown', e => { const li = e.target.closest('.item'); sw = li && e.isPrimary && !e.button && e.clientX > 24 ? { li, x: e.clientX, y: e.clientY, d: 0 } : null; });
view.addEventListener('pointermove', e => {
  if (!sw) return; const dx = e.clientX - sw.x, dy = Math.abs(e.clientY - sw.y);
  if (!sw.on) { if (dy > 10 && dy > dx) { sw = null; return; } if (dx < 12) return; sw.on = true; sw.li.setPointerCapture(e.pointerId); sw.li.classList.add('swiping'); $('.reveal', sw.li) || sw.li.insertAdjacentHTML('afterbegin', '<span class="reveal"><svg><use href="#i-queue"/></svg></span>'); }
  sw.d = Math.max(0, dx - 12); if (sw.d > 84) sw.d = 84 + (sw.d - 84) * .25;
  const ready = sw.d >= 64; if (ready && !sw.ready) navigator.vibrate?.(8); sw.ready = ready;
  sw.li.classList.toggle('ready', ready); sw.li.style.setProperty('--sx', sw.d + 'px');
});
for (const ev of ['pointerup', 'pointercancel']) view.addEventListener(ev, e => {
  const s = sw; sw = null; if (!s?.on) return;
  s.li.classList.remove('swiping'); s.li.style.setProperty('--sx', '0px'); setTimeout(() => s.li.classList.remove('ready'), 200);
  if (e.type === 'pointerup' && s.ready) { const b = $('[data-queue]', s.li); if (addToQueue(b.dataset.queue)) fly(b); }
});

/* ---------- input ---------- */
const acts = { toggle, next: () => next(), prev, shuffle: toggleShuffle, repeat: toggleRepeat, close: closePlayer, queue: () => queueEl.hidden ? openQueue() : closeQueue() };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.like) { toggleLike(b.dataset.like); if (likes.includes(b.dataset.like)) confetti(b); return; }
  if (b.dataset.queue) { const id = b.dataset.queue; if (S.added.includes(id)) { S.added = S.added.filter(x => x !== id); saveSpot(); paintModes(); return toast('Removed from queue'); } if (addToQueue(id)) fly(b); return; }
  if (b.dataset.qx) { S.added.splice(+b.dataset.qx, 1); saveSpot(); return paintModes(); }
  if (b.dataset.qa) { S.added.unshift(...S.added.splice(+b.dataset.qa, 1)); return next(); }
  if (b.dataset.qu) { S.i = +b.dataset.qu; return load(); }
  if (b.dataset.recent) { if (cur()?.id === b.dataset.recent) return openPlayer(); return playFrom([b.dataset.recent], b.dataset.recent, 'Recently played'); }
  if (b.dataset.act) return acts[b.dataset.act]();
  if (b.classList.contains('bar-open')) return openPlayer();
  if (b.dataset.playlist) { const l = listById.get(b.dataset.playlist); if (!('mix' in b.dataset) && isOn(l)) return toggle(); return playFrom(l.tracks.map(t => t.id), null, l.name, 'mix' in b.dataset); }
  if (b.dataset.id) { if (cur()?.id === b.dataset.id) return openPlayer(); playFrom(shownName === 'Search' ? [b.dataset.id] : shown.map(t => t.id), b.dataset.id, shownName); }
});
$$('[data-seek]').forEach(s => {
  s.addEventListener('input', () => { seeking = true; paintTime(s.value / 1000 * duration()); });
  s.addEventListener('change', () => { const t = s.value / 1000 * duration(); seeking = false; if (audio.readyState) audio.currentTime = t; else resumeAt = t; paintTime(); });
});
const vol = $('#volume'); const setVol = v => { audio.volume = v / 100; vol.value = v; vol.style.setProperty('--p', v + '%'); };
setVol(store.get('vol') ?? 100); vol.addEventListener('input', () => { setVol(+vol.value); store.set('vol', +vol.value); });
let tabbing = false; addEventListener('pointerdown', () => { tabbing = false; }, true);
addEventListener('keydown', e => {
  if (e.key === 'Tab') tabbing = true;
  if (e.key === 'Escape' && isOpen()) return queueEl.hidden ? closePlayer() : closeQueue();
  if (!cur() || e.target.closest('.search') || (tabbing && e.target.closest('button,a'))) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) toggle(); } else if (e.target.closest('input,.grip')) return; else if (e.key === 'ArrowRight') audio.currentTime += 10; else if (e.key === 'ArrowLeft') audio.currentTime -= 10;
});

/* ---------- go: pick up where she left off ---------- */
if (history.state) history.replaceState(null, '');
render(); paintModes();
const spot = store.get('spot');
if (spot?.queue?.length && spot.queue.every(id => byId.has(id)) && spot.queue[spot.i]) { Object.assign(S, { base: spot.base, queue: spot.queue, added: (spot.added || []).filter(id => byId.has(id)), i: spot.i, from: spot.from, mixFrom: spot.mixFrom ?? null }); load(false, spot.t || 0); }

/* once the first screen is up, fetch the rest of the small pictures so every list opens with its photos in place */
const early = [...new Set([...lib.tracks, ...Object.values(lib.covers || {})].filter(x => x.photo).map(x => pic(x, 's')))], held = [];
const fetchEarly = () => { const u = early.shift(); if (!u) return; const i = new Image(); held.push(i); i.onload = i.onerror = fetchEarly; i.src = u; };
const startEarly = () => { for (let k = 0; k < 4; k++) fetchEarly(); };
if (document.readyState === 'complete') startEarly(); else addEventListener('load', startEarly);
