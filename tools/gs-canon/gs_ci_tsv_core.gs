import "std/slice.gs"

// Canonical TSV catalog: bounded exact rows, hash-indexed IDs, reverse adjacency,
// and direct affected output. Legacy JSON commands retain original arena/layout.
// Arena [0,4MiB) remains reserved for existing CLI/JSON commands.
// [4MiB,12MiB) input (8MiB); then metadata, row/hash/edge/queue/seen tables.
// Maximum 4096 IDs, 32768 dependency edges, 256 changed paths; total arena 16MiB.
/// Base of bounded canonical TSV input.
fn tv_buf(st:int)->int = st+4194304;
/// Read isolated canonical TSV scalar state.
effect(mmap) fn tv_get(st:int,k:int)->int = buf_u64(st+12582912,k*8);
/// Write isolated canonical TSV scalar state.
effect(mmap) fn tv_set(st:int,k:int,v:int)->int = buf_set_u64(st+12582912,k*8,v);
/// First error wins; 10/schema, 11/duplicate ID, 13/dependency.
effect(mmap) fn tv_mark(st:int,rc:int)->int = tv_get(st,1)!=0?tv_get(st,1):rc+(tv_set(st,1,rc)&0);
/// Metadata row: ID, source, input list, dependency list, indegree and reverse edges.
fn tv_row(st:int,i:int)->int = st+12591104+i*96;
/// Open-addressed 8192-slot index (zero empty, row index plus one).
fn tv_hash_cell(st:int,i:int)->int = st+12984320+i*8;
/// Edge record: dependent row, next reverse edge (plus one), prerequisite row.
fn tv_edge(st:int,i:int)->int = st+13049856+i*24;
/// Return one in-progress row field's offset/length record.
fn tv_field(st:int,c:int)->int = st+12583168+c*16;
/// Return a changed-path pointer/length record.
fn tv_chg(st:int,i:int)->int = st+13901824+i*16;
/// Read bounded file chunks without treating read errors as end-of-file.
effect(read,mmap) fn tv_read_step(acc:int,i:int,fd:int,p:int,n:int)->int =
  acc<0||acc>=n?acc:
  let rem=n-acc in let chunk=rem>65536?65536:rem in
  let got=sys_read(fd,p+acc,chunk) in got<=0||got>chunk?0-1:acc+got;
/// Require regular, non-symlink input, exact size and actual EOF; never truncate.
effect(openat,read,close,fstat,mmap) fn tv_read_file(st:int,path:int)->int =
  let fd=sys_openat(0-100,path,657408,0) in fd<0?0-1:
  let stat=st+13910016 in let r=sys_fstat(fd,stat) in
  let sz=bslice_get_u64_le(stat,48) in
  let regular=(bslice_get_u32_le(stat,24)&61440)==32768?1:0 in
  let ok=r==0&&regular==1&&sz>=0&&sz<=8388608?1:0 in
  let got=ok==1?iterate(tv_read_step,256,0,fd,tv_buf(st),sz):0-1 in
  let eof=ok==1&&got==sz?sys_read(fd,stat+128,1):0-1 in
  let cl=sys_close(fd) in ok==1&&got==sz&&eof==0&&cl==0?got:0-1;
/// Require the complete canonical 58-byte header, including final LF.
effect(mmap) fn tv_header(st:int,n:int)->int =
  let p=tv_buf(st) in n>=59&&buf_u64(p,0)==7310575173116389667&&
  buf_u64(p,8)==8029764244665954151&&buf_u64(p,16)==8319683848551205228&&
  buf_u64(p,24)==677056662236787465&&buf_u64(p,32)==7208419622606892649&&
  buf_u64(p,40)==8025259936183578725&&buf_u64(p,48)==7953758733700630894&&
  bslice_get_u16_le(p,56)==2660?1:0;
/// ASCII alphanumeric used by exact catalog IDs.
fn tv_alnum(c:int)->int = (c>=65&&c<=90)||(c>=97&&c<=122)||(c>=48&&c<=57)?1:0;
/// Validate remaining ID characters (no comma, whitespace or ambiguity).
effect(mmap) fn tv_id_char_step(ok:int,i:int,p:int)->int =
  let c=buf_byte(p,i) in ok==1&&(tv_alnum(c)==1||c==45||c==46||c==95)?1:0;
/// IDs are 1..128 ASCII characters, with alphanumeric first byte.
effect(mmap) fn tv_id_valid(st:int,off:int,n:int)->int =
  let p=tv_buf(st)+off in n>0&&n<=128&&tv_alnum(buf_byte(p,0))==1?
  iterate(tv_id_char_step,n,1,p):0;
/// A small deterministic hash; equality below always verifies collisions.
effect(mmap) fn tv_hash_step(a:int,i:int,p:int)->int = ((a*131)+buf_byte(p,i))&8191;
/// Exact byte equality inside canonical input.
effect(mmap) fn tv_eq_step(ok:int,i:int,a:int,b:int)->int =
  ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Test token and row ID exact bytes and length.
effect(mmap) fn tv_id_eq(st:int,off:int,n:int,row:int)->int =
  n==buf_u64(row,8)?iterate(tv_eq_step,n,1,tv_buf(st)+off,tv_buf(st)+buf_u64(row,0)):0;
/// Probe one hash slot, stopping on empty or exact ID match.
effect(mmap) fn tv_probe_one(acc:int,i:int,st:int,start:int)->int =
  acc>=0?acc:
  let cell=(start+i)&8191 in let val=buf_u64(tv_hash_cell(st,cell),0) in
  val==0?cell:tv_id_eq(st,tv_get(st,8),tv_get(st,9),tv_row(st,val-1))==1?cell:0-1;
/// Probe in fixed 64-slot blocks; typical lookups use only the first block.
effect(mmap) fn tv_probe_block(acc:int,i:int,st:int)->int =
  acc>=0?acc:iterate(tv_probe_one,64,0-1,st,(tv_get(st,10)+i*64)&8191);
/// Return matching or empty slot; all 8192 slots are reachable.
effect(mmap) fn tv_probe(st:int,off:int,n:int)->int =
  let h=iterate(tv_hash_step,n,0,tv_buf(st)+off) in
  let w=tv_set(st,8,off)+tv_set(st,9,n)+tv_set(st,10,h) in
  iterate(tv_probe_block,128+(w&0),0-1,st);
/// Clear reusable hash and per-prerequisite duplicate markers.
effect(mmap) fn tv_clear_step(acc:int,i:int,st:int)->int =
  let a=buf_set_u64(tv_hash_cell(st,i),0,0) in
  let b=i<4096?buf_set_u64(st+13869056,i*8,0):0 in acc+((a+b)&0);
/// Reject empty or mixed sentinel tokens in input path lists.
effect(mmap) fn tv_input_part_step(start:int,i:int,st:int,off:int,n:int)->int =
  start<0?start:(i==n||buf_byte(tv_buf(st),off+i)==44)?
  (i<=start||(i-start==1&&buf_byte(tv_buf(st),off+start)==45)?0-1:i+1):start;
/// Validate input list shape, accepting only a standalone dash sentinel.
effect(mmap) fn tv_inputs_valid(st:int,off:int,n:int)->int =
  n==1&&buf_byte(tv_buf(st),off)==45?1:
  iterate(tv_input_part_step,n+1,0,st,off,n)>=0?1:0;
/// Store a complete row and index exact ID, never overwriting another row.
effect(mmap) fn tv_finish_row(st:int)->int =
  let cnt=tv_get(st,0) in let id=tv_field(st,0) in
  let off=buf_u64(id,0) in let len=buf_u64(id,8) in
  let inp=tv_field(st,5) in let io=buf_u64(inp,0) in let il=buf_u64(inp,8) in
  cnt>=4096||tv_id_valid(st,off,len)!=1||tv_inputs_valid(st,io,il)!=1?tv_mark(st,10):
  let h=tv_probe(st,off,len) in h<0?tv_mark(st,10):
  buf_u64(tv_hash_cell(st,h),0)!=0?tv_mark(st,11):
  let row=tv_row(st,cnt) in let src=tv_field(st,4) in let dep=tv_field(st,6) in
  let w=buf_set_u64(row,0,off)+buf_set_u64(row,8,len)+
    buf_set_u64(row,16,buf_u64(src,0))+buf_set_u64(row,24,buf_u64(src,8))+
    buf_set_u64(row,32,io)+buf_set_u64(row,40,il)+
    buf_set_u64(row,48,buf_u64(dep,0))+buf_set_u64(row,56,buf_u64(dep,8))+
    buf_set_u64(row,64,0)+buf_set_u64(row,72,0)+buf_set_u64(row,80,0)+buf_set_u64(row,88,buf_u64(tv_field(st,7),8))+
    buf_set_u64(tv_hash_cell(st,h),0,cnt+1)+tv_set(st,0,cnt+1) in w&0;
/// Reset exact row state at a newline.
effect(mmap) fn tv_new_row(st:int,pos:int)->int =
  (tv_set(st,4,pos)+tv_set(st,5,0)+tv_set(st,6,pos)+tv_set(st,7,0))&0;
/// Finalize one field; exactly seven tabs, no empty cells.
effect(mmap) fn tv_delimiter(st:int,pos:int,c:int)->int =
  let col=tv_get(st,5) in let start=tv_get(st,4) in
  col>=8||pos<=start||(c==9&&col>=7)||(c==10&&col!=7)?tv_mark(st,10):
  let f=tv_field(st,col) in let w=buf_set_u64(f,0,start)+buf_set_u64(f,8,pos-start) in
  c==9?(tv_set(st,4,pos+1)+tv_set(st,5,col+1)+w)&0:
  let r=tv_finish_row(st+(w&0)) in r!=0?r:tv_new_row(st,pos+1);
/// Scan canonical rows, allowing explicit comment lines but not duplicate headers.
effect(mmap) fn tv_parse_step(acc:int,i:int,st:int)->int =
  tv_get(st,1)!=0?acc:
  let pos=i+58 in let c=buf_byte(tv_buf(st),pos) in
  c==0||c==13?acc+(tv_mark(st,10)&0):
  let row=tv_get(st,6) in let skip=tv_get(st,7) in
  skip==1?
    (c!=10?acc:
     let p=tv_buf(st)+row in
     pos-row>=4&&buf_byte(p,0)==35&&buf_byte(p,1)==105&&buf_byte(p,2)==100&&buf_byte(p,3)==9?
       acc+(tv_mark(st,10)&0):acc+(tv_new_row(st,pos+1)&0)):
  pos==row&&c==35?acc+(tv_set(st,7,1)&0):
  c==9||c==10?acc+(tv_delimiter(st,pos,c)&0):acc;
/// Preserve dependency fail class for consumers with legacy distinct rc mappings.
effect(mmap) fn tv_dep_error(st:int,reason:int)->int =
  tv_get(st,1)!=0?tv_get(st,1):13+((tv_set(st,13,reason)+tv_set(st,1,13))&0);
/// Resolve one exact dependency and build reverse adjacency with duplicate detection.
effect(mmap) fn tv_add_dep(st:int,from:int,off:int,n:int)->int =
  tv_id_valid(st,off,n)!=1?tv_mark(st,10):
  let h=tv_probe(st,off,n) in
  h<0?tv_dep_error(st,1):
  let value=buf_u64(tv_hash_cell(st,h),0) in value==0?tv_dep_error(st,1):
  let to=value-1 in
  to==from?tv_dep_error(st,3):buf_u64(st+13869056,to*8)==from+1?tv_dep_error(st,2):
  let cnt=tv_get(st,2) in cnt>=32768?tv_mark(st,10):
  let er=tv_edge(st,cnt) in let fr=tv_row(st,from) in let tr=tv_row(st,to) in
  let w=buf_set_u64(er,0,from)+buf_set_u64(er,8,buf_u64(tr,72))+buf_set_u64(er,16,to)+
    buf_set_u64(tr,72,cnt+1)+buf_set_u64(tr,80,buf_u64(tr,80)+1)+
    buf_set_u64(fr,64,buf_u64(fr,64)+1)+buf_set_u64(st+13869056,to*8,from+1)+
    tv_set(st,2,cnt+1) in w&0;
/// Split dependency list into exact non-empty ID tokens.
effect(mmap) fn tv_dep_part_step(start:int,i:int,st:int,from:int,off:int,n:int)->int =
  tv_get(st,1)!=0?start:
  (i==n||buf_byte(tv_buf(st),off+i)==44)?
    (let r=tv_add_dep(st,from,off+start,i-start) in i+1+(r&0)):start;
/// Resolve an entire row's dependency list after all IDs have been indexed.
effect(mmap) fn tv_dep_row_step(acc:int,i:int,st:int)->int =
  tv_get(st,1)!=0?acc:
  let row=tv_row(st,i) in let off=buf_u64(row,48) in let n=buf_u64(row,56) in
  n==1&&buf_byte(tv_buf(st),off)==45?acc:
  acc+(iterate(tv_dep_part_step,n+1,0,st,i,off,n)&0);
/// Enqueue one newly unblocked row, once per successful indegree transition.
effect(mmap) fn tv_enqueue(st:int,id:int)->int =
  let end=tv_get(st,3) in end>=tv_get(st,0)?tv_mark(st,10):
  (buf_set_u64(st+13836288,end*8,id)+tv_set(st,3,end+1))&0;
/// Seed Kahn queue with initial indegree-zero rows.
effect(mmap) fn tv_queue_seed_step(acc:int,i:int,st:int)->int =
  tv_get(st,1)!=0?acc:buf_u64(tv_row(st,i),64)==0?acc+(tv_enqueue(st,i)&0):acc;
/// Process one reverse edge and enqueue exactly the zero transition.
effect(mmap) fn tv_adj_step(head:int,i:int,st:int)->int =
  tv_get(st,1)!=0?head:
  head<=0?0+(tv_mark(st,10)&0):
  let er=tv_edge(st,head-1) in let id=buf_u64(er,0) in let row=tv_row(st,id) in
  let old=buf_u64(row,64) in old<=0?0+(tv_mark(st,10)&0):
  let w=buf_set_u64(row,64,old-1) in
  let q=old==1?tv_enqueue(st+(w&0),id):0 in buf_u64(er,8)+((w+q)&0);
/// Consume one Kahn queue element or report a real cycle when queue is exhausted.
effect(mmap) fn tv_kahn_step(acc:int,i:int,st:int)->int =
  tv_get(st,1)!=0?acc:
  i>=tv_get(st,3)?acc+(tv_dep_error(st,3)&0):
  let id=buf_u64(st+13836288,i*8) in let row=tv_row(st,id) in
  let end=iterate(tv_adj_step,buf_u64(row,80),buf_u64(row,72),st) in
  end!=0?acc+(tv_mark(st,10)&0):acc;
/// Parse and validate canonical TSV completely before exposing any selection.
effect(mmap) fn tv_validate(st:int,n:int)->int =
  tv_header(st,n)!=1||n>8388608||buf_byte(tv_buf(st),n-1)!=10?10:
  let reset=tv_set(st,0,0)+tv_set(st,1,0)+tv_set(st,2,0)+tv_set(st,3,0)+tv_set(st,13,0)+tv_new_row(st,58) in
  let z=iterate(tv_clear_step,8192,0,st+(reset&0)) in
  let p=iterate(tv_parse_step,n-58,0,st+(z&0)) in
  let count=tv_get(st,0) in
  tv_get(st,1)!=0?tv_get(st,1):
  count<=0||tv_get(st,6)!=n?10:
  let d=iterate(tv_dep_row_step,count,0,st+(p&0)) in
  tv_get(st,1)!=0?tv_get(st,1):
  let q=iterate(tv_queue_seed_step,count,0,st+(d&0)) in
  let k=iterate(tv_kahn_step,count,0,st+(q&0)) in
  tv_get(st+(k&0),1);
