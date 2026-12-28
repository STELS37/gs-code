import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_ci_tsv_core.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"

// Exact full passport/catalog snapshot, strictly read-only. No fix mode.
// Identity fields are top-level canonical JSON tokens; unknown metadata is
// syntactically validated and preserved, never interpreted or rewritten.
/// Isolated inventory state beyond canonical shared parser arena.
effect(mmap) fn ss_g(st:int,k:int)->int=buf_u64(st+14100000,k*8);
/// Store inventory state.
effect(mmap) fn ss_s(st:int,k:int,v:int)->int=buf_set_u64(st+14100000,k*8,v);
/// Fixed reviewed metadata/control literals.
fn ss_lit(st:int,k:int)->int=st+14101000+k*128;
/// Materialize exact top-level keys, supported schema and domain tokens.
effect(mmap) fn ss_literals(st:int)->int=(buf_set_u64(ss_lit(st,0),0,25705)+
  buf_set_u64(ss_lit(st,0),120,2)+
  buf_set_u64(ss_lit(st,1),0,1752457584)+
  buf_set_u64(ss_lit(st,1),120,4)+
  buf_set_u64(ss_lit(st,2),0,7088495816300916595)+
  buf_set_u64(ss_lit(st,2),8,1936028793)+
  buf_set_u64(ss_lit(st,2),120,12)+
  buf_set_u64(ss_lit(st,3),0,8313474914945691507)+
  buf_set_u64(ss_lit(st,3),8,232820728168)+
  buf_set_u64(ss_lit(st,3),120,13)+
  buf_set_u64(ss_lit(st,4),0,107122480669555)+
  buf_set_u64(ss_lit(st,4),120,6)+
  buf_set_u64(ss_lit(st,5),0,7307775882661032807)+
  buf_set_u64(ss_lit(st,5),8,8102947016900703331)+
  buf_set_u64(ss_lit(st,5),16,54383672062575)+
  buf_set_u64(ss_lit(st,5),120,22)+
  buf_set_u64(ss_lit(st,6),0,7307775882661098343)+
  buf_set_u64(ss_lit(st,6),8,212436218979)+
  buf_set_u64(ss_lit(st,6),120,13)+
  buf_set_u64(ss_lit(st,7),0,1702195828)+
  buf_set_u64(ss_lit(st,7),120,4)+
  buf_set_u64(ss_lit(st,8),0,435728179558)+
  buf_set_u64(ss_lit(st,8),120,5)+
  buf_set_u64(ss_lit(st,9),0,1819047278)+
  buf_set_u64(ss_lit(st,9),120,4)+
  buf_set_u64(ss_lit(st,10),0,8247621641701453921)+
  buf_set_u64(ss_lit(st,10),8,3347132401563676005)+
  buf_set_u64(ss_lit(st,10),16,8319383698888684144)+
  buf_set_u64(ss_lit(st,10),24,119221572037166)+
  buf_set_u64(ss_lit(st,10),120,30)+
  buf_set_u64(ss_lit(st,11),0,7738140083767699811)+
  buf_set_u64(ss_lit(st,11),8,508743134835)+
  buf_set_u64(ss_lit(st,11),120,13)+
  buf_set_u64(ss_lit(st,12),0,47)+
  buf_set_u64(ss_lit(st,12),120,1)+
  buf_set_u64(ss_lit(st,13),0,30227109702217005)+
  buf_set_u64(ss_lit(st,13),120,7)+
  buf_set_u64(ss_lit(st,14),0,8317990660740230445)+
  buf_set_u64(ss_lit(st,14),8,101)+
  buf_set_u64(ss_lit(st,14),120,9)+
  buf_set_u64(ss_lit(st,15),0,8747795266263199021)+
  buf_set_u64(ss_lit(st,15),8,2036689709)+
  buf_set_u64(ss_lit(st,15),120,12)+
  buf_set_u64(ss_lit(st,16),0,6436593026585285447)+
  buf_set_u64(ss_lit(st,16),8,6003370107946877774)+
  buf_set_u64(ss_lit(st,16),16,2868996803415880)+
  buf_set_u64(ss_lit(st,16),120,23))&0;
/// Exact fixed literal comparison.
effect(mmap) fn ss_is(st:int,k:int,p:int,n:int)->int=let q=ss_lit(st,k) in drc_eq(p,n,q,buf_u64(q,120));
/// Canonical repository-relative source path, no escape or symlink.
effect(mmap) fn ss_path(p:int,n:int)->int=n>0&&n<=511&&buf_byte(p,0)!=47&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Decimal integer overflow-safe accumulation.
effect(mmap) fn ss_int_step(a:int,i:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>922337203685477580||(a==922337203685477580&&c>55)?0-1:a*10+c-48;
/// Exact canonical nonnegative i64 decimal identity field.
effect(mmap) fn ss_int(p:int,n:int)->int=n<=0||n>19||(n>1&&buf_byte(p,0)==48)?0-1:iterate(ss_int_step,n,0,p);
/// JSON row parser state (reset completely for each record).
effect(mmap) fn sj_g(st:int,k:int)->int=buf_u64(st+14110000,k*8);
/// Store parser state.
effect(mmap) fn sj_s(st:int,k:int,v:int)->int=buf_set_u64(st+14110000,k*8,v);
/// Bounded JSON container stack: kind, phase, unique object serial, current key.
fn sj_frame(st:int,depth:int)->int=st+14111000+(depth-1)*32;
/// Bounded raw canonical object key table, separate object serial for each frame.
fn sj_key(st:int,i:int)->int=st+14113000+i*24;
/// ASCII hexadecimal digit used in JSON unicode escape syntax.
fn sj_hex(c:int)->int=(c>=48&&c<=57)||(c>=65&&c<=70)||(c>=97&&c<=102)?1:0;
/// Strict JSON string lexical state: valid escapes and shortest-form raw UTF8.
effect(mmap) fn sj_str_step(a:int,i:int,p:int,base:int)->int=
  a>=0||a==0-99?a:let c=buf_byte(p,base+i) in
  a==0-1?
    (c==34?base+i+1:c==92?0-2:c<32?0-99:c<128?0-1:
     c>=194&&c<=223?0-20:c==224?0-21:c>=225&&c<=236||c>=238&&c<=239?0-22:c==237?0-23:
     c==240?0-24:c>=241&&c<=243?0-25:c==244?0-26:0-99):
  a==0-2?(c==34||c==92||c==47||c==98||c==102||c==110||c==114||c==116?0-1:c==117?0-3:0-99):
  a>=0-6&&a<=0-3?sj_hex(c)!=1?0-99:a==0-6?0-1:a-1:
  a==0-20?c>=128&&c<=191?0-1:0-99:
  a==0-21?c>=160&&c<=191?0-20:0-99:
  a==0-22?c>=128&&c<=191?0-20:0-99:
  a==0-23?c>=128&&c<=159?0-20:0-99:
  a==0-24?c>=144&&c<=191?0-22:0-99:
  a==0-25?c>=128&&c<=191?0-22:0-99:
  a==0-26?c>=128&&c<=143?0-22:0-99:0-99;
/// Return exact end of a quoted JSON token; malformed/unfinished is negative.
effect(mmap) fn sj_string(p:int,pos:int,n:int)->int=
  pos>=n||buf_byte(p,pos)!=34?0-1:let a=iterate(sj_str_step,n-pos-1,0-1,p,pos+1) in a>=0?a:0-1;
/// Reject escaped object keys and identity tokens rather than infer decoded aliases.
effect(mmap) fn sj_plain_step(ok:int,i:int,p:int)->int=ok==1&&buf_byte(p,i)!=92?1:0;
/// Exact unescaped token bytes, validated by string scanner.
effect(mmap) fn sj_plain(p:int,n:int)->int=n>=0?iterate(sj_plain_step,n,1,p):0;
/// JSON token delimiter detection.
fn sj_delim(c:int)->int=c==32||c==9||c==44||c==93||c==125?1:0;
/// RFC JSON number lexical states, including exponent and fraction.
effect(mmap) fn sj_num_step(a:int,i:int,p:int,base:int,n:int)->int=
  a>=0||a==0-99?a:let j=base+i in let c=j==n?32:buf_byte(p,j) in
  sj_delim(c)==1?((a==0-3||a==0-4||a==0-6||a==0-9)?j:0-99):
  let d=c>=48&&c<=57?1:0 in let e=c==101||c==69?1:0 in
  a==0-1?(c==45?0-2:c==48?0-3:c>=49&&c<=57?0-4:0-99):
  a==0-2?(c==48?0-3:c>=49&&c<=57?0-4:0-99):
  a==0-3?(c==46?0-5:e==1?0-7:0-99):
  a==0-4?(d==1?0-4:c==46?0-5:e==1?0-7:0-99):
  a==0-5?(d==1?0-6:0-99):
  a==0-6?(d==1?0-6:e==1?0-7:0-99):
  a==0-7?(c==43||c==45?0-8:d==1?0-9:0-99):
  a==0-8?(d==1?0-9:0-99):
  a==0-9?(d==1?0-9:0-99):0-99;
/// Parse exactly one bounded number token.
effect(mmap) fn sj_number(p:int,pos:int,n:int)->int=let a=iterate(sj_num_step,n-pos+1,0-1,p,pos,n) in a>pos?a:0-1;
/// Push bounded array or object, isolated object serial for duplicate-key checks.
effect(mmap) fn sj_push(st:int,kind:int)->int=
  let d=sj_g(st,0)+1 in d>32?0:
  let r=sj_frame(st,d) in let serial=sj_g(st,2)+1 in
  1+((buf_set_u64(r,0,kind)+buf_set_u64(r,8,0)+buf_set_u64(r,16,serial)+buf_set_u64(r,24,0)+sj_s(st,0,d)+sj_s(st,2,serial))&0);
/// Pop a complete container; root closure is explicit.
effect(mmap) fn sj_pop(st:int)->int=
  let d=sj_g(st,0)-1 in d<0?0:1+((sj_s(st,0,d)+(d==0?sj_s(st,1,2):0))&0);
/// Reject exact duplicate raw canonical key in the same JSON object.
effect(mmap) fn sj_dup(a:int,i:int,st:int,p:int,n:int,serial:int)->int=
  a==1?1:let r=sj_key(st,i) in buf_u64(r,16)==serial&&drc_eq(p,n,buf_u64(r,0),buf_u64(r,8))==1?1:0;
/// Map only reviewed exact top-level identity field names.
effect(mmap) fn sj_code(a:int,i:int,st:int,p:int,n:int)->int=
  a>0?a:ss_is(st,i,p,n)==1?i+1:0;
/// Parse key token, distinguish top-level identity vs opaque nested metadata.
effect(mmap) fn sj_object_key(st:int,p:int,pos:int,n:int)->int=
  let end=sj_string(p,pos,n) in end<0?0-1:
  let kp=p+pos+1 in let kn=end-pos-2 in let d=sj_g(st,0) in let r=sj_frame(st,d) in
  let ix=sj_g(st,3) in let serial=buf_u64(r,16) in
  kn>4096||sj_plain(kp,kn)!=1||ix>=512||iterate(sj_dup,ix,0,st,kp,kn,serial)==1?0-1:
  let k=sj_key(st,ix) in let code=d==1?iterate(sj_code,5,0,st,kp,kn):0 in
  end+((buf_set_u64(k,0,kp)+buf_set_u64(k,8,kn)+buf_set_u64(k,16,serial)+sj_s(st,3,ix+1)+buf_set_u64(r,8,2)+buf_set_u64(r,24,code))&0);
/// Capture exact top-level required identity fields and editable raw token spans.
effect(mmap) fn sj_capture(st:int,code:int,p:int,n:int,kind:int)->int=
  code==0?1:
  code==3?
    (kind!=2?0:let v=ss_int(p,n) in v<0?0:1+((sj_s(st,14,v)+sj_s(st,15,p)+sj_s(st,16,n))&0)):
  kind!=1||n<2||sj_plain(p+1,n-2)!=1?0:
  let q=p+1 in let z=n-2 in
  code==1?drc_id_valid(q,z)!=1?0:1+((sj_s(st,10,q)+sj_s(st,11,z))&0):
  code==2?ss_path(q,z)!=1?0:1+((sj_s(st,12,q)+sj_s(st,13,z))&0):
  code==4?drc_hex(q,z,64)!=1?0:1+(sj_s(st,17,q)&0):
  code==5?(let schema=ss_is(st,5,q,z)==1?1:ss_is(st,6,q,z)==1?2:0 in schema==0?0:1+(sj_s(st,18,schema)&0)):0;
/// Parse one JSON value and update parent phase only after exact token validity.
effect(mmap) fn sj_value(st:int,p:int,pos:int,n:int)->int=
  let d=sj_g(st,0) in let r=sj_frame(st,d) in let code=d==1&&buf_u64(r,0)==1?buf_u64(r,24):0 in
  let c=buf_byte(p,pos) in
  c==123||c==91?(code!=0?0-1:let w=buf_set_u64(r,8,4) in sj_push(st+(w&0),c==123?1:2)==1?pos+1:0-1):
  let kind=c==34?1:c==45||c>=48&&c<=57?2:3 in
  let end=kind==1?sj_string(p,pos,n):kind==2?sj_number(p,pos,n):
    c==116&&pos+4<=n&&ss_is(st,7,p+pos,4)==1?pos+4:
    c==102&&pos+5<=n&&ss_is(st,8,p+pos,5)==1?pos+5:
    c==110&&pos+4<=n&&ss_is(st,9,p+pos,4)==1?pos+4:0-1 in
  end<=pos||sj_capture(st,code,p+pos,end-pos,kind)!=1?0-1:end+(buf_set_u64(r,8,4)&0);
/// Consume a single token from an exact bounded JSON object record.
effect(mmap) fn sj_parse_step(pos:int,i:int,st:int,p:int,n:int)->int=
  pos<0?pos:pos>=n?sj_g(st,0)==0&&sj_g(st,1)==2?pos:0-1:
  let c=buf_byte(p,pos) in c==32||c==9?pos+1:
  let d=sj_g(st,0) in d==0?
    (sj_g(st,1)!=0||c!=123?0-1:sj_push(st,1)!=1?0-1:pos+1+(sj_s(st,1,1)&0)):
  let r=sj_frame(st,d) in let kind=buf_u64(r,0) in let phase=buf_u64(r,8) in
  kind==1?
    (phase==0||phase==1?(c==125&&phase==0?sj_pop(st)==1?pos+1:0-1:c==34?sj_object_key(st,p,pos,n):0-1):
     phase==2?(c==58?pos+1+(buf_set_u64(r,8,3)&0):0-1):
     phase==3?sj_value(st,p,pos,n):
     (c==125?sj_pop(st)==1?pos+1:0-1:c==44?pos+1+(buf_set_u64(r,8,1)&0):0-1)):
  kind==2?
    (phase==0||phase==1?(c==93&&phase==0?sj_pop(st)==1?pos+1:0-1:sj_value(st,p,pos,n)):
     (c==93?sj_pop(st)==1?pos+1:0-1:c==44?pos+1+(buf_set_u64(r,8,1)&0):0-1)):0-1;
/// Clear parser state between records without touching immutable row bytes.
effect(mmap) fn sj_reset_step(a:int,i:int,st:int)->int=a+(sj_s(st,i,0)&0);
/// Accept fully parsed JSON object with exactly one required identity role each.
effect(mmap) fn sj_row(st:int,p:int,n:int)->int=
  n<=0||n>16384?0:let reset=iterate(sj_reset_step,32,0,st) in let end=iterate(sj_parse_step,n+1+(reset&0),0,st,p,n) in
  end==n&&sj_g(st,0)==0&&sj_g(st,1)==2&&sj_g(st,10)>0&&sj_g(st,12)>0&&sj_g(st,15)>0&&sj_g(st,17)>0?1:0;

/// Rooted component traversal for stable source and metadata observation.
effect(mmap,openat,close) fn ss_walk(a:int,i:int,st:int,p:int,n:int,mode:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let nm=st+14130000 in let l=i-a in let cp=iterate(drc_copy,l,0,nm,p+a) in let z=buf_set_byte(nm,l,0) in
   let prev=ss_g(st,21) in let fd=sys_openat(prev+((cp+z)&0),nm,mode==1||i<n?720896:657408,0) in
   let cl=prev==ss_g(st,20)?0:sys_close(prev) in let w=ss_s(st,21,fd) in cl!=0?(let z2=fd>=0?sys_close(fd):0 in 0-1+((z2+w)&0)):fd<0?fd+(w&0):i+1+(w&0)):a;
/// Open explicit absolute canonical root authority.
effect(mmap,openat,close) fn ss_root(st:int,p:int,n:int)->int=
  n<=1||n>511||buf_byte(p,0)!=47||ss_path(p+1,n-1)!=1?0-22:
  let slash=sys_openat(0-100,ss_lit(st,12),720896,0) in slash<0?slash:
  let w=ss_s(st,20,slash)+ss_s(st,21,slash) in let v=iterate(ss_walk,n+(w&0),0,st,p+1,n-1,1) in
  let cl=sys_close(slash) in v<0?v:cl!=0?0-1:let fd=ss_g(st,21) in fd+(ss_s(st,20,fd)&0);
/// Open exact source path within root, no symlink traversal.
effect(mmap,openat,close) fn ss_open(st:int,p:int,n:int)->int=
  ss_path(p,n)!=1?0-22:let w=ss_s(st,21,ss_g(st,20)) in let v=iterate(ss_walk,n+1+(w&0),0,st,p,n,0) in v<0?v:ss_g(st,21);
/// Stable complete regular metadata file with explicit 8MiB cap and exact EOF.
effect(mmap,openat,read,fstat,close) fn ss_read(st:int,k:int,p:int)->int=
  let q=ss_lit(st,k) in let fd=ss_open(st,q,buf_u64(q,120)) in fd<0?0-1:
  let a=st+14131000 in let sr=sys_fstat(fd,a) in let sz=buf_u64(a,48) in
  let ok=sr==0&&(bslice_get_u32_le(a,24)&61440)==32768&&sz>0&&sz<=8388608?1:0 in
  let got=ok==1?iterate(drc_read_step,144,0,fd,p,sz):0-1 in let eof=got==sz?sys_read(fd,a+128,1):0-1 in
  let sr2=eof==0?sys_fstat(fd,a+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==sz&&eof==0&&sr2==0&&cl==0&&drc_stat_same(a,a+256)==1?sz:0-1;
/// Fixed digest slots for passport, catalog, root and snapshot.
fn ss_digest(st:int,k:int)->int=st+14132000+k*64;
/// Record-specific proposal offsets; raw row and source role remain intact.
fn ss_extra(st:int,i:int)->int=st+42000000+i*32;
/// Exact unique source path row shared by distinct passport role IDs.
effect(mmap) fn ss_path_id(st:int,p:int,n:int)->int=
  let slot=drc_probe(st,1,p,n) in slot<0?0-1:
  let v=buf_u64(drc_map(st,1,slot),0) in v>0?v-1:
  let ix=drc_g(st,1) in ix>=4096?0-1:
  let r=drc_row(st,1,ix) in ix+((buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(drc_map(st,1,slot),0,ix+1)+drc_s(st,1,ix+1))&0);
/// Store one exact fully parsed identity role, fail on duplicate IDs.
effect(mmap) fn ss_add(st:int,p:int,n:int)->int=
  ss_g(st,0)>=4096||sj_row(st,p,n-1)!=1?10:
  let id=sj_g(st,10) in let il=sj_g(st,11) in let slot=drc_probe(st,2,id,il) in
  slot<0?10:buf_u64(drc_map(st,2,slot),0)!=0?11:
  let path=ss_path_id(st,sj_g(st,12),sj_g(st,13)) in path<0?10:
  let ix=ss_g(st,0) in let r=drc_row(st,2,ix) in let x=ss_extra(st,ix) in
  (buf_set_u64(r,0,id)+buf_set_u64(r,8,il)+buf_set_u64(r,16,p)+buf_set_u64(r,24,n)+
   buf_set_u64(r,32,sj_g(st,12))+buf_set_u64(r,40,sj_g(st,13))+buf_set_u64(r,48,sj_g(st,14))+
   buf_set_u64(r,56,sj_g(st,17))+drc_sha(st,p,n,r+64)+buf_set_u64(r,128,path)+buf_set_u64(r,136,sj_g(st,18))+
   buf_set_u64(x,0,sj_g(st,15)-p)+buf_set_u64(x,8,sj_g(st,16))+buf_set_u64(x,16,sj_g(st,17)-p)+
   buf_set_u64(drc_map(st,2,slot),0,ix+1)+ss_s(st,0,ix+1))&0;
/// Scan full LF-delimited JSONL; no blank/truncated record accepted.
effect(mmap) fn ss_line(a:int,i:int,st:int,p:int)->int=
  a<0?a:buf_byte(p,i)==10?(let rc=ss_add(st,p+a,i-a+1) in rc==0?i+1:0-rc):a;
/// Stream bounded source hash, not whole-file allocation.
effect(mmap,read) fn ss_hash_step(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in let p=st+14200000 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:a+got+(s256_update(st+8192,p,got)&0);
/// Store explicit source observation status/size/error with no fabricated digest.
effect(mmap) fn ss_obs_result(r:int,status:int,size:int,err:int)->int=
  (buf_set_u64(r,32,status)+buf_set_u64(r,40,size)+buf_set_u64(r,144,err))&0;
/// Observe one exact rooted regular source, stable pre/post, up to64MiB.
effect(mmap,openat,read,fstat,close) fn ss_observe(st:int,p:int,n:int,r:int)->int=
  let fd=ss_open(st,p,n) in fd<0?ss_obs_result(r,2,0,fd):
  let a=st+14131000 in let sr=sys_fstat(fd,a) in let sz=buf_u64(a,48) in
  let ok=sr==0&&(bslice_get_u32_le(a,24)&61440)==32768&&sz>=0&&sz<=67108864?1:0 in
  let c=st+8192 in let init=s256_init(c) in let got=ok==1?iterate(ss_hash_step,2048+(init&0),0,st,fd,sz):0-1 in
  let eof=got==sz?sys_read(fd,a+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,a+256):0-1 in let cl=sys_close(fd) in
  ok!=1?ss_obs_result(r,3,0,sr):got!=sz||eof!=0||sr2!=0||cl!=0||drc_stat_same(a,a+256)!=1?ss_obs_result(r,4,0,0):
  let fin=s256_final_hex(c) in (iterate(drc_copy,64+(fin&0),0,r+64,c+240)+ss_obs_result(r,1,sz,0))&0;
/// Observe every unique path once before mapping the distinct passport roles.
effect(mmap,openat,read,fstat,close) fn ss_observe_step(a:int,i:int,st:int)->int=
  let r=drc_row(st,1,i) in a+(ss_observe(st,buf_u64(r,0),buf_u64(r,8),r)&0);
/// Re-observe sources after inventory analysis; reject any changed observation.
effect(mmap,openat,read,fstat,close) fn ss_reobserve(ok:int,i:int,st:int)->int=
  ok==0?0:let r=drc_row(st,1,i) in let t=st+14134000 in let w=ss_observe(st,buf_u64(r,0),buf_u64(r,8),t) in
  buf_u64(t+(w&0),32)==buf_u64(r,32)&&buf_u64(t,40)==buf_u64(r,40)&&buf_u64(t,144)==buf_u64(r,144)&&
  (buf_u64(r,32)!=1||drc_eq(t+64,64,r+64,64)==1)?1:0;
/// Count one exact canonical gate reference, deduplicated per gate and source.
effect(mmap) fn ss_cov_exact(r:int,gate:int)->int=
  buf_u64(r,128)==gate?0:
  let p=buf_u64(r,136)==gate?1:0 in
  (buf_set_u64(r,48,buf_u64(r,48)+1)+buf_set_u64(r,56,buf_u64(r,56)-p)+buf_set_u64(r,128,gate))&0;
/// Count only prefix-only references for a gate not already exact.
effect(mmap) fn ss_cov_prefix(a:int,i:int,st:int,p:int,n:int,gate:int)->int=
  let r=drc_row(st,1,i) in let len=buf_u64(r,8) in
  len<=n||buf_u64(r,128)==gate||buf_u64(r,136)==gate||drc_eq(buf_u64(r,0),n,p,n)!=1?a:
  a+((buf_set_u64(r,56,buf_u64(r,56)+1)+buf_set_u64(r,136,gate))&0);
/// Observe exact source/input token, directory prefix distinguished explicitly.
effect(mmap) fn ss_cov_token(st:int,p:int,n:int,gate:int)->int=
  n<=0?0:let id=drc_find(st,1,p,n) in id>=0?ss_cov_exact(drc_row(st,1,id),gate):
  buf_byte(p,n-1)==47?iterate(ss_cov_prefix,drc_g(st,1),0,st,p,n,gate):0;
/// Walk comma-separated canonical input declaration tokens.
effect(mmap) fn ss_cov_inputs(a:int,i:int,st:int,p:int,n:int,gate:int)->int=
  (i==n||buf_byte(p,i)==44)?i+1+(ss_cov_token(st,p+a,i-a,gate)&0):a;
/// Exact canonical source/input path coverage; never inspect command substrings.
effect(mmap) fn ss_cov_row(a:int,i:int,st:int)->int=
  let r=tv_row(st,i) in let p=tv_buf(st) in
  let w=ss_cov_token(st,p+buf_u64(r,16),buf_u64(r,24),i+1) in
  let n=buf_u64(r,40) in a+(iterate(ss_cov_inputs,n+1+(w&0),0,st,p+buf_u64(r,32),n,i+1)&0);
/// Classify distinct role from current exact shared source observation.
effect(mmap) fn ss_status(st:int,r:int)->int=
  let p=drc_row(st,1,buf_u64(r,128)) in buf_u64(p,32)!=1?3:
  buf_u64(p,40)==buf_u64(r,48)&&drc_eq(p+64,64,buf_u64(r,56),64)==1?1:2;
/// Count exact inventory states and reference-aware role counts.
effect(mmap) fn ss_count_step(a:int,i:int,st:int)->int=
  let r=drc_row(st,2,i) in let p=drc_row(st,1,buf_u64(r,128)) in let s=ss_status(st,r) in
  a+((ss_s(st,4+s,ss_g(st,4+s)+1)+(buf_u64(p,48)>0?ss_s(st,8,ss_g(st,8)+1):0)+
       (buf_u64(p,56)>0?ss_s(st,9,ss_g(st,9)+1):0))&0);
/// Recheck global metadata identity after source observations and reference mapping.
effect(mmap,openat,read,fstat,close) fn ss_recheck_metadata(ok:int,i:int,st:int)->int=
  ok==0?0:let p=st+48000000 in let n=ss_read(st,10+i,p) in n<=0?0:
  let w=drc_sha(st,p,n,st+14132500) in drc_eq(st+14132500+(w&0),64,ss_digest(st,i),64);
/// Reopen current root path, not just held old descriptor.
effect(mmap,openat,close,fstat) fn ss_recheck_root(st:int)->int=
  let old=ss_g(st,20) in let fd=ss_root(st,ss_g(st,24),ss_g(st,25)) in fd<0?0+(ss_s(st,20,old)&0):
  let a=st+14131000 in let sr=sys_fstat(fd,a) in let ok=sr==0&&buf_u64(a,0)==ss_g(st,30)&&buf_u64(a,8)==ss_g(st,31)?1:0 in
  let cl=sys_close(fd) in let w=ss_s(st,20,old) in ok==1&&cl==0?1+(w&0):0;
/// Hash exact little-endian word into snapshot domain.
effect(mmap) fn ss_word(st:int,v:int)->int=
  let w=buf_set_u64(st+14133000,0,v) in s256_update(st+8192+(w&0),st+14133000,8);
/// Bind each exact raw passport row and current observed source role to snapshot.
effect(mmap) fn ss_hash_row(a:int,i:int,st:int)->int=
  let r=drc_row(st,2,i) in let p=drc_row(st,1,buf_u64(r,128)) in let c=st+8192 in
  let h=s256_update(c,r+64,64) in let s=ss_word(st+(h&0),buf_u64(p,32)) in let n=ss_word(st+(s&0),buf_u64(p,40)) in
  let e=ss_word(st+(n&0),buf_u64(p,144)) in let d=s256_update(c+(e&0),p+64,64) in
  let x=ss_word(st+(d&0),buf_u64(p,48)) in a+(ss_word(st+(x&0),buf_u64(p,56))&0);
/// Snapshot key binds physical root, exact metadata and complete observed source roles.
effect(mmap) fn ss_key(st:int)->int=
  let c=st+8192 in let q=ss_lit(st,16) in let a=s256_init(c) in let b=s256_update(c+(a&0),q,buf_u64(q,120)) in
  let r=s256_update(c+(b&0),ss_digest(st,2),64) in let d=ss_word(st+(r&0),ss_g(st,30)) in let i=ss_word(st+(d&0),ss_g(st,31)) in
  let h=s256_update(c+(i&0),ss_digest(st,0),64) in let h2=s256_update(c+(h&0),ss_digest(st,1),64) in let n=ss_word(st+(h2&0),ss_g(st,0)) in
  let rows=iterate(ss_hash_row,ss_g(st,0)+(n&0),0,st) in let f=s256_final_hex(c+(rows&0)) in
  iterate(drc_copy,64+(f&0),0,ss_digest(st,3),c+240);
/// Exact stdout byte slice.
effect(write) fn ss_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Output tab, no command text.
effect(write) fn ss_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Output one LF.
effect(write) fn ss_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Exact decimal size/ordinal/status.
effect(write) fn ss_num(v:int)->int=sys_write_i64(1,v)>=0?1:0;
/// Emit role schema class without inventing a modern schema for legacy rows.
effect(write) fn ss_schema_out(k:int)->int=
  (k==1?sys_write(1,"MODERN",6):k==2?sys_write(1,"GS_PROJECT",10):sys_write(1,"LEGACY",6))>0?1:0;
/// Emit exact verified role status, not release proof.
effect(write) fn ss_status_out(k:int)->int=
  (k==1?sys_write(1,"MATCH",5):k==2?sys_write(1,"DRIFT",5):sys_write(1,"UNRESOLVED",10))>0?1:0;
/// Read-only proposal location; role raw row hash and current source identity bound.
effect(mmap,write) fn ss_proposal(st:int,r:int,p:int,x:int)->int=
  let h=sys_write(1,"PROPOSAL\t",9) in let id=ss_w(buf_u64(r,0),buf_u64(r,8)) in let t=ss_tab() in let rh=ss_w(r+64,64) in
  let t2=ss_tab() in let off=ss_num(buf_u64(r,16)-drc_input(st,0)) in let t3=ss_tab() in let bo=ss_num(buf_u64(x,0)) in
  let t4=ss_tab() in let bl=ss_num(buf_u64(x,8)) in let t5=ss_tab() in let ho=ss_num(buf_u64(x,16)) in
  let t6=ss_tab() in let sz=ss_num(buf_u64(p,40)) in let t7=ss_tab() in let sh=ss_w(p+64,64) in let z=ss_nl() in
  h>0&&id+t+rh+t2+off+t3+bo+t4+bl+t5+ho+t6+sz+t7+sh+z==16?1:0;
/// Emit complete exact role record, including duplicate path roles and explicit unknowns.
effect(mmap,write) fn ss_record(ok:int,i:int,st:int)->int=
  ok==0?0:let r=drc_row(st,2,i) in let p=drc_row(st,1,buf_u64(r,128)) in let x=ss_extra(st,i) in let k=ss_status(st,r) in
  let h=sys_write(1,"RECORD\t",7) in let ord=ss_num(i) in let t=ss_tab() in let id=ss_w(buf_u64(r,0),buf_u64(r,8)) in
  let t2=ss_tab() in let path=ss_w(buf_u64(r,32),buf_u64(r,40)) in let t3=ss_tab() in let rh=ss_w(r+64,64) in
  let t4=ss_tab() in let sc=ss_schema_out(buf_u64(r,136)) in let t5=ss_tab() in let status=ss_status_out(k) in
  let t6=ss_tab() in let eb=ss_num(buf_u64(r,48)) in let t7=ss_tab() in let es=ss_w(buf_u64(r,56),64) in
  let t8=ss_tab() in let ab=k==3?sys_write(1,"-",1)==1?1:0:ss_num(buf_u64(p,40)) in
  let t9=ss_tab() in let ah=k==3?sys_write(1,"-",1)==1?1:0:ss_w(p+64,64) in
  let t10=ss_tab() in let ce=ss_num(buf_u64(p,48)) in let t11=ss_tab() in let cp=ss_num(buf_u64(p,56)) in
  let t12=ss_tab() in let bo=ss_num(buf_u64(x,0)) in let t13=ss_tab() in let bl=ss_num(buf_u64(x,8)) in
  let t14=ss_tab() in let ho=ss_num(buf_u64(x,16)) in let t15=ss_tab() in let os=ss_num(buf_u64(p,32)) in
  let t16=ss_tab() in let err=ss_num(buf_u64(p,144)) in let z=ss_nl() in
  h<=0||ord+t+id+t2+path+t3+rh+t4+sc+t5+status+t6+eb+t7+es+t8+ab+t9+ah+t10+ce+t11+cp+t12+bo+t13+bl+t14+ho+t15+os+t16+err+z!=34?0:
  ss_g(st,10)==2&&k==2&&ss_g(st,7)==0?ss_proposal(st,r,p,x):1;
/// Emit one exact global metadata identity and length.
effect(mmap,write) fn ss_global_out(st:int,k:int)->int=
  let h=k==0?sys_write(1,"PASSPORT\t",9):sys_write(1,"CATALOG\t",8) in
  let sh=ss_w(ss_digest(st,k),64) in let t=ss_tab() in let n=ss_num(ss_g(st,2+k)) in let z=ss_nl() in
  h>0&&sh+t+n+z==4?1:0;
/// Emit inventory cardinalities, proposal is never applied or release evidence.
effect(mmap,write) fn ss_summary(st:int)->int=
  let k=sys_write(1,"SNAPSHOT_SHA256\t",16) in let h=ss_w(ss_digest(st,3),64) in let z=ss_nl() in
  let a=sys_write(1,"GS_QA_SYNC_CONTRACTS_SNAPSHOT_END records=",42) in let b=ss_num(ss_g(st,0)) in
  let c=sys_write(1," unique_paths=",14) in let d=ss_num(drc_g(st,1)) in
  let e=sys_write(1," match=",7) in let f=ss_num(ss_g(st,5)) in let g=sys_write(1," drift=",7) in let j=ss_num(ss_g(st,6)) in
  let l=sys_write(1," unresolved=",12) in let m=ss_num(ss_g(st,7)) in
  let n=sys_write(1," exact_ref_records=",19) in let o=ss_num(ss_g(st,8)) in
  let p=sys_write(1," prefix_ref_records=",20) in let q=ss_num(ss_g(st,9)) in
  let r=sys_write(1," proposal_rows=",15) in let s=ss_num(ss_g(st,10)==2&&ss_g(st,7)==0?ss_g(st,6):0) in
  let tail=sys_write(1," applied=0 executed=0 release_ready=0\n",38) in
  k>0&&h+z+b+d+f+j+m+o+q+s==10&&a+c+e+g+l+n+p+r+tail>0?0:203;
/// Emit only after complete stable metadata and source observations.
effect(mmap,write) fn ss_emit(st:int)->int=
  let a=sys_write(1,"GS_QA_SYNC_CONTRACTS_SNAPSHOT mode=READ_ONLY action=",52) in
  let act=ss_g(st,10)==1?sys_write(1,"CHECK",5):ss_g(st,10)==2?sys_write(1,"PROPOSAL",8):sys_write(1,"VERIFY_KEY",10) in
  let b=sys_write(1," applied=0 executed=0 release_ready=0\n",38) in
  let rt=sys_write(1,"ROOT\t",5) in let rp=ss_w(ss_g(st,24),ss_g(st,25)) in let t=ss_tab() in
  let rh=ss_w(ss_digest(st,2),64) in let t2=ss_tab() in let dev=ss_num(ss_g(st,30)) in let t3=ss_tab() in let ino=ss_num(ss_g(st,31)) in let z=ss_nl() in
  let x=ss_global_out(st,0)+ss_global_out(st,1) in let y=iterate(ss_record,ss_g(st,0),1,st) in
  a>0&&act>0&&b>0&&rt>0&&rp+t+rh+t2+dev+t3+ino+z==8&&x==2&&y==1?ss_summary(st):203;
/// Full read-only inventory, exact stale snapshot precondition and no mutations.
effect(mmap,openat,read,fstat,close,write) fn ss_run(st:int)->int=
  let pn=ss_read(st,10,drc_input(st,0)) in let cn=ss_read(st,11,tv_buf(st)) in pn<=0||cn<=0?203:
  let vr=tv_validate(st,cn) in vr!=0?vr:
  let w=drc_sha(st,drc_input(st,0),pn,ss_digest(st,0))+drc_sha(st,tv_buf(st),cn,ss_digest(st,1))+ss_s(st,2,pn)+ss_s(st,3,cn) in
  let p=drc_input(st,0) in let end=iterate(ss_line,pn+(w&0),0,st,p) in end<0?0-end:end!=pn||ss_g(st,0)==0?10:
  let obs=iterate(ss_observe_step,drc_g(st,1),0,st) in let cov=iterate(ss_cov_row,tv_get(st,0)+(obs&0),0,st) in
  let count=iterate(ss_count_step,ss_g(st,0)+(cov&0),0,st) in
  ss_g(st,5)+ss_g(st,6)+ss_g(st,7)!=ss_g(st,0)?10:
  iterate(ss_recheck_metadata,2+(count&0),1,st)!=1||iterate(ss_reobserve,drc_g(st,1),1,st)!=1||ss_recheck_root(st)!=1?13:
  let key=ss_key(st) in ss_g(st,10)==3&&drc_eq(ss_digest(st,3)+(key&0),64,ss_g(st,26),64)!=1?13:
  let out=ss_emit(st+(key&0)) in out!=0?out:
  ss_g(st,7)>0||ss_g(st,10)==1&&ss_g(st,6)>0?13:0;
/// Explicit read-only check/proposal/key modes; no --fix action exists.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  let ac=cli_argc() in ac<3||ac>4?sys_exit(201):
  let st=sys_mmap_rw(58720256) in st<=0?sys_exit(202):
  let w=ss_literals(st) in let cmd=cli_argv_ptr(1) in let n=bslice_cstr_len(cmd,64) in
  let mode=ss_is(st+(w&0),13,cmd,n)==1?1:ss_is(st,14,cmd,n)==1?2:ss_is(st,15,cmd,n)==1?3:0 in
  mode==0||(mode==3?ac!=4:ac!=3)?sys_exit(201):
  let key=mode==3?cli_argv_ptr(3):0 in mode==3&&drc_hex(key,bslice_cstr_len(key,65),64)!=1?sys_exit(201):
  let root=cli_argv_ptr(2) in let rn=bslice_cstr_len(root,512) in let fd=ss_root(st,root,rn) in fd<0?sys_exit(13):
  let a=st+14131000 in let sr=sys_fstat(fd,a) in sr!=0?sys_exit(13):
  let z=ss_s(st,24,root)+ss_s(st,25,rn)+ss_s(st,26,key)+ss_s(st,30,buf_u64(a,0))+ss_s(st,31,buf_u64(a,8))+ss_s(st,10,mode)+drc_sha(st,root,rn,ss_digest(st,2)) in
  let rc=ss_run(st+(z&0)) in let cl=sys_close(fd) in sys_exit(rc==0&&cl!=0?203:rc);
