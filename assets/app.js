/* =========================================================
   أكاديمية عايد الرسمية — STEP 2026
   app.js (Shared UI + helpers)
========================================================= */
(() => {
  "use strict";

  const SITE = window.SITE_DATA || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const LS_KEYS = {
    LAST_RESULT: "ayed_step_last_result",
    TEST_DONE: "ayed_step_test_completed",
    DISCOUNT_START: "ayed_step_discount_start"
  };

  const storage = {
    get(key, fallback = null) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
    },
    getRaw(key, fallback = null) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) {
        return fallback;
      }
    },
    setRaw(key, value) {
      try { localStorage.setItem(key, value); } catch (e) {}
    }
  };

  function formatSAR(amount) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return String(amount ?? "");
    return `${n.toLocaleString("ar-SA")} ر.س`;
  }

  function escapeHTML(str) {
    return String(str ?? "").replace(/[&<>"']/g, (m) => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
    }[m]));
  }

  function toast(message, opts = {}) {
    const stack = $("#toastStack");
    if (!stack) return;

    const t = document.createElement("div");
    t.className = "toast";
    const safeMsg = escapeHTML(message);

    t.innerHTML = `
      <div class="dot"></div>
      <div class="txt">${safeMsg}</div>
      <button class="x" type="button" aria-label="إغلاق">✕</button>
    `;

    stack.appendChild(t);

    const close = () => {
      t.style.opacity = "0";
      t.style.transform = "translateY(10px)";
      setTimeout(() => t.remove(), 180);
    };

    $(".x", t).addEventListener("click", close);

    const ttl = Math.max(2500, Number(opts.ttl ?? 5200));
    setTimeout(close, ttl);
  }

  function initAccordions() {
    $$(".acc-item").forEach((item) => {
      const btn = $(".acc-head", item);
      if (!btn) return;
      btn.addEventListener("click", () => item.classList.toggle("open"));
    });
  }

  function initNav() {
    const toggle = $("#navToggle");
    const nav = $("#siteNav");
    if (toggle && nav) {
      toggle.addEventListener("click", () => nav.classList.toggle("open"));
      document.addEventListener("click", (e) => {
        if (!nav.classList.contains("open")) return;
        const inside = nav.contains(e.target) || toggle.contains(e.target);
        if (!inside) nav.classList.remove("open");
      });
    }

    // Active links
    const file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    $$(".nav-link, .dock-link").forEach((a) => {
      const href = (a.getAttribute("href") || "").toLowerCase();
      if (!href) return;
      if (href.endsWith(file)) a.classList.add("active");
    });

    // Gate links that require test completion
    $$("a[data-requires='test']").forEach((a) => {
      a.addEventListener("click", (e) => {
        if (isTestCompleted()) return;
        e.preventDefault();
        toast("🔒 للوصول لهذي الصفحة: كمّل اختبار تحديد المستوى أولاً.");
        setTimeout(() => { location.href = "level-test.html"; }, 420);
      });
    });
  }

  function initRatings() {
    $$(".rating[data-rating]").forEach((wrap) => {
      const rating = Math.max(0, Math.min(5, Number(wrap.dataset.rating || 0)));
      wrap.innerHTML = "";
      for (let i = 1; i <= 5; i++) {
        const s = document.createElement("span");
        s.className = "star" + (i <= Math.round(rating) ? "" : " dim");
        wrap.appendChild(s);
      }
      const v = document.createElement("span");
      v.className = "val";
      v.textContent = `${rating.toFixed(1)}/5`;
      wrap.appendChild(v);
    });
  }

  function getLastResult() {
    return storage.get(LS_KEYS.LAST_RESULT, null);
  }

  function isTestCompleted() {
    return Boolean(storage.get(LS_KEYS.TEST_DONE, false)) && Boolean(getLastResult());
  }

  function discountConfig() {
    const p = SITE?.pricing || {};
    return {
      official: Number(p.officialPrice ?? 599),
      discount: Number(p.discountPrice ?? 449),
      days: Number(p.discountDays ?? 7),
      mode: String(p.discountStartMode || "first_visit"), // first_visit | after_test
      campaignEndsAt: p.campaignEndsAt || null
    };
  }

  function discountState() {
    const cfg = discountConfig();
    const now = Date.now();

    // Global campaign end (optional)
    if (cfg.campaignEndsAt) {
      const end = Date.parse(cfg.campaignEndsAt);
      if (!Number.isFinite(end)) return { active: false, msLeft: 0, start: null, end: null, notStarted: false, mode: "campaign" };
      const msLeft = Math.max(0, end - now);
      return { active: now < end, msLeft, start: null, end, notStarted: false, mode: "campaign" };
    }

    const msTotal = cfg.days * 24 * 60 * 60 * 1000;

    let startRaw = storage.getRaw(LS_KEYS.DISCOUNT_START, null);
    let start = startRaw ? Number(startRaw) : null;

    if (!start || !Number.isFinite(start)) {
      if (cfg.mode === "after_test") {
        const last = getLastResult();
        if (last?.completedAt) start = Number(last.completedAt);
        else return { active: false, msLeft: 0, start: null, end: null, notStarted: true, mode: cfg.mode };
      } else {
        // first_visit: start will be set by ensureDiscountStart()
        return { active: false, msLeft: 0, start: null, end: null, notStarted: true, mode: cfg.mode };
      }
    }

    const end = start + msTotal;
    const msLeft = Math.max(0, end - now);
    return { active: now < end, msLeft, start, end, notStarted: false, mode: cfg.mode };
  }

  function ensureDiscountStart() {
    const cfg = discountConfig();
    if (cfg.campaignEndsAt) return;

    const existing = storage.getRaw(LS_KEYS.DISCOUNT_START, null);
    if (existing) return;

    if (cfg.mode === "after_test") {
      const last = getLastResult();
      if (last?.completedAt) storage.setRaw(LS_KEYS.DISCOUNT_START, String(last.completedAt));
      return;
    }

    // first_visit
    storage.setRaw(LS_KEYS.DISCOUNT_START, String(Date.now()));
  }

  function formatTimeLeft(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return { d, h, m, s, text: `${d}ي ${String(h).padStart(2,"0")}س ${String(m).padStart(2,"0")}د ${String(s).padStart(2,"0")}ث` };
  }

  function initDiscountWidgets() {
    const nodes = $$("[data-discount-widget]");
    if (!nodes.length) return;

    ensureDiscountStart();

    const update = () => {
      const cfg = discountConfig();
      const st = discountState();
      const started = !st.notStarted;

      const nowPrice = (st.active && started) ? cfg.discount : cfg.official;
      const wasPrice = cfg.official;

      const t = formatTimeLeft(st.msLeft);

      nodes.forEach((node) => {
        const nowEl = node.querySelector("[data-price-now]");
        const wasEl = node.querySelector("[data-price-was]");
        const tagEl = node.querySelector("[data-price-tag]");
        const timerEl = node.querySelector("[data-discount-timer]");
        const hintEl = node.querySelector("[data-discount-hint]");

        if (nowEl) nowEl.textContent = formatSAR(nowPrice);
        if (wasEl) wasEl.textContent = formatSAR(wasPrice);

        if (tagEl) tagEl.textContent = (st.active && started) ? `خصم ${cfg.days} أيام` : "السعر الرسمي";
        if (timerEl) timerEl.textContent = (st.active && started) ? t.text : "—";

        if (hintEl) {
          if (!started && cfg.mode === "after_test") {
            hintEl.textContent = "الخصم يتفعل بعد إنهاء اختبار تحديد المستوى.";
          } else if (st.active) {
            hintEl.textContent = "عند انتهاء العداد يرجع السعر الرسمي تلقائياً.";
          } else {
            hintEl.textContent = "الخصم انتهى — تقدر تكمل بسعره الرسمي.";
          }
        }
      });
    };

    update();
    setInterval(update, 1000);
  }

  async function fetchSeats() {
    const s = SITE?.seats || {};
    const source = s.source || "static";

    if (source === "static") {
      return { seats_left: Number(s.staticSeatsLeft ?? 0), updated_at: null, source };
    }

    // apps_script endpoint should return JSON { seats_left, updated_at }
    if (source === "apps_script" && s.endpointUrl) {
      try {
        const res = await fetch(s.endpointUrl, { cache: "no-store" });
        if (!res.ok) throw new Error("bad status");
        const data = await res.json();
        return {
          seats_left: Number(data.seats_left ?? 0),
          updated_at: data.updated_at || null,
          source
        };
      } catch (e) {
        return { seats_left: null, updated_at: null, source, error: true };
      }
    }

    // sheet_csv: publish a CSV with "seats_left,updated_at" header.
    if (source === "sheet_csv" && s.endpointUrl) {
      try {
        const res = await fetch(s.endpointUrl, { cache: "no-store" });
        if (!res.ok) throw new Error("bad status");
        const txt = await res.text();
        const lines = txt.trim().split(/\r?\n/);
        if (lines.length < 2) throw new Error("no data");
        const headers = lines[0].split(",").map((h) => h.trim());
        const values = lines[1].split(",").map((v) => v.trim());
        const row = {};
        headers.forEach((h, i) => row[h] = values[i]);
        return {
          seats_left: Number(row.seats_left ?? 0),
          updated_at: row.updated_at || null,
          source
        };
      } catch (e) {
        return { seats_left: null, updated_at: null, source, error: true };
      }
    }

    return { seats_left: Number(s.staticSeatsLeft ?? 0), updated_at: null, source };
  }

  function initSeatsWidgets() {
    const nodes = $$("[data-seats-widget]");
    if (!nodes.length) return;

    const refreshSec = Math.max(20, Number(SITE?.seats?.refreshSec ?? 40));

    const paint = (data) => {
      nodes.forEach((node) => {
        const numEl = node.querySelector("[data-seats-left]");
        const noteEl = node.querySelector("[data-seats-note]");
        const hintEl = node.querySelector("[data-seats-hint]");

        if (numEl) {
          numEl.textContent = (data.seats_left === null || Number.isNaN(data.seats_left))
            ? "—"
            : String(data.seats_left);
        }

        if (noteEl) {
          const src = data.source === "static" ? "تحديث يدوي" : "تحديث تلقائي";
          noteEl.textContent = data.updated_at ? `${src} • ${data.updated_at}` : src;
        }

        if (hintEl) {
          hintEl.textContent = (data.error)
            ? "تعذر جلب تحديث المقاعد الآن — حاول لاحقًا."
            : "عدد المقاعد يُحدّث حسب بيانات الدفعة (بدون عدّاد وهمي).";
        }
      });
    };

    const tick = async () => paint(await fetchSeats());

    tick();
    setInterval(tick, refreshSec * 1000);
  }

  function initCopyButtons() {
    $$("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const txt = btn.getAttribute("data-copy") || "";
        try {
          await navigator.clipboard.writeText(txt);
          toast("✅ تم النسخ");
        } catch (e) {
          toast("⚠️ ما قدرنا ننسخ تلقائياً — انسخ يدويًا.");
        }
      });
    });
  }

  function initNotifications() {
    if (!SITE?.ui?.notificationsEnabled) return;
    const list = Array.isArray(SITE.notifications) ? SITE.notifications : [];
    if (!list.length) return;

    const max = Math.max(1, Number(SITE?.ui?.notificationMaxPerSession ?? 8));
    const interval = Math.max(12, Number(SITE?.ui?.notificationIntervalSec ?? 20));

    const key = "ayed_step_notifications_shown";
    const shown = storage.get(key, 0);

    if (shown >= max) return;

    let count = shown;

    const run = () => {
      if (count >= max) return;
      const msg = list[Math.floor(Math.random() * list.length)];
      toast(msg, { ttl: 5200 });
      count += 1;
      storage.set(key, count);
      if (count >= max) return;
      setTimeout(run, interval * 1000 + Math.floor(Math.random() * 3000));
    };

    // delay first
    setTimeout(run, 3200);
  }

  function initPageTransitions() {
    // Smooth-ish transition without SPA
    document.body.classList.add("page-enter");

    document.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (!a) return;
      const href = a.getAttribute("href");
      if (!href) return;
      if (href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      if (href.startsWith("#")) return;
      if (a.hasAttribute("data-open-policy")) return;
      if (a.hasAttribute("data-no-transition")) return;
      if (a.getAttribute("target") === "_blank") return;
      if (e.defaultPrevented) return;

      // same tab navigation only
      e.preventDefault();
      document.body.style.opacity = "0.98";
      document.body.style.filter = "blur(0px)";
      document.body.style.transition = "opacity .16s ease";
      setTimeout(() => { location.href = href; }, 110);
    });
  }

  // ---------- Floating assistant ----------
  const ASSIST = {
    open: false,
    qa: [
      {
        keys: ["السعر","كم السعر","الخصم","كم الخصم"],
        answer: () => {
          const cfg = discountConfig();
          const st = discountState();
          const left = formatTimeLeft(st.msLeft).text;
          return (st.active)
            ? `السعر الحالي: ${formatSAR(cfg.discount)} بدل ${formatSAR(cfg.official)} ✅\nالخصم ينتهي خلال: ${left}\n\nعند انتهاء العداد يرجع السعر الرسمي تلقائياً.`
            : `السعر الحالي: ${formatSAR(cfg.official)}\nالخصم غير متاح حالياً على هذا الجهاز.`;
        }
      },
      {
        keys: ["التسجيل","كيف اسجل","اشتراك","أشترك","سجلني"],
        answer: () => `طريقة التسجيل باختصار:\n1) كمّل اختبار تحديد المستوى.\n2) روح للنتائج وشوف خطتك.\n3) افتح صفحة التسجيل.\n4) حوّل المبلغ على بيانات الدفع الرسمية.\n5) عبّي النموذج وارفق الإيصال — بعدها يفتح لك تلجرام برسالة جاهزة للتأكيد.`
      },
      {
        keys: ["التحويل","الدفع","الآيبان","الانماء","الحساب"],
        answer: () => {
          const b = SITE?.bank || {};
          return `بيانات الدفع الرسمية:\n- البنك: ${b.bankName || "—"}\n- رقم الحساب: ${b.accountNumber || "—"}\n- الآيبان: ${b.iban || "—"}\n- اسم المستفيد: ${b.beneficiary || "—"}\n\nتنبيه: لا تحول لأي حساب غير هذه البيانات.`
        }
      },
      {
        keys: ["الدعم","مشكلة","ما يفتح","تعليق","استفسار"],
        answer: () => `إذا عندك مشكلة فنية أو استفسار:\n- افتح صفحة الدعم (support.html)\n- عبّي نموذج الدعم — بيجهز لك رسالة منظمة ترسلها لحساب الأكاديمية.\n\nوبإذن الله نخدمك بأسرع وقت 🤍`
      },
      {
        keys: ["الخطه","الخطة","خطتي","النتيجة","نتيجتي"],
        answer: () => `خطتك تظهر بعد ما تخلص اختبار تحديد المستوى ✅\nإذا خلصته، افتح صفحة النتائج (results.html) وبتلقى كل شيء مرتب + زر مشاركة الخطة.`
      }
    ]
  };

  function pushBubble(role, text) {
    const body = $("#assistBody");
    if (!body) return;
    const div = document.createElement("div");
    div.className = `bubble ${role === "me" ? "me" : "bot"}`;
    div.textContent = text;
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
  }

  function botReply(userText) {
    const t = String(userText || "").trim();
    if (!t) return;

    const hit = ASSIST.qa.find((item) => item.keys.some((k) => t.includes(k)));
    if (hit) {
      const ans = typeof hit.answer === "function" ? hit.answer() : hit.answer;
      pushBubble("bot", ans);
      return;
    }

    pushBubble("bot", "وصلتني رسالتك ✅\nللسرعة: اكتب كلمة من هذي: السعر / التسجيل / الدفع / الدعم.\nإذا كانت مشكلة خاصة، صفحة الدعم بتساعدك ترتبها برسالة جاهزة.");
  }

  function initAssistant() {
    const bubble = $("#assistBubble");
    const panel = $("#assistPanel");
    const close = $("#assistClose");
    const send = $("#assistSend");
    const input = $("#assistInput");
    const quick = $("#assistQuick");

    if (!bubble || !panel) return;

    const open = () => {
      panel.classList.add("open");
      bubble.setAttribute("aria-expanded", "true");
      ASSIST.open = true;
    };

    const shut = () => {
      panel.classList.remove("open");
      bubble.setAttribute("aria-expanded", "false");
      ASSIST.open = false;
    };

    bubble.addEventListener("click", () => {
      ASSIST.open ? shut() : open();
    });

    if (close) close.addEventListener("click", shut);

    if (quick) {
      quick.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-q]");
        if (!btn) return;
        const q = btn.getAttribute("data-q") || "";
        pushBubble("me", q);
        botReply(q);
      });
    }

    const doSend = () => {
      const t = (input?.value || "").trim();
      if (!t) return;
      pushBubble("me", t);
      input.value = "";
      botReply(t);
    };

    if (send) send.addEventListener("click", doSend);
    if (input) input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") doSend();
    });
  }

  function bindSiteText() {
    $$("[data-bind='siteName']").forEach((n) => n.textContent = SITE.siteName || "الموقع");
    $$("[data-bind='courseTitle']").forEach((n) => n.textContent = SITE.courseTitle || "");
    $$("[data-bind='telegram']").forEach((n) => n.textContent = SITE.telegramUsername ? "@"+SITE.telegramUsername : "—");
    $$("[data-bind='year']").forEach((n) => n.textContent = String(new Date().getFullYear()));

    // watermark
    const wm = $(".watermark");
    if (wm && SITE?.watermark?.enabled && SITE?.watermark?.text) {
      wm.textContent = SITE.watermark.text;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindSiteText();
    initNav();
    initAccordions();
    initRatings();
    initCopyButtons();
    initSeatsWidgets();
    initDiscountWidgets();
    initNotifications();
    initAssistant();
    initPageTransitions();
  });

  window.APP = {
    SITE,
    storage,
    toast,
    formatSAR,
    escapeHTML,
    getLastResult,
    isTestCompleted,
    discountState,
    ensureDiscountStart,
    formatTimeLeft
  };
})();