# Ladrilhos do kit de materiais das armas

Feitos neste repositório por `tools/viewmodels/gen-kit-materiais.py` (ruído periódico em numpy, sem foto, sem gerador de imagem, sem material de terceiros). Mesma licença do projeto.

- Um ladrilho por material: aço fosfatizado, aço acetinado, alumínio, polímero fosco, polímero granulado e madeira. O sufixo `-256` é a versão da qualidade baixa.
- Canais: R e G guardam a normal tangente (x, y); B guarda a variação de aspereza e de tom, com 128 neutro.
- Consumidor: `public/js/vm-kit.js`. Qual arma usa qual material: `public/js/data/vmkit.js`.

Refazer: `python3 tools/viewmodels/gen-kit-materiais.py` (numpy e Pillow). Régua: `npm run eval:vm-kit`.
