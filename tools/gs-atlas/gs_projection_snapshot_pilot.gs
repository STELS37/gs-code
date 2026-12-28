import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
// Read-only bounded projection pilot. Explicit ordered, immutable source bytes
// and independently obtained executable identity; no directory scan or stat.
// Input GSP1: u64 magic,count,authored_len + authored bytes + ordered rows
// (path_len,source_len,exec_hex16,path bytes,actual source bytes).
// Output deterministic TSV from exact input bytes. No live Atlas/daemon calls.
// The exec field is supplied by the trusted exporter; this pilot does not
// replace the canonical compiler/Atlas semantic identity algorithm.
/// Compute canonical existing native SHA256 of exact input bytes.
effect(mmap) fn gp_hash(c:int,p:int,n:int) -> int =
  let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let z=s256_final_hex(c+(b&0)) in c+240+(z&0);
/// Copy one byte into the bounded output.
effect(mmap) fn gp_copy_step(dst:int,i:int,src:int) -> int =
  dst+(buf_set_byte(dst,i,buf_byte(src,i))&0);
/// Append exact bytes without overwriting beyond the pilot projection cap.
effect(mmap) fn gp_add(dst:int,pos:int,src:int,n:int) -> int =
  pos<0||n<0||pos+n>8192?-1:
  pos+n+(iterate(gp_copy_step,n,dst+pos,src)&0);
/// Append one exact delimiter or digit.
effect(mmap) fn gp_byte(dst:int,pos:int,v:int) -> int =
  pos<0||pos>=8192?-1:pos+1+(buf_set_byte(dst,pos,v)&0);
/// Decimal byte-length digit divisor.
fn gp_div(i:int) -> int=i==0?1:i==1?10:i==2?100:1000;
/// Append one decimal digit from most significant to least significant.
effect(mmap) fn gp_dec_step(pos:int,i:int,dst:int,n:int,digits:int) -> int =
  gp_byte(dst,pos,48+(n/gp_div(digits-1-i))%10);
/// Exact decimal source length without leading zero.
effect(mmap) fn gp_dec(dst:int,pos:int,n:int) -> int =
  let digits=n<10?1:n<100?2:n<1000?3:4 in
  iterate(gp_dec_step,digits,pos,dst,n,digits);
/// Validate one ASCII hex digit of the exported lexical exec identity.
effect(mmap) fn gp_hex_step(ok:int,i:int,p:int) -> int =
  let b=buf_byte(p,i) in ok==1&&((b>=48&&b<=57)||(b>=97&&b<=102))?1:0;
/// Strict bounded relative toy source pathname character rules.
effect(mmap) fn gp_path_step(ok:int,i:int,p:int,n:int) -> int =
  let c=buf_byte(p,i) in
  ok!=1?0:
  ((c>=97&&c<=122)||(c>=48&&c<=57)||c==45||c==95||c==46||c==47) &&
  !(i==0&&(c==47||c==46)) &&
  !(i>0&&((c==47&&buf_byte(p,i-1)==47)||(c==46&&buf_byte(p,i-1)==46)))&&
  !(i>0&&i+1<n&&c==46&&buf_byte(p,i-1)==47&&buf_byte(p,i+1)==47)?1:0;
/// Require a canonical relative .gs source key for the bounded pilot.
effect(mmap) fn gp_path_ok(p:int,n:int) -> int =
  n<4||n>64?0:
  buf_byte(p,n-3)==46&&buf_byte(p,n-2)==103&&buf_byte(p,n-1)==115&&
  iterate(gp_path_step,n,1,p,n)==1?1:0;
/// Lexicographic comparison of exact path bytes.
effect(mmap) fn gp_cmp_step(c:int,i:int,a:int,b:int) -> int =
  c!=0?c:buf_byte(a,i)<buf_byte(b,i)?-1:buf_byte(a,i)>buf_byte(b,i)?1:0;
/// Strict ascending path order; duplicates are invalid.
effect(mmap) fn gp_path_lt(a:int,al:int,b:int,bl:int) -> int =
  let n=al<bl?al:bl in let cmp=iterate(gp_cmp_step,n,0,a,b) in
  cmp<0||(cmp==0&&al<bl)?1:0;
/// Materialize one verified tracked source row; no paths are opened.
effect(mmap) fn gp_row(st:int,i:int,b:int,out:int,c:int) -> int =
  buf_u64(st,32)!=0?st:
  let pos=buf_u64(st,0) in let total=buf_u64(st,40) in
  pos+32>total?st+(buf_set_u64(st,32,1)&0):
  let h=b+pos in let pl=buf_u64(h,0) in let sl=buf_u64(h,8) in
  pl<1||pl>64||sl<1||sl>4096||pos+32+pl+sl>total?st+(buf_set_u64(st,32,1)&0):
  let path=h+32 in let src=path+pl in
  gp_path_ok(path,pl)!=1||iterate(gp_hex_step,16,1,h+16)!=1||
  (i>0&&gp_path_lt(buf_u64(st,16),buf_u64(st,24),path,pl)!=1)?st+(buf_set_u64(st,32,1)&0):
  let raw=gp_hash(c,src,sl) in
  let p0=gp_add(out,buf_u64(st,8),path,pl) in let p1=gp_byte(out,p0,9) in
  let p2=gp_add(out,p1,raw,64) in let p3=gp_byte(out,p2,9) in
  let p4=gp_add(out,p3,h+16,16) in let p5=gp_byte(out,p4,9) in
  let p6=gp_dec(out,p5,sl) in let p7=gp_byte(out,p6,10) in
  let w=buf_set_u64(st,0,pos+32+pl+sl)+buf_set_u64(st,8,p7)+buf_set_u64(st,16,path)+buf_set_u64(st,24,pl)+buf_set_u64(st,32,p7<0?1:0) in st+(w&0);
/// Compute deterministic source-bound projection. Negative return means malformed input.
effect(mmap) fn gp_project(b:int,n:int,out:int,c:int,st:int) -> int =
  n<24||n>65536||buf_u64(b,0)!=827347783?-1:
  let nr=buf_u64(b,8) in let al=buf_u64(b,16) in
  nr<1||nr>16||al<1||al>512||24+al>n?-1:
  let sid=gp_hash(c,b,n) in
  let p0=5+(buf_set_u64(out,0,39482053447)&0) in let p1=gp_add(out,p0,sid,64) in let p2=gp_byte(out,p1,10) in
  let aid=gp_hash(c,b+24,al) in
  let a0=buf_set_u64(out,p2,4919428668441515329) in
  let p3=gp_byte(out,p2+8+(a0&0),9) in let p4=gp_add(out,p3,aid,64) in let p5=gp_byte(out,p4,10) in
  let z=buf_set_u64(st,0,24+al)+buf_set_u64(st,8,p5)+buf_set_u64(st,16,0)+buf_set_u64(st,24,0)+buf_set_u64(st,32,0)+buf_set_u64(st,40,n) in
  let a=iterate(gp_row,nr,st+(z&0),b,out,c) in
  buf_u64(a,32)!=0||buf_u64(a,0)!=n?-1:buf_u64(a,8);
/// Compare every projection byte to the exact regenerated canonical output.
effect(mmap) fn gp_equal_step(ok:int,i:int,a:int,b:int) -> int =
  ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Bound stdin to inert fixture bytes; no directory/target reads.
effect(read,mmap) fn gp_read_step(n:int,i:int,p:int) -> int =
  n<0||n>=131072?n:
  let got=sys_read(0,p+n,131072-n) in got<0?-1:n+got;
/// Decode one strict lowercase hexadecimal corpus nibble.
fn gp_nib(v:int) -> int=v>=48&&v<=57?v-48:v>=97&&v<=102?v-87:-1;
/// Decode a canonical fixed-width ASCII corpus row into an inert buffer.
effect(mmap) fn gp_hex_decode(ok:int,i:int,src:int,dst:int,bytes:int) -> int =
  ok!=1?0:
  let off=i*2+i/64 in
  let a=gp_nib(buf_byte(src,off)) in let b=gp_nib(buf_byte(src,off+1)) in
  a<0||b<0||((i%64==63||i==bytes-1)&&buf_byte(src,off+2)!=10)?0:
  1+(buf_set_byte(dst,i,a*16+b)&0);
/// Replay one independent exact projection case, with deterministic regeneration twice.
effect(mmap) fn gp_case_step(pos:int,i:int,p:int,bytes:int) -> int =
  pos<0||pos+24>bytes?-1:
  let b=p+131072+pos in
  let sn=buf_u64(b,0) in let pn=buf_u64(b,8) in let want=buf_u64(b,16) in
  sn<0||sn>65536||pn<0||pn>8192||want<0||want>2||pos+24+sn+pn>bytes?-1:
  let snap=b+24 in let provided=snap+sn in let out=p+180000 in let out2=p+200000 in
  let a=gp_project(snap,sn,out,p+190000,p+192000) in
  let b1=gp_project(snap,sn,out2,p+210000,p+212000) in
  a!=b1||(a>=0&&iterate(gp_equal_step,a,1,out,out2)!=1)?-1:
  let got=a<0?2:pn==a&&iterate(gp_equal_step,a,1,out,provided)==1?0:1 in
  got!=want?-1:pos+24+sn+pn;
/// Standalone native projection replay; fixed corpus is inert ASCII hex, no commands.
effect(read,mmap,exit) fn main() -> int =
  cli_argc()!=1?sys_exit(2):
  let p=sys_mmap_rw(262144) in p<=0?sys_exit(2):
  let n=iterate(gp_read_step,64,0,p) in
  let bytes=19310 in n!=bytes*2+(bytes+63)/64?sys_exit(2):
  sys_read(0,p+131071,1)!=0?sys_exit(2):
  let dst=p+131072 in
  iterate(gp_hex_decode,bytes,1,p,dst,bytes)!=1?sys_exit(2):
  buf_u64(dst,0)!=42?sys_exit(2):
  sys_exit(iterate(gp_case_step,42,8,p,bytes)==bytes?0:1);
