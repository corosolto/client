export const RESULT_QUEUE_KEY = 'awpbr_result_queue_v1';
export const RESULT_QUEUE_LIMIT = 20;
export const RESULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const BACKOFF_MAX_MS = 60_000;
const MIN_RETRY_MS = 1000;
const HISTORY_LIMIT = 100;

export function createResultQueue({ send, storage, notify = () => {}, now = Date.now,
  setTimer = setTimeout, clearTimer = clearTimeout,
  limit = RESULT_QUEUE_LIMIT, retentionMs = RESULT_RETENTION_MS } = {}) {
  let pending = [], history = [], busy = false, timer = null;
  const signal = (reason, item) => {
    try { notify({ reason, matchId: item?.payload?.matchId }); } catch { /* observador não pode bloquear a fila */ }
  };
  const save = () => {
    try { storage?.setItem(RESULT_QUEUE_KEY, JSON.stringify({ pending, history })); }
    catch { signal('storage_unavailable'); }
  };
  const remember = item => {
    history.push({ id: item.payload.matchId, until: now() + retentionMs });
    history = history.filter(x => x.until > now()).slice(-HISTORY_LIMIT);
  };
  try {
    const saved = JSON.parse(storage?.getItem(RESULT_QUEUE_KEY) || 'null');
    if (saved) {
      pending = saved.pending.filter(x => typeof x?.payload?.matchId === 'string'
        && Number.isFinite(x.created) && Number.isFinite(x.next) && Number.isInteger(x.attempts)).slice(0, limit);
      history = saved.history.filter(x => typeof x?.id === 'string' && x.until > now()).slice(-HISTORY_LIMIT);
    }
  } catch { signal('storage_unavailable'); }
  // POST interrompido pode já ter sido gravado; backend#259 não garante reenvio idempotente.
  pending = pending.filter(item => {
    if (!item.inFlight) return true;
    remember(item); signal('unconfirmed', item); return false;
  });

  function prune() {
    pending = pending.filter(item => {
      if (item.inFlight || now() - item.created < retentionMs) return true;
      remember(item); signal('expired', item); return false;
    });
    history = history.filter(x => x.until > now());
  }
  function schedule() {
    if (timer !== null) clearTimer(timer);
    timer = null;
    if (!pending.length || busy) return;
    const expiry = Math.min(...pending.map(x => x.created + retentionMs));
    const delay = Math.min(pending[0].next, expiry) - now();
    timer = setTimer(() => { timer = null; void drain(); }, Math.max(0, Math.min(delay, 2_147_483_647)));
  }
  function retryDelay(reply, attempts) {
    const value = reply.retryAfter?.trim();
    let delay;
    if (value && /^\d+$/.test(value)) delay = Math.min(retentionMs, Number(value) * 1000);
    else if (value && !/^[+-]?\d/.test(value)) delay = Date.parse(value) - now();
    if (!Number.isFinite(delay)) delay = Math.min(BACKOFF_MAX_MS, MIN_RETRY_MS * 2 ** Math.min(attempts - 1, 16));
    return Math.max(MIN_RETRY_MS, delay);
  }
  async function drain() {
    if (busy) return;
    busy = true;
    if (timer !== null) clearTimer(timer);
    timer = null;
    try {
      prune();
      while (pending.length && pending[0].next <= now()) {
        const item = pending[0];
        item.inFlight = true;
        save();
        let reply;
        try { reply = await send(item.payload); } catch { reply = null; }
        item.inFlight = false;
        // Só recusas pré-escrita comprovadas no backend#259 autorizam repetir um 503.
        const safe503 = reply?.status === 503 && ['submit_cooldown', 'rate_limit_unavailable',
          'identity_unavailable', 'submit_unavailable', 'not_configured'].includes(reply.error);
        const uncertain = !reply || ['submit_unconfirmed', 'upstream_unavailable'].includes(reply.error)
          || (reply.status === 503 && !safe503);
        const transient = !uncertain && (reply.status === 429 || safe503
          || reply.error === 'submit_cooldown');
        if (transient) {
          item.attempts++;
          item.next = now() + retryDelay(reply, item.attempts);
          prune(); save(); break;
        }
        pending.shift(); remember(item);
        if (uncertain) signal('unconfirmed', item);
        else if (reply.error || reply.status < 200 || reply.status >= 300) signal('rejected', item);
        save(); prune();
      }
    } finally { busy = false; save(); schedule(); }
  }
  function enqueue(payload) {
    prune();
    if (typeof payload?.matchId !== 'string' || !payload.matchId) return { error: 'missing_match_id' };
    if (pending.some(x => x.payload.matchId === payload.matchId) || history.some(x => x.id === payload.matchId))
      return { queued: true, duplicate: true };
    if (pending.length >= limit) { signal('queue_full', { payload }); return { error: 'queue_full' }; }
    pending.push({ payload: JSON.parse(JSON.stringify(payload)), created: now(), next: now(), attempts: 0 });
    save(); void drain();
    return { queued: true };
  }
  save();
  return { enqueue, drain };
}
