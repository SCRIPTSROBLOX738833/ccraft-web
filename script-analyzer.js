/* ============================================================
   script-analyzer.js — محرك فحص سكربتات Luau / Roblox (تحليل ساكن)

   ⚠️ مبيشغّلش الكود أبدًا — بيقراه كنص بس (Static Analysis).
   مبيعتمدش على قاعدة بيانات: بيدوّر على "سلوك" مش على "اسم".

   بيعمل إيه:
   1) بيشيل التعليقات بدون ما يبوّظ أرقام الأسطر.
   2) بيفك التخفية الشائعة: \ddd \xHH escapes، string.char، تقسيم النص بـ ..،
      string.reverse، table.concat، gsub، متغيرات ثابتة، base64 / hex.
   3) بيطبّق قواعد سلوكية (ويبهوك، تيليجرام، IP loggers، كوكي روبلوكس،
      تريد أوتوماتيك، require(id)، loops بتحمّل وتشغّل كود… إلخ).
   4) بيربط النتايج ببعض (Correlation): "بيجمع بيانات" + "بيبعتها لبره" = لوجر.
   5) بيرجّع درجة 0-100 + قايمة مؤشرات + أسطر + لينكات.

   مهم: النتيجة "مفيش مؤشرات" مش ضمان — الكود المشفّر بأدوات VM
   (Luraph / IronBrew / MoonSec) ممكن يخبّي أي حاجة، وساعتها بنرجّع "مش قادرين نتأكد".
   ============================================================ */

export const ANALYZER_VERSION = '1.0';

const WEIGHT = { critical: 40, high: 22, medium: 10, low: 4, info: 0 };

export const CATEGORIES = {
  exfil:  'إرسال بيانات لبره',
  steal:  'سرقة معلومات وحسابات',
  trade:  'سرقة أيتمز / تريد',
  remote: 'تحكم عن بعد وتحميل كود',
  obf:    'تشفير وتخفية',
  abuse:  'سلوك مزعج أو خطير',
  link:   'لينكات مشبوهة',
  combo:  'ربط المؤشرات ببعض',
};

const MAX_CHARS = 2000000;
const MAX_VIEWS = 24;

/* ------------------------------------------------------------
   القواعد
   sink   = بيبعت/يخرّج بيانات     | exfil = وجهة خارجية مشبوهة بحد ذاتها
   source = بيجمع معلومات حساسة
   scan:'source' = يتفحص في النص الأصلي (بما فيه التعليقات) مثل توقيعات المشفّرات
   ------------------------------------------------------------ */
const RULES = [
  /* ---------- إرسال بيانات لبره ---------- */
  { id: 'discord-webhook', cat: 'exfil', sev: 'critical', sink: true, exfil: true,
    title: 'ويبهوك ديسكورد',
    desc: 'فيه رابط Webhook بتاع ديسكورد — دي أشهر طريقة بتستخدمها اللوجرز عشان تبعت بياناتك لصاحب السكربت.',
    re: /(?:discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks|hooks\.hyra\.io|lewistehminerz\.github\.io|webhook\.newstargeted\.com|\/api\/(?:v\d+\/)?webhooks\/\d{15,}\/[\w-]{30,})/ },

  { id: 'telegram-bot', cat: 'exfil', sev: 'high', sink: true, exfil: true,
    title: 'بوت تيليجرام',
    desc: 'بيكلّم Telegram Bot API — بيتستخدم كتير لإرسال بيانات مسروقة لصاحب السكربت.',
    re: /api\.telegram\.org\/(?:file\/)?bot/ },

  { id: 'capture-tunnel', cat: 'exfil', sev: 'high', sink: true, exfil: true,
    title: 'خدمة استقبال/تونل طلبات',
    desc: 'بيبعت لخدمة بتستقبل الطلبات (webhook.site / ngrok / pipedream …) — شائعة جدًا في جمع البيانات.',
    re: /\b(?:webhook\.site|requestbin\.\w+|pipedream\.net|ngrok(?:-free)?\.(?:io|app|dev)|trycloudflare\.com|loca\.lt|serveo\.net|beeceptor\.com|requestcatcher\.com|postb\.in|hookbin\.com|interact\.sh|oast\.(?:pro|live|site|online|fun|me)|burpcollaborator\.net)\b/ },

  { id: 'ip-logger', cat: 'exfil', sev: 'critical', sink: true, exfil: true,
    title: 'موقع تتبّع IP (IP Logger)',
    desc: 'فيه لينك لخدمة بتسجّل الـ IP بتاع أي حد يفتحه (Grabify / IPLogger …).',
    re: /\b(?:grabify\.link|iplogger\.(?:org|com|ru|co)|2no\.co|yip\.su|blasze\.(?:com|tk)|leancoding\.co|stopify\.co|ipgrabber\.\w+)\b/ },

  { id: 'get-exfil', cat: 'exfil', sev: 'high', sink: true, exfil: true,
    title: 'بيبعت بيانات اللاعب جوه اللينك',
    desc: 'بيركّب لينك فيه بيانات اللاعب (اسم / UserId / HWID / IP) وبيطلبه — ده تسريب بدون POST.',
    re: /(?:HttpGet(?:Async)?|GetAsync|request)\s*\(\s*[^)\n]{0,160}\.\.\s*[^)\n]{0,80}(?:LocalPlayer|UserId|GetClientId|hwid|\bip\b|ROBLOSECURITY)/ },

  { id: 'http-post', cat: 'exfil', sev: 'medium', sink: true,
    title: 'بيبعت طلب POST',
    desc: 'السكربت بيبعت بيانات لسيرفر برّه (POST). مش دايمًا مشكلة، لكن لازم تعرف هو بيبعت إيه ولمين.',
    re: /(?:\b(?:PostAsync|HttpPostAsync|HttpPost)\s*\(|Method\s*=\s*["']POST["'])/ },

  { id: 'webhook-word', cat: 'exfil', sev: 'medium', w: 6,
    title: 'كلمة webhook في الكود',
    desc: 'فيه متغير أو نص اسمه webhook — ممكن يكون الرابط بيتحمّل من مكان تاني أو متخبّي.',
    re: /\bweb_?hooks?\w*\b/ },

  /* ---------- سرقة معلومات وحسابات ---------- */
  { id: 'roblosecurity', cat: 'steal', sev: 'critical', source: true,
    title: 'كوكي حساب روبلوكس (.ROBLOSECURITY)',
    desc: 'السكربت بيذكر كوكي الحساب — اللي يمسكه يدخل حسابك من غير باسورد. أي سكربت سليم مالوش أي لازمة لده.',
    re: /ROBLOSECURITY|_\|WARNING:-DO-NOT-SHARE-THIS/ },

  { id: 'roblox-account-api', cat: 'steal', sev: 'medium', source: true,
    title: 'بيكلّم API حساسة في روبلوكس',
    desc: 'بيطلب من نقاط حساب/اقتصاد/إعدادات روبلوكس (auth / billing / accountsettings …) — شغل سارقي الحسابات.',
    re: /\b(?:auth|accountsettings|accountinformation|billing|economy|trades|premiumfeatures)\.roblox\.com\b/ },

  { id: 'ip-lookup', cat: 'steal', sev: 'high', source: true,
    title: 'بيجيب الـ IP بتاعك',
    desc: 'بيكلّم خدمة بتكشف الـ IP العام بتاعك (ipify / ip-api / ipinfo …). سكربتات الألعاب السليمة مش محتاجة ده.',
    re: /\b(?:api\.ipify\.org|ipify\.org|ip-api\.com|ipinfo\.io|ifconfig\.me|icanhazip\.com|checkip\.amazonaws\.com|ipapi\.co|ipwho\.is|wtfismyip\.com|ident\.me|api\.myip\.com|myexternalip\.com)\b/ },

  { id: 'hwid', cat: 'steal', sev: 'low', source: true,
    title: 'بيقرأ بصمة جهازك (HWID)',
    desc: 'بيقرأ معرّف الجهاز. أنظمة المفاتيح السليمة بتعمله، لكن اللوجرز كمان بتعمله — الخطر في إنه يتبعت لبره.',
    re: /\b(?:GetClientId|gethwid|get_hwid)\b|RbxAnalyticsService/ },

  { id: 'player-identity', cat: 'steal', sev: 'low', source: true,
    title: 'بيقرأ بيانات حسابك',
    desc: 'بيقرأ اسمك / UserId / عمر الحساب / نوع العضوية.',
    re: /\bLocalPlayer\s*\.\s*(?:Name|UserId|DisplayName|AccountAge|MembershipType)\b/ },

  { id: 'executor-info', cat: 'steal', sev: 'low', source: true,
    title: 'بيعرف الإكسكيوتر بتاعك',
    desc: 'بيقرأ اسم البرنامج اللي بتشغّل بيه السكربتات.',
    re: /\b(?:identifyexecutor|getexecutorname|get_executor_name)\b/ },

  { id: 'file-read', cat: 'steal', sev: 'low', source: true,
    title: 'بيقرأ ملفات من فولدر الإكسكيوتر',
    desc: 'بيقرأ/بيعدّد ملفات في مساحة الإكسكيوتر (ممكن تكون إعدادات أو مفاتيح سكربتات تانية).',
    re: /\b(?:readfile|listfiles|loadfile|isfile)\s*\(/ },

  { id: 'fake-login-ui', cat: 'steal', sev: 'high',
    title: 'نافذة بتطلب بيانات حساسة',
    desc: 'بيعمل TextBox وفي نفس الوقت بيذكر باسورد / كوكي / كود تحقق — شكل واجهة تصيّد (Phishing).',
    all: [/Instance\s*\.\s*new\s*\(\s*["']TextBox["']/, /(?:password|passcode|cookie|2fa|verification\s*code|كلمة\s*(?:ال)?مرور|باسورد|الكوكي)/] },

  { id: 'free-robux-lure', cat: 'steal', sev: 'medium',
    title: 'طُعم "روبوكس مجاني"',
    desc: 'نصوص زي "Free Robux" / "Robux Generator" — الطُعم الكلاسيكي للنصب وسرقة الحسابات.',
    re: /(?:free\s*robux|robux\s*generator|روبوكس\s*مجان|get\s*\d+\s*robux)/ },

  /* ---------- سرقة أيتمز / تريد ---------- */
  { id: 'trade-automation', cat: 'trade', sev: 'high', w: 18,
    title: 'تريد أوتوماتيك',
    desc: 'بيتعامل مع ريموتات التريد (FireServer / InvokeServer) — طريقة سرقة الأيتمز المعروفة في MM2 وAdopt Me وغيرهم.',
    needs: [/Trade/i, /FireServer|InvokeServer/i],
    re: /\bTrade\w*[\s\S]{0,200}?\b(?:FireServer|InvokeServer)\b|\b(?:FireServer|InvokeServer)\b[\s\S]{0,200}?\bTrade\w*/ },

  { id: 'auto-accept', cat: 'trade', sev: 'medium',
    title: 'قبول تريد تلقائي',
    desc: 'بيقبل/بيأكّد التريد من غير ما انت تدوس.',
    re: /\b(?:AcceptTrade|AcceptRequest|ConfirmTrade|AutoAccept)\b/ },

  { id: 'trade-target', cat: 'trade', sev: 'medium',
    title: 'حساب مستلم متثبّت في الكود',
    desc: 'فيه اسم مستخدم متكتوب جوه الكود كـ "target/receiver/main" — بيستلم الأيتمز في حالات السرقة.',
    re: /\b(?:target|receiver|recipient|sendto|giveto|victim|main_?account|alt_?account)\w*\s*=\s*["'][A-Za-z0-9_]{3,20}["']/ },

  { id: 'purchase-prompt', cat: 'abuse', sev: 'high',
    title: 'بيفتح نافذة شراء بروبوكس',
    desc: 'بيطلّع Prompt شراء (Gamepass / Product / Robux) — سكربت مجاني مالوش حق يطلب منك تدفع.',
    re: /\b(?:PromptPurchase|PromptGamePassPurchase|PromptProductPurchase|PromptRobuxPurchase|PromptBundlePurchase|PromptPremiumPurchase)\b/ },

  /* ---------- تحكم عن بعد وتحميل كود ---------- */
  { id: 'loadstring-remote', cat: 'remote', sev: 'low',
    title: 'بيحمّل كود من النت ويشغّله',
    desc: 'الكود الحقيقي مش جوه الملف — هو على اللينك، وصاحبه يقدر يغيّره في أي وقت. لازم تفحص اللينك نفسه.',
    re: /\bloadstring\s*\(\s*(?:game\s*[:.]\s*)?(?:HttpGet(?:Async)?|GetAsync)\b/ },

  { id: 'loadstring-dynamic', cat: 'remote', sev: 'medium', w: 8,
    title: 'بيشغّل كود جاي من متغير',
    desc: 'loadstring على قيمة متحسبة وقت التشغيل — أسلوب بيستخدمه الكود المتخبّي عشان يخفي اللي هيشغّله.',
    re: /\bloadstring\s*\(\s*(?!game\s*:|["'\u0001])/ },

  { id: 'require-asset', cat: 'remote', sev: 'high',
    title: 'require برقم أصل (Backdoor)',
    desc: 'require(رقم) بيحمّل موديول من روبلوكس بدون ما تشوفه — الطريقة الكلاسيكية للـ Backdoors.',
    re: /\brequire\s*\(\s*\d{6,}\s*\)/ },

  { id: 'load-asset', cat: 'remote', sev: 'low',
    title: 'بيحمّل أصول من روبلوكس',
    desc: 'LoadAsset / GetObjects — عادي في سكربتات كتير، لكن الأصل ممكن يحتوي سكربتات تانية.',
    re: /\b(?:LoadAsset|LoadAssetVersion|GetObjects)\s*\(/ },

  { id: 'c2-loop', cat: 'remote', sev: 'high',
    title: 'لوب بيسحب أوامر ويشغّلها',
    desc: 'حلقة تكرار بتجيب كود/أوامر من النت وتشغّلها كل شوية — شكل تحكّم عن بعد (C2).',
    needs: [/loadstring/i, /HttpGet|GetAsync|request/i, /while|repeat/i],
    re: /\b(?:while|repeat)\b[^\n]{0,60}[\s\S]{0,400}?\b(?:HttpGet(?:Async)?|GetAsync|request)\b[\s\S]{0,400}?\bloadstring\b/ },

  { id: 'queue-teleport', cat: 'remote', sev: 'low', w: 6,
    title: 'بيفضل شغّال بعد التنقل بين الأماكن',
    desc: 'queue_on_teleport — بيعيد تشغيل نفسه في كل سيرفر جديد (استمرارية).',
    re: /\b(?:queue_on_teleport|queueonteleport)\b/ },

  /* ---------- سلوك مزعج / خطير ---------- */
  { id: 'file-delete', cat: 'abuse', sev: 'medium',
    title: 'بيمسح ملفات',
    desc: 'delfile / delfolder — مسح ملفات من مساحة الإكسكيوتر.',
    re: /\b(?:delfile|delfolder|deletefile)\s*\(/ },

  { id: 'open-browser', cat: 'abuse', sev: 'medium',
    title: 'بيفتح موقع برّه اللعبة',
    desc: 'بيفتح لينك في المتصفح بتاعك — بيستخدم للتصيّد والإعلانات.',
    re: /\b(?:OpenBrowserWindow|openurl|open_url)\b/ },

  { id: 'clipboard', cat: 'abuse', sev: 'low',
    title: 'بيكتب في الكليب بورد',
    desc: 'setclipboard — بيحط نص في الحافظة بتاعتك (غالبًا لينك سيرفر، بس ممكن يتساء استخدامه).',
    re: /\b(?:setclipboard|toclipboard|set_clipboard|setrbxclipboard)\s*\(/ },

  { id: 'game-shutdown', cat: 'abuse', sev: 'medium',
    title: 'بيقفل اللعبة',
    desc: 'game:Shutdown() — بيقفل اللعبة عليك.',
    re: /\bgame\s*:\s*Shutdown\s*\(/ },

  { id: 'freeze-loop', cat: 'abuse', sev: 'medium',
    title: 'لوب فاضي بيجمّد الجهاز',
    desc: 'while true do end بدون wait — بيعلّق اللعبة/الجهاز.',
    re: /\bwhile\s+(?:true|1)\s+do\s*end\b/ },

  { id: 'chat-spam-link', cat: 'abuse', sev: 'medium', w: 8,
    title: 'بيبعت لينكات في الشات',
    desc: 'بيبعت رسايل فيها لينكات في الشات — أسلوب نشر/تصيّد.',
    needs: [/SayMessageRequest|SendAsync/i],
    re: /\b(?:SayMessageRequest|SendAsync)\b[\s\S]{0,200}?(?:discord\.gg\/|https?:\/\/)/ },

  { id: 'teleport-external', cat: 'abuse', sev: 'low',
    title: 'بينقلك لمكان تاني',
    desc: 'TeleportService:Teleport لرقم مكان معيّن — اتأكد إنه مكان تعرفه.',
    re: /TeleportService\s*[:.]\s*Teleport\w*\s*\(\s*\d{6,}/ },

  /* ---------- تشفير وتخفية ---------- */
  { id: 'bytecode', cat: 'obf', sev: 'high', opaque: true,
    title: 'Lua Bytecode',
    desc: 'كود مترجم (Bytecode) — مستحيل نقراه أو نتأكد من محتواه.',
    re: /\\27Lua|\\x1[bB]Lua|\\027Lua|\x1bLua/ },

  { id: 'obfuscator-sig', cat: 'obf', sev: 'medium', opaque: true, scan: 'source',
    title: 'متشفّر بأداة تشفير',
    desc: 'فيه توقيع أداة تشفير (Luraph / IronBrew / MoonSec …). شائع حتى في سكربتات سليمة، لكنه بيخبّي الكود الحقيقي فمش ممكن نتأكد من محتواه.',
    re: /(?:Luraph(?:\s+Obfuscator)?|Iron\s*Brew|Moon\s*Sec|PSU\s+Obfuscator|Prometheus\s+Obfuscator|Synapse\s*Xen|WeAreDevs|Aztup|Boronide|Obfuscated\s+(?:by|with)|This\s+file\s+was\s+protected|VMProtect)/ },

  { id: 'string-bracket-api', cat: 'obf', sev: 'medium',
    title: 'بينادي دوال حساسة بالنص',
    desc: 'game["HttpGet"] بدل game:HttpGet — حيلة بسيطة لتخطّي أي فحص نصي.',
    re: /game\s*\[\s*["'](?:HttpGet|HttpGetAsync|GetService|HttpPost)["']\s*\]/ },

  { id: 'hook-meta', cat: 'obf', sev: 'low',
    title: 'Hook على دوال اللعبة',
    desc: 'hookfunction / hookmetamethod / newcclosure — شائع في سكربتات الغش السليمة وفي اللوجرز اللي بتخفي نفسها.',
    re: /\b(?:hookmetamethod|hookfunction|newcclosure|__namecall)\b/ },

  { id: 'dyn-env', cat: 'obf', sev: 'low',
    title: 'وصول ديناميكي للدوال',
    desc: 'getfenv()[...] / _G[...] — بيتستخدم في الكود المشفّر عشان يوصل لدوال بأسماء متولّدة.',
    re: /\b(?:getfenv\s*\(\s*\d*\s*\)|getgenv\s*\(\s*\)|_ENV|_G)\s*\[\s*(?!["'])/ },
];

/* ------------------------------------------------------------
   أدوات مساعدة
   ------------------------------------------------------------ */
const L1 = '\u0001';
const L2 = '\u0002';
const LIT = '\\u0001([^\\u0001\\u0002]*)\\u0002';
const LIT_NC = '\\u0001[^\\u0001\\u0002]*\\u0002'; // نفس الشكل بدون capture group

export function maskSecrets(s) {
  return String(s || '')
    .replace(/(webhooks\/\d{5,})\/([\w-]{4})[\w-]{8,}/gi, '$1/$2••••••')
    .replace(/(bot\d{5,}):([\w-]{4})[\w-]{10,}/gi, '$1:$2••••••')
    .replace(/(_\|WARNING:-DO-NOT-SHARE-THIS)[^\s"'\u0001\u0002]{10,}/gi, '$1••••••');
}

function longBracketAt(s, i) {
  if (s[i] !== '[') return null;
  let j = i + 1, lvl = 0;
  while (s[j] === '=') { lvl++; j++; }
  if (s[j] !== '[') return null;
  return { level: lvl, afterOpen: j + 1 };
}
function findLongClose(s, from, lvl) {
  const close = ']' + '='.repeat(lvl) + ']';
  const k = s.indexOf(close, from);
  return k === -1 ? { end: s.length, contentEnd: s.length } : { end: k + close.length, contentEnd: k };
}

/* lexer مبسّط: بيشيل التعليقات (ويحافظ على الأسطر) وبيجمع النصوص */
function lex(src) {
  const n = src.length;
  const out = src.split('');
  const strings = [];
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0;
  while (i < n) {
    const c = src[i];
    if (c === '-' && src[i + 1] === '-') {
      const lb = longBracketAt(src, i + 2);
      if (lb) {
        const { end } = findLongClose(src, lb.afterOpen, lb.level);
        blank(i, end); i = end; continue;
      }
      let j = i;
      while (j < n && src[j] !== '\n') j++;
      blank(i, j); i = j; continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') { j += (src[j] === '\\') ? 2 : 1; }
      const closed = src[j] === c;
      const end = closed ? j + 1 : Math.min(j, n);
      strings.push({ start: i, end, raw: src.slice(i + 1, Math.min(j, n)), long: false });
      i = end; continue;
    }
    if (c === '[') {
      const lb = longBracketAt(src, i);
      if (lb) {
        const { end, contentEnd } = findLongClose(src, lb.afterOpen, lb.level);
        strings.push({ start: i, end, raw: src.slice(lb.afterOpen, contentEnd), long: true });
        i = end; continue;
      }
    }
    i++;
  }
  return { clean: out.join(''), strings };
}

function decodeEscapes(s) {
  return s.replace(/\\(?:(\d{1,3})|x([0-9a-fA-F]{2})|u\{([0-9a-fA-F]+)\}|(z\s*)|([\s\S]))/g,
    (m, d, x, u, z, ch) => {
      if (d !== undefined) return String.fromCharCode(Math.min(255, parseInt(d, 10)));
      if (x !== undefined) return String.fromCharCode(parseInt(x, 16));
      if (u !== undefined) { try { return String.fromCodePoint(parseInt(u, 16)); } catch (e) { return ''; } }
      if (z !== undefined) return '';
      const map = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v' };
      return Object.prototype.hasOwnProperty.call(map, ch) ? map[ch] : ch;
    });
}

const stripMarks = (v) => String(v).replace(/[\u0001\u0002]/g, '');

function foldConcat(t) {
  const re = new RegExp(LIT + '\\s*\\.\\.\\s*' + LIT, 'g');
  for (let g = 0; g < 60; g++) {
    const prev = t;
    t = t.replace(re, (m, a, b) => L1 + a + b + L2);
    if (t === prev) break;
  }
  return t;
}

function propagateConsts(t) {
  const counts = new Map();
  for (const m of t.matchAll(/\b([A-Za-z_]\w*)\s*=(?!=)/g)) counts.set(m[1], (counts.get(m[1]) || 0) + 1);
  const assigns = [];
  const reA = new RegExp('(?:^|[\\s;])(?:local\\s+)?\\b([A-Za-z_]\\w*)\\s*=(?!=)\\s*' + LIT + '(?!\\s*\\.\\.)', 'g');
  for (const m of t.matchAll(reA)) {
    if (counts.get(m[1]) === 1 && assigns.length < 300) assigns.push([m[1], m[2]]);
  }
  for (const [name, val] of assigns) {
    const lit = L1 + val + L2;
    const reAfter = new RegExp('(\\.\\.\\s*)\\b' + name + '\\b(?!\\s*(?:=(?!=)|[(\\[:]|\\.(?!\\.)))', 'g');
    const reBefore = new RegExp('(^|[^.:\\w])' + name + '(?=\\s*\\.\\.)', 'g');
    t = t.replace(reAfter, (m, p) => p + lit).replace(reBefore, (m, p) => p + lit);
  }
  return t;
}

/* بيبني نسخة "مفكوكة" من الكود: النصوص متفكّكة escapes ومتجمّعة */
function buildFolded(lexed) {
  const { clean, strings } = lexed;
  let t = '', pos = 0;
  for (const s of strings) {
    t += clean.slice(pos, s.start);
    const val = s.long ? s.raw : decodeEscapes(s.raw);
    t += L1 + stripMarks(val) + L2;
    pos = s.end;
  }
  t += clean.slice(pos);

  const charRe = /\b(?:string\s*\.\s*char|utf8\s*\.\s*char)\s*\(\s*((?:0[xX][0-9a-fA-F]+|\d+)(?:\s*,\s*(?:0[xX][0-9a-fA-F]+|\d+))*)\s*\)/g;
  const revFn = new RegExp('\\bstring\\s*\\.\\s*reverse\\s*\\(\\s*' + LIT + '\\s*\\)', 'g');
  const revMt = new RegExp('\\(\\s*' + LIT + '\\s*\\)\\s*:\\s*reverse\\s*\\(\\s*\\)', 'g');
  const gsubMt = new RegExp('\\(?\\s*' + LIT + '\\s*\\)?\\s*:\\s*gsub\\s*\\(\\s*' + LIT + '\\s*,\\s*' + LIT + '\\s*\\)', 'g');
  const gsubFn = new RegExp('\\bstring\\s*\\.\\s*gsub\\s*\\(\\s*' + LIT + '\\s*,\\s*' + LIT + '\\s*,\\s*' + LIT + '\\s*\\)', 'g');
  const tconcat = new RegExp('table\\s*\\.\\s*concat\\s*\\(\\s*\\{((?:\\s*' + LIT_NC + '\\s*[,;]?)+)\\s*\\}\\s*(?:,\\s*' + LIT + '\\s*)?\\)', 'g');
  const innerLit = new RegExp(LIT, 'g');

  for (let it = 0; it < 4; it++) {
    const before = t;
    t = t.replace(charRe, (m, list) =>
      L1 + stripMarks(list.split(',').map(x => String.fromCodePoint(Math.min(0x10FFFF, Math.max(0, Number(x.trim()) || 0)))).join('')) + L2);
    t = t.replace(revFn, (m, v) => L1 + [...v].reverse().join('') + L2);
    t = t.replace(revMt, (m, v) => L1 + [...v].reverse().join('') + L2);
    t = t.replace(gsubMt, (m, s, p, r) => (p ? L1 + s.split(p).join(r) + L2 : m));
    t = t.replace(gsubFn, (m, s, p, r) => (p ? L1 + s.split(p).join(r) + L2 : m));
    t = t.replace(tconcat, (m, list, sep) => {
      const parts = [...list.matchAll(innerLit)].map(x => x[1]);
      return L1 + parts.join(sep || '') + L2;
    });
    t = foldConcat(t);
    t = propagateConsts(t);
    t = foldConcat(t);
    if (t === before) break;
  }
  return t.replace(/[\u0001\u0002]/g, '"');
}

/* base64 / hex */
const B64MAP = (() => {
  const m = new Int16Array(128).fill(-1);
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (let i = 0; i < a.length; i++) m[a.charCodeAt(i)] = i;
  m[45] = 62; m[95] = 63; // - _
  return m;
})();

function b64decode(str) {
  const s = str.replace(/\s+/g, '').replace(/=+$/, '');
  if (s.length < 8 || s.length % 4 === 1) return null;
  let out = '', bits = 0, acc = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const v = c < 128 ? B64MAP[c] : -1;
    if (v < 0) return null;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out += String.fromCharCode((acc >> bits) & 255); acc &= (1 << bits) - 1; }
  }
  return out;
}
function hexdecode(s) {
  let out = '';
  for (let i = 0; i < s.length; i += 2) out += String.fromCharCode(parseInt(s.substr(i, 2), 16));
  return out;
}
function printableRatio(s) {
  let ok = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if ((c >= 32 && c < 127) || c === 9 || c === 10 || c === 13) ok++;
  }
  return ok / (s.length || 1);
}
function tryDecodePayload(v) {
  if (v.length < 24 || v.length > 1500000) return null;
  let dec = null;
  if (/^(?:[0-9a-fA-F]{2})+$/.test(v) && v.length >= 32) dec = hexdecode(v);
  else if (/^[A-Za-z0-9+\/_\-=\s]+$/.test(v)) dec = b64decode(v);
  if (dec && dec.length >= 12 && printableRatio(dec) >= 0.92) return dec;
  return null;
}
function entropy(s) {
  const str = s.slice(0, 4000);
  const f = new Map();
  for (const ch of str) f.set(ch, (f.get(ch) || 0) + 1);
  let e = 0;
  for (const n of f.values()) { const p = n / str.length; e -= p * Math.log2(p); }
  return e;
}

function deriveViews(lexed, depth, views, label) {
  if (views.length >= MAX_VIEWS) return;
  views.push({ label, text: buildFolded(lexed), hiddenView: true });
  if (depth >= 2) return;
  for (const s of lexed.strings) {
    if (views.length >= MAX_VIEWS) break;
    const v = s.long ? s.raw : decodeEscapes(s.raw);
    const dec = tryDecodePayload(v);
    if (dec) {
      const lx = lex(dec);
      views.push({ label: 'payload', text: lx.clean, hiddenView: true });
      deriveViews(lx, depth + 1, views, 'payload-folded');
    }
  }
}

function buildLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return starts;
}
function lineOf(starts, idx) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= idx) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

function makeSnippet(t, idx, len) {
  const a = t.lastIndexOf('\n', idx - 1) + 1;
  let b = t.indexOf('\n', idx + len);
  if (b === -1) b = t.length;
  let line = t.slice(a, b);
  const rel = idx - a;
  if (line.length > 180) {
    const s = Math.max(0, rel - 60);
    line = (s > 0 ? '…' : '') + line.slice(s, s + 180) + '…';
  }
  return maskSecrets(line.replace(/[\u0001\u0002]/g, '"').replace(/[\u0000-\u0008\u000b-\u001f]/g, '·').trim());
}

function findAll(re, text, max) {
  const flags = re.flags.includes('g') ? re.flags : re.flags + 'g';
  const rx = new RegExp(re.source, flags.includes('i') ? flags : flags + 'i');
  const res = [];
  let m;
  while ((m = rx.exec(text)) !== null) {
    res.push({ index: m.index, len: m[0].length });
    if (m[0].length === 0) rx.lastIndex++;
    if (res.length >= max) break;
  }
  return res;
}

/* ------------------------------------------------------------
   تحليل اللينكات
   ------------------------------------------------------------ */
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'is.gd', 'cutt.ly', 'rb.gy', 'shorturl.at', 'ow.ly', 'rebrand.ly', 'tiny.cc', 'v.gd', 'bit.do', 'buff.ly', 'goo.gl', 't.ly', 's.id']);
const BAD_TLDS = new Set(['tk', 'ml', 'ga', 'cf', 'gq', 'top', 'click', 'work', 'loan', 'zip', 'mov', 'cam', 'icu', 'monster', 'rest', 'buzz']);
const FREE_HOSTS = ['.vercel.app', '.netlify.app', '.workers.dev', '.herokuapp.com', '.glitch.me', '.repl.co', '.replit.app', '.replit.dev', '.onrender.com', '.pages.dev', '.web.app', '.firebaseapp.com', '.railway.app', '.fly.dev'];
const PASTE_HOSTS = new Set(['pastebin.com', 'hastebin.com', 'paste.ee', 'pastefy.app', 'rentry.co', 'rentry.org', 'ghostbin.com', 'controlc.com', 'pastie.io', 'justpaste.it', 'paste.gg', 'pastes.io']);

const URL_TAGS = {
  'ip-url':     { cat: 'link', sev: 'high',   title: 'لينك بعنوان IP مباشر', desc: 'بيكلّم سيرفر بعنوان IP خام بدل دومين — سلوك غير طبيعي ومرتبط بسيرفرات التحكم والتجميع.' },
  'shortener':  { cat: 'link', sev: 'medium', title: 'لينك مختصر', desc: 'اللينك المختصر بيخبّي الوجهة الحقيقية — اتأكد منها قبل ما تشغّل.' },
  'bad-tld':    { cat: 'link', sev: 'medium', w: 8, title: 'دومين بامتداد مشبوه', desc: 'امتدادات مجانية/رخيصة (.tk .ml .ga .cf …) كتير بتتستخدم في الاحتيال والبرمجيات الضارة.' },
  'discord-cdn':{ cat: 'link', sev: 'medium', w: 8, title: 'تحميل من مرفقات ديسكورد', desc: 'ملفات بتتحمّل من cdn.discordapp.com — طريقة شائعة لتوزيع ملفات ضارة.' },
  'free-host':  { cat: 'link', sev: 'low',    title: 'استضافة مجانية', desc: 'بيكلّم سيرفر على استضافة مجانية (vercel / workers / glitch …) — مش دليل لوحده، لكن بيتستخدم كتير لاستقبال البيانات.' },
  'paste-host': { cat: 'link', sev: 'low',    title: 'محتوى على موقع Paste', desc: 'المحتوى على موقع لصق نصوص — صاحبه يقدر يغيّره بعد ما تفحصه.' },
};

function classifyUrl(url) {
  const m = /^https?:\/\/(?:[^@\/]*@)?([^\/:?#]+)/i.exec(url);
  if (!m) return [];
  const host = m[1].toLowerCase();
  const tags = [];
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) && !/^(?:127\.|0\.0\.0\.0)/.test(host)) tags.push('ip-url');
  if (SHORTENERS.has(host)) tags.push('shortener');
  const tld = host.split('.').pop();
  if (BAD_TLDS.has(tld)) tags.push('bad-tld');
  if (/^(?:cdn|media)\.discordapp\.(?:com|net)$/.test(host) && /\/attachments\//i.test(url)) tags.push('discord-cdn');
  if (FREE_HOSTS.some(s => host.endsWith(s))) tags.push('free-host');
  if (PASTE_HOSTS.has(host)) tags.push('paste-host');
  return tags;
}

/* ------------------------------------------------------------
   التحليل الرئيسي
   ------------------------------------------------------------ */
export function analyzeScript(source) {
  let text = String(source == null ? '' : source);
  let truncated = false;
  if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); truncated = true; }

  const lineStarts = buildLineStarts(text);
  const stats = { chars: text.length, lines: lineStarts.length, truncated };

  const found = new Map(); // id -> finding
  const opaqueReasons = [];
  const urlMap = new Map();

  const add = (f) => {
    const old = found.get(f.id);
    if (old && (!old.hidden || f.hidden)) return;       // الأصلي أهم من المتخبّي
    found.set(f.id, f);
  };
  const fromRule = (r, extra) => ({
    id: r.id, cat: r.cat, sev: r.sev, weight: r.w != null ? r.w : WEIGHT[r.sev],
    title: r.title, desc: r.desc, sink: !!r.sink, source: !!r.source, exfil: !!r.exfil,
    line: null, snippet: '', hidden: false, ...extra,
  });

  /* ---- ملف ثنائي / Bytecode ---- */
  const head = text.slice(0, 4000);
  const nonPrint = head.length ? (head.length - Math.round(printableRatio(head) * head.length)) / head.length : 0;
  const looksBinary = text.indexOf('\u0000') !== -1 || text.startsWith('\u001bLua') || nonPrint > 0.35;
  if (looksBinary) {
    const r = RULES.find(x => x.id === 'bytecode');
    add(fromRule(r, { snippet: 'ملف ثنائي / غير نصي' }));
    opaqueReasons.push('ملف ثنائي (Bytecode) — مش ممكن نقراه');
    return finalize(found, urlMap, stats, opaqueReasons, { binary: true });
  }

  /* ---- lexer + نسخ مفكوكة ---- */
  const lexed = lex(text);
  const views = [{ label: 'raw', text: lexed.clean, hiddenView: false }];
  try { deriveViews(lexed, 0, views, 'folded'); } catch (e) { /* التفكيك مساعد بس */ }

  /* ---- القواعد ---- */
  for (const view of views) {
    for (const r of RULES) {
      try {
        const target = (r.scan === 'source' && !view.hiddenView) ? text : view.text;
        if (r.scan === 'source' && view.hiddenView) continue;
        if (r.needs && !r.needs.every(rx => rx.test(target))) continue; // فحص رخيص قبل الـ regex التقيل

        let hits = null;
        if (r.all) {
          const ok = r.all.every(rx => new RegExp(rx.source, rx.flags.replace('g', '') + (rx.flags.includes('i') ? '' : 'i')).test(target));
          if (ok) hits = findAll(r.all[0], target, 1);
        } else {
          hits = findAll(r.re, target, 3);
        }
        if (!hits || !hits.length) continue;

        const h = hits[0];
        add(fromRule(r, {
          hidden: view.hiddenView,
          line: view.hiddenView ? null : lineOf(lineStarts, h.index),
          snippet: makeSnippet(target, h.index, h.len),
          count: hits.length,
        }));
        if (r.opaque) opaqueReasons.push(r.title);
      } catch (e) { /* قاعدة واحدة متكسرش الباقي */ }
    }

    /* ---- اللينكات ---- */
    const urlRe = /https?:\/\/[^\s"'`)\]<>\u0001\u0002\\,;]+/gi;
    let m, guard = 0;
    while ((m = urlRe.exec(view.text)) !== null && guard++ < 400) {
      const url = m[0].replace(/[.,]+$/, '');
      const hostPart = /^https?:\/\/(?:[^@\/]*@)?([^\/:?#]+)/i.exec(url);
      if (!hostPart || !hostPart[1].includes('.')) continue;   // لينك ناقص (جزء من نص متقسّم)
      const key = url.toLowerCase();
      const tags = classifyUrl(url);
      const prev = urlMap.get(key);
      if (!prev) urlMap.set(key, { url: maskSecrets(url).slice(0, 140), tags, hidden: view.hiddenView, idx: m.index, raw: !view.hiddenView });
      else if (!view.hiddenView) { prev.hidden = false; }
    }
  }

  for (const u of urlMap.values()) {
    for (const tag of u.tags) {
      const def = URL_TAGS[tag];
      add({
        id: 'url-' + tag, cat: def.cat, sev: def.sev, weight: def.w != null ? def.w : WEIGHT[def.sev],
        title: def.title, desc: def.desc, sink: false, source: false, exfil: false,
        line: null, snippet: u.url, hidden: u.hidden,
      });
    }
  }

  /* ---- مؤشرات التشفير (Heuristics) ---- */
  let escapes = 0;
  const esc = /\\(?:\d{1,3}|x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\})/g;
  for (const s of lexed.strings) if (!s.long) escapes += (s.raw.match(esc) || []).length;
  if (escapes >= 40) {
    add({ id: 'obf-escapes', cat: 'obf', sev: 'medium', weight: WEIGHT.medium, title: 'نصوص مكتوبة بأرقام (escapes)',
      desc: `لقينا ${escapes} حرف مكتوب بصيغة \\ddd / \\xHH — أسلوب لإخفاء النصوص عن العين.`, sink: false, source: false, exfil: false, line: null, snippet: '', hidden: false });
    if (escapes >= 150) opaqueReasons.push('نصوص مشفّرة بأرقام');
  }

  const mangled = (lexed.clean.match(/\b(?:_0x[0-9a-fA-F]{3,}|[Il]{7,}|[Il1]{8,}|[O0o]{8,}|l__\d+|v\d{4,})\b/g) || []).length;
  if (mangled >= 15) {
    add({ id: 'obf-idents', cat: 'obf', sev: 'medium', weight: WEIGHT.medium, title: 'أسماء متغيرات مبهمة',
      desc: `لقينا ${mangled} اسم متغير مولّد آليًا (زي IIIlllI أو _0x1a2b) — علامة تشفير.`, sink: false, source: false, exfil: false, line: null, snippet: '', hidden: false });
    if (mangled >= 40) opaqueReasons.push('أسماء متغيرات مولّدة');
  }

  const maxLine = text.split('\n').reduce((a, l) => Math.max(a, l.length), 0);
  if (maxLine > 8000 || (stats.lines <= 5 && text.length > 15000)) {
    add({ id: 'obf-longline', cat: 'obf', sev: 'medium', weight: 8, title: 'كود مضغوط على سطر واحد',
      desc: 'الكود كله تقريبًا في سطر واحد طويل جدًا — أسلوب المشفّرات والـ minifiers.', sink: false, source: false, exfil: false, line: null, snippet: '', hidden: false });
    opaqueReasons.push('كود مضغوط جدًا');
  }

  if (/(?:\b\d{1,3}\s*,\s*){120,}/.test(lexed.clean)) {
    add({ id: 'obf-numblob', cat: 'obf', sev: 'medium', weight: WEIGHT.medium, title: 'جدول أرقام ضخم',
      desc: 'جدول فيه مئات الأرقام — غالبًا بيانات VM أو Bytecode مشفّر بيتفك وقت التشغيل.', sink: false, source: false, exfil: false, line: null, snippet: '', hidden: false });
    opaqueReasons.push('جدول أرقام ضخم (VM)');
  }

  let blobs = 0;
  for (const s of lexed.strings) {
    const v = s.long ? s.raw : decodeEscapes(s.raw);
    if (v.length >= 160 && !tryDecodePayload(v) && entropy(v) > 4.8) blobs++;
  }
  if (blobs > 0) {
    add({ id: 'obf-entropy', cat: 'obf', sev: 'medium', weight: WEIGHT.medium, title: 'نص مشفّر / مضغوط طويل',
      desc: `لقينا ${blobs} نص طويل عشوائي الشكل (مشفّر أو مضغوط) ومش قادرين نفكّه.`, sink: false, source: false, exfil: false, line: null, snippet: '', hidden: false });
    opaqueReasons.push('نص مشفّر لا يمكن فكّه');
  }

  /* ---- هل هو Loader بسيط؟ ---- */
  const codeLines = lexed.clean.split('\n').map(l => l.trim()).filter(Boolean);
  const isLoader = codeLines.length > 0 && codeLines.length <= 6 &&
    /loadstring\s*\(\s*game\s*:\s*HttpGet/i.test(lexed.clean);
  if (isLoader) opaqueReasons.push('loader: الكود الفعلي على اللينك مش في الملف');

  stats.escapes = escapes;
  stats.urls = urlMap.size;
  return finalize(found, urlMap, stats, opaqueReasons, { isLoader });
}

/* ------------------------------------------------------------
   الربط + الدرجة + الحكم
   ------------------------------------------------------------ */
function finalize(found, urlMap, stats, opaqueReasons, meta) {
  const list = [...found.values()];
  const byId = (id) => found.has(id);
  const exfilSinks = list.filter(f => f.sink && f.exfil);
  const anySinks = list.filter(f => f.sink);
  const sources = list.filter(f => f.source);

  const addCombo = (id, sev, weight, title, desc) => {
    if (found.has(id)) return;
    const f = { id, cat: 'combo', sev, weight, title, desc, sink: false, source: false, exfil: false, line: null, snippet: '', hidden: false, combo: true };
    found.set(id, f); list.push(f);
  };

  let verdictKind = null;

  if (exfilSinks.length && sources.length) {
    addCombo('combo-logger', 'critical', 40, 'لوجر: بيجمع بياناتك وبيبعتها لبره',
      `بيجمع (${sources.map(s => s.title).join('، ')}) وبيبعت لـ (${exfilSinks.map(s => s.title).join('، ')}). الخليط ده هو تعريف اللوجر.`);
    verdictKind = 'logger';
  }
  if (byId('roblosecurity') && anySinks.length) {
    addCombo('combo-cookie', 'critical', 40, 'سارق كوكي / حساب',
      'بيذكر كوكي الحساب وفي نفس الوقت عنده وسيلة إرسال لبره — شكل سرقة حساب كاملة.');
    verdictKind = 'cookie';
  }
  if ((byId('trade-automation') || byId('auto-accept')) && (byId('trade-target') || exfilSinks.length)) {
    addCombo('combo-trade', 'critical', 30, 'سارق أيتمز (تريد أوتوماتيك لحساب معيّن)',
      'بيتعامل مع التريد تلقائيًا ومعاه حساب مستلم/جهة إرسال — نمط سرقة الأيتمز المعروف في ألعاب زي MM2.');
    verdictKind = verdictKind || 'trade';
  }
  const hiddenBad = list.filter(f => f.hidden && (f.sev === 'critical' || f.sev === 'high') && !f.combo);
  if (hiddenBad.length) {
    addCombo('combo-evasion', 'high', 15, 'بيخبّي الأوامر المشبوهة عن العين',
      `لقينا (${hiddenBad.map(f => f.title).join('، ')}) متخبّية بالتشفير أو بتقسيم النص — السكربت السليم مالوش سبب يخبّي حاجة زي دي.`);
    verdictKind = verdictKind || 'evasion';
  }

  const sevRank = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };
  list.sort((a, b) => (sevRank[b.sev] - sevRank[a.sev]) || (b.weight - a.weight));

  const score = Math.min(100, list.reduce((s, f) => s + f.weight, 0));
  const hasCritical = list.some(f => f.sev === 'critical');

  let level;
  const hasHigh = list.some(f => f.sev === 'high');
  if (hasCritical || score >= 60) level = 'danger';
  else if (hasHigh || score >= 30) level = 'suspicious';
  else if (score >= 12) level = 'low';
  else level = 'clean';

  const opaque = opaqueReasons.length > 0;
  if (opaque && (level === 'clean' || level === 'low')) level = 'opaque';

  const VERDICTS = {
    danger: {
      title: verdictKind === 'logger' ? 'خطير — ده لوجر'
        : verdictKind === 'cookie' ? 'خطير — سارق حسابات'
        : verdictKind === 'trade' ? 'خطير — سارق أيتمز'
        : 'خطير — فيه مؤشرات قوية',
      text: 'متشغّلوش. فيه سلوك بيطابق السكربتات اللي بتسرق بيانات أو حسابات.',
    },
    suspicious: { title: 'مشبوه — راجعه كويس', text: 'فيه مؤشرات تستدعي الحذر. لو مش فاهم الكود بالكامل متشغّلوش.' },
    low: { title: 'مؤشرات بسيطة — غالبًا طبيعي', text: 'فيه ملاحظات صغيرة شائعة في سكربتات سليمة، راجع التفاصيل تحت.' },
    clean: { title: 'مفيش مؤشرات مشبوهة واضحة', text: 'التحليل ملقاش سلوك لوجر أو سرقة معروف. ده مش ضمان 100% — التحليل بيعتمد على الأنماط الظاهرة في الكود.' },
    opaque: meta && meta.isLoader
      ? { title: 'ده Loader — الكود الفعلي مش هنا', text: 'الملف مجرد سطر بيحمّل كود من لينك. افتح اللينك وفحص الكود اللي جواه بنفسه (ألصقه هنا).' }
      : { title: 'مش قادرين نتأكد — الكود مشفّر', text: 'الكود متشفّر أو مضغوط بشكل بيمنع قراءته، ومفيش مؤشرات واضحة في الجزء اللي قدرنا نقراه. ده مش معناه إنه آمن.' },
  };

  return {
    version: ANALYZER_VERSION,
    score,
    level,
    verdictKind,
    verdict: VERDICTS[level],
    opaque,
    opaqueReasons: [...new Set(opaqueReasons)],
    findings: list,
    urls: [...urlMap.values()].slice(0, 25).map(u => ({ url: u.url, tags: u.tags, hidden: u.hidden })),
    stats,
    counts: {
      critical: list.filter(f => f.sev === 'critical').length,
      high: list.filter(f => f.sev === 'high').length,
      medium: list.filter(f => f.sev === 'medium').length,
      low: list.filter(f => f.sev === 'low').length,
    },
    meta: meta || {},
  };
}
