(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levelEl = document.getElementById("levelValue");
  const timerEl = document.getElementById("timerValue");
  const scoreEl = document.getElementById("scoreValue");
  const progressEl = document.getElementById("progressValue");
  const offsetStatusEl = document.getElementById("offsetStatus");
  const energyFillEl = document.getElementById("energyFill");
  const hintButton = document.getElementById("hintButton");
  const muteButton = document.getElementById("muteButton");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlaySubtitleEl = document.getElementById("overlaySubtitle");
  const menuViewEl = document.getElementById("menuView");
  const howToPlayViewEl = document.getElementById("howToPlayView");
  const levelSelectViewEl = document.getElementById("levelSelectView");
  const winViewEl = document.getElementById("winView");
  const retryViewEl = document.getElementById("retryView");
  const playButton = document.getElementById("playButton");
  const howToPlayButton = document.getElementById("howToPlayButton");
  const levelSelectButton = document.getElementById("levelSelectButton");
  const howToBackButton = document.getElementById("howToBackButton");
  const levelBackButton = document.getElementById("levelBackButton");
  const nextLevelButton = document.getElementById("nextLevelButton");
  const winRestartButton = document.getElementById("winRestartButton");
  const winMenuButton = document.getElementById("winMenuButton");
  const retryRestartButton = document.getElementById("retryRestartButton");
  const retryMenuButton = document.getElementById("retryMenuButton");
  const levelButtons = document.querySelectorAll(".level-btn");

  const keys = new Set();

  const state = {
    running: false,
    gameOver: false,
    showHint: false,
    muted: false,
    level: 1,
    score: 0,
    energy: 100,
    maxEnergy: 100,
    offsetActive: false,
    lastTime: 0,
    elapsed: 0,
    echoDelay: 0.8,
    history: [],
    echo: {
      active: false,
      x: 140,
      y: 440,
    },
    echo2: {
      active: false,
      x: 140,
      y: 440,
    },
    player: {
      x: 140,
      y: 440,
      vx: 0,
      vy: 0,
      radius: 14,
      speed: 280,
      accel: 1800,
      friction: 1600,
      jumpForce: -620,
      gravity: 1150,
      grounded: false,
      coyoteTimer: 0,
    },
    goal: {
      x: 545,
      y: 122,
      radius: 18,
      pulse: 0,
    },
    plate: {
      x: 370,
      y: 262,
      w: 60,
      h: 8,
      pressed: false,
    },
    gate: {
      x: 470,
      y: 90,
      w: 14,
      h: 60,
      open: false,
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
    obstacles: [
      { x: 250, y: 315, w: 46, h: 14, vx: 110, minX: 160, maxX: 590 },
      { x: 350, y: 195, w: 46, h: 14, vx: -130, minX: 200, maxX: 560 },
    ],
    hazards: [],
  };

  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.08, endFreq = null) {
    if (state.muted) return;
    try {
      const ctxAudio = getAudioCtx();
      if (!ctxAudio) return;
      if (ctxAudio.state === "suspended") {
        ctxAudio.resume();
      }
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctxAudio.currentTime);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, ctxAudio.currentTime + duration);
      }
      gain.gain.setValueAtTime(gainVal, ctxAudio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctxAudio.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      osc.start();
      osc.stop(ctxAudio.currentTime + duration);
    } catch (_) {
      // Ignore audio errors on restricted browsers
    }
  }

  function playClick() {
    playTone(520, 0.06, "triangle", 0.07, 680);
  }

  function playJump() {
    playTone(240, 0.14, "sine", 0.08, 520);
  }

  function playWin() {
    playTone(440, 0.12, "triangle", 0.09);
    setTimeout(() => playTone(554, 0.12, "triangle", 0.09), 110);
    setTimeout(() => playTone(659, 0.22, "triangle", 0.1), 220);
  }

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
        trail: [],
      });
    }
    return hazards;
  }

  function resetGame(level = state.level) {
    keys.clear();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    state.level = level;
    state.running = true;
    state.gameOver = false;
    state.lastTime = 0;
    state.score = 0;
    state.energy = state.maxEnergy;
    state.offsetActive = false;
    state.elapsed = 0;
    state.history = [];
    state.echo.active = false;
    state.echo2.active = false;
    state.plate.pressed = false;
    state.gate.open = false;
    state.player.x = 140;
    state.player.y = canvas.height - state.player.radius - 10;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.grounded = false;

    if (state.level === 1) {
      state.echoDelay = 0.8;
      state.hazards = [];
      state.obstacles = [];
    } else {
      state.level = 2;
      state.echoDelay = 0.95;
      state.hazards = createHazards(2);
      state.obstacles = [
        { x: 240, y: 315, w: 46, h: 14, vx: 85, minX: 160, maxX: 590, trail: [] },
        { x: 380, y: 195, w: 46, h: 14, vx: -95, minX: 200, maxX: 560, trail: [] },
        { x: 180, y: 410, w: 54, h: 14, vx: 75, minX: 100, maxX: 680, trail: [] },
      ];
    }

    spawnShard();
    overlayEl.classList.add("hidden");
    updateHud();
  }

  function showMenuView(view) {
    menuViewEl.classList.toggle("hidden", view !== "menu");
    howToPlayViewEl.classList.toggle("hidden", view !== "howTo");
    levelSelectViewEl.classList.toggle("hidden", view !== "levels");
    winViewEl.classList.toggle("hidden", view !== "win");
    retryViewEl.classList.toggle("hidden", view !== "retry");
  }

  function winLevel() {
    state.running = false;
    state.score += 50;
    playWin();
    updateHud();
    if (state.level < 2) {
      overlayTitleEl.textContent = "LEVEL 1 COMPLETE!";
      nextLevelButton.textContent = "Next Level";
    } else {
      overlayTitleEl.textContent = "GAME COMPLETE!";
      progressEl.textContent = "100%";
      nextLevelButton.textContent = "Play Again (Level 1)";
    }
    overlaySubtitleEl.textContent = `Time: ${state.elapsed.toFixed(1)}s  |  Score: ${state.score}`;
    showMenuView("win");
    overlayEl.classList.remove("hidden");
  }

  function endGame() {
    state.running = false;
    state.gameOver = true;
    overlayTitleEl.textContent = "TIMELINE FRACTURED";
    overlaySubtitleEl.textContent = `Level ${state.level} — Final Score: ${state.score}.`;
    showMenuView("retry");
    overlayEl.classList.remove("hidden");
  }

  function updateHud() {
    levelEl.textContent = `${state.level}/2`;
    timerEl.textContent = `${state.elapsed.toFixed(1)}s`;
    scoreEl.textContent = String(state.score);
    const progressPct = Math.round(((state.level - 1) / 2) * 100);
    progressEl.textContent = `${progressPct}%`;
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
    state.elapsed += dt;
    state.goal.pulse += dt * 4;

    const p = state.player;
    let moveX = 0;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) moveX -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) moveX += 1;

    // Smooth horizontal acceleration & deceleration
    if (moveX !== 0) {
      p.vx += moveX * p.accel * dt;
      if (Math.abs(p.vx) > p.speed) {
        p.vx = moveX * p.speed;
      }
    } else {
      const decel = p.friction * dt;
      if (Math.abs(p.vx) <= decel) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * decel;
      }
    }

    if (p.grounded) {
      p.coyoteTimer = 0.1;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if ((keys.has("KeyW") || keys.has("ArrowUp")) && p.coyoteTimer > 0) {
      p.vy = p.jumpForce;
      p.grounded = false;
      p.coyoteTimer = 0;
      playJump();
    }

    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    const prevBottom = p.y + p.radius;
    p.y += p.vy * dt;
    p.grounded = false;

    // Platform collisions (landing on top)
    for (const plat of state.platforms) {
      const withinX = p.x + p.radius * 0.6 > plat.x && p.x - p.radius * 0.6 < plat.x + plat.w;
      if (p.vy >= 0 && withinX && prevBottom <= plat.y + 6 && p.y + p.radius >= plat.y) {
        p.y = plat.y - p.radius;
        p.vy = 0;
        p.grounded = true;
      }
    }

    // Floor & wall bounds
    if (p.y + p.radius >= canvas.height) {
      p.y = canvas.height - p.radius;
      p.vy = 0;
      p.grounded = true;
    }
    p.x = Math.max(p.radius, Math.min(canvas.width - p.radius, p.x));
    p.y = Math.max(p.radius, p.y);

    // Record movement history & replay Time Echoes after delay
    state.history.push({ x: p.x, y: p.y, t: state.elapsed });
    const maxHistoryTime = state.elapsed - 1.8;
    while (state.history.length > 1 && state.history[1].t <= maxHistoryTime) {
      state.history.shift();
    }

    const sampleHistory = (delay) => {
      const target = state.elapsed - delay;
      for (let i = state.history.length - 1; i >= 0; i--) {
        if (state.history[i].t <= target) return state.history[i];
      }
      return null;
    };

    const e1 = sampleHistory(state.echoDelay);
    if (e1) {
      state.echo.active = true;
      state.echo.x = e1.x;
      state.echo.y = e1.y;
    }

    const e2 = state.level >= 2 ? sampleHistory(1.6) : null;
    if (e2) {
      state.echo2.active = true;
      state.echo2.x = e2.x;
      state.echo2.y = e2.y;
    }

    // Moving obstacles with simple AABB-circle collision detection (disabled in Tutorial Level 1)
    if (state.level > 1) {
      for (const obs of state.obstacles) {
        obs.x += obs.vx * dt * worldScale;
        if (obs.x <= obs.minX || obs.x + obs.w >= obs.maxX) {
          obs.vx *= -1;
          obs.x = Math.max(obs.minX, Math.min(obs.maxX - obs.w, obs.x));
        }

        const closestX = Math.max(obs.x, Math.min(p.x, obs.x + obs.w));
        const closestY = Math.max(obs.y, Math.min(p.y, obs.y + obs.h));
        const distX = p.x - closestX;
        const distY = p.y - closestY;
        if (distX * distX + distY * distY < p.radius * p.radius) {
          endGame();
          return;
        }
      }
    }

    for (const h of state.hazards) {
      h.trail.push({ x: h.x, y: h.y });
      if (h.trail.length > 24) {
        h.trail.shift();
      }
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

    // Check if player or delayed Time Echo is pressing the Pressure Plate
    const onPlate = (ent) =>
      ent.x + p.radius > state.plate.x &&
      ent.x - p.radius < state.plate.x + state.plate.w &&
      Math.abs(ent.y + p.radius - state.plate.y) < 16;

    state.plate.pressed =
      onPlate(p) ||
      (state.echo.active && onPlate(state.echo)) ||
      (state.echo2.active && onPlate(state.echo2));
    state.gate.open = state.plate.pressed;

    // Block player at Temporal Gate if closed
    if (!state.gate.open) {
      const g = state.gate;
      if (
        p.x + p.radius > g.x &&
        p.x - p.radius < g.x + g.w &&
        p.y + p.radius > g.y &&
        p.y - p.radius < g.y + g.h
      ) {
        p.x = g.x - p.radius;
        p.vx = Math.min(0, p.vx);
      }
    }

    // Goal point check (only reachable when gate is open)
    const goalDist = Math.hypot(
      state.player.x - state.goal.x,
      state.player.y - state.goal.y
    );
    if (state.gate.open && goalDist < state.player.radius + state.goal.radius) {
      winLevel();
      return;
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

    // Pressure Plate (activated by player or delayed Time Echo)
    ctx.save();
    ctx.shadowColor = state.plate.pressed ? "#00ffaa" : "#ffd166";
    ctx.shadowBlur = 12;
    ctx.fillStyle = state.plate.pressed ? "#00ffaa" : "#ffd166";
    ctx.fillRect(state.plate.x, state.plate.y, state.plate.w, state.plate.h);
    ctx.restore();

    // Temporal Gate blocking Goal
    ctx.save();
    if (state.gate.open) {
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = "#00ffaa";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(state.gate.x, state.gate.y, state.gate.w, state.gate.h);
    } else {
      ctx.shadowColor = "#ff3366";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "rgba(255, 51, 102, 0.75)";
      ctx.fillRect(state.gate.x, state.gate.y, state.gate.w, state.gate.h);
    }
    ctx.restore();

    // Glowing goal point
    const goalGlow = 16 + Math.sin(state.goal.pulse) * 6;
    ctx.save();
    ctx.shadowColor = "#00ffaa";
    ctx.shadowBlur = goalGlow;
    ctx.beginPath();
    ctx.arc(state.goal.x, state.goal.y, state.goal.radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 255, 170, 0.22)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#00ffaa";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(state.goal.x, state.goal.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    // Shard
    ctx.save();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(state.shard.x, state.shard.y, state.shard.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd166";
    ctx.fill();
    ctx.restore();

    // Moving obstacles (Levels 2+)
    if (state.level > 1) {
      for (const obs of state.obstacles) {
        ctx.save();
        ctx.shadowColor = "#ff6b35";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#ff6b35";
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 4);
        ctx.fill();
        ctx.restore();
      }
    }

    // Hazards & their glowing delayed copies
    // Moving obstacles with simple AABB-circle collision detection (disabled in Tutorial Level 1)
    if (state.level > 1) {
      for (const obs of state.obstacles) {
        obs.x += obs.vx * dt * worldScale;
        if (obs.x <= obs.minX || obs.x + obs.w >= obs.maxX) {
          obs.vx *= -1;
          obs.x = Math.max(obs.minX, Math.min(obs.maxX - obs.w, obs.x));
        }

        const closestX = Math.max(obs.x, Math.min(p.x, obs.x + obs.w));
        const closestY = Math.max(obs.y, Math.min(p.y, obs.y + obs.h));
        const distX = p.x - closestX;
        const distY = p.y - closestY;
        if (distX * distX + distY * distY < p.radius * p.radius) {
          endGame();
          return;
        }
      }
    }

    for (const h of state.hazards) {
      if (h.trail.length > 0) {
        const delayed = h.trail[0];
        ctx.save();
        ctx.globalAlpha = state.offsetActive ? 0.55 : 0.28;
        ctx.shadowColor = "#ff77aa";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(delayed.x, delayed.y, h.radius * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 51, 102, 0.35)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ff99cc";
        ctx.stroke();

        // Subtle temporal tether between delayed copy and live hazard
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(delayed.x, delayed.y);
        ctx.lineTo(h.x, h.y);
        ctx.strokeStyle = "rgba(255, 153, 204, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.shadowColor = "#ff3366";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ff3366";
      ctx.fill();
      ctx.restore();
    }

    // Time-delayed Echo (repeats previous movement after short delay)
    if (state.echo.active) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.shadowColor = "#a855f7";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(state.echo.x, state.echo.y, state.player.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#a855f7";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#e9d5ff";
      ctx.stroke();
      ctx.restore();
    }

    // Secondary Time-delayed Echo (Level 2+)
    if (state.echo2.active) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(state.echo2.x, state.echo2.y, state.player.radius * 0.9, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#bae6fd";
      ctx.stroke();
      ctx.restore();
    }

    // Player
    ctx.save();
    ctx.shadowColor = state.offsetActive ? "#ffffff" : "#00f0ff";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, state.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = state.offsetActive ? "#ffffff" : "#00f0ff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, state.player.radius * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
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

    // Puzzle Hint banner
    if (state.showHint) {
      ctx.save();
      ctx.fillStyle = "rgba(19, 26, 42, 0.9)";
      ctx.fillRect(40, canvas.height - 54, canvas.width - 80, 38);
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(40, canvas.height - 54, canvas.width - 80, 38);

      ctx.fillStyle = "#ffd166";
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "HINT: Step on the yellow Pressure Plate, then jump up to the Goal while your purple Time Echo holds it open!",
        canvas.width / 2,
        canvas.height - 35
      );
      ctx.restore();
    }
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min(0.05, Math.max(0, (timestamp - state.lastTime) / 1000));
    state.lastTime = timestamp;

    try {
      update(dt);
      render();
    } catch (err) {
      console.error("Game loop error:", err);
    }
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
    if (e.code === "KeyH") {
      state.showHint = !state.showHint;
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  playButton.addEventListener("click", () => {
    playClick();
    resetGame(state.level);
  });
  howToPlayButton.addEventListener("click", () => {
    playClick();
    showMenuView("howTo");
  });
  levelSelectButton.addEventListener("click", () => {
    playClick();
    showMenuView("levels");
  });
  howToBackButton.addEventListener("click", () => {
    playClick();
    showMenuView("menu");
  });
  levelBackButton.addEventListener("click", () => {
    playClick();
    showMenuView("menu");
  });
  nextLevelButton.addEventListener("click", () => {
    playClick();
    const nextLvl = state.level < 2 ? state.level + 1 : 1;
    resetGame(nextLvl);
  });
  winRestartButton.addEventListener("click", () => {
    playClick();
    resetGame(state.level);
  });
  winMenuButton.addEventListener("click", () => {
    playClick();
    overlayTitleEl.textContent = "TIME OFFSET";
    overlaySubtitleEl.textContent = "Shift time to outmaneuver hazards and collect temporal shards.";
    showMenuView("menu");
  });
  retryRestartButton.addEventListener("click", () => {
    playClick();
    resetGame(state.level);
  });
  retryMenuButton.addEventListener("click", () => {
    playClick();
    overlayTitleEl.textContent = "TIME OFFSET";
    overlaySubtitleEl.textContent = "Shift time to outmaneuver hazards and collect temporal shards.";
    showMenuView("menu");
  });
  hintButton.addEventListener("click", () => {
    playClick();
    state.showHint = !state.showHint;
  });
  muteButton.addEventListener("click", () => {
    state.muted = !state.muted;
    muteButton.textContent = state.muted ? "Sound: OFF" : "Sound: ON";
    if (!state.muted) playClick();
  });

  levelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      playClick();
      const selectedLevel = Number(btn.dataset.level) || 1;
      resetGame(selectedLevel);
    });
  });

  render();
  requestAnimationFrame(loop);
})();
