import type { Page } from '@playwright/test';
import type { User } from '../../src/domain/types';

export async function mockSession(page: Page, user: Partial<User>) {
  await page.addInitScript((profile) => {
    localStorage.setItem('user', JSON.stringify(profile));
  }, user);
  await page.route('**/auth/refresh', (route) => {
    const request = route.request();
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin ?? 'http://127.0.0.1:4173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    return route.fulfill({ json: { access_token: 'test-access-token', user }, headers });
  });
}
