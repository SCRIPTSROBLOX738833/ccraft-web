/* عامل (Worker) بيفحص ويشغّل Lua/Luau بشكل مبسّط جوه المتصفح — بدون سيرفر.
   بيستخدم fengari (Lua 5.3) المستضاف محليًا في vendor/. مفيش اتصال بالنت ولا وصول لأي حاجة برا الـ Worker.
   الرسائل:  {id, cmd:'check', code}  →  {id, type:'check', ok, line, raw} | {skipped, why}
             {id, cmd:'run',   code}  →  {id, type:'out', kind, text} ... ثم {id, type:'done'} */
self.window = self; self.HTMLDocument = class {}; self.document = {};   // fengari-web بيتأكد من document؛ في الـ Worker مفيش DOM
importScripts('vendor/fengari-web.js');
const F = self.fengari, lua = F.lua, lauxlib = F.lauxlib, lualib = F.lualib;
const to_ls = F.to_luastring;

/* ---------------- tokenizer + تحويل Luau → Lua 5.3 ---------------- */
const SYMS3 = ['...', '..=', '//='];
const SYMS2 = ['..', '==', '~=', '<=', '>=', '::', '//', '+=', '-=', '*=', '/=', '%=', '^=', '->'];
function tokenize(src) {
    const out = []; let i = 0; const n = src.length;
    const push = (t, s, e) => out.push({ t, s, e, v: src.slice(s, e) });
    while (i < n) {
        const c = src[i], s = i;
        if (c === '\n' || c === ' ' || c === '\t' || c === '\r') {
            while (i < n && (src[i] === '\n' || src[i] === ' ' || src[i] === '\t' || src[i] === '\r')) i++;
            push('ws', s, i); continue;
        }
        if (c === '-' && src[i + 1] === '-') {
            const m = /^--\[(=*)\[/.exec(src.slice(i, i + 40));
            if (m) {
                const close = ']' + m[1] + ']';
                const k = src.indexOf(close, i + m[0].length);
                i = k < 0 ? n : k + close.length;
            } else { while (i < n && src[i] !== '\n') i++; }
            push('comment', s, i); continue;
        }
        if (c === '"' || c === "'") {
            i++;
            while (i < n && src[i] !== c && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
            if (src[i] === c) i++;
            push('str', s, i); continue;
        }
        if (c === '`') {
            i++; while (i < n && src[i] !== '`') { if (src[i] === '\\') i++; i++; }
            i++; push('btick', s, Math.min(i, n)); continue;
        }
        if (c === '[') {
            const m = /^\[(=*)\[/.exec(src.slice(i, i + 40));
            if (m) {
                const close = ']' + m[1] + ']';
                const k = src.indexOf(close, i + m[0].length);
                i = k < 0 ? n : k + close.length;
                push('str', s, i); continue;
            }
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
            const m = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|[0-9][0-9_]*\.?[0-9_]*(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?)/.exec(src.slice(i, i + 80));
            i += m ? m[0].length : 1; push('num', s, i); continue;
        }
        if (/[A-Za-z_\u0080-￿]/.test(c)) {
            while (i < n && /[A-Za-z0-9_\u0080-￿]/.test(src[i])) i++;
            push('name', s, i); continue;
        }
        const s3 = src.slice(i, i + 3), s2 = src.slice(i, i + 2);
        if (SYMS3.includes(s3)) { i += 3; push('sym', s, i); continue; }
        if (SYMS2.includes(s2)) { i += 2; push('sym', s, i); continue; }
        i++; push('sym', s, i);
    }
    return out;
}
const OPENERS = new Set(['function', 'if', 'do', 'repeat']);
const COMPOUND = { '+=': '+', '-=': '-', '*=': '*', '/=': '/', '%=': '%', '^=': '^', '..=': '..', '//=': '//' };
const EXPR_PREV = new Set(['=', '(', ',', 'return', '..', '+', '-', '*', '/', 'and', 'or', '{', '==', '~=', '<', '>', '<=', '>=', 'not', '#']);

/* بيرجّع {code, advanced:[أسباب]}: code = Lua 5.3 قابل للتحميل (نفس عدد الأسطر)، advanced = صياغة Luau متقدمة مش مدعومة */
function transform(src) {
    const toks = tokenize(src);
    const sig = toks.filter(t => t.t !== 'ws' && t.t !== 'comment');
    const advanced = new Set();
    for (let k = 0; k < sig.length; k++) {
        const t = sig[k], prev = sig[k - 1], next = sig[k + 1];
        if (t.t === 'btick') advanced.add('نصوص بعلامة ` (interpolation)');
        if (t.t === 'name' && (t.v === 'type' || t.v === 'export') && next && next.t === 'name' && (!prev || /\n/.test(src.slice(prev.e, t.s)))) {
            const nn = sig[k + 2];
            if (nn && (nn.v === '=' || nn.v === '<')) advanced.add('تعريف type');
        }
        if (t.v === '::' && prev && t.t === 'sym' && (prev.t === 'name' || prev.t === 'str' || prev.t === 'num' || [')', ']', '}'].includes(prev.v)) && !/\n/.test(src.slice(prev.e, t.s)) && !(sig[k - 2] && sig[k - 2].v === '::' && prev.t === 'name')) {
            // label ::x:: بيبدأ سطر (والـ :: التانية بتاعته مش cast)؛ ده cast
            advanced.add('type cast (::)');
        }
        if (t.v === 'local' && next && next.t === 'name' && sig[k + 2] && sig[k + 2].v === ':') advanced.add('type annotation');
        if (t.v === '->' ) advanced.add('type annotation');
        if (t.v === 'function') {
            let j = k + 1;
            while (sig[j] && (sig[j].t === 'name' || sig[j].v === '.' || sig[j].v === ':')) j++;
            if (sig[j] && sig[j].v === '<') advanced.add('generics');
            if (sig[j] && sig[j].v === '(') {
                let d = 0, m = j;
                for (; m < sig.length; m++) {
                    if (sig[m].v === '(') d++;
                    else if (sig[m].v === ')') { d--; if (d === 0) break; }
                    else if (d === 1 && sig[m].v === ':') advanced.add('type annotation');
                }
                if (sig[m + 1] && sig[m + 1].v === ':') advanced.add('return type');
            }
        }
        if (t.v === 'if' && t.t === 'name' && prev && EXPR_PREV.has(prev.v)) advanced.add('if-expression');
    }
    /* مرور بالترتيب: continue + compound assignment + تتبع البلوكات */
    let out = '', pos = 0;
    const stack = []; let pendingLoop = false, loopSeq = 0;
    const raw = toks;
    const nextSig = (idx) => { for (let j = idx + 1; j < raw.length; j++) if (raw[j].t !== 'ws' && raw[j].t !== 'comment') return j; return -1; };
    const prevSig = (idx) => { for (let j = idx - 1; j >= 0; j--) if (raw[j].t !== 'ws' && raw[j].t !== 'comment') return j; return -1; };
    for (let idx = 0; idx < raw.length; idx++) {
        const t = raw[idx];
        if (t.s < pos) continue;
        if (t.t === 'name') {
            if (t.v === 'for' || t.v === 'while') { pendingLoop = true; }
            else if (t.v === 'do') { stack.push({ k: 'do', loop: pendingLoop ? ++loopSeq : 0, used: false }); pendingLoop = false; }
            else if (t.v === 'repeat') stack.push({ k: 'repeat', loop: ++loopSeq, used: false });
            else if (t.v === 'function' || t.v === 'if') stack.push({ k: t.v, loop: 0 });
            else if (t.v === 'end' || t.v === 'until') {
                const top = stack.pop();
                if (top && top.loop && top.used) { out += src.slice(pos, t.s) + '::__c' + top.loop + ':: '; pos = t.s; }
            } else if (t.v === 'continue') {
                const pj = prevSig(idx), nj = nextSig(idx);
                const p = pj >= 0 ? raw[pj] : null, nx = nj >= 0 ? raw[nj] : null;
                const stmtStart = !p || /\n/.test(src.slice(p.e, t.s)) || [';', 'then', 'do', 'else', 'end', ')'].includes(p.v);
                const stmtEnd = !nx || /\n/.test(src.slice(t.e, nx.s)) || [';', 'end', 'else', 'elseif', 'until'].includes(nx.v);
                if (stmtStart && stmtEnd) {
                    let lp = null;
                    for (let q = stack.length - 1; q >= 0; q--) if (stack[q].loop) { lp = stack[q]; break; }
                    if (lp) { lp.used = true; out += src.slice(pos, t.s) + 'goto __c' + lp.loop; pos = t.e; }
                }
            }
        } else if (t.t === 'sym' && COMPOUND[t.v]) {
            /* LHS: رجوعًا لحد بداية الجملة */
            let a = idx, depth = 0;
            for (let j = idx - 1; j >= 0; j--) {
                const q = raw[j];
                if (q.t === 'ws') { if (/\n/.test(q.v) && depth === 0) break; continue; }
                if (q.t === 'comment') continue;
                if (q.v === ')' || q.v === ']' || q.v === '}') depth++;
                else if (q.v === '(' || q.v === '[' || q.v === '{') { if (depth === 0) break; depth--; }
                else if (depth === 0 && (q.v === ';' || (q.t === 'name' && ['do', 'then', 'else', 'repeat', 'end'].includes(q.v)))) break;
                a = j;
            }
            const lhsTxt = src.slice(raw[a].s, t.s).trim();
            /* RHS: لحد نهاية الجملة */
            let b = idx, d2 = 0, blk = 0;
            for (let j = idx + 1; j < raw.length; j++) {
                const q = raw[j];
                if (q.t === 'ws') { if (/\n/.test(q.v) && d2 === 0 && blk === 0) break; continue; }
                if (q.t === 'comment') { continue; }
                if (q.v === '(' || q.v === '[' || q.v === '{') d2++;
                else if (q.v === ')' || q.v === ']' || q.v === '}') { if (d2 === 0) break; d2--; }
                else if (q.t === 'name' && (q.v === 'function' || q.v === 'if' || q.v === 'do' || q.v === 'repeat')) blk++;
                else if (q.t === 'name' && (q.v === 'end' || q.v === 'until')) { if (blk === 0) break; blk--; }
                else if (d2 === 0 && blk === 0 && (q.v === ';' || (q.t === 'name' && (q.v === 'else' || q.v === 'elseif')))) break;
                b = j;
            }
            if (b > idx && lhsTxt) {
                const rhs = src.slice(raw[idx + 1].e <= t.e ? t.e : raw[idx + 1].s, raw[b].e);
                if (raw[a].s >= pos) {
                    out += src.slice(pos, raw[a].s) + lhsTxt + ' = ' + lhsTxt + ' ' + COMPOUND[t.v] + ' (' + rhs.trim() + ')';
                    pos = raw[b].e;
                }
            }
        }
    }
    out += src.slice(pos);
    return { code: out, advanced: [...advanced] };
}

/* ---------------- fengari ---------------- */
function newState() {
    const L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    return L;
}
function loadChunk(L, code) {
    const bytes = to_ls(code);
    return lauxlib.luaL_loadbufferx(L, bytes, bytes.length, to_ls('=script'), null);
}
function errText(L) { return lua.lua_tojsstring(L, -1) || ''; }

const PRELUDE = String.raw`
local rtype, rawget, rawset, setmetatable, getmetatable, tostring, tonumber, select, pairs, ipairs, pcall, error = type, rawget, rawset, setmetatable, getmetatable, tostring, tonumber, select, pairs, ipairs, pcall, error
local out = __out
local function fmtline(s) return (tostring(s):gsub("script:(%d+):", "سطر %1:")) end

---------------- Stubs (Instances وهمية) ----------------
local smt = {}
local listFns = {GetChildren=1,GetDescendants=1,GetPlayers=1,GetAttributes=1,GetPartBoundsInBox=1,GetPartsInPart=1,GetTouchingParts=1,GetConnectedParts=1}
local childFns = {GetService=1,FindFirstChild=1,WaitForChild=1,FindFirstChildOfClass=1,FindFirstChildWhichIsA=1,FindFirstAncestor=1,FindFirstAncestorOfClass=1,FindFirstDescendant=1}
local autoFire = {PlayerAdded="Player1", CharacterAdded="Character", Heartbeat=0.016, RenderStepped=0.016, Stepped=0.016}
local task
local function newStub(name, over, kid)
  return setmetatable({__n=name, __k={}, __o=over or {}, __e=kid}, smt)
end
local function isStub(v) return rtype(v)=="table" and getmetatable(v)==smt end
local function child(t, n)
  local k = rawget(t, "__k")
  local c = k[n]
  if not c then c = newStub(n, nil, nil); k[n] = c end
  return c
end
smt.__index = function(t, k)
  local o = rawget(t, "__o")
  if o[k] ~= nil then return o[k] end
  if rtype(k) == "number" then return nil end
  if k == "Name" or k == "ClassName" then return rawget(t, "__n") end
  if k == "Wait" then return function() task.wait(0.03) return 0.03 end end
  if listFns[k] then return function() return {} end end
  if childFns[k] then return function(self, n) return child(self, tostring(n)) end end
  if k == "IsA" or k == "IsDescendantOf" or k == "IsAncestorOf" then return function() return false end end
  if k == "Connect" or k == "Once" or k == "ConnectParallel" then
    local af = autoFire[rawget(t, "__n")]
    return function(self, fn)
      if af ~= nil and rtype(fn) == "function" then
        local arg = af
        if rtype(af) == "string" then arg = newStub(af) else arg = af end
        task.defer(fn, arg)
      end
      return newStub("Connection")
    end
  end
  return child(t, k)
end
smt.__call = function(t, ...) return newStub(tostring(rawget(t,"__n")) .. "()") end
smt.__tostring = function(t) return tostring(rawget(t, "__n")) end
smt.__concat = function(a, b) return tostring(a) .. tostring(b) end
smt.__len = function() return 0 end
smt.__unm = function() return 0 end
for _, op in ipairs({"__add","__sub","__mul","__div","__mod","__pow","__idiv"}) do smt[op] = function() return 0 end end
smt.__lt = function() return false end
smt.__le = function() return false end

local realIpairs, realPairs = ipairs, pairs
_G.ipairs = function(t)
  if isStub(t) then return function() return nil end, t, 0 end
  return realIpairs(t)
end
_G.pairs = function(t)
  if isStub(t) then return function() return nil end, t, nil end
  return realPairs(t)
end

---------------- المجدول: task.* ----------------
local co_create, co_resume, co_status, co_yield, co_running = coroutine.create, coroutine.resume, coroutine.status, coroutine.yield, coroutine.running
local now, seq, resumes = 0, 0, 0
local queue = {}
local function schedule(co, at, args)
  seq = seq + 1
  queue[#queue+1] = {t = at, s = seq, co = co, a = args, at0 = now}
end
local function step(co, ...)
  resumes = resumes + 1
  local ok, err = co_resume(co, ...)
  if not ok then out("error", fmtline(err)) end
end
task = {}
function task.wait(n)
  n = tonumber(n) or 0.03
  if n < 0.001 then n = 0.03 end
  local co, ismain = co_running()
  if ismain then return n end
  schedule(co, now + n)
  return co_yield()
end
function task.spawn(f, ...)
  local co = co_create(rtype(f) == "function" and f or function() end)
  step(co, ...)
  return co
end
function task.defer(f, ...)
  local co = co_create(f); schedule(co, now, table.pack(...)); return co
end
function task.delay(t, f, ...)
  local co = co_create(f); schedule(co, now + (tonumber(t) or 0), table.pack(...)); return co
end
function task.cancel(co)
  for i = #queue, 1, -1 do if queue[i].co == co then table.remove(queue, i) end end
end
_G.task = task
function task.synchronize() end
function task.desynchronize() end
wait = function(n) return task.wait(n) end
spawn = function(f, ...) return task.spawn(f, ...) end
delay = function(t, f, ...) return task.delay(t, f, ...) end
function __run(fn)
  local co = co_create(fn); step(co)
  while true do
    local bi, b
    for i, e in ipairs(queue) do
      if not b or e.t < b.t or (e.t == b.t and e.s < b.s) then b, bi = e, i end
    end
    if not b then break end
    if resumes > 20000 then out("info", "⏹ المحاكي وقّف الكود: عدد دورات كبير جدًا (غالبًا حلقة لا نهائية)."); break end
    if b.t > 60 then out("info", "⏹ وصلنا 60 ثانية افتراضية والكود لسه شغال (حلقة/أحداث مستمرة) — المحاكي وقّفه."); break end
    table.remove(queue, bi); now = b.t
    if co_status(b.co) == "suspended" then
      if b.a then step(b.co, table.unpack(b.a, 1, b.a.n)) else step(b.co, now - b.at0) end
    end
  end
end

---------------- print / warn ----------------
local function join(...)
  local t = {}
  for i = 1, select("#", ...) do t[#t+1] = tostring((select(i, ...))) end
  return table.concat(t, "\t")
end
print = function(...) out("print", join(...)) end
warn = function(...) out("warn", join(...)) end

---------------- مكتبات Roblox مبسّطة ----------------
local function mkvec(mt, ...) return setmetatable({...}, mt) end
local V3 = {}
local v3mt = {}
local function v3(x, y, z) return setmetatable({X = x or 0, Y = y or 0, Z = z or 0}, v3mt) end
v3mt.__index = function(t, k)
  if k == "Magnitude" then return math.sqrt(t.X^2 + t.Y^2 + t.Z^2) end
  if k == "Unit" then local m = math.sqrt(t.X^2 + t.Y^2 + t.Z^2); if m == 0 then return t end return v3(t.X/m, t.Y/m, t.Z/m) end
  if k == "x" then return t.X elseif k == "y" then return t.Y elseif k == "z" then return t.Z end
  if k == "Dot" then return function(a, b) return a.X*b.X + a.Y*b.Y + a.Z*b.Z end end
  if k == "Cross" then return function(a, b) return v3(a.Y*b.Z-a.Z*b.Y, a.Z*b.X-a.X*b.Z, a.X*b.Y-a.Y*b.X) end end
  if k == "Lerp" then return function(a, b, f) return v3(a.X+(b.X-a.X)*f, a.Y+(b.Y-a.Y)*f, a.Z+(b.Z-a.Z)*f) end end
end
v3mt.__add = function(a, b) return v3(a.X+b.X, a.Y+b.Y, a.Z+b.Z) end
v3mt.__sub = function(a, b) return v3(a.X-b.X, a.Y-b.Y, a.Z-b.Z) end
v3mt.__mul = function(a, b)
  if rtype(a) == "number" then return v3(a*b.X, a*b.Y, a*b.Z) end
  if rtype(b) == "number" then return v3(a.X*b, a.Y*b, a.Z*b) end
  return v3(a.X*b.X, a.Y*b.Y, a.Z*b.Z)
end
v3mt.__div = function(a, b) if rtype(b) == "number" then return v3(a.X/b, a.Y/b, a.Z/b) end return v3(a.X/b.X, a.Y/b.Y, a.Z/b.Z) end
v3mt.__unm = function(a) return v3(-a.X, -a.Y, -a.Z) end
v3mt.__eq = function(a, b) return a.X == b.X and a.Y == b.Y and a.Z == b.Z end
v3mt.__tostring = function(a) return a.X .. ", " .. a.Y .. ", " .. a.Z end
Vector3 = {new = v3, zero = v3(0,0,0), one = v3(1,1,1), xAxis = v3(1,0,0), yAxis = v3(0,1,0), zAxis = v3(0,0,1)}
local v2mt = {}
local function v2(x, y) return setmetatable({X = x or 0, Y = y or 0}, v2mt) end
v2mt.__index = function(t, k) if k == "Magnitude" then return math.sqrt(t.X^2 + t.Y^2) end end
v2mt.__add = function(a, b) return v2(a.X+b.X, a.Y+b.Y) end
v2mt.__sub = function(a, b) return v2(a.X-b.X, a.Y-b.Y) end
v2mt.__mul = function(a, b) if rtype(a) == "number" then return v2(a*b.X, a*b.Y) end if rtype(b) == "number" then return v2(a.X*b, a.Y*b) end return v2(a.X*b.X, a.Y*b.Y) end
v2mt.__tostring = function(a) return a.X .. ", " .. a.Y end
Vector2 = {new = v2, zero = v2(0,0), one = v2(1,1)}
local c3mt = {__tostring = function(c) return c.R .. ", " .. c.G .. ", " .. c.B end}
local function c3(r, g, b) return setmetatable({R = r or 0, G = g or 0, B = b or 0}, c3mt) end
Color3 = {new = c3, fromRGB = function(r, g, b) return c3((r or 0)/255, (g or 0)/255, (b or 0)/255) end,
  fromHSV = function(h, s, v) return c3(v, v, v) end, fromHex = function() return c3(0,0,0) end}
Random = {new = function(seed)
  return {NextNumber = function(self, a, b) if a then return a + math.random() * ((b or 0) - a) end return math.random() end,
          NextInteger = function(self, a, b) return math.random(a, b) end}
end}
for _, n in ipairs({"CFrame","UDim2","UDim","Rect","TweenInfo","NumberSequence","NumberSequenceKeypoint","ColorSequence","ColorSequenceKeypoint","NumberRange","Region3","Ray","BrickColor","Enum","OverlapParams","RaycastParams","PhysicalProperties","Axes","Faces","Font","Drawing","Instance_","DateTime","Vector3int16","Vector2int16"}) do
  _G[n] = newStub(n)
end
Instance = {new = function(cls, parent) local s = newStub(tostring(cls)); if parent then s.Parent = parent end return s end}
game = newStub("game", {
  HttpGet = function(self, url) out("info", "↗ HttpGet(" .. tostring(url) .. ") — المحاكي مبيفتحش النت، رجّع نص فاضي."); return "" end,
  HttpGetAsync = function(self, url) out("info", "↗ HttpGetAsync(" .. tostring(url) .. ") — المحاكي مبيفتحش النت."); return "" end,
  IsLoaded = function() return true end, PlaceId = 0, GameId = 0, JobId = "emulator",
})
workspace = game.Workspace
script = newStub("script")
shared = {}
typeof = function(v)
  if isStub(v) then return "Instance" end
  if rtype(v) == "table" then
    local m = getmetatable(v)
    if m == v3mt then return "Vector3" elseif m == v2mt then return "Vector2" elseif m == c3mt then return "Color3" end
  end
  return rtype(v)
end
tick = function() return 1700000000 + now end
time = function() return now end
elapsedTime = time
os.clock = function() return now end
os.time = function() return 1700000000 + math.floor(now) end
getgenv = function() return _G end
getrenv = function() return _G end
getfenv = getfenv or function() return _G end
checkcaller = function() return true end
identifyexecutor = function() return "CCraft Emulator", "1.0" end
isrbxactive = function() return true end
hookfunction = function(a, b) return a end
newcclosure = function(f) return f end
clonefunction = function(f) return f end
setclipboard = function(s) out("info", "📋 setclipboard: " .. tostring(s)) end
queue_on_teleport = function() end
table.find = table.find or function(t, v, init) for i = init or 1, #t do if t[i] == v then return i end end end
table.clear = table.clear or function(t) for k in pairs(t) do t[k] = nil end end
table.create = table.create or function(n, v) local t = {} for i = 1, n do t[i] = v end return t end
table.clone = table.clone or function(t) local r = {} for k, v in pairs(t) do r[k] = v end return r end
table.freeze = table.freeze or function(t) return t end
table.isfrozen = table.isfrozen or function() return false end
table.getn = table.getn or function(t) return #t end
string.split = string.split or function(s, sep)
  local r = {}; sep = sep or ","
  if sep == "" then for c in s:gmatch(".") do r[#r+1] = c end return r end
  local i = 1
  while true do
    local a, b = s:find(sep, i, true)
    if not a then r[#r+1] = s:sub(i); break end
    r[#r+1] = s:sub(i, a - 1); i = b + 1
  end
  return r
end
math.clamp = math.clamp or function(x, a, b) return math.max(a, math.min(b, x)) end
math.round = math.round or function(x) return x >= 0 and math.floor(x + 0.5) or math.ceil(x - 0.5) end
math.sign = math.sign or function(x) return x > 0 and 1 or (x < 0 and -1 or 0) end
math.noise = math.noise or function() return 0 end
utf8 = utf8 or {}
loadstring = function(s, name)
  local f, e = __load(tostring(s))
  if not f then return nil, e end
  return f
end
`;

/* ---------------- الأوامر ---------------- */
let L = null, curId = 0, outCount = 0;
const MAX_OUT = 600;
function emit(kind, text) {
    if (outCount >= MAX_OUT) { if (outCount === MAX_OUT) { outCount++; self.postMessage({ id: curId, type: 'out', kind: 'info', text: '… الإخراج كتير، المحاكي وقّف العرض.' }); } return; }
    outCount++;
    self.postMessage({ id: curId, type: 'out', kind, text });
}
function parseErr(msg) {
    const m = /^script:(\d+):\s*([\s\S]*)$/.exec(msg);
    return m ? { line: +m[1], raw: m[2] } : { line: 0, raw: msg };
}

self.onmessage = (ev) => {
    const { id, cmd, code } = ev.data || {};
    curId = id; outCount = 0;
    try {
        const tr = transform(String(code || ''));
        if (cmd === 'check') {
            if (tr.advanced.length) { self.postMessage({ id, type: 'check', skipped: true, why: tr.advanced.join('، ') }); return; }
            const S = newState();
            const st = loadChunk(S, tr.code);
            if (st === lua.LUA_OK) self.postMessage({ id, type: 'check', ok: true });
            else { const e = parseErr(errText(S)); self.postMessage(Object.assign({ id, type: 'check', ok: false }, e)); }
            return;
        }
        if (cmd === 'run') {
            L = newState();
            lua.lua_pushcfunction(L, (S) => { emit(lua.lua_tojsstring(S, 1), lua.lua_tojsstring(S, 2)); return 0; });
            lua.lua_setglobal(L, to_ls('__out'));
            lua.lua_pushcfunction(L, (S) => {
                const src = lua.lua_tojsstring(S, 1);
                const t2 = transform(src);
                if (loadChunk(S, t2.code) === lua.LUA_OK) return 1;
                lua.lua_pushnil(S); lua.lua_insert(S, -2); return 2;
            });
            lua.lua_setglobal(L, to_ls('__load'));
            const pre = to_ls(PRELUDE);
            if (lauxlib.luaL_loadbufferx(L, pre, pre.length, to_ls('=prelude'), null) !== lua.LUA_OK || lua.lua_pcall(L, 0, 0, 0) !== lua.LUA_OK) {
                self.postMessage({ id, type: 'out', kind: 'error', text: 'خطأ داخلي في المحاكي: ' + errText(L) });
                self.postMessage({ id, type: 'done' }); return;
            }
            if (tr.advanced.length) emit('info', 'ℹ️ الكود فيه صياغة Luau متقدمة (' + tr.advanced.join('، ') + ') والمحاكي (Lua 5.3) ممكن ما يفهمهاش.');
            const st = loadChunk(L, tr.code);
            if (st !== lua.LUA_OK) {
                const e = parseErr(errText(L));
                emit('error', 'خطأ في الصياغة' + (e.line ? ' (سطر ' + e.line + ')' : '') + ': ' + e.raw);
                self.postMessage({ id, type: 'done', syntax: true }); return;
            }
            lua.lua_getglobal(L, to_ls('__run'));
            lua.lua_insert(L, -2);
            if (lua.lua_pcall(L, 1, 0, 0) !== lua.LUA_OK) emit('error', errText(L));
            self.postMessage({ id, type: 'done' });
        }
    } catch (e) {
        self.postMessage({ id, type: 'out', kind: 'error', text: 'خطأ في المحاكي: ' + (e && e.message ? e.message : e) });
        self.postMessage({ id, type: 'done' });
    }
};
self.postMessage({ type: 'ready' });
