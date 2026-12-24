"""Voces de los ecos: script.py -> src/assets/voices/<sala>/<verso>.mp3 y src/story/verses.js. Supertonic 3 (Supertone, OpenRAIL-M; int8 de sherpa-onnx), sin red. Modelos en /tmp/voz."""

import json, os, subprocess, sys, re, hashlib, numpy as np, soundfile as sf
from scipy.signal import lfilter, butter, sosfilt, fftconvolve, resample_poly

os.chdir(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path[:0] = ['tools/story', '/tmp/voz']
from script import *

SR = 44100
OUT = '/tmp/voz/dios'
os.makedirs(OUT, exist_ok=True)
SID = {K: 6, L: 2, H: 1}
# modo: velocidad, tono (semitonos), alcance del tono, ganancia dB, capa susurrada, pausa final, aire de la voz
M = dict(
    grave=(0.86, -0.6, 1.05, 0, 0.10, 0.75),
    llano=(0.90, 0, 1.10, 0, 0.12, 0.65),
    tierno=(0.84, 0.2, 1.18, -1.5, 0.20, 0.80),
    susurro=(0.80, -0.3, 0.85, -3, 0.62, 0.95),
    espanto=(0.92, 0.9, 1.38, 1.5, 0.16, 0.70),
    ruego=(0.88, 1.0, 1.35, 0.5, 0.24, 0.80),
    frio=(0.82, -1.1, 0.70, -1, 0.14, 0.90),
    llanto=(0.80, 0.6, 1.30, -1, 0.34, 1.0),
    hijo=(0.86, 3.6, 1.15, -3, 0.42, 1.5),
)


# seseo latino: el modelo lee letras, asi que se escribe como suena
def lat(t):
    t = (
        t.replace('Hallgrim', 'Jálgrim')
        .replace('Ebbe', 'Ebe')
        .replace('Chronos', 'Cronos')
        .replace('Kālī', 'Cali')
    )
    t = re.sub(r'[zZ](?=[aeiouáéíóú])', lambda m: 'S' if m[0] == 'Z' else 's', t)
    t = re.sub(r'c(?=[eiéí])', 's', t)
    t = re.sub(r'C(?=[eiéí])', 'S', t)
    t = re.sub(r'z\b', 's', t)
    return re.sub(r'ss', 's', t)


def psola(x, semis, rango):
    import parselmouth
    from parselmouth.praat import call

    s = parselmouth.Sound(x.astype(float), SR)
    m = call(s, 'To Manipulation', 0.01, 55, 380)
    p = call(m, 'Extract pitch tier')
    n = call(p, 'Get number of points')
    if n < 3:
        return x
    med = call(p, 'Get quantile' if 0 else 'Get mean (points)', 0, 0)
    call(p, 'Formula', f'{med}*2^({semis}/12)*(self/{med})^{rango}')
    call([m, p], 'Replace pitch tier')
    y = call(m, 'Get resynthesis (overlap-add)').values[0]
    return y.astype(np.float32)


def susurra(x):
    """capa de aliento: el espectro de la voz sobre ruido"""
    n, h = 1024, 256
    w = np.hanning(n)
    X = np.pad(x, (n, n))
    y = np.zeros(len(X) + n)
    r = np.random.default_rng(3).standard_normal(len(X) + n)
    for i in range(0, len(X) - n, h):
        S = np.abs(np.fft.rfft(X[i : i + n] * w))
        c = np.fft.irfft(np.log(S + 1e-5))
        c[40:-40] = 0
        E = np.exp(np.fft.rfft(c).real)
        y[i : i + n] += np.fft.irfft(E * np.exp(1j * np.angle(np.fft.rfft(r[i : i + n] * w)))) * w
    y = y[n : n + len(x)]
    y = sosfilt(butter(2, 900, 'high', fs=SR, output='sos'), y)
    return (y / (np.abs(y).max() + 1e-6) * np.abs(x).max()).astype(np.float32)


def octava(x):
    from pedalboard import Pedalboard, PitchShift, LowpassFilter

    return Pedalboard([PitchShift(-12), LowpassFilter(420)])(x.astype(np.float32), SR)


def ese(x, r=1.28):
    """la ese latina suena mas alta que la castellana: en las tramas de siseo estira el espectro agudo hacia arriba"""
    n, h = 1024, 256
    w = np.hanning(n)
    X = np.pad(x, (n, n))
    y = np.zeros(len(X))
    f = np.arange(n // 2 + 1) * SR / n
    src = np.where(f < 2400, f, 2400 + (f - 2400) / r) * n / SR
    ii = np.clip(src.astype(int), 0, n // 2 - 1)
    fr = src - ii
    hf = f > 2600
    for i in range(0, len(X) - n, h):
        S = np.fft.rfft(X[i : i + n] * w)
        P = np.abs(S) ** 2
        m = np.clip((P[hf].sum() / (P.sum() + 1e-9) - 0.55) / 0.2, 0, 1)
        if m > 0:
            A = np.abs(S)
            A2 = A[ii] * (1 - fr) + A[ii + 1] * fr
            S = (A * (1 - m) + A2 * m) * np.exp(1j * np.angle(S))
        y[i : i + n] += np.fft.irfft(S) * w
    return (y[n : n + len(x)] / 1.5).astype(np.float32)


rng = np.random.default_rng(9)
n = int(SR * 3.4)
t_ = np.arange(n) / SR
IR = np.stack(
    [
        sosfilt(butter(1, [160, 3600], 'band', fs=SR, output='sos'), rng.standard_normal(n))
        * np.exp(-t_ * 2.1)
        * np.minimum(1, t_ / 0.03)
        for _ in range(2)
    ]
)
IR /= np.sqrt((IR**2).sum(1, keepdims=True))
REHECHO = {
    'umbral',
    'cripta',
    'reloj',
    'fragua',
    'lecho',
    'vacio',
    'antesala',
    'mesa',
    'final',
}  # escenas grabadas eligiendo la toma que mejor se entiende
_R = None


def claro(x, t):
    """0..1: cuanto de la frase entiende un reconocedor de voz"""
    global _R
    import sherpa_onnx, difflib, unicodedata

    if _R is None:
        d = '/tmp/voz/sherpa-onnx-whisper-small/small'
        _R = sherpa_onnx.OfflineRecognizer.from_whisper(
            encoder=d + '-encoder.int8.onnx',
            decoder=d + '-decoder.int8.onnx',
            tokens=d + '-tokens.txt',
            language='es',
            num_threads=2,
        )
    n = lambda s: re.sub(
        r'[^a-z ]',
        '',
        unicodedata.normalize('NFD', s.lower())
        .encode('ascii', 'ignore')
        .decode()
        .replace('ce', 'se')
        .replace('ci', 'si')
        .replace('z', 's')
        .replace('v', 'b')
        .replace('h', ''),
    )
    y = resample_poly(
        np.concatenate([np.zeros(12000, np.float32), x, np.zeros(16000, np.float32)]), 160, 441
    ).astype(np.float32)
    q = _R.create_stream()
    q.accept_waveform(16000, y)
    _R.decode_stream(q)
    return difflib.SequenceMatcher(None, n(t).strip(), n(q.result.text).strip()).ratio()


def boca(q, t, modo, fino=False):
    import st

    sp, pt, ra, db, ws, pa = M[modo]
    A = []
    oc = 0.42
    if fino and q == K:
        ws *= 0.6
        oc = 0.26
        ra = 1 + (ra - 1) * 0.6
    for s in re.findall(r'[^.?:]+[.?:]+', lat(t)):  # frase a frase: cada punto respira
        s = s.strip()
        b = None
        for k in range(
            5 if fino else 1 if len(s) < 9 else 2
        ):  # se queda la toma con mas vida en el tono
            x, sr = st.say(s, SID[q], sp * (0.92 if len(s) < 14 else 1), 14)
            if sr != SR:
                x = resample_poly(x, SR, sr).astype(np.float32)
            i = np.where(np.abs(x) > 0.012)[0]
            if len(i):
                x = x[max(0, i[0] - 600) : i[-1] + 2600]
            import parselmouth

            f = parselmouth.Sound(x.astype(float), SR).to_pitch().selected_array['frequency']
            f = f[f > 0]
            v = np.std(np.log2(f)) if len(f) > 4 else 0
            v = v if v < 0.42 else 0.1
            if fino:
                v = claro(x, s) + v * 0.25
            if b is None or v > b[0]:
                b = (v, x)
        A += [b[1], np.zeros(int(SR * (0.30 + 0.5 * max(0, 0.9 - sp) * 2)), np.float32)]
    x = np.concatenate(A[:-1])
    x = ese(x) if q == K else x
    x = psola(x, pt + (-1.4 if q == K else -0.4 if q == L else 0), ra)
    x /= np.abs(x).max() + 1e-6
    a = susurra(x)
    y = x * (1 - 0.45 * ws) + np.roll(a, int(0.012 * SR)) * ws * 0.75
    if q == K:
        y = y + octava(x)[: len(y)] * oc
    elif q == L:
        y = (
            y + 0.16 * psola(x, -5 if modo != 'susurro' else 0, 0.9)[: len(y)]
            if len(psola(x, -5, 0.9)) >= len(y)
            else y
        )
    return y / (np.abs(y).max() + 1e-6) * 10 ** (db / 20) * 0.7, pa


if __name__ == '__main__':
    HI = {}
    tot = 0
    solo = sys.argv[1:]
    for id, P in G.items():
        HI[id] = {}
        for key, V in P.items():
            tag = hashlib.md5(
                (
                    json.dumps(V)
                    + json.dumps(M)
                    + str(SID)
                    + 'v5'
                    + ('fino' if id in REHECHO else '')
                ).encode()
            ).hexdigest()
            f = f'{OUT}/{id}_{key}'
            if not (os.path.exists(f + '.json') and json.load(open(f + '.json'))['tag'] == tag):
                mix = []
                T = []
                c = 0.15
                for q, t, m in V:
                    y, pa = boca(q, t, m, id in REHECHO)
                    T.append([round(c, 2), round(len(y) / SR, 2)])
                    mix.append((int(c * SR), y, -0.28 if q == K else 0.28 if q == L else 0))
                    c += len(y) / SR + pa
                N = int((c + 2.6) * SR)
                dry = np.zeros((2, N))
                for i, y, p in mix:
                    dry[0, i : i + len(y)] += y * np.sqrt((1 - p) / 2)
                    dry[1, i : i + len(y)] += y * np.sqrt((1 + p) / 2)
                wet = np.stack([fftconvolve(dry[j], IR[j])[:N] for j in (0, 1)])
                d2 = np.zeros_like(dry)
                k = int(0.31 * SR)
                d2[:, k:] = dry[::-1, :-k] * 0.16
                S = dry + d2 + wet * 0.34
                sf.write(f + '.wav', (S / np.abs(S).max() * 0.8).T, SR)
                subprocess.run(
                    [
                        'ffmpeg',
                        '-y',
                        '-loglevel',
                        'error',
                        '-i',
                        f + '.wav',
                        '-af',
                        'highpass=f=45,equalizer=f=140:t=q:w=1:g=2.5,equalizer=f=2900:t=q:w=1.3:g=2,acompressor=threshold=-22dB:ratio=2.2:attack=12:release=240,loudnorm=I=-17:TP=-1.5:LRA=11,afade=t=out:st=%.2f:d=1.2'
                        % (N / SR - 1.2),
                        '-ar',
                        '32000',
                        '-ac',
                        '2',
                        '-b:a',
                        '64k',
                        f + '.mp3',
                    ],
                    check=True,
                )
                json.dump(dict(tag=tag, T=T, d=round(N / SR, 2)), open(f + '.json', 'w'))
            I = json.load(open(f + '.json'))
            b = open(f + '.mp3', 'rb').read()
            tot += len(b)
            os.makedirs(f'src/assets/voices/{id}', exist_ok=True)
            open(f'src/assets/voices/{id}/{key}.mp3', 'wb').write(b)
            HI[id][key] = dict(
                d=I['d'], v=[dict(q=q, t=t, i=a, d=e) for (q, t, _), (a, e) in zip(V, I['T'])]
            )
            print(id, key, I['d'], flush=True)
    open('src/story/verses.js', 'w').write(
        '// El Libro de Horas: quince cantos en la voz de los ecos. Lo generan tools/story/script.py y build_voices.py junto con los audios.\nexport const PARTES = '
        + json.dumps(PARTES, ensure_ascii=False)
        + ';\nexport const CANTO = '
        + json.dumps(CANTO, ensure_ascii=False)
        + ';\nexport const HISTORIA = '
        + json.dumps(HI, ensure_ascii=False, indent=1)
        + ';\n'
    )
    print('KB', tot // 1024)
