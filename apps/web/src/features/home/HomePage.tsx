import { Banner, Panel } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import { SignalCheckContainer } from './containers/SignalCheckContainer';

/** The start page. A placeholder until the character sheets land. */
export function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <Banner as="h1" size="lg" tilt="right" className="self-start">
        <FormattedMessage id="home.title" />
      </Banner>
      <Panel edge="torn">
        <p>
          <FormattedMessage id="home.intro" />
        </p>
      </Panel>
      <SignalCheckContainer />
    </div>
  );
}

export { HomePage as Component };
