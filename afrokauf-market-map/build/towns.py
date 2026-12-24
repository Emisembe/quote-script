import re, json, csv, collections, sys
D='/tmp/claude-0/s/511035971535/scratchpad/mapdata/'
txt=open(D+'pkg_german-zip-codes/package/data/data.js',encoding='utf8').read()
ent=re.findall(r"\{ 'ort': '((?:[^'\\]|\\.)*)', 'zusatz': '((?:[^'\\]|\\.)*)', 'plz': (\d+), 'vorwahl': [^,]*, 'bundesland': '([^']*)' \}",txt)
print('entries',len(ent),file=sys.stderr)
ll={}
for r in csv.reader(open(D+'dl/plz.csv')):
    if r[0] and r[0][0].isdigit(): ll[r[0].zfill(5)]=(float(r[2]),float(r[1]))
print('plz coords',len(ll),file=sys.stderr)
towns=collections.defaultdict(lambda:{'p':[],'st':collections.Counter()})
plz={}
for ort,zus,p,bl in ent:
    ort=ort.replace("\\'","'"); p=str(p).zfill(5)
    if p in ll:
        plz[p]=(ll[p],bl)
        towns[ort]['p'].append(ll[p]); towns[ort]['st'][bl]+=1
print('plz with coords',len(plz),'towns',len(towns),file=sys.stderr)
nocoord=sorted({str(p).zfill(5) for _,_,p,_ in ent}-set(ll)); print('plz w/o coords',len(nocoord),nocoord[:10],file=sys.stderr)
out={}
for n,t in towns.items():
    xs=sorted(x for x,_ in t['p']); ys=sorted(y for _,y in t['p'])
    out[n]=(round(xs[len(xs)//2],3),round(ys[len(ys)//2],3),t['st'].most_common(1)[0][0])
json.dump({'towns':out,'plz':{k:[round(v[0][0],3),round(v[0][1],3),v[1]] for k,v in plz.items()}},open(D+'gaz.json','w'),ensure_ascii=False)
for k in ['Lich','Gießen','Frankfurt am Main','Halle (Saale)','Freiburg im Breisgau','Teisnach','Wächtersbach','Mülheim an der Ruhr','Offenbach am Main']: print(k,out.get(k),file=sys.stderr)
print(sorted(collections.Counter(v[2] for v in out.values()).items()),file=sys.stderr)
