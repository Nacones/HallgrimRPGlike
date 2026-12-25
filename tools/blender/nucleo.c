// Cálculo por píxel para las texturas: rasterizado en espacio UV, ruido y celdas en 3D.
#include <math.h>
#include <stdint.h>
#include <string.h>

static inline uint32_t h3(int x, int y, int z, uint32_t s) {
  uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u + s * 1274126177u;
  h = (h ^ (h >> 13)) * 1274126177u;
  h ^= h >> 16;
  return h * 2654435761u ^ (h >> 11);
}
static inline float r3(int x, int y, int z, uint32_t s) { return (h3(x, y, z, s) & 0xffffff) / 16777215.0f; }

static float valor(float x, float y, float z, uint32_t s) {
  int a = floorf(x), b = floorf(y), c = floorf(z);
  float u = x - a, v = y - b, w = z - c;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10);
#define L(p, q, t) ((p) + ((q) - (p)) * (t))
  return L(L(L(r3(a, b, c, s), r3(a + 1, b, c, s), u), L(r3(a, b + 1, c, s), r3(a + 1, b + 1, c, s), u), v),
           L(L(r3(a, b, c + 1, s), r3(a + 1, b, c + 1, s), u), L(r3(a, b + 1, c + 1, s), r3(a + 1, b + 1, c + 1, s), u), v), w);
}

// ruido fractal 0..1; cresta=1 devuelve crestas (venas)
void fbm(const float *P, long n, float f, int oct, uint32_t s, int cresta, float *o) {
  for (long i = 0; i < n; i++) {
    float a = 0.5f, t = 0, k = 0, x = P[i * 3] * f, y = P[i * 3 + 1] * f, z = P[i * 3 + 2] * f;
    for (int q = 0; q < oct; q++) {
      float v = valor(x + q * 17.3f, y - q * 9.1f, z + q * 5.7f, s + q);
      if (cresta) v = 1 - fabsf(2 * v - 1);
      t += v * a; k += a; a *= 0.5f; x *= 2.03f; y *= 2.03f; z *= 2.03f;
    }
    o[i] = t / k;
  }
}

// celdas: o1 distancia al centro, o2 distancia al borde, o3 azar de la celda
void celdas(const float *P, long n, float f, uint32_t s, float *o1, float *o2, float *o3) {
  for (long i = 0; i < n; i++) {
    float x = P[i * 3] * f, y = P[i * 3 + 1] * f, z = P[i * 3 + 2] * f, a = 9, b = 9, id = 0;
    int X = floorf(x), Y = floorf(y), Z = floorf(z);
    for (int p = -1; p < 2; p++) for (int q = -1; q < 2; q++) for (int r = -1; r < 2; r++) {
      int e = X + p, g = Y + q, h = Z + r;
      float dx = e + r3(e, g, h, s) - x, dy = g + r3(e, g, h, s + 7) - y, dz = h + r3(e, g, h, s + 13) - z, d = dx * dx + dy * dy + dz * dz;
      if (d < a) { b = a; a = d; id = r3(e, g, h, s + 29); } else if (d < b) b = d;
    }
    o1[i] = sqrtf(a); o2[i] = sqrtf(b) - sqrtf(a); o3[i] = id;
  }
}

// tri: nt*3*2 (uv en píxeles), id: res*res (-1 vacío), bar: res*res*3
void raster(const float *uv, long nt, int W, int H, int32_t *id, float *bar) {
  for (long i = 0; i < (long)W * H; i++) id[i] = -1;
  for (long t = 0; t < nt; t++) {
    const float *q = uv + t * 6;
    float x0 = fminf(q[0], fminf(q[2], q[4])), x1 = fmaxf(q[0], fmaxf(q[2], q[4])), y0 = fminf(q[1], fminf(q[3], q[5])), y1 = fmaxf(q[1], fmaxf(q[3], q[5]));
    float d = (q[3] - q[5]) * (q[0] - q[4]) + (q[4] - q[2]) * (q[1] - q[5]);
    if (fabsf(d) < 1e-9f) continue;
    for (int y = fmaxf(0, floorf(y0 - 1)); y <= fminf(H - 1, y1 + 1); y++) for (int x = fmaxf(0, floorf(x0 - 1)); x <= fminf(W - 1, x1 + 1); x++) {
      float px = x + .5f, py = y + .5f;
      float a = ((q[3] - q[5]) * (px - q[4]) + (q[4] - q[2]) * (py - q[5])) / d, b = ((q[5] - q[1]) * (px - q[4]) + (q[0] - q[4]) * (py - q[5])) / d, c = 1 - a - b;
      float m = fminf(a, fminf(b, c)), e = -0.7f / sqrtf(fabsf(d) + 1e-6f);
      long k = (long)y * W + x;
      if (m < e || (id[k] >= 0 && m < 0)) continue;
      a = fmaxf(a, 0); b = fmaxf(b, 0); c = fmaxf(c, 0); m = a + b + c;
      id[k] = t; bar[k * 3] = a / m; bar[k * 3 + 1] = b / m; bar[k * 3 + 2] = c / m;
    }
  }
}
