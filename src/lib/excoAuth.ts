import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { EXCO_COOKIE_NAME, verifyExcoSessionToken } from './excoToken';

export * from './excoToken';

export async function isExcoAuthenticated(): Promise<boolean> {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(EXCO_COOKIE_NAME)?.value;
  return verifyExcoSessionToken(token);
}
