// O canal pertence ao pai que iniciou este servidor; seu fechamento não depende do loop do pai.
// O servidor lidera o próprio grupo (serve-eval.mjs): sair sozinho deixaria o `workerd` vivo.
const sair = () => { try { process.kill(-process.pid, 'SIGKILL'); } catch { process.exit(); } };
if (process.channel) {
  process.once('disconnect', sair);
  process.channel.unref();
  if (!process.connected) sair();
}
