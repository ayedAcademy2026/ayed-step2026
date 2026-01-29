/* =========================================================
   support.html logic
   - نموذج دعم يجهز رسالة منظمة تُرسل لحساب الأكاديمية في تلجرام
========================================================= */
(() => {
  "use strict";

  const APP = window.APP || {};
  const SITE = APP.SITE || window.SITE_DATA || {};
  const $ = (sel, root=document) => root.querySelector(sel);

  const form = $("#supportForm");
  const out = $("#supportOut");

  function telegramLink(text){
    const user = SITE?.telegramUsername || "";
    if (!user) return null;
    return `https://t.me/${encodeURIComponent(user)}?text=${encodeURIComponent(text)}`;
  }

  function build(fd){
    const name = String(fd.get("name")||"").trim();
    const contact = String(fd.get("contact")||"").trim();
    const cat = String(fd.get("category")||"").trim();
    const urgency = String(fd.get("urgency")||"").trim();
    const device = String(fd.get("device")||"").trim();
    const browser = String(fd.get("browser")||"").trim();
    const msg = String(fd.get("message")||"").trim();

    const lines = [];
    lines.push("**نموذج دعم — أكاديمية عايد (STEP 2026)**");
    lines.push("");
    lines.push("**بيانات الطالب:**");
    lines.push(`- الاسم: ${name || "—"}`);
    if (contact) lines.push(`- وسيلة التواصل: ${contact}`);
    lines.push("");
    lines.push("**تفاصيل المشكلة/الاستفسار:**");
    lines.push(`- القسم: ${cat || "—"}`);
    lines.push(`- الأولوية: ${urgency || "عادي"}`);
    if (device) lines.push(`- الجهاز: ${device}`);
    if (browser) lines.push(`- المتصفح: ${browser}`);
    lines.push("");
    lines.push("**الرسالة:**");
    lines.push(msg || "—");
    lines.push("");
    lines.push("**مرفقات (إن لزم):**");
    lines.push("سأرفق صورة/لقطة شاشة في الرسالة التالية إذا احتجتم ✅");

    return lines.join("\n");
  }

  function validate(fd){
    const name = String(fd.get("name")||"").trim();
    const msg = String(fd.get("message")||"").trim();
    if (!name) return "اكتب اسمك (حتى لو اسم أول).";
    if (!msg) return "اكتب تفاصيل المشكلة/الاستفسار.";
    return null;
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!form) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);

      const err = validate(fd);
      if (err){ APP.toast?.("⚠️ " + err); return; }

      const text = build(fd);
      const link = telegramLink(text);
      if (!link){ APP.toast?.("تعذر تجهيز رابط تلجرام. راجع site-data.js"); return; }

      window.open(link, "_blank", "noopener,noreferrer");
      APP.toast?.("✅ فتحنا تلجرام برسالة مرتبة — ارسلها وأرفق أي صور بعدها.");

      if (out) out.textContent = text;
    });
  });
})();
