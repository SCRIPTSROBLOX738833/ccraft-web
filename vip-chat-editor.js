/**
 * vip-chat-editor.js — محرر شكل الرسائل + متجر الأشكال (بيتحمّل لما المستخدم يفتح إعدادات الشات)
 *
 * mountEditor(host, ctx) / mountStore(host, ctx)
 * ctx = { isVip, getCurrent(), onApplied(spec|null, source), onPublished() }
 * كل الكتابة عن طريق RPC بتتأكد من VIP وبتفحص المواصفات تاني على السيرفر.
 */
import { supabase } from './supabase-config.js';
import { cleanBubble, applyBubble, ensureCss } from './vip-chat-style.js';

const ERR = {
    not_logged_in: 'لازم تسجل دخول.', not_vip: 'الميزة دي للـ VIP بس.', banned_or_missing: 'حسابك مش متاح.',
    invalid: 'فيه قيمة مش صالحة في التصميم.', slow_down: 'براحة شوية، جرب تاني بعد ثانيتين.',
    bad_name: 'اسم التصميم لازم يكون من 2 لـ 30 حرف وبدون رموز HTML.', too_many: 'وصلت الحد الأقصى: 10 تصميمات منشورة.',
    daily_limit: 'تقدر تنشر 3 تصميمات في اليوم بس.', not_found: 'التصميم ده مش موجود.',
};

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

let cssDone = false;
function css() {
    ensureCss();
    if (cssDone) return;
    cssDone = true;
    const st = document.createElement('style');
    st.textContent = `
.vce-lock{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:rgba(251,191,36,.1);border:1px solid rgba(251,191,36,.4);color:#fbbf24;font-size:.8rem;font-weight:800;margin-bottom:12px;}
.vce-lock a{color:#fbbf24;text-decoration:underline;}
.vce-prev{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:16px;background:var(--bg-main,#0a0a14);border:1px solid var(--border-color);margin-bottom:12px;}
.vce-prev .row{display:flex;}
.vce-prev .row.me{justify-content:flex-start;}
.vce-bub{display:inline-block;padding:9px 14px;font-size:.88rem;line-height:1.5;max-width:86%;word-break:break-word;font-weight:600;}
.vce-h{font-weight:900;font-size:.85rem;margin:16px 0 8px;color:var(--text-main);}
.vce-opts{display:flex;flex-wrap:wrap;gap:7px;}
.vce-opt{padding:8px 13px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid var(--border-color);color:var(--text-main);font-family:inherit;font-weight:800;font-size:.78rem;cursor:pointer;margin:0;min-width:unset;}
.vce-opt.on{border-color:#fbbf24;background:rgba(251,191,36,.12);color:#fbbf24;}
.vce-presets{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;}
.vce-presets::-webkit-scrollbar{display:none;}
.vce-presets .vce-bub{flex:0 0 auto;cursor:pointer;max-width:none;padding:7px 14px;font-size:.78rem;}
.vce-colors{display:flex;flex-direction:column;gap:8px;margin-top:8px;}
.vce-ci{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid var(--border-color);}
.vce-ci input[type=color]{width:38px;height:38px;padding:0;border:0;background:none;border-radius:10px;cursor:pointer;flex-shrink:0;margin:0;}
.vce-ci input[type=number]{width:52px;padding:7px 4px;text-align:center;direction:ltr;margin:0;}
.vce-ci input[type=text]{width:86px;padding:7px;direction:ltr;text-align:center;margin:0;font-family:monospace;}
.vce-ci .lbl{font-size:.66rem;color:var(--text-muted);font-weight:800;}
.vce-ci .rm{margin-inline-start:auto;width:32px;height:32px;border-radius:50%;border:1px solid var(--border-color);background:rgba(248,113,113,.08);color:var(--danger,#f87171);cursor:pointer;padding:0;margin-top:0;margin-bottom:0;min-width:unset;}
.vce-add{margin:0;align-self:flex-start;padding:7px 13px;border-radius:50px;border:1px dashed var(--border-color);background:none;color:var(--text-muted);font-family:inherit;font-weight:800;font-size:.76rem;cursor:pointer;min-width:unset;}
.vce-range{display:flex;align-items:center;gap:10px;margin:6px 0;}
.vce-range label{width:76px;font-size:.76rem;font-weight:800;color:var(--text-muted);flex-shrink:0;}
.vce-range input[type=range]{flex:1;margin:0;padding:0;}
.vce-range output{width:32px;text-align:center;font-weight:900;font-size:.78rem;font-variant-numeric:tabular-nums;}
.vce-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 16px;border:0;border-radius:12px;cursor:pointer;font-family:inherit;font-weight:900;font-size:.85rem;margin:0;background:linear-gradient(135deg,#fde68a,#f59e0b);color:#3b2a00;min-width:unset;text-decoration:none;}
.vce-btn.ghost{background:rgba(255,255,255,.06);color:var(--text-main);border:1px solid var(--border-color);}
.vce-btn:disabled{opacity:.5;cursor:not-allowed;}
.vce-actions{display:flex;gap:8px;margin-top:16px;}
.vce-actions .vce-btn{flex:1;}
.vce-input{width:100%;padding:10px 12px;border-radius:12px;margin:0;font-family:inherit;}
.vce-note{color:var(--text-muted);font-size:.72rem;line-height:1.7;margin-top:6px;}
.vce-msg{padding:10px 12px;border-radius:12px;font-size:.78rem;font-weight:800;margin-top:10px;display:none;}
.vce-msg.show{display:block;}
.vce-msg.ok{background:rgba(52,211,153,.1);color:#34d399;border:1px solid rgba(52,211,153,.4);}
.vce-msg.err{background:rgba(248,113,113,.1);color:var(--danger,#f87171);border:1px solid rgba(248,113,113,.4);}
.vce-sort{display:flex;gap:7px;margin-bottom:12px;}
.vce-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;}
.vce-card{background:rgba(255,255,255,.03);border:1px solid var(--border-color);border-radius:16px;padding:12px 10px;display:flex;flex-direction:column;align-items:stretch;gap:8px;text-align:center;min-width:0;}
.vce-card .pv{background:var(--bg-main,#0a0a14);border-radius:12px;padding:12px 8px;display:flex;justify-content:center;}
.vce-card .pv .vce-bub{max-width:100%;font-size:.78rem;padding:7px 11px;}
.vce-card .nm{font-weight:900;font-size:.82rem;overflow-wrap:anywhere;}
.vce-card .mt{font-size:.68rem;color:var(--text-muted);overflow-wrap:anywhere;}
.vce-card .vce-btn{padding:8px 10px;font-size:.76rem;width:100%;}
.vce-empty{grid-column:1/-1;text-align:center;color:var(--text-muted);padding:22px;font-size:.82rem;}
@media (max-width:380px){.vce-grid{grid-template-columns:1fr;}}`;
    document.head.appendChild(st);
}

// ---------- أدوات الواجهة ----------
const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => Math.min(255, Math.max(0, v | 0)).toString(16).padStart(2, '0')).join('');
const isHex = v => /^#[0-9a-f]{6}$/i.test(v);

function colorInput(value, onChange, onRemove) {
    const w = el('div', 'vce-ci');
    const pick = el('input'); pick.type = 'color'; pick.value = value;
    const hex = el('input'); hex.type = 'text'; hex.maxLength = 7; hex.value = value; hex.setAttribute('aria-label', 'HEX');
    const rgbIn = ['R', 'G', 'B'].map(l => { const i = el('input'); i.type = 'number'; i.min = 0; i.max = 255; i.inputMode = 'numeric'; i.setAttribute('aria-label', l); return i; });
    const sync = (v, src) => {
        v = v.toLowerCase();
        if (src !== 'pick') pick.value = v;
        if (src !== 'hex') hex.value = v;
        if (src !== 'rgb') hexToRgb(v).forEach((n, i) => { rgbIn[i].value = n; });
        onChange(v);
    };
    pick.addEventListener('input', () => sync(pick.value, 'pick'));
    hex.addEventListener('input', () => { let v = hex.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (isHex(v)) sync(v, 'hex'); });
    rgbIn.forEach(i => i.addEventListener('input', () => { const [r, g, b] = rgbIn.map(x => Math.min(255, Math.max(0, parseInt(x.value, 10) || 0))); sync(rgbToHex(r, g, b), 'rgb'); }));
    hexToRgb(value).forEach((n, i) => { rgbIn[i].value = n; });
    w.append(pick, hex);
    ['R', 'G', 'B'].forEach((l, i) => { w.append(el('span', 'lbl', l), rgbIn[i]); });
    if (onRemove) { const rm = el('button', 'rm'); rm.type = 'button'; rm.innerHTML = '<i class="fa-solid fa-trash"></i>'; rm.setAttribute('aria-label', 'حذف اللون'); rm.onclick = onRemove; w.append(rm); }
    return w;
}

function colorList(host, colors, min, max, onChange) {
    host.textContent = '';
    colors.forEach((c, i) => host.append(colorInput(c, v => { colors[i] = v; onChange(); }, colors.length > min ? () => { colors.splice(i, 1); colorList(host, colors, min, max, onChange); onChange(); } : null)));
    if (colors.length < max) {
        const add = el('button', 'vce-add'); add.type = 'button'; add.innerHTML = '<i class="fa-solid fa-plus"></i> أضف لون';
        add.onclick = () => { colors.push(colors[colors.length - 1] || '#8b5cf6'); colorList(host, colors, min, max, onChange); onChange(); };
        host.append(add);
    }
}

function optGroup(options, current, onPick) {
    const host = el('div', 'vce-opts');
    options.forEach(([val, label]) => {
        const b = el('button', 'vce-opt' + (val === current ? ' on' : ''), label); b.type = 'button';
        b.onclick = () => { host.querySelectorAll('.vce-opt').forEach(x => x.classList.remove('on')); b.classList.add('on'); onPick(val); };
        host.append(b);
    });
    return host;
}

function range(label, min, max, val, onInput) {
    const w = el('div', 'vce-range'); const l = el('label', null, label);
    const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.value = val;
    const o = el('output', null, String(val));
    r.oninput = () => { o.textContent = r.value; onInput(parseInt(r.value, 10)); };
    w.append(l, r, o); return w;
}

function note(host, text, kind) {
    host.className = 'vce-msg show ' + (kind || '');
    host.textContent = text;
}

// ---------- الحالة والمواصفات ----------
const defaultState = () => ({
    fill: { type: 'gradient', colors: ['#8b5cf6', '#ec4899'], angle: 135, anim: 'none', speed: 5 },
    text: 'auto', textColor: '#ffffff',
    border: { type: 'none', colors: ['#fbbf24', '#f59e0b'], width: 2, anim: 'none' },
    glow: 0, radius: 18, shimmer: false,
});

function fromSpec(spec) {
    const st = defaultState();
    const s = cleanBubble(spec);
    if (!s) return st;
    st.fill = { type: s.fill.type, colors: s.fill.colors.length ? [...s.fill.colors] : st.fill.colors, angle: s.fill.angle, anim: s.fill.anim, speed: s.fill.speed };
    while (st.fill.colors.length < 2) st.fill.colors.push(st.fill.colors[0] || '#ec4899');
    if (s.text !== 'auto') { st.text = 'custom'; st.textColor = s.text; }
    st.border = { type: s.border.type, colors: s.border.colors ? [...s.border.colors] : [...st.border.colors], width: s.border.width || 2, anim: s.border.anim || 'none' };
    while (st.border.colors.length < 2) st.border.colors.push(st.border.colors[0] || '#f59e0b');
    st.glow = s.glow; st.radius = s.radius; st.shimmer = s.shimmer;
    return st;
}

function toSpec(st) {
    const f = st.fill, b = st.border;
    const fill = {
        type: f.type,
        colors: f.type === 'solid' ? [f.colors[0]] : f.type === 'gradient' ? f.colors.slice(0, 4) : [],
        angle: f.angle,
        anim: f.type === 'solid' && f.anim === 'flow' ? 'none' : f.anim,
        speed: f.speed,
    };
    const border = b.type === 'none' ? { type: 'none' } : {
        type: b.type,
        colors: b.type === 'solid' ? [b.colors[0]] : b.type === 'gradient' ? b.colors.slice(0, 4) : [],
        width: b.width,
        anim: b.type === 'solid' ? 'none' : b.anim,
    };
    return { fill, text: st.text === 'custom' ? st.textColor : 'auto', border, glow: st.glow, radius: st.radius, shimmer: st.shimmer };
}

const PRESETS = [
    ['نيون', { fill: { type: 'gradient', colors: ['#0f172a', '#312e81'], angle: 135, anim: 'pulse', speed: 6 }, text: 'auto', border: { type: 'solid', colors: ['#22d3ee'], width: 2, anim: 'none' }, glow: 14, radius: 18, shimmer: false }],
    ['غروب', { fill: { type: 'gradient', colors: ['#f97316', '#ec4899', '#8b5cf6'], angle: 120, anim: 'flow', speed: 4 }, text: 'auto', border: { type: 'none' }, glow: 8, radius: 20, shimmer: false }],
    ['ذهبي', { fill: { type: 'gradient', colors: ['#fde68a', '#f59e0b'], angle: 135, anim: 'none', speed: 5 }, text: 'auto', border: { type: 'solid', colors: ['#fbbf24'], width: 2, anim: 'none' }, glow: 10, radius: 16, shimmer: true }],
    ['قوس قزح', { fill: { type: 'rainbow', colors: [], angle: 90, anim: 'flow', speed: 5 }, text: '#ffffff', border: { type: 'none' }, glow: 10, radius: 22, shimmer: false }],
    ['ملكي', { fill: { type: 'solid', colors: ['#111827'], angle: 135, anim: 'none', speed: 5 }, text: 'auto', border: { type: 'gradient', colors: ['#8b5cf6', '#ec4899', '#f59e0b'], width: 3, anim: 'flow' }, glow: 8, radius: 14, shimmer: false }],
    ['جليد', { fill: { type: 'gradient', colors: ['#38bdf8', '#e0f2fe'], angle: 160, anim: 'none', speed: 5 }, text: 'auto', border: { type: 'none' }, glow: 6, radius: 24, shimmer: true }],
];

// ================= المحرر =================
export function mountEditor(host, ctx) {
    css();
    host.textContent = '';
    const st = fromSpec(ctx.getCurrent());

    if (!ctx.isVip) {
        const lock = el('div', 'vce-lock');
        lock.innerHTML = '<i class="fa-solid fa-crown"></i>';
        const t = el('span'); t.append('جرّب التصميم براحتك، بس الحفظ للـ VIP. ');
        const a = el('a', null, 'اشترك VIP'); a.href = 'vip.html'; t.append(a);
        lock.append(t); host.append(lock);
    }

    // معاينة
    const prev = el('div', 'vce-prev');
    const b1 = el('div', 'vce-bub', 'هلا بيك في الشات');
    const b2 = el('div', 'vce-bub', 'ده شكل رسايلي، شكلها إيه؟');
    [b1, b2].forEach(b => { const r = el('div', 'row me'); r.append(b); prev.append(r); });
    host.append(prev);

    const warn = el('div', 'vce-msg');
    const refresh = () => {
        const spec = toSpec(st);
        const ok = cleanBubble(spec);
        [b1, b2].forEach(b => ok ? applyBubble(b, spec) : null);
        if (!ok) note(warn, 'فيه قيمة مش صالحة في التصميم.', 'err'); else warn.className = 'vce-msg';
    };

    const body = el('div');
    host.append(body);

    const build = () => {
        body.textContent = '';

        // قوالب جاهزة
        body.append(el('div', 'vce-h', 'قوالب سريعة'));
        const pr = el('div', 'vce-presets');
        PRESETS.forEach(([name, spec]) => {
            const c = el('div', 'vce-bub', name); applyBubble(c, spec);
            c.onclick = () => { Object.assign(st, fromSpec(spec)); build(); refresh(); };
            pr.append(c);
        });
        body.append(pr);

        // التعبئة
        body.append(el('div', 'vce-h', 'تعبئة الفقاعة'));
        body.append(optGroup([['solid', 'لون واحد'], ['gradient', 'تدرج'], ['rainbow', 'قوس قزح']], st.fill.type, v => {
            st.fill.type = v; if (v === 'solid' && st.fill.anim === 'flow') st.fill.anim = 'none'; build(); refresh();
        }));
        if (st.fill.type !== 'rainbow') {
            const cols = el('div', 'vce-colors');
            if (st.fill.type === 'solid') {
                const tmp = [st.fill.colors[0]];
                colorList(cols, tmp, 1, 1, () => { st.fill.colors[0] = tmp[0]; refresh(); });
            } else {
                colorList(cols, st.fill.colors, 2, 4, refresh);
            }
            body.append(cols);
        }
        if (st.fill.type !== 'solid') body.append(range('الزاوية', 0, 360, st.fill.angle, v => { st.fill.angle = v; refresh(); }));
        body.append(el('div', 'vce-h', 'حركة التعبئة'));
        const fa = st.fill.type === 'solid' ? [['none', 'ثابت'], ['pulse', 'نبض'], ['glow', 'وهج متغيّر']] : [['none', 'ثابت'], ['flow', 'انسياب ألوان'], ['pulse', 'نبض'], ['glow', 'وهج متغيّر']];
        body.append(optGroup(fa, st.fill.anim, v => { st.fill.anim = v; refresh(); }));
        body.append(range('السرعة', 1, 10, st.fill.speed, v => { st.fill.speed = v; refresh(); }));

        // الحدود
        body.append(el('div', 'vce-h', 'الإطار'));
        body.append(optGroup([['none', 'بدون'], ['solid', 'لون'], ['gradient', 'تدرج'], ['rainbow', 'قوس قزح']], st.border.type, v => { st.border.type = v; build(); refresh(); }));
        if (st.border.type === 'solid' || st.border.type === 'gradient') {
            const bc = el('div', 'vce-colors');
            if (st.border.type === 'solid') {
                const tmp = [st.border.colors[0]];
                colorList(bc, tmp, 1, 1, () => { st.border.colors[0] = tmp[0]; refresh(); });
            } else colorList(bc, st.border.colors, 2, 4, refresh);
            body.append(bc);
        }
        if (st.border.type !== 'none') {
            body.append(range('السماكة', 1, 6, st.border.width, v => { st.border.width = v; refresh(); }));
            if (st.border.type !== 'solid') {
                body.append(optGroup([['none', 'إطار ثابت'], ['flow', 'إطار متحرك']], st.border.anim, v => { st.border.anim = v; refresh(); }));
            }
        }

        // تأثيرات
        body.append(el('div', 'vce-h', 'تأثيرات'));
        body.append(range('التوهج', 0, 30, st.glow, v => { st.glow = v; refresh(); }));
        body.append(range('الاستدارة', 0, 30, st.radius, v => { st.radius = v; refresh(); }));
        body.append(optGroup([['off', 'بدون لمعة'], ['on', 'لمعة متحركة']], st.shimmer ? 'on' : 'off', v => { st.shimmer = v === 'on'; refresh(); }));

        // لون الخط
        body.append(el('div', 'vce-h', 'لون الخط'));
        const tc = el('div', 'vce-colors');
        const renderText = () => {
            tc.textContent = '';
            if (st.text === 'custom') tc.append(colorInput(st.textColor, v => { st.textColor = v; refresh(); }));
        };
        body.append(optGroup([['auto', 'تلقائي'], ['custom', 'مخصص']], st.text, v => { st.text = v; renderText(); refresh(); }), tc);
        renderText();

        // أزرار
        const msg = el('div', 'vce-msg');
        const actions = el('div', 'vce-actions');
        if (ctx.isVip) {
            const save = el('button', 'vce-btn'); save.type = 'button'; save.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> حفظ';
            const reset = el('button', 'vce-btn ghost'); reset.type = 'button'; reset.innerHTML = '<i class="fa-solid fa-rotate-left"></i> الشكل الافتراضي';
            save.onclick = async () => {
                const spec = cleanBubble(toSpec(st));
                if (!spec) return note(msg, ERR.invalid, 'err');
                save.disabled = true;
                try {
                    const { data, error } = await supabase.rpc('save_chat_bubble', { p_bubble: spec });
                    if (error) throw error;
                    if (!data?.ok) throw new Error(ERR[data?.error] || 'تعذّر الحفظ');
                    ctx.onApplied(spec, 'editor');
                    note(msg, 'اتحفظ! رسايلك بتظهر بالشكل ده لكل الناس.', 'ok');
                } catch (e) { console.warn(e); note(msg, e.message || 'تعذّر الحفظ', 'err'); }
                save.disabled = false;
            };
            reset.onclick = async () => {
                reset.disabled = true;
                try {
                    const { data, error } = await supabase.rpc('reset_chat_bubble');
                    if (error) throw error;
                    if (!data?.ok) throw new Error(ERR[data?.error] || 'تعذّر');
                    ctx.onApplied(null, 'editor');
                    note(msg, 'رجعت للشكل الافتراضي.', 'ok');
                } catch (e) { console.warn(e); note(msg, e.message || 'تعذّر', 'err'); }
                reset.disabled = false;
            };
            actions.append(save, reset);
        } else {
            const go = el('a', 'vce-btn'); go.href = 'vip.html'; go.innerHTML = '<i class="fa-solid fa-crown"></i> اشترك VIP عشان تحفظ';
            actions.append(go);
        }
        body.append(actions, msg);

        // نشر في المتجر
        if (ctx.isVip) {
            body.append(el('div', 'vce-h', 'انشر تصميمك في المتجر'));
            const nm = el('input', 'vce-input'); nm.placeholder = 'اسم التصميم (2–30 حرف)'; nm.maxLength = 30;
            const pub = el('button', 'vce-btn'); pub.type = 'button'; pub.style.marginTop = '8px'; pub.style.width = '100%';
            pub.innerHTML = '<i class="fa-solid fa-share-nodes"></i> انشر في المتجر';
            const pmsg = el('div', 'vce-msg');
            pub.onclick = async () => {
                const spec = cleanBubble(toSpec(st));
                if (!spec) return note(pmsg, ERR.invalid, 'err');
                pub.disabled = true;
                try {
                    const { data, error } = await supabase.rpc('publish_chat_design', { p_name: nm.value, p_spec: spec });
                    if (error) throw error;
                    if (!data?.ok) throw new Error(ERR[data?.error] || 'تعذّر النشر');
                    nm.value = ''; ctx.onPublished?.();
                    note(pmsg, 'اتنشر التصميم في المتجر.', 'ok');
                } catch (e) { console.warn(e); note(pmsg, e.message || 'تعذّر النشر', 'err'); }
                pub.disabled = false;
            };
            body.append(nm, pub, pmsg, el('div', 'vce-note', 'أي VIP يقدر يستخدم تصميمك. الحد الأقصى 10 تصميمات، و3 في اليوم.'));
        }
    };
    build();
    host.append(warn);
    refresh();
}

// ================= المتجر =================
export function mountStore(host, ctx) {
    css();
    host.textContent = '';
    let sort = 'uses';

    const bar = el('div', 'vce-sort');
    const grid = el('div', 'vce-grid');
    const setSort = v => { sort = v; bar.querySelectorAll('.vce-opt').forEach(b => b.classList.toggle('on', b.dataset.k === v)); load(); };
    [['uses', 'الأكثر استخدامًا'], ['new', 'الأحدث']].forEach(([k, lb]) => {
        const b = el('button', 'vce-opt' + (k === sort ? ' on' : ''), lb); b.type = 'button'; b.dataset.k = k; b.onclick = () => setSort(k); bar.append(b);
    });
    host.append(bar, grid, el('div', 'vce-note', ctx.isVip ? 'اضغط "استخدم" عشان الشكل يتطبّق على رسايلك على طول.' : 'تصفّح الأشكال براحتك — الاستخدام للـ VIP بس.'));

    async function load() {
        grid.textContent = ''; grid.append(el('div', 'vce-empty', 'جارٍ التحميل...'));
        let rows = [];
        try {
            const q = supabase.from('public_chat_designs').select('*');
            const { data, error } = await (sort === 'uses'
                ? q.order('uses_count', { ascending: false }).order('created_at', { ascending: false })
                : q.order('created_at', { ascending: false })).limit(40);
            if (error) throw error;
            rows = data || [];
        } catch (e) {
            console.warn(e); grid.textContent = ''; grid.append(el('div', 'vce-empty', 'المتجر لسه مش متاح.')); return;
        }
        grid.textContent = '';
        if (!rows.length) { grid.append(el('div', 'vce-empty', 'مفيش أشكال منشورة لسه. كن أول واحد!')); return; }
        rows.forEach(d => {
            const spec = cleanBubble(d.spec);
            if (!spec) return;
            const card = el('div', 'vce-card');
            const pv = el('div', 'pv'); const bub = el('div', 'vce-bub', 'هلا بيك'); applyBubble(bub, spec); pv.append(bub);
            card.append(pv, el('div', 'nm', d.name), el('div', 'mt', `${d.author_name || 'مجهول'} · ${d.uses_count} استخدام`));
            if (ctx.isVip) {
                const use = el('button', 'vce-btn', 'استخدم'); use.type = 'button';
                use.onclick = async () => {
                    use.disabled = true;
                    try {
                        const { data, error } = await supabase.rpc('use_chat_design', { p_id: d.id });
                        if (error) throw error;
                        if (!data?.ok) throw new Error(ERR[data?.error] || 'تعذّر');
                        const applied = cleanBubble(data.bubble);
                        if (applied) ctx.onApplied(applied, 'store');
                        use.textContent = 'اتطبّق';
                    } catch (e) { console.warn(e); use.textContent = e.message || 'تعذّر'; use.disabled = false; }
                };
                card.append(use);
            } else {
                const go = el('a', 'vce-btn ghost', 'للـ VIP بس'); go.href = 'vip.html'; card.append(go);
            }
            if (ctx.meId && d.author_id === ctx.meId) {
                const del = el('button', 'vce-btn ghost', 'احذف تصميمي'); del.type = 'button';
                del.onclick = async () => { if (!confirm('تحذف التصميم ده من المتجر؟')) return; await supabase.rpc('delete_chat_design', { p_id: d.id }); load(); };
                card.append(del);
            }
            grid.append(card);
        });
    }
    load();
}
