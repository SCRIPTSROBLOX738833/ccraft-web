/* ============================================================
   CCRAFT SPACE — Admin Analytics + API usage (module)
   ------------------------------------------------------------
   بيضيف قسمين للوحة الأدمن:
     📈 الإحصائيات      -> window.loadAnalytics()
     🔌 استخدام الـ API -> window.loadApiUsage()
   كل البيانات بتتقرا من Supabase بصلاحيات الأدمن (RLS) —
   ولو اللي فاتح الصفحة مش أدمن الاستعلامات هترجع فاضية.

   ملاحظات مهمة عن مصادر البيانات:
   - "الزيارات" = جدول daily_visits، وبيتعد فيه متصفح واحد لكل يوم
     (من index.html بس)، يعني تقريبًا "زوار فريدين لكل يوم".
   - مفيش جدول بيحفظ تاريخ دخول المستخدم يوم بيوم، فعدد النشطين
     (DAU/WAU/MAU) بيتحسب من users.last_login (آخر دخول) وده بيعكس
     الوضع الحالي، مش أرقام تاريخية.
   - مفيش سجل لطلبات الـ API نفسها؛ المتاح هو جدول api_keys
     (إنشاء المفاتيح وآخر استخدام لكل مفتاح).
   ============================================================ */
import { supabase } from './supabase-config.js';

const C = { violet:'#8b5cf6', cyan:'#a855f7', pink:'#f472b6', gold:'#fbbf24', green:'#4ade80', red:'#f87171', mid:'#7878a0' };
const DAY_MS = 86400000;
const AR_DAYS = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

/* ─── helpers ─── */
const esc = s => (s == null ? '' : String(s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const num = n => (Number(n) || 0).toLocaleString('en-US');
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const dayKey = d => new Date(d).toLocaleDateString('en-CA'); // YYYY-MM-DD بتوقيت جهاز الأدمن
const todayKey = () => dayKey(Date.now());
const shortDay = k => k.slice(5).replace('-', '/');
function lastDays(n) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(dayKey(Date.now() - i * DAY_MS)); return out; }
function countByDay(rows, field) { const m = {}; (rows || []).forEach(r => { if (r[field]) { const k = dayKey(r[field]); m[k] = (m[k] || 0) + 1; } }); return m; }
function sum(arr) { return arr.reduce((a, b) => a + (Number(b) || 0), 0); }
function movingAvg(arr, w = 7) { return arr.map((_, i) => { const s = arr.slice(Math.max(0, i - w + 1), i + 1); return Math.round((sum(s) / s.length) * 10) / 10; }); }
function delta(cur, prev) {
  if (!prev) return cur ? '<span class="an-up">جديد</span>' : '';
  const p = Math.round(((cur - prev) / prev) * 100);
  return `<span class="${p >= 0 ? 'an-up' : 'an-down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span>`;
}
function ago(ts) {
  if (!ts) return '—';
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return 'الآن';
  if (s < 3600) return `منذ ${Math.floor(s / 60)} د`;
  if (s < 86400) return `منذ ${Math.floor(s / 3600)} س`;
  return `منذ ${Math.floor(s / 86400)} يوم`;
}

/* جلب كل الصفوف على دفعات (Supabase بيقطع الرد عند 1000 صف) */
async function fetchAll(table, cols, orderCol, tieCol) {
  const out = [];
  // الـ API ممكن يرجّع أقل من 1000 في الطلب الواحد (Max Rows)، فنكمل لحد ما تيجي صفحة فاضية
  for (let from = 0; ; ) {
    let q = supabase.from(table).select(cols).range(from, from + 999);
    if (orderCol) q = q.order(orderCol, { ascending: true });
    // tieCol: عمود فريد (id) عشان الترتيب يبقى ثابت لما عدة صفوف يبقى ليها نفس created_at
    if (tieCol) q = q.order(tieCol, { ascending: true });
    const { data, error } = await q;
    if (error) {
      if (out.length && /range|416|satisfiable/i.test(error.message || '')) break; // بدأنا بعد آخر صف
      throw new Error(`${table}: ${error.message}`);
    }
    if (!data || !data.length) break;
    out.push(...data);
    from += data.length;
  }
  return out;
}
/* جدول users خاص: الأدمن بيقرا من دوال آمنة (admin_list_users / admin_user_activity) على دفعات */
async function fetchRpcAll(fn) {
  const out = [];
  for (let from = 0; ; ) {
    const { data, error } = await supabase.rpc(fn).range(from, from + 999);
    if (error) { if (out.length) break; throw new Error(`${fn}: ${error.code || ''} ${error.message}`); }
    if (!data || !data.length) break;
    out.push(...data);
    from += data.length;
  }
  return out;
}
async function safe(label, promise, warns) {
  try { return await promise; } catch (e) { warns.push(`${label} (${e.message || e})`); return []; }
}

/* ─── SVG charts ─── */
function drawChart(el, { labels, series, h = 220, fmt = num }) {
  const W = 640, H = h, pl = 40, pr = 8, pt = 10, pb = 26;
  const pw = W - pl - pr, ph = H - pt - pb, n = labels.length;
  if (!n) { el.innerHTML = '<div class="an-empty">لا توجد بيانات</div>'; return; }
  const rawMax = Math.max(1, ...series.flatMap(s => s.data));
  const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const max = Math.ceil(rawMax / mag * 2) / 2 * mag || 1;
  const x = i => pl + (pw / n) * (i + 0.5);
  const y = v => pt + ph - (v / max) * ph;
  const bars = series.filter(s => (s.kind || 'bar') === 'bar');
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="an-svg" role="img">`;
  for (let g = 0; g <= 4; g++) {
    const v = (max / 4) * g, yy = y(v);
    svg += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="rgba(255,255,255,0.06)"/>`;
    svg += `<text x="${pl - 6}" y="${yy + 3}" text-anchor="end" class="an-ax">${fmt(Math.round(v * 10) / 10)}</text>`;
  }
  const step = Math.ceil(n / 8);
  labels.forEach((l, i) => { if ((i % step === 0 && n - 1 - i >= step / 2) || i === n - 1) svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="an-ax">${esc(l)}</text>`; });
  const gw = pw / n, bw = Math.max(1.5, (gw * 0.72) / Math.max(1, bars.length));
  bars.forEach((s, bi) => s.data.forEach((v, i) => {
    const bx = x(i) - (gw * 0.72) / 2 + bi * bw, bh = Math.max(0, (v / max) * ph);
    svg += `<rect x="${bx}" y="${pt + ph - bh}" width="${bw - 0.5}" height="${bh}" rx="1.5" fill="${s.color}" opacity="0.85"/>`;
  }));
  series.filter(s => s.kind === 'line' || s.kind === 'area').forEach(s => {
    const pts = s.data.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    if (s.kind === 'area') svg += `<polygon points="${x(0)},${pt + ph} ${pts} ${x(n - 1)},${pt + ph}" fill="${s.color}" opacity="0.14"/>`;
    svg += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  });
  svg += '</svg>';
  const legend = series.length > 1 || series[0].name
    ? `<div class="an-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name || '')}</span>`).join('')}</div>` : '';
  el.innerHTML = `${legend}<div class="an-chart-wrap">${svg}<div class="an-guide"></div><div class="an-tt"></div></div>`;
  const wrap = el.querySelector('.an-chart-wrap'), tt = el.querySelector('.an-tt'), guide = el.querySelector('.an-guide');
  const move = e => {
    const r = wrap.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const i = Math.min(n - 1, Math.max(0, Math.floor(((cx / r.width) * W - pl) / gw)));
    tt.innerHTML = `<b>${esc(labels[i])}</b>` + series.map(s => `<div><i style="background:${s.color}"></i>${esc(s.name || '')} ${fmt(s.data[i])}</div>`).join('');
    const px = (x(i) / W) * r.width;
    guide.style.left = px + 'px'; guide.style.display = 'block';
    tt.style.display = 'block';
    tt.style.left = Math.min(Math.max(px - tt.offsetWidth / 2, 0), r.width - tt.offsetWidth) + 'px';
  };
  const hide = () => { tt.style.display = 'none'; guide.style.display = 'none'; };
  wrap.addEventListener('mousemove', move); wrap.addEventListener('touchstart', move, { passive: true });
  wrap.addEventListener('touchmove', move, { passive: true }); wrap.addEventListener('mouseleave', hide);
}

function hbars(items, color = C.violet, fmt = num) {
  if (!items.length) return '<div class="an-empty">لا توجد بيانات</div>';
  const max = Math.max(1, ...items.map(i => i.value));
  return `<div class="an-hbars">${items.map(i => `
    <div class="an-hrow"><div class="an-hlabel" title="${esc(i.label)}">${esc(i.label)}</div>
      <div class="an-htrack"><div class="an-hfill" style="width:${Math.max(2, (i.value / max) * 100)}%;background:${i.color || color}"></div></div>
      <div class="an-hval">${fmt(i.value)}${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</div></div>`).join('')}</div>`;
}
const kpi = (icon, value, label, sub = '') => `<div class="stat-box"><span class="s-icon">${icon}</span><span class="s-num">${value}</span><span class="s-label">${label}</span>${sub ? `<span class="s-sub">${sub}</span>` : ''}</div>`;
const card = (title, body, id = '', note = '', wide = false) => `<div class="panel-card an-card${wide ? ' an-wide' : ''}"><div class="an-card-h"><h3>${title}</h3>${note ? `<small>${note}</small>` : ''}</div>${id ? `<div id="${id}"></div>` : body}</div>`;

function csvDownload(name, rows) {
  const csv = '﻿' + rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

/* ============================================================
   📈 الإحصائيات
   ============================================================ */
let anDays = 30, anTimer = null, anBusy = false, anLastRows = [];

/* ─── الدول ─── */
const _regionNames = (() => { try { return new Intl.DisplayNames(['ar'], { type: 'region' }); } catch (e) { return null; } })();
function countryLabel(code) {
  if (!code || code === 'XX') return 'غير معروفة';
  let n = code;
  try { n = (_regionNames && _regionNames.of(code)) || code; } catch (e) {}
  return `${n} (${code})`;
}
function countBy(rows, key) {
  const m = {};
  rows.forEach(r => { const c = r[key] || 'XX'; m[c] = (m[c] || 0) + 1; });
  return m;
}
function countryBars(map) {
  const items = Object.entries(map).map(([c, v]) => ({ label: countryLabel(c), value: v })).sort((a, b) => b.value - a.value).slice(0, 10);
  return items.length ? hbars(items, C.cyan) : '<div class="an-loading">لسه مفيش بيانات</div>';
}

async function loadAnalytics(force = false) {
  const root = document.getElementById('anRoot'); if (!root || anBusy) return;
  anBusy = true;
  if (!root.dataset.ready || force) root.innerHTML = '<div class="an-loading">⏳ جارٍ تحميل الإحصائيات...</div>';
  const warns = [];
  const [visits, users, act, scripts, chat, likes, comments, posts, follows, purchases, referrals, ledger, reports, verify, sreq, presence, countryToday] = await Promise.all([
    safe('daily_visits', fetchAll('daily_visits', 'visit_date,count', 'visit_date'), warns),
    safe('users', fetchRpcAll('admin_list_users').catch(e => /PGRST202/.test(e.message) ? fetchAll('users', 'id,username,created_at,last_login,is_banned,is_admin,points,country', 'created_at', 'id') : Promise.reject(e)), warns),
    safe('activity', fetchRpcAll('admin_user_activity').catch(() => fetchAll('users', 'created_at,last_login,country', 'created_at')).catch(() => []), warns),
    safe('scripts', fetchAll('scripts', 'id,title,category,views,likes_count,created_at,uploader_id,author_name,is_verified,import_source', 'created_at', 'id'), warns),
    safe('chat_messages', fetchAll('chat_messages', 'user_id,created_at', 'created_at'), warns),
    safe('script_likes', fetchAll('script_likes', 'created_at', 'created_at'), warns),
    safe('comments', fetchAll('comments', 'created_at', 'created_at'), warns),
    safe('community_posts', fetchAll('community_posts', 'created_at', 'created_at'), warns),
    safe('follows', fetchAll('follows', 'created_at', 'created_at'), warns),
    safe('purchases', fetchAll('purchases', 'price,created_at', 'created_at'), warns),
    safe('referrals', fetchAll('referrals', 'points,created_at', 'created_at'), warns),
    safe('points_ledger', fetchAll('points_ledger', 'user_id,amount,reason,created_at', 'created_at'), warns),
    safe('reports', fetchAll('reports', 'status,created_at', 'created_at'), warns),
    safe('verify_requests', fetchAll('verify_requests', 'status,created_at', 'created_at'), warns),
    safe('script_requests', fetchAll('script_requests', 'status,created_at', 'created_at'), warns),
    safe('presence', supabase.from('presence').select('ts,country').gte('ts', Date.now() - 120000).then(r => { if (r.error) throw r.error; return r.data || []; }), warns),
    safe('daily_country_visits', supabase.from('daily_country_visits').select('country,count').eq('visit_date', todayKey()).then(r => { if (r.error) throw r.error; return r.data || []; }), warns),
  ]);
  anBusy = false;

  const days = lastDays(anDays), prevDays = lastDays(anDays * 2).slice(0, anDays);
  const today = todayKey(), yesterday = dayKey(Date.now() - DAY_MS);
  const vMap = {}; visits.forEach(v => { vMap[v.visit_date] = Number(v.count) || 0; });
  const uMap = {}; users.forEach(u => { uMap[u.id] = u; });
  const signups = countByDay(users, 'created_at');
  const logins = countByDay(act, 'last_login');
  const chatD = countByDay(chat, 'created_at'), likeD = countByDay(likes, 'created_at'), comD = countByDay(comments, 'created_at'), scrD = countByDay(scripts, 'created_at');

  const now = Date.now();
  const active = h => act.filter(u => u.last_login && now - new Date(u.last_login).getTime() < h * 3600000).length;
  const dau = active(24), wau = active(24 * 7), mau = active(24 * 30);
  const neverLogged = act.filter(u => !u.last_login).length;
  const banned = users.filter(u => u.is_banned).length;

  const vData = days.map(d => vMap[d] || 0);
  const doneDays = days.filter(d => d !== today);
  const doneVisits = doneDays.map(d => vMap[d] || 0);
  const totalV = sum(vData), prevTotalV = sum(prevDays.map(d => vMap[d] || 0));
  const avgV = doneVisits.length ? Math.round(sum(doneVisits) / doneVisits.length) : 0;
  const peakIdx = doneVisits.indexOf(Math.max(0, ...doneVisits));
  const signupsPeriod = sum(days.map(d => signups[d] || 0));
  const signup7 = sum(lastDays(7).map(d => signups[d] || 0));
  const totalViews = sum(scripts.map(s => s.views)), totalLikes = sum(scripts.map(s => s.likes_count));

  const periodBtns = [7, 14, 30, 60, 90].map(n => `<button class="an-pill${n === anDays ? ' on' : ''}" data-days="${n}">${n} يوم</button>`).join('');
  root.dataset.ready = '1';
  root.innerHTML = `
    ${warns.length ? `<div class="an-warn">⚠️ تعذّر تحميل جزء من البيانات: ${esc(warns.join(' — '))}</div>` : ''}
    <div class="an-toolbar">
      <div class="an-periods">${periodBtns}</div>
      <div class="an-tools">
        <label class="an-auto"><input type="checkbox" id="anAuto" ${anTimer ? 'checked' : ''}> تحديث تلقائي (دقيقة)</label>
        <button class="an-pill" id="anRefresh">🔄 تحديث</button>
        <button class="an-pill" id="anCsv">⬇️ تصدير CSV</button>
      </div>
    </div>

    <div class="an-title">👁️ الزيارات</div>
    <div class="stats-grid">
      ${kpi('🌍', num(vMap[today] || 0), 'زوار اليوم', 'لحد دلوقتي')}
      ${kpi('📅', num(vMap[yesterday] || 0), 'زوار أمس', delta(vMap[yesterday] || 0, vMap[dayKey(Date.now() - 2 * DAY_MS)] || 0))}
      ${kpi('📈', num(totalV), `زوار آخر ${anDays} يوم`, delta(totalV, prevTotalV) + ' عن الفترة السابقة')}
      ${kpi('⚖️', num(avgV), 'متوسط الزوار اليومي', 'بدون اليوم الحالي')}
      ${kpi('🏆', num(Math.max(0, ...doneVisits)), 'أعلى يوم', peakIdx >= 0 && doneDays[peakIdx] ? shortDay(doneDays[peakIdx]) : '')}
      ${kpi('🟢', num(presence.length), 'متصل الآن', 'آخر دقيقتين')}
    </div>

    <div class="an-title">🌍 الدول</div>
    <div class="an-grid">
      ${card('🟢 المتصلون الآن حسب الدولة', countryBars(countBy(presence, 'country')), '', 'آخر دقيقتين · من كل الصفحات')}
      ${card('👁️ زوار اليوم حسب الدولة', countryBars(Object.fromEntries(countryToday.map(r => [r.country || 'XX', Number(r.count) || 0]))), '', 'لحد دلوقتي')}
      ${card('🧑‍🤝‍🧑 المسجلون حسب آخر دولة دخول', countryBars(countBy(act, 'country')), '', 'من آخر تسجيل دخول')}
    </div>

    <div class="an-title">👥 المسجّلون ونشاطهم</div>
    <div class="stats-grid">
      ${kpi('🧑‍🤝‍🧑', num(users.length), 'إجمالي المسجلين', `${num(banned)} محظور`)}
      ${kpi('🆕', num(signups[today] || 0), 'تسجيلات اليوم', `أمس ${num(signups[yesterday] || 0)}`)}
      ${kpi('🗓️', num(signup7), 'تسجيلات آخر 7 أيام', `${num(signupsPeriod)} في ${anDays} يوم`)}
      ${kpi('⚡', num(dau), 'دخلوا آخر 24 ساعة', `${pct(dau, users.length)}% من المسجلين`)}
      ${kpi('📆', num(wau), 'دخلوا آخر 7 أيام', `${pct(wau, users.length)}%`)}
      ${kpi('🗃️', num(mau), 'دخلوا آخر 30 يوم', `${pct(mau, users.length)}%`)}
      ${kpi('🧲', pct(dau, mau) + '%', 'نسبة الالتصاق DAU/MAU', 'كل ما زادت = ولاء أعلى')}
      ${kpi('🎯', pct(signupsPeriod, totalV) + '%', 'تسجيلات ÷ زوار', `خلال ${anDays} يوم`)}
      ${kpi('👻', num(neverLogged), 'مسجّل بدون دخول', 'last_login فاضي')}
    </div>

    <div class="an-grid">
      ${card('📊 الزوار اليوميون', '', 'chVisits', 'أعمدة = الزوار · خط = متوسط متحرك 7 أيام', true)}
      ${card('🆕 التسجيلات الجديدة يوميًا', '', 'chSignups')}
      ${card('📈 نمو عدد المسجلين (تراكمي)', '', 'chGrowth')}
      ${card('🔁 المسجلون حسب آخر دخول', '', 'chLogins', 'كل مستخدم بيتحسب مرة واحدة في يوم آخر دخول له')}
      ${card('🧭 مدى حداثة آخر دخول', '', 'chRecency')}
      ${card('💬 نشاط المجتمع اليومي', '', 'chEngage', 'سكربتات · لايكات · تعليقات · رسائل شات', true)}
      ${card('📅 متوسط الزوار حسب يوم الأسبوع', '', 'chWeekday')}
      ${card('🕒 ساعات الذروة', '', 'chHours', 'بتوقيت جهازك · آخر دخول والتسجيلات')}
    </div>

    <div class="an-title">📜 المحتوى</div>
    <div class="stats-grid">
      ${kpi('📜', num(scripts.length), 'سكربت', `${num(scripts.filter(s => s.is_verified).length)} موثّق`)}
      ${kpi('👀', num(totalViews), 'إجمالي المشاهدات', `متوسط ${num(Math.round(totalViews / Math.max(1, scripts.length)))} للسكربت`)}
      ${kpi('👍', num(totalLikes), 'إجمالي اللايكات', `${pct(totalLikes, totalViews)}% من المشاهدات`)}
      ${kpi('💬', num(chat.length), 'رسائل الشات', `${num(comments.length)} تعليق`)}
      ${kpi('🗣️', num(posts.length), 'منشورات المجتمع', `${num(follows.length)} متابعة`)}
      ${kpi('🛒', num(purchases.length), 'عمليات شراء السوق', `${num(sum(purchases.map(p => p.price)))} نقطة`)}
    </div>
    <div class="an-grid">
      ${card('🔥 أكثر السكربتات مشاهدة', hbars([...scripts].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10).map(s => ({ label: s.title || '—', value: s.views || 0 })), C.cyan))}
      ${card('❤️ أكثر السكربتات إعجابًا', hbars([...scripts].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0)).slice(0, 10).map(s => ({ label: s.title || '—', value: s.likes_count || 0 })), C.pink))}
      ${card('🗂️ السكربتات حسب التصنيف', catBars(scripts))}
      ${card('🧑‍💻 أكثر الناشرين', topUploaders(scripts, uMap))}
      ${card('🗨️ أكثر المستخدمين كتابة في الشات', topChatters(chat, uMap))}
      ${card('⭐ اقتصاد النقاط', pointsBlock(users, ledger, days, referrals))}
    </div>

    <div class="an-title">🛡️ الإدارة والمراقبة</div>
    <div class="an-grid">
      ${card('🚩 البلاغات وطلبات التوثيق والسكربتات', statusBlock([['البلاغات', reports], ['طلبات التوثيق', verify], ['طلبات السكربتات', sreq]]))}
      ${card('⏱️ آخر المسجلين', recentUsers(users))}
    </div>

    <div class="an-title">🧮 الجدول اليومي</div>
    <div class="panel-card" style="padding:0;overflow:hidden"><div class="table-wrap"><table class="data-table"><thead><tr>
      <th>اليوم</th><th>زوار</th><th>تسجيلات</th><th>آخر دخول</th><th>سكربتات</th><th>لايكات</th><th>تعليقات</th><th>شات</th></tr></thead><tbody id="anDaily"></tbody></table></div></div>
  `;

  const q = id => document.getElementById(id);
  drawChart(q('chVisits'), { labels: days.map(shortDay), series: [{ name: 'زوار', data: vData, color: C.violet }, { name: 'متوسط 7 أيام', data: movingAvg(vData), color: C.cyan, kind: 'line' }] });
  drawChart(q('chSignups'), { labels: days.map(shortDay), series: [{ name: 'تسجيلات', data: days.map(d => signups[d] || 0), color: C.green }] });
  const g0 = users.length ? Math.min(anDays * 2, 120) : 30, gDays = lastDays(Math.max(g0, 30));
  let run = users.filter(u => u.created_at && dayKey(u.created_at) < gDays[0]).length;
  drawChart(q('chGrowth'), { labels: gDays.map(shortDay), series: [{ name: 'مسجلون', data: gDays.map(d => (run += signups[d] || 0)), color: C.cyan, kind: 'area' }] });
  drawChart(q('chLogins'), { labels: days.map(shortDay), series: [{ name: 'مستخدمون', data: days.map(d => logins[d] || 0), color: C.gold }] });
  const rec = [['اليوم', 0, 1], ['2-7 أيام', 1, 7], ['8-30 يوم', 7, 30], ['31-60 يوم', 30, 60], ['أكثر من 60', 60, 1e9]].map(([l, a, b]) => ({
    label: l, value: act.filter(u => u.last_login && (now - new Date(u.last_login)) / DAY_MS >= a && (now - new Date(u.last_login)) / DAY_MS < b).length }));
  rec.push({ label: 'لم يدخل بعد', value: neverLogged, color: C.red });
  q('chRecency').innerHTML = hbars(rec, C.violet);
  const wd = Array.from({ length: 7 }, () => []);
  Object.keys(vMap).filter(k => k !== today).forEach(k => wd[new Date(k + 'T12:00:00').getDay()].push(vMap[k]));
  drawChart(q('chWeekday'), { labels: AR_DAYS, h: 200, series: [{ name: 'متوسط الزوار', data: wd.map(a => (a.length ? Math.round(sum(a) / a.length) : 0)), color: C.pink }] });
  const hrL = Array(24).fill(0), hrS = Array(24).fill(0);
  act.forEach(u => { if (u.last_login) hrL[new Date(u.last_login).getHours()]++; if (u.created_at) hrS[new Date(u.created_at).getHours()]++; });
  drawChart(q('chHours'), { labels: Array.from({ length: 24 }, (_, i) => i + ':00'), h: 200, series: [{ name: 'آخر دخول', data: hrL, color: C.violet }, { name: 'تسجيلات', data: hrS, color: C.green }] });
  drawChart(q('chEngage'), { labels: days.map(shortDay), series: [
    { name: 'سكربتات', data: days.map(d => scrD[d] || 0), color: C.cyan, kind: 'line' },
    { name: 'لايكات', data: days.map(d => likeD[d] || 0), color: C.pink, kind: 'line' },
    { name: 'تعليقات', data: days.map(d => comD[d] || 0), color: C.gold, kind: 'line' },
    { name: 'رسائل شات', data: days.map(d => chatD[d] || 0), color: C.green, kind: 'line' }] });

  // الجدول اليومي (أحدث يوم فوق)
  anLastRows = [['اليوم', 'زوار', 'تسجيلات', 'آخر دخول', 'سكربتات', 'لايكات', 'تعليقات', 'شات']];
  const rows = [...days].reverse().map(d => [d, vMap[d] || 0, signups[d] || 0, logins[d] || 0, scrD[d] || 0, likeD[d] || 0, comD[d] || 0, chatD[d] || 0]);
  anLastRows.push(...rows);
  q('anDaily').innerHTML = rows.map(r => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="t-title"'}>${i ? num(c) : esc(c)}${i === 0 && c === today ? ' <small style="color:var(--mid)">(اليوم)</small>' : ''}</td>`).join('')}</tr>`).join('');

  root.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { anDays = Number(b.dataset.days); loadAnalytics(true); });
  q('anRefresh').onclick = () => loadAnalytics(true);
  q('anCsv').onclick = () => csvDownload(`ccraft-daily-stats-${today}.csv`, anLastRows);
  q('anAuto').onchange = e => {
    clearInterval(anTimer); anTimer = null;
    if (e.target.checked) anTimer = setInterval(() => { if (document.getElementById('sec-analytics')?.classList.contains('active') && !document.hidden) loadAnalytics(); }, 60000);
  };
}

function catBars(scripts) {
  const m = {}; scripts.forEach(s => { const k = s.category || 'بدون تصنيف'; m[k] = (m[k] || 0) + 1; });
  return hbars(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value, sub: ` ${pct(value, scripts.length)}%` })), C.violet);
}
function topUploaders(scripts, uMap) {
  const m = {}; scripts.forEach(s => { const k = s.uploader_id || s.author_name || '?'; (m[k] = m[k] || { n: 0, v: 0, name: uMap[s.uploader_id]?.username || s.author_name || 'مجهول' }); m[k].n++; m[k].v += s.views || 0; });
  return hbars(Object.values(m).sort((a, b) => b.n - a.n).slice(0, 10).map(o => ({ label: o.name, value: o.n, sub: ` · ${num(o.v)} مشاهدة` })), C.green);
}
function topChatters(chat, uMap) {
  const m = {}; chat.forEach(c => { if (c.user_id) m[c.user_id] = (m[c.user_id] || 0) + 1; });
  return hbars(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, value]) => ({ label: uMap[id]?.username || 'مجهول', value })), C.gold);
}
function pointsBlock(users, ledger, days, referrals) {
  const total = sum(users.map(u => u.points)), set = new Set(days);
  const byReason = {}; ledger.filter(l => set.has(dayKey(l.created_at))).forEach(l => { byReason[l.reason || '—'] = (byReason[l.reason || '—'] || 0) + (l.amount || 0); });
  const top = [...users].sort((a, b) => (b.points || 0) - (a.points || 0)).slice(0, 5);
  return `<div class="an-mini"><div><b>${num(total)}</b><span>نقاط في السيستم</span></div><div><b>${num(Math.round(total / Math.max(1, users.length)))}</b><span>متوسط للمستخدم</span></div><div><b>${num(referrals.length)}</b><span>إحالات</span></div></div>
    <div class="an-sub">أكثر الحركات في الفترة (دفتر النقاط)</div>${hbars(Object.entries(byReason).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5).map(([label, value]) => ({ label, value: Math.abs(value), sub: value < 0 ? ' (خصم)' : '' })), C.gold)}
    <div class="an-sub">أغنى 5 مستخدمين</div>${hbars(top.map(u => ({ label: u.username || 'مجهول', value: u.points || 0 })), C.violet)}`;
}
function statusBlock(groups) {
  return groups.map(([name, rows]) => {
    const m = {}; rows.forEach(r => { m[r.status || '—'] = (m[r.status || '—'] || 0) + 1; });
    return `<div class="an-sub">${name} — ${num(rows.length)}</div>` + hbars(Object.entries(m).map(([label, value]) => ({ label, value, color: /pend/i.test(label) ? C.gold : /reject|refus|dismiss/i.test(label) ? C.red : C.green })), C.violet);
  }).join('');
}
function recentUsers(users) {
  const r = [...users].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, 8);
  return `<div class="an-list">${r.map(u => `<div><span>${esc(u.username || 'مجهول')}</span><small>${ago(u.created_at)}</small></div>`).join('')}</div>`;
}

/* ============================================================
   🔌 استخدام الـ API
   ============================================================ */
async function loadApiUsage(force = false) {
  const root = document.getElementById('apiuRoot'); if (!root) return;
  if (!root.dataset.ready || force) root.innerHTML = '<div class="an-loading">⏳ جارٍ التحميل...</div>';
  const warns = [];
  const [keys, users] = await Promise.all([
    safe('api_keys', fetchAll('api_keys', 'id,user_id,key_prefix,label,is_active,created_at,last_used_at', 'created_at'), warns),
    safe('users', fetchAll('users', 'id,username,created_at,is_banned', 'created_at', 'id'), warns),
  ]);
  const uMap = {}; users.forEach(u => { uMap[u.id] = u; });
  const now = Date.now(), days = lastDays(30);
  const used = keys.filter(k => k.last_used_at);
  const act = h => used.filter(k => now - new Date(k.last_used_at) < h * 3600000).length;
  const activeKeys = keys.filter(k => k.is_active);
  const idleOld = activeKeys.filter(k => !k.last_used_at && now - new Date(k.created_at) > 7 * DAY_MS);
  const owners = {}; keys.forEach(k => { (owners[k.user_id] = owners[k.user_id] || []).push(k); });
  const ownerList = Object.entries(owners).map(([id, ks]) => ({ id, ks, u: uMap[id] }));
  const multi = ownerList.filter(o => o.ks.filter(k => k.is_active).length >= 3);
  const freshAcc = keys.filter(k => uMap[k.user_id]?.created_at && new Date(k.created_at) - new Date(uMap[k.user_id].created_at) < DAY_MS);
  const created = countByDay(keys, 'created_at'), usedD = countByDay(used, 'last_used_at');
  const k7 = sum(lastDays(7).map(d => created[d] || 0));

  const bucket = [['مفتاح واحد', 1, 1], ['مفتاحان', 2, 2], ['3-5 مفاتيح', 3, 5], ['6 أو أكثر', 6, 1e9]].map(([label, a, b]) => ({ label, value: ownerList.filter(o => o.ks.length >= a && o.ks.length <= b).length }));

  root.dataset.ready = '1';
  root.innerHTML = `
    ${warns.length ? `<div class="an-warn">⚠️ تعذّر تحميل جزء من البيانات: ${esc(warns.join(' — '))}</div>` : ''}
    <div class="an-toolbar"><div class="an-title" style="margin:0">🔌 نظرة على استخدام الـ API</div><div class="an-tools"><button class="an-pill" id="apiuRefresh">🔄 تحديث</button></div></div>
    <div class="stats-grid">
      ${kpi('🔑', num(keys.length), 'إجمالي المفاتيح', `${num(activeKeys.length)} فعّال · ${num(keys.length - activeKeys.length)} ملغى`)}
      ${kpi('👤', num(ownerList.length), 'مستخدمين عندهم مفاتيح', `${pct(ownerList.length, users.length)}% من المسجلين`)}
      ${kpi('✅', num(used.length), 'مفاتيح اتستخدمت فعلًا', `${pct(used.length, keys.length)}% من الكل`)}
      ${kpi('⚡', num(act(24)), 'استُخدمت آخر 24 ساعة', `${num(act(24 * 7))} آخر 7 أيام`)}
      ${kpi('💤', num(idleOld.length), 'مفاتيح فعّالة ما اتستخدمتش', 'أقدم من 7 أيام')}
      ${kpi('🆕', num(k7), 'مفاتيح اتعملت آخر 7 أيام', `${num(created[todayKey()] || 0)} النهاردة`)}
      ${kpi('🧪', num(freshAcc.length), 'مفاتيح من حسابات جديدة', 'اتعملت خلال 24س من التسجيل')}
      ${kpi('🗝️', num(multi.length), 'مستخدمين عندهم 3+ مفاتيح فعّالة', 'راجعهم')}
    </div>
    ${keys.length && used.length / keys.length < 0.1 ? `<div class="an-warn an-info">💡 ${num(keys.length)} مفتاح اتعمل لكن ${num(used.length)} بس اتستخدم. ده غالبًا إنشاء تلقائي/بوتات أو تجربة سريعة. الأحسن تحط حد لعدد المفاتيح لكل مستخدم، وتمنع الحسابات الجديدة من إنشاء مفاتيح أول 24 ساعة، وتلغي المفاتيح الخاملة.</div>` : ''}
    <div class="an-grid">
      ${card('🆕 مفاتيح جديدة يوميًا (30 يوم)', '', 'chKeysNew')}
      ${card('⚡ مفاتيح اتستخدمت حسب يوم آخر استخدام', '', 'chKeysUsed', 'آخر استخدام لكل مفتاح فقط')}
      ${card('🗂️ توزيع المفاتيح على المستخدمين', hbars(bucket, C.violet))}
      ${card('🧭 آخر استخدام للمفاتيح', hbars([['آخر ساعة', 1], ['آخر 24 ساعة', 24], ['آخر 7 أيام', 168], ['آخر 30 يوم', 720]].map(([label, h]) => ({ label, value: act(h) })).concat([{ label: 'ما اتستخدمش أبدًا', value: keys.length - used.length, color: C.red }]), C.cyan))}
    </div>
    <div class="an-title">🏷️ أكثر أصحاب المفاتيح</div>
    <div class="panel-card" style="padding:0;overflow:hidden"><div class="table-wrap"><table class="data-table"><thead><tr><th>المستخدم</th><th>كل المفاتيح</th><th>فعّال</th><th>اتستخدم</th><th>آخر استخدام</th><th>تنبيه</th></tr></thead><tbody>
      ${ownerList.sort((a, b) => b.ks.length - a.ks.length).slice(0, 15).map(o => {
        const af = o.ks.filter(k => k.is_active).length, us = o.ks.filter(k => k.last_used_at);
        const last = us.map(k => k.last_used_at).sort().pop();
        const flags = [o.ks.length >= 6 ? '🔴 مفاتيح كتير' : '', o.u?.is_banned ? '🚫 محظور' : '', us.length === 0 ? '💤 ما استخدمش' : ''].filter(Boolean).join(' · ');
        return `<tr><td class="t-title">${esc(o.u?.username || 'غير معروف')}</td><td>${num(o.ks.length)}</td><td>${num(af)}</td><td>${num(us.length)}</td><td style="color:var(--mid)">${ago(last)}</td><td style="font-size:0.74rem">${flags || '—'}</td></tr>`;
      }).join('') || '<tr class="empty-row"><td colspan="6">لا توجد مفاتيح</td></tr>'}
    </tbody></table></div></div>
    <div class="an-title">📚 الـ Endpoints المتاحة</div>
    <div class="panel-card an-endpoints"><div class="an-endlist">
      <div><code>GET /api/v1/scripts</code><span>قائمة السكربتات (بمفتاح API)</span></div>
      <div><code>GET /api/v1/scripts/&lt;id&gt;</code><span>تفاصيل سكربت واحد</span></div>
      <div><code>GET /api/v1/whoami</code><span>التحقق من المفتاح وصاحبه</span></div>
      <div><code>POST /api-keys/create | list | revoke</code><span>إدارة المفاتيح من صفحة المطورين</span></div>
      <div><code>POST /nova-chat</code><span>Nova AI من داخل اللعبة</span></div>
    </div>
    <div class="an-note">ℹ️ الأرقام فوق مبنية على جدول <code>api_keys</code> (إنشاء المفتاح وآخر استخدام). عدد الطلبات نفسها لكل endpoint مش متسجل في قاعدة البيانات حاليًا؛ لو عايز عدّاد طلبات حقيقي (طلبات/يوم، أكثر endpoint استخدامًا، أخطاء) لازم الـ Flask يسجّل كل طلب في جدول <code>api_usage_log</code>.</div></div>`;
  drawChart(document.getElementById('chKeysNew'), { labels: days.map(shortDay), series: [{ name: 'مفاتيح جديدة', data: days.map(d => created[d] || 0), color: C.violet }] });
  drawChart(document.getElementById('chKeysUsed'), { labels: days.map(shortDay), series: [{ name: 'مفاتيح', data: days.map(d => usedD[d] || 0), color: C.cyan }] });
  document.getElementById('apiuRefresh').onclick = () => loadApiUsage(true);
}

/* ─── متصل الآن في الشريط العلوي ─── */
async function pollOnline() {
  const panel = document.getElementById('adminPanel'), el = document.getElementById('onlineNow');
  if (!el || !panel || panel.style.display === 'none' || document.hidden) return;
  const { count, error } = await supabase.from('presence').select('*', { count: 'exact', head: true }).gte('ts', Date.now() - 120000);
  if (!error) el.textContent = num(count || 0);
}
setInterval(pollOnline, 30000); setTimeout(pollOnline, 4000);

window.loadAnalytics = loadAnalytics;
window.loadApiUsage = loadApiUsage;
