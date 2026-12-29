import "std/i64_sorted.gs"

/// Five strictly ordered signed values including both i64 endpoints.
fn sob_value(d:int)->int =
  d==0 ? 0-9223372036854775807-1 : d==1 ? -1 : d==2 ? 0 : d==3 ? 1 : 9223372036854775807;

/// Nine independent search keys include extrema, exact keys and missing gaps.
fn sob_key(i:int)->int =
  i==0 ? 0-9223372036854775807-1 : i==1 ? 0-9223372036854775807 :
  i==2 ? -2 : i==3 ? -1 : i==4 ? 0 : i==5 ? 1 : i==6 ? 2 :
  i==7 ? 9223372036854775806 : 9223372036854775807;

/// Exact powers of five for all small finite sequences.
fn sob_pow5(i:int)->int =
  i==0 ? 1 : i==1 ? 5 : i==2 ? 25 : i==3 ? 125 :
  i==4 ? 625 : i==5 ? 3125 : 15625;
/// Select one exact base-five generator digit at the supplied position.
fn sob_digit(code:int,i:int)->int = (code/sob_pow5(i))%5;

/// Populate the exact signed word sequence from the finite digit generator.
effect(mmap) fn sob_fill(p:int,i:int,code:int)->int =
  p+(buf_set_u64(p,8*i,sob_value(sob_digit(code,i)))&0);

/// Expected sortedness based on ordered generator digits, not memory comparison.
fn sob_digit_order(ok:int,i:int,code:int)->int =
  ok==1 && sob_digit(code,i)<=sob_digit(code,i+1) ? 1 : 0;

/// Count each matching signed comparison independently over the complete supplied sequence.
effect(mmap) fn sob_linear(acc:int,i:int,p:int,key:int,mode:int)->int =
  let v=buf_u64(p,8*i) in acc+(mode==0 ? (v<key ? 1 : 0) : (v<=key ? 1 : 0));

/// Compare both exact bounds with independent complete linear counts.
effect(mmap) fn sob_query(ok:int,i:int,p:int,cap:int,count:int)->int =
  ok!=1 ? 0 : let key=sob_key(i) in
  std_i64_lower_bound_v1(p,cap,count,key)==iterate(sob_linear,count,0,p,key,0) &&
  std_i64_upper_bound_v1(p,cap,count,key)==iterate(sob_linear,count,0,p,key,1) ? 1 : 0;

/// Observe every original generated word unchanged.
effect(mmap) fn sob_raw(ok:int,i:int,p:int,code:int)->int =
  ok==1 && buf_u64(p,8*i)==sob_value(sob_digit(code,i)) ? 1 : 0;

/// Observe both unused capacity words and immediate surrounding backed guard words.
effect(mmap) fn sob_guards(p:int,count:int)->bool =
  buf_u64(p-8,0)==7123456789 && buf_u64(p,8*count)==8123456789 &&
  buf_u64(p,8*(count+1))==9123456789 && buf_u64(p,8*(count+2))==6123456789;

/// Check every small sequence's explicit sortedness; only ordered sequences enter bound queries.
effect(mmap) fn sob_sequence(p:int,count:int,code:int)->bool =
  let q=iterate(sob_fill,count,p,code) in
  let a=buf_set_u64(q-8,0,7123456789) in let b=buf_set_u64(q,8*count,8123456789) in
  let c=buf_set_u64(q,8*(count+1),9123456789) in let d=buf_set_u64(q,8*(count+2),6123456789) in
  let z=q+((a+b+c+d)&0) in
  let want=count<2 ? 1 : iterate(sob_digit_order,count-1,1,code) in
  std_i64_sorted_order_v1(z,count+2,count)==want &&
  (want==0 || iterate(sob_query,9,1,z,count+2,count)==1) &&
  iterate(sob_raw,count,1,z,code)==1 && sob_guards(z,count);

/// Enumerate every base-five sequence of this length at a varying unaligned base.
effect(mmap) fn sob_enum(ok:int,code:int,p:int,count:int)->int =
  ok==1 && sob_sequence(p+16+code%8,count,code) ? 1 : 0;

/// All sequences of length 0..6 (19,531), of which 462 are nondecreasing.
effect(mmap) fn sob_small(ok:int,count:int,p:int)->int =
  ok!=1 ? 0 : iterate(sob_enum,sob_pow5(count),1,p,count);

/// Boundary lengths through the full ordinary 4,096-element region.
fn sob_large_n(i:int)->int =
  i==0 ? 0 : i==1 ? 1 : i==2 ? 2 : i==3 ? 7 : i==4 ? 8 :
  i==5 ? 15 : i==6 ? 16 : i==7 ? 17 : i==8 ? 31 : i==9 ? 32 :
  i==10 ? 33 : i==11 ? 63 : i==12 ? 64 : i==13 ? 65 : i==14 ? 127 :
  i==15 ? 128 : i==16 ? 255 : i==17 ? 256 : i==18 ? 257 : i==19 ? 511 :
  i==20 ? 512 : i==21 ? 1023 : i==22 ? 1024 : i==23 ? 4095 : 4096;

/// Five independent ordered shapes: constant, increasing, duplicate runs, extreme plateaus and mixed extrema.
fn sob_large_value(i:int,n:int,kind:int)->int =
  kind==0 ? 0 : kind==1 ? i-n/2 : kind==2 ? i/7-n/14 :
  kind==3 ? (i<n/3 ? 0-9223372036854775807-1 : i<(2*n)/3 ? 0 : 9223372036854775807) :
  i==0 ? 0-9223372036854775807-1 : i==n-1 ? 9223372036854775807 : i/3-n/6;

/// Populate one exact ordered larger array word.
effect(mmap) fn sob_large_fill(p:int,i:int,n:int,kind:int)->int =
  p+(buf_set_u64(p,8*i,sob_large_value(i,n,kind))&0);
/// Observe every larger array word against its original independent generator.
effect(mmap) fn sob_large_raw(ok:int,i:int,p:int,n:int,kind:int)->int =
  ok==1 && buf_u64(p,8*i)==sob_large_value(i,n,kind) ? 1 : 0;

/// Verify larger arrays and all bounds against the complete independent reference.
effect(mmap) fn sob_large_case(p:int,n:int,kind:int)->bool =
  let q=iterate(sob_large_fill,n,p,n,kind) in
  let a=buf_set_u64(q-8,0,7123456789) in let b=buf_set_u64(q,8*n,8123456789) in
  let c=buf_set_u64(q,8*(n+1),9123456789) in let d=buf_set_u64(q,8*(n+2),6123456789) in
  let z=q+((a+b+c+d)&0) in
  std_i64_sorted_order_v1(z,n+2,n)==1 && iterate(sob_query,9,1,z,n+2,n)==1 &&
  iterate(sob_large_raw,n,1,z,n,kind)==1 && sob_guards(z,n);

/// 25 lengths, five shapes and all eight byte alignment offsets.
effect(mmap) fn sob_large(ok:int,i:int,p:int)->int =
  ok==1 && sob_large_case(p+16+i%8,sob_large_n(i/40),(i/8)%5) ? 1 : 0;

/// 65,535-element arrays in five shapes and three selected byte alignment offsets.
effect(mmap) fn sob_huge(ok:int,i:int,p:int)->int =
  ok==1 && sob_large_case(p+16+(i%3==0 ? 0 : i%3==1 ? 1 : 7),65535,i/3) ? 1 : 0;

/// Check bit lengths around every signed positive power-of-two edge.
fn sob_bits(ok:int,i:int)->int =
  let n=1<<i in
  ok==1 && std_i64_sorted_bits_v1(n)==i+1 &&
  std_i64_sorted_bits_v1(n-1)==i &&
  std_i64_sorted_bits_v1(n+1)==(i==0 ? 2 : i+1) ? 1 : 0;

/// Scalar geometry only, with hypothetical integer addresses never passed to memory-reading calls.
fn sob_scalar()->bool =
  std_i64_sorted_shape_v1(0,0,0)==-401 &&
  std_i64_sorted_shape_v1(-1,0,0)==-401 &&
  std_i64_sorted_shape_v1(1,-1,0)==-401 &&
  std_i64_sorted_shape_v1(1,1,-1)==-401 &&
  std_i64_sorted_shape_v1(1,0,1)==-402 &&
  std_i64_sorted_shape_v1(1,0,0)==0 &&
  std_i64_sorted_shape_v1(1,1152921504606846975,1152921504606846975)==0 &&
  std_i64_sorted_shape_v1(1,1152921504606846976,0)==-401 &&
  std_i64_sorted_shape_v1(9223372036854775807,0,0)==0 &&
  std_i64_sorted_shape_v1(9223372036854775807,1,0)==-401 &&
  std_i64_sorted_shape_v1(1,9223372036854775807,0)==-401 &&
  std_i64_sorted_shape_v1(1,1,9223372036854775807)==-402;

/// All public readers reject invalid supplied geometry before touching real backed local memory.
effect(mmap) fn sob_reject(p:int,cap:int,count:int,want:int)->bool =
  let a=buf_set_u64(p,0,7123456789) in let q=p+(a&0) in
  std_i64_lower_bound_v1(q,cap,count,0)==want &&
  std_i64_upper_bound_v1(q,cap,count,0)==want &&
  std_i64_sorted_order_v1(q,cap,count)==want && buf_u64(q,0)==7123456789;

/// Five malformed/bounds geometries on actual mapped local memory, plus invalid mode.
effect(mmap) fn sob_geometry(p:int)->bool =
  sob_reject(p,-1,0,-401) && sob_reject(p,1,-1,-401) &&
  sob_reject(p,0,1,-402) && sob_reject(p,9223372036854775807,0,-401) &&
  sob_reject(p,1,9223372036854775807,-402) &&
  std_i64_sorted_bound_v1(p,1,1,0,2)==-401 && buf_u64(p,0)==7123456789;

/// Fully backed synthetic native signed-array evidence, no external IO.
effect(mmap,exit) fn main()->int =
  let p=sys_mmap_rw(1048576) in p<=0 ? sys_exit(99) :
  iterate(sob_small,7,1,p)!=1 ? sys_exit(91) :
  iterate(sob_large,1000,1,p)!=1 ? sys_exit(92) :
  iterate(sob_huge,15,1,p)!=1 ? sys_exit(93) :
  iterate(sob_bits,63,1)!=1 || std_i64_sorted_bits_v1(0)!=0 ||
  std_i64_sorted_bits_v1(9223372036854775807)!=63 ? sys_exit(94) :
  sob_scalar()==false || sob_geometry(p+16)==false ? sys_exit(95) : sys_exit(0);
