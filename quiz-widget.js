/* FANTUBE MINI GAME - 독립 삽입형 초성 퀴즈 위젯
   기존 홈페이지 구조/스타일/기능을 변경하지 않고 #news 바로 앞에만 게임 영역을 삽입합니다. */
(() => {
  "use strict";
  if (document.getElementById("miniQuiz") || !Array.isArray(window.FANTUBE_QUIZ_DATA)) return;
  const newsSection = document.getElementById("news");
  if (!newsSection) return;

  const style = document.createElement("style");
  style.id = "fantube-quiz-styles";
  style.textContent = `
    .quiz-section{padding:24px 0 30px;border-bottom:1px solid var(--line)}
    .quiz-banner{display:flex;align-items:center;justify-content:space-between;gap:22px;padding:20px 24px;border:1px solid #39421f;background:linear-gradient(105deg,#171b11,#111 68%);position:relative;overflow:hidden}
    .quiz-banner:after{content:"?";position:absolute;right:190px;top:-38px;font:900 150px/1 Manrope,sans-serif;color:#d8ff4508;pointer-events:none}
    .quiz-banner-copy{min-width:0;position:relative;z-index:1}
    .quiz-kicker{font:10px "DM Mono",monospace;letter-spacing:.12em;color:var(--accent);margin-bottom:5px}
    .quiz-banner h2{font-size:clamp(18px,2.2vw,25px);line-height:1.25;letter-spacing:-.045em;margin:0 0 5px}
    .quiz-banner p{font-size:12px;color:#aaa;margin:0}
    .quiz-start{flex:none;position:relative;z-index:1;border:0;background:var(--accent);color:#090909;padding:12px 19px;font-size:12px;font-weight:900;cursor:pointer;transition:.2s}
    .quiz-start:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 5px 20px #d8ff4525}
    .quiz-start:disabled{opacity:.65;cursor:default}
    .quiz-panel{display:none;margin-top:12px;padding:22px;border:1px solid var(--line);background:#101010}
    .quiz-panel.open{display:block;animation:fantubeQuizIn .25s ease both}
    @keyframes fantubeQuizIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
    .quiz-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
    .quiz-stat{background:#191919;border:1px solid #292929;padding:10px 13px}
    .quiz-stat small{display:block;color:#888;font:9px "DM Mono",monospace;letter-spacing:.08em}
    .quiz-stat strong{display:block;margin-top:3px;font:700 22px "DM Mono",monospace;color:#f4f4f1}
    .quiz-stat.time strong{color:var(--accent)}
    .quiz-question{padding:22px 14px;text-align:center;background:#171717;border:1px solid #303030}
    .quiz-question-label{font:10px "DM Mono",monospace;color:#999;letter-spacing:.12em}
    .quiz-initials{font-size:clamp(38px,7vw,58px);font-weight:900;letter-spacing:.08em;color:var(--accent);line-height:1.2;margin:9px 0 4px}
    .quiz-hint{font-size:11px;color:#888}
    .quiz-hint-row{display:flex;align-items:center;justify-content:center;gap:10px;min-height:34px;margin-top:11px}
    .quiz-hint-button{border:1px solid #596331;background:#202615;color:var(--accent);padding:7px 13px;font-size:11px;font-weight:800;cursor:pointer;transition:background .2s,border-color .2s}
    .quiz-hint-button:hover:not(:disabled){background:#303b1b;border-color:var(--accent)}
    .quiz-hint-button:disabled{opacity:.45;cursor:not-allowed}
    .quiz-hint-message{font-size:11px;color:#d8ff45}
    .quiz-answer-row{display:flex;gap:9px;margin-top:9px}
    .quiz-answer{flex:1;min-width:0;height:46px;border:1px solid #383838;background:#080808;color:#fff;padding:0 14px;font:600 15px "Noto Sans KR",sans-serif;outline:none}
    .quiz-answer:focus{border-color:var(--accent)}
    .quiz-submit,.quiz-restart{border:1px solid var(--accent);background:var(--accent);color:#090909;padding:0 20px;font-size:12px;font-weight:900;cursor:pointer}
    .quiz-feedback{min-height:26px;margin-top:9px;text-align:center;font-size:12px;color:#aaa}
    .quiz-feedback.good{color:var(--accent)}.quiz-feedback.bad{color:#ff7777}
    .quiz-bottom{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:12px;color:#777;font-size:10px}
    .quiz-sound{display:flex;align-items:center;gap:7px;cursor:pointer;user-select:none}
    .quiz-sound input{accent-color:var(--accent)}
    .quiz-result{display:none;text-align:center;padding:24px 12px}
    .quiz-result.show{display:block}
    .quiz-result h3{font-size:25px;margin:0 0 5px}.quiz-result-score{font:800 42px "DM Mono",monospace;color:var(--accent);margin:8px 0}
    .quiz-result p{font-size:12px;color:#aaa;margin:4px 0 15px}
    .quiz-ranking{max-width:560px;margin:22px auto 18px;padding:18px;border:1px solid #343a25;background:#141610;text-align:left}
    .quiz-ranking-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:13px}
    .quiz-ranking-title strong{font:700 12px "DM Mono",monospace;letter-spacing:.08em;color:var(--accent)}
    .quiz-ranking-title span{font-size:10px;color:#888}
    .quiz-register{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-bottom:10px}
    .quiz-nickname{height:42px;min-width:0;padding:0 12px;border:1px solid #3b3b3b;background:#080808;color:#fff;font:600 13px "Noto Sans KR",sans-serif;outline:none}
    .quiz-nickname:focus{border-color:var(--accent)}
    .quiz-register-button{height:42px;padding:0 15px;border:0;background:var(--accent);color:#090909;font-size:11px;font-weight:900;cursor:pointer}
    .quiz-register-button:disabled{opacity:.45;cursor:not-allowed}
    .quiz-rank-status{min-height:18px;margin:0 0 12px;font-size:10px;color:#aaa}
    .quiz-rank-list{display:flex;flex-direction:column;gap:0}
    .quiz-rank-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 2px;border-top:1px solid #292929;font-size:12px}
    .quiz-rank-left{display:flex;align-items:center;gap:10px;min-width:0}
    .quiz-rank-number{width:22px;color:#999;font:700 11px "DM Mono",monospace}
    .quiz-rank-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#eee}
    .quiz-rank-score{flex:none;color:var(--accent);font:700 12px "DM Mono",monospace}
    .quiz-rank-empty{padding:15px 0;text-align:center;color:#777;font-size:11px}
    .quiz-restart{height:42px}
    .quiz-shake{animation:fantubeQuizShake .28s ease}
    @keyframes fantubeQuizShake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
    .quiz-ace{animation:fantubeQuizAce .7s ease}
    @keyframes fantubeQuizAce{0%,100%{box-shadow:0 0 0 transparent}50%{box-shadow:0 0 30px #d8ff4570}}
    @media(max-width:700px){.quiz-section{padding:17px 0 22px}.quiz-banner{padding:15px;gap:12px}.quiz-banner p{font-size:10px}.quiz-start{padding:11px 13px;font-size:11px}.quiz-panel{padding:14px}.quiz-stats{gap:6px}.quiz-stat{padding:8px}.quiz-stat strong{font-size:18px}.quiz-answer-row{gap:7px}.quiz-submit{padding:0 15px}}
    @media(max-width:420px){.quiz-banner{align-items:flex-start}.quiz-start{align-self:center;white-space:nowrap}.quiz-stats{grid-template-columns:repeat(2,1fr)}.quiz-bottom{align-items:flex-start;flex-direction:column}.quiz-answer{font-size:14px}.quiz-hint-row{flex-wrap:wrap;gap:6px}.quiz-hint-message{text-align:center}.quiz-ranking{padding:13px}.quiz-ranking-title{align-items:flex-start;flex-direction:column}}
  `;
  document.head.appendChild(style);

  const section = document.createElement("section");
  section.className = "quiz-section";
  section.id = "miniQuiz";
  section.setAttribute("aria-label", "K-POP 초성 스피드 퀴즈");
  section.innerHTML = `
    <div class="wrap">
      <div class="quiz-banner">
        <div class="quiz-banner-copy">
          <div class="quiz-kicker">FANTUBE MINI GAME · 01</div>
          <h2>K-POP 초성 스피드 퀴즈</h2>
          <p>60초 동안 초성을 보고 정답을 맞혀보세요. 연속 정답이면 보너스 점수!</p>
        </div>
        <button class="quiz-start" id="quizStart" type="button">게임 시작 →</button>
      </div>
      <div class="quiz-panel" id="quizPanel">
        <div class="quiz-stats">
          <div class="quiz-stat time"><small>TIME LEFT</small><strong id="quizTime">60</strong></div>
          <div class="quiz-stat"><small>SCORE</small><strong id="quizScore">0</strong></div>
          <div class="quiz-stat"><small>COMBO</small><strong id="quizCombo">0</strong></div>
          <div class="quiz-stat"><small>BEST</small><strong id="quizBest">0</strong></div>
        </div>
        <div id="quizPlayArea">
          <div class="quiz-question">
            <div class="quiz-question-label">WHAT IS THE ANSWER?</div>
            <div class="quiz-initials" id="quizInitials">ㄱㅂㅅ</div>
            <div class="quiz-hint" id="quizCategory">그룹 이름 · 멤버 이름 · 노래 제목</div>
          </div>
          <div class="quiz-hint-row">
            <button class="quiz-hint-button" id="quizHintButton" type="button">힌트 보기 (-5점)</button>
            <span class="quiz-hint-message" id="quizHintMessage" aria-live="polite"></span>
          </div>
          <form class="quiz-answer-row" id="quizForm">
            <input class="quiz-answer" id="quizAnswer" type="text" autocomplete="off" placeholder="정답을 입력하세요" aria-label="퀴즈 정답">
            <button class="quiz-submit" type="submit">정답 확인</button>
          </form>
          <div class="quiz-feedback" id="quizFeedback" aria-live="polite">정답을 입력하고 Enter를 누르세요!</div>
          <div class="quiz-bottom">
            <span>힌트 사용 시 -5점(문제당 1회) · 오답이면 -5초 · 정답이면 연속 보너스</span>
            <label class="quiz-sound"><input type="checkbox" id="quizSound" checked> 효과음 켜기</label>
          </div>
        </div>
        <div class="quiz-result" id="quizResult" aria-live="polite">
          <h3 id="quizResultTitle">TIME OVER!</h3>
          <div class="quiz-result-score" id="quizFinalScore">0점</div>
          <p id="quizResultMessage">멋진 도전이었어요!</p>
          <div class="quiz-ranking" id="quizRankingPanel">
            <div class="quiz-ranking-title"><strong>🏆 FANTUBE QUIZ TOP 10</strong><span>닉네임·최고 점수 공개</span></div>
            <form class="quiz-register" id="quizRegisterForm">
              <input class="quiz-nickname" id="quizNickname" type="text" maxlength="12" autocomplete="nickname" placeholder="닉네임 입력 (2~12자)" aria-label="랭킹에 등록할 닉네임">
              <button class="quiz-register-button" id="quizRegisterButton" type="submit">점수 등록</button>
            </form>
            <div class="quiz-rank-status" id="quizRankStatus" aria-live="polite">닉네임을 등록하면 최고 점수가 랭킹에 반영됩니다.</div>
            <div class="quiz-rank-list" id="quizRankList"><div class="quiz-rank-empty">랭킹을 불러오는 중입니다.</div></div>
          </div>
          <button class="quiz-restart" id="quizRestart" type="button">게임 다시 하기 ↻</button>
        </div>
      </div>
    </div>`;
  newsSection.parentNode.insertBefore(section, newsSection);

  const $ = id => document.getElementById(id);
  const INITIALS = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
  const clean = value => String(value || "").toLowerCase().replace(/[\s·ㆍ.,!?_'’\-()]/g, "");
  const toInitials = value => [...clean(value)].map(ch => {
    const code = ch.charCodeAt(0) - 0xAC00;
    return code >= 0 && code <= 11171 ? INITIALS[Math.floor(code / 588)] : ch;
  }).join("");

  // 멤버 이름 → 소속 그룹
  const memberGroup = {
    "지민":"방탄소년단","정국":"방탄소년단","뷔":"방탄소년단","진":"방탄소년단","제이홉":"방탄소년단","슈가":"방탄소년단","rm":"방탄소년단",
    "리사":"블랙핑크","제니":"블랙핑크","지수":"블랙핑크","로제":"블랙핑크",
    "나연":"트와이스","정연":"트와이스","모모":"트와이스","사나":"트와이스","지효":"트와이스","미나":"트와이스","다현":"트와이스","채영":"트와이스","쯔위":"트와이스",
    "카리나":"에스파","윈터":"에스파","지젤":"에스파","닝닝":"에스파",
    "안유진":"아이브","가을":"아이브","레이":"아이브","장원영":"아이브","리즈":"아이브","이서":"아이브",
    "김채원":"르세라핌","사쿠라":"르세라핌","허윤진":"르세라핌","카즈하":"르세라핌","홍은채":"르세라핌",
    "민지":"뉴진스","하니":"뉴진스","다니엘":"뉴진스","해린":"뉴진스","혜인":"뉴진스",
    "설윤":"엔믹스","해원":"엔믹스","릴리":"엔믹스","배이":"엔믹스","규진":"엔믹스",
    "예지":"있지","리아":"있지","류진":"있지","채령":"있지","유나":"있지",
    "아린":"오마이걸 · 앳하트","봄":"앳하트","서현":"앳하트","나현":"앳하트","케이틀린":"앳하트","미치":"앳하트",
    "호시":"세븐틴","우지":"세븐틴","민규":"세븐틴","정한":"세븐틴","조슈아":"세븐틴","준":"세븐틴","디에잇":"세븐틴","승관":"세븐틴","도겸":"세븐틴","원우":"세븐틴","에스쿱스":"세븐틴",
    "태용":"엔시티","마크":"엔시티","해찬":"엔시티","재현":"엔시티","도영":"엔시티","쟈니":"엔시티","유타":"엔시티","정우":"엔시티","태일":"엔시티",
    "성한빈":"제로베이스원","장하오":"제로베이스원","김지웅":"제로베이스원","석매튜":"제로베이스원","김태래":"제로베이스원","리키":"제로베이스원","김규빈":"제로베이스원","한유진":"제로베이스원",
    "성훈":"엔하이픈","정원":"엔하이픈","희승":"엔하이픈","제이":"엔하이픈","선우":"엔하이픈","니키":"엔하이픈",
    "수빈":"투모로우바이투게더","연준":"투모로우바이투게더","범규":"투모로우바이투게더","태현":"투모로우바이투게더","휴닝카이":"투모로우바이투게더",
    "쇼타로":"라이즈","은석":"라이즈","성찬":"라이즈","원빈":"라이즈","소희":"라이즈","앤톤":"라이즈",
    "명재현":"보이넥스트도어","태산":"보이넥스트도어","이한":"보이넥스트도어","운학":"보이넥스트도어",
    "유리":"소녀시대","윤아":"소녀시대","태연":"소녀시대","효연":"소녀시대","수영":"소녀시대","써니":"소녀시대","티파니":"소녀시대",
    "예은":"원더걸스","선미":"원더걸스","소희":"원더걸스","유빈":"원더걸스","혜림":"원더걸스",
    "현아":"포미닛","가인":"브라운아이드걸스","나르샤":"브라운아이드걸스","제아":"브라운아이드걸스","미료":"브라운아이드걸스",
    "보미":"에이핑크","초롱":"에이핑크","은지":"에이핑크","남주":"에이핑크","하영":"에이핑크",
    "솔라":"마마무","문별":"마마무","휘인":"마마무","화사":"마마무",
    "유아":"오마이걸","승희":"오마이걸","효정":"오마이걸","미미":"오마이걸"
  };

  // 노래 제목 → 발표 그룹. 곡명이 겹치는 경우 복수 그룹을 표시합니다.
  const songGroup = {
    "다이너마이트":"방탄소년단","버터":"방탄소년단","봄날":"방탄소년단","작은것들을위한시":"방탄소년단","불타오르네":"방탄소년단","피땀눈물":"방탄소년단","세븐":"정국(솔로)",
    "러브식걸즈":"블랙핑크","뚜두뚜두":"블랙핑크","하우유라이크댓":"블랙핑크","셧다운":"블랙핑크","마지막처럼":"블랙핑크","휘파람":"블랙핑크",
    "치얼업":"트와이스","티티":"트와이스","왓이즈러브":"트와이스","팬시":"트와이스","필스페셜":"트와이스","알콜프리":"트와이스","더필즈":"트와이스","라이키":"트와이스",
    "빨간맛":"레드벨벳","피카부":"레드벨벳","싸이코":"레드벨벳","퀸덤":"레드벨벳","필마이리듬":"레드벨벳",
    "넥스트레벨":"에스파","새비지":"에스파","스파이시":"에스파","드라마":"에스파","슈퍼노바":"에스파",
    "러브다이브":"아이브","애프터라이크":"아이브","아이엠":"아이브","키치":"아이브","배디":"아이브","일레븐":"아이브",
    "오엠지":"뉴진스","디토":"뉴진스","하입보이":"뉴진스","어텐션":"뉴진스","슈퍼샤이":"뉴진스",
    "이브프시케그리고푸른수염의아내":"르세라핌","안티프래자일":"르세라핌","피어리스":"르세라핌","이지":"르세라핌","언포기븐":"르세라핌","스마트":"르세라핌",
    "마그네틱":"아일릿","럭키걸신드롬":"아일릿","러브미라이크디스":"엔믹스","다이스":"엔믹스","오오":"엔믹스",
    "체셔":"있지","스니커즈":"있지","달라달라":"있지","워너비":"있지","로코":"있지",
    "톡식":"베이비몬스터","테디베어":"스테이씨","버블":"스테이씨","파피":"스테이씨",
    "애프터스쿨":"애프터스쿨","던던댄스":"오마이걸","살짝설렜어":"오마이걸","돌핀":"오마이걸",
    "힙":"마마무","데칼코마니":"마마무","넌이즈뭔들":"마마무","음오아예":"마마무",
    "아주나이스":"세븐틴","손오공":"세븐틴","음악의신":"세븐틴","울고싶지않아":"세븐틴","핫":"세븐틴","만세":"세븐틴","락위드유":"세븐틴",
    "슈퍼":"세븐틴","매니악":"스트레이키즈","신메뉴":"스트레이키즈","소리꾼":"스트레이키즈","특":"스트레이키즈","락":"스트레이키즈","백도어":"스트레이키즈","케이스143":"스트레이키즈","갓스메뉴":"스트레이키즈",
    "바이트미":"엔하이픈","폴라로이드러브":"엔하이픈","드렁크데이즈드":"엔하이픈","피버":"엔하이픈","기븐테이큰":"엔하이픈","크라임씬":"엔하이픈","초이스":"엔하이픈",
    "겟어기타":"라이즈","러브119":"라이즈","붐붐베이스":"라이즈","메모리즈":"라이즈","톡색시":"라이즈",
    "인블룸":"제로베이스원","크러시":"제로베이스원","원앤온리":"보이넥스트도어","첫만남은계획대로되지않아":"투어스","플롯트위스트":"투어스","헤이헤이":"투어스",
    "마에스트로":"세븐틴","으르렁":"엑소","중독":"엑소","콜미베이비":"엑소","러브샷":"엑소","캔디":"에이치오티","미로틱":"동방신기","주문":"동방신기","라이징선":"동방신기",
    "픽션":"비스트","쇼크":"비스트","뷰티풀나이트":"비스트","저스트라잌디스":"비스트","뱅뱅뱅":"빅뱅","판타스틱베이비":"빅뱅","하루하루":"빅뱅","거짓말":"빅뱅","맨정신":"빅뱅","에라모르겠다":"빅뱅","리플레이":"샤이니","링딩동":"샤이니"
  };

  const groupClue = {
    "방탄소년단":"대표곡: 다이너마이트","블랙핑크":"대표곡: 뚜두뚜두","트와이스":"대표곡: 치얼업","레드벨벳":"대표곡: 빨간맛","에스파":"대표곡: 넥스트레벨","아이브":"대표곡: 러브다이브","르세라핌":"대표곡: 안티프래자일","뉴진스":"대표곡: 하입보이","엔믹스":"대표곡: 대시","있지":"대표곡: 워너비","오마이걸":"대표곡: 살짝 설렜어","마마무":"대표곡: 넌 is 뭔들","세븐틴":"대표곡: 아주 나이스","스트레이키즈":"대표곡: 신메뉴","라이즈":"대표곡: 겟 어 기타","앳하트":"K-POP 걸그룹","엑소":"대표곡: 으르렁","샤이니":"대표곡: 링딩동","빅뱅":"대표곡: 뱅뱅뱅","소녀시대":"대표곡: 다시 만난 세계","원더걸스":"대표곡: 텔미","에이핑크":"대표곡: 미스터 츄"
  };

  const grouped = new Map();
  for (const item of window.FANTUBE_QUIZ_DATA) {
    if (!Array.isArray(item) || item.length < 2) continue;
    const category = String(item[0] || "");
    const answer = String(item[1] || "");
    const prompt = toInitials(answer);
    if (!prompt || /[a-z]/i.test(prompt)) continue;
    if (!grouped.has(prompt)) grouped.set(prompt, {prompt, categories:new Set(), answers:[]});
    const q = grouped.get(prompt);
    q.categories.add(category);
    if (!q.answers.some(a => clean(a.answer) === clean(answer))) q.answers.push({answer, category});
  }
  const questionBank = [...grouped.values()].map(q => ({...q, categories:[...q.categories]}));

  const BEST_KEY = "fantube_kpop_quiz_best_v1";
  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch (e) {}
  let score=0, combo=0, timeLeft=60, current=null, deck=[], timer=null, running=false, audio=null, answered=false, hintUsed=false, soundOn=true, scoreSubmitted=false;
  const els = {
    panel:$("quizPanel"), start:$("quizStart"), time:$("quizTime"), score:$("quizScore"), combo:$("quizCombo"), best:$("quizBest"),
    initials:$("quizInitials"), category:$("quizCategory"), form:$("quizForm"), answer:$("quizAnswer"), feedback:$("quizFeedback"),
    hintButton:$("quizHintButton"), hintMessage:$("quizHintMessage"), result:$("quizResult"), play:$("quizPlayArea"), final:$("quizFinalScore"),
    resultTitle:$("quizResultTitle"), resultMessage:$("quizResultMessage"), restart:$("quizRestart"), sound:$("quizSound"),
    registerForm:$("quizRegisterForm"), nickname:$("quizNickname"), registerButton:$("quizRegisterButton"), rankStatus:$("quizRankStatus"), rankList:$("quizRankList")
  };
  els.best.textContent = best;

  function shuffle(list){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function updateStats(){els.time.textContent=Math.max(0,Math.ceil(timeLeft));els.score.textContent=score;els.combo.textContent=combo;els.best.textContent=best;els.time.style.color=timeLeft<=10?"#ff7777":"";}
  function getHint(q){
    const lines=[];
    for(const item of q.answers){
      const key=clean(item.answer);
      if(item.category==="멤버"){
        const group=memberGroup[key];
        if(group) lines.push(`${group} 멤버`);
      }else if(item.category==="노래"){
        const group=songGroup[key];
        if(group) lines.push(`${group}의 노래`);
      }else if(item.category==="그룹"){
        const clue=groupClue[key];
        if(clue) lines.push(clue);
      }
    }
    const unique=[...new Set(lines)];
    if(unique.length) return unique.slice(0,3).join(" / ")+(unique.length>3?` 외 ${unique.length-3}개 관련 단서`:"");
    const cats=q.categories;
    if(cats.length===1&&cats[0]==="멤버") return "멤버 이름 문제예요. 어느 그룹의 멤버인지 떠올려 보세요.";
    if(cats.length===1&&cats[0]==="노래") return "노래 제목 문제예요. 곡을 발표한 아티스트를 떠올려 보세요.";
    if(cats.length===1&&cats[0]==="그룹") return "그룹 이름 문제예요. 대표곡이나 소속사를 떠올려 보세요.";
    return "그룹·멤버·노래 제목 중 하나예요. K-POP 아티스트를 떠올려 보세요.";
  }
  function nextQuestion(){
    if(!deck.length){finish(true);return;}
    current=deck.pop();answered=false;hintUsed=false;els.hintButton.disabled=false;els.hintMessage.textContent="";
    els.initials.textContent=current.prompt;
    els.category.textContent=current.categories.join(" · ")+" · 초성에 맞는 정답을 입력하세요";
    els.answer.value="";els.answer.focus();
  }
  function audioContext(){const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return null;if(!audio)audio=new Ctx();if(audio.state==="suspended")audio.resume();return audio;}
  function tone(freq,start,duration,type="sine",gain=.05){if(!soundOn)return;const ctx=audioContext();if(!ctx)return;const osc=ctx.createOscillator(),vol=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,ctx.currentTime+start);vol.gain.setValueAtTime(.0001,ctx.currentTime+start);vol.gain.exponentialRampToValueAtTime(gain,ctx.currentTime+start+.015);vol.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+start+duration);osc.connect(vol);vol.connect(ctx.destination);osc.start(ctx.currentTime+start);osc.stop(ctx.currentTime+start+duration+.03);}
  function noiseBurst(start,duration,gain=.025){if(!soundOn)return;const ctx=audioContext();if(!ctx)return;const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);const src=ctx.createBufferSource(),vol=ctx.createGain();src.buffer=buffer;vol.gain.setValueAtTime(gain,ctx.currentTime+start);vol.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+start+duration);src.connect(vol);vol.connect(ctx.destination);src.start(ctx.currentTime+start);}
  function correctSound(){tone(660,0,.16,"triangle",.07);tone(880,.12,.2,"triangle",.07);tone(1175,.28,.24,"triangle",.06);for(let i=0;i<5;i++)noiseBurst(.18+i*.09,.055,.018);}
  function wrongSound(){tone(170,0,.22,"sawtooth",.07);tone(115,.12,.25,"square",.045);}
  function setFeedback(message,type=""){els.feedback.textContent=message;els.feedback.className="quiz-feedback"+(type?" "+type:"");}
  function showHint(){if(!running||!current||answered||hintUsed)return;hintUsed=true;score-=5;els.hintButton.disabled=true;els.hintMessage.textContent="힌트: "+getHint(current);setFeedback("힌트를 사용했습니다. 5점이 차감됐어요.");updateStats();}
  function renderRankings(rows){els.rankList.replaceChildren();if(!Array.isArray(rows)||!rows.length){const empty=document.createElement("div");empty.className="quiz-rank-empty";empty.textContent="아직 등록된 기록이 없습니다. 첫 번째 랭커가 되어보세요!";els.rankList.appendChild(empty);return;}rows.slice(0,10).forEach((row,index)=>{const line=document.createElement("div");line.className="quiz-rank-row";const left=document.createElement("div");left.className="quiz-rank-left";const number=document.createElement("span");number.className="quiz-rank-number";number.textContent=index<3?["🥇","🥈","🥉"][index]:String(index+1);const name=document.createElement("span");name.className="quiz-rank-name";name.textContent=row.nickname;const points=document.createElement("strong");points.className="quiz-rank-score";points.textContent=`${Number(row.score)||0}점`;left.append(number,name);line.append(left,points);els.rankList.appendChild(line);});}
  async function loadRankings(){els.rankList.innerHTML='<div class="quiz-rank-empty">랭킹을 불러오는 중입니다.</div>';try{const response=await fetch("/api/quiz-ranking",{headers:{"Accept":"application/json"},cache:"no-store"});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"랭킹을 불러오지 못했습니다.");renderRankings(data.rankings);}catch(error){els.rankList.innerHTML='<div class="quiz-rank-empty">랭킹 서버 연결을 확인해 주세요.</div>';els.rankStatus.textContent="랭킹 API가 연결되면 TOP 10이 표시됩니다.";}}
  async function registerScore(event){event.preventDefault();if(scoreSubmitted)return;const nickname=els.nickname.value.trim().replace(/\s+/g," ");if([...nickname].length<2||[...nickname].length>12){els.rankStatus.textContent="닉네임은 2~12자로 입력해 주세요.";return;}els.registerButton.disabled=true;els.rankStatus.textContent="점수를 등록하고 있습니다...";try{const response=await fetch("/api/quiz-ranking",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({nickname,score:Math.max(0,score)})});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"점수 등록에 실패했습니다.");scoreSubmitted=true;els.nickname.disabled=true;els.registerButton.textContent="등록 완료";els.rankStatus.textContent=data.updated?"점수가 랭킹에 반영됐습니다! 같은 닉네임은 최고 점수만 기록됩니다.":"기존 기록보다 낮거나 같은 점수입니다. 최고 기록은 유지됩니다.";renderRankings(data.rankings);}catch(error){els.rankStatus.textContent=error.message||"점수 등록에 실패했습니다.";els.registerButton.disabled=false;}}
  function submitAnswer(value){if(!running||!current||answered)return;const answer=clean(value);if(!answer){setFeedback("정답을 입력해 주세요.");return;}const accepted=current.answers.some(item=>clean(item.answer)===answer);answered=true;if(accepted){combo++;const points=combo===1?10:combo===2?12:combo===3?15:combo===4?18:20;score+=points;correctSound();if(combo===10){setFeedback("FANTUBE ACE! 10연속 정답! 대단해요!","good");els.panel.classList.remove("quiz-ace");void els.panel.offsetWidth;els.panel.classList.add("quiz-ace");}else setFeedback(`정답! +${points}점${combo>1?` · ${combo}연속 콤보`:""}`,"good");updateStats();window.setTimeout(()=>{if(running)nextQuestion();},420);}else{combo=0;timeLeft=Math.max(0,timeLeft-5);wrongSound();els.panel.classList.remove("quiz-shake");void els.panel.offsetWidth;els.panel.classList.add("quiz-shake");setFeedback("땡! 오답입니다. 시간 5초 차감!","bad");updateStats();if(timeLeft<=0)finish();else window.setTimeout(()=>{if(running)nextQuestion();},550);}}
  function start(){if(timer)clearInterval(timer);score=0;combo=0;timeLeft=60;current=null;deck=shuffle(questionBank);scoreSubmitted=false;running=true;els.play.style.display="";els.result.classList.remove("show");els.nickname.disabled=false;els.nickname.value="";els.registerButton.disabled=false;els.registerButton.textContent="점수 등록";els.rankStatus.textContent="닉네임을 등록하면 최고 점수가 랭킹에 반영됩니다.";els.panel.classList.add("open");els.start.textContent="게임 진행 중...";els.start.disabled=true;setFeedback("정답을 입력하고 Enter를 누르세요!");updateStats();nextQuestion();timer=setInterval(()=>{if(!running)return;timeLeft=Math.max(0,timeLeft-.1);updateStats();if(timeLeft<=0)finish();},100);}
  function finish(allCleared=false){if(!running)return;running=false;if(timer)clearInterval(timer);timer=null;if(score>best){best=score;try{localStorage.setItem(BEST_KEY,String(best));}catch(e){}}updateStats();els.play.style.display="none";els.result.classList.add("show");els.final.textContent=score+"점";els.resultTitle.textContent=allCleared?"ALL CLEAR!":(score>=200?"FANTUBE ACE!":"TIME OVER!");els.resultMessage.textContent=`총 ${score}점 · 최고 기록 ${best}점 · ${questionBank.length}개 초성 문제로 다시 도전해 보세요!`;els.start.hidden=true;els.start.disabled=false;els.rankStatus.textContent="닉네임을 등록하면 최고 점수가 랭킹에 반영됩니다.";loadRankings();}

  els.hintButton.addEventListener("click",showHint);
  els.start.addEventListener("click",start);
  els.restart.addEventListener("click",start);
  els.form.addEventListener("submit",event=>{event.preventDefault();submitAnswer(els.answer.value);});
  els.registerForm.addEventListener("submit",registerScore);
  els.sound.addEventListener("change",()=>{soundOn=els.sound.checked;});
  els.start.setAttribute("aria-controls","quizPanel");
})();
