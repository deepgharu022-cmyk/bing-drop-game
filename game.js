// Frontend: game logic, drawing, and talking to the backend.
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const startButton = document.getElementById("start");
const saveForm = document.getElementById("save");
const nameInput = document.getElementById("name");
const message = document.getElementById("message");
const scoreList = document.getElementById("scores");

const player = { x: 160, y: 460, w: 80, h: 16 };
const keys = {};
let items = [];
let score = 0;
let lives = 3;
let running = false;
let lastTime = 0;
let spawnTimer = 0;

function startGame() {
  items = [];
  score = 0;
  lives = 3;
  spawnTimer = 0;
  player.x = (canvas.width - player.w) / 2;
  running = true;
  startButton.hidden = true;
  saveForm.hidden = true;
  message.textContent = "";
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function loop(now) {
  // dt = seconds since last frame, so speed is the same on every screen
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

function movePlayer(x) {
  player.x = Math.max(0, Math.min(canvas.width - player.w, x));
}

function update(dt) {
  if (keys.ArrowLeft) movePlayer(player.x - 350 * dt);
  if (keys.ArrowRight) movePlayer(player.x + 350 * dt);

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    items.push({
      x: 15 + Math.random() * (canvas.width - 30),
      y: -15,
      r: 12,
      bomb: Math.random() < 0.25,
      speed: 140 + score * 4 + Math.random() * 60, // gets harder
    });
    spawnTimer = 0.7;
  }

  for (const item of items) {
    item.y += item.speed * dt;
    const caught =
      item.y + item.r >= player.y &&
      item.y - item.r <= player.y + player.h &&
      item.x >= player.x - item.r &&
      item.x <= player.x + player.w + item.r;

    if (caught) {
      item.done = true;
      if (item.bomb) lives--;
      else score++;
    } else if (item.y > canvas.height + item.r) {
      item.done = true;
    }
  }
  items = items.filter((item) => !item.done);

  if (lives <= 0) endGame();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#4fd1ff";
  ctx.fillRect(player.x, player.y, player.w, player.h);

  for (const item of items) {
    ctx.fillStyle = item.bomb ? "#ff5a5a" : "#ffd84d";
    ctx.beginPath();
    ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#fff";
  ctx.font = "18px system-ui";
  ctx.fillText(`Score: ${score}   Lives: ${Math.max(lives, 0)}`, 10, 25);
}

function endGame() {
  running = false;
  draw();
  message.textContent = `Game over! You scored ${score}.`;
  startButton.textContent = "Play again";
  startButton.hidden = false;
  saveForm.hidden = false;
}

function showScores(scores) {
  scoreList.replaceChildren(
    ...scores.map((s) => {
      const li = document.createElement("li");
      li.textContent = `${s.name}: ${s.score}`; // textContent blocks injected HTML
      return li;
    })
  );
}

async function loadScores() {
  try {
    const res = await fetch("/api/scores");
    if (!res.ok) throw new Error();
    showScores(await res.json());
  } catch {
    message.textContent = "Could not load the leaderboard. Is the server running?";
  }
}

saveForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  saveForm.hidden = true; // stops double submits
  try {
    const res = await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameInput.value, score }),
    });
    if (!res.ok) throw new Error();
    showScores(await res.json());
    message.textContent = "Score saved!";
  } catch {
    saveForm.hidden = false;
    message.textContent = "Could not save the score. Try again.";
  }
});

document.addEventListener("keydown", (e) => {
  keys[e.key] = true;
  if (running && e.key.startsWith("Arrow")) e.preventDefault();
});
document.addEventListener("keyup", (e) => (keys[e.key] = false));

canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  movePlayer(x - player.w / 2);
});

startButton.addEventListener("click", () => {
  startButton.blur();
  startGame();
});

draw();
loadScores();
