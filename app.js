const stage = document.getElementById("stage");
const emptyState = document.getElementById("emptyState");
const countLabel = document.getElementById("countLabel");
const pickButton = document.getElementById("pickButton");
const resetButton = document.getElementById("resetButton");
const soundButton = document.getElementById("soundButton");

const colors = ["#ff4d3d", "#2f7df6", "#31c56d", "#ffad2f", "#6d62e8", "#ff4b87", "#26bebd"];
const holdMs = 340;
const participants = [];
const pendingHolds = new Map();
let selectedId = null;
let soundOn = true;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getStagePoint(event) {
  const bounds = stage.getBoundingClientRect();
  return {
    x: clamp(event.clientX - bounds.left, 54, bounds.width - 54),
    y: clamp(event.clientY - bounds.top, 108, bounds.height - 112),
  };
}

function updateUi() {
  countLabel.textContent = participants.length;
  pickButton.disabled = participants.length < 2;
  emptyState.classList.toggle("is-hidden", participants.length > 0);
}

function tone(frequency, duration = 80, type = "sine") {
  if (!soundOn || !window.AudioContext && !window.webkitAudioContext) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  const context = new Audio();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration / 1000);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + duration / 1000 + 0.02);
}

function createParticipant(x, y) {
  clearSelection();

  const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
  const number = participants.length + 1;
  const color = colors[(number - 1) % colors.length];
  const el = document.createElement("div");
  el.className = "participant";
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.setProperty("--bubble", color);
  el.textContent = number;
  el.dataset.id = id;

  stage.appendChild(el);
  participants.push({ id, el, x, y, number });
  requestAnimationFrame(() => el.classList.add("is-visible"));
  updateUi();
  tone(440 + number * 34, 70, "triangle");
}

function clearSelection() {
  selectedId = null;
  participants.forEach(({ el }) => {
    el.classList.remove("is-winner", "is-faded");
  });
}

function clearPending(pointerId) {
  const pending = pendingHolds.get(pointerId);
  if (!pending) return;
  clearTimeout(pending.timer);
  pending.ring.remove();
  pendingHolds.delete(pointerId);
}

function startHold(event) {
  if (event.target.closest("button")) return;
  event.preventDefault();

  const point = getStagePoint(event);
  const ring = document.createElement("div");
  ring.className = "hold-ring";
  ring.style.left = `${point.x}px`;
  ring.style.top = `${point.y}px`;
  stage.appendChild(ring);

  const timer = setTimeout(() => {
    ring.remove();
    pendingHolds.delete(event.pointerId);
    pending.created = true;
    createParticipant(point.x, point.y);
  }, holdMs);

  pendingHolds.set(event.pointerId, { ring, timer, point, created: false });
}

function moveHold(event) {
  const pending = pendingHolds.get(event.pointerId);
  if (!pending) return;

  const point = getStagePoint(event);
  pending.point = point;
  pending.ring.style.left = `${point.x}px`;
  pending.ring.style.top = `${point.y}px`;
}

function pickOne() {
  if (participants.length < 2) return;

  clearSelection();
  pickButton.disabled = true;
  tone(220, 90, "square");

  let ticks = 0;
  const maxTicks = 16 + Math.floor(Math.random() * 8);
  const timer = setInterval(() => {
    const active = participants[ticks % participants.length];
    participants.forEach(({ el }) => el.classList.toggle("is-faded", el !== active.el));
    active.el.classList.add("is-winner");
    participants
      .filter((participant) => participant.el !== active.el)
      .forEach(({ el }) => el.classList.remove("is-winner"));
    tone(330 + ticks * 12, 38, "triangle");
    ticks += 1;

    if (ticks > maxTicks) {
      clearInterval(timer);
      const winner = participants[Math.floor(Math.random() * participants.length)];
      selectedId = winner.id;
      participants.forEach(({ el, id }) => {
        el.classList.toggle("is-winner", id === selectedId);
        el.classList.toggle("is-faded", id !== selectedId);
      });
      burst(winner.x, winner.y);
      pickButton.disabled = false;
      tone(720, 150, "sine");
    }
  }, 92);
}

function burst(x, y) {
  for (let i = 0; i < 24; i += 1) {
    const piece = document.createElement("span");
    const angle = (Math.PI * 2 * i) / 24;
    const distance = 88 + Math.random() * 56;
    piece.className = "confetti";
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
    piece.style.setProperty("--piece", colors[i % colors.length]);
    piece.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    piece.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    piece.style.setProperty("--spin", `${Math.round(Math.random() * 420 - 210)}deg`);
    stage.appendChild(piece);
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
  }
}

function reset() {
  pendingHolds.forEach(({ timer, ring }) => {
    clearTimeout(timer);
    ring.remove();
  });
  pendingHolds.clear();
  participants.splice(0).forEach(({ el }) => el.remove());
  selectedId = null;
  updateUi();
}

stage.addEventListener("pointerdown", startHold);
stage.addEventListener("pointermove", moveHold);
stage.addEventListener("pointerup", (event) => {
  const pending = pendingHolds.get(event.pointerId);
  if (pending && !pending.created) {
    const point = pending.point;
    clearPending(event.pointerId);
    createParticipant(point.x, point.y);
    return;
  }
  clearPending(event.pointerId);
});
stage.addEventListener("pointercancel", (event) => clearPending(event.pointerId));
stage.addEventListener("contextmenu", (event) => event.preventDefault());

pickButton.addEventListener("click", pickOne);
resetButton.addEventListener("click", reset);
soundButton.addEventListener("click", () => {
  soundOn = !soundOn;
  soundButton.style.opacity = soundOn ? "1" : "0.45";
});

updateUi();
