// =======================
// CONFIGURACIÓN BÁSICA
// =======================

const WORDS = [
  "ESPONJA",
  "HIELO",
  "DIETA",
  "CHAI",
  "MORENA",
  "TAPAS",
  "LACTOSA",
  "JABON",
  "CHOCOLATE",
  "GUANTES",
  "ALCOHOL",
  "SORBETO",
  "SYRUP",
  "CARAMELO",
  "CAFE",
  "LECHE",
  "AGUA",
  "MARSHMALLOW",
  "SERVILLETAS",
  "MEZCLADORES",
  "TE",
  "MATCHA"
];

const GRID_SIZE = 14;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

let gridEl, wordListEl, newGameBtn, statusEl, characterEl;

let gridLetters = [];
let wordsData = [];
let cellElements = [];

let isSelecting = false;
let selectedCells = [];
let usedIndices = new Set();
let direction = null;

let audioCtx = null;

const DIRECTIONS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
  { dx: 1, dy: 1 },
  { dx: 1, dy: -1 },
  { dx: -1, dy: 1 },
  { dx: -1, dy: -1 }
];

function start() {
  gridEl = document.getElementById("grid");
  wordListEl = document.getElementById("word-list");
  newGameBtn = document.getElementById("new-game");
  statusEl = document.getElementById("status");
  characterEl = document.getElementById("character");

  if (!gridEl || !wordListEl) {
    console.error("No se encontraron los elementos del DOM.");
    return;
  }

  setupEvents();
  initGame();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}

function setupEvents() {
  gridEl.addEventListener("pointerdown", handlePointerDown);
  gridEl.addEventListener("pointermove", handlePointerMove);
  gridEl.addEventListener("pointerup", handlePointerUp);
  gridEl.addEventListener("pointercancel", handlePointerUp);

  newGameBtn.addEventListener("click", initGame);
}

function initGame() {
  statusEl.textContent = "";

  gridLetters = Array.from({ length: GRID_SIZE }, () =>
    Array(GRID_SIZE).fill("")
  );
  wordsData = [];

  placeAllWords();
  fillEmptyCells();
  renderGrid();
  renderWordList();
  linkWordCells();
  resetSelectionState();
}

function placeAllWords() {
  WORDS.forEach((word) => {
    placeWord(word.toUpperCase());
  });
}

function placeWord(word) {
  const len = word.length;
  const maxAttempts = 250;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const dir = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
    const startRow = randomInt(0, GRID_SIZE - 1);
    const startCol = randomInt(0, GRID_SIZE - 1);
    const endRow = startRow + dir.dx * (len - 1);
    const endCol = startCol + dir.dy * (len - 1);

    if (
      endRow < 0 ||
      endRow >= GRID_SIZE ||
      endCol < 0 ||
      endCol >= GRID_SIZE
    ) {
      continue;
    }

    let canPlace = true;
    const positions = [];

    for (let i = 0; i < len; i++) {
      const r = startRow + dir.dx * i;
      const c = startCol + dir.dy * i;
      const existing = gridLetters[r][c];
      const ch = word[i];

      if (existing !== "" && existing !== ch) {
        canPlace = false;
        break;
      }
      positions.push({ row: r, col: c });
    }

    if (!canPlace) continue;

    positions.forEach((pos, i) => {
      gridLetters[pos.row][pos.col] = word[i];
    });

    wordsData.push({ word, cells: positions, found: false });
    return true;
  }

  console.warn("No se pudo colocar la palabra:", word);
  return false;
}

function fillEmptyCells() {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!gridLetters[r][c]) {
        const rand =
          ALPHABET[Math.floor(Math.random() * ALPHABET.length)] || "X";
        gridLetters[r][c] = rand;
      }
    }
  }
}

function renderGrid() {
  gridEl.innerHTML = "";
  gridEl.style.setProperty("--grid-size", GRID_SIZE);

  cellElements = Array.from({ length: GRID_SIZE }, () =>
    Array(GRID_SIZE).fill(null)
  );

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.textContent = gridLetters[r][c];
      cell.dataset.row = r;
      cell.dataset.col = c;
      gridEl.appendChild(cell);
      cellElements[r][c] = cell;
    }
  }
}

function renderWordList() {
  wordListEl.innerHTML = "";
  wordsData.forEach((w, index) => {
    const li = document.createElement("li");
    li.textContent = w.word;
    li.id = `word-${index}`;
    li.className = "word-item";
    wordListEl.appendChild(li);
    w.listEl = li;
  });
}

function linkWordCells() {
  wordsData.forEach((w) => {
    w.cells.forEach((pos) => {
      pos.el = cellElements[pos.row][pos.col];
    });
  });
}

function resetSelectionState() {
  isSelecting = false;
  selectedCells = [];
  usedIndices.clear();
  direction = null;

  if (!gridEl) return;
  gridEl
    .querySelectorAll(".cell.preview")
    .forEach((cell) => cell.classList.remove("preview"));
}

function handlePointerDown(e) {
  const cell = getCellFromTarget(e.target);
  if (!cell) return;

  e.preventDefault();
  resetSelectionState();
  isSelecting = true;
  addCellToSelection(cell);
}

function handlePointerMove(e) {
  if (!isSelecting) return;
  e.preventDefault();

  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || !el.classList.contains("cell")) return;

  const cell = getCellFromTarget(el);
  if (!cell) return;

  if (selectedCells.length === 0) {
    addCellToSelection(cell);
    return;
  }

  const last = selectedCells[selectedCells.length - 1];

  if (cell.row === last.row && cell.col === last.col) return;

  const deltaRow = cell.row - last.row;
  const deltaCol = cell.col - last.col;

  if (Math.abs(deltaRow) > 1 || Math.abs(deltaCol) > 1) return;

  if (!direction) {
    const dx = Math.sign(deltaRow);
    const dy = Math.sign(deltaCol);
    if (dx === 0 && dy === 0) return;
    direction = { dx, dy };
  } else {
    if (deltaRow !== direction.dx || deltaCol !== direction.dy) return;
  }

  addCellToSelection(cell);
}

function handlePointerUp(e) {
  if (!isSelecting) return;
  e.preventDefault();

  if (selectedCells.length === 0) {
    resetSelectionState();
    return;
  }

  const matchedWord = findMatchingWord(selectedCells);

  if (matchedWord) {
    matchedWord.found = true;
    matchedWord.cells.forEach((pos) => {
      pos.el.classList.remove("preview");
      pos.el.classList.add("found");
    });

    if (matchedWord.listEl) {
      matchedWord.listEl.classList.add("found");
    }

    updateStatus();
    triggerCharacterCelebration();
    playCelebrationSound();
  } else {
    selectedCells.forEach((cell) =>
      cell.el.classList.remove("preview")
    );
  }

  resetSelectionState();
}

function getCellFromTarget(target) {
  if (!target.classList.contains("cell")) return null;
  const row = Number(target.dataset.row);
  const col = Number(target.dataset.col);
  return { row, col, el: target };
}

function indexForCell(row, col) {
  return row * GRID_SIZE + col;
}

function addCellToSelection(cell) {
  const idx = indexForCell(cell.row, cell.col);
  if (usedIndices.has(idx)) return;
  usedIndices.add(idx);
  selectedCells.push(cell);

  if (!cell.el.classList.contains("found")) {
    cell.el.classList.add("preview");
  }
}

function cellsKey(cells) {
  return cells.map((c) => `${c.row}-${c.col}`).join(",");
}

function findMatchingWord(cells) {
  const key = cellsKey(cells);
  const keyRev = cellsKey([...cells].reverse());

  for (const w of wordsData) {
    if (w.found) continue;
    const wKey = cellsKey(w.cells);
    if (key === wKey || keyRev === wKey) return w;
  }
  return null;
}

function updateStatus() {
  const total = wordsData.length;
  const foundCount = wordsData.filter((w) => w.found).length;
  if (foundCount === total) {
    statusEl.textContent = "¡Completaste la sopa! 🎉";
  } else {
    statusEl.textContent = `Palabras encontradas: ${foundCount}/${total}`;
  }
}

function triggerCharacterCelebration() {
  if (!characterEl) return;
  characterEl.classList.remove("celebrate");
  void characterEl.offsetWidth;
  characterEl.classList.add("celebrate");

  setTimeout(() => {
    characterEl.classList.remove("celebrate");
  }, 900);
}

function playCelebrationSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }

    const duration = 0.4;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.linearRampToValueAtTime(1320, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.4, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration);
  } catch (err) {
    console.warn("No se pudo reproducir el sonido:", err);
  }
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
