import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DELETED_PROJECT_REF = 'xyprixkprgnzytpdsoyo';

export class MissingServerConfigError extends Error {
  readonly code:
    | 'MISSING_SECRET_KEY'
    | 'MISSING_SUPABASE_URL'
    | 'MISSING_PUBLISHABLE_KEY'
    | 'DELETED_SUPABASE_PROJECT';

  constructor(
    code:
      | 'MISSING_SECRET_KEY'
      | 'MISSING_SUPABASE_URL'
      | 'MISSING_PUBLISHABLE_KEY'
      | 'DELETED_SUPABASE_PROJECT',
    message: string
  ) {
    super(message);
    this.name = 'MissingServerConfigError';
    this.code = code;
  }
}

export function isDeletedSupabaseProjectUrl(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim() || '';
  return url.includes(DELETED_PROJECT_REF);
}

export function getSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  if (!url) {
    throw new MissingServerConfigError(
      'MISSING_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_URL is not configured in Vercel Environment Variables.'
    );
  }
  if (url.includes(DELETED_PROJECT_REF)) {
    throw new MissingServerConfigError(
      'DELETED_SUPABASE_PROJECT',
      `Vercel NEXT_PUBLIC_SUPABASE_URL still points to the deleted Supabase project (${DELETED_PROJECT_REF}). Update NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel to your active Supabase project and Redeploy.`
    );
  }
  return url;
}

export function getSupabaseSecretKey(): string | undefined {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_DEFAULT_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    undefined
  );
}

export function getSupabasePublishableKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    undefined
  );
}

export function isSupabaseAdminConfigured(): boolean {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  return Boolean(rawUrl && !rawUrl.includes(DELETED_PROJECT_REF) && getSupabaseSecretKey());
}

export function getSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const secretKey = getSupabaseSecretKey();

  if (!secretKey) {
    throw new MissingServerConfigError(
      'MISSING_SECRET_KEY',
      'Server database secret key is missing. Add SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) in Vercel → Settings → Environment Variables and click Redeploy.'
    );
  }

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getSupabasePublicClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const publishableKey = getSupabasePublishableKey();

  if (!publishableKey) {
    throw new MissingServerConfigError(
      'MISSING_PUBLISHABLE_KEY',
      'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not configured in Vercel Environment Variables.'
    );
  }

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
