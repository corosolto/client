import numpy as np
from PIL import Image
from scipy import ndimage as nd
def mask(path,thr=200,r=9):
    a=np.array(Image.open(path).convert('RGB')).astype(int)
    fg=a.min(2)<thr
    fg[fg.mean(1)>0.3]=False  # ground line rows
    st=np.ones((2*r+1,2*r+1),bool)
    c=nd.binary_closing(np.pad(fg,r+2),structure=st)[r+2:-(r+2),r+2:-(r+2)]
    return nd.binary_fill_holes(c)
