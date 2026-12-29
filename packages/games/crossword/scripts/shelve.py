# Deals the usable grids to the five levels: python3 shelve.py mixed|english <per level>. A level gets the grids whose answers can be clued at it, and no answer is used too often.
import json,sys,collections
mode,per=sys.argv[1],int(sys.argv[2])
G=json.load(open(f'{mode}-usable.json')); B={a:[c[1] for c in ([x for x in l if not x[3]] or l)] for a,w,l,_ in json.load(open('bank.json'))}
MIX={1:{1:.7,2:.3,3:0,4:0,5:0},2:{1:.35,2:.45,3:.2,4:0,5:0},3:{1:.2,2:.35,3:.35,4:.1,5:0},4:{1:.05,2:.2,3:.4,4:.28,5:.07},5:{1:0,2:.1,3:.35,4:.4,5:.15}}
def miss(g,d):
    # how far the answers are from being clued at this level's mix (greedy, hardest first)
    n=len(g); left={t:MIX[d][t]*n for t in MIX[d]}; cost=0
    for ts in sorted(([*set(B[w[0]])] for w in g),key=len):
        t=min(ts,key=lambda t:(-(left[t]>0.5),abs(t-sum(k*v for k,v in MIX[d].items())))); 
        if left[t]<=0: cost+=1
        left[t]-=1
    return cost/n
use=collections.Counter(); near={d:collections.Counter() for d in range(1,6)}; shelves={d:[] for d in range(1,6)}; free=set(range(len(G)))
M={(i,d):miss(G[i],d) if mode=='mixed' else 0 for i in free for d in range(1,6)}
def cost(i,d):
    g=G[i]; return M[i,d]*6*(2 if d in(1,5) else 1)+sum((use[w[0]]**1.5)*(0.35 if len(w[0])==2 else 1) for w in g)/len(g)*.5+sum(near[d][w[0]]**1.5 for w in g)/len(g)*2+sum(len(w[0])==2 for w in g)/len(g)*8
while any(len(s)<per for s in shelves.values()) and free:
    for d in (5,1,4,2,3):
        if len(shelves[d])>=per or not free: continue
        i=min(free,key=lambda i:cost(i,d)); free.discard(i); shelves[d].append(G[i])
        for w in G[i]: use[w[0]]+=1; near[d][w[0]]+=1
out=[g for r in zip(*shelves.values()) for g in r]   # level 1's, 2's ... in turn, as the game deals them
W=[w for g in out for w in g]
print(len(out),'grids, words',round(len(W)/len(out),1),'two-letter',round(sum(len(w[0])==2 for w in W)/len(W),3),'distinct',len(use),'top',use.most_common(12),'miss',{d:round(sum(miss(g,d) for g in s)/len(s),3) for d,s in shelves.items()} if mode=='mixed' else '')
json.dump({'rows':10,'cols':10,'grids':out},open(f'{mode}-10x10.json','w'),ensure_ascii=False,separators=(',',':'))
