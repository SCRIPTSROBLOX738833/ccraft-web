/* نافذة إعلان «هاك cCraft space بدون مفتاح»: تظهر أول ما الزائر يدخل الرئيسية، وبعد ما تتقفل نافذة الديسكورد تظهر بعدها */
(function () {
    'use strict';
    var VERSION = 'v1';                     // غيّره (v2...) لو عايز الإعلان يظهر تاني للكل
    var SEEN = 'ccraft_delta_ar_' + VERSION;
    var PAGE = 'delta-arabic.html';
    var DELAY = 500;
    var INVITE = 'https://discord.gg/dnaX2wqVh';

    function get(st, k) { try { return window[st].getItem(k); } catch (e) { return null; } }
    function set(st, k, v) { try { window[st].setItem(k, v); } catch (e) {} }
    if (/bot|crawl|spider|slurp|lighthouse|inspectiontool|googleother|adsbot|mediapartners|facebookexternalhit/i.test(navigator.userAgent)) return;
    if (get('localStorage', SEEN) === '1' || get('sessionStorage', SEEN) === '1') return;

    // نعلّم إن في نافذة جاية، عشان نافذة الديسكورد تستنى
    window.__ccraftPopupPending = true;
    function done() {
        window.__ccraftPopupPending = false;
        try { window.dispatchEvent(new Event('ccraft:popup-done')); } catch (e) {}
    }

    var TXT = {
        ar: {
            badge: 'إصدار جديد',
            title: 'تم إصدار هاك cCraft space و من دون مفتاح!',
            feat: 'المميزات',
            items: [['fa-gauge-high', 'أسرع'], ['fa-key', 'من دون مفتاح'], ['fa-language', 'عربي']],
            note: 'ملاحظة: جميع الهواتف غير مدعومة. إذا التطبيق ما يشتغل، أرسل المشكلة في', dc: 'ديسكورد', go: 'حمّل الآن', later: 'لاحقًا', dir: 'rtl'
        },
        en: {
            badge: 'New release',
            title: 'cCraft space Hack is out — no key needed!',
            feat: 'Highlights',
            items: [['fa-gauge-high', 'Faster'], ['fa-key', 'No key'], ['fa-language', 'Arabic']],
            note: 'Note: not all phones are supported. If the app does not work, report the problem on', dc: 'Discord', go: 'Download now', later: 'Later', dir: 'ltr'
        }
    };
    function lang() { try { return typeof ccraftGetLang === 'function' && ccraftGetLang() === 'en' ? 'en' : 'ar'; } catch (e) { return 'ar'; } }

    var css = document.createElement('style');
    css.textContent =
        '.dlp-ov{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,5,10,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .25s ease;}' +
        '.dlp-ov.show{opacity:1;}' +
        '.dlp-box{position:relative;width:100%;max-width:400px;max-height:92vh;overflow:auto;text-align:center;background:linear-gradient(180deg,#1b1630,#12131a);border:1px solid rgba(196,181,253,.55);border-radius:24px;padding:28px 22px 20px;color:#fff;font-family:Cairo,Tajawal,sans-serif;box-shadow:0 24px 80px rgba(124,58,237,.35),0 24px 70px rgba(0,0,0,.65);transform:translateY(18px) scale(.95);transition:transform .3s cubic-bezier(.2,.9,.3,1.2);}' +
        '.dlp-ov.show .dlp-box{transform:none;}' +
        '.dlp-ic{width:84px;height:84px;margin:0 auto 12px;border-radius:24px;overflow:hidden;background:#0b0b16;border:2px solid rgba(196,181,253,.55);box-shadow:0 10px 30px rgba(124,58,237,.5);}' +
        '.dlp-ic img{width:100%;height:100%;display:block;object-fit:cover;}' +
        '.dlp-badge{display:inline-block;padding:3px 12px;border-radius:50px;font-weight:900;font-size:.75rem;background:linear-gradient(135deg,#fde68a,#f59e0b);color:#3b2a00;margin-bottom:10px;}' +
        '.dlp-title{font-weight:900;font-size:1.3rem;line-height:1.5;margin:0 0 16px;}' +
        '.dlp-feat{font-weight:800;font-size:.82rem;color:#c4b5fd;margin:0 0 9px;}' +
        '.dlp-list{list-style:none;margin:0 0 20px;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}' +
        '.dlp-list li{background:rgba(139,92,246,.14);border:1px solid rgba(139,92,246,.35);border-radius:14px;padding:12px 4px;font-weight:800;font-size:.85rem;}' +
        '.dlp-list i{display:block;font-size:1.15rem;color:#c4b5fd;margin-bottom:6px;}' +
        '.dlp-note{margin:-6px 0 16px;padding:10px 12px;border-radius:12px;background:rgba(139,92,246,.1);border:1px solid rgba(139,92,246,.35);color:#ddd6fe;font-size:.78rem;line-height:1.7;}' +
        '.dlp-note a{color:#fff;font-weight:900;}' +
        '.dlp-btns{display:flex;flex-direction:column;gap:9px;}' +
        '.dlp-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:14px;border:0;border-radius:14px;font:900 1rem Cairo,Tajawal,sans-serif;cursor:pointer;text-decoration:none;transition:transform .15s;}' +
        '.dlp-btn:active{transform:scale(.97);}' +
        '.dlp-go{background:linear-gradient(135deg,#7c3aed,#c026d3 60%,#f472b6);color:#fff;box-shadow:0 10px 28px rgba(124,58,237,.5);font-size:1.1rem;}' +
        '.dlp-box .dlp-later{background:#fff !important;box-shadow:0 8px 22px rgba(255,255,255,.18) !important;color:#111 !important;border:0 !important;font-size:1.1rem;font-weight:900;padding:14px;}' +
        '.dlp-btn:focus-visible{outline:2px solid #c4b5fd;outline-offset:2px;}' +
        '@media (prefers-reduced-motion:reduce){.dlp-ov,.dlp-box{transition:none;}}';

    var ov = null, lastFocus = null;

    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }

    function build() {
        var T = TXT[lang()];
        ov = el('div', 'dlp-ov');
        var box = el('div', 'dlp-box');
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'dlpTitle');
        box.dir = T.dir;
        var ic = el('div', 'dlp-ic'); var img = document.createElement('img'); img.src = 'favicon-192.png'; img.alt = ''; img.width = 84; img.height = 84; ic.appendChild(img);
        var badge = el('span', 'dlp-badge', T.badge);
        var h = el('h2', 'dlp-title', T.title); h.id = 'dlpTitle';
        var f = el('p', 'dlp-feat', T.feat);
        var ul = el('ul', 'dlp-list');
        T.items.forEach(function (it) {
            var li = document.createElement('li');
            var i = el('i', 'fa-solid ' + it[0]); i.setAttribute('aria-hidden', 'true');
            li.appendChild(i); li.appendChild(document.createTextNode(it[1])); ul.appendChild(li);
        });
        var note = el('p', 'dlp-note'); note.appendChild(document.createTextNode(T.note + ' '));
        var dc = el('a', '', T.dc); dc.href = INVITE; dc.target = '_blank'; dc.rel = 'noopener noreferrer'; note.appendChild(dc);
        var btns = el('div', 'dlp-btns');
        var go = el('a', 'dlp-btn dlp-go'); go.href = PAGE;
        var gi = el('i', 'fa-solid fa-download'); gi.setAttribute('aria-hidden', 'true');
        go.appendChild(gi); go.appendChild(document.createTextNode(T.go));
        var later = el('button', 'dlp-btn dlp-later', T.later); later.type = 'button';
        btns.appendChild(go); btns.appendChild(later);
        box.appendChild(ic); box.appendChild(badge); box.appendChild(h); box.appendChild(f); box.appendChild(ul); box.appendChild(note); box.appendChild(btns);
        ov.appendChild(box);

        function dismiss() { set('localStorage', SEEN, '1'); set('sessionStorage', SEEN, '1'); close(); }
        go.addEventListener('click', function () { set('localStorage', SEEN, '1'); set('sessionStorage', SEEN, '1'); });
        later.addEventListener('click', dismiss);
        ov.addEventListener('click', function (e) { if (e.target === ov) dismiss(); });
        ov._dismiss = dismiss; ov._first = go; ov._last = later;
    }
    function onKey(e) {
        if (!ov) return;
        if (e.key === 'Escape') { ov._dismiss(); return; }
        if (e.key === 'Tab') {
            var a = document.activeElement;
            if (e.shiftKey && a === ov._first) { e.preventDefault(); ov._last.focus(); }
            else if (!e.shiftKey && a === ov._last) { e.preventDefault(); ov._first.focus(); }
        }
    }
    function open() {
        if (ov) return;
        document.head.appendChild(css);
        build();
        lastFocus = document.activeElement;
        document.body.appendChild(ov);
        document.documentElement.style.overflow = 'hidden';
        document.addEventListener('keydown', onKey);
        requestAnimationFrame(function () { ov.classList.add('show'); try { ov._first.focus({ preventScroll: true }); } catch (e) {} });
    }
    function close() {
        if (!ov) return;
        var e = ov; ov = null;
        e.classList.remove('show');
        document.removeEventListener('keydown', onKey);
        document.documentElement.style.overflow = '';
        setTimeout(function () { e.remove(); }, 260);
        try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (x) {}
        done();
    }
    function start() { setTimeout(open, DELAY); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
