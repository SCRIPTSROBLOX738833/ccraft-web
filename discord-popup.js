/* نافذة ترحيب بسيرفر الديسكورد: تظهر فجأة للزوار، ومعاها «حسنًا» و«عدم الإظهار مرة أخرى» */
(function () {
    'use strict';
    var INVITE = 'https://discord.gg/ZqsJYTAqk';
    var NEVER = 'ccraft_dc_never', SEEN = 'ccraft_dc_seen';
    var DELAY = 2500;

    function get(st, k) { try { return window[st].getItem(k); } catch (e) { return null; } }
    function set(st, k, v) { try { window[st].setItem(k, v); } catch (e) {} }
    // محركات البحث ما تشوفش النافذة
    if (/bot|crawl|spider|slurp|lighthouse|inspectiontool|googleother|adsbot|mediapartners|facebookexternalhit/i.test(navigator.userAgent)) return;
    if (get('localStorage', NEVER) === '1' || get('sessionStorage', SEEN) === '1') return;

    var TXT = {
        ar: {
            title: 'سيرفر ديسكورد cCraft space',
            feat: 'المميزات:',
            items: [
                ['fa-bolt', 'الرد السريع: شخص من الإدارة يرد عليك أسرع من الإرسال عبر الإيميل'],
                ['fa-bell', 'معرفة التحديثات قبل ما تنزل'],
                ['fa-circle-check', 'نسبة حصولك على التوثيق أفضل لو انضممت لسيرفر الديسكورد'],
                ['fa-screwdriver-wrench', 'تقدر تقول المشاكل اللي في الموقع وتتحل إن شاء الله في أسرع وقت'],
                ['fa-hand', 'الاعتراض على التحديثات الجديدة لو مش عاجباك'],
                ['fa-lightbulb', 'اقتراح تغيير أي ميزة في الموقع'],
                ['fa-square-poll-vertical', 'التحكم في التحديثات الجاية عن طريق التصويتات']
            ],
            join: 'انضم', ok: 'حسنًا', never: 'عدم الإظهار مرة أخرى', dir: 'rtl'
        },
        en: {
            title: 'cCraft space Discord server',
            feat: 'Perks:',
            items: [
                ['fa-bolt', 'Fast replies: a staff member answers faster than email'],
                ['fa-bell', 'Hear about updates before they ship'],
                ['fa-circle-check', 'Better chances of getting verified if you join the server'],
                ['fa-screwdriver-wrench', 'Report site problems and get them fixed as soon as possible'],
                ['fa-hand', 'Object to new updates you don\'t like'],
                ['fa-lightbulb', 'Suggest changes to any site feature'],
                ['fa-square-poll-vertical', 'Shape upcoming updates through polls']
            ],
            join: 'Join', ok: 'OK', never: "Don't show again", dir: 'ltr'
        }
    };
    function lang() { try { return typeof ccraftGetLang === 'function' && ccraftGetLang() === 'en' ? 'en' : 'ar'; } catch (e) { return 'ar'; } }

    var css = document.createElement('style');
    css.textContent =
        '.dcp-ov{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,5,10,.72);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);opacity:0;transition:opacity .25s ease;}' +
        '.dcp-ov.show{opacity:1;}' +
        '.dcp-box{position:relative;width:100%;max-width:400px;max-height:92vh;overflow:auto;background:linear-gradient(180deg,#191a25,#12131a);border:1px solid rgba(139,92,246,.5);border-radius:22px;padding:26px 22px 20px;color:#fff;font-family:Cairo,Tajawal,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.03) inset;transform:translateY(18px) scale(.96);transition:transform .3s cubic-bezier(.2,.9,.3,1.2);}' +
        '.dcp-ov.show .dcp-box{transform:none;}' +
        '.dcp-logo{width:68px;height:68px;margin:0 auto 12px;border-radius:20px;background:linear-gradient(135deg,#5865F2,#7c3aed);display:flex;align-items:center;justify-content:center;font-size:34px;color:#fff;box-shadow:0 10px 28px rgba(88,101,242,.45);}' +
        '.dcp-title{text-align:center;font-weight:900;font-size:1.15rem;margin:0 0 14px;}' +
        '.dcp-feat{font-weight:800;font-size:.85rem;color:#c4b5fd;margin:0 0 8px;}' +
        '.dcp-list{list-style:none;margin:0 0 18px;padding:0;display:flex;flex-direction:column;gap:9px;}' +
        '.dcp-list li{display:flex;gap:10px;align-items:flex-start;font-size:.86rem;line-height:1.7;color:#dcdcea;}' +
        '.dcp-list i{flex:none;width:28px;height:28px;border-radius:9px;background:rgba(139,92,246,.16);color:#c4b5fd;display:flex;align-items:center;justify-content:center;font-size:.8rem;margin-top:1px;}' +
        '.dcp-btns{display:flex;flex-direction:column;gap:9px;}' +
        '.dcp-row{display:flex;gap:9px;}' +
        '.dcp-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 14px;border:0;border-radius:13px;font:800 .92rem Cairo,Tajawal,sans-serif;cursor:pointer;text-decoration:none;transition:transform .15s,filter .15s;}' +
        '.dcp-btn:active{transform:scale(.97);}' +
        '.dcp-join{background:linear-gradient(135deg,#5865F2,#7c3aed);color:#fff;box-shadow:0 8px 22px rgba(88,101,242,.4);}' +
        '.dcp-ok{background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.14);}' +
        '.dcp-never{background:#07070a;color:#9a9aab;border:1px solid #23242f;font-size:.8rem;font-weight:700;padding:10px 14px;}' +
        '.dcp-btn:focus-visible{outline:2px solid #c4b5fd;outline-offset:2px;}' +
        '@media (prefers-reduced-motion:reduce){.dcp-ov,.dcp-box{transition:none;}}';

    var ov = null, lastFocus = null;

    function build() {
        var T = TXT[lang()];
        ov = document.createElement('div');
        ov.className = 'dcp-ov';
        var box = document.createElement('div');
        box.className = 'dcp-box';
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'dcpTitle');
        box.dir = T.dir;
        var logo = document.createElement('div'); logo.className = 'dcp-logo'; logo.innerHTML = '<i class="fa-brands fa-discord" aria-hidden="true"></i>';
        var h = document.createElement('h2'); h.className = 'dcp-title'; h.id = 'dcpTitle'; h.textContent = T.title;
        var f = document.createElement('p'); f.className = 'dcp-feat'; f.textContent = T.feat;
        var ul = document.createElement('ul'); ul.className = 'dcp-list';
        T.items.forEach(function (it) {
            var li = document.createElement('li');
            var ic = document.createElement('i'); ic.className = 'fa-solid ' + it[0]; ic.setAttribute('aria-hidden', 'true');
            var sp = document.createElement('span'); sp.textContent = it[1];
            li.appendChild(ic); li.appendChild(sp); ul.appendChild(li);
        });
        var btns = document.createElement('div'); btns.className = 'dcp-btns';
        var row = document.createElement('div'); row.className = 'dcp-row';
        var join = document.createElement('a'); join.className = 'dcp-btn dcp-join'; join.href = INVITE; join.target = '_blank'; join.rel = 'noopener noreferrer';
        join.innerHTML = '<i class="fa-brands fa-discord" aria-hidden="true"></i>'; join.appendChild(document.createTextNode(T.join));
        var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'dcp-btn dcp-ok'; ok.textContent = T.ok;
        var nv = document.createElement('button'); nv.type = 'button'; nv.className = 'dcp-btn dcp-never'; nv.textContent = T.never;
        row.appendChild(join); row.appendChild(ok);
        btns.appendChild(row); btns.appendChild(nv);
        box.appendChild(logo); box.appendChild(h); box.appendChild(f); box.appendChild(ul); box.appendChild(btns);
        ov.appendChild(box);

        join.addEventListener('click', function () { set('sessionStorage', SEEN, '1'); close(); });
        ok.addEventListener('click', function () { set('sessionStorage', SEEN, '1'); close(); });
        nv.addEventListener('click', function () { set('localStorage', NEVER, '1'); set('sessionStorage', SEEN, '1'); close(); });
        ov.addEventListener('click', function (e) { if (e.target === ov) { set('sessionStorage', SEEN, '1'); close(); } });
        ov._first = join; ov._last = nv;
    }
    function onKey(e) {
        if (!ov) return;
        if (e.key === 'Escape') { set('sessionStorage', SEEN, '1'); close(); return; }
        if (e.key === 'Tab') {
            var a = document.activeElement;
            if (e.shiftKey && a === ov._first) { e.preventDefault(); ov._last.focus(); }
            else if (!e.shiftKey && a === ov._last) { e.preventDefault(); ov._first.focus(); }
        }
    }
    function open() {
        if (ov || document.querySelector('.dcp-ov')) return;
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
        var el = ov; ov = null;
        el.classList.remove('show');
        document.removeEventListener('keydown', onKey);
        document.documentElement.style.overflow = '';
        setTimeout(function () { el.remove(); }, 260);
        try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    function start() {
        // لو إعلان «دلتا عربي» لسه ظاهر/جاي، نستناه يتقفل الأول وبعدها نظهر الديسكورد
        if (window.__ccraftPopupPending) {
            window.addEventListener('ccraft:popup-done', function () { setTimeout(open, 700); }, { once: true });
        } else setTimeout(open, DELAY);
    }
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
