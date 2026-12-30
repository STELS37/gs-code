// Opt-in signed-i64 bounds for ordinary fully backed nondecreasing local arrays.
// Native caller owns capacity little-endian i64 elements; no allocation, IO or mutation.

/// Check scalar geometry for a fully backed positive-base array with capacity in i64 elements.
/// Return 0, -401 for invalid/unrepresentable geometry, or -402 when count exceeds capacity.
/// This does not inspect memory or prove that a supplied pointer is physically backed.
fn std_i64_sorted_shape_v1(ptr:int,cap:int,count:int)->int =
  ptr<=0 || cap<0 || count<0 ? -401 :
  cap>(9223372036854775807-ptr)/8 ? -401 :
  count>cap ? -402 : 0;

/// Observe one adjacent ordered pair for the explicit sortedness admission check.
effect(mmap) fn std_i64_sorted_pair_v1(ok:int,i:int,ptr:int)->int =
  ok==1 && buf_u64(ptr,8*i)<=buf_u64(ptr,8*(i+1)) ? 1 : 0;

/// Validate nondecreasing signed-i64 order, with duplicate elements accepted.
/// Geometry errors are negative, unsorted returns 0, sorted (including empty) returns 1.
effect(mmap) fn std_i64_sorted_order_v1(ptr:int,cap:int,count:int)->int =
  let rc=std_i64_sorted_shape_v1(ptr,cap,count) in
  rc!=0 ? rc : count<2 ? 1 : iterate(std_i64_sorted_pair_v1,count-1,1,ptr);

/// Exact bit length of a nonnegative i64; zero returns zero. Internal scalar helper.
fn std_i64_sorted_bits_v1(n:int)->int =
  n<=0 ? 0 :
  let b32=n>=4294967296 ? 32 : 0 in let r32=n>>b32 in
  let b16=r32>=65536 ? 16 : 0 in let r16=r32>>b16 in
  let b8=r16>=256 ? 8 : 0 in let r8=r16>>b8 in
  let b4=r8>=16 ? 4 : 0 in let r4=r8>>b4 in
  let b2=r4>=4 ? 2 : 0 in let r2=r4>>b2 in
  let b1=r2>=2 ? 1 : 0 in b32+b16+b8+b4+b2+b1+1;

/// Try one descending index bit, reading only a candidate position within count.
/// The selected comparison is strictly less for lower bound, or less/equal for upper.
/// Count is at most (INT64_MAX-ptr)/8, so pos+step and 8*(candidate-1) fit i64.
effect(mmap) fn std_i64_sorted_lift_v1(pos:int,i:int,ptr:int,cnt_mode:int,key:int)->int =
  let mode=cnt_mode<0 ? 1 : 0 in let count=cnt_mode<0 ? -cnt_mode : cnt_mode in
  let bits=std_i64_sorted_bits_v1(count) in let step=1<<(bits-i-1) in let candidate=pos+step in
  candidate>count ? pos :
  let v=buf_u64(ptr,8*(candidate-1)) in
  (mode==0 ? v<key : v<=key) ? candidate : pos;

/// Search a validated larger nondecreasing sequence using descending powers of two.
/// Mode 0 lower, mode 1 upper; the caller has checked geometry and nonempty count.
effect(mmap) fn std_i64_sorted_lift_bound_v1(ptr:int,count:int,key:int,mode:int)->int =
  let bits=std_i64_sorted_bits_v1(count) in
  let cnt_mode=mode==0 ? count : -count in
  iterate(std_i64_sorted_lift_v1,bits,0,ptr,cnt_mode,key);

/// Conventional small-array scalar prefix count, with no reads after the first failed comparison.
effect(mmap) fn std_i64_sorted_linear_step_v1(pos:int,i:int,ptr:int,key:int,mode:int)->int =
  pos!=i ? pos :
  let v=buf_u64(ptr,8*i) in
  (mode==0 ? v<key : v<=key) ? pos+1 : pos;

/// First index whose signed value is >= key, or count if no such element exists.
/// The caller provides a validated nondecreasing backed array; no data is modified.
/// Geometry errors are negative. Sortedness is an explicit separate admission check.
effect(mmap) fn std_i64_lower_bound_v1(ptr:int,cap:int,count:int,key:int)->int =
  let rc=std_i64_sorted_shape_v1(ptr,cap,count) in rc!=0 ? rc :
  count==0 ? 0 :
  count==1 ? (buf_u64(ptr,0)<key ? 1 : 0) :
  count<=8 ? iterate(std_i64_sorted_linear_step_v1,count,0,ptr,key,0) :
  std_i64_sorted_lift_bound_v1(ptr,count,key,0);

/// First index whose signed value is > key, or count if no such element exists.
/// The caller provides a validated nondecreasing backed array; no data is modified.
/// Geometry errors are negative. Sortedness is an explicit separate admission check.
effect(mmap) fn std_i64_upper_bound_v1(ptr:int,cap:int,count:int,key:int)->int =
  let rc=std_i64_sorted_shape_v1(ptr,cap,count) in rc!=0 ? rc :
  count==0 ? 0 :
  count==1 ? (buf_u64(ptr,0)<=key ? 1 : 0) :
  count<=8 ? iterate(std_i64_sorted_linear_step_v1,count,0,ptr,key,1) :
  std_i64_sorted_lift_bound_v1(ptr,count,key,1);

/// Explicit bound selector: mode 0 lower, mode 1 upper; invalid mode returns -401.
effect(mmap) fn std_i64_sorted_bound_v1(ptr:int,cap:int,count:int,key:int,mode:int)->int =
  mode==0 ? std_i64_lower_bound_v1(ptr,cap,count,key) :
  mode==1 ? std_i64_upper_bound_v1(ptr,cap,count,key) : -401;
