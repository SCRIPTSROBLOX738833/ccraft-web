/**
 * verified-badge.js — شارة التوثيق البنفسجية بجانب اسم المستخدم الموثّق
 *
 * المصدر: users.extra.verified (بيظهر في الـview العام public_profiles كعمود is_verified).
 * الاستخدام:
 *   import { VERIFIED_BADGE_HTML, verifiedBadge } from './verified-badge.js';
 *   nameEl.innerHTML = esc(name) + verifiedBadge(profile.is_verified);
 *
 * الشارة SVG مضمّنة (من غير أي مكتبة أيقونات) وثابتة اللون، والـHTML ثابت مفيهوش أي قيم من المستخدم.
 */

import { supabase } from './supabase-config.js';

const STYLE_ID = 'ccraft-verified-badge-css';

if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
.verified-tick{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;
  width:1.25em;height:1.25em;min-width:16px;min-height:16px;margin-inline-start:.3em;flex-shrink:0;
  filter:drop-shadow(0 0 4px rgba(168,85,247,.65));cursor:help;}
.verified-tick svg{width:100%;height:100%;display:block;}
`;
    document.head.appendChild(st);
}

export const VERIFIED_BADGE_HTML =
    '<span class="verified-tick" title="حساب موثّق" aria-label="حساب موثّق">' +
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="11" fill="#a855f7" stroke="#7e22ce" stroke-width=".8"/>' +
    '<path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M7.8 12.3l3 3 5.5-6"/>' +
    '</svg></span>';

/** بيرجّع HTML الشارة لو الحساب موثّق، غير كده نص فاضي. */
export function verifiedBadge(isVerified) {
    return isVerified ? VERIFIED_BADGE_HTML : '';
}

/* ------------------------------------------------------------------
 * وسم تلقائي: أي عنصر عليه data-vuid="<uuid المستخدم>" بتتحط جواه الشارة لو الحساب موثّق.
 * الصفحات اللي بترسم أسماء ديناميكي (تعليقات، قوائم) تكتفي بإضافة data-vuid وتنادي watchVerified() مرة واحدة.
 * ------------------------------------------------------------------ */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const verifiedCache = new Map(); // uuid -> boolean

async function fetchVerified(ids) {
    const need = ids.filter(id => !verifiedCache.has(id));
    for (let i = 0; i < need.length; i += 100) {
        const chunk = need.slice(i, i + 100);
        try {
            const { data, error } = await supabase.from('public_profiles').select('id, is_verified').in('id', chunk);
            if (error) continue;
            chunk.forEach(id => verifiedCache.set(id, false));
            (data || []).forEach(p => verifiedCache.set(p.id, p.is_verified === true));
        } catch { /* مفيش شارة لو الطلب فشل */ }
    }
}

export async function decorateVerified(root = document) {
    const els = [...root.querySelectorAll('[data-vuid]:not([data-vdone])')];
    if (!els.length) return;
    els.forEach(el => { el.dataset.vdone = '1'; });
    const ids = [...new Set(els.map(el => el.dataset.vuid).filter(id => UUID_RE.test(id)))];
    await fetchVerified(ids);
    els.forEach(el => {
        if (verifiedCache.get(el.dataset.vuid) && !el.querySelector('.verified-tick')) {
            el.insertAdjacentHTML('beforeend', VERIFIED_BADGE_HTML);
        }
    });
}

/** بتراقب الصفحة وتوسم أي اسم جديد بيتضاف (تعليقات، ردود، قوائم بتتحمّل بعدين). */
export function watchVerified(root = document.body) {
    let timer = null;
    const run = () => { clearTimeout(timer); timer = setTimeout(() => decorateVerified(document), 120); };
    new MutationObserver(run).observe(root, { childList: true, subtree: true });
    run();
}
