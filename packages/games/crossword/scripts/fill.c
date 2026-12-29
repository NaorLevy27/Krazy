// Fast twin of src/fill.ts: full arrowword fills, one JSON line each.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include <stdint.h>
#define R 10
#define C 10
#define N 100
#define CL 1
#define MAXN 60000
static int nxt[MAXN][22],wid[MAXN],dep[MAXN],sz[MAXN],nn=1; static char used[20000]; static int nw;
static uint64_t S; static inline uint64_t rn(){S^=S<<13;S^=S>>7;S^=S<<17;return S*2685821657736338717ULL;} static inline float rf(){return (rn()>>40)/(float)(1<<24);}
static int depth(int n){int d=wid[n]?0:99;for(int i=0;i<22;i++)if(nxt[n][i]){sz[n]++;int e=depth(nxt[n][i])+1;if(e<d)d=e;}return dep[n]=d;}

typedef struct{signed char g[N];int a[N],d[N];int uw[64];int nu;float score;}St;
// g: 0 empty, 1 clue, 2+letter
static signed char g[N];static int aN[N],dN[N];static int ulist[96],nu;
static long steps,budget;static int rowEnd;static St snap;static int got,have;
typedef struct{int r,c,dir,k[3],ar[3],nk;}Run;static Run runs[128];static int nr;static int ck[N],clist[N],nc;static int asg[128],cnt[N];
static int useAdd(int w){if(used[w])return 0;used[w]=1;ulist[nu++]=w;return 1;}
static inline int isL(int i){return g[i]>=2;}
static inline int in(int r,int c){return r>=0&&c>=0&&r<R&&c<C;}
static inline int L(int r,int c){return in(r,c)&&g[r*C+c]>=2;}
static inline int K(int r,int c){return in(r,c)&&g[r*C+c]==CL;}
static inline int M(int r,int c){return in(r,c)&&g[r*C+c]!=CL;}
static int useful(int r,int c){
#define SA(a,b) (L(a,b)&&!L(a,(b)-1)&&L(a,(b)+1))
#define SD(a,b) (L(a,b)&&!L((a)-1,b)&&L((a)+1,b))
 return SA(r,c+1)||SD(r+1,c)||SA(r+1,c)||SA(r-1,c)||SD(r,c+1)||SD(r,c-1);}
static int could(int r,int c){
#define MA(a,b) (M(a,b)&&!L(a,(b)-1)&&M(a,(b)+1))
#define MD(a,b) (M(a,b)&&!L((a)-1,b)&&M((a)+1,b))
 return MA(r,c+1)||MD(r+1,c)||MA(r+1,c)||MA(r-1,c)||MD(r,c+1)||MD(r,c-1);}
static inline int at(int r,int c){return (r<R-1?r:R-1)*C+(c<C-1?c:C-1);}
static int collect(int before){nr=nc=0;for(int i=0;i<N;i++)if(g[i]==CL){ck[i]=nc;clist[nc++]=i;}
 static const int SP[2][3][3]={{{0,-1,0},{-1,0,1},{1,0,2}},{{-1,0,3},{0,-1,4},{0,1,5}}};
 for(int i=0;i<before;i++){if(!isL(i))continue;int r=i/C,c=i%C;for(int dir=0;dir<2;dir++){
  if(!dir){if(!((c==0||!isL(i-1))&&c<C-1&&isL(i+1)&&at(r+1,c)<before))continue;}
  else if(!((r==0||!isL(i-C))&&r<R-1&&isL(i+C)))continue;
  Run*q=&runs[nr++];q->r=r;q->c=c;q->dir=dir;q->nk=0;for(int s=0;s<3;s++){int a=r+SP[dir][s][0],b=c+SP[dir][s][1];if(K(a,b)){q->k[q->nk]=ck[a*C+b];q->ar[q->nk++]=SP[dir][s][2];}}
  if(!q->nk)return 0;}}return 1;}
static char must[N],vr[128],vk[N];
static int coverK(int k){if(vk[k])return 0;vk[k]=1;for(int r=0;r<nr;r++){int ok=0;for(int j=0;j<runs[r].nk;j++)if(runs[r].k[j]==k)ok=1;if(!ok)continue;int o=asg[r];
  if(o==k)continue;if(o<0){asg[r]=k;cnt[k]++;return 1;}if(cnt[o]>1||!must[o]){asg[r]=k;cnt[k]++;cnt[o]--;return 1;}
  if(!vk[o]){ // o must find another run
   vr[r]=1;/* temporarily move */asg[r]=k;cnt[o]--;cnt[k]++;if(coverK(o))return 1;asg[r]=o;cnt[o]++;cnt[k]--;}}return 0;}
static int coverR(int r){for(int j=0;j<runs[r].nk;j++){int k=runs[r].k[j];if(vk[k])continue;vk[k]=1;if(cnt[k]<2){asg[r]=k;cnt[k]++;return 1;}
  for(int q=0;q<nr;q++)if(asg[q]==k){asg[q]=-1;cnt[k]--;if(coverR(q)){asg[r]=k;cnt[k]++;return 1;}asg[q]=k;cnt[k]++;}}return 0;}
static int assign(){memset(cnt,0,sizeof(int)*nc);for(int i=0;i<nr;i++)asg[i]=-1;
 for(int k=0;k<nc;k++)if(must[k]&&!cnt[k]){memset(vk,0,nc);if(!coverK(k))return 0;}
 for(int r=0;r<nr;r++)if(asg[r]<0){memset(vk,0,nc);if(!coverR(r))return 0;}return 1;}
static int partial(int before){if(!collect(before))return 0;for(int k=0;k<nc;k++){int r=clist[k]/C,c=clist[k]%C;must[k]=at(r+2,c)<before&&at(r+1,c+1)<before&&at(r,c+2)<before;}return assign();}
static int finalOk(){for(int i=0;i<N;i++){int r=i/C,c=i%C;if(isL(i)&&!L(r,c-1)&&!L(r,c+1)&&!L(r-1,c)&&!L(r+1,c))return 0;if(g[i]==CL&&!useful(r,c))return 0;}
 if(!collect(N))return 0;memset(must,1,nc);return assign();}
static int rowDone(int i){int r=i/C;if(r>=2&&!partial(i))return 0;if(r>=3)for(int c=0;c<C;c++)if(K(r-3,c)&&!useful(r-3,c))return 0;return 1;}
static float cf;
static int solve(int i){
 if(++steps>budget)return 1;
 if(i==rowEnd){if(!(i==N?finalOk():rowDone(i)))return 0;memcpy(snap.g,g,N);memcpy(snap.a,aN,sizeof aN);memcpy(snap.d,dN,sizeof dN);memcpy(snap.uw,ulist,nu*4);snap.nu=nu;got=1;return 1;}
 int r=i/C,c=i%C;
 if(r>=R-2&&c>0&&!partial(i))return 0;
 if(r==R-1){int q[3][2]={{R-3,c-2},{R-2,c-2},{R-1,c-3}};for(int j=0;j<3;j++)if(K(q[j][0],q[j][1])&&!useful(q[j][0],q[j][1]))return 0;}
 int lL=c>0&&isL(i-1),uL=r>0&&isL(i-C);int aB=lL?aN[i-1]:0,dB=uL?dN[i-C]:0,aLen=0,dLen=0;
 for(int j=i-1;j>=r*C&&isL(j);j--)aLen++;for(int j=i-C;j>=0&&isL(j);j-=C)dLen++;
 int op[23],no=0;float w[23];
 for(int ch=0;ch<22;ch++){int an=nxt[aB][ch],dn=nxt[dB][ch];if(!an||!dn)continue;
  if(c==C-1&&aLen>=1&&!wid[an])continue;if(r==R-1&&dLen>=1&&!wid[dn])continue;
  if(!wid[an]&&dep[an]>C-1-c&&aLen>=1)continue;if(!wid[dn]&&dep[dn]>R-1-r&&dLen>=1)continue;
  float v=logf(1+sz[an])+logf(1+sz[dn])+rf()*1.5f;int j=no++;while(j>0&&w[j-1]<v){w[j]=w[j-1];op[j]=op[j-1];j--;}w[j]=v;op[j]=ch+2;}
 float p=r==0||c==0?0.7f:cf;if(rf()<p){memmove(op+1,op,no*sizeof(int));op[0]=CL;}else op[no]=CL;no++;
 for(int z=0;z<no;z++){int o=op[z],n0=nu,ok=1;
  if(o==CL){
   if(r>0&&c>0&&r<R-1){if(K(r-1,c)&&K(r,c-1)&&r>1&&c>1)ok=0;if(K(r,c-1)&&K(r,c-2))ok=0;if(K(r-1,c)&&K(r-2,c))ok=0;}
   int a=0,d=0;if(aLen>1){a=wid[aN[i-1]];if(!a||used[a])ok=0;}if(dLen>1){d=wid[dN[i-C]];if(!d||used[d])ok=0;}if(a&&a==d)ok=0;
   if(ok&&uL&&dLen==1&&!L(r-1,c-1)&&!L(r-1,c+1))ok=0;
   if(ok&&r==R-1&&c>0&&isL(i-1)&&!isL(i-1-C)&&!(c>1&&isL(i-2)))ok=0;
   if(ok){if(a)useAdd(a);if(d)useAdd(d);g[i]=CL;}
  }else{g[i]=o;aN[i]=nxt[aB][o-2];dN[i]=nxt[dB][o-2];
   if(r==R-1&&c==C-1&&!lL&&!uL)ok=0;
   if(aLen==1&&!(K(r,c-2)||K(r-1,c-1)||r+1<R))ok=0;
   if(dLen==1&&!(K(r-2,c)||K(r-1,c-1)||K(r-1,c+1)))ok=0;
   if(ok&&L(r-1,c)&&!L(r-1,c-1)&&L(r-1,c+1)&&!(K(r-1,c-1)||K(r-2,c)||K(r,c)))ok=0;
   if(c==C-1&&aLen>=1&&!useAdd(wid[aN[i]]))ok=0;
   if(ok&&r==R-1&&dLen>=1&&!useAdd(wid[dN[i]]))ok=0;}
  if(ok)for(int rr=r-2;rr<=r&&ok;rr++)for(int cc=c-2;cc<=c+2;cc++)if(K(rr,cc)&&!could(rr,cc)){ok=0;break;}
  int done=ok&&solve(i+1);
  while(nu>n0)used[ulist[--nu]]=0;
  g[i]=0;aN[i]=dN[i]=0;if(done||steps>budget)return 1;}
 return 0;}
static void load(St*s){for(int i=0;i<nu;i++)used[ulist[i]]=0;memcpy(g,s->g,N);memcpy(aN,s->a,sizeof aN);memcpy(dN,s->d,sizeof dN);nu=s->nu;memcpy(ulist,s->uw,nu*4);for(int i=0;i<nu;i++)used[ulist[i]]=1;}
static St beam[16],pool_[16*64];
int main(int ac,char**av){FILE*f=fopen(av[1],"r");double mins=atof(av[2]);S=strtoull(av[3],0,10)*0x9E3779B97F4A7C15ULL+1;char b[64];
 while(fscanf(f,"%63s",b)==1){int n=0;for(char*p=b;*p;p++){int c=*p-'a';if(!nxt[n][c])nxt[n][c]=nn++;n=nxt[n][c];}if(!wid[n])wid[n]=++nw;}depth(0);
 time_t end=time(0)+(long)(mins*60);long tries=0,ok=0;int W=6,PS=16;
 while(time(0)<end){tries++;cf=0.12f+rf()*0.1f;int nb=1;memset(&beam[0],0,sizeof(St));int win=0;
  for(int row=0;row<R&&nb&&!win;row++){int np=0;
   for(int b=0;b<nb&&!win;b++){int s0=np;int dv=row==R-1?PS*2:PS;for(int k=0;k<dv&&!win;k++){load(&beam[b]);got=0;steps=0;budget=1500*(row==R-1?3:1);rowEnd=(row+1)*C;solve(row*C);
     if(!got)continue;if(row==R-1){win=1;break;}
     int dup=0;for(int j=s0;j<np;j++)if(!memcmp(pool_[j].g+row*C,snap.g+row*C,C)){dup=1;break;}if(dup)continue;
     float v=0;int le=0;for(int c=0;c<C;c++){int i=row*C+c;if(snap.g[i]<2)v+=1;else{int n=snap.d[i];v+=(wid[n]?(row>=R-3?2:0.8f):0)+logf(1+sz[n])*0.45f;}}for(int i=0;i<(row+1)*C;i++)le+=snap.g[i]>=2;
     snap.score=v+le*0.12f+rf()*0.8f;pool_[np++]=snap;}}
   if(win)break;nb=0;while(nb<W){int bi=-1;for(int j=0;j<np;j++)if(pool_[j].score>-1e8&&(bi<0||pool_[j].score>pool_[bi].score))bi=j;if(bi<0)break;int dup=0;for(int j=0;j<nb;j++)if(!memcmp(beam[j].g+row*C,pool_[bi].g+row*C,C))dup=1;if(!dup)beam[nb++]=pool_[bi];pool_[bi].score=-1e9;}}
  if(!win)continue;ok++;
  memcpy(g,snap.g,N);if(!finalOk())continue;printf("[");static const char*A[6]={"w","sw","nw","s","ws","es"};
  for(int q=0;q<nr;q++){Run*u=&runs[q];int j=0;while(u->k[j]!=asg[q])j++;printf("%s[\"",q?",":"");for(int i=u->r*C+u->c,st=u->dir?C:1,e=u->dir?N:(u->r+1)*C;i<e&&g[i]>=2;i+=st)putchar('a'+g[i]-2);printf("\",%d,%d,%d,%d,%d,\"%s\"]",u->r,u->c,u->dir,clist[asg[q]]/C,clist[asg[q]]%C,A[u->ar[j]]);}
  printf("]\n");fflush(stdout);}
 fprintf(stderr,"%ld tries %ld grids\n",tries,ok);}
