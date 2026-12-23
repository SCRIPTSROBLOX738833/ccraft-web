/* تثبيت الموقع كتطبيق (PWA): زر في الصفحة + شرح لو المتصفح مش بيدعم الطلب المباشر (آيفون مثلًا) */
(function () {
    'use strict';
    var deferred = null;
    var standalone = false;
    try {
        standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
    } catch (e) {}

    // ملاحظة: الصفحة الرئيسية من غير manifest عن قصد — كروم على أندرويد بيفعّل «تثبيت» عليها كده (زي صفحة السكربتات).
    function lang() { try { return typeof ccraftGetLang === 'function' ? ccraftGetLang() : 'ar'; } catch (e) { return 'ar'; } }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    // Service Worker بسيط (من غير كاش) — كروم على الموبايل بيشترطه عشان يسمح بالتثبيت
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
        window.addEventListener('load', function () {
            try { navigator.serviceWorker.register('/pwa-sw.js', { scope: '/' }).catch(function () {}); } catch (e) {}
        });
    }

    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', function () { deferred = null; sync(true); toast(lang() === 'en' ? 'App installed ✅' : 'اتثبّت التطبيق ✅'); });

    function sync(hide) {
        var show = !(standalone || hide);
        var els = document.querySelectorAll('[data-pwa-install]');
        for (var i = 0; i < els.length; i++) els[i].style.display = show ? '' : 'none';
    }
    function toast(t) {
        var d = document.createElement('div');
        d.textContent = t;
        d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1b1c26;color:#fff;border:1px solid rgba(139,92,246,.5);padding:10px 18px;border-radius:12px;font:700 .85rem Cairo,Tajawal,sans-serif;z-index:100000;';
        document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600);
    }
    function help() {
        var en = lang() === 'en';
        var steps = ios
            ? (en ? ['Open this page in Safari', 'Tap the Share button', 'Choose “Add to Home Screen”', 'Tap Add']
                  : ['افتح الموقع من متصفح Safari', 'اضغط زر المشاركة (المربع اللي فيه سهم)', 'اختار «إضافة إلى الشاشة الرئيسية»', 'اضغط «إضافة»'])
            : (en ? ['Open your browser menu (⋮)', 'Choose “Install app” or “Add to Home screen”', 'Confirm']
                  : ['افتح قايمة المتصفح (⋮ أو ...)', 'اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»', 'اضغط «تثبيت»']);
        var ov = document.createElement('div');
        ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(5,5,10,.7);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';
        var box = document.createElement('div');
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
        box.style.cssText = 'width:100%;max-width:380px;background:#14151d;border:1px solid rgba(139,92,246,.45);border-radius:20px;padding:22px 20px;color:#fff;font-family:Cairo,Tajawal,sans-serif;direction:' + (en ? 'ltr' : 'rtl') + ';box-shadow:0 20px 60px rgba(0,0,0,.6);';
        var h = document.createElement('div'); h.style.cssText = 'font-weight:900;font-size:1.05rem;margin-bottom:12px;';
        h.textContent = en ? 'Install CCRAFT SPACE as an app' : 'ثبّت CCRAFT SPACE كتطبيق';
        var ol = document.createElement('ol'); ol.style.cssText = 'margin:0 0 16px;padding-inline-start:20px;line-height:2;font-size:.9rem;color:#d4d4e0;';
        steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
        var b = document.createElement('button');
        b.textContent = en ? 'Got it' : 'تمام';
        b.style.cssText = 'width:100%;padding:11px;border:0;border-radius:12px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;font:800 .9rem Cairo,Tajawal,sans-serif;cursor:pointer;';
        function close() { ov.remove(); document.removeEventListener('keydown', esc); }
        function esc(e) { if (e.key === 'Escape') close(); }
        b.addEventListener('click', close);
        ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
        document.addEventListener('keydown', esc);
        box.appendChild(h); box.appendChild(ol); box.appendChild(b); ov.appendChild(box);
        document.body.appendChild(ov);
        b.focus();
    }
    function install() {
        if (deferred) {
            var d = deferred; deferred = null;
            d.prompt();
            if (d.userChoice && d.userChoice.then) d.userChoice.then(function () {}, function () {});
        } else help();
    }
    window.ccraftInstall = install;
    document.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-pwa-install]') : null;
        if (t) { e.preventDefault(); install(); }
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { sync(); });
    else sync();
})();
