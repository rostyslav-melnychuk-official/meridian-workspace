/** Leaves the app for a full-page navigation (e.g. to the gateway's sign-in redirect). */
export function navigateToUrl(url: string): void {
  window.location.assign(url);
}
