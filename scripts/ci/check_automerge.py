#!/usr/bin/env python3
"""Política de merge do csbrasil-bot: decide o `politica-merge` e o auto-merge nativo.

Duas saídas, de propósito separadas:

- `policy_state`/`policy_description`: o commit status `politica-merge` da head. O
  ruleset de `main` e `staging` exige esse contexto; `failure` ou `pending` segura
  QUALQUER merge que não seja de bypass actor (o dono), inclusive o auto-merge já armado.
- `auto_merge`: o bot pode armar o auto-merge nativo (merge commit). O GitHub mergeia
  quando os checks exigidos pelo ruleset ficarem verdes; o bot não espera check nenhum.

`eligible` continua sendo o critério antigo e completo (política + rollup inteiro verde +
estado CLEAN). Só ele autoriza merge DIRETO: quando o GitHub recusa armar porque o PR já
está limpo, ou enquanto os settings nativos não existem (ver `REQUIRED_CONTEXTS`).
"""
import json
import os
import sys

try:
    from scripts.ci.bot_sweep import fingerprint
    from scripts.ci.release_policy import is_hotfix
except ImportError:  # executado como script: sys.path[0] é scripts/ci
    from bot_sweep import fingerprint
    from release_policy import is_hotfix

GOOD = {"SUCCESS", "SKIPPED", "NEUTRAL"}
POLICY_CONTEXT = "politica-merge"
# Workflows do próprio bot não são portão: o run que avalia aparece IN_PROGRESS no rollup
# da head, e o classify que o despacha ainda está fechando o job. Contá-los deixava o
# rollup eternamente "pendente" (por isso o `pronto-pra-merge` quase nunca acendia).
BOT_WORKFLOWS = {"csbrasil-bot-automerge", "csbrasil-bot-pr-classify"}
HUMAN_LABELS = {"needs-human-gameplay", "needs-human-backend"}
# Contextos que o ruleset da base precisa exigir para o auto-merge nativo valer o mesmo
# que o merge direto antigo (rollup inteiro verde). Sem todos eles o bot NÃO arma: cai no
# merge direto com o critério completo. É o que torna seguro este código entrar antes
# dos settings. Fonte única da lista proposta em docs/quality-gates.md.
REQUIRED_COMMON = (
    "build", "dco", "english", "hotfix-ancestry", POLICY_CONTEXT,
    "portao-decide", "portao", "smoke-decide", "smoke", "chat-desktop",
)
REQUIRED_CONTEXTS = {
    "main": REQUIRED_COMMON + ("versao-bumpada", "ratchet"),
    "staging": REQUIRED_COMMON + ("versao-bumpada", "ratchet"),
}


def _latest_runs(rollup: list[dict]) -> list[dict]:
    """Um item por check: o rollup traz TODOS os runs do SHA, inclusive o SKIPPED de um
    run de draft e o CANCELLED de run de bot superado. Vale o mais recente por
    workflow+nome; item sem nome (fixture, dado parcial) não é deduplicado."""
    latest: dict = {}
    for index, item in enumerate(rollup):
        if item.get("__typename") == "CheckRun":
            name = item.get("name")
            key = ("run", item.get("workflowName"), name) if name else ("idx", index)
            when = item.get("startedAt") or item.get("completedAt") or ""
        else:
            context = item.get("context")
            key = ("ctx", context) if context else ("idx", index)
            when = item.get("createdAt") or item.get("startedAt") or ""
        atual = latest.get(key)
        if atual is None or when >= atual[0]:
            latest[key] = (when, item)
    return [item for _, item in latest.values()]


def check_rollup_ok(rollup: list[dict]) -> bool:
    for item in _latest_runs(rollup):
        t = item.get("__typename")
        if t == "CheckRun":
            if item.get("workflowName") in BOT_WORKFLOWS:
                continue
            if item.get("conclusion") not in GOOD:
                return False
        elif t == "StatusContext":
            if item.get("context") == POLICY_CONTEXT:
                continue  # é o status que esta decisão vai publicar
            if item.get("state") not in {"SUCCESS"}:
                return False
    return True


def decide(pr: dict) -> dict:
    """PR grande demais devolve `files: null` — não uma lista vazia.

    A leitura anterior (`pr.get("files", [])`) só cobria a CHAVE AUSENTE: com a chave
    presente e nula o `default` não vale e o `decide` morria de TypeError, que é check
    vermelho por defeito da régua, não por defeito do PR (medido no #623, 1720
    arquivos). Mesmo defeito e mesmo conserto do pr_classify.py (#624).

    E o remendo óbvio — `or []` e segue — é pior que o erro: sem a lista, o
    `touches_workflows` nunca acende e um PR que mexe em `.github/workflows/` sai
    ELEGÍVEL. Lista incompleta é DESCONHECIMENTO, e desconhecimento aqui trava.

    `statusCheckRollup` nulo entra na mesma conta pelo mesmo motivo: rollup que não deu
    para ler não é rollup verde. `unresolvedReviewThreads` ausente idem: conversa que
    não deu para contar não está resolvida.
    """
    labels = {l["name"] for l in (pr.get("labels") or [])}
    arquivos_brutos = pr.get("files")
    rollup_bruto = pr.get("statusCheckRollup")
    files = [f.get("path", "") for f in arquivos_brutos] if arquivos_brutos else []
    changed_files = int(pr.get("changedFiles") if pr.get("changedFiles") is not None else len(files))
    lista_incompleta = arquivos_brutos is None or changed_files > len(files)
    threads = pr.get("unresolvedReviewThreads")
    threads_desconhecidas = type(threads) is not int or threads < 0
    touches_workflows = any(path.startswith(".github/workflows/") for path in files)
    touches_sensitive = any(path.startswith(("public/", "src/", "supabase/")) for path in files)
    human_labels = labels.intersection(HUMAN_LABELS)
    human_blocked = touches_sensitive or bool(human_labels) or "needs-hotfix-review" in labels
    estragacodigo_blocked = (
        "needs-estragacodigo-resolution" in labels
        and "estragacodigo-resolved" not in labels
    )
    # Provas de classificação para o merge (sem os gatilhos de review no classify, o
    # sweep reclassifica com latência de até 15 min; a decisão usada nesse intervalo
    # tem de provar o que avaliou):
    # - `classify_state` é o estado de classificação publicado pelo login do bot: carrega
    #   a head e o digest da projeção canônica dos pareceres que o classificador
    #   REALMENTE viu (a leitura que alimentou o gate do estraga-codigo) — parecer que
    #   entrou depois dessa leitura não está no digest, e fica fora.
    # - `estragacodigo_resolved_at` responde se houve aceite DEPOIS do último parecer do
    #   estraga-codigo; parecer mais novo que a resolução é pendência, não limpeza.
    # A decisão de merge exige a prova MESMO SEM parecer visível (lista vazia ou
    # indisponível não prova classificação da head), e quando a aprovação depende do
    # rótulo `estragacodigo-resolved`, exige resolução legível E estritamente posterior
    # ao último parecer dele. Desconhecimento e ambiguidade travam (mesma regra do
    # resto do arquivo); nada aqui depende de thread do parecer.
    reviews = pr.get("latestReviews") or []
    state = pr.get("classify_state")
    if not isinstance(state, dict):
        state = None
    resolved_at = pr.get("estragacodigo_resolved_at") or ""
    reviews_do_estraga = [
        review for review in reviews
        if (review.get("author") or {}).get("login") == "estraga-codigo"
    ]
    ultimo_parecer = max(
        (review.get("submittedAt") or "") for review in reviews_do_estraga
    ) if reviews_do_estraga else ""
    review_apos_resolucao = bool(resolved_at) and bool(ultimo_parecer) and ultimo_parecer > resolved_at
    resolucao_ilegivel_ou_ambigua = (
        "estragacodigo-resolved" in labels
        and (not resolved_at or (bool(ultimo_parecer) and ultimo_parecer >= resolved_at))
    )
    classificacao_desconhecida = state is None
    head_divergente = bool(state) and state.get("head_oid") != pr.get("headRefOid")
    parecer_fora_do_digest = bool(state) and state.get("review_digest") != fingerprint(pr)["review_digest"]
    checks_green = bool(rollup_bruto) and check_rollup_ok(rollup_bruto)
    hotfix_main = is_hotfix(pr) and pr.get("baseRefName") == "main"
    hotfix_verified = any(
        item.get("__typename") == "CheckRun"
        and item.get("name") == "hotfix-ancestry"
        and item.get("conclusion") == "SUCCESS"
        for item in _latest_runs(rollup_bruto or [])
    )
    # A atestação ATUAL (pr_attestation, base viva) é o que vale quando a regra de
    # hotfix se aplica: o check homônimo por SHA não reage à base andando, e o
    # rótulo não prova ancestralidade. Sem atestação verde, hotfix na main não passa.
    hotfix_atestado = pr.get("hotfix_main_only") is True
    release_batch = (
        "release" in labels
        and not labels.intersection(HUMAN_LABELS | {"needs-hotfix-review"})
        and pr.get("baseRefName") == "main"
        and (not lista_incompleta or pr.get("full_diff_verified") is True)
        and pr.get("headRefName") == "staging"
        and (pr.get("headRepository") or {}).get("nameWithOwner") == pr.get("expected_repository")
        and bool(pr.get("expected_repository"))
    )
    eligible_safe = (
        not lista_incompleta
        and "safe-automerge" in labels
        and not touches_workflows
        and not human_blocked
        and (not hotfix_main or "release" in labels)
    )
    batch_review_ok = (
        "estragacodigo-resolved" in labels
        and pr.get("reviewDecision") != "CHANGES_REQUESTED"
        and not review_apos_resolucao
        and bool(resolved_at)
        and (not ultimo_parecer or ultimo_parecer < resolved_at)
    )

    # O status bloqueia merge de gente também, então só o que a política proíbe acende:
    # falha = pendência a consertar; pendente = falta decisão (dono/draft) ou dado.
    if estragacodigo_blocked:
        policy = ("failure", "estraga-codigo findings unresolved (needs-estragacodigo-resolution)")
    elif review_apos_resolucao:
        policy = ("failure", "estraga-codigo review newer than the resolution; re-run the classifier")
    elif classificacao_desconhecida:
        policy = ("pending", "classification state unknown; re-run the bot")
    elif head_divergente:
        policy = ("pending", "classification predates the current head; re-run the bot")
    elif parecer_fora_do_digest:
        policy = ("pending", "reviews changed since the last classification; re-run the bot")
    elif resolucao_ilegivel_ou_ambigua:
        policy = ("pending", "resolution missing or not after the review; re-run the bot")
    elif hotfix_main and not hotfix_atestado:
        policy = ("failure", "hotfix ancestry not attested for the current base; re-run the bot")
    elif pr.get("english_ok") is False:
        # O check `english` por SHA não vê edição de título sem push nem distingue
        # publicador: a decisão de merge reavalia o idioma com os dados ATUAIS.
        policy = ("failure", "PR title or description is not English (re-evaluated at merge time)")
    elif pr.get("english_ok") is not True:
        policy = ("pending", "current PR language evidence unavailable; re-run the bot")
    elif "needs-hotfix-review" in labels:
        policy = ("failure", "hotfix ancestry needs review (needs-hotfix-review)")
    elif lista_incompleta and pr.get("full_diff_verified") is not True:
        policy = ("pending", "policy inputs unknown (file list); re-run the bot")
    elif human_labels:
        policy = ("pending", f"owner decision required ({', '.join(sorted(human_labels))}); no auto-merge")
    elif touches_sensitive and not release_batch:
        # Mesmo sem label `needs-human-*` (classify atrasado, label removida à mão): diff em
        # public/, src/ ou supabase/ é decisão do dono. O lote oficial staging→main sempre
        # toca essas pastas, mas só recombina o que já passou pelo dono na staging.
        policy = ("pending", "owner decision required (diff touches public/, src/ or supabase/); no auto-merge")
    elif pr.get("isDraft", False):
        policy = ("pending", "draft pull request")
    else:
        policy = ("success", "no policy blocker")

    auto_merge = policy[0] == "success" and (
        (release_batch and batch_review_ok)
        or (eligible_safe and pr.get("reviewDecision") == "APPROVED")
    )
    # Merge direto exige cada contexto do ruleset-alvo PRESENTE e verde, não só "nenhum
    # vermelho": check exigido que nunca apareceu não é check verde. `politica-merge` fica
    # fora porque é o status que esta decisão publica. Base fora do mapa nunca mescla direto.
    verdes = {
        item.get("name") if item.get("__typename") == "CheckRun" else item.get("context")
        for item in _latest_runs(rollup_bruto or [])
        if (item.get("__typename") == "CheckRun" and item.get("conclusion") in GOOD)
        or (item.get("__typename") == "StatusContext" and item.get("state") == "SUCCESS")
    }
    exigidos = [c for c in REQUIRED_CONTEXTS.get(pr.get("baseRefName"), ()) if c != POLICY_CONTEXT]
    required_green = bool(exigidos) and all(contexto in verdes for contexto in exigidos)
    # Conversa aberta NÃO entra no status: resolver conversa não dispara Actions, e um
    # `failure` por conversa ficaria preso depois da resolução. Quem segura conversa aberta
    # é a regra nativa `required_review_thread_resolution` (o bot só arma quando a base a
    # exige, ver automerge_merge.missing_contexts), que o GitHub reavalia sozinho. O merge
    # DIRETO, que não passa pela regra nativa, exige zero conversa aberta e contagem lida.
    eligible = (
        auto_merge
        and pr.get("mergeStateStatus") in {"CLEAN", "HAS_HOOKS"}
        and checks_green
        and required_green
        and not threads_desconhecidas and threads == 0
        and (not hotfix_main or release_batch or (hotfix_verified and hotfix_atestado))
    )
    if auto_merge:
        policy = ("success", "no policy blocker; auto-merge armed")
    return {
        "eligible": eligible,
        "auto_merge": auto_merge,
        "policy_state": policy[0],
        "policy_description": policy[1],
        "merge_kind": "release-batch" if release_batch else "safe",
        "estragacodigo_blocked": estragacodigo_blocked,
        "touches_workflows": touches_workflows,
        "human_blocked": human_blocked,
        "lista_incompleta": lista_incompleta,
        "review_apos_resolucao": review_apos_resolucao,
        "resolucao_ilegivel_ou_ambigua": resolucao_ilegivel_ou_ambigua,
        "english_ok": pr.get("english_ok") is True,
        "hotfix_atestado": hotfix_atestado,
    }


# O que muda sem mudar a política: checks terminando e o mergeable recalculado. O resto
# (head, base, labels, arquivos, revisão, conversas, draft) mudou = decisão velha.
# latestReviews, classify_state e estragacodigo_resolved_at ficam fora de VOLATILE de
# propósito: um parecer novo do estraga-codigo tem de invalidar a decisão publicada.
VOLATILE = {"statusCheckRollup", "mergeStateStatus"}
POLICY_KEYS = ("auto_merge", "policy_state", "policy_description", "merge_kind",
               "estragacodigo_blocked", "touches_workflows", "human_blocked",
               "lista_incompleta", "review_apos_resolucao", "resolucao_ilegivel_ou_ambigua",
               "english_ok", "hotfix_atestado")


def revalidate_decision(evaluated_pr, evaluated_result, current_pr):
    """Reject stale policy even when a mutation leaves the decision unchanged."""
    def policy_inputs(pr):
        return {key: value for key, value in pr.items() if key not in VOLATILE}
    if policy_inputs(current_pr) != policy_inputs(evaluated_pr):
        raise ValueError("automerge policy inputs changed after evaluation; aborting")
    current_result = decide(current_pr)
    if any(current_result[key] != evaluated_result.get(key) for key in POLICY_KEYS):
        raise ValueError("automerge policy decision changed after evaluation; aborting")
    return current_result


def selftest() -> int:
    """Fixtures do que NUNCA pode virar merge automático.

    Este script decide merge sem humano no caminho. Nasceu sem teste, e um `not`
    trocado aqui mescla PR vermelho na main - o defeito mais caro que este
    arquivo consegue produzir. Cada caso abaixo é uma condição de bloqueio.
    """
    verdes = [
        {"__typename": "CheckRun", "workflowName": "gates", "name": contexto, "conclusion": "SUCCESS"}
        for contexto in REQUIRED_CONTEXTS["staging"] if contexto != POLICY_CONTEXT
    ]
    base = {
        "english_ok": True,
        "isDraft": False,
        "labels": [{"name": "safe-automerge"}],
        "files": [{"path": "docs/a.md"}],
        "reviewDecision": "APPROVED",
        "mergeStateStatus": "CLEAN",
        "baseRefName": "staging",
        "baseRefOid": "c" * 40,
        "headRefName": "feature/example",
        "headRefOid": "a" * 40,
        "statusCheckRollup": verdes,
        "unresolvedReviewThreads": 0,
    }

    # O próprio base nasce classificado em dia (o caminho feliz é um PR que o bot
    # já avaliou); com() preserva essa regra para as variações.
    base["classify_state"] = fingerprint(
        {k: v for k, v in base.items() if k not in VOLATILE})

    def com(**kw):
        # Toda fixture nasce classificada em dia: o estado publicado pelo bot é o
        # fingerprint do próprio PR (head e digest dos pareceres que o classificador
        # viu). Casos de divergência sobrescrevem `classify_state` depois.
        # O fingerprint da fixture ignora os campos VOLATILE: o estado real vem do
        # comentário publicado e não muda quando um check termina ou o mergeable é
        # recalculado — recalculá-lo aqui faria a revalidação abortar à toa.
        pr = dict(base)
        pr.update(kw)
        volateis = {k: pr.pop(k) for k in ("statusCheckRollup", "mergeStateStatus") if k in pr}
        if "classify_state" not in kw:
            pr["classify_state"] = fingerprint(pr)
        pr.update(volateis)
        return pr

    def digest_sem(review_at, resolved_at):
        """Estado publicado ANTES de um parecer: o digest não o contém."""
        pr = dict(base)
        pr.update(latestReviews=[{
            "author": {"login": "estraga-codigo"}, "state": "COMMENTED",
            "submittedAt": review_at,
        }], estragacodigo_resolved_at=resolved_at)
        pr["classify_state"] = fingerprint(pr)
        return pr["classify_state"]

    casos = [
        ("caminho feliz mescla", base, True),
        ("draft não mescla", com(isDraft=True), False),
        ("sem o label safe-automerge não mescla", com(labels=[]), False),
        ("PR que toca workflow não mescla", com(files=[{"path": ".github/workflows/ci.yml"}]), False),
        ("estragacodigo pendente bloqueia",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-estragacodigo-resolution"}]), False),
        ("estragacodigo resolvido com data legível libera",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-estragacodigo-resolution"},
                     {"name": "estragacodigo-resolved"}],
             estragacodigo_resolved_at="2026-12-03T12:00:00Z"), True),
        ("resolução sem data não libera",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-estragacodigo-resolution"},
                     {"name": "estragacodigo-resolved"}]), False),
        ("resolução na mesma data do parecer é ambígua e não libera",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-estragacodigo-resolution"},
                     {"name": "estragacodigo-resolved"}],
             latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T09:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), False),
        ("parecer novo do estraga-codigo invalida a resolução (sem thread)",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), False),
        ("parecer novo do estraga-codigo invalida mesmo com digest em dia",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-estragacodigo-resolution"},
                     {"name": "estragacodigo-resolved"}],
             latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), False),
        ("resolução depois do parecer, digest em dia, mescla",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T08:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), True),
        ("parecer que chegou depois da leitura do classify não consta no digest",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T11:00:00Z",
             classify_state=digest_sem("2026-12-03T07:00:00Z", "2026-12-03T06:00:00Z")), False),
        ("head divergente da classificação: pendente",
         com(classify_state=dict(fingerprint(base), head_oid="b" * 40)), False),
        ("prova de classificação ausente bloqueia mesmo sem parecer visível",
         com(classify_state=None), False),
        ("idioma reavaliado na decisão reprova título fora do inglês",
         com(english_ok=False), False),
        ("idioma reavaliado desconhecido bloqueia o merge",
         com(english_ok=None), False),
        ("parecer do estraga-codigo sem estado de classificação legível não mescla",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T11:00:00Z",
             classify_state=None), False),
        ("parecer novo de outro revisor com digest em dia não trava",
         com(latestReviews=[{"author": {"login": "humano"}, "state": "APPROVED",
                             "submittedAt": "2026-12-03T10:00:00Z"}]), True),
        ("label sem regra de revisão não bloqueia",
         com(labels=[{"name": "safe-automerge"}, {"name": "legacy-review-note"}]), True),
        ("mudança pedida não mescla", com(reviewDecision="CHANGES_REQUESTED"), False),
        ("revisão obrigatória pendente não mescla", com(reviewDecision="REVIEW_REQUIRED"), False),
        ("decisão de revisão ausente não mescla", com(reviewDecision=None), False),
        ("conflito não mescla", com(mergeStateStatus="DIRTY"), False),
        ("check vermelho não mescla",
         com(statusCheckRollup=[{"__typename": "CheckRun", "conclusion": "FAILURE"}]), False),
        ("check pendente não mescla",
         com(statusCheckRollup=[{"__typename": "CheckRun", "conclusion": None}]), False),
        ("status legado vermelho não mescla",
         com(statusCheckRollup=[{"__typename": "StatusContext", "state": "FAILURE"}]), False),
        ("skipped e neutral não bloqueiam",
         com(statusCheckRollup=[{"__typename": "CheckRun", "conclusion": "SKIPPED"},
                                {"__typename": "CheckRun", "conclusion": "NEUTRAL"}] + verdes), True),
        ("check exigido ausente não mescla (ausente não é verde)",
         com(statusCheckRollup=[item for item in verdes if item["name"] != "portao"]), False),
        ("base fora do ruleset-alvo não mescla direto", com(baseRefName="feature/x"), False),
        ("lista de arquivos nula (PR grande) não mescla",
         com(files=None, changedFiles=1720), False),
        ("lista truncada conta como desconhecida",
         com(files=[{"path": "docs/a.md"}], changedFiles=300), False),
        ("lista completa e declarada mescla",
         com(files=[{"path": "docs/a.md"}], changedFiles=1), True),
        ("rollup nulo não mescla", com(statusCheckRollup=None), False),
        ("rollup vazio não prova build verde", com(statusCheckRollup=[]), False),
        ("lote oficial verde mescla mesmo com superfícies sensíveis já integradas",
         com(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
             estragacodigo_resolved_at="2026-12-03T12:00:00Z", files=[{"path": ".github/workflows/ci.yml"}],
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), True),
        ("lote oficial sem resolução de revisão não mescla nem com aprovação",
          com(labels=[{"name": "release"}], baseRefName="main", headRefName="staging",
              headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote resolvido com parecer novo do estraga-codigo não mescla",
         com(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client",
             latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), False),
        ("lote com lista incompleta e diff Git verificado mescla",
         com(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
             estragacodigo_resolved_at="2026-12-03T12:00:00Z",
             files=None, changedFiles=1720, full_diff_verified=True,
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), True),
        ("lote com lista incompleta e sem prova de diff não mescla",
         com(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
             files=None, changedFiles=1720,
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote resolvido mescla sem reviewDecision formal",
         com(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
             estragacodigo_resolved_at="2026-12-03T12:00:00Z",
             reviewDecision=None, baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), True),
        ("lote com mudanças pedidas não mescla nem com label de resolução",
         com(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
             reviewDecision="CHANGES_REQUESTED", baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote de fork não mescla",
         com(labels=[{"name": "release"}], baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "fork/client"}, expected_repository="corosolto/client"), False),
        ("staging de outro repo do mesmo dono não mescla",
         com(labels=[{"name": "release"}], baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/other"}, expected_repository="corosolto/client"), False),
        ("branch comum com label release não vira lote",
         com(labels=[{"name": "release"}], baseRefName="main", headRefName="feature",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote com check vermelho não mescla",
         com(labels=[{"name": "release"}], baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client",
             statusCheckRollup=[{"__typename": "CheckRun", "conclusion": "FAILURE"}]), False),
        ("lote com revisão pendente não mescla",
         com(labels=[{"name": "release"}, {"name": "needs-estragacodigo-resolution"}],
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote com bloqueio de hotfix não mescla",
         com(labels=[{"name": "release"}, {"name": "needs-hotfix-review"}],
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote com bloqueio humano de gameplay não mescla",
         com(labels=[{"name": "release"}, {"name": "needs-human-gameplay"}],
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("lote com bloqueio humano de backend não mescla",
         com(labels=[{"name": "release"}, {"name": "needs-human-backend"}],
             baseRefName="main", headRefName="staging",
             headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client"), False),
        ("label manual não libera gameplay",
         com(files=[{"path": "public/js/game.js"}]), False),
        ("label manual não libera backend",
         com(files=[{"path": "src/pages/api/ranking.ts"}]), False),
        ("label humana pendente bloqueia mesmo em docs",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-human-gameplay"}]), False),
        ("hotfix com ancestry incerta não mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-hotfix-review"}]), False),
        ("hotfix na main sem check de ancestry não mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release"}],
             baseRefName="main",
             statusCheckRollup=[item for item in verdes if item["name"] != "hotfix-ancestry"]), False),
        ("hotfix na main com ancestry verde e atestação atual mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release"}],
             baseRefName="main", hotfix_main_only=True, statusCheckRollup=verdes), True),
        ("título hotfix na main sem atestação não mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "release"}], title="hotfix: fix a crash",
             baseRefName="main", statusCheckRollup=verdes), False),
        ("título hotfix na main com ancestry verde e atestação atual mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "release"}], title="hotfix: fix a crash",
             baseRefName="main", hotfix_main_only=True, statusCheckRollup=verdes), True),
        ("título hotfix na staging segue a política da base",
         com(labels=[{"name": "safe-automerge"}], title="hotfix: fix a crash",
             baseRefName="staging", statusCheckRollup=verdes), True),
        ("hotfix na main sem atestação atual não mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release"}],
             baseRefName="main", statusCheckRollup=verdes), False),
        ("hotfix na main com atestação vermelha não mescla",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release"}],
             baseRefName="main", hotfix_main_only=False, statusCheckRollup=verdes), False),
        ("hotfix na main com ancestry vermelha não mescla (atestado verde não salva)",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release"}],
             baseRefName="main", hotfix_main_only=True,
             statusCheckRollup=[
                 {"__typename": "CheckRun", "workflowName": "gates", "name": "hotfix-ancestry",
                  "conclusion": "FAILURE"},
             ] + [item for item in verdes if item["name"] != "hotfix-ancestry"]), False),
        ("hotfix na staging não exige ancestry main-only para integrar",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release-hotfix"}],
             baseRefName="staging"), True),
        ("conversa de revisão aberta não mescla", com(unresolvedReviewThreads=1), False),
        ("conversas não contadas não mescla", com(unresolvedReviewThreads=None), False),
        ("run velho vermelho superado por run novo verde mescla",
         com(statusCheckRollup=[
             {"__typename": "CheckRun", "workflowName": "smoke-web", "name": "smoke",
              "conclusion": "FAILURE", "startedAt": "2026-11-17T01:00:00Z"},
             {"__typename": "CheckRun", "workflowName": "smoke-web", "name": "smoke",
              "conclusion": "SUCCESS", "startedAt": "2026-11-17T02:00:00Z"}] + verdes), True),
        ("run novo vermelho vence run velho verde",
         com(statusCheckRollup=[
             {"__typename": "CheckRun", "workflowName": "smoke-web", "name": "smoke",
              "conclusion": "SUCCESS", "startedAt": "2026-11-17T01:00:00Z"},
             {"__typename": "CheckRun", "workflowName": "smoke-web", "name": "smoke",
              "conclusion": "FAILURE", "startedAt": "2026-11-17T02:00:00Z"}] + verdes), False),
        ("run do próprio bot em andamento não é portão",
         com(statusCheckRollup=[
             {"__typename": "CheckRun", "workflowName": "csbrasil-bot-automerge", "name": "automerge",
              "conclusion": None},
             {"__typename": "CheckRun", "workflowName": "csbrasil-bot-pr-classify", "name": "classify",
              "conclusion": "CANCELLED"}] + verdes), True),
        ("status antigo do politica-merge não trava a reavaliação",
         com(statusCheckRollup=[
             {"__typename": "StatusContext", "context": "politica-merge", "state": "PENDING"}] + verdes), True),
        ("check de terceiro com mesmo nome de job do bot não é ignorado",
         com(statusCheckRollup=[
             {"__typename": "CheckRun", "workflowName": "ci", "name": "automerge", "conclusion": "FAILURE"}]), False),
    ]
    erros = 0
    for nome, pr, esperado in casos:
        obtido = decide(pr)["eligible"]
        ok = obtido == esperado
        erros += 0 if ok else 1
        print(f"  {'ok  ' if ok else 'FALHOU'} {nome}: eligible={obtido} (esperado {esperado})")

    lote = dict(labels=[{"name": "release"}, {"name": "estragacodigo-resolved"}],
                estragacodigo_resolved_at="2026-12-03T12:00:00Z",
                baseRefName="main", headRefName="staging",
                headRepository={"nameWithOwner": "corosolto/client"}, expected_repository="corosolto/client")
    sem_idioma = com()
    del sem_idioma["english_ok"]
    # (nome, pr, auto_merge esperado, policy_state esperado)
    politica = [
        ("caminho feliz arma e fica verde", base, True, "success"),
        ("check ainda rodando não impede armar: o nativo espera",
         com(statusCheckRollup=[{"__typename": "CheckRun", "conclusion": None}], mergeStateStatus="BLOCKED"),
         True, "success"),
        ("PR comum sem safe-automerge: verde para merge humano, sem armar",
         com(labels=[]), False, "success"),
        ("workflow: verde para merge humano, sem armar",
         com(files=[{"path": ".github/workflows/ci.yml"}]), False, "success"),
        ("estraga-codigo pendente: vermelho",
         com(labels=[{"name": "safe-automerge"}, {"name": "needs-estragacodigo-resolution"}]), False, "failure"),
        ("idioma reavaliado reprova: vermelho",
         com(english_ok=False), False, "failure"),
        ("prova de idioma ausente: pendente mesmo com checks verdes",
         sem_idioma, False, "pending"),
        ("prova de idioma nula: pendente",
         com(english_ok=None), False, "pending"),
        ("prova de idioma não booleana: pendente",
         com(english_ok="true"), False, "pending"),
        ("parecer novo do estraga-codigo: vermelho",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), False, "failure"),
        ("parecer fora do digest: pendente",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T11:00:00Z",
             classify_state=digest_sem("2026-12-03T07:00:00Z", "2026-12-03T06:00:00Z")),
         False, "pending"),
        ("parecer sem estado de classificação legível: pendente",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T11:00:00Z",
             classify_state=None), False, "pending"),
        ("needs-hotfix-review: vermelho",
         com(labels=[{"name": "needs-hotfix-review"}]), False, "failure"),
        ("conversa aberta não pinta o status: a regra nativa segura e reavalia sozinha",
         com(unresolvedReviewThreads=2), True, "success"),
        ("conversas não contadas não travam o status (só o merge direto)",
         com(unresolvedReviewThreads=None), True, "success"),
        ("gameplay: pendente, decisão do dono",
         com(labels=[{"name": "needs-human-gameplay"}]), False, "pending"),
        ("draft: pendente", com(isDraft=True), False, "pending"),
        ("PR sensível sem label needs-human-*: pendente (decisão do dono)",
         com(labels=[], files=[{"path": "public/js/game.js"}]), False, "pending"),
        ("PR sensível com safe-automerge e sem label humana: pendente, não arma",
         com(files=[{"path": "src/pages/api/ranking.ts"}]), False, "pending"),
        ("lote oficial que toca public/src continua verde e arma",
         com(**dict(lote, files=[{"path": "public/js/game.js"}, {"path": "src/pages/index.astro"}],
                    changedFiles=2)), True, "success"),
        ("lista incompleta sem prova de diff: pendente",
         com(files=None, changedFiles=1720), False, "pending"),
        ("lote oficial resolvido arma", com(**lote), True, "success"),
        ("lote oficial com mudanças pedidas não arma",
         com(**lote, reviewDecision="CHANGES_REQUESTED"), False, "success"),
        ("hotfix na main com release e atestação verde arma; hotfix-ancestry exigido pelo ruleset segura",
         com(labels=[{"name": "safe-automerge"}, {"name": "hotfix"}, {"name": "release"}],
             baseRefName="main", hotfix_main_only=True),
         True, "success"),
    ]
    for nome, pr, arma, estado in politica:
        resultado = decide(pr)
        ok = (resultado["auto_merge"] == arma and resultado["policy_state"] == estado
              and len(resultado["policy_description"]) <= 140)
        erros += 0 if ok else 1
        print(f"  {'ok  ' if ok else 'FALHOU'} {nome}: auto_merge={resultado['auto_merge']} "
              f"politica={resultado['policy_state']} (esperado {arma}/{estado})")
    for nome, pr, esperado in casos:
        resultado = decide(pr)
        if resultado["eligible"] and not resultado["auto_merge"]:
            erros += 1
            print(f"  FALHOU {nome}: merge direto elegível sem a política permitir armar")
        if resultado["auto_merge"] and resultado["policy_state"] != "success":
            erros += 1
            print(f"  FALHOU {nome}: auto-merge com politica-merge fora do verde")
    if any(POLICY_CONTEXT not in contextos for contextos in REQUIRED_CONTEXTS.values()):
        erros += 1
        print("  FALHOU um ruleset proposto não exige politica-merge")

    evaluated_result = decide(base)
    revalidation_cases = [
        ("revalidação inalterada preserva elegibilidade", dict(base), True),
        ("revalidação rejeita label posterior", com(labels=[
            {"name": "safe-automerge"}, {"name": "target:staging"},
        ]), False),
        ("revalidação rejeita review posterior", com(reviewDecision="CHANGES_REQUESTED"), False),
        ("revalidação rejeita parecer do estraga-codigo posterior à avaliação",
         com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                             "submittedAt": "2026-12-03T10:00:00Z"}],
             estragacodigo_resolved_at="2026-12-03T09:00:00Z"), False),
        ("check terminando depois não invalida a política", com(statusCheckRollup=[
            {"__typename": "CheckRun", "conclusion": "FAILURE"},
        ]), True),
        ("revalidação rejeita conversa aberta depois", com(unresolvedReviewThreads=1), False),
        ("revalidação rejeita head nova", com(headRefOid="f" * 40), False),
    ]
    for nome, current_pr, deve_aceitar in revalidation_cases:
        try:
            revalidate_decision(base, evaluated_result, current_pr)
        except ValueError:
            aceitou = False
        else:
            aceitou = True
        ok = aceitou == deve_aceitar
        erros += 0 if ok else 1
        print(f"  {'ok  ' if ok else 'FALHOU'} {nome}")

    # Caso estável com parecer e resolução: a MESMA evidência nas duas leituras
    # atravessa a revalidação (o que automerge_merge faz coletando de novo).
    estavel = com(latestReviews=[{"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
                                  "submittedAt": "2026-12-03T08:00:00Z"}],
                  estragacodigo_resolved_at="2026-12-03T09:00:00Z")
    try:
        revalidate_decision(estavel, decide(estavel), dict(estavel))
    except ValueError:
        erros += 1
        print("  FALHOU caso estável com parecer e resolução atravessa a revalidação")
    else:
        print("  ok   caso estável com parecer e resolução atravessa a revalidação")
    return 0 if not erros else 1


def main() -> int:
    if "--selftest" in sys.argv:
        return selftest()
    payload = json.load(sys.stdin)
    payload['expected_repository'] = os.environ.get('GITHUB_REPOSITORY', '')
    print(json.dumps(decide(payload)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
