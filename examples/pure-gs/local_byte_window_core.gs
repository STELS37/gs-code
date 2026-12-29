// Standalone bounded local opaque byte-window application contract.
import "std/slice.gs"

/// Parse one digit of a bounded canonical decimal C-string.
/// Negative accumulator is terminal: -1 invalid, -(value+2) completed.
effect(mmap) fn bw_arg_step(v:int,i:int,p:int)->int =
  v<0 ? v :
  let b=buf_byte(p,i) in
  b==0 ? (i==0 ? -1 : 0-v-2) :
  i>=4 || b<48 || b>57 || (i>0 && v==0) ? -1 :
  let next=v*10+b-48 in next>4096 ? -1 : next;

/// Parse exactly one nonnegative canonical decimal argument 0..4096.
/// Caller supplies a readable C-string; inspect at most five bytes, stopping at NUL.
/// Return the requested value, or -1 for malformed spelling or value outside the app domain.
effect(mmap) fn bw_arg(p:int)->int =
  p<=0 ? -1 :
  let v=iterate(bw_arg_step,5,0,p) in v<= -2 ? 0-v-2 : -1;

/// Return the exact nonnegative length of a permitted input window or -4 if it does not fit.
/// All three parameters must be in the local bounded 0..4096 domain, else -8.
/// The inherited byte-slice predicate uses subtraction, not potentially overflowing endpoint addition.
fn bw_range(n:int,off:int,length:int)->int =
  n<0 || n>4096 || off<0 || off>4096 || length<0 || length>4096 ? -8 :
  bslice_in_bounds(off,length,n)==1 ? length : -4;
