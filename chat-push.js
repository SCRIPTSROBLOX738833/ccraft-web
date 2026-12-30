/**
 * chat-push.js — إشعارات الموبايل الحقيقية (Web Push) للمنشن والرد + تبويب "مميزات جديدة"
 *
 * - الصلاحية بتتطلب لما المستخدم يضغط "تفعيل الإشعارات" (مش تلقائي).
 * - الـ service worker على scope خاص (/chat-push/) عشان ما يتعارضش مع أي service worker تاني.
 * - الإرسال من Edge Function اسمها chat-push (supabase/functions/chat-push).
 */
import { supabase } from './supabase-config.js';

const SW_URL = '/chat-push-sw.js';
const SW_SCOPE = '/chat-push/';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const b64uToBytes = str => {
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
    return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
};
const sameKey = (buf, bytes) => {
    if (!buf) return false;
    const a = new Uint8Array(buf);
    return a.length === bytes.length && a.every((v, i) => v === bytes[i]);
};

async function getReg() {
    try { return (await navigator.serviceWorker.getRegistration(SW_SCOPE)) || null; } catch { return null; }
}

/** 'unsupported' | 'ios-install' | 'denied' | 'on' | 'off' */
export async function pushStatus() {
    if (!pushSupported()) return (isIOS() && !isStandalone()) ? 'ios-install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    const reg = await getReg();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return sub ? 'on' : 'off';
}

async function publicKey() {
    const { data } = await supabase.rpc('push_public_key');
    if (data) return data;
    // أول مرة: الـ Edge Function بتولّد مفاتيح VAPID وترجّع المفتاح العام
    const r = await supabase.functions.invoke('chat-push', { body: { action: 'init' } });
    if (r.error || !r.data?.publicKey) throw new Error('setup');
    return r.data.publicKey;
}

function waitActive(reg) {
    const sw = reg.installing || reg.waiting || reg.active;
    if (!sw || sw.state === 'activated') return Promise.resolve();
    return new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error('sw-timeout')), 10000);
        const chk = () => { if (sw.state === 'activated') { clearTimeout(t); res(); } else if (sw.state === 'redundant') { clearTimeout(t); rej(new Error('sw-failed')); } };
        sw.addEventListener('statechange', chk); chk();
    });
}

/** لازم تتنادى من ضغطة مستخدم (الصلاحية بتتطلب أول حاجة). */
export async function enablePush() {
    if (!pushSupported()) throw new Error('unsupported');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'dismissed');

    const keyBytes = b64uToBytes(await publicKey());
    let reg;
    try { reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE }); await waitActive(reg); }
    catch (e) { throw new Error('sw:' + (e.message || e.name)); }

    let sub;
    try {
        sub = await reg.pushManager.getSubscription();
        if (sub && !sameKey(sub.options?.applicationServerKey, keyBytes)) { await sub.unsubscribe(); sub = null; }
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes });
    } catch (e) { throw new Error('sub:' + (e.message || e.name)); }

    const j = sub.toJSON();
    const { data, error } = await supabase.rpc('save_push_subscription', {
        p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_ua: navigator.userAgent.slice(0, 200),
    });
    if (error || !data?.ok) throw new Error(data?.error || 'save');
}

export async function disablePush() {
    const reg = await getReg();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    try { await supabase.rpc('delete_push_subscription', { p_endpoint: sub.endpoint }); } catch {}
    await sub.unsubscribe();
}

/** بعد إرسال رسالة فيها منشن/رد: بنبلّغ السيرفر يبعت الإشعارات (من غير ما نستنى) */
export function notifyChatPush(messageId) {
    try { supabase.functions.invoke('chat-push', { body: { message_id: messageId } }).catch(() => {}); } catch {}
}

// ================= تبويب "مميزات جديدة" =================
let cssDone = false;
function css() {
    if (cssDone) return; cssDone = true;
    const st = document.createElement('style');
    st.textContent = `
.nw-h{display:flex;align-items:center;gap:8px;font-weight:900;font-size:.95rem;margin:0 0 12px;color:var(--text-main);}
.nw-h i{color:#fbbf24;}
.nw-list{display:flex;flex-direction:column;gap:10px;margin-bottom:16px;}
.nw-item{display:flex;gap:12px;align-items:flex-start;padding:12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid var(--border-color);}
.nw-item .ic{flex:0 0 36px;height:36px;border-radius:12px;background:var(--primary-dim);color:var(--primary);display:flex;align-items:center;justify-content:center;font-size:1rem;}
.nw-item .tt{font-weight:900;font-size:.84rem;color:var(--text-main);margin-bottom:2px;}
.nw-item .ds{font-size:.74rem;color:var(--text-muted);line-height:1.7;}
.nw-card{padding:14px;border-radius:16px;background:linear-gradient(160deg,rgba(139,92,246,.14),rgba(139,92,246,.04));border:1px solid rgba(139,92,246,.4);}
.nw-card .tt{font-weight:900;font-size:.9rem;display:flex;align-items:center;gap:8px;margin-bottom:6px;}
.nw-card p{margin:0 0 12px;font-size:.76rem;color:var(--text-muted);line-height:1.8;}
.nw-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border:0;border-radius:12px;cursor:pointer;font-family:inherit;font-weight:900;font-size:.88rem;margin:0;min-width:unset;background:linear-gradient(135deg,#8b5cf6,#9333ea);color:#fff;}
.nw-btn.off{background:rgba(255,255,255,.06);color:var(--text-main);border:1px solid var(--border-color);}
.nw-btn:disabled{opacity:.6;cursor:wait;}
.nw-state{margin-top:10px;font-size:.74rem;font-weight:800;line-height:1.7;}
.nw-state.ok{color:#34d399;} .nw-state.warn{color:#fbbf24;} .nw-state.err{color:var(--danger,#f87171);}`;
    document.head.appendChild(st);
}
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const FEATURES = [
    ['fa-solid fa-bell', 'إشعارات على الموبايل', 'لو حد ذكرك أو رد عليك يجيلك إشعار حقيقي حتى لو الموقع مقفول.'],
    ['fa-solid fa-wand-magic-sparkles', 'تصميم رسايلك (VIP)', 'ألوان متحركة وإطار وتوهج ولمعة، وكل الناس بتشوف شكل رسايلك.'],
    ['fa-solid fa-store', 'متجر الأشكال', 'انشر تصميمك أو استخدم تصميمات VIP تانيين.'],
    ['fa-regular fa-note-sticky', 'أيقونات جديدة', 'الإيموجي اتبدلت بأيقونات، وزرار الملصقات بقى زي تيك توك.'],
];

export async function mountNews(host) {
    css();
    host.textContent = '';
    host.append(el('div', 'nw-h', '<i class="fa-solid fa-wand-magic-sparkles"></i> مميزات جديدة'));
    const list = el('div', 'nw-list');
    FEATURES.forEach(([ic, t, d]) => {
        const it = el('div', 'nw-item'); it.append(el('div', 'ic', `<i class="${ic}"></i>`));
        const tx = el('div'); tx.append(el('div', 'tt'), el('div', 'ds')); tx.firstChild.textContent = t; tx.lastChild.textContent = d;
        it.append(tx); list.append(it);
    });
    host.append(list);

    const card = el('div', 'nw-card');
    card.append(el('div', 'tt', '<i class="fa-solid fa-bell"></i> إشعارات المنشن والرد'));
    const p = el('p'); p.textContent = 'فعّل الإشعارات عشان تعرف لو حد ذكرك أو رد عليك. المتصفح هيطلب منك الصلاحية الأول.';
    const btn = el('button', 'nw-btn'); btn.type = 'button';
    const state = el('div', 'nw-state');
    card.append(p, btn, state);
    host.append(card);

    const paint = async () => {
        const s = await pushStatus();
        btn.disabled = false; state.className = 'nw-state'; state.textContent = '';
        if (s === 'on') { btn.className = 'nw-btn off'; btn.innerHTML = '<i class="fa-solid fa-bell-slash"></i> إيقاف الإشعارات'; state.classList.add('ok'); state.textContent = 'الإشعارات مفعّلة على الجهاز ده.'; }
        else if (s === 'off') { btn.className = 'nw-btn'; btn.innerHTML = '<i class="fa-solid fa-bell"></i> تفعيل الإشعارات'; }
        else {
            btn.className = 'nw-btn off'; btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-bell-slash"></i> مش متاحة';
            state.classList.add(s === 'denied' ? 'err' : 'warn');
            state.textContent = s === 'denied' ? 'الإشعارات متمنوعة للموقع. فعّلها من إعدادات المتصفح (الموقع ← الإشعارات) وارجع هنا.'
                : s === 'ios-install' ? 'على الآيفون: افتح الموقع في Safari، اضغط مشاركة ثم "إضافة إلى الشاشة الرئيسية"، وافتحه من هناك وفعّل الإشعارات.'
                : 'المتصفح ده مش بيدعم الإشعارات.';
        }
    };
    btn.onclick = async () => {
        btn.disabled = true;
        try {
            if ((await pushStatus()) === 'on') { await disablePush(); }
            else { await enablePush(); }
        } catch (e) {
            const m = e.message;
            state.className = 'nw-state err';
            state.textContent = m === 'denied' ? 'اترفضت الصلاحية. فعّلها من إعدادات المتصفح.'
                : m === 'dismissed' ? 'ما اخترتش سماح. جرب تاني.'
                : m === 'setup' ? 'الإشعارات لسه مش مجهّزة على السيرفر.'
                : 'تعذّر تفعيل الإشعارات (' + String(m).slice(0, 80) + ')، جرب تاني.';
            btn.disabled = false;
            if (m === 'denied') paint();
            return;
        }
        paint();
    };
    paint();
}
