# picks a varied shelf from everything found: python3 select.py mode want files...
import json,sys,collections,re
mode,want=sys.argv[1],int(sys.argv[2]);L='אבגדהוזחטיכלמנסעפצקרשת'
info=json.load(open('info.json'))[mode]
G=[];seen=set()
for f in sys.argv[3:]:
    for l in open(f):
        try: g=json.loads(l)
        except: continue
        g=[[''.join(L[ord(c)-97] for c in w[0])]+w[1:] for w in g]; k=','.join(sorted(w[0] for w in g))
        if k in seen: continue
        seen.add(k); G.append(g)
def cost(g):
    n=len(g); two=sum(len(w[0])==2 for w in g)/n
    sq=collections.Counter((w[4],w[5]) for w in g)
    # a clue that shares its square must have a short wording
    tight=sum(1 for w in g if sq[(w[4],w[5])]>1 and min(c for _,c in info[w[0]])>14)
    shared=sum(v>1 for v in sq.values())
    # the same root twice: one answer inside another
    ws=[w[0] for w in g]; inside=sum(1 for a in ws for b in ws if a!=b and len(a)>=3 and a in b)
    return two*30+shared*0.35+tight*2.5+inside*1.5-sum(len(w[0]) for w in g)/n*2
C=[cost(g) for g in G]; use=collections.Counter(); left=set(range(len(G))); out=[]
while left and len(out)<want:
    b=min(left,key=lambda i:C[i]+sum(use[w[0]]*(60/ (want)) *(0.5 if len(w[0])==2 else 1.4) for w in G[i])/len(G[i])*4)
    left.discard(b); out.append(G[b])
    for w in G[b]: use[w[0]]+=1
W=[w for g in out for w in g]; print(len(G),'found',len(out),'kept; words/grid',round(len(W)/len(out),1),'2-letter',round(sum(len(w[0])==2 for w in W)/len(W),2),'avg len',round(sum(len(w[0]) for w in W)/len(W),2),'distinct',len(use),'most used',use.most_common(8))
json.dump({'rows':10,'cols':10,'grids':out},open(f'{mode}-10x10.json','w'),ensure_ascii=False,separators=(',',':'))
