import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_dep_validator_core.gs"

// Passive authored source graph receipt; never compiles or selects an entry.
// Existing callable validator graph layout is read only; driver/S1 proof separate.
/// Isolated scalar state.
effect(mmap) fn ai_g(st:int,k:int)->int=buf_u64(st,k*8);
/// Store isolated scalar state.
effect(mmap) fn ai_s(st:int,k:int,v:int)->int=buf_set_u64(st,k*8,v);
/// Fixed control literals.
fn ai_lit(st:int,k:int)->int=st+20000+k*128;
/// Materialize exact receipt/control domain tokens.
effect(mmap) fn ai_literals(st:int)->int=(buf_set_u64(ai_lit(st,0),0,8100116882380696877)+
  buf_set_u64(ai_lit(st,0),8,116)+
  buf_set_u64(ai_lit(st,0),120,9)+
  buf_set_u64(ai_lit(st,1),0,47)+
  buf_set_u64(ai_lit(st,1),120,1)+
  buf_set_u64(ai_lit(st,2),0,7597116742995047539)+
  buf_set_u64(ai_lit(st,2),8,8535293461668259174)+
  buf_set_u64(ai_lit(st,2),120,16)+
  buf_set_u64(ai_lit(st,3),0,7521962881231054638)+
  buf_set_u64(ai_lit(st,3),8,12133)+
  buf_set_u64(ai_lit(st,3),120,10)+
  buf_set_u64(ai_lit(st,4),0,5712908852465193799)+
  buf_set_u64(ai_lit(st,4),8,5932735303629686098)+
  buf_set_u64(ai_lit(st,4),16,5210736590508213571)+
  buf_set_u64(ai_lit(st,4),24,171005535)+
  buf_set_u64(ai_lit(st,4),120,28)+
  buf_set_u64(ai_lit(st,5),0,5712908852465193799)+
  buf_set_u64(ai_lit(st,5),8,5211884408034051410)+
  buf_set_u64(ai_lit(st,5),16,3555133793126404687)+
  buf_set_u64(ai_lit(st,5),24,10)+
  buf_set_u64(ai_lit(st,5),120,25))&0;
/// First and second fresh validator arenas, 4 MiB each.
fn ai_graph(st:int,k:int)->int=st+1048576+k*4194304;
/// Module identity table: file SHA, size, relative path SHA.
fn ai_module(st:int,i:int)->int=st+10000000+i*144;
/// Ordered explicit dependency argv pointers.
fn ai_deps(st:int)->int=st+30000;
/// Ordered explicit dependency node indices.
fn ai_dep_ids(st:int)->int=st+32000;
/// Copy one exact byte without adding terminator.
effect(mmap) fn ai_copy(a:int,i:int,p:int,q:int)->int=a+(buf_set_byte(p,i,buf_byte(q,i))&0);
/// Compare canonical path component bytes.
effect(mmap) fn ai_path_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let l=i-a in l<=0||(l==1&&buf_byte(p,a)==46)||(l==2&&buf_byte(p,a)==46&&buf_byte(p,a+1)==46)?0-1:i+1):
  let c=buf_byte(p,i) in ((c>=65&&c<=90)||(c>=97&&c<=122)||(c>=48&&c<=57)||c==45||c==46||c==95)?a:0-1;
/// Exact canonical relative source path; no traversal, symlink or implicit normalization.
effect(mmap) fn ai_rel(p:int,n:int)->int=
  n>0&&n<=511&&buf_byte(p,0)!=47&&iterate(ai_path_step,n+1,0,p,n)>=0?1:0;
/// Refuse generated CAS cache root/deps as authored source authority.
effect(mmap) fn ai_cache(st:int,p:int,n:int)->int=
  let q=ai_lit(st,3) in let k=buf_u64(q,120) in n>=k&&dv_eq(p,k,q,k)==1?1:0;
/// Rooted component traversal; mode1 directory final, mode0 regular file final.
effect(mmap,openat,close) fn ai_walk(a:int,i:int,st:int,p:int,n:int,mode:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+16384 in let l=i-a in let cp=iterate(ai_copy,l,0,name,p+a) in let z=buf_set_byte(name,l,0) in
   let prev=ai_g(st,6) in let fd=sys_openat(prev+((cp+z)&0),name,mode==1||i<n?720896:657408,0) in
   let cl=prev==ai_g(st,5)?0:sys_close(prev) in let w=ai_s(st,6,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Open exact absolute canonical authority root component by component from slash.
effect(mmap,openat,close) fn ai_root(st:int,p:int,n:int)->int=
  n<=1||n>511||buf_byte(p,0)!=47||ai_rel(p+1,n-1)!=1?0-1:
  let slash=sys_openat(0-100,ai_lit(st,1),720896,0) in slash<0?slash:
  let w=ai_s(st,5,slash)+ai_s(st,6,slash) in let v=iterate(ai_walk,n+(w&0),0,st,p+1,n-1,1) in
  let cl=sys_close(slash) in v<0?v:cl!=0?0-1:let fd=ai_g(st,6) in fd+(ai_s(st,5,fd)&0);
/// Open an exact repository-relative file from verified root descriptor.
effect(mmap,openat,close) fn ai_open(st:int,p:int,n:int)->int=
  ai_rel(p,n)!=1?0-1:
  let w=ai_s(st,6,ai_g(st,5)) in let v=iterate(ai_walk,n+1+(w&0),0,st,p,n,0) in v<0?v:ai_g(st,6);
/// Compare stable file observations, excluding atime.
effect(mmap) fn ai_stat_same(a:int,b:int)->int=
  buf_u64(a,0)==buf_u64(b,0)&&buf_u64(a,8)==buf_u64(b,8)&&bslice_get_u32_le(a,24)==bslice_get_u32_le(b,24)&&
  buf_u64(a,48)==buf_u64(b,48)&&buf_u64(a,88)==buf_u64(b,88)&&buf_u64(a,96)==buf_u64(b,96)&&
  buf_u64(a,104)==buf_u64(b,104)&&buf_u64(a,112)==buf_u64(b,112)?1:0;
/// Stream bounded source bytes into SHA context.
effect(mmap,read) fn ai_hash_step(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in let p=st+131072 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:a+got+(s256_update(st+8192,p,got)&0);
/// Exact stable regular source/manifest observation, same 1 MiB bound as validator.
effect(mmap,openat,read,fstat,close) fn ai_file(st:int,p:int,n:int,dst:int)->int=
  let fd=ai_open(st,p,n) in fd<0?0-1:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let mode=bslice_get_u32_le(stat,24) in let sz=bslice_get_u64_le(stat,48) in
  let ok=sr==0&&(mode&61440)==32768&&sz>=0&&sz<=1048576?1:0 in
  let c=st+8192 in let init=s256_init(c) in let got=ok==1?iterate(ai_hash_step,64+(init&0),0,st,fd,sz):0-1 in
  let eof=ok==1&&got==sz?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok!=1||got!=sz||eof!=0||sr2!=0||cl!=0||ai_stat_same(stat,stat+256)!=1?0-1:
  let fin=s256_final_hex(c) in sz+(iterate(ai_copy,64+(fin&0),0,dst,c+240)&0);
/// Hash exact control/path bytes, no filesystem interpretation.
effect(mmap) fn ai_sha(st:int,p:int,n:int,dst:int)->int=
  let c=st+8192 in let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in let f=s256_final_hex(c+(b&0)) in
  iterate(ai_copy,64+(f&0),0,dst,c+240);
/// Verify a validator module remains inside exact repository authority.
effect(mmap) fn ai_node_rel(st:int,m:int,i:int)->int=
  let r=dv_node(m,i) in let plen=buf_u64(r,512) in let rn=ai_g(st,1) in
  plen<=rn+1||dv_eq(r,rn,ai_g(st,0),rn)!=1||buf_byte(r,rn)!=47||ai_rel(r+rn+1,plen-rn-1)!=1||ai_cache(st,r+rn+1,plen-rn-1)==1?0:1;
/// Find exact requested entry/explicit path in validated discovery table.
effect(mmap) fn ai_find_step(a:int,i:int,m:int,rn:int,p:int,n:int)->int=
  a>=0?a:let r=dv_node(m,i) in let len=buf_u64(r,512) in len==rn+1+n&&dv_eq(r+rn+1,n,p,n)==1?i:0-1;
/// Resolve exact relative requested path to graph node ID.
effect(mmap) fn ai_find(st:int,m:int,p:int,n:int)->int=
  iterate(ai_find_step,dv_count(m),0-1,m,ai_g(st,1),p,n);
/// Validate ordered explicit dep argv path and retain exact token pointer.
effect(mmap) fn ai_dep_load(ok:int,i:int,st:int)->int=
  ok==0?0:let p=cli_argv_ptr(4+i) in let n=bslice_cstr_len(p,512) in
  ai_rel(p,n)!=1||ai_cache(st,p,n)==1?0:1+(buf_set_u64(ai_deps(st),i*8,p)&0);
/// Bind explicit dependency order to exact node IDs; duplicates remain ordered roles.
effect(mmap) fn ai_dep_map(ok:int,i:int,st:int)->int=
  ok==0?0:let p=buf_u64(ai_deps(st),i*8) in let n=bslice_cstr_len(p,512) in let id=ai_find(st,ai_graph(st,0),p,n) in
  id<0?0:1+(buf_set_u64(ai_dep_ids(st),i*8,id)&0);
/// Compare exact graph node path and outgoing edge metadata across validator passes.
effect(mmap) fn ai_node_eq(ok:int,i:int,st:int)->int=
  ok==0?0:let a=dv_node(ai_graph(st,0),i) in let b=dv_node(ai_graph(st,1),i) in
  ai_node_rel(st,ai_graph(st,0),i)!=1||ai_node_rel(st,ai_graph(st,1),i)!=1||
  dv_eq(a,buf_u64(a,512),b,buf_u64(b,512))!=1||buf_u64(a,528)!=buf_u64(b,528)||buf_u64(a,536)!=buf_u64(b,536)?0:1;
/// Compare exact ordered graph child index sequence.
effect(mmap) fn ai_edges_eq(ok:int,i:int,st:int)->int=
  ok==1&&buf_u64(ai_graph(st,0)+600000,i*8)==buf_u64(ai_graph(st,1)+600000,i*8)?1:0;
/// Compare exact DFS postorder node index sequence.
effect(mmap) fn ai_post_eq(ok:int,i:int,st:int)->int=
  ok==1&&buf_u64(ai_graph(st,0)+720000,i*8)==buf_u64(ai_graph(st,1)+720000,i*8)?1:0;
/// Require byte-exact passive graph structure stability across two validations.
effect(mmap) fn ai_graph_equal(st:int)->int=
  let a=ai_graph(st,0) in let b=ai_graph(st,1) in let n=dv_count(a) in let e=dv_edges(a) in
  n<=0||n!=dv_count(b)||e!=dv_edges(b)||dv_entry(a)!=dv_entry(b)?0:
  iterate(ai_node_eq,n,1,st)==1&&iterate(ai_edges_eq,e,1,st)==1&&iterate(ai_post_eq,n,1,st)==1?1:0;
/// Hash exact relative module path and source bytes on first validated pass.
effect(mmap,openat,read,fstat,close) fn ai_module_first(ok:int,i:int,st:int)->int=
  ok==0?0:let m=ai_graph(st,0) in ai_node_rel(st,m,i)!=1?0:
  let r=dv_node(m,i) in let rn=ai_g(st,1) in let p=r+rn+1 in let n=buf_u64(r,512)-rn-1 in
  let d=ai_module(st,i) in let size=ai_file(st,p,n,d) in size<0?0:
  1+((buf_set_u64(d,64,size)+ai_sha(st,p,n,d+72))&0);
/// Rehash every source after second graph pass and reject content or size drift.
effect(mmap,openat,read,fstat,close) fn ai_module_second(ok:int,i:int,st:int)->int=
  ok==0?0:let m=ai_graph(st,1) in let r=dv_node(m,i) in let rn=ai_g(st,1) in
  let size=ai_file(st,r+rn+1,buf_u64(r,512)-rn-1,st+31500) in let d=ai_module(st,i) in
  size<0||size!=buf_u64(d,64)||dv_eq(st+31500,64,d,64)!=1?0:1;
/// Hash a fixed little-endian u64 into current receipt serialization.
effect(mmap) fn ai_u64_hash(st:int,v:int)->int=
  let w=buf_set_u64(st+40000,0,v) in s256_update(st+8192+(w&0),st+40000,8);
/// Hash one ordered explicit dependency path identity.
effect(mmap) fn ai_dep_hash(a:int,i:int,st:int)->int=
  let id=buf_u64(ai_dep_ids(st),i*8) in a+(s256_update(st+8192,ai_module(st,id)+72,64)&0);
/// Hash one ordered child graph identity.
effect(mmap) fn ai_edge_hash(a:int,i:int,st:int,start:int)->int=
  a+(ai_u64_hash(st,buf_u64(ai_graph(st,0)+600000,(start+i)*8))&0);
/// Hash one complete discovery-order module identity and exact ordered outgoing edges.
effect(mmap) fn ai_module_hash(a:int,i:int,st:int)->int=
  let d=ai_module(st,i) in let r=dv_node(ai_graph(st,0),i) in let c=st+8192 in
  let x=s256_update(c,d+72,64) in let y=s256_update(c+(x&0),d,64) in
  let z=ai_u64_hash(st+(y&0),buf_u64(d,64)) in let w=ai_u64_hash(st+(z&0),buf_u64(r,536)) in
  a+(iterate(ai_edge_hash,buf_u64(r,536)+(w&0),0,st,buf_u64(r,528))&0);
/// Hash one exact DFS postorder node identity.
effect(mmap) fn ai_post_hash(a:int,i:int,st:int)->int=
  a+(ai_u64_hash(st,buf_u64(ai_graph(st,0)+720000,i*8))&0);
/// Portable source graph key excludes absolute checkout path but binds authored roles.
effect(mmap) fn ai_content_key(st:int)->int=
  let c=st+8192 in let q=ai_lit(st,4) in let a=s256_init(c) in let b=s256_update(c+(a&0),q,buf_u64(q,120)) in
  let m=s256_update(c+(b&0),st+31000,64) in let entry=ai_g(st,12) in let e=s256_update(c+(m&0),ai_module(st,entry)+72,64) in
  let ec=ai_u64_hash(st+(e&0),ai_g(st,4)) in let deps=iterate(ai_dep_hash,ai_g(st,4)+(ec&0),0,st) in
  let n=ai_u64_hash(st+(deps&0),ai_g(st,10)) in let ed=ai_u64_hash(st+(n&0),ai_g(st,11)) in let ei=ai_u64_hash(st+(ed&0),entry) in
  let md=iterate(ai_module_hash,ai_g(st,10)+(ei&0),0,st) in let post=iterate(ai_post_hash,ai_g(st,10)+(md&0),0,st) in
  let fin=s256_final_hex(c+(post&0)) in iterate(ai_copy,64+(fin&0),0,st+31128,c+240);
/// Physical authority key binds exact root path and observed device/inode to portable graph.
effect(mmap) fn ai_authority_key(st:int)->int=
  let c=st+8192 in let q=ai_lit(st,5) in let a=s256_init(c) in let b=s256_update(c+(a&0),q,buf_u64(q,120)) in
  let p=s256_update(c+(b&0),st+31064,64) in let d=ai_u64_hash(st+(p&0),ai_g(st,8)) in let i=ai_u64_hash(st+(d&0),ai_g(st,9)) in
  let g=s256_update(c+(i&0),st+31128,64) in let fin=s256_final_hex(c+(g&0)) in iterate(ai_copy,64+(fin&0),0,st+31192,c+240);
/// Safe exact stdout write.
effect(write) fn ai_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Emit tab separator.
effect(write) fn ai_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Emit LF.
effect(write) fn ai_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Emit numeric identity.
effect(write) fn ai_num(v:int)->int=sys_write_i64(1,v)>=0?1:0;
/// Emit exact relative graph path.
effect(mmap,write) fn ai_path_out(st:int,id:int)->int=
  let r=dv_node(ai_graph(st,0),id) in let rn=ai_g(st,1) in ai_w(r+rn+1,buf_u64(r,512)-rn-1);
/// Emit requested authored entry, not compiled selected entry.
effect(mmap,write) fn ai_entry_out(st:int)->int=
  let id=ai_g(st,12) in let h=sys_write(1,"AUTHORED_ENTRY\t",15) in let a=ai_num(id) in let t=ai_tab() in let p=ai_path_out(st,id) in let t2=ai_tab() in let sh=ai_w(ai_module(st,id),64) in let e=ai_nl() in
  h>0&&a+t+p+t2+sh+e==6?1:0;
/// Emit one explicit dependency role in caller order.
effect(mmap,write) fn ai_dep_out(ok:int,i:int,st:int)->int=
  ok==0?0:let id=buf_u64(ai_dep_ids(st),i*8) in let h=sys_write(1,"EXPLICIT_DEP\t",13) in let a=ai_num(i) in let t=ai_tab() in
  let b=ai_num(id) in let t2=ai_tab() in let p=ai_path_out(st,id) in let t3=ai_tab() in let sh=ai_w(ai_module(st,id),64) in let e=ai_nl() in
  h>0&&a+t+b+t2+p+t3+sh+e==8?1:0;
/// Emit one actual source import edge by exact graph node IDs.
effect(mmap,write) fn ai_edge_out(ok:int,i:int,st:int,id:int,start:int)->int=
  ok==0?0:let child=buf_u64(ai_graph(st,0)+600000,(start+i)*8) in let h=sys_write(1,"EDGE\t",5) in
  let a=ai_num(id) in let t=ai_tab() in let b=ai_num(child) in let e=ai_nl() in h>0&&a+t+b+e==4?1:0;
/// Emit one source identity and its exact outgoing import edges.
effect(mmap,write) fn ai_module_out(ok:int,i:int,st:int)->int=
  ok==0?0:let r=dv_node(ai_graph(st,0),i) in let d=ai_module(st,i) in let h=sys_write(1,"MODULE\t",7) in
  let a=ai_num(i) in let t=ai_tab() in let p=ai_path_out(st,i) in let t2=ai_tab() in let sh=ai_w(d,64) in let t3=ai_tab() in let bytes=ai_num(buf_u64(d,64)) in let e=ai_nl() in
  h<=0||a+t+p+t2+sh+t3+bytes+e!=8?0:iterate(ai_edge_out,buf_u64(r,536),1,st,i,buf_u64(r,528));
/// Emit exact passive DFS postorder.
effect(mmap,write) fn ai_post_out(ok:int,i:int,st:int)->int=
  ok==0?0:let h=sys_write(1,"POSTORDER\t",10) in let a=ai_num(i) in let t=ai_tab() in let b=ai_num(buf_u64(ai_graph(st,0)+720000,i*8)) in let e=ai_nl() in
  h>0&&a+t+b+e==4?1:0;
/// Emit complete two-pass source-only receipt, explicitly no selected entry proof.
effect(mmap,write) fn ai_emit(st:int)->int=
  let h=sys_write(1,"GS_QA_AUTHORED_SOURCE_IDENTITY mode=READ_ONLY selected_entry=UNVERIFIED compiled=0 executed=0 release_ready=0\n",110) in
  let root=sys_write(1,"ROOT\t",5) in let rp=ai_w(ai_g(st,0),ai_g(st,1)) in let t=ai_tab() in let rh=ai_w(st+31064,64) in let t2=ai_tab() in
  let dev=ai_num(ai_g(st,8)) in let t3=ai_tab() in let ino=ai_num(ai_g(st,9)) in let e=ai_nl() in
  let mh=sys_write(1,"MANIFEST\t",9) in let ms=ai_w(st+31000,64) in let mt=ai_tab() in let sz=ai_num(ai_g(st,13)) in let me=ai_nl() in
  let entry=ai_entry_out(st) in let deps=iterate(ai_dep_out,ai_g(st,4),1,st) in
  let modules=iterate(ai_module_out,ai_g(st,10),1,st) in let post=iterate(ai_post_out,ai_g(st,10),1,st) in
  let ch=sys_write(1,"CONTENT_GRAPH_SHA256\t",21) in let ck=ai_w(st+31128,64) in let ce=ai_nl() in
  let ah=sys_write(1,"AUTHORITY_SHA256\t",17) in let ak=ai_w(st+31192,64) in let ae=ai_nl() in
  let end=sys_write(1,"GS_QA_AUTHORED_SOURCE_IDENTITY_END modules=",43) in let n=ai_num(ai_g(st,10)) in let ed=sys_write(1," edges=",7) in let en=ai_num(ai_g(st,11)) in
  let dd=sys_write(1," explicit_deps=",15) in let dn=ai_num(ai_g(st,4)) in let tail=sys_write(1," validated_twice=1 selected_entry=UNVERIFIED compiled=0 executed=0 release_ready=0\n",83) in
  h>0&&root>0&&rp+t+rh+t2+dev+t3+ino+e==8&&mh>0&&ms+mt+sz+me==4&&entry+deps+modules+post==4&&ch>0&&ah>0&&ck+ce+ak+ae==4&&end>0&&ed>0&&dd>0&&tail>0&&n+en+dn==3?0:203;
/// Validate rooted source snapshot twice and exact requested authored roles.
effect(mmap,openat,read,fstat,close,write) fn ai_run(st:int)->int=
  let root=ai_g(st,0) in let rn=ai_g(st,1) in let fd=ai_root(st,root,rn) in fd<0?13:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in sr!=0||buf_u64(stat,0)<0||buf_u64(stat,8)<0?13:
  let w=ai_s(st,8,buf_u64(stat,0))+ai_s(st,9,buf_u64(stat,8))+ai_sha(st,root,rn,st+31064) in
  let mp=ai_lit(st,2) in let mn=buf_u64(mp,120) in let size=ai_file(st+(w&0),mp,mn,st+31000) in size<0?13:
  let first=dv_validate(ai_graph(st,0),root,ai_g(st,2),ai_deps(st),ai_g(st,4)) in first!=0?13:
  let m=ai_graph(st,0) in let cnt=dv_count(m) in let edge=dv_edges(m) in let ent=dv_entry(m) in
  let eid=ai_find(st,m,ai_g(st,2),ai_g(st,3)) in cnt<=0||ent<0||ent!=eid?13:
  let meta=ai_s(st,10,cnt)+ai_s(st,11,edge)+ai_s(st,12,ent)+ai_s(st,13,size) in
  let deps=iterate(ai_dep_map,ai_g(st,4)+(meta&0),1,st) in deps!=1?13:
  let files=iterate(ai_module_first,cnt,1,st) in files!=1?13:
  let second=dv_validate(ai_graph(st,1),root,ai_g(st,2),ai_deps(st),ai_g(st,4)) in second!=0||ai_graph_equal(st)!=1?13:
  let files2=iterate(ai_module_second,cnt,1,st) in files2!=1?13:
  let size2=ai_file(st,mp,mn,st+31500) in size2!=size||dv_eq(st+31500,64,st+31000,64)!=1?13:
  let root2=ai_root(st,root,rn) in root2<0?13:
  let sr2=sys_fstat(root2,stat) in let same_root=sr2==0&&buf_u64(stat,0)==ai_g(st,8)&&buf_u64(stat,8)==ai_g(st,9)?1:0 in
  let cl=sys_close(root2) in let cl2=sys_close(fd) in same_root!=1||cl!=0||cl2!=0?13:
  let key=ai_content_key(st) in let auth=ai_authority_key(st+(key&0)) in ai_emit(st+(auth&0));
/// Read-only authored input receipt; no compiler or selected-entry invocation.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  let ac=cli_argc() in ac<4||ac>68?sys_exit(201):let st=sys_mmap_rw(16777216) in st<=0?sys_exit(202):
  let w=ai_literals(st) in let mode=cli_argv_ptr(1) in let q=ai_lit(st+(w&0),0) in
  dv_eq(mode,bslice_cstr_len(mode,64),q,buf_u64(q,120))!=1?sys_exit(201):
  let root=cli_argv_ptr(2) in let rn=bslice_cstr_len(root,512) in let entry=cli_argv_ptr(3) in let en=bslice_cstr_len(entry,512) in
  rn<=1||rn>=512||buf_byte(root,0)!=47||ai_rel(root+1,rn-1)!=1||ai_rel(entry,en)!=1||ai_cache(st,entry,en)==1?sys_exit(201):
  let z=ai_s(st,0,root)+ai_s(st,1,rn)+ai_s(st,2,entry)+ai_s(st,3,en)+ai_s(st,4,ac-4) in
  let deps=iterate(ai_dep_load,ac-4+(z&0),1,st) in deps!=1?sys_exit(201):
  let rc=ai_run(st) in rc==0?sys_exit(0):let a=sys_write(2,"GS_QA_AUTHORED_SOURCE_IDENTITY_FAIL rc=",39) in let b=sys_write_i64(2,rc) in let c=sys_write(2,"\n",1) in sys_exit(rc+((a+b+c)&0));
