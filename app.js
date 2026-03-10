const STORAGE_KEY = "bjj-brackets-v1";

const state = {
  divisionName: "",
  athletes: [],
  slots: [],
  picks: {}
};

const el = {
  divisionName: document.getElementById("divisionName"),
  athletesInput: document.getElementById("athletesInput"),
  buildBtn: document.getElementById("buildBtn"),
  shuffleBtn: document.getElementById("shuffleBtn"),
  resetBtn: document.getElementById("resetBtn"),
  boardTitle: document.getElementById("boardTitle"),
  championBadge: document.getElementById("championBadge"),
  bracket: document.getElementById("bracket")
};

function parseAthletes(inputText) {
  return inputText
    .split("\n")
    .map((name) => name.trim())
    .filter(Boolean);
}

function nextPowerOfTwo(n) {
  let size = 1;
  while (size < n) size *= 2;
  return size;
}

function roundCount(slotCount) {
  return Math.log2(slotCount);
}

function keyFor(roundIndex, matchIndex) {
  return `${roundIndex}-${matchIndex}`;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function buildSlots(athletes) {
  const size = nextPowerOfTwo(Math.max(athletes.length, 2));
  const slots = [...athletes];
  while (slots.length < size) slots.push(null);
  return slots;
}

function getParticipants(roundIndex, matchIndex) {
  if (!state.slots.length) return [null, null];

  if (roundIndex === 0) {
    return [state.slots[matchIndex * 2], state.slots[matchIndex * 2 + 1]];
  }

  const a = getWinner(roundIndex - 1, matchIndex * 2);
  const b = getWinner(roundIndex - 1, matchIndex * 2 + 1);
  return [a, b];
}

function getWinner(roundIndex, matchIndex) {
  const [a, b] = getParticipants(roundIndex, matchIndex);
  if (!a && !b) return null;
  if (a && !b) return a;
  if (!a && b) return b;
  const pick = state.picks[keyFor(roundIndex, matchIndex)];
  if (pick === 0) return a;
  if (pick === 1) return b;
  return null;
}

function clearInvalidPicks() {
  if (!state.slots.length) {
    state.picks = {};
    return;
  }

  const rounds = roundCount(state.slots.length);
  for (let r = 0; r < rounds; r++) {
    const matchTotal = state.slots.length / 2 ** (r + 1);
    for (let m = 0; m < matchTotal; m++) {
      const [a, b] = getParticipants(r, m);
      const k = keyFor(r, m);
      const chosen = state.picks[k];
      if (!a || !b || (chosen !== 0 && chosen !== 1)) {
        delete state.picks[k];
      }
    }
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.divisionName = parsed.divisionName || "";
    state.athletes = Array.isArray(parsed.athletes) ? parsed.athletes : [];
    state.slots = Array.isArray(parsed.slots) ? parsed.slots : [];
    state.picks = parsed.picks && typeof parsed.picks === "object" ? parsed.picks : {};
  } catch (_err) {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function render() {
  const title = state.divisionName || "BJJ Division";
  const hasBracket = state.slots.length > 0;

  el.boardTitle.textContent = hasBracket ? title : "No bracket yet";
  el.bracket.innerHTML = "";

  if (!hasBracket) {
    el.championBadge.hidden = true;
    return;
  }

  clearInvalidPicks();
  const rounds = roundCount(state.slots.length);

  for (let r = 0; r < rounds; r++) {
    const roundEl = document.createElement("section");
    roundEl.className = "round";
    const h = document.createElement("h3");
    h.textContent = `Round ${r + 1}`;
    roundEl.appendChild(h);

    const matchTotal = state.slots.length / 2 ** (r + 1);
    for (let m = 0; m < matchTotal; m++) {
      roundEl.appendChild(renderMatch(r, m));
    }

    el.bracket.appendChild(roundEl);
  }

  const champion = getWinner(rounds - 1, 0);
  if (champion) {
    el.championBadge.hidden = false;
    el.championBadge.textContent = `Champion: ${champion}`;
  } else {
    el.championBadge.hidden = true;
  }
}

function renderMatch(roundIndex, matchIndex) {
  const match = document.createElement("article");
  match.className = "match";

  const [a, b] = getParticipants(roundIndex, matchIndex);
  const winner = getWinner(roundIndex, matchIndex);

  match.appendChild(renderFighter(roundIndex, matchIndex, 0, a, winner));
  match.appendChild(renderFighter(roundIndex, matchIndex, 1, b, winner));

  return match;
}

function renderFighter(roundIndex, matchIndex, slotIndex, name, winner) {
  const row = document.createElement("div");
  row.className = "fighter";
  if (winner && name === winner) row.classList.add("win");

  const label = document.createElement("span");
  label.textContent = name || "Bye";
  if (!name) label.className = "bye";
  row.appendChild(label);

  const [a, b] = getParticipants(roundIndex, matchIndex);
  const canPick = Boolean(a && b && name);
  const key = keyFor(roundIndex, matchIndex);

  if (canPick) {
    if (state.picks[key] === slotIndex) {
      const clear = document.createElement("button");
      clear.className = "clear";
      clear.textContent = "Undo";
      clear.addEventListener("click", () => {
        delete state.picks[key];
        saveState();
        render();
      });
      row.appendChild(clear);
    } else {
      const pick = document.createElement("button");
      pick.className = "pick";
      pick.textContent = "Win";
      pick.addEventListener("click", () => {
        state.picks[key] = slotIndex;
        saveState();
        render();
      });
      row.appendChild(pick);
    }
  }

  return row;
}

function createBracket({ shuffleAthletes = false } = {}) {
  const divisionName = el.divisionName.value.trim();
  const athletes = parseAthletes(el.athletesInput.value);

  if (athletes.length < 2) {
    alert("Add at least 2 athletes.");
    return;
  }

  if (shuffleAthletes) shuffle(athletes);

  state.divisionName = divisionName || "BJJ Division";
  state.athletes = athletes;
  state.slots = buildSlots(athletes);
  state.picks = {};

  saveState();
  render();
}

function resetAll() {
  state.divisionName = "";
  state.athletes = [];
  state.slots = [];
  state.picks = {};
  el.divisionName.value = "";
  el.athletesInput.value = "";
  saveState();
  render();
}

function wireEvents() {
  el.buildBtn.addEventListener("click", () => createBracket());
  el.shuffleBtn.addEventListener("click", () => createBracket({ shuffleAthletes: true }));
  el.resetBtn.addEventListener("click", resetAll);

  el.divisionName.addEventListener("change", () => {
    state.divisionName = el.divisionName.value.trim();
    saveState();
    render();
  });

  el.athletesInput.addEventListener("change", () => {
    state.athletes = parseAthletes(el.athletesInput.value);
    saveState();
  });
}

function hydrateInputs() {
  el.divisionName.value = state.divisionName;
  el.athletesInput.value = state.athletes.join("\n");
}

async function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("sw.js");
    } catch (_err) {
      // Intentionally silent.
    }
  }
}

function init() {
  loadState();
  hydrateInputs();
  wireEvents();
  render();
  registerServiceWorker();
}

init();
