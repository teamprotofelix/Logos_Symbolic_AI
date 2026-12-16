"""Build the pinned local JSON pack from the supplied LOGOS language kit.
Run with the extracted kit directory and an output file outside the repo.
No download, no third-party dependencies.
"""
import argparse, hashlib, json, pathlib, subprocess, sys, tempfile
PIN='21ee17994bddf34af011fdd232fae4a3e633fadbf79c3710760481c775d0c70b'
def main():
    p=argparse.ArgumentParser()
    p.add_argument('kit',type=pathlib.Path)
    p.add_argument('output',type=pathlib.Path)
    a=p.parse_args()
    kit=a.kit.resolve()
    for line in (kit/'SHA256SUMS.txt').read_text().splitlines():
        sha,name=line.split(maxsplit=1)
        path=(kit/name).resolve()
        if not path.is_relative_to(kit) or hashlib.sha256(path.read_bytes()).hexdigest()!=sha:
            raise ValueError('source hash mismatch')
    with tempfile.TemporaryDirectory() as temp:
        folder=pathlib.Path(temp)
        subprocess.run([sys.executable,str(kit/'scripts/build_lexicon.py'),'--out',temp],check=True)
        d={k:json.loads((folder/(k+'.pack.json')).read_text()) for k in ['recognition','definition','frequency']}
        paths=sorted({r['sourcePath'] for _,rr in d['definition']['entries'] for r in rr})
        ids={x:i for i,x in enumerate(paths)}
        obj={'schema':1,'meta':{k:v['meta'] for k,v in d.items()},'paths':paths,
             'recognition':d['recognition']['entries'],
             'definitions':[[w,[[r['sourceTerm'],r['posCandidates'],r['senseId'],r['definition'],ids[r['sourcePath']]] for r in rr]] for w,rr in d['definition']['entries']],
             'ranks':[[w,[[r['sourceHeadword'],r['pos'],r['grade'],r['rank2002']] for r in rr]] for w,rr in d['frequency']['entries']]}
        data=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf-8')
        if hashlib.sha256(data).hexdigest()!=PIN:
            raise ValueError('compact pack hash mismatch')
        a.output.write_bytes(data)
if __name__=='__main__':main()
