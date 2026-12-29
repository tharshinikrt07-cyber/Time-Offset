(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const offsetStatusEl = document.getElementById("offsetStatus");
  const energyFillEl = document.getElementById("energyFill");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlaySubtitleEl = document.getElementById("overlaySubtitle");
  const menuViewEl = document.getElementById("menuView");
  const howToPlayViewEl = document.getElementById("howToPlayView");
  const levelSelectViewEl = document.getElementById("levelSelectView");
  const playButton = document.getElementById("playButton");
  const howToPlayButton = document.getElementById("howToPlayButton");
  const levelSelectButton = document.getElementById("levelSelectButton");
  const howToBackButton = document.getElementById("howToBackButton");
  const levelBackButton = document.getElementById("levelBackButton");
  const levelButtons = document.querySelectorAll(".level-btn");

  const keys = new Set();

  const state = {
    running: false,
    gameOver: false,
    level: 1,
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
    platforms: [
      { x: 90, y: 360, w: 170, h: 16, color: "#00f0ff" },
      { x: 315, y: 270, w: 170, h: 16, color: "#38bdf8" },
      { x: 540, y: 360, w: 170, h: 16, color: "#00f0ff" },
      { x: 180, y: 150, w: 150, h: 14, color: "#a855f7" },
      { x: 470, y: 150, w: 150, h: 14, color: "#a855f7" },
    ],
    bgParticles: Array.from({ length: 36 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 1.8,
      speed: 8 + Math.random() * 18,
      alpha: 0.25 + Math.random() * 0.55,
    })),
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

  function resetGame(level = state.level) {
    state.level = level;
    state.running = true;
    state.gameOver = false;
    state.score = 0;
    state.energy = state.maxEnergy;
    state.offsetActive = false;
    state.player.x = canvas.width / 2;
    state.player.y = canvas.height / 2;
    state.hazards = createHazards(3 + state.level);
    spawnShard();
    overlayEl.classList.add("hidden");
    updateHud();
  }

  function showMenuView(view) {
    menuViewEl.classList.toggle("hidden", view !== "menu");
    howToPlayViewEl.classList.toggle("hidden", view !== "howTo");
    levelSelectViewEl.classList.toggle("hidden", view !== "levels");
  }

  function endGame() {
    state.running = false;
    state.gameOver = true;
    overlayTitleEl.textContent = "TIMELINE FRACTURED";
    overlaySubtitleEl.textContent = `Level ${state.level} — Final Score: ${state.score}.`;
    playButton.textContent = "Play Again";
    showMenuView("menu");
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
    // Futuristic gradient backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    if (state.offsetActive) {
      bgGrad.addColorStop(0, "#140926");
      bgGrad.addColorStop(0.55, "#1b0f33");
      bgGrad.addColorStop(1, "#090612");
    } else {
      bgGrad.addColorStop(0, "#060b18");
      bgGrad.addColorStop(0.55, "#0b1428");
      bgGrad.addColorStop(1, "#050811");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ambient floating particles
    for (const p of state.bgParticles) {
      p.y -= p.speed * (state.offsetActive ? 0.004 : 0.016);
      if (p.y < 0) {
        p.y = canvas.height;
        p.x = Math.random() * canvas.width;
      }
      ctx.fillStyle = state.offsetActive
        ? `rgba(255, 51, 102, ${p.alpha})`
        : `rgba(0, 240, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Perspective-style subtle grid
    ctx.strokeStyle = state.offsetActive
      ? "rgba(255, 51, 102, 0.14)"
      : "rgba(0, 240, 255, 0.09)";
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

    // Glowing futuristic platforms
    for (const plat of state.platforms) {
      ctx.save();
      ctx.shadowColor = state.offsetActive ? "#ff3366" : plat.color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = state.offsetActive ? "#ff3366" : plat.color;
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 6);
      ctx.fill();
      ctx.stroke();

      // Inner top highlight
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(plat.x + 8, plat.y + 2, plat.w - 16, 2);
      ctx.restore();
    }

    // Shard
    ctx.save();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(state.shard.x, state.shard.y, state.shard.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd166";
    ctx.fill();
    ctx.restore();

    // Hazards
    for (const h of state.hazards) {
      ctx.save();
      ctx.shadowColor = "#ff3366";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ff3366";
      ctx.fill();
      ctx.restore();
    }

    // Player
    ctx.save();
    ctx.shadowColor = state.offsetActive ? "#ffffff" : "#00f0ff";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, state.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = state.offsetActive ? "#ffffff" : "#00f0ff";
    ctx.fill();
    ctx.restore();

    // In-game gameplay instruction & keyboard controls bar
    if (state.running) {
      ctx.save();
      ctx.fillStyle = "rgba(7, 10, 18, 0.72)";
      ctx.fillRect(12, 10, canvas.width - 24, 30);
      ctx.strokeStyle = "rgba(0, 240, 255, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(12, 10, canvas.width - 24, 30);

      ctx.fillStyle = "#e6edf7";
      ctx.font = "600 12px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "Goal: Collect golden shards & avoid red hazards   |   WASD / Arrows: Move   |   Hold SPACE: Time Offset   |   R: Restart",
        canvas.width / 2,
        25
      );
      ctx.restore();
    }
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

  playButton.addEventListener("click", () => resetGame(state.level));
  howToPlayButton.addEventListener("click", () => showMenuView("howTo"));
  levelSelectButton.addEventListener("click", () => showMenuView("levels"));
  howToBackButton.addEventListener("click", () => showMenuView("menu"));
  levelBackButton.addEventListener("click", () => showMenuView("menu"));

  levelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const selectedLevel = Number(btn.dataset.level) || 1;
      resetGame(selectedLevel);
    });
  });

  render();
  requestAnimationFrame(loop);
})();
