/* img-utils.js — ضغط الصور قبل الرفع على Storage.
 * بيحاول WebP الأول (أصغر بحوالي 30%)، ولو المتصفح مش بيدعمه (Safari مثلاً بيرجّع PNG) بيرجع لـ JPEG.
 * الاستخدام: const blob = await CCImg.encode(canvas, 0.78); const ext = CCImg.ext(blob);
 * وعند الرفع: { contentType: blob.type, cacheControl: CCImg.CACHE_1Y }
 * (أسماء الملفات فيها timestamp أو ?t= فالكاش السنوي آمن). */
(function () {
  var CACHE_1Y = '31536000';

  function toBlob(canvas, type, q) {
    return new Promise(function (res) { canvas.toBlob(function (b) { res(b); }, type, q); });
  }

  async function encode(canvas, quality) {
    quality = quality == null ? 0.78 : quality;
    var webp = await toBlob(canvas, 'image/webp', quality);
    if (webp && webp.type === 'image/webp') return webp;
    var jpg = await toBlob(canvas, 'image/jpeg', Math.min(0.82, quality + 0.04));
    if (!jpg) throw new Error('فشل ضغط الصورة');
    return jpg;
  }

  function ext(blob) { return blob && blob.type === 'image/webp' ? 'webp' : 'jpg'; }

  window.CCImg = { encode: encode, ext: ext, CACHE_1Y: CACHE_1Y };
})();
