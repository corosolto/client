// Filho que nunca liga a porta nem anuncia `eval server ->`: quem responde é o intruso do teste.
setTimeout(() => process.exit(1), Number(process.env.FILHO_VIVE_MS || 1500));
