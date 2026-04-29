const grid      = document.getElementById("grid");
const timeText  = document.getElementById("time");
const scoreText = document.getElementById("score");
const bestText  = document.getElementById("best");
const aiEl      = document.getElementById("ai");
const cursor    = document.getElementById("cursor");
const gameArea  = document.getElementById("gameArea");

// ========================= 
// CONFIGURAÇÃO DE NÍVEIS
// =========================
const TOTAL_LEVELS = 10; // Número máximo de fases do jogo

let level = 1;
let cards = [];

// Pares por nível: 4, 6, 8, 10, 12, 14, 16, 18, 20, 22
const levelConfig = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22];

// 22 símbolos únicos — suficientes para o nível 10 (22 pares)
const baseSymbols = [
  "⚡","🚀","🧠","💻","👾","🔮","🛰️","🤖","🔥","🌙",
  "☄️","🧬","🔋","🧿","🎯","🕹️","💡","📡","🧊","⚙️","🪐","🌐"
];

let first  = null;
let second = null;
let lock   = false;
let score  = 0;
let time   = 0;
let timer;

let currentUser      = null;
let currentSessionId = null;

// =========================
// 🖱️ CURSOR — só aparece se o usuário usa mouse
// =========================
let mouseUsed = false;
document.addEventListener("mousemove", e => {
  if (!mouseUsed) {
    mouseUsed = true;
    cursor.style.display = "block";
  }
  cursor.style.left = e.clientX + "px";
  cursor.style.top  = e.clientY + "px";
}, { passive: true });

document.addEventListener("touchstart", () => {
  cursor.style.display = "none";
  mouseUsed = false;
}, { passive: true });

// =========================
// 🔐 SISTEMA DE LOGIN (SessionId)
// =========================
window.onload = () => {
  setTimeout(() => {
    document.getElementById("loading").style.display = "none";
    checkLogin();
  }, 1500);
};

function checkLogin() {
  let sessao = null;
  try {
    sessao = JSON.parse(localStorage.getItem("memoryrace_sessao_atual"));
  } catch(e) { sessao = null; }

  if (!sessao || !sessao.sessionId) {
    window.location.href = "login.html";
    return;
  }

  currentUser      = sessao.nome;
  currentSessionId = sessao.sessionId;

  // Lê o nível salvo, nunca deixa passar do TOTAL_LEVELS
  const savedLevel = localStorage.getItem("memoryrace_level_" + currentSessionId);
  level = savedLevel ? Math.min(parseInt(savedLevel), TOTAL_LEVELS) : 1;
  if (isNaN(level) || level < 1) level = 1;

  showMenu();
}

function showMenu() {
  gameArea.style.display = "none";
  document.getElementById("menu").style.display = "flex";

  const userWelcome = document.getElementById("userWelcome");
  const savedLevel  = localStorage.getItem("memoryrace_level_" + currentSessionId);
  const lvl         = savedLevel ? Math.min(parseInt(savedLevel), TOTAL_LEVELS) : 1;

  if (lvl > 1) {
    userWelcome.textContent = `Bem-vindo de volta, ${currentUser}! Você está no nível ${lvl}`;
  } else {
    userWelcome.textContent = `Bem-vindo, ${currentUser}!`;
  }
}

function logout() {
  clearInterval(timer);
  localStorage.removeItem("memoryrace_sessao_atual");
  currentUser      = null;
  currentSessionId = null;
  window.location.href = "login.html";
}

// =========================
// 🎮 INÍCIO DO JOGO
// =========================
function startGame() {
  document.getElementById("menu").style.display = "none";
  gameArea.style.display = "flex";

  const savedLevel = localStorage.getItem("memoryrace_level_" + currentSessionId);
  level = savedLevel ? Math.min(parseInt(savedLevel), TOTAL_LEVELS) : 1;
  if (isNaN(level) || level < 1) level = 1;

  score = 0;
  time  = 0;

  timeText.textContent  = "Tempo: 00:00";
  scoreText.textContent = "Pontos: 0";

  generateGame();
  startTimer();
  loadBestTime();
}

// =========================
// ⏱️ TIMER MM:SS
// =========================
function startTimer() {
  clearInterval(timer);
  timer = setInterval(() => {
    time++;
    const m = String(Math.floor(time / 60)).padStart(2, "0");
    const s = String(time % 60).padStart(2, "0");
    timeText.textContent = `Tempo: ${m}:${s}`;
  }, 1000);
}

// =========================
// 🎮 GRID DINÂMICO
// =========================
function generateGame() {
  grid.innerHTML = "";

  if (level >= 7) {
    grid.classList.add("level-high");
  } else {
    grid.classList.remove("level-high");
  }

  const pairCount = levelConfig[level - 1];
  let selected = baseSymbols.slice(0, pairCount);
  cards = [...selected, ...selected];
  cards.sort(() => Math.random() - 0.5);

  const totalCards = cards.length;
  const columns    = Math.ceil(Math.sqrt(totalCards));

  if (window.innerWidth > 768) {
    grid.style.gridTemplateColumns = `repeat(${columns}, var(--card-size, 100px))`;
  } else {
    grid.style.gridTemplateColumns = "";
  }

  cards.forEach(symbol => {
    const card = document.createElement("div");
    card.classList.add("card");
    if (level >= 8) card.classList.add("golden");

    card.innerHTML = `
      <div class="inner">
        <div class="front"></div>
        <div class="back">${symbol}</div>
      </div>
    `;

    card.addEventListener("click", () => flip(card, symbol));
    grid.appendChild(card);
  });
}

// =========================
// 🃏 LÓGICA DE FLIP
// =========================
function flip(card, symbol) {
  if (lock || card.classList.contains("flip")) return;

  card.classList.add("flip");

  if (!first) {
    first = { card, symbol };
    return;
  }

  second = { card, symbol };
  lock   = true;

  if (first.symbol === second.symbol) {
    score++;
    scoreText.textContent = "Pontos: " + score;

    const hue = level >= 8 ? score * 40 + 30 : score * 30;
    document.body.style.background = `hsl(${hue}, 70%, 15%)`;

    reset();
    checkWin();
  } else {
    document.body.style.background = "#300";
    setTimeout(() => {
      first.card.classList.remove("flip");
      second.card.classList.remove("flip");
      reset();
    }, 800);
  }
}

function reset() {
  first  = null;
  second = null;
  lock   = false;
}

// =========================
// 🤖 IA
// =========================
function aiComment() {
  if (time < 10)      aiEl.textContent = "⚡ Você é muito rápido!";
  else if (time < 20) aiEl.textContent = "🧠 Bom desempenho!";
  else                aiEl.textContent = "🐢 Dá pra melhorar...";
}

// =========================
// 🏆 VERIFICAR VITÓRIA
// =========================
function checkWin() {
  if (score !== cards.length / 2) return;

  lock = true;
  clearInterval(timer);

  if (level >= TOTAL_LEVELS) {
    showCompleteScreen();
  } else {
    const m = String(Math.floor(time / 60)).padStart(2, "0");
    const s = String(time % 60).padStart(2, "0");
    document.getElementById("finalTime").textContent = `Seu tempo: ${m}:${s}`;

    // Preenche o recorde na tela de vitória intermediária
    const keyWin  = "bestTime_" + currentSessionId + "_level_" + level;
    const bestWin = localStorage.getItem(keyWin);
    if (bestWin) {
      const bm = String(Math.floor(parseInt(bestWin) / 60)).padStart(2, "0");
      const bs = String(parseInt(bestWin) % 60).padStart(2, "0");
      document.getElementById("best-win").textContent = `Recorde anterior: ${bm}:${bs}`;
    } else {
      document.getElementById("best-win").textContent = "";
    }

    document.querySelector("#winScreen h2").textContent = "🏆 Você venceu!";
    document.getElementById("nextBtn").style.display    = "block";
    document.getElementById("restartBtn").style.display = "none";

    explosion();
    document.getElementById("winScreen").style.display = "flex";

    saveScore(time);
    saveProgress();
  }

  createConfetti();
  aiComment();
}

// =========================
// 🥇 TELA COMPLETA — OURO
// =========================
function showCompleteScreen() {
  const m = String(Math.floor(time / 60)).padStart(2, "0");
  const s = String(time % 60).padStart(2, "0");
  document.getElementById("completeFinalTime").textContent = `Seu tempo: ${m}:${s}`;

  const key  = "bestTime_" + currentSessionId + "_level_" + TOTAL_LEVELS;
  const best = localStorage.getItem(key);

  if (!best || time < parseInt(best)) {
    localStorage.setItem(key, time);
    document.getElementById("completeBest").textContent = "🥇 Novo recorde!";
  } else {
    const bm = String(Math.floor(parseInt(best) / 60)).padStart(2, "0");
    const bs = String(parseInt(best) % 60).padStart(2, "0");
    document.getElementById("completeBest").textContent = `Recorde: ${bm}:${bs}`;
  }

  // Reseta o progresso de nível para que ao jogar novamente comece do 1
  localStorage.setItem("memoryrace_level_" + currentSessionId, 1);

  document.getElementById("completeScreen").style.display = "flex";
  finalGoldExplosion();
  createGoldConfetti();
}

// =========================
// ➜ PRÓXIMO NÍVEL
// =========================
function nextLevel() {
  // Proteção: nunca avança além do TOTAL_LEVELS
  if (level >= TOTAL_LEVELS) return;

  level++;
  score = 0;
  time  = 0;

  timeText.textContent  = "Tempo: 00:00";
  scoreText.textContent = "Pontos: 0";
  first = second = null;
  lock  = false;

  document.body.style.background = "#000";
  document.getElementById("winScreen").style.display = "none";

  generateGame();
  startTimer();
  loadBestTime();
  saveProgress();
}

// =========================
// 🔄 REINICIAR — volta ao menu sem deslogar, reseta nível para 1
// =========================
function restartGame() {
  clearInterval(timer);

  // Reseta apenas o nível, mantendo o usuário logado
  level = 1;
  if (currentSessionId) {
    localStorage.setItem("memoryrace_level_" + currentSessionId, 1);
  }

  score = 0;
  time  = 0;
  first = second = null;
  lock  = false;

  document.getElementById("winScreen").style.display      = "none";
  document.getElementById("completeScreen").style.display = "none";
  document.body.style.background = "#000";

  showMenu();
}

// =========================
// 💾 PROGRESSO E RECORDE
// =========================
function saveProgress() {
  if (currentSessionId) {
    // Garante que nunca salva além do TOTAL_LEVELS
    const lvSave = Math.min(level, TOTAL_LEVELS);
    localStorage.setItem("memoryrace_level_" + currentSessionId, lvSave);
  }
}

function saveScore(t) {
  const key  = "bestTime_" + currentSessionId + "_level_" + level;
  const best = localStorage.getItem(key);

  if (!best || t < parseInt(best)) {
    localStorage.setItem(key, t);
    bestText.textContent = "Novo recorde!";
  } else {
    const bm = String(Math.floor(best / 60)).padStart(2, "0");
    const bs = String(best % 60).padStart(2, "0");
    bestText.textContent = `Recorde: ${bm}:${bs}`;
  }
}

function loadBestTime() {
  const key  = "bestTime_" + currentSessionId + "_level_" + level;
  const best = localStorage.getItem(key);

  if (best) {
    const bm = String(Math.floor(best / 60)).padStart(2, "0");
    const bs = String(best % 60).padStart(2, "0");
    bestText.textContent = `Recorde: ${bm}:${bs}`;
  } else {
    bestText.textContent = "Sem recorde ainda";
  }
}

// =========================
// ✨ EFEITOS VISUAIS
// =========================
function explosion() {
  const colors  = ["cyan","blue","purple","white","lime"];
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;

  for (let i = 0; i < 60; i++) {
    const p     = document.createElement("div");
    p.classList.add("particle");
    const angle = Math.random() * 2 * Math.PI;
    const dist  = Math.random() * 200 + 50;
    p.style.left       = centerX + "px";
    p.style.top        = centerY + "px";
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.setProperty("--x", Math.cos(angle) * dist + "px");
    p.style.setProperty("--y", Math.sin(angle) * dist + "px");
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1000);
  }
}

function finalGoldExplosion() {
  const colors  = ["#FFD700","#FFA500","#FFEC8B","#FFF8DC","#DAA520","#F0E68C"];
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;

  const spawnWave = (count, maxDist, delay, duration) => {
    setTimeout(() => {
      for (let i = 0; i < count; i++) {
        const p     = document.createElement("div");
        p.classList.add("particle");
        const angle = Math.random() * 2 * Math.PI;
        const dist  = Math.random() * maxDist + 80;
        p.style.left       = centerX + "px";
        p.style.top        = centerY + "px";
        p.style.background = colors[Math.floor(Math.random() * colors.length)];
        p.style.width      = (Math.random() * 10 + 5) + "px";
        p.style.height     = p.style.width;
        p.style.setProperty("--x", Math.cos(angle) * dist + "px");
        p.style.setProperty("--y", Math.sin(angle) * dist + "px");
        document.body.appendChild(p);
        setTimeout(() => p.remove(), duration);
      }
    }, delay);
  };

  spawnWave(150, 400, 0,   2000);
  spawnWave(100, 350, 300, 2000);
}

function createConfetti() {
  const colors = ["cyan","blue","purple","white","lime"];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement("div");
    c.classList.add("confetti");
    c.style.left              = Math.random() * window.innerWidth + "px";
    c.style.background        = colors[Math.floor(Math.random() * colors.length)];
    c.style.animationDuration = (Math.random() * 3 + 2) + "s";
    c.style.width             = (Math.random() * 6 + 4) + "px";
    c.style.height            = c.style.width;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

function createGoldConfetti() {
  const colors = ["#FFD700","#FFA500","#FFEC8B","#FFF8DC","#DAA520","#F0E68C","#FFE4B5"];

  const spawn = (count, delay, duration) => {
    setTimeout(() => {
      for (let i = 0; i < count; i++) {
        const c = document.createElement("div");
        c.classList.add("confetti");
        c.style.left              = Math.random() * window.innerWidth + "px";
        c.style.background        = colors[Math.floor(Math.random() * colors.length)];
        c.style.animationDuration = (Math.random() * 4 + 3) + "s";
        c.style.width             = (Math.random() * 10 + 6) + "px";
        c.style.height            = c.style.width;
        c.style.borderRadius      = Math.random() > 0.5 ? "50%" : "2px";
        document.body.appendChild(c);
        setTimeout(() => c.remove(), duration);
      }
    }, delay);
  };

  spawn(150, 0,   7000);
  spawn(100, 500, 6000);
}