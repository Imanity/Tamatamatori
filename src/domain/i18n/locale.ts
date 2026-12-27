/** Presentation-only language state. Domain values and public formats stay unchanged. */
export const locales = ["zh-CN", "en", "ja"] as const;
export type Locale = typeof locales[number];
export type Dictionary = Record<string, string>;
let locale: Locale = "zh-CN";
let dictionary: Dictionary = {};
let generation = 0;
const listeners = new Set<() => void>();
const dictionaries = new Map<Locale, Dictionary>();
const cache = new Map<string, string>();
const generatedCache = new Map<string, string>();
let patterns: { expression: RegExp; target: string }[] = [];

export const getLocale = () => locale;
export const subscribeLocale = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);
export function preferredLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const code = language.toLowerCase().split(/[-_]/)[0];
    if (code === "zh") return "zh-CN";
    if (code === "en" || code === "ja") return code;
  }
  return "zh-CN";
}

const loadDictionary = async (value: Locale): Promise<Dictionary> => value === "en"
  ? (await import("../../data/locales/en.ts")).default
  : value === "ja" ? (await import("../../data/locales/ja.ts")).default : {};

/** Latest selection wins; a failed load never replaces the active language. */
export async function setLocale(next: Locale, load = loadDictionary) {
  if (!isLocale(next)) throw new Error("Unsupported locale");
  const request = ++generation;
  const loaded = dictionaries.get(next) ?? await load(next);
  if (request !== generation) return false;
  dictionaries.set(next, loaded);
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const expressionFor = (key: string) => {
    const [head, ...tails] = key.split(/\{\d+\}/);
    // A count followed by a unit cannot consume another label's text. This
    // disambiguates e.g. "7 天内 7 天、79 段，共 707 分钟".
    return new RegExp(`^${escape(head)}${tails.map(tail => `${/^\s*(?:天|段|分钟|个|次|秒|小时|米|年|月|日|%|°|km\b|m\b)/.test(tail) ? "([+−\\-]?[\\d.,—–:]+)" : "([\\s\\S]*?)"}${escape(tail)}`).join("")}$`);
  };
  patterns = Object.entries(loaded).filter(([key]) => /\{\d+\}/.test(key))
    .sort(([a], [b]) => b.replace(/\{\d+\}/g, "").length - a.replace(/\{\d+\}/g, "").length)
    .map(([key, target]) => ({ expression: expressionFor(key), target }));
  locale = next;
  dictionary = Object.assign(Object.create(null) as Dictionary, loaded);
  cache.clear();
  generatedCache.clear();
  for (const listener of listeners) listener();
  return true;
}

/** Interpolate without translating values: user names and entered text are opaque. */
export function message(source: string, values: readonly unknown[] = []) {
  const target = locale === "zh-CN" ? source : dictionary[source] ?? source;
  return target.replace(/\{(\d+)\}/g, (token, index: string) => Number(index) < values.length ? String(values[Number(index)] ?? "") : token);
}

function translate(value: string) {
  if (locale === "zh-CN" || !value) return value;
  const previous = cache.get(value);
  if (previous !== undefined) return previous;
  const source = value.trim();
  let target = dictionary[source];
  // Existing domain diagnostics are kept in their source language until presented.
  // Match complete messages only, preserving their opaque variable values.
  if (target === undefined && /\p{Script=Han}/u.test(source) && source.length < 12000) {
    for (const pattern of patterns) {
      const match = pattern.expression.exec(source);
      if (!match) continue;
      target = pattern.target.replace(/\{(\d+)\}/g, (token, index: string) => match[Number(index) + 1] ?? token);
      break;
    }
  }
  const result = target === undefined ? value : value.slice(0, value.indexOf(source)) + target + value.slice(value.indexOf(source) + source.length);
  if (cache.size >= 2000) cache.clear();
  cache.set(value, result);
  return result;
}

/** Translate text at a React/attribute boundary; elements and numeric values pass through. */
export function t<T>(value: T): T {
  return (typeof value === "string" ? translate(value) : Array.isArray(value) ? value.map(t) : value) as T;
}

const separator = (value: string) => locale === "en" ? value.replace(/、|，/g, ", ").replace(/；/g, "; ")
  : value.replace(/，/g, "、").replace(/；/g, "。").replace(/\s*·\s*/g, "・");

/** Composite labels produced by the app (never user names or model replies). */
export function generated(value: string, depth = 0): string {
  if (locale === "zh-CN" || !value) return value;
  const cached = generatedCache.get(value);
  if (cached !== undefined) return cached;
  const source = value.trim();
  if (dictionary[source] !== undefined) return t(value);
  if (!/\p{Script=Han}/u.test(source)) return value;
  if (depth >= 6 || source.length > 12000) return t(value);
  let target: string | undefined;
  for (const pattern of patterns) {
    const match = pattern.expression.exec(source);
    if (!match) continue;
    target = pattern.target.replace(/\{(\d+)\}/g, (token, index: string) => {
      const part = match[Number(index) + 1];
      return part === undefined ? token : part === source ? part : generated(part, depth + 1);
    });
    break;
  }
  if (target === undefined) {
    const parts = source.split(/(\s*[·、；，\n]\s*)/);
    if (parts.length > 1) target = parts.map((part, index) => index % 2 ? separator(part) : generated(part, depth + 1)).join("");
    else {
      // A known word beside a value or in brackets, e.g. "初亏 05:20:11（12.3°）".
      const words = source.split(/(\s+|[（）—])/);
      if (words.length > 1 && words.every(word => !/\p{Script=Han}/u.test(word) || dictionary[word] !== undefined))
        target = words.map(word => dictionary[word] ?? (locale === "en" ? word.replace("（", " (").replace("）", ")") : word)).join("");
    }
  }
  const translated = target === undefined ? t(value) : value.slice(0, value.indexOf(source)) + target + value.slice(value.indexOf(source) + source.length);
  if (generatedCache.size >= 2000) generatedCache.clear();
  generatedCache.set(value, translated);
  return translated;
}

export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options).format(value);
export const formatDate = (value: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(value);
