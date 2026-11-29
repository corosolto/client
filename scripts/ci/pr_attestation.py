#!/usr/bin/env python3
"""Emit and validate the sole Git attestation trusted by the PR bots."""
import hashlib
import json
import re
import subprocess
import sys

SCHEMA_VERSION = 1
CLASSIFY_ATTEMPTS = 3
OID = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"[0-9a-f]{64}")


class BaseMovedError(ValueError):
    """The live base changed after the Git evidence was fetched."""


def _oid(value, field):
    if not isinstance(value, str) or not OID.fullmatch(value):
        raise ValueError(f"{field} must be a canonical Git OID")
    return value


def _repository(pr):
    return ((pr.get("headRepository") or {}).get("nameWithOwner") or "")


def _ref(name, field):
    if not isinstance(name, str) or not name or name.startswith("-"):
        raise ValueError(f"{field} must be a branch name")
    result = subprocess.run(
        ["git", "check-ref-format", "--branch", name],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise ValueError(f"{field} must be a valid branch name")
    return name


def _git_lines(*args):
    return subprocess.check_output(["git", *args], text=True).splitlines()


def _ancestry_facts(main_oid, head_oid, staging_oid):
    main_oid = _oid(main_oid, "main_oid")
    head_oid = _oid(head_oid, "head_oid")
    staging_oid = _oid(staging_oid, "staging_oid")
    head_commits = _git_lines("rev-list", f"{main_oid}..{head_oid}")
    staging_commits = set(_git_lines("rev-list", f"{main_oid}..{staging_oid}"))
    if any(not OID.fullmatch(commit) for commit in head_commits):
        raise ValueError("Git returned a malformed head commit OID")
    if any(not OID.fullmatch(commit) for commit in staging_commits):
        raise ValueError("Git returned a malformed staging commit OID")
    ancestry = subprocess.run([
        "git", "merge-base", "--is-ancestor", main_oid, head_oid,
    ], check=False)
    if ancestry.returncode not in {0, 1}:
        raise RuntimeError("git merge-base failed while checking main ancestry")
    return {
        "head_commit_count": len(head_commits),
        "main_is_ancestor": ancestry.returncode == 0,
        "staging_disjoint": set(head_commits).isdisjoint(staging_commits),
    }


def _remote_oid(name):
    _ref(name, "remote ref")
    ref = f"refs/heads/{name}"
    result = subprocess.run(
        ["git", "ls-remote", "--exit-code", "origin", ref],
        capture_output=True,
        text=True,
        check=True,
    )
    fields = result.stdout.strip().split()
    if len(fields) != 2 or fields[1] != ref:
        raise ValueError(f"could not resolve exact remote ref {ref}")
    return _oid(fields[0], ref)


def _diff_files(base_oid, head_oid):
    raw = subprocess.check_output([
        "git", "diff", "--no-ext-diff", "--no-textconv", "--name-only", "-z",
        f"{base_oid}...{head_oid}",
    ])
    files = [part.decode("utf-8", "strict") for part in raw.split(b"\0") if part]
    if len(files) != len(set(files)):
        raise ValueError("Git returned duplicate diff paths")
    return files


def _diff_digest(base_oid, head_oid):
    process = subprocess.Popen([
        "git", "diff", "--no-ext-diff", "--no-textconv", "--binary", "--full-index",
        f"{base_oid}...{head_oid}",
    ], stdout=subprocess.PIPE)
    assert process.stdout is not None
    digest = hashlib.sha256()
    with process.stdout:
        for chunk in iter(lambda: process.stdout.read(1024 * 1024), b""):
            digest.update(chunk)
    if process.wait() != 0:
        raise RuntimeError("git diff failed while hashing the complete patch")
    return digest.hexdigest()




def _bool(value, field):
    if not isinstance(value, bool):
        raise ValueError(f"{field} must be a boolean")
    return value


def validate_attestation(attestation, pr, expected_repository, pr_number,
                         remote_base_oid, remote_staging_oid, remote_main_oid,
                         diff_files=_diff_files, diff_digest=_diff_digest,
                         ancestry_facts=_ancestry_facts):
    """Validate schema, current PR identity, and live base/staging/main refs.

    The remote OIDs are explicit so this function stays deterministic in selftests;
    the CLI resolves them directly from origin and never trusts an attestation copy.
    """
    if not isinstance(attestation, dict) or attestation.get("schema_version") != SCHEMA_VERSION:
        raise ValueError("unsupported or malformed attestation schema")
    if not isinstance(expected_repository, str) or not expected_repository:
        raise ValueError("expected_repository is required")
    if attestation.get("expected_repository") != expected_repository:
        raise ValueError("attestation repository does not match expected_repository")
    if (type(attestation.get("pr_number")) is not int
            or attestation.get("pr_number") != pr_number
            or type(pr_number) is not int or pr_number <= 0):
        raise ValueError("attestation PR number does not match")

    base_ref = attestation.get("base_ref")
    head_ref = attestation.get("head_ref")
    if base_ref != pr.get("baseRefName") or head_ref != pr.get("headRefName"):
        raise ValueError("attestation branch identity is stale")
    if attestation.get("head_repository") != _repository(pr):
        raise ValueError("attestation head repository is stale")
    base_oid = _oid(attestation.get("base_oid"), "base_oid")
    head_oid = _oid(attestation.get("head_oid"), "head_oid")
    staging_oid = _oid(attestation.get("staging_oid"), "staging_oid")
    main_oid = _oid(attestation.get("main_oid"), "main_oid")
    # pr["baseRefOid"] does not follow the base branch; the live base is remote_base_oid.
    if head_oid != pr.get("headRefOid"):
        raise ValueError("attestation does not match the current PR head OID")
    official_batch = base_ref == "main" and head_ref == "staging" and _repository(pr) == expected_repository
    if official_batch and head_oid != _oid(remote_staging_oid, "remote staging OID"):
        raise ValueError("official release batch head is not the live staging OID")
    if base_oid != _oid(remote_base_oid, "remote base OID"):
        raise BaseMovedError("attestation base is stale")
    if staging_oid != _oid(remote_staging_oid, "remote staging OID"):
        raise ValueError("attestation staging-disjoint evidence is stale")
    if main_oid != _oid(remote_main_oid, "remote main OID"):
        raise ValueError("attestation main ancestry evidence is stale")
    if base_ref == "main" and base_oid != main_oid:
        raise ValueError("main base OID does not match main ancestry OID")

    if not DIGEST.fullmatch(attestation.get("diff_digest") or ""):
        raise ValueError("diff_digest must be a SHA-256 hex digest")
    files = attestation.get("diff_files")
    if not isinstance(files, list) or any(
        not isinstance(path, str) or not path or "\0" in path for path in files
    ):
        raise ValueError("diff_files must be a complete list of nonempty paths")
    if files != sorted(files) or len(files) != len(set(files)):
        raise ValueError("diff_files must be sorted and unique")
    if (type(attestation.get("changed_files")) is not int
            or attestation.get("changed_files") != len(files)):
        raise ValueError("changed_files does not match diff_files")
    if attestation.get("full_diff_verified") is not True:
        raise ValueError("complete diff was not verified")
    if files != diff_files(base_oid, head_oid):
        raise ValueError("diff_files do not match the attested base/head diff")
    if attestation["diff_digest"] != diff_digest(base_oid, head_oid):
        raise ValueError("diff_digest does not match the attested base/head diff")

    main_is_ancestor = _bool(attestation.get("main_is_ancestor"), "main_is_ancestor")
    staging_disjoint = _bool(attestation.get("staging_disjoint"), "staging_disjoint")
    head_commit_count = attestation.get("head_commit_count")
    if type(head_commit_count) is not int or head_commit_count < 0:
        raise ValueError("head_commit_count must be a nonnegative integer")
    measured_ancestry = ancestry_facts(main_oid, head_oid, staging_oid)
    if head_commit_count != measured_ancestry["head_commit_count"]:
        raise ValueError("head_commit_count does not match the Git graph")
    if main_is_ancestor is not measured_ancestry["main_is_ancestor"]:
        raise ValueError("main_is_ancestor does not match the Git graph")
    if staging_disjoint is not measured_ancestry["staging_disjoint"]:
        raise ValueError("staging_disjoint does not match the Git graph")
    expected_hotfix_main_only = bool(
        base_ref == "main" and head_commit_count and main_is_ancestor and staging_disjoint
    )
    if attestation.get("hotfix_main_only") is not expected_hotfix_main_only:
        raise ValueError("hotfix_main_only is inconsistent with the ancestry facts")

    return attestation


def apply_attestation(payload, resolve_remote=_remote_oid,
                      diff_files=_diff_files, diff_digest=_diff_digest,
                      ancestry_facts=_ancestry_facts):
    attestation = payload.get("attestation")
    pr = payload.get("pr")
    if not isinstance(pr, dict):
        raise ValueError("pr must be an object")
    expected_repository = payload.get("expected_repository")
    pr_number = payload.get("pr_number")
    validate_attestation(
        attestation, pr, expected_repository, pr_number,
        resolve_remote(pr.get("baseRefName")), resolve_remote("staging"), resolve_remote("main"),
        diff_files=diff_files, diff_digest=diff_digest, ancestry_facts=ancestry_facts,
    )
    result = dict(pr)
    result.update({
        "expected_repository": expected_repository,
        "files": [{"path": path} for path in attestation["diff_files"]],
        "changedFiles": attestation["changed_files"],
        "full_diff_verified": True,
        "hotfix_main_only": attestation["hotfix_main_only"],
    })
    return result


def _fetch_oids(base_name, pr_number):
    local_base = "refs/remotes/pr-attestation/base"
    local_head = "refs/remotes/pr-attestation/head"
    local_staging = "refs/remotes/pr-attestation/staging"
    local_main = "refs/remotes/pr-attestation/main"
    subprocess.run([
        "git", "fetch", "--no-tags", "origin",
        f"+refs/heads/{base_name}:{local_base}",
        f"+refs/pull/{pr_number}/head:{local_head}",
        f"+refs/heads/staging:{local_staging}",
        f"+refs/heads/main:{local_main}",
    ], check=True)
    return tuple(
        _git_lines("rev-parse", ref)[0]
        for ref in (local_base, local_head, local_staging, local_main)
    )


def emit_attestation(payload, fetch_oids=_fetch_oids, resolve_remote=_remote_oid,
                     diff_files=_diff_files, diff_digest=_diff_digest,
                     ancestry_facts=_ancestry_facts):
    pr = payload.get("pr")
    if not isinstance(pr, dict):
        raise ValueError("pr must be an object")
    expected_repository = payload.get("expected_repository")
    pr_number = payload.get("pr_number")
    if not isinstance(expected_repository, str) or not expected_repository:
        raise ValueError("expected_repository is required")
    if type(pr_number) is not int or pr_number <= 0:
        raise ValueError("pr_number must be a positive integer")
    base_name = _ref(pr.get("baseRefName"), "baseRefName")
    head_name = _ref(pr.get("headRefName"), "headRefName")
    fetched = fetch_oids(base_name, pr_number)
    base_oid = _oid(fetched[0], "base_oid")
    head_oid = _oid(fetched[1], "head_oid")
    staging_oid = _oid(fetched[2], "staging_oid")
    main_oid = _oid(fetched[3], "main_oid")
    if head_oid != pr.get("headRefOid"):
        raise ValueError("PR head moved while Git evidence was being fetched")

    official_batch = (
        base_name == "main" and head_name == "staging" and _repository(pr) == expected_repository
    )
    if official_batch and head_oid != staging_oid:
        raise ValueError("release batch head moved before classification or merge")
    files = diff_files(base_oid, head_oid)
    if official_batch and not files:
        raise ValueError("release batch diff is empty")
    facts = ancestry_facts(main_oid, head_oid, staging_oid)
    attestation = {
        "schema_version": SCHEMA_VERSION,
        "expected_repository": expected_repository,
        "pr_number": pr_number,
        "base_ref": base_name,
        "base_oid": base_oid,
        "head_ref": head_name,
        "head_oid": head_oid,
        "head_repository": _repository(pr),
        "staging_oid": staging_oid,
        "main_oid": main_oid,
        "diff_digest": diff_digest(base_oid, head_oid),
        "diff_files": files,
        "changed_files": len(files),
        "full_diff_verified": True,
        "head_commit_count": facts["head_commit_count"],
        "main_is_ancestor": facts["main_is_ancestor"],
        "staging_disjoint": facts["staging_disjoint"],
        "hotfix_main_only": bool(
            base_name == "main"
            and facts["head_commit_count"]
            and facts["main_is_ancestor"]
            and facts["staging_disjoint"]
        ),
    }
    # Reuse the exact consumer validation, including live remote revalidation.
    validate_attestation(
        attestation, pr, expected_repository, pr_number,
        resolve_remote(base_name), resolve_remote("staging"), resolve_remote("main"),
        diff_files=diff_files, diff_digest=diff_digest, ancestry_facts=ancestry_facts,
    )
    return attestation


def classify_attestation(payload, fetch_oids=_fetch_oids, resolve_remote=_remote_oid,
                         diff_files=_diff_files, diff_digest=_diff_digest,
                         ancestry_facts=_ancestry_facts):
    evidence = dict(resolve_remote=resolve_remote, diff_files=diff_files,
                    diff_digest=diff_digest, ancestry_facts=ancestry_facts)
    for attempt in range(1, CLASSIFY_ATTEMPTS + 1):
        try:
            attestation = emit_attestation(payload, fetch_oids=fetch_oids, **evidence)
            return apply_attestation(dict(payload, attestation=attestation), **evidence)
        except BaseMovedError:
            if attempt == CLASSIFY_ATTEMPTS:
                raise
            print(f"Base moved during attestation. Retrying ({attempt + 1}/{CLASSIFY_ATTEMPTS}).",
                  file=sys.stderr)


def _fixture():
    pr = {
        "baseRefName": "main",
        "baseRefOid": "a" * 40,
        "headRefName": "hotfix",
        "headRefOid": "b" * 40,
        "headRepository": {"nameWithOwner": "corosolto/client"},
    }
    attestation = {
        "schema_version": 1,
        "expected_repository": "corosolto/client",
        "pr_number": 42,
        "base_ref": "main",
        "base_oid": "a" * 40,
        "head_ref": "hotfix",
        "head_oid": "b" * 40,
        "head_repository": "corosolto/client",
        "staging_oid": "c" * 40,
        "main_oid": "a" * 40,
        "diff_digest": "d" * 64,
        "diff_files": ["docs/a.md"],
        "changed_files": 1,
        "full_diff_verified": True,
        "head_commit_count": 1,
        "main_is_ancestor": False,
        "staging_disjoint": False,
        "hotfix_main_only": False,
    }
    return attestation, pr


def selftest():
    failures = 0

    def expected_diff_files(base_oid, head_oid):
        if (base_oid, head_oid) != ("a" * 40, "b" * 40):
            raise ValueError("selftest diff file recomputation used wrong OIDs")
        return ["docs/a.md"]

    def expected_diff_digest(base_oid, head_oid):
        if (base_oid, head_oid) != ("a" * 40, "b" * 40):
            raise ValueError("selftest diff digest recomputation used wrong OIDs")
        return "d" * 64

    def expected_ancestry(main_oid, head_oid, staging_oid):
        if (main_oid, head_oid, staging_oid) != ("a" * 40, "b" * 40, "c" * 40):
            raise ValueError("selftest ancestry recomputation used wrong OIDs")
        return {
            "head_commit_count": 1,
            "main_is_ancestor": False,
            "staging_disjoint": False,
        }

    diff_kwargs = {
        "diff_files": expected_diff_files,
        "diff_digest": expected_diff_digest,
        "ancestry_facts": expected_ancestry,
    }

    def rejected(name, attestation, pr, base=None, staging=None, main=None):
        nonlocal failures
        try:
            validate_attestation(
                attestation, pr, "corosolto/client", 42,
                base or "a" * 40, staging or "c" * 40, main or "a" * 40,
                **diff_kwargs,
            )
        except ValueError:
            print(f"  ok   {name}")
        else:
            failures += 1
            print(f"  FALHOU {name}")

    attestation, pr = _fixture()
    try:
        validate_attestation(
            attestation, pr, "corosolto/client", 42,
            "a" * 40, "c" * 40, "a" * 40, **diff_kwargs,
        )
        print("  ok   valid current attestation")
    except ValueError as error:
        failures += 1
        print(f"  FALHOU valid current attestation: {error}")

    stale_head = dict(pr, headRefOid="e" * 40)
    rejected("different current head is rejected", attestation, stale_head)
    rejected("different-head attestation is rejected", dict(attestation, head_oid="e" * 40), pr)
    rejected("stale base is rejected", attestation, pr, base="e" * 40)
    rejected("stale staging evidence is rejected", attestation, pr, staging="e" * 40)
    rejected("stale main evidence is rejected", attestation, pr, main="e" * 40)
    for name, mutation in (
        ("malformed digest", {"diff_digest": "not-a-digest"}),
        ("stale diff digest", {"diff_digest": "e" * 64}),
        ("fabricated diff paths", {"diff_files": ["docs/forged.md"]}),
        ("incomplete files", {"changed_files": 2}),
        ("unsorted files", {"diff_files": ["z", "a"]}),
        ("unverified diff", {"full_diff_verified": False}),
        ("inconsistent ancestry", {"hotfix_main_only": True}),
        ("forged commit count", {"head_commit_count": 2}),
        ("forged main ancestry", {"main_is_ancestor": True}),
        ("forged staging disjointness", {"staging_disjoint": True}),
        ("wrong repository", {"expected_repository": "fork/client"}),
    ):
        rejected(name, dict(attestation, **mutation), pr)
    rejected("forged Git ancestry facts are rejected", dict(
        attestation,
        main_is_ancestor=True,
        staging_disjoint=True,
        head_commit_count=1,
        hotfix_main_only=True,
    ), pr)

    applied = apply_attestation(
        {"attestation": attestation, "pr": pr, "expected_repository": "corosolto/client", "pr_number": 42},
        resolve_remote=lambda name: "a" * 40 if name == "main" else "c" * 40,
        **diff_kwargs,
    )
    if applied["full_diff_verified"] is True and applied["files"] == [{"path": "docs/a.md"}]:
        print("  ok   consumer receives complete verified files")
    else:
        failures += 1
        print("  FALHOU consumer receives complete verified files")

    live = {"staging": "c" * 40, "main": "a" * 40}
    emit_kwargs = {
        "resolve_remote": live.__getitem__,
        "diff_files": lambda base_oid, head_oid: ["docs/a.md"],
        "diff_digest": lambda base_oid, head_oid: "d" * 64,
        "ancestry_facts": lambda main_oid, head_oid, staging_oid: {
            "head_commit_count": 1, "main_is_ancestor": True, "staging_disjoint": False,
        },
    }

    def emitted(pr, head, files=None):
        kwargs = dict(emit_kwargs)
        if files is not None:
            kwargs["diff_files"] = lambda base_oid, head_oid: files
        return emit_attestation(
            {"pr": pr, "expected_repository": "corosolto/client", "pr_number": 42},
            fetch_oids=lambda base_name, pr_number: (live[base_name], head, live["staging"], live["main"]),
            **kwargs,
        )

    def emit_rejected(name, message, pr, head, files=None):
        nonlocal failures
        try:
            emitted(pr, head, files)
        except ValueError as error:
            if message in str(error):
                print(f"  ok   {name}")
                return
            print(f"  FALHOU {name}: {error}")
        else:
            print(f"  FALHOU {name}")
        failures += 1

    frozen_base = dict(pr, baseRefName="staging", baseRefOid="f" * 40, headRefName="feature")
    try:
        moved = emitted(frozen_base, "b" * 40)
        apply_attestation(
            {"attestation": moved, "pr": frozen_base,
             "expected_repository": "corosolto/client", "pr_number": 42},
            **emit_kwargs,
        )
        if moved["base_oid"] != live["staging"]:
            raise ValueError("attested base is not the live base")
        print("  ok   base moved with unchanged head attests the live base")
    except ValueError as error:
        failures += 1
        print(f"  FALHOU base moved with unchanged head attests the live base: {error}")
    emit_rejected("moved head is rejected at emit", "PR head moved", frozen_base, "e" * 40)

    batch = dict(pr, baseRefName="main", headRefName="staging", headRefOid="c" * 40)
    emit_rejected("release batch head that left staging is rejected",
                  "release batch head moved", dict(batch, headRefOid="e" * 40), "e" * 40)
    emit_rejected("empty release batch is rejected", "release batch diff is empty",
                  batch, "c" * 40, files=[])

    def classify_race(name, retry_pr, change_on_read, changes, expected_fetches,
                      expected_error=None, change_head=False):
        nonlocal failures
        refs = dict(live)
        fetches = 0
        reads = 0
        base_name = retry_pr["baseRefName"]

        def fetch(ref, number):
            nonlocal fetches, reads
            fetches += 1
            reads = 0
            head = "e" * 40 if change_head and fetches > 1 else retry_pr["headRefOid"]
            return refs[ref], head, refs["staging"], refs["main"]

        def resolve(ref):
            nonlocal reads
            reads += 1
            if reads == change_on_read and fetches <= changes:
                refs[base_name] = str(fetches) * 40
                if retry_pr["headRefName"] == "staging":
                    refs["staging"] = "f" * 40
            return refs[ref]

        try:
            result = classify_attestation(
                {"pr": retry_pr, "expected_repository": "corosolto/client", "pr_number": 42},
                **dict(emit_kwargs, fetch_oids=fetch, resolve_remote=resolve,
                       diff_files=lambda base, head: [f"docs/{base[0]}.md"]),
            )
        except ValueError as error:
            passed = expected_error is not None and expected_error in str(error)
        else:
            passed = (
                expected_error is None
                and result["full_diff_verified"] is True
                and result["files"] == [{"path": f"docs/{refs[base_name][0]}.md"}]
            )
        if passed and fetches == expected_fetches:
            print(f"  ok   {name}")
        else:
            failures += 1
            print(f"  FALHOU {name} ({fetches} fetches, expected {expected_fetches})")

    classify_race("refreshes base changed after fetch", frozen_base, 1, 1, 2)
    classify_race("refreshes base changed between emit and apply", frozen_base, 4, 1, 2)
    classify_race("stops after three stale base snapshots", frozen_base, 1, 3, 3,
                  "attestation base is stale")
    classify_race("rejects moved head on second fetch", frozen_base, 1, 1, 2,
                  "PR head moved", change_head=True)
    classify_race("rejects moved release head even when main moves", batch, 1, 1, 1,
                  "official release batch head is not the live staging OID")
    return 0 if not failures else 1


def main():
    if "--selftest" in sys.argv:
        return selftest()
    payload = json.load(sys.stdin)
    if "--emit" in sys.argv:
        print(json.dumps(emit_attestation(payload)))
        return 0
    if "--apply" in sys.argv:
        print(json.dumps(apply_attestation(payload)))
        return 0
    if "--classify" in sys.argv:
        print(json.dumps(classify_attestation(payload)))
        return 0
    if "--validate" in sys.argv:
        apply_attestation(payload)
        print(json.dumps({"valid": True, "head_oid": payload["attestation"]["head_oid"]}))
        return 0
    raise ValueError("choose --emit, --apply, --classify, --validate, or --selftest")


if __name__ == "__main__":
    raise SystemExit(main())
