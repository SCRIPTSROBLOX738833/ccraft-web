/**
 * vip-glow.js — توهج متحرك مع تغيّر الألوان.
 *
 * كل لون بيطلع بسطوع عالي، وأول ما يبدأ يروح السطوع بيهدى، وبعدين اللون اللي بعده يطلع مكانه بسطوع عالي تاني.
 * بنولّد @keyframes من ألوان متفحوصة (#rrggbb بس) وبنحقنها مرة واحدة لكل تركيبة ألوان.
 *
 * kind:
 *   'box'  → box-shadow + border-color  (كروت / فقاعات)
 *   'drop' → filter: drop-shadow        (دواير الصور / الأسماء)
 */
const HEX = /^#[0-9a-f]{6}$/i;
export const RAINBOW_LIST = ['#ff0055', '#ff9900', '#ffee00', '#33dd55', '#00ccff', '#7755ff', '#ff00cc'];

let styleEl = null;
const made = new Map();

function sheet() {
    if (styleEl) return styleEl;
    styleEl = document.createElement('style');
    styleEl.id = 'vip-glow-keyframes';
    document.head.appendChild(styleEl);
    return styleEl;
}

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

function frame(kind, color, blur, alpha) {
    const a = alpha; // '66' / '22'
    if (kind === 'drop') return `filter:drop-shadow(0 0 ${blur}px ${color}${a === 'ff' ? '' : a});`;
    // box: بنحط الظلّين دايماً (نفس العدد) عشان المتصفح يعرف يعمل interpolate
    return `box-shadow:0 0 ${blur}px ${color}${a === 'ff' ? '' : a},0 0 ${blur * 2}px ${color}${a === 'ff' ? '66' : '33'};border-color:${color};`;
}

/** بيرجّع اسم الـ animation. colors: 1..7 ألوان hex، peak: أقصى بلور بالبكسل (2..40) */
export function glowAnimName(kind, colorsIn, peakIn) {
    const colors = (colorsIn || []).filter(c => typeof c === 'string' && HEX.test(c)).map(c => c.toLowerCase()).slice(0, 7);
    if (!colors.length) return null;
    const peak = Math.min(40, Math.max(2, Math.round(Number(peakIn) || 10)));
    const low = Math.max(1, Math.round(peak * 0.18));
    const key = `${kind}|${colors.join(',')}|${peak}`;
    if (made.has(key)) return made.get(key);

    const name = 'vg' + hash(key);
    const n = colors.length;
    let css = '';
    if (n === 1) {
        // لون واحد: سطوع يطلع ويهدى
        const c = colors[0];
        css = `0%,100%{${frame(kind, c, low, '33')}}50%{${frame(kind, c, peak, 'ff')}}`;
    } else {
        for (let i = 0; i < n; i++) {
            const at = Math.round((i / n) * 100);
            const mid = Math.round(((i + 0.5) / n) * 100);
            // قمة السطوع مع لون i، وبعدها بيهدى وهو بيتحوّل للون اللي بعده
            css += `${at}%{${frame(kind, colors[i], peak, 'ff')}}${mid}%{${frame(kind, colors[(i + 1) % n], low, '33')}}`;
        }
        css += `100%{${frame(kind, colors[0], peak, 'ff')}}`;
    }
    sheet().appendChild(document.createTextNode(`@keyframes ${name}{${css}}`));
    made.set(key, name);
    return name;
}

/** مدة الدورة الكاملة: كل لون ياخد وقت حسب السرعة (1..10) */
export function glowDuration(nColors, speed) {
    const per = 0.5 + (11 - Math.min(10, Math.max(1, speed || 5))) * 0.25; // سرعة 10 → .75s، سرعة 1 → 3s
    return (Math.max(1, nColors) * per).toFixed(2) + 's';
}
