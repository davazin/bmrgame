import re, subprocess, os, hashlib
# Gera ../../index.html (menu BMR VR Games) a partir de index.tpl.html: logo e ícones do commit 683af3a e o tamanho atual dos jogos.
# Também grava a versão do menu (index.html e sala/versao.txt), que faz o navegador pegar a sala nova. Rode depois de "npm run sala"
# e sempre que oncosafe.html ou oncokit.html mudarem de tamanho:  python3 tools/menu/gerar-index.py
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
src=subprocess.run(['git','-C',ROOT,'show','683af3a:oncosafe.html'],capture_output=True,text=True).stdout
logo=re.search(r"const BMR_LOGO = '([^']*)'",src).group(1)
svgs=re.findall(r'<span class="gArt">(<svg.*?</svg>)',src)
bs=os.path.getsize(os.path.join(ROOT,'oncosafe.html')); bk=os.path.getsize(os.path.join(ROOT,'oncokit.html')); bg=os.path.getsize(os.path.join(ROOT,'sling.html'))
mb=lambda b: '≈ ' + (f"{b/1048576:.0f}" if b>=10485760 else f"{b/1048576:.1f}".replace('.',',')) + ' MB'
t=open(os.path.join(HERE,'index.tpl.html')).read()
for a,b in [('__LOGO__',logo),('__SVG_SAFE__',svgs[0]),('__SVG_KIT__',svgs[1]),('__BYTES_SAFE__',str(bs)),('__BYTES_KIT__',str(bk)),('__BYTES_SLING__',str(bg)),('__MB_SAFE__',mb(bs)),('__MB_KIT__',mb(bk))]:
    t=t.replace(a,b)
v=hashlib.sha256(t.encode()+open(os.path.join(ROOT,'sala','sala.js'),'rb').read()).hexdigest()[:12]
t=t.replace('__VERSION__',v); open(os.path.join(ROOT,'sala','versao.txt'),'w').write(v+'\n')
assert '__' not in re.sub(r'__bmr\w*|__proto__','',t) or print([m for m in re.findall(r'__[A-Z_]+__',t)])
open(os.path.join(ROOT,'index.html'),'w').write(t); print(len(t), bs, bk)
