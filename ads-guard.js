/* ads-guard.js — يحمّل كود Google AdSense فقط لما يبقى فيه محتوى حقيقي ظاهر في الصفحة،
   وما يحمّلوش وفيه نافذة منبثقة (modal / lightbox) مفتوحة.
   ده بيمنع مخالفة "إعلانات Google على شاشات بدون محتوى ناشر".

   الاستخدام (في <head>):
   <script defer src="ads-guard.js"
           data-ready="#scriptsList .card"   ← عنصر بيدل إن المحتوى اتحمّل
           data-min-count="3"                ← أقل عدد من العناصر دي (بنص غير فاضي)
           data-min-text="800"></script>     ← أقل عدد حروف ظاهرة في الصفحة
*/
(function () {
    var ADS_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9131038282158705';
    var me = document.currentScript;
    var selector = (me && me.dataset.ready) || '';
    var minCount = parseInt((me && me.dataset.minCount) || '1', 10);
    var minText = parseInt((me && me.dataset.minText) || '800', 10);
    var loaded = false;
    var tries = 0;
    var MAX_TRIES = 60;      // 60 × 500ms = 30 ثانية ثم نبطّل
    var timer = null;

    function visible(el) {
        return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
    }

    function hasContent() {
        try {
            if (selector) {
                var n = 0;
                document.querySelectorAll(selector).forEach(function (el) {
                    if (el.textContent && el.textContent.trim().length > 0) n++;
                });
                if (n < minCount) return false;
            }
            var txt = (document.body && document.body.innerText) || '';
            return txt.trim().length >= minText;
        } catch (e) { return false; }
    }

    function modalOpen() {
        try {
            var sel = '.lightbox.open, .lightbox.show, .modal.open, .modal.show, ' +
                      '.discord-modal-overlay.open, .modal-overlay.open, [role="dialog"]';
            var list = document.querySelectorAll(sel);
            for (var i = 0; i < list.length; i++) if (visible(list[i])) return true;
        } catch (e) {}
        return false;
    }

    function inject() {
        if (loaded) return;
        loaded = true;
        var s = document.createElement('script');
        s.async = true;
        s.src = ADS_SRC;
        s.crossOrigin = 'anonymous';
        document.head.appendChild(s);
    }

    function check() {
        tries++;
        if (hasContent() && !modalOpen()) {
            clearInterval(timer);
            inject();
        } else if (tries >= MAX_TRIES) {
            clearInterval(timer);
        }
    }

    timer = setInterval(check, 500);
})();
