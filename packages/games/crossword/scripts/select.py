# NAMES: most proper names in a grid (3). PAIRS: most near-synonym pairs (0).
# Picks the shelf from everything found: python3 select.py mixed|english <per level> <max two-letter share> files...
import json,sys,collections,re
mode,want,cap2=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]); L='אבגדהוזחטיכלמנסעפצקרשת'
B={a:(w,[c for c in l if not c[3]] or l) for a,w,l,_ in json.load(open('bank.json'))}
info=json.load(open('info.json'))[mode]
fin=str.maketrans('ךםןףץ','כמנפצ')
close=set()
for line in open('close.txt'):
    ws=line.translate(fin).split(); close|={(a,b) for a in ws for b in ws if a!=b}
SUF=('ה','ת','ימ','ות','י','ית','יה','יימ','נ')
def related(a,b):
    if (a,b) in close: return 9   # never both
    s,t=sorted((a,b),key=len)
    return int(len(s)>=3 and (t in [s+x for x in SUF] or s in t and len(s)>=4))
PLACE={'world','il','myth','bible'}
proper=lambda a: a in B and all(c[2] in PLACE for c in B[a][1])
G=[];seen=set();why=collections.Counter()
for f in sys.argv[4:]:
    for l in open(f):
        try: g=json.loads(l)
        except: continue
        g=[[''.join(L[ord(c)-97] for c in w[0])]+w[1:] for w in g]; ws=[w[0] for w in g]; k=','.join(sorted(ws))
        if k in seen: continue
        seen.add(k)
        if any(w not in info for w in ws) or mode=='mixed' and any(w not in B for w in ws): why['unknown']+=1; continue
        if sum(len(w)==2 for w in ws)/len(ws)>cap2: why['two']+=1; continue
        if sum(related(a,b) for i,a in enumerate(ws) for b in ws[i+1:])>int(__import__('os').environ.get('PAIRS','0')): why['pair']+=1; continue
        if mode=='mixed' and sum(map(proper,ws))>int(__import__('os').environ.get('NAMES','3')): why['names']+=1; continue
        G.append(g)
print(len(seen),'found',dict(why),len(G),'usable')
json.dump(G,open(f'{mode}-usable.json','w'),ensure_ascii=False)
