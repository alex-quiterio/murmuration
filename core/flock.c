// The inner loop of the flock, in C, compiled to WebAssembly with SIMD.
// Build: clang --target=wasm32 -O3 -msimd128 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export-dynamic flock.c -o flock.wasm
//
// Every ~50 ms (a starling's reaction time) each bird
//   1. finds its seven nearest neighbours, by rank and not by distance   (Ballerini et al. 2008)
//   2. feels the social pull: keep apart, stay close, match heading      (Hildenbrandt, Carere & Hemelrijk 2010)
//   3. takes up a neighbour's change of mind, one reaction time later    (Attanasi et al. 2014)
//   4. passes alarm on as a quick roll                                   (Procaccini et al. 2011)
// Every 1/60 s it flies: it can only turn by rolling first and then spending lift.
#include <wasm_simd128.h>
#define EX __attribute__((visibility("default")))
#define N 10000
#define K 7
#define HB 15
#define HS (1 << HB)
#define G 9.81f
#define DX 48
#define DY 20
#define DN (DX * DY * DX)
#define PIf 3.14159265f
typedef unsigned u32;
EX float p[N * 3], v[N * 3], u[N * 3], soc[N * 3], steer[N * 3], idea[N * 3], ic[N], it[N], ia[N], al[N], zig[N], rest[N], edge[N], d1[N], phase[N], flap[N], fold[N], gl[N], quirk[N], depth[N];
EX int nb[N * K], id[N], nn[N], reached[64]; EX float lastT[64];
EX unsigned char dead[N], zs[N];
EX float den[DN], den2[DN];
static float tmp[DN];
static int head[HS + 1], fillp[HS], cell[N], order[N]; static float sx[N + 4], sy[N + 4], sz[N + 4];
static float cxs[4096], cys[4096], czs[4096]; static int cid[4096];
// settings shared with JavaScript
enum { T_, SPACING, V0, HOMEX, HOMEY, HOMEZ, RANGE, FLOOR, CEIL, GX_, GY_, GZ_, GK, ROOST, FON, FX, FY, FZ, FVX, FVY, FVZ, PI_, PON, PX, PY, PWILL, AIR, COH, EDGEC, ALI, COPY, MASS, SEP, GR_, SUNX, SUNY, SUNZ, PSET, SYNC,
  BEAT, GLIDE, LAG, LIM, ROLLR, VLO, VHI, VEER, JINK, WHEEL, LANDY, WINDX, WINDZ, GUST, FON2, FX2, FY2, FZ2, FVX2, FVY2, FVZ2, TH0 };   // TH0: four columns of rising air, each x, z, radius, strength
EX float set[96];
enum { CX, CY, CZ, VX, VY, VZ, POLAR, NND, ALARM, TURN, LIVE, PAIRS, PULLX, PULLY, PULLZ, OX, OY, OZ, SPEED, LAND, RISE, KICK };
EX float st[32];
static u32 rs = 2463534242u;
static inline float rnd(void) { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return (float)(rs >> 8) * (1.f / 16777216.f); }
EX void reseed(int s) { rs = (u32)s * 2654435761u + 12345u; if (!rs) rs = 1; for (int i = 0; i < 8; i++) rnd(); }
static inline float sq(float x) { return __builtin_sqrtf(x); }
static inline float fl(float x) { return __builtin_floorf(x); }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float ex(float x) { if (x < -40) return 0; union { float f; int i; } q; float t = x * 1.44269504f, f = fl(t), r = t - f; q.i = (int)(f + 127) << 23; return q.f * (1 + r * (.6951786f + r * (.2261698f + r * .0786546f))); }
static inline float sn(float x) { x = x * (1 / (2 * PIf)); x -= fl(x + .5f); float y = x * (8 - 16 * __builtin_fabsf(x)); return y * (.775f + .225f * __builtin_fabsf(y)); }
static inline int hs(int x, int y, int z) { return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (HS - 1); }

static float CS = 1.6f;
static void grid(void) {
  CS = cl(st[NND] * 1.45f, 1.3f, 4.f); float q = 1 / CS; __builtin_memset(head, 0, sizeof head);
  for (int i = 0; i < N; i++) { int I = i * 3, c = hs((int)fl(p[I] * q), (int)fl(p[I + 1] * q), (int)fl(p[I + 2] * q)); cell[i] = c; head[c + 1]++; }
  for (int c = 0; c < HS; c++) head[c + 1] += head[c];
  __builtin_memcpy(fillp, head, sizeof fillp);
  for (int i = 0; i < N; i++) { int k = fillp[cell[i]]++, I = i * 3; order[k] = i; sx[k] = p[I]; sy[k] = p[I + 1]; sz[k] = p[I + 2]; }
}
#define DC 9.f
static void blur(const float *a, float *b, int s, int len) { for (int k = 0; k < DN; k++) { int q = (k / s) % len; b[k] = .4f * a[k] + .3f * ((q > 0 ? a[k - s] : 0) + (q < len - 1 ? a[k + s] : 0)); } }
static void density(void) {
  float ox = st[OX] = st[CX] - DX * DC / 2, oy = st[OY] = st[CY] - DY * DC / 2, oz = st[OZ] = st[CZ] - DX * DC / 2; __builtin_memset(den, 0, sizeof den);
  for (int i = 0; i < N; i++) {
    if (dead[i]) continue; float x = (p[i * 3] - ox) / DC - .5f, y = (p[i * 3 + 1] - oy) / DC - .5f, z = (p[i * 3 + 2] - oz) / DC - .5f, a = fl(x), b = fl(y), c = fl(z);
    if (a < 0 || b < 0 || c < 0 || a >= DX - 1 || b >= DY - 1 || c >= DX - 1) continue;
    float fx = x - a, fy = y - b, fz = z - c; int k = (int)a + DX * ((int)b + DY * (int)c), S = DX * DY; float w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
    den[k] += w0 * (1 - fz); den[k + 1] += w1 * (1 - fz); den[k + DX] += w2 * (1 - fz); den[k + DX + 1] += w3 * (1 - fz);
    den[k + S] += w0 * fz; den[k + S + 1] += w1 * fz; den[k + S + DX] += w2 * fz; den[k + S + DX + 1] += w3 * fz;
  }
  blur(den, den2, 1, DX); blur(den2, tmp, DX, DY); blur(tmp, den2, DX * DY, DX); blur(den2, tmp, 1, DX); blur(tmp, den2, DX, DY); blur(den2, tmp, DX * DY, DX); __builtin_memcpy(den2, tmp, sizeof tmp);
}
static inline float dens(float x, float y, float z) {
  x = (x - st[OX]) / DC - .5f; y = (y - st[OY]) / DC - .5f; z = (z - st[OZ]) / DC - .5f; float a = fl(x), b = fl(y), c = fl(z); if (a < 0 || b < 0 || c < 0 || a >= DX - 1 || b >= DY - 1 || c >= DX - 1) return 0;
  float fx = x - a, fy = y - b, fz = z - c; int k = (int)a + DX * ((int)b + DY * (int)c), S = DX * DY;
#define L(k) ((den[k] * (1 - fx) + den[k + 1] * fx) * (1 - fy) + (den[k + DX] * (1 - fx) + den[k + DX + 1] * fx) * fy)
  return L(k) * (1 - fz) + L(k + S) * fz;
}
static int gather(int X, int Y, int Z, int ring) {
  int b[125], n = 0, m = 0;
  for (int c = -ring; c <= ring; c++) for (int a = -ring; a <= ring; a++) for (int e = -ring; e <= ring; e++) { int h = hs(X + e, Y + a, Z + c), dup = 0; if (head[h] == head[h + 1]) continue; for (int q = 0; q < n; q++) dup |= b[q] == h; if (!dup) b[n++] = h; }
  for (int q = 0; q < n; q++) for (int k = head[b[q]], e = head[b[q] + 1]; k < e && m < 4090; k++) { cxs[m] = sx[k]; cys[m] = sy[k]; czs[m] = sz[k]; cid[m++] = order[k]; }
  return m;
}
static int nearest(int i, int m, float *nd, int *ni) {
  int n = 0, I = i * 3; float lim = 1e30f; v128_t x = wasm_f32x4_splat(p[I]), y = wasm_f32x4_splat(p[I + 1]), z = wasm_f32x4_splat(p[I + 2]), Lm = wasm_f32x4_splat(lim);
  for (int k = 0; k < m; k += 4) {
    v128_t a = wasm_f32x4_sub(wasm_v128_load(cxs + k), x), b = wasm_f32x4_sub(wasm_v128_load(cys + k), y), c = wasm_f32x4_sub(wasm_v128_load(czs + k), z), d = wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(a, a), wasm_f32x4_mul(b, b)), wasm_f32x4_mul(c, c));
    int bits = wasm_i32x4_bitmask(wasm_f32x4_lt(d, Lm)); if (!bits) continue; float D[4]; wasm_v128_store(D, d);
    for (int q = 0; q < 4 && k + q < m; q++) if ((bits >> q) & 1) { int j = cid[k + q]; float e = D[q]; if (j == i || dead[j] || (n == K && e >= nd[K - 1])) continue; int r = n < K ? n++ : K - 1; while (r > 0 && nd[r - 1] > e) { nd[r] = nd[r - 1]; ni[r] = ni[r - 1]; r--; } nd[r] = e; ni[r] = j; }
    if (n == K && nd[K - 1] < lim) { lim = nd[K - 1]; Lm = wasm_f32x4_splat(lim); }
  }
  return n;
}
static void social(int i, int n, const float *nd, const int *ni) {
  int I = i * 3; float x = p[I], y = p[I + 1], z = p[I + 2], t = set[T_]; nn[i] = n; for (int q = 0; q < K; q++) nb[i * K + q] = q < n ? ni[q] : -1;
  float vx = v[I], vy = v[I + 1], vz = v[I + 2], vl = sq(vx * vx + vy * vy + vz * vz) + 1e-6f, fx = vx / vl, fy = vy / vl, fz = vz / vl;
  float sX = 0, sY = 0, sZ = 0, cX = 0, cY = 0, cZ = 0, aX = 0, aY = 0, aZ = 0, tX = 0, tY = 0, tZ = 0, w = 0, mX = 0, mY = 0, mZ = 0, A = 0, bt = it[i] + .012f; int bj = -1; float vr = set[VEER];
  // a bird in a turn holds tighter, and slack and close-packed patches drift through the flock: that is where the dark folds come from
  float dr = sn((x - st[CX]) * .052f + (y - st[CY]) * .09f - t * .37f) * sn((z - st[CZ]) * .047f - (y - st[CY]) * .07f + t * .29f + 1.3f);
  float s = set[SPACING] * (1.02f + .16f * quirk[i]) * (1 + .15f * dr) * (1 - .12f * mn(1, ic[i] * 1.3f)) * (1 - .15f * al[i]), is2 = 1 / (s * s);
  for (int q = 0; q < n; q++) {
    int j = ni[q], J = j * 3; float d = sq(nd[q]) + 1e-5f, e = (p[J] - x) / d, f = (p[J + 1] - y) / d, h = (p[J + 2] - z) / d;
    float g = d < .25f ? 1.6f : ex(-(d - .25f) * (d - .25f) * is2); sX -= e * g; sY -= f * g * 1.12f; sZ -= h * g; if (vr > 0 && e * fx + h * fz > .3f) { sX -= fz * g * vr; sZ += fx * g * vr; }  // budgerigars dodge to the right (Schiffner et al. 2016)
    mX += e; mY += f; mZ += h;
    if (e * fx + f * fy + h * fz > -.75f) {                       // it cannot see straight behind itself
      float V = sq(v[J] * v[J] + v[J + 1] * v[J + 1] + v[J + 2] * v[J + 2]) + 1e-6f, wj = 1 + 5 * ic[j]; cX += e; cY += f; cZ += h;
      aX += wj * v[J] / V; aY += wj * v[J + 1] / V; aZ += wj * v[J + 2] / V; tX += steer[J]; tY += steer[J + 1]; tZ += steer[J + 2]; w += wj;
    }
    if (al[j] > A) A = al[j];
    if (it[j] > bt && ic[j] > .06f && t - ia[j] > set[LAG]) { bt = it[j]; bj = j; }
    if (zig[j] > .25f && zig[j] < .8f && rest[i] <= 0 && rnd() < .5f * al[j] + .3f) { zig[i] = 1; zs[i] = zs[j]; rest[i] = 1.5f + rnd(); if (al[j] * .985f > al[i]) al[i] = al[j] * .985f; }
  }
  if (A * .955f > al[i]) al[i] = A * .955f;
  float ed = 1, L; d1[i] = n ? sq(nd[0]) : 9; float r = n ? 1.f / n : 0;
  if (n) ed = ss(.18f, .75f, sq(mX * mX + mY * mY + mZ * mZ) * r); edge[i] += (ed - edge[i]) * .25f;   // on the rim, every neighbour is on the same side
  if (w > 0) {
    float m = 1 / w, c = set[COH] + set[EDGEC] * ed, kA = set[ALI], tc = set[COPY] * r, sp = set[SEP];
    sX = sX * sp * r + cX * r * c + (aX * m - fx) * kA + tX * tc; sY = sY * sp * r + cY * r * c * .9f + (aY * m - fy) * kA + tY * tc; sZ = sZ * sp * r + cZ * r * c + (aZ * m - fz) * kA + tZ * tc;
  } else { sX *= 3; sY *= 3; sZ *= 3; }
  { // the far side drifting away is reason enough to close up
    float X = st[CX] - x, Y = st[CY] - y, Z = st[CZ] - z; L = sq(X * X + Y * Y + Z * Z) + 1; float m = set[MASS] * ss(16, 105, L) / L, h = 2.2f * ss(20, 80, L) / set[V0];
    sX += X * m + (st[VX] - vx) * h; sY += Y * m + (st[VY] - vy) * h; sZ += Z * m + (st[VZ] - vz) * h;
    int a = (int)fl((x - st[OX]) / DC), b = (int)fl((y - st[OY]) / DC), c = (int)fl((z - st[OZ]) / DC);
    if (a > 0 && b > 0 && c > 0 && a < DX - 1 && b < DY - 1 && c < DX - 1) { int k = a + DX * (b + DY * c), S = DX * DY; float gx = den2[k + 1] - den2[k - 1], gy = den2[k + DX] - den2[k - DX], gz = den2[k + S] - den2[k - S], l = sq(gx * gx + gy * gy + gz * gz) + 1e-5f, q = (1 - ss(4, 34, den2[k])) * 1.6f * mn(1, l * .8f + .2f) / l; sX += gx * q; sY += gy * q * .8f; sZ += gz * q; }
  }
  if (bj >= 0 && i != (int)set[PI_]) {                            // someone near me just changed their mind
    int J = bj * 3; float turn = 1 - (idea[J] * fx + idea[J + 1] * fy + idea[J + 2] * fz), c = ic[bj] * (1 - .0045f - .006f * turn);
    if (c > .06f && (c > ic[i] * .55f || id[bj] == id[i])) { int nw = id[bj] != id[i]; for (int q = 0; q < 3; q++) idea[I + q] = idea[J + q] + (rnd() - .5f) * .02f; ic[i] = c; it[i] = it[bj]; id[i] = id[bj]; if (nw) { ia[i] = t; reached[id[i] & 63]++; lastT[id[i] & 63] = t; } }
  }
  soc[I] = sX; soc[I + 1] = sY; soc[I + 2] = sZ;
}
EX void step(int ph, int stride, float dt) {
  float t = set[T_]; grid(); if (ph == 0) { density(); st[PAIRS] = 0; }
  float iq = 1 / CS; double pairs = 0;
  for (int k = 0; k < N;) {                                       // birds that share a cell share one list of candidates
    int c0 = cell[order[k]], e = head[c0 + 1], lx = 1 << 30, ly = 0, lz = 0, m = 0;
    for (; k < e; k++) {
      int i = order[k], I = i * 3; if (i % stride != ph || dead[i]) continue; int X = (int)fl(p[I] * iq), Y = (int)fl(p[I + 1] * iq), Z = (int)fl(p[I + 2] * iq);
      if (X != lx || Y != ly || Z != lz) { m = gather(X, Y, Z, 1); lx = X; ly = Y; lz = Z; }
      float nd[K]; int ni[K], n = nearest(i, m, nd, ni); pairs += m;
      if (n < K) { int M = gather(X, Y, Z, 2); n = nearest(i, M, nd, ni); pairs += M; lx = 1 << 30; }
      social(i, n, nd, ni);
    }
  }
  st[PAIRS] += pairs;
  float kd = ex(-dt / 1.9f), ka = ex(-dt / 1.15f), T = t * .21f, wx = set[WINDX], wz = set[WINDZ], wl = sq(wx * wx + wz * wz) + 1e-4f, wdx = wx / wl, wdz = wz / wl, air = set[AIR];
  double mX = 0, mY = 0, mZ = 0, pX = 0, pY = 0, pZ = 0, sA = 0, sN = 0, sT = 0, sV = 0; int live = 0, down = 0, pi = set[PON] > 0 ? (int)set[PI_] : -1; float sy_ = pi >= 0 ? set[SYNC] : 0, sr_ = 3 + 30 * sy_ * sy_, px_ = 0, py_ = 0, pz_ = 0; if (pi >= 0) { px_ = p[pi * 3]; py_ = p[pi * 3 + 1]; pz_ = p[pi * 3 + 2]; }
  float hp[2][6], hd[2][3]; int hn = 0; for (int h = 0; h < 2; h++) { int o = h ? FON2 : FON; if (set[o] <= 0) continue; for (int q = 0; q < 6; q++) hp[hn][q] = set[o + 1 + q]; float l = sq(hp[hn][3] * hp[hn][3] + hp[hn][4] * hp[hn][4] + hp[hn][5] * hp[hn][5]) + 1e-3f; for (int q = 0; q < 3; q++) hd[hn][q] = hp[hn][3 + q] / l; hn++; }
  float wsp = set[WHEEL], cvl = sq(st[VX] * st[VX] + st[VY] * st[VY] + st[VZ] * st[VZ]) + 1e-3f, cvx = st[VX] / cvl, cvz = st[VZ] / cvl; int warm = set[TH0 + 3] > 0;
  for (int i = 0; i < N; i++) {
    if (dead[i] == 2) { int I = i * 3; if (set[GR_] > 0 && rnd() < dt * .8f) { dead[i] = 0; v[I] = (rnd() - .5f) * 9; v[I + 1] = 6 + 3 * rnd(); v[I + 2] = (rnd() - .5f) * 9; gl[i] = 1.5f; al[i] = .7f; } else { down++; pX += p[I]; pY += p[I + 1]; pZ += p[I + 2]; continue; } }
    if (dead[i]) continue; int I = i * 3; float x = p[I], y = p[I + 1], z = p[I + 2], vx = v[I], vy = v[I + 1], vz = v[I + 2], vl = sq(vx * vx + vy * vy + vz * vz) + 1e-6f, fx = vx / vl, fy = vy / vl, fz = vz / vl, ax = soc[I], ay = soc[I + 1], az = soc[I + 2];
    if (i == pi) { st[PULLX] = ax; st[PULLY] = ay; st[PULLZ] = az; }
    float up = 0, lift0 = 0;                                      // warm air: up through the middle, down around the rim
    if (warm) { for (int k = 0; k < 4; k++) { const float *h = set + TH0 + 4 * k; if (h[3] <= 0) continue; float X = x - h[0], Z = z - h[1], q = (X * X + Z * Z) / (h[2] * h[2]); if (q < 6) { float e = ex(-q); up += h[3] * (e - .30f * q * ex(-.6f * q)); lift0 = mx(lift0, e); } } up *= ss(0, 12, y) * (1 - ss(150, 210, y)); }
    float c = ic[i];                                              // the idea it is carrying: bend the heading that way
    if (c > .02f && i != pi) { float X = idea[I], Y = idea[I + 1], Z = idea[I + 2], dd = X * fx + Y * fy + Z * fz, lx = X - fx * dd, ly = Y - fy * dd, lz = Z - fz * dd, l = sq(lx * lx + ly * ly + lz * lz) + 1e-5f, w = c * 15 * (dd < 0 ? 1 : mn(1, l * 1.8f)) / l; ax += lx * w; ay += ly * w * .8f; az += lz * w; }
    ic[i] = c * kd;
    if (set[ROOST] > 0) {                                         // dusk: a wheel above the reeds, and a funnel pouring out of the middle of it, each bird at its own moment
      float R = set[ROOST], go = ss(0, .10f, R * 1.10f - quirk[i]), X = set[HOMEX] - x, Z = set[HOMEZ] - z, q = sq(X * X + Z * Z) + 1e-3f, yy = cl((y - 8) * (1 / 46.f), 0, 1), rT = 4.5f + 24 * yy * yy + 7 * ss(9, 2, y), lo = go * (1 - ss(4, 12, y)), in = (1 - go) * 8 * ss(20, 60, q) + go * cl((q - rT) * 1.0f, -3, 20), tn = (5 * R + 5 * go * yy) * (1 - ss(60, 120, q));
      float so = (1 - .62f * go) * (1 - .8f * lo); ax = ax * so + (X * in - Z * tn) / q; az = az * so + (Z * in + X * tn) / q; ay *= so;
      float vT = y < 4.5f && q > 30 ? .4f : -(7 + 7.5f * ss(4, 26, y)) * (1 - ss(5, 20, q - rT)); ay += (1 - go) * (set[HOMEY] - y) * .05f + go * (vT - vy) * 2.4f; if (go < .5f && y < 20) ay += (20 - y) * .5f;
      if (go > .6f && y < set[LANDY] + .7f && q < 36) { dead[i] = 2; p[I + 1] = set[LANDY]; v[I + 1] = 0; u[I] = u[I + 2] = 0; u[I + 1] = 1; ic[i] = 0; continue; } }
    else { ay += (set[HOMEY] - y) * .035f * (1 - .8f * lift0) + (st[CY] - y) * .055f; { float b = set[FLOOR] + 16 - y; if (b > 0) ay += mn(14, b * b * .022f); } if (y > set[CEIL]) ay -= (y - set[CEIL]) * .8f; }
    { float X = set[HOMEX] - x, Z = set[HOMEZ] - z, h = sq(X * X + Z * Z), R = set[RANGE] * 1.35f; if (h > R) { float m = mn(5, (h - R) * .05f) / h; ax += X * m; az += Z * m; } }
    if (set[GK] != 0) { float X = set[GX_] - x, Y = set[GY_] - y, Z = set[GZ_] - z, q = sq(X * X + Y * Y + Z * Z) + 1e-3f, m = set[GK] * 9 * ss(3, 26, q) * (1 - .6f * ss(60, 200, q)) / q; ax += X * m; ay += Y * m; az += Z * m; }
    float a = al[i] * ka;                                         // the falcon: get off its line
    for (int h = 0; h < hn; h++) { float X = x - hp[h][0], Y = y - hp[h][1], Z = z - hp[h][2], q2 = X * X + Y * Y + Z * Z; if (q2 < 700) { float *e = hd[h], g = X * e[0] + Y * e[1] + Z * e[2], ox = X - e[0] * g, oy = Y - e[1] * g, oz = Z - e[2] * g, ol = sq(ox * ox + oy * oy + oz * oz) + .3f, d = sq(q2), w = ss(26, 4, d) * (g > -4 ? 1 : .35f) * 46 / ol; ax += ox * w; ay += oy * w * .7f; az += oz * w; a = mx(a, ss(27, 9, d)); if (d < 20 && rest[i] <= 0) { zig[i] = 1; zs[i] = i & 1; rest[i] = 1.4f; } } }
    if (set[JINK] > 0 && rest[i] <= 0 && rnd() < set[JINK] * dt) { zig[i] = 1; zs[i] = rs >> 9 & 1; rest[i] = 2.2f; }   // some birds are never quite still
    float push = 0; if (wsp > 0) { float X = x - st[CX], Y = y - st[CY], Z = z - st[CZ], al_ = X * cvx + Z * cvz; push = wsp * cl(Y * .055f - al_ * .004f, -.55f, .55f); ay += wsp * cl(-al_ * .16f, -6, 6); }   // the flock rolls: the back climbs over the top and comes down in front
    al[i] = a; if (rest[i] > 0) rest[i] -= dt;
    float roll = 0; if (zig[i] > 0) { zig[i] -= dt / .52f; if (zig[i] > 0) roll = sn(zig[i] * 2 * PIf) * (zs[i] ? 1 : -1) * (.5f + .5f * a); }
    if (set[GUST] > 0) { float s = x * wdx + z * wdz - t * (wl + 4), g = sn(s * .055f) * sn(s * .021f + 1.1f); g = set[GUST] * g * mx(g, 0) * 14; ax += g * -wdz + g * .4f * wdx; az += g * wdx + g * .4f * wdz; ay += g * .35f; if (i == pi) st[KICK] = g; }   // gusts come across the flats in rows
    // slow rolling air over the marsh, about 60 m from gust to gust
    ax += air * (sn(y * .071f + T * 1.9f + x * .017f) + sn(z * .043f - T * 1.3f + 1.7f)); ay += air * .65f * (sn(x * .051f + T * 1.7f + .6f) + sn(z * .047f + T)); az += air * (sn(x * .045f - T * 1.6f + 2.2f) + sn(y * .067f + T * 1.1f + 4));
    if (i == pi) { float rl = sq(fx * fx + fz * fz) + 1e-4f, w = set[PWILL], m = .84f - .44f * w; ax = ax * m - fz / rl * set[PX] * 25 * w; az = az * m + fx / rl * set[PX] * 25 * w; ay = ay * m + set[PY] * 17 * w; }  // you: a little looser in the crowd than the rest, and free to choose
    ax += (rnd() - .5f) * 1.6f; ay += (rnd() - .5f) * 1.2f; az += (rnd() - .5f) * 1.6f;
    // --- fly it. Lift points out of the back, so to turn it must roll first.
    float af = ax * fx + ay * fy + az * fz, lx = ax - fx * af, ly = ay - fy * af, lz = az - fz * af, lim = set[LIM] + 16 * a, lm = sq(lx * lx + ly * ly + lz * lz); if (lm > lim) { float s = lim / lm; lx *= s; ly *= s; lz *= s; }
    lx -= G * fy * fx; ly += G * (1 - fy * fy); lz -= G * fy * fz;  // carry the weight
    float ux = u[I], uy = u[I + 1], uz = u[I + 2]; if (roll != 0) { float r = roll * 20; lx += (fy * uz - fz * uy) * r; ly += (fz * ux - fx * uz) * r; lz += (fx * uy - fy * ux) * r; }
    float L = sq(lx * lx + ly * ly + lz * lz) + 1e-5f, by = mx(ly / L, -.2f), rr = mn(1, dt * (set[ROLLR] + 6 * a)); ux += (lx / L - ux) * rr; uy += (by - uy) * rr; uz += (lz / L - uz) * rr;
    float du = ux * fx + uy * fy + uz * fz; ux -= fx * du; uy -= fy * du; uz -= fz * du; float ul = 1 / (sq(ux * ux + uy * uy + uz * uz) + 1e-6f); u[I] = ux *= ul; u[I + 1] = uy *= ul; u[I + 2] = uz *= ul;
    float lift = cl(lx * ux + ly * uy + lz * uz, -2, set[LIM] + 15 + 20 * a), want = set[V0] * (.96f + .08f * quirk[i] + push) * (1 + .38f * a) * (set[ROOST] > 0 ? 1.1f : 1), th = cl((want - vl) * 1.6f + cl(af, -7, 9) * .55f, -9, 13) - G * fy * .28f - .003f * lift * lift;
    float gx = lift * ux + fx * th + G * fy * fx, gy = lift * uy + fy * th - G * (1 - fy * fy), gz = lift * uz + fz * th + G * fy * fz;
    vx += gx * dt; vy += gy * dt; vz += gz * dt; float s1 = sq(vx * vx + vy * vy + vz * vz), s2 = cl(s1, set[VLO], set[VHI]), sc = s2 / s1; v[I] = vx *= sc; v[I + 1] = vy *= sc; v[I + 2] = vz *= sc;
    p[I] = x + (vx + wx) * dt; p[I + 1] = mx(.4f, y + (vy + up) * dt); p[I + 2] = z + (vz + wz) * dt; if (i == pi) st[RISE] = up; float e = mn(1, dt * 9); steer[I] += (gx - steer[I]) * e; steer[I + 1] += (gy - steer[I + 1]) * e; steer[I + 2] += (gz - steer[I + 2]) * e;
    // wings: bursts of quick beats, short glides, and a held wing through hard turns
    gl[i] -= dt; if (gl[i] < (-.42f - .5f * quirk[i]) * set[GLIDE]) gl[i] = (.55f + 1.9f * rnd()) * (.35f + .65f * set[GLIDE]);
    float work = cl(.62f + th * .06f + fy * 1.4f + a * .5f - up * .12f, .12f, 1.15f), beat = gl[i] > 0 || work > .85f ? work : .06f, hard = ss(16, 30, lift);
    flap[i] += (beat * (1 - .55f * hard) - flap[i]) * mn(1, dt * 11); fold[i] += ((fy < -.35f ? .55f : 0) + (gl[i] < 0 && work < .85f ? .16f : 0) - fold[i]) * mn(1, dt * 7); phase[i] += dt * 2 * PIf * (set[BEAT] * (1 + .2f * quirk[i]) + 2.2f * a); if (phase[i] > 628.3185f) phase[i] -= 628.3185f;
    if (sy_ > .02f && i != pi) { float X = x - px_, Y = y - py_, Z = z - pz_, w = sy_ * ss(sr_, sr_ * .35f, sq(X * X + Y * Y + Z * Z)); if (w > .01f) { phase[i] += dt * 26 * w * sn(phase[pi] - phase[i]); gl[i] += (gl[pi] - gl[i]) * mn(1, dt * 2.6f * w); } }  // in tune with you: the beats fall into step
    mX += vx / s2; mY += vy / s2; mZ += vz / s2; pX += p[I]; pY += p[I + 1]; pZ += p[I + 2]; live++; sA += a; sN += d1[i]; sT += lm; sV += s2;
    if (i % 6 == (int)set[PSET] % 6) { float q = 0; for (int k = 1; k < 7; k++) q += dens(x + set[SUNX] * k * 8, y + set[SUNY] * k * 8, z + set[SUNZ] * k * 8); depth[i] += (q * .0075f - depth[i]) * .35f; }  // birds between me and the light
  }
float all = live + down, r1 = 1.f / (all ? all : 1), r = 1.f / (live ? live : 1); st[LIVE] = all; st[LAND] = down; st[CX] = pX * r1; st[CY] = pY * r1; st[CZ] = pZ * r1; st[VX] = mX * r * set[V0]; st[VY] = mY * r * set[V0]; st[VZ] = mZ * r * set[V0]; st[POLAR] = sq(mX * mX + mY * mY + mZ * mZ) * r; st[ALARM] = sA * r; st[NND] = live ? sN * r : 1; st[TURN] = sT * r; st[SPEED] = live ? sV * r : 0;
}
#define PT(n) EX void *ptr_##n(void) { return n; }
PT(p) PT(v) PT(u) PT(soc) PT(steer) PT(idea) PT(ic) PT(it) PT(ia) PT(al) PT(zig) PT(rest) PT(edge) PT(d1) PT(phase) PT(flap) PT(fold) PT(gl) PT(quirk) PT(depth) PT(nb) PT(id) PT(nn) PT(reached) PT(lastT) PT(dead) PT(zs) PT(den) PT(set) PT(st)
