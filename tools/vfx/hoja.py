"""Junta los fotogramas de fluido.c en la hoja del juego: 8 columnas, 24 filas.

    python3 hoja.py <carpeta con .f32> public/efectos/volumenes.webp
"""

import sys

import cv2
import numpy as np
from PIL import Image

LADO, CELDA = 192, 128
b = np.clip(np.minimum(np.arange(LADO), LADO - 1 - np.arange(LADO)) / 14 - 0.15, 0, 1)
MARCO = np.minimum.outer(b, b)[..., None]  # nada toca el borde de la celda
S = np.zeros((CELDA * 24, CELDA * 8, 4), "f")
for k, e in enumerate(("explosion", "polvo", "columna")):
    for i in range(64):
        f = np.fromfile(f"{sys.argv[1]}/{e}_{i:02d}.f32", "f").reshape(LADO, LADO, 3)
        # se reduce multiplicado por la opacidad y se rellena el color hacia fuera
        q = np.dstack([f[..., 0] * f[..., 2], f[..., 1], f[..., 2]]) * MARCO
        q = cv2.resize(cv2.GaussianBlur(q, (0, 0), 0.7), (CELDA, CELDA), interpolation=cv2.INTER_AREA)
        g = cv2.GaussianBlur(q, (0, 0), 3)
        L = np.where(q[..., 2] > 0.02, q[..., 0] / np.maximum(q[..., 2], 0.02), g[..., 0] / np.maximum(g[..., 2], 1e-3))
        y, x = (k * 8 + i // 8) * CELDA, (i % 8) * CELDA
        S[y : y + CELDA, x : x + CELDA] = np.dstack([L, q[..., 1], L * 0, q[..., 2]])
Image.fromarray((np.clip(S, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(sys.argv[2], quality=84, alpha_quality=88, method=6, exact=True)
