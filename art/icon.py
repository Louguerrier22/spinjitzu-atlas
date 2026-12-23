import math
C=(256,250)
def pt(r,a): return C[0]+r*math.cos(a),C[1]+r*math.sin(a)
def poly(ps): return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in ps)+'Z'
def ribbon(start,sweep,r0,r1,w,inset=0,n=36):
    o,i=[],[]
    for k in range(n+1):
        t=k/n; a=start+sweep*t; r=r0+(r1-r0)*t
        h=w*(math.sin(math.pi*min(1,t*1.0+.12))**.8)*(1-t*.55)/2-inset
        if t>.985: h=0
        h=max(h,0); o.append(pt(r+h,a)); i.append(pt(r-h,a))
    return poly(o+i[::-1])
def flame(start,sweep,r0,r1,w,inset=0,n=40):
    o,i=[],[]
    for k in range(n+1):
        t=k/n; a=start+sweep*t; r=r0+(r1-r0)*t**1.35
        h=max(0,w*(min(1,t/.22)**.7)*(1-t)**.75/2-inset)
        o.append(pt(r+h*.75,a)); i.append(pt(r-h*1.15,a))
    return poly(o+i[::-1])
def star(n,ro,ri,rot=0):
    return poly([pt(ro if k%2==0 else ri,rot+k*math.pi/n) for k in range(2*n)])
def shield(m):
    s=lambda x,y:(256+(x-256)*(1-m/205),256+(y-256)*(1-m/240))
    p=[s(*q) for q in [(256,12),(210,48),(130,66),(50,66),(50,236),(50,372),(142,454),(256,500),(370,454),(462,372),(462,236),(462,66),(382,66),(302,48),(256,12)]]
    f=lambda q:f'{q[0]:.1f} {q[1]:.1f}'
    return f'M{f(p[0])} C{f(p[1])} {f(p[2])} {f(p[3])} L{f(p[4])} C{f(p[5])} {f(p[6])} {f(p[7])} C{f(p[8])} {f(p[9])} {f(p[10])} L{f(p[11])} C{f(p[12])} {f(p[13])} {f(p[14])}Z'
def svg(small):
    D='''<defs>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset=".35" stop-color="#f3b73f"/><stop offset=".7" stop-color="#c47a1c"/><stop offset="1" stop-color="#f0b548"/></linearGradient>
<linearGradient id="field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8352c"/><stop offset="1" stop-color="#7d1018"/></linearGradient>
<linearGradient id="flame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#ef4d1f"/></linearGradient>
<radialGradient id="orb" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fff6cf"/><stop offset=".45" stop-color="#f8c14a"/><stop offset="1" stop-color="#b8690f"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
</defs>'''
    ink='#3a0d0a'; o=[D]
    o.append(f'<path d="{shield(0)}" fill="{ink}"/><path d="{shield(8)}" fill="url(#gold)"/>')
    if small:
        o.append(f'<path d="{shield(40)}" fill="{ink}"/><path d="{shield(48)}" fill="url(#field)"/>')
        for k in range(4):
            a=k*math.pi/2-1.15; o.append(f'<path d="{flame(a,1.75,140,80,84)}" fill="#ff8f2e"/>')
        o.append(f'<path d="{star(4,168,44,-math.pi/2)}" fill="#7d1018"/><path d="{star(4,150,36,-math.pi/2)}" fill="#ffe08a"/><circle cx="256" cy="250" r="40" fill="#fff6d0"/>')
    else:
        o.append(f'<path d="{shield(15)}" fill="none" stroke="#fff3c4" stroke-opacity=".75" stroke-width="3"/><path d="{shield(33)}" fill="{ink}"/><path d="{shield(39)}" fill="url(#field)"/><circle cx="256" cy="250" r="175" fill="url(#glow)"/>')
        o.append(f'<circle cx="256" cy="250" r="138" fill="none" stroke="{ink}" stroke-width="15"/><circle cx="256" cy="250" r="138" fill="none" stroke="url(#gold)" stroke-width="8"/>')
        o.append(f'<path d="{star(4,172,22,-math.pi/2)}" fill="{ink}"/><path d="{star(4,160,17,-math.pi/2)}" fill="url(#gold)"/>')
        for k in range(4):
            a=k*math.pi/2-1.2
            o.append(f'<path d="{flame(a,2.15,150,60,74)}" fill="{ink}"/>')
        for k in range(4):
            a=k*math.pi/2-1.2
            o.append(f'<path d="{flame(a,2.15,150,60,74,6)}" fill="url(#flame)"/><path d="{flame(a+.16,1.5,156,92,34,2)}" fill="#ffb13d"/><path d="{flame(a+.3,.95,160,122,15,1)}" fill="#fff0b8"/>')
        o.append(f'<path d="{star(4,96,24,-math.pi/4)}" fill="{ink}"/><path d="{star(4,85,19,-math.pi/4)}" fill="#f3b73f"/>')
        o.append(f'<circle cx="256" cy="250" r="43" fill="{ink}"/><circle cx="256" cy="250" r="37" fill="url(#gold)"/><circle cx="256" cy="250" r="27" fill="{ink}"/><circle cx="256" cy="250" r="24" fill="url(#orb)"/>')
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'+'\n'.join(o)+'</svg>\n'
open('logo.svg','w').write(svg(False)); open('logo-small.svg','w').write(svg(True))
