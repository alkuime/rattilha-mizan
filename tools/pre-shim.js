// عزل التخزين: تطبيقات رتّلها كلها على النطاق نفسه (alkuime.github.io)، فيُسبق كل مفتاح في localStorage بحروف التطبيق
// حتى لا تختلط إعدادات تطبيق وكراساته وتقدّمه بغيره. يجب أن يُحمَّل هذا قبل أي سكربت آخر.
(function () {
  var A = window.RATTILHA_APP, P = A.prefix, S = Storage.prototype;
  var g = S.getItem, st = S.setItem, rm = S.removeItem;
  function mine(o) { try { return o === window.localStorage; } catch (e) { return false; } }
  S.getItem = function (k) { return g.call(this, mine(this) ? P + k : k); };
  S.setItem = function (k, v) { return st.call(this, mine(this) ? P + k : k, v); };
  S.removeItem = function (k) { return rm.call(this, mine(this) ? P + k : k); };
  try {
    // ألوان التطبيق وواجهته في أول تشغيل، ثم يبقى اختيار المستخدم
    if (window.localStorage.getItem('quranSuTheme') === null && A.theme) window.localStorage.setItem('quranSuTheme', A.theme);
    if (window.localStorage.getItem('quranAppModeRemember') === null) window.localStorage.setItem('quranAppModeRemember', '1');
    window.localStorage.setItem('quranAppMode', A.home);
  } catch (e) {}
})();
