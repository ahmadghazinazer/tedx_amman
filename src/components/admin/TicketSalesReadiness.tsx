import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { canAccessAdminRoute } from '../../utils/admin-permissions';
import { readStorefrontInventory, readStorefrontSettings, storefrontSummary } from '../../utils/ticket-sales-readiness';
import type { StorefrontInventory, StorefrontSettings } from '../../utils/ticket-sales-readiness';

interface Snapshot {
  settings: StorefrontSettings;
  inventory: StorefrontInventory;
  checkedAt: Date;
}

async function readPublicJson(path: string, signal: AbortSignal): Promise<unknown> {
  try {
    const response = await fetch('/.netlify/functions/' + path, { signal, cache: 'no-store', credentials: 'omit' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export default function TicketSalesReadiness() {
  const { user } = useAdminAuth();
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    let mounted = true;
    setLoading(true);
    Promise.all([
      readPublicJson('public-site-settings?fresh=' + Date.now(), controller.signal).then(readStorefrontSettings),
      readPublicJson('public-ticket-inventory', controller.signal).then(readStorefrontInventory),
    ]).then(([settings, inventory]) => {
      if (mounted) {
        setSnapshot({ settings, inventory, checkedAt: new Date() });
        setLoading(false);
      }
    }).finally(() => window.clearTimeout(timeout));
    return () => { mounted = false; controller.abort(); window.clearTimeout(timeout); };
  }, [attempt]);

  const settings = snapshot?.settings ?? null;
  const inventory = snapshot?.inventory ?? null;
  const canOpen = (path: string) => canAccessAdminRoute(user?.role, path, user?.pageAccess);
  const checks = [
    { label: 'Sales setting', value: settings?.saleLabel, path: '/admin/site-settings', action: 'Conference settings' },
    { label: 'Ticket page', value: settings?.pageLabel,
      path: settings?.siteComingSoon ? '/admin/site-settings' : '/admin/page-controls',
      action: settings?.siteComingSoon ? 'Conference settings' : 'Page controls' },
    { label: 'Available classes', value: inventory && `${inventory.eligibleClasses} of ${inventory.rows.length} public`, path: '/admin/inventory', action: 'Ticket inventory' },
    { label: 'Hosted cards & wallets', value: inventory?.cardPaymentsAvailable == null ? null : inventory.cardPaymentsAvailable ? 'Enabled in storefront' : 'Disabled in storefront' },
  ];
  return <section aria-labelledby="ticket-sales-readiness-title" className="ops-panel space-y-4">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="ticket-sales-readiness-title" className="text-lg font-bold text-white">Ticket sales readiness</h2>
        <p role="status">{loading ? 'Checking storefront…' : storefrontSummary(settings, inventory)}
          {!loading && snapshot && <> · Checked {snapshot.checkedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman' })} Amman time</>}
        </p>
      </div>
      <button type="button" disabled={loading} className="ops-button" onClick={() => setAttempt(n => n + 1)}>
        <RefreshCw aria-hidden="true" size={14} className={loading ? 'animate-spin' : ''}/>Recheck storefront
      </button>
    </header>
    <dl className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 xl:grid-cols-4">
      {checks.map(check => <div className="rounded-lg border border-white/10 px-3 py-2.5" key={check.label}>
        <dt className="text-xs text-zinc-400">{check.label}</dt>
        <dd className="mt-1 text-sm font-semibold text-white">{check.value ?? (loading ? 'Checking…' : 'Unverified')}</dd>
        {check.path && canOpen(check.path) && <dd><Link className="inline-flex min-h-10 items-center gap-1 text-xs text-zinc-300 underline underline-offset-4 hover:text-white" to={check.path}>{check.action}<ArrowUpRight size={12} aria-hidden="true"/></Link></dd>}
      </div>)}
    </dl>
    {!loading && (!settings || !inventory) && <p className="!text-amber-200">Some live data could not be verified. Recheck the storefront for an updated result.</p>}
    {inventory && <p>CliQ, bank transfers and cash orders require manual payment confirmation. Confirm a provider-approved card transaction before launching card sales.</p>}
    {inventory && inventory.rows.length > 0 && <details className="rounded-lg border border-white/10 px-3">
      <summary className="cursor-pointer py-3 text-sm font-medium text-zinc-200">Class prices and capacity</summary>
      <ul className="divide-y divide-white/10">
        {inventory.rows.map(row => <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-xs" key={row.name}>
          <div><strong className="text-zinc-100">{row.name}</strong><span className="ml-2 text-zinc-400">{row.price === null ? 'Price unavailable' : `${row.price} JOD base`}</span></div>
          <span className="text-zinc-300">{row.availability} · {row.remaining === null ? 'No capacity limit' : `${row.remaining} remaining`}</span>
        </li>)}
      </ul>
    </details>}
    {inventory && inventory.uncappedClasses > 0 && <p className="!text-amber-200">{inventory.uncappedClasses === 1 ? 'One available class has' : `${inventory.uncappedClasses} available classes have`} no capacity limit.</p>}
    <Link to="/tickets" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-zinc-200 underline underline-offset-4 hover:text-white">
      View public ticket page<ArrowUpRight size={14} aria-hidden="true"/><span className="sr-only"> (opens in a new tab)</span>
    </Link>
  </section>;
}
