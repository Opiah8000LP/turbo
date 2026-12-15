// GoatCounter: anonymous page views and the public total. Does nothing until a
// site code is set in config/site.json.

let settings = { enabled: false, code: '' };
let queued = null;

const endpoint = () => `https://${settings.code}.goatcounter.com`;

export function initAnalytics(site, privacy) {
  const code = String(site.goatcounter?.code ?? '').trim();
  const declined = privacy?.respectDoNotTrack && (navigator.doNotTrack === '1' || navigator.globalPrivacyControl);
  settings = { code: /^[a-z0-9-]+$/i.test(code) ? code : '', enabled: false };
  if (!settings.code || !privacy?.analytics || declined) return;
  settings.enabled = true;
  window.goatcounter = { no_onload: true };
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = `${endpoint()}/count`;
  script.onload = () => queued && countView(queued);
  document.head.append(script);
}

export function countView(path) {
  if (!settings.enabled) return;
  if (window.goatcounter?.count) {
    window.goatcounter.count({ path });
    queued = null;
  } else {
    queued = path;
  }
}

export async function totalViews() {
  if (!settings.code) return { state: 'unset' };
  try {
    const response = await fetch(`${endpoint()}/counter/TOTAL.json`);
    if (!response.ok) throw new Error(String(response.status));
    const { count } = await response.json();
    return { state: 'ok', count: String(count) };
  } catch {
    return { state: 'unavailable' };
  }
}
