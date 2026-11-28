#!/usr/bin/env python3
"""يبني index.html لتطبيق من عائلة رتّلها من أحدث نسخة من رتّلها العام.

الاستعمال:  python3 tools/build.py ../hamza_quran/index.html
يقرأ ملامح التطبيق من tools/profile.json، ويكتب index.html في جذر المستودع.
المحرّك نفسه لا يُعدَّل إلا في مواضع الربط المذكورة هنا؛ كل التخصيص في app/pre.js وapp/family.js.
"""
import json, re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root.parent / 'hamza_quran' / 'index.html')
P = json.loads((root / 'tools' / 'profile.json').read_text(encoding='utf8'))
s = src.read_text(encoding='utf8')
m = re.search(r'const APP_VERSION = (\d+);', s)
core_ver = m.group(1) if m else '?'
D = P['data_base']  # مكان بيانات المصحف وخطوط الصفحات (موقع رتّلها العام على النطاق نفسه)


def sub(old, new, count=None, regex=False):
    global s
    n = len(re.findall(old, s)) if regex else s.count(old)
    if not n:
        sys.exit(f'لم يوجد موضع الربط: {old!r}')
    if count is not None and n != count:
        sys.exit(f'عدد غير متوقع ({n}) لموضع الربط: {old!r}')
    s = re.sub(old, new, s) if regex else s.replace(old, new)


# الرأس: العنوان، والملامح قبل أي سكربت، والأيقونات والبيان
sub(r'<title>[^<]*</title>', f'<title>{P["title"]}</title>', 1, regex=True)
sub('<script>try{var t=localStorage', '<script src="app/pre.js"></script>\n    <script>try{var t=localStorage', 1)
sub('href="manifest.webmanifest"', 'href="manifest.json"', 1)
sub(r'<meta name="theme-color" content="[^"]*">', f'<meta name="theme-color" content="{P["color"]}">', 1, regex=True)
sub(r'<meta name="apple-mobile-web-app-title" content="[^"]*">', f'<meta name="apple-mobile-web-app-title" content="{P["short"]}">', 1, regex=True)
sub('<link rel="apple-touch-icon" href="icons/icon-192.png">', '<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">', 1)
sub('icons/icon-192.png', 'assets/icons/icon-192.png')
sub('<h1 class="su-brand">رتّلها</h1>', f'<h1 class="su-brand">{P["short"]}</h1>', 1)

# شاشة البداية: شعار التطبيق وشعاره النصّي
s = re.sub(r'(<div id="suSplash"[^>]*>\s*<div class="logo">)<svg.*?</svg>', r'\1<img src="assets/icons/icon-512.png" alt="" style="width:100%;height:100%;border-radius:22%">', s, count=1, flags=re.S)
sub('<div class="tag">اقرأ، واسمع، وأتقن</div>', f'<div class="tag">{P["slogan"]}</div>', 1)
# اسم التطبيق في نصوص التثبيت والترحيب والمشاركة (تُترك إن غابت في نسخة أحدث)
for a, b in [('ثبّت رتّلها', 'ثبّت {short}'), ('أيقونة رتّلها', 'أيقونة {short}'), ('رتّلها مثبّت', '{short} مثبّت'), ('فيُضاف رتّلها', 'فيُضاف {short}'),
             ('أهلاً بك في رتّلها', 'أهلاً بك في {title}'), ("'تطبيق رتّلها'", "'{title}'"), ("title: 'رتّلها'", "title: '{title}'")]:
    s = s.replace(a, b.format(short=P['short'], title=P['title']))

# البيانات: من موقع رتّلها العام (لا تتكرر 170 ميغابايت في كل مستودع)
sub("'Aya_Jason/", f"'{D}Aya_Jason/")
sub("`Aya_Jason/", f"`{D}Aya_Jason/")
sub("woff2/p${", f"{D}woff2/p${{")
sub("'tools/rules_dictionary.json'", f"'{D}tools/rules_dictionary.json'", 1)
sub("tryLoad('tools/lame.min.js')", f"tryLoad('{D}tools/lame.min.js')", 1)

# طبقة العائلة بعد المحرّك
sub('</body>', '    <script src="app/family.js"></script>\n</body>', 1)

s = s.replace('<!DOCTYPE html>', f'<!DOCTYPE html>\n<!-- {P["title"]} — مبني آلياً من رتّلها v{core_ver} بالسكربت tools/build.py. لا تعدّل هذا الملف يدوياً. -->', 1)
(root / 'index.html').write_text(s, encoding='utf8')
# ملامح التطبيق + عزل التخزين: تُكتب في app/pre.js ليحمّلها الرأس قبل المحرّك
shim = (root / 'tools' / 'pre-shim.js').read_text(encoding='utf8')
(root / 'app' / 'pre.js').write_text('// مولَّد من tools/profile.json بالسكربت tools/build.py\nwindow.RATTILHA_APP = ' + json.dumps(P, ensure_ascii=False) + ';\n' + shim, encoding='utf8')
sw = (root / 'tools' / 'sw.template.js').read_text(encoding='utf8')
build_no = P.get('build', 1)
(root / 'sw.js').write_text(sw.replace('__TITLE__', P['title']).replace('__P__', P['prefix'].rstrip('_')).replace('__V__', f'{core_ver}.{build_no}'), encoding='utf8')
(root / 'tools' / 'CORE_VERSION').write_text(core_ver + '\n', encoding='utf8')
print(f'{P["title"]}: بُني من رتّلها v{core_ver} ({len(s):,} حرفاً)')
