import './discovery.mjs';
import './learning.mjs';
import './connections-manifest.mjs';
import './connections.mjs';
import './books-manifest.mjs';
import './books.mjs';
import { rotation, validateRelease, localDay } from './core.mjs';
const release = new URL(import.meta.url).pathname.split('/').at(-2);
// 호성튜브 화면 코드. 프레임워크 없이 작성했다.
// 모든 주소는 상대 경로라서 프록시 하위 경로에서도 동작한다.
'use strict';

const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const STORE_KEY = 'hosungtube:public:restored:v1';
const BACKUP_SCHEMA = 'hosungtube.backup/v1';
const HISTORY_MAX = 300;

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const thumbUrl = (id, q = 'mqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
const ytUrl = (id) => ID_RE.test(id) ? `https://www.youtube.com/watch?v=${id}` : '#';

// ───────── 저장소 (이 브라우저에만) ─────────
const storage = (() => {
  let ok = true;
  try { const k = '__ht_test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); } catch { ok = false; }
  return {
    ok,
    read() {
      if (!ok) return null;
      try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch { return null; }
    },
    write(v) {
      if (!ok) return false;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); return true; } catch { return false; }
    },
  };
})();

// saved: 사용자가 나중에·즐겨찾기·기록에 넣은 "서버에서만 온 영상"(시작 목록·직접 추가가 아닌 영상)의 최소 재생 정보.
// 추천이 내려가도 사용자의 저장 목록에서 영상이 사라지지 않게 한다. 추천 이유·글·근거는 담지 않는다.
function emptyStore() { return { added: [], later: [], favorites: [], history: [], saved: {} }; }
const SAVED_MAX = 800;
const SAVED_FIELDS = ['id', 'title', 'channel', 'channelId', 'category', 'durationSeconds', 'publishDate', 'viewCount', 'viewCountAt'];
/** 영상 정보에서 재생에 필요한 칸만 남긴다(주소·추천 내용 같은 다른 칸은 버린다). */
function savedSnapshot(v) {
  const c = sanitizeVideo(v);
  if (!c) return null;
  const o = Object.fromEntries(SAVED_FIELDS.map((k) => [k, c[k]]));
  o.savedAt = typeof v.savedAt === 'string' && !Number.isNaN(Date.parse(v.savedAt)) ? v.savedAt.slice(0, 40) : new Date().toISOString();
  return o;
}
function sanitizeSaved(raw, keepIds) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, SAVED_MAX * 2)) {
    if (!ID_RE.test(k) || !v || v.id !== k || !keepIds.has(k)) continue;
    const c = savedSnapshot(v);
    if (c) out[k] = c;
  }
  return out;
}
const listedIds = (st) => new Set([...st.later, ...st.favorites, ...st.history.map((h) => h.id)]);

function sanitizeVideo(v, sourceFallback = 'manual') {
  if (!v || typeof v !== 'object' || !ID_RE.test(v.id || '') || typeof v.title !== 'string' || !v.title.trim()) return null;
  const num = (x) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : null);
  const date = (x) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(0, 10) : null);
  return {
    id: v.id,
    title: v.title.trim().slice(0, 300),
    channel: typeof v.channel === 'string' ? v.channel.slice(0, 120) : '알 수 없는 채널',
    channelId: typeof v.channelId === 'string' && /^UC[A-Za-z0-9_-]{22}$/.test(v.channelId) ? v.channelId : null,
    category: ['ai', 'dev', 'science', 'etc'].includes(v.category) ? v.category : 'etc',
    durationSeconds: Number.isInteger(v.durationSeconds) && v.durationSeconds > 0 && v.durationSeconds <= 604800 ? v.durationSeconds : null,
    publishDate: date(v.publishDate),
    viewCount: num(v.viewCount),
    viewCountAt: date(v.viewCountAt),
    addedAt: typeof v.addedAt === 'string' ? v.addedAt : new Date().toISOString(),
    source: typeof v.source === 'string' ? v.source.slice(0, 40) : sourceFallback,
  };
}

function sanitizeStore(raw) {
  const s = emptyStore();
  if (!raw || typeof raw !== 'object') return s;
  const seen = new Set();
  for (const v of Array.isArray(raw.added) ? raw.added : []) {
    const c = sanitizeVideo(v);
    if (c && !seen.has(c.id)) { seen.add(c.id); s.added.push(c); }
  }
  const ids = (a) => [...new Set((Array.isArray(a) ? a : []).filter((x) => typeof x === 'string' && ID_RE.test(x)))];
  s.later = ids(raw.later);
  s.favorites = ids(raw.favorites);
  s.history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((h) => h && ID_RE.test(h.id || '') && typeof h.at === 'string' && !Number.isNaN(Date.parse(h.at)))
    .map((h) => ({ id: h.id, at: h.at }))
    .slice(0, HISTORY_MAX);
  s.saved = sanitizeSaved(raw.saved, listedIds(s)); // v1 이전 저장값에는 saved가 없다 → 빈 값
  return s;
}

let store = sanitizeStore(storage.read());
if (!storage.read()) {
  try {
    const old = sanitizeStore(JSON.parse(localStorage.getItem('hosungtube:v1') || '{}'));
    const published = sanitizeStore(JSON.parse(localStorage.getItem('hosungtube:public:v1') || '{}'));
    store = old;
    store.favorites = [...new Set([...old.favorites, ...published.favorites])];
    const history = new Map();
    for (const h of [...old.history, ...published.history]) if (!history.has(h.id) || history.get(h.id).at < h.at) history.set(h.id, h);
    store.history = [...history.values()].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,HISTORY_MAX);
  } catch { /* Existing storage keys are never rewritten. */ }
}
function save() {
  if (!storage.write(store)) showStorageNotice();
}
function showStorageNotice() {
  const n = $('#storageNotice');
  n.textContent = '이 브라우저에서 저장 공간을 쓸 수 없습니다. 나중에 볼 목록과 기록은 이 창을 닫으면 사라집니다.';
  n.hidden = false;
}

// ───────── 상태 ─────────
const DEFAULTS = { q: '', cat: 'all', channel: 'all', sort: 'default', shelf: 'recommended' };
const state = { ...DEFAULTS, seed: [], recs: [], catalog: null, catalogError: null, categories: [], meta: null, loadError: null, loaded: false, watchId: null };
const CAT_LABEL = { ai: 'AI·LLM', dev: '개발', science: '과학', etc: '기타' };

// 영상 목록 = 시작 목록(예시) + AI교양 추천(서버 카탈로그) + 이 브라우저에서 직접 추가한 영상
function allVideos() {
  const map = new Map();
  for (const v of state.seed) map.set(v.id, { ...v, origin: 'seed' });
  for (const r of state.recs) {
    const ex = map.get(r.video.id);
    if (ex) ex.rec = r;
    else { const v = sanitizeVideo({ ...r.video, source: 'wiki' }); if (v) map.set(v.id, { ...v, origin: 'wiki', rec: r }); }
  }
  if (state.catalog?.schema==='hosungtube.static/v1' && state.recs.length) {
    for (const v of Home.books()) if (!map.has(v.id)) map.set(v.id,v);
  }
  for (const v of store.added) if (!map.has(v.id)) map.set(v.id, { ...v, origin: 'added' });
  // 저장 목록에만 남은 영상: 추천 표시 없이 재생만 할 수 있게 둔다.
  for (const v of Object.values(store.saved)) if (!map.has(v.id)) map.set(v.id, { ...v, origin: 'saved' });
  return [...map.values()];
}
const recText = (r) => (r ? ` ${r.headline} ${r.articles.map((a) => `${a.title} ${a.episode != null ? a.episode + '편' : ''}`).join(' ')}` : '');
const byId = (id) => allVideos().find((v) => v.id === id) || null;
const viewVideo = (id) => byId(id) || globalThis.Books?.video(id) || null;

function normalize(s) { return String(s || '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim(); }

function filtered() {
  const all = allVideos();
  let list;
  const pick = (ids) => ids.map((id) => all.find((v) => v.id === id)).filter(Boolean);
  switch (state.shelf) {
    case 'later': list = pick(store.later); break;
    case 'favorites': list = pick(store.favorites); break;
    case 'history': list = pick([...new Set(store.history.map((h) => h.id))]); break;
    case 'added': list = all.filter((v) => v.origin === 'added').reverse(); break;
    case 'recommended': list = Learning.ordered(state.recs,viewedIds()).map((r) => all.find((v) => v.id === r.video.id)).filter(Boolean); break;
    case 'starter': list = all.filter((v) => v.origin === 'seed'); break;
    default: list = all;
  }
  if (state.shelf === 'recommended' && state.catalog?.schema==='hosungtube.static/v1' && state.recs.length) {
    const books=all.filter(v=>v.book);
    books.forEach((v,i)=>list.splice(3+i*6,0,v));
  }
  if (state.cat !== 'all') list = list.filter((v) => v.category === state.cat);
  if (state.channel !== 'all') list = list.filter((v) => v.channel === state.channel);
  const terms = normalize(state.q).split(' ').filter(Boolean);
  if (terms.length) list = list.filter((v) => { const hay = normalize(v.title + ' ' + v.channel + recText(v.rec) + (v.book ? ` ${v.book.title} ${v.book.author}` : '')); return terms.every((t) => hay.includes(t)); });
  const cmpNull = (a, b, f) => (a == null) - (b == null) || f();
  const sorters = {
    newest: (a, b) => cmpNull(a.publishDate, b.publishDate, () => (b.publishDate || '').localeCompare(a.publishDate || '')),
    oldest: (a, b) => cmpNull(a.publishDate, b.publishDate, () => (a.publishDate || '').localeCompare(b.publishDate || '')),
    views: (a, b) => cmpNull(a.viewCount, b.viewCount, () => b.viewCount - a.viewCount),
    short: (a, b) => cmpNull(a.durationSeconds, b.durationSeconds, () => a.durationSeconds - b.durationSeconds),
    long: (a, b) => cmpNull(a.durationSeconds, b.durationSeconds, () => b.durationSeconds - a.durationSeconds),
    title: (a, b) => a.title.localeCompare(b.title, 'ko'),
  };
  if (sorters[state.sort]) list = [...list].sort(sorters[state.sort]);
  return state.shelf === 'recommended' && isDefaultFilters() ? Home.arrange(list) : list;
}

// ───────── 형식 ─────────
function fmtDur(s) {
  if (s == null) return '';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}
function fmtDurLong(s) {
  if (s == null) return '';
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h}시간 ${m}분` : `${Math.max(1, m)}분`;
}
function fmtViews(n) {
  if (n == null) return '';
  if (n >= 1e8) return `조회수 ${(n / 1e8).toFixed(1).replace(/\.0$/, '')}억회`;
  if (n >= 1e4) return `조회수 ${(n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '')}만회`;
  if (n >= 1e3) return `조회수 ${(n / 1e3).toFixed(1).replace(/\.0$/, '')}천회`;
  return `조회수 ${n}회`;
}
function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return `${y}년 ${m}월 ${day}일`;
}
function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function relDate(d) {
  if (!d) return '';
  const days = Math.floor((Date.now() - Date.parse(d + 'T00:00:00Z')) / 864e5);
  if (days < 1) return '오늘';
  if (days < 7) return `${days}일 전`;
  if (days < 31) return `${Math.floor(days / 7)}주 전`;
  if (days < 365) return `${Math.floor(days / 30)}개월 전`;
  return `${Math.floor(days / 365)}년 전`;
}
const viewedIds = () => new Set(store.history.map((h) => h.id));

// ───────── 아이콘 ─────────
const ICON = {
  later: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 3v4.6l3.4 2-1 1.7L11 12.7V7h2Z"/></svg>',
  fav: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Zm0 4.5-1.5 3.1-3.4.5 2.5 2.4-.6 3.4 3-1.6 3 1.6-.6-3.4 2.5-2.4-3.4-.5L12 7.5Z"/></svg>',
  favOn: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>',
  del: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Z"/></svg>',
  ext: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3ZM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/></svg>',
  tv: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2v9h16V7H4Zm6 1.5 5 3-5 3v-6Z"/></svg>',
  play: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 5v14l11-7L8 5Z"/></svg>',
  pause: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 5h4v14H7V5Zm6 0h4v14h-4V5Z"/></svg>',
};

function thumbHTML(v, q) {
  return `<div class="thumb"><img src="${thumbUrl(v.id, q)}" alt="" loading="lazy" decoding="async" data-thumb><span class="dur">${v.durationSeconds != null ? fmtDur(v.durationSeconds) : '길이 정보 없음'}</span></div>`;
}
// 썸네일을 못 불러오면 대체 그림 대신 "썸네일 없음"이라고 적는다.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img instanceof HTMLImageElement && img.hasAttribute('data-thumb')) {
    if (img.src.endsWith('/maxresdefault.jpg')) {
      img.src = img.src.replace('/maxresdefault.jpg','/mqdefault.jpg');
      return;
    }
    const box = document.createElement('span');
    box.className = 'noimg';
    box.textContent = '썸네일을 불러오지 못했습니다';
    img.replaceWith(box);
  }
}, true);

const imageObserver = new MutationObserver(records=>{
  for(const record of records) for(const added of record.addedNodes) {
    if(!(added instanceof Element)) continue;
    const imgs = added.matches('img[data-thumb]') ? [added] : [...added.querySelectorAll('img[data-thumb]')];
    for(const img of imgs) setTimeout(()=>{
      if(!img.isConnected || img.complete && img.naturalWidth) return;
      const box=img.closest('.thumb');
      if(box && !box.querySelector('.noimg')) { const fallback=document.createElement('span'); fallback.className='noimg thumb-delay'; fallback.textContent='썸네일 응답이 늦습니다. 제목으로 영상을 열 수 있습니다.'; box.append(fallback); }
    },8000);
  }
});
imageObserver.observe(document.body,{childList:true,subtree:true});
document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement && e.target.hasAttribute('data-thumb')) e.target.closest('.thumb')?.querySelector('.thumb-delay')?.remove();},true);

// ───────── 목록 그리기 ─────────
function renderShelves() {
  const all = allVideos();
  const items = [
    ['recommended', '추천', state.recs.length + all.filter(v=>v.book).length],
    ['all', '전체 목록', all.length],
    ['later', '나중에 볼 영상', store.later.length],
    ['favorites', '즐겨찾기', store.favorites.length],
    ['history', '열어 본 기록', new Set(store.history.map((h) => h.id)).size],
    ['added', '직접 추가한 영상', store.added.length],
  ];
  $('#shelves').innerHTML = items.map(([k, label, n]) =>
    `<button type="button" class="shelf" data-shelf="${k}" aria-pressed="${state.shelf === k}">${label}${['recommended','all'].includes(k)?'':`<span class="n">${n}</span>`}</button>`).join('');
}

function renderCats() {
  const cats = [{ key: 'all', label: '전체 분야' }, ...state.categories];
  if (store.added.some((v) => v.category === 'etc') && !cats.some((c) => c.key === 'etc')) cats.push({ key: 'etc', label: '기타' });
  $('#cats').innerHTML = cats.map((c) => `<button type="button" class="chip" data-cat="${esc(c.key)}" aria-pressed="${state.cat === c.key}">${esc(c.label)}</button>`).join('');
}

function renderChannelSelect() {
  const sel = $('#channelSel');
  const names = [...new Set(allVideos().map((v) => v.channel))].sort((a, b) => a.localeCompare(b, 'ko'));
  if (state.channel !== 'all' && !names.includes(state.channel)) state.channel = 'all';
  sel.innerHTML = `<option value="all">모든 채널</option>` + names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  sel.value = state.channel;
}

function isDefaultFilters() {
  return state.q === DEFAULTS.q && state.cat === DEFAULTS.cat && state.channel === DEFAULTS.channel && state.sort === DEFAULTS.sort;
}

function cardHTML(v, viewed, compact = false) {
  const later = store.later.includes(v.id), fav = store.favorites.includes(v.id);
  const meta = [v.publishDate ? `<span title="${fmtDate(v.publishDate)}">${relDate(v.publishDate)}</span>` : '', v.viewCount != null ? `<span>${fmtViews(v.viewCount)}</span>` : '']
    .filter(Boolean).join(' · ');
  return `<article class="card${v.feature ? ' feature f'+v.feature : ''}${viewed ? ' seen' : ''}" data-id="${v.id}">
    ${v.feature ? `<a class="words" href="#/watch/${v.id}">${Home.caption(v)}</a>` : ''}
    <a class="media" href="#/watch/${v.id}" aria-label="${esc(v.title)} 재생 (${esc(v.channel)}${v.durationSeconds != null ? ', ' + fmtDurLong(v.durationSeconds) : ''})">
      ${thumbHTML(v, v.feature ? 'maxresdefault' : 'mqdefault')}
      <span class="badges">${v.rec ? '<span class="badge rec">AI교양 추천</span>' : ''}${globalThis.Books?.has(v.id) ? '<span class="badge book">책</span>' : ''}${viewed ? '<span class="badge">열어 봄</span>' : ''}${v.origin === 'added' ? '<span class="badge acc">직접 추가</span>' : ''}</span>
      <h3>${esc(v.title)}</h3>
    </a>
    <p class="meta"><span class="ch">${esc(v.channel)}${Home.language(v.id)}</span> · ${esc(CAT_LABEL[v.category] || '기타')}${meta ? '<br>' + meta : ''}</p>
    ${v.rec ? `<p class="why-line"><span class="why-k">왜?</span> ${esc(v.rec.headline)}</p><p class="why-arts">${v.rec.articles.map((a) => `<span>AI교양 ${a.episode != null ? esc(a.episode) + '편' : esc(a.title)}</span>`).join('')}</p>` : ''}
    ${globalThis.Books?.cardLine(v.id) || ''}
    ${compact ? `<details class="actions"><summary aria-label="${esc(v.title)} 설명과 저장">•••</summary>${Home.description(v)}` : ''}
    <div class="card-acts">
      <button type="button" class="ibtn" data-act="later" aria-pressed="${later}" aria-label="나중에 볼 영상${later ? '에서 빼기' : '에 넣기'}: ${esc(v.title)}">${ICON.later}<span>${later ? '나중에 보기 취소' : '나중에'}</span></button>
      <button type="button" class="ibtn" data-act="fav" aria-pressed="${fav}" aria-label="즐겨찾기${fav ? ' 해제' : ''}: ${esc(v.title)}">${fav ? ICON.favOn : ICON.fav}<span>${fav ? '즐겨찾기됨' : '즐겨찾기'}</span></button>
      ${v.origin === 'added' ? `<button type="button" class="ibtn del" data-act="remove" aria-label="직접 추가한 영상 삭제: ${esc(v.title)}">${ICON.del}<span>삭제</span></button>` : ''}
    </div>
    ${compact ? '</details>' : ''}
  </article>`;
}

function renderGrid() {
  Learning.update({ recs: () => state.recs, catalog: () => state.catalog, refresh: () => { renderGrid(); daily=null;usedDaily.clear();pickDaily(); }, card: id => { const v=viewVideo(id); return v ? cardHTML(v, viewedIds().has(id)) : ''; } });
  const grid = $('#grid');
  grid.setAttribute('aria-busy', String(!state.loaded));
  $('#resetBtn').disabled = isDefaultFilters();
  if (!state.loaded) return;
  if (state.loadError && (state.shelf === 'starter' || state.shelf === 'all' || !allVideos().length) && state.shelf !== 'recommended') {
    grid.innerHTML = `<div class="error-box" role="alert"><h2>시작 목록을 불러오지 못했습니다</h2><p>${esc(state.loadError)}</p><button type="button" class="btn" id="retryLoad">다시 시도</button></div>`;
    $('#count').textContent = '';
    return;
  }
  const list = filtered();
  const shelfName = { recommended: '추천', starter: '시작 목록(예시)', all: '전체', later: '나중에 볼 영상', favorites: '즐겨찾기', history: '열어 본 기록', added: '직접 추가' }[state.shelf];
  if (state.shelf === 'recommended' && state.catalogError) {
    grid.innerHTML = `<div class="error-box" role="alert"><h2>AI교양 추천 목록을 불러오지 못했습니다</h2><p>${esc(state.catalogError)}</p><p class="row center"><button type="button" class="btn" id="retryLoad">다시 시도</button></p></div>`;
    $('#count').textContent = '';
    return;
  }
  const context = [shelfName, state.cat !== 'all' && CAT_LABEL[state.cat],
    state.channel !== 'all' && state.channel, state.sort !== 'default' && $('#sortSel').selectedOptions[0].textContent];
  $('#count').textContent = state.shelf === 'recommended' && isDefaultFilters() ? ''
    : context.filter(Boolean).join(' / ') + ' — 영상 ' + list.length + '개';
  if (!list.length) {
    const shelfEmpty = state.shelf !== 'all' && isDefaultFilters();
    const msg = shelfEmpty ? {
      later: ['나중에 볼 영상이 없습니다', '영상 아래 점 세 개를 누르고 나중에 보기를 선택하세요.'],
      favorites: ['즐겨찾기한 영상이 없습니다', '영상 아래 점 세 개를 누르고 즐겨찾기를 선택하세요.'],
      history: ['열어 본 영상이 없습니다', '영상을 열면 이 브라우저에 기록이 남습니다.'],
      added: ['직접 추가한 영상이 없습니다', '백업과 복원에서 저장한 영상 목록을 불러올 수 있습니다.'],
      recommended: ['아직 공개된 AI교양 추천이 없습니다', '영상을 추가하면 여기에 표시됩니다.'],
      starter: ['시작 목록이 비어 있습니다', '다른 목록을 선택해 주세요.'],
    }[state.shelf] : ['조건에 맞는 영상이 없습니다', '검색어를 바꾸거나 필터를 초기화해 보세요.'];
    grid.innerHTML = `<div class="empty"><h2>${msg[0]}</h2><p>${msg[1]}</p>${shelfEmpty ? '' : '<button type="button" class="btn" data-reset>필터 초기화</button>'}</div>`;
    return;
  }
  const viewed = viewedIds();
  grid.innerHTML = list.map(v => cardHTML(v, viewed.has(v.id), true)).join('');
}

function renderEvidenceStatus() {
  const failed = !!(state.catalogError || state.loadError);
  const disclosure = document.querySelector('.source-details');
  if (failed) {
    disclosure.open = true;
    disclosure.dataset.error = 'true';
    document.querySelector('#watch').before(disclosure);
  } else if (disclosure.dataset.error) {
    delete disclosure.dataset.error;
    disclosure.open = false;
    document.querySelector('.foot').append(disclosure);
  }
  $('#evidenceStatus').setAttribute('role', failed ? 'alert' : 'status');

  const el = $('#evidenceStatus');
  el.textContent = state.catalogError || '';
}
function renderProvenance() {
  $('#provenance').textContent = Learning.selection;
}

function render() {
  renderEvidenceStatus();
  renderShelves();
  renderCats();
  renderChannelSelect();
  $('#sortSel').value = state.sort;
  if ($('#q').value !== state.q) $('#q').value = state.q;
  renderGrid();
  if (state.watchId) renderWatchSide();
}

// ───────── 데이터 불러오기 ─────────
async function loadCatalog() {
  state.catalogError = null;
  try {
    const res = await fetch(new URL('./catalog.json',import.meta.url),{cache:'no-cache'});
    if (!res.ok) throw Error('추천 데이터를 불러오지 못했습니다.');
    const bytes = await res.arrayBuffer();
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
    if (digest !== '62fb21984a80b54bfd77b47f8fa80e04fc236986690375a67f7ef16aa32a63ee') throw Error('영상 목록을 확인할 수 없습니다. 새로고침해 주세요.');
    state.catalog = validateRelease(JSON.parse(new TextDecoder().decode(bytes)),release);
    state.recs = state.catalog.recommendations.map(r=>({...r,articles:r.articles.map(a=>({...a,episode:Number(/^aig-(\d+)$/.exec(a.articleKey)?.[1]) || null}))}));
  } catch(e) { state.catalog = null; state.recs = []; state.catalogError = '영상 목록을 확인할 수 없습니다. 새로고침해 주세요.'; }
}
async function loadSeed() {
  await loadCatalog();
  state.categories = Object.entries(CAT_LABEL).map(([key,label])=>({key,label}));
  state.loaded = true;
  renderProvenance(); render(); refreshDay(); route();
}

// ───────── 목록·시청 기록 조작 ─────────
/** 서버에서만 온 영상(추천)을 저장 목록에 넣을 때 최소 재생 정보를 이 브라우저에 남긴다. */
function rememberVideo(id) {
  const v = viewVideo(id);
  if (!v || (v.origin !== 'wiki' && v.origin !== 'saved' && v.origin !== 'book')) return;
  const snap = savedSnapshot({ ...v, savedAt: store.saved[id]?.savedAt });
  if (snap) store.saved[id] = snap;
}
/** 어느 목록에도 없는 영상의 저장 정보는 지운다(사용자가 저장한 것만 남긴다). */
function pruneSaved() {
  const keep = listedIds(store);
  for (const k of Object.keys(store.saved)) if (!keep.has(k)) delete store.saved[k];
}
function toggleIn(listName, id) {
  const a = store[listName];
  const i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1); else { a.unshift(id); rememberVideo(id); }
  pruneSaved();
  save();
  return i < 0;
}
function recordView(id) {
  rememberVideo(id);
  store.history = [{ id, at: new Date().toISOString() }, ...store.history.filter((h) => h.id !== id)].slice(0, HISTORY_MAX);
  pruneSaved();
  save();
}

let toastTimer;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">되돌리기</button>' : ''}`;
  t.hidden = false;
  if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 2600);
}

function removeAdded(id) {
  const i = store.added.findIndex((v) => v.id === id);
  if (i < 0) return;
  const [removed] = store.added.splice(i, 1);
  save();
  render();
  toast('직접 추가한 영상을 삭제했습니다', () => { store.added.splice(i, 0, removed); save(); render(); });
}

// ───────── 플레이어 ─────────
// YouTube IFrame API를 쓰면 다음 영상 자동 재생·오류 감지가 된다. API를 못 불러오면 기본 iframe으로 보여 준다.
let ytPromise = null;
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytPromise) return ytPromise;
  ytPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 8000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { clearTimeout(timer); reject(new Error('load error')); };
    document.head.append(s);
  }).catch((e) => { ytPromise = null; throw e; });
  return ytPromise;
}

const YT_ERRORS = {
  2: '영상 ID가 올바르지 않습니다.',
  5: '이 브라우저에서 영상을 재생하지 못했습니다.',
  100: '영상을 찾을 수 없습니다. 삭제되었거나 비공개일 수 있습니다.',
  101: '영상 게시자가 다른 사이트에서의 재생을 막았습니다.',
  150: '영상 게시자가 다른 사이트에서의 재생을 막았습니다.',
  153: 'YouTube가 이 페이지의 재생 요청을 받아들이지 않았습니다.',
};

/**
 * host 안에 플레이어를 만든다. 반환값: { kind: 'api'|'iframe', player?, destroy() }
 * opts: { autoplay, onEnded, onError(code,msg), onState(state), onAutoplayBlocked() }
 */
const PLAYBACK_KEY = 'hosungtube:playback:v1';
let playbackMode = 'youtube';
try { if (localStorage.getItem(PLAYBACK_KEY) === 'privacy') playbackMode = 'privacy'; } catch { /* 이 탭에서만 유지 */ }

function syncPlaybackControl() {
  $('#privacyPlayback').setAttribute('aria-checked', String(playbackMode === 'privacy'));
  $('#playbackState').textContent = playbackMode === 'privacy' ? '켜짐' : '꺼짐';
}
syncPlaybackControl();
$('#privacyPlayback').addEventListener('click', () => changePlaybackMode(playbackMode === 'privacy' ? 'youtube' : 'privacy'));

function playbackPosition(p) {
  try { const n = p?.player?.getCurrentTime?.(); return Number.isFinite(n) && n >= 0 ? n : 0; } catch { return 0; }
}

function changePlaybackMode(value) {
  const next = value === 'youtube' ? 'youtube' : 'privacy';
  if (next === playbackMode) return;
  const watchStart = playbackPosition(watchPlayer), tvStart = playbackPosition(tv.player);
  playbackMode = next;
  try { localStorage.setItem(PLAYBACK_KEY, next); } catch { toast('재생 방식은 이 탭에서만 유지됩니다. 브라우저 저장소에 저장하지 못했습니다'); }
  if (state.watchId) openWatch(state.watchId, watchStart);
  if (tv.open) tvLoad(tvStart);
  syncPlaybackControl();
}

async function mountPlayer(host, id, opts = {}) {
  host._cancelPlayback?.();
  host.innerHTML = '';
  const embedHost = playbackMode === 'youtube' ? 'https://www.youtube.com' : 'https://www.youtube-nocookie.com';
  const slot = document.createElement('div');
  host.append(slot);
  let destroyed = false, timer = null, status = 'loading';
  let apiPlayer = null;
  const cancel = () => {
    destroyed = true; clearTimeout(timer);
    try { apiPlayer?.destroy(); } catch { /* 이미 제거된 플레이어 */ }
    slot.remove(); frame.remove();
  };
  host._cancelPlayback = cancel;
  const active = () => !destroyed && host._cancelPlayback === cancel && host.isConnected && host.contains(frame);
  const frame = document.createElement('iframe');
  frame.title = 'YouTube 영상 플레이어';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  const params = new URLSearchParams({ rel: '0', playsinline: '1', origin: location.origin,
    ...(opts.autoplay ? { autoplay: '1' } : {}), ...(opts.start ? { start: String(Math.floor(opts.start)) } : {}) });
  const waiting = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (active() && status === 'loading') opts.onLoading?.(); }, 12000);
  };
  try {
    const YT = await loadYT();
    if (destroyed || !slot.isConnected || !host.isConnected) return null;
    params.set('enablejsapi', '1');
    frame.src = `${embedHost}/embed/${id}?${params}`;
    slot.replaceWith(frame);
    const player = new YT.Player(frame, {
      events: {
        onReady: () => { if (active() && status === 'loading') waiting(); },
        onAutoplayBlocked: () => {
          if (!active() || status === 'error') return;
          clearTimeout(timer);
          status = 'blocked';
          opts.onAutoplayBlocked?.();
        },
        onStateChange: (e) => {
          if (!active()) return;
          if (e.data === 1) { status = 'playing'; clearTimeout(timer); }
          opts.onState?.(e.data);
          if (e.data === 0) opts.onEnded?.();
        },
        onError: (e) => {
          if (!active()) return;
          status = 'error';
          clearTimeout(timer);
          opts.onError?.(e.data, YT_ERRORS[e.data] || `재생 오류가 났습니다 (코드 ${e.data}).`);
        },
      },
    });
    apiPlayer = player;
    waiting();
    return { kind: 'api', player, isActive: active, destroy: cancel };
  } catch {
    clearTimeout(timer);
    if (destroyed || !host.isConnected || (!slot.isConnected && !host.contains(frame))) return null;
    params.delete('enablejsapi');
    frame.src = `${embedHost}/embed/${id}?${params}`;
    if (slot.isConnected) slot.replaceWith(frame);
    opts.onFallback?.();
    return { kind: 'iframe', isActive: active, destroy: cancel };
  }
}

function seekWatch(sec) {
  const p = watchPlayer;
  if (p?.kind === 'api' && typeof p.player?.seekTo === 'function') {
    try { p.player.seekTo(sec, true); p.player.playVideo?.(); toast(`${fmtDur(sec)}부터 재생합니다`); return; } catch { /* 아래로 */ }
  }
  // 기본 플레이어거나 아직 준비 전이면 시작 위치를 넣어 다시 만든다.
  const host = $('#wPlayer');
  if (!host || !state.watchId) return;
  if (watchPlayer) { watchPlayer.destroy(); watchPlayer = null; }
  const id = state.watchId;
  mountPlayer(host, id, { autoplay: true, start: sec }).then((np) => { if (state.watchId === id && np?.isActive()) watchPlayer = np; else np?.destroy(); });
  toast(`${fmtDur(sec)}부터 재생합니다`);
}

// ───────── 재생 화면 ─────────
let watchPlayer = null;
function upNextList(id) {
  const list = filtered();
  const i = list.findIndex((v) => v.id === id);
  const rest = i >= 0 ? [...list.slice(i + 1), ...list.slice(0, i)] : list.filter((v) => v.id !== id);
  return rest.slice(0, 8);
}

function renderWatchSide() {
  const side = $('#upnext');
  if (!side) return;
  const v = viewVideo(state.watchId);
  const next = upNextList(state.watchId);
  side.innerHTML = `<h2>이어서 볼 영상</h2>${next.length ? `<ol>${next.map((n) => `<li><a class="mini" href="#/watch/${n.id}">${thumbHTML(n, 'mqdefault')}<div><h3>${esc(n.title)}</h3><p>${esc(n.channel)}</p></div></a></li>`).join('')}</ol>` : '<p class="help">지금 필터에 맞는 다른 영상이 없습니다.</p>'}`;
  if (v) {
    const later = store.later.includes(v.id), fav = store.favorites.includes(v.id);
    const lb = $('#wLater'), fb = $('#wFav');
    if (lb) { lb.setAttribute('aria-pressed', later); lb.lastChild.textContent = later ? '나중에 보기 취소' : '나중에 볼 영상'; }
    if (fb) { fb.setAttribute('aria-pressed', fav); fb.lastChild.textContent = fav ? '즐겨찾기됨' : '즐겨찾기'; }
  }
}

function openWatch(id, start = 0) {
  const sec = $('#watch');
  const v = viewVideo(id);
  if (watchPlayer) { watchPlayer.destroy(); watchPlayer = null; }
  state.watchId = id;
  if (!v) {
    sec.hidden = false;
    sec.innerHTML = `<div class="error-box" role="alert"><h2>목록에 없는 영상입니다</h2><p>주소가 잘못되었거나 직접 추가한 영상을 삭제했을 수 있습니다.</p><p><a class="btn" href="${ytUrl(esc(ID_RE.test(id) ? id : ''))}" target="_blank" rel="noopener noreferrer">YouTube에서 찾아보기</a> <a class="btn btn-ghost" href="#/">목록으로</a></p></div>`;
    return;
  }
  recordView(id);
  pickDaily();
  const meta = [
    `<a href="https://www.youtube.com/${v.channelId ? 'channel/' + v.channelId : 'results?search_query=' + encodeURIComponent(v.channel)}" target="_blank" rel="noopener noreferrer">${esc(v.channel)}</a>`,
    v.publishDate ? `${fmtDate(v.publishDate)} 게시` : '',
    v.durationSeconds != null ? fmtDurLong(v.durationSeconds) : '',
    v.viewCount != null ? `${fmtViews(v.viewCount)}${v.viewCountAt ? ` (${fmtDate(v.viewCountAt)} 기준)` : ''}` : '',
  ].filter(Boolean).join(' · ');
  sec.hidden = false;
  sec.innerHTML = `
    <div class="w-main">
      <div class="player-wrap" id="wPlayer" aria-label="영상 플레이어"></div>
      <h2 class="w-title" id="wTitle" tabindex="-1">${esc(v.title)}</h2>
      <div class="watch-info">
        <p class="w-meta">${meta}${Home.language(v.id)}</p>
        <nav aria-label="영상 이동">
          <button type="button" id="wPrev" aria-label="이전 영상">← 이전</button>
          <button type="button" id="wNext" aria-label="다음 영상">다음 →</button>
        </nav>
      </div>
      ${Home.watchQuote(v)}
      ${v.rec ? Learning.whyHTML(v.rec, fmtDur) : ''}
      ${globalThis.Books?.watchHTML(v.id) || ''}
      <div class="w-actions">
        <button type="button" id="wLater" aria-pressed="false"><span></span></button>
        <button type="button" id="wFav" aria-pressed="false"><span></span></button>
        <button type="button" id="wTv">TV 모드</button>
        <a class="forward" href="${ytUrl(v.id)}" target="_blank" rel="noopener noreferrer">YouTube에서 열기</a>
      </div>
    </div>
    <aside class="upnext" id="upnext" aria-label="이어서 볼 영상"></aside>`;
  renderWatchSide();
  const host = $('#wPlayer');
  const showMsg = (html, isError) => {
    $('.player-msg', host.parentElement)?.remove();
    const m = document.createElement('div');
    m.className = 'player-msg' + (isError ? ' error' : '');
    m.setAttribute('role', isError ? 'alert' : 'status');
    m.innerHTML = html;
    host.append(m);
  };
  mountPlayer(host, id, {
    autoplay: !tv.open, start,
    onLoading: () => showMsg('영상 준비가 지연되고 있습니다. 영상 안의 재생 버튼을 눌러 보거나 YouTube에서 열어 주세요.'),
    onAutoplayBlocked: () => showMsg('자동 재생이 차단되었습니다. 영상 안의 재생 버튼을 눌러 주세요.'),
    onState: (s) => { if (s === 1) $('.player-msg:not(.error)', host)?.remove(); },
    onError: (_c, msg) => showMsg(`<strong>${esc(msg)}</strong><span>YouTube 사이트에서는 볼 수 있을 수도 있습니다.</span><a class="btn btn-accent" href="${ytUrl(v.id)}" target="_blank" rel="noopener noreferrer">YouTube에서 열기</a>`, true),
    onFallback: () => showMsg('기본 플레이어에서는 다음 영상이 자동으로 재생되지 않습니다. 재생이 안 되면 "YouTube에서 열기"를 누르세요.'),
  }).then((p) => { if (state.watchId === id && p?.isActive()) watchPlayer = p; else p?.destroy(); });
  renderShelves();
}

function closeWatch() {
  if (watchPlayer) { watchPlayer.destroy(); watchPlayer = null; }
  state.watchId = null;
  const sec = $('#watch');
  sec.hidden = true;
  sec.innerHTML = '';
}

function stepWatch(dir) {
  const list = filtered();
  if (!list.length) return;
  const i = list.findIndex((v) => v.id === state.watchId);
  const n = list[(i < 0 ? 0 : i + dir + list.length) % list.length];
  location.hash = `#/watch/${n.id}`;
}

// ───────── TV 모드 ─────────
const tv = { open: false, queue: [], trail: [], pos: -1, shuffle: false, player: null, playing: false, lastFocus: null, errTimer: null };

function tvOpen(startId) {
  const list = filtered();
  tv.queue = (list.length ? list : allVideos()).map((v) => v.id);
  if (!tv.queue.length) { toast('재생할 영상이 없습니다'); return; }
  const first = startId && tv.queue.includes(startId) ? startId : (tv.shuffle ? tv.queue[Math.floor(Math.random() * tv.queue.length)] : tv.queue[0]);
  tv.trail = [first];
  tv.pos = 0;
  tv.open = true;
  tv.lastFocus = document.activeElement;
  if (watchPlayer) { try { watchPlayer.player?.pauseVideo?.(); } catch { /* 무시 */ } }
  $('#tv').hidden = false;
  document.body.classList.add('tv-open');
  $('#tvShuffle').setAttribute('aria-pressed', String(tv.shuffle));
  tvLoad();
  $('#tvClose').focus();
}

function tvClose() {
  if (!tv.open) return;
  tv.open = false;
  clearTimeout(tv.errTimer);
  tv.player?.destroy();
  tv.player = null;
  $('#tvPlayer')._cancelPlayback?.();
  $('#tvPlayer').innerHTML = '';
  $('#tv').hidden = true;
  document.body.classList.remove('tv-open');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  render();
  if (tv.lastFocus && tv.lastFocus !== document.body && document.contains(tv.lastFocus)) tv.lastFocus.focus(); else ($('.browse-tools').open ? $('#tvBtn') : $('.browse-tools > summary')).focus();
}

function tvCurrent() { return tv.trail[tv.pos]; }

function tvMsg(html) {
  const m = $('#tvMsg');
  if (!html) { m.hidden = true; m.innerHTML = ''; return; }
  m.innerHTML = html;
  m.hidden = false;
}

function tvSetPlaying(p) {
  tv.playing = p;
  const b = $('#tvPlay');
  b.innerHTML = p ? ICON.pause : ICON.play;
  b.setAttribute('aria-label', p ? '일시정지 (K)' : '재생 (K)');
}

function tvLoad(start = 0) {
  const id = tvCurrent();
  const v = byId(id);
  clearTimeout(tv.errTimer);
  tvMsg('');
  tvSetPlaying(false);
  $('#tvTitle').textContent = v ? v.title : id;
  $('#tvMeta').textContent = v ? [v.channel, v.durationSeconds != null ? fmtDurLong(v.durationSeconds) : '', v.publishDate ? fmtDate(v.publishDate) : ''].filter(Boolean).join(' · ') : '';
  const qi = tv.queue.indexOf(id);
  $('#tvPos').textContent = `${tv.shuffle ? '섞어서 보기' : '순서대로 보기'} · ${qi + 1} / ${tv.queue.length}`;
  $('#tvOpen').href = ytUrl(id);
  $('#tv').dataset.videoId = id;
  recordView(id);
  pickDaily();
  tv.player?.destroy();
  tv.player = null;
  $('#tvCatch').hidden = true;
  mountPlayer($('#tvPlayer'), id, {
    autoplay: true, start,
    onState: (s) => { if (s === 1) { tvSetPlaying(true); tvMsg(''); } else if (s === 2 || s === 0) tvSetPlaying(false); },
    onEnded: () => tvNext(),
    onLoading: () => tvMsg('영상 준비가 지연되고 있습니다. 재생 버튼을 눌러 보거나 YouTube에서 열어 주세요.'),
    onAutoplayBlocked: () => tvMsg('브라우저가 자동 재생을 막았습니다. <strong>K</strong> 키나 재생 버튼을 눌러 주세요.<div class="row"><button type="button" class="btn btn-accent" data-tv-play>재생</button></div>'),
    onError: (_c, msg) => {
      tvMsg(`<strong>${esc(msg)}</strong><br>5초 뒤 다음 영상으로 넘어갑니다.<div class="row"><a class="btn" href="${ytUrl(id)}" target="_blank" rel="noopener noreferrer">YouTube에서 열기</a><button type="button" class="btn btn-accent" data-tv-next>지금 넘기기</button></div>`);
      tv.errTimer = setTimeout(() => { if (tv.open && tvCurrent() === id) tvNext(); }, 5000);
    },
    onFallback: () => tvMsg('플레이어 조작 기능을 불러오지 못했습니다. 영상 안의 재생 버튼을 쓰고, 다음 영상은 → 키로 넘기세요.'),
  }).then((p) => {
    if (!tv.open || tvCurrent() !== id || !p?.isActive()) { p?.destroy(); return; }
    tv.player = p;
    // API 플레이어일 때만 덮개를 둔다: 키보드 포커스가 iframe으로 넘어가지 않게 하고, 누르면 재생/일시정지.
    $('#tvCatch').hidden = !p || p.kind !== 'api';
  });
}

function tvNext() {
  if (tv.pos < tv.trail.length - 1) tv.pos++;
  else {
    const cur = tvCurrent();
    let nextId;
    if (tv.shuffle && tv.queue.length > 1) {
      const recent = new Set(tv.trail.slice(-Math.min(tv.queue.length - 1, 20)));
      const pool = tv.queue.filter((x) => !recent.has(x));
      const from = pool.length ? pool : tv.queue.filter((x) => x !== cur);
      nextId = from[Math.floor(Math.random() * from.length)];
    } else {
      nextId = tv.queue[(tv.queue.indexOf(cur) + 1) % tv.queue.length];
    }
    tv.trail.push(nextId);
    tv.pos = tv.trail.length - 1;
  }
  tvLoad();
}

function tvPrev() {
  if (tv.pos > 0) tv.pos--;
  else {
    const i = tv.queue.indexOf(tvCurrent());
    tv.trail.unshift(tv.queue[(i - 1 + tv.queue.length) % tv.queue.length]);
    tv.pos = 0;
  }
  tvLoad();
}

function tvToggleShuffle() {
  tv.shuffle = !tv.shuffle;
  tv.trail = tv.trail.slice(0, tv.pos + 1); // 앞으로 갈 길은 새로 고른다
  $('#tvShuffle').setAttribute('aria-pressed', String(tv.shuffle));
  const qi = tv.queue.indexOf(tvCurrent());
  $('#tvPos').textContent = `${tv.shuffle ? '섞어서 보기' : '순서대로 보기'} · ${qi + 1} / ${tv.queue.length}`;
  toast(tv.shuffle ? '섞어서 보기를 켰습니다' : '순서대로 보기로 바꿨습니다');
}

function tvTogglePlay() {
  if (!tv.player) { toast('플레이어를 준비하는 중입니다'); return; }
  const p = tv.player.player;
  if (tv.player.kind !== 'api' || !p || typeof p.getPlayerState !== 'function') { toast('기본 플레이어에서는 영상 안의 버튼을 눌러 주세요'); return; }
  try {
    if (p.getPlayerState() === 1) p.pauseVideo(); else { p.playVideo(); tvMsg(''); }
  } catch { /* 플레이어 준비 전 */ }
}

function tvKey(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const k = e.key;
  if (k === 'Escape') { e.preventDefault(); tvClose(); return; }
  if (k === 'Tab') { // 포커스를 TV 창 안에 가둔다
    const f = [...$('#tv').querySelectorAll('button:not([hidden]), a[href], select')].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    return;
  }
  if (e.target.matches('select')) return;
  const onButton = document.activeElement?.closest?.('#tv button, #tv a');
  if (k === 'ArrowRight' || k === 'n' || k === 'N') { e.preventDefault(); tvNext(); }
  else if (k === 'ArrowLeft' || k === 'p' || k === 'P') { e.preventDefault(); tvPrev(); }
  else if (k === 's' || k === 'S') { e.preventDefault(); tvToggleShuffle(); }
  else if (k === 'k' || k === 'K' || (k === ' ' && !onButton)) { e.preventDefault(); tvTogglePlay(); }
  else if (k === 'f' || k === 'F') {
    e.preventDefault();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else $('#tv').requestFullscreen?.().catch(() => toast('이 브라우저에서는 전체 화면을 쓸 수 없습니다'));
  }
}

// ───────── 추가·관리 창 ─────────
const manage = $('#manage');
function openManage() {
  if (!manage.open) manage.showModal();
  setTimeout(()=>$('#exportBtn').focus(),0);
}
function alertHTML(kind,msg) { return `<div class="alert ${kind}" role="${kind==='err'?'alert':'status'}">${msg}</div>`; }

function exportData() {
  const data = { schema: BACKUP_SCHEMA, exportedAt: new Date().toISOString(), ...store };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hosungtube-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('JSON 파일을 내보냈습니다');
}

async function importData(file) {
  const out = $('#importResult');
  if (!file) return;
  if (file.size > 2_000_000) { out.innerHTML = alertHTML('err', '파일이 너무 큽니다 (2MB 이하만 받습니다).'); return; }
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { out.innerHTML = alertHTML('err', 'JSON 파일이 아니거나 내용이 깨져 있습니다.'); return; }
  if (raw?.schema === 'hosungtube.public-backup/v1') raw = {schema:BACKUP_SCHEMA,...raw.data};
  if (!raw || raw.schema !== BACKUP_SCHEMA) { out.innerHTML = alertHTML('err', `호성튜브 백업 파일이 아닙니다 (schema가 "${BACKUP_SCHEMA}"이어야 합니다).`); return; }
  const clean = sanitizeStore(raw);
  const countIn = (a) => (Array.isArray(a) ? a.length : 0);
  const skipped = countIn(raw.added) - clean.added.length + countIn(raw.later) - clean.later.length + countIn(raw.favorites) - clean.favorites.length + countIn(raw.history) - clean.history.length
    + (raw.saved && typeof raw.saved === 'object' && !Array.isArray(raw.saved) ? Object.keys(raw.saved).length : 0) - Object.keys(clean.saved).length;
  let addN = 0;
  for (const v of clean.added) if (!byId(v.id)) { store.added.push(v); addN++; }
  const merge = (a, b) => [...new Set([...a, ...b])];
  const laterBefore = store.later.length, favBefore = store.favorites.length, histBefore = store.history.length;
  store.later = merge(store.later, clean.later);
  store.favorites = merge(store.favorites, clean.favorites);
  const hist = new Map();
  for (const h of [...store.history, ...clean.history]) if (!hist.has(h.id) || hist.get(h.id).at < h.at) hist.set(h.id, h);
  store.history = [...hist.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, HISTORY_MAX);
  // 백업의 저장 영상 정보: 목록에 있는 영상만, 이미 이 브라우저에 있는 정보는 그대로 둔다.
  for (const [k, v] of Object.entries(clean.saved)) if (!store.saved[k]) store.saved[k] = v;
  pruneSaved();
  save();
  render();
  out.innerHTML = alertHTML(skipped ? 'err' : 'ok',
    `가져왔습니다: 새 영상 ${addN}개, 나중에 볼 영상 ${store.later.length - laterBefore}개, 즐겨찾기 ${store.favorites.length - favBefore}개, 기록 ${store.history.length - histBefore}개.${skipped ? `<br>형식이 맞지 않아 건너뛴 항목 ${skipped}개가 있습니다.` : ''}`);
}

// ───────── 주소(해시) 경로 ─────────
let homeScroll=0, menuWasOpen=false;
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const m = h.match(/^watch\/([A-Za-z0-9_-]{11})$/);
  if (m) {
    if (!state.loaded) return;
    if (state.watchId !== m[1] || $('#watch').hidden) {
      if (!state.watchId) {
        homeScroll=window.scrollY;
        menuWasOpen=$('.browse-tools').open;
        $('.browse-tools').open=false;
      }
      openWatch(m[1]);
      window.scrollTo({ top: 0, behavior: 'instant' });
      $('#wTitle')?.focus({ preventScroll: true });
    }
  } else if (state.watchId) {
    closeWatch();
    $('.browse-tools').open=menuWasOpen;
    window.scrollTo({top:homeScroll,behavior:"instant"});
  }
}

// ───────── 이벤트 연결 ─────────
function resetFilters() {
  Object.assign(state, { q: '', cat: 'all', channel: 'all', sort: 'default' });
  render();
}

let searchTimer;
$('#q').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.q = e.target.value; Learning.showVideos(); renderGrid(); if (state.watchId) renderWatchSide(); }, 120);
});
$('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); state.q = $('#q').value; Learning.showVideos(); renderGrid(); $('#grid').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
$('#channelSel').addEventListener('change', (e) => { state.channel = e.target.value; Learning.showVideos(); renderGrid(); renderWatchSide(); });
$('#sortSel').addEventListener('change', (e) => { state.sort = e.target.value; Learning.showVideos(); renderGrid(); renderWatchSide(); });
$('#resetBtn').addEventListener('click', resetFilters);
$('#shelves').addEventListener('click', (e) => {
  const b = e.target.closest('[data-shelf]'); if (!b) return;
  state.shelf = b.dataset.shelf; Learning.showVideos(); render();
});
$('#cats').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  state.cat = b.dataset.cat; Learning.showVideos(); render();
});
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('[data-reset]')) { resetFilters(); return; }
  if (t.closest('#retryLoad')) { loadSeed(); return; }
  const go = t.closest('[data-shelf-go]');
  if (go) { state.shelf = go.dataset.shelfGo; render(); return; }
  const seek = t.closest('[data-seek]');
  if (seek) { seekWatch(Number(seek.dataset.seek) || 0); return; }
  if (t.closest('[data-close-manage]')) { manage.close(); return; }
  const act = t.closest('.card [data-act]');
  if (act) {
    const id = act.closest('.card').dataset.id;
    if (act.dataset.act === 'later') toast(toggleIn('later', id) ? '나중에 볼 영상에 넣었습니다' : '나중에 볼 영상에서 뺐습니다');
    else if (act.dataset.act === 'fav') toast(toggleIn('favorites', id) ? '즐겨찾기에 넣었습니다' : '즐겨찾기에서 뺐습니다');
    else if (act.dataset.act === 'remove') { if (state.watchId === id) location.hash = '#/'; removeAdded(id); return; }
    const keep = document.activeElement === act ? `[data-id="${id}"] [data-act="${act.dataset.act}"]` : null;
    render();
    if (keep) {
      const next=$(keep);
      (next?.closest('details.actions')?.querySelector('summary') || next)?.focus({preventScroll:true});
    }
    return;
  }
  if (t.closest('#wLater')) { toast(toggleIn('later', state.watchId) ? '나중에 볼 영상에 넣었습니다' : '나중에 볼 영상에서 뺐습니다'); render(); return; }
  if (t.closest('#wFav')) { toast(toggleIn('favorites', state.watchId) ? '즐겨찾기에 넣었습니다' : '즐겨찾기에서 뺐습니다'); render(); return; }
  if (t.closest('#wTv')) { tvOpen(state.watchId); return; }
  if (t.closest('#wPrev')) { stepWatch(-1); return; }
  if (t.closest('#wNext')) { stepWatch(1); return; }
  if (t.closest('[data-tv-next]')) { tvNext(); return; }
  if (t.closest('[data-tv-play]')) { tvTogglePlay(); return; }

});

$('#tvBtn').addEventListener('click', () => tvOpen(state.watchId));
$('#tvClose').addEventListener('click', tvClose);
$('#tvNext').addEventListener('click', tvNext);
$('#tvPrev').addEventListener('click', tvPrev);
$('#tvShuffle').addEventListener('click', tvToggleShuffle);
$('#tvPlay').addEventListener('click', tvTogglePlay);
$('#tvCatch').addEventListener('click', tvTogglePlay);

$('#manageBtn').addEventListener('click', () => openManage('video'));
$('#manageClose').addEventListener('click', () => manage.close());
manage.addEventListener('click', (e) => { if (e.target === manage) manage.close(); });
$('#exportBtn').addEventListener('click', exportData);
$('#importFile').addEventListener('change', (e) => { importData(e.target.files[0]); e.target.value = ''; });
$('#clearHistory').addEventListener('click', () => {
  if (!confirm('열어 본 기록을 모두 지울까요?')) return;
  store.history = []; pruneSaved(); save(); render(); toast('열어 본 기록을 지웠습니다');
});
$('#clearAll').addEventListener('click', () => {
  if (!confirm('이 브라우저에 저장된 호성튜브 데이터(직접 추가한 영상, 나중에 볼 영상, 즐겨찾기, 기록)를 모두 지울까요?')) return;
  store = emptyStore(); save(); render(); toast('저장된 데이터를 모두 지웠습니다');
});

document.addEventListener('keydown', (e) => {
  if (tv.open) { tvKey(e); return; }
  if (manage.open) return;
  const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
  if (e.key === 'Escape' && e.target.id === 'q' && state.q) { state.q = ''; e.target.value = ''; renderGrid(); return; }
  if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
  else if (e.key === 't' || e.key === 'T') { e.preventDefault(); tvOpen(state.watchId); }
  else if (e.key === 'Escape' && state.watchId) { location.hash = '#/'; }
});

window.addEventListener('hashchange', route);
Home.clock(()=>{if(state.loaded)renderGrid()});
window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) { store = sanitizeStore(storage.read()); render(); } });
if (!storage.ok) showStorageNotice();

// 테스트에서 상태를 들여다볼 수 있게 읽기 전용으로 노출한다.
window.__hosungtube = { get state() { return { ...state, seed: state.seed.length, recs: state.recs.length, catalog: !!state.catalog }; }, get store() { return JSON.parse(JSON.stringify(store)); }, get tv() { return { open: tv.open, current: tvCurrent(), shuffle: tv.shuffle, queue: tv.queue.length, pos: tv.pos, trail: [...tv.trail] }; } };


let currentDay, daily, usedDaily = new Set();
function refreshDay() {
  if (!state.loaded) return;
  const day = localDay();
  if (day !== currentDay) { currentDay = day; usedDaily.clear(); daily = null; pickDaily(); if(state.loaded) renderGrid(); }
}
function pickDaily(advance=false) {
  const pool = Learning.ordered(state.recs,viewedIds()).filter(r=>!$('#exclude').checked || !store.history.some(h=>h.id===r.video.id));
  if (!daily || advance || !pool.some(r=>r.video.id===daily.video.id)) {
    if(pool.length && pool.every(r=>usedDaily.has(r.video.id))) usedDaily = new Set(daily?[daily.video.id]:[]);
    daily = pool.find(r=>!usedDaily.has(r.video.id)) || pool[0];
    if(daily) usedDaily.add(daily.video.id);
  }
  const link=$('#dailyLink'); link.hidden=!daily;
  if(daily){link.textContent=daily.video.title;link.href=`#/watch/${daily.video.id}`;}
  $('#dailyTitle').textContent=daily?'오늘의 추천':state.recs.length?'새 추천을 모두 확인했어요':'아직 공개된 추천이 없습니다';
  $('#another').disabled=pool.length<2; $('#showOpened').hidden=!!pool.length || !state.recs.length;
}
$('#another').onclick=()=>pickDaily(true);
$('#exclude').onchange=()=>{daily=null;usedDaily.clear();pickDaily();};
$('#showOpened').onclick=()=>{$('#exclude').checked=false;pickDaily();};
setInterval(refreshDay,30000);
window.addEventListener('pageshow',refreshDay);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay();});

loadSeed();


// Revalidate the entry page only when idle. Do not interrupt a player or an open dialog.
async function checkRelease() {
  if (document.hidden || state.watchId || tv.open || manage.open || !isDefaultFilters() ||
      state.shelf !== 'recommended' || document.querySelector('details[open]') || window.scrollY > 0) return;
  try {
    const url = new URL('../../daily.json', import.meta.url);
    url.searchParams.set('t', Math.floor(Date.now()/120000));
    const response = await fetch(url, {cache:'no-store'});
    if (!response.ok) return;
    const {releaseId} = await response.json();
    const page = new URL(location.href);
    if (!/^[a-f0-9]{24}$/.test(releaseId) || releaseId === release || page.searchParams.get('release') === releaseId) return;
    if (state.watchId || tv.open || manage.open || document.hidden || window.scrollY > 0) return;
    page.searchParams.set('release',releaseId);
    location.replace(page);
  } catch { /* Offline visitors keep the already validated catalog. */ }
}
window.addEventListener('pageshow',checkRelease);
document.addEventListener('visibilitychange',checkRelease);
setInterval(checkRelease,120000);
