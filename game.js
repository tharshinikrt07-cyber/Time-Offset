(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const offsetStatusEl = document.getElementById("offsetStatus");
  const energyFillEl = document.getElementById("energyFill");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlaySubtitleEl = document.getElementById("overlaySubtitle");
  const startButton = document.getElementById("startButton");

  const keys = new Set();

  const state = {
    running: false,
    gameOver: false,
    score: 0,
    energy: 100,
    maxEnergy: 100,
    offsetActive: false,
    lastTime: 0,
    player: {
      x: canvas.width / 2,
      y: canvas.height / 2,
      radius: 14,
      speed: 260,
    },
    shard: {
      x: 160,
      y: 140,
      radius: 10,
    },
    hazards: [],
  };

  function spawnShard() {
    const margin = 40;
    state.shard.x = margin + Math.random() * (canvas.width - margin * 2);
    state.shard.y = margin + Math.random() * (canvas.height - margin * 2);
  }

  function createHazards(count = 4) {
    const hazards = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 130 + Math.random() * 80;
      hazards.push({
        x: Math.random() < 0.5 ? 60 : canvas.width - 60,
        y: 60 + Math.random() * (canvas.height - 120),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 16,
      });
    }
    return hazards;
  }

  function resetGame() {
    state.running = true;
    state.gameOver = false;
    state.score = 0;
    state.energy = state.maxEnergy;
    state.offsetActive = false;
    state.player.x = canvas.width / 2;
    state.player.y = canvas.height / 2;
    state.hazards = createHazards(4);
    spawnShard();
    overlayEl.classList.add("hidden");
    updateHud();
  }

  function endGame() {
    state.running = false;
    state.gameOver = true;
    overlayTitleEl.textContent = "TIMELINE FRACTURED";
    overlaySubtitleEl.textContent = `Final Score: ${state.score}. Press Start or R to try again.`;
    startButton.textContent = "Play Again";
    overlayEl.classList.remove("hidden");
  }

  function updateHud() {
    scoreEl.textContent = String(state.score);
    energyFillEl.style.width = `${Math.max(0, state.energy)}%`;
    if (state.offsetActive) {
      offsetStatusEl.textContent = "OFFSET";
      offsetStatusEl.className = "value status-offset";
    } else {
      offsetStatusEl.textContent = "NORMAL";
      offsetStatusEl.className = "value status-normal";
    }
  }

  function update(dt) {
    if (!state.running) return;

    const wantsOffset = keys.has("Space");
    if (wantsOffset && state.energy > 0) {
      state.offsetActive = true;
      state.energy = Math.max(0, state.energy - 35 * dt);
      if (state.energy === 0) {
        state.offsetActive = false;
      }
    } else {
      state.offsetActive = false;
      state.energy = Math.min(state.maxEnergy, state.energy + 20 * dt);
    }

    const worldScale = state.offsetActive ? 0.25 : 1;

    let dx = 0;
    let dy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      state.player.x += dx * state.player.speed * dt;
      state.player.y += dy * state.player.speed * dt;
    }

    const r = state.player.radius;
    state.player.x = Math.max(r, Math.min(canvas.width - r, state.player.x));
    state.player.y = Math.max(r, Math.min(canvas.height - r, state.player.y));

    for (const h of state.hazards) {
      h.x += h.vx * dt * worldScale;
      h.y += h.vy * dt * worldScale;

      if (h.x - h.radius < 0 || h.x + h.radius > canvas.width) {
        h.vx *= -1;
        h.x = Math.max(h.radius, Math.min(canvas.width - h.radius, h.x));
      }
      if (h.y - h.radius < 0 || h.y + h.radius > canvas.height) {
        h.vy *= -1;
        h.y = Math.max(h.radius, Math.min(canvas.height - h.radius, h.y));
      }

      const dist = Math.hypot(state.player.x - h.x, state.player.y - h.y);
      if (dist < state.player.radius + h.radius) {
        endGame();
        return;
      }
    }

    const shardDist = Math.hypot(
      state.player.x - state.shard.x,
      state.player.y - state.shard.y
    );
    if (shardDist < state.player.radius + state.shard.radius) {
      state.score += 10;
      state.energy = Math.min(state.maxEnergy, state.energy + 15);
      spawnShard();
    }

    updateHud();
  }

  function render() {
    ctx.fillStyle = state.offsetActive ? "#120c22" : "#070a12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid
    ctx.strokeStyle = state.offsetActive
      ? "rgba(255, 51, 102, 0.12)"
      : "rgba(0, 240, 255, 0.08)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x <= canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Shard
    ctx.beginPath();
    ctx.arc(state.shard.x, state.shard.y, state.shard.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd166";
    ctx.fill();

    // Hazards
    for (const h of state.hazards) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ff3366";
      ctx.fill();
    }

    // Player
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, state.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = state.offsetActive ? "#ffffff" : "#00f0ff";
    ctx.fill();
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === "KeyR") {
      resetGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  startButton.addEventListener("click", resetGame);

  render();
  requestAnimationFrame(loop);
})();
