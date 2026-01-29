/* =========================================================
   level-test.html logic
   - اختبار تحديد المستوى (50 سؤال)
========================================================= */
(() => {
  "use strict";

  const { toast, storage } = window.APP || {};
  const LS_STATE = "ayed_step_test_state_v2";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const els = {
    startBtn: $("#startTestBtn"),
    resumeWrap: $("#resumeWrap"),
    resumeBtn: $("#resumeBtn"),
    resetBtn: $("#resetBtn"),
    form: $("#profileForm"),
    testArea: $("#testArea"),
    preArea: $("#preArea"),
    qPrompt: $("#qPrompt"),
    qTag: $("#qTag"),
    qCount: $("#qCount"),
    options: $("#qOptions"),
    prevBtn: $("#prevBtn"),
    nextBtn: $("#nextBtn"),
    skipBtn: $("#skipBtn"),
    finishBtn: $("#finishBtn"),
    qGrid: $("#qGrid"),
    progBar: $("#progBarFill"),
    unansweredHint: $("#unansweredHint")
  };

  function safeToast(msg){ if (toast) toast(msg); }

  function normalizeProfile(formData) {
    const name = String(formData.get("name") || "").trim();
    const examWindow = String(formData.get("examWindow") || "").trim();

    return {
      name,
      region: String(formData.get("region") || "").trim(),
      goal: String(formData.get("goal") || "").trim(),
      targetScore: String(formData.get("targetScore") || "").trim(),
      testedBefore: String(formData.get("testedBefore") || "no"),
      previousScore: String(formData.get("previousScore") || "").trim(),
      hardestSection: String(formData.get("hardestSection") || "").trim(),
      studyStyle: String(formData.get("studyStyle") || "").trim(),
      examWindow
    };
  }

  function validateProfile(p) {
    if (!p.name) return "اكتب اسمك (حتى لو اسم أول) عشان نطلع الخطة باسمك.";
    if (!p.examWindow) return "اختر متى موعد اختبارك (أو أنك ما حجزت).";
    return null;
  }

  async function loadBank() {
    const res = await fetch("assets/questions.json", { cache: "no-store" });
    if (!res.ok) throw new Error("questions load failed");
    return await res.json();
  }

  function weight(q) {
    const d = Number(q.difficulty || 1);
    // نفضّل الأسئلة الأصعب قليلاً
    return 1 + d * 0.6;
  }

  function pickWeighted(pool, n) {
    const copy = pool.slice();
    const out = [];
    for (let i = 0; i < n && copy.length; i++) {
      let total = 0;
      for (const q of copy) total += weight(q);
      let r = Math.random() * total;
      let pickedIndex = 0;
      for (let j = 0; j < copy.length; j++) {
        r -= weight(copy[j]);
        if (r <= 0) { pickedIndex = j; break; }
      }
      out.push(copy.splice(pickedIndex, 1)[0]);
    }
    return out;
  }

  function buildSession(profile, bank) {
    const grammarPool = bank.filter(q => q.section === "Grammar" || q.section === "Vocabulary");
    const readingPool = bank.filter(q => q.section === "Reading");
    const listeningPool = bank.filter(q => q.section === "Listening");

    const selected = [
      ...pickWeighted(grammarPool, 20),
      ...pickWeighted(readingPool, 20),
      ...pickWeighted(listeningPool, 10)
    ];

    // Shuffle overall order
    for (let i = selected.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [selected[i], selected[j]] = [selected[j], selected[i]];
    }

    return {
      version: 2,
      startedAt: Date.now(),
      profile,
      index: 0,
      questions: selected.map(q => ({
        id: q.id,
        section: q.section,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanationShort: q.explanationShort
      })),
      answers: {}, // { [id]: optionIndex }
      skipped: {}, // { [id]: true }
    };
  }

  function saveSession(s) { storage.set(LS_STATE, s); }
  function loadSession() { return storage.get(LS_STATE, null); }
  function clearSession() { storage.set(LS_STATE, null); localStorage.removeItem(LS_STATE); }

  function renderGrid(s) {
    if (!els.qGrid) return;
    els.qGrid.innerHTML = "";
    s.questions.forEach((q, idx) => {
      const b = document.createElement("button");
      b.className = "q-btn";
      b.type = "button";
      b.textContent = String(idx + 1);

      const ans = s.answers[q.id];
      if (Number.isFinite(ans)) b.classList.add("ans");
      if (idx === s.index) b.classList.add("cur");

      b.addEventListener("click", () => {
        s.index = idx;
        saveSession(s);
        render(s);
      });
      els.qGrid.appendChild(b);
    });
  }

  function renderProgress(s) {
    if (!els.progBar) return;
    const done = Object.keys(s.answers).length;
    const total = s.questions.length;
    const pct = Math.round((done / total) * 100);
    els.progBar.style.width = `${pct}%`;
  }

  function render(s) {
    const q = s.questions[s.index];
    if (!q) return;

    if (els.qTag) els.qTag.textContent = q.section === "Vocabulary" ? "Grammar & Vocabulary" : q.section;
    if (els.qCount) els.qCount.textContent = `${s.index + 1} / ${s.questions.length}`;

    if (els.qPrompt) els.qPrompt.textContent = q.prompt;

    // options
    if (els.options) {
      els.options.innerHTML = "";
      const chosen = s.answers[q.id];
      q.options.forEach((opt, idx) => {
        const lab = document.createElement("label");
        lab.className = "opt";
        lab.innerHTML = `
          <input type="radio" name="q_${q.id}" value="${idx}" ${Number(chosen) === idx ? "checked" : ""} />
          <div class="txt">${escapeHTML(opt)}</div>
        `;
        lab.addEventListener("click", () => {
          s.answers[q.id] = idx;
          if (s.skipped[q.id]) delete s.skipped[q.id];
          saveSession(s);
          renderGrid(s);
          renderProgress(s);
          updateButtons(s);
        });
        els.options.appendChild(lab);
      });
    }

    renderGrid(s);
    renderProgress(s);
    updateButtons(s);
    renderUnansweredHint(s);
  }

  function updateButtons(s) {
    const atStart = s.index === 0;
    const atEnd = s.index === s.questions.length - 1;
    const q = s.questions[s.index];
    const hasAnswer = Number.isFinite(s.answers[q.id]);

    if (els.prevBtn) els.prevBtn.disabled = atStart;
    if (els.nextBtn) els.nextBtn.disabled = atEnd || !hasAnswer; // لا ينتقل إلا بعد إجابة
    if (els.skipBtn) els.skipBtn.disabled = atEnd; // يقدر يتخطى ويكمل (يعتبر خطأ)
    if (els.finishBtn) els.finishBtn.classList.toggle("hidden", !atEnd);
    if (els.finishBtn) els.finishBtn.disabled = !atEnd;
  }

  function renderUnansweredHint(s) {
    if (!els.unansweredHint) return;
    const total = s.questions.length;
    const answered = Object.keys(s.answers).length;
    const unanswered = total - answered;
    els.unansweredHint.textContent = unanswered > 0
      ? `باقي ${unanswered} سؤال بدون إجابة. تقدر ترجع لها من شبكة الأرقام قبل الإنهاء.`
      : "تمام ✅ جاوبت على كل الأسئلة.";
  }

  function escapeHTML(str) {
    return String(str ?? "").replace(/[&<>"']/g, (m) => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
    }[m]));
  }

  function goPrev(s){ if (s.index > 0){ s.index--; saveSession(s); render(s); } }
  function goNext(s){ if (s.index < s.questions.length - 1){ s.index++; saveSession(s); render(s); } }

  function skip(s) {
    const q = s.questions[s.index];
    if (!q) return;
    s.skipped[q.id] = true;
    // leave unanswered; but allow move
    if (s.index < s.questions.length - 1) s.index++;
    saveSession(s);
    render(s);
  }

  function computeResult(s) {
    const by = {
      grammar_vocab: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
      listening: { correct: 0, total: 0 }
    };

    let correctAll = 0;

    for (const q of s.questions) {
      const ans = s.answers[q.id];
      const isCorrect = Number.isFinite(ans) && Number(ans) === Number(q.correctIndex);
      if (isCorrect) correctAll++;

      const group = (q.section === "Reading") ? "reading"
                  : (q.section === "Listening") ? "listening"
                  : "grammar_vocab";

      by[group].total++;
      if (isCorrect) by[group].correct++;
    }

    const total = s.questions.length;
    const pct = Math.round((correctAll / total) * 100);

    const pctG = Math.round((by.grammar_vocab.correct / by.grammar_vocab.total) * 100);
    const pctR = Math.round((by.reading.correct / by.reading.total) * 100);
    const pctL = Math.round((by.listening.correct / by.listening.total) * 100);

    const level = pct >= 75 ? "متقدم"
                 : pct >= 55 ? "متوسط"
                 : "مبتدئ";

    // Determine weakest
    const sections = [
      { key: "Grammar & Vocabulary", pct: pctG },
      { key: "Reading", pct: pctR },
      { key: "Listening", pct: pctL }
    ].sort((a,b) => a.pct - b.pct);

    const weak = sections.slice(0, 1).map(s => s.key);

    return {
      overall: { correct: correctAll, total, percent: pct, level },
      sections: {
        grammar_vocab: { ...by.grammar_vocab, percent: pctG },
        reading: { ...by.reading, percent: pctR },
        listening: { ...by.listening, percent: pctL }
      },
      weakest: weak
    };
  }

  function finish(s) {
    // If unanswered exist, show a soft warning
    const total = s.questions.length;
    const answered = Object.keys(s.answers).length;
    const unanswered = total - answered;

    if (unanswered > 0) {
      const ok = confirm(`باقي ${unanswered} سؤال بدون إجابة.\nلو كملت الإنهاء الآن، الأسئلة غير المجاوب عليها تعتبر خطأ.\n\nتبغى تكمل الإنهاء؟`);
      if (!ok) return;
    }

    const result = computeResult(s);

    const payload = {
      id: `res_${Date.now()}`,
      completedAt: Date.now(),
      profile: s.profile,
      score: result,
      questions: s.questions.map(q => ({ id: q.id, section: q.section, difficulty: q.difficulty })),
      answers: s.answers
    };

    // Store as latest result
    storage.set("ayed_step_last_result", payload);
    storage.set("ayed_step_test_completed", true);

    // Start discount timer on first completion (per device)
    const dsKey = "ayed_step_discount_start";
    if (!localStorage.getItem(dsKey)) localStorage.setItem(dsKey, String(payload.completedAt));

    clearSession();
    location.href = "results.html";
  }

  function showTestUI() {
    if (els.preArea) els.preArea.classList.add("hidden");
    if (els.testArea) els.testArea.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function startNew() {
    const fd = new FormData(els.form);
    const profile = normalizeProfile(fd);
    const err = validateProfile(profile);
    if (err) { safeToast("⚠️ " + err); return; }

    safeToast("⏳ جاري تجهيز الاختبار…");
    try {
      const bank = await loadBank();
      const session = buildSession(profile, bank);
      saveSession(session);
      showTestUI();
      render(session);
      safeToast("✅ بدأنا! ركّز وخلك هادي.");
    } catch (e) {
      console.error(e);
      safeToast("تعذر تحميل بنك الأسئلة. تأكد من رفع ملف assets/questions.json.");
    }
  }

  function resume() {
    const s = loadSession();
    if (!s || !s.questions?.length) return;
    showTestUI();
    render(s);
    safeToast("🔁 رجعناك لنفس مكانك.");
  }

  function reset() {
    const ok = confirm("متأكد تبغى تبدأ اختبار جديد؟ (راح تنحذف محاولتك الحالية)");
    if (!ok) return;
    clearSession();
    location.reload();
  }

  function bind() {
    const saved = loadSession();
    if (saved?.questions?.length && els.resumeWrap) {
      els.resumeWrap.classList.remove("hidden");
    }

    els.startBtn?.addEventListener("click", startNew);
    els.resumeBtn?.addEventListener("click", resume);
    els.resetBtn?.addEventListener("click", reset);

    els.prevBtn?.addEventListener("click", () => {
      const s = loadSession(); if (!s) return;
      goPrev(s); 
    });
    els.nextBtn?.addEventListener("click", () => {
      const s = loadSession(); if (!s) return;
      goNext(s);
    });
    els.skipBtn?.addEventListener("click", () => {
      const s = loadSession(); if (!s) return;
      skip(s);
    });
    els.finishBtn?.addEventListener("click", () => {
      const s = loadSession(); if (!s) return;
      finish(s);
    });
  }

  document.addEventListener("DOMContentLoaded", bind);
})();
