// Backend: serves the game and stores the leaderboard.
// Uses only built-in Node.js modules, so there is nothing to install.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const SCORES_FILE = path.join(__dirname, "scores.json");

// Only these files can be downloaded by the browser.
const PAGES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/game.js": ["game.js", "text/javascript; charset=utf-8"],
};

function loadScores() {
  try {
    return JSON.parse(fs.readFileSync(SCORES_FILE, "utf8"));
  } catch {
    return []; // no scores saved yet
  }
}

function sendJSON(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function saveScore(req, res) {
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > 1000) req.destroy(); // reject huge requests
  });
  req.on("end", () => {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return sendJSON(res, 400, { error: "Invalid JSON" });
    }

    const name = String(data?.name ?? "").trim().slice(0, 15);
    const score = data?.score;
    if (!name || !Number.isInteger(score) || score < 0 || score > 100000) {
      return sendJSON(res, 400, { error: "Invalid name or score" });
    }

    const scores = loadScores();
    scores.push({ name, score });
    scores.sort((a, b) => b.score - a.score);
    const top = scores.slice(0, 10);
    fs.writeFileSync(SCORES_FILE, JSON.stringify(top, null, 2));
    sendJSON(res, 201, top);
  });
}

http
  .createServer((req, res) => {
    const url = req.url.split("?")[0];

    if (url === "/api/scores" && req.method === "GET") return sendJSON(res, 200, loadScores());
    if (url === "/api/scores" && req.method === "POST") return saveScore(req, res);

    if (req.method === "GET" && Object.hasOwn(PAGES, url)) {
      const [file, type] = PAGES[url];
      res.writeHead(200, { "Content-Type": type });
      return fs.createReadStream(path.join(__dirname, file)).pipe(res);
    }

    sendJSON(res, 404, { error: "Not found" });
  })
  .listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`));
