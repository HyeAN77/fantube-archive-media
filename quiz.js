(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const panel = $("quizPanel");
  if (!panel || !Array.isArray(window.FANTUBE_QUIZ_DATA)) return;

  const INITIALS = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
  const clean = value => String(value || "").toLowerCase().replace(/[\s·ㆍ.,!?_'’\-()]/g, "");
  const initials = value => [...clean(value)].map(ch => {
    const code = ch.charCodeAt(0) - 0xAC00;
    return code >= 0 && code <= 11171 ? INITIALS[Math.floor(code / 588)] : ch;
  }).join("");

  // 초성이 같은 답은 하나의 문제로 묶어 모두 정답으로 인정
  const grouped = new Map();
  for (const item of window.FANTUBE_QUIZ_DATA) {
    if (!Array.isArray(item) || item.length < 2) continue;
    const [category, answer] = item;
    const prompt = initials(answer);
    if (!prompt || /[a-z]/i.test(prompt)) continue;
    if (!grouped.has(prompt)) grouped.set(prompt, { prompt, category, answers: [] });
    const q = grouped.get(prompt);
    if (!q.answers.some(a => clean(a) === clean(answer))) q.answers.push(answer);
    if (q.category !== category) q.category = "그룹 · 멤버 · 노래";
  }
  const questionBank = [...grouped.values()].filter(q => q.answers.length);

  const BEST_KEY = "fantube_kpop_quiz_best_v1";
  let best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  let score = 0, combo = 0, timeLeft = 60, current = null, deck = [], timer = null, running = false, audio = null, answered = false;
  let soundOn = true;

  const els = {
    start:$("quizStart"), time:$("quizTime"), score:$("quizScore"), combo:$("quizCombo"), best:$("quizBest"),
    initials:$("quizInitials"), category:$("quizCategory"), form:$("quizForm"), answer:$("quizAnswer"),
    feedback:$("quizFeedback"), result:$("quizResult"), play:$("quizPlayArea"), final:$("quizFinalScore"),
    resultTitle:$("quizResultTitle"), resultMessage:$("quizResultMessage"), restart:$("quizRestart"), sound:$("quizSound"), submit:$("quizSubmit")
  };
  els.best.textContent = best;

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function updateStats() {
    els.time.textContent = Math.max(0, Math.ceil(timeLeft));
    els.score.textContent = score;
    els.combo.textContent = combo;
    els.best.textContent = best;
    els.time.style.color = timeLeft <= 10 ? "#ff7777" : "";
  }
  function nextQuestion() {
    if (!deck.length) deck = shuffle(questionBank.filter(q => !current || q.prompt !== current.prompt));
    current = deck.pop();
    answered = false;
    if (!current) return finish();
    els.initials.textContent = current.prompt;
    els.category.textContent = current.category + " · 초성에 맞는 정답을 입력하세요";
    els.answer.value = "";
    els.answer.focus();
  }
  function audioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audio) audio = new Ctx();
    if (audio.state === "suspended") audio.resume();
    return audio;
  }
  function tone(freq, start, duration, type="sine", gain=.05) {
    if (!soundOn) return;
    const ctx = audioContext(); if (!ctx) return;
    const osc = ctx.createOscillator(), vol = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
    vol.gain.setValueAtTime(.0001, ctx.currentTime + start);
    vol.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + .015);
    vol.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + start + duration);
    osc.connect(vol); vol.connect(ctx.destination);
    osc.start(ctx.currentTime + start); osc.stop(ctx.currentTime + start + duration + .03);
  }
  function noiseBurst(start, duration, gain=.025) {
    if (!soundOn) return;
    const ctx = audioContext(); if (!ctx) return;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i] = (Math.random()*2-1) * (1-i/data.length);
    const src = ctx.createBufferSource(), vol = ctx.createGain();
    src.buffer = buffer; vol.gain.setValueAtTime(gain, ctx.currentTime + start);
    vol.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + start + duration);
    src.connect(vol); vol.connect(ctx.destination); src.start(ctx.currentTime + start);
  }
  function correctSound() {
    tone(660,0,.16,"triangle",.07); tone(880,.12,.2,"triangle",.07); tone(1175,.28,.24,"triangle",.06);
    // 박수·환호 느낌의 짧은 오리지널 노이즈 효과
    for (let i=0;i<5;i++) noiseBurst(.18+i*.09,.055,.018);
  }
  function wrongSound() { tone(170,0,.22,"sawtooth",.07); tone(115,.12,.25,"square",.045); }
  function setFeedback(message, type="") {
    els.feedback.textContent = message;
    els.feedback.className = "quiz-feedback" + (type ? " " + type : "");
  }
  function submitAnswer(value) {
    if (!running || !current || answered) return;
    const answer = clean(value);
    if (!answer) { setFeedback("정답을 입력해 주세요."); return; }
    const accepted = current.answers.some(a => clean(a) === answer);
    answered = true;
    if (accepted) {
      combo++;
      const points = combo === 1 ? 10 : combo === 2 ? 12 : combo === 3 ? 15 : combo === 4 ? 18 : 20;
      score += points;
      correctSound();
      if (combo === 10) {
        setFeedback("FANTUBE ACE! 10연속 정답! 대단해요!", "good");
        panel.classList.remove("quiz-ace"); void panel.offsetWidth; panel.classList.add("quiz-ace");
      } else setFeedback(`정답! +${points}점${combo > 1 ? ` · ${combo}연속 콤보` : ""}`, "good");
      updateStats();
      window.setTimeout(() => { if (running) nextQuestion(); }, 420);
    } else {
      combo = 0; timeLeft = Math.max(0, timeLeft - 5);
      wrongSound();
      panel.classList.remove("quiz-shake"); void panel.offsetWidth; panel.classList.add("quiz-shake");
      setFeedback("땡! 오답입니다. 시간 5초 차감!", "bad");
      updateStats();
      if (timeLeft <= 0) finish(); else window.setTimeout(() => { if (running) nextQuestion(); }, 550);
    }
  }
  function start() {
    if (timer) clearInterval(timer);
    score = 0; combo = 0; timeLeft = 60; current = null; deck = shuffle(questionBank);
    running = true;
    els.play.style.display = ""; els.result.classList.remove("show");
    panel.classList.add("open"); els.start.textContent = "게임 다시 시작 ↻";
    setFeedback("정답을 입력하고 Enter를 누르세요!"); updateStats(); nextQuestion();
    timer = setInterval(() => {
      if (!running) return;
      timeLeft = Math.max(0, timeLeft - .1); updateStats();
      if (timeLeft <= 0) finish();
    }, 100);
  }
  function finish() {
    if (!running) return;
    running = false; if (timer) clearInterval(timer); timer = null;
    if (score > best) { best = score; localStorage.setItem(BEST_KEY, String(best)); }
    updateStats(); els.play.style.display = "none"; els.result.classList.add("show");
    els.final.textContent = score + "점";
    els.resultTitle.textContent = score >= 200 ? "FANTUBE ACE!" : "TIME OVER!";
    els.resultMessage.textContent = `총 ${score}점 · 최고 기록 ${best}점 · ${questionBank.length}개 초성 문제로 다시 도전해 보세요!`;
    els.start.textContent = "다시 도전하기 ↻";
  }

  els.start.addEventListener("click", start);
  els.restart.addEventListener("click", start);
  els.form.addEventListener("submit", e => { e.preventDefault(); const value = els.answer.value; submitAnswer(value); });
  els.sound.addEventListener("change", () => { soundOn = els.sound.checked; });
  // 퀴즈를 접은 상태에서 배너만 보이고, 버튼을 누르면 게임 영역이 펼쳐집니다.
  els.start.setAttribute("aria-controls", "quizPanel");
})();
