import sys
from PIL import Image, ImageDraw
src,out=sys.argv[1],sys.argv[2]; skull,chin,ground=map(int,sys.argv[3:6])
im=Image.open(src).convert('RGB'); d=ImageDraw.Draw(im); W=im.width
H=ground-skull; head=chin-skull
for y,lab in [(skull,'topo do crânio'),(chin,'queixo'),(ground,'chão')]:
    d.line([(0,y),(W,y)],fill=(230,0,60),width=2); d.text((8,y-14),f'{lab} y={y}',fill=(230,0,60))
d.text((8,8),f'cabeça {head}px / altura {H}px = {100*head/H:.1f}% (medição manual, crânio estimado sob o chapéu)',fill=(230,0,60))
im.save(out)
