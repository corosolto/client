import { strict as assert } from 'node:assert';
import { useEgo } from './lib/browser-routing.mjs';
for (const platform of ['linux', 'darwin']) {
  assert.equal(useEgo(platform, { EGO_TASK_SPACE: '42' }), platform === 'darwin');
  assert.equal(useEgo(platform, {}), false);
}
console.log('browser routing regression passed');
const { readFileSync } = await import('node:fs');
for (const file of ['lobby-flavio-browser-gate.mjs', 'operacao-flavio-browser-gate.mjs', 'operacao-flavio-browser.mjs']) {
  assert.match(readFileSync(new URL(file, import.meta.url), 'utf8'), /useEgo\(process\.platform, process\.env\)/);
}
const operation = readFileSync(new URL('operacao-flavio-browser.mjs', import.meta.url), 'utf8');
assert.ok(operation.indexOf('await linuxGpuEvidence(browser, page)') < operation.indexOf("window.__game?.state === 'live'"));
assert.ok(operation.lastIndexOf('await linuxGpuEvidence(browser, page)') > operation.indexOf("window.__game?.state === 'live'"));
const { linuxGpuEvidence, classifyGpuEnvironment } = await import('./lib/gpu-profile.mjs');
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const absent = await linuxGpuEvidence({ newBrowserCDPSession: async () => ({ send: async () => ({ gpu: { featureStatus: { webgl: 'enabled' }, devices: [{ vendorId: 4098, deviceId: 5710 }] } }), detach: async () => {} }) }, { evaluate: async (fn) => fn() });
assert.equal(classifyGpuEnvironment('linux', absent.gpu, absent.webgl2, absent.acceleration, absent.device).reason, 'webgl2_unavailable');
console.log('missing context and probe ordering regression passed');
