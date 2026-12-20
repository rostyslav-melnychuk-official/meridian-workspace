import { useAccount } from '../hooks/useAccount';
import { AccountDetails } from '../ui/AccountDetails';

export function AccountDetailsContainer() {
  return <AccountDetails {...useAccount()} />;
}
