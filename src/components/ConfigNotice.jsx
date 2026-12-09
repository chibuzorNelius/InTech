import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getMissingConfigItems, isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';

export default function ConfigNotice() {
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [serverSecretMissing, setServerSecretMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data && data.supabaseAdminConfigured === false) {
          setServerSecretMissing(true);
        }
      })
      .catch(() => {});

    if (isSupabaseConfigured && supabase) {
      supabase
        .from('categories')
        .select('id')
        .limit(1)
        .then(({ error }) => {
          if (!cancelled && error && /schema cache|does not exist|relation/i.test(error.message)) {
            setSchemaMissing(true);
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  if (isSupabaseConfigured && !schemaMissing && !serverSecretMissing) return null;

  const missing = getMissingConfigItems();

  return (
    <div className="bg-amber-50 border-b border-amber-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-start gap-3 text-sm text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 text-xs sm:text-sm">
          {!isSupabaseConfigured && (
            <p className="font-medium">
              Missing client environment variables:{' '}
              <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">
                {missing.join(', ')}
              </code>
            </p>
          )}
          {schemaMissing && (
            <p className="font-medium">
              Supabase connected, but database tables are not created yet. Run{' '}
              <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">
                supabase/migrations/001_initial_schema.sql
              </code>{' '}
              in your Supabase SQL Editor, then run <code className="font-mono text-xs">npm run seed</code>.
            </p>
          )}
          {serverSecretMissing && (
            <p className="text-xs text-amber-900">
              Server admin features (bookings, URL importer, admin console) require{' '}
              <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">SUPABASE_SECRET_KEY</code>{' '}
              set in your server environment / Secrets panel.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
