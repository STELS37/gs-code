import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_ci_tsv_core.gs"

// Static registry identity audit: no execution or recipe argument output.
/// Isolated scalar state beyond the shared catalog arena.
effect(mmap) fn dr_g(st:int,k:int)->int=buf_u64(st+14000000,k*8);
/// Store isolated scalar state.
effect(mmap) fn dr_s(st:int,k:int,v:int)->int=buf_set_u64(st+14000000,k*8,v);
/// Control literal storage with explicit byte count.
fn dr_lit(st:int,k:int)->int=st+20000+k*128;
/// Materialize fixed audit paths and registry schema tokens.
effect(mmap) fn dr_literals(st:int)->int=(buf_set_u64(dr_lit(st,0),0,32766977485385005)+
  buf_set_u64(dr_lit(st,0),120,7)+
  buf_set_u64(dr_lit(st,1),0,8371755662394615907)+
  buf_set_u64(dr_lit(st,1),8,30323)+
  buf_set_u64(dr_lit(st,1),120,10)+
  buf_set_u64(dr_lit(st,2),0,7074438559921498468)+
  buf_set_u64(dr_lit(st,2),8,8535293461399366005)+
  buf_set_u64(dr_lit(st,2),120,16)+
  buf_set_u64(dr_lit(st,3),0,7290611342035282276)+
  buf_set_u64(dr_lit(st,3),8,33340990083523960)+
  buf_set_u64(dr_lit(st,3),120,15)+
  buf_set_u64(dr_lit(st,4),0,7002380965883570532)+
  buf_set_u64(dr_lit(st,4),8,7956009159191783788)+
  buf_set_u64(dr_lit(st,4),16,8535293461415813477)+
  buf_set_u64(dr_lit(st,4),120,24)+
  buf_set_u64(dr_lit(st,5),0,6878234025876616227)+
  buf_set_u64(dr_lit(st,5),8,7381244139803143269)+
  buf_set_u64(dr_lit(st,5),16,7309474570566986857)+
  buf_set_u64(dr_lit(st,5),24,676510123067536483)+
  buf_set_u64(dr_lit(st,5),32,44936163937)+
  buf_set_u64(dr_lit(st,5),120,37)+
  buf_set_u64(dr_lit(st,6),0,7381244139803011363)+
  buf_set_u64(dr_lit(st,6),8,7309474570566986857)+
  buf_set_u64(dr_lit(st,6),16,676510123067536483)+
  buf_set_u64(dr_lit(st,6),24,44936163937)+
  buf_set_u64(dr_lit(st,6),120,29)+
  buf_set_u64(dr_lit(st,7),0,8247338215030417699)+
  buf_set_u64(dr_lit(st,7),8,7160552319165490287)+
  buf_set_u64(dr_lit(st,7),16,7955900612316327279)+
  buf_set_u64(dr_lit(st,7),24,7234297732287918708)+
  buf_set_u64(dr_lit(st,7),32,7018986873119797855)+
  buf_set_u64(dr_lit(st,7),40,8246782935885559090)+
  buf_set_u64(dr_lit(st,7),48,6879089492850142821)+
  buf_set_u64(dr_lit(st,7),56,2874351873517683)+
  buf_set_u64(dr_lit(st,7),120,63)+
  buf_set_u64(dr_lit(st,8),0,32770348699510116)+
  buf_set_u64(dr_lit(st,8),120,7)+
  buf_set_u64(dr_lit(st,9),0,8391162080374580590)+
  buf_set_u64(dr_lit(st,9),120,8)+
  buf_set_u64(dr_lit(st,10),0,7521962881231054638)+
  buf_set_u64(dr_lit(st,10),8,52172601634661)+
  buf_set_u64(dr_lit(st,10),120,14)+
  buf_set_u64(dr_lit(st,11),0,4919414392356030272)+
  buf_set_u64(dr_lit(st,11),8,64)+
  buf_set_u64(dr_lit(st,11),120,9)+
  buf_set_u64(dr_lit(st,12),0,8026308938844876077)+
  buf_set_u64(dr_lit(st,12),8,435610546285)+
  buf_set_u64(dr_lit(st,12),120,13)+
  buf_set_u64(dr_lit(st,13),0,26979)+
  buf_set_u64(dr_lit(st,13),120,2))&0;
/// Fixed input arenas: 8 MiB build/exec, 2 MiB alias ledger.
fn dr_input(st:int,k:int)->int=k==0?st+16777216:k==1?st+25165824:st+33554432;
/// Registry rows: key, raw location, relation metadata, exact SHA256.
fn dr_row(st:int,k:int,i:int)->int=st+36000000+k*655360+i*160;
/// Independent exact key maps, 8192 slots each.
fn dr_map(st:int,k:int,i:int)->int=st+40000000+k*65536+i*8;
/// Temporary TSV field pointer and byte count.
fn dr_field(st:int,i:int)->int=st+512+i*16;
/// Exact byte slice equivalence.
effect(mmap) fn dr_eq(p:int,n:int,q:int,k:int)->int=n==k&&n>=0?iterate(tv_eq_step,n,1,p,q):0;
/// Match against exact fixed literal.
effect(mmap) fn dr_lit_eq(st:int,k:int,p:int,n:int)->int=let q=dr_lit(st,k) in dr_eq(p,n,q,buf_u64(q,120));
/// Return parsed field pointer.
effect(mmap) fn dr_fp(st:int,i:int)->int=buf_u64(dr_field(st,i),0);
/// Return parsed field byte count.
effect(mmap) fn dr_fl(st:int,i:int)->int=buf_u64(dr_field(st,i),8);
/// Match parsed field to literal.
effect(mmap) fn dr_field_is(st:int,i:int,k:int)->int=dr_lit_eq(st,k,dr_fp(st,i),dr_fl(st,i));
/// Read bounded regular file chunks.
effect(mmap,read) fn dr_read_step(a:int,i:int,fd:int,p:int,n:int)->int=
  a<0||a>=n?a:let m=n-a in let want=m>65536?65536:m in
  let got=sys_read(fd,p+a,want) in got<=0||got>want?0-1:a+got;
/// Compare stable metadata excluding read atime.
effect(mmap) fn dr_stat_same(a:int,b:int)->int=
  buf_u64(a,0)==buf_u64(b,0)&&buf_u64(a,8)==buf_u64(b,8)&&bslice_get_u32_le(a,24)==bslice_get_u32_le(b,24)&&
  buf_u64(a,48)==buf_u64(b,48)&&buf_u64(a,88)==buf_u64(b,88)&&buf_u64(a,96)==buf_u64(b,96)&&
  buf_u64(a,104)==buf_u64(b,104)&&buf_u64(a,112)==buf_u64(b,112)?1:0;
/// Snapshot one fixed metadata file without opening recipe paths.
effect(mmap,openat,read,fstat,close) fn dr_read(st:int,k:int,p:int,cap:int)->int=
  let fd=sys_openat(dr_g(st,20),dr_lit(st,k),657408,0) in fd<0?0-1:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in let n=bslice_get_u64_le(stat,48) in
  let ok=sr==0&&(m&61440)==32768&&n>0&&n<=cap?1:0 in
  let got=ok==1?iterate(dr_read_step,cap/65536+16,0,fd,p,n):0-1 in
  let eof=got==n?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==n&&eof==0&&sr2==0&&cl==0&&dr_stat_same(stat,stat+256)==1?n:0-1;
/// Copy exact digest bytes.
effect(mmap) fn dr_copy(a:int,i:int,p:int,q:int)->int=a+(buf_set_byte(p,i,buf_byte(q,i))&0);
/// Compute SHA256 of exact bytes, row includes LF.
effect(mmap) fn dr_sha(st:int,p:int,n:int,dst:int)->int=
  let c=st+8192 in let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let f=s256_final_hex(c+(b&0)) in iterate(dr_copy,64+(f&0),0,dst,c+240);
/// Lowercase hexadecimal digit check.
effect(mmap) fn dr_hex_step(ok:int,i:int,p:int)->int=let c=buf_byte(p,i) in ok==1&&((c>=48&&c<=57)||(c>=97&&c<=102))?1:0;
/// Exact width hexadecimal field.
effect(mmap) fn dr_hex(p:int,n:int,k:int)->int=n==k?iterate(dr_hex_step,n,1,p):0;
/// Canonical catalog/exec ID.
effect(mmap) fn dr_id_valid(p:int,n:int)->int=n>0&&n<=128&&tv_alnum(buf_byte(p,0))==1?iterate(tv_id_char_step,n,1,p):0;
/// Validate CAS path component grammar without dereferencing path.
effect(mmap) fn dr_path_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let l=i-a in l<=0||(l==1&&buf_byte(p,a)==46)||(l==2&&buf_byte(p,a)==46&&buf_byte(p,a+1)==46)?0-1:i+1):
  let c=buf_byte(p,i) in tv_alnum(c)==1||c==45||c==95||c==46?a:0-1;
/// Exact lexical CAS token; no command interpretation.
effect(mmap) fn dr_cas(st:int,p:int,n:int)->int=
  let q=dr_lit(st,10) in let k=buf_u64(q,120) in n>k&&n<=1024&&dr_eq(p,k,q,k)==1&&iterate(dr_path_step,n+1,0,p,n)>=0?1:0;
/// Bounded canonical exit-code decimal digit.
effect(mmap) fn dr_rc_step(a:int,i:int,p:int)->int=a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>25?0-1:a*10+c-48;
/// Exit code in [0,255], no alternate spelling.
effect(mmap) fn dr_rc_valid(p:int,n:int)->int=
  n<=0||n>3||(n>1&&buf_byte(p,0)==48)?0:let v=iterate(dr_rc_step,n,0,p) in v>=0&&v<=255?1:0;
/// Split exact nonempty bounded TSV cells.
effect(mmap) fn dr_split_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==9)?
  (let k=dr_g(st,6) in i<=a||i-a>4096||k>=64?0-1:
   let f=dr_field(st,k) in i+1+((buf_set_u64(f,0,p+a)+buf_set_u64(f,8,i-a)+dr_s(st,6,k+1))&0)):a;
/// Store row slices without interpreting argv.
effect(mmap) fn dr_split(st:int,p:int,n:int)->int=
  n<=0||n>16384?0-1:let z=dr_s(st,6,0) in let a=iterate(dr_split_step,n+1+(z&0),0,st,p,n) in a<0?0-1:dr_g(st,6);
/// Exact map probe slot.
effect(mmap) fn dr_probe_one(a:int,i:int,st:int,k:int,p:int,n:int)->int=
  a>=0?a:let slot=(dr_g(st,19)+i)&8191 in let v=buf_u64(dr_map(st,k,slot),0) in
  v==0?slot:let r=dr_row(st,k,v-1) in dr_eq(p,n,buf_u64(r,0),buf_u64(r,8))==1?slot:0-1;
/// Probe 64-slot blocks to preserve average constant lookup cost.
effect(mmap) fn dr_probe_block(a:int,i:int,st:int,k:int,p:int,n:int)->int=
  a>=0?a:let w=dr_s(st,19,(dr_g(st,18)+i*64)&8191) in iterate(dr_probe_one,64+(w&0),0-1,st,k,p,n);
/// Resolve exact matching or empty hash slot.
effect(mmap) fn dr_probe(st:int,k:int,p:int,n:int)->int=
  let h=iterate(tv_hash_step,n,0,p) in let w=dr_s(st,18,h) in iterate(dr_probe_block,128+(w&0),0-1,st,k,p,n);
/// Find exact registry row or negative absence.
effect(mmap) fn dr_find(st:int,k:int,p:int,n:int)->int=
  let h=dr_probe(st,k,p,n) in h<0?0-1:buf_u64(dr_map(st,k,h),0)-1;
/// Find exact catalog row through shared validated index.
effect(mmap) fn dr_catalog(st:int,p:int,n:int)->int=
  let h=tv_probe(st,p-tv_buf(st),n) in h<0?0-1:buf_u64(tv_hash_cell(st,h),0)-1;
/// Derive exact catalog raw row length including LF from validated offsets.
effect(mmap) fn dr_catalog_len(r:int)->int=buf_u64(r,48)+buf_u64(r,56)+buf_u64(r,88)+2-buf_u64(r,0);
/// Report alias ledger errors without exposing argv.
effect(write) fn dr_error(p:int,n:int,k:int)->int=
  let a=sys_write(2,"GS_QA_DIRECT_LINEAGE_ERROR|",27) in let b=sys_write(2,p,n) in
  let c=k==1?sys_write(2,"|UNRECORDED_NONCATALOG\n",23):k==2?sys_write(2,"|MISSING_EXEC_ROW\n",18):k==3?sys_write(2,"|NOW_CATALOG_REVIEW\n",20):sys_write(2,"|CURRENT_ROW_CHANGED\n",21) in 13+((a+b+c)&0);
/// Count exact registered build references among argv cells.
effect(mmap) fn dr_ref_count(a:int,i:int,st:int,r:int)->int=
  let col=i+3 in let p=dr_fp(st,col) in let n=dr_fl(st,col) in let id=dr_find(st,0,p,n) in
  id>=0?(let b=dr_row(st,0,id) in let w=buf_set_u64(b,48,buf_u64(b,48)+1)+buf_set_u64(r,48,buf_u64(r,48)+1)+dr_s(st,13,dr_g(st,13)+1) in a+((w+(i==0?dr_s(st,12,dr_g(st,12)+1):0))&0)):
  dr_cas(st,p,n)==1?a+((buf_set_u64(r,56,buf_u64(r,56)+1)+dr_s(st,14,dr_g(st,14)+1))&0):a;
/// Record standard compile source identity; unsupported recipe shape stays opaque.
effect(mmap) fn dr_build_row(st:int,r:int,nf:int)->int=
  let std=nf>=7&&dr_field_is(st,3,11)==1&&dr_field_is(st,4,12)==1&&dr_eq(dr_fp(st,6),dr_fl(st,6),buf_u64(r,0),buf_u64(r,8))==1?1:0 in
  std==0?0:(buf_set_u64(r,32,dr_fp(st,5))+buf_set_u64(r,40,dr_fl(st,5))+dr_s(st,16,dr_g(st,16)+1))&0;
/// Record exact catalog membership and build token references.
effect(mmap) fn dr_exec_row(st:int,r:int,nf:int)->int=
  let id=dr_catalog(st,buf_u64(r,0),buf_u64(r,8)) in
  let w=buf_set_u64(r,32,id+1)+(id>=0?dr_s(st,10,dr_g(st,10)+1):dr_s(st,11,dr_g(st,11)+1)) in
  iterate(dr_ref_count,nf-3+(w&0),0,st,r)&0;
/// Bind recorded historical alias ID to exact current noncatalog exec row.
effect(mmap,write) fn dr_ledger_row(st:int,r:int)->int=
  let p=buf_u64(r,0) in let n=buf_u64(r,8) in let id=dr_find(st,1,p,n) in
  id<0?dr_error(p,n,2):let e=dr_row(st,1,id) in buf_u64(e,32)!=0?dr_error(p,n,3):
  dr_eq(dr_fp(st,3),dr_fl(st,3),e+64,64)!=1?dr_error(p,n,4):
  (buf_set_u64(r,32,dr_fp(st,1))+buf_set_u64(r,40,dr_fp(st,2))+buf_set_u64(e,40,dr_g(st,2)+1))&0;
/// Validate and store exact typed registry row, duplicate key is rc11.
effect(mmap,write) fn dr_store(st:int,p:int,n:int,k:int)->int=
  let nf=dr_split(st,p,n-1) in let key=dr_fp(st,0) in let len=dr_fl(st,0) in
  nf<4||(k==2&&nf!=4)||dr_g(st,k)>=4096?10:
  (k==0?dr_cas(st,key,len):dr_id_valid(key,len))!=1?10:
  k==2&&(dr_hex(dr_fp(st,1),dr_fl(st,1),40)!=1||dr_hex(dr_fp(st,2),dr_fl(st,2),64)!=1||dr_hex(dr_fp(st,3),dr_fl(st,3),64)!=1)?10:
  k!=2&&((dr_field_is(st,1,8)!=1&&dr_field_is(st,1,9)!=1)||dr_rc_valid(dr_fp(st,2),dr_fl(st,2))!=1)?10:
  let slot=dr_probe(st,k,key,len) in slot<0?10:buf_u64(dr_map(st,k,slot),0)!=0?11:
  let i=dr_g(st,k) in let r=dr_row(st,k,i) in
  let w=buf_set_u64(r,0,key)+buf_set_u64(r,8,len)+buf_set_u64(r,16,p)+buf_set_u64(r,24,n)+dr_sha(st,p,n,r+64) in
  let rc=k==0?dr_build_row(st+(w&0),r,nf):k==1?dr_exec_row(st+(w&0),r,nf):dr_ledger_row(st+(w&0),r) in
  rc!=0?rc:(buf_set_u64(dr_map(st,k,slot),0,i+1)+dr_s(st,k,i+1))&0;
/// Scan printable ASCII and exact LF/TSV records only.
effect(mmap,write) fn dr_line_step(a:int,i:int,st:int,p:int,k:int)->int=
  a<0?a:let c=buf_byte(p,i) in c==10?(let rc=dr_store(st,p+a,i-a+1,k) in rc==0?i+1:0-rc):c==9||(c>=32&&c<=126)?a:0-10;
/// Parse exact registry header and all records.
effect(mmap,write) fn dr_parse(st:int,k:int,n:int)->int=
  let p=dr_input(st,k) in let q=dr_lit(st,5+k) in let h=buf_u64(q,120) in
  n<h||dr_eq(p,h,q,h)!=1||buf_byte(p,n-1)!=10?10:
  let a=iterate(dr_line_step,n-h,0,st,p+h,k) in a<0?0-a:a==n-h?0:10;
/// Fail closed for unknown noncatalog alias rather than silently dropping it.
effect(mmap,write) fn dr_check_alias(rc:int,i:int,st:int)->int=
  rc!=0?rc:let r=dr_row(st,1,i) in buf_u64(r,32)==0&&buf_u64(r,40)==0?dr_error(buf_u64(r,0),buf_u64(r,8),1):0;
/// Exact stdout slice write.
effect(write) fn dr_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Write tab separator.
effect(write) fn dr_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Write LF terminator.
effect(write) fn dr_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Write nonnegative count.
effect(write) fn dr_num(n:int)->int=sys_write_i64(1,n)>=0?1:0;
/// Emit exact registry key only (not argument payload).
effect(mmap,write) fn dr_key(r:int)->int=dr_w(buf_u64(r,0),buf_u64(r,8));
/// Emit full file SHA256.
effect(mmap,write) fn dr_global(st:int,k:int)->int=
  let h=k==0?sys_write(1,"CATALOG\t",8):k==1?sys_write(1,"BUILD_REGISTRY\t",15):k==2?sys_write(1,"EXEC_REGISTRY\t",14):sys_write(1,"ALIAS_LINEAGE\t",14) in
  h>0&&dr_w(st+31000+k*64,64)==1&&dr_nl()==1?1:0;
/// Classify exact build source field relation, not semantic equivalence.
effect(mmap,write) fn dr_relation(st:int,e:int,b:int)->int=
  buf_u64(e,32)==0?sys_write(1,"NO_CATALOG",10):buf_u64(b,32)==0?sys_write(1,"OPAQUE_BUILD",12):
  let c=tv_row(st,buf_u64(e,32)-1) in
  dr_eq(buf_u64(b,32),buf_u64(b,40),tv_buf(st)+buf_u64(c,16),buf_u64(c,24))==1?sys_write(1,"CATALOG_SOURCE_MATCH",20):sys_write(1,"CATALOG_SOURCE_DIFF",19);
/// Emit exact build token links; absent CAS tokens expose ordinal only.
effect(mmap,write) fn dr_emit_ref(ok:int,i:int,st:int,e:int)->int=
  ok==0?0:let p=dr_fp(st,i+3) in let n=dr_fl(st,i+3) in let id=dr_find(st,0,p,n) in
  id<0?(dr_cas(st,p,n)==0?1:
    let a=sys_write(1,"MISSING_CAS\t",12) in let b=dr_key(e) in let c=dr_tab() in let d=dr_num(i) in let f=dr_nl() in a>0&&b+c+d+f==4?1:0):
  let b=dr_row(st,0,id) in let h=sys_write(1,"REF\t",4) in let k=dr_key(e) in let t=dr_tab() in let o=dr_num(i) in
  let t2=dr_tab() in let k2=dr_key(b) in let t3=dr_tab() in let sh=dr_w(b+64,64) in let t4=dr_tab() in
  let rel=dr_relation(st,e,b) in let end=dr_nl() in h>0&&k+t+o+t2+k2+t3+sh+t4+end==9&&rel>0?1:0;
/// Emit exact current catalog row SHA or dash for noncatalog row.
effect(mmap,write) fn dr_catalog_digest(st:int,e:int)->int=
  buf_u64(e,32)==0?(sys_write(1,"-",1)==1?1:0):
  let c=tv_row(st,buf_u64(e,32)-1) in let h=dr_sha(st,tv_buf(st)+buf_u64(c,0),dr_catalog_len(c),st+31300) in dr_w(st+31300+(h&0),64);
/// Emit recorded introduction commit and historical row SHA.
effect(mmap,write) fn dr_alias_digest(st:int,e:int)->int=
  buf_u64(e,40)==0?(sys_write(1,"-\t-",3)==3?1:0):
  let r=dr_row(st,2,buf_u64(e,40)-1) in let a=dr_w(buf_u64(r,32),40) in let t=dr_tab() in let b=dr_w(buf_u64(r,40),64) in a+t+b==3?1:0;
/// Emit static exec identity and exact build references.
effect(mmap,write) fn dr_emit_exec(ok:int,i:int,st:int)->int=
  ok==0?0:let e=dr_row(st,1,i) in let a=sys_write(1,"EXEC\t",5) in let k=dr_key(e) in let t=dr_tab() in
  let state=buf_u64(e,32)>0?sys_write(1,"CATALOG_MATCH",13):sys_write(1,"NONCATALOG_RECORDED",19) in
  let t2=dr_tab() in let sh=dr_w(e+64,64) in let t3=dr_tab() in let cs=dr_catalog_digest(st,e) in let t4=dr_tab() in
  let al=dr_alias_digest(st,e) in let t5=dr_tab() in let refs=dr_num(buf_u64(e,48)) in let t6=dr_tab() in
  let miss=dr_num(buf_u64(e,56)) in let end=dr_nl() in
  a<=0||state<=0||k+t+t2+sh+t3+cs+t4+al+t5+refs+t6+miss+end!=13?0:
  let nf=dr_split(st,buf_u64(e,16),buf_u64(e,24)-1) in nf<4?0:iterate(dr_emit_ref,nf-3,1,st,e);
/// Emit build target row SHA and count of exact exec cell references.
effect(mmap,write) fn dr_emit_build(ok:int,i:int,st:int)->int=
  ok==0?0:let b=dr_row(st,0,i) in let h=sys_write(1,"BUILD\t",6) in let k=dr_key(b) in let t=dr_tab() in
  let sh=dr_w(b+64,64) in let t2=dr_tab() in let kind=buf_u64(b,32)!=0?sys_write(1,"STANDARD_COMPILE",16):sys_write(1,"OPAQUE_BUILD",12) in
  let t3=dr_tab() in let n=dr_num(buf_u64(b,48)) in let e=dr_nl() in h>0&&kind>0&&k+t+sh+t2+t3+n+e==7?1:0;
/// Count build rows referenced by exact exec cells.
effect(mmap) fn dr_referenced(a:int,i:int,st:int)->int=a+(buf_u64(dr_row(st,0,i),48)>0?1:0);
/// Emit complete read-only schema and identity audit, never release evidence.
effect(mmap,write) fn dr_emit(st:int)->int=
  let h=sys_write(1,"GS_QA_DIRECT_REGISTRY_AUDIT mode=READ_ONLY executed=0 release_ready=0\n",70) in
  let g=dr_global(st,0)+dr_global(st,1)+dr_global(st,2)+dr_global(st,3) in
  let b=iterate(dr_emit_build,dr_g(st,0),1,st) in let e=iterate(dr_emit_exec,dr_g(st,1),1,st) in
  let ref=iterate(dr_referenced,dr_g(st,0),0,st) in
  let s=sys_write(1,"GS_QA_DIRECT_REGISTRY_AUDIT_END catalog=",40) in let c=dr_num(tv_get(st,0)) in
  let a1=sys_write(1," build=",7) in let n1=dr_num(dr_g(st,0)) in let a2=sys_write(1," exec=",6) in let n2=dr_num(dr_g(st,1)) in
  let a3=sys_write(1," matched=",9) in let n3=dr_num(dr_g(st,10)) in let a4=sys_write(1," noncatalog_recorded=",21) in let n4=dr_num(dr_g(st,11)) in
  let a5=sys_write(1," first_arg_build=",17) in let n5=dr_num(dr_g(st,12)) in let a6=sys_write(1," build_refs=",12) in let n6=dr_num(dr_g(st,13)) in
  let a7=sys_write(1," missing_cas_tokens=",20) in let n7=dr_num(dr_g(st,14)) in let a8=sys_write(1," referenced_builds=",19) in let n8=dr_num(ref) in
  let a9=sys_write(1," standard_builds=",17) in let n9=dr_num(dr_g(st,16)) in let end=sys_write(1," history=REQUIRES_FIXED_GIT_CHECK executed=0 release_ready=0\n",61) in
  h>0&&g==4&&b==1&&e==1&&s>0&&a1+a2+a3+a4+a5+a6+a7+a8+a9+end>0&&c+n1+n2+n3+n4+n5+n6+n7+n8+n9==10?0:203;
/// Validate all fixed metadata before emitting identities.
effect(mmap,openat,read,fstat,close,write) fn dr_run(st:int)->int=
  let fd=sys_openat(0-100,dr_lit(st,13),720896,0) in fd<0?203:
  let w=dr_s(st,20,fd) in let cat=dr_read(st+(w&0),1,tv_buf(st),8388608) in let b=dr_read(st,2,dr_input(st,0),8388608) in
  let e=dr_read(st,3,dr_input(st,1),8388608) in let l=dr_read(st,4,dr_input(st,2),2097152) in
  let cl=sys_close(fd) in cat<=0||b<=0||e<=0||l<=0||cl!=0?203:
  let tv=tv_validate(st,cat) in tv!=0?tv:let rb=dr_parse(st,0,b) in rb!=0?rb:
  let re=dr_parse(st,1,e) in re!=0?re:let rl=dr_parse(st,2,l) in rl!=0?rl:
  let al=iterate(dr_check_alias,dr_g(st,1),0,st) in al!=0?al:dr_g(st,2)!=dr_g(st,11)?13:
  let h=dr_sha(st,tv_buf(st),cat,st+31000)+dr_sha(st,dr_input(st,0),b,st+31064)+dr_sha(st,dr_input(st,1),e,st+31128)+dr_sha(st,dr_input(st,2),l,st+31192) in dr_emit(st+(h&0));
/// Read-only audit CLI, no execution or mutation mode.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  cli_argc()!=2?sys_exit(201):let st=sys_mmap_rw(67108864) in st<=0?sys_exit(202):
  let w=dr_literals(st) in let p=cli_argv_ptr(1) in dr_lit_eq(st+(w&0),0,p,bslice_cstr_len(p,64))!=1?sys_exit(201):
  let rc=dr_run(st) in rc==0?sys_exit(0):
  let a=sys_write(2,"GS_QA_DIRECT_REGISTRY_AUDIT_FAIL rc=",36) in let b=sys_write_i64(2,rc) in let c=sys_write(2,"\n",1) in sys_exit(rc+((a+b+c)&0));
