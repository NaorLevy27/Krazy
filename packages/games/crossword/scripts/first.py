import json,collections,subprocess,os
subprocess.run('NAMES=3 python3 select.py mixed 30 .28 all.txt',shell=True)
G=json.load(open('mixed-usable.json')); fin=str.maketrans('ךםןףץ','כמנפצ')
B={a:([c for c in l if not c[3]] or l) for a,w,l,_ in json.load(open('bank.json'))}
FIX=set(open("done.txt").read().split()) if os.path.exists("done.txt") else set()
out=set(w for l in open('names.txt') if not l.startswith('#') for w in l.translate(fin).split())
G=[g for g in G if not any(w[0] in out for w in g)]
use=collections.Counter(); pick=[]; free=list(range(len(G)))
few=lambda w: len(B[w])<3
new=set()
def cost(i):
    g=G[i]; ws=[w[0] for w in g]
    return sum((use[w]**1.6)*(0.4 if len(w)==2 else 1) for w in ws)/len(ws)*3+sum(len(w)==2 for w in ws)/len(ws)*9+sum(min(c[1] for c in B[w])-1 for w in ws)/len(ws)*4+sum(few(w) and w not in new for w in ws)*.02
while len(pick)<30 and free:
    i=min(free,key=cost); free.remove(i); pick.append(G[i])
    for w in G[i]: use[w[0]]+=1; new.add(w[0])
json.dump(pick,open('level1.json','w'),ensure_ascii=False)
W=[w[0] for g in pick for w in g]
print(len(G),'usable',len(pick),'words',len(W)/len(pick),'distinct',len(use),'two',sum(len(w)==2 for w in W)/len(W),use.most_common(10))
old=json.load(open('old.json'))['grids']; keep=[g for i,g in enumerate(old) ]
need={w for w in use if few(w)}|{w[0] for g in keep for w in g if w[0] in B and few(w[0])}
print(len(need)); json.dump(sorted(need),open('need.json','w'),ensure_ascii=False)
