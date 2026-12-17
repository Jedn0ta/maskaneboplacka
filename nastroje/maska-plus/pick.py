from w import *; from tpl import *
def picks():
    op=tgt('expression/units/caucasian/mouth-open')[:,1]; P=frame(N0); idx=np.array(sorted({i for f in H for i in f if P[i][0]>-0.05})); Q=P[idx]; out={}
    nn=np.zeros_like(P)
    for f in H:
        q=P[f]; n=np.cross(q[2]-q[0],q[3%len(f)]-q[1])
        for v in f: nn[v]+=n
    nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12; nq=nn[idx]
    for t in PTS.replace('\n','|').split('|'):
        n,k,*a=t.split(); a=[float(x) for x in a]
        if k=='M': o=(abs(Q[:,0])<.05)&(Q[:,2]>0)&(~((Q[:,2]<89)&(abs(Q[:,1]-8)<2.5))); d=abs(Q[:,1]-a[0])-.02*Q[:,2]
        elif k=='F': o=(nq[:,2]>.05)&(Q[:,0]>.5); r=np.hypot(Q[:,0]-a[0],Q[:,1]-a[1]); z=Q[(r<r[o].min()+2)&o][:,2].max(); d=r+.25*np.maximum(0,z-Q[:,2]-3)
        elif k=='S': o=nq[:,0]>.05; r=np.hypot(Q[:,2]-a[0],Q[:,1]-a[1]); d=r+np.where(Q[:,0]<30,50,0)
        else: o=Q[:,0]>.5; d=np.linalg.norm(Q-a,axis=1)
        
        if n in ('mm','g1','g2','g3','m0','m1','m2','m3'): o=o&(op[idx]>-.06)
        if n in ('q0','q1','q2','q3','d0','d1','d2','d3'): o=o&(op[idx]<-.12)
        d=np.where(o,d,1e9); out[n]=int(idx[d.argmin()])
    return out
if __name__=='__main__':
    K=picks(); P=frame(N0); c={}
    for n,v in K.items(): c.setdefault(v,[]).append(n)
    print('dvojité',[x for x in c.values() if len(x)>1]); print(len(K)); print({n:[round(float(x)) for x in P[v]] for n,v in K.items()})
    names={n for f in FACES.split(',') for n in f.split()}; print(names^set(K))
    fs=[f.split() for f in FACES.split(',')]; from collections import Counter; E=Counter()
    for f in fs:
        for a,b in zip(f,f[1:]+f[:1]): E[(a,b)]+=1
    print('dup',[e for e,n in E.items() if n>1]); rim=[e for e in E if e[::-1] not in E]; print('okraj',rim)
