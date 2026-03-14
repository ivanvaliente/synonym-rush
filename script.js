const WORD_BANK = [
  {
    target: "happy",
    definition: "Feeling or showing pleasure, joy, or contentment.",
    synonyms: ["joyful", "cheerful", "content", "delighted"],
    distractors: ["angry", "sleepy", "nervous", "careful", "silent", "tired", "hungry", "restless", "shaky", "gloomy", "moody", "jealous", "solemn", "stern", "worried", "bored"],
  },
  {
    target: "brave",
    definition: "Ready to face danger, difficulty, or pain with courage.",
    synonyms: ["courageous", "fearless", "bold", "valiant"],
    distractors: ["timid", "gentle", "quiet", "fragile", "lazy", "plain", "hesitant", "meek", "careless", "soft", "nervous", "shallow", "mild", "cautious", "bashful", "faint"],
  },
  {
    target: "rapid",
    definition: "Happening very quickly or moving at high speed.",
    synonyms: ["fast", "swift", "speedy", "quick"],
    distractors: ["slow", "steady", "calm", "heavy", "rough", "late", "sluggish", "gentle", "lazy", "delayed", "thick", "distant", "stale", "quiet", "solid", "blunt"],
  },
  {
    target: "smart",
    definition: "Showing intelligence, good judgment, or quick understanding.",
    synonyms: ["clever", "bright", "wise", "sharp"],
    distractors: ["dull", "messy", "shy", "plain", "empty", "soft", "clumsy", "careless", "awkward", "sleepy", "slow", "timid", "fuzzy", "rough", "mild", "stiff"],
  },
  {
    target: "calm",
    definition: "Free from agitation, excitement, or strong emotion.",
    synonyms: ["peaceful", "serene", "tranquil", "composed"],
    distractors: ["wild", "tense", "stormy", "fierce", "noisy", "frantic", "restless", "angry", "chaotic", "shaky", "panicked", "harsh", "rushed", "rough", "loud", "jittery"],
  },
  {
    target: "tiny",
    definition: "Very small in size, amount, or degree.",
    synonyms: ["small", "miniature", "petite", "minute"],
    distractors: ["gigantic", "broad", "thick", "massive", "lengthy", "wide", "towering", "bulky", "spacious", "grand", "oversized", "stout", "giant", "hefty", "expansive", "huge"],
  },
];

const ROUND_TIME = 60;
const REQUIRED_MATCHES = 4;
const TOTAL_POOL_SIZE = 20;
const WRONG_PENALTY_SECONDS = 5;
const WRONG_PENALTY_POINTS = 15;
const STORAGE_KEYS = {
  highScore: "synonym-sprint-high-score",
  settings: "synonym-sprint-settings",
};

const elements = {
  targetWord: document.getElementById("target-word"),
  timerText: document.getElementById("timer-text"),
  timerBar: document.getElementById("timer-bar"),
  timerPenalty: document.getElementById("timer-penalty"),
  progress: document.getElementById("progress"),
  message: document.getElementById("message"),
  wordPool: document.getElementById("word-pool"),
  restartButton: document.getElementById("restart-button"),
  currentScore: document.getElementById("current-score"),
  highScore: document.getElementById("high-score"),
  streakCount: document.getElementById("streak-count"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayCopy: document.getElementById("overlay-copy"),
  overlayTime: document.getElementById("overlay-time"),
  overlayScore: document.getElementById("overlay-score"),
  overlayDefinition: document.getElementById("overlay-definition"),
  overlayButton: document.getElementById("overlay-button"),
  settingsToggle: document.getElementById("settings-toggle"),
  settingsPanel: document.getElementById("settings-panel"),
  soundToggle: document.getElementById("sound-toggle"),
  colorblindToggle: document.getElementById("colorblind-toggle"),
  textSizeSelect: document.getElementById("text-size-select"),
  timerChip: document.querySelector(".timer-chip"),
  confettiCanvas: document.getElementById("confetti-canvas"),
};

const state = {
  currentRound: null,
  timeLeft: ROUND_TIME,
  correctSelections: 0,
  timerId: null,
  isRoundOver: false,
  wrongGuesses: 0,
  currentScore: 0,
  highScore: Number(localStorage.getItem(STORAGE_KEYS.highScore) || 0),
  streak: 0,
  settings: loadSettings(),
  audioContext: null,
  confettiPieces: [],
  confettiFrame: null,
};

function loadSettings() {
  const defaults = { sound: true, colorblind: false, textSize: "regular" };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || "{}") };
  } catch {
    return defaults;
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function chooseRound(previousTarget = "") {
  let source = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
  while (WORD_BANK.length > 1 && source.target === previousTarget) {
    source = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
  }

  return {
    target: source.target,
    definition: source.definition,
    synonyms: [...source.synonyms],
    words: shuffle([
      ...source.synonyms,
      ...shuffle(source.distractors).slice(0, TOTAL_POOL_SIZE - REQUIRED_MATCHES),
    ]),
  };
}

function setMessage(text, tone = "") {
  elements.message.textContent = text;
  elements.message.className = `message ${tone}`.trim();
}

function updateProgressDisplay() {
  elements.progress.textContent = `${state.correctSelections} / ${REQUIRED_MATCHES}`;
}

function updateScoreboard() {
  elements.currentScore.textContent = state.currentScore;
  elements.highScore.textContent = state.highScore;
  elements.streakCount.textContent = state.streak;
}

function updateTimerDisplay() {
  const timeRatio = Math.max(0, state.timeLeft) / ROUND_TIME;
  elements.timerText.textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;
  elements.timerBar.style.width = `${timeRatio * 100}%`;

  if (timeRatio > 0.5) {
    elements.timerBar.style.background = "linear-gradient(90deg, var(--success), var(--accent))";
  } else if (timeRatio > 0.2) {
    elements.timerBar.style.background = "linear-gradient(90deg, var(--warning), #f59e0b)";
  } else {
    elements.timerBar.style.background = "linear-gradient(90deg, var(--danger), #ef4444)";
  }

  elements.timerText.classList.toggle("pulse", state.timeLeft <= 10 && !state.isRoundOver);
}

function stopTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function playTone(type) {
  if (!state.settings.sound) {
    return;
  }

  if (!state.audioContext) {
    const AudioContextRef = window.AudioContext || window.webkitAudioContext;
    state.audioContext = AudioContextRef ? new AudioContextRef() : null;
  }

  if (!state.audioContext) {
    return;
  }

  const context = state.audioContext;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  if (type === "success") {
    oscillator.frequency.setValueAtTime(523.25, now);
    oscillator.frequency.exponentialRampToValueAtTime(659.25, now + 0.12);
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  } else if (type === "error") {
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(220, now);
    oscillator.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  } else {
    oscillator.frequency.setValueAtTime(392, now);
    oscillator.frequency.exponentialRampToValueAtTime(784, now + 0.3);
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  }

  oscillator.start(now);
  oscillator.stop(now + 0.5);
}

function showPenalty(seconds) {
  elements.timerChip.classList.remove("penalty");
  elements.timerPenalty.classList.remove("show");
  void elements.timerPenalty.offsetWidth;
  elements.timerChip.classList.add("penalty");
  elements.timerPenalty.textContent = `-${seconds}s`;
  elements.timerPenalty.classList.add("show");

  window.setTimeout(() => {
    elements.timerChip.classList.remove("penalty");
    elements.timerPenalty.classList.remove("show");
  }, 720);
}

function computeRoundScore() {
  const timeBonus = Math.max(0, Math.floor(state.timeLeft) * 10);
  const accuracyBonus = Math.max(0, (REQUIRED_MATCHES - state.wrongGuesses) * 20);
  const baseScore = 100;
  return Math.max(0, baseScore + timeBonus + accuracyBonus - state.wrongGuesses * WRONG_PENALTY_POINTS);
}

function showOverlay(title, copy, score) {
  elements.overlayTitle.textContent = title;
  elements.overlayCopy.textContent = copy;
  elements.overlayTime.textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;
  elements.overlayScore.textContent = score;
  elements.overlayDefinition.textContent = state.currentRound.definition;
  elements.overlay.hidden = false;
}

function hideOverlay() {
  elements.overlay.hidden = true;
}

function resizeConfettiCanvas() {
  elements.confettiCanvas.width = window.innerWidth;
  elements.confettiCanvas.height = window.innerHeight;
}

function launchConfetti() {
  resizeConfettiCanvas();
  const colors = ["#7dd3fc", "#34d399", "#fbbf24", "#f87171", "#f9fafb"];
  state.confettiPieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * elements.confettiCanvas.width,
    y: -20 - Math.random() * elements.confettiCanvas.height * 0.4,
    size: 4 + Math.random() * 7,
    color: colors[Math.floor(Math.random() * colors.length)],
    speedY: 2 + Math.random() * 4,
    speedX: -1 + Math.random() * 2,
    rotation: Math.random() * Math.PI,
  }));

  const context = elements.confettiCanvas.getContext("2d");
  let frames = 0;

  function animate() {
    context.clearRect(0, 0, elements.confettiCanvas.width, elements.confettiCanvas.height);
    state.confettiPieces.forEach((piece) => {
      piece.x += piece.speedX;
      piece.y += piece.speedY;
      piece.rotation += 0.08;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.65);
      context.restore();
    });

    frames += 1;
    if (frames < 110) {
      state.confettiFrame = requestAnimationFrame(animate);
    } else {
      context.clearRect(0, 0, elements.confettiCanvas.width, elements.confettiCanvas.height);
      cancelAnimationFrame(state.confettiFrame);
    }
  }

  cancelAnimationFrame(state.confettiFrame);
  animate();
}

function endRound(didWin) {
  state.isRoundOver = true;
  stopTimer();

  let roundScore = 0;

  if (didWin) {
    roundScore = computeRoundScore();
    state.currentScore += roundScore;
    state.streak += 1;
    if (state.currentScore > state.highScore) {
      state.highScore = state.currentScore;
      localStorage.setItem(STORAGE_KEYS.highScore, String(state.highScore));
    }
    updateScoreboard();
    setMessage("Perfect set found. Nice run.", "win");
    playTone("celebrate");
    launchConfetti();
    showOverlay("You win!", "Four true synonyms locked in. Ready for another sprint?", roundScore);
    return;
  }

  state.currentScore = Math.max(0, state.currentScore - WRONG_PENALTY_POINTS);
  state.streak = 0;
  updateScoreboard();
  document.querySelectorAll(".word-card").forEach((button) => {
    if (!button.disabled && state.currentRound.synonyms.includes(button.dataset.word)) {
      button.classList.add("revealed");
    }
    button.disabled = true;
  });
  setMessage("Time's up. The correct cards are outlined for a quick review.", "lose");
  showOverlay("Time's up!", "You were close. Take another shot with a fresh board.", 0);
}

function tick() {
  state.timeLeft -= 1;
  updateTimerDisplay();

  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    updateTimerDisplay();
    endRound(false);
  }
}

function lockCorrectWord(button) {
  button.classList.add("correct");
  button.disabled = true;
  state.correctSelections += 1;
  updateProgressDisplay();
  playTone("success");

  if (state.correctSelections === REQUIRED_MATCHES) {
    endRound(true);
  } else {
    setMessage("Correct. Keep scanning for the remaining matches.");
  }
}

function handleIncorrectWord(button) {
  state.wrongGuesses += 1;
  button.classList.add("incorrect");
  setMessage(`Not quite. ${WRONG_PENALTY_SECONDS} seconds lost.`, "lose");
  playTone("error");
  showPenalty(WRONG_PENALTY_SECONDS);
  state.timeLeft = Math.max(0, state.timeLeft - WRONG_PENALTY_SECONDS);
  state.currentScore = Math.max(0, state.currentScore - WRONG_PENALTY_POINTS);
  updateScoreboard();
  updateTimerDisplay();

  window.setTimeout(() => {
    button.classList.remove("incorrect");
  }, 320);

  if (state.timeLeft === 0) {
    endRound(false);
  }
}

function handleWordClick(event) {
  const button = event.target.closest(".word-card");
  if (!button || button.disabled || state.isRoundOver) {
    return;
  }

  if (state.currentRound.synonyms.includes(button.dataset.word)) {
    lockCorrectWord(button);
  } else {
    handleIncorrectWord(button);
  }
}

function renderWordPool(words) {
  elements.wordPool.innerHTML = "";
  words.forEach((word) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "word-card";
    button.dataset.word = word;
    button.setAttribute("role", "listitem");
    button.setAttribute("aria-label", `Choose ${word}`);
    button.textContent = word;
    elements.wordPool.appendChild(button);
  });
}

function applySettings() {
  document.body.classList.toggle("colorblind", state.settings.colorblind);
  document.body.classList.toggle("text-large", state.settings.textSize === "large");
  document.body.classList.toggle("text-xlarge", state.settings.textSize === "xlarge");
  elements.soundToggle.checked = state.settings.sound;
  elements.colorblindToggle.checked = state.settings.colorblind;
  elements.textSizeSelect.value = state.settings.textSize;
}

function startRound() {
  hideOverlay();
  stopTimer();
  state.currentRound = chooseRound(state.currentRound?.target);
  state.timeLeft = ROUND_TIME;
  state.correctSelections = 0;
  state.wrongGuesses = 0;
  state.isRoundOver = false;

  elements.targetWord.textContent = state.currentRound.target;
  updateProgressDisplay();
  updateTimerDisplay();
  setMessage("The round starts immediately. Trust your instincts.");
  renderWordPool(state.currentRound.words);

  state.timerId = window.setInterval(tick, 1000);
}

function bindEvents() {
  elements.wordPool.addEventListener("click", handleWordClick);
  elements.restartButton.addEventListener("click", startRound);
  elements.overlayButton.addEventListener("click", startRound);
  elements.settingsToggle.addEventListener("click", () => {
    const isHidden = elements.settingsPanel.hidden;
    elements.settingsPanel.hidden = !isHidden;
    elements.settingsToggle.setAttribute("aria-expanded", String(isHidden));
  });
  elements.soundToggle.addEventListener("change", (event) => {
    state.settings.sound = event.target.checked;
    saveSettings();
  });
  elements.colorblindToggle.addEventListener("change", (event) => {
    state.settings.colorblind = event.target.checked;
    applySettings();
    saveSettings();
  });
  elements.textSizeSelect.addEventListener("change", (event) => {
    state.settings.textSize = event.target.value;
    applySettings();
    saveSettings();
  });
  window.addEventListener("resize", resizeConfettiCanvas);
}

applySettings();
updateScoreboard();
bindEvents();
resizeConfettiCanvas();
startRound();
