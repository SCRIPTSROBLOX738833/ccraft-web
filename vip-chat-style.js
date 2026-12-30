/**
 * vip-chat-style.js — شكل فقاعات الشات المخصص للـ VIP
 *
 * أمان: كل مواصفات الشكل بتتفحص هنا بنفس قواعد السيرفر (vip_clean_bubble في sql/vip_chat_style.sql)
 * قبل ما تتحط في أي style، والقيم بتتحط بـ style.setProperty — مفيش innerHTML بقيم المستخدم.
 *
 * مواصفات الشكل (bubble spec):
 * {
 *   fill:   { type:'solid|gradient|rainbow', colors:[#hex..], angle:0-360, anim:'none|flow|pulse|glow', speed:1-10 },
 *   text:   'auto' | '#hex',
 *   border: { type:'none|solid|gradient|rainbow', colors:[#hex..], width:1-6, anim:'none|flow' },
 *   glow: 0-30, radius: 0-30, shimmer: true|false
 * }
 */
import { supabase } from './supabase-config.js';
import { glowAnimName, glowDuration, RAINBOW_LIST } from './vip-glow.js';

const HEX = /^#[0-9a-f]{6}$/i;
const okHex = v => typeof v === 'string' && HEX.test(v);
const okColors = (a, min, max) => Array.isArray(a) && a.length >= min && a.length <= max && a.every(okHex);
const RAINBOW = '#ff0055,#ff9900,#ffee00,#33dd55,#00ccff,#7755ff,#ff00cc,#ff0055';

// عدد صحيح بنفس منطق السيرفر: undefined/null → الافتراضي، غير كده لازم يكون رقم صحيح
function int(v, d) {
    if (v === undefined || v === null) return d;
    if (typeof v === 'number' && Number.isInteger(v)) return v;
    if (typeof v === 'string' && /^-?\d{1,6}$/.test(v)) return parseInt(v, 10);
    return NaN;
}
const inRange = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

export function cleanBubble(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const f = p.fill;
    const b = p.border === undefined ? { type: 'none' } : p.border;
    if (!f || typeof f !== 'object' || Array.isArray(f) || !b || typeof b !== 'object' || Array.isArray(b)) return null;

    const ft = f.type;
    if (!['solid', 'gradient', 'rainbow'].includes(ft)) return null;
    const bt = b.type === undefined ? 'none' : b.type;
    if (!['none', 'solid', 'gradient', 'rainbow'].includes(bt)) return null;

    const angle = int(f.angle, 135), speed = int(f.speed, 5), glow = int(p.glow, 0), radius = int(p.radius, 18), bw = int(b.width, 2);
    if (p.shimmer !== undefined && typeof p.shimmer !== 'boolean') return null;
    const shimmer = p.shimmer === true;
    const fanim = f.anim === undefined ? 'none' : f.anim;
    const banim = b.anim === undefined ? 'none' : b.anim;
    if (!inRange(angle, 0, 360) || !inRange(speed, 1, 10) || !inRange(glow, 0, 30) || !inRange(radius, 0, 30)) return null;
    if (!['none', 'flow', 'pulse', 'glow'].includes(fanim) || !['none', 'flow'].includes(banim)) return null;

    let fcols;
    if (ft === 'solid') { if (!okColors(f.colors, 1, 1)) return null; fcols = f.colors.map(c => c.toLowerCase()); }
    else if (ft === 'gradient') { if (!okColors(f.colors, 2, 4)) return null; fcols = f.colors.map(c => c.toLowerCase()); }
    else fcols = [];

    let text = p.text === undefined ? 'auto' : p.text;
    if (text !== 'auto') { if (!okHex(text)) return null; text = text.toLowerCase(); }

    const fill = { type: ft, colors: fcols, angle, anim: fanim, speed };
    if (bt === 'none') return { fill, text, border: { type: 'none' }, glow, radius, shimmer };

    if (!inRange(bw, 1, 6)) return null;
    let bcols;
    if (bt === 'solid') { if (!okColors(b.colors, 1, 1)) return null; bcols = b.colors.map(c => c.toLowerCase()); }
    else if (bt === 'gradient') { if (!okColors(b.colors, 2, 4)) return null; bcols = b.colors.map(c => c.toLowerCase()); }
    else bcols = [];
    return { fill, text, border: { type: bt, colors: bcols, width: bw, anim: banim }, glow, radius, shimmer };
}

// ---------- CSS مشترك (يتحقن مرة واحدة) ----------
let cssInjected = false;
export function ensureCss() {
    if (cssInjected || typeof document === 'undefined') return;
    cssInjected = true;
    const st = document.createElement('style');
    st.textContent = `
.vcb{position:relative;background:var(--vb-fill) !important;background-size:var(--vb-fs,100% 100%) !important;color:var(--vb-text,#fff) !important;
  border:0 !important;border-radius:var(--vb-r,18px) !important;box-shadow:var(--vb-glow,none);}
.vcb.vcb-flow{animation:vcbFlow var(--vb-dur,3s) ease-in-out infinite alternate;}
.vcb.vcb-pulse{animation:vcbPulse var(--vb-dur,3s) ease-in-out infinite;}
.vcb.vcb-ga{animation:var(--vb-ga);}
.vcb.vcb-border::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:var(--vb-bw,2px);pointer-events:none;
  background:var(--vb-border);background-size:var(--vb-bs,100% 100%);
  -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);mask-composite:exclude;}
.vcb.vcb-border.vcb-bflow::before{animation:vcbFlow var(--vb-dur,3s) ease-in-out infinite alternate;}
.vcb.vcb-shim::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.38) 50%,transparent 65%);background-size:250% 100%;
  animation:vcbShim 3s ease-in-out infinite;}
@keyframes vcbFlow{from{background-position:0% 50%;}to{background-position:100% 50%;}}
@keyframes vcbPulse{0%,100%{filter:brightness(1);}50%{filter:brightness(1.22) saturate(1.15);}}
@keyframes vcbShim{0%,25%{background-position:0% 0;}100%{background-position:100% 0;}}
@media (prefers-reduced-motion:reduce){.vcb.vcb-flow,.vcb.vcb-pulse,.vcb.vcb-ga,.vcb.vcb-border.vcb-bflow::before,.vcb.vcb-shim::after{animation:none;}}`;
    document.head.appendChild(st);
}

const VARS = ['--vb-ga', '--vb-fill', '--vb-fs', '--vb-text', '--vb-r', '--vb-glow', '--vb-dur', '--vb-border', '--vb-bs', '--vb-bw'];
const CLASSES = ['vcb', 'vcb-flow', 'vcb-pulse', 'vcb-ga', 'vcb-border', 'vcb-bflow', 'vcb-shim'];

export function clearBubble(el) {
    el.classList.remove(...CLASSES);
    VARS.forEach(v => el.style.removeProperty(v));
}

const lum = h => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** بيطبّق الشكل على عنصر الفقاعة. بيرجع true لو اتطبّق. */
export function applyBubble(el, specIn) {
    ensureCss();
    clearBubble(el);
    const s = cleanBubble(specIn);
    if (!s) return false;
    const dur = ((11 - s.fill.speed) * 0.6 + 0.8).toFixed(1) + 's'; // سرعة 1..10 → 6.8s .. 1.4s

    // التعبئة
    let fill;
    if (s.fill.type === 'solid') fill = s.fill.colors[0];
    else if (s.fill.type === 'gradient') fill = `linear-gradient(${s.fill.angle}deg, ${s.fill.colors.join(',')})`;
    else fill = `linear-gradient(${s.fill.angle}deg, ${RAINBOW})`;
    const flowFill = s.fill.anim === 'flow' && s.fill.type !== 'solid';
    el.style.setProperty('--vb-fill', fill);
    el.style.setProperty('--vb-fs', flowFill ? '300% 300%' : '100% 100%');
    el.style.setProperty('--vb-dur', dur);
    el.style.setProperty('--vb-r', s.radius + 'px');
    el.classList.add('vcb');
    if (flowFill) el.classList.add('vcb-flow');
    else if (s.fill.anim === 'pulse') el.classList.add('vcb-pulse');
    else if (s.fill.anim === 'glow') {
        // سطوع بيطلع مع كل لون وبيهدى لما اللون يروح ويجي اللون اللي بعده
        const cols = s.fill.type === 'rainbow' ? RAINBOW_LIST : s.fill.colors;
        el.style.setProperty('--vb-ga', `${glowAnimName('box', cols, Math.max(s.glow, 10))} ${glowDuration(cols.length, s.fill.speed)} ease-in-out infinite`);
        el.classList.add('vcb-ga');
    }
    if (s.shimmer) el.classList.add('vcb-shim');

    // لون الخط
    let text = s.text;
    if (text === 'auto') {
        text = s.fill.type === 'rainbow' ? '#ffffff'
            : (s.fill.colors.reduce((a, c) => a + lum(c), 0) / s.fill.colors.length > 0.45 ? '#111827' : '#ffffff');
    }
    el.style.setProperty('--vb-text', text);

    // الحدود
    let glowColor = s.fill.colors[0] || '#a855f7';
    if (s.border.type !== 'none') {
        const bflow = s.border.anim === 'flow' && s.border.type !== 'solid';
        let bg;
        if (s.border.type === 'solid') bg = s.border.colors[0];
        else if (s.border.type === 'gradient') bg = `linear-gradient(135deg, ${s.border.colors.join(',')})`;
        else bg = `linear-gradient(135deg, ${RAINBOW})`;
        el.style.setProperty('--vb-border', bg);
        el.style.setProperty('--vb-bs', bflow ? '300% 300%' : '100% 100%');
        el.style.setProperty('--vb-bw', s.border.width + 'px');
        el.classList.add('vcb-border');
        if (bflow) el.classList.add('vcb-bflow');
        glowColor = s.border.colors[0] || glowColor;
    }

    // التوهج
    if (s.glow > 0) el.style.setProperty('--vb-glow', `0 0 ${s.glow}px ${glowColor}, 0 0 ${s.glow * 2}px ${glowColor}55`);
    return true;
}

/** بيجيب أشكال مجموعة يوزرز (VIP بس بيرجع لهم شكل). بيرجع { userId: spec } وما بيرميش error. */
export async function fetchBubbles(ids) {
    const out = {};
    const list = [...new Set((ids || []).filter(Boolean))];
    if (!list.length) return out;
    try {
        const { data, error } = await supabase.from('public_vip_chat_style').select('user_id, bubble').in('user_id', list);
        if (error) throw error;
        (data || []).forEach(r => { const s = cleanBubble(r.bubble); if (s) out[r.user_id] = s; });
    } catch (e) { console.warn('vip chat style load failed', e); }
    return out;
}
