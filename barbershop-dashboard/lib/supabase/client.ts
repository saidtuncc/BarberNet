'use client';

import { createBrowserClient } from '@supabase/ssr';

let client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
    if (client) return client;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) {
        // Return a mock during SSR/build when env vars are missing
        // This should never actually be called in a real browser session
        return createBrowserClient('https://placeholder.supabase.co', 'placeholder-key');
    }

    client = createBrowserClient(url, key);
    return client;
}
