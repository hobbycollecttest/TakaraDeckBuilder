// Site languages. The pages are written in English; this swaps the text on screen for the chosen
// language using a dictionary file (/i18n/<code>.json). Text it does not know is left in English.
// Card names, player names and deck names are never in the dictionary, so they stay as written.
(function () {
  var LANGS = [
    ['en', 'English'], ['id', 'Bahasa Indonesia'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'],
    ['fr', 'Français'], ['it', 'Italiano'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['zh-Hant', '繁體中文'],
  ]
  var KEY = 'td.lang'
  var known = function (c) { return LANGS.some(function (l) { return l[0] === c }) }
  function detect() {
    try { var saved = localStorage.getItem(KEY); if (saved && known(saved)) return saved } catch (e) { /* private window */ }
    var list = navigator.languages || [navigator.language || 'en']
    for (var i = 0; i < list.length; i++) {
      var c = String(list[i]).toLowerCase()
      if (c.indexOf('zh') === 0) return 'zh-Hant'
      var two = c.slice(0, 2)
      if (known(two)) return two
    }
    return 'en'
  }
  var lang = detect()
  try { if (localStorage.getItem('td.i18n.miss')) window.TDi18nMiss = new Set() } catch (e) { /* private window */ }
  var dict = null
  var patterns = []
  var cache = new Map()
  var norm = function (s) { return s.replace(/\s+/g, ' ').trim() }

  function compile(d) {
    patterns = (d.p || []).map(function (row) {
      var src = row[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{(\d+)\\\}/g, '(.*?)')
      var order = (row[0].match(/\{(\d+)\}/g) || []).map(function (x) { return +x.slice(1, -1) })
      return { re: new RegExp('^' + src + '$'), order: order, out: row[1], size: row[0].replace(/\{\d+\}/g, '').length }
    }).sort(function (a, b) { return b.size - a.size })
  }
  /** The translation of one piece of text, or null when there is none. */
  function tr(text, depth) {
    var core = norm(text)
    if (!core || !/[A-Za-z]/.test(core)) return null
    if (cache.has(core)) return cache.get(core)
    var out = Object.prototype.hasOwnProperty.call(dict.s, core) ? dict.s[core] : null
    if (out == null && (depth || 0) < 3) {
      for (var i = 0; i < patterns.length && out == null; i++) {
        var m = patterns[i].re.exec(core)
        if (!m) continue
        var parts = {}
        patterns[i].order.forEach(function (n, k) { parts[n] = m[k + 1] })
        out = patterns[i].out.replace(/\{(\d+)\}/g, function (_, n) { var v = parts[n] == null ? '' : parts[n]; return tr(v, (depth || 0) + 1) || v })
      }
    }
    cache.set(core, out)
    // For checking coverage: with td.i18n.miss set, untranslated text is collected in window.TDi18nMiss.
    if (out == null && !depth && window.TDi18nMiss) window.TDi18nMiss.add(core)
    return out
  }
  var keepSpace = function (orig, out) { return orig.match(/^\s*/)[0] + out + orig.match(/\s*$/)[0] }

  var ATTRS = ['placeholder', 'title', 'aria-label']
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1 }
  var BLOCKS = 'p,li,h1,h2,h3,h4,td,th,dt,dd,figcaption,summary,blockquote'
  function skipped(el) { return !el || SKIP[el.nodeName] || (el.closest && el.closest('[data-noi18n]')) }

  function textNode(n) {
    var st = n.__i18n
    if (st && n.nodeValue === st.out) return
    var src = n.nodeValue
    var t = tr(src)
    var out = t == null ? src : keepSpace(src, t)
    n.__i18n = { out: out }
    if (out !== src) n.nodeValue = out
  }
  function attrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i]
      if (!el.hasAttribute || !el.hasAttribute(a)) continue
      var v = el.getAttribute(a)
      var seen = el.__i18nA || (el.__i18nA = {})
      if (seen[a] === v) continue
      var t = tr(v)
      seen[a] = t == null ? v : t
      if (t != null && t !== v) el.setAttribute(a, t)
    }
  }
  /** Guide pages: a whole paragraph (with its links and bold text) is swapped in one piece. */
  function blocks(root) {
    if (!dict.h || !root.querySelectorAll) return
    var list = root.querySelectorAll(BLOCKS)
    for (var i = 0; i < list.length; i++) {
      var el = list[i]
      if (el.__i18nH || skipped(el) || !el.closest('[data-i18n-html]')) continue
      var key = norm(el.innerHTML)
      if (Object.prototype.hasOwnProperty.call(dict.h, key)) { el.innerHTML = dict.h[key]; el.__i18nH = 1 }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { if (!skipped(root.parentElement)) textNode(root); return }
    if (root.nodeType !== 1 || skipped(root)) return
    blocks(root)
    attrs(root)
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return n.nodeType === 1 && (SKIP[n.nodeName] || n.hasAttribute('data-noi18n')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT },
    })
    for (var n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) textNode(n); else attrs(n) }
  }
  function start() {
    document.documentElement.lang = lang
    walk(document.body)
    var t = tr(document.title)
    if (t) document.title = t
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i]
        if (m.type === 'characterData') { if (!skipped(m.target.parentElement)) textNode(m.target) }
        else if (m.type === 'attributes') { if (!skipped(m.target)) attrs(m.target) }
        else for (var k = 0; k < m.addedNodes.length; k++) walk(m.addedNodes[k])
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  }
  var show = function () { document.documentElement.style.visibility = '' }

  window.TDi18n = {
    lang: lang,
    langs: LANGS,
    /** Translate one piece of text in code (canvas drawings, alerts). Returns the English when unknown. */
    t: function (s) { return (dict && tr(s)) || s },
    set: function (code) {
      if (!known(code) || code === lang) return
      try { localStorage.setItem(KEY, code) } catch (e) { /* private window */ }
      location.reload()
    },
  }

  /** Guide pages have no app code, so the language menu is added here. App pages draw their own. */
  function picker() {
    var slot = document.querySelector('[data-i18n-picker]')
    if (!slot) return
    var sel = document.createElement('select')
    sel.className = 'lang-pick'
    sel.setAttribute('aria-label', 'Language')
    sel.setAttribute('data-noi18n', '')
    LANGS.forEach(function (l) { var o = document.createElement('option'); o.value = l[0]; o.textContent = l[1]; if (l[0] === lang) o.selected = true; sel.appendChild(o) })
    sel.addEventListener('change', function () { window.TDi18n.set(sel.value) })
    slot.appendChild(sel)
  }
  var ready = function (fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn() }
  ready(picker)
  if (lang === 'en') return

  // Hide the page for a moment so English does not flash before the translation arrives.
  document.documentElement.style.visibility = 'hidden'
  var timer = setTimeout(show, 1500)
  fetch('/i18n/' + lang + '.json?v=' + (window.TD_I18N_V || '1'))
    .then(function (r) { if (!r.ok) throw new Error('no dictionary'); return r.json() })
    .then(function (d) { dict = d; compile(d); ready(function () { start(); clearTimeout(timer); show() }) })
    .catch(function () { clearTimeout(timer); show() })
})()
