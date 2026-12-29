// Standalone bounded opaque byte layout permutation, no format/protocol or text meaning.
// Caller-owned scratch: raw input [0,4097), disjoint output [8192,12288).

/// Exact expected byte of one fixed application mode, including its terminating NUL.
fn bl_mode_byte(i:int,mode:int)->int =
  i<8 ? (((mode==1 ? 7018134832910986857 : 7814419854184244580)>>(8*i))&255) :
  (((mode==1 ? 25974 : 1702256997)>>(8*(i-8)))&255);

/// Match one byte, stopping immediately after the first mismatch.
effect(mmap) fn bl_arg_step(ok:int,i:int,p:int,mode:int)->int =
  ok!=1 ? 0 : buf_byte(p,i)==bl_mode_byte(i,mode) ? 1 : 0;

/// Require exactly interleave or deinterleave from a readable C-string; return 1, 2 or 0 invalid.
/// Inspect at most the selected spelling plus its NUL (11 or 13 bytes).
effect(mmap) fn bl_arg(p:int)->int =
  p<=0 ? 0 :
  let c=buf_byte(p,0) in c==105 ? (iterate(bl_arg_step,11,1,p,1)==1 ? 1 : 0) :
  c==100 ? (iterate(bl_arg_step,13,1,p,2)==1 ? 2 : 0) : 0;

/// Copy one pair from contiguous equal halves A/B into consecutive alternating byte positions.
effect(mmap) fn bl_interleave(p:int,i:int,half:int)->int =
  let a=buf_set_byte(p+8192,i*2,buf_byte(p,i)&255) in
  let b=buf_set_byte(p+8192,i*2+1,buf_byte(p,half+i)&255) in
  p+((a+b)&0);

/// Copy one alternating pair into the corresponding positions of contiguous equal halves A/B.
effect(mmap) fn bl_deinterleave(p:int,i:int,half:int)->int =
  let a=buf_set_byte(p+8192,i,buf_byte(p,i*2)&255) in
  let b=buf_set_byte(p+8192,half+i,buf_byte(p,i*2+1)&255) in
  p+((a+b)&0);

/// Prepare a whole opaque byte layout without I/O or mutation of the raw input.
/// Return exact output size (equal to n), -4 for odd input size or -8 for invalid caller geometry.
effect(mmap) fn bl_prepare(p:int,n:int,mode:int)->int =
  n<0 || n>4096 || (mode!=1 && mode!=2) ? -8 :
  n%2!=0 ? -4 :
  let half=n/2 in
  let done=mode==1 ? iterate(bl_interleave,half,p,half) : iterate(bl_deinterleave,half,p,half) in
  n+(done&0);
