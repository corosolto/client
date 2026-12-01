# Monta o PNG-fonte da P4: as vistas de corpo (3/4 e perfil) da tentativa 1, separadas do close
# por componentes conexos (fica todo traço cujo componente começa antes de x=890, sem cortar o
# cano do perfil), e o close da tentativa 5 reduzido para a mesma altura, lado a lado. Sem retoque.
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
corpo, close, out = sys.argv[1:4]
a = Image.open(corpo).convert('RGB'); A = np.array(a); dark = A.mean(2) < 200
lab, n = nd.label(nd.binary_dilation(dark, iterations=1)); objs = nd.find_objects(lab)
keep = np.zeros(n + 1, bool)
for i, s in enumerate(objs, 1): keep[i] = s[1].start < 890
mask = keep[lab]
xmax = int(np.where(mask.any(0))[0].max()) + 20
B = np.full_like(A, 255); B[mask] = A[mask]; a2 = Image.fromarray(B[:, :xmax])
b = Image.open(close).convert('RGB'); k = 672 / b.height
b = b.resize((round(b.width * k), 672), Image.LANCZOS)
c = Image.new('RGB', (a2.width + 40 + b.width, 672), 'white'); c.paste(a2, (0, 0)); c.paste(b, (a2.width + 40, 0))
c.save(out); json.dump({'corpo_largura': a2.width, 'offset_close': a2.width + 40, 'fator_close': round(k, 4), 'tamanho': c.size}, open(out.replace('.png', '-montagem.json'), 'w'))
print(c.size, 'corpo', a2.width, 'fator close', round(k, 4))
