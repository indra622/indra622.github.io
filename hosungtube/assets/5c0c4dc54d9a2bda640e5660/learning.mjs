'use strict';
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const displayTime=value=>typeof value==='string' && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'long',timeStyle:'short'}).format(new Date(value))+' (한국 시간)' : '기록 없음';
  const episode = key => Number(/^aig-(\d+)$/.exec(key)?.[1]) || 0;
  const selection='AI가 영상 제목과 설명, 공개된 목차를 보고 골랐습니다. 모든 영상을 직접 시청한 것은 아닙니다.';
  function subject(a) {
    return a.title.replace(/^직접 쓰는 AI교양\s*\(?\d+\)?\s*[-—:]?\s*/, '')
      .replace(/^(?:AI교양 정리|정리|v\d+)$/, '').trim();
  }
  function readerText(text) {
    return text
      .replace('이 작업자가 실행 결과를 재현하지 않았습니다.','실행 결과를 따로 확인하지 않았습니다.')
      .replace('페이지가 자동 확인을 막아(HTTP 403)','해당 페이지가 열리지 않아').replace(/현재 정리노트는/g,'글에서는').replace(/정리노트가/g,'글이').replace(/정리노트/g,'글');
  }
  function evidenceText(text) {
    return readerText(text
      .replace(/^(?:연결한 )?(.+?)의 현재 정리노트.*(?:해시를 고정했습니다|해시를 대조했습니다)\.$/,'$1의 내용을 확인했습니다.')
      .replace(/의 원문과 정리노트를/g,'의 내용을').replace(/의 현재 원문·정리노트 논지와/g,'의 내용과')
      .replace('자막을 읽지 못했습니다. 자막 트랙은 여러 언어로 있지만 요청이 빈 응답을 돌려줬습니다.','여러 언어의 자막이 표시되지만 내용을 불러오지 못했습니다.')
      .replace('자막을 읽지 못했습니다. 자막 트랙은 있지만 요청이 빈 응답을 돌려줬습니다.','자막이 표시되지만 내용을 불러오지 못했습니다.')
      .replace('제작사 발표·개인 시연·학술 발표의 주장은 독립 검증 결과와 구별해야 합니다. 최신 제품의 성능이나 현재 사용 조건을 보증하지 않습니다.','발표나 시연에서 나온 주장을 따로 검증하지 않았습니다. 지금은 제품 성능이나 사용 조건이 다를 수 있습니다.')
      .replace('공개 시청 페이지의 설명과 확인 가능한 목차를 바탕으로 검토했습니다.','')
      .replace('영상을 보거나 듣지 않았고 자막도 검토하지 않았습니다.','영상과 자막은 확인하지 않았습니다.')
      .replace(/(편) v0\d/g,'$1').replace(/의? 정리노트와 원문을 읽(?:었습니다|음)/g,'을 읽었습니다')
      .replace(/\. 설명.*자동 보조 편집 검토입니다\.$/,'.')
      .replace('설명과 제작자 자료에 근거한 편집 검토입니다.','설명과 제작자 자료를 참고했습니다.')
      .replace('115편 정리노트는 스스로 2026-10-09 이후 재확인이 필요하다고 표시해 두었습니다(stale_after).','115편은 2026년 10월 9일 이후에 다시 확인해야 하는 내용입니다.')
      .replace(/이전 공개 YouTube 메타데이터\((.{10})[^)]+\)의 제작자 설명과 표시된 목차를 재검토했습니다\./,'$1에 저장한 YouTube 영상 설명과 목차를 다시 확인했습니다.')
      .replace(/YouTube 메타데이터의 접근 제한 이후.*일치는 확인하지 않았습니다\./,'YouTube에서 정보를 다시 불러오지 못했습니다. 지금도 재생할 수 있는지, 제품 버전이 같은지는 확인하지 못했습니다.')
      .replace(/색인 설명/g,'검색 결과에 나온 설명').replace(/색인 목차/g,'검색 결과에 나온 목차')
      .replace('공개 색인에 남은','검색 결과에 남은')
      .replace('Google 발표 페이지 HTTP 200 확인. OpenAI 발표 페이지는 HTTP 403이라 자동 확인 못 함','Google 발표는 확인했지만 OpenAI 발표 페이지는 열리지 않았습니다.')
      .replace('글이 인용한 뉴시스 기사 HTTP 200 확인. 글이 인용한 ARTEX 저장소 주소는 HTTP 404라 공개 링크로 쓰지 않음','글에서 인용한 뉴시스 기사는 확인했지만 ARTEX 저장소는 열리지 않았습니다.'));
  }
  function whyHTML(r,fmtDur) {
    const seen=new Set([r.headline,...r.reason.split(/(?<=[.!?])\s+/)]);
    function detail(kind,label,text) {
      const lines=(text||'').trim().split(/(?<=[.!?])\s+/).filter(line=>{
        if(!line || seen.has(line)||r.reason.includes(line))return false;
        seen.add(line);
        return true;
      });
      return lines.length?`<p class="${kind}"><strong>${label}</strong> ${esc(readerText(lines.join(' ')))}</p>`:'';
    }
    const arts=r.articles.map(a=>{
      const number=episode(a.articleKey)||a.episode;
      const title=[number?'AI교양 '+number+'편':'',subject(a)].filter(Boolean).join('  ');
      const prefix=number+'편을 읽을 때 함께 살펴볼 주제: '+r.headline+'. ';
      const summary=a.summary?.startsWith(prefix)?a.summary.slice(prefix.length):a.summary;
      return `<li class="art">
        <div class="art-head"><span class="art-kicker">${esc(a.relationLabel||'관련 글')}</span><h4>${esc(title)}</h4></div>
        ${detail('art-sum','글의 주제',summary)}
        ${detail('art-rel','함께 볼 이유',a.relationNote)}
        ${a.chapter ? `<p><button type="button" class="btn btn-sm" data-seek="${Number(a.chapter.start)||0}">▶ 관련 구간부터 보기 ${esc(a.chapter.label||fmtDur(a.chapter.start))}</button></p>` : ''}
        ${a.refs?.length ? `<p class="refs"><strong>글이 참고한 자료</strong>${a.refs.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)}</a>`).join('')}</p>` : ''}
      </li>`;
    }).join('');
    const list=(label,items)=>items.length?`<p><strong>${label}</strong></p><ul>${items.map(x=>`<li>${esc(evidenceText(x))}</li>`).join('')}</ul>`:'';
    return `<section class="why" aria-labelledby="whyTitle">
      <h3 id="whyTitle">왜 이 영상을 골랐나</h3>
      <p class="why-head">${esc(r.headline)}</p>
      <p class="why-reason">${esc(readerText(r.reason))}</p>
      <ul class="arts">${arts}</ul>
      <p class="why-foot">${selection}</p>
      <details class="evidence"><summary>확인한 내용과 한계</summary>
        ${list('확인한 내용',r.evidence.inspected)}
        ${list('참고할 점',r.evidence.limits)}
        ${r.review?`<p>확인한 날 ${esc(displayTime(r.review.at))}</p>`:''}
      </details>
    </section>`;
  }
  function articles(recs, query = '') {
    const map = new Map();
    for (const r of recs) for (const a of r.articles) {
      if (!episode(a.articleKey)) continue;
      if (!map.has(a.articleKey)) map.set(a.articleKey, {key:a.articleKey, title:subject(a)||r.headline, summary:readerText(a.summary), search:a.title, videos:[]});
      const item = map.get(a.articleKey);
      if (!item.videos.includes(r.video.id)) item.videos.push(r.video.id);
    }
    const terms = query.toLowerCase().normalize('NFC').trim().split(/\s+/);
    return [...map.values()].filter(a => terms.every(t => `${episode(a.key)}편 ${a.search} ${a.title} ${a.summary}`.toLowerCase().normalize('NFC').includes(t))).sort((a,b) => episode(a.key)-episode(b.key));
  }
  const courses = [
    {key:'llm', title:'LLM의 구조를 따라가기', steps:[
      {id:'aircAruvnKk',why:'뉴런과 층을 그림으로 살펴보는 설명부터 시작합니다.'},
      {id:'PaCmpygFfXo',why:'다음으로 작은 문자 모델의 학습·샘플링을 살펴봅니다.'},
      {id:'kCc8FmEb1nY',why:'작은 모델에서 GPT 구현 사례로 확장합니다. 이 경로만으로 강의의 모든 준비가 끝나지는 않습니다.'}]},
    {key:'agents',title:'에이전트의 구성과 실행',steps:[
      {id:'F8NKVhkZZWI',why:'모델과 외부 도구가 이루는 복합 시스템의 구성을 먼저 구분합니다.'},
      {id:'sal78ACtGTc',why:'작업 흐름을 강조하는 관점을 비교합니다. 구조의 우열을 입증하는 실험은 아닙니다.'},
      {id:'JsNbFnT0QCw',why:'장기 실행 패턴을 다룬 Google ADK 튜토리얼을 사례로 살펴봅니다.'}]},
    {key:'literacy',title:'AI와 협업하고 판단하기',steps:[
      {id:'W4Ua6XFfX9w',why:'위임·설명·분별·주의라는 판단의 틀을 먼저 살펴봅니다.'},
      {id:'cfqtFvWOfg0',why:'판단할 문제를 구체화해 환각의 유형과 완화 방법을 살펴봅니다.'},
      {id:'hJP5GqnTrNo',why:'교육용 AI의 기대와 데모를 사례로 읽습니다. 장기 학습 효과의 입증은 아닙니다.'}]}];
  const durations={"00a3AwY7YHE": 268, "1DcZGAAF1CA": 1926, "4ZwVP0-ylZU": 153, "4uzGDAoNOZc": 1356, "5WFbSPFbTPA": 3252, "5Wdgjw6IGDM": 1837, "5rPcEqnNU9g": 1355, "6JrEoWUVmc4": 1586, "6j2jvfPny1Q": 1884, "8ib4Qnh2HFE": 8926, "96jN2OCOfLs": 1789, "9WiBJRO84yY": 1087, "9dYcwOkpCE8": 1054, "A58cV17avpM": 846, "AFHQehD8y9w": 714, "A_6UOxQSvvY": 838, "BZaWD9QPCME": 66, "D4XTefP3Lsc": 293, "F1_0Lkp16Rc": 106, "Fb-68zqcSVs": 99, "FdW4qld9E4M": 340, "HIJVMVBM4KM": 870, "JQqXaCjW6Rw": 191, "JsNbFnT0QCw": 332, "K9KrW-J2Fx0": 3130, "Kaaq7_9vzYs": 1156, "MC6s4TLwX0A": 137, "TC-Q2ulTPhw": 1684, "UZyH0nx5zgI": 2665, "UsMDkEsR-ok": 2456, "W4Ua6XFfX9w": 320, "WIs3IRCJhEo": 105, "X7mrqbwZ7iA": 53, "XT7soOM_YuM": 955, "YqLgJTdH8NE": 1939, "ZP-Oyd42z5I": 140, "ZR5vCxJxmdQ": 121, "ZYpz_nRNLoU": 765, "Zk3ipzTMe1g": 1891, "aDukCWkPbeQ": 600, "b1Kw-e9cspI": 121, "eW3oTyfeWZ0": 210, "ftkic7Tdpcg": 128, "fv_MPosiINw": 456, "gPj_cQL_wvg": 69, "hm2IJSKcYvo": 2544, "hwq_1rRSNPM": 300, "jgFduVaa07M": 1343, "jt77tNu1OAo": 813, "lQsvTrRTBRs": 216, "lr3hNhA0IfQ": 3140, "nuQ5Qt3D1gU": 58, "o-rE93-nLpY": 4745, "p8h-28NR4Yk": 756, "px7XlbYgk7I": 3181, "s_o0myJzh30": 1043, "shRR1e2HXMk": 1254, "tbt3QOWgvSE": 601, "uWjOLafnMbo": 253, "veA3bpAWJQA": 1047, "wcAcJlYeWQw": 1237, "yQEKMsCtsmE": 592, "yUmDRxV0krg": 4117, "yoD6LUiTuH8": 108};
  function applyMetadata(recs){for(const r of recs){const value=durations[r.video.id];if(r.video.durationSeconds==null && Number.isInteger(value) && value>0 && value<=604800)r.video.durationSeconds=value;}return recs;}
  const topics=[{key:'llm',label:'LLM 원리',ids:['aircAruvnKk','PaCmpygFfXo','kCc8FmEb1nY','IHZwWFHWa-w','Ilg3gGewQ5U','GT6lxw70K28']},
    {key:'agents',label:'에이전트 만들기',ids:['F8NKVhkZZWI','sal78ACtGTc','JsNbFnT0QCw','aDukCWkPbeQ','9dYcwOkpCE8','HIJVMVBM4KM']},
    {key:'literacy',label:'AI 활용과 판단',ids:['W4Ua6XFfX9w','cfqtFvWOfg0','hJP5GqnTrNo','EWvNQjAaOHw','WRkig3VeRLY','nVImVgKpoOY']}];
  const interestKey='hosungtube:interests:v1';
  const cleanInterests=raw=>Array.isArray(raw)?topics.map(t=>t.key).filter(k=>raw.includes(k)):[];
  let interests=[], interestSessionOnly=false;
  try{interests=cleanInterests(JSON.parse(localStorage.getItem(interestKey)||'[]'));}catch{}
  function rank(recs, chosen, opened, day) {
    const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
    const active=topics.filter(t=>chosen.includes(t.key));
    const score=r=>active.filter(t=>t.ids.includes(r.video.id)).length;
    return [...recs].sort((a,b)=>(active.length?(Number(opened.has(a.video.id))-Number(opened.has(b.video.id)) || score(b)-score(a)):0) || hash(`${day}:${a.video.id}`)-hash(`${day}:${b.video.id}`) || a.video.id.localeCompare(b.video.id));
  }
  const day=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  let courseKey='llm', step=0;
  function coursePanel() {
    const c=courses.find(c=>c.key===courseKey), available=c.steps.filter(s=>api.recs().some(r=>r.video.id===s.id));
    step=Math.min(step,Math.max(0,available.length-1));
    const current=available[step];
    return `<h2 tabindex="-1">학습 경로</h2><p>아래 순서로 영상을 보며 주제를 익혀 보세요.</p><details><summary>순서를 정한 기준</summary><p>AI가 글의 주제와 영상 설명을 보고 순서를 제안했습니다. 운영자가 만든 정규 강좌는 아닙니다.</p></details><h3>${esc(c.title)}</h3><ol>${available.map((s,i)=>`<li><button class="btn btn-ghost" data-step="${i}" aria-current="${i===step?'step':'false'}">${esc(api.recs().find(r=>r.video.id===s.id).video.title)}</button><p>${esc(s.why)}</p></li>`).join('')}</ol>${current?`<p>${step+1} / ${available.length} 단계 · 열기와 시청 완료는 다릅니다.</p><div class="grid">${api.card(current.id)}</div><nav class="row"><button class="btn" data-step="${step-1}" ${step===0?'disabled':''}>이전 단계</button><button class="btn" data-step="${step+1}" ${step===available.length-1?'disabled':''}>다음 단계</button></nav>`:'<p>현재 공개 목록에 연결된 단계가 없습니다.</p>'}`;
  }
  let mode = 'videos', selected = null, query = '', api;
  let shelf='';
  function row(key,label,cards) {
    return `<div class="home-row">
      <button class="row-title" data-home="${key}" aria-controls="${key}Panel" aria-expanded="${shelf===key}">${label}</button>
      <div class="home-track" role="group" aria-label="${label}">${cards}</div>
      <button class="row-more" aria-label="${label} 더 보기">›</button>
    </div>`;
  }
  function updateArrows() {
    for(const track of document.querySelectorAll('.home-track')){
      track.nextElementSibling.disabled=track.scrollWidth<=track.clientWidth;
    }
  }
  function renderRows() {
    const rows=document.querySelector('#homeRows');
    const videos=new Map(api.recs().map(r=>[r.video.id,r.video]));
    const ids=globalThis.Discovery?.recent(api.recs())||[];
    const pairs=globalThis.Connections?.previews()||[];
    const pairId=globalThis.Connections?.currentId;
    const html=row('new','새로 추가된 영상',ids.map(id=>
      `<a href="#/watch/${id}" title="${esc(videos.get(id).title)}"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span>${esc(videos.get(id).title)}</span></a>`).join(''))+
      row('course','학습 경로',courses.map((c,i)=>
        `<button data-course="${c.key}" aria-controls="coursePanel" aria-expanded="${shelf==='course'&&courseKey===c.key}"><b>0${i+1}</b><span>${esc(c.title)}</span></button>`).join(''))+
      row('connection','생각의 연결',pairs.map(p=>
        `<button data-pair="${p.id}" aria-controls="connectionPanel" aria-expanded="${shelf==='connection'&&pairId===p.id}" title="${esc(p.question)}"><b>?</b><span>${esc(p.question)}</span></button>`).join(''));
    const offsets=[...rows.querySelectorAll('.home-track')].map(t=>t.scrollLeft);
    rows.innerHTML=html;
    updateArrows();
    rows.querySelectorAll('.home-track').forEach((t,i)=>{t.scrollLeft=offsets[i]||0;});
    for(const key of ['new','course','connection'])document.querySelector('#'+key+'Panel').hidden=shelf!==key;
    document.querySelector('#coursePanel').innerHTML=shelf==='course'?coursePanel():'';
    const panel=document.querySelector('#newPanel');
    panel.innerHTML=shelf==='new'?`<h2>새로 추가된 영상 ${ids.length}개</h2><p>유튜브에 올라온 날과 호성튜브에 추가된 날은 다를 수 있습니다.</p><div class="grid">${ids.map(id=>api.card(id)).join('')}</div>${ids.length?'':'<p>최근에 추가된 영상이 없습니다.</p>'}`:'';
  }
  function render() {
    if (!api) return;
    let host = document.querySelector('#learning');
    if (!host) {
      host = document.createElement('section'); host.id = 'learning'; host.className = 'learning';
      document.querySelector('.browse-tools').before(host);
      host.innerHTML='<div id="homeRows"></div><div id="newPanel"></div><div id="coursePanel"></div><div id="connectionPanel"></div><div id="viewControls"></div><div id="learningPanel"></div>';
      window.addEventListener('resize',updateArrows);
      host.addEventListener('click', e => {
        const more=e.target.closest('.row-more');
        if(more){
          const track=more.previousElementSibling;
          track.scrollLeft=track.scrollLeft+track.clientWidth>=track.scrollWidth-1?0:track.scrollLeft+track.clientWidth*0.8;
          return;
        }
        const card=e.target.closest('[data-home],[data-course],[data-pair]');
        if(card){
          const {course,pair}=card.dataset;
          const key=card.dataset.home||(course?'course':'connection');
          const active=card.getAttribute('aria-expanded')==='true';
          if(course && course!==courseKey){courseKey=course;step=0;}
          if(pair)Connections.preview(pair);
          shelf=active?'':key;
          renderRows();
          const attr=course?'data-course':pair?'data-pair':'data-home';
          host.querySelector(`[${attr}="${course||pair||key}"]`).focus({preventScroll:true});
          return;
        }
        if(e.target.closest('[data-connection-next],[data-connection-clear]'))renderRows();
        const b=e.target.closest('[data-learn-mode]');
        if(b){mode=b.dataset.learnMode;selected=null;render();host.querySelector('[data-learn-mode][aria-pressed=true]').focus({preventScroll:true});return;}
        if(e.target.closest('[data-interest-clear]')){interests=[];try{localStorage.removeItem(interestKey);interestSessionOnly=false;}catch{interestSessionOnly=true;}api.refresh();return;}
        const st=e.target.closest('[data-step]');if(st){step=Number(st.dataset.step);renderRows();host.querySelector('[aria-current=step]')?.focus();return;}
        const a=e.target.closest('[data-article]');
        if(a){selected=a.dataset.article || null;render();host.querySelector('#learningPanel h2')?.focus();}
      });
      host.addEventListener('change',e=>{if(e.target.matches('[data-interest]')){
        const chosen=[...host.querySelectorAll('[data-interest]:checked')].map(x=>x.dataset.interest);
        interests=cleanInterests(chosen);try{localStorage.setItem(interestKey,JSON.stringify(interests));interestSessionOnly=false;}catch{interestSessionOnly=true;}
        api.refresh();
      }});
      host.addEventListener('input', e => {if(e.target.id==='articleQuery'){query=e.target.value;renderPanel();}});
    }
    const expanded=host.querySelector('.interest-editor')?.open;
    const focused=document.activeElement?.dataset.interest;
    host.querySelector('#viewControls').innerHTML = `<nav aria-label="탐색 방법">${[['videos','전체'],['articles','교양'],['books','책']].map(([key,label])=>`<button class="btn" data-learn-mode="${key}" aria-pressed="${mode===key}">${label}</button>`).join('')}</nav><details class="interest-editor"><summary>관심사 선택<span> ${interests.length?'관심사 순서':'오늘의 순서'}</span></summary><p>직접 고른 주제를 연결해 둔 일부 영상부터 우선 정렬합니다. 관심사가 있으면 열어 본 영상은 뒤로 보냅니다. 이 브라우저에만 저장하며 AI 성향 분석은 하지 않습니다.</p><div class="row">${topics.map(t=>`<label><input type="checkbox" data-interest="${t.key}" ${interests.includes(t.key)?'checked':''}> ${esc(t.label)}</label>`).join('')}<button class="btn btn-ghost" data-interest-clear>선택 지우기</button></div><p id="interestNotice" role="status">${interestSessionOnly?'관심사 변경은 이 창에서만 유지됩니다.':''}</p></details>`;
    host.querySelector('.interest-editor').open=!!expanded;
    if(focused)host.querySelector(`[data-interest="${focused}"]`)?.focus();
    document.querySelector('#grid').hidden = mode !== 'videos';
    document.querySelector('.browse-tools').hidden=mode!=='videos';

    document.querySelector('#learningFreshness').textContent=`영상 목록을 갱신한 때 ${displayTime(api.catalog()?.generatedAt)} / 글을 확인한 때 ${displayTime(api.catalog()?.sourcesCheckedAt)}`;
    renderPanel();
    globalThis.Connections?.update(api,interests);
    renderRows();
  }
  function renderPanel() {
    const panel=document.querySelector('#learningPanel');
    if(mode==='videos'){panel.innerHTML='';return;}
    if(mode==='books'){panel.innerHTML=globalThis.Books?Books.panel():'<p role="alert">책 목록을 불러오지 못했습니다.</p>';return;}
    const all=articles(api.recs());
    const item=all.find(a=>a.key===selected);
    if(item){panel.innerHTML=`<button class="btn" data-article="">글 목록으로 돌아가기</button><h2 tabindex="-1">AI교양 ${episode(item.key)}편  ${esc(item.title)}</h2>${item.summary.startsWith(episode(item.key)+"편을 읽을 때 함께 살펴볼 주제:")?"":`<p>${esc(item.summary)}</p>`}<div class="grid">${item.videos.map(id=>api.card(id)).join('')}</div>`;return;}
    const list=articles(api.recs(),query);
    // Keep the input node while filtering so keyboard focus and the caret survive.
    if(!panel.querySelector('#articleQuery')) panel.innerHTML=`<h2 tabindex="-1">직접 쓰는 AI교양 ${all.length}편</h2><p>함께 볼 영상이 있는 글만 모았습니다. 글을 고르면 관련 영상이 나옵니다.</p><label>편 번호·제목·요약 검색 <input id="articleQuery" type="search" value="${esc(query)}"></label><div id="articleResults"></div>`;
    panel.querySelector('#articleResults').innerHTML=list.length?list.map(a=>`<p><button class="btn btn-ghost" data-article="${esc(a.key)}">${episode(a.key)}편  ${esc(a.title)} (${a.videos.length}개 영상)</button></p>`).join(''):'<p>조건에 맞는 글이 없습니다.</p>';
  }
  globalThis.Learning = {selection,whyHTML,displayTime,applyMetadata,articles,esc,courses,topics,rank,cleanInterests, ordered(recs,opened){return rank(recs,interests,opened,day());}, update(value){api=value;render();}};
})();
