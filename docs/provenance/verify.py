#!/usr/bin/env python3
"""Independent cold-start harness. Never exposes Python or the checkout to GS.
Usage: python3 -B verify.py /srv/projects/gs-code SIBLING_LANE_ROOT EMPTY_OUTPUT"""
import calendar,hashlib,json,random,shutil,struct,subprocess,sys
from pathlib import Path
if len(sys.argv)!=4:raise SystemExit(__doc__)
repo,lanes,out=[Path(x).resolve() for x in sys.argv[1:]]
here=Path(__file__).resolve().parent
REV='ceb33081adc9e588e09c2b26605b75a3382cd7a6'
N=('source-inventory-builder','source-inventory-resolver','record-projector','record-emitter','record-elf-linker')
FN=['native-'+x+'-linux.elf' for x in N]
H=['f37aa10a26a80651657ccb5e46c4b68e12ada88b6c066bb719ef62cbe29acfe5','a7621d8d558966fdb6f5b3386c0ab43b4cf1741c199bbd629736081171ff9ca4','38a1947f144351d608c72f134bd3d86b5a5cdb07a9628e96fdd9b58a1271dbde','a3900a437690ffe3d7a690e8a6b29224a3b23213c23555874420f68ba4007c1f','3a55f68c40429592497d9ca4fb390417a076eab5bef210f8cf222a85ceb0715b']
SS=['8b8eb4dfaf3c01b9ee18c288f1bf95e33f35fb987235c19f038f69ebb65bede2','cf45f30cd8b8bb706fdefa73b3dd686b66f05ac1ec27f59bd989706529d3d0ae','287d68757c163a714c93a4bfae5f161d93e2a8474566a855697fb5ee7db2ed86','f16ebbcd4362c1d629d46ea1c844170884f5b07ff0fb213c913df05f0adbbec9','1dbba035dd7c2b2964e642a31bb7100ecc49e44171b5f9846b795e3265484cbe']
AT='native-record-instruction-atlas.s32'; AH='08acb4c2026bd252fecbd2f67b4dedc8f5a43fc1f8135bb35c3dca78f4e42ba4'
DR='112e7f4038493680dc1eeef99175e684ebe258f8ae0ff5d5bcb339f1847301fc'
Special='95bc40c3bd7c0c9913bac2a4ec299405747b092bcbc6fc184eb462ba2aa4588b'; Emitter='30423b4e1915e4e3aeef6e1b4d739d434a686fc765747bee8ac817d75819cdb4'
RL='14ce6ef5c7b6ef38782666e0662524af566bb16c381f901ae5667054bdc0f80c'
RM='12213fb2f344d406a7ddbd9b3fb1ee6380cb77a1325b303bcd5f22036455f0af'
S='--region-result --zero-owned'.split()
GE=['1048576,262144,0','1048576,393216,0','1048576,760000,0','2097152,1048576,0','2097152,1835016,0']
def flags(i):return ['--ordinal','-1','--regions','2','--scalars',str([2,8,0,0,0][i]),'--geo',GE[i]]+S
def check(ok,why):
 if not ok: raise RuntimeError(why)
def mkdir(p):p.mkdir(mode=0o700);return p
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def pin(p,h):check(sha(p)==h,('pin',p));return p
def run(a,**kw):return subprocess.run(list(map(str,a)),stderr=subprocess.PIPE,timeout=90,**kw)
def ok(a,**kw):
 p=run(a,**kw);check(p.returncode==0,(a,p.returncode,p.stderr[-450:]));return p
def snap(name,dst,h):
 with dst.open('xb') as f:ok(['git','-C',repo,'show',REV+':'+name],stdout=f)
 return pin(dst,h)
def copy(src,dst,h):pin(src,h);shutil.copyfile(src,dst);return pin(dst,h)
def static(p):
 b=p.read_bytes()
 check(b[:7]==b'\x7fELF\x02\x01\x01' and struct.unpack_from('<HH',b,16)==(2,62),('ELF ident',p))
 off=struct.unpack_from('<Q',b,32)[0];size,n=struct.unpack_from('<HH',b,54)
 check(size==56 and 0<n<32 and off+n*size<=len(b),('phdr',p))
 tags=[struct.unpack_from('<I',b,off+size*i)[0] for i in range(n)]
 check(1 in tags and not ({2,3}&set(tags)),('not static',p))
def fdexe(p):return B+['--ro-bind',p,'/run','/run']
def emit(exe,dst,data):
 with dst.open('xb') as f:ok(fdexe(exe),input=data,stdout=f)
 return dst
def package_inputs():
 seed=mkdir(out/'bootstrap-stages');src=mkdir(out/'sources')
 for n,fn,h,s in zip(N,FN,H,SS):
  f=snap('selfhost-pure-gs/gen/'+fn,seed/fn,h);f.chmod(0o500);static(f)
  snap('selfhost-pure-gs/src/'+n+'.gs',src/(n+'.gs'),s)
 snap('src/selfhost/record-instruction-atlas.gs',src/'atlas.gs','969b873fe3d558bbf8d30bf8fe1b5b0ab86461e4421d75dc5010231d0f00aaab')
 snap('src/stdlib/datetime.gs',src/'date.gs','74e3833065ff9cf4008dd6d422346605a8b73ce9132862fb2d3dcf1357c4e557')
 copy(lanes/'m1-seed-next/packed-record-elf-linker.gs',src/'special.gs','d8c19d8c951adea2468d8b934d0052293ecb58affb48b15ede6a365dd5c3c390')
 copy(lanes/'m1-launcher-next/p3_s1s5_driver_1m_cli_emitter.gs',src/'emitter.gs','4d9e1616f23f32aa72ba833d0a502a82d69b710f6c99f2b04b3eec251c5b32ee')
 origin=pin(lanes/'m1-next/atlas-materialize.gs','9394dcc643edf15685d7cb08e75b1207f34d7cb4afc536e0bca40764b64d8888')
 (src/'rawer.gs').write_bytes(origin.read_bytes()+(here/'raw-atlas-kernel.gs').read_bytes())
 (src/'rawlink.gs').write_bytes((src/'record-elf-linker.gs').read_bytes()+(here/'raw-atlas-profile.gs').read_bytes())
 pin(src/'rawer.gs','87333a831dabc14f5fd5b555be9a3ab22780818d2c6095fe6c11c8971799719f')
 pin(src/'rawlink.gs','af416f85bb74ad0e5ef695ec6bb5df95169a8cdb16b627347597f26789ac7b3b')
 return seed,src
check(out.is_dir() and not any(out.iterdir()),'need new empty output')
B=['bwrap','--unshare-all','--die-with-parent','--new-session','--clearenv','--setenv','PATH','','--dev','/dev']
R={'schema':'gs/pinned-five-project-seed-cold-start-v1','revision':REV,'seed':{},'sources':{},'generations':[], 'raw_cases':{},'negative_seed':{},
   'known_limits':['genesis BusyBox, ELF loader, libc, libresolv are hosted prerequisites','authoring origin of packed P3 payload remains historical Python assembler','5 seed ELFs not regenerated from a smaller non-GS foundation','not a release/product-equivalence or full GS bootstrap proof']}
seed,src=package_inputs()
R['seed']={p.name:{'bytes':p.stat().st_size,'sha256':sha(p)} for p in sorted(seed.iterdir())}
R['sources']={p.name:sha(p) for p in sorted(src.iterdir())}
BB={'/busybox':'/usr/bin/busybox','/lib64/ld-linux-x86-64.so.2':'/lib64/ld-linux-x86-64.so.2','/lib/x86_64-linux-gnu/libc.so.6':'/lib/x86_64-linux-gnu/libc.so.6','/lib/x86_64-linux-gnu/libresolv.so.2':'/lib/x86_64-linux-gnu/libresolv.so.2'}
R['genesis_system_files']={n:{'sha256':sha(Path(f)),'bytes':Path(f).stat().st_size}for n,f in BB.items()}
def cold(dest,skip=None,atlas=None):
 av=B+['--tmpfs','/tmp','--dir','/seed','--dir','/src','--ro-bind',here/'genesis.sh','/genesis.sh','--bind',dest,'/out']
 for n,f in BB.items():av+=['--ro-bind',f,n]
 for fn in FN:
  if fn!=skip:av+=['--ro-bind',seed/fn,'/seed/'+fn]
 for n in ('atlas.gs','emitter.gs','special.gs'):av+=['--ro-bind',atlas if atlas is not None and n=='atlas.gs' else src/n,'/src/'+n]
 return av+['/busybox','ash','/genesis.sh','genesis']
def compile(dr,family,atlas,gs,opt,dir,s5=None,fail=False):
 av=B+['--tmpfs','/tmp','--dir','/seed','--ro-bind',dr,'/dr','--ro-bind',gs,'/in','--bind',dir,'/out']
 for i,fn in enumerate(FN):av+=['--ro-bind',s5 if i==4 and s5 else family/fn,'/seed/'+fn]
 av+=['--ro-bind',atlas,'/seed/'+AT,'--chdir','/out','/dr','/in','/out/program.elf','--gen-dir','/seed']+opt
 p=run(av,stdout=subprocess.PIPE);f=dir/'program.elf'
 if fail:check(p.returncode!=0 and not f.exists(),('expected compile refusal',p.returncode));return p.returncode
 check(p.returncode==0 and f.exists(),('compile',gs,p.returncode,p.stderr));static(f);return f
c=mkdir(out/'cold');ok(cold(c),stdout=subprocess.PIPE);at=pin(c/'atlas.s32',AH)
pin(c/'s5.elf',Special);pin(c/'emitter.elf',Emitter)
bootstrap_arg=struct.pack('<Q',2048)
dr=pin(emit(c/'emitter.elf',c/'driver',bootstrap_arg),DR);dr.chmod(0o500);static(dr)
R['cold']={f.name:{'bytes':f.stat().st_size,'sha256':sha(f)} for f in sorted(c.iterdir())}
# Five deliberate omission experiments, performed against the actual cold path,
# not a manifest-only check. Partial scratch never admitted as candidate.
for fn in FN:
 d=mkdir(out/('omit-'+fn));p=run(cold(d,fn),stdout=subprocess.PIPE)
 check(p.returncode!=0 and not (d/'emitter.elf').exists(),('omission improperly passed',fn))
 R['negative_seed'][fn]={'rc':p.returncode,'emitter_created':False}
damaged=out/'changed-atlas.gs';decl=(src/'atlas.gs').read_bytes();damaged.write_bytes(decl.replace(b'1390,',b'1391,',1))
d=mkdir(out/'wrong-atlas');p=run(cold(d,atlas=damaged),stdout=subprocess.PIPE)
check(p.returncode!=0 and not any(d.iterdir()),'modified cold atlas admitted')
R['negative_cold_atlas']={'rc':p.returncode,'artifact_created':False}
prev=seed
for i in [1,2]:
 g=mkdir(out/('g%d'%i));D={'n':i,'stages':{},'program_cases':[]}
 l=pin(compile(dr,prev,at,src/'rawlink.gs',flags(4),mkdir(g/'rawlink')),RL)
 m=pin(compile(dr,prev,at,src/'rawer.gs',['--regions','2','--scalars','1','--geo','4096,4096,0']+S,mkdir(g/'rawmat'),l),RM)
 # No hosted tools anywhere inside: only fresh GS executable and STDIN/STDOUT;
 # file descriptors connect original text, unchanged, directly to the new atlas.
 nat=g/'new-atlas.s32'
 with (src/'atlas.gs').open('rb') as fi,nat.open('xb') as fo:ok(fdexe(m),stdin=fi,stdout=fo)
 pin(nat,AH);D['raw_linker']=sha(l);D['raw_generator']=sha(m);D['fresh_atlas']=sha(nat)
 nextseed=mkdir(g/'stages')
 for idx,n in enumerate(N):
  f=pin(compile(dr,prev,nat,src/(n+'.gs'),flags(idx),mkdir(g/('build-'+n))),H[idx]);f.rename(nextseed/FN[idx]);D['stages'][n]=H[idx]
 l2=pin(compile(dr,nextseed,nat,src/'special.gs',flags(4),mkdir(g/'special')),Special)
 e=pin(compile(dr,nextseed,nat,src/'emitter.gs',['--regions','1','--scalars','0','--geo','2048,0,0']+S,mkdir(g/'p3-emitter'),l2),Emitter)
 new=pin(emit(e,g/'successor',bootstrap_arg),DR);new.chmod(0o500);static(new)
 app=pin(compile(new,nextseed,nat,src/'date.gs',['--ordinal','7','--regions','0','--scalars','2','--scalar-result'],mkdir(g/'app')),'df71b1e9ae336f9d1f8177a7bfed0ed48e33230d576c7db86fcd26fb2770d721')
 for y,mo in [(0,2),(4,2),(1900,2),(2000,2),(2100,2),(2400,2),(2026,1),(2026,4),(2026,12),(2026,0),(2026,13)]:
  v=calendar.monthrange(y,mo)[1] if 1<=mo<=12 else 0
  b=ok(fdexe(app),input=struct.pack('<qq',y,mo),stdout=subprocess.PIPE).stdout
  check(b==struct.pack('<q',v),('program behavior',y,mo));D['program_cases'].append([y,mo,v])
 D.update({'p3_linker':sha(l2),'p3_emitter':sha(e),'new_driver':sha(new),'app':sha(app)})
 R['generations'].append(D);dr,at,prev=new,nat,nextseed
R['wrong_profile_rc']=compile(dr,prev,at,src/'date.gs',['--ordinal','7','--regions','0','--scalars','2','--scalar-result'],mkdir(out/'wrong-profile'),l,fail=True)
# Independent source/bytes oracle incl. max corpus, packed-word alignments, EOF,
# syntax, signed overflow, exact input cap and real raw pipe transport.
head=b'fn gs_record_instruction_atlas()->ints\n  ensures result==ints('
def form(t):return head+t+b');\n'
def packseq(v):return b''.join(struct.pack('<i',x) for x in v)
pos={'signed-limits':(form(b'-2147483648,2147483647,0,-1'),[-2147483648,2147483647,0,-1]),
     'word-limit':(form(b','.join([b'0']*4088)),[0]*4088)}
for i in range(4):pos['length-mod4-'+str(i)]=(form(b'1')+b' '*i,[1])
b=form(b'27');pos['exactly-16384-bytes']=(b+b' '*(16384-len(b)),[27])
rng=random.Random(479)
for k in range(40):
 a=[rng.randint(-2147483648,2147483647)for _ in range(rng.randint(1,22))];sep=rng.choice([b', ',b',\n',b' , ',b','])
 pos['signed-'+str(k)]=(b'// original-text-prefix\n'+form(sep.join(str(x).encode()for x in a)),a)
for k,(b,a)in pos.items():
 p=ok(fdexe(m),input=b,stdout=subprocess.PIPE);check(p.stdout==packseq(a),('raw positive',k));R['raw_cases'][k]=['PASS',len(b),len(p.stdout)]
neg={'empty':b'','leading-invalid':b'wrong'+form(b'1'),'extra':form(b'1')+b'X','duplicate':form(b'1')+form(b'2'),'missing-close':form(b'1')[:-3],'over-cap':pos['exactly-16384-bytes'][0]+b' ','oversized-random':b'X'*33000,'word-overflow':form(b','.join([b'0']*4089)),'nul-in-number':form(b'1\x002')}
for i,t in enumerate([b'',b'1,',b',1',b'1,,2',b'+1',b'1.2',b'1 2',b'-',b'1//2',b'2147483648',b'-2147483649',b'9223372036854775808']):
 neg['bad-number-'+str(i)]=form(t)
for k,b in neg.items():
 p=run(fdexe(m),input=b,stdout=subprocess.PIPE);check(p.returncode==3 and not p.stdout,('raw negative',k,p.returncode));R['raw_cases'][k]=['REJECT_NO_BYTES',len(b),0]
R['comparison']={'old_project_bootstrap_bytes':sum(x['bytes'] for x in R['seed'].values())+9776+7852,'new_project_bootstrap_bytes':sum(x['bytes'] for x in R['seed'].values()),'prior_atlas_input_bytes':16+len(decl)*4,'prior_atlas_output_bytes':16384,'raw_atlas_input_bytes':len(decl),'raw_atlas_output_bytes':at.stat().st_size}
R['summary']={'raw_pass':len(pos),'raw_fail_closed':len(neg),'cold_omissions_rejected':len(FN),'verified_ordinary_stages':10,'app_oracle_observations':22,'distinct_app_cases':11,'direct_p3_builds':3,'raw_atlas_builds':2}
R['status']='PASS_STAGED_PINNED_FIVE_PROJECT_ELF_COLD_START_AND_RAW_ATLAS'
(out/'receipt.json').write_text(json.dumps(R,indent=2,sort_keys=True)+'\n')
print(json.dumps(R['summary'],sort_keys=True))
