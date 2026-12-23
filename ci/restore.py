"""Rehydrate release dependencies for CI from upstream, verifying the pinned files."""
import concurrent.futures,hashlib,json,urllib.request,sys,time,zipfile,io
from pathlib import Path
base=Path(__file__).resolve().parent.parent
root=base/'windows'
def get(url):
    for i in range(3):
        try:
            with urllib.request.urlopen(url,timeout=45) as res:return res.read()
        except Exception:
            if i==2: raise
            time.sleep(1+i)
def restore(line):
    digest,rel=line.split('  ',1)
    dest=(root/rel).resolve()
    if not dest.is_relative_to(root) or not rel.startswith('tools/'):raise ValueError('invalid path')
    if dest.suffix=='.whl':
        package,version=dest.name.split('-')[:2]
        response=json.loads(get(f'https://pypi.org/pypi/{package}/{version}/json'))
        record=next(r for r in response['urls'] if r['filename']==dest.name and r['digests']['sha256']==digest)
        url=record['url']
        if not url.startswith('https://files.pythonhosted.org/'):raise ValueError('unexpected origin')
    elif dest.suffix=='.yak':
        url='https://github.com/mcneel/RhinoAI/releases/download/plugin-v0.4.1/'+dest.name
    else: return
    data=dest.read_bytes() if dest.exists() else get(url)
    if hashlib.sha256(data).hexdigest()!=digest:raise ValueError('checksum mismatch '+rel)
    if not dest.exists():
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(data)
if __name__=='__main__':
    lines=[s for s in (root/'SHA256SUMS').read_text('utf8').splitlines() if s.endswith(('.whl','.yak'))]
    if len(lines)!=40: raise SystemExit('Missing dependency list')
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(restore,lines))
    print('39 Windows wheels + official Rhino Yak restored.')

