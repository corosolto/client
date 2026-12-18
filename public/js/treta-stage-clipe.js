// Clipe que a vitrine toca: o pedido pelo nome só vale se tiver movimento; um quadro só congela a pose de ligação.
const VIVO = 0.2;

export function clipeDaVitrine(clips, coin = false) {
  const vivo = (c) => c.duration > VIVO;
  return clips.find((c) => c.name === (coin ? 'CoinSpin' : 'showroomIdle') && vivo(c))
    || clips.find((c) => /idle|spin/i.test(c.name) && vivo(c))
    || clips[0];
}
