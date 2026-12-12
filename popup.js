const DEFAULTS = {
  enabled: true,
  hideHome: true,
  hideRecs: true,
  hideShorts: true,
  hideComments: false,
  breakMinutes: 5,
  waitSeconds: 10,
};

chrome.storage.sync.get(DEFAULTS, (s) => {
  for (const [key, val] of Object.entries(s)) {
    const el = document.getElementById(key);
    if (!el) continue;
    if (el.type === "checkbox") el.checked = val;
    else el.value = val;
    el.addEventListener("change", () => {
      const v = el.type === "checkbox" ? el.checked : Math.max(0, Number(el.value) || 0);
      chrome.storage.sync.set({ [key]: v });
    });
  }
});

chrome.storage.local.get(["stats", "log"], ({ stats = {}, log = [] }) => {
  const d = stats[new Date().toISOString().slice(0, 10)] || { study: 0, fun: 0, back: 0 };
  document.getElementById("s-study").textContent = d.study;
  document.getElementById("s-fun").textContent = d.fun;
  document.getElementById("s-back").textContent = d.back;

  const ul = document.getElementById("log");
  log.filter((e) => e.type === "study").slice(0, 15).forEach((e) => {
    const li = document.createElement("li");
    li.textContent = e.topic + " ";
    const small = document.createElement("small");
    small.textContent = "– " + e.title;
    li.appendChild(small);
    ul.appendChild(li);
  });
  if (!ul.children.length) ul.innerHTML = "<li><small>Noch nichts heute.</small></li>";

  const altUl = document.getElementById("alts");
  log.filter((e) => e.type === "fun" && e.alternatives).slice(0, 5).forEach((e) => {
    const li = document.createElement("li");
    li.textContent = e.alternatives.join(" · ");
    altUl.appendChild(li);
  });
  if (!altUl.children.length) altUl.innerHTML = "<li><small>Noch keine Einträge.</small></li>";
});
