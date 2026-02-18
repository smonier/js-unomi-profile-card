import { createContext, useContext, useMemo } from "react";
import type { FC, ReactNode } from "react";
import enTranslations from "../../settings/locales/en.json";
import frTranslations from "../../settings/locales/fr.json";

type Locale = "en" | "fr";

type TranslationResources = Record<string, unknown>;

const resources: Record<Locale, TranslationResources> = {
  en: enTranslations,
  fr: frTranslations,
};

const DEFAULT_LOCALE: Locale = "en";

const normalizeLocale = (locale?: string | null): Locale => {
  if (!locale) {
    return DEFAULT_LOCALE;
  }
  const normalized = locale.toLowerCase().split(/[-_]/)[0];
  return normalized === "fr" ? "fr" : "en";
};

const getValue = (target: TranslationResources, path: string[]): string | undefined => {
  let current: unknown = target;
  for (const segment of path) {
    if (typeof current !== "object" || current === null) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "string" ? current : undefined;
};

const translateKey = (key: string, locale: Locale, fallback?: string): string => {
  const path = key.split(".");
  return (
    getValue(resources[locale], path) ??
    getValue(resources[DEFAULT_LOCALE], path) ??
    fallback ??
    key
  );
};

export interface ProfileCardTranslation {
  t: (key: string, fallback?: string) => string;
  language: Locale;
}

const ProfileCardTranslationContext = createContext<ProfileCardTranslation | null>(null);

export const useProfileCardTranslation = () => {
  const context = useContext(ProfileCardTranslationContext);
  if (context) {
    return context;
  }

  const jahiaLang =
    typeof window !== "undefined"
      ? (window as Window & { jahia?: { i18n?: { language?: string } } })?.jahia?.i18n
          ?.language
      : undefined;

  const language = normalizeLocale(jahiaLang);
  return {
    t: (key: string, fallback?: string) => translateKey(key, language, fallback),
    language,
  };
};

export const ProfileCardTranslationProvider: FC<{
  locale?: string;
  children: ReactNode;
}> = ({ locale, children }) => {
  const language = normalizeLocale(locale);
  const value = useMemo<ProfileCardTranslation>(
    () => ({
      t: (key: string, fallback?: string) => translateKey(key, language, fallback),
      language,
    }),
    [language],
  );

  return (
    <ProfileCardTranslationContext.Provider value={value}>
      {children}
    </ProfileCardTranslationContext.Provider>
  );
};
