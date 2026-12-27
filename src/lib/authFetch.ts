import { auth } from './firebase';

/**
 * Wrapper around `fetch` that attaches the current Firebase ID token
 * as a Bearer header when signed in, and retries once with a forced
 * token refresh if the server responds with HTTP 401.
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const buildHeaders = async (forceRefresh: boolean): Promise<Headers> => {
    const headers = new Headers(init.headers);
    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken(forceRefresh);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return headers;
  };

  const firstHeaders = await buildHeaders(false);
  const response = await fetch(input, { ...init, headers: firstHeaders });
  if (response.status === 401 && auth.currentUser) {
    const refreshedHeaders = await buildHeaders(true);
    return fetch(input, { ...init, headers: refreshedHeaders });
  }
  return response;
}
