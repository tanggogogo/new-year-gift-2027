/* 透明前景层。调用者传入画布内的 CSS 像素，所有落点按比例随视口缩放。 */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const rand = (min, max) => min + Math.random() * (max - min);
  const unit = n => Math.min(1, Math.max(0, n));
  const ease = t => 1 - (1 - unit(t)) ** 3;
  const palettes = [
    [0, 1, 0, 1, 2], [0, 1, 3, 3, 2], [0, 4, 1, 4, 2], [1, 0, 2, 1, 1]
  ];

  // 光晕、星芒与彗尾各烘焙一次，逐帧绘制时不创建渐变、模糊或滤镜。
  function texture(width, height, draw) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    draw(c.getContext('2d'));
    return c;
  }

  function light(color) {
    const halo = texture(96, 96, ctx => {
      const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, '#fffde9');
      g.addColorStop(.09, color);
      g.addColorStop(.25, color + '70');
      g.addColorStop(.55, color + '23');
      g.addColorStop(1, color + '00');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
    });
    const spark = texture(64, 64, ctx => {
      ctx.drawImage(halo, 0, 0, 64, 64);
      ctx.fillStyle = '#fffce4';
      ctx.translate(32, 32);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(-26, 0);
        ctx.quadraticCurveTo(-1, -1, 0, -31);
        ctx.lineTo(0, 0);
        ctx.fill();
        ctx.rotate(Math.PI / 2);
      }
    });
    const tail = texture(96, 8, ctx => {
      const g = ctx.createLinearGradient(0, 0, 96, 0);
      g.addColorStop(0, color + '00');
      g.addColorStop(.55, color + '9a');
      g.addColorStop(.88, color);
      g.addColorStop(1, '#fffbd7');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(96, 0);
      ctx.lineTo(96, 8);
      ctx.lineTo(0, 5);
      ctx.fill();
    });
    return { halo, spark, tail };
  }

  const lights = ['#ffb34f', '#ffdf8b', '#fffbde', '#82caff', '#ff8172', '#ff90af', '#befd65', '#6dffe1'].map(light);
  const foil = ['#f9c465', '#fff2bb', '#bc6926', '#ffe9aa', '#f79369', '#b0deff'];

  const snow = texture(40, 40, ctx => {
    const g = ctx.createRadialGradient(20, 20, 2, 20, 20, 20);
    g.addColorStop(0, '#fffefa');
    g.addColorStop(.41, '#e0f7ffed');
    g.addColorStop(.63, '#a6d7ff60');
    g.addColorStop(1, '#96c7ff00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 40, 40);
  });

  const petal = texture(56, 40, ctx => {
    const g = ctx.createLinearGradient(5, 25, 46, 5);
    g.addColorStop(0, '#cc416e');
    g.addColorStop(.43, '#ff92a4');
    g.addColorStop(1, '#fff0d6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(3, 22);
    ctx.bezierCurveTo(15, 7, 30, -3, 50, 8);
    ctx.lineTo(45, 15);
    ctx.lineTo(54, 14);
    ctx.bezierCurveTo(46, 38, 20, 38, 3, 22);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(3, 22);
    ctx.quadraticCurveTo(29, 22, 46, 15);
    ctx.strokeStyle = '#fff3da90';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // 按弧长等距采样，避免心尖与凹口的金粉挤成两个亮斑。
  function heartContour(count) {
    const path = [];
    let total = 0;
    for (let i = 0; i <= 384; i++) {
      const a = i * TAU / 384;
      const x = Math.sin(a) ** 3;
      const y = (-13 * Math.cos(a) + 5 * Math.cos(a*2) + 2 * Math.cos(a*3) + Math.cos(a*4) - 2.54) / 16;
      if (i) total += Math.hypot(x - path[i-1].x, y - path[i-1].y);
      path.push({x, y, total});
    }
    let index = 0;
    return Array.from({length:count}, (_, i) => {
      const d = total * i / count;
      while (path[index+1].total < d) index++;
      const p = path[index], q = path[index+1];
      const k = (d-p.total) / (q.total-p.total);
      return {
        x:p.x + k*(q.x-p.x), y:p.y + k*(q.y-p.y),
        phase:i*2.4, hue:i%5 === 0 ? 5 : i%3 === 0 ? 1 : 0
      };
    });
  }
  const contour = heartContour(84);

  class GiftSky {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.visible = true;
      this.time = 0;
      this.last = null;
      this.raf = 0;
      this._scene = 'pine';
      this.stars = Array.from({ length: 95 }, (_, i) => ({
        u: Math.random(), v: Math.random(), r: rand(.65, 1.35),
        phase: rand(0, TAU), speed: rand(.65, 2), dust: i % 3 === 0,
        glow: i % 11 === 0, tint: i % 7 === 0 ? 3 : i % 2
      }));
      this.motes = Array.from({length:50}, (_, i) => ({
        u:(i + Math.random()) / 50, v:Math.random(), phase:rand(0, TAU),
        drift:rand(.44, 1.12), pulse:rand(1.6, 3.6), depth:Math.random()
      }));
      this.frame = this.frame.bind(this);
      this.wake = this.wake.bind(this);
      this.resize = this.resize.bind(this);
      this.onMotion = () => {
        this.shells.length = 0;
        this.launches.length = 0;
        this.flakes.length = 0;
        this.pulse = null;
        this.start = -10;
        this.next = this.time + 1;
        this.wake();
      };
      this.reset();
      this.resize();
      document.addEventListener('visibilitychange', this.wake);
      window.addEventListener('resize', this.resize);
      this.motion.addEventListener
        ? this.motion.addEventListener('change', this.onMotion)
        : this.motion.addListener(this.onMotion);
      if ('ResizeObserver' in window) {
        this.sizeObserver = new ResizeObserver(this.resize);
        this.sizeObserver.observe(canvas);
      }
      if ('IntersectionObserver' in window) {
        this.viewObserver = new IntersectionObserver(([entry]) => {
          this.visible = entry.isIntersecting;
          this.wake();
        });
        this.viewObserver.observe(canvas);
      }
    }

    get scene() { return this._scene; }

    set scene(value) {
      const next = ['pink','glow','peach'].includes(value) ? value : 'pine';
      if (next !== this._scene) {
        this._scene = next;
        if (!this.raf) this.wake();
      }
    }

    resize() {
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      if (!w || !h) return;
      this.w = w;
      this.h = h;
      this.size = Math.min(w, h * .78, 760);
      this.dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(1500000 / (w * h)));
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.ctx.globalCompositeOperation = 'lighter';
      this.wake();
    }

    wake() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.last = null;
      this.raf = !document.hidden && this.visible ? requestAnimationFrame(this.frame) : 0;
    }

    destroy() {
      this.visible = false;
      cancelAnimationFrame(this.raf);
      document.removeEventListener('visibilitychange', this.wake);
      window.removeEventListener('resize', this.resize);
      this.motion.removeEventListener
        ? this.motion.removeEventListener('change', this.onMotion)
        : this.motion.removeListener(this.onMotion);
      if (this.sizeObserver) this.sizeObserver.disconnect();
      if (this.viewObserver) this.viewObserver.disconnect();
    }

    reset() {
      this.opened = false;
      this.pulse = null;
      this.shells = [];
      this.launches = [];
      this.flakes = [];
      this.meteor = null;
      this.nextMeteor = this.time + rand(1.5, 2.7);
      this.side = 0;
      this.wake();
    }

    open(x, y) {
      this.reset();
      if (!this.w || !this.h) this.resize();
      this.opened = true;
      this.start = this.time;
      this.u = Number.isFinite(x) && this.w ? x / this.w : .5;
      this.v = Number.isFinite(y) && this.h ? y / this.h : .54;
      this.next = this.time + 2.7;
      if (this.motion.matches) {
        this.shell(this.u, this.v, .36, 0, 'still');
        return;
      }
      this.shell(this.u, this.v, .73, 0, 'fan');
      this.flakes = Array.from({ length: 30 }, (_, i) => {
        const angle = rand(-1.26, 1.26);
        return {
          delay: rand(0, .22), x: Math.sin(angle) * rand(.25, .69),
          y: Math.cos(angle) * rand(.42, 1.23), speed: rand(7, 15),
          drift: rand(6, 23), phase: rand(0, TAU), size: rand(3, 7),
          color: i % 6 === 0 ? i % 12 === 0 ? 4 : 5 : 0
        };
      });
      // 左右两朵错峰盛开，接着在顶端和两侧补出三层花冠。
      this.launch(.16, .20, .31, 0, .44, .75, 'willow');
      this.launch(.82, .25, .28, 1, .78, .76, 'peony');
      this.launch(.58, .105, .29, 0, 1.12, .76, 'ring');
      this.launch(.105, .39, .24, 2, 1.41, .58, 'peony');
      this.launch(.90, .15, .36, 3, 1.68, .71, 'willow');
    }

    burst(x, y) {
      if (!this.w || !this.h || !Number.isFinite(x) || !Number.isFinite(y)) return;
      const kind = this.motion.matches ? 'still' : ['ring', 'peony', 'willow'][Math.floor(rand(0, 3))];
      this.shell(x / this.w, y / this.h, rand(.25, .37), Math.floor(rand(0, 4)), kind);
      if (!this.raf) this.wake();
    }

    heart(x, y, dialogue) {
      if (!this.w || !this.h || !Number.isFinite(x) || !Number.isFinite(y)) return;
      this.pulse = { u:x/this.w, v:y/this.h, at:this.time, dialogue };
      if (!this.raf) this.wake();
    }

    launch(x, y, radius, palette, delay, duration, kind) {
      const first = this.time + delay - this.start < .95;
      this.launches.push({
        x, y, radius, palette, kind, at: this.time + delay, duration,
        fromX: first ? this.u : x * .66 + .17,
        fromY: first ? this.v : .79, curve: rand(-.085, .085)
      });
    }

    shell(x, y, radius, palette, kind) {
      const fan = kind === 'fan', ring = kind === 'ring', willow = kind === 'willow';
      const count = kind === 'still' ? 28 : fan ? 136 : willow ? 68 : 88;
      const colors = palettes[palette];
      const particles = [];
      const rotation = rand(0, TAU);
      for (let i = 0; i < count; i++) {
        const main = i % 3 !== 0;
        const angle = fan ? rand(-1.53, 1.53) : rotation + i * TAU / count + rand(-.018, .018);
        const r = fan ? rand(.45, 1.18) : main ? rand(ring ? .97 : .76, 1.05) : rand(.22, .69);
        const phase = rand(0, TAU);
        particles.push({
          dx: r * Math.sin(angle) * (fan ? .88 : 1),
          dy: -r * Math.cos(angle) * (fan ? 1.43 : 1),
          phase, speed: fan ? rand(2.1, 4.4) : willow ? 3.1 : 4.3,
          g: (fan ? .52 : willow ? .22 : .135) * rand(.8, 1.17),
          tint: ring ? main ? colors[0] : colors[3] : colors[i % colors.length],
          life: rand(.68, 1) * (willow ? 2.22 : fan ? 1.97 : 1.48),
          size: main ? rand(6, 11) : rand(4, 8), star: i % 7 === 0
        });
      }
      if (this.shells.length >= 8) this.shells.shift();
      this.shells.push({ x, y, radius, palette, kind, at: this.time, particles });
    }

    horizontal() {
      const d = this.dpr;
      this.ctx.setTransform(d, 0, 0, d, 0, 0);
    }

    glow(x, y, width, alpha, color = 0, height = width, star = false) {
      const ctx = this.ctx;
      ctx.globalAlpha = unit(alpha);
      ctx.drawImage(star ? lights[color].spark : lights[color].halo,
        x - width / 2, y - height / 2, width, height);
    }

    streak(ax, ay, bx, by, width, alpha, color) {
      const dx = bx - ax, dy = by - ay;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < .6) return;
      const k = this.dpr / length;
      const ctx = this.ctx;
      ctx.setTransform(dx * k, dy * k, -dy * k, dx * k, ax * this.dpr, ay * this.dpr);
      ctx.globalAlpha = unit(alpha);
      ctx.drawImage(lights[color].tail, 0, -width / 2, length, width);
      this.horizontal();
    }

    // 文字和两只小动物所在的画面中央让开一些，边缘保留完整景深。
    clarity(x, y) {
      const dy = y / this.h;
      const focal = Math.min(Math.abs(dy - .68) / .16, Math.abs(dy - (this.opened ? .31 : .23)) / .2);
      const centre = unit((.48 - Math.abs(x - this.w*.5)/this.size) * 5.5);
      return 1 - .78 * centre * unit((1 - focal)*2.6);
    }

    weather(t) {
      const {ctx, w, h, dpr, motes, scene} = this;
      const scale = Math.min(1.35, this.size/390);
      const n = scene === 'pine' ? motes.length : scene === 'peach' ? 23 : scene === 'pink' ? 42 : 30;
      for (let i = 0; i < n; i++) {
        const m = motes[i*17 % motes.length];
        const a = t * m.drift + m.phase;
        const depth = m.depth, sway = Math.sin(a);
        if (scene === 'glow') {
          const x = m.u*w + 22*sway + 7*Math.cos(a*2.3);
          const y = (.32 + m.v*.64)*h + 23*Math.cos(a*.79) + 6*Math.sin(a*2.6);
          const alpha = (.1 + .84*(.5 + .5*Math.sin(t*m.pulse + m.phase))**1.65)*this.clarity(x,y);
          const hue = i%4 === 1 ? 7 : i%4 === 2 ? 1 : 6;
          const edge = scale * (12 + 21*depth);
          this.glow(x,y,edge*1.8,alpha*.32,hue);
          this.glow(x,y,edge*.63,alpha,hue);
          continue;
        }
        const flower = scene === 'peach' || (scene === 'pink' && i%3===0);
        const speed = (flower ? 22 : 14) + depth * 27;
        const y = (m.v*(h+40) + t*speed) % (h+40) - 20;
        const drift = 8*Math.cos(t*.71) + (flower ? 39 : 16)*sway + 5*Math.cos(a*2.5);
        const x = m.u*w + drift;
        const fade = this.clarity(x,y) * (.35 + .55*depth);
        if (!flower) {
          const r = scale * (2.6 + depth**3*7.5);
          ctx.globalAlpha = fade;
          ctx.drawImage(snow,x-r/2,y-r/2,r,r);
        } else {
          const theta = a*1.38 + sway*.57;
          const c = dpr * Math.cos(theta), s = dpr * Math.sin(theta);
          const r = scale * (6 + 11*depth);
          const height = r * (.15 + .63*Math.abs(Math.cos(a*1.75)));
          ctx.setTransform(c,s,-s,c,x*dpr,y*dpr);
          ctx.globalAlpha = fade;
          ctx.drawImage(petal,-r/2,-height/2,r,height);
        }
      }
      this.horizontal();
    }

    drawHeart() {
      const {pulse,ctx} = this;
      const t = this.time-pulse.at;
      if (t >= 2.55) { this.pulse = null; return; }
      const quiet = this.motion.matches;
      const fade = unit((2.55-t)/.73);
      const expansion = quiet ? 1 : ease(t/.44);
      const scatter = quiet ? 0 : unit((t-1.68)/.87)**2;
      const compact = pulse.dialogue && !pulse.dialogue.speech.hidden;
      const radius = (compact ? pulse.dialogue.radius : Math.min(83,this.size*.163)) * (expansion + (quiet ? 0 : .021 * Math.sin(t*7)*expansion));
      const x = pulse.u*this.w, y = (compact ? pulse.dialogue.centerY : pulse.v*this.h) - (quiet ? 0 : 9*unit(t/2.55));
      this.glow(x,y,radius*2.8,fade*.19,5);
      if (!quiet && t<.37) this.glow(x,y,81,(1-t/.37)**2,1,81,true);
      if (expansion < .08) return;
      if (t<1.98) {
        ctx.beginPath();
        for (const p of contour) ctx.lineTo(x+p.x*radius, y+p.y*radius);
        ctx.closePath();
        const rose = this.scene==='pink';
        ctx.strokeStyle = rose?'#c61550':'#ff8899';
        ctx.globalAlpha = (rose?.83:.36) * expansion * unit((1.98-t)/.45);
        ctx.lineWidth = rose ? 5 : 3;
        ctx.stroke();
        ctx.strokeStyle=rose?'#fffadd':'#ffd583';
        ctx.lineWidth=1;
        ctx.globalAlpha = unit(ctx.globalAlpha*1.65);
        ctx.stroke();
      }
      for (let i=0; i<contour.length; i++) {
        const p = contour[i];
        const flicker = quiet ? .75 : .68+.30*Math.cos(t*9+p.phase);
        const drift = quiet ? 0 : Math.sin(t*4+p.phase);
        const r = radius * (1 + scatter*.19);
        const px = x + p.x*r + scatter*drift*21;
        const py = y + p.y*r + scatter*(19+Math.cos(p.phase)*25);
        if (!quiet && t < .44 && i%3 === 0) {
          const prev = radius * ease((t-.085)/.44);
          this.streak(x+p.x*prev,y+p.y*prev,px,py,1.3,.56,p.hue);
        }
        const size = i%7 === 2 ? 16 : 8;
        this.glow(px,py,size,fade*flicker*expansion,p.hue,size,i%7 === 2);
        if (!quiet) {
          const distance = r*(1 + .09*Math.cos(p.phase*1.76+t*.74));
          this.glow(x+p.x*distance + drift*(3+scatter*18),
            y+p.y*distance + 4*Math.cos(p.phase) + scatter*47,5.4,fade*(1.2-flicker)*expansion,i%2 ? 1 : 5);
        }
      }
    }

    ambience(t) {
      const { w, h, ctx } = this;
      for (const s of this.stars) {
        const x = s.u * w + (s.dust ? 13 * Math.sin(s.phase + t * .65) : 0);
        const y = s.dust ? (s.v * h + t * 7 * s.speed) % h : s.v * h;
        const intensity = (.15 + .65 * (.5 + .5 * Math.cos(s.phase + t * s.speed))) * this.clarity(x,y);
        if (s.glow) {
          const width = s.r * (5 + 10 * intensity);
          this.glow(x, y, width, intensity, s.tint, width, true);
        } else if (s.dust) {
          this.glow(x, y, s.r * 8, .86 * intensity, 1);
        } else {
          ctx.globalAlpha = intensity;
          ctx.fillStyle = '#fff5d8';
          ctx.fillRect(x, y, s.r, s.r);
        }
      }
      if (t > this.nextMeteor) {
        this.meteor = { at: t, x: rand(.49, 1.22), y: rand(-.06, .15) };
        this.nextMeteor = t + rand(4, 8);
      }
      if (!this.meteor) return;
      const p = (t - this.meteor.at) / 1.1;
      if (p > 1) { this.meteor = null; return; }
      const x = this.meteor.x * w - p * this.size * .78;
      const y = this.meteor.y * h + p * this.size * .47;
      const a = Math.sin(p * Math.PI);
      const r = this.size * .32 * a;
      this.streak(x + r, y - r * .6, x, y, 1.35, .76 * a, 3);
      this.glow(x, y, 16, a, 2, 16, true);
    }

    opening(t) {
      const { w, h, size, ctx } = this;
      const x = this.u * w, y = this.v * h;
      if (t < .86) {
        const glint=unit(1-t/.47);
        this.glow(x, y, size * 1.52, .61 * glint * glint, 0);
        this.glow(x, y, size * 1.65, .86 * glint, 1, size * .115);
        this.glow(x, y, size * .42, glint, 2, size * 1.91);
        for (const delay of [0, .12]) {
          const p = (t - delay) / .72;
          if (p < 0 || p > 1) continue;
          const r = size * (.05 + .61 * ease(p));
          ctx.beginPath();
          ctx.ellipse(x, y, r, r * .43, 0, 0, TAU);
          ctx.strokeStyle = '#ffe5a0';
          ctx.globalAlpha = .82 * (1 - p) ** 2;
          ctx.lineWidth = 1 + 3 * (1 - p);
          ctx.stroke();
        }
      }
      // 盒身落下时同步移动余辉，留一簇细小的星尘不断上升。
      const drift=ease((t-1.28)/1.35);
      const cx=x+(.5*w-x)*drift;
      const base=y+((this.restY || .62)*h-y)*drift;
      this.glow(cx, base, size * .41, .16 + .05 * Math.sin(t * 3), 0, size * .31);
      for (let i = 0; i < 23; ++i) {
        const p = (t * (.29 + i % 5 * .03) + i * .618) % 1;
        const dx = size * (Math.sin(t + i * 3.41 + 2 * p) * (.065 + p * .19));
        const dy = p * size * (.35 + i % 3 * .05);
        const r = (i % 4 === 0 ? 13 : 6) * (1 - p * .35);
        this.glow(cx + dx, base - dy, r, Math.min(1, t * 2) * Math.sin(p * Math.PI)*.52, i % 2, r, i % 4 === 0);
      }
      if (t >= 3.6) return;
      for (const f of this.flakes) {
        const age = t - f.delay;
        if (age < 0) continue;
        const flight = 1 - Math.exp(-2.4 * age);
        const px = x + size * f.x * flight + f.drift * Math.sin(f.phase + age * 4);
        const py = y + size * (.19 * age * age - f.y * flight);
        if (py > h + 12 || px < -14 || px > w + 14) continue;
        const turn = f.phase + f.speed * age;
        const a = Math.cos(turn * .39), b = Math.sin(turn * .39);
        const d = this.dpr;
        ctx.setTransform(a * d, b * d, -b * d, a * d, px * d, py * d);
        const flip = Math.sin(turn);
        ctx.globalAlpha = unit((3.35 - age) * 1.8) * this.clarity(px,py);
        ctx.fillStyle = foil[f.color || (flip > .52 ? 1 : flip < -.45 ? 2 : 0)];
        const width = f.size * (.14 + Math.abs(flip) * .75);
        ctx.fillRect(-width / 2, -f.size * .84, width, f.size * 1.68);
      }
      this.horizontal();
    }

    rockets() {
      if (this.time > this.next) {
        const side = this.side++ % 2;
        const x = rand(.09, .235);
        const y = Math.random() < .3 ? rand(.37, .50) : rand(.09, .23);
        this.launch(side ? 1 - x : x, y, rand(.18, .35), Math.floor(rand(0, 4)),
          0, rand(.62, .97), ['peony', 'ring', 'willow'][this.side % 3]);
        this.next = this.time + rand(1.18, 2.05);
      }
      for (let i = this.launches.length - 1; i >= 0; i--) {
        const item = this.launches[i];
        const age = this.time - item.at;
        if (age < 0) continue;
        if (age >= item.duration) {
          this.shell(item.x, item.y, item.radius, item.palette, item.kind);
          this.launches.splice(i, 1);
          continue;
        }
        const p = age / item.duration;
        const x = q => this.w * (item.fromX + (item.x - item.fromX) * q + Math.sin(Math.PI * q) * item.curve);
        const y = q => this.h * (item.y + (item.fromY - item.y) * (1 - q) ** 1.55);
        const back = Math.max(0, p - .14);
        this.streak(x(back), y(back), x(p), y(p), 2, .94, 1);
        this.glow(x(p), y(p), 24, 1, 0, 24, true);
        for (let j = 1; j <= 13; j++) {
          const q = p - j * .016;
          if (q > 0) this.glow(x(q) + Math.sin(j * 7.5) * j * .42, y(q), 6, 1 - j / 14, 1);
        }
      }
    }

    fireworks() {
      for (let i = this.shells.length - 1; i >= 0; --i) {
        const shell = this.shells[i], t = this.time - shell.at;
        const x = shell.x * this.w, y = shell.y * this.h, radius = shell.radius * this.size;
        const still = shell.kind === 'still';
        const willow = shell.kind === 'willow';
        if (t > (still ? 1.05 : 2.25)) { this.shells.splice(i, 1); continue; }
        if (!still && t < .46) {
          const a = (1 - t / .46) ** 2;
          this.glow(x, y, radius * 1.65, a, palettes[shell.palette][2]);
          this.glow(x, y, radius * .48, a, 2, radius * .48, true);
        }
        for (const p of shell.particles) {
          const age = t / p.life;
          if (age >= 1) continue;
          const travel = still ? .75 : 1 - Math.exp(-p.speed * t);
          const px = x + p.dx * radius * travel;
          const py = y + (p.dy * travel + (still ? 0 : p.g * t * t)) * radius;
          if (px < -14 || px > this.w + 14 || py < -14 || py > this.h + 14) continue;
          const flash = still ? 1 : .74 + .26 * Math.cos(t * 21 + p.phase);
          const a = still ? 1 - age : Math.min(1, 2.5 * (1 - age)) * flash;
          if (!still) {
            // 阻力和重力的解析轨迹，低帧率时尾迹也保持相同长度。
            const back = Math.max(0, t - (willow ? .19 : .103));
            const delta = 1 - Math.exp(-p.speed * back);
            const tx = x + p.dx * radius * delta;
            const ty = y + (p.dy * delta + p.g * back * back) * radius;
            this.streak(tx, ty, px, py, .55 + p.size * .072, a * .87, p.tint);
            if ((willow || p.star) && t > .12) {
              this.glow(tx, ty, 4 + 3 * flash, a * .64, 1);
            }
          }
          const size = p.size * (p.star ? 1.35 : .89) * (.82 + .26 * flash);
          this.glow(px, py, size, a, p.tint, size, p.star);
        }
      }
    }

    frame(ms) {
      this.raf = 0;
      if (!this.visible || document.hidden || !this.w || !this.h) return;
      const dt = this.last === null ? 0 : (ms - this.last) * .001;
      const reduced = this.motion.matches;
      const interval = reduced ? .06 : this.opened && this.time - this.start < 4 ? .014 : .03;
      if (this.last === null || dt >= interval) {
        this.time += Math.min(.45, dt);
        this.last = ms;
        this.horizontal();
        this.ctx.clearRect(0, 0, this.w, this.h);
        this.ambience(reduced ? 0 : this.time);
        this.weather(reduced ? 0 : this.time);
        if (this.opened && !reduced) {
          this.opening(this.time - this.start);
          this.rockets();
        }
        this.fireworks();
        if (this.pulse) this.drawHeart();
      }
      if (!reduced || this.shells.length || this.pulse) this.raf = requestAnimationFrame(this.frame);
    }
  }
  window.GiftSky = GiftSky;
})();
