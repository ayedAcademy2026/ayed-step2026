/* =========================================================
   results.html logic
   - عرض نتيجة اختبار تحديد المستوى + خطة مذاكرة + دعوة للتسجيل
========================================================= */
(() => {
  "use strict";

  const APP = window.APP || {};
  const SITE = APP.SITE || window.SITE_DATA || {};
  const $ = (sel, root = document) => root.querySelector(sel);

  const els = {
    noRes: $("#noResultsWrap"),
    res: $("#resultsWrap"),
    name: $("#studentName"),
    overall: $("#overallPercent"),
    level: $("#levelLabel"),
    kpiNote: $("#kpiNote"),

    gvPct: $("#gvPct"),
    rPct: $("#rPct"),
    lPct: $("#lPct"),

    gvBar: $("#gvBar"),
    rBar: $("#rBar"),
    lBar: $("#lBar"),

    weakList: $("#weakList"),
    planTitle: $("#planTitle"),
    planWrap: $("#planWrap"),

    shareBtn: $("#sharePlanBtn"),
    registerBtn: $("#goRegisterBtn"),
  };

  function getLastResult() {
    try {
      return JSON.parse(localStorage.getItem("ayed_step_last_result") || "null");
    } catch (e) {
      return null;
    }
  }

  function fmtPct(n){ return `${Math.round(Number(n)||0)}%`; }

  function setBar(barEl, pct){
    if (!barEl) return;
    barEl.style.width = `${Math.max(0, Math.min(100, Number(pct)||0))}%`;
  }

  function examWindowLabel(code){
    const map = {
      "<24h": "أقل من 24 ساعة",
      "3d": "خلال 3 أيام",
      "7d": "خلال 7 أيام",
      "15d": "خلال 15 يوم",
      "30d": "خلال 30 يوم",
      "60d": "خلال 60 يوم",
      "90d": "خلال 90 يوم",
      "not-booked": "ما حجزت موعد (لسّه)"
    };
    return map[code] || "غير محدد";
  }

  function daysForWindow(code){
    if (code === "<24h") return 1;
    if (code === "3d") return 3;
    if (code === "7d") return 7;
    if (code === "15d") return 15;
    if (code === "30d") return 30;
    if (code === "60d") return 60;
    if (code === "90d") return 90;
    return 0; // not booked
  }

  function weakestOrder(sections){
    const items = [
      { key: "Grammar & Vocabulary", pct: sections.grammar_vocab.percent },
      { key: "Reading", pct: sections.reading.percent },
      { key: "Listening", pct: sections.listening.percent }
    ];
    items.sort((a,b) => a.pct - b.pct);
    return items;
  }

  function buildDailyTemplate(weights){
    // weights: { gv, r, l } normalized sum=1
    const gvMin = Math.round(50 + weights.gv * 35); // 50-85
    const rMin  = Math.round(45 + weights.r  * 35);
    const lMin  = Math.round(35 + weights.l  * 25);
    const vocabMin = 15;

    return [
      `قواعد + مفردات: ${gvMin} دقيقة (مفهوم + تطبيق)`,
      `قراءة: ${rMin} دقيقة (Skim/Scan + أسئلة قطعة)`,
      `استماع: ${lMin} دقيقة (فكرة عامة ثم تفاصيل)`,
      `مفردات يومية: ${vocabMin} دقيقة (كلمات ربط + استخدام بجملة)`,
      `دفتر الأخطاء: 10 دقائق (اكتب غلطتك + السبب + القاعدة)`
    ];
  }

  function normalizeWeights(sections){
    // lower percent => higher weight
    const gv = 1 - (sections.grammar_vocab.percent / 100);
    const r  = 1 - (sections.reading.percent / 100);
    const l  = 1 - (sections.listening.percent / 100);
    const sum = Math.max(0.001, gv + r + l);
    return { gv: gv/sum, r: r/sum, l: l/sum };
  }

  function planCard(title, lines, extra=""){
    const li = lines.map(x => `<li>${APP.escapeHTML ? APP.escapeHTML(x) : x}</li>`).join("");
    return `
      <div class="acc-item open">
        <button class="acc-head" type="button">${title}<span>اضغط للإخفاء/الإظهار</span></button>
        <div class="acc-body">
          <ul>${li}</ul>
          ${extra ? `<div class="notice warn mt10">${extra}</div>` : ""}
        </div>
      </div>
    `;
  }

  function generatePlan(result){
    const p = result.profile || {};
    const sections = result.score.sections;
    const w = normalizeWeights(sections);
    const days = daysForWindow(p.examWindow);
    const windowLabel = examWindowLabel(p.examWindow);

    const focus = weakestOrder(sections).map(x => x.key);
    const daily = buildDailyTemplate(w);

    // Modules references (من فهرس الدورة)
    const modules = {
      gv: [
        "محور القواعد: الأزمنة + الشرطيات + الروابط (However / Although / Therefore)",
        "محور الأخطاء الشائعة: أدوات التعريف + حروف الجر + الاتفاق (S-V Agreement)",
        "تدريب نمط النماذج المحدثة: تطبيق سريع على نموذج 50/51 (قواعد)"
      ],
      r: [
        "استراتيجية القراءة: Skimming ثم Scanning",
        "تدريب: أسئلة الفكرة الرئيسية + الاستدلال + تفاصيل",
        "نماذج قراءة محدثة (من ملف النماذج داخل القناة)"
      ],
      l: [
        "استراتيجية الاستماع: فكرة عامة → كلمات مفتاحية → تفاصيل",
        "تدريب: أسئلة محاكية مع نصوص (لرفع الاستيعاب)",
        "نماذج استماع محدثة (تُنزل للمشتركين أولًا بأول)"
      ],
      mix: [
        "نموذج محاكي بزمن (Mixed) + تصحيح أخطاء",
        "مراجعة نهاية اليوم (دفتر الأخطاء) + تثبيت كلمات الربط"
      ]
    };

    const plan = [];
    if (days === 0){
      // Not booked
      const overall = result.score.overall.percent;
      const lvl = result.score.overall.level;
      const suggested = (lvl === "مبتدئ") ? "60–90 يوم"
                      : (lvl === "متوسط") ? "30–60 يوم"
                      : "7–30 يوم";

      plan.push(planCard("قبل ما تحجز موعد الاختبار (مهم)", [
        `مستواك الحالي: ${lvl} (${overall}%).`,
        "نصيحتي: لا تحجز قريب إذا هدفك عالي؛ خل وقتك يخدمك.",
        `مدة مقترحة قبل الحجز (تقريبية): ${suggested}.`,
        "ابدأ بخطة 30 يوم كبداية، وبعدها قيّم نفسك بنموذج محاكي كل أسبوع."
      ],
      "ملاحظة: الرسوم والمواعيد وتفاصيل الحجز تتغير — راجع موقع قياس الرسمي قبل اتخاذ قرارك."));

      plan.push(planCard("قالب يومي (تقدر تطبقه من اليوم)", [
        ...daily,
        "آخر 15 دقيقة: حل 5 أسئلة قراءة + 5 قواعد (بزمن)."
      ],
      "دعاء: اللهم سهّل علينا ما استصعبنا، وافتح لنا أبواب الفهم والرزق 🤍"));

      plan.push(planCard("تقسيم 30 يوم (مراحل)", [
        "الأسبوع 1: تأسيس سريع + سد الفجوات (قواعد/ربط/استراتيجيات).",
        "الأسبوع 2: تدريب مكثف بزمن + دفتر أخطاء.",
        "الأسبوع 3: نماذج محاكية + رفع السرعة.",
        "الأسبوع 4: نماذج محدثة (50/51) + مراجعة مركّزة على أخطاءك."
      ],
      "متى ما قررت تحجز، ارجع اختبر نفسك مرة ثانية عشان نضبط الخطة على موعدك الجديد."));
      return { title: `خطة مبدئية لأنك ما حجزت موعد`, html: plan.join("") };
    }

    if (days === 1){
      plan.push(planCard("خطة إنقاذ أقل من 24 ساعة", [
        "جلسة 1 (90د): قواعد + كلمات ربط + أكثر الأخطاء تكرارًا.",
        "جلسة 2 (70د): قراءة بزمن — ركّز على (Main idea / Inference / Details).",
        "جلسة 3 (50د): استماع بزمن — فكرة عامة ثم تفاصيل (لا تحاول تلتقط كل كلمة).",
        "جلسة 4 (40د): نموذج مصغر (Mixed) + تصحيح فوري.",
        "آخر اليوم (20د): دفتر الأخطاء + مراجعة الكلمات اللي غلطت فيها.",
        "نوم بدري + ماء + هدوء… ثقتك تجي من تحضيرك 💛"
      ],
      "تنبيه: لا تغيّر استراتيجيتك قبل الاختبار بساعات — اشتغل على نقاطك الحرجة فقط."));
      return { title: `خطة ${windowLabel}`, html: plan.join("") };
    }

    if (days === 3){
      plan.push(planCard("اليوم 1: تأسيس سريع + رفع الدقة", [
        ...daily,
        `محور اليوم (من فهرس الدورة): ${modules.gv[1]}`,
        `محور اليوم (قراءة): ${modules.r[0]} + تدريب قطعة واحدة بزمن.`,
      ]));
      plan.push(planCard("اليوم 2: ضغط نماذج + سرعة", [
        ...daily,
        `محور اليوم (من فهرس الدورة): ${modules.mix[0]}`,
        "حل نموذج محاكي (جزئي) بزمن + صَحّح أخطاءك فورًا.",
        "ركّز على استبعاد الخيارات (Elimination) بدل التخمين العشوائي."
      ]));
      plan.push(planCard("اليوم 3: تثبيت + مراجعة أخطاء", [
        "قواعد + مفردات (60د): مراجعة دفتر الأخطاء + كلمات الربط.",
        "قراءة (60د): قطعة بزمن + مراجعة أسئلة الاستدلال.",
        "استماع (40د): تدريب 2 نصوص محاكية + أسئلة.",
        "نموذج مصغر (30د): مختلط + تصحيح سريع.",
        "إغلاق اليوم: جهّز أوراقك/هويتك/وقت النوم."
      ],
      "دعاء: اللهم اجعل لنا من كل ضيق مخرجًا ومن كل هم فرجًا 🤍"));
      return { title: `خطة ${windowLabel}`, html: plan.join("") };
    }

    if (days === 7){
      // 7-day detailed
      const dayFocus = (i) => {
        const order = weakestOrder(sections);
        if (i % 3 === 1) return order[0].key;
        if (i % 3 === 2) return order[1].key;
        return order[2].key;
      };

      for (let d=1; d<=7; d++){
        const f = dayFocus(d);
        const extra = (f.includes("Grammar")) ? modules.gv
                    : (f.includes("Reading")) ? modules.r
                    : modules.l;

        const lines = [
          ...daily,
          `تركيز اليوم: ${f} (بزيادة بسيطة عن باقي الأقسام).`,
          `من فهرس الدورة: ${extra[0]}`,
          `من فهرس الدورة: ${extra[1]}`,
          "آخر 20 دقيقة: راجع أخطاء اليوم + أعد حل سؤالين غلطت فيها."
        ];

        if (d === 6) lines.push("اليوم 6: نموذج محاكي شبه كامل بزمن + تصحيح شامل.");
        if (d === 7) lines.push("اليوم 7: مراجعة خفيفة + تهدئة + نوم بدري.");

        plan.push(planCard(`اليوم ${d}`, lines));
      }

      plan.push(planCard("ملاحظات مهمة (لا تفوّتها)", [
        "لا تتعلق بسؤال: إذا أخذ أكثر من 90 ثانية… علّم عليه وارجع له.",
        "في القراءة: السؤال أول ثم النص (هذا يوفر وقت كثير).",
        "في الاستماع: ركز على الكلمات المفتاحية (numbers / reasons / contrast).",
        "ثبّت كلمات الربط لأنها ترفع الفهم بسرعة: however / although / therefore / in addition."
      ],
      "دعاء: اللهم لا سهل إلا ما جعلته سهلاً، وأنت تجعل الحزن إذا شئت سهلاً 🤍"));

      return { title: `خطة ${windowLabel}`, html: plan.join("") };
    }

    // For 15+ days: phased plan with weekly structure
    const weeks = Math.ceil(days / 7);
    for (let wIdx = 1; wIdx <= weeks; wIdx++){
      const start = (wIdx - 1) * 7 + 1;
      const end = Math.min(days, wIdx * 7);

      const phase =
        wIdx <= 2 ? "تأسيس + سد فجوات"
        : wIdx <= Math.ceil(weeks * 0.7) ? "تدريب بزمن + نماذج"
        : "محاكاة كاملة + مراجعة نهائية";

      const weekLines = [
        `الأسبوع ${wIdx} (${start}–${end}): ${phase}.`,
        "5 أيام تدريب + يوم نموذج محاكي + يوم مراجعة/راحة خفيفة.",
        "قالب يومي مقترح:",
        ...daily,
        "يوم النموذج: نموذج بزمن + تصحيح أخطاء + تحديد 3 نقاط للتحسين.",
        "يوم المراجعة: راجع دفتر الأخطاء + كلمات الربط + 10 أسئلة من نقاط ضعفك."
      ];

      // Add updated models mention near the end
      if (wIdx === weeks || wIdx === weeks - 1) {
        weekLines.push("إدخال النماذج المحدثة (50/51): تدريب + تصحيح + تثبيت نمط الأسئلة.");
      }

      plan.push(planCard(`الأسبوع ${wIdx}`, weekLines));
    }

    plan.push(planCard("كيف تحسب تقدمك كل أسبوع؟", [
      "إذا ارتفعت دقتك 5–8% أسبوعيًا… أنت ممتاز.",
      "لو الدقة ثابتة: ارجع للأخطاء الشائعة + نفس نوع الأسئلة (كررها).",
      "لو الوقت يضيع: طبق قاعدة (90 ثانية) واشتغل على الاستبعاد."
    ],
    "إذا تبغى نضبط الخطة بشكل أدق، اشترك معنا — ونرتب لك المسار داخل القنوات حسب نتيجتك."));

    return { title: `خطة ${windowLabel}`, html: plan.join("") };
  }

  async function sharePlan(result){
    const p = result.profile || {};
    const ds = APP.discountState ? APP.discountState() : { active:false, msLeft:0 };
    const left = APP.formatTimeLeft ? APP.formatTimeLeft(ds.msLeft).text : "";
    const site = SITE.siteName || "أكاديمية عايد";
    const url = location.origin ? (location.origin + location.pathname.replace("results.html","index.html")) : "index.html";

    const gvp = result.score.sections.grammar_vocab.percent;
    const rp  = result.score.sections.reading.percent;
    const lp  = result.score.sections.listening.percent;

    const text =
`خطة مذاكرة STEP (من ${site})
- موعدي: ${examWindowLabel(p.examWindow)}
- نتيجتي المبدئية: ${result.score.overall.percent}% (${result.score.overall.level})
- الأقسام: قواعد/مفردات ${gvp}% | قراءة ${rp}% | استماع ${lp}%

إذا تبغى خطة مثلها + تدريب مكثف:
${url}
${ds.active ? `خصم 7 أيام باقي: ${left}` : ""}`.trim();

    try{
      if (navigator.share){
        await navigator.share({ title: site, text, url });
        APP.toast("✅ تم فتح المشاركة");
      } else {
        await navigator.clipboard.writeText(text);
        APP.toast("✅ انسخنا النص للحافظة — شاركه بأي مكان");
      }
    }catch(e){
      APP.toast("⚠️ ما تمّت المشاركة. تقدر تنسخ يدويًا من زر المشاركة مرة ثانية.");
    }
  }

  function renderAll(result){
    if (!result){
      if (els.noRes) els.noRes.classList.remove("hidden");
      if (els.res) els.res.classList.add("hidden");
      return;
    }

    if (els.noRes) els.noRes.classList.add("hidden");
    if (els.res) els.res.classList.remove("hidden");

    const name = result.profile?.name || "يا بطل";
    if (els.name) els.name.textContent = name;

    if (els.overall) els.overall.textContent = fmtPct(result.score.overall.percent);
    if (els.level) els.level.textContent = result.score.overall.level;

    if (els.kpiNote){
      els.kpiNote.textContent = `موعدك: ${examWindowLabel(result.profile?.examWindow)} • النتيجة تدريبية وليست رسمية`;
    }

    const gv = result.score.sections.grammar_vocab.percent;
    const r = result.score.sections.reading.percent;
    const l = result.score.sections.listening.percent;

    if (els.gvPct) els.gvPct.textContent = fmtPct(gv);
    if (els.rPct) els.rPct.textContent = fmtPct(r);
    if (els.lPct) els.lPct.textContent = fmtPct(l);

    setBar(els.gvBar, gv);
    setBar(els.rBar, r);
    setBar(els.lBar, l);

    // Weak sections
    const weak = weakestOrder(result.score.sections);
    if (els.weakList){
      els.weakList.innerHTML = weak.map((x, i) => `<span class="pill"><strong>#${i+1}</strong> ${x.key} — ${fmtPct(x.pct)}</span>`).join(" ");
    }

    // Plan
    const plan = generatePlan(result);
    if (els.planTitle) els.planTitle.textContent = plan.title;
    if (els.planWrap) els.planWrap.innerHTML = `<div class="accordion">${plan.html}</div>`;

    // Buttons
    els.shareBtn?.addEventListener("click", () => sharePlan(result));
    els.registerBtn?.addEventListener("click", () => {
      // Guard
      if (!localStorage.getItem("ayed_step_test_completed")){
        APP.toast("🔒 لازم تكمل اختبار المستوى أولاً.");
        location.href = "level-test.html";
        return;
      }
      location.href = "register.html";
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const r = getLastResult();
    renderAll(r);
  });
})();
