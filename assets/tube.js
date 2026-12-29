const section = document.querySelector('#tube-today');
const link = section.querySelector('.tube-pair');
const base = link.href;
const fallback = link.querySelector('.tube-copy').cloneNode(true);
const box = link.querySelector('.tube-copy');
const frame = link.querySelector('.tube-frame');
let current, release, pending;

function fit() {
  const title = box.querySelector('strong');
  title.style.fontSize = '';
  let size = parseFloat(getComputedStyle(title).fontSize);
  while (box.scrollHeight > box.clientHeight && size > 16) {
    title.style.fontSize = --size + 'px';
  }
}

function display() {
  const {calendar, pairs} = release;
  const pair = calendar.rotate(pairs, calendar.day(Date.now()))[0];
  if (current === pair) return;
  current = pair;
  frame.querySelector('img')?.remove();
  if (!pair) {
    link.href = base;
    link.removeAttribute('aria-label');
    box.replaceChildren(...fallback.cloneNode(true).childNodes);
    return;
  }
  const {text, emphasis, videoId, book, source, title, language} = pair;
  const start = text.indexOf(emphasis);
  const ink = document.createElement('em');
  ink.textContent = emphasis;
  box.querySelector('strong').replaceChildren('“' + text.slice(0, start), ink, text.slice(start + emphasis.length) + '”');
  box.querySelector('.forward').textContent = language === 'en' ? '영어 영상 보기' : '영상 보기';
  box.querySelector('.tube-credit').textContent = book ? '박호성, 《' + book + '》를 읽고' : '박호성, 직접 쓰는 AI교양 ' + source.slice(4) + '편에서';
  link.href = base + '#/watch/' + videoId;
  link.setAttribute('aria-label', text + ' ' + box.querySelector('.tube-credit').textContent + '. ' + box.querySelector('.forward').textContent + '. ' + title);
  fit();

  const img = new Image();
  img.alt = title;
  img.referrerPolicy = 'no-referrer';
  const thumbnail = 'https://i.ytimg.com/vi/' + videoId + '/';
  function smaller() {
    if (pair === current && img.src.endsWith('/maxresdefault.jpg')) img.src = thumbnail + 'mqdefault.jpg';
  }
  img.onerror = smaller;
  img.onload = () => {
    if (img.naturalWidth <= 120) smaller();
    else if (pair === current) frame.append(img);
  };
  img.src = thumbnail + 'maxresdefault.jpg';
}

async function refresh() {
  if (document.hidden || pending) return;
  pending = true;
  try {
    const url = new URL('daily.json', base);
    url.searchParams.set('t', Math.floor(Date.now() / 120000));
    const response = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(12000)});
    if (!response.ok) return;
    const {releaseId} = await response.json();
    if (!/^[a-f0-9]{24}$/.test(releaseId) || releaseId === release?.id) return;
    const moduleURL = new URL('assets/' + releaseId + '/daily.mjs', base);
    // A failed module request stays in the browser's module map for this URL.
    moduleURL.search = url.search;
    const {calendar, pairs} = await import(moduleURL);
    if (!release) calendar.clock(display);
    release = {calendar, pairs, id: releaseId};
    display();
  } catch {
    // Keep the static link or the last successful release while offline.
  } finally {
    pending = false;
  }
}
new ResizeObserver(fit).observe(box);
document.fonts.ready.then(fit);
window.addEventListener('pageshow', refresh);
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 120000);
refresh();
