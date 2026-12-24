const mutacoes = {
  'lateral-mudo': ['const lat = vz * Math.sin(fwdYaw) - vx * Math.cos(fwdYaw);', 'const lat = 0;'],
  'lateral-espelhado': ['const lat = vz * Math.sin(fwdYaw) - vx * Math.cos(fwdYaw);', 'const lat = vx * Math.cos(fwdYaw) - vz * Math.sin(fwdYaw);'],
  'lateral-sem-z': ['const lat = vz * Math.sin(fwdYaw) - vx * Math.cos(fwdYaw);', 'const lat = -vx * Math.cos(fwdYaw);'],
  'flinch-remoto-mudo': ['vic.mesh?.ctrl?.flinch?.({ x: vic.pos.x - att.pos.x, z: vic.pos.z - att.pos.z }, d / 100, h);', 'void d;'],
  'flinch-remoto-sem-cabeca': ['vic.mesh?.ctrl?.flinch?.({ x: vic.pos.x - att.pos.x, z: vic.pos.z - att.pos.z }, d / 100, h);', 'vic.mesh?.ctrl?.flinch?.({ x: vic.pos.x - att.pos.x, z: vic.pos.z - att.pos.z }, d / 100);'],
  'morte-sem-direcao': ['vic.mesh?.ctrl?.die?.({ x: vic.pos.x - att.pos.x, z: vic.pos.z - att.pos.z });', 'vic.mesh?.ctrl?.die?.();'],
  'saque-mudo': ['if (trocouArma && ent._meshWeapon === e.weapon && !ent.mesh?.ctrl?.troca) ent.mesh?.ctrl?.draw?.();', 'void trocouArma;'],
  'cerimonia-online-muda': ['if (!resultadoDesconhecido) game._cerimoniaCorpos?.(winner);', 'void resultadoDesconhecido;'],
  'cerimonia-reset-mudo': ['game._retomarCorposDaCerimonia?.();', 'void 0;'],
};
export async function load(url, context, nextLoad) {
  const resultado = await nextLoad(url, context);
  if (!url.endsWith('/public/js/netgame.js')) return resultado;
  const par = mutacoes[process.env.REMOTOS_MUTANTE];
  if (!par) throw new Error('mutante desconhecido');
  const antes = resultado.source.toString();
  if (!antes.includes(par[0])) throw new Error('mutante não aplicou: ' + process.env.REMOTOS_MUTANTE);
  return { ...resultado, source: antes.replace(par[0], par[1]) };
}
