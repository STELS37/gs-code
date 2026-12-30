import "std/slice.gs"

// Read-only, bounded, source-import dependency closure.
// CLI: gs-dep-graph <absolute-repository-root> <entry-relative-or-rooted>
// Outputs one absolute dependency path per line in DFS postorder, excluding
// the entry. Std manifest aliases resolve to physical source paths; only actual
// source imports create edges (manifest deps are metadata, not hidden imports).
// All file opens are rooted component-by-component, never follow symlinks.
/// Address of a node's 512-byte path and four metadata words.
fn dg_node(m:int,i:int)->int = m+4096+i*544;
/// Address of an alias table row: name ptr/len, physical path ptr/len.
fn dg_alias(m:int,i:int)->int = m+750000+i*32;
/// Copy one byte into a bounded destination.
effect(mmap) fn dg_copy_step(a:int,i:int,d:int,s:int)->int = a+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Copy exactly n bytes and terminate with NUL.
effect(mmap) fn dg_copy(d:int,s:int,n:int)->int = let x=iterate(dg_copy_step,n,0,d,s) in n+(buf_set_byte(d,n,0)&0)+(x&0);
/// Compare exactly one byte pair.
effect(mmap) fn dg_eq_step(ok:int,i:int,a:int,b:int)->int = ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Compare two byte slices of equal length.
effect(mmap) fn dg_eq(a:int,n:int,b:int,k:int)->int = n==k&&n>=0?iterate(dg_eq_step,n,1,a,b):0;
/// Recognize horizontal whitespace.
fn dg_ws(c:int)->int = c==32||c==9||c==13?1:0;
/// Skip leading horizontal whitespace.
effect(mmap) fn dg_left_step(st:int,i:int,p:int,b:int)->int =
  (st&1)!=0?st:let x=st>>1 in x<b&&dg_ws(buf_byte(p,x))==1?((x+1)<<1):(st|1);
/// Return the first non-whitespace offset.
effect(mmap) fn dg_left(p:int,a:int,b:int)->int = iterate(dg_left_step,(b-a)+1,a<<1,p,b)>>1;
/// Detect first requested delimiter in the range.
effect(mmap) fn dg_find_step(st:int,i:int,p:int,a:int,c:int)->int = st>=0?st:buf_byte(p,a+i)==c?a+i:st;
/// Return delimiter offset or -1 if absent.
effect(mmap) fn dg_find(p:int,a:int,b:int,c:int)->int = b>a?iterate(dg_find_step,b-a,0-1,p,a,c):0-1;
/// Print an exact structured failure; no stdout is emitted before validation.
effect(write,exit_group) fn dg_fail(code:int,a:int,an:int,b:int,bn:int)->int =
  let w=sys_write(2,"GS_DEP_GRAPH_ERROR|",19) in
  let z=code==1?sys_write(2, "ERR: IMPORT_MISSING|", 20):code==2?sys_write(2, "ERR: IMPORT_CYCLE|", 18):
    code==3?sys_write(2, "ERR: IMPORT_SYNTAX|", 19):code==4?sys_write(2, "ERR: IMPORT_ESCAPE|", 19):
    code==5?sys_write(2, "ERR: IMPORT_UNREADABLE|", 23):code==6?sys_write(2, "ERR: BOUND_EXCEEDED|", 20):
    code==7?sys_write(2, "ERR: MANIFEST_INVALID|", 22):sys_write(2, "ERR: ENTRY_MISSING|", 19) in
  let a1=an>0?sys_write(2,a,an):0 in let sep=sys_write(2, "ERR: |", 6) in
  let b1=bn>0?sys_write(2,b,bn):0 in let n=sys_write(2, "ERR: \n", 6) in
  sys_exit(1+((w+z+a1+sep+b1+n)&0));
/// Limit path components to unambiguous source-path bytes.
effect(mmap) fn dg_chars_step(ok:int,i:int,p:int)->int =
  let c=buf_byte(p,i) in ok==1&&((c>=65&&c<=90)||(c>=97&&c<=122)||(c>=48&&c<=57)||c==45||c==46||c==95)?1:0;
/// Append one normalized component or unwind one parent component.
effect(mmap) fn dg_norm_component(m:int,p:int,n:int)->int =
  let out=buf_u64(m,128) in let dep=buf_u64(m,136) in
  n==0||(n==1&&buf_byte(p,0)==46)?0:
  n==2&&buf_byte(p,0)==46&&buf_byte(p,1)==46?
    (dep<=0?0-1:let prior=buf_u64(m+256,(dep-1)*8) in
     (buf_set_u64(m,128,prior)+buf_set_u64(m,136,dep-1))&0):
  n>255||dep>=128||out+n+(out>0?1:0)>511||iterate(dg_chars_step,n,1,p)!=1?0-1:
  let sep=out>0?1:0 in let z=sep==1?buf_set_byte(m+2202048,out,47):0 in
  let c=dg_copy(m+2202048+out+sep,p,n) in
  (z+c+buf_set_u64(m+256,dep*8,out)+buf_set_u64(m,128,out+sep+n)+buf_set_u64(m,136,dep+1))&0;
/// Split path at slashes and normalize each component.
effect(mmap) fn dg_norm_step(st:int,i:int,m:int,p:int,n:int)->int =
  st<0?st:(i==n||buf_byte(p,i)==47)?
    (dg_norm_component(m,p+st,i-st)<0?0-1:i+1):st;
/// Normalize a root-relative path; reject traversal beyond the root.
effect(mmap) fn dg_norm(m:int,p:int,n:int)->int =
  n<=0||n>1023||buf_byte(p,0)==47?0-1:
  let a=buf_set_u64(m,128,0)+buf_set_u64(m,136,0) in
  let s=iterate(dg_norm_step,n+1+(a&0),0,m,p,n) in
  let l=buf_u64(m,128) in
  s<0||l<=0?0-1:l+(buf_set_byte(m+2202048,l,0)&0);
/// Open each normalized path component relative to the preceding directory.
effect(mmap,openat,close) fn dg_open_step(st:int,i:int,m:int,p:int,n:int)->int =
  st<0?st:(i==n||buf_byte(p,i)==47)?
  (let l=i-st in let name=m+2203072 in let c=dg_copy(name,p+st,l) in
   let prev=buf_u64(m,144) in
   let fd=sys_openat(prev+(c&0),name,i==n?657408:720896,0) in
   let cl=prev==buf_u64(m,0)?0:sys_close(prev) in
   let w=buf_set_u64(m,144,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):st;
/// Open one regular-file candidate using only directories below root.
effect(mmap,openat,close) fn dg_open(m:int,p:int,n:int)->int =
  let a=buf_set_u64(m,144,buf_u64(m,0)) in
  let r=iterate(dg_open_step,n+1+(a&0),0,m,p,n) in
  r<0?r:buf_u64(m,144);
/// Return 1 for regular readable candidate, zero for absent, -1 otherwise.
effect(mmap,openat,close,fstat) fn dg_probe(m:int,p:int,n:int)->int =
  let fd=dg_open(m,p,n) in fd==0-2?0:fd<0?0-1:
  let s=sys_fstat(fd,m+2048) in let mode=bslice_get_u32_le(m+2048,24) in
  let cl=sys_close(fd) in s==0&&(mode&61440)==32768&&cl==0?1:0-1;
/// Read bounded regular-file bytes, allowing short nonzero reads.
effect(read,mmap) fn dg_read_step(acc:int,i:int,fd:int,p:int,n:int)->int =
  acc<0||acc>=n?acc:let r=sys_read(fd,p+acc,n-acc) in r<=0?0-1:acc+r;
/// Read an entire regular file without following leaf or ancestor symlinks.
effect(mmap,openat,read,close,fstat) fn dg_read(m:int,path:int,len:int,out:int,cap:int)->int =
  let fd=dg_open(m,path,len) in fd<0?0-1:
  let rc=sys_fstat(fd,m+2048) in let mode=bslice_get_u32_le(m+2048,24) in
  let sz=bslice_get_u64_le(m+2048,48) in
  let ok=rc==0&&(mode&61440)==32768&&sz>=0&&sz<=cap?1:0 in
  let n=ok==1?iterate(dg_read_step,128,0,fd,out,sz):0-1 in
  let eof=n==sz&&ok==1?sys_read(fd,out+sz,1):0-1 in
  let cl=sys_close(fd) in
  rc==0&&(mode&61440)==32768&&sz>cap?0-2:
  n==sz&&ok==1&&eof==0&&cl==0?n:0-1;
/// Search aliases by exact logical name (never prefix-match).
effect(mmap) fn dg_alias_find_step(acc:int,i:int,m:int,p:int,n:int)->int =
  acc>=0?acc:let a=dg_alias(m,i) in dg_eq(buf_u64(a,0),buf_u64(a,8),p,n)==1?i:0-1;
/// Return alias index or -1 for absent.
effect(mmap) fn dg_alias_find(m:int,p:int,n:int)->int =
  iterate(dg_alias_find_step,buf_u64(m,56),0-1,m,p,n);
/// Parse one manifest row, validating exact alias uniqueness.
effect(mmap,write,exit_group) fn dg_manifest_line(m:int,a:int,b:int)->int =
  let p=m+800000 in a==b||buf_byte(p,a)==35?0:
  let t0=dg_find(p,a,b,9) in let t1=t0>=0?dg_find(p,t0+1,b,9):0-1 in
  let n=buf_u64(m,56) in
  t0<=a||t1<=t0+1||n>=512||dg_alias_find(m,p+a,t0-a)>=0?
    dg_fail(7,p+a,b-a,0,0):
  let r=dg_alias(m,n) in
  (buf_set_u64(r,0,p+a)+buf_set_u64(r,8,t0-a)+buf_set_u64(r,16,p+t0+1)+
   buf_set_u64(r,24,t1-t0-1)+buf_set_u64(m,56,n+1))&0;
/// Traverse full manifest by line without truncating long descriptions.
effect(mmap,write,exit_group) fn dg_manifest_step(a:int,i:int,m:int,n:int)->int =
  i<n&&buf_byte(m+800000,i)==0?dg_fail(7,m+800000+a,i-a,0,0):
  (i==n||buf_byte(m+800000,i)==10)?
  i+1+(dg_manifest_line(m,a,i)&0):a;
/// Load current repository alias map, refusing missing or malformed manifest.
effect(mmap,openat,read,close,fstat,write,exit_group) fn dg_manifest(m:int)->int =
  let p=m+2205120 in
  let a=buf_set_u64(p,0,7597116742995047539)+buf_set_u64(p,8,8535293461668259174)+buf_set_byte(p,16,0) in
  let n=dg_read(m,p+(a&0),16,m+800000,262144) in
  n<=0?dg_fail(7,p,16,0,0):
  let t=iterate(dg_manifest_step,n+1,0,m,n) in t&0;
/// Find the exact normalized path in the node table.
effect(mmap) fn dg_node_find_step(acc:int,i:int,m:int,p:int,n:int)->int =
  acc>=0?acc:let a=dg_node(m,i) in dg_eq(a,buf_u64(a,512),p,n)==1?i:0-1;
/// Intern one normalized physical path, deduplicating aliases and repeated edges.
effect(mmap,write,exit_group) fn dg_intern(m:int,p:int,n:int)->int =
  let k=iterate(dg_node_find_step,buf_u64(m,24),0-1,m,p,n) in
  k>=0?k:let next=buf_u64(m,24) in
  next>=1024?dg_fail(6,p,n,0,0):
  let a=dg_node(m,next) in
  let c=dg_copy(a,p,n) in next+((c+buf_set_u64(a,512,n)+buf_set_u64(m,24,next+1))&0);
/// Try normalizing and probing one candidate. Positive result is its canonical length.
effect(mmap,openat,close,fstat) fn dg_try(m:int,p:int,n:int)->int =
  let l=dg_norm(m,p,n) in l<0?0-2:
  let r=dg_probe(m,m+2202048,l) in r==1?l:r==0?0:0-1;
/// Test for the standard module prefix.
effect(mmap) fn dg_std(p:int,n:int)->int =
  n>=4&&buf_byte(p,0)==115&&buf_byte(p,1)==116&&buf_byte(p,2)==100&&buf_byte(p,3)==47?1:0;
/// Check for a source extension exactly.
effect(mmap) fn dg_gs(p:int,n:int)->int = n>=3&&buf_byte(p,n-3)==46&&buf_byte(p,n-2)==103&&buf_byte(p,n-1)==115?1:0;
/// Return the prefix length through the last slash.
effect(mmap) fn dg_dir_step(a:int,i:int,p:int)->int = buf_byte(p,i)==47?i+1:a;
/// Append the source extension if omitted.
effect(mmap) fn dg_ext(p:int,n:int)->int =
  dg_gs(p,n)==1?n:
  n+3+((buf_set_byte(p,n,46)+buf_set_byte(p,n+1,103)+buf_set_byte(p,n+2,115)+buf_set_byte(p,n+3,0))&0);
/// Print precise resolution failure with importing file and original token.
effect(mmap,write,exit_group) fn dg_resolve_fail(m:int,parent:int,t:int,n:int,r:int)->int =
  let a=dg_node(m,parent) in dg_fail(r==0?1:r==0-2?4:5,a,buf_u64(a,512),t,n);
/// Resolve an explicit relative import from its importing file's own directory.
effect(mmap,openat,close,fstat) fn dg_parent_try(m:int,parent:int,p:int,n:int)->int =
  let a=dg_node(m,parent) in
  let d=iterate(dg_dir_step,buf_u64(a,512),0,a) in
  let out=m+2204096 in
  let x=dg_copy(out,a,d) in let y=dg_copy(out+d,p,n) in
  dg_try(m,out,d+n+((x+y)&0));
/// Resolve alias, root path or containing-directory relative path, then intern.
effect(mmap,openat,close,fstat,write,exit_group) fn dg_resolve(m:int,parent:int,t:int,n:int)->int =
  n<=0||n>480?dg_resolve_fail(m,parent,t,n,0-2):
  let p=m+2201024 in let c=dg_copy(p,t,n) in
  let ne=dg_ext(p,n+(c&0)) in
  let absolute=buf_byte(p,0)==47?1:0 in
  let relative=buf_byte(p,0)==46&&(buf_byte(p,1)==47||(buf_byte(p,1)==46&&buf_byte(p,2)==47))?1:0 in
  let rl=buf_u64(m,16) in let root=buf_u64(m,8) in
  let rr=absolute==1?(ne>rl+1&&buf_byte(p,rl)==47&&dg_eq(p,rl,root,rl)==1?dg_try(m,p+rl+1,ne-rl-1):0-2):
    relative==1?dg_parent_try(m,parent,p,ne):dg_try(m,p,ne) in
  let res=rr!=0||absolute==1||relative==1?rr:
    dg_std(p,ne)==1?
      (let alias=dg_alias_find(m,p,dg_gs(t,n)==1?n-3:n) in alias<0?0:
       let row=dg_alias(m,alias) in dg_try(m,buf_u64(row,16),buf_u64(row,24))):
      dg_parent_try(m,parent,p,ne) in
  res<=0?dg_resolve_fail(m,parent,t,n,res):dg_intern(m,m+2202048,res);
/// Locate end of a bare source import token.
effect(mmap) fn dg_token_step(st:int,i:int,p:int,b:int)->int =
  (st&1)!=0?st:let x=st>>1 in
  x>=b||dg_ws(buf_byte(p,x))==1||buf_byte(p,x)==59?st|1:((x+1)<<1);
/// Recognize import as a complete first token, not an identifier prefix.
effect(mmap) fn dg_import(p:int,a:int,b:int)->int =
  b-a>=6&&buf_byte(p,a)==105&&buf_byte(p,a+1)==109&&buf_byte(p,a+2)==112&&buf_byte(p,a+3)==111&&buf_byte(p,a+4)==114&&buf_byte(p,a+5)==116&&
  (b-a==6||dg_ws(buf_byte(p,a+6))==1)?1:0;
/// Check optional semicolon, whitespace and line comment following import.
effect(mmap) fn dg_rest(p:int,a:int,b:int)->int =
  let x=dg_left(p,a,b) in let y=x<b&&buf_byte(p,x)==59?dg_left(p,x+1,b):x in
  y==b||(y+1<b&&buf_byte(p,y)==47&&buf_byte(p,y+1)==47)?1:0;
/// Persist one import edge with exact child identity.
effect(mmap,write,exit_group) fn dg_edge(m:int,node:int,child:int)->int =
  let n=buf_u64(m,32) in let a=dg_node(m,node) in n>=8192?dg_fail(6,a,buf_u64(a,512),0,0):
  (buf_set_u64(m+600000,n*8,child)+buf_set_u64(m,32,n+1))&0;
/// Parse a single import line; errors include originating source path.
effect(mmap,openat,close,fstat,write,exit_group) fn dg_source_line(m:int,node:int,a:int,b:int)->int =
  let p=m+1100000 in let x=dg_left(p,a,b) in
  dg_import(p,x,b)!=1?0:
  let s=dg_left(p,x+6,b) in let q=s<b?buf_byte(p,s):0 in
  let quoted=q==34||q==39?1:0 in let t=s+quoted in
  let e=quoted==1?dg_find(p,t,b,q):iterate(dg_token_step,b-t+1,t<<1,p,b)>>1 in
  let row=dg_node(m,node) in
  e<=t||dg_rest(p,e+quoted,b)!=1?dg_fail(3,row,buf_u64(row,512),p+x,b-x):
  let child=dg_resolve(m,node,p+t,e-t) in dg_edge(m,node,child);
/// Track block-comment and quoted-string state, skipping line comments.
effect(mmap) fn dg_comment_step(st:int,i:int,p:int,b:int)->int =
  let c=buf_byte(p,i) in let d=i+1<b?buf_byte(p,i+1):0 in
  (st&8)!=0?st:
  (st&16)!=0?st&15:
  (st&1)!=0?(c==42&&d==47?16:st):
  (st&2)!=0?(c==92?st|16:c==34?0:st):
  (st&4)!=0?(c==92?st|16:c==39?0:st):
  c==47&&d==47?8:c==47&&d==42?17:c==34?2:c==39?4:0;
/// Process an entire source line while retaining multiline comment state.
effect(mmap,openat,close,fstat,write,exit_group) fn dg_source_step(a:int,i:int,m:int,n:int,node:int)->int =
  i<n&&buf_byte(m+1100000,i)==0?
    (let row=dg_node(m,node) in dg_fail(3,row,buf_u64(row,512),0,0)):
  (i==n||buf_byte(m+1100000,i)==10)?
  (let block=buf_u64(m,96) in
   let r=block==0?dg_source_line(m,node,a,i):0 in
   let c=iterate(dg_comment_step,i-a,block,m+1100000+a,i-a) in
   i+1+((r+buf_set_u64(m,96,c&1))&0)):
  a;
/// Load a newly discovered source and collect all outgoing edges.
effect(mmap,openat,read,close,fstat,write,exit_group) fn dg_load_step(a:int,i:int,m:int)->int =
  i>=buf_u64(m,24)?a:
  let row=dg_node(m,i) in let l=buf_u64(row,512) in
  let len=dg_read(m,row,l,m+1100000,1048576) in len<0?dg_fail(len==0-2?6:5,row,l,0,0):
  let start=buf_u64(m,32) in
  let w=buf_set_u64(row,528,start)+buf_set_u64(m,96,0) in
  let r=iterate(dg_source_step,len+1+(w&0),0,m,len,i) in
  buf_u64(m,96)!=0?dg_fail(3,row,l,0,0):
  let end=buf_u64(m,32) in a+((r+buf_set_u64(row,536,end-start))&0);
/// Address of a DFS frame (node id and next outgoing edge).
fn dg_frame(m:int,i:int)->int = m+700000+i*16;
/// Push a white node onto the explicit DFS stack.
effect(mmap,write,exit_group) fn dg_push(m:int,node:int)->int =
  let n=buf_u64(m,40) in let row=dg_node(m,node) in
  n>=1024?dg_fail(6,row,buf_u64(row,512),0,0):
  let f=dg_frame(m,n) in
  (buf_set_u64(f,0,node)+buf_set_u64(f,8,0)+buf_set_u64(row,520,1)+buf_set_u64(m,40,n+1))&0;
/// Advance depth-first postorder and reject every back-edge (actual cycle).
effect(mmap,write,exit_group) fn dg_dfs_step(acc:int,i:int,m:int)->int =
  let depth=buf_u64(m,40) in depth==0?acc:
  let f=dg_frame(m,depth-1) in let id=buf_u64(f,0) in let row=dg_node(m,id) in
  let next=buf_u64(f,8) in let count=buf_u64(row,536) in
  next>=count?
    (let ord=buf_u64(m,48) in acc+((buf_set_u64(m+720000,ord*8,id)+buf_set_u64(m,48,ord+1)+buf_set_u64(row,520,2)+buf_set_u64(m,40,depth-1))&0)):
  let child=buf_u64(m+600000,(buf_u64(row,528)+next)*8) in let cr=dg_node(m,child) in
  let w=buf_set_u64(f,8,next+1) in let state=buf_u64(cr,520) in
  state==1?dg_fail(2,row,buf_u64(row,512),cr,buf_u64(cr,512)):
  state==0?acc+((w+dg_push(m,child))&0):acc+(w&0);
/// Emit a validated dependency path excluding the entry node (id zero).
effect(mmap,write) fn dg_emit_step(acc:int,i:int,m:int)->int =
  let id=buf_u64(m+720000,i*8) in id==0?acc:
  let row=dg_node(m,id) in let rl=buf_u64(m,16) in let pl=buf_u64(row,512) in
  let a=sys_write(1,buf_u64(m,8),rl) in let b=sys_write(1,"/",1) in
  let c=sys_write(1,row,pl) in let d=sys_write(1,"\n",1) in
  acc==1&&a==rl&&b==1&&c==pl&&d==1?1:0;
/// Validate root and entry, construct full graph, then emit order.
effect(mmap,openat,read,close,fstat,write,exit_group) fn dg_run(m:int,root:int,entry:int)->int =
  let rn=bslice_cstr_len(root,1024) in let en=bslice_cstr_len(entry,1024) in
  let rl=rn>1&&buf_byte(root,rn-1)==47?rn-1:rn in
  rn<=1||rn>=1024||en<=0||en>=1024||buf_byte(root,0)!=47?sys_exit(2):
  let rp=m+2206144 in let copied=dg_copy(rp,root,rl) in
  let rootfd=sys_openat(0-100,rp+(copied&0),720896,0) in rootfd<0?sys_exit(2):
  let h=buf_set_u64(m,0,rootfd)+buf_set_u64(m,8,rp)+buf_set_u64(m,16,rl) in
  let q=buf_byte(entry,0)==47?1:0 in
  let n=q==1?(en>rl+1&&buf_byte(entry,rl)==47&&dg_eq(entry,rl,root,rl)==1?dg_try(m,entry+rl+1,en-rl-1):0-2):
    dg_try(m,entry,en) in
  n<=0?dg_fail(n==0-2?4:8,entry,en,0,0):
  let id=dg_intern(m,m+2202048,n+(h&0)) in
  let mf=dg_manifest(m) in
  let g=iterate(dg_load_step,1024+(id&0),0,m) in
  let push=dg_push(m,0) in
  let bound=2*buf_u64(m,24)+buf_u64(m,32)+1 in
  let done=iterate(dg_dfs_step,bound+(push&0),0,m) in
  buf_u64(m,40)!=0||buf_u64(m,48)!=buf_u64(m,24)?dg_fail(6,entry,en,0,0):
  let emit=iterate(dg_emit_step,buf_u64(m,48)+(done&0),1,m) in
  let close=sys_close(rootfd) in sys_exit(emit==1&&close==0?((mf+g)&0):1);
/// Standalone strict dependency graph command; no shell and no output writes.
effect(mmap,openat,read,close,fstat,write,exit_group) fn main(x:int)->int =
  cli_argc()!=3?sys_exit(2):
  let m=sys_mmap_rw(4194304) in m<=0?sys_exit(1):dg_run(m,cli_argv_ptr(1),cli_argv_ptr(2));
