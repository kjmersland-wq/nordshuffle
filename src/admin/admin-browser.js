// Liten klient-JS for /admin (lastes som /admin/admin.js, CSP: script-src 'self').
// 1) Kopier-knapper: data-copy="#id" kopierer verdien/teksten til elementet.
// 2) «Åpne i e-postprogram» bruker emne og tekst slik de står (også etter redigering).
// 3) Passordhash lages i nettleseren (PBKDF2-SHA256, 100 000 runder). Passordet sendes aldri til serveren.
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

  function b64url(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  var form = document.getElementById("hashform");
  if (form) {
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var p1 = document.getElementById("pw1");
      var p2 = document.getElementById("pw2");
      var err = document.getElementById("hasherr");
      var out = document.getElementById("hashout");
      err.hidden = true;
      out.hidden = true;
      if (p1.value.length < 12) {
        err.textContent = "Passordet må ha minst 12 tegn.";
        err.hidden = false;
        return;
      }
      if (p1.value !== p2.value) {
        err.textContent = "Passordene er ikke like.";
        err.hidden = false;
        return;
      }
      if (!window.crypto || !crypto.subtle) {
        err.textContent =
          "Nettleseren støtter ikke Web Crypto. Bruk en oppdatert nettleser (https).";
        err.hidden = false;
        return;
      }
      var iterations = 100000;
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(p1.value),
        "PBKDF2",
        false,
        ["deriveBits"],
      );
      var bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iterations },
        key,
        256,
      );
      p1.value = "";
      p2.value = "";
      document.getElementById("hash").value =
        "pbkdf2_sha256$" + iterations + "$" + b64url(salt) + "$" + b64url(new Uint8Array(bits));
      out.hidden = false;
    });
  }
})();
