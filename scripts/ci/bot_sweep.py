#!/usr/bin/env python3
"""Persistent, change-aware state for the scheduled classify sweep.

The `automerge` kind stays decodable: PRs opened before 17/11/2026 still carry the
automerge sweep marker, and it must keep NOT suppressing a classify dispatch.
"""
import base64
import binascii
import hashlib
import json
import re
import sys
import subprocess

PREFIX = "<!-- csbrasil-bot-sweep:"
SUFFIX = " -->"
BOT_AUTHOR = "csbrasil-bot"
BOT_AUTHORS = {BOT_AUTHOR, "github-actions[bot]"}
STATE_RE = re.compile(r"<!-- csbrasil-bot-sweep:(classify|automerge):([A-Za-z0-9_-]+) -->")

OPEN_PRS_QUERY = """
query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(first: 100, after: $endCursor, states: OPEN,
                 orderBy: {field: UPDATED_AT, direction: DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title body isDraft baseRefName baseRefOid mergeStateStatus
        headRefName headRefOid reviewDecision
        headRepository { nameWithOwner }
        assignees(first: 100) { nodes { login } }
        labels(first: 100) { nodes { name } }
        latestReviews(first: 100) {
          nodes { author { login } state submittedAt commit { oid } }
        }
        reviewRequests(first: 100) {
          nodes {
            requestedReviewer {
              __typename
              ... on User { login }
              ... on Team { name slug }
            }
          }
        }
        statusCheckRollup {
          contexts(first: 100) {
            nodes {
              __typename
              ... on CheckRun { name conclusion status detailsUrl }
              ... on StatusContext { context state targetUrl }
            }
          }
        }
      }
    }
  }
}
"""


def _digest(value):
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
    return hashlib.sha256(encoded).hexdigest()


def _open_prs_from_pages(pages):
    if not isinstance(pages, list) or not pages:
        raise ValueError("GitHub returned no GraphQL pages")
    result = []
    numbers = set()
    last = len(pages) - 1
    for index, page in enumerate(pages):
        try:
            connection = page["data"]["repository"]["pullRequests"]
            nodes = connection["nodes"]
            has_next = connection["pageInfo"]["hasNextPage"]
        except (KeyError, TypeError) as error:
            raise ValueError("GitHub returned a malformed open PR page") from error
        if not isinstance(nodes, list) or type(has_next) is not bool:
            raise ValueError("GitHub returned a malformed open PR connection")
        if has_next != (index < last):
            raise ValueError("GitHub open PR pagination was incomplete")
        for source in nodes:
            if not isinstance(source, dict):
                raise ValueError("GitHub returned a malformed open PR")
            pr = dict(source)
            number = pr.get("number")
            if type(number) is not int or number <= 0 or number in numbers:
                raise ValueError("GitHub returned an invalid or duplicate open PR number")
            numbers.add(number)
            for field in ("assignees", "labels", "latestReviews", "reviewRequests"):
                connection_value = pr.get(field)
                if not isinstance(connection_value, dict) or not isinstance(connection_value.get("nodes"), list):
                    raise ValueError(f"GitHub returned malformed {field} for PR #{number}")
                pr[field] = connection_value["nodes"]
            rollup = pr.get("statusCheckRollup")
            if rollup is None:
                pr["statusCheckRollup"] = []
            else:
                contexts = rollup.get("contexts") if isinstance(rollup, dict) else None
                if not isinstance(contexts, dict) or not isinstance(contexts.get("nodes"), list):
                    raise ValueError(f"GitHub returned a malformed status rollup for PR #{number}")
                pr["statusCheckRollup"] = contexts["nodes"]
            result.append(pr)
    return result


def open_pr_inventory(repository):
    if not isinstance(repository, str) or repository.count("/") != 1:
        raise ValueError("repository must be owner/name")
    owner, name = repository.split("/")
    if not owner or not name:
        raise ValueError("repository must be owner/name")
    raw = subprocess.check_output([
        "gh", "api", "graphql", "--paginate", "--slurp",
        "-f", f"owner={owner}", "-f", f"name={name}", "-f", f"query={OPEN_PRS_QUERY}",
    ], text=True)
    return _open_prs_from_pages(json.loads(raw))


def review_projection(pr):
    """Canonical review projection: the SAME digest from any reader.

    The proof of classification is computed from the paginated REST read of
    `/pulls/{n}/reviews` — the read the estraga-codigo gate uses — on BOTH sides:
    the classify workflow records what the gate read, and the automerge collects
    the same read before deciding and before revalidating. GraphQL `latestReviews`
    delivers a different subset (measured on #1499: 54 REST reviews against 1 in
    GraphQL), so it never feeds this projection. Only the four fields the REST
    payload supplies enter it — including the commit each review was submitted
    on, which the gate uses to tie a review to a head — sorted canonically so
    source order cannot change the digest.
    """
    projected = []
    for review in pr.get("latestReviews") or []:
        author = (review.get("author") or {}).get("login") or (review.get("user") or {}).get("login")
        submitted = review.get("submittedAt") or review.get("submitted_at") or ""
        commit = (review.get("commit") or {}).get("oid") or review.get("commit_id") or ""
        projected.append({"author": author, "state": review.get("state"),
                          "submittedAt": submitted, "commit": commit})
    return sorted(projected, key=lambda item: (item["submittedAt"] or "", item["author"] or "",
                                               item["state"] or "", item["commit"] or ""))


def review_request_projection(pr):
    """Canonical review-request projection: `login` only.

    gh pr view delivers review requests with extra fields (`__typename`); the
    REST requested_reviewers payload does not have them. The digest must not
    depend on which reader supplied the list.
    """
    return sorted(
        (request.get("login") or "") for request in pr.get("reviewRequests") or []
    )


def rest_review_reads(pr_number, repository):
    """The paginated REST read of reviews and review requests for one PR.

    Single source of the review projection: the classify gate, the automerge
    decision, the automerge revalidation and the sweep debounce all call this,
    so a state published from one read is comparable with every other.
    """
    if not isinstance(pr_number, int) or pr_number <= 0:
        raise ValueError("pr_number must be a positive integer")
    if not isinstance(repository, str) or repository.count("/") != 1:
        raise ValueError("repository must be owner/name")
    pages = json.loads(subprocess.check_output([
        "gh", "api", "--paginate", "--slurp",
        f"repos/{repository}/pulls/{pr_number}/reviews?per_page=100",
    ], text=True))
    reviews = [
        {
            "author": {"login": (review.get("user") or {}).get("login")},
            "state": review.get("state"),
            "submittedAt": review.get("submitted_at") or "",
            "commit": {"oid": review.get("commit_id") or ""},
        }
        for page in pages for review in page
    ]
    requests_raw = json.loads(subprocess.check_output([
        "gh", "api", f"repos/{repository}/pulls/{pr_number}/requested_reviewers",
    ], text=True))
    requests = [
        {"login": user.get("login")} for user in requests_raw.get("users") or []
    ]
    return {"latestReviews": reviews, "reviewRequests": requests}


def fingerprint(pr):
    """Every mutable input used by classification or automerge is a debounce key.

    Review state is included because fork review events cannot authenticate the
    classifier. External DCO/status changes are represented by the rollup. Base
    advancement changes the diff; repository, branch, draft, labels, assignees,
    title, and body changes can all change routing or merge eligibility.

    Version 3: the review digest is computed over the canonical projection
    (review_projection), so a state published from the gate's REST read can be
    compared with a state computed from the automerge's GraphQL read. Version 2
    states are unreadable on purpose — they cannot prove which reviews fed the
    decision, so the gate treats them as missing evidence and the sweep
    reclassifies.
    """
    return {
        "version": 3,
        "title_digest": _digest(pr.get("title")),
        "body_digest": _digest(pr.get("body")),
        "base_oid": pr.get("baseRefOid"),
        "base_ref": pr.get("baseRefName"),
        "head_ref": pr.get("headRefName"),
        "head_repository_digest": _digest(pr.get("headRepository")),
        "is_draft": bool(pr.get("isDraft")),
        "merge_state": pr.get("mergeStateStatus"),
        "assignee_digest": _digest(sorted(
            (assignee.get("login") or "").lower() for assignee in pr.get("assignees") or []
        )),
        "head_oid": pr.get("headRefOid"),
        "label_digest": _digest(sorted(
            label.get("name") for label in pr.get("labels") or []
        )),
        "rollup_digest": _digest(pr.get("statusCheckRollup")),
        "review_digest": _digest({
            "reviews": review_projection(pr),
            "reviewRequests": review_request_projection(pr),
            "reviewDecision": pr.get("reviewDecision"),
        }),
    }


def encode_state(kind, pr):
    if kind not in {"classify", "automerge"}:
        raise ValueError("unknown sweep kind")
    raw = json.dumps(fingerprint(pr), sort_keys=True, separators=(",", ":")).encode()
    encoded = base64.urlsafe_b64encode(raw).decode().rstrip("=")
    return f"{PREFIX}{kind}:{encoded}{SUFFIX}"


def decode_state(marker, kind):
    match = STATE_RE.fullmatch(marker.strip())
    if not match or match.group(1) != kind:
        raise ValueError("state marker kind does not match")
    encoded = match.group(2)
    try:
        raw = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
        state = json.loads(raw)
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError, binascii.Error) as error:
        raise ValueError("malformed sweep state") from error
    if not isinstance(state, dict) or state.get("version") != 3:
        raise ValueError("unsupported sweep state")
    if not re.fullmatch(r"[0-9a-f]{40}", state.get("head_oid") or ""):
        raise ValueError("sweep state has no canonical evaluated head")
    if not re.fullmatch(r"[0-9a-f]{40}", state.get("base_oid") or ""):
        raise ValueError("sweep state has no canonical evaluated base")
    if any(not isinstance(state.get(field), str) or not state[field]
           for field in ("base_ref", "head_ref")):
        raise ValueError("sweep state has no canonical branch identity")
    if not isinstance(state.get("is_draft"), bool):
        raise ValueError("sweep state has no canonical draft state")
    if any(not re.fullmatch(r"[0-9a-f]{64}", state.get(field) or "")
           for field in ("title_digest", "body_digest", "assignee_digest", "head_repository_digest",
                         "label_digest", "rollup_digest", "review_digest")):
        raise ValueError("sweep state has malformed digests")
    return state


def last_evaluated(comments, kind):
    markers = []
    for comment in comments or []:
        if ((comment.get("user") or {}).get("login") or "").lower() not in BOT_AUTHORS:
            continue
        body = comment.get("body") or ""
        matches = [match for match in STATE_RE.finditer(body) if match.group(1) == kind]
        if matches:
            markers.append(matches[-1].group(0))
    if not markers:
        return None
    # Workflows maintain one marker per kind. If duplication or corruption occurs,
    # fail open to one reevaluation rather than suppressing a required decision.
    return decode_state(markers[-1], kind)


def should_dispatch(pr, comments, kind):
    try:
        previous = last_evaluated(comments, kind)
    except ValueError:
        return True
    return previous != fingerprint(pr)


def debounce_with_rest(pr, comments, rest_ok):
    """Sweep debounce: an unproven REST read never allows a skip.

    A PR with no reviews (or a single one) can have the SAME projection in the
    GraphQL snapshot and the REST history, so a failed REST read can collide
    with the recorded state and mark the PR unchanged without proving the
    reviews are still the same. Missing REST evidence dispatches.
    """
    if not isinstance(rest_ok, bool):
        raise ValueError("rest_ok must be a bool")
    if not rest_ok:
        return True
    return should_dispatch(pr, comments, "classify")


def classify_evidence(pr_number, repository):
    """Merge-gate evidence about the last bot classification (check_automerge).

    Three proofs, read the same way by the automerge workflow before the first
    decision and by automerge_merge before revalidation:

    - `classify_state`: the last `classify` sweep state published by the BOT LOGIN
      ONLY (not github-actions[bot]: for the debounce a forged marker only costs a
      reevaluation, for the merge gate it would be a forged decision). It carries
      the evaluated head and the digest of the reviews the classifier actually
      saw — a review that landed between the classifier's read and its comment is
      NOT in the digest, and stays out. Unreadable or missing: None.
    - `estragacodigo_resolved_at`: when the `estragacodigo-resolved` label was
      applied, so the gate can tell an acceptance written after a review from one
      written before it. Unreadable: ''.
    - `latestReviews`/`reviewRequests`: the same paginated REST read that feeds
      the state, so the gate compares the digest against the identical projection
      the emitter recorded (GraphQL latestReviews delivers a different subset).

    Unknown evidence must make the gate decide pending, never green.
    """
    if not isinstance(pr_number, int) or pr_number <= 0:
        raise ValueError("pr_number must be a positive integer")
    if not isinstance(repository, str) or repository.count("/") != 1:
        raise ValueError("repository must be owner/name")
    pages = json.loads(subprocess.check_output([
        "gh", "api", "--paginate", "--slurp",
        f"repos/{repository}/issues/{pr_number}/comments?per_page=100",
    ], text=True))
    comments = [comment for page in pages for comment in page]
    do_bot = [
        comment for comment in comments
        if ((comment.get("user") or {}).get("login") or "").lower() == BOT_AUTHOR
    ]
    try:
        state = last_evaluated(do_bot, "classify")
    except ValueError:
        state = None
    event_pages = json.loads(subprocess.check_output([
        "gh", "api", "--paginate", "--slurp",
        f"repos/{repository}/issues/{pr_number}/events?per_page=100",
    ], text=True))
    events = [event for page in event_pages for event in page]
    applied = [
        event.get("created_at") or ""
        for event in events
        if event.get("event") == "labeled"
        and (event.get("label") or {}).get("name") == "estragacodigo-resolved"
    ]
    evidence = {
        "classify_state": state,
        "estragacodigo_resolved_at": max(applied, default=""),
    }
    evidence.update(rest_review_reads(pr_number, repository))
    return evidence


def selftest():
    failures = 0
    pr = {
        "baseRefOid": "c" * 40,
        "baseRefName": "staging",
        "headRefOid": "a" * 40,
        "headRefName": "feature/example",
        "headRepository": {"nameWithOwner": "corosolto/client"},
        "isDraft": False,
        "labels": [{"name": "release"}, {"name": "safe-automerge"}],
        "statusCheckRollup": [{"__typename": "CheckRun", "name": "dco", "conclusion": "SUCCESS"}],
        "latestReviews": [],
        "reviewRequests": [],
        "reviewDecision": "APPROVED",
        "mergeStateStatus": "CLEAN",
        "assignees": [{"login": "nunreasonable"}],
    }

    def check(name, expected, current=pr, comments=None, kind="classify"):
        nonlocal failures
        actual = should_dispatch(current, comments, kind)
        if actual == expected:
            print(f"  ok   {name}")
        else:
            failures += 1
            print(f"  FALHOU {name}: {actual}")

    for kind in ("classify", "automerge"):
        marker = encode_state(kind, pr)
        comments = [{"body": f"bot result\n{marker}", "user": {"login": BOT_AUTHOR}}]
        check(f"{kind}: first evaluation dispatches", True, comments=[], kind=kind)
        check(f"{kind}: unchanged head and rollup debounce", False, comments=comments, kind=kind)
        check(f"{kind}: reordered labels debounce", False,
              current=dict(pr, labels=list(reversed(pr["labels"]))), comments=comments, kind=kind)
        check(f"{kind}: title edit dispatches", True,
              current=dict(pr, title="New English title"), comments=comments, kind=kind)
        check(f"{kind}: body edit dispatches", True,
              current=dict(pr, body="New English body"), comments=comments, kind=kind)
        check(f"{kind}: base advancement with fixed head/rollup/reviews dispatches", True,
              current=dict(pr, baseRefOid="d" * 40), comments=comments, kind=kind)
        check(f"{kind}: label change with fixed head/rollup/reviews dispatches", True,
              current=dict(pr, labels=[{"name": "release"}]), comments=comments, kind=kind)
        check(f"{kind}: draft conversion dispatches", True,
              current=dict(pr, isDraft=True), comments=comments, kind=kind)
        check(f"{kind}: base retarget dispatches", True,
              current=dict(pr, baseRefName="main"), comments=comments, kind=kind)
        check(f"{kind}: head rename dispatches", True,
              current=dict(pr, headRefName="feature/renamed"), comments=comments, kind=kind)
        check(f"{kind}: head repository change dispatches", True,
              current=dict(pr, headRepository={"nameWithOwner": "fork/client"}),
              comments=comments, kind=kind)
        check(f"{kind}: github-actions bot state debounces", False, comments=[{
            "body": f"fallback token result\n{marker}", "user": {"login": "github-actions[bot]"},
        }], kind=kind)
        check(f"{kind}: canonical bot login debounces", False, comments=[{
            "body": f"production bot result\n{marker}", "user": {"login": "csbrasil-BOT"},
        }], kind=kind)
        check(f"{kind}: mergeability change dispatches", True,
              current=dict(pr, mergeStateStatus="BLOCKED"), comments=comments, kind=kind)
        check(f"{kind}: assignee change dispatches", True,
              current=dict(pr, assignees=[]), comments=comments, kind=kind)
        check(f"{kind}: new head dispatches", True,
              current=dict(pr, headRefOid="b" * 40), comments=comments, kind=kind)
        check(f"{kind}: external DCO rollup change dispatches", True,
              current=dict(pr, statusCheckRollup=[
                  {"__typename": "CheckRun", "name": "dco", "conclusion": "FAILURE"}
              ]), comments=comments, kind=kind)
        check(f"{kind}: external review change dispatches", True,
              current=dict(pr, latestReviews=[{"state": "CHANGES_REQUESTED"}]),
              comments=comments, kind=kind)
        check(f"{kind}: malformed state fails open", True,
              comments=[{"body": f"{PREFIX}{kind}:broken{SUFFIX}", "user": {"login": BOT_AUTHOR}}],
              kind=kind)
        check(f"{kind}: other bot state does not suppress", True,
              comments=[{
                  "body": encode_state("automerge" if kind == "classify" else "classify", pr),
                  "user": {"login": BOT_AUTHOR},
              }], kind=kind)
        check(f"{kind}: forged user state does not suppress", True,
              comments=[{"body": marker, "user": {"login": "pull-request-author"}}], kind=kind)
    if decode_state(encode_state("classify", pr), "classify") != fingerprint(pr):
        failures += 1
        print("  FALHOU state round trip")
    else:
        print("  ok   state round trip")

    rest_read = dict(pr, latestReviews=[
        {"user": {"login": "estraga-codigo"}, "state": "COMMENTED",
         "submitted_at": "2026-12-03T10:00:00Z"},
    ])
    graphql_read = dict(pr, latestReviews=[
        {"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
         "submittedAt": "2026-12-03T10:00:00Z"},
    ])
    if fingerprint(rest_read) != fingerprint(graphql_read):
        failures += 1
        print("  FALHOU review projection is not reader-independent")
    else:
        print("  ok   review projection is reader-independent")

    # Convergência do sweep: histórico REST de vários pareceres do mesmo autor com
    # pedido de revisão ativo — o debounce bate com o estado publicado dessa MESMA
    # leitura (não re-dispara), e um parecer novo dispara.
    historioco = dict(pr, latestReviews=[
        {"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
         "submittedAt": f"2026-12-0{d}T10:00:00Z"} for d in (1, 2, 3)
    ], reviewRequests=[{"login": "estraga-codigo"}])
    state = encode_state("classify", historioco)
    estavel = dict(historioco)
    check("sweep: REST history with active request debounces", False,
          comments=[{"body": state, "user": {"login": BOT_AUTHOR}}], current=estavel)
    com_parecer_novo = dict(historioco, latestReviews=historioco["latestReviews"] + [
        {"author": {"login": "estraga-codigo"}, "state": "COMMENTED",
         "submittedAt": "2026-12-04T10:00:00Z"}])
    check("sweep: new review in the REST history dispatches", True,
          comments=[{"body": state, "user": {"login": BOT_AUTHOR}}], current=com_parecer_novo)

    # Digest GraphQL coincidente com o estado gravado (PR sem pareceres) NÃO pode
    # autorizar skip quando a leitura REST falhou — o skip só com a leitura provada.
    vazio = dict(pr, latestReviews=[], reviewRequests=[])
    state_vazio = [{"body": encode_state("classify", vazio), "user": {"login": BOT_AUTHOR}}]
    for rest_ok, esperado, nome in ((False, True, "sweep: REST falho com digest GraphQL igual ao estado dispara"),
                                    (True, False, "sweep: REST ok com estado idêntico debounce")):
        resultado = debounce_with_rest(dict(vazio), state_vazio, rest_ok)
        if resultado != esperado:
            failures += 1
            print(f"  FALHOU {nome}: {resultado} (esperado {esperado})")
        else:
            print(f"  ok   {nome}")

    # Pedido de revisão com campos extras (gh pr view entrega __typename) não pode
    # mudar o digest em relação ao payload REST sem os extras.
    com_typename = dict(historioco, reviewRequests=[
        {"login": "estraga-codigo", "__typename": "User"}])
    if fingerprint(com_typename) != fingerprint(historioco):
        failures += 1
        print("  FALHOU review request projection is not reader-independent")
    else:
        print("  ok   review request projection is not reader-independent")

    for bad_number, bad_repo in ((0, "corosolto/client"), (1, "corosolto"), ("x", "a/b")):
        try:
            classify_evidence(bad_number, bad_repo)
        except ValueError:
            print(f"  ok   classify_evidence rejeita entrada inválida {bad_number!r}/{bad_repo!r}")
        else:
            failures += 1
            print(f"  FALHOU classify_evidence aceitou entrada inválida {bad_number!r}/{bad_repo!r}")

    def raw_open_pr(number):
        return {
            "number": number,
            "assignees": {"nodes": [{"login": "rubenmarcus"}]},
            "labels": {"nodes": [{"name": "release"}]},
            "latestReviews": {"nodes": []},
            "reviewRequests": {"nodes": []},
            "statusCheckRollup": {"contexts": {"nodes": [{"__typename": "CheckRun"}]}},
        }

    pages = [
        {"data": {"repository": {"pullRequests": {
            "pageInfo": {"hasNextPage": True},
            "nodes": [raw_open_pr(number) for number in range(1, 101)],
        }}}},
        {"data": {"repository": {"pullRequests": {
            "pageInfo": {"hasNextPage": False},
            "nodes": [raw_open_pr(101)],
        }}}},
    ]
    inventory = _open_prs_from_pages(pages)
    if (len(inventory) == 101 and inventory[-1]["number"] == 101
            and inventory[0]["labels"] == [{"name": "release"}]
            and inventory[0]["statusCheckRollup"] == [{"__typename": "CheckRun"}]):
        print("  ok   open PR inventory exhausts every GraphQL page")
    else:
        failures += 1
        print("  FALHOU open PR inventory exhausts every GraphQL page")
    try:
        _open_prs_from_pages(pages[:1])
    except ValueError:
        print("  ok   truncated open PR inventory is rejected")
    else:
        failures += 1
        print("  FALHOU truncated open PR inventory is rejected")
    return 0 if not failures else 1


def main():
    if "--selftest" in sys.argv:
        return selftest()
    if "--list-open" in sys.argv:
        if len(sys.argv) != 3:
            raise ValueError("usage: bot_sweep.py --list-open owner/name")
        print(json.dumps(open_pr_inventory(sys.argv[2])))
        return 0
    payload = json.load(sys.stdin)
    if "--encode" in sys.argv:
        print(encode_state(payload["kind"], payload["pr"]))
        return 0
    if "--should-dispatch" in sys.argv:
        print(json.dumps(should_dispatch(payload["pr"], payload.get("comments"), payload["kind"])))
        return 0
    raise ValueError("choose --encode, --should-dispatch, --list-open, or --selftest")


if __name__ == "__main__":
    raise SystemExit(main())
