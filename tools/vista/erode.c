// The slow work of rain on mountains, in C because it runs many million steps. Built and called by terrain.py
//   gcc -O3 -march=native -ffast-math -shared -fPIC erode.c -o erode.so -lm
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef struct { float h; int i; } HN;
static void up(HN*q,int*n,HN e){int k=(*n)++;while(k){int p=(k-1)>>1;if(q[p].h<=e.h)break;q[k]=q[p];k=p;}q[k]=e;}
static HN down(HN*q,int*n){HN r=q[0],e=q[--(*n)];int k=0;for(;;){int c=2*k+1;if(c>=*n)break;if(c+1<*n&&q[c+1].h<q[c].h)c++;if(q[c].h>=e.h)break;q[k]=q[c];k=c;}q[k]=e;return r;}
static const int DX[8]={1,1,0,-1,-1,-1,0,1},DY[8]={0,1,1,1,0,-1,-1,-1};
/* Where water leaves every cell. Hollows fill up and spill over their lowest lip (priority flood), so all water reaches a fixed cell.
   ord gets the cells from the mouth upward, rec the cell each one drains into. */
static inline float gauss(uint32_t*s){*s=*s*1664525u+1013904223u;return (*s>>8)*(1.f/16777216.f);}
static void route(const float*h,const uint8_t*fix,int N,int*rec,int*ord,uint8_t*seen,HN*q,float*w,uint32_t*rs){
  int n=0,o=0,NN=N*N;memset(seen,0,NN);
  for(int i=0;i<NN;i++)if(fix[i]){seen[i]=1;rec[i]=i;w[i]=h[i];HN e={h[i],i};up(q,&n,e);}
  while(n){HN c=down(q,&n);int i=c.i,x=i%N,y=i/N;ord[o++]=i;
    for(int k=0;k<8;k++){int a=x+DX[k],b=y+DY[k];if(a<0||b<0||a>=N||b>=N)continue;int j=b*N+a;if(seen[j])continue;seen[j]=1;rec[j]=i;float v=h[j];if(v<=c.h)v=c.h+1e-4f;w[j]=v;HN e={v,j};up(q,&n,e);}}
  // among the lower neighbours the steepest usually wins. The dice keep slopes from lining up with the grid
  for(int i=0;i<NN;i++){if(fix[i])continue;int x=i%N,y=i/N;float best=0;for(int k=0;k<8;k++){int a=x+DX[k],b=y+DY[k];if(a<0||b<0||a>=N||b>=N)continue;int j=b*N+a;float s=(w[i]-w[j])*((k&1)?.70710678f:1.f);if(s>0&&rs)s*=.25f+gauss(rs);if(s>best){best=s;rec[i]=j;}}}
}
/* Mountains rise (U metres a step), rivers cut (stream power law, solved backwards in time, Braun and Willett 2013), slopes steeper than crit slide.
   k: how soft the rock is. After it, area holds how many cells drain through each cell. */
void uplift(float*h,const float*U,const float*k,const float*crit,const uint8_t*fix,const float*creep,float*area,int N,float dx,int steps,float dt,float m,uint32_t seed){
  int NN=N*N;int*rec=malloc(NN*4),*ord=malloc(NN*4);uint8_t*seen=malloc(NN);HN*q=malloc(NN*sizeof(HN));float*w=malloc(NN*4);
  for(int s=0;s<steps;s++){
    route(h,fix,N,rec,ord,seen,q,w,&seed);
    for(int i=0;i<NN;i++)area[i]=1;
    for(int a=NN-1;a>=0;a--){int i=ord[a];if(rec[i]!=i)area[rec[i]]+=area[i];}
    for(int a=0;a<NN;a++){int i=ord[a],r=rec[i];if(r==i)continue;int d=abs(i%N-r%N)+abs(i/N-r/N);float l=dx*(d>1?1.41421356f:1.f);
      float F=k[i]*dt*powf(area[i]*dx*dx,m)/l,v=h[i]+dt*U[i];if(v>h[r])v=(v+F*h[r])/(1+F);
      float t=h[r]+crit[i]*l;h[i]=v>t?t:v;}
    for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){int i=y*N+x;w[i]=(h[i-1]+h[i+1]+h[i-N]+h[i+N])*.2f+(h[i-N-1]+h[i-N+1]+h[i+N-1]+h[i+N+1])*.05f-h[i];}
    for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){int i=y*N+x;if(!fix[i])h[i]+=w[i]*creep[i];} // soil creeps, crests of soft hills get round
  }
  free(rec);free(ord);free(seen);free(q);free(w);
}
/* Single drops of rain that run down, pick up soil where it is steep and drop it where it is flat (after Beyer 2015).
   cut and lay collect how much each cell lost and gained. */
void drops(float*h,float*cut,float*lay,const float*hard,int N,int count,int life,float inertia,float capac,float ero,float depo,float evap,float minslope,uint32_t seed,int rad){
  uint32_t s=seed;int bn=0,*bx=malloc((2*rad+1)*(2*rad+1)*4),*by=malloc((2*rad+1)*(2*rad+1)*4);float*bw=malloc((2*rad+1)*(2*rad+1)*4),bs=0;
  for(int y=-rad;y<=rad;y++)for(int x=-rad;x<=rad;x++){float d=sqrtf(x*x+y*y);if(d<rad){bx[bn]=x;by[bn]=y;bw[bn]=1-d/rad;bs+=bw[bn++];}}for(int i=0;i<bn;i++)bw[i]/=bs;
  for(int c=0;c<count;c++){
    float x=gauss(&s)*(N-3)+1,y=gauss(&s)*(N-3)+1,dx=0,dy=0,v=1,wat=1,sed=0;
    for(int l=0;l<life;l++){
      int ix=x,iy=y;float u=x-ix,t=y-iy;float*p=h+iy*N+ix,a=p[0],b=p[1],d=p[N],e=p[N+1];
      float gx=(b-a)*(1-t)+(e-d)*t,gy=(d-a)*(1-u)+(e-b)*u,H=a*(1-u)*(1-t)+b*u*(1-t)+d*(1-u)*t+e*u*t;
      dx=dx*inertia-gx*(1-inertia);dy=dy*inertia-gy*(1-inertia);float q=sqrtf(dx*dx+dy*dy);if(q<1e-6f)break;dx/=q;dy/=q;
      float nx=x+dx,ny=y+dy;if(nx<rad+1||ny<rad+1||nx>N-rad-3||ny>N-rad-3)break;
      int jx=nx,jy=ny;float u2=nx-jx,t2=ny-jy;float*g=h+jy*N+jx;float H2=g[0]*(1-u2)*(1-t2)+g[1]*u2*(1-t2)+g[N]*(1-u2)*t2+g[N+1]*u2*t2,D=H2-H;
      float C=fmaxf(-D,minslope)*v*wat*capac;
      if(sed>C||D>0){float o=D>0?fminf(D,sed):(sed-C)*depo;sed-=o;float w0=(1-u)*(1-t),w1=u*(1-t),w2=(1-u)*t,w3=u*t;p[0]+=o*w0;p[1]+=o*w1;p[N]+=o*w2;p[N+1]+=o*w3;float*z=lay+iy*N+ix;z[0]+=o*w0;z[1]+=o*w1;z[N]+=o*w2;z[N+1]+=o*w3;}
      else{float o=fminf((C-sed)*ero,-D);if(o>0){for(int i=0;i<bn;i++){int j=(iy+by[i])*N+ix+bx[i];float r=o*bw[i]*(1-hard[j]);h[j]-=r;cut[j]+=r;sed+=r;}}}
      v=sqrtf(fmaxf(v*v-D*.6f,.01f));if(v>6)v=6;wat*=1-evap;x=nx;y=ny;
    }}
  free(bx);free(by);free(bw);
}
// loose stones slide until no slope is steeper than tan: only material above the limit moves, half of it each round
void slide(float*h,const float*tn,float*lay,int N,float dx,int rounds,float rate){
  float*d=malloc(N*N*4);for(int r=0;r<rounds;r++){memset(d,0,N*N*4);
    for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){int i=y*N+x;float ex[8],sum=0,mx=0;for(int k=0;k<8;k++){int j=i+DY[k]*N+DX[k];float l=dx*((k&1)?1.41421356f:1.f),e=h[i]-h[j]-tn[i]*l;ex[k]=e>0?e:0;sum+=ex[k];if(ex[k]>mx)mx=ex[k];}
      if(sum<=0)continue;float mv=mx*.5f*rate;d[i]-=mv;for(int k=0;k<8;k++)if(ex[k]>0)d[i+DY[k]*N+DX[k]]+=mv*ex[k]/sum;}
    for(int i=0;i<N*N;i++){h[i]+=d[i];if(d[i]>0)lay[i]+=d[i];}}
  free(d);
}
void flow(const float*h,const uint8_t*fix,float*area,int N){int NN=N*N;int*rec=malloc(NN*4),*ord=malloc(NN*4);uint8_t*seen=malloc(NN);HN*q=malloc(NN*sizeof(HN));float*w=malloc(NN*4);
  route(h,fix,N,rec,ord,seen,q,w,0);for(int i=0;i<NN;i++)area[i]=1;for(int a=NN-1;a>=0;a--){int i=ord[a];if(rec[i]!=i)area[rec[i]]+=area[i];}free(rec);free(ord);free(seen);free(q);free(w);}
