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
    this.ufo = null;
    this.particles = [];
    this.floatingTexts = [];

    // Timers & Triggers
    this.lastTime = performance.now();
    this.ufoTimer = 20; // Sekunder till första UFO
    this.waveClearTimer = 0;
    this.respawnTimer = 0;

    // Hjärtpuls-ljud (Klassisk Asteroids Thump)
    this.heartbeatTimer = 0;
    this.heartbeatInterval = 1.2;
    this.heartbeatBeatLow = true;

    // Kontroller och Input-state
    this.keys = {
      left: false,
      right: false,
      thrust: false,
      shoot: false,
      hyperspace: false
    };
    this.canShoot = true;
    this.canHyperspace = true;

    this.initCanvas();
    this.initEvents();
    this.updateHUD();

    // Starta renderingsloopen
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  initCanvas() {
    const resize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      if (this.starfield) this.starfield.resize(this.width, this.height);
    };
    window.addEventListener('resize', resize);
    resize();
  }

  initEvents() {
    // Tangentbord
    window.addEventListener('keydown', (e) => {
      if (window.sounds) window.sounds.ensureContext();

      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        this.keys.thrust = true;
        e.preventDefault();
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        this.keys.left = true;
        e.preventDefault();
      }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        this.keys.right = true;
        e.preventDefault();
      }
      if (e.code === 'Space') {
        if (this.state === 'PLAYING' && this.canShoot) {
          this.shootBullet();
          this.canShoot = false;
        }
        e.preventDefault();
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown') {
        if (this.state === 'PLAYING' && this.canHyperspace && this.ship.alive) {
          this.triggerHyperspace();
          this.canHyperspace = false;
        }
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
      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.thrust = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = false;
      if (e.code === 'Space') this.canShoot = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown') this.canHyperspace = true;
    });

    // Touch-knappar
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

    bindTouch('btn-touch-left', () => this.keys.left = true, () => this.keys.left = false);
    bindTouch('btn-touch-right', () => this.keys.right = true, () => this.keys.right = false);
    bindTouch('btn-touch-thrust', () => this.keys.thrust = true, () => this.keys.thrust = false);
    bindTouch('btn-touch-fire', () => {
      if (this.state === 'PLAYING') this.shootBullet();
    }, () => {});
    bindTouch('btn-touch-hyperspace', () => {
      if (this.state === 'PLAYING' && this.ship.alive) this.triggerHyperspace();
    }, () => {});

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
    this.particles = [];
    this.floatingTexts = [];
    this.ufo = null;
    this.ufoTimer = 18;
    this.waveClearTimer = 0;
    this.respawnTimer = 0;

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
      // Se till att asteroider inte spawnar direkt ovanpå spelaren
      do {
        x = Math.random() * this.width;
        y = Math.random() * this.height;
        dist = Math.hypot(x - this.ship.x, y - this.ship.y);
      } while (dist < 180);

      this.asteroids.push(new Asteroid(x, y, 'large', speedMult));
    }
  }

  shootBullet() {
    if (!this.ship.alive) return;
    // Begränsa antalet aktiva spelarskott på skärmen (max 4, som i originalet)
    const playerBullets = this.bullets.filter(b => !b.isEnemy);
    if (playerBullets.length >= 4) return;

    const noseX = this.ship.x + Math.cos(this.ship.angle) * (this.ship.radius + 4);
    const noseY = this.ship.y + Math.sin(this.ship.angle) * (this.ship.radius + 4);

    this.bullets.push(new Bullet(noseX, noseY, this.ship.angle, false));
    if (window.sounds) window.sounds.laser();
  }

  triggerHyperspace() {
    if (window.sounds) window.sounds.hyperspace();
    this.ship.hyperspace(this.width, this.height, this.particles);

    // Liten risk att teleportera in i en asteroid (10% chans för spänning!)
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

    // Skapa massor av fragment & partiklar
    for (let i = 0; i < 40; i++) {
      this.particles.push(new Particle(this.ship.x, this.ship.y, '#00f3ff', 1.8));
    }
    for (let i = 0; i < 20; i++) {
      this.particles.push(new Particle(this.ship.x, this.ship.y, '#ffffff', 1.2));
    }

    if (this.lives > 0) {
      this.respawnTimer = 2.0; // 2 sekunder innan respawn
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
  }

  update(dt) {
    this.starfield.update(dt, this.width, this.height);

    if (this.state !== 'PLAYING') return;

    // Skeppsstyrning
    if (this.ship.alive) {
      if (this.keys.left) this.ship.rotate(-1);
      else if (this.keys.right) this.ship.rotate(1);
      else this.ship.rotate(0);

      this.ship.thrust(this.keys.thrust);
      if (window.sounds) window.sounds.setThrust(this.keys.thrust);
      this.ship.update(dt, this.width, this.height, this.particles);
    } else {
      // Respawn hantering
      if (this.respawnTimer > 0) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) {
          this.ship.reset(this.width / 2, this.height / 2);
        }
      }
    }

    // Uppdatera asteroider
    this.asteroids.forEach(a => a.update(dt, this.width, this.height));

    // Uppdatera skott
    this.bullets.forEach(b => b.update(dt, this.width, this.height));
    this.bullets = this.bullets.filter(b => b.life > 0);

    // Uppdatera UFO
    if (this.ufo) {
      this.ufo.update(dt, this.width, this.height, this.ship, this.bullets);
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
      if (b.isEnemy) continue; // Fiendeskott träffar inte asteroider

      for (let aIdx = this.asteroids.length - 1; aIdx >= 0; aIdx--) {
        const a = this.asteroids[aIdx];
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius + b.radius) {
          // Träff!
          this.bullets.splice(bIdx, 1);
          const newAsteroids = a.split(speedMult);
          this.asteroids.splice(aIdx, 1, ...newAsteroids);

          this.addScore(a.points, a.x, a.y);
          if (window.sounds) window.sounds.explosion(a.size);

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
          for (let p = 0; p < 25; p++) {
            this.particles.push(new Particle(this.ufo.x, this.ufo.y, this.ufo.color, 1.2));
          }
          this.ufo.alive = false;
          this.ufo = null;
          break;
        }
      }
    }

    // 3. Spelare mot Asteroider
    if (this.ship.alive && this.ship.invulnerableTimer <= 0) {
      for (let a of this.asteroids) {
        if (Math.hypot(this.ship.x - a.x, this.ship.y - a.y) < this.ship.radius + a.radius * 0.85) {
          this.killShip();
          break;
        }
      }
    }

    // 4. Spelare mot Fiendeskott & UFO
    if (this.ship.alive && this.ship.invulnerableTimer <= 0) {
      // Fiendeskott
      for (let bIdx = this.bullets.length - 1; bIdx >= 0; bIdx--) {
        const b = this.bullets[bIdx];
        if (!b.isEnemy) continue;

        if (Math.hypot(this.ship.x - b.x, this.ship.y - b.y) < this.ship.radius + b.radius) {
          this.bullets.splice(bIdx, 1);
          this.killShip();
          break;
        }
      }

      // UFO kollision
      if (this.ufo && this.ufo.alive) {
        if (Math.hypot(this.ship.x - this.ufo.x, this.ship.y - this.ufo.y) < this.ship.radius + this.ufo.radius) {
          this.killShip();
        }
      }
    }
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    // Stjärnor
    this.starfield.draw(this.ctx);

    // Partiklar
    this.particles.forEach(p => p.draw(this.ctx));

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

  gameLoop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
    this.lastTime = timestamp;

    this.update(dt);
    this.draw();

    requestAnimationFrame((t) => this.gameLoop(t));
  }
}

// Starta när fönstret laddats
window.addEventListener('DOMContentLoaded', () => {
  window.game = new AsteroidsGame();
});
