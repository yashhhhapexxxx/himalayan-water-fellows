"""get.py name[:res] ...  : Poly Haven CC0 files into ph/<name>/"""
import json,sys,urllib.request,os,concurrent.futures as cf
H={'User-Agent':'texture-fetch'}
def j(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H)))
def dl(u,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    d=urllib.request.urlopen(urllib.request.Request(u,headers=H)).read(); open(p,'wb').write(d)
jobs=[]; MODELS=j('https://api.polyhaven.com/assets?t=models')
for a in sys.argv[1:]:
    n,_,res=a.partition(':'); f=j('https://api.polyhaven.com/files/'+n)
    if 'gltf' in f and n in MODELS:
        g=f['gltf'][res or '1k']['gltf']; jobs.append((g['url'],f'ph/{n}/{n}.gltf'))
        jobs+=[(v['url'],f'ph/{n}/{k}') for k,v in g['include'].items()]
    elif 'hdri' in f: jobs.append((f['hdri'][res or '2k']['hdr']['url'],f'ph/{n}/{n}.hdr'))
    else:
        for k,s in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp')):
            if k not in f: print('no',k,n); continue
            r=f[k][res or '2k']; ext='jpg' if 'jpg' in r else 'png'; jobs.append((r[ext]['url'],f'ph/{n}/{s}.{ext}'))
with cf.ThreadPoolExecutor(8) as e: list(e.map(lambda x:dl(*x),jobs))
