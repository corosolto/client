export const classifyGpuEnvironment = (platform, gpu, webgl2, acceleration, device) => {
  if (platform !== 'darwin' && platform !== 'linux') return { ok: false, stage: 'platform', reason: 'platform_not_supported' };
  if (webgl2 !== true) return { ok: false, stage: 'webgl2', reason: 'webgl2_unavailable' };
  if (typeof gpu !== 'string' || !gpu.trim()) return { ok: false, stage: 'gpu', reason: 'gpu_absent' };
  if (/swiftshader|software|llvmpipe|softpipe|swrast|lavapipe/i.test(gpu)) return { ok: false, stage: 'gpu', reason: 'gpu_software' };
  if (platform === 'darwin' && !/Apple M4 Pro|Metal/i.test(gpu)) return { ok: false, stage: 'gpu', reason: 'gpu_not_supported' };
  if (platform === 'linux' && !/\bAMD\b.*(?:\bRadeon\b|\bRADV\b)/i.test(gpu)) return { ok: false, stage: 'gpu', reason: 'gpu_not_supported' };
  if (platform === 'linux' && (device?.vendorId !== 4098 || !Number.isSafeInteger(device?.deviceId) || device.deviceId <= 0)) return { ok: false, stage: 'gpu', reason: 'gpu_device_unavailable' };
  if (platform === 'linux' && acceleration !== 'enabled') return { ok: false, stage: 'gpu', reason: 'gpu_acceleration_unavailable' };
  return { ok: true, stage: 'profile' };
};

export async function linuxGpuEvidence(browser, page) {
  const measured = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return { webgl2: !!gl, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null };
  });
  const session = await browser.newBrowserCDPSession();
  try {
    const info = await session.send('SystemInfo.getInfo');
    return { ...measured, acceleration: info.gpu?.featureStatus?.webgl, device: info.gpu?.devices?.[0] };
  } finally { await session.detach(); }
}
