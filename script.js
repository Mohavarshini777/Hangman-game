const TEAM_NAMES = ["Team A", "Team B", "Team C", "Team D", "Team E"];
const SINGLE_PLAYER = ["Player"];
const MAX_HINTS = 2;
const difficultySettings = {
  easy: { label: "Easy", lives: 7, score: 8 },
  medium: { label: "Medium", lives: 6, score: 12 },
  hard: { label: "Hard", lives: 5, score: 18 }
};
const modeSettings = {
  single: { label: "Single Player", teamMode: false },
  team: { label: "Team Battle", teamMode: true },
  timed: { label: "Timed Mode", teamMode: false },
  survival: { label: "Survival Mode", teamMode: false }
};
const RESULTS_KEY = "genomeGuessLabResults";

let players = [...SINGLE_PLAYER];
let scores = {};
let selectedMode = "single";
let selectedDifficulty = "easy";
let selectedRoundCount = 10;
let activeQuestions = [];
let used = [];
let history = loadResults();
let team = 0;
let word = "";
let category = "";
let clue = "";
let guessed = [];
let lives = difficultySettings.easy.lives;
let qno = 0;
let hintsUsed = 0;
let roundLocked = true;

const refs = {
  homeScreen: document.getElementById("home-screen"),
  gameScreen: document.getElementById("game-screen"),
  finalScreen: document.getElementById("final-screen"),
  startGame: document.getElementById("start-game"),
  clearHistory: document.getElementById("clear-history"),
  playerName: document.getElementById("player-name"),
  replay: document.getElementById("replay"),
  homeButton: document.getElementById("home-button"),
  restart: document.getElementById("restart"),
  playAgain: document.getElementById("play-again"),
  activeMode: document.getElementById("active-mode"),
  activeRounds: document.getElementById("active-rounds"),
  activeDifficulty: document.getElementById("active-difficulty"),
  status: document.getElementById("status"),
  round: document.getElementById("round"),
  lives: document.getElementById("lives"),
  progressBar: document.getElementById("progress-bar"),
  message: document.getElementById("message"),
  clue: document.getElementById("clue"),
  hangman: document.getElementById("hangman-img"),
  word: document.getElementById("word"),
  keyboard: document.getElementById("keyboard"),
  hint: document.getElementById("hint"),
  leaderboard: document.getElementById("leaderboard-body"),
  history: document.getElementById("history-list"),
  homeHistory: document.getElementById("home-history-list"),
  finalScore: document.getElementById("final-score")
};

document.querySelectorAll("input[name='play-mode']").forEach((input) => {
  input.addEventListener("change", () => {
    selectedMode = input.value;
    document.querySelectorAll(".mode-card").forEach((card) => {
      card.classList.toggle("active", card.contains(input));
    });
  });
});

document.querySelectorAll("input[name='round-count']").forEach((input) => {
  input.addEventListener("change", () => {
    selectedRoundCount = Number(input.value);
    document.querySelectorAll(".round-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.contains(input));
    });
  });
});

document.querySelectorAll("input[name='difficulty']").forEach((input) => {
  input.addEventListener("change", () => {
    selectedDifficulty = input.value;
    document.querySelectorAll(".difficulty-card").forEach((card) => {
      card.classList.toggle("active", card.contains(input));
    });
  });
});

refs.startGame.addEventListener("click", () => startSession(selectedDifficulty));
refs.restart.addEventListener("click", () => startSession(selectedDifficulty));
refs.replay.addEventListener("click", () => startSession(selectedDifficulty));
refs.playAgain.addEventListener("click", () => showHome());
refs.homeButton.addEventListener("click", () => showHome());
refs.clearHistory.addEventListener("click", () => {
  clearRoundHistory();
});
refs.playerName.addEventListener("input", () => {
  refs.playerName.classList.remove("input-error");
});
refs.hint.addEventListener("click", useHint);

document.addEventListener("keydown", function (event) {
  if (!refs.homeScreen.hidden && event.key === "Enter") {
    startSession(selectedDifficulty);
    return;
  }

  const key = event.key.toUpperCase();

  if (refs.gameScreen.hidden || roundLocked || key < "A" || key > "Z") return;

  guessFromKeyboard(key.toLowerCase());
});

showHome();
resetScores();
renderScores();
renderHistory();

function startSession(difficulty = selectedDifficulty) {
  selectedDifficulty = difficulty;
  const playerName = getSinglePlayerName();
  if (!modeSettings[selectedMode].teamMode && !playerName) {
    refs.playerName.focus();
    refs.playerName.classList.add("input-error");
    return;
  }

  players = modeSettings[selectedMode].teamMode ? [...TEAM_NAMES] : [playerName];
  activeQuestions = shuffle([...questionBank[difficulty]]).slice(0, selectedRoundCount);
  used = [];
  team = 0;
  qno = 0;
  roundLocked = false;
  resetScores();

  refs.activeMode.innerText = modeSettings[selectedMode].label;
  refs.activeRounds.innerText = activeQuestions.length;
  refs.activeDifficulty.innerText = difficultySettings[difficulty].label;
  showScreen("game");
  renderScores();
  renderHistory();
  startRound();
}

function getSinglePlayerName() {
  const name = refs.playerName.value.trim();
  return name || "";
}

function startRound() {
  guessed = [];
  lives = difficultySettings[selectedDifficulty].lives;
  hintsUsed = 0;
  roundLocked = false;
  refs.hangman.src = `images/stage${Math.min(lives, 6)}.png`;
  refs.hangman.classList.remove("shake");
  refs.message.innerText = "Type a letter on your keyboard.";

  const pool = activeQuestions.filter((item) => !used.includes(item.word));
  if (!pool.length) {
    finishGame();
    return;
  }

  const pick = pool[Math.floor(Math.random() * pool.length)];
  word = pick.word.toLowerCase();
  category = pick.category;
  clue = pick.clue;
  used.push(word);
  qno++;

  refs.status.innerText = players[team];
  refs.round.innerText = `${qno}/${activeQuestions.length}`;
  refs.clue.innerText = `${category} - ${clue}`;

  updateLives();
  updateProgress();
  drawWord();
  buildKeyboard();
  updateHintButton();
  renderScores();
}

function drawWord() {
  refs.word.innerHTML = word
    .split("")
    .map((ch) => {
      if (ch === " ") return "<span class=\"word-gap\"> </span>";
      return guessed.includes(ch)
        ? `<span class="revealed">${ch.toUpperCase()}</span>`
        : "<span>_</span>";
    })
    .join("");
}

function buildKeyboard() {
  refs.keyboard.innerHTML = "";

  for (let i = 65; i <= 90; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.innerText = String.fromCharCode(i);
    button.tabIndex = -1;
    refs.keyboard.appendChild(button);
  }
}

function guessFromKeyboard(letter) {
  const button = [...refs.keyboard.querySelectorAll("button")]
    .find((keyButton) => keyButton.innerText.toLowerCase() === letter);

  if (!button || button.disabled || button.classList.contains("used")) return;

  guess(letter, button);
}

function guess(letter, button) {
  button.disabled = true;
  button.classList.add("used");

  if (word.includes(letter)) {
    guessed.push(letter);
    button.classList.add("correct");
    refs.message.innerText = "Sequence match found.";
    refs.word.classList.add("pop");
    setTimeout(() => refs.word.classList.remove("pop"), 260);
    play("sound-correct");
  } else {
    lives--;
    button.classList.add("wrong");
    refs.message.innerText = "No match in this sequence.";
    refs.hangman.src = `images/stage${Math.max(0, Math.min(lives, 6))}.png`;
    refs.hangman.classList.add("shake");
    setTimeout(() => refs.hangman.classList.remove("shake"), 320);
    play("sound-wrong");
  }

  updateLives();
  drawWord();
  updateHintButton();

  if (isWordComplete()) {
    scoreRound();
    endRound("solved", `${players[team]} decoded it.`);
  } else if (lives === 0) {
    endRound("lost", `Answer: ${word.toUpperCase()}`);
  }
}

function useHint() {
  if (roundLocked || hintsUsed >= MAX_HINTS || lives <= 1) return;

  const hiddenLetters = [...new Set(word.replaceAll(" ", "").split(""))]
    .filter((letter) => !guessed.includes(letter));

  if (!hiddenLetters.length) return;

  const hintLetter = hiddenLetters[Math.floor(Math.random() * hiddenLetters.length)];
  guessed.push(hintLetter);
  hintsUsed++;
  lives--;
  refs.hangman.src = `images/stage${Math.max(0, Math.min(lives, 6))}.png`;
  refs.message.innerText = `Hint revealed ${hintLetter.toUpperCase()}.`;

  const key = [...refs.keyboard.querySelectorAll("button")]
    .find((btn) => btn.innerText.toLowerCase() === hintLetter);
  if (key) {
    key.disabled = true;
    key.classList.add("used", "correct");
  }

  updateLives();
  drawWord();
  updateHintButton();

  if (isWordComplete()) {
    scoreRound();
    endRound("solved", `${players[team]} decoded it with a hint.`);
  }
}

function scoreRound() {
  const base = difficultySettings[selectedDifficulty].score;
  const bonus = lives * 2;
  const penalty = hintsUsed * 2;
  scores[players[team]] += Math.max(2, base + bonus - penalty);
}

function endRound(result, message) {
  roundLocked = true;
  refs.message.innerText = message;
  refs.word.innerText = word.toUpperCase().split("").join(" ");
  refs.hint.disabled = true;
  refs.keyboard.querySelectorAll("button").forEach((button) => {
    button.disabled = true;
  });

  if (result === "solved") {
    play("sound-next");
  } else {
    play("sound-lose");
  }

  team = (team + 1) % players.length;
  renderScores();
  setTimeout(startRound, 1800);
}

function finishGame() {
  roundLocked = true;
  const winner = getWinner();
  const result = {
    teamName: winner[0],
    score: winner[1],
    mode: modeSettings[selectedMode].label,
    difficulty: difficultySettings[selectedDifficulty].label,
    rounds: activeQuestions.length,
    date: new Date().toLocaleString()
  };
  history = [result, ...history].slice(0, 12);
  saveResults();
  renderHistory();
  showScreen("final");
  renderFinalScores();
  play("sound-win");
}

function renderScores() {
  refs.leaderboard.innerHTML = "";

  Object.entries(scores)
    .sort((a, b) => b[1] - a[1] || players.indexOf(a[0]) - players.indexOf(b[0]))
    .forEach(([teamName, score], index) => {
      const row = document.createElement("div");
      row.className = "score-row";
      if (teamName === players[team]) row.classList.add("active-team");
      row.innerHTML = `<span>${index + 1}</span><strong>${teamName}</strong><b>${score}</b>`;
      refs.leaderboard.appendChild(row);
    });
}

function renderHistory() {
  const content = history.length
    ? history.map((item) => `
      <div class="history-item winner">
        <span>${escapeHTML(item.mode)}</span>
        <strong>${escapeHTML(item.teamName)}</strong>
        <em>${escapeHTML(item.difficulty)} - ${item.rounds || activeQuestions.length || selectedRoundCount} rounds</em>
        <b>${item.score} pts</b>
      </div>
    `).join("")
    : "No saved results yet.";

  refs.history.classList.toggle("empty", !history.length);
  refs.homeHistory.classList.toggle("empty", !history.length);
  refs.history.innerHTML = content;
  refs.homeHistory.innerHTML = content;
}

function renderFinalScores() {
  const sortedScores = getSortedScores();

  refs.finalScore.innerHTML = `
    <h2>${sortedScores[0][0]} wins with ${sortedScores[0][1]} points</h2>
    <ol>
      ${sortedScores.map(([teamName, score]) => `<li><span>${teamName}</span><strong>${score}</strong></li>`).join("")}
    </ol>
  `;
}

function showHome() {
  roundLocked = true;
  showScreen("home");
  renderHistory();
}

function clearRoundHistory() {
  history = [];
  saveResults();
  renderHistory();
}

function resetScores() {
  scores = Object.fromEntries(players.map((playerName) => [playerName, 0]));
}

function getSortedScores() {
  return Object.entries(scores)
    .sort((a, b) => b[1] - a[1] || players.indexOf(a[0]) - players.indexOf(b[0]));
}

function getWinner() {
  return getSortedScores()[0];
}

function showScreen(screen) {
  refs.homeScreen.hidden = screen !== "home";
  refs.gameScreen.hidden = screen !== "game";
  refs.finalScreen.hidden = screen !== "final";
}

function isWordComplete() {
  return word.split("").every((ch) => ch === " " || guessed.includes(ch));
}

function updateLives() {
  refs.lives.innerText = lives;
}

function updateHintButton() {
  const hintsLeft = MAX_HINTS - hintsUsed;
  refs.hint.innerText = `Hint (${hintsLeft} left, -1 life)`;
  refs.hint.disabled = roundLocked || hintsLeft === 0 || lives <= 1;
}

function updateProgress() {
  refs.progressBar.style.width = `${(qno / activeQuestions.length) * 100}%`;
}

function shuffle(items) {
  return items
    .map((item) => ({ item, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ item }) => item);
}

function play(id) {
  const sound = document.getElementById(id);
  if (sound) {
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }
}

function loadResults() {
  try {
    return JSON.parse(localStorage.getItem(RESULTS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveResults() {
  try {
    localStorage.setItem(RESULTS_KEY, JSON.stringify(history));
  } catch {
    // The game can still run if browser storage is unavailable.
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  }[char]));
}
