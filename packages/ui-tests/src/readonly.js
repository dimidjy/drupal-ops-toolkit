import { expect, test as base } from '@playwright/test';

/** Request methods a read-only test may send; the others are aborted. */
export const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Path prefixes that may still receive other methods, from DOPS_READONLY_ALLOW
 * (comma separated), e.g. "/views/ajax" for exposed filters that post.
 *
 * @param {string | undefined} value
 * @returns {string[]}
 */
export function allowedPrefixes(value = process.env.DOPS_READONLY_ALLOW) {
  return (value ?? '')
    .split(',')
    .map((prefix) => prefix.trim())
    .filter((prefix) => prefix.startsWith('/'));
}

/**
 * Whether a request may go out from a read-only test.
 *
 * @param {string} method
 * @param {string} url
 * @param {string[]} allow
 */
export function isAllowed(method, url, allow) {
  if (SAFE_METHODS.includes(method.toUpperCase())) return true;
  const { pathname } = new URL(url);
  return allow.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Playwright `test` whose browser context aborts every request that could
 * change data (POST, PUT, PATCH, DELETE), so tests can run on shared test
 * environments. Each aborted request is added to the test's annotations.
 */
export const test = base.extend({
  context: async ({ context }, use, testInfo) => {
    const allow = allowedPrefixes();
    await context.route('**/*', (route) => {
      const request = route.request();
      if (isAllowed(request.method(), request.url(), allow)) return route.continue();
      testInfo.annotations.push({
        type: 'blocked',
        description: `${request.method()} ${request.url()}`,
      });
      return route.abort('blockedbyclient');
    });
    await use(context);
  },
});

export { expect };
