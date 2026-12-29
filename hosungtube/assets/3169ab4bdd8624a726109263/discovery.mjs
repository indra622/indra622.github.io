import {pairs} from './daily.mjs';
globalThis.Discovery = Object.freeze({recent:()=>["AcOgIBBR3n8","feFgvZRx7Gk","VRP6MsTGD9o","00Ah_iwc4gc","_g5aN8M_JCc","QuG2vPB-BME","VqXJJq-sQt8","WQ5AhrvPJNQ","ke0Hx4tf7xQ","WwLdAvTfH04","SKVELB4qqOo","wb5zDL8WJtI","4P5zE_4Wyqc","YTen4vzlAW0"]});
globalThis.ReviewedQuotes = pairs;
'use strict';
(() => {
  const {day,rotate,clock}=globalThis.TubeCalendar;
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
  globalThis.Home={day,rotate,arrange,books,caption,watchQuote,description,language,clock};
})();
