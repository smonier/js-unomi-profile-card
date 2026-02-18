import type { FC, ReactNode } from "react";
type Locale = "en" | "fr";
export interface ProfileCardTranslation {
    t: (key: string, fallback?: string) => string;
    language: Locale;
}
export declare const useProfileCardTranslation: () => ProfileCardTranslation;
export declare const ProfileCardTranslationProvider: FC<{
    locale?: string;
    children: ReactNode;
}>;
export {};
