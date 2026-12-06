/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TranslationParams {
  [key: string]: any;
}

export interface TranslationOptions {
  defaultValue?: string;
  count?: number;
  locale?: string;
  fallbackLocale?: string;
  currency?: string;
  dateStyle?: 'full' | 'long' | 'medium' | 'short';
  timeStyle?: 'full' | 'long' | 'medium' | 'short';
  escapeHtml?: boolean;
}

export type TranslationDictionary = Record<string, any>;
export type TranslationsMap = Record<string, TranslationDictionary>;

// Known RTL languages (ISO 639-1 / BCP 47)
const RTL_LANGUAGES = new Set([
  'ar', 'arc', 'bcc', 'bqi', 'ckb', 'dv', 'fa', 'glk', 'he', 'ku', 
  'mzn', 'pnb', 'ps', 'sd', 'ug', 'ur', 'yi'
]);

/**
 * Check if a locale is right-to-left
 */
export function isRtlLocale(locale: string): boolean {
  if (!locale) return false;
  try {
    // Modern Intl.Locale getTextInfo check if available
    const intlLocale = new Intl.Locale(locale) as any;
    if (intlLocale.textInfo && intlLocale.textInfo.direction) {
      return intlLocale.textInfo.direction === 'rtl';
    }
    if (intlLocale.getTextInfo) {
      return intlLocale.getTextInfo().direction === 'rtl';
    }
  } catch {
    // fallback to language code check
  }
  const langCode = locale.split('-')[0].toLowerCase();
  return RTL_LANGUAGES.has(langCode);
}

/**
 * Cache for Intl formatters for high performance
 */
class IntlCache {
  private numberFormatters = new Map<string, Intl.NumberFormat>();
  private dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();
  private relativeTimeFormatters = new Map<string, Intl.RelativeTimeFormat>();
  private pluralRules = new Map<string, Intl.PluralRules>();
  private listFormatters = new Map<string, Intl.ListFormat>();
  private displayNames = new Map<string, Intl.DisplayNames>();

  getNumberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
    const key = `${locale}:${JSON.stringify(options || {})}`;
    if (!this.numberFormatters.has(key)) {
      this.numberFormatters.set(key, new Intl.NumberFormat(locale, options));
    }
    return this.numberFormatters.get(key)!;
  }

  getDateTimeFormat(locale: string, options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = `${locale}:${JSON.stringify(options || {})}`;
    if (!this.dateTimeFormatters.has(key)) {
      this.dateTimeFormatters.set(key, new Intl.DateTimeFormat(locale, options));
    }
    return this.dateTimeFormatters.get(key)!;
  }

  getRelativeTimeFormat(locale: string, options?: Intl.RelativeTimeFormatOptions): Intl.RelativeTimeFormat {
    const key = `${locale}:${JSON.stringify(options || {})}`;
    if (!this.relativeTimeFormatters.has(key)) {
      this.relativeTimeFormatters.set(key, new Intl.RelativeTimeFormat(locale, options));
    }
    return this.relativeTimeFormatters.get(key)!;
  }

  getPluralRules(locale: string, options?: Intl.PluralRulesOptions): Intl.PluralRules {
    const key = `${locale}:${JSON.stringify(options || {})}`;
    if (!this.pluralRules.has(key)) {
      this.pluralRules.set(key, new Intl.PluralRules(locale, options));
    }
    return this.pluralRules.get(key)!;
  }

  getListFormat(locale: string, options?: Intl.ListFormatOptions): Intl.ListFormat {
    const key = `${locale}:${JSON.stringify(options || {})}`;
    if (!this.listFormatters.has(key)) {
      this.listFormatters.set(key, new Intl.ListFormat(locale, options));
    }
    return this.listFormatters.get(key)!;
  }

  getDisplayNames(locale: string, options: Intl.DisplayNamesOptions): Intl.DisplayNames {
    const key = `${locale}:${JSON.stringify(options)}`;
    if (!this.displayNames.has(key)) {
      this.displayNames.set(key, new Intl.DisplayNames(locale, options));
    }
    return this.displayNames.get(key)!;
  }
}

export const intlCache = new IntlCache();

/**
 * Standard I18n Engine implementation adhering to modern Intl standards
 */
export class I18nEngine {
  private translations: TranslationsMap = {};
  private currentLocale: string = 'en';
  private fallbackLocale: string = 'en';
  private subscribers = new Set<(locale: string) => void>();

  constructor(initialLocale: string = 'en', fallback: string = 'en') {
    this.currentLocale = initialLocale;
    this.fallbackLocale = fallback;
  }

  /**
   * Register translations for a locale
   */
  addTranslations(locale: string, dict: TranslationDictionary): void {
    const normalized = locale.toLowerCase();
    this.translations[normalized] = {
      ...(this.translations[normalized] || {}),
      ...dict,
    };
  }

  /**
   * Set entire translations map
   */
  setTranslations(map: TranslationsMap): void {
    this.translations = {};
    for (const [loc, dict] of Object.entries(map)) {
      this.addTranslations(loc, dict);
    }
  }

  /**
   * Retrieve translations dictionary for a locale
   */
  getTranslations(locale: string): TranslationDictionary {
    return this.translations[locale.toLowerCase()] || {};
  }

  /**
   * Get all registered locales
   */
  getAvailableLocales(): string[] {
    return Object.keys(this.translations);
  }

  get locale(): string {
    return this.currentLocale;
  }

  set locale(newLocale: string) {
    this.setLocale(newLocale);
  }

  get fallback(): string {
    return this.fallbackLocale;
  }

  set fallback(newFallback: string) {
    this.fallbackLocale = newFallback;
  }

  setLocale(newLocale: string): void {
    if (!newLocale || newLocale === this.currentLocale) return;
    this.currentLocale = newLocale;
    this.subscribers.forEach((cb) => cb(newLocale));
  }

  subscribe(cb: (locale: string) => void): () => void {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  /**
   * Resolve nested key (e.g. 'nav.home' or 'user.profile.title')
   */
  private resolveKey(obj: any, path: string): any {
    if (!obj || typeof obj !== 'object') return undefined;
    if (path in obj) return obj[path];

    const parts = path.split('.');
    let current = obj;
    for (const part of parts) {
      if (current === null || current === undefined || typeof current !== 'object') {
        return undefined;
      }
      current = current[part];
    }
    return current;
  }

  /**
   * Pluralized key lookup using Intl.PluralRules
   */
  private findPluralKey(dict: any, key: string, count: number, locale: string): string | undefined {
    const pluralRules = intlCache.getPluralRules(locale);
    const category = pluralRules.select(count); // 'zero' | 'one' | 'two' | 'few' | 'many' | 'other'

    // 1. Check exact numeric match first: e.g. "items_0" or "items.0"
    const exactNumericKey = `${key}_${count}`;
    const exactMatch = this.resolveKey(dict, exactNumericKey);
    if (typeof exactMatch === 'string') return exactMatch;

    // 2. Check category with underscore: e.g. "items_one", "items_other", "items_zero"
    const categoryKey = `${key}_${category}`;
    const catMatch = this.resolveKey(dict, categoryKey);
    if (typeof catMatch === 'string') return catMatch;

    // 3. Check nested category object: e.g. items: { one: "...", other: "..." }
    const nestedObj = this.resolveKey(dict, key);
    if (nestedObj && typeof nestedObj === 'object') {
      if (typeof nestedObj[count] === 'string') return nestedObj[count];
      if (typeof nestedObj[category] === 'string') return nestedObj[category];
      if (typeof nestedObj.other === 'string') return nestedObj.other;
    }

    // 4. Check fallback to '_other'
    const otherKey = `${key}_other`;
    const otherMatch = this.resolveKey(dict, otherKey);
    if (typeof otherMatch === 'string') return otherMatch;

    return undefined;
  }

  /**
   * Main translation function 't'
   * Supports:
   * - Plural rules (Intl.PluralRules)
   * - Token interpolation: {name}, {count}
   * - Intl formatters in tokens: {price:currency:USD}, {count:number}, {date:date:short}, {time:relative}, {items:list}
   */
  t(key: string, params?: TranslationParams, options?: TranslationOptions): string {
    if (!key) return '';

    const activeLocale = options?.locale || this.currentLocale;
    const fallback = options?.fallbackLocale || this.fallbackLocale;

    const currentDict = this.translations[activeLocale.toLowerCase()] || {};
    const fallbackDict = this.translations[fallback.toLowerCase()] || {};

    let template: any = undefined;

    // Handle Pluralization if 'count' is provided in params or options
    const count = options?.count ?? params?.count;
    if (typeof count === 'number') {
      template = this.findPluralKey(currentDict, key, count, activeLocale);
      if (template === undefined) {
        template = this.findPluralKey(fallbackDict, key, count, fallback);
      }
    }

    // Standard key lookup
    if (template === undefined) {
      template = this.resolveKey(currentDict, key);
    }
    if (template === undefined) {
      template = this.resolveKey(fallbackDict, key);
    }

    // If still not found, check defaultValue or fallback to key
    if (template === undefined || template === null) {
      template = options?.defaultValue !== undefined ? options.defaultValue : key;
    }

    if (typeof template !== 'string') {
      // If the template is an object with 'other', use it
      if (template && typeof template === 'object') {
        if (typeof template.other === 'string') {
          template = template.other;
        } else {
          return String(template);
        }
      } else {
        return String(template);
      }
    }

    // Interpolation & Intl Token Formatting
    return this.interpolate(template, params, activeLocale, options);
  }

  /**
   * Interpolate values with Intl formatting support
   */
  private interpolate(
    template: string,
    params?: TranslationParams,
    locale: string = this.currentLocale,
    options?: TranslationOptions
  ): string {
    if (!params && !template.includes('{')) return template;

    const mergedParams: Record<string, any> = { ...params };
    if (options?.count !== undefined && mergedParams.count === undefined) {
      mergedParams.count = options.count;
    }

    // Replace {placeholder} or {placeholder:formatter:options}
    return template.replace(/\{([a-zA-Z0-9_]+)(?::([a-zA-Z0-9_]+))?(?::([^}]+))?\}/g, (match, paramName, formatType, formatArg) => {
      if (!(paramName in mergedParams)) {
        return match; // Keep unresolved tokens
      }

      const val = mergedParams[paramName];
      if (val === null || val === undefined) return '';

      // Format according to formatType if provided
      if (formatType) {
        switch (formatType.toLowerCase()) {
          case 'number':
            return intlCache.getNumberFormat(locale).format(Number(val));
          
          case 'currency': {
            const currencyCode = formatArg || options?.currency || 'USD';
            return intlCache.getNumberFormat(locale, {
              style: 'currency',
              currency: currencyCode,
            }).format(Number(val));
          }

          case 'percent':
            return intlCache.getNumberFormat(locale, {
              style: 'percent',
              maximumFractionDigits: formatArg ? parseInt(formatArg, 10) : 1,
            }).format(Number(val));

          case 'date': {
            const dateVal = val instanceof Date ? val : new Date(val);
            const style = (formatArg as any) || options?.dateStyle || 'medium';
            return intlCache.getDateTimeFormat(locale, { dateStyle: style }).format(dateVal);
          }

          case 'time': {
            const timeVal = val instanceof Date ? val : new Date(val);
            const style = (formatArg as any) || options?.timeStyle || 'short';
            return intlCache.getDateTimeFormat(locale, { timeStyle: style }).format(timeVal);
          }

          case 'datetime': {
            const dtVal = val instanceof Date ? val : new Date(val);
            return intlCache.getDateTimeFormat(locale, {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(dtVal);
          }

          case 'relative': {
            // formatArg can be unit e.g. 'day', 'hour', 'minute', or dynamic diff
            const numericVal = Number(val);
            const unit = (formatArg as Intl.RelativeTimeFormatUnit) || 'day';
            return intlCache.getRelativeTimeFormat(locale, { numeric: 'auto' }).format(numericVal, unit);
          }

          case 'list': {
            if (Array.isArray(val)) {
              const listType = (formatArg as Intl.ListFormatType) || 'conjunction';
              return intlCache.getListFormat(locale, { style: 'long', type: listType }).format(val);
            }
            return String(val);
          }

          default:
            return String(val);
        }
      }

      // If value is a Date and no formatType specified, use default date formatting
      if (val instanceof Date) {
        return intlCache.getDateTimeFormat(locale, { dateStyle: 'medium' }).format(val);
      }

      // If value is a number and named count/price/amount, format with NumberFormat
      if (typeof val === 'number' && (paramName === 'count' || paramName === 'total' || paramName === 'amount')) {
        return intlCache.getNumberFormat(locale).format(val);
      }

      return String(val);
    });
  }

  /**
   * Helper: Format number directly
   */
  formatNumber(value: number, options?: Intl.NumberFormatOptions, locale?: string): string {
    return intlCache.getNumberFormat(locale || this.currentLocale, options).format(value);
  }

  /**
   * Helper: Format currency directly
   */
  formatCurrency(value: number, currency: string = 'USD', locale?: string): string {
    return intlCache.getNumberFormat(locale || this.currentLocale, {
      style: 'currency',
      currency,
    }).format(value);
  }

  /**
   * Helper: Format date directly
   */
  formatDate(date: Date | number | string, options?: Intl.DateTimeFormatOptions, locale?: string): string {
    const d = date instanceof Date ? date : new Date(date);
    return intlCache.getDateTimeFormat(locale || this.currentLocale, options).format(d);
  }

  /**
   * Helper: Format relative time
   */
  formatRelativeTime(value: number, unit: Intl.RelativeTimeFormatUnit, locale?: string): string {
    return intlCache.getRelativeTimeFormat(locale || this.currentLocale, { numeric: 'auto' }).format(value, unit);
  }

  /**
   * Helper: Format list of strings
   */
  formatList(list: string[], options?: Intl.ListFormatOptions, locale?: string): string {
    return intlCache.getListFormat(locale || this.currentLocale, options).format(list);
  }

  /**
   * Get localized language name (e.g. "Spanish" -> "Español")
   */
  getLanguageName(targetLocale: string, displayLocale?: string): string {
    try {
      const dn = intlCache.getDisplayNames(displayLocale || this.currentLocale, { type: 'language' });
      return dn.of(targetLocale) || targetLocale;
    } catch {
      return targetLocale;
    }
  }
}

// Global default singleton engine
export const i18n = new I18nEngine('en', 'en');

/**
 * Standard translation function 't'
 */
export const t = (key: string, params?: TranslationParams, options?: TranslationOptions): string => {
  return i18n.t(key, params, options);
};

// Expose on global window object as well for plain JS usage
if (typeof window !== 'undefined') {
  (window as any).t = t;
  (window as any).i18n = i18n;
}
