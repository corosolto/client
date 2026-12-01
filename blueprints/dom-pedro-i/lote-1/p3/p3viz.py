# Visualização: prancha colada em 1:1 (pixels nativos, sem reamostragem), rótulos só na margem.
import sys
from PIL import Image, ImageDraw, ImageFont
src,out=sys.argv[1:3]
im=Image.open(src).convert('RGB'); W,H=im.size
L,TOP,BOT=150,46,40
c=Image.new('RGB',(W+L,H+TOP+BOT),'white'); c.paste(im,(L,TOP))
d=ImageDraw.Draw(c); fb=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',22); fr=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf',16)
for i,t in enumerate(['neutra','ataque','dano','vitória']): d.text((L+i*W//4+W//8-40,12),t,fill=(200,0,50),font=fb)
d.text((12,TOP+H//4-12),'FRENTE',fill=(200,0,50),font=fb); d.text((12,TOP+3*H//4-12),'3/4',fill=(200,0,50),font=fb)
d.text((12,c.height-28),'Dom Pedro I · P3 expressões · arte em 1:1 (resolução nativa '+f'{W}x{H}'+'), rótulos por composição',fill=(200,0,50),font=fr)
c.save(out)
