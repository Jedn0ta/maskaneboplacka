from mh import *
import cairocffi as cairo, sys
# rámec: mm
def frame(P):
    Q=P.copy(); Q[:,1]-=7.42; Q[:,2]-=0.55; return Q*88
if __name__=='__main__':
    P=frame(N0); x0,x1,y0,y1=map(float,sys.argv[1:5]); S=float(sys.argv[5]); lab=len(sys.argv)>7 and sys.argv[7]=='l'; side=len(sys.argv)>8
    X=(lambda p:p[2]) if side else (lambda p:p[0]); W=int((x1-x0)*S);HH=int((y1-y0)*S)
    s=cairo.ImageSurface(cairo.FORMAT_RGB24,W,HH);c=cairo.Context(s);c.set_source_rgb(1,1,1);c.paint();c.select_font_face('DejaVu Sans')
    px=lambda p:((X(p)-x0)*S,(y1-p[1])*S)
    fs=[]
    for f in H:
        q=P[f]; n=np.cross(q[2]-q[0],q[3%len(f)]-q[1]); n/=np.linalg.norm(n)+1e-12; d=n[0] if side else n[2]
        if d<=0.02 or q[:,0].max()<-1: continue
        fs.append((q[:,0].mean() if side else q[:,2].mean(),f,n))
    fs.sort(key=lambda t:t[0])
    for _,f,n in fs:
        l=0.45+0.5*max(0,n@np.array([.35,.5,.79])); c.set_source_rgb(l*.85,l*.95,1*l)
        for i,v in enumerate(f): (c.line_to if i else c.move_to)(*px(P[v]))
        c.close_path();c.fill_preserve();c.set_source_rgb(.2,.3,.5);c.set_line_width(.6);c.stroke()
    c.set_font_size(11)
    for g in range(int(x0)//5*5,int(x1)+1,5):
        c.set_source_rgba(1,0,0,.35);c.move_to((g-x0)*S,0);c.line_to((g-x0)*S,HH);c.stroke();c.set_source_rgb(.8,0,0);c.move_to((g-x0)*S+2,11);c.show_text(str(g))
    for g in range(int(y0)//5*5,int(y1)+1,5):
        c.set_source_rgba(1,0,0,.35);c.move_to(0,(y1-g)*S);c.line_to(W,(y1-g)*S);c.stroke();c.set_source_rgb(.8,0,0);c.move_to(2,(y1-g)*S-2);c.show_text(str(g))
    if lab:
        c.set_font_size(9);c.set_source_rgb(0,0,0)
        for v in {v for _,f,_ in fs for v in f}:
            c.move_to(*px(P[v]));c.show_text(str(v))
    s.write_to_png(sys.argv[6])
