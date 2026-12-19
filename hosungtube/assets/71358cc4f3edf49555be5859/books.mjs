'use strict';
// 책 탭: 운영자의 독서 기록 시리즈에 맞춘 영상 목록. AI교양 추천 카탈로그와 따로 둔다.
// 데이터는 books-manifest.js(검토 후 해시로 고정)만 읽고, 화면 문구는 모두 이스케이프한다.
(() => {
  const ID = /^[A-Za-z0-9_-]{11}$/;
  const KINDS = { author: '저자 영상', publisher: '출판 관련 영상', topic: '주제 영상' };
  const LANGS = { ko: '한국어', en: '영어' };
  const exact = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join(',') === [...keys].sort().join(',');
  // U+00B7 is excluded from new public copy by editorial rule; markup characters are never valid data.
  const text = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max && !/[\u0000-\u001f<>\u00b7]/.test(s);
  const optional = (s, max) => s === null || text(s, max);
  const duration = d => d === null || (Number.isInteger(d) && d > 0 && d <= 604800);
  function validate(m) {
    if (!exact(m, ['schema', 'reviewDate', 'provenance', 'items']) || m.schema !== 'hosungtube.books/v1' || !/^\d{4}-\d{2}-\d{2}$/.test(m.reviewDate) || !text(m.provenance, 600) || !Array.isArray(m.items) || !m.items.length || m.items.length > 60) throw Error('Invalid book manifest');
    const ids = new Set(), seen = new Map();
    for (const b of m.items) {
      if (!exact(b, ['id', 'title', 'author', 'publisher', 'summary', 'videos', 'emptyNote']) || !/^b\d{2}$/.test(b.id) || ids.has(b.id)) throw Error('Invalid book identity');
      ids.add(b.id);
      if (!text(b.title, 120) || !optional(b.author, 120) || !optional(b.publisher, 80) || !text(b.summary, 320)) throw Error('Invalid book text');
      if (!Array.isArray(b.videos) || b.videos.length > 2) throw Error('Invalid book videos');
      if (b.videos.length ? b.emptyNote !== null : !text(b.emptyNote, 320)) throw Error('Invalid book empty note');
      const local = new Set();
      for (const v of b.videos) {
        if (!exact(v, ['id', 'title', 'channel', 'language', 'kind', 'note', 'durationSeconds']) || !ID.test(v.id) || local.has(v.id) || !text(v.title, 300) || !text(v.channel, 120) || !Object.hasOwn(LANGS, v.language) || !Object.hasOwn(KINDS, v.kind) || !text(v.note, 320) || !duration(v.durationSeconds)) throw Error('Invalid book video');
        const prior = seen.get(v.id);
        if (prior && (prior.title !== v.title || prior.channel !== v.channel)) throw Error('Inconsistent book video');
        local.add(v.id); seen.set(v.id, v);
      }
    }
    return m;
  }
  const manifest = validate(globalThis.BookManifest);
  const freeze = o => { Object.values(o).forEach(x => { if (x && typeof x === 'object') freeze(x); }); return Object.freeze(o); };
  freeze(manifest);
  const links = new Map();
  for (const b of manifest.items) for (const v of b.videos) { if (!links.has(v.id)) links.set(v.id, []); links.get(v.id).push({ book: b, entry: v }); }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byline = b => [b.author, b.publisher].filter(Boolean).join(', ') || '저자 정보 확인 안 됨';
  const has = id => links.has(id);
  /** 재생에 필요한 최소 정보. 추천 카탈로그에 없는 영상도 이 정보로 카드와 재생 화면을 연다. */
  function video(id) {
    const l = links.get(id);
    if (!l) return null;
    const v = l[0].entry;
    return { id: v.id, title: v.title, channel: v.channel, channelId: null, category: 'etc', durationSeconds: v.durationSeconds, publishDate: null, viewCount: null, viewCountAt: null, origin: 'book' };
  }
  const cardLine = id => has(id) ? `<p class="why-line book-line"><span class="why-k">책</span> ${links.get(id).map(({ book }) => `《${esc(book.title)}》`).join(' ')}</p>` : '';
  function watchHTML(id) {
    if (!has(id)) return '';
    return `<section class="why book-why" aria-labelledby="bookWhyTitle">
      <p class="why-kicker">책이 남긴 생각</p>
      <h3 id="bookWhyTitle">이 영상과 이어지는 책</h3>
      <ul class="arts">${links.get(id).map(({ book, entry }) => `<li class="art">
        <div class="art-head"><span class="art-kicker">${esc(KINDS[entry.kind])} (${esc(LANGS[entry.language])})</span><h4>《${esc(book.title)}》</h4><p class="art-ver">${esc(byline(book))}</p></div>
        <p class="art-sum"><strong>독서 관점</strong> ${esc(book.summary)}</p>
        <p class="art-rel"><strong>영상과의 관계</strong> ${esc(entry.note)}</p>
      </li>`).join('')}</ul>
      <p class="why-foot">${esc(manifest.provenance)} 검토일 ${esc(manifest.reviewDate)}</p>
    </section>`;
  }
  function stats() {
    const linked = manifest.items.filter(b => b.videos.length).length;
    return { books: manifest.items.length, linked, empty: manifest.items.length - linked, videos: links.size };
  }
  /** card(id)는 앱의 기존 카드(나중에, 즐겨찾기, 재생 연결)를 그대로 돌려준다. */
  function panel(card) {
    const s = stats();
    return `<h2 tabindex="-1">책이 남긴 생각 (${s.books}권)</h2>
      <p>운영자가 쓴 독서 기록 시리즈의 책 목록입니다. 책마다 읽은 관점을 한두 문장으로 줄이고, 그 관점과 이어지는 저자 인터뷰나 강연, 주제 영상을 붙였습니다. 맞는 영상이 없으면 비워 두었습니다. AI교양 추천과는 따로 관리합니다.</p>
      <p class="book-count">영상을 연결한 책 ${s.linked}권, 비워 둔 책 ${s.empty}권, 영상 ${s.videos}개</p>
      <details class="book-basis"><summary>고른 기준과 한계</summary><p>${esc(manifest.provenance)} 검토일 ${esc(manifest.reviewDate)}.</p><p>독서 기록 원문은 공개하지 않습니다. 주제 영상은 책 자체가 아니라 그 책을 읽은 관점과 이어지는 영상입니다.</p></details>
      <div class="book-list">${manifest.items.map(b => `<article class="book-item" id="book-${b.id}" aria-labelledby="book-${b.id}-title" data-book="${b.id}">
        <h3 id="book-${b.id}-title">${esc(b.title)}</h3>
        <p class="book-meta">${esc(byline(b))}</p>
        <p class="book-summary">${esc(b.summary)}</p>
        ${b.videos.length
          ? `<div class="grid book-videos">${b.videos.map(v => card(v.id)).join('')}</div><ul class="book-notes">${b.videos.map(v => `<li><strong>${esc(KINDS[v.kind])}</strong> ${esc(v.title)}: ${esc(v.note)}</li>`).join('')}</ul>`
          : `<div class="book-empty" role="note"><strong>연결한 영상 없음</strong><p>${esc(b.emptyNote)}</p></div>`}
      </article>`).join('')}</div>`;
  }
  globalThis.Books = { validate, manifest, KINDS, has, video, cardLine, watchHTML, panel, stats };
})();
