"""Grava as falas dos produtos em exposição na sala do menu (sala/produto-<id>-<idioma>.ogg), com a mesma voz dos jogos.

  python sala.py --modelos <pasta com kokoro-v1.0.onnx e voices-v1.0.bin>     (dependências: ver gerar.py)
"""
import argparse
import base64
import json
from pathlib import Path

from gerar import FALA, VOZES, gravar

RAIZ = Path(__file__).resolve().parents[2]
# nomes que só aparecem nestas falas
FALA['pt'] += [(r'\bport\b', 'pórt'), (r'EZmesh', 'Ízi Méch'), (r'\bsling\b', 'slíngui'), (r'\bL e R\b', 'éle e érre')]
FALA['en'] += [(r'EZmesh', 'Easy Mesh')]
FALA['es'] += [(r'EZmesh', 'Isi Mech'), (r'\bL y R\b', 'ele y erre')]

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--modelos', type=Path, required=True)
ap.add_argument('--so', nargs='*', help='grava só estas falas (ex.: heli curva); sem isto, grava todas')
args = ap.parse_args()
modelos = args.modelos
falas = json.loads((RAIZ / 'tools/menu/falas-produtos.json').read_text(encoding='utf-8'))
falas = {k: t for k, t in falas.items() if not args.so or k in args.so}
for idioma in VOZES:
    for chave, opus in gravar(idioma, [{'key': k, 'text': t[idioma]} for k, t in falas.items()], modelos, 4).items():
        destino = RAIZ / f'sala/produto-{chave}-{idioma}.ogg'
        destino.write_bytes(base64.b64decode(opus))
        print(destino.name, destino.stat().st_size)
