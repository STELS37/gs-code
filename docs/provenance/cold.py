"""Five historical seed ELF -> today's semantic GS assembler -> historical P3, no initial P2/P3/packed emitter/binary atlas."""
from pathlib import Path
import hashlib,json,subprocess,sys
D=Path(__file__).resolve().parent
repo,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert out.is_dir() and not any(out.iterdir())
rev='0ae631201e4fffd665129b636ac559137c29d8ab'
n=['native-'+q+'-linux.elf' for q in ['source-inventory-builder','source-inventory-resolver','record-projector','record-emitter','record-elf-linker']]
B=['bwrap','--unshare-all','--die-with-parent','--new-session','--clearenv','--setenv','PATH','','--dev','/dev']
system={'/busybox':'/usr/bin/busybox','/lib64/ld-linux-x86-64.so.2':'/lib64/ld-linux-x86-64.so.2','/lib/x86_64-linux-gnu/libc.so.6':'/lib/x86_64-linux-gnu/libc.so.6','/lib/x86_64-linux-gnu/libresolv.so.2':'/lib/x86_64-linux-gnu/libresolv.so.2'}
def data(p):b=p.read_bytes();return {'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
def write(p,b):p.write_bytes(b);return p
def git(rev,f):return subprocess.check_output(['git','-C',repo,'show',rev+':'+f])
a=write(out/'atlas.gs',git(rev,'src/selfhost/record-instruction-atlas.gs'));profile=write(out/'rawlink.gs',git(rev,'selfhost-pure-gs/src/record-elf-linker.gs')+(D/'raw-profile.gs').read_bytes())
files={'/src/atlas.gs':a,'/src/rawlink.gs':profile,'/src/assemble.gs':D/'assemble.gs','/src/p3.gsa':D/'p3.gsa','/genesis.sh':D/'cold-transport.sh'}
R={'target_rev':rev,'system_inputs':{k:data(Path(h))for k,h in system.items()},'sources':{k:data(p)for k,p in files.items()},'runs':{}}
for rev,tag in [('9bfe06902e3bbbe72d1c10c37289565759663dbd','95'),('885e97c45c08fc4c0015c667fca2ded2aa2b3d77','99')]:
 d=out/tag;d.mkdir();sd=d/'seed';sd.mkdir();res=d/'out';res.mkdir()
 for k in n:write(sd/k,git(rev,'selfhost-pure-gs/gen/'+k)).chmod(0o500)
 q=B+['--tmpfs','/tmp','--ro-bind',sd,'/seed','--dir','/src','--bind',res,'/out']
 for k,f in {**system,**files}.items():q+=['--ro-bind',f,k]
 ret=subprocess.run(q+['/busybox','ash','/genesis.sh'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=140)
 if ret.returncode:raise RuntimeError((tag,ret.returncode,ret.stderr.decode()[-1500:]))
 full={p.name:data(p)for p in res.iterdir()};assert full['p3']['sha256']=='112e7f4038493680dc1eeef99175e684ebe258f8ae0ff5d5bcb339f1847301fc' and full['as']['sha256']=='381378da7278beaf0ade1c93715993caceb348a4a1b443e48c19c0e941983a1f'
 R['runs'][tag]={'seed_rev':rev,'seed':{p.name:data(p)for p in sd.iterdir()},'seed_bytes':sum(p.stat().st_size for p in sd.iterdir()),'outputs':full};print('PASS',tag,R['runs'][tag]['seed_bytes'],flush=True)
R['status']='PASS_FIVE_OLDER_PROJECT_SEEDS_AND_TEXT_DIRECT_TO_SEMANTIC_P3_WITH_BUSYBOX_BOOTSTRAP_TRANSPORT'
(out/'cold-receipt.json').write_text(json.dumps(R,sort_keys=True,indent=2)+'\n')
