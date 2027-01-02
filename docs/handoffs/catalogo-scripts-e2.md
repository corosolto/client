# E2 — cabeçalhos e desenho de E3

- E2 depende do PR de E1; mantém todos os nomes e comandos executáveis.
- Cabeçalhos integrais: `tools/eval/script-notes.json`; catálogo e página continuam gerados.
- A auditoria de mutantes anunciados e a prova semântica leem a nova fonte.
- Prova de migração: comparar package e notas contra o commit base de E2.
- Validação e limitações: consultar o corpo do PR e os resultados dos portões.

## Desenho de E3 — aguarda revisão, sem implementação

- Dados em `tools/eval/registry/<camada>.json`, usando as chaves de `camadas.json`, mais `site.json`.
- Cada definição contém nome estável, comando integral, descrição e evidência de mutação.
- O gerador monta índice e documentação; não duplica listas de execução.
- Um loader puro fornece comandos aos consumidores e falha em nome duplicado ou camada ausente.
- `npm run eval -- <nome>` resolve a definição; preserva cwd, ambiente, argumentos e saída.
- Composição mantém ordem, interrupção de `&&`, status de saída, pre/post e seleção de mutantes.
- Os comandos de uso humano ficam no package; aliases existentes só saem com migração dos consumidores.
- Gatilhos, suites, lotes, hooks e leitores de package migram juntos no PR de E3.
- Inventário desses leitores é gerado por busca, não uma lista manual neste handoff.
- Prova: comparar comandos expandidos e rastros de execução antes/depois, inclusive falha intermediária.
- Mutantes: definição ausente, alias quebrado, ordem trocada, argumento perdido e CI cego à fonte nova.
- Nada de E3 ou E4 foi implementado; aguardar revisão deste desenho.
