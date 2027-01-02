/* Medição assíncrona na página sem promessa no protocolo do depurador.
   No Chrome 151 o `page.evaluate` pode cair com "Resulting promise was garbage collected" DEPOIS de medir: a
   promessa já resolvida é recolhida antes do aviso ao Playwright, e guardá-la na página não impede (a que some é a
   de fora, que o Playwright cria). Aqui a página guarda a promessa e o resultado, e a régua só consulta.
   O resultado precisa caber em JSON. Travou ou perdeu a página: erro com o nome da medição, sem repetir. */
const sessoes = new WeakMap();
let ultima = 0;

export async function medeNaPagina(page, medir, argumento, { nome, limiteMs }) {
  if (!sessoes.has(page)) sessoes.set(page, page.context().newCDPSession(page));
  const cdp = await sessoes.get(page), fim = Date.now() + limiteMs, chave = `__medidaDaRegua${++ultima}`;
  const roda = async (expression) => {
    let prazo;
    const travou = new Promise((_, reprova) => {
      prazo = setTimeout(() => reprova(new Error(`${nome}: a medição travou, sem resultado em ${limiteMs / 1000} s`)), Math.max(0, fim - Date.now()));
    });
    try {
      const { result, exceptionDetails: erro } = await Promise.race([cdp.send('Runtime.evaluate', { expression, returnByValue: true }), travou]);
      if (erro) throw new Error(`${nome}: ${erro.exception?.description || erro.text}`);
      return result.value;
    } finally { clearTimeout(prazo); }
  };
  await roda(`{ const m = globalThis.${chave} = { pronta: false };
    m.promessa = (async () => (${medir})(${JSON.stringify(argumento)}))()
      .then((valor) => { m.valor = valor; }, (e) => { m.erro = String(e?.stack || e); }).finally(() => { m.pronta = true; }); }`);
  for (;;) {
    const m = await roda(`(({ promessa, ...m }) => m)(globalThis.${chave} || { perdida: true })`);
    if (m.perdida) throw new Error(`${nome}: a página recarregou no meio da medição`);
    if (m.pronta) {
      await roda(`void delete globalThis.${chave}`);
      if (m.erro) throw new Error(`${nome}: ${m.erro}`);
      return m.valor;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
