# pojmenované body na hlavě: F x y (pohled zepředu), S z y (ze strany), M y (uprostřed), P x y z
PTS='''t0 M 157|t1 P 21 154 45|t2 P 42 143 40|t3 P 55 121 24|f0 M 116|f1 F 22 114|f2 F 41 108|f3 S 42 104|f4 S 14 99
b0 M 86|b1 F 13.7 84.3|b2 F 30 84|b3 F 43.7 81.6|b5 S 45 83|b4 S 13 75
a0 F 9.6 68.5|a1 F 15.5 76|a2 F 27.5 77.9|a3 F 38.6 74.6|a4 F 44.1 68|a5 F 37 57.8|a6 F 26.3 58.5|a7 F 17.5 60.3|x3 S 47 68
ei F 14 67.3|u1 F 20.3 70.1|u3 F 26.5 72|u2 F 33.5 71.3|eo F 39.5 67.9|l1 F 33.7 65|l3 F 26.8 64.4|l2 F 20.2 65.5
n0 M 69|n1 M 53|n2 M 37|n5 M 30|n4 M 22|s0 F 6 67.4|s1 F 5.4 52.8|s2 F 5.8 39.4|s3 F 8 34.2
w0 F 9.8 54.7|v1 F 9.9 44|v2 F 14.8 35|v4 F 12 28.2|x1 F 4.8 25.6|w1 F 17 43.7|w2 F 16.6 27.7
k1 F 18.4 53.4|k2 F 33.3 53.4|k3 F 47 51.6|k5 S 45 50|k4 S 13 48|p1 F 24.6 41.1|p2 F 40.3 40.6|p3 S 41 30|p4 S 16 27
e1 F 20.5 15.4|e2 F 27 5.9|r1 F 27.7 22.2|r2 F 40 19.5|r3 S 37 9|r4 S 18 12
m0 M 14|m1 F 4 15.8|m2 F 12.3 13|m3 F 19 10.2|mc F 22.4 6|mm M 8.6|g1 P 5 9 91|g2 P 13.5 8.8 87|g3 P 19.5 7.8 81.3|q3 P 19.5 5.8 80.6|d3 P 20.6 2.6 80.5|q0 M 6.8|q1 F 5 6.6|q2 F 13.5 6.5
d0 M -1|d1 F 5.8 0|d2 F 14.5 1.2|y0 M -7|y1 F 11.4 -6.9|y2 F 21.7 -6.4|h0 M -18|h1 F 12 -16.2|h2 F 23.5 -17.5|h3 P 33 -13 66
z1 F 33 -1|z2 S 43 -6|h4 S 26 -9|h5 P 40 -15 48|j0 M -31|j1 P 13 -30 74|j2 P 25 -27 66|j3 P 32 -23 53|j4 P 35 -20 38'''
FACES='''t0 t1 f1 f0, t1 t2 f2 f1, t2 t3 f3 f2, t3 f4 f3, f0 f1 b1 b0, f1 f2 b2 b1, f2 b3 b2, f2 f3 b5 b3, f3 f4 b4 b5,
b0 b1 s0 n0, b1 a1 a0 s0, b1 b2 a2 a1, b2 b3 a3 a2, b3 a4 a3, b3 b5 x3 a4, b5 b4 x3, x3 b4 k4 k5, a4 x3 k5 k3, k3 a5 a4,
a0 a1 u1 ei, a1 a2 u3 u1, a2 a3 u2 u3, a3 a4 eo u2, a4 a5 l1 eo, a5 a6 l3 l1, a6 a7 l2 l3, a7 a0 ei l2,
s0 a0 w0, s0 w0 v1 s1, s1 v1 s2, n0 s0 s1 n1, n1 s1 s2 n2, n2 s2 s3 n5, s2 v1 v2 s3, s3 v2 v4 x1, n5 s3 x1 n4, a0 a7 k1 w0, w0 k1 w1 v1, v1 w1 v2, v2 w1 w2, v2 w2 v4,
a7 a6 k2 k1, a6 a5 k3 k2, k1 k2 p1 w1, k2 k3 p2 p1, k3 k5 p3 p2, k5 k4 p4 p3, w1 p1 w2, w2 p1 r1 e1, p1 p2 r2 r1, p2 p3 r3 r2, p3 p4 r4 r3, e1 r1 e2, r1 r2 z1 e2, r2 r3 z2 z1, r3 r4 h4 z2,
n4 x1 m1 m0, x1 v4 m2 m1, v4 w2 e1 m2, m2 e1 m3, m3 e1 e2 mc, m0 m1 g1 mm, m1 m2 g2 g1, m2 m3 g3 g2, m3 mc g3,
q0 q1 d1 d0, q1 q2 d2 d1, q2 q3 d3 d2, q3 mc d3, d0 d1 y1 y0, d1 d2 y1, d2 y2 y1, d2 d3 y2, d3 mc e2 y2,
y0 y1 h1 h0, y1 y2 h2 h1, e2 z1 h3 y2, y2 h3 h2, z1 z2 h5 h3, h0 h1 j1 j0, h1 h2 j2 j1, h2 h3 j3 j2, h3 h5 j4 j3, h5 z2 h4, h5 h4 j4'''
