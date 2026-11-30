# usage: proofs.py out_prefix img1 [img2 ...]  -> silhueta (preto chapado) e 20m (56 px de altura por vista, ampliado sem suavizar)
import sys,numpy as np
from PIL import Image
sys.path.insert(0,sys.argv[0].rsplit('/',1)[0])
from silmask import mask
out=sys.argv[1]; rows_s=[]; rows_m=[]
for p in sys.argv[2:]:
    m=mask(p); H,W=m.shape
    # remove full-width ground line rows
    cols=m.any(0); xs=np.where(cols)[0]
    segs=[];s=xs[0];q=xs[0]
    for x in xs[1:]:
        if x-q>25: segs.append((s,q)); s=x
        q=x
    segs.append((s,q)); segs=[g for g in segs if g[1]-g[0]>60]
    sil=np.where(m,0,255).astype(np.uint8)
    rows_s.append(Image.fromarray(sil).resize((W//2,H//2),Image.NEAREST))
    tiles=[]
    for a,b in segs:
        sub=m[:,a:b+1]; ys=np.where(sub.any(1))[0]; sub=sub[ys.min():ys.max()+1]
        h=sub.shape[0]; w=max(1,round(sub.shape[1]*56/h))
        small=Image.fromarray(np.where(sub,0,255).astype(np.uint8)).resize((w,56),Image.BOX)
        tiles.append(small.resize((w*6,336),Image.NEAREST))
    Wt=sum(t.width for t in tiles)+40*(len(tiles)+1); row=Image.new('L',(Wt,376),255); x=40
    for t in tiles: row.paste(t,(x,20)); x+=t.width+40
    rows_m.append(row)
def stack(rows,fn):
    W=max(r.width for r in rows); H=sum(r.height for r in rows); o=Image.new('L',(W,H),255); y=0
    for r in rows: o.paste(r,(0,y)); y+=r.height
    o.save(fn)
stack(rows_s,out+'-silhueta.png'); stack(rows_m,out+'-20m.png')
