from PIL import Image, ImageDraw, ImageFont
import sys, os
# Usage: python3 make_charts.py <out folder>  -> share.png and growth.png for film 6 (scenes 06 and 17)
F=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'afrokauf-brand', 'fonts') + '/'
XB=F+'BricolageGrotesque-ExtraBold.ttf'; SB=F+'BricolageGrotesque-SemiBold.ttf'
GREEN=(14,77,58); GOLD=(233,162,59); CLAY=(196,85,45); CREAM=(251,246,238); SAND=(243,227,195)
W,H=2048,1152
def f(p,s): return ImageFont.truetype(p,s)
def ctext(d,x,y,t,fo,fill):
    b=d.textbbox((0,0),t,font=fo); d.text((x-(b[2]-b[0])/2-b[0],y),t,font=fo,fill=fill)
def base(title,sub):
    im=Image.new('RGB',(W,H),GREEN); d=ImageDraw.Draw(im)
    ctext(d,W/2,150,title,f(XB,66),CREAM); ctext(d,W/2,238,sub,f(SB,38),GOLD)
    return im,d
out=sys.argv[1]
# 1. share of the four biggest groups
im,d=base('Who owns the shelf in Germany','Share of the four biggest groups in German food retail')
y0,y1=870,430; bw=300
for x,val,lab,col,num in [(W/2-320,55,'1995',SAND,'55 %'),(W/2+320,88,'2024',GOLD,'about 88 %')]:
    top=y0-(y0-y1)*val/100
    d.rounded_rectangle([x-bw/2,top,x+bw/2,y0],radius=18,fill=col)
    ctext(d,x,top-95,num,f(XB,72),CREAM)
    ctext(d,x,y0+18,lab,f(SB,44),CREAM)
d.line([W/2-700,y0,W/2+700,y0],fill=CREAM,width=3)
ctext(d,W/2,975,'Sources: Konzernatlas 2024; Bundestag research service WD 5-120/24',f(SB,26),SAND)
im.save(out+'/share.png')
# 2. growth projection
im,d=base('Our market, if the community keeps growing','Food and personal care of African citizens in Germany, € billion a year')
vals=[2.30*1.055**i for i in range(6)]; yrs=[2025+i for i in range(6)]
bw=170; gap=60; x=W/2-(6*bw+5*gap)/2+bw/2; scale=(y0-y1)/3.0*0.92
for i,(yv,v) in enumerate(zip(yrs,vals)):
    top=y0-v*scale; col=GOLD if i in (0,5) else SAND
    d.rounded_rectangle([x-bw/2,top,x+bw/2,y0],radius=14,fill=col)
    if i in (0,5): ctext(d,x,top-85,'€%.1f bn'%v,f(XB,60),CREAM)
    ctext(d,x,y0+18,str(yv),f(SB,40),CREAM)
    x+=bw+gap
d.line([W/2-700,y0,W/2+700,y0],fill=CREAM,width=3)
ctext(d,W/2,975,'2025: Eurostat. Later years: our projection at +5.5 % a year. A projection, not a promise.',f(SB,26),SAND)
im.save(out+'/growth.png')
