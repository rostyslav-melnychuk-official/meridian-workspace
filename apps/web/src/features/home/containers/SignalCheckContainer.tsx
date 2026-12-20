import { usePing } from '../hooks/usePing';
import { SignalCheck } from '../ui/SignalCheck';

export function SignalCheckContainer() {
  return <SignalCheck {...usePing()} />;
}
