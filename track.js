// track.js — تسجيل اهتمامات الزوار (مشاهدة/نسخ/لايك/بحث) كأرقام مجمّعة.
// بيستخدم fetch مباشرة عشان ما يمسحش كاش القراءة، وأي خطأ فيه ما يأثرش على الصفحة.
import { SUPABASE_URL, SUPABASE_KEY } from './supabase-keys.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const done = new Set(); // نفس الحدث ما يتسجلش مرتين في نفس الصفحة

function visitor() {
    try {
        let v = localStorage.getItem('ccraft_visitor');
        if (!v && crypto.randomUUID) { v = crypto.randomUUID(); localStorage.setItem('ccraft_visitor', v); }
        return v || null;
    } catch { return null; }
}

export function track(kind, { script = null, term = null } = {}) {
    if (script && !UUID.test(script)) return;
    if (kind !== 'key_button') {
        const id = `${kind}:${script || term}`;
        if (done.has(id)) return;
        done.add(id);
    }
    return fetch(`${SUPABASE_URL}/rest/v1/rpc/track_event`, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_kind: kind, p_visitor: visitor(), p_script: script, p_term: term })
    }).catch(() => {});
}
window.ccraftTrack = track;
