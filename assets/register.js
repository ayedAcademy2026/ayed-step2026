/* =========================================================
   register.html logic
   - قفل التسجيل حتى يكتمل اختبار المستوى
   - توليد رسالة تلجرام منظمة بدون زر نسخ
========================================================= */
(() => {
  "use strict";

  const APP = window.APP || {};
  const SITE = APP.SITE || window.SITE_DATA || {};
  const $ = (sel, root = document) => root.querySelector(sel);

  const els = {
    locked: $("#lockedWrap"),
    wrap: $("#registerWrap"),
    nameOut: $("#regNameOut"),
    amountOut: $("#amountOut"),
    priceHint: $("#priceHint"),
    regForm: $("#regForm"),
    fileInput: $("#receiptFile"),
    fileNote: $("#fileNote"),
    submitBtn: $("#submitRegBtn"),
    // modal
    modal: $("#policyModal"),
    modalTitle: $("#policyTitle"),
    modalBody: $("#policyBody"),
    modalClose: $("#policyClose"),
  };

  function getLastResult(){
    try{ return JSON.parse(localStorage.getItem("ayed_step_last_result")||"null"); }catch(e){ return null; }
  }

  function lock(){
    els.locked?.classList.remove("hidden");
    els.wrap?.classList.add("hidden");
  }

  function unlock(){
    els.locked?.classList.add("hidden");
    els.wrap?.classList.remove("hidden");
  }

  function currentAmount(){
    const ds = APP.discountState ? APP.discountState() : { active:false };
    return ds.active ? SITE?.pricing?.discountPrice : SITE?.pricing?.officialPrice;
  }

  function bindPrice(){
    const amount = currentAmount();
    if (els.amountOut) els.amountOut.textContent = APP.formatSAR ? APP.formatSAR(amount) : String(amount);

    if (els.priceHint){
      const ds = APP.discountState ? APP.discountState() : { active:false, msLeft:0 };
      if (ds.active){
        const left = APP.formatTimeLeft ? APP.formatTimeLeft(ds.msLeft).text : "";
        els.priceHint.textContent = `✅ السعر الخاص مفعل على هذا الجهاز — باقي على انتهاء الخصم: ${left}`;
      } else {
        els.priceHint.textContent = `السعر الرسمي مفعل الآن. (إذا تبغى الخصم: لازم يكون ضمن 7 أيام من إنهاء اختبار المستوى على نفس الجهاز)`;
      }
    }
  }

  function openModal(title, html){
    if (!els.modal) return;
    if (els.modalTitle) els.modalTitle.textContent = title;
    if (els.modalBody) els.modalBody.innerHTML = html;
    els.modal.classList.add("open");
  }

  function closeModal(){
    els.modal?.classList.remove("open");
  }

  function bindModals(){
    document.addEventListener("click", (e) => {
      const a = e.target.closest("[data-open-policy]");
      if (!a) return;
      e.preventDefault();
      const key = a.getAttribute("data-open-policy");
      const tpl = document.getElementById(`tpl_${key}`);
      if (!tpl) return;
      const titleMap = {
        terms: "الشروط والأحكام",
        privacy: "سياسة الخصوصية",
        refund: "سياسة الاسترجاع والاسترداد"
      };
      openModal(titleMap[key] || "سياسة", tpl.innerHTML);
    });

    els.modalClose?.addEventListener("click", closeModal);
    els.modal?.addEventListener("click", (e) => {
      if (e.target === els.modal) closeModal();
    });
  }

  function bindFile(){
    if (!els.fileInput || !els.fileNote) return;
    els.fileInput.addEventListener("change", () => {
      const f = els.fileInput.files?.[0];
      if (!f){ els.fileNote.textContent = "مرفق الإيصال: غير مرفق"; return; }
      const mb = (f.size / (1024*1024)).toFixed(2);
      els.fileNote.textContent = `مرفق الإيصال: ${f.name} • ${mb}MB (راح ترسله في تلجرام بعد ما يفتح لك الشات)`;
    });
  }

  function validate(form){
    const fd = new FormData(form);
    const name = String(fd.get("fullName") || "").trim();
    const telegram = String(fd.get("telegram") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const notes = String(fd.get("notes") || "").trim();

    if (!name) return { ok:false, msg:"اكتب اسمك الكامل." };
    if (!els.fileInput?.files?.[0]) return { ok:false, msg:"ارفق صورة/ملف الإيصال قبل الإرسال." };

    // checkboxes
    const must = ["agreeTerms","agreePrivacy","agreeRefund","agreeNoShare","agreeAntiScam"];
    for (const k of must){
      if (!fd.get(k)) return { ok:false, msg:"لازم توافق على التعهدات والسياسات (للأسف ما نقدر نفعل الاشتراك بدونها)." };
    }

    return { ok:true, data:{ name, telegram, phone, notes, fd } };
  }

  function telegramLink(text){
    const user = SITE?.telegramUsername || "";
    if (!user) return null;
    return `https://t.me/${encodeURIComponent(user)}?text=${encodeURIComponent(text)}`;
  }

  function buildMessage(payload){
    const res = getLastResult();
    const p = res?.profile || {};
    const score = res?.score || {};
    const sections = score.sections || {};
    const amount = currentAmount();
    const b = SITE?.bank || {};

    const exam = p.examWindow ? p.examWindow : "";
    const examLabel = (window.APP?.SITE ? "" : "") ; // (unused)

    const lines = [];
    lines.push("**طلب تفعيل الاشتراك — دورة STEP المكثفة 2026**");
    lines.push("");
    lines.push("**بيانات الطالب:**");
    lines.push(`- الاسم: ${payload.name}`);
    if (payload.telegram) lines.push(`- يوزر تلجرام (إن وجد): ${payload.telegram}`);
    if (payload.phone) lines.push(`- رقم الجوال: ${payload.phone}`);
    lines.push("");
    lines.push("**ملخص اختبار تحديد المستوى (تدريبي):**");
    if (score?.overall){
      lines.push(`- النتيجة العامة: ${score.overall.percent}% (${score.overall.level})`);
    }
    if (sections?.grammar_vocab) lines.push(`- القواعد + المفردات: ${sections.grammar_vocab.percent}%`);
    if (sections?.reading) lines.push(`- القراءة: ${sections.reading.percent}%`);
    if (sections?.listening) lines.push(`- الاستماع: ${sections.listening.percent}%`);
    lines.push("");

    lines.push("**تفاصيل الدفع:**");
    lines.push(`- المبلغ: ${APP.formatSAR ? APP.formatSAR(amount) : amount}`);
    lines.push(`- البنك: ${b.bankName || "—"}`);
    lines.push(`- رقم الحساب: ${b.accountNumber || "—"}`);
    lines.push(`- الآيبان: ${b.iban || "—"}`);
    lines.push(`- اسم المستفيد: ${b.beneficiary || "—"}`);
    lines.push("");
    lines.push("**ملاحظة مهمة:**");
    lines.push("راح أرسل الإيصال كمرفق في الرسالة التالية مباشرة ✅");
    if (payload.notes) {
      lines.push("");
      lines.push("**ملاحظات الطالب:**");
      lines.push(payload.notes);
    }
    return lines.join("\n");
  }

  function bindSubmit(){
    if (!els.regForm) return;

    els.regForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const v = validate(els.regForm);
      if (!v.ok){
        APP.toast?.("⚠️ " + v.msg);
        return;
      }

      const msg = buildMessage(v.data);
      const link = telegramLink(msg);

      if (!link){
        APP.toast?.("تعذر تجهيز رابط تلجرام. تأكد من telegramUsername في site-data.js");
        return;
      }

      // Open Telegram chat with prefilled message (no copy button)
      window.open(link, "_blank", "noopener,noreferrer");
      APP.toast?.("✅ فتحنا تلجرام — ارسل الرسالة ثم أرفق الإيصال.");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const res = getLastResult();
    if (!res || !localStorage.getItem("ayed_step_test_completed")){
      lock();
      return;
    }
    unlock();

    // Fill name from result
    if (els.nameOut) els.nameOut.textContent = res.profile?.name || "";
    const nameInput = $("#fullName");
    if (nameInput && !nameInput.value) nameInput.value = res.profile?.name || "";

    bindPrice();
    setInterval(bindPrice, 1000);

    bindFile();
    bindModals();
    bindSubmit();
  });
})();
