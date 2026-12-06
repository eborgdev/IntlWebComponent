/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  i18n,
  t,
  isRtlLocale,
  intlCache,
  TranslationDictionary,
  TranslationParams,
  TranslationOptions,
} from './i18n-core.ts';
import { defaultTranslations } from './i18n-locales.ts';

// Preload standard default translations into the engine
i18n.setTranslations(defaultTranslations);

/**
 * Modern HTML5 & CSS Custom Element Web Component for Webpage Translations
 * 
 * Usage:
 * <i18n-provider locale="en" fallback-locale="en" target="body" controls></i18n-provider>
 * 
 * In HTML:
 * <h1 data-i18n="hero.headline">Headline</h1>
 * <input data-i18n-placeholder="demo.search_placeholder" data-i18n-aria-label="demo.search_aria" />
 * <button data-i18n-attr="title:demo.tooltip_refresh,aria-label:demo.tooltip_refresh">...</button>
 * <p data-i18n="plurals.items" data-i18n-params='{"count": 3}'></p>
 * 
 * In dynamic JS:
 * import { t } from './i18n-provider.js';
 * alert(t('hero.headline'));
 */
export class I18nProvider extends HTMLElement {
  static get observedAttributes() {
    return ['locale', 'fallback-locale', 'target', 'controls', 'storage-key'];
  }

  private shadow: ShadowRoot;
  private observer: MutationObserver | null = null;
  private isApplyingTranslations = false;
  private unsubscribeEngine: (() => void) | null = null;
  private targetEl: HTMLElement | null = null;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.readEmbeddedDictionaries();

    // Determine initial locale
    const storageKey = this.getAttribute('storage-key') || 'i18n_active_locale';
    const storedLocale = storageKey ? localStorage.getItem(storageKey) : null;
    const autoDetect = this.hasAttribute('auto-detect');
    const browserLang = autoDetect && typeof navigator !== 'undefined' ? navigator.language : null;
    const initialLocale = this.getAttribute('locale') || storedLocale || browserLang || 'en';
    const fallback = this.getAttribute('fallback-locale') || 'en';

    i18n.fallback = fallback;
    i18n.locale = initialLocale;

    // Listen to engine locale changes
    this.unsubscribeEngine = i18n.subscribe((newLocale) => {
      if (this.getAttribute('locale') !== newLocale) {
        this.setAttribute('locale', newLocale);
      }
      this.syncDocumentAndTarget();
      this.renderUI();
      this.translateTarget();
      this.dispatchChangeEvent(newLocale);
    });

    this.renderUI();
    this.attachDomObserver();
    this.syncDocumentAndTarget();
    this.translateTarget();
  }

  disconnectedCallback() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.unsubscribeEngine) {
      this.unsubscribeEngine();
      this.unsubscribeEngine = null;
    }
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    if (oldValue === newValue) return;

    if (name === 'locale' && newValue) {
      if (i18n.locale !== newValue) {
        i18n.locale = newValue;
      }
      const storageKey = this.getAttribute('storage-key') || 'i18n_active_locale';
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, newValue);
        } catch {
          // ignore quota or iframe sandbox restrictions
        }
      }
    } else if (name === 'fallback-locale' && newValue) {
      i18n.fallback = newValue;
    } else if (name === 'target') {
      this.attachDomObserver();
      this.translateTarget();
    } else if (name === 'controls') {
      this.renderUI();
    }
  }

  /**
   * Reads translation dictionaries optionally embedded inside the web component:
   * e.g. <script type="application/json" slot="translations">{ "en": {...} }</script>
   */
  private readEmbeddedDictionaries() {
    const scripts = this.querySelectorAll<HTMLScriptElement>('script[type="application/json"]');
    scripts.forEach((script) => {
      try {
        const json = JSON.parse(script.textContent || '{}');
        const lang = script.getAttribute('data-locale') || script.getAttribute('lang');
        if (lang) {
          this.addTranslations(lang, json);
        } else if (typeof json === 'object') {
          // Check if top-level keys are locale codes (e.g. { "en": {...}, "es": {...} })
          for (const [k, v] of Object.entries(json)) {
            if (typeof v === 'object' && v !== null) {
              this.addTranslations(k, v as TranslationDictionary);
            }
          }
        }
      } catch (err) {
        console.warn('[i18n-provider] Failed to parse embedded JSON script:', err);
      }
    });
  }

  /**
   * Get the DOM target container (defaults to document.body)
   */
  private getTargetElement(): HTMLElement {
    const selector = this.getAttribute('target');
    if (selector) {
      const found = document.querySelector<HTMLElement>(selector);
      if (found) return found;
    }
    return document.body || document.documentElement;
  }

  /**
   * Synchronize document.documentElement lang, dir, and custom classes
   */
  private syncDocumentAndTarget() {
    const current = i18n.locale;
    const isRtl = isRtlLocale(current);
    const dir = isRtl ? 'rtl' : 'ltr';

    if (document.documentElement) {
      document.documentElement.lang = current;
      document.documentElement.setAttribute('dir', dir);
      document.documentElement.classList.toggle('rtl', isRtl);
      document.documentElement.classList.toggle('ltr', !isRtl);
    }

    const target = this.getTargetElement();
    if (target && target !== document.body && target !== document.documentElement) {
      target.setAttribute('dir', dir);
      target.setAttribute('lang', current);
    }
  }

  /**
   * Attach MutationObserver to detect DOM element insertions & attribute updates
   */
  private attachDomObserver() {
    if (this.observer) {
      this.observer.disconnect();
    }

    this.targetEl = this.getTargetElement();
    if (!this.targetEl) return;

    this.observer = new MutationObserver((mutations) => {
      if (this.isApplyingTranslations) return;

      let shouldTranslate = false;
      const elementsToTranslate: HTMLElement[] = [];

      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const el = node as HTMLElement;
              // Don't translate our own shadow DOM or internal UI
              if (this.contains(el)) return;
              if (this.isTranslatable(el)) {
                elementsToTranslate.push(el);
              }
              const childMatches = el.querySelectorAll<HTMLElement>(
                '[data-i18n], [data-i18n-attr], [data-i18n-placeholder], [data-i18n-title], [data-i18n-aria-label], [data-i18n-alt], [data-i18n-value]'
              );
              childMatches.forEach((child) => elementsToTranslate.push(child));
            }
          });
        } else if (mutation.type === 'attributes') {
          const target = mutation.target as HTMLElement;
          if (this.contains(target)) continue;
          if (mutation.attributeName && mutation.attributeName.startsWith('data-i18n')) {
            elementsToTranslate.push(target);
          }
        }
      }

      if (elementsToTranslate.length > 0) {
        this.isApplyingTranslations = true;
        try {
          elementsToTranslate.forEach((el) => this.translateElement(el));
        } finally {
          this.isApplyingTranslations = false;
        }
      }
    });

    this.observer.observe(this.targetEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-i18n',
        'data-i18n-params',
        'data-i18n-attr',
        'data-i18n-placeholder',
        'data-i18n-title',
        'data-i18n-aria-label',
        'data-i18n-alt',
        'data-i18n-value',
      ],
    });
  }

  private isTranslatable(el: HTMLElement): boolean {
    return (
      el.hasAttribute('data-i18n') ||
      el.hasAttribute('data-i18n-attr') ||
      el.hasAttribute('data-i18n-placeholder') ||
      el.hasAttribute('data-i18n-title') ||
      el.hasAttribute('data-i18n-aria-label') ||
      el.hasAttribute('data-i18n-alt') ||
      el.hasAttribute('data-i18n-value')
    );
  }

  /**
   * Translate all configured elements inside the target container
   */
  public translateTarget(): void {
    const target = this.getTargetElement();
    if (!target) return;

    this.isApplyingTranslations = true;
    let translatedCount = 0;

    try {
      const elements = target.querySelectorAll<HTMLElement>(
        '[data-i18n], [data-i18n-attr], [data-i18n-placeholder], [data-i18n-title], [data-i18n-aria-label], [data-i18n-alt], [data-i18n-value]'
      );

      elements.forEach((el) => {
        // Do not process internal web component UI elements
        if (this.contains(el)) return;
        this.translateElement(el);
        translatedCount++;
      });
    } finally {
      this.isApplyingTranslations = false;
    }

    this.dispatchEvent(
      new CustomEvent('i18n:translated', {
        bubbles: true,
        composed: true,
        detail: { count: translatedCount, locale: i18n.locale },
      })
    );
  }

  /**
   * Translate a single DOM element's text content and/or attributes
   */
  public translateElement(el: HTMLElement): void {
    if (!el) return;

    // Parse parameters from dataset or attribute
    let params: TranslationParams = {};
    const rawParams = el.getAttribute('data-i18n-params');
    if (rawParams) {
      try {
        params = JSON.parse(rawParams);
      } catch {
        console.warn('[i18n-provider] Invalid JSON in data-i18n-params:', rawParams, el);
      }
    }

    // Also support individual param attributes e.g. data-i18n-param-name="Jane"
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('data-i18n-param-')) {
        const paramKey = attr.name.slice('data-i18n-param-'.length);
        const val = attr.value;
        // parse numbers if appropriate
        params[paramKey] = isNaN(Number(val)) || val.trim() === '' ? val : Number(val);
      }
    }

    // 1. DOM Content Translation (data-i18n)
    if (el.hasAttribute('data-i18n')) {
      const key = el.getAttribute('data-i18n') || '';
      if (key) {
        const translated = i18n.t(key, params);
        if (el.hasAttribute('data-i18n-html')) {
          el.innerHTML = translated;
        } else {
          el.textContent = translated;
        }
      }
    }

    // 2. Multi-Attribute Translation (data-i18n-attr="placeholder:search_key,title:tip_key")
    if (el.hasAttribute('data-i18n-attr')) {
      const attrDefs = el.getAttribute('data-i18n-attr') || '';
      // Parse format: "attr1:key1,attr2:key2"
      const pairs = attrDefs.split(',').map((p) => p.trim());
      for (const pair of pairs) {
        const [attrName, attrKey] = pair.split(':').map((s) => s.trim());
        if (attrName && attrKey) {
          const translated = i18n.t(attrKey, params);
          el.setAttribute(attrName, translated);
        }
      }
    }

    // 3. Shorthand Attributes
    const shorthands: Array<{ attr: string; keyAttr: string }> = [
      { attr: 'placeholder', keyAttr: 'data-i18n-placeholder' },
      { attr: 'title', keyAttr: 'data-i18n-title' },
      { attr: 'aria-label', keyAttr: 'data-i18n-aria-label' },
      { attr: 'alt', keyAttr: 'data-i18n-alt' },
      { attr: 'value', keyAttr: 'data-i18n-value' },
    ];

    for (const { attr, keyAttr } of shorthands) {
      if (el.hasAttribute(keyAttr)) {
        const key = el.getAttribute(keyAttr);
        if (key) {
          const translated = i18n.t(key, params);
          el.setAttribute(attr, translated);
        }
      }
    }
  }

  /**
   * Dispatch custom localechange event to window and component
   */
  private dispatchChangeEvent(newLocale: string) {
    const isRtl = isRtlLocale(newLocale);
    const detail = {
      locale: newLocale,
      dir: isRtl ? 'rtl' : 'ltr',
      isRtl,
    };

    this.dispatchEvent(new CustomEvent('i18n:localechange', { bubbles: true, composed: true, detail }));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('i18n:localechange', { detail }));
    }
  }

  /**
   * Public API methods
   */
  public t(key: string, params?: TranslationParams, options?: TranslationOptions): string {
    return i18n.t(key, params, options);
  }

  public setLocale(locale: string): void {
    i18n.setLocale(locale);
  }

  public getLocale(): string {
    return i18n.locale;
  }

  public addTranslations(locale: string, dict: TranslationDictionary): void {
    i18n.addTranslations(locale, dict);
    this.renderUI();
    this.translateTarget();
  }

  public getTranslations(locale: string): TranslationDictionary {
    return i18n.getTranslations(locale);
  }

  public getAvailableLocales(): string[] {
    return i18n.getAvailableLocales();
  }

  public formatNumber(val: number, options?: Intl.NumberFormatOptions): string {
    return i18n.formatNumber(val, options);
  }

  public formatDate(d: Date | number | string, options?: Intl.DateTimeFormatOptions): string {
    return i18n.formatDate(d, options);
  }

  public formatRelativeTime(val: number, unit: Intl.RelativeTimeFormatUnit): string {
    return i18n.formatRelativeTime(val, unit);
  }

  public formatList(list: string[], options?: Intl.ListFormatOptions): string {
    return i18n.formatList(list, options);
  }

  /**
   * Render Shadow DOM UI (accessible language switcher when controls attribute is set)
   */
  private renderUI() {
    const hasControls = this.hasAttribute('controls');
    const availableLocales = i18n.getAvailableLocales();
    const activeLocale = i18n.locale;
    const isRtl = isRtlLocale(activeLocale);

    // If controls are not requested, provide a simple slot container
    if (!hasControls) {
      this.shadow.innerHTML = `
        <style>
          :host { display: contents; }
        </style>
        <slot></slot>
      `;
      return;
    }

    // Map locales to native localized names via Intl.DisplayNames
    const localeOptions = availableLocales.map((loc) => {
      let nativeName = loc;
      try {
        const dn = intlCache.getDisplayNames(loc, { type: 'language' });
        nativeName = dn.of(loc) || loc;
        // Capitalize first letter
        nativeName = nativeName.charAt(0).toUpperCase() + nativeName.slice(1);
      } catch {
        nativeName = loc.toUpperCase();
      }
      return { code: loc, name: nativeName };
    });

    this.shadow.innerHTML = `
      <style>
        :host {
          display: inline-block;
          font-family: var(--i18n-font-family, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
          font-size: 14px;
          color: var(--i18n-text-color, #1e293b);
          box-sizing: border-box;
        }

        *, *::before, *::after {
          box-sizing: inherit;
        }

        .i18n-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          background: var(--i18n-bg, #ffffff);
          border: 1px solid var(--i18n-border, #e2e8f0);
          border-radius: 8px;
          box-shadow: var(--i18n-shadow, 0 1px 2px 0 rgba(0, 0, 0, 0.05));
          direction: ${isRtl ? 'rtl' : 'ltr'};
        }

        .i18n-globe {
          width: 16px;
          height: 16px;
          color: var(--i18n-icon-color, #64748b);
          flex-shrink: 0;
        }

        .i18n-select {
          background: transparent;
          border: none;
          color: inherit;
          font-family: inherit;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          outline: none;
          padding: 2px 4px;
          border-radius: 4px;
        }

        .i18n-select:focus-visible {
          box-shadow: 0 0 0 2px #3b82f6;
        }

        .i18n-badge {
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          padding: 2px 6px;
          border-radius: 4px;
          background: var(--i18n-badge-bg, #f1f5f9);
          color: var(--i18n-badge-text, #475569);
          letter-spacing: 0.05em;
        }

        .i18n-direction {
          font-size: 10px;
          font-family: ui-monospace, monospace;
          color: #94a3b8;
          padding: 1px 4px;
          background: #f8fafc;
          border-radius: 3px;
          border: 1px solid #e2e8f0;
        }
      </style>

      <div class="i18n-bar" role="region" aria-label="Language Switcher">
        <svg class="i18n-globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          <path d="M2 12h20"></path>
        </svg>

        <select class="i18n-select" id="locale-select" aria-label="Select Webpage Language">
          ${localeOptions
            .map(
              (opt) => `
            <option value="${opt.code}" ${opt.code === activeLocale ? 'selected' : ''}>
              ${opt.name} (${opt.code.toUpperCase()})
            </option>
          `
            )
            .join('')}
        </select>

        <span class="i18n-badge">${activeLocale}</span>
        <span class="i18n-direction" title="Text Direction">${isRtl ? 'RTL' : 'LTR'}</span>
      </div>

      <slot></slot>
    `;

    const selectEl = this.shadow.getElementById('locale-select') as HTMLSelectElement | null;
    if (selectEl) {
      selectEl.addEventListener('change', (e) => {
        const val = (e.target as HTMLSelectElement).value;
        this.setLocale(val);
      });
    }
  }
}

// Register Custom Element standard definition
if (typeof customElements !== 'undefined' && !customElements.get('i18n-provider')) {
  customElements.define('i18n-provider', I18nProvider);
}

// Also export aliases and core functions
export { t, i18n, isRtlLocale, intlCache };
