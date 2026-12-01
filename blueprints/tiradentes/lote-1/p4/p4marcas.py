# Marca pontos de punho (P) e guarda (G) por composição sobre a arte gerada, sem alterar o traço.
import sys, json
from PIL import Image, ImageDraw, ImageFont
src,out,pts_json=sys.argv[1:4]
pts=json.load(open(pts_json))
im=Image.open(src).convert('RGB'); W,H=im.size
TOP,BOT=44,34
c=Image.new('RGB',(W,H+TOP+BOT),'white'); c.paste(im,(0,TOP))
d=ImageDraw.Draw(c)
fb=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',20); fr=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf',15)
cor={'P':(220,0,60),'G':(0,110,220)}
for v in pts['vistas']:
    d.text((v['rotulo_x'],10),v['nome'],fill=(200,0,50),font=fb)
    for k in ('P','G'):
        x,y=v[k]; y+=TOP; r=11
        d.ellipse([x-r,y-r,x+r,y+r],outline=cor[k],width=3); d.line([x-r-5,y,x+r+5,y],fill=cor[k],width=2); d.line([x,y-r-5,x,y+r+5],fill=cor[k],width=2)
        d.text((x+r+4,y-r-14),k,fill=cor[k],font=fb)
d.text((10,c.height-26),'Tiradentes · P4 fuzil (volume neutro) · P = ponto de punho (mão direita, indicador no gatilho) · G = ponto de guarda (mão esquerda por baixo) · marcas por composição',fill=(60,60,60),font=fr)
c.save(out)
