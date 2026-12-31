import { useLanguageSwitch } from '../shared/hooks/useLanguageSwitch';
import { LanguageSwitch } from '../shared/ui/LanguageSwitch';

export function LanguageSwitchContainer() {
  return <LanguageSwitch {...useLanguageSwitch()} />;
}
