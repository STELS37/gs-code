import "gs_ci_tsv_core.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Read-only affected receipt. No command text, cache-hit assertion or execve.
// 32 MiB arena includes canonical 16 MiB TSV core; bounded local path hashing.
// Plan: direct hits -> downstream closure -> prerequisite closure, Kahn order.
// --plan reports inventory only; --require-no-obligations returns 13 if any
// gate needs independently verified execution evidence (even declared recipes).
/// Planner scalar metadata above shared catalog arena.
effect(mmap) fn pr_g(st:int,k:int)->int=buf_u64(st+16777216,k*8);
/// Set one planner scalar.
effect(mmap) fn pr_s(st:int,k:int,v:int)->int=buf_set_u64(st+16777216,k*8,v);
/// Selection flag per exact catalog row.
fn pr_flag(st:int,i:int)->int=st+16781312+i*8;
/// Work queue independent of canonical topological queue.
fn pr_queue(st:int,i:int)->int=st+16814080+i*8;
/// Per-row receipt: recipe state, identity state, raw row SHA, composite key SHA.
fn pr_receipt(st:int,i:int)->int=st+16846848+i*160;
/// Changed path pointer/length.
fn pr_change(st:int,i:int)->int=st+17502208+i*16;
/// Registry row identity and raw argv field bounds.
fn pr_reg(st:int,kind:int,i:int)->int=st+(kind==0?21710000:21972144)+i*64;
/// Bounded unique path record, status and exact SHA hex.
fn pr_path(st:int,i:int)->int=st+22240000+i*88;
/// Open-addressed path identity index.
fn pr_phcell(st:int,i:int)->int=st+22970000+i*8;
/// Copy a byte between authorized buffers.
effect(mmap) fn pr_cp_step(a:int,i:int,d:int,s:int)->int=a+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Copy a bounded byte slice, optionally retaining its exact length.
effect(mmap) fn pr_cp(d:int,s:int,n:int)->int=iterate(pr_cp_step,n,0,d,s);
/// Exact byte equality, never hash-only equality.
effect(mmap) fn pr_eq(a:int,n:int,b:int,k:int)->int=n==k?iterate(tv_eq_step,n,1,a,b):0;
/// Materialize a short fixed literal in caller-owned scratch.
effect(mmap) fn pr_lit(p:int,a:int,b:int,c:int,d:int)->int=
  p+((buf_set_u64(p,0,a)+buf_set_u64(p,8,b)+buf_set_u64(p,16,c)+buf_set_u64(p,24,d))&0);
/// Fixed repo-relative control paths and domain separator.
effect(mmap) fn pr_literals(st:int)->int=
  let p=st+23200000 in
  let a=pr_lit(p,46,0,0,0) in
  let b=pr_lit(p+64,7738140083767699811,508743134835,0,0) in
  let c=pr_lit(p+128,7162256579380603235,3342916023612484980,7762804,0) in
  let d=pr_lit(p+192,7162256579380603235,8371738044791074164,30323,0) in
  let e=pr_lit(p+256,7021802808247545698,7306372609525362544,3762299225194901092,1718379822) in
  let f=pr_lit(p+320,5279449444302147404,13887241294398802,0,0) in
  let g=pr_lit(p+384,6867498277808329543,2868996803741003,0,0) in
  (a+b+c+d+e+f+g)&0;
/// Validate source path characters; reject ambiguous/escaping path components.
effect(mmap) fn pr_path_part(a:int,i:int,p:int,n:int)->int=
  a<0?0-1:
  (i==n||buf_byte(p,i)==47)?
    (let l=i-a in l<=0||(l==1&&buf_byte(p,a)==46)||(l==2&&buf_byte(p,a)==46&&buf_byte(p,a+1)==46)?0-1:i+1):
  let c=buf_byte(p,i) in (tv_alnum(c)==1||c==45||c==46||c==95)?a:0-1;
/// Accept only bounded canonical root-relative regular-file path candidates.
effect(mmap) fn pr_path_valid(p:int,n:int)->int=
  n>0&&n<=511&&buf_byte(p,0)!=47&&iterate(pr_path_part,n+1,0,p,n)>=0?1:0;
/// Walk one path component without following leaf or ancestor symlinks.
effect(mmap,openat,close) fn pr_open_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+23201000 in let l=i-a in let cp=pr_cp(name,p+a,l) in let z=buf_set_byte(name,l,0) in
   let prev=pr_g(st,20) in let fd=sys_openat(prev+((cp+z)&0),name,i==n?657408:720896,0) in
   let cl=prev==pr_g(st,0)?0:sys_close(prev) in
   let w=pr_s(st,20,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Open a validated local path through the already authorized cwd directory.
effect(mmap,openat,close) fn pr_open(st:int,p:int,n:int)->int=
  pr_path_valid(p,n)!=1?0-1:
  let w=pr_s(st,20,pr_g(st,0)) in let r=iterate(pr_open_step,n+1+(w&0),0,st,p,n) in r<0?r:pr_g(st,20);
/// Read a complete bounded regular file through root-confined open.
effect(mmap,openat,read,close,fstat) fn pr_read(st:int,p:int,n:int,out:int,cap:int)->int=
  let fd=pr_open(st,p,n) in fd<0?0-1:
  let stat=st+23202000 in let rc=sys_fstat(fd,stat) in let sz=bslice_get_u64_le(stat,48) in
  let good=rc==0&&(bslice_get_u32_le(stat,24)&61440)==32768&&sz>=0&&sz<=cap?1:0 in
  let r=good==1?iterate(tv_read_step,256,0,fd,out,sz):0-1 in
  let eof=good==1&&r==sz?sys_read(fd,stat+128,1):0-1 in let cl=sys_close(fd) in
  good==1&&r==sz&&eof==0&&cl==0?r:0-1;
/// Hash exact memory bytes into a 64-character lowercase receipt digest.
effect(mmap) fn pr_sha(st:int,p:int,n:int,dst:int)->int=
  let c=st+23203000 in let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let f=s256_final_hex(c+(b&0)) in pr_cp(dst,c+240+(f&0),64);
/// Stream bounded file chunks directly into SHA state, preserving read errors.
effect(read,mmap) fn pr_hash_chunk(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:
  let rem=n-a in let want=rem>65536?65536:rem in let p=st+23300000 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:
  a+got+(s256_update(st+23204000,p,got)&0);
/// Exact file content identity, 16 MiB maximum; missing/nonregular/oversize unresolved.
effect(mmap,openat,read,close,fstat) fn pr_file_hash(st:int,p:int,n:int,dst:int)->int=
  let fd=pr_open(st,p,n) in fd<0?0:
  let stat=st+23202000 in let rc=sys_fstat(fd,stat) in let sz=bslice_get_u64_le(stat,48) in
  let ok=rc==0&&(bslice_get_u32_le(stat,24)&61440)==32768&&sz>=0&&sz<=16777216?1:0 in
  let c=st+23204000 in let w=s256_init(c) in
  let r=ok==1?iterate(pr_hash_chunk,512+(w&0),0,st,fd,sz):0-1 in
  let eof=ok==1&&r==sz?sys_read(fd,stat+128,1):0-1 in let cl=sys_close(fd) in
  ok==1&&r==sz&&eof==0&&cl==0?
    (let f=s256_final_hex(c) in 1+(pr_cp(dst,c+240+(f&0),64)&0)):0;
/// Path cache bucket hash; exact equality always required.
effect(mmap) fn pr_phash(a:int,i:int,p:int)->int=((a*131)+buf_byte(p,i))&16383;
/// Probe one path cell.
effect(mmap) fn pr_pprobe_one(a:int,i:int,st:int,start:int)->int=
  a>=0?a:let slot=(start+i)&16383 in let v=buf_u64(pr_phcell(st,slot),0) in
  v==0?slot:let row=pr_path(st,v-1) in pr_eq(buf_u64(row,0),buf_u64(row,8),pr_g(st,21),pr_g(st,22))==1?slot:0-1;
/// Probe path hash in bounded blocks.
effect(mmap) fn pr_pprobe_block(a:int,i:int,st:int)->int=
  a>=0?a:iterate(pr_pprobe_one,64,0-1,st,(pr_g(st,23)+64*i)&16383);
/// Return existing or new exact observed path/digest record.
effect(mmap,openat,read,close,fstat) fn pr_observe(st:int,p:int,n:int)->int=
  let h=iterate(pr_phash,n,0,p) in let w=pr_s(st,21,p)+pr_s(st,22,n)+pr_s(st,23,h) in
  let slot=iterate(pr_pprobe_block,256+(w&0),0-1,st) in slot<0?0-1:
  let v=buf_u64(pr_phcell(st,slot),0) in v>0?v-1:
  let i=pr_g(st,11) in i>=8192?0-1:
  let row=pr_path(st,i) in let ok=pr_file_hash(st,p,n,row+24) in
  i+((buf_set_u64(row,0,p)+buf_set_u64(row,8,n)+buf_set_u64(row,16,ok==1?1:2)+buf_set_u64(pr_phcell(st,slot),0,i+1)+pr_s(st,11,i+1))&0);
/// Match direct selection path exactly or explicitly declared directory prefix.
effect(mmap) fn pr_match_one(a:int,i:int,st:int,p:int,n:int)->int=
  a!=0?1:let r=pr_change(st,i) in let q=buf_u64(r,0) in let len=buf_u64(r,8) in
  let dir=buf_byte(p,n-1)==47?1:0 in (dir==1&&len<n)||(dir==0&&len!=n)?0:iterate(tv_eq_step,n,1,p,q);
/// Compare one source/input token against all changed paths.
effect(mmap) fn pr_match(st:int,p:int,n:int)->int=
  n<=0||(n==1&&buf_byte(p,0)==45)?0:iterate(pr_match_one,pr_g(st,1),0,st,p,n);
/// Match comma-separated exact input tokens.
effect(mmap) fn pr_inputs_match(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==44)?(pr_match(st,p+a,i-a)==1?0-1:i+1):a;
/// Add a newly selected catalog row once, preserving reason and bounded queue.
effect(mmap) fn pr_select(st:int,id:int,reason:int)->int=
  buf_u64(pr_flag(st,id),0)!=0?0:
  let end=pr_g(st,4) in end>=tv_get(st,0)?0-1+(pr_s(st,31,1)&0):
  (buf_set_u64(pr_flag(st,id),0,reason)+buf_set_u64(pr_queue(st,end),0,id)+pr_s(st,4,end+1))&0;
/// Seed direct affected rows.
effect(mmap) fn pr_direct_step(a:int,i:int,st:int)->int=
  let r=tv_row(st,i) in
  let hit=pr_g(st,2)!=0||pr_match(st,tv_buf(st)+buf_u64(r,16),buf_u64(r,24))==1?1:
    iterate(pr_inputs_match,buf_u64(r,40)+1,0,st,tv_buf(st)+buf_u64(r,32),buf_u64(r,40))<0?1:0 in
  hit==1?a+(pr_select(st,i,1)&0):a;
/// Follow reverse dependency edges for affected downstream closure.
effect(mmap) fn pr_down_edge(head:int,i:int,st:int)->int=
  head<=0?0:let e=tv_edge(st,head-1) in let x=pr_select(st,buf_u64(e,0),2) in buf_u64(e,8)+(x&0);
/// Process a selected row's downstream dependents.
effect(mmap) fn pr_down_step(a:int,i:int,st:int)->int=
  i>=pr_g(st,4)?a:
  let r=tv_row(st,buf_u64(pr_queue(st,i),0)) in
  a+(iterate(pr_down_edge,buf_u64(r,80),buf_u64(r,72),st)&0);
/// Resolve exact prerequisite IDs through the canonical index.
effect(mmap) fn pr_pre_part(a:int,i:int,st:int,off:int,n:int)->int=
  (i==n||buf_byte(tv_buf(st),off+i)==44)?
  (let h=tv_probe(st,off+a,i-a) in
   h<0?i+1+(pr_s(st,31,1)&0):
   let id=buf_u64(tv_hash_cell(st,h),0)-1 in id<0?i+1+(pr_s(st,31,1)&0):i+1+(pr_select(st,id,4)&0)):a;
/// Add all recursive prerequisites after downstream closure, not unrelated siblings.
effect(mmap) fn pr_pre_step(a:int,i:int,st:int)->int=
  i>=pr_g(st,4)?a:
  let r=tv_row(st,buf_u64(pr_queue(st,i),0)) in let off=buf_u64(r,48) in let n=buf_u64(r,56) in
  n==1&&buf_byte(tv_buf(st),off)==45?a:a+(iterate(pr_pre_part,n+1,0,st,off,n)&0);
/// Parse one raw changed path exactly, stripping only leading ./.
effect(mmap) fn pr_load_change(ok:int,i:int,st:int)->int=
  ok==0?0:
  let raw=cli_argv_ptr(2+i) in let p=buf_byte(raw,0)==46&&buf_byte(raw,1)==47?raw+2:raw in
  let n=bslice_cstr_len(p,1024) in n<=0||n>=1024||pr_path_valid(p,n)!=1?0:
  let r=pr_change(st,i) in let w=buf_set_u64(r,0,p)+buf_set_u64(r,8,n) in
  let base=st+23200000 in let g=pr_eq(p,n,base+64,13)==1||pr_eq(p,n,base+256,28)==1?pr_s(st,2,1):0 in 1+((w+g)&0);
/// Find one exact registry key by byte equality.
effect(mmap) fn pr_reg_find_step(a:int,i:int,st:int,kind:int,p:int,n:int)->int=
  a>=0?a:let r=pr_reg(st,kind,i) in pr_eq(buf_u64(r,0),buf_u64(r,8),p,n)==1?i:0-1;
/// Return exact registry row index, or -1 if absent.
effect(mmap) fn pr_reg_find(st:int,kind:int,p:int,n:int)->int=
  iterate(pr_reg_find_step,pr_g(st,kind==0?8:9),0-1,st,kind,p,n);
/// Require complete direct-exec/build header bytes.
effect(mmap) fn pr_reg_header(p:int,n:int,kind:int)->int=
  kind==0?
  (n>=29&&buf_u64(p,0)==7381244139803011363&&buf_u64(p,8)==7309474570566986857&&buf_u64(p,16)==676510123067536483&&(buf_u64(p,24)&1099511627775)==44936163937?29:0):
  (n>=37&&buf_u64(p,0)==6878234025876616227&&buf_u64(p,8)==7381244139803143269&&buf_u64(p,16)==7309474570566986857&&buf_u64(p,24)==676510123067536483&&(buf_u64(p,32)&1099511627775)==44936163937?37:0);
/// Parse registry fields in a bounded line; retain key and target identities.
effect(mmap) fn pr_reg_field(st:int,p:int,pos:int,c:int,kind:int)->int=
  let col=pr_g(st,25) in let start=pr_g(st,24) in let n=pos-start in
  n<=0||col>=32?0-1:
  let w=col==0?pr_s(st,26,p+start)+pr_s(st,27,n):col==3?pr_s(st,28,p+start)+pr_s(st,29,n):0 in
  c==9?(pr_s(st,24,pos+1)+pr_s(st,25,col+1)+w)&0:
  col<3?0-1:
  let cnt=pr_g(st,kind==0?8:9) in let key=pr_g(st+(w&0),26) in let len=pr_g(st,27) in
  cnt>=4096||(kind==0?(len<=0||len>128||tv_alnum(buf_byte(key,0))!=1||iterate(tv_id_char_step,len,1,key)!=1):pr_path_valid(key,len)!=1)||pr_reg_find(st,kind,key,len)>=0?0-1:
  let r=pr_reg(st,kind,cnt) in
  (buf_set_u64(r,0,key)+buf_set_u64(r,8,len)+buf_set_u64(r,16,pr_g(st,28))+buf_set_u64(r,24,pr_g(st,29))+
   buf_set_u64(r,32,col+1)+pr_s(st,kind==0?8:9,cnt+1)+pr_s(st,24,pos+1)+pr_s(st,25,0)+w)&0;
/// Validate all registry bytes, including no duplicate key or partial last row.
effect(mmap) fn pr_reg_scan(a:int,i:int,st:int,p:int,kind:int)->int=
  a<0?0-1:
  let pos=i+(kind==0?29:37) in let c=buf_byte(p,pos) in
  c==0||c==13?0-1:
  c==9||c==10?(pr_reg_field(st,p,pos,c,kind)<0?0-1:a):a;
/// Read-only direct registry shape validation; registration is not execution evidence.
effect(mmap) fn pr_registry(st:int,p:int,n:int,kind:int)->int=
  let h=pr_reg_header(p,n,kind) in h==0||buf_byte(p,n-1)!=10?0:
  let w=pr_s(st,24,h)+pr_s(st,25,0)+pr_s(st,kind==0?8:9,0) in
  iterate(pr_reg_scan,n-h+(w&0),0,st,p,kind)>=0?1:0;
/// Classify explicit recipe declaration separately from uncertified registration.
effect(mmap) fn pr_recipe(st:int,row:int)->int=
  let p=tv_buf(st) in let cmd=buf_u64(row,48)+buf_u64(row,56)+1 in let cl=buf_u64(row,88) in
  let marked=pr_eq(p+cmd,cl,st+23200320,15) in
  let e=pr_reg_find(st,0,p+buf_u64(row,0),buf_u64(row,8)) in
  e<0?(marked==1?4:1):
  marked!=1?2:
  let r=pr_reg(st,0,e) in let b=pr_reg_find(st,1,buf_u64(r,16),buf_u64(r,24)) in
  b>=0&&buf_u64(r,32)==4?3:4;
/// Update a SHA context with a length-delimited observed path/content identity.
effect(mmap,openat,read,close,fstat) fn pr_key_token(st:int,c:int,p:int,n:int)->int=
  let scratch=st+23205000 in let a=buf_set_u64(scratch,0,n) in
  let first=s256_update(c+(a&0),scratch,8) in let z=s256_update(c+(first&0),p,n) in
  n==1&&buf_byte(p,0)==45?1+((buf_set_u64(scratch,0,0)+s256_update(c,scratch,8)+z)&0):
  let i=pr_observe(st,p,n) in i<0?0+(pr_s(st,31,1)&0):
  let r=pr_path(st,i) in let status=buf_u64(r,16) in let w=buf_set_u64(scratch,0,status) in
  let u=s256_update(c+(w&0),scratch,8) in
  status==1?1+((s256_update(c+(u&0),r+24,64)+z)&0):0+(z&0);
/// Composite key includes each ordered input; any unresolved content stays explicit.
effect(mmap,openat,read,close,fstat) fn pr_key_part(a:int,i:int,st:int,p:int,n:int)->int=
  (i==n||buf_byte(p,i)==44)?
  (let ok=pr_key_token(st,st+23206000,p+a,i-a) in i+1+(ok==1?0:pr_s(st,30,0)&0)):a;
/// Hash changed-path identity list in raw caller order.
effect(mmap,openat,read,close,fstat) fn pr_change_key_step(a:int,i:int,st:int)->int=
  let r=pr_change(st,i) in a+(pr_key_token(st,st+23206000,buf_u64(r,0),buf_u64(r,8))&0);
/// Include already computed prerequisite keys in order; unresolved identity propagates.
effect(mmap) fn pr_dep_key_part(a:int,i:int,st:int,off:int,n:int)->int=
  (i==n||buf_byte(tv_buf(st),off+i)==44)?
  (let h=tv_probe(st,off+a,i-a) in h<0?i+1+(pr_s(st,31,1)&0):
   let id=buf_u64(tv_hash_cell(st,h),0)-1 in
   id<0||buf_u64(pr_flag(st,id),0)==0?i+1+(pr_s(st,31,1)&0):
   let r=pr_receipt(st,id) in
   let w=s256_update(st+23206000,r+88,64) in
   i+1+((w+(buf_u64(r,8)==1?0:pr_s(st,30,0)))&0)):a;
/// Build each selected gate's exact raw row SHA and composite observed-input key.
effect(mmap,openat,read,close,fstat) fn pr_make_receipt(a:int,i:int,st:int)->int=
  let id=buf_u64(st+13836288,i*8) in buf_u64(pr_flag(st,id),0)==0?a:
  let row=tv_row(st,id) in let rp=pr_receipt(st,id) in let p=tv_buf(st) in
  let end=buf_u64(row,48)+buf_u64(row,56)+1+buf_u64(row,88)+1 in let start=buf_u64(row,0) in
  let h=pr_sha(st,p+start,end-start,rp+24) in let c=st+23206000 in let z=s256_init(c) in
  let domain=st+23200384 in let u=s256_update(c+(z&0),domain,15) in
  let glob=s256_update(c+(u&0),st+23207000,320) in let g=s256_update(c+(glob&0),rp+24,64) in
  let ok=pr_key_token(st,c+(g&0),p+buf_u64(row,16),buf_u64(row,24)) in
  let set=pr_s(st,30,ok) in
  let v=iterate(pr_key_part,buf_u64(row,40)+1+(set&0),0,st,p+buf_u64(row,32),buf_u64(row,40)) in
  let dep=buf_u64(row,48) in let dl=buf_u64(row,56) in
  let q=dl==1&&buf_byte(p,dep)==45?0:iterate(pr_dep_key_part,dl+1+(v&0),0,st,dep,dl) in
  let fin=s256_final_hex(c+((v+q)&0)) in let cp=pr_cp(rp+88,c+240+(fin&0),64) in
  let recipe=pr_recipe(st,row) in let w=buf_set_u64(rp,0,recipe)+buf_set_u64(rp,8,pr_g(st,30)) in
  a+((h+cp+w)&0);
/// Count selected reason and unresolved identity for final receipt.
effect(mmap) fn pr_count(a:int,i:int,st:int)->int=
  let f=buf_u64(pr_flag(st,i),0) in f==0?a:
  let w=pr_s(st,f==1?5:f==2?6:7,pr_g(st,f==1?5:f==2?6:7)+1) in
  let z=buf_u64(pr_receipt(st,i),8)==0?pr_s(st,12,pr_g(st,12)+1):0 in a+((w+z)&0);

/// Write exact memory slice to stdout.
effect(write) fn pr_write(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Emit one global digest with an explicit field name.
effect(write) fn pr_digest_line(st:int,k:int)->int=
  let a=k==0?sys_write(1,"CATALOG\t",8):k==1?sys_write(1,"SEED\t",5):
    k==2?sys_write(1,"BUILD_REGISTRY\t",15):k==3?sys_write(1,"EXEC_REGISTRY\t",14):sys_write(1,"CHANGED\t",8) in
  let b=pr_write(st+23207000+k*64,64) in let c=sys_write(1,"\n",1) in a>0&&b==1&&c==1?1:0;
/// Emit one uniquely observed path identity (never file contents).
effect(mmap,write) fn pr_emit_path(ok:int,i:int,st:int)->int=
  ok==0?0:let r=pr_path(st,i) in let len=buf_u64(r,8) in let status=buf_u64(r,16) in
  let a=sys_write(1,"PATH\t",5) in let b=pr_write(buf_u64(r,0),len) in let z=sys_write(1,"\t",1) in
  let c=status==1?sys_write(1,"RESOLVED\t",9):sys_write(1,"UNRESOLVED\t",11) in
  let d=status==1?pr_write(r+24,64):sys_write(1,"-",1)==1?1:0 in
  let e=sys_write(1,"\n",1) in a==5&&b==1&&z==1&&c>0&&d==1&&e==1?1:0;
/// Emit selected IDs and identity digests in canonical prerequisite-first order.
effect(mmap,write) fn pr_emit_gate(ok:int,i:int,st:int)->int=
  ok==0?0:
  let id=buf_u64(st+13836288,i*8) in let flag=buf_u64(pr_flag(st,id),0) in flag==0?1:
  let row=tv_row(st,id) in let r=pr_receipt(st,id) in let kind=buf_u64(r,0) in
  let a=sys_write(1,"GATE\t",5) in let b=pr_write(tv_buf(st)+buf_u64(row,0),buf_u64(row,8)) in let sep=sys_write(1,"\t",1) in
  let reason=flag==1?sys_write(1,"DIRECT\t",7):flag==2?sys_write(1,"DOWNSTREAM\t",11):sys_write(1,"PREREQUISITE\t",13) in
  let rec=kind==1?sys_write(1,"MISSING\t",8):kind==2?sys_write(1,"REGISTERED_UNCERTIFIED\t",23):
    kind==3?sys_write(1,"DECLARED_V1_UNVERIFIED\t",23):sys_write(1,"DECLARED_INCOMPLETE\t",20) in
  let ident=buf_u64(r,8)==1?sys_write(1,"COMPLETE\t",9):sys_write(1,"UNRESOLVED\t",11) in
  let h=pr_write(r+24,64) in let t=sys_write(1,"\t",1) in let k=pr_write(r+88,64) in let e=sys_write(1,"\n",1) in
  a==5&&b==1&&sep==1&&reason>0&&rec>0&&ident>0&&h==1&&t==1&&k==1&&e==1?1:0;
/// Emit exact cardinalities; every selected gate still needs execution evidence.
effect(mmap,write) fn pr_summary(st:int)->int=
  let a=sys_write(1,"GS_QA_AFFECTED_PLAN_END selected=",33) in
  let b=sys_write_i64(1,pr_g(st,4)) in let c=sys_write(1," direct=",8) in let d=sys_write_i64(1,pr_g(st,5)) in
  let e=sys_write(1," downstream=",12) in let f=sys_write_i64(1,pr_g(st,6)) in
  let g=sys_write(1," prerequisites=",15) in let h=sys_write_i64(1,pr_g(st,7)) in
  let j=sys_write(1," unresolved_recipes=",20) in let k=sys_write_i64(1,pr_g(st,4)) in
  let l=sys_write(1," unresolved_identities=",23) in let m=sys_write_i64(1,pr_g(st,12)) in
  let z=sys_write(1," executed=0 release_ready=0\n",28) in
  a>0&&b>=0&&c>0&&d>=0&&e>0&&f>=0&&g>0&&h>=0&&j>0&&k>=0&&l>0&&m>=0&&z>0?1:0;
/// Emit the complete validated read-only receipt, never catalog commands.
effect(mmap,write) fn pr_emit(st:int)->int=
  let h=sys_write(1,"GS_QA_AFFECTED_PLAN mode=READ_ONLY executed=0 release_ready=0\n",62) in
  let a=pr_digest_line(st,0)+pr_digest_line(st,1)+pr_digest_line(st,2)+pr_digest_line(st,3)+pr_digest_line(st,4) in
  let b=iterate(pr_emit_path,pr_g(st,11),1,st) in let c=iterate(pr_emit_gate,tv_get(st,0),1,st) in
  let z=pr_summary(st) in h==62&&a==5&&b==1&&c==1&&z==1?0:203;
/// Accept exact --plan or --require-no-obligations, no execution mode exists.
effect(mmap) fn pr_mode(p:int)->int=
  let n=bslice_cstr_len(p,64) in
  n==6&&(buf_u64(p,0)&281474976710655)==121364710173997?1:
  n==24&&buf_u64(p,0)==8244249722772139309&&buf_u64(p,8)==7809926944747564389&&buf_u64(p,16)==8317708060514674537?2:0;
/// Load and validate catalog/registries, exact identities, and full affected closure.
effect(mmap,openat,read,close,fstat,write) fn pr_inner(st:int,mode:int,argc:int)->int=
  let p=st+23200000 in
  let n=pr_read(st,p+64,13,tv_buf(st),8388608) in n<=0?203:
  let rc=tv_validate(st,n) in rc!=0?rc:
  let ex=st+17510000 in let bu=st+19610000 in
  let en=pr_read(st,p+192,18,ex,2097152) in let bn=pr_read(st,p+128,19,bu,2097152) in
  en<=0||bn<=0?203:
  pr_registry(st,ex,en,0)!=1||pr_registry(st,bu,bn,1)!=1?10:
  let gd=st+23207000 in
  let a=pr_sha(st,tv_buf(st),n,gd) in let b=pr_sha(st,bu,bn,gd+128) in let c=pr_sha(st,ex,en,gd+192) in
  let seed=pr_observe(st,p+256,28) in seed<0?10:
  let sr=pr_path(st,seed) in buf_u64(sr,16)!=1?203:
  let sc=pr_cp(gd+64,sr+24,64) in
  let changed=argc-2 in changed<0||changed>256?201:
  let w=pr_s(st,1,changed)+pr_s(st,2,0) in
  let loaded=iterate(pr_load_change,changed+(w&0),1,st) in loaded!=1?201:
  let kc=st+23206000 in let init=s256_init(kc) in
  let dk=s256_update(kc+(init&0),p+384,15) in
  let changes=iterate(pr_change_key_step,changed+(dk&0),0,st) in
  let fin=s256_final_hex(kc+(changes&0)) in let ch=pr_cp(gd+256,kc+240+(fin&0),64) in
  let di=iterate(pr_direct_step,tv_get(st,0)+(ch&0),0,st) in
  let down=iterate(pr_down_step,tv_get(st,0)+(di&0),0,st) in
  let pre=iterate(pr_pre_step,tv_get(st,0)+(down&0),0,st) in
  pr_g(st,31)!=0?10:
  let receipts=iterate(pr_make_receipt,tv_get(st,0)+(pre&0),0,st) in
  pr_g(st,31)!=0?10:
  let cnt=iterate(pr_count,tv_get(st,0)+(receipts&0),0,st) in
  pr_g(st,5)+pr_g(st,6)+pr_g(st,7)!=pr_g(st,4)?10:
  let out=pr_emit(st+(cnt&0)) in out!=0?out:mode==2&&pr_g(st,4)>0?13:0;
/// Read-only planner CLI, root authority is caller's current repository directory.
effect(mmap,openat,read,close,fstat,write,exit_group) fn main(x:int)->int=
  let ac=cli_argc() in ac<2?sys_exit(201):
  let mode=pr_mode(cli_argv_ptr(1)) in mode==0?sys_exit(201):
  let st=sys_mmap_rw(33554432) in st<=0?sys_exit(202):
  let w=pr_literals(st) in let fd=sys_openat(0-100,st+23200000+(w&0),720896,0) in fd<0?sys_exit(203):
  let z=pr_s(st,0,fd) in let rc=pr_inner(st+(z&0),mode,ac) in
  let cl=sys_close(fd) in sys_exit(rc==0&&cl!=0?203:rc);
