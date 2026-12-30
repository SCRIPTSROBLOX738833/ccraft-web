import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

// ============================================================
// supabase-config.js — إعداد Supabase المركزي
// ============================================================
// المفتاح هنا publishable (للمتصفح) — مصمم يكون علني. الأمان الحقيقي بيجي من
// سياسات RLS في قاعدة البيانات، مش من إخفاء المفتاح. ماتحطش هنا أبدًا
// service_role key ولا أي مفتاح سري.

import { SUPABASE_URL, SUPABASE_KEY } from './supabase-keys.js';
export { SUPABASE_URL, SUPABASE_KEY };

// ============================================================
// كاش القراءة (لتوفير كوتا Supabase)
// ============================================================
// بيتطبق على كل الصفحات اللي بتستورد supabase من الملف ده.
//  - بنكاشي طلبات GET/HEAD على جداول القراءة العامة بس (القايمة تحت) لمدة قصيرة.
//  - الكاش في الذاكرة + sessionStorage (بيتمسح لما التاب يتقفل).
//  - أي كتابة (insert/update/delete/rpc) بتمسح الكاش كله، إلا عدّادات الزيارات والـ presence والشات
//    (عشان بيحصلوا مع كل زيارة ولو مسحوا الكاش هيبوّظوا الفايدة).
//  - الطلبات اللي بتجيب صف واحد بـ id (id=eq.) أو object مش بتتكاشى، عشان العمليات
//    اللي بتقرا قيمة وتكتب عليها (زي التقييم واللايكات) تاخد القيمة الطازة.
//  - صفحات الأدمن والمودريتور مش بتتكاشى خالص.
// لو عايز تقفل الكاش كله: غيّر CACHE_ENABLED لـ false.
const CACHE_ENABLED = true;
const CACHE_TTL = {            // بالثواني
    scripts: 120,
    public_profiles: 120,
    announcements: 300,
    site_settings: 300,
    site_stats: 120,
    tutorials: 300,
    tutorial_categories: 300,
    apks: 120,
    daily_visits: 60,
};
const NO_CLEAR_TABLES = new Set(['presence', 'notifications', 'chat_messages', 'nova_live_messages', 'quest_views', 'rate_limits']);
const PFX = 'ccq:';
const MAX_STORE_CHARS = 300000; // أكبر من كده بيتخزن في الذاكرة بس
const MEM = new Map();
const INFLIGHT = new Map();

function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function tableOf(url) { const m = /\/rest\/v1\/([^/?]+)/.exec(url); return m ? m[1] : null; }
function hdr(h, name) {
    if (!h) return '';
    if (typeof h.get === 'function') return h.get(name) || '';
    for (const k in h) if (k.toLowerCase() === name) return String(h[k]);
    return '';
}
function isExcludedPage() { try { return /admin|cc-room|mod\.html/i.test(location.pathname); } catch { return false; } }

function clearCache() {
    MEM.clear();
    try {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
            const k = sessionStorage.key(i);
            if (k && k.startsWith(PFX)) sessionStorage.removeItem(k);
        }
    } catch { /* تجاهل */ }
}
function readEntry(key, ttl) {
    let e = MEM.get(key);
    if (!e) {
        try { const raw = sessionStorage.getItem(key); if (raw) e = JSON.parse(raw); } catch { e = null; }
        if (e) MEM.set(key, e);
    }
    if (!e) return null;
    if (Date.now() - e.t > ttl * 1000) { MEM.delete(key); try { sessionStorage.removeItem(key); } catch {} return null; }
    return e;
}
function writeEntry(key, e) {
    MEM.set(key, e);
    try {
        const raw = JSON.stringify(e);
        if (raw.length <= MAX_STORE_CHARS) sessionStorage.setItem(key, raw);
    } catch { /* الكوتا امتلت: الذاكرة كفاية */ }
}
function toResponse(e) {
    return new Response(e.b, { status: e.s, statusText: e.st, headers: e.h });
}

async function cachedFetch(input, init) {
    init = init || {};
    const url = typeof input === 'string' ? input : ((input && input.url) || String(input));
    if (!CACHE_ENABLED || !url.includes('/rest/v1/')) return fetch(input, init);

    const method = String(init.method || (input && input.method) || 'GET').toUpperCase();
    const table = tableOf(url);

    if (method !== 'GET' && method !== 'HEAD') {
        const res = await fetch(input, init);
        const isRpc = url.includes('/rest/v1/rpc/');
        const keep = isRpc ? /\/rpc\/increment_/.test(url) : NO_CLEAR_TABLES.has(table);
        if (!keep) clearCache();
        return res;
    }

    const ttl = CACHE_TTL[table];
    const accept = hdr(init.headers, 'accept');
    if (!ttl || isExcludedPage() || /[?&]id=eq\./.test(url) || /vnd\.pgrst\.object/.test(accept)) {
        return fetch(input, init);
    }

    const key = PFX + table + ':' + hash([method, url, hdr(init.headers, 'range'), hdr(init.headers, 'prefer'), hdr(init.headers, 'authorization')].join('|'));
    const hit = readEntry(key, ttl);
    if (hit) return toResponse(hit);

    let p = INFLIGHT.get(key);
    if (!p) {
        p = (async () => {
            const res = await fetch(input, init);
            const body = method === 'HEAD' ? null : await res.text();
            const e = {
                t: Date.now(), s: res.status, st: res.statusText, b: body,
                h: [['content-type', res.headers.get('content-type') || 'application/json'],
                    ['content-range', res.headers.get('content-range') || '']].filter(x => x[1]),
            };
            if (res.ok) writeEntry(key, e); // الأخطاء مابتتخزنش، بس بتتشارك مع الطلبات اللي كانت مستنية نفس الرد
            return e;
        })().finally(() => INFLIGHT.delete(key));
        INFLIGHT.set(key, p);
    }
    return toResponse(await p);
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: cachedFetch } });
