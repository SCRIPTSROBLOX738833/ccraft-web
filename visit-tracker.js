// visit-tracker.js — بيحسب زيارة واحدة لكل متصفح في اليوم من أي صفحة في الموقع.
// بيتضاف في كل صفحة بـ: <script type="module" src="visit-tracker.js"></script>
// الـ flag في localStorage بيمنع العدّ المكرر (نفس المفتاح اللي كان بيستخدمه index.html).
import { supabase, SUPABASE_URL, SUPABASE_KEY } from './supabase-config.js';

function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function trackVisitToday() {
    const key = todayKey();
    const flagKey = `ccraft_visited_${key}`;
    try {
        if (localStorage.getItem(flagKey)) return;
    } catch (e) { /* localStorage ممنوع (وضع خاص) — كمّل وعُدّ الزيارة */ }
    try {
        const { error } = await supabase.rpc('increment_daily_visit', { p_day: key });
        if (error) throw error;
        try { localStorage.setItem(flagKey, '1'); } catch (e) {}
    } catch (e) {
        console.error('trackVisitToday error:', e);
    }
}

// عداد لكل صفحة: مرة لكل متصفح لكل صفحة في اليوم، عشان نعرف الزيارات جاية من أنهي صفحات.
function pageName() {
    let p = (location.pathname.split('/').pop() || 'index').toLowerCase();
    p = p.replace(/\.html?$/, '');
    return p || 'index';
}

async function trackPageVisit() {
    const key = todayKey();
    const page = pageName();
    const flagKey = `ccraft_pv_${key}_${page}`;
    try {
        if (localStorage.getItem(flagKey)) return;
    } catch (e) { /* localStorage ممنوع — كمّل */ }
    try {
        const { error } = await supabase.rpc('increment_page_visit', { p_day: key, p_page: page });
        if (error) throw error;
        try { localStorage.setItem(flagKey, '1'); } catch (e) {}
    } catch (e) { /* العداد مش لازم يوقف الصفحة */ }
}

// /api/trace على Vercel (مسموح للمتصفح يخزّنه يوم)، ولو مش موجود (كلاودفلير) بنرجع لـ /cdn-cgi/trace
async function fetchTrace() {
    const res = await fetch('/api/trace');
    return res.ok ? res : fetch('/cdn-cgi/trace');
}

// عداد الدول: كلاودفلير بيرجّع دولة الزائر من /cdn-cgi/trace (سطر loc=XX) من غير أي Worker.
async function trackCountryVisit() {
    const key = todayKey();
    const flagKey = `ccraft_cv_${key}`;
    try {
        if (localStorage.getItem(flagKey)) return;
    } catch (e) { /* localStorage ممنوع — كمّل */ }
    try {
        const res = await fetchTrace();
        const txt = await res.text();
        const m = txt.match(/^loc=([A-Z]{2})$/m);
        const country = m ? m[1] : 'XX';
        const { error } = await supabase.rpc('increment_country_visit', { p_day: key, p_country: country });
        if (error) throw error;
        try { localStorage.setItem(flagKey, '1'); } catch (e) {}
    } catch (e) { /* العداد مش لازم يوقف الصفحة */ }
}

// ---------- متصل الآن (كل الصفحات) ----------
// نبضة كل 20 ثانية بتكتب صف في جدول presence (id, ts, country). المتصل = آخر نبضة من أقل من دقيقتين.
// الـ id ثابت لكل متصفح (نفس مفتاح index.html القديم) عشان نفس الشخص ما يتعدّش مرتين.
function getPresenceId() {
    try {
        let id = localStorage.getItem('ccraft_anon_id');
        if (!id) {
            id = 'a_' + crypto.randomUUID();
            localStorage.setItem('ccraft_anon_id', id);
        }
        return id;
    } catch (e) {
        // localStorage ممنوع — id لكل تاب بس أحسن من مفيش
        window.__ccPresenceId = window.__ccPresenceId || ('a_' + crypto.randomUUID());
        return window.__ccPresenceId;
    }
}

let _countryPromise = null;
// بترجّع كود الدولة (مثلاً EG) أو 'XX' لو مش معروفة. مصدّرة عشان login.html / profile.html يستخدموها.
export function getCountry() {
    if (_countryPromise) return _countryPromise;
    _countryPromise = (async () => {
        try {
            const cached = sessionStorage.getItem('ccraft_country');
            if (cached) return cached;
        } catch (e) {}
        try {
            const res = await fetchTrace();
            const m = (await res.text()).match(/^loc=([A-Z]{2})$/m);
            const c = m ? m[1] : 'XX';
            try { sessionStorage.setItem('ccraft_country', c); } catch (e) {}
            return c;
        } catch (e) { return 'XX'; }
    })();
    return _countryPromise;
}

let _presenceHasCountry = true; // لو العمود لسه مش موجود في الجدول نرجع للنبضة القديمة بدل ما النبضة تفشل
async function heartbeatPresence() {
    if (document.hidden) return;
    try {
        const id = getPresenceId();
        const ts = Date.now();
        if (_presenceHasCountry) {
            const country = await getCountry();
            const { error } = await supabase.from('presence').upsert({ id, ts, country });
            if (!error) return;
            _presenceHasCountry = false;
        }
        await supabase.from('presence').upsert({ id, ts });
    } catch (e) { /* النبضة مش لازم توقف الصفحة */ }
}

// "خروج": لما الزائر يقفل الصفحة أو يسيبها (يقلب تطبيق تاني على الموبايل) بنصفّر الـ ts
// عشان يتشال من عداد الأونلاين على طول بدل ما يفضل محسوب دقيقة.
// بنستخدم fetch بـ keepalive لأن طلبات supabase-js العادية بتتقطع لما الصفحة تتقفل.
// لو عنده تاب تاني مفتوح، النبضة الجاية (خلال 20 ثانية) بترجّعه تاني.
let _presenceLeft = false;
function leavePresence() {
    if (_presenceLeft) return;
    _presenceLeft = true;
    try {
        fetch(`${SUPABASE_URL}/rest/v1/presence`, {
            method: 'POST',
            keepalive: true,
            headers: {
                apikey: SUPABASE_KEY,
                Authorization: `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json',
                Prefer: 'resolution=merge-duplicates,return=minimal',
            },
            body: JSON.stringify({ id: getPresenceId(), ts: 0 }),
        }).catch(() => {});
    } catch (e) { /* مش مهم */ }
}

function startPresence() {
    heartbeatPresence();
    setInterval(heartbeatPresence, 20000);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) leavePresence();
        else { _presenceLeft = false; heartbeatPresence(); }
    });
    window.addEventListener('pagehide', leavePresence);
    window.addEventListener('pageshow', e => { if (e.persisted) { _presenceLeft = false; heartbeatPresence(); } });
}

// تجاهل البوتس وأدوات الفهرسة (Googlebot وغيره بيشغّل الجافاسكربت وبيتحسب زيارة في كل مرة).
// الفهرسة نفسها مش بتتأثر؛ ده بس بيمنع العدّ.
const BOT_RE = /bot|crawl|spider|slurp|googlebot|google-read-aloud|adsbot|mediapartners|apis-google|headless|lighthouse|pagespeed|facebookexternalhit|phantomjs|puppeteer|playwright|python-requests|curl|wget/i;
function isBot() {
    try {
        if (navigator.webdriver === true) return true;
        return BOT_RE.test(navigator.userAgent || '');
    } catch (e) { return false; }
}

if (!isBot()) {
    trackVisitToday();
    trackPageVisit();
    trackCountryVisit();
    startPresence();
}
