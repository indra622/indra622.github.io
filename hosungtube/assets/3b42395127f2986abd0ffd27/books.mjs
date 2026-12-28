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
      <p class="why-foot">AI가 영상 제목과 채널, 설명, 목차를 보고 골랐습니다. 영상과 자막은 확인하지 않았습니다. 확인한 날 ${esc(manifest.reviewDate)}</p>
    </section>`;
  }
  function stats() {
    const linked = manifest.items.filter(b => b.videos.length).length;
    return { books: manifest.items.length, linked, empty: manifest.items.length - linked, videos: links.size };
  }
  const dur = d => { if (d === null) return ''; const h = Math.floor(d / 3600), m = Math.floor(d % 3600 / 60), x = String(d % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  // 썸네일 마크업은 앱 카드와 같은 .thumb/img[data-thumb]를 써서 앱의 "썸네일을 불러오지 못했습니다" 처리를 그대로 받는다.
  const row = v => `<li><a class="book-vid" href="#/watch/${v.id}" data-id="${v.id}">
          <span class="thumb"><img src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" alt="" loading="lazy" decoding="async" data-thumb>${v.durationSeconds === null ? '' : `<span class="dur">${dur(v.durationSeconds)}</span>`}</span>
          <span class="book-vid-text"><span class="book-vid-kind">${esc(KINDS[v.kind])}${v.language === 'ko' ? '' : ` (${esc(LANGS[v.language])})`}</span><span class="book-vid-title">${esc(v.title)}</span><span class="book-vid-ch">${esc(v.channel)}</span></span>
        </a></li>`;
  const head = (b, level) => `<h${level} id="book-${b.id}-title">${esc(b.title)}</h${level}>
        <p class="book-meta">${esc(byline(b))}</p>
        <p class="book-summary">${esc(b.summary)}</p>`;
  const linkedCard = b => `<article class="book-item" id="book-${b.id}" aria-labelledby="book-${b.id}-title" data-book="${b.id}">
        ${head(b, 3)}
        <ul class="book-videos" aria-label="《${esc(b.title)}》과 이어지는 영상">${b.videos.map(row).join('')}</ul>
        <details class="book-more"><summary>요약 전체와 고른 이유</summary><ul class="book-notes">${b.videos.map(v => `<li><strong>${esc(KINDS[v.kind])}</strong> ${esc(v.title)}: ${esc(v.note)}</li>`).join('')}</ul></details>
      </article>`;
  const emptyCard = b => `<article class="book-item is-empty" id="book-${b.id}" aria-labelledby="book-${b.id}-title" data-book="${b.id}">
        ${head(b, 4)}
        <div class="book-empty" role="note"><strong>연결한 영상 없음</strong><details class="book-more"><summary>요약 전체와 비운 이유</summary><p>${esc(b.emptyNote)}</p></details></div>
      </article>`;
  /** 책 카드 격자. 영상은 작은 줄로 보여 주고, 누르면 앱의 기존 재생 화면(#/watch/ID)을 연다. */
  function panel() {
    const s = stats(), linked = manifest.items.filter(b => b.videos.length), empty = manifest.items.filter(b => !b.videos.length);
    return `<h2 tabindex="-1">책이 남긴 생각 (${s.books}권)</h2>
      <p class="book-intro">책을 읽고 쓴 감상과 함께 볼 영상입니다.</p>
      <details class="book-basis"><summary>고른 기준과 한계</summary><p>운영자가 쓴 독서 기록 시리즈의 책 목록입니다. 책마다 읽은 관점을 한두 문장으로 줄이고, 그 관점과 이어지는 저자 인터뷰나 강연, 주제 영상을 붙였습니다. 맞는 영상이 없으면 비워 두었습니다.</p><p>영상을 연결한 책 ${s.linked}권, 비워 둔 책 ${s.empty}권, 영상 ${s.videos}개</p><p>AI가 영상 제목과 채널, 설명, 목차를 보고 골랐습니다. 영상과 자막은 확인하지 않았습니다. 확인한 날 ${esc(manifest.reviewDate)}.</p><p>주제 영상은 책을 직접 다루지 않아도 독서 감상과 주제가 이어지는 영상입니다.</p></details>
      <div class="book-list">${linked.map(linkedCard).join('')}</div>
      ${empty.length ? `<section class="book-unmatched" aria-labelledby="bookUnmatchedTitle"><h3 id="bookUnmatchedTitle">맞는 영상을 찾지 못한 책 (${empty.length}권)</h3><div class="book-list">${empty.map(emptyCard).join('')}</div></section>` : ''}`;
  }
  globalThis.Books = { validate, manifest, KINDS, has, video, cardLine, watchHTML, panel, stats };
})();
