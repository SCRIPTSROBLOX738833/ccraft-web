/* anti-adblock.js — تنبيه لطيف لما يكون مانع الإعلانات شغّال.

   الاستخدام:
   <script defer src="anti-adblock.js"></script>

   السلوك:
   - لو اتكشف مانع إعلانات يظهر تنبيه فيه علامة X.
   - الضغط على X بيخفي التنبيه، وبيرجع يظهر بعد 4 دقايق (لو المانع لسه شغّال).
   - وقت الإخفاء بيتحفظ، فالتنقل بين صفحات الموقع ما بيظهرش التنبيه من الأول.
   - لو الزائر عطّل المانع التنبيه بيختفي لوحده من غير ريفريش.

   اختياري:
   data-reshow-ms="240000"   ← المدة قبل ما التنبيه يرجع (الافتراضي 4 دقايق)
   data-probe="URL"          ← عنوان الإعلان اللي بنفحصه (الافتراضي: سكربت AdSense)
*/
(function () {
    'use strict';
    var me = document.currentScript;
    var RESHOW_MS = parseInt((me && me.dataset.reshowMs) || '240000', 10);
    if (!(RESHOW_MS > 0)) RESHOW_MS = 240000;
    var PROBE = (me && me.dataset.probe) ||
        'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
    var OVERLAY_ID = 'aab-overlay';
    var STORE_KEY = 'aab_dismissed_at';
    var RECHECK_MS = 2000;
    var recheckTimer = null;
    var reshowTimer = null;

    /* ---------- تخزين وقت الإخفاء (ممكن يفشل في المتصفحات الخاصة) ---------- */
    function getDismissedAt() {
        try { return parseInt(localStorage.getItem(STORE_KEY) || '0', 10) || 0; } catch (e) { return 0; }
    }
    function setDismissedAt(t) {
        try { localStorage.setItem(STORE_KEY, String(t)); } catch (e) {}
    }
    function remainingQuietMs() {
        var left = RESHOW_MS - (Date.now() - getDismissedAt());
        return left > 0 ? left : 0;
    }

    /* ---------- الكشف ---------- */
    function baitBlocked() {
        return new Promise(function (resolve) {
            var bait = document.createElement('div');
            bait.className = 'adsbox ad-banner pub_300x250 pub_728x90 text-ad textAd text_ad text_ads text-ads text-ad-links ad-placement';
            bait.setAttribute('aria-hidden', 'true');
            bait.style.cssText = 'position:absolute!important;left:-9999px!important;top:-9999px!important;width:1px!important;height:10px!important;pointer-events:none!important;';
            (document.body || document.documentElement).appendChild(bait);
            setTimeout(function () {
                var blocked = false;
                try {
                    var cs = window.getComputedStyle(bait);
                    blocked = bait.offsetHeight === 0 || bait.clientHeight === 0 ||
                        (cs && (cs.display === 'none' || cs.visibility === 'hidden'));
                } catch (e) {}
                if (bait.parentNode) bait.parentNode.removeChild(bait);
                resolve(blocked);
            }, 150);
        });
    }

    function requestBlocked() {
        return new Promise(function (resolve) {
            if (typeof fetch !== 'function') return resolve(false);
            var done = false;
            var timer = setTimeout(function () { if (!done) { done = true; resolve(false); } }, 4000);
            // no-cors: الرد مبهم، لكن لو المانع قطع الطلب بيحصل خطأ شبكة
            fetch(PROBE + (PROBE.indexOf('?') > -1 ? '&' : '?') + '_=' + Date.now(), {
                method: 'HEAD', mode: 'no-cors', cache: 'no-store'
            }).then(function () {
                if (!done) { done = true; clearTimeout(timer); resolve(false); }
            }).catch(function () {
                // لو الإنترنت نفسه مقطوع ما نعتبرش ده مانع إعلانات
                if (!done) { done = true; clearTimeout(timer); resolve(navigator.onLine !== false); }
            });
        });
    }

    function detect() {
        return Promise.all([baitBlocked(), requestBlocked()]).then(function (r) { return r[0] || r[1]; });
    }

    /* ---------- الواجهة ---------- */
    function buildOverlay() {
        var o = document.createElement('div');
        o.id = OVERLAY_ID;
        o.setAttribute('role', 'dialog');
        o.setAttribute('aria-modal', 'true');
        o.setAttribute('aria-labelledby', 'aab-title');
        o.dir = 'rtl';
        o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
            'padding:16px;background:rgba(3,3,5,.78);font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;';

        var box = document.createElement('div');
        box.style.cssText = 'position:relative;max-width:440px;width:100%;text-align:center;color:#f4f4f8;background:#0f0f18;' +
            'border:1px solid rgba(139,92,246,.45);border-radius:18px;padding:34px 22px 26px;box-shadow:0 20px 60px rgba(0,0,0,.6);';

        var x = document.createElement('button');
        x.type = 'button';
        x.setAttribute('aria-label', 'إغلاق');
        x.textContent = '✕';
        x.style.cssText = 'position:absolute;top:10px;left:10px;width:34px;height:34px;cursor:pointer;border:0;border-radius:50%;' +
            'background:rgba(255,255,255,.08);color:#f4f4f8;font-size:1rem;line-height:1;font-family:inherit;';
        x.addEventListener('click', dismiss);

        var h = document.createElement('h2');
        h.id = 'aab-title';
        h.textContent = 'تنبيه 🛡️';
        h.style.cssText = 'margin:0 0 10px;font-size:1.3rem;';

        var p = document.createElement('p');
        p.textContent = 'الموقع مجاني بالكامل، والإعلانات قليلة، والإعلانات تخلّي الموقع مستمر!!!';
        p.style.cssText = 'margin:0;line-height:1.9;color:#d4d4e0;font-size:1rem;';

        box.appendChild(x); box.appendChild(h); box.appendChild(p);
        o.appendChild(box);
        return o;
    }

    function isShown() { return !!document.getElementById(OVERLAY_ID); }

    function show() {
        if (isShown() || remainingQuietMs() > 0) return;
        (document.body || document.documentElement).appendChild(buildOverlay());
    }

    function hide() {
        var o = document.getElementById(OVERLAY_ID);
        if (o && o.parentNode) o.parentNode.removeChild(o);
    }

    function stopRecheck() {
        if (recheckTimer) { clearInterval(recheckTimer); recheckTimer = null; }
    }

    function dismiss() {
        hide();
        stopRecheck();
        setDismissedAt(Date.now());
        // يرجع بعد المدة المحددة لو المانع لسه شغّال
        if (reshowTimer) clearTimeout(reshowTimer);
        reshowTimer = setTimeout(tick, RESHOW_MS + 50);
    }

    function tick() {
        detect().then(function (blocked) {
            if (!blocked) { hide(); stopRecheck(); return; }
            var quiet = remainingQuietMs();
            if (quiet > 0) {
                // لسه في فترة الإخفاء (مثلًا بعد تنقّل لصفحة تانية): نأجّل
                if (reshowTimer) clearTimeout(reshowTimer);
                reshowTimer = setTimeout(tick, quiet + 50);
                return;
            }
            show();
            // نكمل الفحص طول ما التنبيه ظاهر: يختفي أول ما المانع يتعطّل
            if (!recheckTimer) recheckTimer = setInterval(tick, RECHECK_MS);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', tick);
    } else {
        tick();
    }
})();
