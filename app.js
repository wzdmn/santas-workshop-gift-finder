// Santa's Workshop Gift Finder — recommendation engine + elf debate.
// Pure client-side "AI": weighted scoring over a curated gift database,
// keyword extraction from free text, and personality-driven elf arguments.

// ---------------- State ----------------
const state = {
  name: "",
  relationship: "friend",
  age: "adult",
  interests: new Set(),
  freeText: "",
  budget: 50,
  strictBudget: true,
  occasion: "Christmas",
  results: null,      // scored gifts
  santaPick: null,
  debate: null,       // {practical, sentimental, chaotic}
  saved: loadSaved(), // [{recipient, budget, pick, date}]
};

function loadSaved() {
  try { return JSON.parse(localStorage.getItem("swgf-saved") || "[]"); } catch { return []; }
}
function persistSaved() {
  localStorage.setItem("swgf-saved", JSON.stringify(state.saved));
}

// ---------------- Scoring engine ----------------
function extractInterestsFromText(text) {
  const found = new Set();
  const lower = (text || "").toLowerCase();
  for (const it of INTERESTS) {
    if (it.keywords.some(k => lower.includes(k))) found.add(it.id);
  }
  return found;
}

function scoreGift(gift, profile) {
  let score = 0;
  const reasons = [];
  const allInterests = new Set([...profile.interests, ...extractInterestsFromText(profile.freeText)]);

  // Interest overlap: 30 points per matching interest (cap 60)
  const matched = gift.interests.filter(i => allInterests.has(i));
  if (matched.length) {
    score += Math.min(60, matched.length * 30);
    reasons.push(`Matches ${matched.map(m => INTERESTS.find(i => i.id === m).label.replace(/^[^\s]+\s/, "")).join(" & ")}`);
  }
  // Age fit
  if (gift.ages.includes(profile.age)) { score += 15; reasons.push("Right for their age group"); }
  else { score -= 10; }
  // Relationship fit
  if (gift.rels.includes(profile.relationship)) { score += 10; reasons.push(`Great for a ${RELATIONSHIPS.find(r => r.id === profile.relationship).label.toLowerCase()}`); }
  // Budget fit
  const b = profile.budget;
  if (gift.price <= b) {
    score += 25;
    const headroom = b - gift.price;
    if (headroom >= 10) reasons.push(`$${headroom} under budget — room for wrapping or a card`);
    else reasons.push("Fits the budget");
  } else if (!profile.strictBudget && gift.price <= b * 1.1) {
    score += 8;
    reasons.push(`Just $${gift.price - b} over budget — worth the stretch`);
  }
  // Value bonus: cheaper gifts that still match well score slightly higher
  score += Math.max(0, 5 - Math.floor(gift.price / 25));
  return { gift, score, reasons };
}

function recommend(profile) {
  const b = profile.budget;
  const pool = GIFTS.filter(g => profile.strictBudget ? g.price <= b : g.price <= b * 1.1);
  const scored = pool.map(g => scoreGift(g, profile))
    .filter(s => s.score > 25)
    .sort((a, b) => b.score - a.score || a.gift.price - b.gift.price);
  // Keep the top 6, but ensure at least one gift from each vibe when possible
  const top = scored.slice(0, 6);
  return { scored: top, totalConsidered: pool.length };
}

// ---------------- Elf debate ----------------
const ELF_LINES = {
  practical: [
    "Look at the numbers: {name} costs ${price}, lasts for years, and gets used every single day. That is value, not vibes.",
    "{name} solves a real problem. No dust-collecting, no regifting — it earns its shelf space.",
    "I did the math. {name} is ${price}, under budget, and useful from day one. Santa, this is the sensible pick.",
    "Forget the feelings for a second — {name} is the gift they will actually use on a random Tuesday in March.",
  ],
  sentimental: [
    "{name} is not just a thing, it is a memory waiting to happen. Every time they use it, they will think of {person}.",
    "I can already picture their face. {name} says 'I know you' in a way a gift card never will.",
    "Santa, {name} is the one they will keep on the shelf forever — because of what it means, not what it costs.",
    "Some gifts are used. {name} is treasured. There is a difference, and it matters.",
  ],
  chaotic: [
    "Boring! {name} is the wild card — nobody expects it, everybody remembers it. That is the whole point of Christmas!",
    "Sure, it is a little unhinged. But {name} is the gift they will talk about at every dinner for the next five years.",
    "Practical is forgettable. {name} is a STORY. Santa, pick the story!",
    "I say we go big. {name} — maximum chaos, maximum joy, zero regrets.",
  ],
};
const SANTA_LINES = [
  "Ho ho ho! After hearing my elves, the workshop has spoken — {name} it is. {reason}",
  "The elves argued well, but {name} wins on every count. {reason}",
  "I have checked the list twice: {name} fits the budget, fits the person, and fits the season. {reason}",
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function fill(template, gift, person) {
  return template.replaceAll("{name}", gift.name).replaceAll("{price}", gift.price).replaceAll("{person}", person || "them");
}

function buildDebate(top, person) {
  const byVibe = v => top.find(s => s.gift.vibe === v) || top[0];
  const p = byVibe("practical"), s = byVibe("sentimental"), c = byVibe("chaotic");
  // Ensure the three champions are distinct gifts
  const used = new Set();
  const champ = g => { let x = g; if (used.has(x.gift.id)) { x = top.find(t => !used.has(t.gift.id)) || g; } used.add(x.gift.id); return x; };
  const practical = champ(p), sentimental = champ(s), chaotic = champ(c);
  return {
    practical: { scored: practical, line: fill(pick(ELF_LINES.practical), practical.gift, person) },
    sentimental: { scored: sentimental, line: fill(pick(ELF_LINES.sentimental), sentimental.gift, person) },
    chaotic: { scored: chaotic, line: fill(pick(ELF_LINES.chaotic), chaotic.gift, person) },
  };
}

function santaDecide(top, person) {
  const winner = top[0];
  const reason = winner.reasons[0] ? winner.reasons[0] + "." : "It fits them perfectly.";
  return { scored: winner, line: fill(pick(SANTA_LINES), winner.gift, person).replace("{reason}", reason) };
}

// ---------------- Rendering ----------------
const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

function interestLabel(id) {
  const it = INTERESTS.find(i => i.id === id);
  return it ? it.label : id;
}

function renderInterestChips() {
  const wrap = $("#interestChips");
  wrap.innerHTML = INTERESTS.map(it =>
    `<button type="button" class="chip" data-interest="${it.id}" aria-pressed="false">${it.label}</button>`
  ).join("");
  wrap.addEventListener("click", e => {
    const btn = e.target.closest(".chip"); if (!btn) return;
    const id = btn.dataset.interest;
    if (state.interests.has(id)) { state.interests.delete(id); btn.classList.remove("on"); btn.setAttribute("aria-pressed", "false"); }
    else { state.interests.add(id); btn.classList.add("on"); btn.setAttribute("aria-pressed", "true"); }
    updateBudgetHint();
  });
}

function renderSelects() {
  $("#relationship").innerHTML = RELATIONSHIPS.map(r => `<option value="${r.id}">${r.label}</option>`).join("");
  $("#age").innerHTML = AGE_GROUPS.map(a => `<option value="${a.id}">${a.label}</option>`).join("");
}

function updateBudgetHint() {
  const b = state.budget;
  const count = GIFTS.filter(g => g.price <= b).length;
  $("#budgetHint").textContent = `${count} of ${GIFTS.length} workshop gifts fit a $${b} budget.`;
}

function giftCardHTML(scored, rank) {
  const g = scored.gift;
  const pct = Math.min(99, Math.round((scored.score / 115) * 100));
  const medal = rank === 0 ? "🥇" : rank === 1 ? "🥈" : rank === 2 ? "🥉" : "🎁";
  return `
  <article class="gift-card" data-gift-id="${g.id}">
    <div class="gift-top">
      <span class="gift-emoji">${medal}</span>
      <div>
        <h3>${g.name}</h3>
        <p class="gift-cat">${g.category} · $${g.price}</p>
      </div>
      <span class="match-badge" title="Match score">${pct}% match</span>
    </div>
    <p class="gift-blurb">${g.blurb}</p>
    <ul class="reasons">${scored.reasons.slice(0, 3).map(r => `<li>✓ ${r}</li>`).join("")}</ul>
    <p class="gift-why"><strong>Why it works:</strong> ${g.why}</p>
    <div class="gift-actions">
      <button class="btn small" data-save-gift="${g.id}">💾 Save this gift</button>
      <button class="btn small ghost" data-copy-gift="${g.id}">📋 Copy idea</button>
    </div>
  </article>`;
}

function debateHTML(debate) {
  const elf = (key, emoji, name, color) => {
    const d = debate[key];
    return `<div class="elf-bubble ${color}">
      <div class="elf-head"><span class="elf-emoji">${emoji}</span><strong>${name}</strong><span class="elf-tag">argues for ${d.scored.gift.name}</span></div>
      <p>“${d.line}”</p>
    </div>`;
  };
  return elf("practical", "🧝‍♂️", "Pip — the Practical Elf", "practical")
    + elf("sentimental", "🧝‍♀️", "Holly — the Sentimental Elf", "sentimental")
    + elf("chaotic", "🧝", "Jingle — the Chaotic Elf", "chaotic");
}

function renderResults() {
  const { scored, totalConsidered } = state.results;
  const person = state.name || "them";
  $("#resultsSection").hidden = false;
  $("#resultSummary").innerHTML =
    `<strong>${scored.length} gift ideas</strong> for <strong>${escapeHtml(person)}</strong> (${RELATIONSHIPS.find(r => r.id === state.relationship).label.toLowerCase()}, ${AGE_GROUPS.find(a => a.id === state.age).label}) — budget <strong>$${state.budget}</strong>, picked from ${totalConsidered} in-budget gifts in the workshop.`;
  $("#giftGrid").innerHTML = scored.length
    ? scored.map((s, i) => giftCardHTML(s, i)).join("")
    : `<p class="empty">No gifts fit that budget yet — try raising the budget a little or picking fewer interests.</p>`;
  $("#debateBox").innerHTML = debateHTML(state.debate);
  const santa = state.santaPick;
  $("#santaBox").innerHTML = `
    <div class="santa-head"><span class="santa-emoji">🎅</span><div><strong>Santa's final pick</strong><h3>${santa.scored.gift.name} — $${santa.scored.gift.price}</h3></div></div>
    <p>“${santa.line}”</p>`;
  $("#resultsSection").scrollIntoView({ behavior: "smooth" });
  renderSavedList();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------------- Saved list ----------------
function renderSavedList() {
  const box = $("#savedList");
  if (!state.saved.length) {
    box.innerHTML = `<p class="muted">Nothing saved yet — save a gift from the results above and it will live here, ready to copy into a shopping list.</p>`;
    return;
  }
  box.innerHTML = state.saved.map((s, i) => `
    <div class="saved-row">
      <span>🎁 <strong>${escapeHtml(s.giftName)}</strong> — $${s.price} for ${escapeHtml(s.recipient)}</span>
      <button class="btn small ghost" data-remove-saved="${i}">Remove</button>
    </div>`).join("")
    + `<button class="btn small" id="copySavedBtn">📋 Copy whole gift list</button>`;
  $("#copySavedBtn").addEventListener("click", () => {
    const text = "🎄 My Santa's Workshop gift list\n" + state.saved.map(s => `• ${s.giftName} — $${s.price} for ${s.recipient}`).join("\n")
      + `\nTotal: $${state.saved.reduce((t, s) => t + s.price, 0)}`;
    copyText(text, "Gift list copied to clipboard!");
  });
}

// ---------------- Actions ----------------
function copyText(text, msg) {
  const done = () => showToast(msg || "Copied!");
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); } catch { showToast("Copy failed — select the text manually."); }
  ta.remove();
}
let toastTimer;
function showToast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

function runFinder() {
  state.name = $("#recipientName").value.trim();
  state.relationship = $("#relationship").value;
  state.age = $("#age").value;
  state.freeText = $("#freeText").value.trim();
  state.budget = parseInt($("#budget").value, 10);
  state.strictBudget = $("#strictBudget").checked;
  state.occasion = $("#occasion").value;
  if (!state.interests.size && !state.freeText) {
    showToast("Pick at least one interest — or describe them in a few words.");
    $("#interestChips").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const profile = { name: state.name, relationship: state.relationship, age: state.age, interests: state.interests, freeText: state.freeText, budget: state.budget, strictBudget: state.strictBudget };
  state.results = recommend(profile);
  state.debate = buildDebate(state.results.scored, state.name);
  state.santaPick = santaDecide(state.results.scored, state.name);
  renderResults();
}

// ---------------- Snow ----------------
function startSnow() {
  const canvas = $("#snow");
  const ctx = canvas.getContext("2d");
  let flakes = [];
  function resize() {
    canvas.width = innerWidth; canvas.height = innerHeight;
    flakes = Array.from({ length: Math.min(140, innerWidth / 9) }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2.6, s: 0.4 + Math.random() * 1.1, drift: Math.random() * 0.6 - 0.3,
    }));
  }
  resize(); addEventListener("resize", resize);
  (function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const f of flakes) {
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      f.y += f.s; f.x += f.drift + Math.sin(f.y / 60) * 0.3;
      if (f.y > canvas.height) { f.y = -4; f.x = Math.random() * canvas.width; }
      if (f.x > canvas.width) f.x = 0; if (f.x < 0) f.x = canvas.width;
    }
    requestAnimationFrame(tick);
  })();
}

// ---------------- Init ----------------
document.addEventListener("DOMContentLoaded", () => {
  renderInterestChips();
  renderSelects();
  renderSavedList();
  updateBudgetHint();
  startSnow();

  const budgetInput = $("#budget");
  const budgetOut = $("#budgetValue");
  budgetInput.addEventListener("input", () => {
    state.budget = parseInt(budgetInput.value, 10);
    budgetOut.textContent = "$" + state.budget;
    updateBudgetHint();
  });
  state.budget = parseInt(budgetInput.value, 10);
  budgetOut.textContent = "$" + state.budget;

  $("#finderForm").addEventListener("submit", e => { e.preventDefault(); runFinder(); });
  $("#askAgainBtn").addEventListener("click", () => {
    if (!state.results?.scored.length) return;
    state.debate = buildDebate(state.results.scored, state.name);
    state.santaPick = santaDecide(state.results.scored, state.name);
    renderResults();
    showToast("The elves argued again — Santa has reconsidered!");
  });
  $("#trySampleBtn").addEventListener("click", () => {
    $("#recipientName").value = "Maya";
    $("#relationship").value = "sibling";
    $("#age").value = "teen";
    $("#freeText").value = "loves music, drawing and photography, always losing her phone charger";
    state.interests = new Set(["music", "art", "photography"]);
    $$(".chip").forEach(c => {
      const on = state.interests.has(c.dataset.interest);
      c.classList.toggle("on", on); c.setAttribute("aria-pressed", String(on));
    });
    budgetInput.value = 50; state.budget = 50; budgetOut.textContent = "$50";
    updateBudgetHint();
    runFinder();
  });
  $("#snowToggle").addEventListener("click", () => {
    const c = $("#snow"); c.style.display = c.style.display === "none" ? "" : "none";
    $("#snowToggle").textContent = c.style.display === "none" ? "❄️ Snow: off" : "❄️ Snow: on";
  });

  document.addEventListener("click", e => {
    const saveBtn = e.target.closest("[data-save-gift]");
    if (saveBtn) {
      const g = GIFTS.find(x => x.id === +saveBtn.dataset.saveGift);
      state.saved.push({ giftName: g.name, price: g.price, recipient: state.name || "someone special", date: new Date().toISOString().slice(0, 10) });
      persistSaved(); renderSavedList();
      showToast(`Saved “${g.name}” to your gift list!`);
      return;
    }
    const copyBtn = e.target.closest("[data-copy-gift]");
    if (copyBtn) {
      const g = GIFTS.find(x => x.id === +copyBtn.dataset.copyGift);
      copyText(`🎁 Gift idea: ${g.name} — $${g.price}\n${g.blurb}\nWhy: ${g.why}`, "Gift idea copied!");
      return;
    }
    const rmBtn = e.target.closest("[data-remove-saved]");
    if (rmBtn) {
      state.saved.splice(+rmBtn.dataset.removeSaved, 1);
      persistSaved(); renderSavedList();
      return;
    }
  });
});
