"use strict";

const game = window.Pazhanguli;
const $ = (id) => document.getElementById(id);
const names = ["Player one", "Player two"];
let state = game.initial();
let busy = false;
let generation = 0;
const history = [];
const entries = [];
const buttons = new Map();
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// The ring runs right across the bottom and left across the top.
for (const pit of [13, 12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5, 6]) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `pit ${pit >= 7 ? "top-pit" : "bottom-pit"}`;
  button.innerHTML = '<span class="seeds" aria-hidden="true"></span><span class="pit-count" aria-hidden="true"></span>';
  button.addEventListener("click", () => play(pit));
  $("pit-grid").append(button);
  buttons.set(pit, button);
}

function drawSeeds(container, count, salt) {
  container.replaceChildren();
  for (let i = 0; i < Math.min(count, 18); i++) {
    const seed = document.createElement("span");
    seed.className = "seed";
    const angle = i * 2.399 + salt;
    const radius = i === 0 ? 0 : 9 + 23 * Math.sqrt(i / Math.min(count, 18));
    seed.style.left = `${40 + Math.cos(angle) * radius}%`;
    seed.style.top = `${36 + Math.sin(angle) * radius}%`;
    seed.style.transform = `rotate(${i * 67 + salt * 30}deg)`;
    container.append(seed);
  }
}

function render(snapshot = state, event = null) {
  for (const [pit, button] of buttons) {
    const count = snapshot.pits[pit];
    const available = !busy && game.playable(state, pit);
    button.disabled = !available;
    button.classList.toggle("playable", available);
    button.classList.toggle("empty", count === 0);
    button.classList.toggle("highlight", event?.pit === pit && event.type !== "capture");
    button.classList.toggle("captured", event?.pit === pit && event.type === "capture" && event.amount > 0);
    const number = pit < 7 ? pit + 1 : 14 - pit;
    button.setAttribute("aria-label", `${names[game.owner(pit)]}, pit ${number}, ${count} ${count === 1 ? "seed" : "seeds"}${available ? ", choose to sow" : ""}`);
    button.querySelector(".pit-count").textContent = count;
    drawSeeds(button.querySelector(".seeds"), count, pit);
  }
  for (let player = 0; player < 2; player++) {
    $(`score-${player}`).textContent = snapshot.scores[player];
    $(`player-${player}`).classList.toggle("active", !state.finished && state.player === player);
    $(`player-status-${player}`).textContent = state.finished ? "Game complete" : state.player === player ? busy ? "Sowing..." : "Your turn" : "Waiting";
    drawSeeds($(`store-${player}`), snapshot.scores[player], player);
  }
  const remaining = snapshot.pits.reduce((sum, n) => sum + n, 0);
  $("remaining").textContent = `${remaining} ${remaining === 1 ? "seed" : "seeds"} on the board`;
  $("undo").disabled = busy || history.length === 0;
  if (!busy) {
    if (state.finished) {
      const [one, two] = state.scores;
      $("turn-message").textContent = one === two ? `A draw! ${one} seeds each.` : `${names[one > two ? 0 : 1]} wins!`;
      $("board-hint").textContent = `${one} to ${two} seeds collected. ${remaining === 1 ? "Round over — the last seed remains uncounted." : "Round over — the board is empty."} Play again?`;
    } else {
      $("turn-message").textContent = `${names[state.player]}'s turn`;
      $("board-hint").textContent = `Choose a highlighted pit on the ${state.player === 0 ? "bottom" : "top"} row to start sowing.`;
    }
  }
}

function renderLog() {
  $("move-log").replaceChildren();
  if (!entries.length) {
    const empty = document.createElement("li");
    empty.className = "empty-log";
    empty.textContent = "A fresh board. A new story. Your first move is waiting.";
    $("move-log").append(empty);
  }
  entries.slice().reverse().forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    $("move-log").append(item);
  });
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function play(pit) {
  if (busy || !game.playable(state, pit)) return;
  let result;
  try {
    result = game.move(state, pit);
  } catch (error) {
    console.error("Unable to complete Pazhanguli turn:", error);
    $("turn-message").textContent = "This move cannot finish";
    $("board-hint").textContent = error.message;
    return;
  }
  const token = ++generation;
  const previous = game.copy(state);
  busy = true;
  render();
  $("turn-message").textContent = `${names[state.player]} is sowing...`;
  for (const event of result.events) {
    if (token !== generation) return;
    render(event.state, event);
    const number = event.pit < 7 ? event.pit + 1 : 14 - event.pit;
    $("board-hint").textContent = event.type === "scoop"
      ? `Scooping ${event.amount} seeds from ${game.owner(event.pit) === 0 ? "bottom" : "top"} pit ${number}.`
      : event.type === "sow"
        ? `Dropping one seed. ${event.amount} left in hand.`
        : event.amount > 0 ? `An empty next pit! Collecting ${event.amount} seeds from the pit beyond it.` : "The next pit is empty, and the pit beyond is empty too. No seeds captured.";
    if (!reducedMotion.matches) {
      const delay = $("seed-delay").valueAsNumber;
      await pause(event.type === "sow" ? delay : Math.max(delay, 480));
    }
  }
  if (token !== generation) return;
  state = result.state;
  history.push(previous);
  busy = false;
  const number = pit < 7 ? pit + 1 : 14 - pit;
  entries.push(`${entries.length + 1}. ${names[result.player]} · Pit ${number} · ${result.captured ? `+${result.captured} seeds` : "No capture"}${result.skipped ? ` · ${names[1 - result.player]}'s side is empty; turn skipped.` : ""}`);
  renderLog();
  render();
  if (!state.finished) {
    $("turn-message").textContent = `${result.captured ? `${result.captured} seeds collected! ` : "No seeds captured. "}${names[state.player]}'s turn`;
  }
  const firstPlayable = [...buttons].find(([index]) => game.playable(state, index));
  if (firstPlayable) firstPlayable[1].focus({ preventScroll: true });
  else $("new-game").focus({ preventScroll: true });
}

$("undo").addEventListener("click", () => {
  if (busy || !history.length) return;
  state = history.pop();
  entries.pop();
  renderLog();
  render();
});
$("new-game").addEventListener("click", () => $("reset-dialog").showModal());
$("reset-cancel").addEventListener("click", () => $("reset-dialog").close());
$("reset-confirm").addEventListener("click", () => {
  generation++;
  busy = false;
  state = game.initial();
  history.length = 0;
  entries.length = 0;
  $("reset-dialog").close();
  renderLog();
  render();
});
$("rules-open").addEventListener("click", () => $("rules-dialog").showModal());
$("seed-delay").addEventListener("input", () => {
  $("delay-value").value = `${($("seed-delay").valueAsNumber / 1000).toFixed(1)} s`;
});
for (const id of ["rules-close", "rules-play"]) {
  $(id).addEventListener("click", () => $("rules-dialog").close());
}
render();
