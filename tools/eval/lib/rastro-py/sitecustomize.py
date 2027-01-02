"""Par de ../rastro-de-leitura.mjs para Python, carregado pelo PYTHONPATH."""
import os
import sys

RAIZ, SAIDA = os.environ["RASTRO_RAIZ"], os.environ["RASTRO_SAIDA"]


def anota(tipo, alvo):
    if isinstance(alvo, int):
        return
    caminho = os.path.abspath(os.fsdecode(alvo))
    if caminho == RAIZ or caminho.startswith(RAIZ + "/"):
        saida = _abre(SAIDA, os.O_WRONLY | os.O_APPEND | os.O_CREAT)
        os.write(saida, f"{tipo} {os.path.relpath(caminho, RAIZ)}\n".encode())
        os.close(saida)


def embrulha(nome, tipo):
    original = getattr(os, nome)

    def com_nota(alvo=".", *resto, **opcoes):
        anota(tipo, alvo)
        return original(alvo, *resto, **opcoes)

    setattr(os, nome, com_nota)


_abre = os.open
for _nome, _tipo in (("stat", "a"), ("lstat", "a"), ("open", "a"), ("access", "a"), ("listdir", "d"), ("scandir", "d")):
    embrulha(_nome, _tipo)


def _auditoria(evento, dados):
    if evento == "open" and isinstance(dados[0], (str, bytes)) and dados[0] != SAIDA and not os.fsdecode(dados[0]).endswith(".pyc"):
        anota("a", dados[0])


sys.addaudithook(_auditoria)
