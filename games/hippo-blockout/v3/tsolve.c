// Toy Slide v3 solver (FREE rule). BFS over canonical states. Build: gcc -O3 -shared -fPIC -o libtsolve.so tsolve.c
// shapes: 0=1x1 1=2x1(wide) 2=1x2(tall) 3=3x1 4=1x3. colours 0..3 = R,B,Y,G; 4 = grey (never leaves).
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef unsigned long long u64;
static const int DW[5] = {1,2,1,3,1}, DH[5] = {1,1,2,1,3};
static const int DX[4] = {0,1,0,-1}, DY[4] = {-1,0,1,0}; // N E S W
#define GONE 255
typedef struct {
  int W,H,nb; int shape[8], col[8], grp[8]; u64 rocks; int door[4][8]; u64 smask[5][64];
  int dok[5][64];
} P;
static void setup(P*p,int W,int H,int nb,const int*shape,const int*col,int nr,const int*rx,const int*ry,int nd,const int*ds,const int*dst,const int*dl,const int*dc){
  memset(p,0,sizeof(P)); p->W=W;p->H=H;p->nb=nb;
  for(int i=0;i<nb;i++){p->shape[i]=shape[i];p->col[i]=col[i];}
  for(int i=0;i<nb;i++){p->grp[i]=i;for(int j=0;j<i;j++)if(shape[j]==shape[i]&&col[j]==col[i]){p->grp[i]=p->grp[j];break;}}
  for(int s=0;s<4;s++)for(int k=0;k<8;k++)p->door[s][k]=-1;
  for(int i=0;i<nd;i++)for(int k=0;k<dl[i];k++)p->door[ds[i]][dst[i]+k]=dc[i];
  for(int i=0;i<nr;i++)p->rocks|=1ULL<<(ry[i]*W+rx[i]);
  for(int s=0;s<5;s++)for(int y=0;y<H;y++)for(int x=0;x<W;x++){
    int pos=y*W+x; if(x+DW[s]>W||y+DH[s]>H){p->dok[s][pos]=0;continue;}
    u64 m=0; for(int dy=0;dy<DH[s];dy++)for(int dx=0;dx<DW[s];dx++)m|=1ULL<<((y+dy)*W+x+dx);
    p->smask[s][pos]=m;p->dok[s][pos]=1;}
}
typedef u64 K;
static inline int getp(K k,int i){return (int)((k>>(8*i))&255);}
static inline K setp(K k,int i,int v){return (k&~(255ULL<<(8*i)))|((K)v<<(8*i));}
static K canon(const P*p,K k){
  // sort within groups (ascending, GONE last). nb<=8, tiny.
  for(int i=1;i<p->nb;i++){ if(p->grp[i]==i)continue; }
  for(int i=0;i<p->nb;i++){
    for(int j=i+1;j<p->nb;j++) if(p->grp[i]==p->grp[j]){ int a=getp(k,i),b=getp(k,j); if(b<a){k=setp(k,i,b);k=setp(k,j,a);} }
  }
  return k;
}
static u64 occ_of(const P*p,K k,int skip){
  u64 o=p->rocks; for(int i=0;i<p->nb;i++){ if(i==skip)continue; int v=getp(k,i); if(v!=GONE)o|=p->smask[p->shape[i]][v]; } return o;
}
static int can_exit(const P*p,int i,int x,int y,int d){
  int s=p->shape[i],c=p->col[i]; if(c==4)return 0;
  int w=DW[s],h=DH[s];
  if(d==0){ for(int j=0;j<w;j++) if(p->door[0][x+j]!=c)return 0; }
  else if(d==2){ for(int j=0;j<w;j++) if(p->door[2][x+j]!=c)return 0; }
  else if(d==1){ for(int j=0;j<h;j++) if(p->door[1][y+j]!=c)return 0; }
  else { for(int j=0;j<h;j++) if(p->door[3][y+j]!=c)return 0; }
  return 1;
}
// iterate moves: callback style via arrays. returns count; fills out (block, dir, dist(0=exit), newkey)
typedef struct { unsigned char b,d,k; K nk; } Mv;
static int gen(const P*p,K k,Mv*out){
  int n=0;
  for(int i=0;i<p->nb;i++){
    int v=getp(k,i); if(v==GONE)continue; int s=p->shape[i];
    u64 occ=occ_of(p,k,i); int x0=v%p->W,y0=v/p->W;
    for(int d=0;d<4;d++){
      int x=x0,y=y0,kk=0;
      for(;;){
        int nx=x+DX[d],ny=y+DY[d];
        if(nx<0||ny<0||nx+DW[s]>p->W||ny+DH[s]>p->H){
          if(can_exit(p,i,x,y,d)){ out[n].b=i;out[n].d=d;out[n].k=0;out[n].nk=canon(p,setp(k,i,GONE));n++; }
          break;
        }
        if(p->smask[s][ny*p->W+nx]&occ)break;
        x=nx;y=ny;kk++; out[n].b=i;out[n].d=d;out[n].k=kk;out[n].nk=canon(p,setp(k,i,y*p->W+x));n++;
      }
    }
  }
  return n;
}
static int is_goal(const P*p,K k){for(int i=0;i<p->nb;i++)if(p->col[i]!=4&&getp(k,i)!=GONE)return 0;return 1;}
// hash set
typedef struct { K*keys; uint32_t*par; uint32_t*mv; unsigned char*dist; double*ways; uint32_t*tab; uint32_t mask; uint32_t n,cap; } HT;
static inline uint64_t hsh(K k){k^=k>>33;k*=0xff51afd7ed558ccdULL;k^=k>>33;k*=0xc4ceb9fe1a85ec53ULL;k^=k>>33;return k;}
static int hfind(HT*h,K k){uint32_t i=hsh(k)&h->mask;for(;;){uint32_t t=h->tab[i];if(!t)return -1;if(h->keys[t-1]==k)return t-1;i=(i+1)&h->mask;}}
static void hput(HT*h,K k,uint32_t idx){uint32_t i=hsh(k)&h->mask;while(h->tab[i])i=(i+1)&h->mask;h->tab[i]=idx+1;}

// out: res[0]=min moves (-1 unsolvable, -2 cap), res[1]=states, res[2]=start_moves, res[3]=exits_at_start(distinct blocks),
// res[4]=#non-goal states expanded, res[5]=sum of moves over them, res[6..13]=first_can per block(group-min, -1 none), res[14]=ways(int capped)
// sol: up to 255 entries of (fromx,fromy,dir,k) packed 4 ints each.
// startpos: nb entries (GONE allowed). If NULL use given initial in 'init'.
int tsolve(int W,int H,int nb,const int*shape,const int*col,const int*ix,const int*iy,
           int nr,const int*rx,const int*ry,int nd,const int*ds,const int*dst,const int*dl,const int*dc,
           long cap,int stop_when_unlocked,int*res,int*sol){
  P p; setup(&p,W,H,nb,shape,col,nr,rx,ry,nd,ds,dst,dl,dc);
  K start=0; for(int i=0;i<nb;i++) start=setp(start,i,ix[i]<0?GONE:iy[i]*W+ix[i]);
  start=canon(&p,start);
  HT h; h.cap=cap; uint32_t tsz=1; while(tsz<cap*2)tsz<<=1; h.mask=tsz-1;
  h.keys=malloc(sizeof(K)*cap);h.par=malloc(4*cap);h.mv=malloc(4*cap);h.dist=malloc(cap);h.ways=malloc(sizeof(double)*cap);h.tab=calloc(tsz,4);
  h.n=0; h.keys[0]=start;h.par[0]=0xffffffff;h.mv[0]=0;h.dist[0]=0;h.ways[0]=1;hput(&h,start,0);h.n=1;
  int fc[8];for(int i=0;i<8;i++)fc[i]=-1;
  res[0]=-1;res[1]=0;res[2]=0;res[3]=0;res[4]=0;res[5]=0;res[14]=0;
  long head=0; int goal=-1; Mv mv[256]; long nongoal=0,sumsucc=0; int gdist=-1;
  int ngroups_total=0; int gseen[8]={0};
  for(int i=0;i<nb;i++) if(p.col[i]!=4 && p.grp[i]==i) ngroups_total++;
  int unlocked=0;
  while(head<h.n){
    uint32_t si=head++; K s=h.keys[si]; int ds_=h.dist[si];
    if(gdist>=0 && ds_>=gdist) break;     // finished all states of depth<goal: have ways counts
    if(is_goal(&p,s)){ if(goal<0){goal=si;gdist=ds_;} continue; }
    int n=gen(&p,s,mv);
    nongoal++; sumsucc+=n;
    if(si==0){ res[2]=n; int seen=0; for(int j=0;j<n;j++) if(mv[j].k==0){seen|=1<<mv[j].b;} int c=0; for(int j=0;j<8;j++) if(seen>>j&1)c++; res[3]=c; }
    for(int j=0;j<n;j++){
      int g=p.grp[mv[j].b];
      if(mv[j].k==0 && fc[g]<0){ fc[g]=ds_; unlocked++; }
      K t=mv[j].nk; int ti=hfind(&h,t);
      if(ti<0){ if(h.n>=cap){res[0]=-2;res[1]=h.n;goto done;}
        ti=h.n++; h.keys[ti]=t;h.par[ti]=si;
        // record from-pos of the block, dir, k
        int fv=getp(s,mv[j].b); h.mv[ti]=(uint32_t)((fv%W)|((fv/W)<<4)|(mv[j].d<<8)|(mv[j].k<<12)|(mv[j].b<<16));
        h.dist[ti]=ds_+1;h.ways[ti]=h.ways[si];hput(&h,t,ti);
      } else if(h.dist[ti]==ds_+1) h.ways[ti]+=h.ways[si];
    }
    if(stop_when_unlocked && unlocked>=ngroups_total){ res[0]=0; res[1]=h.n; goto done; }
  }
  // goal ways: sum ways of all goal states at gdist? goal states at depth gdist; count the first found + others
  res[1]=h.n;
  if(goal>=0){
    res[0]=gdist; double w=0; for(uint32_t i=0;i<h.n;i++) if(h.dist[i]==gdist && is_goal(&p,h.keys[i])) w+=h.ways[i];
    res[14]=(int)(w>2e9?2e9:w);
    int cnt=0; uint32_t c=goal; int tmp[256]; while(h.par[c]!=0xffffffff){ tmp[cnt++]=h.mv[c]; c=h.par[c]; if(cnt>=255)break; }
    for(int i=0;i<cnt;i++){ int m=tmp[cnt-1-i]; sol[4*i]=m&15; sol[4*i+1]=(m>>4)&15; sol[4*i+2]=(m>>8)&15; sol[4*i+3]=(m>>12)&15; }
    sol[4*cnt]=-1;
  }
 done:
  res[4]=nongoal;res[5]=(int)(sumsucc>2e9?2e9:sumsucc);
  for(int i=0;i<nb;i++) res[6+i]=fc[p.grp[i]];
  free(h.keys);free(h.par);free(h.mv);free(h.dist);free(h.ways);free(h.tab);
  return res[0];
}
// random-walk dead-end sampler: walk from start (prefers exits with prob pe), at each of 'samples' points solve from there.
int tdead(int W,int H,int nb,const int*shape,const int*col,const int*ix,const int*iy,
          int nr,const int*rx,const int*ry,int nd,const int*ds,const int*dst,const int*dl,const int*dc,
          int samples,int steps,unsigned seed,long cap){
  P p; setup(&p,W,H,nb,shape,col,nr,rx,ry,nd,ds,dst,dl,dc);
  K cur=0; for(int i=0;i<nb;i++) cur=setp(cur,i,ix[i]<0?GONE:iy[i]*W+ix[i]); cur=canon(&p,cur);
  unsigned long long r=seed*2654435761ULL+1; Mv mv[256]; int bad=0;
  for(int sIdx=0;sIdx<samples;sIdx++){
    for(int t=0;t<steps;t++){
      if(is_goal(&p,cur))break; int n=gen(&p,cur,mv); if(!n)break;
      r=r*6364136223846793005ULL+1442695040888963407ULL; int pick=(int)((r>>33)%n);
      // bias to exits 30%
      r=r*6364136223846793005ULL+1442695040888963407ULL;
      if(((r>>33)%10)<3){ for(int j=0;j<n;j++) if(mv[j].k==0){pick=j;break;} }
      cur=mv[pick].nk;
    }
    // solve from cur
    int ixx[8],iyy[8]; for(int i=0;i<nb;i++){int v=getp(cur,i); if(v==GONE){ixx[i]=-1;iyy[i]=-1;}else{ixx[i]=v%W;iyy[i]=v/W;}}
    int res[16],sol[1100]; int m=tsolve(W,H,nb,shape,col,ixx,iyy,nr,rx,ry,nd,ds,dst,dl,dc,cap,0,res,sol);
    if(m==-1)bad++;
  }
  return bad;
}

// ---------------- A* with isolated-exit heuristic (admissible + consistent) ----------------
static void iso_table(const P*p,int i,unsigned char*tab){ // tab[pos]: min drags to exit toy i alone (rocks only); 250 = unreachable
  int s=p->shape[i],W=p->W,H=p->H; int n=W*H;
  for(int a=0;a<64;a++)tab[a]=250;
  int q[64],qh=0,qt=0;
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
    int pos=y*W+x; if(!p->dok[s][pos]||(p->smask[s][pos]&p->rocks))continue;
    if(p->col[i]==4)continue;
    int ok=0;
    for(int d=0;d<4&&!ok;d++){ int cx=x,cy=y;
      for(;;){ int nx=cx+DX[d],ny=cy+DY[d];
        if(nx<0||ny<0||nx+DW[s]>W||ny+DH[s]>H){ if(can_exit(p,i,cx,cy,d))ok=1; break; }
        if(p->smask[s][ny*W+nx]&p->rocks)break; cx=nx;cy=ny; } }
    if(ok){tab[pos]=1;q[qt++]=pos;}
  }
  (void)n;
  while(qh<qt){ int pos=q[qh++]; int x=pos%W,y=pos/W;
    for(int d=0;d<4;d++){ int cx=x,cy=y;
      for(;;){ int nx=cx+DX[d],ny=cy+DY[d];
        if(nx<0||ny<0||nx+DW[s]>W||ny+DH[s]>H)break;
        if(p->smask[s][ny*W+nx]&p->rocks)break; cx=nx;cy=ny; int np=cy*W+cx;
        if(tab[np]==250){tab[np]=tab[pos]+1;q[qt++]=np;} } } }
}
typedef struct { uint32_t*v; uint32_t n,cap; } Bk;
static void bpush(Bk*b,uint32_t x){ if(b->n==b->cap){b->cap=b->cap?b->cap*2:64;b->v=realloc(b->v,4*b->cap);} b->v[b->n++]=x; }
static int hval(const P*p,unsigned char tabs[8][64],K k){ int h=0; for(int i=0;i<p->nb;i++){ int v=getp(k,i); if(v==GONE||p->col[i]==4)continue; int t=tabs[p->grp[i]][v]; h+= t>=250?100:t; } return h; }
int tastar(int W,int H,int nb,const int*shape,const int*col,const int*ix,const int*iy,
           int nr,const int*rx,const int*ry,int nd,const int*ds,const int*dst,const int*dl,const int*dc,
           long cap,int*res,int*sol){
  P p; setup(&p,W,H,nb,shape,col,nr,rx,ry,nd,ds,dst,dl,dc);
  K start=0; for(int i=0;i<nb;i++) start=setp(start,i,ix[i]<0?GONE:iy[i]*W+ix[i]); start=canon(&p,start);
  unsigned char tabs[8][64]; for(int i=0;i<nb;i++) if(p.grp[i]==i) iso_table(&p,i,tabs[i]);
  HT h; h.cap=cap; uint32_t tsz=1; while(tsz<cap*2)tsz<<=1; h.mask=tsz-1;
  h.keys=malloc(sizeof(K)*cap);h.par=malloc(4*cap);h.mv=malloc(4*cap);h.dist=malloc(cap);h.ways=NULL;h.tab=calloc(tsz,4);
  h.keys[0]=start;h.par[0]=0xffffffff;h.mv[0]=0;h.dist[0]=0;hput(&h,start,0);h.n=1;
  Bk bk[256]; memset(bk,0,sizeof(bk));
  int h0=hval(&p,tabs,start); int fcur=h0>255?255:h0; bpush(&bk[fcur],0);
  for(int i=0;i<16;i++)res[i]=0; res[0]=-1;
  Mv mv[256]; long expanded=0; int goal=-1; long sumsucc=0;
  for(int f=0;f<256&&goal<0;f++){
    while(bk[f].n){
      uint32_t si=bk[f].v[--bk[f].n]; K s=h.keys[si]; int g=h.dist[si];
      int hh=hval(&p,tabs,s); if(g+hh!=f) continue;           // stale entry
      if(is_goal(&p,s)){goal=si;break;}
      expanded++; if(expanded>cap/4){res[0]=-2;goto adone;}
      int n=gen(&p,s,mv); sumsucc+=n; if(si==0){res[2]=n;int seen=0;for(int j=0;j<n;j++)if(mv[j].k==0)seen|=1<<mv[j].b;int c=0;for(int j=0;j<8;j++)if(seen>>j&1)c++;res[3]=c;}
      for(int j=0;j<n;j++){
        K t=mv[j].nk; int ng=g+1; int ti=hfind(&h,t);
        if(ti<0){ if(h.n>=cap){res[0]=-2;goto adone;} ti=h.n++; h.keys[ti]=t;hput(&h,t,ti);
          h.dist[ti]=250; }
        if(ng<h.dist[ti]){ h.dist[ti]=ng; h.par[ti]=si; int fv=getp(s,mv[j].b);
          h.mv[ti]=(uint32_t)((fv%W)|((fv/W)<<4)|(mv[j].d<<8)|(mv[j].k<<12)|(mv[j].b<<16));
          int nf=ng+hval(&p,tabs,t); if(nf>255)nf=255; if(nf<f)nf=f; bpush(&bk[nf],ti); }
      }
    }
  }
  if(goal>=0){ res[0]=h.dist[goal]; int cnt=0; uint32_t c=goal; int tmp[256];
    while(h.par[c]!=0xffffffff){ tmp[cnt++]=h.mv[c]; c=h.par[c]; if(cnt>=255)break; }
    for(int i=0;i<cnt;i++){ int m=tmp[cnt-1-i]; sol[4*i]=m&15; sol[4*i+1]=(m>>4)&15; sol[4*i+2]=(m>>8)&15; sol[4*i+3]=(m>>12)&15; }
    sol[4*cnt]=-1; }
 adone:
  res[1]=h.n; res[4]=(int)expanded; res[5]=(int)sumsucc; res[13]=h0;
  for(int i=0;i<256;i++)free(bk[i].v);
  free(h.keys);free(h.par);free(h.mv);free(h.dist);free(h.tab);
  return res[0];
}
