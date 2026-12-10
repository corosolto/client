// O canal pertence ao pai que iniciou este servidor; seu fechamento não depende do loop do pai.
if (process.channel) {
  process.once('disconnect', () => process.exit());
  process.channel.unref();
  if (!process.connected) process.exit();
}
