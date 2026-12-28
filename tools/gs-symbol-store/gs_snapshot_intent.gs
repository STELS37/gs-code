import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
// Bounded read-only semantic snapshot intent pilot; no paths, Git, services,
// lease acquisition, command execution or publication. All IDs are SHA256 hex.
// Trusted coordinator context (584 bytes) is supplied separately by caller.
// Payload fixed header (560 bytes) + ordered row tables + inert source bytes.
// 32 field rows max, 4096 bytes per source. New/delete keys are outside v1.
// See contract.txt (draft protocol, not a second CAS store).
/// Compare exactly 64 bytes, including all digest digits.
effect(mmap) fn si_eq_step(ok:int,i:int,a:int,b:int) -> int =
  ok==1 && buf_u64(a,i*8)==buf_u64(b,i*8)?1:0;
/// Full SHA-256 hex identity equality.
effect(mmap) fn si_eq(a:int,b:int) -> int = iterate(si_eq_step,8,1,a,b);
/// Require lowercase hexadecimal, no prefix or truncated digest.
effect(mmap) fn si_hex_step(ok:int,i:int,p:int) -> int =
  let b=buf_byte(p,i) in
  ok==1 && ((b>=48&&b<=57)||(b>=97&&b<=102))?1:0;
/// Validate exactly 64 hexadecimal characters.
effect(mmap) fn si_hex(p:int) -> int = iterate(si_hex_step,64,1,p);
/// Reuse GS's canonical native SHA256 and compare its entire 64 byte result.
effect(mmap) fn si_hash_match(c:int,p:int,n:int,want:int) -> int =
  let a=s256_init(c) in
  let b=s256_update(c+(a&0),p,n) in
  let z=s256_final_hex(c+(b&0)) in
  si_eq(c+240+(z&0),want);
/// Validate base/candidate field rows, preserve key ordering and derive changed-field mask.
effect(mmap) fn si_pair_step(mask:int,i:int,base:int,cand:int) -> int =
  mask<0?mask:
  let p=base+80*i in let q=cand+80*i in
  let id=buf_u64(p,0) in let kind=buf_u64(p,8) in
  id<=0 || kind<1||kind>5 || buf_u64(q,0)!=id || buf_u64(q,8)!=kind ||
  si_hex(p+16)!=1||si_hex(q+16)!=1 ? -1 :
  i>0 && (id<buf_u64(p-80,0) || (id==buf_u64(p-80,0)&&kind<=buf_u64(p-80,8))) ? -1 :
  si_eq(p+16,q+16)==1?mask:mask|(1<<i);
/// Verify one footprint row against the exact ordered source snapshots; collect write bits.
effect(mmap) fn si_foot_step(mask:int,i:int,foot:int,base:int,cand:int,n:int) -> int =
  mask<0?mask:
  let f=foot+160*i in let j=buf_u64(f,0) in let mode=buf_u64(f,24) in
  j<0||j>=n||mode<1||mode>3||(i>0&&j<=buf_u64(f-160,0)) ? -1 :
  let p=base+80*j in let q=cand+80*j in
  buf_u64(f,8)!=buf_u64(p,0)||buf_u64(f,16)!=buf_u64(p,8)||
  si_eq(f+32,p+16)!=1||si_eq(f+96,q+16)!=1 ? -2 :
  let changed=si_eq(p+16,q+16)==1?0:1 in
  ((mode&2)!=0 && changed!=1)||((mode&2)==0&&changed!=0)?-3:
  (mode&2)!=0?mask|(1<<j):mask;
/// Bind task/owner/epoch and exact source/gate/seed identities to coordinator context.
effect(mmap) fn si_bind(ctx:int,p:int) -> int =
  si_eq(ctx,p+8)!=1||si_eq(ctx+64,p+136)!=1||
  si_eq(ctx+456,p+72)!=1||si_eq(ctx+520,p+200)!=1 ? 3 :
  si_hex(p+264)!=1||si_hex(p+328)!=1||
  si_eq(ctx+128,p+264)!=1||si_eq(ctx+192,p+328)!=1||
  buf_u64(p,392)<=0||buf_u64(ctx,256)!=buf_u64(p,392) ? 4 :
  si_hex(p+400)!=1||si_hex(p+464)!=1||
  si_eq(ctx+328,p+400)!=1||si_eq(ctx+392,p+464)!=1 ? 5 : 0;
/// Validate one bounded envelope, returning only explicit status (0 valid; never accepted/published).
effect(mmap) fn si_validate(ctx:int,p:int,len:int,c:int) -> int =
  len<560||buf_u64(p,0)!=826889031 ? 2 :
  let n=buf_u64(p,528) in let m=buf_u64(p,536) in
  let bl=buf_u64(p,544) in let cl=buf_u64(p,552) in
  n<1||n>32||m<1||m>n||bl<1||bl>4096||cl<1||cl>4096 ? 2 :
  let want=560+160*n+160*m+bl+cl in
  len!=want ? 2 :
  let b=si_bind(ctx,p) in b!=0?b:
  let base=p+560 in let cand=base+80*n in let foot=cand+80*n in
  let src=foot+160*m in let dst=src+bl in
  si_hash_match(c,base,80*n,p+136)!=1||si_hash_match(c,cand,80*n,p+200)!=1||
  si_hash_match(c,src,bl,p+8)!=1||si_hash_match(c,dst,cl,p+72)!=1 ? 3 :
  let changes=iterate(si_pair_step,n,0,base,cand) in
  changes<0?2:
  let writes=iterate(si_foot_step,m,0,foot,base,cand,n) in
  writes==-1?2:writes==-2?6:writes==-3?7:
  changes==0||writes!=changes||si_eq(p+8,p+72)==1?7:
  si_hash_match(c,p,len,ctx+264)!=1?5:0;

// The pilot entrypoint is a standalone inert fixture gate, not an intake or
// publication service. Its source can be separated from the pure si_validate
// kernel when actual coordinator context/semantic exporter are integrated.
// Hex text corpus avoids tracking any new binary executable.
/// Read bounded ASCII vector bytes; repeated EOF reads are harmless.
effect(read,mmap) fn si_pilot_read(n:int,i:int,p:int) -> int =
  n<0||n>=524288?n:
  let got=sys_read(0,p+n,524288-n) in got<0?-1:n+got;
/// Decode a canonical lowercase hexadecimal nibble; reject everything else.
fn si_pilot_nib(v:int) -> int =
  v>=48&&v<=57?v-48:v>=97&&v<=102?v-87:-1;
/// Decode one inert hex byte from fixed 128-character lines with exact LF.
effect(mmap) fn si_pilot_hex_step(ok:int,i:int,src:int,dst:int,bytes:int) -> int =
  ok!=1?0:
  let off=i*2+i/64 in
  let a=si_pilot_nib(buf_byte(src,off)) in
  let b=si_pilot_nib(buf_byte(src,off+1)) in
  a<0||b<0||((i%64==63||i==bytes-1)&&buf_byte(src,off+2)!=10)?0:
  1+(buf_set_byte(dst,i,a*16+b)&0);
/// Validate one framed case without any file path, command or handler.
effect(mmap) fn si_pilot_case_step(pos:int,i:int,b:int,n:int,c:int) -> int =
  pos<0||pos+16>n?-1:
  let len=buf_u64(b,pos) in let want=buf_u64(b,pos+8) in
  len<584||len>=32768||want<0||want>7||pos+16+len>n?-1:
  let ctx=b+pos+16 in
  si_validate(ctx,ctx+584,len-584,c)!=want?-1:pos+16+len;
/// Standalone native golden corpus gate: exact 52 cases, strict hex, bounds and EOF.
effect(read,mmap,exit) fn main() -> int =
  cli_argc()!=1?sys_exit(2):
  let p=sys_mmap_rw(1048576) in
  p<=0?sys_exit(2):
  let n=iterate(si_pilot_read,64,0,p) in
  let bytes=180181 in
  n!=bytes*2+(bytes+63)/64?sys_exit(2):
  sys_read(0,p+524287,1)!=0?sys_exit(2):
  let out=p+524288 in
  iterate(si_pilot_hex_step,bytes,1,p,out,bytes)!=1?sys_exit(2):
  buf_u64(out,0)!=52?sys_exit(2):
  let got=iterate(si_pilot_case_step,52,8,out,bytes,p+900000) in
  sys_exit(got==bytes?0:1);
