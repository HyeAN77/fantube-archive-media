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
  let score = 0, combo = 0, timeLeft = 60, current = null, deck = [], timer = null, running = false, audio = null, answered = false, hintUsed = false;
  let soundOn = true, scoreSubmitted = false;

  const els = {
    start:$("quizStart"), time:$("quizTime"), score:$("quizScore"), combo:$("quizCombo"), best:$("quizBest"),
    initials:$("quizInitials"), category:$("quizCategory"), form:$("quizForm"), answer:$("quizAnswer"),
    feedback:$("quizFeedback"), hintButton:$("quizHintButton"), hintMessage:$("quizHintMessage"), result:$("quizResult"), play:$("quizPlayArea"), final:$("quizFinalScore"),
    resultTitle:$("quizResultTitle"), resultMessage:$("quizResultMessage"), restart:$("quizRestart"), sound:$("quizSound"), submit:$("quizSubmit"),
    registerForm:$("quizRegisterForm"), nickname:$("quizNickname"), registerButton:$("quizRegisterButton"), rankStatus:$("quizRankStatus"), rankList:$("quizRankList")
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
    hintUsed = false;
    els.hintButton.disabled = false;
    els.hintMessage.textContent = "";
    if (!current) return finish();
    els.initials.textContent = current.prompt;
    els.category.textContent = current.category + " · 초성에 맞는 정답을 입력하세요";
    els.answer.value = "";
    els.answer.focus();
  }
  function showHint() {
    if (!running || !current || answered || hintUsed) return;
    hintUsed = true;
    score -= 5;
    const lengths = [...new Set(current.answers.map(answer => [...clean(answer)].length))].sort((a, b) => a - b);
    const lengthText = lengths.length === 1 ? `${lengths[0]}자` : lengths.map(n => `${n}자`).join(" 또는 ");
    els.hintButton.disabled = true;
    els.hintMessage.textContent = `힌트: 정답 글자 수는 ${lengthText}입니다.`;
    setFeedback("힌트를 사용했습니다. 5점이 차감됐어요.", "");
    updateStats();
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
    for (let i=0;i<5;i++) noiseBurst(.18+i*.09,.055,.018);
  }
  function wrongSound() { tone(170,0,.22,"sawtooth",.07); tone(115,.12,.25,"square",.045); }
  function setFeedback(message, type="") {
    els.feedback.textContent = message;
    els.feedback.className = "quiz-feedback" + (type ? " " + type : "");
  }
  function renderRankings(rows) {
    els.rankList.replaceChildren();
    if (!Array.isArray(rows) || !rows.length) {
      const empty = document.createElement("div");
      empty.className = "quiz-rank-empty";
      empty.textContent = "아직 등록된 기록이 없습니다. 첫 번째 랭커가 되어보세요!";
      els.rankList.appendChild(empty);
      return;
    }
    rows.forEach((row, index) => {
      const line = document.createElement("div"); line.className = "quiz-rank-row";
      const left = document.createElement("div"); left.className = "quiz-rank-left";
      const number = document.createElement("span"); number.className = "quiz-rank-number";
      number.textContent = index < 3 ? ["🥇","🥈","🥉"][index] : String(index + 1);
      const name = document.createElement("span"); name.className = "quiz-rank-name"; name.textContent = row.nickname;
      const points = document.createElement("strong"); points.className = "quiz-rank-score"; points.textContent = `${Number(row.score) || 0}점`;
      left.append(number, name); line.append(left, points); els.rankList.appendChild(line);
    });
  }
  async function loadRankings() {
    els.rankList.innerHTML = '<div class="quiz-rank-empty">랭킹을 불러오는 중입니다.</div>';
    try {
      const response = await fetch("/api/quiz-ranking", { headers: { "Accept": "application/json" }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "랭킹을 불러오지 못했습니다.");
      renderRankings(data.rankings);
    } catch (error) {
      els.rankList.innerHTML = '<div class="quiz-rank-empty">랭킹을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.</div>';
      els.rankStatus.textContent = "서버 연결 상태를 확인해 주세요.";
    }
  }
  async function registerScore(event) {
    event.preventDefault();
    if (scoreSubmitted) return;
    const nickname = els.nickname.value.trim().replace(/\s+/g, " ");
    if ([...nickname].length < 2 || [...nickname].length > 12) {
      els.rankStatus.textContent = "닉네임은 2~12자로 입력해 주세요."; return;
    }
    els.registerButton.disabled = true;
    els.rankStatus.textContent = "점수를 등록하고 있습니다...";
    try {
      const response = await fetch("/api/quiz-ranking", {
        method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ nickname, score: Math.max(0, score) })
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "점수 등록에 실패했습니다.");
      scoreSubmitted = true;
      els.nickname.disabled = true;
      els.registerButton.textContent = "등록 완료";
      els.rankStatus.textContent = data.updated ? "점수가 랭킹에 반영됐습니다! 같은 닉네임은 최고 점수만 기록됩니다." : "기존 기록보다 낮거나 같은 점수입니다. 최고 기록은 유지됩니다.";
      renderRankings(data.rankings);
    } catch (error) {
      els.rankStatus.textContent = error.message || "점수 등록에 실패했습니다.";
      els.registerButton.disabled = false;
    }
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
    score = 0; combo = 0; timeLeft = 60; current = null; deck = shuffle(questionBank); scoreSubmitted = false;
    running = true;
    els.play.style.display = ""; els.result.classList.remove("show");
    els.nickname.disabled = false; els.nickname.value = ""; els.registerButton.disabled = false; els.registerButton.textContent = "점수 등록";
    els.rankStatus.textContent = "닉네임을 등록하면 최고 점수가 랭킹에 반영됩니다.";
    panel.classList.add("open"); els.start.hidden = false; els.start.textContent = "게임 진행 중..."; els.start.disabled = true;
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
    els.start.hidden = true; els.start.disabled = false;
    els.rankStatus.textContent = "닉네임을 등록하면 최고 점수가 랭킹에 반영됩니다.";
    loadRankings();
  }

  els.hintButton.addEventListener("click", showHint);
  els.start.addEventListener("click", start);
  els.restart.addEventListener("click", start);
  els.form.addEventListener("submit", e => { e.preventDefault(); const value = els.answer.value; submitAnswer(value); });
  els.registerForm.addEventListener("submit", registerScore);
  els.sound.addEventListener("change", () => { soundOn = els.sound.checked; });
  els.start.setAttribute("aria-controls", "quizPanel");
})();
