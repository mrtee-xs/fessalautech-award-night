import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://xyprixkprgnzytpdsoyo.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_JnS_vxQSmqRrjSft-XHYig_XGmKH3SJ';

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
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    DEFAULT_SUPABASE_URL
  );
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

export function getSupabasePublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY
  );
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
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

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
