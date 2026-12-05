import duckdb, sys
from rapidfuzz import process, fuzz
c=duckdb.connect('usda.db', read_only=True)
foods=c.execute("select fdc_id, data_type, description from f").fetchall()
nut=dict(c.execute("select fdc_id, count(*) from fn group by 1").fetchall())
by={}
for i,t,d in foods: by.setdefault(d.lower(),[]).append((i,t))
descs=list(by)
res=[];miss=0
for l in open('lista_usda.txt'):
    if l.startswith('#') or not l.strip(): continue
    n,d,g,m,gr=[x.strip() for x in l.split(';')]
    k=d.lower()
    if k in by:
        # prefer the one with more nutrients
        i,t=max(by[k], key=lambda x: nut.get(x[0],0)); res.append((n,i,t,d,g,m,gr))
    else:
        miss+=1; print('MISS',n,'|',d); 
        for cand,s,_ in process.extract(k, descs, scorer=fuzz.token_set_ratio, limit=4): print('    ',s,cand)
import json; json.dump(res, open('matched.json','w'), ensure_ascii=False)
print('ok',len(res),'miss',miss)
