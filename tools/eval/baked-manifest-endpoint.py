"""Encaminha o argv capturado do caller ao parser/main reais, sem importar Blender."""
import argparse
import ast
import json
import sys
from pathlib import Path
from types import SimpleNamespace


class BuilderReached(Exception):
    pass


source = Path(sys.argv[1])
tree = ast.parse(source.read_text(encoding="utf-8"), filename=str(source))
functions = [n for n in tree.body if isinstance(n, ast.FunctionDef)
             and n.name in {"parse_args", "main"}]
assert len(functions) == 2
code = compile(ast.Module(body=functions, type_ignores=[]), str(source), "exec")
rows = json.load(sys.stdin)
assert len(rows) == 4
for row in rows:
    argv = SimpleNamespace(argv=["blender", "--", *row["args"]])
    captured = []

    def build():
        captured.append(argv.argv.copy())
        raise BuilderReached

    namespace = {"__doc__": "Cross-endpoint sentinel", "argparse": argparse,
                 "Path": Path, "sys": argv, "Vector": tuple,
                 "_bpf": SimpleNamespace(build=build)}
    exec(code, namespace)
    try:
        namespace["main"]()
    except BuilderReached:
        pass
    assert captured == [["blender", "--", "--family", row["family"],
                         "--manifest", row["manifest"]]], captured
    print("PASS BAKED Studio parser/main -> paid builder", row["family"], row["manifest"])
