const MODULES = [
  { id: "m00", name: "00 — What is an FDE?", xp: 100, badge: "🎯 Customer Ambassador" },
  { id: "m01", name: "01 — Find the Work Worth Automating", xp: 150, badge: "🔍 Glue Hunter" },
  { id: "m02", name: "02 — Where Agents Belong", xp: 150, badge: "🛡️ Gatekeeper" },
  { id: "m03", name: "03 — Open vs. Closed Source", xp: 150, badge: "⚖️ Architect" },
  { id: "m04", name: "04 — Muse, GrokBot, Dots", xp: 150, badge: "🧭 Agent Scout" },
  { id: "m05", name: "05 — Putting It Into Practice", xp: 200, badge: "🚀 Pilot Commander" },
  { id: "m06", name: "06 — Business Cases", xp: 250, badge: "🏆 Case Solver" },
  { id: "m09", name: "09 — Market Research: Becoming an FDE", xp: 150, badge: "🧭 Market Navigator" },
  { id: "m10", name: "10 — The Evals Discipline", xp: 150, badge: "📈 Eval Engineer" },
  { id: "m11", name: "11 — The Enterprise Tier", xp: 200, badge: "🏛️ Enterprise Architect" },
];

const CHALLENGES = [
  { id: "c01", name: "Challenge 1 — Improve Supply-Chain Classifier", xp: 150, badge: "⚙️ Pipeline Tinkerer" },
  { id: "c02", name: "Challenge 2 — Rejection Path in Triage Agent", xp: 150, badge: "🚦 Safety Engineer" },
  { id: "c03", name: "Challenge 3 — Agent Comparison Report", xp: 100, badge: "📋 Advisor" },
  { id: "c04", name: "Challenge 4 — Pilot Dashboard", xp: 100, badge: "📊 Dashboard Builder" },
  { id: "c05", name: "Challenge 5 — Mine the Quote Process", xp: 150, badge: "🕵️ Process Miner" },
  { id: "c06", name: "Challenge 6 — Write Your Own Skill File", xp: 100, badge: "📜 Skill Author" },
  { id: "c07", name: "Challenge 7 — Beat the Eval Baseline", xp: 150, badge: "📈 Eval Engineer" },
  { id: "c08", name: "Challenge 8 — Permission-Scoped Triage", xp: 150, badge: "🔐 Access Engineer" },
  { id: "c09", name: "Challenge 9 — PII Redaction Proxy", xp: 150, badge: "🕶️ Privacy Engineer" },
  { id: "c10", name: "Challenge 10 — Durable Approval Gate", xp: 150, badge: "⏳ Workflow Engineer" },
  { id: "c11", name: "Challenge 11 — Chaos & Failover Harness", xp: 100, badge: "🌪️ Resilience Engineer" },
  { id: "c12", name: "Challenge 12 — Cost & ROI Attribution", xp: 100, badge: "💰 FinOps Analyst" },
  { id: "c13", name: "Challenge 13 — Discovery → SOW Brief", xp: 100, badge: "📄 Engagement Lead" },
];

const LEVELS = [
  { xp: 0, title: "Observer" },
  { xp: 100, title: "Customer Translator" },
  { xp: 400, title: "Automation Spotter" },
  { xp: 750, title: "Agent Designer" },
  { xp: 1000, title: "Pilot Lead" },
  { xp: 1250, title: "FDE Graduate" },
  { xp: 2300, title: "Enterprise Architect" },
  { xp: 3300, title: "FDE Master" },
];

function loadState() {
  try {
    const raw = localStorage.getItem("fde-progress");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveState(state) {
  localStorage.setItem("fde-progress", JSON.stringify(state));
}

function renderList(container, items, state) {
  container.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = state[item.id] || false;
    checkbox.addEventListener("change", () => {
      state[item.id] = checkbox.checked;
      saveState(state);
      updateSummary();
    });

    const label = document.createElement("label");
    label.textContent = item.name;
    label.style.flex = "1";

    const xp = document.createElement("span");
    xp.className = "xp";
    xp.textContent = `+${item.xp} XP`;

    li.appendChild(checkbox);
    li.appendChild(label);
    li.appendChild(xp);
    container.appendChild(li);
  });
}

function currentLevel(xp) {
  let level = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.xp) level = l;
    else break;
  }
  return level;
}

function nextLevel(xp) {
  for (const l of LEVELS) {
    if (xp < l.xp) return l;
  }
  return null;
}

function updateSummary() {
  const state = loadState();
  const allItems = [...MODULES, ...CHALLENGES];
  let xp = 0;
  const earnedBadges = [];
  allItems.forEach((item) => {
    if (state[item.id]) {
      xp += item.xp;
      earnedBadges.push(item.badge);
    }
  });

  const level = currentLevel(xp);
  const next = nextLevel(xp);

  document.getElementById("level").textContent = level.title;
  document.getElementById("xp").textContent = xp;
  document.getElementById("xp-current").textContent = xp;

  if (next) {
    document.getElementById("xp-next").textContent = next.xp;
    const percent = ((xp - level.xp) / (next.xp - level.xp)) * 100;
    document.getElementById("progress-fill").style.width = `${Math.min(percent, 100)}%`;
  } else {
    document.getElementById("xp-next").textContent = xp;
    document.getElementById("progress-fill").style.width = "100%";
  }

  const badges = document.getElementById("badges");
  badges.innerHTML = "";
  earnedBadges.forEach((badge) => {
    const span = document.createElement("span");
    span.className = "badge";
    span.textContent = badge;
    badges.appendChild(span);
  });
}

const state = loadState();
renderList(document.getElementById("module-list"), MODULES, state);
renderList(document.getElementById("challenge-list"), CHALLENGES, state);
updateSummary();

document.getElementById("reset").addEventListener("click", () => {
  if (confirm("Reset all progress?")) {
    localStorage.removeItem("fde-progress");
    location.reload();
  }
});
