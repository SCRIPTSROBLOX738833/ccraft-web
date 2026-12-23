// ============================================================
// CCRAFT SPACE — نظام ترجمة مشترك (عربي / إنجليزي)
// اللغة المختارة بتتخزن في localStorage تحت المفتاح ccraft_lang (بس لما الزائر يختار بنفسه)
// لو الزائر لسه ما اختارش: بتتحدد تلقائيًا من لغة المتصفح/الجهاز (عربي أو إنجليزي)،
// وبوتات محركات البحث بتاخد العربي دايمًا عشان الفهرسة تفضل بالعربي.
// وبتتطبق تلقائيًا على أي صفحة فيها هذا الملف + عناصر data-i18n
// ============================================================

const CCRAFT_I18N = {
    ar: {
        // نافيجيشن / أزرار عامة
        nav_scripts: 'السكربتات',
        nav_publish: 'نشر سكربت',
        nav_safety: 'أمان سكربتات',
        nav_telegram: 'تلجرام',
        nav_install: 'ثبّت التطبيق',
        nav_chat: 'شات',
        nav_hacks: 'هاكات',
        nav_publish_tutorial: 'نشر شرح',
        nav_editor: 'محرر الأكواد',
        nav_api: 'واجهة API',
        nav_leaderboard: 'ليدربورد',
        nav_badges: 'بادجات',
        nav_quests: 'المهام اليومية',
        nav_profile: 'بروفايلي',
        nav_login: 'تسجيل الدخول',
        nav_stats: 'إحصائيات',
        nav_help: 'الدعم',
        nav_create_page: 'أنشئ صفحتك!',
        nav_protect: 'حماية السكربتات',
        badge_new: 'جديد',
        badge_beta: 'Beta',

        // مجموعات القائمة
        group_basics: 'الأساسيات',
        group_tutorials: 'الشروحات',
        group_devtools: 'أدوات مطورين',
        group_games: 'ألعاب',
        nav_rps: 'حجرة ورقة مقص',
        group_community: 'المجتمع',
        group_tools: 'أدوات',
        group_account: 'حسابك',
        group_info: 'معلومات ودعم',

        // الهيرو
        hero_badge: 'منصة سكربتات Roblox العربية',
        delta_key: 'عمل مفتاح هاك دلتا',
        delta_ar_new: 'جديد',
        delta_ar_title: 'هاك cCraft space — من دون مفتاح',
        delta_ar_sub: 'أسرع · من دون مفتاح · عربي — حمّله الآن',
        scroll_hint: 'اكتشف المزيد',

        // شريط الإحصائيات
        stat_live: 'مباشر',
        stat_scripts: 'سكربت',
        stat_users: 'مستخدم',
        stat_likes: 'لايك',
        stat_online: 'أونلاين',
        stat_new_scripts: 'سكربت جديد اليوم',
        stat_visits_today: 'زيارة اليوم',
        stat_new_users: 'يوزر جديد اليوم',

        // أقسام الصفحة الرئيسية
        sec_featured_today: 'سكربت اليوم المميز',
        sec_latest_scripts: 'أحدث السكربتات',
        sec_quick_actions: 'إجراءات سريعة',
        view_all: 'عرض الكل ←',

        action_publish_title: 'انشر سكربت الآن',
        action_publish_desc: 'شارك سكربتك واكسب لايكات وبادجات',
        action_apk_title: 'تصفح تطبيقات APK',
        action_apk_desc: 'ألعاب وتطبيقات أندرويد معدلة — تحديث جديد',
        action_avatar_title: 'غيّر صورة البروفايل',
        action_avatar_desc: 'ارفع صورتك الشخصية وتظهر في الشات والسكربتات',
        action_nova_title: 'اسأل NOVA AI',
        action_nova_desc: 'مساعدة فورية في الكود والسكربتات',

        // الفوتر
        footer_leaderboard: 'الليدربورد',
        footer_stats: 'الإحصائيات',
        footer_privacy: 'الخصوصية',
        footer_copy: '© CCRAFT SPACE 2026 — جميع الحقوق محفوظة',

        // ويدجت الحساب/الإشعارات
        link_account: 'اربط حسابك',
        notif_title: 'الإشعارات',

        // مودال ربط روبلوكس
        roblox_modal_title: 'اربط حساب روبلوكس',
        roblox_modal_desc: 'اكتب اسم المستخدم بتاعك على روبلوكس واضغط ربط.',
        roblox_username_ph: 'اسم المستخدم على روبلوكس',
        roblox_link_btn: 'ربط الحساب',

        // صفحة السكربتات
        sp_back_home: 'رجوع للصفحة الرئيسية',
        sp_title: 'قائمة السكربتات',
        sp_total_scripts: 'إجمالي السكربتات:',
        sp_offline_banner: 'الخادم الرئيسي غير متاح مؤقتًا — يتم عرض السكربتات من نسخة محفوظة. بعض الميزات (الإعجاب، التقييم، عدد المشاهدات) غير متاحة حاليًا.',
        sp_trending: 'رائجة الآن',
        sp_top_games: 'الألعاب الأكثر سكربتات',
        sp_search_ph: 'ابحث عن اسم سكربت، قسم، ماب، أو تاج...',
        sp_smart_search: 'بحث ذكي',
        sp_filter_category: 'القسم',
        sp_filter_key: 'يحتاج مفتاح؟',
        sp_filter_all: 'الكل',
        sp_filter_admin_label: 'من الإدارة',
        sp_filter_key_yes: 'بمفتاح',
        sp_filter_key_no: 'بدون مفتاح',
        sp_sort_label: 'ترتيب:',
        sp_sort_newest: 'الأحدث أولاً',
        sp_sort_oldest: 'الأقدم أولاً',
        sp_sort_likes: 'الأكثر إعجاباً',
        sp_sort_rating: 'الأعلى تقييماً',
        sp_results_showing: 'عرض',
        sp_results_scripts: 'سكربت',
        sp_index_summary: 'فهرس كل السكربتات (اضغط للعرض)',
    },
    en: {
        nav_scripts: 'Scripts',
        nav_publish: 'Publish Script',
        nav_safety: 'Script Safety',
        nav_telegram: 'Telegram',
        nav_install: 'Install app',
        nav_chat: 'Chat',
        nav_hacks: 'Hacks',
        nav_publish_tutorial: 'Publish Tutorial',
        nav_editor: 'Code Editor',
        nav_api: 'API',
        nav_leaderboard: 'Leaderboard',
        nav_badges: 'Badges',
        nav_quests: 'Daily Quests',
        nav_profile: 'My Profile',
        nav_login: 'Login',
        nav_stats: 'Stats',
        nav_help: 'Support',
        nav_create_page: 'Create Your Page!',
        nav_protect: 'Script Protection',
        badge_new: 'New',
        badge_beta: 'Beta',

        group_basics: 'Basics',
        group_tutorials: 'Tutorials',
        group_devtools: 'Developer Tools',
        group_games: 'Games',
        nav_rps: 'Rock Paper Scissors',
        group_community: 'Community',
        group_tools: 'Tools',
        group_account: 'Your Account',
        group_info: 'Info & Support',

        hero_badge: 'The Arabic Roblox Scripts Platform',
        delta_key: 'Get a Delta Hack Key',
        delta_ar_new: 'New',
        delta_ar_title: 'cCraft space Hack — No Key',
        delta_ar_sub: 'Faster · No key · Arabic — download now',
        scroll_hint: 'Discover More',

        stat_live: 'Live',
        stat_scripts: 'Scripts',
        stat_users: 'Users',
        stat_likes: 'Likes',
        stat_online: 'Online',
        stat_new_scripts: 'New Scripts Today',
        stat_visits_today: 'Visits Today',
        stat_new_users: 'New Users Today',

        sec_featured_today: "Today's Featured Script",
        sec_latest_scripts: 'Latest Scripts',
        sec_quick_actions: 'Quick Actions',
        view_all: 'View All →',

        action_publish_title: 'Publish a Script Now',
        action_publish_desc: 'Share your script and earn likes & badges',
        action_apk_title: 'Browse APK Apps',
        action_apk_desc: 'Modded Android games & apps — new update',
        action_avatar_title: 'Change Profile Picture',
        action_avatar_desc: 'Upload your photo, shown in chat & scripts',
        action_nova_title: 'Ask NOVA AI',
        action_nova_desc: 'Instant help with code & scripts',

        footer_leaderboard: 'Leaderboard',
        footer_stats: 'Stats',
        footer_privacy: 'Privacy',
        footer_copy: '© CCRAFT SPACE 2026 — All Rights Reserved',

        link_account: 'Link Your Account',
        notif_title: 'Notifications',

        roblox_modal_title: 'Link Roblox Account',
        roblox_modal_desc: 'Enter your Roblox username and press Link.',
        roblox_username_ph: 'Roblox Username',
        roblox_link_btn: 'Link Account',

        sp_back_home: 'Back to Home',
        sp_title: 'Scripts List',
        sp_total_scripts: 'Total Scripts:',
        sp_offline_banner: 'The main server is temporarily unavailable — scripts are shown from a saved snapshot. Some features (likes, ratings, view counts) are unavailable right now.',
        sp_trending: 'Trending Now',
        sp_top_games: 'Top Games by Scripts',
        sp_search_ph: 'Search by script name, category, map, or tag...',
        sp_smart_search: 'Smart Search',
        sp_filter_category: 'Category',
        sp_filter_key: 'Needs a Key?',
        sp_filter_all: 'All',
        sp_filter_admin_label: 'Official',
        sp_filter_key_yes: 'With Key',
        sp_filter_key_no: 'No Key',
        sp_sort_label: 'Sort:',
        sp_sort_newest: 'Newest First',
        sp_sort_oldest: 'Oldest First',
        sp_sort_likes: 'Most Liked',
        sp_sort_rating: 'Top Rated',
        sp_results_showing: 'Showing',
        sp_results_scripts: 'scripts',
        sp_index_summary: 'Index of All Scripts (click to expand)',
    }
};

// كشف لغة الجهاز: أول لغة مدعومة (ar أو en) في قايمة لغات المتصفح بتكسب.
// لو مفيش أي لغة مدعومة (فرنسي مثلًا) بنرجّع العربي لأنه لغة الموقع الأصلية.
const CCRAFT_BOT_RE = /bot|crawl|spider|slurp|lighthouse|inspectiontool|googleother|adsbot|mediapartners|facebookexternalhit/i;
function ccraftDetectLang() {
    try {
        if (CCRAFT_BOT_RE.test(navigator.userAgent || '')) return 'ar';
        const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
        for (const l of list) {
            const c = String(l || '').toLowerCase();
            if (c === 'ar' || c.startsWith('ar-')) return 'ar';
            if (c === 'en' || c.startsWith('en-')) return 'en';
        }
    } catch (e) {}
    return 'ar';
}

function ccraftGetLang() {
    try {
        const v = localStorage.getItem('ccraft_lang');
        if (v === 'ar' || v === 'en') return v;
    } catch (e) {}
    return ccraftDetectLang();
}

// persist=false بيتستخدم للتطبيق التلقائي عند فتح الصفحة (عشان اللغة المكتشفة ماتتثبتش لوحدها)
function ccraftApplyLang(lang, persist = true) {
    if (lang !== 'ar' && lang !== 'en') lang = 'ar';
    const dict = CCRAFT_I18N[lang];

    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key] !== undefined) el.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (dict[key] !== undefined) el.placeholder = dict[key];
    });

    if (persist) { try { localStorage.setItem('ccraft_lang', lang); } catch (e) {} }

    document.querySelectorAll('.lang-toggle-label').forEach(el => {
        el.textContent = lang === 'ar' ? 'EN' : 'AR';
    });
}

function ccraftToggleLang() {
    ccraftApplyLang(ccraftGetLang() === 'ar' ? 'en' : 'ar');
}

document.addEventListener('DOMContentLoaded', () => ccraftApplyLang(ccraftGetLang(), false));


// ============================================================
// محرك الترجمة التلقائية (v2) — بيترجم أي صفحة من العربي للإنجليزي
// باستخدام القاموس في i18n-en.js (بيتحمّل بس لما الزائر يختار English).
// - بيترجم النصوص + placeholder/title/aria-label/alt + عنوان الصفحة
// - بيراقب أي محتوى بيتضاف بالـ JS (MutationObserver) ويترجمه لحظيًا
// - alert/confirm/prompt بتتترجم كمان
// - بيرجّع النص العربي الأصلي لما تبدّل لـ AR
// - لو الصفحة مفيهاش زرار لغة، بيضيف زرار صغير على حافة الشاشة
// عنصر يتحط عليه data-no-i18n أو translate="no" مش بيتترجم.
// ============================================================
(function () {
    'use strict';
    const DICT_URL = 'i18n-en.js?v=3';
    const ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-tooltip', 'data-title'];
    const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT', 'SVG', 'CANVAS']);
    const SKIP_SEL = '[data-no-i18n],[translate="no"],[contenteditable=""],[contenteditable="true"]';
    const AR = /[؀-ۿ]/;

    let lang = ccraftGetLang();
    let X = null;                 // القاموس بعد التجهيز
    let store = [];               // الأصول العربية عشان نرجّعها
    let waiters = [], loading = false;

    function compile() {
        const D = window.CCRAFT_EN;
        if (!D || X) return;
        const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // الأيقونات حلّت محل الإيموجي في الصفحات: نضيف نسخة من كل مفتاح بدون إيموجي
        const EMO = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{21A9}]\uFE0F?/gu;
        const bare = t => t.replace(EMO, '').replace(/\s+/g, ' ').trim();
        const hasEmo = t => { EMO.lastIndex = 0; const r = EMO.test(t); EMO.lastIndex = 0; return r; };
        const ex = Object.assign({}, D.exact);
        Object.keys(D.exact).forEach(k => { if (hasEmo(k)) { const b = bare(k); if (b && ex[b] === undefined) ex[b] = bare(D.exact[k]); } });
        const addBare = list => { const out = (list || []).slice(); (list || []).forEach(([k, en]) => { if (hasEmo(k)) { const b = bare(k); if (b) out.push([b, bare(en)]); } }); return out; };
        D.exact = ex; D.tpl = addBare(D.tpl); D.pre = addBare(D.pre); D.suf = addBare(D.suf);
        X = {
            exact: D.exact, pre: D.pre || [], suf: D.suf || [],
            tpl: (D.tpl || []).slice().sort((a, b) => b[0].replace(/\{\d+\}/g, '').length - a[0].replace(/\{\d+\}/g, '').length).map(([k, en]) => {
                const idx = [];
                const src = esc(k).replace(/\\\{(\d+)\\\}/g, (_, n) => { idx.push(+n); return '([\\s\\S]+?)'; });
                return { re: new RegExp('^' + src + '$'), idx, en };
            })
        };
    }

    function tr0(text) {
        if (!X || !text || !AR.test(text)) return null;
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
        const core = m[2].replace(/\s+/g, ' ');
        if (!core) return null;
        let out = X.exact[core];
        if (out === undefined) {
            for (const t of X.tpl) {
                const r = t.re.exec(core);
                if (!r) continue;
                out = t.en.replace(/\{(\d+)\}/g, (_, n) => {
                    const g = r[t.idx.indexOf(+n) + 1];
                    return g === undefined ? '' : (g === 'مجهول' && X.exact[g] !== undefined ? X.exact[g] : g);
                });
                break;
            }
        }
        if (out === undefined) for (const [k, en] of X.pre) if (core.startsWith(k)) { out = en + core.slice(k.length); break; }
        if (out === undefined) for (const [k, en] of X.suf) if (core.endsWith(k)) { out = core.slice(0, core.length - k.length) + en; break; }
        return out === undefined ? null : m[1] + out + m[3];
    }

    // أرقام عربية-هندية → أرقام لاتينية في وضع الإنجليزي
    const DIG = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660);
    const LEAD_EMO = /^(\s*(?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{21A9}]️?\s*)+)([\s\S]*)$/u;
    function tr(text) {
        let r = tr0(text);
        if (r === null && text) {
            const m = LEAD_EMO.exec(text);                 // إيموجي في أول النص (زي إشعارات قاعدة البيانات)
            if (m) { const r2 = tr0(m[2]); if (r2 !== null) r = m[1] + r2; }
        }
        if (r !== null) return DIG(r);
        if (text && /[٠-٩]/.test(text) && !/[؀-ٟٮ-ۿ]/.test(text)) {
            const d = DIG(text); return d !== text ? d : null;   // أرقام/وقت بس بدون كلام عربي
        }
        return null;
    }

    // تواريخ وأرقام الصفحات بـ 'ar-EG' → 'en-US' لما اللغة إنجليزي
    ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString'].forEach(fn => {
        [Date.prototype, Number.prototype].forEach(proto => {
            const orig = proto[fn]; if (!orig) return;
            proto[fn] = function (loc, ...rest) {
                if (lang === 'en' && typeof loc === 'string' && /^ar/i.test(loc)) loc = 'en-US';
                return orig.call(this, loc, ...rest);
            };
        });
    });

    // ===== ترجمة عناوين السكربتات (محتوى المستخدمين) بقاموس كلمات =====
    const TITLE_SEL = '.sc-title,.fc-title,.trend-title,.mc-title-text,.ti-name,.lb-info h3,.mk-card-title,.rel-tx b,.card-link,.card-title,#title,a[href*="script.html?id="],.script-card h3,.rp-sc-title,[data-user-title]';
    const nz = w => w.replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    const ARLET = /[ء-يٱ-ۓ]/;
    function wordTr(w) {
        const W = (window.CCRAFT_EN && window.CCRAFT_EN.words) || {};
        const k = nz(w);
        if (W[k] !== undefined) return W[k];
        for (const [p, en] of [['وال', 'and '], ['بال', 'with '], ['لل', 'for '], ['ال', ''], ['و', 'and '], ['ب', 'with '], ['ل', 'for ']]) {
            if (k.startsWith(p) && k.length > p.length + 1) { const r = W[k.slice(p.length)]; if (r !== undefined) return en + r; }
        }
        return null;
    }
    function titleTr(text) {
        if (!text || !ARLET.test(text)) return null;
        const P = (window.CCRAFT_EN && window.CCRAFT_EN.phrases) || {};
        let s = nz(text);
        Object.keys(P).sort((a, b) => b.length - a.length).forEach(k => { s = s.split(k).join(' ' + P[k] + ' '); });
        const toks = s.split(/(\s+|[|\-–—:،,()\[\]"'«»!؟?.]+)/);
        let ar = 0, hit = 0;
        const out = toks.map(t => {
            if (!t || /^[\s|\-–—:،,()\[\]"'«»!؟?.]+$/.test(t) || !ARLET.test(t)) return t;
            ar++; const r = wordTr(t); if (r !== null) { hit++; return r; } return t;
        });
        if (!ar) return DIG(text);
        if (hit / ar < 0.4) return null;                 // أغلب الكلمات مجهولة: نسيب العنوان زي ما هو
        let words = out.join('').replace(/\s+/g, ' ').trim().split(' ');
        // "script map X" → "X map script" ، "script X" → "X script" (ترتيب الإنجليزي)
        if (words[0] === 'script' && words.length > 1) {
            let head = 'script', i = 1;
            if (words[1] === 'map') { head = 'map script'; i = 2; }
            const rest = words.slice(i);
            if (rest.length && rest.length <= 3) words = rest.concat(head.split(' '));
        } else if (words[0] === 'map' && words.length > 1 && words.length <= 4) { words = words.slice(1).concat(['map']); }
        const res = words.join(' ').replace(/\s+([|\-–—:,)\]])/g, '$1').replace(/\b(and|with|for) (and|with|for)\b/g, '$1');
        return DIG(res.charAt(0).toUpperCase() + res.slice(1));
    }

    function textNode(n) {
        const v = n.nodeValue;
        let r = tr(v);
        if (r === null && n.parentElement && ARLET.test(v) && n.parentElement.closest(TITLE_SEL)) { const t = titleTr(v.trim()); if (t !== null) r = (v.match(/^\s*/)[0]) + t + (v.match(/\s*$/)[0]); }
        if (r !== null && r !== v) { store.push({ n, a: null, o: v, t: r }); n.nodeValue = r; }
    }

    function attrs(el) {
        if (!el.getAttribute) return;
        for (const a of ATTRS) {
            const v = el.getAttribute(a);
            if (v && AR.test(v)) {
                const r = tr(v);
                if (r !== null && r !== v) { store.push({ n: el, a, o: v, t: r }); el.setAttribute(a, r); }
            }
        }
        if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type)) {
            const v = el.getAttribute('value'), r = v && tr(v);
            if (r) { store.push({ n: el, a: 'value', o: v, t: r }); el.setAttribute('value', r); }
        }
    }

    function skipped(el) {
        return !el || !el.closest || !!el.closest(SKIP_SEL) || !!el.closest('textarea,pre,code,script,style,noscript,svg,canvas');
    }

    function walk(root) {
        if (!root) return;
        if (root.nodeType === 3) { if (!skipped(root.parentNode)) textNode(root); return; }
        if (root.nodeType === 1 && skipped(root)) return;
        if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
        if (root.nodeType === 1) attrs(root);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
            acceptNode(n) {
                if (n.nodeType === 1 && n.tagName === 'TEXTAREA') { attrs(n); return NodeFilter.FILTER_REJECT; }
                if (n.nodeType === 1 && (SKIP.has(n.tagName.toUpperCase()) || n.hasAttribute('data-no-i18n') || n.getAttribute('translate') === 'no' || n.isContentEditable)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        let n;
        while ((n = w.nextNode())) { n.nodeType === 1 ? attrs(n) : textNode(n); }
    }

    function metas() {
        document.querySelectorAll('meta[name="description"],meta[property^="og:"],meta[name^="twitter:"]').forEach(el => {
            const v = el.getAttribute('content'), r = v && tr(v);
            if (r) { store.push({ n: el, a: 'content', o: v, t: r }); el.setAttribute('content', r); }
        });
    }

    function restore() {
        for (let i = store.length - 1; i >= 0; i--) {
            const r = store[i];
            if (r.a === null) { if (r.n.nodeValue === r.t) r.n.nodeValue = r.o; }
            else if (r.n.getAttribute(r.a) === r.t) r.n.setAttribute(r.a, r.o);
        }
        store = [];
        document.querySelectorAll('.ccraft-mt').forEach(n => n.remove());
        document.querySelectorAll('[data-mt]').forEach(n => n.removeAttribute('data-mt'));
        mo.takeRecords();
    }

    const mo = new MutationObserver(list => {
        if (lang !== 'en' || !X) return;
        for (const m of list) {
            if (m.type === 'childList') m.addedNodes.forEach(walk);
            else if (m.type === 'characterData') { if (!skipped(m.target.parentNode)) textNode(m.target); }
            else if (m.type === 'attributes') attrs(m.target);
        }
        mo.takeRecords();
        mtLater();
        if (store.length > 4000) store = store.filter(r => r.n.isConnected);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

    function loadDict(cb) {
        if (window.CCRAFT_EN) { compile(); cb(); return; }
        waiters.push(cb);
        if (loading) return;
        loading = true;
        const done = () => { loading = false; compile(); waiters.splice(0).forEach(f => f()); };
        if (document.readyState === 'loading') {
            // تحميل متزامن: النص يتترجم قبل ما يتعرض (من غير وميض عربي)
            window.__ccraftDictReady = done;
            document.write('<script src="' + DICT_URL + '"><\/script><script>window.__ccraftDictReady()<\/script>');
        } else {
            const s = document.createElement('script');
            s.src = DICT_URL; s.onload = done; s.onerror = () => { loading = false; waiters = []; };
            document.head.appendChild(s);
        }
    }

    // ===== زر "Translate" لرسائل الشات ووصف السكربت (ترجمة آلية خارجية، بالضغط فقط) =====
    const MT_SEL = '.bubble-text,#description,[data-user-text]';
    const MT_KEY = 'ccraft_mt_v1';
    let mtTimer = 0;
    function mtCache() { try { return JSON.parse(localStorage.getItem(MT_KEY) || '{}'); } catch (e) { return {}; } }
    function mtSave(c) { try { const k = Object.keys(c); if (k.length > 200) k.slice(0, k.length - 200).forEach(x => delete c[x]); localStorage.setItem(MT_KEY, JSON.stringify(c)); } catch (e) {} }
    async function mtFetch(text) {
        const key = text.slice(0, 450), cache = mtCache();
        if (cache[key]) return cache[key];
        const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(key) + '&langpair=ar|en');
        const j = await r.json();
        const t = j && j.responseData && j.responseData.translatedText;
        if (!r.ok || !t || (j.responseStatus && +j.responseStatus !== 200) || /MYMEMORY WARNING|INVALID/i.test(t)) throw new Error('mt');
        cache[key] = t; mtSave(cache); return t;
    }
    function mtScan() {
        mtTimer = 0;
        if (lang !== 'en' || !document.body) return;
        document.querySelectorAll(MT_SEL).forEach(el => {
            if (el.hasAttribute('data-mt') || el.closest('[data-no-i18n],[translate="no"]')) return;
            const txt = (el.textContent || '').trim();
            if ((txt.match(/[ء-ي]/g) || []).length < 4) return;           // مفيش كلام عربي كفاية
            if (X && tr0(txt) !== null) return;                                        // نص واجهة معروف: مترجم بالقاموس
            el.setAttribute('data-mt', '1');
            const wrap = document.createElement('div'); wrap.className = 'ccraft-mt'; wrap.setAttribute('translate', 'no');
            const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Translate';
            btn.title = 'Machine translation (sends this text to an external translation service)';
            const out = document.createElement('div'); out.className = 'ccraft-mt-out'; out.dir = 'ltr'; out.hidden = true;
            let shown = false;
            btn.addEventListener('click', async e => {
                e.preventDefault(); e.stopPropagation();
                if (shown) { out.hidden = true; shown = false; btn.textContent = 'Translate'; return; }
                btn.disabled = true; btn.textContent = '…';
                try { out.textContent = await mtFetch(txt); }
                catch (err) { out.textContent = 'Translation unavailable right now.'; }
                out.hidden = false; shown = true; btn.disabled = false; btn.textContent = 'Hide translation';
            });
            wrap.append(btn, out);
            el.insertAdjacentElement('afterend', wrap);
        });
    }
    function mtLater() { if (!mtTimer) mtTimer = setTimeout(mtScan, 250); }
    (function mtStyle() {
        const add = () => {
            if (document.getElementById('ccraftMtStyle') || !document.head) return;
            const st = document.createElement('style'); st.id = 'ccraftMtStyle';
            st.textContent = '.ccraft-mt{margin-top:4px;font:600 .72rem Tajawal,system-ui,sans-serif;line-height:1.4}' +
                '.ccraft-mt button{background:rgba(124,58,237,.18);color:#C4B5FD;border:1px solid rgba(124,58,237,.45);border-radius:999px;padding:2px 10px;font:inherit;cursor:pointer}' +
                '.ccraft-mt button:hover{background:#7C3AED;color:#fff}.ccraft-mt button:disabled{opacity:.6;cursor:wait}' +
                '.ccraft-mt-out{margin-top:4px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.06);color:#E2E8F0;white-space:pre-wrap;word-break:break-word;text-align:left}';
            document.head.appendChild(st);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
    })();

    function apply(l) {
        lang = l === 'en' ? 'en' : 'ar';
        if (lang === 'en') loadDict(() => { if (lang === 'en') { walk(document.documentElement); metas(); mo.takeRecords(); mtLater(); } });
        else restore();
    }

    // alert / confirm / prompt
    ['alert', 'confirm', 'prompt'].forEach(fn => {
        const orig = window[fn].bind(window);
        window[fn] = function (msg, ...rest) {
            if (lang === 'en' && typeof msg === 'string') { const r = tr(msg); if (r !== null) msg = r; }
            return orig(msg, ...rest);
        };
    });

    // مساعد للصفحات: ccraftT('نص عربي') => الترجمة لو متاحة
    window.ccraftT = s => (lang === 'en' ? (tr(s) ?? s) : s);

    // زرار اللغة لو الصفحة مفيهاش واحد
    function fab() {
        if (document.querySelector('.lang-toggle-label') || document.getElementById('ccraftLangFab') || !document.body) return;
        const st = document.createElement('style');
        st.textContent = '#ccraftLangFab{position:fixed;bottom:86px;inset-inline-start:12px;z-index:2147483000;width:46px;height:46px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;' +
            'background:rgba(30,28,53,.92);color:#E2E8F0;border:1px solid rgba(124,58,237,.6);border-radius:50%;' +
            'font:800 .62rem Tajawal,system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.45);opacity:.85;transition:background .2s,opacity .2s}' +
            '#ccraftLangFab svg{width:15px;height:15px}' +
            '#ccraftLangFab:hover{background:#7C3AED;opacity:1}#ccraftLangFab:focus-visible{outline:2px solid #A78BFA;outline-offset:2px}' +
            '@media print{#ccraftLangFab{display:none}}' +
            (lang === 'en' ? 'html[lang=en] body{direction:ltr}' : '');
        document.head.appendChild(st);
        const b = document.createElement('button');
        b.id = 'ccraftLangFab'; b.type = 'button'; b.setAttribute('translate', 'no');
        b.setAttribute('aria-label', 'Switch language / تغيير اللغة');
        b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg><span class="lang-toggle-label">' + (lang === 'ar' ? 'EN' : 'AR') + '</span>';
        b.addEventListener('click', () => window.ccraftToggleLang());
        document.body.appendChild(b);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fab); else fab();

    // اربط المحرك بدوال النظام القديم
    const oldApply = window.ccraftApplyLang;
    window.ccraftApplyLang = function (l, persist) {
        oldApply(l, persist); apply(l);
        // الصفحات اللي بترندر محتواها بالـ JS (زي protect.html) بتسمع للحدث ده وتعيد الرسم
        try { document.dispatchEvent(new CustomEvent('ccraftlang', { detail: { lang: l === 'en' ? 'en' : 'ar' } })); } catch (e) {}
    };

    // اللغة الإنجليزية مختارة من قبل: اتجاه الصفحة فورًا + ترجمة
    if (lang === 'en') {
        document.documentElement.lang = 'en';
        document.documentElement.dir = 'ltr';
        apply('en');
    }
})();
