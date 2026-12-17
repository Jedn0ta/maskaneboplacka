import numpy as np, os
D='/tmp/mh/makehuman/data/'
def load():
    V=[];F=[];g=None
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f ') and g=='body': F.append([int(x.split('/')[0])-1 for x in l.split()[1:]])
    return np.array(V),F
B,F=load()
_c={}
def tgt(n):
    if n not in _c:
        d=np.zeros_like(B)
        for l in open(D+'targets/'+n+'.target'):
            if l[0] in '#\n': continue
            a=l.split(); d[int(a[0])]=[float(x) for x in a[1:4]]
        _c[n]=d
    return _c[n]
N0=B+tgt('macrodetails/caucasian-male-young')+tgt('macrodetails/universal-male-young-averagemuscle-averageweight')
# jen hlava
H=[f for f in F if all(N0[i][1]>6.2 for i in f)]
