import sys, numpy as np
from PIL import Image
im=np.array(Image.open(sys.argv[1]).convert('L'))<128
H,W=im.shape
# ignore long horizontal ground line: rows where >60% dark
rows=im.mean(1); im2=im.copy(); im2[rows>0.5]=False
cols=im2.any(0)
# segments of columns with gaps >=30px
segs=[];start=None;gap=0
for x in range(W):
    if cols[x]:
        if start is None: start=x
        last=x
    elif start is not None and x-last>=30:
        segs.append((start,last)); start=None
if start is not None: segs.append((start,last))
segs=[s for s in segs if s[1]-s[0]>80]
for a,b in segs:
    ys=np.where(im2[:,a:b+1].any(1))[0]
    print(f"view x={a}-{b} top={ys.min()} bottom={ys.max()} h={ys.max()-ys.min()}")
