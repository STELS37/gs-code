import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Native, deterministic read-only lexical repository graph.
// Bounds: 1024 source files, 2048 directories, 8191 symbols/definitions,
// 16 MiB source and 16 MiB canonical JSON. Any overflow is fatal.
// Legacy default corpus and summary schema; no writes to Atlas/cache/files.
// The legacy lexical rule intentionally excludes inline effect prefixes.
// Read-only mode always reports cache disabled; an existing legacy cache is
// rejected unless the user has explicitly selected --no-cache.
// The cache-hit/tamper protocol and other graph CLI flags remain separate work.
/// Load a metadata field.
effect(mmap) fn gg_g(c:int,o:int)->int=buf_u64(c,o);
/// Set a metadata field preserving explicit dependency.
effect(mmap) fn gg_s(c:int,o:int,v:int)->int=buf_set_u64(c,o,v);
/// Return context with a fail-closed error code.
effect(mmap) fn gg_bad(c:int,code:int)->int=c+(gg_s(c,0,code)&0);
/// Copy bytes to a bounded materialization buffer.
effect(mmap) fn gg_copy_step(d:int,i:int,s:int)->int=d+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Copy exactly n bytes without allocation.
effect(mmap) fn gg_copy(d:int,s:int,n:int)->int=iterate(gg_copy_step,n,d,s);
/// Compare scoped byte slices exactly.
effect(mmap) fn gg_eq_step(ok:int,i:int,a:int,b:int)->int=ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Byte equality of two same-length slices.
effect(mmap) fn gg_eq(a:int,b:int,n:int)->int=iterate(gg_eq_step,n,1,a,b);
/// Compare packed literal bytes.
effect(mmap) fn gg_eqk_step(ok:int,i:int,p:int,l:int,h:int)->int=
  ok==1&&buf_byte(p,i)==(i<8?(l>>(i*8))&255:(h>>((i-8)*8))&255)?1:0;
/// Test exact token against a packed literal.
effect(mmap) fn gg_eqk(p:int,n:int,l:int,h:int,k:int)->int=
  n==k&&n>0?iterate(gg_eqk_step,n,1,p,l,h):0;
/// Return lexicographic first difference.
effect(mmap) fn gg_cmp_step(r:int,i:int,a:int,b:int)->int=
  r!=0?r:buf_byte(a,i)-buf_byte(b,i);
/// Exact lexicographic order.
effect(mmap) fn gg_cmp(a:int,n:int,b:int,m:int)->int=
  let z=iterate(gg_cmp_step,n<m?n:m,0,a,b) in z==0?n-m:z;
/// Materialize a short C string into the scratch literal slot.
effect(mmap) fn gg_const(c:int,a:int,b:int,d:int,e:int,f:int)->int=
  let p=c+512 in p+((gg_s(p,0,a)+gg_s(p,8,b)+gg_s(p,16,d)+gg_s(p,24,e)+gg_s(p,32,f)+gg_s(p,40,0))&0);
/// Check safe ASCII repository path byte.
fn gg_pathbyte(x:int)->int=((x>=48&&x<=57)||(x>=65&&x<=90)||(x>=97&&x<=122)||x==46||x==45||x==95||x==47)?1:0;
/// Validate a name without interpreting metacharacters.
effect(mmap) fn gg_pathstep(ok:int,i:int,p:int)->int=ok==1&&gg_pathbyte(buf_byte(p,i))==1?1:0;
/// Check the .gs suffix.
effect(mmap) fn gg_gs(p:int,n:int)->int=n>=3&&buf_byte(p,n-3)==46&&buf_byte(p,n-2)==103&&buf_byte(p,n-1)==115?1:0;
/// Return occupied directory path slot.
fn gg_dir(c:int,i:int)->int=c+262144+i*256;
/// Return unsorted file path slot.
fn gg_file_raw(c:int,i:int)->int=c+786432+i*256;
/// Sorted file path table.
effect(mmap) fn gg_path(c:int,i:int)->int=gg_file_raw(c,gg_g(c+1048576,i*8));
/// Metadata for sorted file.
fn gg_file(c:int,i:int)->int=c+1064960+i*40;
/// Return symbol metadata record (one-based IDs).
fn gg_sym(c:int,i:int)->int=c+2097152+i*64;
/// Return definition metadata record.
fn gg_def(c:int,i:int)->int=c+2621440+i*48;
/// Hash table for symbol lookup.
fn gg_ht(c:int)->int=c+3145728;
/// Sorted symbol order table (one-based IDs).
fn gg_order(c:int)->int=c+3276800;
/// Queue a valid root only when it exists as a no-follow directory.
effect(mmap,openat,close) fn gg_root(c:int,p:int)->int=
  let fd=sys_openat(0-100,p,196608,0) in fd<0?(fd==0-2?c:gg_bad(c,1)):
  let n=bslice_cstr_len(p,256) in let i=gg_g(c,8) in
  let copied=gg_copy(gg_dir(c,i),p,n+1) in c+((gg_s(c,8,i+1)+sys_close(fd)+copied)&0);
/// Recognize the historical skip-directory set.
effect(mmap) fn gg_skip(p:int,n:int)->int =
  gg_eqk(p,n,46,0,1)==1||gg_eqk(p,n,11822,0,2)==1||gg_eqk(p,n,1953064750,0,4)==1||gg_eqk(p,n,7521962881231054638,101,9)==1||gg_eqk(p,n,7521962882505924447,6250341,11)==1||gg_eqk(p,n,7237123382698078062,1936026741,12)==1||gg_eqk(p,n,508658284078,0,5)==1||gg_eqk(p,n,1986946422,0,4)==1||gg_eqk(p,n,7368052,0,3)==1 ? 1:0;
/// Build child path in a fixed slot.
effect(mmap) fn gg_join(d:int,p:int,n:int,q:int,m:int)->int=
  let z=gg_copy(d,p,n) in let slash=buf_set_byte(z,n,47) in
  let e=gg_copy(d+n+1+(slash&0),q,m) in d+(buf_set_byte(e,m,0)&0);
/// Process one directory record, maintaining bounded BFS queues.
effect(mmap) fn gg_dent(off:int,i:int,c:int,buf:int,sz:int)->int =
  off<0||off>=sz||gg_g(c,0)!=0?off:
  let r=buf+off in let reclen=buf_byte(r,16)+(buf_byte(r,17)<<8) in
  reclen<20||off+reclen>sz ? 0-1 :
  let typ=buf_byte(r,18) in let name=r+19 in let m=bslice_cstr_len(name,reclen-19) in
  m<=0||m>=reclen-19 ? 0-1 :
  gg_skip(name,m)==1 ? off+reclen :
  let p=gg_g(c,128) in let n=bslice_cstr_len(p,256) in
  typ==4 || (typ==8&&gg_gs(name,m)==1) ? (
    n+m+1>=255||iterate(gg_pathstep,m,1,name)!=1 ? 0-1 :
    let count=typ==4?gg_g(c,8):gg_g(c,16) in
    count>=(typ==4?2048:1024) ? 0-1 :
    let w=gg_join(typ==4?gg_dir(c,count):gg_file_raw(c,count),p,n,name,m) in
    off+reclen+((w+gg_s(c,typ==4?8:16,count+1))&0)
  ) : typ==0 || (typ==10&&gg_gs(name,m)==1) ? 0-1 : off+reclen;
/// Read one getdents batch; any truncation/invalid record fails closed.
effect(mmap,fs_ro) fn gg_dents(state:int,i:int,c:int,fd:int,b:int)->int=
  state!=0?state:
  let n=sys_getdents64(fd,b,65536) in
  n<0?0-1:n==0?1:let off=iterate(gg_dent,(n/16)+1,0,c,b,n) in off==n?0:0-1;
/// Scan one queued directory and close its descriptor.
effect(mmap,fs_ro,close) fn gg_walk(c:int,i:int,b:int)->int=
  gg_g(c,0)!=0||i>=gg_g(c,8)?c:
  let p=gg_dir(c,i) in let fd=sys_openat(0-100,p,196608,0) in
  fd<0?gg_bad(c,1):
  let u=gg_s(c,128,p) in let r=iterate(gg_dents,256,0+(u&0),c,fd,b) in
  let cl=sys_close(fd) in r==1&&cl==0?c:gg_bad(c,1);
/// Fill order vector with identity IDs.
effect(mmap) fn gg_fill(a:int,i:int)->int=a+(gg_s(a,i*8,i)&0);
/// Compare raw file paths, by ID.
effect(mmap) fn gg_fcmp(c:int,a:int,b:int)->int=
  let ap=gg_file_raw(c,a) in let bp=gg_file_raw(c,b) in gg_cmp(ap,bslice_cstr_len(ap,256),bp,bslice_cstr_len(bp,256));
/// Compare known symbols, by ID.
effect(mmap) fn gg_scmp(c:int,a:int,b:int)->int=
  let ap=gg_sym(c,a) in let bp=gg_sym(c,b) in gg_cmp(gg_g(ap,0),gg_g(ap,8),gg_g(bp,0),gg_g(bp,8));
/// Find next least item of an order vector.
effect(mmap) fn gg_sort_pick(best:int,i:int,c:int,ord:int,start:int,mode:int)->int=
  i<=start?best:
  let a=gg_g(ord,i*8) in let b=gg_g(ord,best*8) in
  (mode==0?gg_fcmp(c,a,b):gg_scmp(c,a,b))<0?i:best;
/// Selection-sort bounded ID vectors for canonical ordering.
effect(mmap) fn gg_sort_step(c:int,i:int,ord:int,n:int,mode:int)->int=
  let x=iterate(gg_sort_pick,n,i,c,ord,i,mode) in
  let a=gg_g(ord,i*8) in let b=gg_g(ord,x*8) in c+((gg_s(ord,i*8,b)+gg_s(ord,x*8,a))&0);
/// White space used by the lexical declaration grammar.
fn gg_ws(x:int)->int=(x==9||x==10||x==11||x==12||x==13||x==32)?1:0;
/// Skip initial white space only.
effect(mmap) fn gg_skipstep(pos:int,i:int,p:int)->int=pos==i&&gg_ws(buf_byte(p,i))==1?pos+1:pos;
/// Return first non-space byte offset.
effect(mmap) fn gg_space(p:int,n:int)->int=iterate(gg_skipstep,n,0,p);
/// Identifier beginning class.
fn gg_alpha(x:int)->int=((x>=65&&x<=90)||(x>=97&&x<=122)||x==95)?1:0;
/// Identifier continuation class.
fn gg_word(x:int)->int=gg_alpha(x)==1||(x>=48&&x<=57)?1:0;
/// Measure token through contiguous identifier bytes.
effect(mmap) fn gg_word_step(pos:int,i:int,p:int)->int=pos==i&&gg_word(buf_byte(p,i))==1?pos+1:pos;
/// Measure identifier, with explicit byte bound.
effect(mmap) fn gg_wordlen(p:int,n:int)->int=iterate(gg_word_step,n<256?n:256,0,p);
/// Length and kind of a recognized lexical declaration token.
effect(mmap) fn gg_kind(p:int,n:int)->int =
  gg_eqk(p,n,28262,0,2)==1?1:gg_eqk(p,n,1668183398,0,4)==1?2:gg_eqk(p,n,127970521019507,0,6)==1?3:gg_eqk(p,n,1836412517,0,4)==1?4:gg_eqk(p,n,110442657834354,0,6)==1?5:gg_eqk(p,n,1701869940,0,4)==1?6:gg_eqk(p,n,500152823651,0,5)==1?7:gg_eqk(p,n,7823724,0,3)==1?8:gg_eqk(p,n,28550371649741165,0,7)==1?9:gg_eqk(p,n,8748083312707268468,0,8)==1?10:0;
/// Hash one byte of a symbol key.
effect(mmap) fn gg_hashstep(h:int,i:int,p:int)->int=((h^buf_byte(p,i))*16777619)&4294967295;
/// Stable hash used only to accelerate exact lookup.
effect(mmap) fn gg_hash(p:int,n:int)->int=iterate(gg_hashstep,n,2166136261,p);
/// Probe exact symbol entry; negative result is vacant slot plus one.
effect(mmap) fn gg_probe(r:int,i:int,c:int,p:int,n:int,h:int)->int=
  r!=0?r:
  let index=(h+i)&16383 in let id=gg_g(gg_ht(c),index*8) in
  id==0?0-index-1:
  let a=gg_sym(c,id) in gg_g(a,8)==n&&gg_eq(gg_g(a,0),p,n)==1?id:0;
/// Resolve a bounded symbol hash table entry.
effect(mmap) fn gg_lookup(c:int,p:int,n:int)->int=iterate(gg_probe,128,0,c,p,n,gg_hash(p,n));
/// Intern a declaration name, preserving exact byte identity.
effect(mmap) fn gg_intern(c:int,p:int,n:int)->int=
  let r=gg_lookup(c,p,n) in r>0?r:r==0||gg_g(c,24)>=8191?0:
  let id=gg_g(c,24)+1 in let row=gg_sym(c,id) in
  id+((gg_s(c,24,id)+gg_s(row,0,p)+gg_s(row,8,n)+gg_s(gg_ht(c),(0-r-1)*8,id))&0);
/// Count comma-separated parameter segments with nonempty content.
effect(mmap) fn gg_arity_step(state:int,i:int,p:int)->int=
  let x=buf_byte(p,i) in let k=state>>1 in let seen=state&1 in
  x==44?((k+seen)<<1):gg_ws(x)==1?state:state|1;
/// Find the optional arity exactly as the legacy first closing-parenthesis rule.
effect(mmap) fn gg_arity(p:int,n:int)->int=
  let ws=gg_space(p,n) in ws>=n||buf_byte(p,ws)!=40?0-1:
  let end=bslice_find_byte(p,ws+1,n-ws-1,41) in
  end<0?0-1:let state=iterate(gg_arity_step,end,0,p+ws+1) in (state>>1)+(state&1);
/// Add one source definition and link its symbol's sorted definition list.
effect(mmap) fn gg_adddef(c:int,id:int,fi:int,line:int,kind:int,arity:int)->int=
  gg_g(c,32)>=8191?gg_bad(c,2):
  let d=gg_g(c,32)+1 in let dr=gg_def(c,d) in let sym=gg_sym(c,id) in let prev=gg_g(sym,24) in
  let a=gg_s(dr,0,id)+gg_s(dr,8,fi)+gg_s(dr,16,line)+gg_s(dr,24,kind)+gg_s(dr,32,arity)+gg_s(c,32,d) in
  let u=prev==0?gg_s(sym,16,d):gg_s(gg_def(c,prev),40,d) in c+((a+u+gg_s(sym,24,d)+gg_s(sym,48,gg_g(sym,48)+1))&0);
/// Parse one source declaration line, not comments or effect-prefixed syntax outside legacy grammar.
effect(mmap) fn gg_decl(c:int,p:int,n:int,fi:int,line:int)->int=
  let ws=gg_space(p,n) in let q=p+ws in let rem=n-ws in let l=gg_wordlen(q,rem) in
  let pub=gg_eqk(q,l,6452592,0,3)==1?1:0 in
  let shift=pub==1?l+gg_space(q+l,rem-l):0 in
  let k=gg_wordlen(q+shift,rem-shift) in let typ=gg_kind(q+shift,k) in
  typ==0||shift+k>=rem||gg_ws(buf_byte(q,shift+k))==0?c:
  let start=shift+k+gg_space(q+shift+k,rem-shift-k) in let name=q+start in let left=rem-start in
  left<=0||gg_alpha(buf_byte(name,0))!=1?c:
  let len=gg_wordlen(name,left) in
  len==256?gg_bad(c,2):
  let id=gg_intern(c,name,len) in id<=0?gg_bad(c,2):gg_adddef(c,id,fi,line,typ,gg_arity(name+len,left-len));
/// Read one bounded file into the source arena, including a verified EOF.
effect(mmap,read) fn gg_readstep(n:int,i:int,fd:int,p:int,c:int)->int=
  n<0||gg_g(c,136)!=0?n:
  let got=sys_read(fd,p+n,1048576-n) in
  got<0?0-1:got==0?n+(gg_s(c,136,1)&0):n+got>=1048576?0-1:n+got;
/// Read a complete local file into immutable logical graph input.
effect(mmap,openat,read,close,fstat) fn gg_load(c:int,i:int)->int=
  gg_g(c,0)!=0?c:
  let pos=gg_g(c,40) in pos+1048576>16777216?gg_bad(c,2):
  let p=gg_g(c,48)+pos in let fd=sys_openat(0-100,gg_path(c,i),657408,0) in
  fd<0?gg_bad(c,1):
  let a=c+8000 in let b=c+8200 in let before=sys_fstat(fd,a) in
  let sz=gg_g(a,48) in
  let mode=gg_g(a,24)&61440 in
  before!=0||mode!=32768||sz<0||sz>=1048576?(let cl=sys_close(fd) in gg_bad(c+(cl&0),1)):
  let z=gg_s(c,136,0) in let n=iterate(gg_readstep,512,0+(z&0),fd,p,c) in
  let after=sys_fstat(fd,b) in let cl=sys_close(fd) in
  n<0||n!=sz||gg_g(c,136)!=1||cl!=0||after!=0||gg_g(b,48)!=sz||
  gg_g(a,8)!=gg_g(b,8)||gg_g(a,88)!=gg_g(b,88)||gg_g(a,96)!=gg_g(b,96)?gg_bad(c,1):
  let f=gg_file(c,i) in c+((gg_s(f,0,p)+gg_s(f,8,n)+gg_s(c,40,pos+n+8))&0);
/// Parse one line and advance definition scan cursor.
effect(mmap) fn gg_decl_line(pos:int,i:int,c:int,fi:int)->int=
  let f=gg_file(c,fi) in let n=gg_g(f,8) in
  pos>=n||gg_g(c,0)!=0?pos:
  let p=gg_g(f,0)+pos in let rem=n-pos in let e=bslice_find_byte(p,0,rem,10) in
  let len=e<0?rem:e in let d=gg_decl(c,p,len,fi,i+1) in pos+len+1+(d&0);
/// Parse definitions in sorted source order.
effect(mmap) fn gg_defs(c:int,fi:int)->int=
  gg_g(c,0)!=0?c:
  let f=gg_file(c,fi) in let n=gg_g(f,8) in let base=gg_g(c,32)+1 in
  let z=gg_s(f,16,base) in let end=iterate(gg_decl_line,n,0+(z&0),c,fi) in
  c+((gg_s(f,24,gg_g(c,32)+1)+end)&0);
/// Mark one unique directed graph edge, returning whether it was newly inserted.
effect(mmap) fn gg_bit(bits:int,idx:int)->int=
  let off=idx>>3 in let mask=1<<(idx&7) in let old=buf_byte(bits,off) in
  (old&mask)!=0?0:1+(buf_set_byte(bits,off,old|mask)&0);
/// Query the exact edge bit.
effect(mmap) fn gg_has(bits:int,idx:int)->int=(buf_byte(bits,idx>>3)>>(idx&7))&1;
/// Mark a file dependency excluding self loops.
effect(mmap) fn gg_fedge(c:int,from:int,to:int)->int=
  from==to?c:let n=gg_bit(gg_g(c,64),from*1024+to) in c+((gg_s(c,96,gg_g(c,96)+n)+gg_s(gg_file(c,from),32,gg_g(gg_file(c,from),32)+n))&0);
/// Add a unique symbol dependency and update both degree counts.
effect(mmap) fn gg_sedge(c:int,from:int,to:int)->int=
  from==0||from==to?c:
  let n=gg_bit(gg_g(c,56),from*8192+to) in let f=gg_sym(c,from) in let t=gg_sym(c,to) in
  c+((gg_s(f,40,gg_g(f,40)+n)+gg_s(t,32,gg_g(t,32)+n)+gg_s(c,88,gg_g(c,88)+n))&0);
/// Traverse target symbol's definition list to resolve file dep edges.
effect(mmap) fn gg_targetdef(next:int,i:int,c:int,fi:int)->int=
  next==0?0:
  let d=gg_def(c,next) in let u=gg_fedge(c,fi,gg_g(d,8)) in gg_g(d,40)+(u&0);
/// Lexically ignore historical reserved words when resolving references.
effect(mmap) fn gg_keyword(p:int,n:int)->int=
  gg_eqk(p,n,26217,0,2)==1||gg_eqk(p,n,1702063205,0,4)==1||gg_eqk(p,n,435610544247,0,5)==1||gg_eqk(p,n,7499622,0,3)==1||gg_eqk(p,n,121437875889522,0,6)==1||gg_eqk(p,n,7628140,0,3)==1||gg_eqk(p,n,7496054,0,3)==1||gg_eqk(p,n,500152823651,0,5)==1||gg_eqk(p,n,28262,0,2)==1||gg_eqk(p,n,1668183398,0,4)==1||gg_eqk(p,n,448345170285,0,5)==1||gg_eqk(p,n,1836412517,0,4)==1||gg_eqk(p,n,127970521019507,0,6)==1||gg_eqk(p,n,110442657834354,0,6)==1||gg_eqk(p,n,1701869940,0,4)==1||gg_eqk(p,n,128034844732777,0,6)==1||gg_eqk(p,n,6648693,0,3)==1||gg_eqk(p,n,28539428140183145,0,7)==1||gg_eqk(p,n,6452592,0,3)==1||gg_eqk(p,n,1702195828,0,4)==1||gg_eqk(p,n,435728179558,0,5)==1||gg_eqk(p,n,1819047278,0,4)==1||gg_eqk(p,n,7630441,0,3)==1||gg_eqk(p,n,14453,0,2)==1||gg_eqk(p,n,3551605,0,3)==1||gg_eqk(p,n,3289973,0,3)==1||gg_eqk(p,n,3421813,0,3)==1||gg_eqk(p,n,3289961,0,3)==1||gg_eqk(p,n,3421801,0,3)==1||gg_eqk(p,n,1819242338,0,4)==1||gg_eqk(p,n,7500915,0,3)==1||gg_eqk(p,n,1702132066,0,4)==1||gg_eqk(p,n,495623371106,0,5)==1||gg_eqk(p,n,7823724,0,3)==1||gg_eqk(p,n,28550371649741165,0,7)==1||gg_eqk(p,n,8748083312707268468,0,8)==1||gg_eqk(p,n,28265,0,2)==1||gg_eqk(p,n,29537,0,2)==1||gg_eqk(p,n,29545,0,2)==1||gg_eqk(p,n,6581857,0,3)==1||gg_eqk(p,n,29295,0,2)==1||gg_eqk(p,n,7630702,0,3)==1||gg_eqk(p,n,461195539042,0,5)==1||gg_eqk(p,n,7310870969309884259,0,8)==1||gg_eqk(p,n,7632237,0,3)==1||gg_eqk(p,n,6710642,0,3)==1?1:0;
/// Resolve one identifier's symbol and cross-file edges.
effect(mmap) fn gg_ref(c:int,p:int,n:int,fi:int,owner:int)->int=
  gg_keyword(p,n)==1?c:
  let id=gg_lookup(c,p,n) in id==0?gg_bad(c,2):id<0||id==owner?c:
  let a=gg_sedge(c,owner,id) in let dr=gg_sym(c,id) in
  let t=iterate(gg_targetdef,gg_g(dr,48),gg_g(dr,16)+(a&0),c,fi) in c+(t&0);
/// Locate first closing unescaped quote on one lexical line.
effect(mmap) fn gg_quote_step(state:int,i:int,p:int)->int=
  state>=2?state:
  state==1?0:let b=buf_byte(p,i) in b==92?1:b==34?i+2:0;
/// Skip matched double quoted string; unmatched quotes stay ordinary punctuation.
effect(mmap) fn gg_quote(p:int,n:int)->int=
  n<=1?1:let r=iterate(gg_quote_step,n-1,0,p+1) in r>=2?r:1;
/// Process the next word/comment/string boundary within one line.
effect(mmap) fn gg_refs_step(pos:int,i:int,c:int,p:int,n:int)->int=
  pos>=n?pos:
  let b=buf_byte(p,pos) in
  b==47&&pos+1<n&&buf_byte(p,pos+1)==47?n:
  b==34?pos+gg_quote(p+pos,n-pos):
  gg_word(b)!=1?pos+1:
  let len=gg_wordlen(p+pos,n-pos) in len>=256?(let z=gg_bad(c,2) in n+(z&0)):
  let u=gg_alpha(b)==1?gg_ref(c,p+pos,len,gg_g(c,144),gg_g(c,152)):c in pos+len+(u&0);
/// Find a given full corpus path, exact bytewise; return file index plus one.
effect(mmap) fn gg_path_find_step(found:int,i:int,c:int,p:int,n:int)->int=
  found!=0?found:
  let q=gg_path(c,i) in bslice_cstr_len(q,256)==n&&gg_eq(p,q,n)==1?i+1:0;
/// Resolve path by exact name in the already enumerated corpus.
effect(mmap) fn gg_path_find(c:int,p:int,n:int)->int=
  iterate(gg_path_find_step,gg_g(c,16),0,c,p,n);
/// Normalize path components lexically within the enumerated repository corpus.
effect(mmap) fn gg_norm_step(state:int,i:int,c:int,p:int,n:int)->int=
  state<0?state:(i<n&&buf_byte(p,i)!=47)?state:
  let start=state&65535 in let out=state>>16 in let len=i-start in let q=p+start in
  let dst=c+7000 in
  len==0||(len==1&&buf_byte(q,0)==46)?((out<<16)|(i+1)):
  len==2&&buf_byte(q,0)==46&&buf_byte(q,1)==46?(
    out==0?0-1:
    let last=iterate(gg_norm_slash,out,0,dst) in
    ((last==0?0:last-1)<<16)|(i+1)
  ):
  let z=out==0?0:buf_set_byte(dst,out,47) in let pos=out+(out==0?0:1) in
  let w=gg_copy(dst+pos+(z&0),q,len) in ((pos+len+(w&0))<<16)|(i+1);
/// Find previous separator while normalizing parent components.
effect(mmap) fn gg_norm_slash(last:int,i:int,p:int)->int=buf_byte(p,i)==47?i+1:last;
/// Resolve only normalized names still contained in the already enumerated local corpus.
effect(mmap) fn gg_path_norm(c:int,p:int,n:int)->int=
  n<=0||n>=256?0:
  let state=iterate(gg_norm_step,n+1,0,c,p,n) in state<0?0:gg_path_find(c,c+7000,state>>16);
/// Find last slash in path for parent-directory-relative import resolution.
effect(mmap) fn gg_slash(last:int,i:int,p:int)->int=buf_byte(p,i)==47?i+1:last;
/// Check that an import token is within the restricted local lexical path grammar.
effect(mmap) fn gg_imp_path(ok:int,i:int,p:int)->int=
  ok!=1?ok:let x=buf_byte(p,i) in
  gg_pathbyte(x)==1?1:0;
/// Resolve a relative import against parent file, then repo root, then std for suffix-free names.
effect(mmap) fn gg_resolve(c:int,p:int,n:int,fi:int)->int=
  n<=0?c:n>=160||buf_byte(p,0)==47||iterate(gg_imp_path,n,1,p)!=1?gg_bad(c,2):
  let cur=gg_path(c,fi) in let cn=bslice_cstr_len(cur,256) in
  let parent=iterate(gg_slash,cn,0,cur) in let temp=c+6000 in
  let suffix=gg_gs(p,n)==1?0:3 in
  let a=gg_copy(temp,cur,parent) in let b=gg_copy(a+parent,p,n) in
  let s=suffix==3?buf_set_byte(b,n,46)+buf_set_byte(b,n+1,103)+buf_set_byte(b,n+2,115):0 in
  let found=gg_path_norm(c,temp,parent+n+suffix+(s&0)) in
  found>0?gg_fedge(c,fi,found-1):
  let root=gg_path_norm(c,temp+parent,n+suffix) in root>0?gg_fedge(c,fi,root-1):
  suffix==0?c:
  let r=gg_s(temp+512,0,795112563) in
  let copied=gg_copy(temp+516+(r&0),temp+parent,n+suffix) in
  let std=gg_path_norm(c,temp+512,n+suffix+4+(copied&0)) in
  std>0?gg_fedge(c,fi,std-1):c;
/// Find bare unquoted import token through historical allowed bytes.
effect(mmap) fn gg_bare_step(pos:int,i:int,p:int)->int=
  pos==i&&gg_pathbyte(buf_byte(p,i))==1?pos+1:pos;
/// Ignore trailing whitespace within an import token.
effect(mmap) fn gg_trim_step(pos:int,i:int,p:int,n:int)->int=
  pos==n-i&&gg_ws(buf_byte(p,n-i-1))==1?pos-1:pos;
/// Resolve the first lexical import/use/include declaration on one line.
effect(mmap) fn gg_import(c:int,p:int,n:int,fi:int)->int=
  let ws=gg_space(p,n) in let q=p+ws in let rem=n-ws in let l=gg_wordlen(q,rem) in
  (gg_eqk(q,l,128034844732777,0,6)!=1&&gg_eqk(q,l,6648693,0,3)!=1&&gg_eqk(q,l,28539428140183145,0,7)!=1)||l>=rem||gg_ws(buf_byte(q,l))!=1?c:
  let start=l+gg_space(q+l,rem-l) in let pp=q+start in let left=rem-start in left<=0?c:
  let first=buf_byte(pp,0) in
  let quoted=first==34||first==39?1:0 in let token=pp+quoted in
  let amount=quoted==1?bslice_find_byte(token,0,left-1,first):iterate(gg_bare_step,left,0,token) in
  amount<=0?c:
  let pre=gg_space(token,amount) in let len=iterate(gg_trim_step,amount-pre,amount-pre,token+pre,amount-pre) in
  gg_resolve(c,token+pre,len,fi);
/// Scan one complete line, tracking owner definitions and lexical imports.
effect(mmap) fn gg_ref_line(pos:int,i:int,c:int,fi:int)->int=
  let f=gg_file(c,fi) in let n=gg_g(f,8) in pos>=n||gg_g(c,0)!=0?pos:
  let p=gg_g(f,0)+pos in let rem=n-pos in let e=bslice_find_byte(p,0,rem,10) in let len=e<0?rem:e in
  let next=gg_g(c,160) in let end=gg_g(f,24) in
  let advance=next<end&&gg_g(gg_def(c,next),16)==i+1?1:0 in
  let own=advance==1?gg_s(c,152,gg_g(gg_def(c,next),0))+gg_s(c,160,next+1):0 in
  let imp=gg_import(c,p+(own&0),len,fi) in
  let run=gg_g(c,152)!=0||gg_g(f,16)==end?iterate(gg_refs_step,len,0,c,p+(imp&0),len):0 in
  pos+len+1+(run&0);
/// Scan file references from the first recognized definition, or whole file when absent.
effect(mmap) fn gg_refs(c:int,fi:int)->int=
  gg_g(c,0)!=0?c:
  let f=gg_file(c,fi) in let a=gg_s(c,144,fi)+gg_s(c,152,0)+gg_s(c,160,gg_g(f,16)) in
  let r=iterate(gg_ref_line,gg_g(f,8),0+(a&0),c,fi) in c+(r&0);
/// Append bytes to the bounded canonical JSON buffer.
effect(mmap) fn gg_emit(c:int,p:int,n:int)->int=
  let pos=gg_g(c,80) in
  gg_g(c,0)!=0?c:n<0||pos+n>16777216?gg_bad(c,3):
  let d=gg_copy(gg_g(c,72)+pos,p,n) in c+(gg_s(c,80,pos+n+(d&0))&0);
/// Emit a packed literal into canonical JSON.
effect(mmap) fn gg_lit(c:int,a:int,b:int,d:int,n:int)->int=
  let p=c+1024 in let w=gg_s(p,0,a)+gg_s(p,8,b)+gg_s(p,16,d) in gg_emit(c,p+(w&0),n);
/// Emit one raw ASCII byte into canonical JSON.
effect(mmap) fn gg_byte(c:int,x:int)->int=
  let p=c+1056 in let w=buf_set_byte(p,0,x) in gg_emit(c,p+(w&0),1);
/// Emit a quoted token with safe lexical bytes.
effect(mmap) fn gg_string(c:int,p:int,n:int)->int=
  gg_byte(gg_emit(gg_byte(c,34),p,n),34);
/// Emit commas only between collection items.
effect(mmap) fn gg_comma(c:int,n:int)->int=n==0?c:gg_byte(c,44);
/// Materialize reversed decimal digits in a private buffer.
effect(mmap) fn gg_num_step(left:int,i:int,p:int)->int=
  left==0?0:let z=buf_set_byte(p,i,48+(left%10)) in (left/10)+(z&0);
/// Emit one reversed decimal byte.
effect(mmap) fn gg_num_rev(c:int,i:int,p:int,n:int)->int=gg_byte(c,buf_byte(p,n-i-1));
/// Emit a nonnegative integer or null sentinel.
effect(mmap) fn gg_number(c:int,n:int)->int=
  n<0?gg_lit(c,1819047278,0,0,4):n==0?gg_byte(c,48):
  let p=c+1088 in let clear=gg_s(p,0,0)+gg_s(p,8,0)+gg_s(p,16,0) in let z=iterate(gg_num_step,20,n,p+(clear&0)) in
  let len=bslice_cstr_len(p+(z&0),20) in
  let c1=iterate(gg_num_rev,len,c,p,len) in let x=iterate(gg_copy_step,0,p,p) in c1+(x&0);
/// Emit sorted file path from table.
effect(mmap) fn gg_file_str(c:int,fi:int)->int=
  let p=gg_path(c,fi) in gg_string(c,p,bslice_cstr_len(p,256));
/// Emit one file path in an array.
effect(mmap) fn gg_files_step(c:int,fi:int)->int=gg_file_str(gg_comma(c,fi),fi);
/// Emit one target file dependency sorted by path.
effect(mmap) fn gg_fdst_step(n:int,i:int,c:int,from:int)->int=
  gg_has(gg_g(c,64),from*1024+i)==0?n:
  let e=gg_file_str(gg_comma(c,n),i) in n+1+(e&0);
/// Emit one nonempty file dependency array.
effect(mmap) fn gg_fsrc_step(n:int,i:int,c:int)->int=
  gg_g(gg_file(c,i),32)==0?n:
  let a=gg_byte(gg_file_str(gg_comma(c,n),i),58) in let b=gg_byte(a,91) in
  let z=iterate(gg_fdst_step,gg_g(c,16),0,b,i) in let close=gg_byte(c+(z&0),93) in n+1+(close&0);
/// Emit symbol by exact declaration spelling.
effect(mmap) fn gg_sym_str(c:int,id:int)->int=
  let r=gg_sym(c,id) in gg_string(c,gg_g(r,0),gg_g(r,8));
/// Emit one sorted symbol callee.
effect(mmap) fn gg_sdst_step(n:int,i:int,c:int,from:int)->int=
  let id=gg_g(gg_order(c),i*8) in
  gg_has(gg_g(c,56),from*8192+id)==0?n:
  let a=gg_sym_str(gg_comma(c,n),id) in n+1+(a&0);
/// Emit nonempty sorted symbol callee array.
effect(mmap) fn gg_ssrc_step(n:int,i:int,c:int)->int=
  let id=gg_g(gg_order(c),i*8) in gg_g(gg_sym(c,id),40)==0?n:
  let a=gg_byte(gg_sym_str(gg_comma(c,n),id),58) in let b=gg_byte(a,91) in
  let x=iterate(gg_sdst_step,gg_g(c,24),0,b,id) in let close=gg_byte(c+(x&0),93) in n+1+(close&0);
/// Emit the exact historical declaration kind.
effect(mmap) fn gg_kind_str(c:int,k:int)->int=
  k==1?gg_lit(c,577660450,0,0,4):k==2?gg_lit(c,37810450294306,0,0,6):k==3?gg_lit(c,2482718650670543650,0,0,8):k==4?gg_lit(c,37853516948770,0,0,6):k==5?gg_lit(c,2478231517695144482,0,0,8):k==6?gg_lit(c,37819074049058,0,0,6):k==7?gg_lit(c,9698188331016994,0,0,7):k==8?gg_lit(c,148031761442,0,0,5):k==9?gg_lit(c,7308895142333738274,34,0,9):k==10?gg_lit(c,7453295134204982306,8825,0,10):gg_bad(c,3);
/// Emit one sorted declaration object's canonical JSON keys.
effect(mmap) fn gg_def_json(c:int,d:int)->int=
  let r=gg_def(c,d) in
  let a=gg_lit(c,2484144665710895739,58,0,9) in let b=gg_number(a,gg_g(r,32)) in
  let c=b in let k=gg_lit(c,4189022119707157036,0,0,8) in let path=gg_file_str(k,gg_g(r,8)) in
  let c=path in let kind=gg_lit(c,4189021028785791532,0,0,8) in let v=gg_kind_str(kind,gg_g(r,24)) in
  let c=v in let lin=gg_lit(c,4189022128297484844,0,0,8) in let num=gg_number(lin,gg_g(r,16)) in
  let c=num in let nm=gg_lit(c,4189022123868430892,0,0,8) in gg_byte(gg_sym_str(nm,gg_g(r,0)),125);
/// Traverse each symbol's file/line-sorted declaration list.
effect(mmap) fn gg_defs_json(next:int,i:int,c:int)->int=
  next==0?0:let x=gg_def_json(gg_comma(c,i),next) in gg_g(gg_def(c,next),40)+(x&0);
/// Emit each sorted symbol and its declaration array.
effect(mmap) fn gg_symbols_step(c:int,i:int)->int=
  let id=gg_g(gg_order(c),i*8) in let r=gg_sym(c,id) in
  let a=gg_byte(gg_sym_str(gg_comma(c,i),id),58) in let b=gg_byte(a,91) in
  let n=iterate(gg_defs_json,gg_g(r,48),gg_g(r,16),b) in gg_byte(c+(n&0),93);
/// Emit the exact legacy canonical digest object (keys and arrays sorted).
effect(mmap) fn gg_canonical(c:int)->int=
  let a=gg_lit(c,7232611042879480443,135489616310373,0,14) in let f=iterate(gg_fsrc_step,gg_g(c,16),0,a) in
  let c=a+(f&0) in let b=gg_lit(c,8315171486950370429,5978658,0,11) in let files=iterate(gg_files_step,gg_g(c,16),b) in
  let c=files in let s=gg_lit(c,7160562300932467805,4189037482738478177,123,17) in let edges=iterate(gg_ssrc_step,gg_g(c,24),0,s) in
  let c=s+(edges&0) in let defs=gg_lit(c,8026097854317735037,529256313708,0,13) in let syms=iterate(gg_symbols_step,gg_g(c,24),defs) in gg_byte(gg_byte(syms,125),125);
/// Choose next unselected hub by descending caller/callee counts then lexical name.
effect(mmap) fn gg_hub_pick(best:int,i:int,c:int)->int=
  let id=gg_g(gg_order(c),i*8) in let r=gg_sym(c,id) in
  gg_g(r,56)!=0?best:
  best==0?id:
  let cur=gg_sym(c,best) in
  gg_g(r,32)>gg_g(cur,32)||(gg_g(r,32)==gg_g(cur,32)&&gg_g(r,40)>gg_g(cur,40))?id:best;
/// Emit one ranked hub object with exact caller and callee counts.
effect(mmap) fn gg_hubs_step(c:int,i:int)->int=
  let id=iterate(gg_hub_pick,gg_g(c,24),0,c) in let r=gg_sym(c,id) in let mark=gg_s(r,56,1) in
  let c=gg_comma(c,i+(mark&0)) in let a=gg_lit(c,7306365183224652411,3809907,0,11) in let b=gg_number(a,gg_g(r,40)) in
  let c=b in let d=gg_lit(c,8243113905717715500,3809907,0,11) in let e=gg_number(d,gg_g(r,32)) in
  let c=e in let h=gg_lit(c,7813572100839645740,14882,0,10) in gg_byte(gg_sym_str(h,id),125);
/// Emit legacy graph summary, explicitly identifying no-cache read-only operation.
effect(mmap) fn gg_summary(c:int,digest:int)->int=
  let a=gg_lit(c,6874015182295868027,4189037551708894323,0,16) in let c=a in let b=gg_lit(c,7308324466003108898,8804,0,10) in
  let c=b in let d=gg_lit(c,7597125509929247276,8462091486378289524,975336558,20) in let e=gg_number(d,gg_g(c,32)) in
  let c=e in let f=gg_lit(c,7160553448841552428,63919656695151,0,14) in let g=gg_number(f,gg_g(c,16)) in
  let c=g in let h=gg_lit(c,7304668636917408300,7959390389040146276,3809908,19) in let j=gg_number(h,gg_g(c,96)) in
  let c=j in let k=gg_lit(c,6874868395014562348,63919455691112,0,14) in let q=gg_string(k,digest,64) in
  let c=q in let l=gg_lit(c,8247280737127965228,25973,0,10) in let c=l in let m=gg_lit(c,7234293300234232364,8389772277106828647,14882,18) in let n=gg_number(m,gg_g(c,88)) in
  let c=n in let o=gg_lit(c,7813572100839645740,4189038621173441375,0,16) in let p=gg_number(o,gg_g(c,24)) in
  let c=p in let hub=gg_lit(c,8460116836526334508,391817360226,0,13) in let z=iterate(gg_hubs_step,gg_g(c,24)<10?gg_g(c,24):10,hub) in gg_byte(gg_byte(gg_byte(z,93),125),10);
/// Populate symbol order starting at one.
effect(mmap) fn gg_fill_syms(a:int,i:int)->int=a+(gg_s(a,i*8,i+1)&0);
/// Report bounded failures without emitting misleading successful JSON.
effect(write,exit_group) fn gg_error(code:int)->int=
  sys_exit(2+(sys_write(2,"GS_GRAPH=FAIL native_readonly_scope_or_bounds\n",46)&0));
/// Read-only graph driver: exact JSON flag, optional no-cache, default historical corpus.
effect(mmap,fs_ro,read,write,close,exit_group) fn main(x:int)->int=
  cli_argc()<2||cli_argc()>3?gg_error(1):
  let flag=cli_argv_ptr(1) in
  gg_eqk(flag,bslice_cstr_len(flag,40),121424956763437,0,6)!=1?gg_error(1):
  let nocache=cli_argc()==3?1:0 in
  nocache==1&&gg_eqk(cli_argv_ptr(2),bslice_cstr_len(cli_argv_ptr(2),40),7161113929289968941,25960,10)!=1?gg_error(1):
  let c=sys_mmap_rw(4194304) in let src=sys_mmap_rw(16777216) in let se=sys_mmap_rw(8388608) in let fe=sys_mmap_rw(131072) in let out=sys_mmap_rw(16777216) in let db=sys_mmap_rw(65536) in
  c<=0||src<=0||se<=0||fe<=0||out<=0||db<=0?gg_error(2):
  let old=gg_const(c,7521962881231054638,8386654066593836901,7435276341692491565,3328571537001308530,1852797802) in let fd=nocache==0?sys_openat(0-100,old,655360,0):0-2 in
  fd!=0-2?(let cl=fd>=0?sys_close(fd):0 in sys_exit(4+(sys_write(2,"GS_GRAPH=FAIL legacy_cache_migration_required\n",46)&0)+(cl&0))):
  let a=gg_s(c,48,src)+gg_s(c,56,se)+gg_s(c,64,fe)+gg_s(c,72,out) in
  let p=gg_root(c+(a&0),gg_const(c,6583411,0,0,0,0)) in
  let p=gg_root(p,gg_const(p,8315667409749897076,3273113497725661997,435711603827,0,0)) in
  let p=gg_root(p,gg_const(p,8386109769549901417,3271076114523385705,8386654075301556067,115,0)) in
  let p=gg_root(p,gg_const(p,8315171517136730213,0,0,0,0)) in
  let walked=iterate(gg_walk,2048,p,db) in
  gg_g(walked,0)!=0||gg_g(walked,16)==0?gg_error(2):
  let fo=walked+1048576 in let fill=iterate(gg_fill,gg_g(walked,16),fo) in
  let sorted=iterate(gg_sort_step,gg_g(walked,16),walked+(fill&0),fo,gg_g(walked,16),0) in
  let loaded=iterate(gg_load,gg_g(sorted,16),sorted) in
  let defs=iterate(gg_defs,gg_g(loaded,16),loaded) in
  gg_g(defs,0)!=0?gg_error(2):
  let refs=iterate(gg_refs,gg_g(defs,16),defs) in
  let ord=gg_order(refs) in let si=iterate(gg_fill_syms,gg_g(refs,24),ord) in
  let sr=iterate(gg_sort_step,gg_g(refs,24),refs+(si&0),ord,gg_g(refs,24),1) in
  let canonical=gg_canonical(sr) in gg_g(canonical,0)!=0?gg_error(3):
  let h=canonical+12000 in let init=s256_init(h) in
  let u=s256_update(h+(init&0),gg_g(canonical,72),gg_g(canonical,80)) in let v=s256_final_hex(h+(u&0)) in
  let reset=gg_s(canonical,80,0) in let result=gg_summary(canonical+((v+reset)&0),h+240) in
  gg_g(result,0)!=0?gg_error(3):
  let len=gg_g(result,80) in let written=sys_write(1,gg_g(result,72),len) in sys_exit(written==len?0:2);
