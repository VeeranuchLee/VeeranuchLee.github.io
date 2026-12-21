(() => {
  "use strict";

  const { TILE, buildTiles } = Dewskip;
  const STEP = 1 / 60;
  const RUN = 8 * TILE;
  const ACCEL = RUN / 0.22;
  const FRICTION = RUN / 0.15;
  const RISE = 1790;
  const JUMP = 686;
  const FALL = RISE * 1.6;
  const TERMINAL = 14 * TILE;
  const CLIMB = 3.5 * TILE;
  const COYOTE_TICKS = 9;
  const BUFFER_TICKS = 9;
  const WALL_TICKS = 7;
  const HALF = 11;
  const HEIGHT = 29;
  const EPS = 0.001;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const approach = (value, target, delta) => value < target
    ? Math.min(value + delta, target) : Math.max(value - delta, target);
  const mix = (from, to, ratio) => from + (to - from) * ratio;
  const center = column => (column + 0.5) * TILE;

  const BOOSTS = {
    nectar: "Nectar sip · run faster",
    pollen: "Wide pollen · bigger puffs",
    cloak: "Dew cloak · blocks one bump",
    bud: "Second bud · jump again in the air",
    tug: "Sweet-tug · gather nearby sweets",
  };

  const PESTS = {
    grubble: { w: 15, h: 18, speed: 53 },
    ant: { w: 15, h: 23, speed: 116 },
    moth: { w: 17, h: 25, speed: 0 },
    thorn: { w: 13, h: 24, speed: 48 },
    snail: { w: 17, h: 18, speed: 23 },
  };

  class Game {
    constructor(level, emit) {
      this.level = level;
      this.emit = emit;
      this.tiles = buildTiles(level);
      this.time = 0;
      this.hearts = 3;
      this.count = 0;
      this.main = 0;
      this.rhythm = 0;
      this.nextBeat = 0;
      this.open = false;
      this.done = false;
      this.homeX = this.safeX = center(level.start[0]);
      this.homeY = this.safeY = level.start[1] * TILE;
      this.p = {
        x: this.homeX, y: this.homeY, px: this.homeX, py: this.homeY,
        vx: 0, vy: 0, direction: 1, ground: true, wall: 0, lastWall: 0,
        wallGrace: 0, wallLock: 0, coyote: COYOTE_TICKS, buffer: 0,
        jumpAge: 0, cut: false, invul: 0, recover: 0, pit: false, squash: 0,
        climbing: false, phase: 0, zapWait: 0, pose: 0, boost: "", boostTime: 0, bud: false,
      };
      this.sweets = level.sweets.map(s => ({
        x: center(s.x), y: s.y * TILE - 21, main: s.main, got: false,
      }));
      this.flowers = level.checkpoints.map(([x, y]) => ({ x: center(x), y: y * TILE, open: false }));
      this.pests = level.pests.map(([x, y, type], index) => {
        const baseX = center(x);
        const baseY = y * TILE;
        return {
          x: baseX, px: baseX, baseX, baseY, floor: baseY,
          y: baseY, py: baseY, vy: 0, type, ...PESTS[type],
          direction: index % 2 ? 1 : -1, phase: index * 0.91, nap: 0, nextHop: 0.5,
        };
      });
      this.boosts = level.boosts.map(([x, y, kind]) => ({ x: center(x), y: y * TILE - 40, kind, got: false }));
      this.targets = (level.targets || []).map(([x, y]) => ({ x: center(x), y: y * TILE - 18, got: false }));
      this.drums = (level.drums || []).map(([x, y]) => ({ x: center(x), y: y * TILE - 10, hit: false }));
      if (level.humm) {
        const [x, y] = level.humm;
        this.humm = { x: center(x), y: y * TILE - 126 };
      }
      this.exitX = center(level.exit[0]);
      this.exitY = level.exit[1] * TILE;
      this.bolts = Array.from({ length: 8 }, () => ({ life: 0 }));
      this.sparkles = Array.from({ length: 32 }, () => ({ life: 0 }));
      this.sparkleIndex = 0;
      this.camera = { x: 0, y: 0, px: 0, py: 0, width: 1024, height: 768, lead: 0, shake: 0 };
      this.cameraReady = false;
    }

    tile(col, row) {
      if (col < 0 || col >= this.level.width) return 1;
      if (row < 0 || row >= this.level.height) return 0;
      return this.tiles[row * this.level.width + col];
    }

    solid(x, y) {
      return this.tile(Math.floor(x / TILE), Math.floor(y / TILE));
    }

    box(left, top, right, bottom) {
      const x0 = Math.floor((left + EPS) / TILE);
      const x1 = Math.floor((right - EPS) / TILE);
      const y0 = Math.floor((top + EPS) / TILE);
      const y1 = Math.floor((bottom - EPS) / TILE);
      for (let row = y0; row <= y1; row++) {
        for (let col = x0; col <= x1; col++) {
          if (this.tile(col, row)) return true;
        }
      }
      return false;
    }

    resize(width, height) {
      const c = this.camera;
      if (this.cameraReady && c.width === width && c.height === height) return;
      c.width = width;
      c.height = height;
      this.centerCamera();
      this.cameraReady = true;
    }

    centerCamera() {
      const c = this.camera;
      c.lead = 0;
      c.px = c.x = clamp(this.p.x - c.width / 2, 0, Math.max(0, this.level.width * TILE - c.width));
      c.py = c.y = this.p.y - 0.65 * c.height;
    }

    updateCamera() {
      const c = this.camera;
      const p = this.p;
      c.px = c.x;
      c.py = c.y;
      c.shake = Math.max(0, c.shake - STEP);
      if (p.recover > 0) return;
      c.lead = mix(c.lead, clamp(p.vx / RUN, -1, 1) * c.width * 0.18, 1 - Math.exp(-STEP / 0.3));
      const dx = p.x + c.lead - c.x - c.width / 2;
      const dead = c.width * 0.06;
      const excess = dx - clamp(dx, -dead, dead);
      c.x = clamp(c.x + excess * 0.14, 0, Math.max(0, this.level.width * TILE - c.width));
      const feet = c.height * 0.65;
      const relativeY = p.y - c.y;
      const boundedY = clamp(relativeY, feet - 128, feet + 8);
      c.y += (relativeY - boundedY) * 0.13;
    }

    movePlayer() {
      const p = this.p;
      p.x += p.vx * STEP;
      if (p.vx && this.box(p.x - HALF, p.y - HEIGHT, p.x + HALF, p.y)) {
        if (p.vx > 0) p.x = Math.floor((p.x + HALF - EPS) / TILE) * TILE - HALF;
        else p.x = (Math.floor((p.x - HALF + EPS) / TILE) + 1) * TILE + HALF;
        p.vx = 0;
      }

      const wasGround = p.ground;
      const nextY = p.y + p.vy * STEP;
      p.ground = false;
      if (p.vy && this.box(p.x - HALF, nextY - HEIGHT, p.x + HALF, nextY)) {
        if (p.vy > 0) {
          p.y = Math.floor((nextY - EPS) / TILE) * TILE;
          p.ground = true;
          if (!wasGround && p.vy > 130) p.squash = 0.15;
          p.vy = 0;
          return;
        }

        // An upward graze can step sideways by up to eight pixels.
        for (let offset = 1; offset <= 8; offset++) {
          for (let side = 0; side < 2; side++) {
            const x = p.x + offset * (side === 0 ? p.direction : -p.direction);
            if (!this.box(x - HALF, p.y - HEIGHT, x + HALF, p.y)
                && !this.box(x - HALF, nextY - HEIGHT, x + HALF, nextY)) {
              p.x = x;
              p.y = nextY;
              return;
            }
          }
        }
        p.y = (Math.floor((nextY - HEIGHT + EPS) / TILE) + 1) * TILE + HEIGHT;
        p.vy = 0;
      } else {
        p.y = nextY;
        p.ground = p.vy >= 0 && this.box(p.x - HALF, p.y, p.x + HALF, p.y + 1.5);
        if (p.ground) {
          p.y = Math.round(p.y / TILE) * TILE;
          p.vy = 0;
        }
      }
    }

    wallSide(axis) {
      const p = this.p;
      const left = this.box(p.x - HALF - 2, p.y - HEIGHT + 1, p.x - HALF, p.y - 3);
      const right = this.box(p.x + HALF, p.y - HEIGHT + 1, p.x + HALF + 2, p.y - 3);
      if (left && right) return axis || p.lastWall || p.direction;
      return right ? 1 : left ? -1 : 0;
    }

    jump(vy) {
      const p = this.p;
      p.vy = vy;
      p.ground = false;
      p.coyote = 0;
      p.buffer = 0;
      p.cut = false;
      p.jumpAge = 0;
      this.emit("jump");
      this.burst(p.x, p.y - 3, "#fff3b6", 4);
    }

    player(input) {
      const p = this.p;
      const axis = input.axis;
      p.px = p.x;
      p.py = p.y;
      if (p.recover > 0) {
        p.recover = Math.max(0, p.recover - STEP);
        if (!p.recover) this.respawn();
        return;
      }

      p.invul = Math.max(0, p.invul - STEP);
      p.squash = Math.max(0, p.squash - STEP);
      p.pose = Math.max(0, p.pose - STEP);
      p.zapWait = Math.max(0, p.zapWait - STEP);
      p.boostTime = Math.max(0, p.boostTime - STEP);
      if (!p.boostTime) p.boost = "";
      if (input.jump) p.buffer = BUFFER_TICKS;
      const climbing = p.climbing;
      p.climbing = false;
      p.wall = this.wallSide(axis);
      // Reaching the top of a climb pops Kip over the lip instead of
      // letting the last few pixels catch on the corner.
      if (climbing && !p.ground && !p.wall && axis === p.lastWall) {
        p.vy = Math.min(p.vy, -300);
        p.vx = axis * Math.max(Math.abs(p.vx), 140);
      }
      if (!p.ground && p.wall && !p.wallLock) {
        p.lastWall = p.wall;
        p.wallGrace = WALL_TICKS;
      }
      if (p.ground) {
        p.coyote = COYOTE_TICKS;
        p.bud = false;
      }

      let jumped = false;
      if (p.buffer > 0) {
        if (p.ground || (p.coyote > 0 && !p.wall)) {
          this.jump(-JUMP);
          jumped = true;
        } else if ((p.wall || p.wallGrace) && !p.wallLock) {
          p.direction = -(p.wall || p.lastWall);
          p.vx = p.direction * RUN;
          p.wallLock = WALL_TICKS;
          p.wallGrace = 0;
          this.jump(-JUMP);
          jumped = true;
        } else if (p.boost === "bud" && !p.bud && !p.wallLock) {
          p.bud = true;
          this.jump(-JUMP);
          jumped = true;
        }
      }

      const maxRun = p.boost === "nectar" ? RUN * 1.18 : RUN;
      if (!p.wallLock) {
        if (axis) {
          p.direction = axis;
          const skid = p.vx * axis < 0 ? 0.8 : 1;
          p.vx = approach(p.vx, axis * maxRun, ACCEL * (p.ground ? 1 : 0.65) * skid * STEP);
        } else {
          p.vx = approach(p.vx, 0, FRICTION * (p.ground ? 1 : 0.24) * STEP);
        }
      }

      if (!jumped && !p.ground && p.wall && !p.wallLock) {
        if (axis === p.wall) {
          // Climb at a steady pace, but do not stall a jump that is already rising faster.
          p.vy = p.vy < -CLIMB ? Math.min(-CLIMB, p.vy + RISE * STEP) : -CLIMB;
          p.climbing = true;
        }
        else if (!axis) p.vy = Math.min(2.5 * TILE, Math.max(0, p.vy + FALL * STEP));
        else p.vy = Math.min(TERMINAL, p.vy + FALL * STEP);
      } else {
        if (p.vy < 0 && !p.cut && !input.hold && p.jumpAge >= 3) {
          p.vy *= 0.45;
          p.cut = true;
        }
        const gravity = p.vy >= 0 ? FALL : input.hold && p.vy > -100 ? RISE * 0.5 : RISE;
        p.vy = Math.min(TERMINAL, p.vy + gravity * STEP);
      }
      if (p.vy < 0) p.jumpAge++;

      if (input.zap && p.zapWait === 0) this.zap();

      if (p.buffer > 0) p.buffer--;
      if (!p.ground && p.coyote > 0) p.coyote--;
      if ((!p.wall || p.wallLock) && p.wallGrace > 0) p.wallGrace--;
      if (p.wallLock > 0) p.wallLock--;
      p.phase += Math.abs(p.vx) * STEP * 0.09;

      this.movePlayer();
      if (p.ground && this.solid(p.x - 21, p.y + 2) && this.solid(p.x + 21, p.y + 2)
          && this.safeFromPests()) {
        this.safeX = p.x;
        this.safeY = p.y;
      }
      if (p.y > TILE * 20.65) this.recover(true);
    }

    safeFromPests() {
      const p = this.p;
      for (const pest of this.pests) {
        if (!pest.nap && pest.type !== "snail" && Math.abs(pest.x - p.x) < 46
            && Math.abs(pest.y - p.y) < 32) return false;
      }
      return true;
    }

    zap() {
      const p = this.p;
      const bolt = this.bolts.find(item => item.life <= 0);
      if (!bolt) return;
      const wide = p.boost === "pollen";
      bolt.x = bolt.px = p.x + p.direction * 12;
      bolt.y = p.y - 16;
      bolt.vx = p.direction * 460;
      bolt.radius = wide ? 12 : 6;
      bolt.life = wide ? 0.62 : 0.42;
      p.zapWait = 0.28;
      p.pose = 0.16;
      this.emit("zap");
      this.burst(bolt.x, bolt.y, "#fff2a3", 4);
    }

    putToSleep(pest, direction) {
      pest.direction = direction;
      pest.nap = 0.001;
      this.burst(pest.x, pest.y - 14, "#fff6bd", 6);
    }

    updateBolts() {
      for (const bolt of this.bolts) {
        if (bolt.life <= 0) continue;
        bolt.px = bolt.x;
        bolt.x += bolt.vx * STEP;
        bolt.life -= STEP;
        if (this.solid(bolt.x, bolt.y)) {
          bolt.life = 0;
          this.burst(bolt.x, bolt.y, "#fdf4a8", 4);
          continue;
        }
        for (const target of this.targets) {
          if (!target.got && Math.abs(bolt.x - target.x) < 16 && Math.abs(bolt.y - target.y) < 18) {
            target.got = true;
            bolt.life = 0;
            this.burst(target.x, target.y, "#ffed9a", 7);
            this.emit("target");
            break;
          }
        }
        if (bolt.life <= 0) continue;
        for (const pest of this.pests) {
          const r = bolt.radius;
          if (pest.nap || Math.abs(bolt.x - pest.x) >= pest.w + r
              || bolt.y + r <= pest.y - pest.h || bolt.y - r >= pest.y) continue;
          const direction = Math.sign(bolt.vx);
          bolt.life = 0;
          if (pest.type === "ant" && direction !== pest.direction) {
            this.burst(bolt.x, bolt.y, "#a6efb6", 5);
            this.emit("blocked");
          } else {
            this.putToSleep(pest, direction);
            this.emit("stomp");
          }
          break;
        }
      }
    }

    updatePests() {
      const p = this.p;
      for (const pest of this.pests) {
        pest.px = pest.x;
        pest.py = pest.y;
        if (pest.nap) {
          pest.nap += STEP;
          continue;
        }

        if (pest.type === "moth") {
          pest.x = pest.baseX + Math.sin(this.time * 1.3 + pest.phase) * 27;
          pest.y = pest.baseY - 20 + Math.cos(this.time * 1.8 + pest.phase) * 11;
        } else {
          let speed = pest.speed;
          if (pest.type === "ant") {
            const cycle = (this.time + pest.phase) % 3;
            speed = cycle < 0.7 ? 37 : cycle < 1.48 ? pest.speed : 0;
          } else if (pest.type === "thorn") {
            pest.nextHop -= STEP;
            if (pest.y === pest.floor && pest.nextHop <= 0) {
              pest.vy = -224;
              pest.nextHop = 1.1;
            }
            if (pest.vy || pest.y < pest.floor) {
              pest.vy += STEP * 670;
              pest.y = Math.min(pest.floor, pest.y + pest.vy * STEP);
              if (pest.y === pest.floor) pest.vy = 0;
            }
          }
          if (speed) {
            const nextX = pest.x + speed * pest.direction * STEP;
            const edge = nextX + (pest.w - 2) * pest.direction;
            if (!this.solid(edge, pest.floor + 2) || this.solid(edge, pest.floor - 8)
                || Math.abs(nextX - pest.baseX) > (pest.type === "ant" ? 88 : 58)) pest.direction *= -1;
            else pest.x = nextX;
          }
        }

        if (p.recover > 0 || Math.abs(p.x - pest.x) >= HALF + pest.w - 2) continue;
        const top = pest.y - pest.h;
        const crossedTop = p.py <= pest.py - pest.h + 5 && p.y >= top;
        if (p.vy > 0 && crossedTop) {
          p.y = top;
          this.bounce(pest.x);
          this.putToSleep(pest, p.direction);
        } else if (pest.type === "moth" && p.vy < 0 && p.py - HEIGHT >= pest.py - 5
            && p.y - HEIGHT <= pest.y) {
          this.putToSleep(pest, p.direction);
          this.emit("stomp");
        } else if (pest.type !== "snail" && p.y > top + 3 && p.y - HEIGHT < pest.y - 2) {
          this.hurt(pest.x);
        }
      }
    }

    bounce(x) {
      const p = this.p;
      p.vy = -490;
      p.ground = false;
      p.coyote = 0;
      p.cut = true;
      p.squash = 0.11;
      this.burst(x, p.y, "#ffe993", 6);
      this.emit("stomp");
    }

    hurt(x) {
      const p = this.p;
      if (p.invul > 0 || p.recover > 0) return;
      p.invul = 1.2;
      p.vx = (p.x < x ? -1 : 1) * 175;
      p.vy = -248;
      p.cut = true;
      p.ground = false;
      p.wallLock = WALL_TICKS;
      this.camera.shake = 0.18;
      this.burst(p.x, p.y - 12, "#ffc2ca", 5);
      if (p.boost === "cloak") {
        p.boostTime = 0;
        p.boost = "";
        this.emit("shield");
      } else {
        this.hearts--;
        this.emit("hurt");
        if (!this.hearts) this.recover(false);
      }
    }

    recover(pit) {
      const p = this.p;
      p.pit = pit;
      p.recover = pit ? 0.40 : 0.55;
      p.vx = p.vy = 0;
      this.burst(p.x, p.y - 12, "#ffcef0", 9);
      this.emit(pit ? "pit" : "rest");
    }

    respawn() {
      const p = this.p;
      p.x = p.px = p.pit ? this.safeX : this.homeX;
      p.y = p.py = p.pit ? this.safeY : this.homeY;
      p.ground = true;
      p.wall = p.wallGrace = p.wallLock = p.buffer = p.coyote = 0;
      p.invul = 1.2;
      p.squash = 0.15;
      if (!p.pit) this.hearts = 3;
      this.centerCamera();
      this.burst(p.x, p.y - 13, "#ffe5a6", 8);
      this.emit("respawn");
    }

    updateObjects() {
      const p = this.p;
      if (p.recover > 0) return;
      for (const sweet of this.sweets) {
        if (sweet.got) continue;
        const dx = p.x - sweet.x;
        const dy = p.y - HEIGHT / 2 - sweet.y;
        if (p.boost === "tug" && dx * dx + dy * dy < 83 ** 2) {
          sweet.x += dx * 0.16;
          sweet.y += dy * 0.16;
        }
        if (Math.abs(dx) < 22 && Math.abs(dy) < 25) {
          sweet.got = true;
          this.count++;
          if (sweet.main) this.main++;
          this.burst(sweet.x, sweet.y, "#fff3a4", 5);
          this.emit("sweet", this.count);
        }
      }
      for (const flower of this.flowers) {
        if (flower.open || Math.abs(p.x - flower.x) > 26 || Math.abs(p.y - flower.y) > 45) continue;
        flower.open = true;
        this.homeX = flower.x;
        this.homeY = flower.y;
        this.hearts = 3;
        this.burst(flower.x, flower.y - 28, "#ffd1eb", 9);
        this.emit("checkpoint");
      }
      for (const boost of this.boosts) {
        if (boost.got || Math.abs(p.x - boost.x) > 22 || Math.abs(p.y - 17 - boost.y) > 26) continue;
        boost.got = true;
        p.boost = boost.kind;
        p.boostTime = 8;
        p.bud = false;
        this.burst(boost.x, boost.y, "#ffdafa", 9);
        this.emit("boost", BOOSTS[boost.kind]);
      }

      for (const drum of this.drums) {
        if (drum.hit || Math.abs(p.x - drum.x) > 22 || p.py > drum.y
            || p.y < drum.y || p.y <= p.py) continue;
        drum.hit = true;
        p.y = drum.y;
        this.rhythm++;
        this.bounce(drum.x);
        this.emit("drum", this.rhythm);
      }
      if (this.humm && this.rhythm < this.drums.length) {
        const distance = Math.abs(p.x - this.humm.x);
        if (distance < TILE * 18 && this.time >= this.nextBeat) {
          this.nextBeat = this.time + 0.28 + this.rhythm * 0.23;
          this.emit("beat");
        }
        if (distance < 44 && Math.abs(p.y - 18 - this.humm.y) < 35) this.hurt(this.humm.x);
      }

      if (!this.open && this.main >= this.level.gate && this.rhythm === this.drums.length) {
        this.open = true;
        this.emit("gate");
        this.burst(this.exitX, this.exitY - 48, "#ffe59d", 10);
      }
      if (Math.abs(p.x - this.exitX) < 24 && Math.abs(p.y - this.exitY) < 52) {
        if (this.open && !this.done) {
          this.done = true;
          this.emit("finish");
        } else if (!this.open && !this.exitHint) {
          this.exitHint = true;
          this.emit("closed");
        }
      } else if (Math.abs(p.x - this.exitX) > 60) {
        this.exitHint = false;
      }
    }

    burst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const spark = this.sparkles[this.sparkleIndex];
        this.sparkleIndex = (this.sparkleIndex + 1) % this.sparkles.length;
        const angle = i * 2.399;
        spark.x = x;
        spark.y = y;
        spark.originX = x;
        spark.originY = y;
        spark.still = i === 0;
        spark.vx = Math.cos(angle) * (35 + i * 5);
        spark.vy = Math.sin(angle) * 55 - 26;
        spark.life = 0.32 + (i % 3) * 0.055;
        spark.color = color;
      }
    }

    step(input) {
      if (this.done) return;
      this.time += STEP;
      this.player(input);
      this.updateBolts();
      this.updatePests();
      this.updateObjects();
      this.updateCamera();
      for (const spark of this.sparkles) {
        if (spark.life <= 0) continue;
        spark.life -= STEP;
        spark.x += spark.vx * STEP;
        spark.y += spark.vy * STEP;
        spark.vy += 85 * STEP;
      }
    }
  }

  Object.assign(Dewskip, { Game, STEP, TILE, mix, clamp });
})();
