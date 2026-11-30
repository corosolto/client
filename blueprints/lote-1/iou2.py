import sys,numpy as np
from PIL import Image
sys.path.insert(0,sys.argv[0].rsplit('/',1)[0])
from silmask import mask
A=mask(sys.argv[1],200); B=mask(sys.argv[2],235,strip_ground=False)
if A.shape!=B.shape: print('shape',A.shape,B.shape); sys.exit(1)
print('IoU %.4f'%((A&B).sum()/(A|B).sum()))
o=np.zeros(A.shape+(3,),np.uint8)+255; o[A&B]=(200,200,200); o[A&~B]=(230,0,60); o[B&~A]=(0,90,230)
Image.fromarray(o).save(sys.argv[3])
