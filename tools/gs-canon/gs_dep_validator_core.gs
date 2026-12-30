import "std/slice.gs"

// Callable dependency validation core (fresh zeroed 4 MiB arena).
// Explicit repo root, entry and --dep paths establish local authority roots.
// Source imports resolve only inside those roots; actual source edges only.
// Returns 0 on validated graph, -1 on precise diagnostic; never exits process.
// No stdout until caller invokes dv_emit on a successful validated graph.
/// Address of a node's 512-byte path and four metadata words.
fn dv_node(m:int,i:int)->int = m+4096+i*544;
/// Address of an alias table row: name ptr/len, physical path ptr/len.
fn dv_alias(m:int,i:int)->int = m+750000+i*32;
/// Copy one byte into a bounded destination.
effect(mmap) fn dv_copy_step(a:int,i:int,d:int,s:int)->int = a+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Copy exactly n bytes and terminate with NUL.
effect(mmap) fn dv_copy(d:int,s:int,n:int)->int = let x=iterate(dv_copy_step,n,0,d,s) in n+(buf_set_byte(d,n,0)&0)+(x&0);
/// Compare exactly one byte pair.
effect(mmap) fn dv_eq_step(ok:int,i:int,a:int,b:int)->int = ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Compare two byte slices of equal length.
effect(mmap) fn dv_eq(a:int,n:int,b:int,k:int)->int = n==k&&n>=0?iterate(dv_eq_step,n,1,a,b):0;
/// Recognize horizontal whitespace.
fn dv_ws(c:int)->int = c==32||c==9||c==13?1:0;
/// Skip leading horizontal whitespace.
effect(mmap) fn dv_left_step(st:int,i:int,p:int,b:int)->int =
  (st&1)!=0?st:let x=st>>1 in x<b&&dv_ws(buf_byte(p,x))==1?((x+1)<<1):(st|1);
/// Return the first non-whitespace offset.
effect(mmap) fn dv_left(p:int,a:int,b:int)->int = iterate(dv_left_step,(b-a)+1,a<<1,p,b)>>1;
/// Detect first requested delimiter in the range.
effect(mmap) fn dv_find_step(st:int,i:int,p:int,a:int,c:int)->int = st>=0?st:buf_byte(p,a+i)==c?a+i:st;
/// Return delimiter offset or -1 if absent.
effect(mmap) fn dv_find(p:int,a:int,b:int,c:int)->int = b>a?iterate(dv_find_step,b-a,0-1,p,a,c):0-1;
/// Return stderr file descriptor for pipe-delimited diagnostic fields.
fn dv_stderr_fd() -> int = 2;
/// Print an exact structured failure; no stdout is emitted before validation.
effect(mmap,write) fn dv_fail(m:int,code:int,a:int,an:int,b:int,bn:int)->int =
  buf_u64(m,104)!=0?0-1:
  let save=buf_set_u64(m,104,code) in
  let w=sys_write(2,"GS_DEP_GRAPH_ERROR|",19) in
  let z=code==1?sys_write(dv_stderr_fd(), "IMPORT_MISSING|",15):code==2?sys_write(dv_stderr_fd(), "IMPORT_CYCLE|",13):
    code==3?sys_write(dv_stderr_fd(), "IMPORT_SYNTAX|",14):code==4?sys_write(dv_stderr_fd(), "IMPORT_ESCAPE|",14):
    code==5?sys_write(dv_stderr_fd(), "IMPORT_UNREADABLE|",18):code==6?sys_write(dv_stderr_fd(), "BOUND_EXCEEDED|",15):
    code==7?sys_write(dv_stderr_fd(), "MANIFEST_INVALID|",17):
    code==9?sys_write(dv_stderr_fd(), "EXPLICIT_DEP_MISSING|",21):code==10?sys_write(dv_stderr_fd(), "EXPLICIT_DEP_UNREADABLE|",24):sys_write(dv_stderr_fd(), "ENTRY_MISSING|",14) in
  let a1=an>0?sys_write(2,a,an):0 in let sep=sys_write(dv_stderr_fd(), "|",1) in
  let b1=bn>0?sys_write(2,b,bn):0 in let n=sys_write(dv_stderr_fd(), "\n",1) in
  0-1+((save+w+z+a1+sep+b1+n)&0);
/// Limit path components to unambiguous source-path bytes.
effect(mmap) fn dv_chars_step(ok:int,i:int,p:int)->int =
  let c=buf_byte(p,i) in ok==1&&((c>=65&&c<=90)||(c>=97&&c<=122)||(c>=48&&c<=57)||c==45||c==46||c==95)?1:0;
/// Append one normalized component or unwind one parent component.
effect(mmap) fn dv_norm_component(m:int,p:int,n:int)->int =
  let out=buf_u64(m,128) in let dep=buf_u64(m,136) in
  n==0||(n==1&&buf_byte(p,0)==46)?0:
  n==2&&buf_byte(p,0)==46&&buf_byte(p,1)==46?
    (dep<=0?0-1:let prior=buf_u64(m+256,(dep-1)*8) in
     (buf_set_u64(m,128,prior)+buf_set_u64(m,136,dep-1))&0):
  n>255||dep>=128||out+n+(out>0?1:0)>511||iterate(dv_chars_step,n,1,p)!=1?0-1:
  let sep=out>0?1:0 in let z=sep==1?buf_set_byte(m+2202048,out,47):0 in
  let c=dv_copy(m+2202048+out+sep,p,n) in
  (z+c+buf_set_u64(m+256,dep*8,out)+buf_set_u64(m,128,out+sep+n)+buf_set_u64(m,136,dep+1))&0;
/// Split path at slashes and normalize each component.
effect(mmap) fn dv_norm_step(st:int,i:int,m:int,p:int,n:int)->int =
  st<0?st:(i==n||buf_byte(p,i)==47)?
    (dv_norm_component(m,p+st,i-st)<0?0-1:i+1):st;
/// Normalize a root-relative path; reject traversal beyond the root.
effect(mmap) fn dv_norm(m:int,p:int,n:int)->int =
  n<=0||n>1023||buf_byte(p,0)==47?0-1:
  let a=buf_set_u64(m,128,0)+buf_set_u64(m,136,0) in
  let s=iterate(dv_norm_step,n+1+(a&0),0,m,p,n) in
  let l=buf_u64(m,128) in
  s<0||l<=0?0-1:l+(buf_set_byte(m+2202048,l,0)&0);
/// Open each normalized path component relative to the preceding directory.
effect(mmap,openat,close) fn dv_open_step(st:int,i:int,m:int,p:int,n:int)->int =
  st<0?st:(i==n||buf_byte(p,i)==47)?
  (let l=i-st in let name=m+2203072 in let c=dv_copy(name,p+st,l) in
   let prev=buf_u64(m,144) in
   let fd=sys_openat(prev+(c&0),name,i==n?657408:720896,0) in
   let cl=prev==buf_u64(m,0)?0:sys_close(prev) in
   let w=buf_set_u64(m,144,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):st;
/// Open one regular-file candidate using only directories below root.
effect(mmap,openat,close) fn dv_open(m:int,p:int,n:int)->int =
  let a=buf_set_u64(m,144,buf_u64(m,0)) in
  let r=iterate(dv_open_step,n+1+(a&0),0,m,p,n) in
  r<0?r:buf_u64(m,144);
/// One explicitly authorized directory (canonical path, length, open descriptor).
fn dv_root(m:int,i:int)->int = m+2300000+i*528;
/// Find exact already-registered directory path.
effect(mmap) fn dv_root_eq_step(acc:int,i:int,m:int,p:int,n:int)->int =
  acc>=0?acc:let row=dv_root(m,i) in dv_eq(row,buf_u64(row,512),p,n)==1?i:0-1;
/// Open each directory in an explicit canonical absolute root, closing prior descriptors.
effect(mmap,openat,close) fn dv_dir_open_step(st:int,i:int,m:int,p:int,n:int)->int =
  st<0?st:(i==n||buf_byte(p,i)==47)?
  (let l=i-st in let name=m+2203072 in let c=dv_copy(name,p+st,l) in
   let prev=buf_u64(m,152) in let fd=sys_openat(prev+(c&0),name,720896,0) in
   let cl=sys_close(prev) in let w=buf_set_u64(m,152,fd) in
   fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):st;
/// Walk the explicitly named root from slash without following ancestor symlinks.
effect(mmap,openat,close) fn dv_dir_open(m:int,p:int,n:int)->int =
  let z=m+2208192 in let a=buf_set_byte(z,0,47)+buf_set_byte(z,1,0) in
  let fd=sys_openat(0-100,z+(a&0),720896,0) in fd<0?fd:
  let b=buf_set_u64(m,152,fd) in
  let r=iterate(dv_dir_open_step,n+(b&0),0,m,p+1,n-1) in r<0?r:buf_u64(m,152);
/// Register an explicit directory root; never add a root from source imports.
effect(mmap,openat,close) fn dv_register(m:int,p:int,n:int)->int =
  n<=1||n>511||buf_byte(p,0)!=47?0-1:
  let k=iterate(dv_root_eq_step,buf_u64(m,112),0-1,m,p,n) in k>=0?k:
  let count=buf_u64(m,112) in count>=65?0-1:
  let row=dv_root(m,count) in let c=dv_copy(row,p,n) in
  let fd=dv_dir_open(m,row+(c&0),n) in fd<0?0-1:
  count+((buf_set_u64(row,512,n)+buf_set_u64(row,520,fd)+buf_set_u64(m,112,count+1))&0);
/// Select longest authorized root prefix, checking a complete component boundary.
effect(mmap) fn dv_auth_step(best:int,i:int,m:int,p:int,n:int)->int =
  let row=dv_root(m,i) in let l=buf_u64(row,512) in
  let bl=best<0?0:buf_u64(dv_root(m,best),512) in
  n>l+1&&l>bl&&buf_byte(p,l)==47&&dv_eq(row,l,p,l)==1?i:best;
/// Return authority index, or -1 if no explicit root covers the path.
effect(mmap) fn dv_auth(m:int,p:int,n:int)->int =
  iterate(dv_auth_step,buf_u64(m,112),0-1,m,p,n);
/// Open absolute canonical path within selected authorized root only.
effect(mmap,openat,close) fn dv_open_abs(m:int,p:int,n:int)->int =
  let id=dv_auth(m,p,n) in id<0?0-13:
  let row=dv_root(m,id) in let l=buf_u64(row,512) in
  let w=buf_set_u64(m,0,buf_u64(row,520)) in dv_open(m+(w&0),p+l+1,n-l-1);
/// Return 1 for regular readable candidate, zero for absent, -1 otherwise.
effect(mmap,openat,close,fstat) fn dv_probe(m:int,p:int,n:int)->int =
  let fd=dv_open_abs(m,p,n) in fd==0-2?0:fd<0?0-1:
  let s=sys_fstat(fd,m+2048) in let mode=bslice_get_u32_le(m+2048,24) in
  let cl=sys_close(fd) in s==0&&(mode&61440)==32768&&cl==0?1:0-1;
/// Read bounded regular-file bytes, allowing short nonzero reads.
effect(read,mmap) fn dv_read_step(acc:int,i:int,fd:int,p:int,n:int)->int =
  acc<0||acc>=n?acc:let r=sys_read(fd,p+acc,n-acc) in r<=0?0-1:acc+r;
/// Read an entire regular file without following leaf or ancestor symlinks.
effect(mmap,openat,read,close,fstat) fn dv_read(m:int,path:int,len:int,out:int,cap:int)->int =
  let fd=dv_open_abs(m,path,len) in fd<0?0-1:
  let rc=sys_fstat(fd,m+2048) in let mode=bslice_get_u32_le(m+2048,24) in
  let sz=bslice_get_u64_le(m+2048,48) in
  let ok=rc==0&&(mode&61440)==32768&&sz>=0&&sz<=cap?1:0 in
  let n=ok==1?iterate(dv_read_step,128,0,fd,out,sz):0-1 in
  let eof=n==sz&&ok==1?sys_read(fd,out+sz,1):0-1 in
  let cl=sys_close(fd) in
  rc==0&&(mode&61440)==32768&&sz>cap?0-2:
  n==sz&&ok==1&&eof==0&&cl==0?n:0-1;
/// Search aliases by exact logical name (never prefix-match).
effect(mmap) fn dv_alias_find_step(acc:int,i:int,m:int,p:int,n:int)->int =
  acc>=0?acc:let a=dv_alias(m,i) in dv_eq(buf_u64(a,0),buf_u64(a,8),p,n)==1?i:0-1;
/// Return alias index or -1 for absent.
effect(mmap) fn dv_alias_find(m:int,p:int,n:int)->int =
  iterate(dv_alias_find_step,buf_u64(m,56),0-1,m,p,n);
/// Parse one manifest row, validating exact alias uniqueness.
effect(mmap,write) fn dv_manifest_line(m:int,a:int,b:int)->int =
  let p=m+800000 in a==b||buf_byte(p,a)==35?0:
  let t0=dv_find(p,a,b,9) in let t1=t0>=0?dv_find(p,t0+1,b,9):0-1 in
  let n=buf_u64(m,56) in
  t0<=a||t1<=t0+1||n>=512||dv_alias_find(m,p+a,t0-a)>=0?
    dv_fail(m,7,p+a,b-a,0,0):
  let r=dv_alias(m,n) in
  (buf_set_u64(r,0,p+a)+buf_set_u64(r,8,t0-a)+buf_set_u64(r,16,p+t0+1)+
   buf_set_u64(r,24,t1-t0-1)+buf_set_u64(m,56,n+1))&0;
/// Traverse full manifest by line without truncating long descriptions.
effect(mmap,write) fn dv_manifest_step(a:int,i:int,m:int,n:int)->int =
  a<0||buf_u64(m,104)!=0?0-1:
  i<n&&buf_byte(m+800000,i)==0?dv_fail(m,7,m+800000+a,i-a,0,0):
  (i==n||buf_byte(m+800000,i)==10)?
  (let r=dv_manifest_line(m,a,i) in r<0?0-1:i+1+(r&0)):a;
/// Join normalized relative path to a registered root.
effect(mmap) fn dv_join_root(m:int,id:int,n:int)->int =
  let row=dv_root(m,id) in let l=buf_u64(row,512) in
  n<=0||l+1+n>511?0-2:
  let p=m+2207168 in let c=dv_copy(p,row,l) in
  let w=buf_set_byte(p,l,47) in let z=dv_copy(p+l+1,m+2202048,n) in
  l+1+n+((c+w+z)&0);
/// Normalize an explicit absolute path lexically, retaining leading slash.
effect(mmap) fn dv_abs_key(m:int,p:int,n:int)->int =
  n<=1||buf_byte(p,0)!=47?0-2:
  let l=dv_norm(m,p+1,n-1) in l<0||l+1>511?0-2:
  let k=m+2207168 in let w=buf_set_byte(k,0,47) in
  l+1+((w+dv_copy(k+1,m+2202048,l))&0);
/// Load repository alias map through authority zero, refusing malformed manifest.
effect(mmap,openat,read,close,fstat,write) fn dv_manifest(m:int)->int =
  let p=m+2205120 in
  let a=buf_set_u64(p,0,7597116742995047539)+buf_set_u64(p,8,8535293461668259174)+buf_set_byte(p,16,0) in
  let n=dv_norm(m,p+(a&0),16) in
  let k=dv_join_root(m,0,n) in
  let bytes=k>0?dv_read(m,m+2207168,k,m+800000,262144):0-1 in
  bytes<=0?dv_fail(m,7,p,16,0,0):
  let t=iterate(dv_manifest_step,bytes+1,0,m,bytes) in
  t<0||buf_u64(m,104)!=0?0-1:0;
/// Find the exact normalized path in the node table.
effect(mmap) fn dv_node_find_step(acc:int,i:int,m:int,p:int,n:int)->int =
  acc>=0?acc:let a=dv_node(m,i) in dv_eq(a,buf_u64(a,512),p,n)==1?i:0-1;
/// Intern one normalized physical path, deduplicating aliases and repeated edges.
effect(mmap,write) fn dv_intern(m:int,p:int,n:int)->int =
  let k=iterate(dv_node_find_step,buf_u64(m,24),0-1,m,p,n) in
  k>=0?k:let next=buf_u64(m,24) in
  next>=1024?dv_fail(m,6,p,n,0,0):
  let a=dv_node(m,next) in
  let c=dv_copy(a,p,n) in next+((c+buf_set_u64(a,512,n)+buf_set_u64(m,24,next+1))&0);
/// Try a relative path under one authorized root, leaving canonical absolute key.
effect(mmap,openat,close,fstat) fn dv_try(m:int,id:int,p:int,n:int)->int =
  let l=dv_norm(m,p,n) in l<0?0-2:
  let k=dv_join_root(m,id,l) in k<0?k:
  let r=dv_probe(m,m+2207168,k) in r==1?k:r==0?0:0-1;
/// Try an absolute source import only inside already-authorized roots.
effect(mmap,openat,close,fstat) fn dv_try_absolute(m:int,p:int,n:int)->int =
  let k=dv_abs_key(m,p,n) in k<0?k:dv_auth(m,m+2207168,k)<0?0-2:
  let r=dv_probe(m,m+2207168,k) in r==1?k:r==0?0:0-1;
/// Test for the standard module prefix.
effect(mmap) fn dv_std(p:int,n:int)->int =
  n>=4&&buf_byte(p,0)==115&&buf_byte(p,1)==116&&buf_byte(p,2)==100&&buf_byte(p,3)==47?1:0;
/// Check for a source extension exactly.
effect(mmap) fn dv_gs(p:int,n:int)->int = n>=3&&buf_byte(p,n-3)==46&&buf_byte(p,n-2)==103&&buf_byte(p,n-1)==115?1:0;
/// Return the prefix length through the last slash.
effect(mmap) fn dv_dir_step(a:int,i:int,p:int)->int = buf_byte(p,i)==47?i+1:a;
/// Append the source extension if omitted.
effect(mmap) fn dv_ext(p:int,n:int)->int =
  dv_gs(p,n)==1?n:
  n+3+((buf_set_byte(p,n,46)+buf_set_byte(p,n+1,103)+buf_set_byte(p,n+2,115)+buf_set_byte(p,n+3,0))&0);
/// Print precise resolution failure with importing file and original token.
effect(mmap,write) fn dv_resolve_fail(m:int,parent:int,t:int,n:int,r:int)->int =
  let a=dv_node(m,parent) in dv_fail(m,r==0?1:r==0-2?4:5,a,buf_u64(a,512),t,n);
/// Resolve a relative token within its importing file's own authority and directory.
effect(mmap,openat,close,fstat) fn dv_parent_try(m:int,parent:int,p:int,n:int)->int =
  let a=dv_node(m,parent) in let plen=buf_u64(a,512) in
  let id=dv_auth(m,a,plen) in id<0?0-2:
  let rootlen=buf_u64(dv_root(m,id),512)+1 in
  let absdir=iterate(dv_dir_step,plen,0,a) in
  let d=absdir-rootlen in d<0?0-2:
  let out=m+2204096 in
  let x=dv_copy(out,a+rootlen,d) in let y=dv_copy(out+d,p,n) in
  dv_try(m,id,out,d+n+((x+y)&0));
/// Resolve alias, authorized absolute path or relative source import, then intern.
effect(mmap,openat,close,fstat,write) fn dv_resolve(m:int,parent:int,t:int,n:int)->int =
  n<=0||n>480?dv_resolve_fail(m,parent,t,n,0-2):
  let p=m+2201024 in let c=dv_copy(p,t,n) in
  let ne=dv_ext(p,n+(c&0)) in
  let absolute=buf_byte(p,0)==47?1:0 in
  let relative=buf_byte(p,0)==46&&(buf_byte(p,1)==47||(buf_byte(p,1)==46&&buf_byte(p,2)==47))?1:0 in
  let rr=absolute==1?dv_try_absolute(m,p,ne):
    relative==1?dv_parent_try(m,parent,p,ne):dv_try(m,0,p,ne) in
  let res=rr!=0||absolute==1||relative==1?rr:
    dv_std(p,ne)==1?
      (let alias=dv_alias_find(m,p,dv_gs(t,n)==1?n-3:n) in alias<0?0:
       let row=dv_alias(m,alias) in dv_try(m,0,buf_u64(row,16),buf_u64(row,24))):
      dv_parent_try(m,parent,p,ne) in
  res<=0?dv_resolve_fail(m,parent,t,n,res):dv_intern(m,m+2207168,res);
/// Locate end of a bare source import token.
effect(mmap) fn dv_token_step(st:int,i:int,p:int,b:int)->int =
  (st&1)!=0?st:let x=st>>1 in
  x>=b||dv_ws(buf_byte(p,x))==1||buf_byte(p,x)==59?st|1:((x+1)<<1);
/// Recognize import as a complete first token, not an identifier prefix.
effect(mmap) fn dv_import(p:int,a:int,b:int)->int =
  b-a>=6&&buf_byte(p,a)==105&&buf_byte(p,a+1)==109&&buf_byte(p,a+2)==112&&buf_byte(p,a+3)==111&&buf_byte(p,a+4)==114&&buf_byte(p,a+5)==116&&
  (b-a==6||dv_ws(buf_byte(p,a+6))==1)?1:0;
/// Check optional semicolon, whitespace and line comment following import.
effect(mmap) fn dv_rest(p:int,a:int,b:int)->int =
  let x=dv_left(p,a,b) in let y=x<b&&buf_byte(p,x)==59?dv_left(p,x+1,b):x in
  y==b||(y+1<b&&buf_byte(p,y)==47&&buf_byte(p,y+1)==47)?1:0;
/// Persist one import edge with exact child identity.
effect(mmap,write) fn dv_edge(m:int,node:int,child:int)->int =
  let n=buf_u64(m,32) in let a=dv_node(m,node) in n>=8192?dv_fail(m,6,a,buf_u64(a,512),0,0):
  (buf_set_u64(m+600000,n*8,child)+buf_set_u64(m,32,n+1))&0;
/// Parse a single import line; errors include originating source path.
effect(mmap,openat,close,fstat,write) fn dv_source_line(m:int,node:int,a:int,b:int)->int =
  let p=m+1100000 in let x=dv_left(p,a,b) in
  dv_import(p,x,b)!=1?0:
  let s=dv_left(p,x+6,b) in let q=s<b?buf_byte(p,s):0 in
  let quoted=q==34||q==39?1:0 in let t=s+quoted in
  let e=quoted==1?dv_find(p,t,b,q):iterate(dv_token_step,b-t+1,t<<1,p,b)>>1 in
  let row=dv_node(m,node) in
  e<=t||dv_rest(p,e+quoted,b)!=1?dv_fail(m,3,row,buf_u64(row,512),p+x,b-x):
  let child=dv_resolve(m,node,p+t,e-t) in child<0?0-1:dv_edge(m,node,child);
/// Track block-comment and quoted-string state, skipping line comments.
effect(mmap) fn dv_comment_step(st:int,i:int,p:int,b:int)->int =
  let c=buf_byte(p,i) in let d=i+1<b?buf_byte(p,i+1):0 in
  (st&8)!=0?st:
  (st&16)!=0?st&15:
  (st&1)!=0?(c==42&&d==47?16:st):
  (st&2)!=0?(c==92?st|16:c==34?0:st):
  (st&4)!=0?(c==92?st|16:c==39?0:st):
  c==47&&d==47?8:c==47&&d==42?17:c==34?2:c==39?4:0;
/// Process an entire source line while retaining multiline comment state.
effect(mmap,openat,close,fstat,write) fn dv_source_step(a:int,i:int,m:int,n:int,node:int)->int =
  a<0||buf_u64(m,104)!=0?0-1:
  i<n&&buf_byte(m+1100000,i)==0?
    (let row=dv_node(m,node) in dv_fail(m,3,row,buf_u64(row,512),0,0)):
  (i==n||buf_byte(m+1100000,i)==10)?
  (let block=buf_u64(m,96) in
   let r=block==0?dv_source_line(m,node,a,i):0 in
   r<0?0-1:
   let c=iterate(dv_comment_step,i-a,block,m+1100000+a,i-a) in
   i+1+((r+buf_set_u64(m,96,c&1))&0)):
  a;
/// Load a newly discovered source and collect all outgoing edges.
effect(mmap,openat,read,close,fstat,write) fn dv_load_step(a:int,i:int,m:int)->int =
  a<0||buf_u64(m,104)!=0?0-1:i>=buf_u64(m,24)?a:
  let row=dv_node(m,i) in let l=buf_u64(row,512) in
  let len=dv_read(m,row,l,m+1100000,1048576) in len<0?dv_fail(m,len==0-2?6:5,row,l,0,0):
  let start=buf_u64(m,32) in
  let w=buf_set_u64(row,528,start)+buf_set_u64(m,96,0) in
  let r=iterate(dv_source_step,len+1+(w&0),0,m,len,i) in
  r<0||buf_u64(m,104)!=0?0-1:
  buf_u64(m,96)!=0?dv_fail(m,3,row,l,0,0):
  let end=buf_u64(m,32) in a+((r+buf_set_u64(row,536,end-start))&0);
/// Address of a DFS frame (node id and next outgoing edge).
fn dv_frame(m:int,i:int)->int = m+700000+i*16;
/// Push a white node onto the explicit DFS stack.
effect(mmap,write) fn dv_push(m:int,node:int)->int =
  let n=buf_u64(m,40) in let row=dv_node(m,node) in
  n>=1024?dv_fail(m,6,row,buf_u64(row,512),0,0):
  let f=dv_frame(m,n) in
  (buf_set_u64(f,0,node)+buf_set_u64(f,8,0)+buf_set_u64(row,520,1)+buf_set_u64(m,40,n+1))&0;
/// Advance depth-first postorder and reject every back-edge (actual cycle).
effect(mmap,write) fn dv_dfs_step(acc:int,i:int,m:int)->int =
  acc<0||buf_u64(m,104)!=0?0-1:
  let depth=buf_u64(m,40) in depth==0?acc:
  let f=dv_frame(m,depth-1) in let id=buf_u64(f,0) in let row=dv_node(m,id) in
  let next=buf_u64(f,8) in let count=buf_u64(row,536) in
  next>=count?
    (let ord=buf_u64(m,48) in acc+((buf_set_u64(m+720000,ord*8,id)+buf_set_u64(m,48,ord+1)+buf_set_u64(row,520,2)+buf_set_u64(m,40,depth-1))&0)):
  let child=buf_u64(m+600000,(buf_u64(row,528)+next)*8) in let cr=dv_node(m,child) in
  let w=buf_set_u64(f,8,next+1) in let state=buf_u64(cr,520) in
  state==1?dv_fail(m,2,row,buf_u64(row,512),cr,buf_u64(cr,512)):
  state==0?(let x=dv_push(m,child) in x<0?0-1:acc+((w+x)&0)):acc+(w&0);
/// Traverse every root in discovery order, including unused explicit dep roots.
effect(mmap,write) fn dv_dfs_root_step(acc:int,i:int,m:int)->int =
  acc<0||buf_u64(m,104)!=0?0-1:
  buf_u64(dv_node(m,i),520)!=0?acc:
  let p=dv_push(m,i) in p<0?0-1:
  let bound=2*buf_u64(m,24)+buf_u64(m,32)+1 in
  let r=iterate(dv_dfs_step,bound+(p&0),0,m) in r<0?0-1:acc+(r&0);
/// Emit one validated absolute dependency path (excluding the entry).
effect(mmap,write) fn dv_emit_step(acc:int,i:int,m:int)->int =
  let id=buf_u64(m+720000,i*8) in id==buf_u64(m,120)?acc:
  let row=dv_node(m,id) in let pl=buf_u64(row,512) in
  let a=sys_write(1,row,pl) in let b=sys_write(1,"\n",1) in
  acc==1&&a==pl&&b==1?1:0;
/// Emit only after a complete validated graph; return 1 on successful writes.
effect(mmap,write) fn dv_emit(m:int)->int =
  buf_u64(m,104)!=0||buf_u64(m,48)!=buf_u64(m,24)||buf_u64(m,24)==0?0:
  iterate(dv_emit_step,buf_u64(m,48),1,m);
/// Authorize a raw CLI entry or explicit dep; no extension rewriting of raw paths.
effect(mmap,openat,close,fstat,write) fn dv_authorize(m:int,p:int,kind:int)->int =
  let n=bslice_cstr_len(p,1024) in
  n<=0||n>=1024?dv_fail(m,kind==1?9:8,p,n,0,0):
  let absolute=buf_byte(p,0)==47?1:0 in
  let k=absolute==1?dv_abs_key(m,p,n):dv_try(m,0,p,n) in
  let key=m+2207168 in
  k<0?dv_fail(m,k==0-2?4:kind==1?10:8,p,n,0,0):
  k==0?dv_fail(m,kind==1?9:8,p,n,0,0):
  let id=dv_auth(m,key,k) in
  let reg=(absolute==1&&id<0)?
    (let d=iterate(dv_dir_step,k,0,key) in d<=1?0-1:dv_register(m,key,d-1)):id in
  reg<0?dv_fail(m,kind==1?10:8,p,n,0,0):
  let probe=absolute==1?dv_probe(m,key,k):1 in
  probe!=1?dv_fail(m,probe==0?(kind==1?9:8):kind==1?10:8,p,n,0,0):
  dv_intern(m,key,k);
/// Seed each explicitly passed dependency before entry, preserving CLI discovery order.
effect(mmap,openat,close,fstat,write) fn dv_seed_step(acc:int,i:int,m:int,deps:int)->int =
  acc<0||buf_u64(m,104)!=0?0-1:
  let id=dv_authorize(m,buf_u64(deps,i*8),1) in id<0?0-1:acc+(id&0);
/// Close one authority root; roots are never exposed to caller.
effect(mmap,close) fn dv_close_step(acc:int,i:int,m:int)->int =
  let fd=buf_u64(dv_root(m,i),520) in let rc=sys_close(fd) in acc==0&&rc==0?0:0-1;
/// Build graph and exact validation receipt; all errors return to caller.
effect(mmap,openat,read,close,fstat,write) fn dv_validate_raw(m:int,root:int,entry:int,deps:int,dep_n:int)->int =
  let rn=bslice_cstr_len(root,1024) in
  let rl=rn>1&&buf_byte(root,rn-1)==47?rn-1:rn in
  rn<=1||rn>=1024||dep_n<0||dep_n>64||buf_byte(root,0)!=47?dv_fail(m,8,root,rn,0,0):
  let key=dv_abs_key(m,root,rl) in key<=0?dv_fail(m,8,root,rl,0,0):
  let r=dv_register(m,m+2207168,key) in r!=0?dv_fail(m,8,root,rl,0,0):
  let mf=dv_manifest(m) in mf<0?0-1:
  let sd=iterate(dv_seed_step,dep_n,0,m,deps) in sd<0?0-1:
  let id=dv_authorize(m,entry,0) in id<0?0-1:
  let st=buf_set_u64(m,120,id) in
  let g=iterate(dv_load_step,1024+(st&0),0,m) in g<0?0-1:
  let done=iterate(dv_dfs_root_step,buf_u64(m,24),0,m) in done<0?0-1:
  buf_u64(m,40)!=0||buf_u64(m,48)!=buf_u64(m,24)?
    dv_fail(m,6,entry,bslice_cstr_len(entry,1024),0,0):0;
/// Validate using fresh zeroed arena; release every opened directory descriptor.
effect(mmap,openat,read,close,fstat,write) fn dv_validate(m:int,root:int,entry:int,deps:int,dep_n:int)->int =
  let result=dv_validate_raw(m,root,entry,deps,dep_n) in
  let close=iterate(dv_close_step,buf_u64(m,112),0,m) in
  result!=0?0-1:close!=0?dv_fail(m,5,root,bslice_cstr_len(root,1024),0,0):0;
/// Number of unique source modules in successful receipt (including entry).
effect(mmap) fn dv_count(m:int)->int = buf_u64(m,104)==0?buf_u64(m,24):0;
/// Return entry node index in discovery table.
effect(mmap) fn dv_entry(m:int)->int = buf_u64(m,104)==0?buf_u64(m,120):0-1;
/// Number of actual source import edges (explicit dep roots are not fake edges).
effect(mmap) fn dv_edges(m:int)->int = buf_u64(m,104)==0?buf_u64(m,32):0;
