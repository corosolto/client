export const USAGE_SCRIPT_PATH = '/api/usage-script.js';
export const USAGE_EVENT_PATH = '/api/usage-event';

const PAGE_VIEW = 'page_view';
const PAYLOAD = JSON.stringify({ event: PAGE_VIEW });
const PAYLOAD_BYTES = new TextEncoder().encode(PAYLOAD);

export const usageScript = `(() => {
  let sent = false;
  let pending;
  function update() {
    if (window.__csPrivacy?.pageAllowed() !== true) {
      if (pending) {
        const request = pending;
        pending = null;
        sent = false;
        request.abort();
      }
      return;
    }
    if (sent) return;
    sent = true;
    const request = new AbortController();
    pending = request;
    fetch(${JSON.stringify(USAGE_EVENT_PATH)}, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: ${JSON.stringify(PAYLOAD)},
      mode: 'same-origin',
      credentials: 'omit',
      redirect: 'error',
      referrer: '',
      referrerPolicy: 'strict-origin',
      signal: request.signal,
    }).catch(() => {}).finally(() => { if (pending === request) pending = null; });
  }
  window.addEventListener('cs-page-usage-change', update);
  update();
})();`;

export function usageBindings(env, url) {
  if (!['https://corosolto.com.br', 'https://www.corosolto.com.br'].includes(url.origin) ||
      !env.USAGE_ORIGIN || url.origin !== env.USAGE_ORIGIN ||
      typeof env.USAGE_EVENTS?.writeDataPoint !== 'function' ||
      typeof env.USAGE_EVENTS_LIMIT?.limit !== 'function') return;
  return { events: env.USAGE_EVENTS, rate: env.USAGE_EVENTS_LIMIT };
}

async function isPageView(body) {
  if (!body) return false;
  const reader = body.getReader();
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return offset === PAYLOAD_BYTES.length;
      for (const byte of value) {
        if (byte !== PAYLOAD_BYTES[offset++]) {
          void reader.cancel().catch(() => {});
          return false;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function recordUsage(request, env) {
  const url = new URL(request.url);
  const bindings = usageBindings(env, url);
  if (!bindings || url.search || request.headers.get('origin') !== url.origin ||
      request.headers.get('content-type') !== 'application/json') return;
  try {
    const budget = await bindings.rate.limit({ key: PAGE_VIEW });
    if (budget?.success !== true || request.signal.aborted) return;
    if (await isPageView(request.body) && !request.signal.aborted)
      bindings.events.writeDataPoint({ blobs: [PAGE_VIEW] });
  } catch {
    // A medição opcional devolve a mesma resposta em qualquer resultado.
  }
}
