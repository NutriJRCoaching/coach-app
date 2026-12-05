import duckdb, json, subprocess
c=duckdb.connect('usda.db',read_only=True)
NUT={'kcal':[1008,2047,2048],'prot':[1003],'fat':[1004],'cho':[1005,1050],'fib':[1079],'sug':[2000,1063],'sat':[1258],'na':[1093],'k':[1092],'ca':[1087],'fe':[1089],'mg':[1090],'zn':[1095],'vc':[1162],'vd':[1114],'b12':[1178],'fol':[1190,1177],'va':[1106]}
vals={}
for i,n,a in c.execute("select fdc_id,nutrient_id,amount from fn").fetchall(): vals.setdefault(i,{})[n]=a
desc={r[0].lower():r for r in c.execute("select description, fdc_id from f").fetchall()}
def get(i,k):
    v=vals.get(i,{})
    for n in NUT[k]:
        if n in v and v[n] is not None: return v[n]
    return None
MK=["fib","sug","sat","na","k","ca","fe","mg","zn","vc","vd","b12","fol","va"]
def micro(i,d):
    def r(x): return None if x is None else round(x,2)
    return [r(get(i,k)) for k in MK]+[d]
GROUPS={"Cereales":("cho",30),"Verduras generales":("cho",5),"Verduras libre consumo":("cho",2.5),"Frutas":("cho",15),
 "Lácteos altos en grasa":("cho",9),"Lácteos medios en grasa":("cho",9),"Lácteos bajos en grasa":("cho",10),
 "Carnes magras":("prot",11),"Carnes grasas":("prot",11),"Huevo":("prot",6),"Legumbres":("cho",30),
 "Aceites y grasas":("fat",20),"Alimentos ricos en lípidos":("fat",15),"Azúcar":("cho",5)}
old=json.loads(subprocess.check_output(['node','-e',"Promise.all([import('/home/claude/coach-app/js/realfoods.js'),import('/home/claude/coach-app/js/micros.js')]).then(([r,m])=>console.log(JSON.stringify({r:r.REAL_FOODS,m:m.MICROS})))"]))
names={o[0].lower() for o in old['r']}
from patch import DROP,REN,GRP
rows=[];micros={};skip=[]
for n,i,t,d,g,m,gr in json.load(open('matched.json')):
    if n in DROP: continue
    if n in GRP: g=GRP[n] or '-'
    n=REN.get(n,n)
    if n.lower() in names: skip.append(n); continue
    k=get(i,'kcal');P=get(i,'prot') or 0;F=get(i,'fat') or 0;C=get(i,'cho') or 0;fb=get(i,'fib') or 0
    cd=max(0,C-fb)
    if k is None: k=4*P+4*cd+9*F+2*fb
    if g=='C': g='Carnes magras' if F*11/max(P,0.1)<=3.5 else 'Carnes grasas'
    elif g=='V': g='Verduras libre consumo' if k<=20 else 'Verduras generales'
    elif g=='L':
        ratio=F/cd if cd else 9; g='Lácteos bajos en grasa' if ratio<=0.12 else 'Lácteos medios en grasa' if ratio<=0.5 else 'Lácteos altos en grasa'
    elif g=='-': g=''
    por=None
    if g in GROUPS:
        mm,v={'cho':cd,'prot':P,'fat':F}[GROUPS[g][0]],GROUPS[g][1]
        por=round(v/mm*100) if mm>0 else None
        if por and por>1000: por=None
    rows.append([n,g,round(k),round(cd,1),round(F,1),round(P,1),por,m,float(gr) if '.' in gr else int(gr),'u'])
    micros[n]=micro(i,d); names.add(n.lower())
# micros for existing foods
oldmap={o[0]:o for o in old['r']}
cmp=[]
for l in open('micro_map.txt'):
    n,d=l.strip().split(';'); fid=desc[d.lower()][1]
    if n in old['m'] or n not in oldmap: print('skip map',n); continue
    o=oldmap[n]; k2=get(fid,'kcal') or 0; P2=get(fid,'prot') or 0; F2=get(fid,'fat') or 0
    if abs(k2-o[2])>0.25*max(o[2],20) or abs(P2-o[5])>5 or abs(F2-o[4])>6: print('rechazo',n); continue
    micros[n]=micro(fid,d)
    cmp.append((n,o[2:6],[round(get(fid,'kcal') or 0),round((get(fid,'cho') or 0)-(get(fid,'fib') or 0),1),round(get(fid,'fat') or 0,1),round(get(fid,'prot') or 0,1)]))
json.dump({'rows':rows,'micros':micros},open('usda_out.json','w'),ensure_ascii=False)
print('nuevos',len(rows),'dup',skip); print('micros',len(micros))
from collections import Counter; print(Counter(r[1] for r in rows))
for x in cmp: print(x)
