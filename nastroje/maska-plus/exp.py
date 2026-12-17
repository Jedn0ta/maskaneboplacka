from pick import *; import json, base64, scipy.sparse as sp
K=picks(); names=list(K); ix=[K[n] for n in names]
SC=np.array([1.25,1.16,1.18]); OF=np.array([0,8-67*1.16,-12.])
fr=lambda P:frame(P)*SC+OF; li=lambda d:d*88*SC
T={}
def t(n,*L):
    d=np.zeros_like(B)
    for x in L:
        k=1
        if isinstance(x,tuple): x,k=x
        for s in ([x.replace('*','l'),x.replace('*','r')] if x.startswith('*') else [x.replace('#','left'),x.replace('#','right')] if '#' in x else [x]): d=d+k*tgt(s)
    T[n]=d
def two(n,a,lo='decr',hi='incr',k=1): t(n+'-',(a+'-'+lo,k)); t(n+'+',(a+'-'+hi,k))
U='expression/units/caucasian/'
two('hlava.plnost','head/head-fat'); t('hlava.hrany-','head/head-round'); t('hlava.hrany+','head/head-square'); t('hlava.klin-','head/head-triangular'); t('hlava.klin+','head/head-invertedtriangular')
two('hlava.vek','head/head-age'); T['hlava.zena+']=tgt('macrodetails/caucasian-female-young')-tgt('macrodetails/caucasian-male-young')
T['hlava.stari+']=tgt('macrodetails/caucasian-male-old')-tgt('macrodetails/caucasian-male-young')
two('celo.vyska','forehead/forehead-scale-vert'); two('celo.vystup','forehead/forehead-trans','backward','forward'); two('celo.spanky','forehead/forehead-temple')
two('oboci.vyska','eyebrows/eyebrows-trans','down','up'); two('oboci.vystup','eyebrows/eyebrows-trans','backward','forward'); two('oboci.sklon','eyebrows/eyebrows-angle','down','up')
two('oci.velikost','eyes/*-eye-scale'.replace('eyes/*','eyes/l')) ; 
def lr(n,a,lo,hi):
    for s,q in (('-',lo),('+',hi)): T[n+s]=sum(tgt(a.replace('*',c)+'-'+q) for c in 'lr')
lr('oci.velikost','eyes/*-eye-scale','decr','incr'); lr('oci.roztec','eyes/*-eye-trans','in','out'); lr('oci.vyska','eyes/*-eye-trans','down','up'); lr('oci.vacky','eyes/*-eye-bag','decr','incr')
for s,q,r in (('-','down','up'),('+','up','down')): T['oci.sklon'+s]=sum(tgt(f'eyes/{c}-eye-corner2-{q}')+.5*tgt(f'eyes/{c}-eye-corner1-{r}') for c in 'lr')
two('nos.delka','nose/nose-scale-depth'); t('nos.dolu-','nose/nose-point-up',('nose/nose-scale-vert-decr',.6)); t('nos.dolu+','nose/nose-point-down',('nose/nose-scale-vert-incr',.6)); two('nos.sirka','nose/nose-scale-horiz'); two('nos.hrb','nose/nose-hump'); two('nos.kridla','nose/nose-flaring'); two('nos.koren','nose/nose-greek'); two('nos.spicka','nose/nose-point-width')
lr('tvare.kosti','cheek/*-cheek-bones','decr','incr'); lr('tvare.plnost','cheek/*-cheek-volume','decr','incr'); lr('tvare.dolik','cheek/*-cheek-inner','incr','decr')
two('usta.sirka','mouth/mouth-scale-horiz'); two('usta.vyska','mouth/mouth-trans','down','up'); two('usta.vystup','mouth/mouth-trans','backward','forward')
for s,q in (('-','decr'),('+','incr')): t('usta.rty'+s,f'mouth/mouth-upperlip-volume-{q}',f'mouth/mouth-lowerlip-volume-{q}',f'mouth/mouth-upperlip-height-{q}',f'mouth/mouth-lowerlip-height-{q}')
two('usta.ryhy','mouth/mouth-laugh-lines','out','in')
two('usta.koutky','mouth/mouth-angles','down','up')
two('brada.delka','chin/chin-height'); two('brada.sirka','chin/chin-width'); two('brada.vystup','chin/chin-prominent'); two('brada.predkus','chin/chin-prognathism'); two('brada.celist','chin/chin-bones'); two('brada.dulek','chin/chin-cleft')
EX=dict(krik=[(U+'mouth-open',1)],smich=[(U+'mouth-corner-puller',1)],zuby=[(U+'mouth-upward-retraction',1)],roztah=[(U+'mouth-retraction',1)],dolu=[(U+'mouth-depression',1)],spulit=[(U+'mouth-protusion',1)],parl=[(U+'mouth-parling',1)],
 bdolu=[(U+'eyebrows-#-down',1)],bnahoru=[(U+'eyebrows-#-up',1)],bvnitrni=[(U+'eyebrows-#-inner-up',1)],bvnejsi=[(U+'eyebrows-#-extern-up',1)],odolu=[(U+'eye-#-slit',1)],ootevrit=[(U+'eye-#-opened-up',1)],nkrcit=[(U+'nose-compression',1)],nkridla=[(U+'nose-#-elevation',1)],ndech=[(U+'nose-#-dilatation',1)])
for n,L in EX.items(): t('x.'+n,*L)
# detail: rozdíl proti vyhlazenému povrchu
P=fr(N0); 
Q=P[ix]
def rigid(d):
    W=Q+d[ix]*88*SC; m0,m1=Q.mean(0),W.mean(0)
    # měřítko, posun a předklon (otočení kolem osy x)
    X=np.array([[q[1]-m0[1],q[2]-m0[2]] for q in Q]); Y=np.array([[w[1]-m1[1],w[2]-m1[2]] for w in W]); u,sv,vt=np.linalg.svd(Y.T@X); R=u@vt; k=sv.sum()/(X**2).sum(); out=np.zeros_like(d)
    V=(Q+(d[ix]*88*SC))-m1; V[:,1:]=V[:,1:]@R; V=V/k+m0-Q; V[:,0]=(W[:,0]/k-Q[:,0]); out[ix]=V/(88*SC); return out
for k in ('hlava.zena+','hlava.stari+'): T[k]=rigid(T[k])
hv=sorted({i for f in H for i in f if P[i][2]>-20 and N0[i][1]>6.8}); nn=np.zeros_like(P); ar=np.zeros(len(P))
for f in H:
    q=P[f]; c=np.cross(q[2]-q[0],q[3%len(f)]-q[1])
    for v in f: nn[v]+=c; ar[v]+=np.linalg.norm(c)
nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12
hv=np.array([v for v in hv if nn[v][2]>-.3]); det=np.zeros_like(P)
for v in ix:
    w=ar[hv]*np.exp(-((P[hv]-P[v])**2).sum(1)/(2*15**2))*np.maximum(0,nn[hv]@nn[v]+.2); S=(w[:,None]*P[hv]).sum(0)/w.sum(); det[v]=nn[v]*((P[v]-S)@nn[v])
h=np.array([det[v]@nn[v] for v in ix]); print(dict(zip(names,h.round(1)))); m=np.median(h); det[ix]=[nn[v]*np.clip(x-m,-7,7) for v,x in zip(ix,h)]
out={'n':' '.join(names),'p':[round(float(x),1) for x in P[ix].ravel()]}; D={}
mx=0
def put(k,d):
    v=d[ix].copy(); v[np.abs(P[ix][:,0])<.6,0]=0; m=np.abs(v).max(); 
    if m<.05: print('prázdné',k); return
    q=np.round(v/m*127).astype(np.int8); D[k]=[round(float(m),2),base64.b64encode(q.tobytes()).decode()]
for k,d in T.items(): put(k,li(d))
put('detail',det)
out['d']=D; js=json.dumps(out,separators=(',',':')); open('/tmp/mp/plus.json','w').write(js); print(len(js),len(D)); print({k:v[0] for k,v in D.items()})
# hustá hlava pro porovnání
np.savez('/tmp/mp/dense.npz',P=P)
