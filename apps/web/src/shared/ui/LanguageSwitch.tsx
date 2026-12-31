import { Button } from '@meridian/ui';

export interface LanguageSwitchProps {
  /** Short visible text, in the language the switch leads to. */
  label: string;
  /** Accessible name, in that language too. It contains `label`, so voice control finds it. */
  name: string;
  lang: string;
  onSwitch: () => void;
}

export function LanguageSwitch({ label, name, lang, onSwitch }: LanguageSwitchProps) {
  return (
    <Button variant="paper" size="sm" lang={lang} aria-label={name} onClick={onSwitch}>
      {label}
    </Button>
  );
}
