// Standalone bounded local literal byte search. No regex, text decoding, or general protocol.
import "std/codec_base.gs"

// Caller-owned scratch: raw input [0,4097), pattern [4160,4176), display [8192,32768).
// Only nonempty patterns and complete bounded input are supported.

/// Accept only canonical lowercase hexadecimal nibbles, reusing the existing scalar decoder.
fn ps_nibble(c:int)->int = c>=65 && c<=70 ? -1 : std_hex_nibble_val(c);

/// Scan a readable C-string once; negative state is terminal, -1 malformed, -(width+1) completed.
effect(mmap) fn ps_arg_step(state:int,i:int,p:int)->int =
  state<0 ? state :
  let c=buf_byte(p,i) in
  c==0 ? (i>=2 && i%2==0 ? 0-i/2-1 : -1) :
  i>=32 || ps_nibble(c)<0 ? -1 : state+1;

/// Validate one nonempty lowercase hexadecimal argument representing 1..16 bytes.
/// Read at most 33 bytes and stop at its first NUL; return width or -1.
effect(mmap) fn ps_arg_width(p:int)->int =
  p<=0 ? -1 :
  let s=iterate(ps_arg_step,33,0,p) in s<= -2 ? 0-s-1 : -1;

/// Decode one previously validated pair into caller-owned pattern storage; reject inconsistent input.
effect(mmap) fn ps_decode_step(ok:int,i:int,arg:int,out:int)->int =
  ok!=0 ? ok :
  let a=ps_nibble(buf_byte(arg,i*2)) in let b=ps_nibble(buf_byte(arg,i*2+1)) in
  a<0 || b<0 ? -1 : buf_set_byte(out,i,a*16+b)&0;

/// Decode only a validated fixed-width argument; source and destination must be disjoint.
effect(mmap) fn ps_decode(arg:int,out:int,width:int)->int =
  arg<=0 || out<=0 || width<1 || width>16 ? -1 :
  ps_arg_width(arg)!=width ? -1 : iterate(ps_decode_step,width,0,arg,out);

/// Observe one exact opaque input and pattern byte.
effect(mmap) fn ps_match_byte(ok:int,i:int,src:int,pattern:int)->int =
  ok==1 && buf_byte(src,i)==buf_byte(pattern,i) ? 1 : 0;

/// Positive decimal scales for a bounded output position 0..4095.
fn ps_pow(i:int)->int = i==0 ? 1 : i==1 ? 10 : i==2 ? 100 : 1000;

/// Write one high-to-low decimal digit into the reserved display buffer.
effect(mmap) fn ps_digit(off:int,i:int,out:int,idx:int,digits:int)->int =
  let v=buf_set_byte(out,off,48+(idx/ps_pow(digits-i-1))%10) in off+1+(v&0);

/// Append the canonical decimal offset and one LF; return new display byte length.
effect(mmap) fn ps_emit(out:int,off:int,idx:int)->int =
  let digits=idx<10 ? 1 : idx<100 ? 2 : idx<1000 ? 3 : 4 in
  let end=iterate(ps_digit,digits,off,out,idx,digits) in
  let v=buf_set_byte(out,end,10) in end+1+(v&0);

/// Consider every consecutive starting byte; retaining all overlapping literal matches is intentional.
effect(mmap) fn ps_step(off:int,i:int,p:int,width:int)->int =
  off<0 ? off :
  iterate(ps_match_byte,width,1,p+i,p+4160)!=1 ? off :
  off>20475 ? -8 : ps_emit(p+8192,off,i);

/// Observe one packed prefix length (four bits per pattern position, positions 0..15).
/// All prefix lengths are <16; the complete prefix table occupies one scalar, not scratch.
fn ps_prefix_at(table:int,i:int)->int = (table>>(4*i))&15;

/// Follow a strict shorter border on inequality; a negative result records a matched prefix.
effect(mmap) fn ps_fallback(k:int,i:int,pattern:int,c:int,table:int)->int =
  k<=0 ? k : buf_byte(pattern,k)==c ? 0-k-1 : ps_prefix_at(table,k-1);

/// Advance the longest exact matched prefix by one opaque byte.
/// The caller supplies k<width and a complete backed pattern; each fallback strictly decreases.
effect(mmap) fn ps_advance(table:int,k:int,c:int,pattern:int)->int =
  buf_byte(pattern,k)==c ? k+1 :
  k==0 ? 0 :
  let j=ps_prefix_at(table,k-1) in
  buf_byte(pattern,j)==c ? j+1 :
  j==0 ? 0 :
  let q=ps_prefix_at(table,j-1) in
  let z=iterate(ps_fallback,q,q,pattern,c,table) in
  z<0 ? 0-z : buf_byte(pattern,0)==c ? 1 : 0;

/// Build the exact proper-prefix table for one additional pattern position.
/// Earlier nibbles are complete; the initial first-byte border is zero.
effect(mmap) fn ps_prefix_build_step(table:int,i:int,pattern:int)->int =
  let j=ps_prefix_at(table,i) in
  let next=ps_advance(table,j,buf_byte(pattern,i+1),pattern) in
  table|(next<<(4*(i+1)));

/// Consume one raw byte while retaining all literal overlaps.
/// Nonnegative state packs display length in high bits and prefix length in low four bits;
/// a full match is emitted and falls back to its largest proper border before packing.
effect(mmap) fn ps_prefix_step(state:int,i:int,p:int,width:int,table:int)->int =
  state<0 ? state :
  let off=state>>4 in let k=state&15 in
  let next=ps_advance(table,k,buf_byte(p,i),p+4160) in
  next!=width ? ((off<<4)|next) :
  off>20475 ? -8 :
  let end=ps_emit(p+8192,off,i+1-width) in
  (end<<4)|ps_prefix_at(table,width-1);

/// Prepare a validated larger search using scalar prefix and packed match-state values.
effect(mmap) fn ps_prefix_prepare(p:int,n:int,width:int)->int =
  let table=iterate(ps_prefix_build_step,width-1,0,p+4160) in
  let state=iterate(ps_prefix_step,n,0,p,width,table) in
  state<0 ? state : state>>4;

/// Prepare sorted zero-based match offsets as LF-terminated decimal lines; no I/O.
/// Return nonnegative display length or -8 for invalid caller geometry; zero matches is valid.
effect(mmap) fn ps_prepare(p:int,n:int,width:int)->int =
  n<0 || n>4096 || width<1 || width>16 ? -8 :
  n<width ? 0 :
  width==1 || n<32 ? iterate(ps_step,n-width+1,0,p,width) :
  ps_prefix_prepare(p,n,width);
