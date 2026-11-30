from PIL import Image, ImageDraw
W,H=3136,1344; G=1290; Ht=1110; top=G-Ht; h=0.23*Ht  # head 18%
im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im); c=(150,150,150); w=6
def front(cx,back=False):
    hw=h*0.42
    d.ellipse([cx-hw,top,cx+hw,top+h],outline=c,width=w)
    neck=top+h; sh=neck+h*0.25; shw=h*0.9
    d.line([cx-h*0.18,neck,cx-h*0.18,sh],fill=c,width=w); d.line([cx+h*0.18,neck,cx+h*0.18,sh],fill=c,width=w)
    waist=top+h*2.35; crotch=top+h*2.75; hipw=h*0.75
    d.polygon([(cx-shw,sh),(cx+shw,sh),(cx+h*0.7,waist),(cx+hipw,crotch),(cx-hipw,crotch),(cx-h*0.7,waist)],outline=c,width=w)
    import math
    for s in (-1,1):
        x0=cx+s*shw*0.92; y0=sh+h*0.12; L=h*1.5; a=math.radians(40)
        x1=x0+s*L*math.sin(a); y1=y0+L*math.cos(a)
        t=h*0.2; nx,ny=math.cos(a)*t, -s*math.sin(a)*t
        d.polygon([(x0+nx,y0+ny),(x1+nx,y1+ny),(x1-nx,y1-ny),(x0-nx,y0-ny)],outline=c,width=w)
        # hand: big open
        d.ellipse([x1-h*0.32,y1-h*0.05,x1+h*0.32,y1+h*0.6],outline=c,width=w)
        # legs
        lx0=cx+s*h*0.38; lx1=cx+s*h*0.5; t=h*0.25
        d.polygon([(lx0-t,crotch),(lx0+t,crotch),(lx1+t*0.8,G-h*0.25),(lx1-t*0.8,G-h*0.25)],outline=c,width=w)
        fx=cx+s*h*0.55; d.ellipse([fx-h*0.35,G-h*0.3,fx+h*0.35,G],outline=c,width=w)
def side(cx):
    hw=h*0.48; d.ellipse([cx-hw,top,cx+hw,top+h],outline=c,width=w)
    d.ellipse([cx+hw-10,top+h*0.45,cx+hw+30,top+h*0.6],outline=c,width=w) # nose -> faces right
    neck=top+h; sh=neck+h*0.25; waist=top+h*2.35; crotch=top+h*2.75
    d.rounded_rectangle([cx-h*0.45,sh,cx+h*0.45,crotch],radius=40,outline=c,width=w)
    d.rounded_rectangle([cx-h*0.2,sh+h*0.1,cx+h*0.2,sh+h*1.75],radius=30,outline=c,width=w)
    d.ellipse([cx-h*0.25,sh+h*1.75,cx+h*0.3,sh+h*2.3],outline=c,width=w)
    d.polygon([(cx-h*0.3,crotch),(cx+h*0.3,crotch),(cx+h*0.22,G-h*0.25),(cx-h*0.22,G-h*0.25)],outline=c,width=w)
    d.ellipse([cx-h*0.3,G-h*0.3,cx+h*0.7,G],outline=c,width=w)
front(565); side(1330); front(2571)
from PIL import ImageOps
box=(1330-250,0,1330+250,H); part=im.crop(box)
im.paste(ImageOps.mirror(part),(1830-250,0))
d.line([0,G,W,G],fill=c,width=3)
im.save('/tmp/claude-999/-var-lib-corosolto--orca-bots-hipster-alternativo/8aeb1a00-5a29-40b5-bd93-452b66caef2a/scratchpad/template4v.png')
print('head px',h,'height',Ht)
