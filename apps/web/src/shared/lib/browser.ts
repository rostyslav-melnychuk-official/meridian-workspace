/** Leaves the app for a full-page navigation (e.g. to the gateway's sign-in redirect). */
export function navigateToUrl(url: string): void {
  window.location.assign(url);
}

/** The app's own origin (`https://host`), for links people share, such as invite links. */
export function currentOrigin(): string {
  return window.location.origin;
}

/** Puts text on the clipboard; rejects when the browser refuses (no permission, insecure page). */
export function copyText(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}
