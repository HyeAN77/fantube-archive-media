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
    .quiz-section{padding:14px 0 18px;border-bottom:1px solid var(--line)}
    .quiz-banner{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 18px;border:1px solid #39421f;background:linear-gradient(105deg,#171b11,#111 68%);position:relative;overflow:hidden}
    .quiz-banner:after{content:"?";position:absolute;right:150px;top:-32px;font:900 115px/1 Manrope,sans-serif;color:#d8ff4508;pointer-events:none}
    .quiz-banner-copy{min-width:0;position:relative;z-index:1}
    .quiz-kicker{font:9px "DM Mono",monospace;letter-spacing:.12em;color:var(--accent);margin-bottom:3px}
    .quiz-banner h2{font-size:clamp(16px,1.8vw,21px);line-height:1.25;letter-spacing:-.045em;margin:0 0 3px}
    .quiz-banner p{font-size:11px;color:#aaa;margin:0}
    .quiz-start{flex:none;position:relative;z-index:1;border:0;background:var(--accent);color:#090909;padding:10px 16px;font-size:11px;font-weight:900;cursor:pointer;transition:.2s}
    .quiz-start:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 5px 20px #d8ff4525}
    .quiz-start:disabled{opacity:.65;cursor:default}
    .quiz-panel{display:none;margin-top:8px;padding:14px;border:1px solid var(--line);background:#101010}
    .quiz-panel.open{display:block;animation:fantubeQuizIn .25s ease both}
    @keyframes fantubeQuizIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
    .quiz-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:10px}
    .quiz-stat{background:#191919;border:1px solid #292929;padding:7px 10px}
    .quiz-stat small{display:block;color:#888;font:8px "DM Mono",monospace;letter-spacing:.08em}
    .quiz-stat strong{display:block;margin-top:2px;font:700 18px "DM Mono",monospace;color:#f4f4f1}
    .quiz-stat.time strong{color:var(--accent)}
    .quiz-question{padding:13px 12px;text-align:center;background:#171717;border:1px solid #303030}
    .quiz-question-label{font:9px "DM Mono",monospace;color:#999;letter-spacing:.12em}
    .quiz-initials{font-size:clamp(32px,5vw,46px);font-weight:900;letter-spacing:.08em;color:var(--accent);line-height:1.15;margin:6px 0 3px}
    .quiz-hint{font-size:10px;color:#888}
    .quiz-hint-row{display:flex;align-items:center;justify-content:center;gap:8px;min-height:28px;margin-top:7px}
    .quiz-hint-button{border:1px solid #596331;background:#202615;color:var(--accent);padding:6px 11px;font-size:10px;font-weight:800;cursor:pointer;transition:background .2s,border-color .2s}
    .quiz-hint-button:hover:not(:disabled){background:#303b1b;border-color:var(--accent)}
    .quiz-hint-button:disabled{opacity:.45;cursor:not-allowed}
    .quiz-hint-message{font-size:10px;color:#d8ff45}
    .quiz-answer-row{display:flex;gap:7px;margin-top:7px}
    .quiz-answer{flex:1;min-width:0;height:40px;border:1px solid #383838;background:#080808;color:#fff;padding:0 11px;font:600 14px "Noto Sans KR",sans-serif;outline:none}
    .quiz-answer:focus{border-color:var(--accent)}
    .quiz-submit,.quiz-restart{border:1px solid var(--accent);background:var(--accent);color:#090909;padding:0 16px;font-size:11px;font-weight:900;cursor:pointer}
    .quiz-feedback{min-height:22px;margin-top:6px;text-align:center;font-size:11px;color:#aaa}
    .quiz-feedback.good{color:var(--accent)}.quiz-feedback.bad{color:#ff7777}
    .quiz-bottom{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:8px;color:#777;font-size:9px}
    .quiz-sound{display:flex;align-items:center;gap:6px;cursor:pointer;user-select:none}
    .quiz-sound input{accent-color:var(--accent)}
    
.quiz-result{display:none;text-align:center;padding:10px 6px}
.quiz-result.show{display:block}
.quiz-result h3{font-size:18px;margin:0 0 2px}
.quiz-result-score{font:800 28px "DM Mono",monospace;color:var(--accent);margin:2px 0}
.quiz-result p{font-size:10px;color:#aaa;margin:2px 0 6px}
.quiz-ranking{max-width:500px;margin:7px auto;padding:9px 12px;border:1px solid #343a25;background:#141610;text-align:left}
.quiz-ranking-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px}
.quiz-ranking-title strong{font:700 10px "DM Mono",monospace;letter-spacing:.08em;color:var(--accent)}
.quiz-ranking-title span{font-size:9px;color:#888}
.quiz-register{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin-bottom:4px}
.quiz-nickname{height:32px;min-width:0;padding:0 9px;border:1px solid #3b3b3b;background:#080808;color:#fff;font:600 11px "Noto Sans KR",sans-serif;outline:none}
.quiz-nickname:focus{border-color:var(--accent)}
.quiz-register-button{height:32px;padding:0 11px;border:0;background:var(--accent);color:#090909;font-size:10px;font-weight:900;cursor:pointer}
.quiz-register-button:disabled{opacity:.45;cursor:not-allowed}
.quiz-rank-status{min-height:14px;margin:0 0 4px;font-size:9px;color:#aaa}
.quiz-rank-list{display:flex;flex-direction:column;gap:0;max-height:190px;overflow-y:auto;overscroll-behavior:contain}
.quiz-rank-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 2px;border-top:1px solid #292929;font-size:10px}
.quiz-rank-left{display:flex;align-items:center;gap:8px;min-width:0}
.quiz-rank-number{width:20px;color:#999;font:700 10px "DM Mono",monospace}
.quiz-rank-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#eee}
.quiz-rank-score{flex:none;color:var(--accent);font:700 10px "DM Mono",monospace}
.quiz-rank-empty{padding:8px 0;text-align:center;color:#777;font-size:10px}
.quiz-restart{height:32px;padding:0 14px;margin-top:2px}
.quiz-shake{animation:fantubeQuizShake .28s ease}
    @keyframes fantubeQuizShake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
    .quiz-ace{animation:fantubeQuizAce .7s ease}
    @keyframes fantubeQuizAce{0%,100%{box-shadow:0 0 0 transparent}50%{box-shadow:0 0 30px #d8ff4570}}
    @media(max-width:700px){
      .quiz-section{padding:11px 0 15px}
      .quiz-banner{padding:10px 12px;gap:9px}
      .quiz-banner p{font-size:9px}
      .quiz-start{padding:9px 11px;font-size:10px}
      .quiz-panel{padding:10px}
      .quiz-stats{gap:5px;margin-bottom:8px}
      .quiz-stat{padding:6px 8px}
      .quiz-stat strong{font-size:16px}
      .quiz-answer-row{gap:6px}
      .quiz-submit{padding:0 12px}
    }
    @media(max-width:420px){
      .quiz-banner{align-items:center}
      .quiz-banner h2{font-size:15px}
      .quiz-banner p{font-size:9px;line-height:1.4}
      .quiz-start{align-self:center;white-space:nowrap;padding:8px 9px}
      .quiz-stats{grid-template-columns:repeat(2,1fr)}
      .quiz-bottom{align-items:flex-start;flex-direction:column}
      .quiz-answer{font-size:13px}
      .quiz-hint-row{flex-wrap:wrap;gap:5px}
      .quiz-hint-message{text-align:center}
      .quiz-ranking{padding:10px}
      .quiz-ranking-title{align-items:flex-start;flex-direction:column}
    }
        /* 아이폰 입력창 자동 확대 방지 */
    @media(max-width:700px){
      .quiz-answer,
      .quiz-nickname{
        font-size:16px !important;
      }
    }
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
    "아린":"앳하트","봄":"앳하트","서현":"앳하트","나현":"앳하트","케이틀린":"앳하트","미치":"앳하트",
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
    "테디베어":"스테이씨","버블":"스테이씨","파피":"스테이씨",
    "던던댄스":"오마이걸","살짝설렜어":"오마이걸","돌핀":"오마이걸",
    "힙":"마마무","데칼코마니":"마마무","넌이즈뭔들":"마마무","음오아예":"마마무",
    "아주나이스":"세븐틴","손오공":"세븐틴","음악의신":"세븐틴","울고싶지않아":"세븐틴","핫":"세븐틴","만세":"세븐틴","락위드유":"세븐틴",
    "슈퍼":"세븐틴","매니악":"스트레이키즈","신메뉴":"스트레이키즈","소리꾼":"스트레이키즈","특":"스트레이키즈","락":"스트레이키즈","백도어":"스트레이키즈","케이스143":"스트레이키즈","갓스메뉴":"스트레이키즈",
    "바이트미":"엔하이픈","폴라로이드러브":"엔하이픈","드렁크데이즈드":"엔하이픈","피버":"엔하이픈","기븐테이큰":"엔하이픈","크라임씬":"엔하이픈","초이스":"엔하이픈",
    "겟어기타":"라이즈","러브119":"라이즈","붐붐베이스":"라이즈","메모리즈":"라이즈","톡색시":"라이즈",
    "인블룸":"제로베이스원","크러시":"제로베이스원","원앤온리":"보이넥스트도어","첫만남은계획대로되지않아":"투어스","플롯트위스트":"투어스","헤이헤이":"투어스",
    "마에스트로":"세븐틴","으르렁":"엑소","중독":"엑소","콜미베이비":"엑소","러브샷":"엑소","캔디":"에이치오티","미로틱":"동방신기","주문":"동방신기","라이징선":"동방신기",
    "픽션":"비스트","쇼크":"비스트","뷰티풀나이트":"비스트","저스트라잌디스":"비스트","뱅뱅뱅":"빅뱅","판타스틱베이비":"빅뱅","하루하루":"빅뱅","거짓말":"빅뱅","맨정신":"빅뱅","에라모르겠다":"빅뱅","리플레이":"샤이니","링딩동":"샤이니",
    "체크메이트":"더보이즈","넌내게반했어":"씨엔블루"
  };

const groupMembers = {
    "방탄소년단":["RM","진","슈가","제이홉","지민","뷔","정국"],
    "블랙핑크":["지수","제니","로제","리사"],
    "트와이스":["나연","정연","모모","사나","지효","미나","다현","채영","쯔위"],
    "레드벨벳":["아이린","슬기","웬디","조이","예리"],
    "에스파":["카리나","지젤","윈터","닝닝"],
    "아이브":["안유진","가을","레이","장원영","리즈","이서"],
    "르세라핌":["김채원","사쿠라","허윤진","카즈하","홍은채"],
    "뉴진스":["민지","하니","다니엘","해린","혜인"],
    "엔믹스":["릴리","해원","설윤","배이","지우","규진"],
    "있지":["예지","리아","류진","채령","유나"],
    "오마이걸":["효정","미미","유아","승희","유빈","아린"],
    "마마무":["솔라","문별","휘인","화사"],
    "여자아이들":["미연","민니","소연","우기","슈화"],
    "아이들":["미연","민니","소연","우기","슈화"],
    "스테이씨":["수민","시은","아이사","세은","윤","재이"],
    "케플러":["최유진","샤오팅","마시로","김채현","김다연","히카루","휴닝바히에","서영은","강예서"],
    "프로미스나인":["이새롬","송하영","박지원","노지선","이서연","이채영","이나경","백지헌"],
    "하이키":["서이","리이나","휘서","옐"],
    "키스오브라이프":["쥴리","나띠","벨","하늘"],
    "베이비몬스터":["루카","파리타","아사","아현","라미","로라","치키타"],
    "아일릿":["윤아","민주","모카","원희","이로하"],
    "앳하트":["아린","봄","서현","나현","케이틀린","미치"],
    "피프티피프티":["키나","문샤넬","예원","하나","아테나"],
    "세븐틴":["에스쿱스","정한","조슈아","준","호시","원우","우지","디에잇","민규","도겸","승관","버논","디노"],
    "스트레이키즈":["방찬","리노","창빈","현진","한","필릭스","승민","아이엔"],
    "엔시티":["태일","쟈니","태용","유타","쿤","도영","텐","재현","윈윈","정우","마크","샤오쥔","헨드리","런쥔","제노","해찬","재민","양양","천러","지성","쇼타로","성찬","승한","시온","유우시","리쿠","료","사쿠야"],
    "엔하이픈":["정원","희승","제이","제이크","성훈","선우","니키"],
    "투모로우바이투게더":["수빈","연준","범규","태현","휴닝카이"],
    "라이즈":["쇼타로","은석","성찬","원빈","소희","앤톤"],
    "제로베이스원":["성한빈","김지웅","장하오","석매튜","김태래","리키","김규빈","박건욱","한유진"],
    "보이넥스트도어":["성호","리우","명재현","태산","이한","운학"],
    "투어스":["신유","도훈","영재","한진","지훈","경민"],
    "엑소":["시우민","수호","레이","백현","첸","찬열","디오","카이","세훈"],
    "샤이니":["온유","종현","키","민호","태민"],
    "빅뱅":["지드래곤","태양","대성","탑"],
    "슈퍼주니어":["이특","희철","예성","신동","성민","은혁","동해","시원","려욱","규현","강인","한경","기범"],
    "인피니트":["김성규","장동우","남우현","이성열","엘","이성종"],
    "비투비":["서은광","이민혁","이창섭","임현식","프니엘","육성재"],
    "하이라이트":["윤두준","양요섭","이기광","손동운"],
    "몬스타엑스":["셔누","민혁","기현","형원","주헌","아이엠"],
    "더보이즈":["상연","제이콥","영훈","현재","주연","케빈","뉴","큐","주학년","선우","에릭"],
    "에이티즈":["홍중","성화","윤호","여상","산","민기","우영","종호"],
    "아스트로":["MJ","진진","차은우","문빈","라키","윤산하"],
    "온앤오프":["효진","이션","제이어스","와이엇","MK","유"],
    "원어스":["서호","이도","건희","환웅","시온"],
    "크래비티":["세림","앨런","정모","우빈","원진","민희","형준","태영","성민"],
    "펜타곤":["후이","진호","홍석","신원","여원","옌안","키노","우석"],
    "비원에이포":["진영","신우","산들","바로","공찬"],
    "투피엠":["준케이","닉쿤","택연","우영","준호","찬성"],
    "갓세븐":["제이비","마크","잭슨","진영","영재","뱀뱀","유겸"],
    "씨엔블루":["정용화","이종현","강민혁","이정신"],
    "데이식스":["성진","영케이","원필","도운"],
    "엔플라잉":["이승협","차훈","김재현","유회승","서동성"],
    "씨아이엑스":["BX","승훈","배진영","용희","현석"],
    "피원하모니":["기호","테오","지웅","인탁","소울","종섭"],
    "엑스디너리히어로즈":["건일","정수","가온","오드","준한","주연"],
    "베리베리":["동헌","호영","민찬","계현","연호","용승","강민"],
    "골든차일드":["이대열","Y","이장준","TAG","배승민","봉재현","김지범","김동현","홍주찬","최보민"],
    "위너":["강승윤","김진우","이승훈","송민호"],
    "아이콘":["김진환","바비","송윤형","구준회","김동혁","정찬우","B.I"],
    "악뮤":["이찬혁","이수현"],
    "카라":["박규리","한승연","니콜","구하라","강지영","허영지"],
    "소녀시대":["태연","써니","티파니","효연","유리","수영","윤아","서현","제시카"],
    "에프엑스":["빅토리아","엠버","루나","설리","크리스탈"],
    "투애니원":["CL","박봄","산다라박","공민지"],
    "원더걸스":["선예","예은","유빈","선미","소희","혜림"],
    "에이핑크":["박초롱","윤보미","정은지","손나은","김남주","오하영"],
    "걸스데이":["소진","유라","민아","혜리"],
    "에이오에이":["지민","초아","유나","혜정","민아","설현","찬미"],
    "씨스타":["효린","보라","소유","다솜"],
    "포미닛":["남지현","허가윤","전지윤","김현아","권소현"],
    "티아라":["보람","큐리","소연","은정","효민","지연"],
    "브라운아이드걸스":["제아","나르샤","미료","가인"],
    "우주소녀":["설아","보나","엑시","수빈","루다","다원","은서","여름","다영","연정"],
    "이달의소녀":["희진","현진","하슬","여진","비비","김립","진솔","최리","이브","츄","고원","올리비아혜"],
    "드림캐쳐":["지유","수아","시연","한동","유현","다미","가현"],
    "빌리":["문수아","수현","하람","츠키","션","시윤","하루나"],
    "퍼플키스":["나고은","도시","이레","유키","채인","수안"],
    "트리플에스":["윤서연","정혜린","이지우","김채연","김유연","김수민","김나경","공유빈","카에데","서다현","코토네","곽연지","니엔","박소현","신위","마유","린","주빈","정하연","박시온","김채원","설린","서아","지연"],
    "영파씨":["정선혜","위연정","지아나","도은","한지은"],
    "동방신기":["유노윤호","최강창민","영웅재중","믹키유천","시아준수"],
    "비스트":["윤두준","용준형","양요섭","이기광","손동운","장현승"],
    "비에이피":["방용국","힘찬","대현","영재","종업","젤로"],
    "빅스":["엔","레오","켄","라비","홍빈","혁"],
    "뉴이스트":["JR","아론","백호","민현","렌"],
    "워너원":["윤지성","하성운","황민현","옹성우","김재환","강다니엘","박지훈","박우진","배진영","이대휘","라이관린"],
    "아이오아이":["임나영","청하","김세정","정채연","주결경","김소혜","유연정","최유정","김도연","강미나","전소미"],
    "틴탑":["캡","천지","니엘","리키","창조"],
    "블락비":["지코","태일","비범","재효","박경","유권","피오"],
    "에프티아일랜드":["이홍기","이재진","최민환","송승현","오원빈"],
    "엠블랙":["승호","지오","이준","천둥","미르"],
    "위키미키":["최유정","김도연","지수연","엘리","세이","루아","리나","루시"],
    "구구단":["하나","미미","나영","세정","샐리","미나","혜연","소이","해빈"],
    "라붐":["유정","소연","지엔","해인","솔빈","율희"],
    "다이아":["유니스","주은","희현","은채","예빈","정채연","솜이"],
    "모모랜드":["혜빈","제인","나윤","주이","아인","낸시","연우","태하","데이지"],
    "체리블렛":["해윤","유주","보라","지원","레미","채린","메이"],
    "로켓펀치":["연희","쥬리","수윤","윤경","소희","다현"],
    "우아":["나나","우연","소라","민서","루시"],
    "첫사랑":["수아","금희","시현","서연","유나","두나","예함"]
  };


  // 그룹 힌트 명단을 멤버 → 그룹 힌트에도 반영합니다.
  for (const [group, members] of Object.entries(groupMembers)) {
    for (const member of members) {
      const key = clean(member);
      if (key && !memberGroup[key]) memberGroup[key] = group;
    }
  }
  // 퀴즈 데이터의 동명이인 처리: 현재 멤버 문제의 아린은 앳하트, 소희는 라이즈로 연결합니다.
  memberGroup["아린"] = "앳하트";
  memberGroup["소희"] = "라이즈 · 원더걸스";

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
        if(group) lines.push(`소속 그룹: ${group}`);

      }else if(item.category==="노래"){
        const group=songGroup[key];
        if(group) lines.push(`발표 그룹: ${group}`);

      }else if(item.category==="그룹"){
        const members=groupMembers[key];
        if(members && members.length){
          lines.push(`멤버: ${members.join(" · ")}`);
        }
      }
    }

    const unique=[...new Set(lines)];

    if(unique.length) return unique.join(" / ");

    return "아직 이 문제의 힌트 정보가 등록되지 않았어요.";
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
  
function submitAnswer(value){
  if(!running||!current||answered)return;

  const answer=clean(value);
  if(!answer){
    setFeedback("정답을 입력해 주세요.");
    return;
  }

  const accepted=current.answers.some(item=>clean(item.answer)===answer);
  answered=true;

  if(accepted){
    combo++;

    const points=combo===1?10:combo===2?12:combo===3?15:combo===4?18:20;
    score+=points;
    timeLeft+=5;

    correctSound();

    if(combo===10){
      setFeedback("FANTUBE ACE! 10연속 정답! 대단해요!","good");
      els.panel.classList.remove("quiz-ace");
      void els.panel.offsetWidth;
      els.panel.classList.add("quiz-ace");
    }else{
      setFeedback(`정답! +${points}점 · 시간 +5초${combo>1?` · ${combo}연속 콤보`:""}`,"good");
    }

    updateStats();
    window.setTimeout(()=>{
      if(running)nextQuestion();
    },420);

  }else{
    combo=0;
    timeLeft=Math.max(0,timeLeft-5);

    wrongSound();

    els.panel.classList.remove("quiz-shake");
    void els.panel.offsetWidth;
    els.panel.classList.add("quiz-shake");

    const correctAnswers=[
      ...new Set(current.answers.map(item=>item.answer))
    ];

    setFeedback(
      `오답! 정답은 ${correctAnswers.join(" / ")}입니다. 시간 -5초`,
      "bad"
    );

    updateStats();

    if(timeLeft<=0){
      finish();
    }else{
      window.setTimeout(()=>{
        if(running)nextQuestion();
      },1000);
    }
  }
}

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
