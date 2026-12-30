// The fast parts of the surface maker: draws triangles from straight above onto a sheet that joins up at its edges, repeating noise, cells, and the shade in hollows.
// cc -O3 -march=native -ffast-math -fopenmp -shared -fPIC bake.c -o bake.so -lm
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
typedef float f; typedef int32_t i;
static inline i md(i a, i n){ a %= n; return a < 0 ? a + n : a; }
static inline uint32_t hs(uint32_t a, uint32_t b, uint32_t c){ uint32_t h = a * 0x9E3779B1u ^ b * 0x85EBCA77u ^ c * 0xC2B2AE3Du; h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15; return h; }
static inline f h1(uint32_t h){ return (h & 0xffffff) / 16777216.f; }
// highest triangle wins. p: x, y in dots, z in metres (nt*9), t: u, v (nt*6)
void raster(i N, i nt, const f *p, const f *t, const i *id, f *Z, f *U, f *V, i *D){
  for (i k = 0; k < nt; k++, p += 9, t += 6){
    f x0 = p[0], y0 = p[1], x1 = p[3], y1 = p[4], x2 = p[6], y2 = p[7], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (fabsf(ar) < 1e-7f) continue; f ia = 1.f / ar;
    i ax = ceilf(fminf(x0, fminf(x1, x2)) - .5f), bx = floorf(fmaxf(x0, fmaxf(x1, x2)) - .5f), ay = ceilf(fminf(y0, fminf(y1, y2)) - .5f), by = floorf(fmaxf(y0, fmaxf(y1, y2)) - .5f);
    for (i y = ay; y <= by; y++){ f Y = y + .5f; i r = md(y, N) * N; for (i x = ax; x <= bx; x++){ f X = x + .5f, b = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) * ia, c = ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) * ia, a = 1.f - b - c; if (a < -1e-5f || b < -1e-5f || c < -1e-5f) continue;
      f z = a * p[2] + b * p[5] + c * p[8]; i o = r + md(x, N); if (z > Z[o]){ Z[o] = z; U[o] = a * t[0] + b * t[2] + c * t[4]; V[o] = a * t[1] + b * t[3] + c * t[5]; D[o] = id[k]; } } } } }
static inline f gr(i x, i y, i px, i py, uint32_t s, f dx, f dy){ uint32_t h = hs(md(x, px), md(y, py), s); f a = h1(h) * 6.2831853f; return cosf(a) * dx + sinf(a) * dy; }
static f pn(f x, f y, i px, i py, uint32_t s){ f fx = floorf(x), fy = floorf(y); i a = fx, b = fy; f u = x - fx, v = y - fy, U = u * u * u * (u * (u * 6 - 15) + 10), V = v * v * v * (v * (v * 6 - 15) + 10); f p = gr(a, b, px, py, s, u, v), q = gr(a + 1, b, px, py, s, u - 1, v), r = gr(a, b + 1, px, py, s, u, v - 1), w = gr(a + 1, b + 1, px, py, s, u - 1, v - 1); return ((p + (q - p) * U) + ((r + (w - r) * U) - (p + (q - p) * U)) * V) * 1.5f; }
// mode 0 plain, 1 ridges, 2 billows. x, y in turns of the sheet times px, py
void fbm(i n, const f *x, const f *y, i px, i py, i oct, f gain, i seed, i mode, f *o){
  #pragma omp parallel for num_threads(3) schedule(static, 8192)
  for (i k = 0; k < n; k++){ f s = 0, a = 1, t = 0, X = x[k], Y = y[k]; i p = px, q = py; for (i j = 0; j < oct; j++){ f v = pn(X, Y, p, q, seed + j * 101); if (mode == 1){ v = 1 - fabsf(v) * 2; } else if (mode == 2) v = fabsf(v) * 2 - .5f; s += v * a; t += a; a *= gain; X *= 2; Y *= 2; p *= 2; q *= 2; } o[k] = s / t; } }
// cells: distance to the nearest and second point, to the border, which cell, and where its middle is
void cells(i n, const f *x, const f *y, i px, i py, f jit, i seed, f *F1, f *F2, f *E, i *D, f *MX, f *MY){
  #pragma omp parallel for num_threads(3) schedule(static, 8192)
  for (i k = 0; k < n; k++){ f X = x[k], Y = y[k]; i a = floorf(X), b = floorf(Y); f d1 = 1e9, d2 = 1e9, cx = 0, cy = 0; i id = 0, ci = 0, cj = 0;
    for (i j = -2; j <= 2; j++) for (i l = -2; l <= 2; l++){ uint32_t h = hs(md(a + l, px), md(b + j, py), seed), g = hs(h, 7, seed); f qx = a + l + .5f + (h1(h) - .5f) * jit - X, qy = b + j + .5f + (h1(g) - .5f) * jit - Y, d = qx * qx + qy * qy; if (d < d1){ d2 = d1; d1 = d; cx = qx; cy = qy; id = h & 0xffffff; ci = l; cj = j; } else if (d < d2) d2 = d; }
    f e = 1e9; for (i j = -2; j <= 2; j++) for (i l = -2; l <= 2; l++){ i A = ci + l, B = cj + j; if (!l && !j) continue; uint32_t h = hs(md(a + A, px), md(b + B, py), seed), g = hs(h, 7, seed); f qx = a + A + .5f + (h1(h) - .5f) * jit - X, qy = b + B + .5f + (h1(g) - .5f) * jit - Y, rx = qx - cx, ry = qy - cy, L = sqrtf(rx * rx + ry * ry); if (L < 1e-5f) continue; f d = ((cx + qx) * rx + (cy + qy) * ry) * .5f / L; if (d < e) e = d; }
    F1[k] = sqrtf(d1); F2[k] = sqrtf(d2); E[k] = e; D[k] = id; MX[k] = cx; MY[k] = cy; } }
// how much sky each dot sees. H in dots. R reach in dots
void sky(i N, const f *H, i R, f *o){
  #pragma omp parallel for num_threads(3)
  for (i y = 0; y < N; y++) for (i x = 0; x < N; x++){ f h = H[y * N + x], s = 0; for (i d = 0; d < 12; d++){ f a = (d + ((x * 7 + y * 13) % 5) * .2f) * .5235988f, c = cosf(a), n = sinf(a), m = 0; f r = 1.2f; while (r < R){ i X = md((i)roundf(x + c * r), N), Y = md((i)roundf(y + n * r), N); f q = (H[Y * N + X] - h) / r; if (q > m) m = q; r *= 1.45f; } s += 1 - m / sqrtf(1 + m * m); } o[y * N + x] = s / 12; } }
// water and frost: loose stuff slides down wherever it is steeper than k (in dots per dot)
void slump(i N, f *H, f *T, i it, f k){ for (i q = 0; q < it; q++){
  #pragma omp parallel for num_threads(3)
  for (i y = 0; y < N; y++) for (i x = 0; x < N; x++){ f h = H[y * N + x], s = 0; static const i dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1}; for (i d = 0; d < 4; d++){ f g = H[md(y + dy[d], N) * N + md(x + dx[d], N)] - h; if (g > k) s += (g - k) * .2f; else if (g < -k) s += (g + k) * .2f; } T[y * N + x] = h + s; }
  for (i j = 0; j < N * N; j++) H[j] = T[j]; } }
