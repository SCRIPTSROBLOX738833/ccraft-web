/**
 * vip-style.js — عرض تخصيصات VIP (دائرة الصورة، حركة الصورة، لون الاسم، البنر، ثيم الكارت)
 *
 * أمان: كل القيم بتتفحص هنا تاني (نفس قواعد السيرفر في sql/vip_v3_features.sql) قبل ما تتحط في أي style،
 * وبنبني الـDOM بـ createElement/style.setProperty/textContent — مفيش innerHTML بقيم المستخدم.
 *
 * التوهج المتحرك (glow): السطوع بيطلع مع كل لون وبيهدى لما اللون يروح ويجي لون تاني مكانه (vip-glow.js).
 */
import { supabase } from './supabase-config.js';
import { glowAnimName, glowDuration, RAINBOW_LIST } from './vip-glow.js';

const HEX = /^#[0-9a-f]{6}$/i;
const IMG_RE = /^https:\/\/nthqrfsdshsreqdoksyv\.supabase\.co\/storage\/v1\/object\/public\/vip-assets\/[0-9a-f-]{36}\/(ring|banner|d[0-9])\.(png|webp)(\?t=\d{1,15})?$/;
const BAD_TEXT = /[<>&"'`\\]|[\u0000-\u001f\u007f]/;

const okHex = v => typeof v === 'string' && HEX.test(v);
const okColors = (a, min, max) => Array.isArray(a) && a.length >= min && a.length <= max && a.every(okHex);
const clampInt = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const lowerAll = a => a.map(c => c.toLowerCase());
const pick = (v, list, d) => (list.includes(v) ? v : d);

export const MAX_GRADIENT = 6;
export const RING_ANIMS = ['none', 'spin', 'pulse', 'glow', 'spinglow'];
export const NAME_ANIMS = ['none', 'shine', 'glow', 'shineglow', 'pulse', 'float', 'flicker', 'swing'];
export const PHOTO_ANIMS = ['none', 'spin', 'spin_rev', 'pulse', 'float', 'swing', 'heartbeat', 'flip', 'bounce'];
export const PHOTO_FX = ['none', 'hue', 'vivid', 'gray', 'sepia', 'warm', 'cool'];
export const NAME_FONTS = ['default', 'mono', 'serif', 'cursive', 'rounded'];
export const OVERLAYS = ['none', 'stars', 'snow', 'rain', 'bokeh', 'aurora', 'fireflies'];
export const PATTERNS = ['none', 'dots', 'grid', 'diagonal', 'stars', 'waves', 'checker'];
export const PARTICLES = ['none', 'stars', 'sparkles', 'snow', 'hearts', 'bubbles', 'embers'];
export const BORDERS = ['solid', 'dashed', 'dotted', 'double', 'groove'];
export const BADGE_STYLES = ['default', 'rose', 'cyan', 'emerald', 'violet', 'fire', 'ice', 'black', 'rainbow'];

const FONT_STACK = {
    mono: "ui-monospace,Menlo,Consolas,'Courier New',monospace",
    serif: "Georgia,'Times New Roman',serif",
    cursive: "'Segoe Script','Brush Script MT','Comic Sans MS',cursive",
    rounded: "'Arial Rounded MT Bold','Trebuchet MS',Verdana,sans-serif",
};

/** نص قصير آمن (شارة / سطر الحالة). بيرجّع null لو فيه رموز ممنوعة أو طوله غلط. */
export function cleanText(s, max) {
    if (typeof s !== 'string') return null;
    const t = s.trim();
    if (!t || t.length > max || BAD_TEXT.test(t)) return null;
    return t;
}

export function cleanPhoto(p) {
    if (!p || typeof p !== 'object') return null;
    return {
        anim: pick(p.anim, PHOTO_ANIMS, 'none'),
        speed: clampInt(p.speed, 1, 10, 5),
        fx: pick(p.fx, PHOTO_FX, 'none'),
    };
}

export function cleanRing(r) {
    if (!r || typeof r !== 'object') return null;
    const t = r.type;
    const photo = r.photo ? cleanPhoto(r.photo) : null;
    if (t === 'none') return photo ? { type: 'none', photo } : { type: 'none' };
    if (!['solid', 'gradient', 'rainbow', 'image'].includes(t)) return null;
    const out = {
        type: t,
        width: clampInt(r.width, 2, 10, 4),
        glow: clampInt(r.glow, 0, 40, 0),
        speed: clampInt(r.speed, 1, 10, 5),
        anim: RING_ANIMS.includes(r.anim) ? r.anim : 'none',
        colors: [],
    };
    if (t === 'solid') { if (!okColors(r.colors, 1, 1)) return null; out.colors = lowerAll(r.colors); }
    else if (t === 'gradient') { if (!okColors(r.colors, 2, MAX_GRADIENT)) return null; out.colors = lowerAll(r.colors); }
    else if (t === 'image') {
        if (typeof r.image !== 'string' || !IMG_RE.test(r.image)) return null;
        out.image = r.image;
        if (okColors(r.colors, 1, MAX_GRADIENT)) out.colors = lowerAll(r.colors);
    }
    if (photo) out.photo = photo;
    return out;
}

export function cleanName(n) {
    if (!n || typeof n !== 'object') return null;
    const font = pick(n.font, NAME_FONTS, 'default');
    if (n.type === 'default') return font === 'default' ? { type: 'default' } : { type: 'default', font };
    const anim = pick(n.anim, NAME_ANIMS, 'none');
    const glow = clampInt(n.glow, 0, 30, 10);
    const stroke = okHex(n.stroke) ? n.stroke.toLowerCase() : null;
    const extra = o => { o.font = font; if (stroke) o.stroke = stroke; return o; };
    if (n.type === 'solid' && okColors(n.colors, 1, 1)) {
        const a = anim === 'shineglow' ? 'glow' : anim === 'shine' ? 'none' : anim;
        return extra({ type: 'solid', colors: lowerAll(n.colors), anim: a, glow });
    }
    if (n.type === 'gradient' && okColors(n.colors, 2, MAX_GRADIENT)) return extra({ type: 'gradient', colors: lowerAll(n.colors), anim, glow });
    if (n.type === 'rainbow') return extra({ type: 'rainbow', colors: [], anim, glow });
    return null;
}

export function cleanBanner(b) {
    if (!b || typeof b !== 'object') return null;
    if (b.type === 'none') return { type: 'none' };
    const overlay = pick(b.overlay, OVERLAYS, 'none');
    if (b.type === 'solid' && okColors(b.colors, 1, 1)) return { type: 'solid', colors: lowerAll(b.colors), overlay };
    if (b.type === 'gradient' && okColors(b.colors, 2, MAX_GRADIENT)) return { type: 'gradient', colors: lowerAll(b.colors), anim: b.anim === 'flow' ? 'flow' : 'none', overlay };
    if (b.type === 'image' && typeof b.image === 'string' && IMG_RE.test(b.image)) {
        return { type: 'image', image: b.image, overlay, dim: clampInt(b.dim, 0, 80, 0), blur: clampInt(b.blur, 0, 12, 0) };
    }
    return null;
}

export function cleanCard(c) {
    if (!c || typeof c !== 'object') return null;
    const extras = {
        particles: pick(c.particles, PARTICLES, 'none'),
        tilt: c.tilt === true,
        badge_style: pick(c.badge_style, BADGE_STYLES, 'default'),
    };
    const bt = c.badge_text ? cleanText(c.badge_text, 14) : null;
    const tg = c.tagline ? cleanText(c.tagline, 60) : null;
    if (bt) extras.badge_text = bt;
    if (tg) extras.tagline = tg;
    if (c.preset === 'default') return { preset: 'default', ...extras };
    if (!(okHex(c.accent) && okHex(c.bg1) && okHex(c.bg2))) return null;
    const anim = c.anim === 'cycle' ? 'cycle' : 'none';
    const out = {
        preset: 'custom', accent: c.accent.toLowerCase(), bg1: c.bg1.toLowerCase(), bg2: c.bg2.toLowerCase(),
        glow: clampInt(c.glow, 0, 40, 0), anim, flow: c.flow === true, shimmer: c.shimmer === true, colors: [],
        radius: clampInt(c.radius, 8, 40, 20), border: pick(c.border, BORDERS, 'solid'), bwidth: clampInt(c.bwidth, 1, 6, 1),
        pattern: pick(c.pattern, PATTERNS, 'none'),
        ...extras,
    };
    if (anim === 'cycle') out.colors = okColors(c.colors, 1, MAX_GRADIENT) ? lowerAll(c.colors) : [out.accent];
    return out;
}

// ---------- CSS مشترك (يتحقن مرة واحدة) ----------
let cssInjected = false;
function injectCss() {
    if (cssInjected || typeof document === 'undefined') return;
    cssInjected = true;
    const st = document.createElement('style');
    st.textContent = `
.vip-ring{position:absolute;pointer-events:none;border-radius:50%;z-index:3;
  inset:calc(var(--vr-w,4px) * -1 - 2px);
  background:var(--vr-bg,transparent);
  -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - var(--vr-w,4px)),#000 calc(100% - var(--vr-w,4px) + .5px));
          mask:radial-gradient(farthest-side,transparent calc(100% - var(--vr-w,4px)),#000 calc(100% - var(--vr-w,4px) + .5px));
  filter:drop-shadow(0 0 var(--vr-glow,0px) var(--vr-glow-c,transparent));}
.vip-ring.spin{animation:vrSpin var(--vr-dur,6s) linear infinite;}
.vip-ring.pulse{animation:vrPulse var(--vr-dur,2s) ease-in-out infinite;}
/* صورة الإطار: فتحة النص = 80% من عرض الصورة، فبتتحط بحجم 125% من الأفاتار عشان الفتحة تنطبق عليه بالظبط */
.vip-ring-img{position:absolute;pointer-events:none;z-index:3;inset:-12.5%;width:125%;height:125%;object-fit:contain;max-width:none;
  filter:drop-shadow(0 0 var(--vr-glow,0px) var(--vr-glow-c,transparent));}
.vip-ring-img.spin{animation:vrSpin var(--vr-dur,6s) linear infinite;}
.vip-ring-img.pulse{animation:vrPulse var(--vr-dur,2s) ease-in-out infinite;}
@keyframes vrSpin{to{transform:rotate(360deg);}}
@keyframes vrPulse{0%,100%{transform:scale(1);opacity:1;}50%{transform:scale(1.07);opacity:.8;}}
@keyframes vnShine{to{background-position:200% center;}}
@keyframes vipFlow{from{background-position:0% 50%;}to{background-position:100% 50%;}}
@keyframes vipShim{0%,25%{background-position:0% 0;}100%{background-position:100% 0;}}
.vip-shim{position:relative;}
.vip-shim::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:1;
  background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.14) 50%,transparent 65%);background-size:250% 100%;
  animation:vipShim 3.2s ease-in-out infinite;}

/* حركة الصورة الشخصية نفسها */
@keyframes vpSpin{to{transform:rotate(360deg);}}
@keyframes vpSpinRev{to{transform:rotate(-360deg);}}
@keyframes vpPulse{0%,100%{transform:scale(1);}50%{transform:scale(1.09);}}
@keyframes vpFloat{0%,100%{transform:translateY(0);}50%{transform:translateY(-7px);}}
@keyframes vpSwing{0%,100%{transform:rotate(-12deg);}50%{transform:rotate(12deg);}}
@keyframes vpHeart{0%,100%{transform:scale(1);}14%{transform:scale(1.13);}28%{transform:scale(1);}42%{transform:scale(1.13);}70%{transform:scale(1);}}
@keyframes vpFlip{from{transform:perspective(500px) rotateY(0);}to{transform:perspective(500px) rotateY(360deg);}}
@keyframes vpBounce{0%,100%{transform:translateY(0) scale(1,1);}40%,60%{transform:translateY(-12px) scale(.96,1.05);}85%{transform:translateY(0) scale(1.06,.94);}}
@keyframes vpHue{to{filter:hue-rotate(360deg);}}

/* حركات الاسم */
@keyframes vnPulse{0%,100%{transform:scale(1);}50%{transform:scale(1.07);}}
@keyframes vnFloat{0%,100%{transform:translateY(0);}50%{transform:translateY(-4px);}}
@keyframes vnSwing{0%,100%{transform:rotate(-2.5deg);}50%{transform:rotate(2.5deg);}}
@keyframes vnFlicker{0%,19%,21%,23%,25%,54%,56%,100%{opacity:1;}20%,22%,24%,55%{opacity:.35;}}

/* جزيئات وتأثيرات الخلفية (كارت / بنر) */
.vip-fx,.vip-pat{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;z-index:-1;}
.vip-fx.top{z-index:1;}
.vip-fx>i{position:absolute;font-style:normal;line-height:1;left:calc(var(--x,50) * 1%);color:var(--fx-c,#fff);font-size:var(--s,12px);opacity:0;}
.vip-fx.tw>i{top:calc(var(--y,50) * 1%);animation:vfTw var(--d,3s) ease-in-out var(--dl,0s) infinite;}
.vip-fx.fall>i{top:-10%;animation:vfFall var(--d,9s) linear var(--dl,0s) infinite,vfSway 3.2s ease-in-out var(--dl,0s) infinite alternate;}
.vip-fx.rise>i{top:105%;animation:vfRise var(--d,9s) linear var(--dl,0s) infinite,vfSway 3.6s ease-in-out var(--dl,0s) infinite alternate;}
.vip-fx.bub>i{width:var(--s,12px);height:var(--s,12px);border-radius:50%;border:1px solid var(--fx-c,#fff);background:rgba(255,255,255,.08);}
.vip-fx.rain>i{top:-20%;width:1px;height:var(--s,14px);background:linear-gradient(transparent,var(--fx-c,#93c5fd));animation:vfFall var(--d,1s) linear var(--dl,0s) infinite;}
.vip-fx.bokeh>i{top:calc(var(--y,50) * 1%);width:var(--s,30px);height:var(--s,30px);border-radius:50%;background:var(--fx-c,#fff);filter:blur(7px);animation:vfBokeh var(--d,10s) ease-in-out var(--dl,0s) infinite alternate;}
.vip-fx.fly>i{top:calc(var(--y,50) * 1%);text-shadow:0 0 7px var(--fx-c,#fde047);animation:vfFly var(--d,7s) ease-in-out var(--dl,0s) infinite alternate;}
.vip-aur{position:absolute;inset:-25%;pointer-events:none;filter:blur(18px);
  background:radial-gradient(40% 60% at 30% 40%,rgba(52,211,153,.55),transparent 70%),radial-gradient(35% 55% at 70% 50%,rgba(139,92,246,.5),transparent 70%),radial-gradient(30% 50% at 50% 75%,rgba(34,211,238,.4),transparent 70%);
  animation:vfAur 9s ease-in-out infinite alternate;}
@keyframes vfTw{0%,100%{opacity:0;transform:scale(.4);}50%{opacity:.9;transform:scale(1);}}
@keyframes vfFall{0%{top:-10%;opacity:0;}10%{opacity:.9;}90%{opacity:.9;}100%{top:105%;opacity:0;}}
@keyframes vfRise{0%{top:105%;opacity:0;}10%{opacity:.85;}90%{opacity:.85;}100%{top:-10%;opacity:0;}}
@keyframes vfSway{from{transform:translateX(-10px);}to{transform:translateX(10px);}}
@keyframes vfBokeh{0%{opacity:.05;transform:translate(0,0);}50%{opacity:.35;}100%{opacity:.1;transform:translate(24px,-16px);}}
@keyframes vfFly{0%{opacity:.1;transform:translate(0,0);}30%{opacity:1;}60%{opacity:.2;transform:translate(26px,-14px);}100%{opacity:.9;transform:translate(-14px,18px);}}
@keyframes vfAur{from{transform:translateX(-6%) rotate(-3deg);}to{transform:translateX(6%) rotate(3deg);}}
.vip-pat{opacity:.55;}
.vip-pat.dots{background-image:radial-gradient(rgba(255,255,255,.35) 1.2px,transparent 1.6px);background-size:16px 16px;}
.vip-pat.grid{background-image:linear-gradient(rgba(255,255,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.08) 1px,transparent 1px);background-size:22px 22px;}
.vip-pat.diagonal{background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.08) 0 2px,transparent 2px 14px);}
.vip-pat.stars{background-image:radial-gradient(rgba(255,255,255,.75) 1px,transparent 1.5px),radial-gradient(rgba(255,255,255,.45) 1px,transparent 1.5px);background-size:47px 53px,83px 71px;background-position:0 0,23px 31px;}
.vip-pat.waves{background-image:repeating-radial-gradient(circle at 0 100%,transparent 0 14px,rgba(255,255,255,.08) 14px 16px);}
.vip-pat.checker{background-image:conic-gradient(rgba(255,255,255,.07) 25%,transparent 0 50%,rgba(255,255,255,.07) 0 75%,transparent 0);background-size:28px 28px;}
.vip-tagline{margin:6px 0 0;font-size:.86rem;font-weight:700;line-height:1.6;color:var(--vip-accent,#e5e7eb);opacity:.94;overflow-wrap:anywhere;}

@media (prefers-reduced-motion:reduce){
  .vip-ring.spin,.vip-ring.pulse,.vip-ring-img.spin,.vip-ring-img.pulse,.vip-shim::after{animation:none;}
  .vip-anim{animation:none !important;}
  .vip-fx,.vip-aur{display:none;}
}`;
    document.head.appendChild(st);
}

// ---------- الدائرة ----------
export function ringBackground(r) {
    if (r.type === 'solid') return r.colors[0];
    if (r.type === 'gradient') return `conic-gradient(from 0deg, ${[...r.colors, r.colors[0]].join(',')})`;
    if (r.type === 'rainbow') return 'conic-gradient(from 0deg,#ff0055,#ff9900,#ffee00,#33dd55,#00ccff,#7755ff,#ff00cc,#ff0055)';
    if (r.type === 'image' && r.colors.length) return r.colors[0];
    return 'transparent';
}

/** host: عنصر position:relative فيه الصورة. بيرجع true لو اتحط ring مخصص. */
export function renderRing(host, ringIn) {
    injectCss();
    host.querySelectorAll(':scope > .vip-ring, :scope > .vip-ring-img').forEach(n => n.remove());
    const r = cleanRing(ringIn);
    if (!r || r.type === 'none') return false;
    const dur = ((11 - r.speed) * 0.7 + 0.7).toFixed(1) + 's'; // سرعة 1..10 → 7.7s .. 1.4s
    let el;
    if (r.type === 'image') {
        el = document.createElement('img');
        el.className = 'vip-ring-img';
        el.alt = '';
        el.decoding = 'async';
        el.referrerPolicy = 'no-referrer';
        el.src = r.image;
    } else {
        el = document.createElement('div');
        el.className = 'vip-ring';
        el.style.setProperty('--vr-bg', ringBackground(r));
    }
    const glowCols = r.type === 'rainbow' ? RAINBOW_LIST : (r.colors.length ? r.colors : ['#a855f7']);
    el.style.setProperty('--vr-w', r.width + 'px');
    el.style.setProperty('--vr-glow', r.glow + 'px');
    el.style.setProperty('--vr-glow-c', glowCols[0]);
    el.style.setProperty('--vr-dur', dur);

    if (r.anim === 'glow' || r.anim === 'spinglow') {
        // سطوع بيطلع مع كل لون وبيهدى لما يروح ويجي اللون اللي بعده
        const name = glowAnimName('drop', glowCols, Math.max(r.glow, 10));
        const list = [];
        if (r.anim === 'spinglow') list.push(`vrSpin ${dur} linear infinite`);
        list.push(`${name} ${glowDuration(glowCols.length, r.speed)} ease-in-out infinite`);
        el.style.animation = list.join(',');
        el.classList.add('vip-anim');
    } else if (r.anim !== 'none') {
        el.classList.add(r.anim);
    }
    host.appendChild(el);
    return true;
}

// ---------- حركة الصورة الشخصية ----------
const PHOTO_KF = { spin: 'vpSpin', spin_rev: 'vpSpinRev', pulse: 'vpPulse', float: 'vpFloat', swing: 'vpSwing', heartbeat: 'vpHeart', flip: 'vpFlip', bounce: 'vpBounce' };
const PHOTO_FILTER = { vivid: 'saturate(1.5) contrast(1.08)', gray: 'grayscale(1)', sepia: 'sepia(.9)', warm: 'sepia(.35) saturate(1.4) hue-rotate(-12deg)', cool: 'saturate(1.2) hue-rotate(25deg)' };

/** el: عنصر الصورة الشخصية (.avatar-circle). الدايرة اللي حواليها بتفضل ثابتة والصورة هي اللي بتتحرك. */
export function applyPhoto(el, ringIn) {
    if (!el) return false;
    injectCss();
    el.style.animation = ''; el.style.filter = '';
    el.classList.remove('vip-anim');
    const r = cleanRing(ringIn);
    const ph = r && r.photo;
    if (!ph || (ph.anim === 'none' && ph.fx === 'none')) return false;
    const rotating = ph.anim === 'spin' || ph.anim === 'spin_rev' || ph.anim === 'flip';
    const dur = rotating ? ((11 - ph.speed) * 0.8 + 0.6) : ((11 - ph.speed) * 0.35 + 0.7);
    const list = [];
    if (ph.anim !== 'none') list.push(`${PHOTO_KF[ph.anim]} ${dur.toFixed(2)}s ${rotating ? 'linear' : 'ease-in-out'} infinite`);
    if (ph.fx === 'hue') list.push(`vpHue ${(dur * 2).toFixed(2)}s linear infinite`);
    else if (PHOTO_FILTER[ph.fx]) el.style.filter = PHOTO_FILTER[ph.fx];
    if (list.length) { el.style.animation = list.join(','); el.classList.add('vip-anim'); }
    return true;
}

// ---------- الاسم ----------
export function applyNameStyle(el, nIn) {
    injectCss();
    const n = cleanName(nIn);
    ['background', 'backgroundSize', 'webkitBackgroundClip', 'backgroundClip', 'webkitTextFillColor', 'color', 'animation', 'filter', 'fontFamily', 'webkitTextStroke'].forEach(p => { el.style[p] = ''; });
    el.classList.remove('vip-anim');
    if (!n) return false;
    if (n.font && FONT_STACK[n.font]) el.style.fontFamily = FONT_STACK[n.font];
    if (n.type === 'default') return false;

    const list = [];
    if (n.type === 'solid') {
        el.style.background = 'none';
        el.style.webkitTextFillColor = n.colors[0];
        el.style.color = n.colors[0];
    } else {
        const cols = n.type === 'rainbow' ? RAINBOW_LIST : n.colors;
        el.style.background = `linear-gradient(90deg, ${[...cols, cols[0]].join(',')})`;
        el.style.backgroundSize = n.type === 'rainbow' ? '300% auto' : '200% auto';
        el.style.webkitBackgroundClip = 'text';
        el.style.backgroundClip = 'text';
        el.style.webkitTextFillColor = 'transparent';
        el.style.color = 'transparent';
        if (n.type === 'rainbow' || n.anim === 'shine' || n.anim === 'shineglow') list.push(`vnShine ${n.type === 'rainbow' ? 4 : 3}s linear infinite`);
    }
    if (n.stroke) el.style.webkitTextStroke = `1px ${n.stroke}`;
    if (n.anim === 'glow' || n.anim === 'shineglow') {
        const cols = n.type === 'rainbow' ? RAINBOW_LIST : n.colors;
        const name = glowAnimName('drop', cols, Math.max(n.glow, 4));
        list.push(`${name} ${glowDuration(cols.length, 5)} ease-in-out infinite`);
    } else if (n.anim === 'pulse') list.push('vnPulse 1.8s ease-in-out infinite');
    else if (n.anim === 'float') list.push('vnFloat 2.4s ease-in-out infinite');
    else if (n.anim === 'swing') list.push('vnSwing 2.2s ease-in-out infinite');
    else if (n.anim === 'flicker') list.push('vnFlicker 3s linear infinite');
    el.style.animation = list.length ? list.join(',') : 'none';
    if (list.length) el.classList.add('vip-anim');
    return true;
}

// ---------- جزيئات وتأثيرات ----------
const FX = {
    stars: { ch: '✦', n: 16, cls: 'tw', s: [8, 16], d: [2, 5] },
    sparkles: { ch: '✧', n: 14, cls: 'tw', s: [10, 20], d: [2, 4.5] },
    snow: { ch: '❄', n: 16, cls: 'fall', s: [8, 16], d: [7, 14], c: '#e0f2fe' },
    hearts: { ch: '♥', n: 12, cls: 'rise', s: [10, 20], d: [6, 12], c: '#f472b6' },
    bubbles: { ch: '', n: 12, cls: 'rise bub', s: [8, 22], d: [7, 13] },
    embers: { ch: '●', n: 16, cls: 'rise', s: [3, 7], d: [4, 9], c: '#fb923c' },
    rain: { ch: '', n: 28, cls: 'rain', s: [10, 22], d: [0.7, 1.4], c: '#93c5fd' },
    bokeh: { ch: '', n: 8, cls: 'bokeh', s: [18, 46], d: [8, 16] },
    fireflies: { ch: '●', n: 14, cls: 'fly', s: [3, 6], d: [5, 10], c: '#fde047' },
};
const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** بيحط طبقة جزيئات جوه host. opts.color: لون الجزيئات (للأنواع اللي مالهاش لون ثابت)، opts.top: فوق المحتوى. */
export function renderFx(host, kind, opts = {}) {
    injectCss();
    if (kind === 'aurora') {
        const wrap = document.createElement('div');
        wrap.className = 'vip-fx' + (opts.top ? ' top' : '');
        const a = document.createElement('div'); a.className = 'vip-aur'; wrap.appendChild(a);
        host.appendChild(wrap);
        return wrap;
    }
    const cfg = FX[kind];
    if (!cfg) return null;
    const wrap = document.createElement('div');
    wrap.className = `vip-fx ${cfg.cls}` + (opts.top ? ' top' : '');
    wrap.style.setProperty('--fx-c', cfg.c || (okHex(opts.color) ? opts.color : '#ffffff'));
    const r = seeded(kind.length * 7919 + 17);
    const between = ([lo, hi]) => lo + r() * (hi - lo);
    for (let i = 0; i < cfg.n; i++) {
        const e = document.createElement('i');
        if (cfg.ch) e.textContent = cfg.ch;
        const d = between(cfg.d);
        e.style.setProperty('--x', (r() * 100).toFixed(1));
        e.style.setProperty('--y', (r() * 90).toFixed(1));
        e.style.setProperty('--d', d.toFixed(2) + 's');
        e.style.setProperty('--dl', (-r() * d).toFixed(2) + 's');
        e.style.setProperty('--s', between(cfg.s).toFixed(1) + 'px');
        wrap.appendChild(e);
    }
    host.appendChild(wrap);
    return wrap;
}

// ---------- البنر ----------
export function applyBanner(coverWrap, bIn) {
    injectCss();
    const b = cleanBanner(bIn);
    coverWrap.querySelectorAll(':scope > .vip-banner').forEach(n => n.remove());
    coverWrap.classList.remove('has-vip-banner');
    coverWrap.style.isolation = '';
    if (!b || b.type === 'none') return false;
    // isolation: البنر يفضل جوه الغلاف ومايطلعش فوق الصورة الشخصية/الكارت (كان بيغطّي أعلى الصفحة)
    coverWrap.style.isolation = 'isolate';
    const d = document.createElement('div');
    d.className = 'vip-banner';
    d.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;';
    const bg = document.createElement('div');
    bg.style.cssText = 'position:absolute;inset:0;';
    if (b.type === 'solid') bg.style.background = b.colors[0];
    else if (b.type === 'gradient') {
        bg.style.background = `linear-gradient(120deg, ${b.colors.join(',')})`;
        if (b.anim === 'flow') {
            bg.style.backgroundSize = '300% 300%';
            bg.style.animation = 'vipFlow 9s ease-in-out infinite alternate';
            bg.classList.add('vip-anim');
        }
    } else {
        bg.style.backgroundImage = `url("${b.image}")`; bg.style.backgroundSize = 'cover'; bg.style.backgroundPosition = 'center';
        if (b.blur > 0) { bg.style.filter = `blur(${b.blur}px)`; bg.style.transform = 'scale(1.1)'; }
    }
    d.appendChild(bg);
    if (b.type === 'image' && b.dim > 0) {
        const dim = document.createElement('div');
        dim.style.cssText = `position:absolute;inset:0;background:rgba(0,0,0,${(b.dim / 100).toFixed(2)});`;
        d.appendChild(dim);
    }
    if (b.overlay && b.overlay !== 'none') renderFx(d, b.overlay, { top: true, color: '#ffffff' });
    coverWrap.appendChild(d);
    coverWrap.classList.add('has-vip-banner');
    return true;
}

// ---------- الشارة وسطر الحالة ----------
const BADGES = {
    rose: ['#fecdd3', '#f43f5e', '#4c0519'], cyan: ['#a5f3fc', '#06b6d4', '#083344'], emerald: ['#a7f3d0', '#10b981', '#022c22'],
    violet: ['#ddd6fe', '#8b5cf6', '#2e1065'], fire: ['#fde047', '#ef4444', '#450a0a'], ice: ['#e0f2fe', '#38bdf8', '#082f49'],
    black: ['#52525b', '#09090b', '#fde68a'],
};
function applyBadge(card, style, text) {
    card.querySelectorAll('.vip-badge,.pv-badge').forEach(b => {
        ['background', 'backgroundSize', 'color', 'boxShadow', 'animation'].forEach(p => { b.style[p] = ''; });
        [...b.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
        b.append(document.createTextNode(' ' + (text || 'VIP')));
        if (style === 'rainbow') {
            b.style.background = `linear-gradient(90deg, ${[...RAINBOW_LIST, RAINBOW_LIST[0]].join(',')})`;
            b.style.backgroundSize = '300% auto'; b.style.color = '#111'; b.style.animation = 'vnShine 4s linear infinite';
        } else if (BADGES[style]) {
            const [c1, c2, tc] = BADGES[style];
            b.style.background = `linear-gradient(135deg, ${c1}, ${c2})`; b.style.color = tc; b.style.boxShadow = `0 0 12px ${c2}73`;
        }
    });
}
function applyTagline(card, text) {
    card.querySelectorAll('.vip-tagline').forEach(n => n.remove());
    if (!text) return;
    const anchor = card.querySelector('.username-row') || (card.querySelector('.pv-name') || {}).parentElement;
    if (!anchor) return;
    const d = document.createElement('div');
    d.className = 'vip-tagline';
    d.textContent = text;
    anchor.after(d);
}

function enableTilt(card) {
    const max = 7;
    const move = e => {
        const r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`;
    };
    const leave = () => { card.style.transform = ''; };
    card.style.transition = 'transform .12s ease-out';
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', leave);
    card.addEventListener('pointercancel', leave);
    card._vipTilt = { move, leave };
}
function disableTilt(card) {
    const t = card._vipTilt;
    if (t) { card.removeEventListener('pointermove', t.move); card.removeEventListener('pointerleave', t.leave); card.removeEventListener('pointercancel', t.leave); card._vipTilt = null; }
    card.style.transform = ''; card.style.transition = '';
}

// ---------- ثيم الكارت ----------
export function applyCardTheme(card, cIn) {
    injectCss();
    const c = cleanCard(cIn);
    card.style.removeProperty('--vip-accent');
    ['background', 'backgroundSize', 'borderColor', 'borderStyle', 'borderWidth', 'borderRadius', 'boxShadow', 'animation', 'isolation'].forEach(p => { card.style[p] = ''; });
    card.classList.remove('vip-themed', 'vip-anim', 'vip-shim');
    card.querySelectorAll(':scope > .vip-fx, :scope > .vip-pat').forEach(n => n.remove());
    disableTilt(card);
    applyBadge(card, 'default', '');
    applyTagline(card, '');
    if (!c) return false;

    const themed = c.preset === 'custom';
    const accent = themed ? c.accent : '#fbbf24';
    const needFx = c.particles !== 'none' || (themed && c.pattern !== 'none');
    if (needFx) {
        if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
        card.style.isolation = 'isolate';
        if (themed && c.pattern !== 'none') { const p = document.createElement('div'); p.className = 'vip-pat ' + c.pattern; card.prepend(p); }
        if (c.particles !== 'none') renderFx(card, c.particles, { color: accent });
    }
    if (c.tilt) enableTilt(card);
    applyBadge(card, c.badge_style, c.badge_text || '');
    applyTagline(card, c.tagline || '');
    if (themed) card.style.setProperty('--vip-accent', c.accent);
    else if (c.tagline) card.style.setProperty('--vip-accent', '#e5e7eb');
    if (!themed) return false;

    card.classList.add('vip-themed');
    card.style.background = `linear-gradient(160deg, ${c.bg1}, ${c.bg2})`;
    card.style.borderColor = c.accent;
    card.style.borderStyle = c.border;
    card.style.borderWidth = (c.border === 'double' ? Math.max(3, c.bwidth) : c.bwidth) + 'px';
    card.style.borderRadius = c.radius + 'px';
    card.style.boxShadow = `0 0 0 1px ${c.accent}33, 0 12px 44px ${c.accent}22` + (c.glow > 0 ? `, 0 0 ${c.glow}px ${c.accent}88` : '');

    const list = [];
    if (c.flow) { card.style.backgroundSize = '300% 300%'; list.push('vipFlow 10s ease-in-out infinite alternate'); }
    if (c.anim === 'cycle') {
        const cols = c.colors.length ? c.colors : [c.accent];
        list.push(`${glowAnimName('box', cols, Math.max(c.glow, 14))} ${glowDuration(cols.length, 5)} ease-in-out infinite`);
    }
    if (list.length) { card.style.animation = list.join(','); card.classList.add('vip-anim'); }
    if (c.shimmer) card.classList.add('vip-shim');
    return true;
}

// ---------- جلب + تطبيق ----------
export async function fetchCustomization(userRowId) {
    try {
        const { data } = await supabase.from('public_vip_customization').select('*').eq('user_id', userRowId).maybeSingle();
        return data || null;
    } catch (e) { console.warn('vip customization load failed', e); return null; }
}

/** targets: { ringHost, photoEl, nameEl, coverWrap, card } — كلهم اختياريين */
export function applyCustomization(targets, cust) {
    const out = { ring: false, photo: false, name: false, banner: false, card: false };
    if (!cust) return out;
    if (targets.ringHost) out.ring = renderRing(targets.ringHost, cust.ring);
    if (targets.photoEl) out.photo = applyPhoto(targets.photoEl, cust.ring);
    if (targets.nameEl) out.name = applyNameStyle(targets.nameEl, cust.name_style);
    if (targets.coverWrap) out.banner = applyBanner(targets.coverWrap, cust.banner);
    if (targets.card) out.card = applyCardTheme(targets.card, cust.card_theme);
    return out;
}
