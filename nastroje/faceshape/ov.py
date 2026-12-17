from pick import *
K=picks();P=frame(N0);fs=[f.split() for f in FACES.split(',')]
def draw(view,x0,x1,y0,y1,S,fn,P=P):
    X={'f':lambda p:p[0],'s':lambda p:p[2],'q':lambda p:p[0]*.77+p[2]*.64}[view]; dr=np.array({'f':[0,0,1],'s':[1,0,0],'q':[-.64+1.1,0,.77]}[view],float)
    W=int((x1-x0)*S);HH=int((y1-y0)*S);s=cairo.ImageSurface(cairo.FORMAT_RGB24,W,HH);c=cairo.Context(s);c.set_source_rgb(1,1,1);c.paint();px=lambda p:((X(p)-x0)*S,(y1-p[1])*S);L=[]
    for f in fs:
        q=P[[K[n] for n in f]];n=np.cross(q[1]-q[0],q[-1]-q[0]);n/=np.linalg.norm(n)+1e-9;L.append((q.mean(0)@dr,f,n))
    for _,f,n in sorted(L,key=lambda t:t[0]):
        l=.4+.55*max(0,n@np.array([.35,.5,.79]));c.set_source_rgb(*((l*.85,l*.95,l) if n@dr>0 else (.9,.5,.5)))
        for i,v in enumerate(f):(c.line_to if i else c.move_to)(*px(P[K[v]]))
        c.close_path();c.fill_preserve();c.set_source_rgb(.1,.2,.5);c.set_line_width(1);c.stroke()
    c.set_font_size(12);c.set_source_rgb(.7,0,0)
    for n,v in K.items(): c.move_to(*px(P[v]));c.show_text(n)
    s.write_to_png(fn)
draw('f',-2,70,-36,160,6,'of.png');draw('s',0,110,-36,160,6,'os.png');import cv2;cv2.imwrite('o.png',np.hstack([cv2.imread('of.png'),cv2.imread('os.png')]))
