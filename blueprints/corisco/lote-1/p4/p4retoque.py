# Retoque: apaga só o retângulo da "janela" do receptor em cada vista. Em cada região,
# acha o componente escuro fechado que não toca a borda da região (a janela é um laço
# solto, sem ligação com o contorno da arma) e pinta de branco ele e a franja de 2 px.
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
src,out,log=sys.argv[1:4]
im=np.array(Image.open(src).convert('RGB')); g=im.mean(2)
regioes={'3/4':(280,300,90,70),'perfil':(780,320,80,60),'close':(1220,270,140,110)}
rel={}
for nome,(x,y,w,h) in regioes.items():
    sub=g[y:y+h,x:x+w]<170
    lab,n=nd.label(sub,structure=np.ones((3,3)))
    cand=[]
    for i,s in enumerate(nd.find_objects(lab),1):
        if s[0].start>0 and s[1].start>0 and s[0].stop<h and s[1].stop<w:
            m=lab==i; area=int(m.sum()); bh,bw=s[0].stop-s[0].start,s[1].stop-s[1].start
            filled=nd.binary_fill_holes(m).sum()
            if filled>area*1.5 and bw>15: cand.append((filled,i,s,area))
    cand.sort(reverse=True)
    if not cand: rel[nome]='nenhum laço fechado achado'; continue
    _,i,s,area=cand[0]
    comp=lab==i
    zona=nd.binary_dilation(nd.binary_fill_holes(comp),iterations=4)
    outros=(sub & ~comp)            # traço escuro de outra peça: nunca apagar
    m=zona & ~nd.binary_dilation(outros,iterations=1)
    blk=im[y:y+h,x:x+w]; blk[m]=255; im[y:y+h,x:x+w]=blk
    rel[nome]={'regiao_xywh':[x,y,w,h],'bbox_janela_xy':[int(x+s[1].start),int(y+s[0].start),int(x+s[1].stop),int(y+s[0].stop)],'pixels_de_traco':area,'pixels_apagados':int(m.sum())}
Image.fromarray(im).save(out)
json.dump(rel,open(log,'w'),indent=2,ensure_ascii=False); print(json.dumps(rel,ensure_ascii=False))
