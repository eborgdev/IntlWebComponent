/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const standaloneScriptCode = `/**
 * Standalone HTML5 & Plain JS Web Component for Webpage Translation
 * Compliant with W3C Custom Elements and Intl API standards.
 * Zero external dependencies.
 */

// Formatter cache for performance
const intlCache = {
  num: new Map(),
  dt: new Map(),
  rel: new Map(),
  plu: new Map(),
  list: new Map(),
  dn: new Map(),

  getNumberFormat(locale, options) {
    const k = locale + ':' + JSON.stringify(options || {});
    if (!this.num.has(k)) this.num.set(k, new Intl.NumberFormat(locale, options));
    return this.num.get(k);
  },
  getDateTimeFormat(locale, options) {
    const k = locale + ':' + JSON.stringify(options || {});
    if (!this.dt.has(k)) this.dt.set(k, new Intl.DateTimeFormat(locale, options));
    return this.dt.get(k);
  },
  getRelativeTimeFormat(locale, options) {
    const k = locale + ':' + JSON.stringify(options || {});
    if (!this.rel.has(k)) this.rel.set(k, new Intl.RelativeTimeFormat(locale, options));
    return this.rel.get(k);
  },
  getPluralRules(locale, options) {
    const k = locale + ':' + JSON.stringify(options || {});
    if (!this.plu.has(k)) this.plu.set(k, new Intl.PluralRules(locale, options));
    return this.plu.get(k);
  },
  getListFormat(locale, options) {
    const k = locale + ':' + JSON.stringify(options || {});
    if (!this.list.has(k)) this.list.set(k, new Intl.ListFormat(locale, options));
    return this.list.get(k);
  },
  getDisplayNames(locale, options) {
    const k = locale + ':' + JSON.stringify(options || {});
    if (!this.dn.has(k)) this.dn.set(k, new Intl.DisplayNames(locale, options));
    return this.dn.get(k);
  }
};

const RTL_SET = new Set(['ar', 'fa', 'he', 'ur', 'ps', 'yi']);
function isRtl(loc) {
  if (!loc) return false;
  try {
    const l = new Intl.Locale(loc);
    if (l.textInfo && l.textInfo.direction) return l.textInfo.direction === 'rtl';
  } catch {}
  return RTL_SET.has(loc.split('-')[0].toLowerCase());
}

export class I18nEngine {
  constructor(initialLocale = 'en', fallback = 'en') {
    this.translations = {};
    this.currentLocale = initialLocale;
    this.fallbackLocale = fallback;
    this.subscribers = new Set();
  }

  addTranslations(locale, dict) {
    const loc = locale.toLowerCase();
    this.translations[loc] = Object.assign(this.translations[loc] || {}, dict);
  }

  setLocale(locale) {
    if (!locale || locale === this.currentLocale) return;
    this.currentLocale = locale;
    this.subscribers.forEach(cb => cb(locale));
  }

  subscribe(cb) {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  resolveKey(obj, path) {
    if (!obj || typeof obj !== 'object') return undefined;
    if (path in obj) return obj[path];
    const parts = path.split('.');
    let cur = obj;
    for (const p of parts) {
      if (!cur || typeof cur !== 'object') return undefined;
      cur = cur[p];
    }
    return cur;
  }

  findPlural(dict, key, count, locale) {
    const cat = intlCache.getPluralRules(locale).select(count);
    const exact = this.resolveKey(dict, key + '_' + count);
    if (typeof exact === 'string') return exact;
    const byCat = this.resolveKey(dict, key + '_' + cat);
    if (typeof byCat === 'string') return byCat;
    const nested = this.resolveKey(dict, key);
    if (nested && typeof nested === 'object') {
      if (typeof nested[count] === 'string') return nested[count];
      if (typeof nested[cat] === 'string') return nested[cat];
      if (typeof nested.other === 'string') return nested.other;
    }
    const other = this.resolveKey(dict, key + '_other');
    if (typeof other === 'string') return other;
    return undefined;
  }

  t(key, params, options) {
    if (!key) return '';
    const loc = (options && options.locale) || this.currentLocale;
    const fb = (options && options.fallbackLocale) || this.fallbackLocale;
    const curDict = this.translations[loc.toLowerCase()] || {};
    const fbDict = this.translations[fb.toLowerCase()] || {};

    let val;
    const count = options && typeof options.count === 'number' ? options.count : (params && typeof params.count === 'number' ? params.count : undefined);
    if (typeof count === 'number') {
      val = this.findPlural(curDict, key, count, loc);
      if (val === undefined) val = this.findPlural(fbDict, key, count, fb);
    }
    if (val === undefined) val = this.resolveKey(curDict, key);
    if (val === undefined) val = this.resolveKey(fbDict, key);
    if (val === undefined) val = options && options.defaultValue !== undefined ? options.defaultValue : key;

    if (typeof val !== 'string') {
      if (val && typeof val === 'object' && typeof val.other === 'string') val = val.other;
      else return String(val);
    }

    if (!params && !val.includes('{')) return val;
    const p = Object.assign({}, params);
    if (count !== undefined && p.count === undefined) p.count = count;

    return val.replace(/\\{([a-zA-Z0-9_]+)(?::([a-zA-Z0-9_]+))?(?::([^}]+))?\\}/g, (m, name, fmt, arg) => {
      if (!(name in p)) return m;
      const v = p[name];
      if (v === null || v === undefined) return '';

      if (fmt) {
        switch (fmt.toLowerCase()) {
          case 'number': return intlCache.getNumberFormat(loc).format(Number(v));
          case 'currency': return intlCache.getNumberFormat(loc, { style: 'currency', currency: arg || 'USD' }).format(Number(v));
          case 'percent': return intlCache.getNumberFormat(loc, { style: 'percent' }).format(Number(v));
          case 'date': return intlCache.getDateTimeFormat(loc, { dateStyle: arg || 'medium' }).format(v instanceof Date ? v : new Date(v));
          case 'datetime': return intlCache.getDateTimeFormat(loc, { dateStyle: 'medium', timeStyle: 'short' }).format(v instanceof Date ? v : new Date(v));
          case 'relative': return intlCache.getRelativeTimeFormat(loc, { numeric: 'auto' }).format(Number(v), arg || 'day');
          case 'list': return Array.isArray(v) ? intlCache.getListFormat(loc).format(v) : String(v);
        }
      }
      if (v instanceof Date) return intlCache.getDateTimeFormat(loc, { dateStyle: 'medium' }).format(v);
      if (typeof v === 'number' && (name === 'count' || name === 'amount')) return intlCache.getNumberFormat(loc).format(v);
      return String(v);
    });
  }
}

export const i18n = new I18nEngine('en', 'en');
export const t = (key, params, options) => i18n.t(key, params, options);

if (typeof window !== 'undefined') {
  window.i18n = i18n;
  window.t = t;
}

export class I18nProvider extends HTMLElement {
  static get observedAttributes() {
    return ['locale', 'fallback-locale', 'target', 'controls', 'storage-key'];
  }

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
    this.observer = null;
    this.isApplying = false;
  }

  connectedCallback() {
    this.readEmbedded();
    const storageKey = this.getAttribute('storage-key') || 'i18n_locale';
    const stored = storageKey ? localStorage.getItem(storageKey) : null;
    const initial = this.getAttribute('locale') || stored || (this.hasAttribute('auto-detect') ? navigator.language : null) || 'en';
    i18n.fallbackLocale = this.getAttribute('fallback-locale') || 'en';
    i18n.locale = initial;

    this.unsub = i18n.subscribe((loc) => {
      if (this.getAttribute('locale') !== loc) this.setAttribute('locale', loc);
      this.syncHtml(loc);
      this.renderControls();
      this.translateAll();
      this.dispatchEvent(new CustomEvent('i18n:localechange', { bubbles: true, composed: true, detail: { locale: loc, dir: isRtl(loc) ? 'rtl' : 'ltr' } }));
    });

    this.renderControls();
    this.syncHtml(initial);
    this.observeTarget();
    this.translateAll();
  }

  disconnectedCallback() {
    if (this.observer) this.observer.disconnect();
    if (this.unsub) this.unsub();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal) return;
    if (name === 'locale' && newVal) i18n.setLocale(newVal);
    else if (name === 'fallback-locale' && newVal) i18n.fallbackLocale = newVal;
    else if (name === 'target') { this.observeTarget(); this.translateAll(); }
    else if (name === 'controls') this.renderControls();
  }

  readEmbedded() {
    this.querySelectorAll('script[type="application/json"]').forEach(s => {
      try {
        const json = JSON.parse(s.textContent || '{}');
        const lang = s.getAttribute('data-locale') || s.getAttribute('lang');
        if (lang) i18n.addTranslations(lang, json);
        else for (const [k, v] of Object.entries(json)) i18n.addTranslations(k, v);
      } catch (e) {}
    });
  }

  getTarget() {
    const sel = this.getAttribute('target');
    return (sel ? document.querySelector(sel) : null) || document.body || document.documentElement;
  }

  syncHtml(loc) {
    const rtl = isRtl(loc);
    document.documentElement.lang = loc;
    document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr');
  }

  observeTarget() {
    if (this.observer) this.observer.disconnect();
    const target = this.getTarget();
    if (!target) return;

    this.observer = new MutationObserver(mutations => {
      if (this.isApplying) return;
      const toTranslate = [];
      mutations.forEach(m => {
        if (m.type === 'childList') {
          m.addedNodes.forEach(node => {
            if (node.nodeType === 1 && !this.contains(node)) {
              if (this.isTranslatable(node)) toTranslate.push(node);
              node.querySelectorAll('[data-i18n], [data-i18n-attr], [data-i18n-placeholder], [data-i18n-title], [data-i18n-aria-label]').forEach(c => toTranslate.push(c));
            }
          });
        } else if (m.type === 'attributes' && m.attributeName.startsWith('data-i18n') && !this.contains(m.target)) {
          toTranslate.push(m.target);
        }
      });
      if (toTranslate.length) {
        this.isApplying = true;
        try { toTranslate.forEach(el => this.translateElement(el)); }
        finally { this.isApplying = false; }
      }
    });

    this.observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-i18n', 'data-i18n-params', 'data-i18n-attr', 'data-i18n-placeholder', 'data-i18n-title', 'data-i18n-aria-label'] });
  }

  isTranslatable(el) {
    return el.hasAttribute('data-i18n') || el.hasAttribute('data-i18n-attr') || el.hasAttribute('data-i18n-placeholder') || el.hasAttribute('data-i18n-title') || el.hasAttribute('data-i18n-aria-label');
  }

  translateAll() {
    const target = this.getTarget();
    if (!target) return;
    this.isApplying = true;
    try {
      target.querySelectorAll('[data-i18n], [data-i18n-attr], [data-i18n-placeholder], [data-i18n-title], [data-i18n-aria-label]').forEach(el => {
        if (!this.contains(el)) this.translateElement(el);
      });
    } finally {
      this.isApplying = false;
    }
  }

  translateElement(el) {
    let params = {};
    const raw = el.getAttribute('data-i18n-params');
    if (raw) { try { params = JSON.parse(raw); } catch (e) {} }

    // Read data-i18n-param-*
    for (const a of Array.from(el.attributes)) {
      if (a.name.startsWith('data-i18n-param-')) {
        params[a.name.slice(16)] = a.value;
      }
    }

    if (el.hasAttribute('data-i18n')) {
      const key = el.getAttribute('data-i18n');
      const val = i18n.t(key, params);
      if (el.hasAttribute('data-i18n-html')) el.innerHTML = val;
      else el.textContent = val;
    }

    if (el.hasAttribute('data-i18n-attr')) {
      el.getAttribute('data-i18n-attr').split(',').forEach(pair => {
        const [a, k] = pair.split(':').map(s => s.trim());
        if (a && k) el.setAttribute(a, i18n.t(k, params));
      });
    }

    ['placeholder', 'title', 'aria-label', 'alt'].forEach(attr => {
      const k = el.getAttribute('data-i18n-' + attr);
      if (k) el.setAttribute(attr, i18n.t(k, params));
    });
  }

  renderControls() {
    if (!this.hasAttribute('controls')) {
      this.shadow.innerHTML = '<slot></slot>';
      return;
    }
    const loc = i18n.currentLocale;
    const locales = Object.keys(i18n.translations);
    this.shadow.innerHTML = \`
      <style>
        :host { display: inline-block; font-family: system-ui, sans-serif; font-size: 13px; }
        .bar { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
        select { border: none; background: transparent; font: inherit; cursor: pointer; outline: none; }
        .tag { font-size: 10px; font-weight: 700; background: #f1f5f9; padding: 2px 5px; border-radius: 4px; }
      </style>
      <div class="bar">
        <span>🌐</span>
        <select id="sel">
          \${locales.map(l => \`<option value="\${l}" \${l === loc ? 'selected' : ''}>\${l.toUpperCase()}</option>\`).join('')}
        </select>
        <span class="tag">\${isRtl(loc) ? 'RTL' : 'LTR'}</span>
      </div>
      <slot></slot>
    \`;
    const sel = this.shadow.getElementById('sel');
    if (sel) sel.onchange = (e) => i18n.setLocale(e.target.value);
  }

  t(k, p, o) { return i18n.t(k, p, o); }
  setLocale(l) { i18n.setLocale(l); }
}

if (typeof customElements !== 'undefined' && !customElements.get('i18n-provider')) {
  customElements.define('i18n-provider', I18nProvider);
}
`;
