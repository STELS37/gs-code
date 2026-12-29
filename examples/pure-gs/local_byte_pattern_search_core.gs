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

/// Prepare sorted zero-based match offsets as LF-terminated decimal lines; no I/O.
/// Return nonnegative display length or -8 for invalid caller geometry; zero matches is valid.
effect(mmap) fn ps_prepare(p:int,n:int,width:int)->int =
  n<0 || n>4096 || width<1 || width>16 ? -8 :
  n<width ? 0 : iterate(ps_step,n-width+1,0,p,width);
