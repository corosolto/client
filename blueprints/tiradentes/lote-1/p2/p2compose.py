import sys,numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont
src,out_clean,out_prev=sys.argv[1:4]
im=Image.open(src).convert('RGB'); a=np.array(im.convert('L'))<200; H,W=a.shape
from scipy import ndimage as nd
from scipy.ndimage import binary_fill_holes
lab,n=nd.label(nd.binary_dilation(a,iterations=2))
objs=nd.find_objects(lab); sizes=nd.sum(np.ones_like(lab),lab,range(1,n+1))
big=[i for i in range(n) if sizes[i]>5000]
groups=[]
for i in big:
    sl=objs[i]; groups.append([sl[1].start,sl[0].start,sl[1].stop,sl[0].stop,[i+1]])
groups.sort(key=lambda g:g[0])
print('big comps',[(g[0],g[2]) for g in groups])
assert len(groups)==4, len(groups)
gid=np.zeros(n+1,int)
for k,g in enumerate(groups):
    for l in g[4]: gid[l]=k+1
for i in range(n):
    if gid[i+1]: continue
    sl=objs[i]; cx=(sl[1].start+sl[1].stop)/2; cy=(sl[0].start+sl[0].stop)/2
    for k,g in enumerate(groups):
        if g[0]<=cx<=g[2] and g[1]<=cy<=g[3]: gid[i+1]=k+1; break
own=gid[lab]
ys=np.where(a.any(1))[0]; y0,y1=max(0,ys.min()-40),min(H,ys.max()+40)
cells=[]
arr=np.array(im)
for k,g in enumerate(groups):
    m=own==(k+1); x0,x1=g[0]-40,g[2]+40
    c=np.full_like(arr,255); c[m]=arr[m]
    cells.append(Image.fromarray(c[y0:y1,max(0,x0):x1]))
cellw=max(c.width for c in cells)+60; cellh=y1-y0
canvas=Image.new('RGB',(cellw*4,cellh*2),'white')
for i,c in enumerate(cells):
    cx=i*cellw+(cellw-c.width)//2
    canvas.paste(c,(cx,0)); canvas.paste(ImageOps.mirror(c),(cx,cellh))
canvas.save(out_clean)
# preview with composed labels (not part of the art)
pad=50; prev=Image.new('RGB',(canvas.width+150,canvas.height+pad+50),'white'); prev.paste(canvas,(150,pad))
d=ImageDraw.Draw(prev)
try: f=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',24)
except Exception: f=ImageFont.load_default()
for i,t in enumerate(['aberta · palma','aberta · dorso','fechada · punho','fechada · guarda']):
    d.text((150+i*cellw+20,12),t,fill=(200,0,50),font=f)
d.text((20,pad+cellh//2),'DIREITA',fill=(200,0,50),font=f); d.text((20,pad+cellh+cellh//2),'ESQUERDA',fill=(200,0,50),font=f)
d.text((20,prev.height-35),'Tiradentes · 5 dedos por mão (polegar + 4) · articulações marcadas · esquerda = espelho da direita',fill=(200,0,50),font=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf',18) if f!=ImageFont.load_default() else f)
prev.save(out_prev)
print(canvas.size)
