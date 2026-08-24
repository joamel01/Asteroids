/**
 * ASTEROIDS - Huvudspelloop och Tillståndshanterare
 */

class AsteroidsGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');

    // UI-element
    this.scoreDisplay = document.getElementById('score-display');
    this.highscoreDisplay = document.getElementById('highscore-display');
    this.waveDisplay = document.getElementById('wave-display');
    this.livesIcons = document.getElementById('lives-icons');
    this.powerupHud = document.getElementById('powerup-hud');
    this.startScreen = document.getElementById('start-screen');
    this.pauseScreen = document.getElementById('pause-screen');
    this.gameoverScreen = document.getElementById('gameover-screen');
    this.finalScore = document.getElementById('final-score');
    this.finalWave = document.getElementById('final-wave');
    this.newHighscoreMsg = document.getElementById('new-highscore-msg');
    this.btnSound = document.getElementById('btn-sound');
    this.btnCrt = document.getElementById('btn-crt');
    this.btnPause = document.getElementById('btn-pause');

    // Speltillstånd: 'START', 'PLAYING', 'PAUSED', 'GAMEOVER'
    this.state = 'START';
    this.score = 0;
    this.highscore = parseInt(localStorage.getItem('asteroids_highscore') || '0', 10);
    this.lives = 3;
    this.wave = 1;
    this.nextExtraLifeScore = 10000;

    // Spelobjekt
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.starfield = new Starfield(this.width, this.height);
    this.ship = new Ship(this.width / 2, this.height / 2);
    this.asteroids = [];
    this.bullets = [];
    this.powerups = [];
    this.shockwaves = [];
    this.ufo = null;
    this.particles = [];
    this.floatingTexts = [];

    // Timers & Triggers
    this.lastTime = performance.now();
    this.ufoTimer = 20;
    this.waveClearTimer = 0;
    this.respawnTimer = 0;
    this.rapidFireTimer = 0;

    // Hjärtpuls-ljud (Klassisk Asteroids Thump)
    this.heartbeatTimer = 0;
    this.heartbeatInterval = 1.2;
    this.heartbeatBeatLow = true;

    // Kontroller och Input-state (Kombinerar Tangentbord, Touch & Gamepad)
    this.kbKeys = { left: false, right: false, thrust: false, shoot: false, hyperspace: false };
    this.touchKeys = { left: false, right: false, thrust: false, shoot: false, hyperspace: false };
    this.gpKeys = { left: false, right: false, thrust: false, shoot: false, hyperspace: false };
    this.keys = { left: false, right: false, thrust: false, shoot: false, hyperspace: false };

    this.prevShoot = false;
    this.prevHyperspace = false;
    this.lastStartPressed = false;
    this.lastAnyPressed = false;

    this.initCanvas();
    this.initEvents();
    this.updateHUD();

    // Starta renderingsloopen
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  initCanvas() {
    const resize = () => {
      // Använd visualViewport för exakt mobilanpassning utan att knappar/adressfält klipper
      if (window.visualViewport) {
        this.width = window.visualViewport.width;
        this.height = window.visualViewport.height;
      } else {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
      }
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      if (this.starfield) this.starfield.resize(this.width, this.height);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 100));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', resize);
    }
    resize();
  }

  initEvents() {
    // Förhindra oavsiktlig scrolling/zooming på mobiler vid swipe
    document.addEventListener('touchmove', (e) => {
      if (e.target.closest('#game-container')) {
        e.preventDefault();
      }
    }, { passive: false });

    // Tangentbord
    window.addEventListener('keydown', (e) => {
      if (window.sounds) window.sounds.ensureContext();

      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        this.kbKeys.thrust = true;
        e.preventDefault();
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        this.kbKeys.left = true;
        e.preventDefault();
      }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        this.kbKeys.right = true;
        e.preventDefault();
      }
      if (e.code === 'Space') {
        this.kbKeys.shoot = true;
        e.preventDefault();
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown') {
        this.kbKeys.hyperspace = true;
        e.preventDefault();
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        this.togglePause();
        e.preventDefault();
      }
      if (e.code === 'KeyM') {
        this.toggleSound();
        e.preventDefault();
      }
      if (e.code === 'KeyC') {
        this.toggleCRT();
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.kbKeys.thrust = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.kbKeys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.kbKeys.right = false;
      if (e.code === 'Space') this.kbKeys.shoot = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown') this.kbKeys.hyperspace = false;
    });

    // Touch-knappar med stöd för touchcancel
    const bindTouch = (btnId, onDown, onUp) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (window.sounds) window.sounds.ensureContext();
        onDown();
      }, { passive: false });
      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        onUp();
      }, { passive: false });
      btn.addEventListener('touchcancel', (e) => {
        e.preventDefault();
        onUp();
      }, { passive: false });
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (window.sounds) window.sounds.ensureContext();
        onDown();
      });
      btn.addEventListener('mouseup', (e) => {
        e.preventDefault();
        onUp();
      });
    };

    bindTouch('btn-touch-left', () => this.touchKeys.left = true, () => this.touchKeys.left = false);
    bindTouch('btn-touch-right', () => this.touchKeys.right = true, () => this.touchKeys.right = false);
    bindTouch('btn-touch-thrust', () => this.touchKeys.thrust = true, () => this.touchKeys.thrust = false);
    bindTouch('btn-touch-fire', () => this.touchKeys.shoot = true, () => this.touchKeys.shoot = false);
    bindTouch('btn-touch-hyperspace', () => this.touchKeys.hyperspace = true, () => this.touchKeys.hyperspace = false);

    // Gamepad anslutning
    window.addEventListener('gamepadconnected', (e) => {
      console.log('Gamepad ansluten till Asteroids:', e.gamepad.id);
      if (window.sounds) window.sounds.ensureContext();
    });

    // Knappar i gränssnittet
    document.getElementById('btn-start').addEventListener('click', () => this.startGame());
    document.getElementById('btn-resume').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-restart').addEventListener('click', () => this.startGame());

    this.btnSound.addEventListener('click', () => this.toggleSound());
    this.btnCrt.addEventListener('click', () => this.toggleCRT());
    this.btnPause.addEventListener('click', () => this.togglePause());
  }

  toggleSound() {
    if (window.sounds) {
      const muted = window.sounds.toggleMute();
      this.btnSound.textContent = muted ? '🔇' : '🔊';
    }
  }

  toggleCRT() {
    const crt = document.getElementById('crt-overlay');
    const scanlines = document.getElementById('scanlines');
    const isEnabled = crt.classList.toggle('crt-enabled');
    scanlines.classList.toggle('scanlines-enabled');
    this.btnCrt.classList.toggle('active', isEnabled);
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.pauseScreen.classList.add('active');
      if (window.sounds) {
        window.sounds.setThrust(false);
        window.sounds.setSaucerSound(false);
      }
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.pauseScreen.classList.remove('active');
      this.lastTime = performance.now();
    }
  }

  startGame() {
    if (window.sounds) window.sounds.ensureContext();
    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.nextExtraLifeScore = 10000;
    this.asteroids = [];
    this.bullets = [];
    this.powerups = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.ufo = null;
    this.ufoTimer = 18;
    this.waveClearTimer = 0;
    this.respawnTimer = 0;
    this.rapidFireTimer = 0;

    this.ship.reset(this.width / 2, this.height / 2);
    this.spawnAsteroidWave();

    this.startScreen.classList.remove('active');
    this.pauseScreen.classList.remove('active');
    this.gameoverScreen.classList.remove('active');
    this.state = 'PLAYING';
    this.lastTime = performance.now();
    this.updateHUD();
  }

  spawnAsteroidWave() {
    this.asteroids = [];
    const count = Math.min(4 + (this.wave - 1) * 2, 11);
    const speedMult = 1 + (this.wave - 1) * 0.12;

    for (let i = 0; i < count; i++) {
      let x, y, dist;
      do {
        x = Math.random() * this.width;
        y = Math.random() * this.height;
        dist = Math.hypot(x - this.ship.x, y - this.ship.y);
      } while (dist < 180);

      this.asteroids.push(new Asteroid(x, y, 'large', speedMult));
    }
  }

  maybeSpawnPowerUp(x, y, chance = 0.15) {
    if (Math.random() < chance) {
      this.powerups.push(new PowerUp(x, y));
    }
  }

  shootBullet() {
    if (!this.ship.alive) return;

    const isTriple = this.ship.powerUps.triple > 0;
    const isRapid = this.ship.powerUps.rapid > 0;
    const maxBullets = (isTriple || isRapid) ? 14 : 4;

    const playerBullets = this.bullets.filter(b => !b.isEnemy);
    if (playerBullets.length >= maxBullets) return;

    const noseX = this.ship.x + Math.cos(this.ship.angle) * (this.ship.radius + 4);
    const noseY = this.ship.y + Math.sin(this.ship.angle) * (this.ship.radius + 4);

    if (isTriple) {
      // 3 laserskott i spridningsvinkel
      this.bullets.push(new Bullet(noseX, noseY, this.ship.angle - 0.22, false));
      this.bullets.push(new Bullet(noseX, noseY, this.ship.angle, false));
      this.bullets.push(new Bullet(noseX, noseY, this.ship.angle + 0.22, false));
    } else {
      this.bullets.push(new Bullet(noseX, noseY, this.ship.angle, false));
    }

    if (window.sounds) window.sounds.laser();
  }

  triggerSmartBomb() {
    if (window.sounds) window.sounds.smartBomb();
    this.shockwaves.push(new Shockwave(this.ship.x, this.ship.y));

    const speedMult = 1 + (this.wave - 1) * 0.12;

    // Förstör eller splittra alla asteroider
    const newAsteroids = [];
    for (let a of this.asteroids) {
      this.addScore(a.points, a.x, a.y);
      for (let p = 0; p < 15; p++) {
        this.particles.push(new Particle(a.x, a.y, '#ff3366', 1.0));
      }
      const split = a.split(speedMult);
      newAsteroids.push(...split);
    }
    this.asteroids = newAsteroids;

    // Förstör UFO om aktivt
    if (this.ufo && this.ufo.alive) {
      this.addScore(this.ufo.points, this.ufo.x, this.ufo.y);
      for (let p = 0; p < 30; p++) {
        this.particles.push(new Particle(this.ufo.x, this.ufo.y, '#ff3366', 1.5));
      }
      this.ufo.alive = false;
      this.ufo = null;
      if (window.sounds) window.sounds.setSaucerSound(false);
    }
  }

  triggerHyperspace() {
    if (window.sounds) window.sounds.hyperspace();
    this.ship.hyperspace(this.width, this.height, this.particles);

    // Liten risk att teleportera in i en asteroid
    this.asteroids.forEach(a => {
      if (Math.hypot(a.x - this.ship.x, a.y - this.ship.y) < a.radius + this.ship.radius) {
        this.killShip();
      }
    });
  }

  killShip() {
    if (!this.ship.alive || this.ship.invulnerableTimer > 0) return;

    this.ship.alive = false;
    this.lives--;
    this.updateHUD();

    if (window.sounds) {
      window.sounds.setThrust(false);
      window.sounds.explosion('ship');
    }

    // Partiklar
    for (let i = 0; i < 40; i++) {
      this.particles.push(new Particle(this.ship.x, this.ship.y, '#00f3ff', 1.8));
    }
    for (let i = 0; i < 20; i++) {
      this.particles.push(new Particle(this.ship.x, this.ship.y, '#ffffff', 1.2));
    }

    if (this.lives > 0) {
      this.respawnTimer = 2.0;
    } else {
      this.gameOver();
    }
  }

  gameOver() {
    this.state = 'GAMEOVER';
    if (window.sounds) window.sounds.setSaucerSound(false);

    const isNewHigh = this.score > this.highscore;
    if (isNewHigh) {
      this.highscore = this.score;
      localStorage.setItem('asteroids_highscore', this.highscore.toString());
      this.newHighscoreMsg.classList.remove('hidden');
    } else {
      this.newHighscoreMsg.classList.add('hidden');
    }

    this.finalScore.textContent = this.score;
    this.finalWave.textContent = this.wave;
    this.updateHUD();

    setTimeout(() => {
      this.gameoverScreen.classList.add('active');
    }, 1000);
  }

  addScore(pts, x, y) {
    this.score += pts;
    this.floatingTexts.push(new FloatingText(x, y, `+${pts}`, pts >= 200 ? '#ffe600' : '#39ff14'));

    // Extra liv vid var 10,000 poäng
    if (this.score >= this.nextExtraLifeScore) {
      this.lives++;
      this.nextExtraLifeScore += 10000;
      this.floatingTexts.push(new FloatingText(this.ship.x, this.ship.y - 20, 'EXTRA LIV!', '#ffe600'));
      if (window.sounds) window.sounds.extraLife();
    }

    if (this.score > this.highscore) {
      this.highscore = this.score;
    }
    this.updateHUD();
  }

  updateHUD() {
    this.scoreDisplay.textContent = this.score.toString().padStart(2, '0');
    this.highscoreDisplay.textContent = this.highscore.toString().padStart(2, '0');
    this.waveDisplay.textContent = this.wave;

    // Rendera liv-ikoner
    this.livesIcons.innerHTML = '';
    for (let i = 0; i < Math.max(0, this.lives); i++) {
      const icon = document.createElement('span');
      icon.className = 'ship-icon';
      this.livesIcons.appendChild(icon);
    }

    // Rendera aktiva power-ups i HUD
    if (this.powerupHud) {
      let hudHTML = '';
      const p = this.ship.powerUps;

      if (p.triple > 0) {
        hudHTML += `<div class="p-hud-item glow-cyan"><span class="p-badge p-cyan">[3]</span> TRIPLE SHOT <span class="time">${Math.ceil(p.triple)}s</span></div>`;
      }
      if (p.rapid > 0) {
        hudHTML += `<div class="p-hud-item glow-green"><span class="p-badge p-green">[R]</span> RAPID FIRE <span class="time">${Math.ceil(p.rapid)}s</span></div>`;
      }
      if (p.shield > 0) {
        hudHTML += `<div class="p-hud-item" style="color:#b026ff;"><span class="p-badge p-purple">[S]</span> FORCE SHIELD <span class="time">${Math.ceil(p.shield)}s</span></div>`;
      }
      if (p.timewarp > 0) {
        hudHTML += `<div class="p-hud-item glow-yellow"><span class="p-badge p-yellow">[T]</span> TIME WARP <span class="time">${Math.ceil(p.timewarp)}s</span></div>`;
      }

      this.powerupHud.innerHTML = hudHTML;
    }
  }

  update(dt) {
    this.starfield.update(dt, this.width, this.height);

    if (this.state !== 'PLAYING') return;

    // Time Warp faktor (saktar ner fiender och asteroider)
    const timeWarpFactor = this.ship.powerUps.timewarp > 0 ? 0.35 : 1.0;

    // Skeppsstyrning & Eld
    if (this.ship.alive) {
      if (this.keys.left) this.ship.rotate(-1);
      else if (this.keys.right) this.ship.rotate(1);
      else this.ship.rotate(0);

      this.ship.thrust(this.keys.thrust);
      if (window.sounds) window.sounds.setThrust(this.keys.thrust);
      this.ship.update(dt, this.width, this.height, this.particles);

      // Snabbeld (Rapid Fire automatik)
      if (this.ship.powerUps.rapid > 0 && this.keys.shoot) {
        this.rapidFireTimer -= dt;
        if (this.rapidFireTimer <= 0) {
          this.shootBullet();
          this.rapidFireTimer = 0.11; // 9 skott per sekund!
        }
      }
    } else {
      // Respawn hantering
      if (this.respawnTimer > 0) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) {
          this.ship.reset(this.width / 2, this.height / 2);
        }
      }
    }

    // Uppdatera asteroider (med ev Time Warp)
    this.asteroids.forEach(a => a.update(dt * timeWarpFactor, this.width, this.height));

    // Uppdatera skott
    this.bullets.forEach(b => b.update(dt, this.width, this.height));
    this.bullets = this.bullets.filter(b => b.life > 0);

    // Uppdatera Power-ups
    this.powerups.forEach(p => p.update(dt, this.width, this.height));
    this.powerups = this.powerups.filter(p => p.life > 0);

    // Uppdatera Chockvågor
    this.shockwaves.forEach(sw => sw.update(dt));
    this.shockwaves = this.shockwaves.filter(sw => sw.alive);

    // Uppdatera UFO
    if (this.ufo) {
      this.ufo.update(dt * timeWarpFactor, this.width, this.height, this.ship, this.bullets);
      if (!this.ufo.alive) {
        this.ufo = null;
        if (window.sounds) window.sounds.setSaucerSound(false);
      }
    } else {
      // Spawn UFO
      this.ufoTimer -= dt;
      if (this.ufoTimer <= 0) {
        const isSmall = this.wave >= 3 && Math.random() > 0.4;
        this.ufo = new UFO(this.width, this.height, isSmall);
        this.ufoTimer = Math.random() * 20 + 15;
        if (window.sounds) window.sounds.setSaucerSound(true, isSmall);
      }
    }

    // Uppdatera partiklar & text
    this.particles.forEach(p => p.update(dt));
    this.particles = this.particles.filter(p => p.life > 0);

    this.floatingTexts.forEach(t => t.update(dt));
    this.floatingTexts = this.floatingTexts.filter(t => t.life > 0);

    // Uppdatera HUD timers
    this.updateHUD();

    // Hjärtpuls-ljud som ökar med färre asteroider
    const totalAsteroids = this.asteroids.length;
    if (totalAsteroids > 0) {
      this.heartbeatInterval = Math.max(0.25, 0.3 + (totalAsteroids / 15) * 0.9);
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= this.heartbeatInterval) {
        this.heartbeatTimer = 0;
        if (window.sounds) window.sounds.heartbeat(this.heartbeatBeatLow);
        this.heartbeatBeatLow = !this.heartbeatBeatLow;
      }
    }

    // Kollisionsdetektering
    this.checkCollisions();

    // Kontrollera om vågen är avklarad
    if (this.asteroids.length === 0 && !this.ufo) {
      this.waveClearTimer += dt;
      if (this.waveClearTimer >= 1.5) {
        this.wave++;
        this.waveClearTimer = 0;
        this.floatingTexts.push(new FloatingText(this.width / 2, this.height / 2, `VÅG ${this.wave}`, '#00f3ff'));
        this.spawnAsteroidWave();
        this.updateHUD();
      }
    }
  }

  checkCollisions() {
    const speedMult = 1 + (this.wave - 1) * 0.12;

    // 1. Spelarskott mot Asteroider
    for (let bIdx = this.bullets.length - 1; bIdx >= 0; bIdx--) {
      const b = this.bullets[bIdx];
      if (b.isEnemy) continue;

      for (let aIdx = this.asteroids.length - 1; aIdx >= 0; aIdx--) {
        const a = this.asteroids[aIdx];
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius + b.radius) {
          // Träff!
          this.bullets.splice(bIdx, 1);
          const newAsteroids = a.split(speedMult);
          this.asteroids.splice(aIdx, 1, ...newAsteroids);

          this.addScore(a.points, a.x, a.y);
          if (window.sounds) window.sounds.explosion(a.size);

          // Slumpa powerup drop
          const dropChance = a.size === 'large' ? 0.20 : 0.12;
          this.maybeSpawnPowerUp(a.x, a.y, dropChance);

          // Partiklar
          for (let p = 0; p < 15; p++) {
            this.particles.push(new Particle(a.x, a.y, '#e0f8ff', 0.8));
          }
          break;
        }
      }
    }

    // 2. Skott mot UFO
    if (this.ufo && this.ufo.alive) {
      for (let bIdx = this.bullets.length - 1; bIdx >= 0; bIdx--) {
        const b = this.bullets[bIdx];
        if (b.isEnemy) continue;

        if (Math.hypot(b.x - this.ufo.x, b.y - this.ufo.y) < this.ufo.radius + b.radius) {
          this.bullets.splice(bIdx, 1);
          this.addScore(this.ufo.points, this.ufo.x, this.ufo.y);
          if (window.sounds) {
            window.sounds.explosion('large');
            window.sounds.setSaucerSound(false);
          }
          // UFO garanterar hög chans för power-up!
          this.maybeSpawnPowerUp(this.ufo.x, this.ufo.y, 0.75);

          for (let p = 0; p < 25; p++) {
            this.particles.push(new Particle(this.ufo.x, this.ufo.y, this.ufo.color, 1.2));
          }
          this.ufo.alive = false;
          this.ufo = null;
          break;
        }
      }
    }

    // 3. Spelare plockar upp Power-ups
    if (this.ship.alive) {
      for (let pIdx = this.powerups.length - 1; pIdx >= 0; pIdx--) {
        const p = this.powerups[pIdx];
        if (Math.hypot(this.ship.x - p.x, this.ship.y - p.y) < this.ship.radius + p.radius) {
          // Plocka upp power-up!
          if (window.sounds) window.sounds.powerUpPickup();
          this.floatingTexts.push(new FloatingText(p.x, p.y, `+${p.name}!`, p.color));

          if (p.type === 'bomb') {
            this.triggerSmartBomb();
          } else {
            this.ship.powerUps[p.type] = p.duration;
          }

          // Upplocknings-partiklar
          for (let i = 0; i < 20; i++) {
            this.particles.push(new Particle(p.x, p.y, p.color, 1.0));
          }

          this.powerups.splice(pIdx, 1);
          this.updateHUD();
        }
      }
    }

    // 4. Spelare mot Asteroider
    if (this.ship.alive && this.ship.invulnerableTimer <= 0) {
      for (let aIdx = this.asteroids.length - 1; aIdx >= 0; aIdx--) {
        const a = this.asteroids[aIdx];
        if (Math.hypot(this.ship.x - a.x, this.ship.y - a.y) < this.ship.radius + a.radius * 0.85) {
          // Om aktiv kraftsköld: absorbera smällen och förstör asteroiden!
          if (this.ship.powerUps.shield > 0) {
            this.ship.powerUps.shield = 0;
            this.ship.invulnerableTimer = 1.2; // Kort osårbarhet
            if (window.sounds) window.sounds.shieldHit();

            this.floatingTexts.push(new FloatingText(this.ship.x, this.ship.y - 20, 'SKÖLDEN BRÖTS!', '#b026ff'));
            const newAsteroids = a.split(speedMult);
            this.asteroids.splice(aIdx, 1, ...newAsteroids);
            this.addScore(a.points, a.x, a.y);
            for (let p = 0; p < 25; p++) {
              this.particles.push(new Particle(this.ship.x, this.ship.y, '#b026ff', 1.0));
            }
          } else {
            this.killShip();
          }
          break;
        }
      }
    }

    // 5. Spelare mot Fiendeskott & UFO
    if (this.ship.alive && this.ship.invulnerableTimer <= 0) {
      // Fiendeskott
      for (let bIdx = this.bullets.length - 1; bIdx >= 0; bIdx--) {
        const b = this.bullets[bIdx];
        if (!b.isEnemy) continue;

        if (Math.hypot(this.ship.x - b.x, this.ship.y - b.y) < this.ship.radius + b.radius) {
          this.bullets.splice(bIdx, 1);

          if (this.ship.powerUps.shield > 0) {
            this.ship.powerUps.shield = 0;
            this.ship.invulnerableTimer = 1.2;
            if (window.sounds) window.sounds.shieldHit();
            this.floatingTexts.push(new FloatingText(this.ship.x, this.ship.y - 20, 'SKÖLDEN BRÖTS!', '#b026ff'));
            for (let p = 0; p < 20; p++) {
              this.particles.push(new Particle(this.ship.x, this.ship.y, '#b026ff', 1.0));
            }
          } else {
            this.killShip();
          }
          break;
        }
      }

      // UFO kollision
      if (this.ufo && this.ufo.alive) {
        if (Math.hypot(this.ship.x - this.ufo.x, this.ship.y - this.ufo.y) < this.ship.radius + this.ufo.radius) {
          if (this.ship.powerUps.shield > 0) {
            this.ship.powerUps.shield = 0;
            this.ship.invulnerableTimer = 1.2;
            if (window.sounds) window.sounds.shieldHit();
            this.floatingTexts.push(new FloatingText(this.ship.x, this.ship.y - 20, 'SKÖLDEN BRÖTS!', '#b026ff'));
            this.ufo.alive = false;
            this.ufo = null;
            if (window.sounds) window.sounds.setSaucerSound(false);
          } else {
            this.killShip();
          }
        }
      }
    }
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    // Stjärnor
    this.starfield.draw(this.ctx);

    // Chockvågor från bomber
    this.shockwaves.forEach(sw => sw.draw(this.ctx));

    // Partiklar
    this.particles.forEach(p => p.draw(this.ctx));

    // Power-ups i rymden
    this.powerups.forEach(p => p.draw(this.ctx));

    // Asteroider
    this.asteroids.forEach(a => a.draw(this.ctx));

    // UFO
    if (this.ufo) this.ufo.draw(this.ctx);

    // Skott
    this.bullets.forEach(b => b.draw(this.ctx));

    // Skepp
    this.ship.draw(this.ctx);

    // Flytande texter
    this.floatingTexts.forEach(t => t.draw(this.ctx));
  }

  pollGamepad() {
    this.gpKeys = { left: false, right: false, thrust: false, shoot: false, hyperspace: false };
    if (!navigator.getGamepads) return;
    const gamepads = navigator.getGamepads();
    if (!gamepads) return;

    let anyButtonPressed = false;
    let btnStartPressed = false;

    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (!gp || !gp.connected) continue;

      const isPressed = (btnIndex) => {
        if (!gp.buttons || !gp.buttons[btnIndex]) return false;
        const b = gp.buttons[btnIndex];
        return typeof b === 'object' ? b.pressed : b > 0.5;
      };

      for (let b = 0; b < gp.buttons.length; b++) {
        if (isPressed(b)) {
          anyButtonPressed = true;
          break;
        }
      }

      // Styrning: D-Pad och Analogspak (stöd för XInput och DirectInput)
      const ax0 = gp.axes && gp.axes[0] !== undefined ? gp.axes[0] : 0;
      const ax1 = gp.axes && gp.axes[1] !== undefined ? gp.axes[1] : 0;
      const ax4 = gp.axes && gp.axes[4] !== undefined ? gp.axes[4] : 0;
      const ax5 = gp.axes && gp.axes[5] !== undefined ? gp.axes[5] : 0;

      const dpadLeft = isPressed(14) || ax0 < -0.3 || ax4 < -0.3;
      const dpadRight = isPressed(15) || ax0 > 0.3 || ax4 > 0.3;
      const dpadThrust = isPressed(12) || ax1 < -0.3 || ax5 < -0.3 || isPressed(7); // DPad Upp, Spak Upp, RT
      const dpadHyperspace = isPressed(13) || ax1 > 0.3 || ax5 > 0.3 || isPressed(3) || isPressed(4) || isPressed(6); // Hyperspace (Y, L1, L2, Ned)

      // Skjut: A (0), B (1), X (2), R1 (5)
      const btnShoot = isPressed(0) || isPressed(1) || isPressed(2) || isPressed(5);

      // Startknapp
      if (isPressed(9) || isPressed(8) || isPressed(6) || isPressed(10) || isPressed(11)) {
        btnStartPressed = true;
      }

      if (dpadLeft) this.gpKeys.left = true;
      if (dpadRight) this.gpKeys.right = true;
      if (dpadThrust) this.gpKeys.thrust = true;
      if (btnShoot) this.gpKeys.shoot = true;
      if (dpadHyperspace) this.gpKeys.hyperspace = true;
    }

    if (btnStartPressed && !this.lastStartPressed) {
      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        this.togglePause();
      }
    }

    if (anyButtonPressed && !this.lastAnyPressed) {
      if (window.sounds) window.sounds.ensureContext();
      if (this.state === 'START' || this.state === 'GAMEOVER') {
        this.startGame();
      }
    }

    this.lastStartPressed = btnStartPressed;
    this.lastAnyPressed = anyButtonPressed;
  }

  gameLoop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
    this.lastTime = timestamp;

    // 1. Polla gamepad
    this.pollGamepad();

    // 2. Kombinera inmatningar
    this.keys.left = this.kbKeys.left || this.touchKeys.left || this.gpKeys.left;
    this.keys.right = this.kbKeys.right || this.touchKeys.right || this.gpKeys.right;
    this.keys.thrust = this.kbKeys.thrust || this.touchKeys.thrust || this.gpKeys.thrust;
    this.keys.shoot = this.kbKeys.shoot || this.touchKeys.shoot || this.gpKeys.shoot;
    this.keys.hyperspace = this.kbKeys.hyperspace || this.touchKeys.hyperspace || this.gpKeys.hyperspace;

    // 3. Trigga skott och hyperspace vid nertryckning (Edge trigger)
    if (this.keys.shoot && !this.prevShoot && this.state === 'PLAYING') {
      this.shootBullet();
    }
    this.prevShoot = this.keys.shoot;

    if (this.keys.hyperspace && !this.prevHyperspace && this.state === 'PLAYING' && this.ship.alive) {
      this.triggerHyperspace();
    }
    this.prevHyperspace = this.keys.hyperspace;

    // 4. Uppdatera och rita
    this.update(dt);
    this.draw();

    requestAnimationFrame((t) => this.gameLoop(t));
  }
}

// Starta när fönstret laddats
window.addEventListener('DOMContentLoaded', () => {
  window.game = new AsteroidsGame();
});
