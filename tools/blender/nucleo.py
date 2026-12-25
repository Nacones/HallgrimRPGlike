"""Enlace con nucleo.c: se compila solo la primera vez."""

import ctypes
import os
import subprocess
import tempfile

import numpy as np

_L = None


def lib():
    global _L
    if _L is None:
        c = os.path.join(os.path.dirname(os.path.abspath(__file__)), "nucleo.c")
        so = os.path.join(tempfile.gettempdir(), f"hallgrim_nucleo_{int(os.path.getmtime(c))}.so")
        if not os.path.exists(so):
            subprocess.check_call(["gcc", "-O3", "-march=native", "-ffast-math", "-shared", "-fPIC", c, "-o", so, "-lm"])
        _L = ctypes.CDLL(so)
    return _L


def _p(a, t=ctypes.c_float):
    return a.ctypes.data_as(ctypes.POINTER(t))


def ruido(P, f, oct=4, s=1, cresta=False, estira=None):
    P = np.ascontiguousarray(P if estira is None else P * np.array(estira, "f"), "f")
    o = np.empty(len(P), "f")
    lib().fbm(_p(P), ctypes.c_long(len(P)), ctypes.c_float(f), oct, ctypes.c_uint32(s), int(cresta), _p(o))
    return o


def celdas(P, f, s=1, estira=None):
    P = np.ascontiguousarray(P if estira is None else P * np.array(estira, "f"), "f")
    o = [np.empty(len(P), "f") for _ in range(3)]
    lib().celdas(_p(P), ctypes.c_long(len(P)), ctypes.c_float(f), ctypes.c_uint32(s), *map(_p, o))
    return o


def raster(uv, W, H):
    """uv: (nt,3,2) en 0..1 con v hacia arriba. Devuelve triángulo y baricéntricas por píxel"""
    q = np.ascontiguousarray(np.stack([uv[..., 0] * W, (1 - uv[..., 1]) * H], -1), "f")
    i, b = np.empty((H, W), "i4"), np.zeros((H, W, 3), "f")
    lib().raster(_p(q), ctypes.c_long(len(q)), W, H, _p(i, ctypes.c_int32), _p(b))
    return i, b
