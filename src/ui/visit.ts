/** Report one visit per browser session to /api/visit (the server hashes the IP and counts repeats). */
export function logVisit() {
  try {
    if (sessionStorage.getItem('ss-visit')) return;
    sessionStorage.setItem('ss-visit', '1');
  } catch { /* storage blocked: still log */ }
  const body = {
    path: location.pathname + location.search,
    referrer: document.referrer || null,
    screen: `${screen.width}x${screen.height}@${devicePixelRatio || 1}`,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    platform: (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform,
  };
  fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
}
