import sys,numpy as np
from PIL import Image
from collections import deque
def mask(path,thr):
    a=np.array(Image.open(path).convert('RGB')).astype(int)
    fg=(a.min(2)<thr)
    H,W=fg.shape
    # dilate by 3 to close gaps
    from numpy.lib.stride_tricks import sliding_window_view
    p=np.pad(fg,3); d=sliding_window_view(p,(7,7)).any((2,3))
    bg=np.zeros_like(d); q=deque()
    for x in range(W):
        for y in (0,H-1):
            if not d[y,x] and not bg[y,x]: bg[y,x]=True; q.append((y,x))
    for y in range(H):
        for x in (0,W-1):
            if not d[y,x] and not bg[y,x]: bg[y,x]=True; q.append((y,x))
    while q:
        y,x=q.popleft()
        for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=yy<H and 0<=xx<W and not d[yy,xx] and not bg[yy,xx]: bg[yy,xx]=True; q.append((yy,xx))
    return ~bg
A=mask(sys.argv[1],200); B=mask(sys.argv[2],235)
if A.shape!=B.shape: print('shape differ',A.shape,B.shape); sys.exit()
print('IoU %.4f'%((A&B).sum()/(A|B).sum()))
out=np.zeros(A.shape+(3,),np.uint8)+255; out[A&~B]=(230,0,60); out[B&~A]=(0,90,230); out[A&B]=(200,200,200)
Image.fromarray(out).save(sys.argv[3])
