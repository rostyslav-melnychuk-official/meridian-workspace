import { Banner, Button, Panel } from '@meridian/ui';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="flex flex-col gap-6">
      <Banner as="h1" size="lg" className="self-start">
        <FormattedMessage id="notFound.title" />
      </Banner>
      <Panel edge="torn" className="space-y-4">
        <p>
          <FormattedMessage id="notFound.message" />
        </p>
        <Button asChild variant="paper">
          <Link to="/">
            <FormattedMessage id="routeError.home" />
          </Link>
        </Button>
      </Panel>
    </div>
  );
}
