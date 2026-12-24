import json, re, sys, collections, statistics
D='/tmp/claude-0/s/511035971535/scratchpad/mapdata/'
# --- topojson decode (DE districts only) ---
tj=json.load(open(D+'gisco/x_pub_v2_2021_4326_10M_3.json'))
sx,sy=tj['transform']['scale']; tx,ty=tj['transform']['translate']
arcs=[]
for a in tj['arcs']:
    x=y=0; pts=[]
    for dx,dy in a:
        x+=dx; y+=dy; pts.append((round(x*sx+tx,3),round(y*sy+ty,3)))
    arcs.append(pts)
def arc(i):
    return arcs[i] if i>=0 else arcs[~i][::-1]
def ring(idxs):
    out=[]
    for i in idxs:
        p=arc(i); out.extend(p if not out else p[1:])
    return out
geo={}
for g in tj['objects']['nutsrg']['geometries']:
    pid=g['properties']['id']
    if not pid.startswith('DE'): continue
    polys=[g['arcs']] if g['type']=='Polygon' else g['arcs']
    geo[pid]={'na':g['properties']['na'],'polys':[[ring(r) for r in poly] for poly in polys]}
print('districts', len(geo), file=sys.stderr)
pts={f['properties']['id']:f['geometry']['coordinates'] for f in json.load(open(D+'gisco/x_pub_v2_2021_4326_nutspt_3.json'))['features'] if f['properties']['id'].startswith('DE')}
# --- census ---
c=json.load(open(D+'dl/census_all.json'))
gi=c['dimension']['geo']['category']['index']; lab=c['dimension']['geo']['category']['label']
ng=len(gi); val=c['value']
def v(cit,geo_):
    k=str(cit*ng+gi[geo_]); return val.get(k) if isinstance(val,dict) else val[int(k)]
STATES={'DE1':'Baden-Württemberg','DE2':'Bayern','DE3':'Berlin','DE4':'Brandenburg','DE5':'Bremen','DE6':'Hamburg','DE7':'Hessen','DE8':'Mecklenburg-Vorpommern','DE9':'Niedersachsen','DEA':'Nordrhein-Westfalen','DEB':'Rheinland-Pfalz','DEC':'Saarland','DED':'Sachsen','DEE':'Sachsen-Anhalt','DEF':'Schleswig-Holstein','DEG':'Thüringen'}
print('DE census AFR',v(0,'DE'),'TOTAL',v(1,'DE'), file=sys.stderr)
def clean(n):
    n=re.sub(r',\s*(Kreisfreie Stadt|Stadtkreis|Landkreis|Kreis)$','',n)
    n=re.sub(r'^(Landkreis|Kreis|Regionalverband|Stadtkreis)\s+','',n)
    return n.strip()
rows=[]
miss=[]
for g in sorted(geo):
    if len(g)!=5: continue
    a=v(0,g) if g in gi else None; t=v(1,g) if g in gi else None
    if a is None: miss.append(g)
    nm=lab.get(g,geo[g]['na'])
    kind='city' if re.search(r'Kreisfreie Stadt|Stadtkreis',nm) or g in('DE300','DE600','DE501','DE502') else 'district'
    rows.append([g,clean(nm),STATES[g[:3]],a or 0,t or 0,kind,pts.get(g)])
print('rows',len(rows),'missing census',miss, file=sys.stderr)
print('sum afr',sum(r[3] for r in rows), file=sys.stderr)
json.dump({'rows':rows,'geo':geo},open(D+'districts.json','w'),ensure_ascii=False)
top=sorted(rows,key=lambda r:-r[3])[:12]
for r in top: print(r[:6], file=sys.stderr)
