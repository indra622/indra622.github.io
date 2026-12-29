'use strict';
globalThis.TubeCalendar = (() => {
  const day = now => new Date(now + 9 * 3600000).toISOString().slice(0,10);
  function rotate(rows,date) {
    const pool=rows.filter(q=>q.approvedOn<=date && (!q.addedOn||q.addedOn<=date));
    if(!pool.length)return [];
    const today=pool.findIndex(q=>q.source.startsWith('aig-')&&q.addedOn===date);
    const start=today>=0?today:Math.floor(Date.parse(date)/86400000)%pool.length;
    return pool.slice(start).concat(pool.slice(0,start));
  }
  function clock(refresh){
    let last=day(Date.now());
    const check=()=>{const next=day(Date.now());if(last!==next){last=next;refresh()}};
    const schedule=()=>setTimeout(()=>{check();schedule()},86400000-(Date.now()+32400000)%86400000);
    schedule();
    document.addEventListener('visibilitychange',check);
    window.addEventListener('pageshow',check);
  }
  return {day,rotate,clock};
})();
export const calendar=globalThis.TubeCalendar;
export const pairs=[{"videoId":"z599H8INod8","source":"b10","language":"ko","approvedOn":"2026-12-29","text":"퇴마록을 본 적 있는 사람들이면 그냥 다 보는 게 좋을 정도로 강력하게 추천한다.","emphasis":"퇴마록","addedOn":null,"title":"신 퇴마록, 25년 묵힌 세계관을 꺼내다 | 신 퇴마록 2부","channel":"알라딘 만권당TV","book":"퇴마록 신세편"},{"videoId":"8qE8wBlRHJ4","source":"b13","language":"ko","approvedOn":"2026-12-29","text":"그리고 세션이 끝나면 잊어준다는 것도 편안한 대화에 한 몫 하는 것 같다.","emphasis":"잊어준다는","addedOn":null,"title":"AI에게 고민 털어놓는 사람들 조만간 겪게 될 변화ㅣ이모란 교수ㅣ보라토크","channel":"교보문고 보라","book":"우리는 왜 AI에게 속마음을 털어놓을까"},{"videoId":"nuQ5Qt3D1gU","source":"aig-127","language":"en","approvedOn":"2026-12-29","text":"모든 소리를 글자로 바꿀 필요가 있을까요?","emphasis":"글자로","addedOn":null,"title":"Introducing Thud: The First Audio Action Model","channel":"MIRA","book":null},{"videoId":"nVImVgKpoOY","source":"aig-135","language":"en","approvedOn":"2026-12-29","text":"'초지능'이라는 표현은 살짝 에바 같습니다.","emphasis":"초지능","addedOn":null,"title":"LLM & AI Agent Benchmarks vs Reality: Why AI Applications Break","channel":"IBM Technology","book":null},{"videoId":"WwLdAvTfH04","source":"aig-170","language":"ko","approvedOn":"2026-12-29","text":"모든 조사는 본인들이 한거임을 감안하면 정말 나쁜말은 하나 없이 좋은 것만 이야기한 것 같습니다.","emphasis":"좋은 것만","addedOn":"2026-12-19","title":"기술은 더 넓게, 안전 기준은 더 높게","channel":"Ki-jung Kim (akaslany)","book":null},{"videoId":"16bKLuAZvyw","source":"b11","language":"en","approvedOn":"2026-12-29","text":"책 두께에 기겁했지만, 엄청나게 몰입해서 읽을 수 있었던 흡입력 덕분에 예상했던 기간의 절반만 걸렸던 것 같다.","emphasis":"기겁했지만","addedOn":null,"title":"Andy Weir on Balancing Science and Story | PROJECT HAIL MARY","channel":"Penguin Random House","book":"프로젝트 헤일메리"},{"videoId":"wb5zDL8WJtI","source":"aig-160","language":"ko","approvedOn":"2026-12-29","text":"통역 품질은 직접 써봐야 정확하겠지만 한국 먼저 챙겨주는건 신기하네요.","emphasis":"한국 먼저","addedOn":"2026-12-09","title":"구글 Gemini 4 Live 정리: 첫 응답 0.39초, 프로액티브 비디오·음성 복제 | Live Translate와 독립 평가 순위","channel":"AI.Curation","book":null},{"videoId":"ke0Hx4tf7xQ","source":"aig-169","language":"en","approvedOn":"2026-12-29","text":"에이전트의 점수보다 실패 이유를 파악하는게 더 중요하니까요","emphasis":"실패 이유","addedOn":"2026-12-19","title":"How to Analyze Agent Traces at Scale For Evals","channel":"Hamel Husain","book":null}];
