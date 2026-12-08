/** Only deployed behind Sites Dispatch, which supplies these trusted headers. */
export function requestUser(request) {
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email');
  if (!id || !email) return null;
  let name = null;
  if (request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { name = decodeURIComponent(request.headers.get('oai-authenticated-user-full-name') ?? '') || null; } catch { /* email fallback */ }
  }
  return { id, email, displayName: name ?? email };
}
