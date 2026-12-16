/*
  Everything on the page except the 3D drawing:
  1. moves the object as you scroll   2. titles, colours and navigation
  3. lattice cursor, words, skills    4. the message-size comparison
  5. the data-cleaning and password demonstrations
  6. pictures and copying (the résumé button is in resume.js)
*/

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

// The sculpture needs WebGL. Without it, the page still works.
// It is made just after the page first appears, so the text never waits for it.
let object = { setPose() {}, turnOver() {}, highlight() {}, kick() {} };
function startSculpture() {
  try {
    object = createSignature($("#signature"));
    move();
  } catch (error) {
    console.warn("3D object not available:", error.message);
    $("#signature").hidden = true;
  }
}
requestAnimationFrame(() => setTimeout(startSculpture, 60));

// ---------- 1. Moving the object ----------

const REST = { x: 0, y: 0, size: 0.6, turn: 0.5, tilt: 0.05, lattice: 0, show: 0 };
const small = window.matchMedia("(max-width: 860px)");
let stops = [];

// Find every element with a pose, and the scroll range where it is mid-screen
function measure() {
  const key = small.matches ? "small" : "pose";
  const screen = window.innerHeight;
  const end = document.documentElement.scrollHeight - screen;
  const limit = (v) => Math.min(end, Math.max(0, v));

  stops = $$(`[data-${key}]`).flatMap((element) => {
    const pose = { ...REST, ...JSON.parse(element.dataset[key]) };
    if (!small.matches) pose.size *= Math.min(1, window.innerWidth / screen / 1.6); // squarer windows
    if (element.classList.contains("pin")) {           // stays on screen while the page scrolls past
      const top = element.parentElement.getBoundingClientRect().top + window.scrollY;
      return { from: limit(top), to: limit(top + screen * 0.7), pose };
    }
    const box = element.getBoundingClientRect();
    const top = box.top + window.scrollY, bottom = top + box.height;
    if (element.id === "top") {
      if (!small.matches) return { from: 0, to: screen * 0.25, pose };
      const gone = screen * 0.6;                        // on phones it leaves upwards with the name
      return [{ from: 0, to: 0, pose }, { from: gone, to: gone, pose: { ...pose, y: -0.95 } }];
    }
    if (element.classList.contains("front") || element.closest(".front")) {
      // Text: arrive before it is read, and wait until it has nearly gone
      const [arrive, leave] = small.matches ? [0.3, 0.3] : [0.6, 0.25];
      return { from: limit(top - screen * arrive), to: limit(bottom - screen * leave), pose };
    }
    const middle = limit((top + bottom) / 2 - screen / 2);
    return { from: middle, to: middle, pose };
  }).sort((a, b) => a.from - b.from);
  move();
}

function move() {
  if (!stops.length) return;
  const y = window.scrollY;
  let i = 0;
  while (i < stops.length - 1 && stops[i + 1].from <= y) i++;
  const before = stops[i], after = stops[i + 1];
  if (!after || y <= before.to) return object.setPose(before.pose);

  let t = (y - before.to) / Math.max(1, after.from - before.to);
  t = t * t * (3 - 2 * t);                              // start and stop gently
  const pose = {};
  for (const key in REST) pose[key] = before.pose[key] + (after.pose[key] - before.pose[key]) * t;
  object.setPose(pose);
}

// ---------- 2. Titles, colours and navigation ----------

const sections = $$("main > [id]");
const links = $$("#links a");
let lastY = window.scrollY;

function onScroll() {
  const middle = window.innerHeight / 2;
  object.kick(Math.min(0.06, Math.abs(window.scrollY - lastY) / 5000));
  lastY = window.scrollY;
  move();

  const here = sections.filter((s) => s.getBoundingClientRect().top <= middle).pop();
  document.body.dataset.theme = (here && here.dataset.theme) || "black";
  links.forEach((a) => {
    if (here && a.hash === `#${here.id}`) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", measure);
new ResizeObserver(measure).observe(document.body);
measure();
onScroll();

const arrivals = new IntersectionObserver((list) => {
  list.forEach((entry) => entry.target.classList.toggle("in", entry.isIntersecting));
}, { threshold: 0.35 });
$$(".title").forEach((title) => arrivals.observe(title));

// The phone menu
const menu = $("#menu");
function openMenu(open) {
  menu.parentElement.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "Close" : "Menu";
}
menu.addEventListener("click", () => openMenu(menu.getAttribute("aria-expanded") !== "true"));
links.forEach((a) => a.addEventListener("click", () => openMenu(false)));
window.addEventListener("keydown", (e) => { if (e.key === "Escape") openMenu(false); });

// ---------- 3. Lattice cursor, and words and skills that light up the metal ----------

// The screen is covered by an invisible lattice, like the one inside the sculpture.
// Points near the cursor wake up, lean towards it and join together, then fade as a trail.
// They outline anything you can click, and a click sends a wave through them.
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (window.matchMedia("(hover: hover)").matches && !calm) {
  const sheet = $("#lattice"), pen = sheet.getContext("2d");
  const GAP = 30, REACH = 92, WAVE = 260;
  const COLOURS = { black: ["#e9e7f1", "#9b74ff"], deep: ["#e9e7f1", "#9b74ff"], violet: ["#ffffff", "#d9ccff"], silver: ["#4418c4", "#100c1c"] };
  let points = [], across = 0, target = null, awake = false, waves = [];
  const mouse = { x: -999, y: -999 };

  function build() {
    const scale = Math.min(window.devicePixelRatio, 2), w = window.innerWidth, h = window.innerHeight;
    sheet.width = w * scale; sheet.height = h * scale;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    across = Math.ceil(w / GAP) + 2;
    const rows = Math.ceil(h / (GAP * 0.87)) + 2;
    // Every other row is shifted by half a step, which makes triangles
    points = Array.from({ length: across * rows }, (_, n) => {
      const row = Math.floor(n / across);
      return { hx: ((n % across) - 0.5 + (row % 2) / 2) * GAP, hy: (row - 0.5) * GAP * 0.87, x: 0, y: 0, glow: 0, row };
    });
  }

  function paint() {
    const w = window.innerWidth, h = window.innerHeight, now = performance.now();
    const box = target && target.isConnected ? target.getBoundingClientRect() : null;
    const [line, dot] = COLOURS[document.body.dataset.theme] || COLOURS.black;
    waves = waves.filter((wave) => now - wave.start < 650);
    pen.clearRect(0, 0, w, h);
    let lively = waves.length > 0;

    for (const p of points) {
      const dx = mouse.x - p.hx, dy = mouse.y - p.hy, far = Math.hypot(dx, dy);
      let wanted = Math.max(0, 1 - far / REACH);
      if (box) {
        // Distance to the edge of the button: light the points just outside it, not over its words
        const ox = Math.max(box.left - p.hx, p.hx - box.right), oy = Math.max(box.top - p.hy, p.hy - box.bottom);
        const out = Math.hypot(Math.max(ox, 0), Math.max(oy, 0));
        wanted = out > 0 ? Math.max(wanted * 0.6, 1 - out / 34) : 0;
      }
      for (const wave of waves) {
        const age = (now - wave.start) / 650, edge = Math.abs(Math.hypot(wave.x - p.hx, wave.y - p.hy) - age * WAVE);
        wanted = Math.max(wanted, (1 - edge / 34) * (1 - age) * 1.2);
      }
      p.glow += (wanted - p.glow) * (wanted > p.glow ? 0.35 : 0.07);      // quick to wake, slow to fade
      if (p.glow < 0.01) p.glow = 0; else lively = true;
      const pull = box ? 0 : 0.2 * p.glow * Math.max(0, 1 - far / REACH);
      p.x = p.hx + dx * pull; p.y = p.hy + dy * pull;
    }

    pen.strokeStyle = line;
    pen.lineWidth = 1;
    points.forEach((p, n) => {
      if (!p.glow) return;
      const down = n + across + (p.row % 2 ? 0 : -1);                      // the two neighbours below
      for (const q of [n % across < across - 1 && points[n + 1], points[down], points[down + 1]]) {
        if (!q || !q.glow || Math.abs(q.hx - p.hx) > GAP * 1.1) continue;
        pen.globalAlpha = Math.min(0.75, p.glow * q.glow * 1.1);
        pen.beginPath(); pen.moveTo(p.x, p.y); pen.lineTo(q.x, q.y); pen.stroke();
      }
    });
    pen.fillStyle = dot;
    for (const p of points) {
      if (!p.glow) continue;
      pen.globalAlpha = Math.min(1, p.glow * 1.3);
      pen.beginPath(); pen.arc(p.x, p.y, 1 + p.glow * 2, 0, 7); pen.fill();
    }

    awake = lively;                                                       // rest when nothing is lit
    if (awake) requestAnimationFrame(paint);
  }
  const wake = () => { if (!awake) { awake = true; requestAnimationFrame(paint); } };
  const aim = (element) => { target = element && element.closest ? element.closest("a, button") : null; };

  build();
  window.addEventListener("resize", build);
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    aim(e.target);
    wake();
  }, { passive: true });
  window.addEventListener("scroll", () => { aim(document.elementFromPoint(mouse.x, mouse.y)); wake(); }, { passive: true });
  window.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch") { waves.push({ x: e.clientX, y: e.clientY, start: performance.now() }); wake(); } });
  document.documentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; target = null; wake(); });
}

$$("[data-band]").forEach((element) => {
  const on = () => object.highlight(Number(element.dataset.band));
  const off = () => object.highlight(-1);
  element.addEventListener("pointerenter", on);
  element.addEventListener("pointerleave", off);
  element.addEventListener("focus", on);
  element.addEventListener("blur", off);
});

// At the top and the end, a click turns the sculpture from one initial to the other
$$("#top, #contact").forEach((part) => part.addEventListener("click", (e) => { if (!e.target.closest("a, button")) object.turnOver(); }));

// ---------- 4. Message sizes ----------

// Bytes, from the published standards
const PARTS = {
  x25519:    { name: "X25519 key exchange",     bytes: 32 + 32,     colour: "#f4f2fb" },
  kyber:     { name: "ML-KEM-768 key exchange", bytes: 1184 + 1088, colour: "#7b45ff" },
  ed25519:   { name: "Ed25519 signature",       bytes: 64,          colour: "#9d97b3" },
  dilithium: { name: "ML-DSA-65 signature",     bytes: 3309,        colour: "#c7adff" },
};
const MODES = {
  classical: ["x25519", "ed25519"],
  hybrid:    ["x25519", "kyber", "ed25519"],
  quantum:   ["kyber", "dilithium"],
};

function showSizes(mode) {
  const parts = MODES[mode].map((id) => PARTS[id]);
  const number = (n) => n.toLocaleString("en");
  $("#total").textContent = number(parts.reduce((sum, part) => sum + part.bytes, 0));
  $("#parts").innerHTML = parts.map((p) => `<li style="--c:${p.colour}">${p.name}: ${number(p.bytes)} bytes</li>`).join("");

  let n = 0;
  $("#blocks").innerHTML = parts.map((p) =>
    Array.from({ length: Math.round(p.bytes / 32) }, () =>
      `<i style="--c:${p.colour};animation-delay:${n++ * 6}ms"></i>`).join("")).join("");
  $$("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode));
}
$$("[data-mode]").forEach((b) => b.addEventListener("click", () => showSizes(b.dataset.mode)));
showSizes("hybrid");

// ---------- 5. Demonstrations ----------

// Cleaning data. Every row is invented. Each row: before, after, and what happened to it.
const ROWS = [
  { before: ["  asha RAO", "Asha.Rao@Example.com", "3/1/26"], after: ["Asha Rao", "asha.rao@example.com", "2026-01-03"], result: "Cleaned" },
  { before: ["Dev Mehta", "dev@example", "2026-01-09"], after: ["Dev Mehta", "dev@example", "2026-01-09"], result: "Invalid email", out: true },
  { before: ["ASHA rao", "asha.rao@example.com ", "03-01-2026"], after: ["Asha Rao", "asha.rao@example.com", "2026-01-03"], result: "Duplicate", out: true },
  { before: ["meera  iyer", "MEERA@example.com", "12 Jan 26"], after: ["Meera Iyer", "meera@example.com", "2026-01-12"], result: "Cleaned" },
];
function showRows(clean) {
  $("#rows").replaceChildren(...ROWS.map((row) => {
    const line = document.createElement("tr");
    line.classList.toggle("out", Boolean(clean && row.out));
    const cells = clean ? [...row.after, row.result] : [...row.before, "Not checked"];
    cells.forEach((text, i) => {
      const cell = line.insertCell();
      cell.textContent = text;
      if (clean && !row.out && (i === 3 || text !== row.before[i])) cell.className = "changed";
    });
    return line;
  }));
  $("#clean").setAttribute("aria-pressed", clean);
  $("#clean").textContent = clean ? "Show the original" : "Clean the data";
  $("#cleaned").textContent = clean ? "2 rows cleaned, 1 duplicate and 1 invalid row set aside" : "4 rows, not checked yet";
}
$("#clean").addEventListener("click", () => showRows($("#clean").getAttribute("aria-pressed") !== "true"));
showRows(false);

// Passwords. The estimate assumes random characters, so common passwords are caught separately.
const COMMON = ["password", "123456", "qwerty", "admin", "welcome", "letmein", "iloveyou", "abc123"];
const aesKey = window.crypto.subtle && crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]);
let turn = 0;
async function checkPassword() {
  const text = $("#try").value, mine = ++turn;
  const kinds = [[/[a-z]/, 26], [/[A-Z]/, 26], [/[0-9]/, 10], [/[^a-zA-Z0-9]/, 33]];
  const pool = kinds.reduce((sum, [test, size]) => sum + (test.test(text) ? size : 0), 0);
  let bits = text ? Math.round(new Set(text).size / text.length > 0.4 ? text.length * Math.log2(pool) : text.length) : 0;
  const common = COMMON.some((word) => text.toLowerCase().includes(word));
  if (common) bits = Math.min(bits, 10);
  const word = bits < 36 ? "Weak" : bits < 60 ? "Fair" : bits < 80 ? "Strong" : "Very strong";
  $("#meter").style.width = `${Math.min(100, bits)}%`;
  $("#strength").textContent = !text ? "Type something to see how strong it is." : common ? "Weak: it contains a very common password." : `${word}: about ${bits} bits if chosen at random.`;
  if (!aesKey) return ($(".cipher").hidden = true);
  if (!text) return ($("#cipher").textContent = "");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey, new TextEncoder().encode(text)));
  if (mine === turn) $("#cipher").textContent = [...secret].slice(0, 48).map((b) => b.toString(16).padStart(2, "0")).join(" ");
}
$("#try").addEventListener("input", checkPassword);
checkPassword();

// ---------- 6. Pictures and copying ----------

const viewer = $("#viewer");
$$(".shot").forEach((shot) => {
  shot.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const box = shot.getBoundingClientRect();
    shot.style.setProperty("--ry", `${((e.clientX - box.left) / box.width - 0.5) * 9}deg`);
    shot.style.setProperty("--rx", `${((e.clientY - box.top) / box.height - 0.5) * -9}deg`);
  });
  shot.addEventListener("pointerleave", () => {
    shot.style.removeProperty("--rx");
    shot.style.removeProperty("--ry");
  });
  shot.addEventListener("click", () => {
    const image = viewer.querySelector("img");
    image.src = shot.dataset.full;
    image.alt = shot.querySelector("img").alt;
    viewer.showModal();
  });
});
viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });

let hide;
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").classList.add("show");
  clearTimeout(hide);
  hide = setTimeout(() => $("#toast").classList.remove("show"), 2200);
}
$$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(b.dataset.copy);
    toast("Copied");
  } catch {
    window.prompt("Copy this text:", b.dataset.copy);
  }
}));
