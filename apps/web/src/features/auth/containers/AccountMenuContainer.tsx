import { useAccountMenu } from '../hooks/useAccountMenu';
import { AccountMenu } from '../ui/AccountMenu';

export function AccountMenuContainer() {
  return <AccountMenu {...useAccountMenu()} />;
}
