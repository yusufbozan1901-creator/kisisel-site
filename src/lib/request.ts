/** For requests that change something: another website must not be able to send them in a visitor's name. */
export function isFromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}
