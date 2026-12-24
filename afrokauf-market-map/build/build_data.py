import json, math, re, unicodedata, sys
D='/tmp/claude-0/s/511035971535/scratchpad/mapdata/'
OUT=sys.argv[1]
dj=json.load(open(D+'districts.json')); gaz=json.load(open(D+'gaz.json')); gn=json.load(open(D+'geonames_de.json'))
MINX,MINY,MAXX,MAXY=5.86,47.27,15.05,55.06
KX=math.cos(math.radians((MINY+MAXY)/2)); W=1000; PAD=10
gw=(MAXX-MINX)*KX; gh=MAXY-MINY; iw=W-2*PAD; ih=iw*gh/gw; H=ih+2*PAD
def P(lng,lat): return (PAD+(lng-MINX)*KX/gw*iw, PAD+(MAXY-lat)/gh*ih)
STATES=['Baden-Württemberg','Bayern','Berlin','Brandenburg','Bremen','Hamburg','Hessen','Mecklenburg-Vorpommern','Niedersachsen','Nordrhein-Westfalen','Rheinland-Pfalz','Saarland','Sachsen','Sachsen-Anhalt','Schleswig-Holstein','Thüringen']
GNST={'01':0,'02':1,'16':2,'11':3,'03':4,'04':5,'05':6,'12':7,'06':8,'07':9,'08':10,'09':11,'13':12,'14':13,'10':14,'15':15}
fix={'Schlewig-Holstein':'Schleswig-Holstein'}
# districts
dists=[]; polys={}
for code,name,st,afr,tot,kind,pt in dj['rows']:
    g=dj['geo'][code]; d=''; pp=[]
    for poly in g['polys']:
        for ring in poly:
            pr=[P(*q) for q in ring]; pp.append(pr)
            d+='M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pr)+'Z'
    polys[code]=pp
    lx,ly=P(*pt) if pt else pp[0][0]
    dists.append({'c':code,'n':name,'s':STATES.index(st),'a':afr,'k':1 if kind=='city' else 0,'x':round(lx,1),'y':round(ly,1),'d':d})
bbox={c:(min(x for r in pp for x,_ in r),min(y for r in pp for _,y in r),max(x for r in pp for x,_ in r),max(y for r in pp for _,y in r)) for c,pp in polys.items()}
def inring(x,y,r):
    ins=False; j=len(r)-1
    for i in range(len(r)):
        xi,yi=r[i]; xj,yj=r[j]
        if (yi>y)!=(yj>y) and x<(xj-xi)*(y-yi)/(yj-yi)+xi: ins=not ins
        j=i
    return ins
cent={d['c']:(d['x'],d['y']) for d in dists}
def where(x,y):
    for c,(a,b,e,f) in bbox.items():
        if a<=x<=e and b<=y<=f:
            n=sum(inring(x,y,r) for r in polys[c])
            if n%2: return c
    return min(cent,key=lambda c:(cent[c][0]-x)**2+(cent[c][1]-y)**2)
def norm(s):
    s=s.lower().replace('ß','ss'); s=unicodedata.normalize('NFKD',s); s=''.join(ch for ch in s if not unicodedata.combining(ch))
    return re.sub(r'\s+',' ',re.sub(r'[^a-z0-9()]+',' ',s)).strip()
towns={}  # norm -> [label,x,y,code,pop]
for name,alt,adm,pop,lng,lat in gn:
    k=norm(name)
    if k in towns and towns[k][4]>=pop: continue
    x,y=P(lng,lat); towns[k]=[name,round(x,1),round(y,1),None,pop]
for name,(lng,lat,st) in gaz['towns'].items():
    k=norm(name)
    if k in towns: continue
    x,y=P(lng,lat); towns[k]=[name,round(x,1),round(y,1),None,0]
towns[norm('Frankfurt')]=list(towns[norm('Frankfurt am Main')]); towns[norm('Frankfurt')][0]='Frankfurt am Main'
for k,v in towns.items(): v[3]=where(v[1],v[2])
plz={}
for p,(lng,lat,st) in gaz['plz'].items():
    x,y=P(lng,lat); plz[p]=[round(x,1),round(y,1),where(x,y)]
# state borders: union approach -> draw district paths grouped by state with stroke later; precompute state outline by dissolving shared edges
from collections import Counter
edges=Counter(); own={}
for d in dists:
    for r in polys[d['c']]:
        for i in range(len(r)):
            a=tuple(round(v,1) for v in r[i-1]); b=tuple(round(v,1) for v in r[i])
            key=(a,b) if a<b else (b,a); edges[key]+=1; own.setdefault(key,set()).add(d['s'])
sb=''
for key,n in edges.items():
    if len(own[key])>1: sb+=f'M{key[0][0]} {key[0][1]}L{key[1][0]} {key[1][1]}'
out={'w':W,'h':round(H,1),'states':STATES,'districts':dists,'stateLines':sb}
json.dump(out,open(OUT+'/districts.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'towns':{k:v[:4] for k,v in towns.items()},'plz':plz},open(OUT+'/places.json','w'),ensure_ascii=False,separators=(',',':'))
import os
for f in ['districts.json','places.json']: print(f,os.path.getsize(OUT+'/'+f))
print('towns',len(towns),'plz',len(plz))
for t in ['lich','teisnach','frankfurt am main','frankfurt (oder)','halle (saale)','berlin','offenbach']: print(t,towns.get(t))
