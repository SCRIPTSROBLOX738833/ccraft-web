// عدادات صفحة عمل المفتاح: زيارات وضغطات الزر النهارده
import { SUPABASE_URL, SUPABASE_KEY } from './supabase-keys.js';
import { track } from './track.js';

const fmt = n => Number(n).toLocaleString('en-US');
const clicksEl = document.getElementById('stClicks');
let extra = 0, base = 0;

async function load() {
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/key_page_stats`, {
            method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}'
        });
        if (!r.ok) return;
        const d = await r.json();
        base = d.clicks;
        document.getElementById('stVisits').textContent = fmt(d.visits);
        clicksEl.textContent = fmt(base + extra);
        document.getElementById('dayStats').hidden = false;
    } catch { /* العداد مش أساسي */ }
}
document.getElementById('startBtn').addEventListener('click', () => {
    track('key_button');
    extra++;
    clicksEl.textContent = fmt(base + extra);
});
setTimeout(load, 1200); // نستنى زيارة الصفحة نفسها تتسجل
