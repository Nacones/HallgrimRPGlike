/*
 * Simulador de humo y fuego en 3D para las hojas de efectos del juego.
 * Rejilla escalonada, advección con corrección de MacCormack, gas que se
 * expande al arder, flotación, remolinos y suelo. Después traza cada fotograma:
 *   R = luz que recibe el humo, G = llama, A = opacidad.
 *
 *   gcc -O3 -march=native -ffast-math -fopenmp fluido.c -o fluido -lm
 *   ./fluido <efecto> <carpeta>
 */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define N 112
#define NY 112
#define LADO 192
#define PICADO 0.80f
#define I(x, y, z) ((x) + N * ((y) + NY * (z)))
#define TOT (N * NY * N)
#define PARA _Pragma("omp parallel for schedule(static)")

typedef float *C;
static C u, v, w, u1, v1, w1, T, T1, D, D1, F, F1, p, dv, tm, cx, cy, cz, cm, som;

static C nuevo(void) { return calloc(TOT, sizeof(float)); }
static float lim(float a, float b, float c) { return a < b ? b : a > c ? c : a; }
static float suave(float a, float b, float x) {
  x = lim((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
}

/* ruido */
static float az(int x, int y, int z) {
  unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u + 1013904223u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return ((h ^ (h >> 16)) & 0xffff) / 65535.f;
}
static float ruido(float x, float y, float z) {
  int i = floorf(x), j = floorf(y), k = floorf(z);
  float a = x - i, b = y - j, c = z - k, r = 0;
  a = a * a * (3 - 2 * a), b = b * b * (3 - 2 * b), c = c * c * (3 - 2 * c);
  for (int n = 0; n < 8; n++)
    r += az(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2)) * ((n & 1) ? a : 1 - a) *
         (((n >> 1) & 1) ? b : 1 - b) * ((n >> 2) ? c : 1 - c);
  return r;
}
static float fbm(float x, float y, float z) {
  return ruido(x, y, z) * .55f + ruido(x * 2.1f, y * 2.1f, z * 2.1f) * .3f +
         ruido(x * 4.3f, y * 4.3f, z * 4.3f) * .15f;
}

static float lee(C f, float x, float y, float z) {
  x = lim(x, 0, N - 1.001f), y = lim(y, 0, NY - 1.001f), z = lim(z, 0, N - 1.001f);
  int i = x, j = y, k = z;
  float a = x - i, b = y - j, c = z - k;
  C q = f + I(i, j, k);
  float e = (q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[N] * (1 - a) + q[N + 1] * a) * b;
  q += N * NY;
  return e * (1 - c) + ((q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[N] * (1 - a) + q[N + 1] * a) * b) * c;
}

/* s: 0 centro, 1 cara x, 2 cara y, 3 cara z */
static void vel(int s, int x, int y, int z, float *a, float *b, float *c) {
  float X = x + (s == 1 ? -.5f : 0), Y = y + (s == 2 ? -.5f : 0), Z = z + (s == 3 ? -.5f : 0);
  *a = lee(u, X + .5f, Y, Z), *b = lee(v, X, Y + .5f, Z), *c = lee(w, X, Y, Z + .5f);
}
static void mover(C de, C a, int s, float dt) {
  PARA for (int z = 0; z < N; z++) for (int y = 0; y < NY; y++) for (int x = 0; x < N; x++) {
    float A, B, E;
    vel(s, x, y, z, &A, &B, &E);
    tm[I(x, y, z)] = lee(de, x - A * dt, y - B * dt, z - E * dt);
  }
  PARA for (int z = 0; z < N; z++) for (int y = 0; y < NY; y++) for (int x = 0; x < N; x++) {
    float A, B, E;
    vel(s, x, y, z, &A, &B, &E);
    int n = I(x, y, z);
    float r = tm[n] + .5f * (de[n] - lee(tm, x + A * dt, y + B * dt, z + E * dt));
    float X = lim(x - A * dt, 0, N - 1.001f), Y = lim(y - B * dt, 0, NY - 1.001f), Z = lim(z - E * dt, 0, N - 1.001f);
    C q = de + I((int)X, (int)Y, (int)Z);
    float lo = 1e9, hi = -1e9;
    for (int k = 0; k < 8; k++) {
      float t = q[(k & 1) + ((k >> 1) & 1) * N + (k >> 2) * N * NY];
      lo = t < lo ? t : lo, hi = t > hi ? t : hi;
    }
    a[n] = r < lo || r > hi ? tm[n] : r;
  }
}

static void proyecta(int it) {
  PARA for (int z = 0; z < N - 1; z++) for (int y = 0; y < NY - 1; y++) for (int x = 0; x < N - 1; x++) {
    int n = I(x, y, z);
    tm[n] = u[n + 1] - u[n] + v[n + N] - v[n] + w[n + N * NY] - w[n] - dv[n];
  }
  for (int k = 0; k < it; k++)
    for (int rb = 0; rb < 2; rb++) {
      PARA for (int z = 1; z < N - 1; z++) for (int y = 0; y < NY - 1; y++)
        for (int x = 1 + ((1 + y + z + rb) & 1); x < N - 1; x += 2) {
          int n = I(x, y, z);
          float ab = y ? p[n - N] : p[n];
          float q = (p[n - 1] + p[n + 1] + ab + p[n + N] + p[n - N * NY] + p[n + N * NY] - tm[n]) / 6;
          p[n] += 1.8f * (q - p[n]);
        }
    }
  PARA for (int z = 1; z < N - 1; z++) for (int y = 0; y < NY - 1; y++) for (int x = 1; x < N - 1; x++) {
    int n = I(x, y, z);
    u[n] -= p[n] - p[n - 1];
    v[n] = y ? v[n] - (p[n] - p[n - N]) : 0;
    w[n] -= p[n] - p[n - N * NY];
  }
}

static void remolinos(float e, float dt) {
  PARA for (int z = 1; z < N - 1; z++) for (int y = 1; y < NY - 1; y++) for (int x = 1; x < N - 1; x++) {
    int n = I(x, y, z), k = N * NY;
    cx[n] = .5f * (w[n + N] - w[n - N] - v[n + k] + v[n - k]);
    cy[n] = .5f * (u[n + k] - u[n - k] - w[n + 1] + w[n - 1]);
    cz[n] = .5f * (v[n + 1] - v[n - 1] - u[n + N] + u[n - N]);
    cm[n] = sqrtf(cx[n] * cx[n] + cy[n] * cy[n] + cz[n] * cz[n]);
  }
  PARA for (int z = 2; z < N - 2; z++) for (int y = 2; y < NY - 2; y++) for (int x = 2; x < N - 2; x++) {
    int n = I(x, y, z), k = N * NY;
    float a = cm[n + 1] - cm[n - 1], b = cm[n + N] - cm[n - N], c = cm[n + k] - cm[n - k];
    float l = e * dt / (sqrtf(a * a + b * b + c * c) + 1e-4f) * suave(0, .08f, D[n] + T[n]);
    u[n] += l * (b * cz[n] - c * cy[n]);
    v[n] += l * (c * cx[n] - a * cz[n]);
    w[n] += l * (a * cy[n] - b * cx[n]);
  }
}

/* luz: opacidad acumulada hacia el foco (arriba, izquierda y un poco al frente) */
static void sombra(float k) {
  PARA for (int z = 0; z < N; z += 2) for (int y = 0; y < NY; y += 2) for (int x = 0; x < N; x += 2) {
    float s = 0;
    for (int i = 1; i < 34; i++) {
      float X = x - i * 1.0f, Y = y + i * 1.7f, Z = z + i * .8f;
      if (X < 0 || Y > NY - 2 || Z > N - 2) break;
      s += lee(D, X, Y, Z) * 2.1f;
    }
    float r = expf(-s * k * .55f) * .8f + expf(-s * k * .12f) * .2f;
    for (int q = 0; q < 8; q++) som[I(x + (q & 1), y + ((q >> 1) & 1), z + (q >> 2))] = r;
  }
}

static void traza(const char *f, float k, float brillo, float centro) {
  static float im[LADO * LADO * 3];
  sombra(k);
  /* la misma inclinación que la cámara del juego */
  float se = sinf(PICADO), co = cosf(PICADO), M = N / 2.f;
  PARA for (int j = 0; j < LADO; j++) for (int i = 0; i < LADO; i++) {
    float x = (i + .5f) / LADO * N - .5f, h = (.5f - (j + .5f) / LADO) * N;
    float t = 1, L = 0, G = 0;
    float bor = suave(0, 9, x) * suave(N - 1, N - 10, x);
    for (float q = 80; q > -80; q -= .7f) {
      float y = centro + h * co + q * se, z = M - h * se + q * co;
      if (y < 0 || y > NY - 1 || z < 1 || z > N - 2) continue;
      float bz = bor * suave(0, 9, z) * suave(N - 1, N - 10, z) * suave(NY - 1, NY - 9, y);
      float d = lee(D, x, y, z) * bz, c = lee(T, x, y, z) * bz;
      if (d < .002f && c < .01f) continue;
      float a = 1 - expf(-d * k * .7f);
      float am = .22f + .12f * y / NY;
      L += t * a * (lee(som, x, y, z) * .8f + am);
      G += t * powf(fmaxf(c, 0), 1.6f) * brillo * .7f;
      t *= 1 - a;
      if (t < .004f) break;
    }
    float A = 1 - t;
    im[(j * LADO + i) * 3] = A > .001f ? L / A : 0;
    im[(j * LADO + i) * 3 + 1] = 1 - expf(-G);
    im[(j * LADO + i) * 3 + 2] = A;
  }
  FILE *o = fopen(f, "wb");
  fwrite(im, 4, LADO * LADO * 3, o);
  fclose(o);
}

int main(int n, char **a) {
  C *cs[] = {&u, &v, &w, &u1, &v1, &w1, &T, &T1, &D, &D1, &F, &F1, &p, &dv, &tm, &cx, &cy, &cz, &cm, &som};
  for (int i = 0; i < 20; i++) *cs[i] = nuevo();
  const char *ef = a[1];
  int explo = !strcmp(ef, "explosion"), polvo = !strcmp(ef, "polvo"), chorro = !strcmp(ef, "columna"), alma = !strcmp(ef, "vortice");
  float M = N / 2.f, dt = .5f;
  float flota = explo ? .034f : polvo ? .004f : chorro ? .02f : .006f;
  float enfria = explo ? .034f : chorro ? .05f : .05f;
  float disipa = explo ? .013f : polvo ? .02f : chorro ? .016f : .014f;
  float giro = explo ? .34f : polvo ? .3f : chorro ? .36f : .3f;

  if (explo || polvo)
    PARA for (int z = 0; z < N; z++) for (int y = 0; y < NY; y++) for (int x = 0; x < N; x++) {
      float X = x - M, Y = y - (explo ? 20 : 1), Z = z - M;
      float r = sqrtf(X * X + Y * Y * (polvo ? 5 : 1) + Z * Z), l = r + 1e-3f;
      float q = fbm(X / l * 2.6f + 7, Y / l * 2.6f + 3, Z / l * 2.6f + 5);
      float R = explo ? 7 + 15 * q : 12 + 12 * q;
      float m = suave(R, R - 4, r) * (.55f + .9f * fbm(x * .16f, y * .16f, z * .16f));
      int k = I(x, y, z);
      float g = suave(.3f, .72f, fbm(x * .23f + 31, y * .23f, z * .23f + 9)) * 1.5f + .12f;
      F[k] = explo ? m * g : 0;
      D[k] = m * (explo ? .45f : 1.25f);
      T[k] = explo ? m * g : 0;
    }

  for (int f = 0; f < 64; f++) {
    for (int s = 0; s < 2; s++) {
      float ti = f + s * .5f;
      PARA for (int z = 1; z < N - 1; z++) for (int y = 0; y < NY - 1; y++) for (int x = 1; x < N - 1; x++) {
        int k = I(x, y, z);
        float X = x - M, Z = z - M, r = sqrtf(X * X + Z * Z);
        if (chorro && y < 7) {
          float g = suave(0, 1.5f, ti) * suave(30, 14, ti);
          float q = fbm(x * .2f + 9, y * .2f - ti * .5f, z * .2f + ti * .13f);
          float m = suave(13, 7, r + (q - .5f) * 14) * g;
          D[k] = fmaxf(D[k], m * .8f), T[k] = fmaxf(T[k], m * (.6f + q * .8f)), F[k] = 0;
          v[k + N] += (m * (8.5f + 5 * q) - v[k + N]) * m * .8f;
        }
        if (alma) {
          float g = suave(0, 6, ti) * suave(44, 24, ti);
          float an = atan2f(Z, X) + ti * .22f + y * .06f;
          float br = powf(.5f + .5f * cosf(an * 3), 3);
          float RR = 27 - y * .2f;
          float m = suave(6, 1, fabsf(r - RR)) * br * suave(26, 4, y) * g;
          float q = fbm(x * .15f, y * .15f + ti * .2f, z * .15f);
          D[k] = fmaxf(D[k], m * q * 1.2f), T[k] = fmaxf(T[k], m * q * 1.1f);
          float h = suave(50, 20, r) * suave(NY - 8, 30, y) * suave(60, 34, ti);
          float l = r + 1;
          u[k] += ((-Z / l * 2.6f - X / l * .8f) - u[k]) * .12f * h;
          w[k] += ((X / l * 2.6f - Z / l * .8f) - w[k]) * .12f * h;
          v[k] += .035f * h * suave(24, 4, r);
        }
        if (polvo && ti < 5 && y < 12 && r > 1) {
          float an = atan2f(Z, X), e = suave(46, 20, r) * suave(12, 3, y) * suave(5, 2, ti);
          float q = 3.2f + 4.2f * fbm(cosf(an) * 3 + 8, sinf(an) * 3 + 8, 2);
          float R = fminf(r / 16, 1.1f) * q;
          u[k] += (X / r * R - u[k]) * .6f * e, w[k] += (Z / r * R - w[k]) * .6f * e;
        }
        float qm = F[k] * (explo ? (ti < 5 ? .3f : .14f) : .34f);
        F[k] -= qm;
        dv[k] = qm * (explo ? 6.5f : 7.5f) * (explo ? 1 : suave(20, 2, y));
        T[k] = explo ? fminf(T[k] + qm * 1.6f, 1.5f) : T[k];
        D[k] += qm * (explo ? .5f : .5f);
        v[k] += dt * flota * (T[k] * 1.6f + (explo ? 0 : D[k]));
        T[k] = fmaxf(0, T[k] - dt * enfria * (.35f + T[k]));
        D[k] = fmaxf(0, D[k] - dt * disipa * (.25f + D[k] + ti * ti * .0006f));
        float ro = polvo ? .972f : .985f;
        u[k] *= ro, v[k] *= ro, w[k] *= ro;
      }
      remolinos(giro, dt);
      /* turbulencia fina que rompe la simetría */
      PARA for (int z = 1; z < N - 1; z++) for (int y = 1; y < NY - 1; y++) for (int x = 1; x < N - 1; x++) {
        int k = I(x, y, z);
        float m = suave(0, .3f, D[k]) * .1f;
        if (m <= 0) continue;
        u[k] += m * (fbm(x * .13f, y * .13f + ti * .1f, z * .13f) - .5f);
        v[k] += m * (fbm(x * .13f + 40, y * .13f, z * .13f - ti * .1f) - .5f);
        w[k] += m * (fbm(x * .13f, y * .13f + 40, z * .13f + ti * .1f) - .5f);
      }
      proyecta(36);
      mover(u, u1, 1, dt), mover(v, v1, 2, dt), mover(w, w1, 3, dt);
      mover(T, T1, 0, dt), mover(D, D1, 0, dt), mover(F, F1, 0, dt);
      C *q[][2] = {{&u, &u1}, {&v, &v1}, {&w, &w1}, {&T, &T1}, {&D, &D1}, {&F, &F1}};
      for (int i = 0; i < 6; i++) { C t = *q[i][0]; *q[i][0] = *q[i][1]; *q[i][1] = t; }
    }
    char b[300];
    sprintf(b, "%s/%s_%02d.f32", a[2], ef, f);
    traza(b, polvo ? .2f : .28f, explo ? .11f : .13f, explo ? 34 : polvo ? 4 : 46);
  }
  return 0;
}
