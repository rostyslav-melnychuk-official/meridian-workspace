import { useJoinScreen } from '../hooks/useJoinScreen';
import { JoinScreen } from '../ui/JoinScreen';

export function JoinScreenContainer() {
  return <JoinScreen {...useJoinScreen()} />;
}
