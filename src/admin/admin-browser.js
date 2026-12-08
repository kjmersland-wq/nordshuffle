// Liten klient-JS for /admin (lastes som /admin/admin.js, CSP: script-src 'self').
// 1) Kopier-knapper: data-copy="#id" kopierer verdien/teksten til elementet.
// 2) «Åpne i e-postprogram» bruker emne og tekst slik de står (også etter redigering).
// 3) data-fill="#kilde" data-target="#felt" fyller et tomt tekstfelt med teksten fra kilden.
(function () {
  "use strict";
  function textOf(el) {
    return "value" in el && typeof el.value === "string" ? el.value : el.textContent || "";
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      var ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e2) {}
      ta.remove();
      return ok;
    }
  }
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest && ev.target.closest("[data-copy]");
    if (btn) {
      var el = document.querySelector(btn.getAttribute("data-copy"));
      if (!el) return;
      var old = btn.dataset.label || btn.textContent;
      btn.dataset.label = old;
      copy(textOf(el).trim()).then(function (ok) {
        btn.textContent = ok ? "Kopiert ✓" : "Kunne ikke kopiere";
        btn.classList.toggle("copied", ok);
        setTimeout(function () {
          btn.textContent = old;
          btn.classList.remove("copied");
        }, 2000);
      });
      return;
    }
    var fill = ev.target.closest && ev.target.closest("[data-fill]");
    if (fill) {
      var src = document.querySelector(fill.getAttribute("data-fill"));
      var dst = document.querySelector(fill.getAttribute("data-target"));
      if (!src || !dst) return;
      if (dst.value.trim()) {
        fill.textContent = "Feltet er ikke tomt";
        return;
      }
      dst.value = textOf(src).trim();
      dst.focus();
      return;
    }
    var mail = ev.target.closest && ev.target.closest("[data-mailto]");
    if (mail) {
      var s = document.getElementById("subject");
      var b = document.getElementById("body");
      mail.href =
        "mailto:" +
        encodeURIComponent(mail.getAttribute("data-mailto")) +
        "?subject=" +
        encodeURIComponent(s ? s.value : "") +
        "&body=" +
        encodeURIComponent(b ? b.value : "");
    }
  });
})();
