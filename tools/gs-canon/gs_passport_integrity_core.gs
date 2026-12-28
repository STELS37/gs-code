import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"
import "tools/gs-canon/gs_passport_json_core.gs"

// Mandatory passport verifier v2: strict full record inventory and exact
// ordinary source identity. Historical multipart is sorted direct regular
// .gs directory concatenation; declared parts are verified roles, not full
// membership authority. No writes, no command execution.
/// Caller-owned verifier scalar state, isolated from shared parser.
effect(mmap) fn pi_g(st:int,k:int)->int=buf_u64(st+14100488,k*8);
/// Store isolated verifier scalar.
effect(mmap) fn pi_s(st:int,k:int,v:int)->int=buf_set_u64(st+14100488,k*8,v);
/// Rooted path scratch and stable file stat slots.
fn pi_name(st:int)->int=st+14140000;
/// Fixed context table decoded bytes, bounded by full passport raw cap.
fn pi_context(st:int,i:int)->int=st+48000000+i;
/// Directory member records for two independent observations, name/len/size/SHA.
fn pi_member(st:int,pass:int,i:int)->int=st+58000000+pass*1500000+i*352;
/// Sorted directory member index array per observation.
fn pi_order(st:int,pass:int,i:int)->int=st+62000000+pass*32768+i*8;
/// Read one rooted canonical component without following symlinks.
effect(mmap,openat,close) fn pi_walk(a:int,i:int,st:int,p:int,n:int,dir:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=pi_name(st) in let l=i-a in let cp=iterate(drc_copy,l,0,name,p+a) in let z=buf_set_byte(name,l,0) in
   let prev=pi_g(st,20) in let fd=sys_openat(prev+((cp+z)&0),name,dir==1||i<n?720896:657408,0) in
   let cl=prev==pi_g(st,0)?0:sys_close(prev) in let w=pi_s(st,20,fd) in
   cl!=0?(let cc=fd>=0?sys_close(fd):0 in 0-1+((w+cc)&0)):fd<0?fd+(w&0):i+1+(w&0)):a;
/// Exact source path rooted at caller's CWD descriptor; directory mode explicit.
effect(mmap,openat,close) fn pi_open(st:int,p:int,n:int,dir:int)->int=
  n==0&&dir==1?sys_openat(pi_g(st,0),st+14141000,720896,0):
  ss_path(p,n)!=1?0-22:let w=pi_s(st,20,pi_g(st,0)) in
  let a=iterate(pi_walk,n+1+(w&0),0,st,p,n,dir) in a<0?a:pi_g(st,20);
/// Exact stable regular metadata read, 8MiB and complete EOF.
effect(mmap,openat,read,fstat,close) fn pi_read_passport(st:int,path:int,dst:int)->int=
  let fd=sys_openat(0-100,path,657408,0) in fd<0?0-1:
  let a=st+14142000 in let sr=sys_fstat(fd,a) in let n=buf_u64(a,48) in
  let ok=sr==0&&(bslice_get_u32_le(a,24)&61440)==32768&&n>0&&n<=8388608?1:0 in
  let got=ok==1?iterate(drc_read_step,144,0,fd,dst,n):0-1 in let eof=got==n?sys_read(fd,a+128,1):0-1 in
  let sr2=eof==0?sys_fstat(fd,a+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==n&&eof==0&&sr2==0&&cl==0&&drc_stat_same(a,a+256)==1?n:0-1;
/// Stream a source chunk into aggregate and optionally member SHA contexts.
effect(mmap,read) fn pi_stream(a:int,i:int,st:int,fd:int,n:int,dual:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in let p=st+14200000 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:
  a+got+((s256_update(st+8192,p,got)+(dual==1?s256_update(st+14148000,p,got):0))&0);
/// Exact stable regular file observation, preserving original 256MiB source bound.
effect(mmap,read,fstat,close) fn pi_hash_fd(st:int,fd:int,cap:int,dual:int,dst:int)->int=
  fd<0?0-1:let a=st+14142000 in let sr=sys_fstat(fd,a) in let n=buf_u64(a,48) in
  let ok=sr==0&&(bslice_get_u32_le(a,24)&61440)==32768&&n>=0&&n<=cap?1:0 in
  let c=dual==1?st+14148000:st+8192 in let init=dual==1?s256_init(c):0 in
  let got=ok==1?iterate(pi_stream,n/65536+128+(init&0),0,st,fd,n,dual):0-1 in
  let eof=got==n?sys_read(fd,a+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,a+256):0-1 in let cl=sys_close(fd) in
  ok!=1||got!=n||eof!=0||sr2!=0||cl!=0||drc_stat_same(a,a+256)!=1?0-1:
  let fin=s256_final_hex(c) in n+(iterate(drc_copy,64+(fin&0),0,dst,c+240)&0);
/// Two independent stable observations of ordinary source content.
effect(mmap,openat,read,fstat,close) fn pi_single(st:int,p:int,n:int)->int=
  let c=st+8192 in let a=s256_init(c) in let first=pi_hash_fd(st+(a&0),pi_open(st,p,n,0),268435456,0,st+14147000) in first<0?0-1:
  let b=s256_init(c) in let second=pi_hash_fd(st+(b&0),pi_open(st,p,n,0),268435456,0,st+14147064) in
  second!=first||drc_eq(st+14147000,64,st+14147064,64)!=1?0-1:first;
/// Determine ordinary regular file or directory without dereferencing symlink.
effect(mmap,openat,fstat,close) fn pi_type(st:int,p:int,n:int)->int=
  let fd=pi_open(st,p,n,0) in fd<0?0:
  let a=st+14142000 in let sr=sys_fstat(fd,a) in let cl=sys_close(fd) in
  sr!=0||cl!=0?0:let m=bslice_get_u32_le(a,24)&61440 in m==32768?1:m==16384?2:0;
/// Detect historical -parts/ path component marker.
effect(mmap) fn pi_marker_step(ok:int,i:int,p:int,n:int)->int=
  ok==1?1:i+7<=n&&buf_byte(p,i)==45&&buf_byte(p,i+1)==112&&buf_byte(p,i+2)==97&&buf_byte(p,i+3)==114&&buf_byte(p,i+4)==116&&buf_byte(p,i+5)==115&&buf_byte(p,i+6)==47?1:0;
/// Last slash offset for exact historical direct parent directory.
effect(mmap) fn pi_slash(a:int,i:int,p:int)->int=buf_byte(p,i)==47?i:a;
/// Find bounded terminating NUL inside one validated directory record.
effect(mmap) fn pi_nul(a:int,i:int,p:int)->int=a>=0?a:buf_byte(p,i)==0?i:0-1;
/// Exactly .gs suffix, not an arbitrary generated path or command.
effect(mmap) fn pi_gs_name(p:int,n:int)->int=n>=3&&buf_byte(p,n-3)==46&&buf_byte(p,n-2)==103&&buf_byte(p,n-1)==115?1:0;
/// Collect one complete directory record, bounded and exact.
effect(mmap) fn pi_dent(pos:int,i:int,st:int,n:int,pass:int)->int=
  pos<0||pos>=n?pos:pos+20>n?0-1:let p=st+14200000+pos in
  let len=bslice_get_u16_le(p,16) in len<24||len%8!=0||pos+len>n?0-1:
  let name=p+19 in let m=iterate(pi_nul,len-19,0-1,name) in m<=0||m>255?0-1:
  pi_gs_name(name,m)!=1?pos+len:
  ss_path(name,m)!=1?0-1:
  let k=pi_g(st,10+pass) in k>=4096?0-1:
  let r=pi_member(st,pass,k) in let cp=iterate(drc_copy,m,0,r,name) in
  pos+len+((buf_set_byte(r,m,0)+buf_set_u64(r,256,m)+pi_s(st,10+pass,k+1)+cp)&0);
/// Consume every directory chunk, distinguishing EOF from read failure.
effect(mmap,getdents64) fn pi_dir_read(a:int,i:int,st:int,fd:int,pass:int)->int=
  a!=0?a:let n=sys_getdents64(fd,st+14200000,65536) in n<0||n>65536?0-1:n==0?1:
  let end=iterate(pi_dent,4096,0,st,n,pass) in end==n?0:0-1;
/// Exact lexicographic name byte comparison.
effect(mmap) fn pi_cmp_byte(a:int,i:int,p:int,q:int)->int=
  a!=0?a:let x=buf_byte(p,i) in let y=buf_byte(q,i) in x<y?0-1:x>y?1:0;
/// Compare exact sorted directory names without locale/normalization.
effect(mmap) fn pi_cmp(st:int,pass:int,a:int,b:int)->int=
  let p=pi_member(st,pass,a) in let q=pi_member(st,pass,b) in let n=buf_u64(p,256) in let m=buf_u64(q,256) in
  let c=iterate(pi_cmp_byte,n<m?n:m,0,p,q) in c!=0?c:n<m?0-1:n>m?1:0;
/// Swap two sorted order indices.
effect(mmap) fn pi_swap(st:int,pass:int,a:int,b:int)->int=
  let p=pi_order(st,pass,a) in let q=pi_order(st,pass,b) in let x=buf_u64(p,0) in let y=buf_u64(q,0) in
  (buf_set_u64(p,0,y)+buf_set_u64(q,0,x))&0;
/// Bounded max-heap sift.
effect(mmap) fn pi_sift(root:int,i:int,st:int,pass:int,n:int)->int=
  root<0?root:let c=root*2+1 in c>=n?0-1:let right=c+1 in
  let best=right<n&&pi_cmp(st,pass,buf_u64(pi_order(st,pass,c),0),buf_u64(pi_order(st,pass,right),0))<0?right:c in
  pi_cmp(st,pass,buf_u64(pi_order(st,pass,root),0),buf_u64(pi_order(st,pass,best),0))<0?best+(pi_swap(st,pass,root,best)&0):0-1;
/// Initialize member index order.
effect(mmap) fn pi_sort_init(a:int,i:int,st:int,pass:int)->int=a+(buf_set_u64(pi_order(st,pass,i),0,i)&0);
/// Heapify internal node.
effect(mmap) fn pi_heap_build(a:int,i:int,st:int,pass:int,n:int)->int=a+(iterate(pi_sift,16,n/2-1-i,st,pass,n)&0);
/// Extract max into final sorted order.
effect(mmap) fn pi_heap_extract(a:int,i:int,st:int,pass:int,n:int)->int=
  let last=n-1-i in let w=pi_swap(st,pass,0,last) in a+(iterate(pi_sift,16+(w&0),0,st,pass,last)&0);
/// Reject duplicate directory names if observed.
effect(mmap) fn pi_sorted_unique(ok:int,i:int,st:int,pass:int)->int=
  ok==1&&pi_cmp(st,pass,buf_u64(pi_order(st,pass,i),0),buf_u64(pi_order(st,pass,i+1),0))<0?1:0;
/// Canonical sorted member index, exact uniqueness and nonempty directory.
effect(mmap) fn pi_sort(st:int,pass:int)->int=
  let n=pi_g(st,10+pass) in n<=0?0:
  let w=iterate(pi_sort_init,n,0,st,pass) in let h=iterate(pi_heap_build,n/2+(w&0),0,st,pass,n) in
  let e=iterate(pi_heap_extract,n-1+(h&0),0,st,pass,n) in iterate(pi_sorted_unique,n-1+(e&0),1,st,pass);
/// Find an exact direct directory member role.
effect(mmap) fn pi_find_name(a:int,i:int,st:int,p:int,n:int,pass:int)->int=
  a==1?1:let r=pi_member(st,pass,i) in drc_eq(p,n,r,buf_u64(r,256));
/// Check full declared part path against exact observed direct directory membership.
effect(mmap) fn pi_role_member(st:int,p:int,n:int,dirp:int,dirn:int,pass:int)->int=
  dirn==0?iterate(pi_find_name,pi_g(st,10+pass),0,st,p,n,pass):
  n<=dirn+1||drc_eq(p,dirn,dirp,dirn)!=1||buf_byte(p,dirn)!=47?0:
  iterate(pi_find_name,pi_g(st,10+pass),0,st,p+dirn+1,n-dirn-1,pass);
/// Every explicit part is a real direct regular .gs member; list is not full authority.
effect(mmap) fn pi_part_member(ok:int,i:int,st:int,p:int,n:int,pass:int)->int=
  ok==0?0:let r=sj_part(st,i) in pi_role_member(st,buf_u64(r,0),buf_u64(r,8),p,n,pass);
/// For ordinary single declared part, exact same primary path only.
effect(mmap) fn pi_part_primary(st:int,p:int,n:int)->int=
  iterate(sj_part_dup,sj_g(st,24),0,st,p,n);
/// Hash one sorted regular member into aggregate and its own digest.
effect(mmap,openat,read,fstat,close) fn pi_member_hash(total:int,i:int,st:int,pass:int,fd:int)->int=
  total<0?total:let r=pi_member(st,pass,buf_u64(pi_order(st,pass,i),0)) in
  let f=sys_openat(fd,r,657408,0) in let n=pi_hash_fd(st,f,268435456-total,1,r+272) in n<0?0-1:total+n+(buf_set_u64(r,264,n)&0);
/// Complete one stable sorted directory observation and aggregate digest.
effect(mmap,openat,read,fstat,close,getdents64) fn pi_measure_dir(st:int,p:int,n:int,pass:int)->int=
  let fd=pi_open(st,p,n,1) in fd<0?0-1:
  let a=st+14143000+pass*512 in let sr=sys_fstat(fd,a) in let ok=sr==0&&(bslice_get_u32_le(a,24)&61440)==16384?1:0 in
  let reset=pi_s(st,10+pass,0) in let read=ok==1?iterate(pi_dir_read,64+(reset&0),0,st,fd,pass):0-1 in
  let sort=read==1?pi_sort(st,pass):0 in
  let members=sort==1?iterate(pi_part_member,sj_g(st,24),1,st,p,n,pass):0 in
  let prim=pi_g(st,30)==1?pi_role_member(st,sj_g(st,12),sj_g(st,13),p,n,pass):1 in
  let c=st+8192 in let init=s256_init(c) in
  let total=members==1&&prim==1?iterate(pi_member_hash,pi_g(st,10+pass)+(init&0),0,st,pass,fd):0-1 in
  let sr2=sys_fstat(fd,a+256) in let cl=sys_close(fd) in
  ok!=1||read!=1||sort!=1||members!=1||prim!=1||total<0||sr2!=0||cl!=0||drc_stat_same(a,a+256)!=1?0-1:
  let fin=s256_final_hex(c) in total+(iterate(drc_copy,64+(fin&0),0,st+14147000+pass*64,c+240)&0);
/// Exact member-name/content equality across two independent sorted observations.
effect(mmap) fn pi_member_same(ok:int,i:int,st:int)->int=
  ok==0?0:let a=pi_member(st,0,buf_u64(pi_order(st,0,i),0)) in let b=pi_member(st,1,buf_u64(pi_order(st,1,i),0)) in
  drc_eq(a,buf_u64(a,256),b,buf_u64(b,256))==1&&buf_u64(a,264)==buf_u64(b,264)&&drc_eq(a+272,64,b+272,64)==1?1:0;
/// Historical aggregate of sorted direct regular .gs contents and exact role membership.
effect(mmap,openat,read,fstat,close,getdents64) fn pi_multipart(st:int,p:int,n:int,kind:int)->int=
  let slash=kind==2?n:iterate(pi_slash,n,0-1,p) in let dn=slash<0?0:slash in
  let set=pi_s(st,30,kind) in
  let a=pi_measure_dir(st+(set&0),p,dn,0) in a<0?0-1:
  let b=pi_measure_dir(st,p,dn,1) in
  b!=a||pi_g(st,10)!=pi_g(st,11)||drc_eq(st+14147000,64,st+14147064,64)!=1||
  iterate(pi_member_same,pi_g(st,10),1,st)!=1?0-1:a;
/// Record a unique passport ID, not a duplicate source path role.
effect(mmap) fn pi_id(st:int,p:int,n:int)->int=
  let k=drc_probe(st,2,p,n) in k<0||buf_u64(drc_map(st,2,k),0)!=0?0:
  let i=pi_g(st,2) in let r=drc_row(st,2,i) in
  1+((buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(drc_map(st,2,k),0,i+1))&0);
/// Record decoded exact context bytes; no hash-only equality or silent capacity.
effect(mmap) fn pi_ctx(st:int,p:int,n:int)->int=
  let off=pi_g(st,7) in let dst=pi_context(st,off) in
  let v=pj_decode(st,p,n,dst,8388608-off) in v<0?0:
  let cnt=pi_g(st,9)+(v>=35?1:0) in let w=pi_s(st,9,cnt) in v<=0?1+(w&0):
  let k=drc_probe(st,1,dst,v) in k<0?0:
  let prior=buf_u64(drc_map(st,1,k),0) in prior>0?1+((pi_s(st,12,pi_g(st,12)+1)+w)&0):
  let i=drc_g(st,1) in i>=4096?0:let r=drc_row(st,1,i) in
  1+((buf_set_u64(r,0,dst)+buf_set_u64(r,8,v)+buf_set_u64(drc_map(st,1,k),0,i+1)+drc_s(st,1,i+1)+pi_s(st,7,off+v)+w)&0);
/// Emit precise role error, never claim verified count for missing identity.
effect(mmap,write) fn pi_missing(st:int,p:int,n:int)->int=
  let w=sys_write(2,"PASSPORT_MISSING_OR_INVALID ",28) in let a=sys_write(2,p,n) in let z=sys_write(2,"\n",1) in
  (pi_s(st,6,pi_g(st,6)+1)+w+a+z)&0;
/// Emit exact identity drift for ordinary or aggregate source.
effect(mmap,write) fn pi_drift(st:int,p:int,n:int)->int=
  let w=sys_write(2,"PASSPORT_DRIFT ",15) in let a=sys_write(2,p,n) in let z=sys_write(2,"\n",1) in
  (pi_s(st,5,pi_g(st,5)+1)+w+a+z)&0;
/// Verify one parsed source role; ordinary SHA mandatory, described legacy multipart separate.
effect(mmap,openat,read,fstat,close,getdents64,write) fn pi_role(st:int)->int=
  let p=sj_g(st,12) in let n=sj_g(st,13) in let kind=pi_type(st,p,n) in
  let parts=sj_g(st,24) in let mark=iterate(pi_marker_step,n,0,p,n) in
  let mp=kind==2||kind==1&&(mark==1||parts>1)?1:0 in
  kind==0?pi_missing(st,p,n):
  mp==0?
    (sj_g(st,17)<=0||(parts==1&&pi_part_primary(st,p,n)!=1)?pi_missing(st,p,n):
     let w=pi_s(st,3,pi_g(st,3)+1) in let sz=pi_single(st+(w&0),p,n) in sz<0?pi_missing(st,p,n):
     sz!=sj_g(st,14)||drc_eq(st+14147000,64,sj_g(st,17),64)!=1?pi_drift(st,p,n):0):
  kind==1&&parts>1&&pi_part_primary(st,p,n)!=1?pi_missing(st,p,n):
  sj_g(st,17)<=0&&sj_g(st,18)==1?pi_missing(st,p,n):
  let w=pi_s(st,4,pi_g(st,4)+1) in let sz=pi_multipart(st+(w&0),p,n,kind) in sz<0?pi_missing(st,p,n):
  sz!=sj_g(st,14)||(sj_g(st,17)>0&&drc_eq(st+14147000,64,sj_g(st,17),64)!=1)?pi_drift(st,p,n):
  sj_g(st,17)<=0?pi_s(st,13,pi_g(st,13)+1)&0:0;
/// Strict full record parse and complete source role validation.
effect(mmap,openat,read,fstat,close,getdents64,write) fn pi_add(st:int,p:int,n:int)->int=
  pi_g(st,2)>=4096||sj_row_mode(st,p,n-1,1)!=1?10:
  pi_id(st,sj_g(st,10),sj_g(st,11))!=1?11:
  let desc=pj_decode(st,sj_g(st,19),sj_g(st,20),st+57000000,16384) in desc<0?10:
  let w=(desc>=35?pi_s(st,8,pi_g(st,8)+1):0)+pi_s(st,2,pi_g(st,2)+1) in
  pi_ctx(st+(w&0),sj_g(st,21),sj_g(st,22))!=1?10:pi_role(st);
/// Complete LF JSONL scanner; each record must parse, no partial accepted prefix.
effect(mmap,openat,read,fstat,close,getdents64,write) fn pi_line(a:int,i:int,st:int,p:int)->int=
  a<0?a:buf_byte(p,i)==10?(let rc=pi_add(st,p+a,i-a+1) in rc==0?i+1:0-rc):a;
/// Count all records before source observation, exact 4096 cap.
effect(mmap) fn pi_lf(a:int,i:int,p:int)->int=a+(buf_byte(p,i)==10?1:0);
/// Preserve existing standard PASS/FAIL summary metrics.
effect(write) fn pi_num(v:int)->int=sys_write_i64(1,v);
/// Emit pass only for complete ordinary/multipart inventory and metadata policy.
effect(mmap,write) fn pi_summary(st:int)->int=
  let n=pi_g(st,2) in let cs=pi_g(st,3) in let cm=pi_g(st,4) in let d=pi_g(st,5) in let m=pi_g(st,6) in
  let desc=pi_g(st,8) in let ctx=pi_g(st,9) in let dup=pi_g(st,12) in
  let pass=n>0&&cs+cm==n&&d==0&&m==0&&desc==n&&ctx==n&&dup==0?1:0 in
  let a=pass==1?sys_write(1,"PASSPORT_INTEGRITY=PASS entries=",32):sys_write(1,"PASSPORT_INTEGRITY=FAIL entries=",32) in
  let b=pi_num(n) in let c=sys_write(1," single=",8) in let e=pi_num(cs) in let f=sys_write(1," multipart=",11) in let g=pi_num(cm) in
  let h=sys_write(1," drift=",7) in let j=pi_num(d) in let k=sys_write(1," missing=",9) in let l=pi_num(m) in
  let o=sys_write(1," described=",11) in let q=pi_num(desc) in let r=sys_write(1," contextual=",12) in let s=pi_num(ctx) in
  let t=sys_write(1," dup_ctx=",9) in let u=pi_num(dup) in let z=sys_write(1,"\n",1) in
  let old=pi_g(st,13) in let legacy=old>0?sys_write(1,"PASSPORT_MULTIPART_LEGACY_SIZE_ONLY records=",44)+pi_num(old)+sys_write(1,"\n",1):0 in
  (pass==1?0:1)+((a+b+c+e+f+g+h+j+k+l+o+q+r+s+t+u+z+legacy)&0);
/// Emit fail-closed structural/metadata diagnostic, never partial PASS.
effect(write) fn pi_fail()->int=1+(sys_write(2,"PASSPORT_INTEGRITY_EXACT_PARSE_OR_STALE_FAIL\n",45)&0);
/// Mandatory full passport verification rooted at caller's current directory.
effect(mmap,openat,read,fstat,close,getdents64,write) fn pi_verify(st:int,path:int)->int=
  let w=ss_literals(st)+buf_set_byte(st+14141000,0,46)+buf_set_byte(st+14141000,1,0) in
  let root=sys_openat(0-100,st+14141000+(w&0),720896,0) in root<0?pi_fail():
  let rs=st+14144000 in let sr=sys_fstat(root,rs) in let set=pi_s(st,0,root) in
  let p=drc_input(st,0) in let n=sr==0?pi_read_passport(st+(set&0),path,p):0-1 in
  n<=0||buf_byte(p,n-1)!=10?(let cl=sys_close(root) in pi_fail()+(cl&0)):
  let rows=iterate(pi_lf,n,0,p) in rows<=0||rows>4096?(let cl=sys_close(root) in pi_fail()+(cl&0)):
  let h=drc_sha(st,p,n,st+14146000) in let end=iterate(pi_line,n+(h&0),0,st,p) in
  end!=n||pi_g(st,2)!=rows?(let cl=sys_close(root) in pi_fail()+(cl&0)):
  let n2=pi_read_passport(st,path,st+70000000) in let h2=n2==n?drc_sha(st,st+70000000,n2,st+14146064):0 in
  let sr2=sys_fstat(root,rs+256) in let cl=sys_close(root) in
  n2!=n||drc_eq(st+14146000,64,st+14146064+(h2&0),64)!=1||sr2!=0||cl!=0||buf_u64(rs,0)!=buf_u64(rs+256,0)||buf_u64(rs,8)!=buf_u64(rs+256,8)?pi_fail():
  pi_summary(st);
