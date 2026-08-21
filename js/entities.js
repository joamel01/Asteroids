/**
 * ASTEROIDS - Spelenheter & Entiteter
 * Skepp, Asteroider, Skott, Flygande tefat, Partiklar och Stjärnfält.
 */

// Hjälpfunktion för att slå in koordinater runt skärmkanten (Wrap-around)
function wrapPosition(obj, width, height, padding = 20) {
  if (obj.x < -padding) obj.x = width + padding;
  else if (obj.x > width + padding) obj.x = -padding;
  if (obj.y < -padding) obj.y = height + padding;
  else if (obj.y > height + padding) obj.y = -padding;
}

/**
 * Parallax-stjärnhimmel
 */
class Starfield {
  constructor(width, height, count = 90) {
    this.stars = [];
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 1.5 + 0.5,
        alpha: Math.random() * 0.7 + 0.3,
        speed: Math.random() * 0.4 + 0.1,
        twinkleSpeed: Math.random() * 0.03 + 0.01
      });
    }
  }

  resize(width, height) {
    this.stars.forEach(star => {
      if (star.x > width) star.x = Math.random() * width;
      if (star.y > height) star.y = Math.random() * height;
    });
  }

  update(dt, width, height) {
    this.stars.forEach(star => {
      star.alpha += Math.sin(Date.now() * star.twinkleSpeed) * 0.01;
      star.alpha = Math.max(0.2, Math.min(0.9, star.alpha));
    });
  }

  draw(ctx) {
    ctx.save();
    this.stars.forEach(star => {
      ctx.fillStyle = `rgba(224, 248, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}

/**
 * Spelarens skepp
 */
class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 16;
    this.angle = -Math.PI / 2; // Riktar uppåt från start
    this.rotation = 0;
    this.vx = 0;
    this.vy = 0;
    this.thrusting = false;
    this.speedCap = 9;
    this.friction = 0.985;
    this.thrustPower = 0.28;
    this.rotationSpeed = 0.075;

    // Sköld & Respawn
    this.invulnerableTimer = 3.0; // 3 sekunders sköld vid start
    this.shieldPulse = 0;
    this.alive = true;

    // Aktiva Power-ups
    this.powerUps = {
      triple: 0,
      rapid: 0,
      shield: 0,
      timewarp: 0
    };
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.thrusting = false;
    this.invulnerableTimer = 3.0;
    this.alive = true;
    this.powerUps = {
      triple: 0,
      rapid: 0,
      shield: 0,
      timewarp: 0
    };
  }

  rotate(direction) {
    this.rotation = direction * this.rotationSpeed;
  }

  thrust(active) {
    this.thrusting = active;
  }

  hyperspace(width, height, particles) {
    // Skapa teleporterings-partiklar på gamla platsen
    for (let i = 0; i < 25; i++) {
      particles.push(new Particle(this.x, this.y, '#00f3ff', 2.0));
    }
    
    // Slumpa ny position och nolla hastighet
    this.x = Math.random() * (width - 100) + 50;
    this.y = Math.random() * (height - 100) + 50;
    this.vx = 0;
    this.vy = 0;

    // Partiklar på nya platsen
    for (let i = 0; i < 25; i++) {
      particles.push(new Particle(this.x, this.y, '#39ff14', 2.0));
    }
  }

  update(dt, width, height, particles) {
    if (!this.alive) return;

    // Rotera
    this.angle += this.rotation;

    // Accelerera
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * this.thrustPower;
      this.vy += Math.sin(this.angle) * this.thrustPower;

      // Avgaser / Flam-partiklar
      const rearX = this.x - Math.cos(this.angle) * (this.radius + 4);
      const rearY = this.y - Math.sin(this.angle) * (this.radius + 4);
      const flameAngle = this.angle + Math.PI + (Math.random() - 0.5) * 0.6;
      const flameSpeed = Math.random() * 3 + 2;
      particles.push(new Particle(
        rearX, 
        rearY, 
        Math.random() > 0.4 ? '#ffe600' : '#ff3366', 
        0.4,
        Math.cos(flameAngle) * flameSpeed + this.vx * 0.3,
        Math.sin(flameAngle) * flameSpeed + this.vy * 0.3,
        Math.random() * 3 + 1
      ));
    }

    // Friktion (Tröghet i rymden)
    this.vx *= this.friction;
    this.vy *= this.friction;

    // Hastighetsbegränsning
    const currentSpeed = Math.hypot(this.vx, this.vy);
    if (currentSpeed > this.speedCap) {
      this.vx = (this.vx / currentSpeed) * this.speedCap;
      this.vy = (this.vy / currentSpeed) * this.speedCap;
    }

    // Uppdatera position
    this.x += this.vx;
    this.y += this.vy;

    // Wrap around screen
    wrapPosition(this, width, height, this.radius);

    // Sköld-timer (Spawn-skydd)
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= dt;
      this.shieldPulse += 0.1;
    }

    // Power-up timers
    for (const key in this.powerUps) {
      if (this.powerUps[key] > 0) {
        this.powerUps[key] = Math.max(0, this.powerUps[key] - dt);
      }
    }
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Rita Spawn-sköld (Cyan)
    if (this.invulnerableTimer > 0) {
      ctx.save();
      const shieldAlpha = 0.4 + Math.sin(this.shieldPulse * 3) * 0.3;
      ctx.strokeStyle = `rgba(0, 243, 255, ${shieldAlpha})`;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#00f3ff';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rita Power-up Kraftsköld (Lila/Magenta pulserande fält)
    if (this.powerUps.shield > 0) {
      ctx.save();
      const pShieldAlpha = 0.5 + Math.sin(Date.now() * 0.008) * 0.3;
      ctx.strokeStyle = `rgba(176, 38, 255, ${pShieldAlpha})`;
      ctx.lineWidth = 2.5;
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#b026ff';
      ctx.beginPath();
      // Rita pulserande hexagon runt skeppet
      for (let i = 0; i < 6; i++) {
        const hAngle = (i / 6) * Math.PI * 2 + (Date.now() * 0.002);
        const hx = Math.cos(hAngle) * (this.radius + 12);
        const hy = Math.sin(hAngle) * (this.radius + 12);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Neon-glow inställningar för skeppet
    const shipColor = this.powerUps.rapid > 0 ? '#39ff14' : (this.powerUps.triple > 0 ? '#00f3ff' : '#e0f8ff');
    ctx.strokeStyle = shipColor;
    ctx.lineWidth = 2.2;
    ctx.shadowBlur = 8;
    ctx.shadowColor = shipColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Rita klassiskt triangelskepp
    ctx.beginPath();
    ctx.moveTo(this.radius + 4, 0); // Nos
    ctx.lineTo(-this.radius, this.radius * 0.75); // Vänster vinge
    ctx.lineTo(-this.radius * 0.5, 0); // Bakre intag
    ctx.lineTo(-this.radius, -this.radius * 0.75); // Höger vinge
    ctx.closePath();
    ctx.stroke();

    // Rita flamma om motor är igång
    if (this.thrusting && Math.random() > 0.1) {
      ctx.strokeStyle = '#ffe600';
      ctx.shadowColor = '#ffe600';
      ctx.beginPath();
      ctx.moveTo(-this.radius * 0.5, -this.radius * 0.35);
      ctx.lineTo(-this.radius * (1.3 + Math.random() * 0.5), 0);
      ctx.lineTo(-this.radius * 0.5, this.radius * 0.35);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Asteroider med procedurgenererad form
 */
class Asteroid {
  constructor(x, y, size = 'large', speedMultiplier = 1) {
    this.x = x;
    this.y = y;
    this.size = size;

    if (size === 'large') {
      this.radius = 42;
      this.points = 20;
      this.baseSpeed = 1.0;
    } else if (size === 'medium') {
      this.radius = 24;
      this.points = 50;
      this.baseSpeed = 1.8;
    } else { // small
      this.radius = 13;
      this.points = 100;
      this.baseSpeed = 2.6;
    }

    // Hastighet och vinkel
    const speed = (this.baseSpeed + Math.random() * 0.8) * speedMultiplier;
    const moveAngle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(moveAngle) * speed;
    this.vy = Math.sin(moveAngle) * speed;

    // Rotation
    this.angle = Math.random() * Math.PI * 2;
    this.spin = (Math.random() - 0.5) * 0.035;

    // Generera unik kantig form (Vertex offsets)
    this.vertices = [];
    const numPoints = Math.floor(Math.random() * 4) + 9; // 9 till 12 hörn
    for (let i = 0; i < numPoints; i++) {
      const angle = (i / numPoints) * Math.PI * 2;
      const offset = 0.75 + Math.random() * 0.45; // 75% till 120% av radien
      this.vertices.push({
        x: Math.cos(angle) * this.radius * offset,
        y: Math.sin(angle) * this.radius * offset
      });
    }
  }

  update(dt, width, height) {
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.spin;

    wrapPosition(this, width, height, this.radius);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.strokeStyle = '#e0f8ff';
    ctx.lineWidth = 2.0;
    ctx.shadowBlur = 6;
    ctx.shadowColor = '#00f3ff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
    for (let i = 1; i < this.vertices.length; i++) {
      ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  split(speedMultiplier) {
    if (this.size === 'large') {
      return [
        new Asteroid(this.x, this.y, 'medium', speedMultiplier),
        new Asteroid(this.x, this.y, 'medium', speedMultiplier)
      ];
    } else if (this.size === 'medium') {
      return [
        new Asteroid(this.x, this.y, 'small', speedMultiplier),
        new Asteroid(this.x, this.y, 'small', speedMultiplier)
      ];
    }
    return [];
  }
}

/**
 * Laser-skott (Spelarens eller Fiendens)
 */
class Bullet {
  constructor(x, y, angle, isEnemy = false, customSpeed = null) {
    this.x = x;
    this.y = y;
    this.isEnemy = isEnemy;
    const speed = customSpeed || (isEnemy ? 5.5 : 11);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = isEnemy ? 3.5 : 2.5;
    this.life = isEnemy ? 1.6 : 1.1; // Livslängd i sekunder
    this.color = isEnemy ? '#ff3366' : '#39ff14';
  }

  update(dt, width, height) {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= dt;
    wrapPosition(this, width, height, 5);
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Flygande tefat (UFO / Alien Saucer)
 */
class UFO {
  constructor(width, height, isSmall = false) {
    this.isSmall = isSmall;
    this.radius = isSmall ? 14 : 22;
    this.points = isSmall ? 1000 : 200;
    this.color = isSmall ? '#ff007f' : '#ffe600';

    // Starta på antingen vänster eller höger kant
    this.direction = Math.random() > 0.5 ? 1 : -1;
    this.x = this.direction === 1 ? -this.radius : width + this.radius;
    this.y = Math.random() * (height * 0.7) + height * 0.15;

    this.vx = this.direction * (isSmall ? 2.8 : 2.0);
    this.vy = 0;
    this.changeDirectionTimer = 0;
    this.shootTimer = 0;
    this.shootInterval = isSmall ? 1.4 : 2.2;
    this.alive = true;
  }

  update(dt, width, height, player, bullets) {
    if (!this.alive) return;

    // Periodisk förändring av vertikal riktning
    this.changeDirectionTimer -= dt;
    if (this.changeDirectionTimer <= 0) {
      this.changeDirectionTimer = Math.random() * 2 + 1;
      const verticalMoves = [-1.5, 0, 1.5];
      this.vy = verticalMoves[Math.floor(Math.random() * verticalMoves.length)];
    }

    this.x += this.vx;
    this.y += this.vy;

    // Håll UFO innanför skärmen vertikalt
    if (this.y < 30) this.vy = Math.abs(this.vy);
    if (this.y > height - 30) this.vy = -Math.abs(this.vy);

    // Skjut logik
    this.shootTimer -= dt;
    if (this.shootTimer <= 0) {
      this.shootTimer = this.shootInterval;
      let shootAngle;

      if (this.isSmall && player.alive) {
        // Lilla UFO siktar mot spelaren med viss slumpmässig spridning
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        shootAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.35;
      } else {
        // Stora UFO skjuter mer slumpmässigt
        shootAngle = Math.random() * Math.PI * 2;
      }

      bullets.push(new Bullet(this.x, this.y, shootAngle, true));
      if (window.sounds) window.sounds.enemyLaser();
    }

    // Ta bort om den lämnat skärmen helt
    if ((this.direction === 1 && this.x > width + 40) ||
        (this.direction === -1 && this.x < -40)) {
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;

    const r = this.radius;

    // Rita tefat (Bas, skiva och kupol)
    ctx.beginPath();
    // Mittlinje / Skiva
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    // Undre del
    ctx.lineTo(r * 0.5, r * 0.45);
    ctx.lineTo(-r * 0.5, r * 0.45);
    ctx.closePath();
    ctx.stroke();

    // Övre kupol
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, 0);
    ctx.lineTo(-r * 0.25, -r * 0.5);
    ctx.lineTo(r * 0.25, -r * 0.5);
    ctx.lineTo(r * 0.5, 0);
    ctx.stroke();

    ctx.restore();
  }
}

/**
 * Visuella partiklar (Sparks & Explosions)
 */
class Particle {
  constructor(x, y, color = '#39ff14', maxLife = 1.0, vx = null, vy = null, size = null) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.maxLife = maxLife;
    this.life = maxLife;
    this.size = size || (Math.random() * 2.5 + 1);

    if (vx !== null && vy !== null) {
      this.vx = vx;
      this.vy = vy;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4 + 0.5;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
    }
  }

  update(dt) {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 6;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Flytande poängtext ("+100", "+20", etc.)
 */
class FloatingText {
  constructor(x, y, text, color = '#39ff14') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.8;
    this.maxLife = 0.8;
  }

  update(dt) {
    this.y -= 25 * dt;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '12px "Share Tech Mono", monospace';
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 6;
    ctx.shadowColor = this.color;
    ctx.textAlign = 'center';
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

/**
 * Power-ups som svävar i rymden när asteroider/UFO sprängs
 */
class PowerUp {
  constructor(x, y, type = null) {
    this.x = x;
    this.y = y;
    this.radius = 16;
    this.life = 12.0; // Despawnar efter 12 sekunder
    this.maxLife = 12.0;
    this.angle = 0;
    this.spin = 0.02;

    // Slumpa typ om ej angiven
    const types = ['triple', 'rapid', 'shield', 'bomb', 'timewarp'];
    this.type = type || types[Math.floor(Math.random() * types.length)];

    // Långsam glidning i rymden
    const moveAngle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 0.8 + 0.3;
    this.vx = Math.cos(moveAngle) * speed;
    this.vy = Math.sin(moveAngle) * speed;

    // Typ-inställningar
    switch (this.type) {
      case 'triple':
        this.label = '3';
        this.name = 'TRIPLE SHOT';
        this.color = '#00f3ff';
        this.duration = 12;
        break;
      case 'rapid':
        this.label = 'R';
        this.name = 'RAPID FIRE';
        this.color = '#39ff14';
        this.duration = 10;
        break;
      case 'shield':
        this.label = 'S';
        this.name = 'FORCE SHIELD';
        this.color = '#b026ff';
        this.duration = 15;
        break;
      case 'bomb':
        this.label = 'B';
        this.name = 'SMART BOMB';
        this.color = '#ff3366';
        this.duration = 0; // Direkt detonation
        break;
      case 'timewarp':
        this.label = 'T';
        this.name = 'TIME WARP';
        this.color = '#ffe600';
        this.duration = 8;
        break;
    }
  }

  update(dt, width, height) {
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.spin;
    this.life -= dt;
    wrapPosition(this, width, height, this.radius);
  }

  draw(ctx) {
    // Blinka när tiden håller på att gå ut (< 3s)
    if (this.life < 3.0 && Math.floor(this.life * 6) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Rita roterande glödande diamant / hexagon
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2.2;
    ctx.shadowBlur = 12;
    ctx.shadowColor = this.color;
    ctx.fillStyle = 'rgba(10, 15, 30, 0.7)';

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const hx = Math.cos(a) * this.radius;
      const hy = Math.sin(a) * this.radius;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rita bokstav / ikon (ej roterad text så den alltid är lättläst)
    ctx.rotate(-this.angle);
    ctx.font = 'bold 12px "Press Start 2P", monospace';
    ctx.fillStyle = this.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowBlur = 6;
    ctx.fillText(this.label, 0, 1);

    ctx.restore();
  }
}

/**
 * Chockvåg vid Smart Bomb detonation
 */
class Shockwave {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 10;
    this.maxRadius = 750;
    this.growthSpeed = 950; // Pixlar per sekund
    this.life = 1.0;
    this.color = '#ff3366';
    this.alive = true;
  }

  update(dt) {
    this.radius += this.growthSpeed * dt;
    this.life -= dt * 1.3;
    if (this.life <= 0 || this.radius >= this.maxRadius) {
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    const alpha = Math.max(0, this.life);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 51, 102, ${alpha})`;
    ctx.lineWidth = 4 * alpha;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#ff3366';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
