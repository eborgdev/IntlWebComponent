/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import './i18n-provider.ts';
import { i18n, t, isRtlLocale, intlCache } from './i18n-core.ts';
import { defaultTranslations } from './i18n-locales.ts';
import { standaloneScriptCode } from './i18n-standalone-code.ts';
import {
  Globe,
  Languages,
  Code2,
  Sparkles,
  BookOpen,
  Plus,
  Trash2,
  Copy,
  Check,
  Play,
  RotateCcw,
  Sliders,
  CheckCircle2,
  FileCode,
  Zap,
  Layers,
  ArrowRight,
  ShieldCheck,
  Cpu,
} from 'lucide-react';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'i18n-provider': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          locale?: string;
          'fallback-locale'?: string;
          target?: string;
          controls?: boolean | string;
          'storage-key'?: string;
          'auto-detect'?: boolean | string;
        },
        HTMLElement
      >;
    }
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'i18n-provider': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          locale?: string;
          'fallback-locale'?: string;
          target?: string;
          controls?: boolean | string;
          'storage-key'?: string;
          'auto-detect'?: boolean | string;
        },
        HTMLElement
      >;
    }
  }
}

export default function App() {
  const [activeLocale, setActiveLocale] = useState<string>(i18n.locale);
  const [activeTab, setActiveTab] = useState<'demo' | 'tester' | 'intl' | 'editor' | 'docs'>('demo');
  const [copiedCode, setCopiedCode] = useState(false);
  const [injectedCount, setInjectedCount] = useState(0);

  // Dynamic 't' tester state
  const [testKey, setTestKey] = useState('plurals.items');
  const [testCount, setTestCount] = useState<number>(3);
  const [testName, setTestName] = useState('Jane');
  const [testPrice, setTestPrice] = useState<number>(49.99);
  const [testCurrency, setTestCurrency] = useState('USD');
  const [testResult, setTestResult] = useState('');

  // Dictionary editor state
  const [editorLocale, setEditorLocale] = useState('es');
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonSaved, setJsonSaved] = useState(false);

  // New language creation
  const [newLangCode, setNewLangCode] = useState('');

  const dynamicContainerRef = useRef<HTMLDivElement>(null);

  // Listen to locale changes
  useEffect(() => {
    const handleLocaleChange = (e: any) => {
      const loc = e.detail?.locale || i18n.locale;
      setActiveLocale(loc);
    };

    window.addEventListener('i18n:localechange', handleLocaleChange);
    const unsub = i18n.subscribe((loc) => setActiveLocale(loc));

    return () => {
      window.removeEventListener('i18n:localechange', handleLocaleChange);
      unsub();
    };
  }, []);

  // Update dynamic 't' tester result
  useEffect(() => {
    try {
      const res = t(
        testKey,
        {
          count: testCount,
          name: testName,
          sender: testName,
          price: testPrice,
          date: new Date(),
          score: 0.885,
          time: -2,
          days: -4,
          browsers: ['Chrome', 'Firefox', 'Safari', 'Edge'],
        },
        { currency: testCurrency, count: testCount }
      );
      setTestResult(res);
    } catch (e: any) {
      setTestResult(`Error: ${e.message}`);
    }
  }, [testKey, testCount, testName, testPrice, testCurrency, activeLocale]);

  // Load editor JSON when editorLocale changes
  useEffect(() => {
    const currentDict = i18n.getTranslations(editorLocale);
    setJsonText(JSON.stringify(currentDict, null, 2));
    setJsonError(null);
  }, [editorLocale, activeLocale]);

  const switchLanguage = (loc: string) => {
    i18n.setLocale(loc);
    // Also update any <i18n-provider> attributes
    const provider = document.querySelector('i18n-provider');
    if (provider) {
      provider.setAttribute('locale', loc);
    }
  };

  // Test MutationObserver by injecting actual raw DOM elements into dynamic container
  const handleInjectDynamicDOM = () => {
    if (!dynamicContainerRef.current) return;

    const newId = injectedCount + 1;
    setInjectedCount(newId);

    const card = document.createElement('div');
    card.className =
      'p-4 bg-slate-50 border border-slate-200 rounded-lg shadow-sm space-y-2 transition-all animate-fadeIn';
    card.setAttribute('data-dynamic-injected', 'true');

    // Element 1: with data-i18n and data-i18n-params
    const heading = document.createElement('h4');
    heading.className = 'font-semibold text-sm text-slate-800 flex items-center justify-between';
    heading.setAttribute('data-i18n', 'playground.injected_sample');
    heading.setAttribute(
      'data-i18n-params',
      JSON.stringify({ id: newId, time: new Date().toISOString() })
    );
    heading.textContent = `Injected sample #${newId}`; // fallback before translation observer fires

    // Element 2: with data-i18n-placeholder and data-i18n-title
    const inputRow = document.createElement('div');
    inputRow.className = 'flex gap-2 items-center';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-xs px-3 py-1.5 border border-slate-300 rounded bg-white w-full';
    input.setAttribute('data-i18n-placeholder', 'demo.input_name_placeholder');
    input.setAttribute('data-i18n-title', 'demo.tooltip_refresh');

    const badge = document.createElement('span');
    badge.className = 'text-[11px] font-mono font-medium px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded';
    badge.setAttribute('data-i18n', 'demo.dynamic_badge');
    badge.textContent = 'Auto-Translated Live';

    inputRow.appendChild(input);
    inputRow.appendChild(badge);

    card.appendChild(heading);
    card.appendChild(inputRow);

    dynamicContainerRef.current.appendChild(card);
  };

  const handleClearInjectedDOM = () => {
    if (!dynamicContainerRef.current) return;
    dynamicContainerRef.current.innerHTML = '';
    setInjectedCount(0);
  };

  const handleSaveJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      i18n.addTranslations(editorLocale, parsed);
      // Trigger target translation
      const provider = document.querySelector('i18n-provider') as any;
      if (provider && provider.translateTarget) {
        provider.translateTarget();
      }
      setJsonError(null);
      setJsonSaved(true);
      setTimeout(() => setJsonSaved(false), 2000);
    } catch (err: any) {
      setJsonError(`Invalid JSON: ${err.message}`);
    }
  };

  const handleAddLanguage = () => {
    if (!newLangCode || newLangCode.trim().length < 2) return;
    const code = newLangCode.trim().toLowerCase();
    i18n.addTranslations(code, {
      app_title: `Web Translator (${code.toUpperCase()})`,
      hero: {
        headline: `Welcome in ${code.toUpperCase()}!`,
        subheadline: `Custom dynamic translation added at runtime.`,
      },
      plurals: {
        items_other: `{count} items (${code})`,
      },
    });
    setNewLangCode('');
    setEditorLocale(code);
    switchLanguage(code);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(standaloneScriptCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const availableLocales = i18n.getAvailableLocales();
  const isRtl = isRtlLocale(activeLocale);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* 
        Native HTML5 Custom Element Web Component mounted right here.
        It manages webpage translation (defaults to body or target="body"),
        provides native MutationObserver, updates <html lang="..." dir="...">,
        and renders built-in Shadow DOM switcher controls!
      */}
      <i18n-provider
        locale={activeLocale}
        fallback-locale="en"
        target="body"
        controls
        storage-key="web_app_locale"
        style={{ display: 'none' }}
      ></i18n-provider>

      {/* Top Navigation & Language Toolbar */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 leading-tight tracking-tight">
                  <span data-i18n="app_title">Web Translator Component</span>
                </h1>
                <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200 font-semibold">
                  HTML5 Web Component
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block" data-i18n="tagline">
                Standard HTML5 & Custom Element i18n with Intl API
              </p>
            </div>
          </div>

          {/* Quick Language Switcher & Native Web Component Controls */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 overflow-x-auto max-w-[320px] sm:max-w-none">
              {availableLocales.map((loc) => {
                const isActive = loc === activeLocale;
                const locIsRtl = isRtlLocale(loc);
                return (
                  <button
                    key={loc}
                    onClick={() => switchLanguage(loc)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                    }`}
                  >
                    <span>{loc.toUpperCase()}</span>
                    {locIsRtl && (
                      <span className="text-[9px] font-mono opacity-60">RTL</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Direction Indicator */}
            <div className="hidden md:flex items-center text-xs font-mono px-2 py-1 rounded bg-slate-100 text-slate-600 border border-slate-200">
              <span className="text-slate-400 mr-1">dir:</span>
              <strong className="text-blue-600 uppercase">{isRtl ? 'rtl' : 'ltr'}</strong>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex border-t border-slate-100 overflow-x-auto">
          {[
            { id: 'demo', labelKey: 'nav.overview', icon: Layers, defaultLabel: 'Overview & DOM' },
            { id: 'tester', labelKey: 'nav.playground', icon: Play, defaultLabel: 'Dynamic t() Tester' },
            { id: 'intl', labelKey: 'nav.intl_suite', icon: Sparkles, defaultLabel: 'Native Intl Suite' },
            { id: 'editor', labelKey: 'nav.dictionaries', icon: BookOpen, defaultLabel: 'Dictionary Editor' },
            { id: 'docs', labelKey: 'nav.code_export', icon: Code2, defaultLabel: 'Web Component Code' },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span data-i18n={tab.labelKey}>{tab.defaultLabel}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8">
        
        {/* ========================================================================= */}
        {/* TAB 1: OVERVIEW & REAL DOM TEST HARNESS */}
        {/* ========================================================================= */}
        {activeTab === 'demo' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Hero Banner */}
            <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-2xl p-8 sm:p-10 shadow-lg relative overflow-hidden">
              <div className="absolute -right-16 -top-16 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
              <div className="relative z-10 max-w-3xl space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-medium border border-blue-400/30">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>W3C Custom Element &lt;i18n-provider&gt;</span>
                </div>
                <h2
                  className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight"
                  data-i18n="hero.headline"
                >
                  Seamless Multilingual Web Pages
                </h2>
                <p
                  className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl"
                  data-i18n="hero.subheadline"
                >
                  Translate your entire DOM, attributes, and dynamic code with zero third-party dependencies.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => switchLanguage(activeLocale === 'es' ? 'en' : 'es')}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Languages className="w-4 h-4" />
                    <span data-i18n="hero.cta_primary">Try Live Switcher</span>
                    <span className="text-xs bg-blue-700/60 px-1.5 py-0.5 rounded uppercase">
                      {activeLocale === 'es' ? 'EN' : 'ES'}
                    </span>
                  </button>
                  <button
                    onClick={() => setActiveTab('docs')}
                    className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold rounded-lg backdrop-blur-xs transition-all border border-white/20 flex items-center gap-2 cursor-pointer"
                  >
                    <Code2 className="w-4 h-4" />
                    <span data-i18n="hero.cta_secondary">View Component Code</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Architectural Highlights Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  titleKey: 'card.dom_translation_title',
                  bodyKey: 'card.dom_translation_body',
                  icon: FileCode,
                  tag: 'data-i18n',
                },
                {
                  titleKey: 'card.dynamic_t_title',
                  bodyKey: 'card.dynamic_t_body',
                  icon: Zap,
                  tag: 't(key, params)',
                },
                {
                  titleKey: 'card.intl_api_title',
                  bodyKey: 'card.intl_api_body',
                  icon: Sparkles,
                  tag: 'Intl API',
                },
                {
                  titleKey: 'card.mutation_title',
                  bodyKey: 'card.mutation_body',
                  icon: RotateCcw,
                  tag: 'MutationObserver',
                },
              ].map((card, idx) => {
                const Icon = card.icon;
                return (
                  <div
                    key={idx}
                    className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-all"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {card.tag}
                        </span>
                      </div>
                      <h3
                        className="font-bold text-slate-900 text-sm leading-snug"
                        data-i18n={card.titleKey}
                      ></h3>
                      <p
                        className="text-xs text-slate-600 leading-relaxed"
                        data-i18n={card.bodyKey}
                      ></p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Interactive Form & DOM Attributes Test Bed */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Form & Attributes Showcase */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
                <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">
                      Interactive DOM Elements & Attributes Showcase
                    </h3>
                    <p className="text-xs text-slate-500">
                      Elements below use <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-600">data-i18n</code>,{' '}
                      <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-600">data-i18n-placeholder</code>,{' '}
                      and <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-600">data-i18n-attr</code>.
                    </p>
                  </div>
                  <span className="text-xs font-mono bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Real DOM Live</span>
                  </span>
                </div>

                {/* Search Bar with translated attributes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Search Input (<code className="text-blue-600">data-i18n-placeholder</code> +{' '}
                    <code className="text-blue-600">data-i18n-aria-label</code>)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      className="w-full text-sm px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      data-i18n-placeholder="demo.search_placeholder"
                      data-i18n-aria-label="demo.search_aria"
                    />
                  </div>
                </div>

                {/* Form fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      className="text-xs font-semibold text-slate-700"
                      data-i18n="demo.input_name_label"
                    >
                      Your Full Name
                    </label>
                    <input
                      type="text"
                      className="w-full text-sm px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      data-i18n-placeholder="demo.input_name_placeholder"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      className="text-xs font-semibold text-slate-700"
                      data-i18n="demo.input_email_label"
                    >
                      Work Email Address
                    </label>
                    <input
                      type="email"
                      className="w-full text-sm px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      data-i18n-placeholder="demo.input_email_placeholder"
                    />
                  </div>
                </div>

                {/* Checkbox and Button */}
                <div className="pt-2 space-y-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      defaultChecked
                      className="mt-1 w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                    />
                    <span
                      className="text-xs text-slate-600 leading-normal"
                      data-i18n="demo.terms_checkbox"
                    >
                      I accept the localized terms and privacy agreement
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                      data-i18n="demo.send_message_btn"
                      data-i18n-attr="title:demo.tooltip_refresh"
                    >
                      Send Message
                    </button>
                    <button
                      type="button"
                      onClick={() => switchLanguage(activeLocale === 'ar' ? 'en' : 'ar')}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Toggle Arabic RTL:</span>
                      <strong className="text-blue-600">{activeLocale === 'ar' ? 'Active' : 'Test RTL'}</strong>
                    </button>
                  </div>
                </div>

                {/* Pluralization in DOM */}
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      DOM Pluralization Example (<code className="text-blue-600">data-i18n-params</code>)
                    </span>
                    <span className="text-xs text-slate-500">
                      Testing count: <strong className="text-slate-900">{testCount}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={testCount}
                      onChange={(e) => setTestCount(parseInt(e.target.value, 10))}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="w-8 text-center text-xs font-mono font-bold bg-white px-2 py-1 rounded border border-slate-200">
                      {testCount}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded border border-slate-200 text-sm font-medium text-slate-800">
                    {/* DOM element with data-i18n and dynamic data-i18n-params */}
                    <p
                      data-i18n="plurals.items"
                      data-i18n-params={JSON.stringify({ count: testCount })}
                    >
                      {/* Will be immediately updated by i18n-provider */}
                      {t('plurals.items', { count: testCount })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Dynamic MutationObserver Live Tester */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                    <RotateCcw className="w-4 h-4 text-blue-600" />
                    <span data-i18n="playground.injected_title">Dynamically Appended Elements</span>
                  </div>
                  <p
                    className="text-xs text-slate-500 leading-relaxed"
                    data-i18n="playground.injected_desc"
                  >
                    These elements were appended via plain JS after page load. Notice how the MutationObserver translated them instantly:
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={handleInjectDynamicDOM}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span data-i18n="playground.add_item">Add Dynamic Element</span>
                    </button>
                    {injectedCount > 0 && (
                      <button
                        onClick={handleClearInjectedDOM}
                        className="px-3 py-2 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-xs font-medium rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span data-i18n="playground.clear_items">Clear</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Container where raw elements are injected */}
                <div
                  ref={dynamicContainerRef}
                  className="space-y-3 max-h-[380px] overflow-y-auto pr-1 flex-1 min-h-[140px] border border-dashed border-slate-200 rounded-lg p-3 bg-slate-50/50"
                >
                  {injectedCount === 0 && (
                    <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center p-4 text-slate-400">
                      <Sparkles className="w-6 h-6 mb-1 opacity-50" />
                      <p className="text-xs">No dynamic nodes injected yet.</p>
                      <p className="text-[11px] text-slate-400">
                        Click "Add Dynamic Element" to test MutationObserver translation.
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                  <span data-i18n="demo.dynamic_count_label">Total Dynamic Items:</span>
                  <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                    {injectedCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: DYNAMIC t() FUNCTION LAB */}
        {/* ========================================================================= */}
        {activeTab === 'tester' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-8 animate-fadeIn">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 text-xs font-mono font-semibold bg-blue-100 text-blue-700 rounded">
                  function t(key, params?, options?)
                </span>
                <span className="text-xs text-slate-400">Native JavaScript Helper</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900" data-i18n="playground.test_t_heading">
                Test 't()' Expression in Real-Time
              </h2>
              <p className="text-xs text-slate-500">
                Call the standard translation function <code className="text-blue-600 font-mono">t()</code> with
                interpolated arguments, counts for plural rules, currencies, dates, and lists.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Form Controls */}
              <div className="space-y-4 bg-slate-50 p-6 rounded-xl border border-slate-200">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700" data-i18n="playground.key_input_label">
                    Translation Key
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={testKey}
                      onChange={(e) => setTestKey(e.target.value)}
                      className="w-full text-sm font-mono px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      placeholder="e.g. plurals.items or intl_examples.currency_val"
                    />
                  </div>
                  {/* Preset key shortcuts */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      'plurals.items',
                      'plurals.messages',
                      'intl_examples.currency_val',
                      'intl_examples.percent_val',
                      'intl_examples.date_val',
                      'intl_examples.relative_val',
                      'intl_examples.list_val',
                      'hero.headline',
                    ].map((k) => (
                      <button
                        key={k}
                        onClick={() => setTestKey(k)}
                        className={`text-[11px] font-mono px-2 py-1 rounded transition-colors cursor-pointer ${
                          testKey === k
                            ? 'bg-blue-600 text-white font-medium'
                            : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Plural Count slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-slate-700" data-i18n="playground.count_input_label">
                      Count (Intl.PluralRules)
                    </label>
                    <span className="text-xs font-mono font-bold text-blue-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {testCount} (
                      {intlCache.getPluralRules(activeLocale).select(testCount)} category)
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="25"
                    value={testCount}
                    onChange={(e) => setTestCount(parseInt(e.target.value, 10))}
                    className="w-full accent-blue-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>0 (zero)</span>
                    <span>1 (one)</span>
                    <span>2 (two)</span>
                    <span>5 (few/other)</span>
                    <span>25 (many/other)</span>
                  </div>
                </div>

                {/* Parameters inputs */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700" data-i18n="playground.name_input_label">
                      Name / Sender Param
                    </label>
                    <input
                      type="text"
                      value={testName}
                      onChange={(e) => setTestName(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      Price Param
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={testPrice}
                      onChange={(e) => setTestPrice(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Currency Code
                  </label>
                  <div className="flex gap-2">
                    {['USD', 'EUR', 'GBP', 'JPY', 'AED'].map((curr) => (
                      <button
                        key={curr}
                        onClick={() => setTestCurrency(curr)}
                        className={`px-3 py-1 text-xs font-mono font-semibold rounded-md border transition-all cursor-pointer ${
                          testCurrency === curr
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {curr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Evaluation Box */}
              <div className="flex flex-col justify-between space-y-6 bg-slate-900 text-white p-6 rounded-xl shadow-md">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <span className="text-xs font-mono text-slate-400">
                      Live JavaScript Evaluation
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                      locale: {activeLocale}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-mono text-slate-400">Generated Code:</span>
                    <pre className="text-xs font-mono bg-slate-950 p-3 rounded-lg border border-slate-800 text-blue-300 overflow-x-auto">
{`t('${testKey}', {
  count: ${testCount},
  name: '${testName}',
  price: ${testPrice},
  date: new Date(),
  score: 0.885,
  time: -2,
  days: -4,
  browsers: ['Chrome', 'Firefox', 'Safari', 'Edge']
}, { currency: '${testCurrency}' })`}
                    </pre>
                  </div>

                  <div className="space-y-2 pt-2">
                    <span
                      className="text-xs font-mono text-slate-400"
                      data-i18n="playground.result_label"
                    >
                      Evaluation Result:
                    </span>
                    <div className="p-4 bg-blue-950/60 border border-blue-800/60 rounded-lg text-emerald-300 font-sans text-base leading-relaxed break-words">
                      "{testResult}"
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
                  <span>Plural Rule Category:</span>
                  <span className="font-mono text-blue-400 font-bold uppercase">
                    {intlCache.getPluralRules(activeLocale).select(testCount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: NATIVE INTL SUITE EXPLORER */}
        {/* ========================================================================= */}
        {activeTab === 'intl' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
              <h2 className="text-xl font-bold text-slate-900 mb-1">
                Modern Native Intl Standards Suite
              </h2>
              <p className="text-xs text-slate-500">
                The component directly leverages the browser's high-performance native{' '}
                <code className="text-blue-600 font-mono">window.Intl</code> APIs without external bloating libraries.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Intl.PluralRules */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Intl.PluralRules</span>
                </div>
                <p className="text-xs text-slate-600">
                  Selects cardinal and ordinal categories (zero, one, two, few, many, other) according to CLDR language rules.
                </p>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs space-y-1">
                  {[0, 1, 2, 3, 5, 21].map((n) => (
                    <div key={n} className="flex justify-between">
                      <span className="text-slate-500">Count {n}:</span>
                      <strong className="text-blue-700">
                        {intlCache.getPluralRules(activeLocale).select(n)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Intl.NumberFormat */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Intl.NumberFormat</span>
                </div>
                <p className="text-xs text-slate-600">
                  Formats currencies, decimals, and percentages according to active locale conventions.
                </p>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">USD:</span>
                    <strong className="text-slate-800">{i18n.formatCurrency(12450.75, 'USD')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">EUR:</span>
                    <strong className="text-slate-800">{i18n.formatCurrency(12450.75, 'EUR')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Percent:</span>
                    <strong className="text-slate-800">
                      {intlCache.getNumberFormat(activeLocale, { style: 'percent' }).format(0.942)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Intl.DateTimeFormat */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Intl.DateTimeFormat</span>
                </div>
                <p className="text-xs text-slate-600">
                  Renders dates, times, and calendars in the user's localized timezone and script.
                </p>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Short Date:</span>
                    <strong className="text-slate-800">
                      {intlCache.getDateTimeFormat(activeLocale, { dateStyle: 'short' }).format(new Date())}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Full Date:</span>
                    <strong className="text-slate-800">
                      {intlCache.getDateTimeFormat(activeLocale, { dateStyle: 'full' }).format(new Date())}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Intl.RelativeTimeFormat */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Intl.RelativeTimeFormat</span>
                </div>
                <p className="text-xs text-slate-600">
                  Human-readable relative intervals (e.g. "yesterday", "in 3 days", "il y a 2 heures").
                </p>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">-1 day:</span>
                    <strong className="text-slate-800">{i18n.formatRelativeTime(-1, 'day')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">-3 hours:</span>
                    <strong className="text-slate-800">{i18n.formatRelativeTime(-3, 'hour')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">+2 weeks:</span>
                    <strong className="text-slate-800">{i18n.formatRelativeTime(2, 'week')}</strong>
                  </div>
                </div>
              </div>

              {/* Intl.ListFormat */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Intl.ListFormat</span>
                </div>
                <p className="text-xs text-slate-600">
                  Formats arrays with grammatical conjunctions ("A, B, and C" vs "A, B y C").
                </p>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[10px] font-mono">Conjunction:</span>
                    <strong className="text-slate-800">
                      {intlCache.getListFormat(activeLocale, { style: 'long', type: 'conjunction' }).format([
                        'HTML5',
                        'CSS3',
                        'JavaScript',
                      ])}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-mono">Disjunction (or):</span>
                    <strong className="text-slate-800">
                      {intlCache.getListFormat(activeLocale, { style: 'long', type: 'disjunction' }).format([
                        'English',
                        'Spanish',
                        'French',
                      ])}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Intl.DisplayNames */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Intl.DisplayNames</span>
                </div>
                <p className="text-xs text-slate-600">
                  Translates language codes into localized natural names dynamically.
                </p>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs space-y-1.5">
                  {['en', 'es', 'fr', 'de', 'ja', 'ar'].map((code) => (
                    <div key={code} className="flex justify-between">
                      <span className="text-slate-500">{code}:</span>
                      <strong className="text-slate-800">{i18n.getLanguageName(code)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: DICTIONARY EDITOR */}
        {/* ========================================================================= */}
        {activeTab === 'editor' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900" data-i18n="nav.dictionaries">
                  Translation Dictionary Editor
                </h2>
                <p className="text-xs text-slate-500">
                  Edit JSON translation dictionaries on the fly. Changes apply instantly to all live DOM elements and `t()` calls.
                </p>
              </div>

              {/* Language Selector for Editor */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Editing Language:</span>
                <select
                  value={editorLocale}
                  onChange={(e) => setEditorLocale(e.target.value)}
                  className="px-3 py-1.5 bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold"
                >
                  {availableLocales.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc.toUpperCase()} ({i18n.getLanguageName(loc)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Add Custom Language */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-slate-700">Add New Language:</span>
              <input
                type="text"
                placeholder="e.g. it, pt, ko, zh"
                value={newLangCode}
                onChange={(e) => setNewLangCode(e.target.value)}
                className="w-32 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono uppercase"
              />
              <button
                onClick={handleAddLanguage}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Language</span>
              </button>
            </div>

            {/* JSON Textarea */}
            <div className="space-y-3">
              {jsonError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
                  {jsonError}
                </div>
              )}
              {jsonSaved && (
                <div className="p-3 bg-emerald-50 text-emerald-700 text-xs rounded-lg border border-emerald-200 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Saved! Live page updated instantly with new translations.</span>
                </div>
              )}

              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={16}
                className="w-full font-mono text-xs p-4 bg-slate-900 text-emerald-400 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
                spellCheck={false}
              />

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    const dict = i18n.getTranslations(editorLocale);
                    setJsonText(JSON.stringify(dict, null, 2));
                    setJsonError(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-all cursor-pointer"
                >
                  Reset Changes
                </button>
                <button
                  onClick={handleSaveJson}
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply & Save Translations</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: STANDALONE CODE & INTEGRATION GUIDE */}
        {/* ========================================================================= */}
        {activeTab === 'docs' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Quick Copy Banner */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900" data-i18n="nav.code_export">
                  Web Component Code & Usage Guide
                </h2>
                <p className="text-xs text-slate-500">
                  Ready-to-use, zero-dependency custom element script in pure vanilla JS and HTML5.
                </p>
              </div>
              <button
                onClick={handleCopyCode}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-2 cursor-pointer self-start sm:self-auto"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCode ? 'Copied to Clipboard!' : 'Copy Standalone JS Script'}</span>
              </button>
            </div>

            {/* Integration Quick Guide */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                    1
                  </span>
                  HTML5 Mark-up Usage
                </h3>
                <p className="text-xs text-slate-600">
                  Add custom element anywhere in your HTML and mark any translatable elements:
                </p>
                <pre className="text-xs font-mono bg-slate-950 text-blue-300 p-3.5 rounded-lg overflow-x-auto leading-relaxed">
{`<!-- 1. Include the web component -->
<i18n-provider
  locale="en"
  fallback-locale="en"
  target="body"
  controls>
</i18n-provider>

<!-- 2. Text translation -->
<h1 data-i18n="hero.headline">Welcome</h1>

<!-- 3. Attribute translation -->
<input
  data-i18n-placeholder="search_placeholder"
  data-i18n-aria-label="search_label" />

<!-- 4. Multiple attributes -->
<button data-i18n-attr="title:tip_key,aria-label:btn_key">
  Send
</button>

<!-- 5. Pluralization & params -->
<p data-i18n="cart_items"
   data-i18n-params='{"count": 3}'>
</p>`}
                </pre>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                    2
                  </span>
                  Dynamic JS with 't()'
                </h3>
                <p className="text-xs text-slate-600">
                  Use the global or imported <code className="text-blue-600 font-mono">t()</code> helper for dynamic code:
                </p>
                <pre className="text-xs font-mono bg-slate-950 text-blue-300 p-3.5 rounded-lg overflow-x-auto leading-relaxed">
{`import { t, i18n } from './i18n-provider.js';

// 1. Basic translation
const greeting = t('greeting', { name: 'Alice' });

// 2. Pluralization (Intl.PluralRules)
const cartText = t('cart.items', { count: 5 });

// 3. Currency token formatting
const total = t('order_total', { price: 99.5 }, { currency: 'EUR' });

// 4. Change language programmatically
i18n.setLocale('es');

// 5. Listen to language change events
window.addEventListener('i18n:localechange', (e) => {
  console.log('New locale:', e.detail.locale);
  console.log('Text direction:', e.detail.dir); // 'ltr' or 'rtl'
});`}
                </pre>
              </div>
            </div>

            {/* Standalone JS Code Viewer */}
            <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 shadow-md space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-white text-sm font-bold">
                  <Code2 className="w-4 h-4 text-blue-400" />
                  <span>Standalone Web Component Source (i18n-provider.js)</span>
                </div>
                <button
                  onClick={handleCopyCode}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy</span>
                </button>
              </div>
              <pre className="text-xs font-mono text-emerald-400 max-h-[480px] overflow-y-auto leading-relaxed p-2">
                {standaloneScriptCode}
              </pre>
            </div>
          </div>
        )}
      </main>

      {/* Footer with localized copyright and live language info */}
      <footer className="mt-auto bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p data-i18n="footer.copyright">
            © 2026 Modern Web Components. Compliant with W3C Custom Elements and Intl standards.
          </p>
          <div className="flex items-center gap-2 font-mono text-[11px] bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span
              data-i18n="footer.language_status"
              data-i18n-params={JSON.stringify({ locale: activeLocale.toUpperCase(), dir: isRtl ? 'RTL' : 'LTR' })}
            >
              Active page locale: {activeLocale.toUpperCase()} ({isRtl ? 'RTL' : 'LTR'})
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
