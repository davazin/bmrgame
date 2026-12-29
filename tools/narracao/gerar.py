"""Grava as falas do catálogo com a voz neural Kokoro e as embute no jogo (window.BMR_VOZ).

Só gera o que ainda não está no HTML; falas cujo texto mudou ou sumiu são removidas.
Para refazer tudo, use --refazer.

  pip install kokoro-onnx soundfile        (e ffmpeg com libopus no PATH)
  modelos: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  python gerar.py ../../oncokit.html catalogo.json --modelos <pasta com kokoro-v1.0.onnx e voices-v1.0.bin>
"""
import argparse
import base64
import io
import json
import os
import re
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

# mesmas vozes do OncoSafe
VOZES = {'pt': ('pf_dora', 'pt-br'), 'en': ('af_heart', 'en-us'), 'es': ('ef_dora', 'es')}
VELOCIDADE = 1.05
INICIO = '<!-- [VOZ] narração gravada (gerada offline, voz neural Kokoro): chave = hash(idioma|texto) -->\n<script>window.BMR_VOZ='
FIM = ';</script>\n<!-- [VOZ] fim -->\n'

# como falar siglas, números e nomes que a voz leria errado (o texto na tela não muda)
FALA = {
    'pt': [(r'SF 0,9%', 'soro fisiológico zero vírgula nove por cento'), (r'90°', 'noventa graus'), (r'30°', 'trinta graus'),
           (r'\bA/X', 'A ou X'), (r'\bB ?/ ?Y', 'B ou Y'), (r'OncoKit', 'Onco Kit'), (r'OncoSafe', 'Onco Sêife'),
           (r'SafeStep', 'Sêife Stép'), (r'BMR Medical', 'B M R Médical'), (r'\bflush\b', 'flâsh'), (r'GRIP|\bgrip\b', 'gríp'), (r' \+ ', ' mais ')],
    'en': [(r'0\.9%', 'zero point nine percent'), (r'90°', 'ninety degrees'), (r'30°', 'thirty degrees'),
           (r'\bA/X', 'A or X'), (r'\bB ?/ ?Y', 'B or Y'), (r'OncoKit', 'Onco Kit'), (r'OncoSafe', 'Onco Safe'),
           (r'SafeStep', 'Safe Step'), (r'BMR', 'B M R'), (r'\bID\b', 'I D'), (r' \+ ', ' plus ')],
    'es': [(r'SF 0,9%', 'suero fisiológico cero coma nueve por ciento'), (r'90°', 'noventa grados'), (r'30°', 'treinta grados'),
           (r'\bA/X', 'A o X'), (r'\bB ?/ ?Y', 'B o Y'), (r'OncoKit', 'Onco Kit'), (r'OncoSafe', 'Onco Séif'),
           (r'SafeStep', 'Séif Step'), (r'BMR Medical', 'B M R Médical'), (r'\bflush\b', 'flash'), (r' \+ ', ' más ')],
}
# quebras de linha do painel viram espaço no catálogo: devolve a pausa antes da frase seguinte
PAUSA = re.compile(r'(?<=[\w)]) (?=(?:Segura|Aperta|Peças|Fecha|Move|Puxa|Aciona|Analógico direito|Holds|Presses|Small|Closes|Moves|Pulls|Works|Right stick|Sujeta|Aprieta|Piezas|Cierra|Mueve|Tira|Acciona|Joystick derecho)\b)')


def texto_falado(idioma, texto):
    texto = PAUSA.sub('. ', texto)
    for padrao, fala in FALA[idioma]:
        texto = re.sub(padrao, fala, texto)
    texto = re.sub(r'\b[A-ZÇÃÁÉÍÓÚ]{3,}\b', lambda m: m[0].lower(), texto)      # GATILHO → gatilho (não soletrar)
    texto = re.sub(r' ?\(', ', ', texto)
    texto = re.sub(r'\)(?=[.,:;!?])', '', texto).replace(')', ',').rstrip(' ,')
    return texto if texto[-1] in '.!?' else texto + '.'


def gravar(idioma, itens, modelos, nucleos):
    import onnxruntime
    import soundfile
    from kokoro_onnx import Kokoro
    opcoes = onnxruntime.SessionOptions()
    opcoes.intra_op_num_threads = nucleos          # os idiomas rodam juntos: sem limite, disputam os mesmos núcleos
    sessao = onnxruntime.InferenceSession(str(modelos / 'kokoro-v1.0.onnx'), opcoes, providers=['CPUExecutionProvider'])
    kokoro = Kokoro.from_session(sessao, str(modelos / 'voices-v1.0.bin'))
    voz, codigo = VOZES[idioma]
    saida = {}
    for item in itens:
        som, taxa = kokoro.create(texto_falado(idioma, item['text']), voice=voz, speed=VELOCIDADE, lang=codigo)
        wav = io.BytesIO()
        soundfile.write(wav, som, taxa, format='WAV')
        opus = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-c:a', 'libopus', '-b:a', '24k', '-ac', '1', '-f', 'ogg', '-'],
                              input=wav.getvalue(), capture_output=True, check=True).stdout
        saida[item['key']] = base64.b64encode(opus).decode()
    return saida


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('html', type=Path)
    ap.add_argument('catalogo', type=Path)
    ap.add_argument('--modelos', type=Path, required=True)
    ap.add_argument('--refazer', action='store_true')
    args = ap.parse_args()

    with open(args.html, encoding='utf-8', newline='') as f:
        html = f.read()
    itens = json.loads(args.catalogo.read_text(encoding='utf-8'))
    atuais = {}
    if INICIO in html:
        antes, resto = html.split(INICIO, 1)
        bloco, depois = resto.split(FIM, 1)
        atuais, html = json.loads(bloco), antes + depois
    clipes = {} if args.refazer else {i['key']: atuais[i['key']] for i in itens if i['key'] in atuais}

    faltam = {l: [i for i in itens if i['lang'] == l and i['key'] not in clipes] for l in VOZES}
    faltam = {l: v for l, v in faltam.items() if v}
    if faltam:
        nucleos = max(1, (os.cpu_count() or 1) // len(faltam))
        with ProcessPoolExecutor(len(faltam)) as pool:
            for novos in pool.map(gravar, faltam, faltam.values(), [args.modelos] * len(faltam), [nucleos] * len(faltam)):
                clipes.update(novos)

    corpo, fecho = html.rsplit('</body>', 1)
    ordenado = {i['key']: clipes[i['key']] for i in itens}
    with open(args.html, 'w', encoding='utf-8', newline='') as f:
        f.write(corpo + INICIO + json.dumps(ordenado, separators=(',', ':')) + FIM + '</body>' + fecho)
    print(f'{len(ordenado)} falas no jogo, {sum(map(len, faltam.values()))} geradas agora, {sum(map(len, ordenado.values())) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
