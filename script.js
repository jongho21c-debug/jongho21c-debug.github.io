const boardEl = document.getElementById("game-board");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const statusEl = document.getElementById("game-status");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const navToggle = document.querySelector(".nav-toggle");
const touchPad = document.querySelector(".touch-pad");
const body = document.body;

const GRID_SIZE = 20;
const TICK_MS = 160;
const ENEMY_SPAWN_MS = 5000;
const BEST_SCORE_KEY = "jongho21c-debug-best-score";

const directionMap = {
  up: { x: 0, y: -1, opposite: "down" },
  down: { x: 0, y: 1, opposite: "up" },
  left: { x: -1, y: 0, opposite: "right" },
  right: { x: 1, y: 0, opposite: "left" },
};

const state = {
  cells: [],
  snake: [],
  direction: "right",
  nextDirection: "right",
  food: 0,
  enemies: [],
  score: 0,
  bestScore: 0,
  running: false,
  paused: false,
  gameOver: false,
  mainTimer: null,
  enemyTimer: null,
};

function indexToPoint(index) {
  return { x: index % GRID_SIZE, y: Math.floor(index / GRID_SIZE) };
}

function pointToIndex(x, y) {
  return y * GRID_SIZE + x;
}

function isInside(x, y) {
  return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE;
}

function randomInt(max) {
  return Math.floor(Math.random() * max);
}

function randomEmptyCell() {
  const occupied = new Set([
    ...state.snake,
    state.food,
    ...state.enemies.map((enemy) => enemy.index),
  ]);

  let index = randomInt(GRID_SIZE * GRID_SIZE);
  let guard = 0;

  while (occupied.has(index) && guard < GRID_SIZE * GRID_SIZE) {
    index = randomInt(GRID_SIZE * GRID_SIZE);
    guard += 1;
  }

  return index;
}

function buildBoard() {
  if (!boardEl) return;

  boardEl.innerHTML = "";
  state.cells = [];

  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.index = String(i);
    cell.setAttribute("role", "gridcell");
    boardEl.appendChild(cell);
    state.cells.push(cell);
  }
}

function loadBestScore() {
  try {
    const stored = Number(localStorage.getItem(BEST_SCORE_KEY));
    return Number.isFinite(stored) ? stored : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(value) {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(value));
  } catch {
    // localStorage may be unavailable in some contexts.
  }
}

function updateScoreboard() {
  if (scoreEl) scoreEl.textContent = String(state.score);
  if (bestScoreEl) bestScoreEl.textContent = String(state.bestScore);
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function resetState() {
  state.snake = [pointToIndex(8, 10), pointToIndex(7, 10), pointToIndex(6, 10)];
  state.direction = "right";
  state.nextDirection = "right";
  state.score = 0;
  state.food = pointToIndex(13, 10);
  state.enemies = [];
  state.gameOver = false;
  state.paused = false;
  updateScoreboard();
  setStatus("Ready");
  render();
}

function clearTimers() {
  if (state.mainTimer) {
    clearInterval(state.mainTimer);
    state.mainTimer = null;
  }
  if (state.enemyTimer) {
    clearInterval(state.enemyTimer);
    state.enemyTimer = null;
  }
}

function spawnEnemy() {
  if (!state.running || state.gameOver || state.paused) return;

  const edgePositions = [];
  for (let x = 0; x < GRID_SIZE; x += 1) {
    edgePositions.push(pointToIndex(x, 0));
    edgePositions.push(pointToIndex(x, GRID_SIZE - 1));
  }
  for (let y = 1; y < GRID_SIZE - 1; y += 1) {
    edgePositions.push(pointToIndex(0, y));
    edgePositions.push(pointToIndex(GRID_SIZE - 1, y));
  }

  const available = edgePositions.filter(
    (index) => !state.snake.includes(index) && index !== state.food && !state.enemies.some((enemy) => enemy.index === index),
  );

  if (!available.length) return;

  const index = available[randomInt(available.length)];
  state.enemies.push({ index });
  render();
}

function moveEnemies() {
  if (!state.enemies.length) return;

  const snakeSet = new Set(state.snake);
  const occupied = new Set(state.enemies.map((enemy) => enemy.index));

  state.enemies = state.enemies.map((enemy) => {
    const current = indexToPoint(enemy.index);
    const options = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ].filter(({ x, y }) => isInside(x, y));

    if (!options.length) {
      return enemy;
    }

    const shuffled = options
      .map((point) => ({ point, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map((item) => item.point);

    const nextPoint = shuffled.find(({ x, y }) => {
      const nextIndex = pointToIndex(x, y);
      return !snakeSet.has(nextIndex) || nextIndex === state.snake[0] || !occupied.has(nextIndex);
    }) || current;

    return { index: pointToIndex(nextPoint.x, nextPoint.y) };
  });
}

function setDirection(next) {
  if (state.gameOver) return;
  const current = directionMap[state.nextDirection] || directionMap[state.direction];
  if (!current) return;
  if (current.opposite === next) return;
  state.nextDirection = next;
}

function gameOver(reason) {
  state.running = false;
  state.paused = false;
  state.gameOver = true;
  clearTimers();
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }
  updateScoreboard();
  setStatus(reason || "Game Over");
  render();
}

function moveSnake() {
  const currentHead = indexToPoint(state.snake[0]);
  const nextVector = directionMap[state.nextDirection];
  if (!nextVector) return;

  const nextHead = {
    x: currentHead.x + nextVector.x,
    y: currentHead.y + nextVector.y,
  };

  if (!isInside(nextHead.x, nextHead.y)) {
    gameOver("Wall collision");
    return;
  }

  const nextIndex = pointToIndex(nextHead.x, nextHead.y);
  const willGrow = nextIndex === state.food;

  const bodyWithoutTail = willGrow ? state.snake.slice() : state.snake.slice(0, -1);
  if (bodyWithoutTail.includes(nextIndex)) {
    gameOver("Self collision");
    return;
  }

  if (state.enemies.some((enemy) => enemy.index === nextIndex)) {
    gameOver("Enemy collision");
    return;
  }

  state.snake.unshift(nextIndex);
  if (!willGrow) {
    state.snake.pop();
  } else {
    state.score += 10;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
    }
    state.food = randomEmptyCell();
  }

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
  }

  state.direction = state.nextDirection;
  updateScoreboard();
}

function step() {
  if (!state.running || state.paused || state.gameOver) return;

  moveSnake();
  if (state.gameOver) return;

  moveEnemies();

  const head = state.snake[0];
  if (state.enemies.some((enemy) => enemy.index === head)) {
    gameOver("Enemy collision");
    return;
  }

  if (state.snake.length > 1 && state.snake.slice(1).includes(head)) {
    gameOver("Self collision");
    return;
  }

  if (!state.enemies.some((enemy) => enemy.index === state.food) && !state.snake.includes(state.food)) {
    // keep current food if it is still valid
  } else if (state.snake.includes(state.food) || state.enemies.some((enemy) => enemy.index === state.food)) {
    state.food = randomEmptyCell();
  }

  render();
}

function startGame() {
  if (state.running && !state.paused) return;

  if (state.gameOver) {
    resetState();
  }

  state.running = true;
  state.paused = false;
  state.gameOver = false;
  clearTimers();
  setStatus("Running");
  render();
  state.mainTimer = setInterval(step, TICK_MS);
  state.enemyTimer = setInterval(spawnEnemy, ENEMY_SPAWN_MS);
}

function pauseGame() {
  if (state.gameOver) return;

  if (!state.running) {
    startGame();
    return;
  }

  state.paused = !state.paused;
  setStatus(state.paused ? "Paused" : "Running");
}

function restartGame() {
  clearTimers();
  state.running = false;
  resetState();
  startGame();
}

function render() {
  if (!state.cells.length) return;

  const occupiedSnake = new Set(state.snake);
  const headIndex = state.snake[0];
  const foodIndex = state.food;
  const enemySet = new Set(state.enemies.map((enemy) => enemy.index));

  state.cells.forEach((cell, index) => {
    cell.className = "cell";
    if (occupiedSnake.has(index)) {
      cell.classList.add("snake");
    }
    if (index === headIndex) {
      cell.classList.add("snake-head");
    }
    if (index === foodIndex) {
      cell.classList.add("food");
    }
    if (enemySet.has(index)) {
      cell.classList.add("enemy");
    }
  });
}

function handleKeydown(event) {
  const key = event.key.toLowerCase();
  const mappings = {
    arrowup: "up",
    w: "up",
    arrowdown: "down",
    s: "down",
    arrowleft: "left",
    a: "left",
    arrowright: "right",
    d: "right",
  };

  if (key === " " || key === "spacebar") {
    event.preventDefault();
    pauseGame();
    return;
  }

  if (key in mappings) {
    event.preventDefault();
    setDirection(mappings[key]);
  }
}

function handleTouchPadClick(event) {
  const directionButton = event.target.closest("[data-direction]");
  if (directionButton) {
    setDirection(directionButton.dataset.direction);
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton && actionButton.dataset.action === "pause") {
    pauseGame();
  }
}

function initNav() {
  if (!navToggle) return;
  navToggle.addEventListener("click", () => {
    const isOpen = body.classList.toggle("nav-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

function initGame() {
  state.bestScore = loadBestScore();
  buildBoard();
  resetState();
  updateScoreboard();
  setStatus("Ready");
}

function bindControls() {
  startBtn?.addEventListener("click", startGame);
  pauseBtn?.addEventListener("click", pauseGame);
  restartBtn?.addEventListener("click", restartGame);
  touchPad?.addEventListener("click", handleTouchPadClick);
  document.addEventListener("keydown", handleKeydown);
}

initNav();
initGame();
bindControls();

window.__snakeGame = {
  startGame,
  pauseGame,
  restartGame,
  state,
};
