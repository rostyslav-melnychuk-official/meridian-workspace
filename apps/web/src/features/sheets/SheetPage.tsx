import { SheetScreenContainer } from './containers/SheetScreenContainer';

/** `/campaigns/:campaignId/sheets/:sheetId`: one character sheet. Behind `<RequireSession>`. */
export function SheetPage() {
  return <SheetScreenContainer />;
}

export { SheetPage as Component };
