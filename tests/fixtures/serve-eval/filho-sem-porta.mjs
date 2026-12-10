// Filho que nunca liga a porta nem anuncia `eval server ->`: quem responde é o intruso do teste.
if (process.env.FILHO_ERRO) process.stderr.write(process.env.FILHO_ERRO);
setTimeout(() => process.exit(1), Number(process.env.FILHO_VIVE_MS || 1500));
