"""Esculturas que no salen de una fórmula simple: cabeza de lobo, máscara de calavera y máscara de zorro.

Se generan una vez con el escultor de tools/models y se guardan en esculturas.npz, que es lo que lee Blender.
    python3 tools/blender/esculturas.py
"""

import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "models"))
import fast_simplification  # noqa: E402
from sculpt import box, cone, curve, ell, fbm, smin  # noqa: E402
from skimage.measure import marching_cubes  # noqa: E402


def espejo(f):
    return lambda p: np.minimum(f(p), f(p * np.array([-1, 1, 1], p.dtype)))


def une(fs, k=0.02):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            d = smin(d, g(p), k)
        return d

    return f


def corta(a, b, k=0.004):
    return lambda p: -smin(-a(p), b(p), k)


def malla(f, lo, hi, res, tris):
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / res).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * res for i in range(3)], indexing="ij"), -1).reshape(-1, 3).astype(np.float32)
    d = np.concatenate([f(g[i : i + 200000]) for i in range(0, len(g), 200000)]).reshape(n)
    v, t, _, _ = marching_cubes(d, 0, spacing=(res,) * 3)
    v = v + lo
    v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=tris)
    a, b, c = v[t[0]]
    vol = np.einsum("ij,ij->i", v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum()
    return v, (t if vol > 0 else t[:, ::-1])


def lobo():
    """de frente a +Z, origen en la nuca, unos 26 cm"""
    craneo = une([ell((0, 0.02, 0.0), (0.062, 0.055, 0.075)), ell((0, 0.03, 0.06), (0.05, 0.036, 0.05)), espejo(ell((0.036, 0.0, 0.05), (0.028, 0.03, 0.045)))], 0.03)
    morro = une([cone((0, 0.012, 0.07), (0, 0.008, 0.165), 0.043, 0.029), cone((0, -0.018, 0.07), (0, -0.014, 0.15), 0.03, 0.019), ell((0, 0.024, 0.186), (0.016, 0.012, 0.013))], 0.014)
    ceja = espejo(cone((0.018, 0.046, 0.088), (0.046, 0.05, 0.062), 0.011, 0.012))
    oreja = espejo(cone((0.042, 0.056, 0.0), (0.062, 0.128, -0.012), 0.032, 0.006, (1, 1, 0.5)))
    f = une([craneo, morro, ceja, oreja], 0.016)
    f = corta(f, espejo(ell((0.031, 0.031, 0.094), (0.011, 0.008, 0.012))))
    f = corta(f, une([espejo(cone((0.006, -0.012, 0.18), (0.034, -0.016, 0.09), 0.0035, 0.004))], 0.004))
    colm = espejo(cone((0.013, -0.012, 0.166), (0.014, -0.036, 0.168), 0.0045, 0.0008))
    g = lambda p: f(p) + 0.0045 * fbm(p * np.array([95, 95, 34], p.dtype), 3, 3) * np.clip((0.13 - p[:, 2]) / 0.05, 0, 1)
    v, t = malla(lambda p: np.minimum(g(p), colm(p)), (-0.09, -0.07, -0.1), (0.09, 0.14, 0.21), 0.0028, 4200)
    return v, t


def calavera():
    """cráneo sin mandíbula inferior suelta, para cubrir la cara. Origen entre los ojos; mira a +Z"""
    c = une(
        [
            ell((0, 0.05, -0.055), (0.086, 0.09, 0.1)),
            espejo(ell((0.05, -0.025, 0.012), (0.024, 0.017, 0.032))),
            ell((0, -0.055, 0.02), (0.045, 0.035, 0.034)),
            espejo(cone((0.012, 0.022, 0.042), (0.06, 0.018, 0.016), 0.014, 0.013)),
            espejo(cone((0.055, -0.03, -0.01), (0.05, -0.1, -0.005), 0.018, 0.016)),
            cone((0, 0.024, 0.05), (0, -0.026, 0.058), 0.012, 0.011),
            cone((0.03, -0.112, 0.022), (-0.03, -0.112, 0.022), 0.017, 0.017),
        ],
        0.018,
    )
    c = corta(c, espejo(ell((0.0375, -0.002, 0.044), (0.0215, 0.021, 0.034), (0, 0.25, -0.12))), 0.003)
    c = corta(c, espejo(cone((0.006, -0.034, 0.066), (0.0085, -0.05, 0.062), 0.0055, 0.0075)), 0.002)
    c = corta(c, box((0, -0.02, -0.11), (0.066, 0.13, 0.095), (0, 0, 0), 0.03), 0.01)
    ds = []
    for i in range(-4, 5):
        x = i * 0.0098
        z = 0.056 - 7.0 * x * x
        ds += [cone((x, -0.072, z), (x * 0.97, -0.089, z + 0.001), 0.0062, 0.0054), cone((x, -0.112, z - 0.004), (x * 0.97, -0.094, z), 0.0058, 0.005)]
    dientes = une(ds, 0.0012)
    return malla(lambda p: np.minimum(c(p), dientes(p)), (-0.11, -0.15, -0.17), (0.11, 0.155, 0.08), 0.0026, 5200)


def zorro():
    """máscara de zorro: concha de 5 mm. Origen entre los ojos; mira a +Z"""
    f = une(
        [
            ell((0, 0.01, -0.045), (0.079, 0.098, 0.078)),
            cone((0, -0.03, 0.02), (0, -0.052, 0.082), 0.03, 0.011),
            espejo(ell((0.038, -0.02, 0.008), (0.026, 0.024, 0.02))),
            espejo(cone((0.042, 0.066, -0.022), (0.066, 0.168, -0.036), 0.036, 0.007, (1, 1, 0.4))),
            espejo(cone((0.014, 0.026, 0.034), (0.052, 0.045, 0.006), 0.006, 0.005)),
        ],
        0.02,
    )
    concha = corta(f, lambda p: f(p) + 0.006, 0.002)
    ojo = espejo(une([cone((0.022, -0.002, 0.07), (0.022, -0.002, -0.03), 0.0065, 0.0065), cone((0.034, 0.004, 0.07), (0.034, 0.004, -0.03), 0.0085, 0.0085), cone((0.049, 0.013, 0.07), (0.049, 0.013, -0.03), 0.005, 0.005)], 0.008))
    concha = corta(concha, ojo, 0.002)
    atras = box((0, 0, -0.14), (0.2, 0.3, 0.095), (0, 0, 0), 0.002)
    concha = corta(concha, atras, 0.002)
    nariz = ell((0, -0.044, 0.09), (0.0085, 0.0065, 0.006))
    return malla(lambda p: np.minimum(concha(p), nariz(p)), (-0.1, -0.12, -0.06), (0.1, 0.17, 0.11), 0.0024, 4200)


if __name__ == "__main__":
    out = {}
    for f in (lobo, calavera, zorro):
        v, t = f()
        out[f.__name__ + "_v"], out[f.__name__ + "_f"] = v.astype(np.float32), t.astype(np.int32)
        print(f.__name__, len(v), len(t), v.min(0).round(3), v.max(0).round(3))
    np.savez_compressed(os.path.join(AQUI, "esculturas.npz"), **out)
