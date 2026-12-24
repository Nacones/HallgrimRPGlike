"""GLB de cada Anomalia para Blender / Unreal: jerarquia de nodos con nombre, color por vertice y materiales con nombre. Lee /tmp/an5_<id>.pkl (lo deja anomalias5_build.py)."""

import sys, os, json, struct, pickle, numpy as np

OD = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'art/anomalies'
)
os.makedirs(OD, exist_ok=True)
# nombre: rugosidad, metal, emision, doble cara
MT = dict(
    roca=(0.88, 0, None),
    mascara=(0.85, 0, None),
    rueda=(0.9, 0, None),
    hierro=(0.55, 0.65, None),
    madera=(0.92, 0, None),
    hueso=(0.6, 0, None),
    tela=(0.97, 0, None),
    pluma=(0.42, 0.05, None),
    luz=(0.4, 0, [0.45, 0.18, 1.0]),
    venda=(0.4, 0, [0.50, 0.24, 1.0]),
)
for id in sys.argv[1:] or ['morghat', 'silvara', 'vharos', 'oskael', 'bael']:
    d = pickle.load(open(f'/tmp/an5_{id}.pkl', 'rb'))
    J, par = d['J'], d['par']
    B = bytearray()
    bv = []
    ac = []
    mats = sorted({r[2] for r in d['raw']})
    meshes = []

    def add(a, ct, ty, tg, mm=False):
        while len(B) % 4:
            B.append(0)
        bv.append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=tg))
        B.extend(a.tobytes())
        q = dict(
            bufferView=len(bv) - 1,
            componentType=ct,
            count=len(a) if a.ndim > 1 else a.size,
            type=ty,
        )
        if mm:
            q.update(min=[float(x) for x in a.min(0)], max=[float(x) for x in a.max(0)])
        ac.append(q)
        return len(ac) - 1

    names = list(J)
    ix = {n: i + 1 for i, n in enumerate(names)}
    nodes = [dict(name=d['nombre'].split(',')[0], children=[])] + [None] * len(names)
    for n in names:
        p = par.get(n)
        o = np.asarray(J[n], float) - (np.asarray(J[p], float) if p else 0)
        nodes[ix[n]] = dict(name=n, translation=[round(float(x), 5) for x in o], children=[])
    for n in names:
        nodes[ix[par[n]] if par.get(n) else 0]['children'].append(ix[n])
    for key, b, mat, v, n, f, C, X in d['raw']:
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        at = dict(
            POSITION=add(v.astype('<f4'), 5126, 'VEC3', 34962, True),
            NORMAL=add(n.astype('<f4'), 5126, 'VEC3', 34962),
        )
        if MT[mat][2] is None:
            at['COLOR_0'] = add(np.c_[C, np.ones(len(C))].astype('<f4'), 5126, 'VEC4', 34962)
        meshes.append(
            dict(
                name=f'{b}_{mat}',
                primitives=[
                    dict(
                        attributes=at,
                        indices=add(f.astype('<u4').ravel(), 5125, 'SCALAR', 34963),
                        material=mats.index(mat),
                    )
                ],
            )
        )
        nodes.append(dict(name=f'{b}_{mat}', mesh=len(meshes) - 1))
        nodes[ix[b]]['children'].append(len(nodes) - 1)
    for q in nodes:
        if not q.get('children', 1):
            q.pop('children')
    M = []
    for m in mats:
        r, me, e = MT[m]
        q = dict(
            name=f'M_{m}',
            doubleSided=m == 'tela',
            pbrMetallicRoughness=dict(
                baseColorFactor=[1, 1, 1, 1] if e is None else e + [1],
                roughnessFactor=r,
                metallicFactor=me,
            ),
        )
        if e:
            q.update(
                emissiveFactor=e,
                extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=6)),
            )
        M.append(q)
    while len(B) % 4:
        B.append(0)
    js = json.dumps(
        dict(
            asset=dict(version='2.0', generator='Hallgrim anomalias5_glb.py'),
            extensionsUsed=['KHR_materials_emissive_strength'],
            scene=0,
            scenes=[dict(nodes=[0])],
            nodes=nodes,
            meshes=meshes,
            materials=M,
            accessors=ac,
            bufferViews=bv,
            buffers=[dict(byteLength=len(B))],
        ),
        separators=(',', ':'),
        ensure_ascii=False,
    ).encode()
    js += b' ' * (-len(js) % 4)
    fn = f'{OD}/{id}.glb'
    with open(fn, 'wb') as o:
        o.write(
            struct.pack('<4sIIII', b'glTF', 2, 28 + len(js) + len(B), len(js), 0x4E4F534A)
            + js
            + struct.pack('<II', len(B), 0x004E4942)
            + B
        )
    print(id, os.path.getsize(fn) // 1024, 'KB', len(names), 'huesos', len(meshes), 'mallas')
