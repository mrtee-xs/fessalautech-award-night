import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class MissingServerConfigError extends Error {
  readonly code: 'MISSING_SECRET_KEY' | 'MISSING_SUPABASE_URL' | 'MISSING_PUBLISHABLE_KEY';

  constructor(
    code: 'MISSING_SECRET_KEY' | 'MISSING_SUPABASE_URL' | 'MISSING_PUBLISHABLE_KEY',
    message: string
  ) {
    super(message);
    this.name = 'MissingServerConfigError';
    this.code = code;
  }
}

export function getSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  if (!url) {
    throw new MissingServerConfigError(
      'MISSING_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_URL is not configured.'
    );
  }
  return url;
}

export function isSupabaseAdminConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(url && key);
}

export function getSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!secretKey) {
    throw new MissingServerConfigError(
      'MISSING_SECRET_KEY',
      'SUPABASE_SECRET_KEY is not configured in server environment variables.'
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
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!publishableKey) {
    throw new MissingServerConfigError(
      'MISSING_PUBLISHABLE_KEY',
      'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not configured.'
    );
  }

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
