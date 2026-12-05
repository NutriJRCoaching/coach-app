import json, re, sys
res=json.load(open('/home/claude/data/off/chile.json'))
def num(x):
    try: return float(x)
    except: return None
out={}; why={}
for r in res:
    code=str(r['code'] or '').strip()
    if not code or not code.isdigit(): why['code']=why.get('code',0)+1; continue
    nm=r['names'] or {}
    name=(nm.get('es') or nm.get('main') or next(iter(nm.values()),'') or '').strip()
    name=re.sub(r'\s+',' ',name)
    if not name or len(name)<2: why['name']=why.get('name',0)+1; continue
    name=name[0].upper()+name[1:]
    brand=(r['brands'] or '').split(',')[0].strip()
    n={k:num(v[0]) for k,v in (r['nut'] or {}).items()}
    k=n.get('energy-kcal'); 
    if k is None and n.get('energy') is not None: k=n['energy']/4.184
    C,F,P=n.get('carbohydrates'),n.get('fat'),n.get('proteins')
    if None in (k,C,F,P): why['faltan']=why.get('faltan',0)+1; continue
    if min(k,C,F,P)<0 or C+F+P>102 or k>950: why['raro']=why.get('raro',0)+1; continue
    fib=n.get('fiber') or 0
    c1=4*C+4*P+9*F; c2=4*max(C-fib,0)+4*P+9*F+2*fib
    ok=(k<15 and c1<25) or any(abs(c-k)<=0.15*max(k,1) for c in (c1,c2))
    if not ok: why['kcal']=why.get('kcal',0)+1; continue
    sq=num(r.get('sq'))
    if sq is not None and (sq<=0 or sq>1000): sq=None
    na=n.get('sodium')
    if na is None and n.get('salt') is not None: na=n['salt']/2.5
    mic=[n.get('fiber'),n.get('sugars'),n.get('saturated-fat'),None if na is None else na*1000]
    mic=[None if v is None or v<0 else round(v,1) for v in mic]
    row=[code,name,brand,round(k),round(C,1),round(F,1),round(P,1),round(sq) if sq else None]+mic
    prev=out.get(code)
    if prev is None or (r.get('comp') or 0)>prev[1]: out[code]=(row,r.get('comp') or 0)
rows=sorted((v[0] for v in out.values()), key=lambda x:(x[1].lower(),x[2].lower()))
print('total',len(res),'aceptados',len(rows),'motivos',why,'sin marca',sum(1 for x in rows if not x[2]), 'con sodio',sum(1 for x in rows if x[11] is not None))
json.dump(rows,open('/home/claude/data/off/rows.json','w'),ensure_ascii=False)
