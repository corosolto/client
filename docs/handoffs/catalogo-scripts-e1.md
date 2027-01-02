# E1 — catálogo dos scripts

- Base: origin/staging; nenhum script ou comentário removido ou renomeado.
- Registro: `tools/eval/registry.json`; página: `docs/docs/reguas.md`.
- Reproduzir: `node tools/gen-reguas.mjs`; conferir: `node tools/gen-reguas.mjs --check`.
- Atualizar evidência privada: `node tools/gen-reguas.mjs --progress=<checkout>`.
- A busca lê executores, dependências, docs, skills e snapshot pinado de KNOWN-BUGS.
- A lista fora dos executores é gerada, com motivo por entrada; não autoriza remoção.
- CM4 em `eval:camadas` cobra cobertura, classes, entradas órfãs e documentação atual.
- Baseline: script novo sem classificação passava; prova real agora exige CM4 vermelho.
- Revisão adversarial: exclui docs compiladas, exige invocação e reconhece chamadas diretas.
- Validação e limitações: consultar o corpo do PR e os resultados dos portões.
- E2 migra somente os cabeçalhos; E3/E4 aguardam revisão de arquitetura.
