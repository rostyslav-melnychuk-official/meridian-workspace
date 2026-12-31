import { useLanguage, type Language } from '../i18n';
import type { LanguageSwitchProps } from '../ui/LanguageSwitch';

/**
 * How each language names itself. Deliberately not in the catalogues: the switch is written in the
 * language it leads to, whichever one is shown.
 */
const OWN_NAMES: Record<Language, { label: string; name: string }> = {
  en: { label: 'EN', name: 'English' },
  uk: { label: 'УКР', name: 'Українська' },
};

/** The header switch: offers the other of the two languages. */
export function useLanguageSwitch(): LanguageSwitchProps {
  const { language, setLanguage } = useLanguage();
  const other: Language = language === 'en' ? 'uk' : 'en';
  return {
    ...OWN_NAMES[other],
    lang: other,
    onSwitch: () => {
      setLanguage(other);
    },
  };
}
