globalThis.Discovery = Object.freeze({recent:()=>["AcOgIBBR3n8","feFgvZRx7Gk","VRP6MsTGD9o","00Ah_iwc4gc","_g5aN8M_JCc","QuG2vPB-BME","VqXJJq-sQt8","WQ5AhrvPJNQ","ke0Hx4tf7xQ","WwLdAvTfH04","SKVELB4qqOo","wb5zDL8WJtI","4P5zE_4Wyqc","YTen4vzlAW0"]});
globalThis.ReviewedQuotes = [{"videoId":"z599H8INod8","source":"b10","language":"ko","approvedOn":"2026-12-29","text":"퇴마록을 본 적 있는 사람들이면 그냥 다 보는 게 좋을 정도로 강력하게 추천한다.","emphasis":"퇴마록","addedOn":null},{"videoId":"8qE8wBlRHJ4","source":"b13","language":"ko","approvedOn":"2026-12-29","text":"그리고 세션이 끝나면 잊어준다는 것도 편안한 대화에 한 몫 하는 것 같다.","emphasis":"잊어준다는","addedOn":null},{"videoId":"nuQ5Qt3D1gU","source":"aig-127","language":"en","approvedOn":"2026-12-29","text":"모든 소리를 글자로 바꿀 필요가 있을까요?","emphasis":"글자로","addedOn":null},{"videoId":"nVImVgKpoOY","source":"aig-135","language":"en","approvedOn":"2026-12-29","text":"'초지능'이라는 표현은 살짝 에바 같습니다.","emphasis":"초지능","addedOn":null},{"videoId":"WwLdAvTfH04","source":"aig-170","language":"ko","approvedOn":"2026-12-29","text":"모든 조사는 본인들이 한거임을 감안하면 정말 나쁜말은 하나 없이 좋은 것만 이야기한 것 같습니다.","emphasis":"좋은 것만","addedOn":"2026-12-19"},{"videoId":"16bKLuAZvyw","source":"b11","language":"en","approvedOn":"2026-12-29","text":"책 두께에 기겁했지만, 엄청나게 몰입해서 읽을 수 있었던 흡입력 덕분에 예상했던 기간의 절반만 걸렸던 것 같다.","emphasis":"기겁했지만","addedOn":null},{"videoId":"wb5zDL8WJtI","source":"aig-160","language":"ko","approvedOn":"2026-12-29","text":"통역 품질은 직접 써봐야 정확하겠지만 한국 먼저 챙겨주는건 신기하네요.","emphasis":"한국 먼저","addedOn":"2026-12-09"},{"videoId":"ke0Hx4tf7xQ","source":"aig-169","language":"en","approvedOn":"2026-12-29","text":"에이전트의 점수보다 실패 이유를 파악하는게 더 중요하니까요","emphasis":"실패 이유","addedOn":"2026-12-19"}];
'use strict';
(() => {
  const day = now => new Date(now + 9 * 3600000).toISOString().slice(0,10);
  function rotate(rows,date) {
    const pool=rows.filter(q=>q.approvedOn<=date && (!q.addedOn||q.addedOn<=date));
    if(!pool.length)return [];
    const today=pool.findIndex(q=>q.source.startsWith('aig-')&&q.addedOn===date);
    const start=today>=0?today:Math.floor(Date.parse(date)/86400000)%pool.length;
    return pool.slice(start).concat(pool.slice(0,start));
  }
  function books(){
    return Books.manifest.items.flatMap(b=>b.videos.map(v=>({...Books.video(v.id),book:b})));
  }
  function arrange(list,now=Date.now()){
    if(!list.length)return list;
    const map=new Map(list.map(v=>[v.id,v]));
    const date=day(now);
    const picks=rotate((globalThis.ReviewedQuotes||[]).filter(q=>map.has(q.videoId)),date).slice(0,3);
    if(!picks.length){
      const ids=[...map.keys()].sort();
      picks.push({videoId:ids[Math.floor(Date.parse(date)/86400000)%ids.length]});
    }
    const rest=list.filter(v=>!picks.some(q=>q.videoId===v.id));
    picks.forEach((q,i)=>rest.splice([0,5,12][i],0,{...map.get(q.videoId),feature:i+1,quote:q.text?q:null}));
    return rest;
  }
  function caption(v){
    const {esc}=Learning,q=v.quote;
    if(!q)return `<span class="statement">${esc(v.rec?.headline||v.book?.title||v.title)}</span><span class="credit">${v.book?'책이 남긴 생각':'오늘의 영상'}</span>`;
    const key=q.emphasis;
    const i=q.text.indexOf(key);
    const words=esc(q.text.slice(0,i))+`<span class="ink">${esc(key)}<svg viewBox="0 0 460 26" aria-hidden="true"><path d="M4 19C111 5 330 0 454 10Q300 5 122 22" pathLength="1"/></svg></span>`+esc(q.text.slice(i+key.length));
    const credit=v.book?'《'+v.book.title+'》를 읽고':'직접 쓰는 AI교양 '+q.source.slice(4)+'편에서';
    return `<span class="statement${q.text.length>40?' long':''}">“${words}”</span><span class="credit">박호성, ${esc(credit)}</span>`;
  }
  function watchQuote(v) {
    const quote=(globalThis.ReviewedQuotes||[]).find(q=>q.videoId===v.id && q.approvedOn<=day(Date.now()));
    if(!quote)return '';
    const book=Books.manifest.items.find(b=>b.id===quote.source&&b.videos.some(item=>item.id===v.id));
    if(!book && !v.rec?.articles.some(a=>a.articleKey===quote.source))return '';
    return `<blockquote class="watch-quote">${caption({quote,book})}</blockquote>`;
  }
  function description(v) {
    const note=v.rec?.reason||v.book?.videos.find(x=>x.id===v.id)?.note;
    return note?`<p><b>AI가 고른 이유</b> ${Learning.esc(note)}</p>`:'';
  }
  function language(id) {
    return globalThis.ReviewedQuotes?.find(q=>q.videoId===id)?.language==='en'?' / 영어':'';
  }
  function clock(refresh){
    let last=day(Date.now());
    const check=()=>{const next=day(Date.now());if(last!==next){last=next;refresh()}};
    const schedule=()=>setTimeout(()=>{check();schedule()},86400000-(Date.now()+32400000)%86400000);
    schedule();
    document.addEventListener('visibilitychange',check);
    window.addEventListener('pageshow',check);
  }
  globalThis.Home={day,rotate,arrange,books,caption,watchQuote,description,language,clock};
})();
