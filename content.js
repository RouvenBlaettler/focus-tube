// FocusTube – fragt bei jedem Video nach, ob es fürs Studium ist.
(() => {
  const DEFAULTS = {
    enabled: true,
    hideHome: true,
    hideRecs: true,
    hideShorts: true,
    hideComments: false,
    breakMinutes: 5,
    waitSeconds: 10,
  };

  let settings = { ...DEFAULTS };
  // Videos, die in diesem Tab schon freigegeben wurden: id -> Ablaufzeit (ms) oder Infinity
  const approved = new Map();
  let currentId = null;
  let overlayOpen = false;
  let breakTimer = null;
  let lastAlternatives = []; // werden beim nächsten Mal wieder angezeigt

  // ---------- Hilfsfunktionen ----------
  const videoIdFromUrl = () => {
    const u = new URL(location.href);
    if (u.pathname === "/watch") return u.searchParams.get("v");
    const m = u.pathname.match(/^\/shorts\/([^/?]+)/);
    return m ? "short:" + m[1] : null;
  };

  const today = () => new Date().toISOString().slice(0, 10);

  async function logEvent(type, extra = {}) {
    const { stats = {}, log = [] } = await chrome.storage.local.get(["stats", "log"]);
    const d = today();
    stats[d] = stats[d] || { study: 0, fun: 0, back: 0 };
    stats[d][type] += 1;
    log.unshift({ t: Date.now(), type, title: document.title.replace(/ - YouTube$/, ""), ...extra });
    await chrome.storage.local.set({ stats, log: log.slice(0, 200) });
  }

  function applyCss() {
    const c = document.documentElement.classList;
    const on = settings.enabled;
    c.toggle("ft-hide-home", on && settings.hideHome);
    c.toggle("ft-hide-recs", on && settings.hideRecs);
    c.toggle("ft-hide-shorts", on && settings.hideShorts);
    c.toggle("ft-hide-comments", on && settings.hideComments);
    showHomeNote();
  }

  function showHomeNote() {
    const isHome = location.pathname === "/";
    let note = document.getElementById("ft-home-note");
    if (settings.enabled && settings.hideHome && isHome) {
      const host = document.querySelector("ytd-browse[page-subtype='home']");
      if (host && !note) {
        note = document.createElement("div");
        note.id = "ft-home-note";
        note.textContent = "Fokus-Modus aktiv. Such gezielt nach dem, was du lernen willst. 🔍";
        host.prepend(note);
      }
    } else if (note) {
      note.remove();
    }
  }

  // Video anhalten, solange das Overlay offen ist
  function holdVideo() {
    const v = document.querySelector("video");
    if (v && !v.paused) v.pause();
  }
  setInterval(() => { if (overlayOpen) holdVideo(); }, 300);

  // ---------- Overlay ----------
  function closeOverlay() {
    document.getElementById("ft-overlay")?.remove();
    overlayOpen = false;
  }

  function openOverlay(id) {
    closeOverlay();
    overlayOpen = true;
    holdVideo();

    const overlay = document.createElement("div");
    overlay.id = "ft-overlay";
    overlay.innerHTML = `
      <div id="ft-card">
        <h2>Ist das fürs Studium? 🎓</h2>
        <p class="ft-title"></p>
        <div class="ft-step"></div>
      </div>`;
    overlay.querySelector(".ft-title").textContent =
      document.title.replace(/ - YouTube$/, "") || "Dieses Video";
    document.documentElement.appendChild(overlay);
    // Klicks/Tasten nicht an YouTube durchreichen (z. B. Leertaste = Play)
    overlay.addEventListener("keydown", (e) => e.stopPropagation(), true);

    const step = overlay.querySelector(".ft-step");
    stepChoose(step, id);
  }

  function stepChoose(step, id) {
    step.innerHTML = `
      <div class="ft-row">
        <button class="ft-yes">Ja, zum Lernen</button>
        <button class="ft-no">Nein, Freizeit</button>
      </div>`;
    step.querySelector(".ft-yes").onclick = () => stepStudy(step, id);
    step.querySelector(".ft-no").onclick = () => stepFun(step, id);
  }

  // Ja → kurz aufschreiben, was man lernt (macht ehrlicher als ein Klick)
  function stepStudy(step, id) {
    step.innerHTML = `
      <input class="ft-topic" placeholder="Was lernst du damit? z. B. Rekursion, Info 1" maxlength="80" />
      <div class="ft-row">
        <button class="ft-ghost">Zurück</button>
        <button class="ft-yes" disabled>Los geht's</button>
      </div>`;
    const input = step.querySelector(".ft-topic");
    const go = step.querySelector(".ft-yes");
    input.focus();
    input.oninput = () => (go.disabled = input.value.trim().length < 3);
    input.onkeydown = (e) => { if (e.key === "Enter" && !go.disabled) go.click(); };
    step.querySelector(".ft-ghost").onclick = () => stepChoose(step, id);
    go.onclick = () => {
      approved.set(id, Infinity);
      logEvent("study", { topic: input.value.trim() });
      closeOverlay();
      document.querySelector("video")?.play();
    };
  }

  // Nein → zurück zum Lernen, oder: 2 Alternativen nennen + Wartezeit, dann kurze Pause
  function stepFun(step, id) {
    let left = settings.waitSeconds;
    const prev = lastAlternatives.length
      ? `<p class="ft-hint ft-prev">Letztes Mal wolltest du stattdessen: <b></b></p>`
      : "";
    step.innerHTML = `
      <div class="ft-row"><button class="ft-back">Zurück zum Lernen 💪</button></div>
      ${prev}
      <p class="ft-label">Was könntest du stattdessen machen? Nenne 2 Dinge:</p>
      <input class="ft-alt" placeholder="1. z. B. kurz rausgehen" maxlength="60" />
      <input class="ft-alt" placeholder="2. z. B. 15 Anki-Karten" maxlength="60" />
      <div class="ft-row"><button class="ft-ghost ft-break" disabled></button></div>
      <p class="ft-hint">Die Wartezeit ist Absicht: Der Impuls ist oft nach ein paar Sekunden weg.</p>`;
    if (prev) step.querySelector(".ft-prev b").textContent = lastAlternatives.join(" oder ");

    const brk = step.querySelector(".ft-break");
    const inputs = [...step.querySelectorAll(".ft-alt")];
    const alts = () => inputs.map((i) => i.value.trim());
    // Beide ausgefüllt (mind. 3 Zeichen) und nicht zweimal dasselbe
    const altsOk = () => {
      const [a, b] = alts();
      return a.length >= 3 && b.length >= 3 && a.toLowerCase() !== b.toLowerCase();
    };
    const update = () => {
      if (left > 0) brk.textContent = `Trotzdem ${settings.breakMinutes} Min schauen (${left}s)`;
      else if (!altsOk()) brk.textContent = "Zuerst 2 Alternativen eintragen";
      else brk.textContent = `Trotzdem ${settings.breakMinutes} Min schauen`;
      brk.disabled = left > 0 || !altsOk();
    };
    inputs.forEach((i, idx) => {
      i.oninput = update;
      i.onkeydown = (e) => {
        if (e.key !== "Enter") return;
        if (idx === 0) inputs[1].focus();
        else if (!brk.disabled) brk.click();
      };
    });
    inputs[0].focus();
    update();
    const t = setInterval(() => {
      left -= 1;
      update();
      if (left <= 0) clearInterval(t);
    }, 1000);

    step.querySelector(".ft-back").onclick = () => {
      clearInterval(t);
      logEvent("back");
      closeOverlay();
      if (history.length > 1) history.back();
      else location.href = "https://www.youtube.com/";
    };
    brk.onclick = () => {
      if (brk.disabled) return;
      clearInterval(t);
      const until = Date.now() + settings.breakMinutes * 60_000;
      approved.set(id, until);
      lastAlternatives = alts();
      logEvent("fun", { alternatives: lastAlternatives });
      closeOverlay();
      document.querySelector("video")?.play();
      clearTimeout(breakTimer);
      breakTimer = setTimeout(check, settings.breakMinutes * 60_000 + 500);
    };
  }

  // ---------- Hauptlogik ----------
  function check() {
    applyCss();
    const id = videoIdFromUrl();
    if (!settings.enabled || !id) {
      currentId = id;
      closeOverlay();
      return;
    }
    const until = approved.get(id);
    const ok = until && Date.now() < until;
    if (ok) {
      if (currentId !== id) closeOverlay();
    } else if (!overlayOpen || currentId !== id) {
      openOverlay(id);
    }
    currentId = id;
  }

  // YouTube ist eine Single-Page-App: URL-Wechsel ohne Neuladen abfangen
  window.addEventListener("yt-navigate-finish", check);
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) { lastUrl = location.href; check(); }
    showHomeNote();
  }, 500);

  chrome.storage.sync.get(DEFAULTS, (s) => {
    settings = s;
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", check);
    } else check();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const k in changes) settings[k] = changes[k].newValue;
    check();
  });
})();
