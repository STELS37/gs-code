// Independently executable arithmetic kernel for gs-code/linear-refutation-v2.
// This checks ONE already-derived conjunction of integer affine inequalities.
// It does not authenticate a source formula, enumerate Boolean branches or search.
//
// Immutable input (signed 32-bit cells):
// [version=1, width, initialRows, steps, contradictionRow, workBudget,
//  ...initial rows (width coefficients then bound), ...steps (4 cells each)].
// Step [0,source,0,0] divides by the actual positive coefficient GCD, flooring
// the bound. Step [1,positive,negative,pivot] eliminates opposite-signed terms.
// Workspace: 6 scratch/header cells, then initial+derived rows, each width+1.
// Output header: status, completed steps, charged work, GCD scratch a,b,factor.
// Status: 1 verified, 2 malformed/invalid, 3 coefficient range, 4 capacity,
//         5 work budget. Every status other than 1 is NOT a proof.
//
// All admitted row entries lie in [-M,M], M=2^31-1. Thus elimination products
// and their sum have magnitude <= 2*M*M < 2^63. Each stored result is checked
// against [-M,M] BEFORE any s32 write. No wraparound is a proof rule.
// Dimensions are bounded before any products or indices are constructed.

/// Computes linear-refutation lr abs.
fn lr_abs(x:int)->int
  ensures result>=0
  ensures result==x || result==-x
  = x<0 ? -x : x;
/// Returns whether linear-refutation lr bounded.
fn lr_bounded(x:int)->bool = x>=-2147483647 && x<=2147483647;
/// Computes linear-refutation lr status.
fn lr_status(s:ints)->int = ints_get(s,0,4);
/// Updates state for linear-refutation lr initialize.
fn lr_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),1,0),2,0),3,0),4,0),5,1);
/// Updates state for linear-refutation lr charge.
fn lr_charge(s:ints,cost:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  ints_get(s,2,0)+cost>budget ? ints_set(s,0,5) :
  ints_set(s,2,ints_get(s,2,0)+cost);

// Binary quotient, admitted n in [0,M], d in [1,M]. Every trial product
// is at most M*M. Exactly 31 decisions, independent of the quotient value.
/// Runs iteration for linear-refutation lr quot step.
fn lr_quot_step(q:int,i:int,n:int,d:int)->int =
  let candidate=u32_or(q,u32_shl(1,30-i)) in candidate*d<=n ? candidate : q;
/// Runs iteration for linear-refutation lr quot.
fn lr_quot(n:int,d:int)->int = iterate(lr_quot_step,31,0,n,d);
/// Computes linear-refutation lr floor negative.
fn lr_floor_negative(n:int,d:int,q:int)->int = -q-(n>q*d?1:0);
/// Computes linear-refutation lr floor.
fn lr_floor(n:int,d:int)->int =
  n<0 ? lr_floor_negative(-n,d,lr_quot(-n,d)) : lr_quot(n,d);

// Binary GCD: each live step halves at least one nonzero 31-bit operand.
// 64 steps suffice; the terminal zero is checked rather than assumed.
/// Computes updated state for linear-refutation lr gcd step.
fn lr_gcd_step(s:ints,i:int)->ints =
  let a=ints_get(s,3,0) in let b=ints_get(s,4,0) in
  a==0 || b==0 ? s :
  u32_and(a,1)==0 && u32_and(b,1)==0 ?
    ints_set(ints_set(ints_set(s,3,u32_shr(a,1)),4,u32_shr(b,1)),5,2*ints_get(s,5,1)) :
  u32_and(a,1)==0 ? ints_set(s,3,u32_shr(a,1)) :
  u32_and(b,1)==0 ? ints_set(s,4,u32_shr(b,1)) :
  a>=b ? ints_set(s,3,u32_shr(a-b,1)) : ints_set(s,4,u32_shr(b-a,1));
/// Updates state for linear-refutation lr gcd start.
fn lr_gcd_start(s:ints,a:int,b:int)->ints =
  iterate(lr_gcd_step,64,ints_set(ints_set(ints_set(s,3,a),4,b),5,1));
/// Computes linear-refutation lr gcd value.
fn lr_gcd_value(s:ints)->int =
  let a=ints_get(s,3,0) in let b=ints_get(s,4,0) in let factor=ints_get(s,5,1) in
  a==0 ? b*factor : b==0 ? a*factor : -1;
/// Updates state for linear-refutation lr gcd finalize.
fn lr_gcd_finish(s:ints)->ints =
  let value=lr_gcd_value(s) in
  value<0 || value>2147483647 ? ints_set(s,0,2) : ints_set(s,3,value);
/// Computes updated state for linear-refutation lr gcd row step.
fn lr_gcd_row_step(s:ints,i:int,source:int,stride:int)->ints =
  lr_status(s)!=1 ? s :
  lr_gcd_finish(lr_gcd_start(s,ints_get(s,3,0),lr_abs(ints_get(s,6+source*stride+i,0))));
/// Updates state for linear-refutation lr gcd row.
fn lr_gcd_row(s:ints,source:int,width:int)->ints =
  iterate(lr_gcd_row_step,width,ints_set(s,3,0),source,width+1);

/// Computes updated state for linear-refutation lr copy step.
fn lr_copy_step(s:ints,i:int,input:ints)->ints =
  lr_status(s)!=1 ? s :
  let value=ints_get(input,6+i,0) in
  !lr_bounded(value) ? ints_set(s,0,3) : ints_set(s,6+i,value);
/// Updates state for linear-refutation lr store.
fn lr_store(s:ints,index:int,value:int)->ints =
  !lr_bounded(value) ? ints_set(s,0,3) : ints_set(s,index,value);
/// Computes updated state for linear-refutation lr divide cell.
fn lr_divide_cell(s:ints,j:int,st:int,stride:int)->ints =
  lr_status(s)!=1 ? s :
  let source=u32_and(st,65535) in let target=u32_shr(st,16) in
  let divisor=ints_get(s,3,0) in
  lr_store(s,6+target*stride+j,lr_floor(ints_get(s,6+source*stride+j,0),divisor));
/// Computes updated state for linear-refutation lr divide ready.
fn lr_divide_ready(s:ints,source:int,target:int,stride:int)->ints =
  lr_status(s)!=1 ? s :
  let divisor=ints_get(s,3,0) in
  divisor<=1 ? ints_set(s,0,2) : iterate(lr_divide_cell,stride,s,source+target*65536,stride);
/// Computes updated state for linear-refutation lr divide.
fn lr_divide(s:ints,source:int,target:int,width:int,budget:int)->ints =
  lr_divide_ready(lr_gcd_row(lr_charge(s,65*width+32*(width+1)+2,budget),source,width),source,target,width+1);
/// Computes updated state for linear-refutation lr eliminate cell.
fn lr_eliminate_cell(s:ints,j:int,pn:int,target:int,sp:int)->ints =
  lr_status(s)!=1 ? s :
  let p=u32_and(pn,65535) in let n=u32_shr(pn,16) in
  let stride=u32_and(sp,2047) in let pivot=u32_shr(sp,11) in
  let x=-ints_get(s,6+n*stride+pivot,0) in let y=ints_get(s,6+p*stride+pivot,0) in
  let a=ints_get(s,6+p*stride+j,0) in let b=ints_get(s,6+n*stride+j,0) in
  x<1 || x>2147483647 || y<1 || y>2147483647 ||
  a< -2147483647 || a>2147483647 || b< -2147483647 || b>2147483647 ? ints_set(s,0,3) :
  lr_store(s,6+target*stride+j,x*a+y*b);
/// Computes updated state for linear-refutation lr eliminate.
fn lr_eliminate(s:ints,p:int,n:int,pivot:int,target:int,wb:int)->ints =
  let width=wb%2048 in let budget=wb/2048 in
  let stride=width+1 in
  let x=-ints_get(s,6+n*stride+pivot,0) in let y=ints_get(s,6+p*stride+pivot,0) in
  x<=0 || y<=0 ? ints_set(s,0,2) :
  iterate(lr_eliminate_cell,stride,lr_charge(s,stride+2,budget),p+n*65536,target,stride+pivot*2048);
/// Updates state for linear-refutation lr completed.
fn lr_completed(s:ints,i:int)->ints = lr_status(s)!=1 ? s : ints_set(s,1,i+1);
// Shared inference dispatch accepts an explicit immutable step coordinate.
// Formula checking supplies rows in the same arena without repacking them.
/// Computes updated state for linear-refutation lr derive at.
fn lr_derive_at(s:ints,i:int,input:ints,at:int)->ints =
  lr_status(s)!=1 ? s :
  let width=ints_get(input,1,-1) in let initial=ints_get(input,2,-1) in let budget=ints_get(input,5,-1) in
  let kind=ints_get(input,at,-1) in let p=ints_get(input,at+1,-1) in
  let n=ints_get(input,at+2,-1) in let pivot=ints_get(input,at+3,-1) in
  let target=initial+i in
  p<0 || p>=target ? ints_set(s,0,2) :
  kind==0 ? (n!=0 || pivot!=0 ? ints_set(s,0,2) : lr_completed(lr_divide(s,p,target,width,budget),i)) :
  kind!=1 || n<0 || n>=target || pivot<0 || pivot>=width ? ints_set(s,0,2) :
  lr_completed(lr_eliminate(s,p,n,pivot,target,width+budget*2048),i);
/// Computes updated state for linear-refutation lr derive.
fn lr_derive(s:ints,i:int,input:ints)->ints =
  let width=ints_get(input,1,-1) in let initial=ints_get(input,2,-1) in
  lr_derive_at(s,i,input,6+initial*(width+1)+4*i);
/// Updates state for linear-refutation lr zero step.
fn lr_zero_step(s:ints,j:int,row:int,stride:int)->ints =
  lr_status(s)!=1 ? s :
  ints_get(s,6+row*stride+j,1)!=0 ? ints_set(s,0,2) : s;
/// Updates state for linear-refutation lr contradiction.
fn lr_contradiction(s:ints,row:int,width:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  ints_get(s,6+row*(width+1)+width,0)>=0 ? ints_set(s,0,2) :
  iterate(lr_zero_step,width,lr_charge(s,width+1,budget),row,width+1);
/// Computes updated state for linear-refutation lr execute.
fn lr_execute(s:ints,input:ints)->ints =
  let width=ints_get(input,1,-1) in let initial=ints_get(input,2,-1) in
  let steps=ints_get(input,3,-1) in let row=ints_get(input,4,-1) in let budget=ints_get(input,5,-1) in
  lr_contradiction(iterate(lr_derive,steps,
    iterate(lr_copy_step,initial*(width+1),lr_charge(lr_init(s),initial*(width+1),budget),input),
    input),row,width,budget);
/// Updates state for linear-refutation lr dimensions.
fn lr_dimensions(s:ints,input:ints)->ints =
  let width=ints_get(input,1,-1) in let initial=ints_get(input,2,-1) in
  let steps=ints_get(input,3,-1) in let row=ints_get(input,4,-1) in let budget=ints_get(input,5,-1) in
  width<0 || width>1024 || initial<0 || initial>65536 || steps<0 || steps>65536 ||
  initial+steps>65536 || row<0 || row>=initial+steps || budget<0 || budget>2000000 ? ints_set(lr_init(s),0,2) :
  (initial+steps)*(width+1)>262144 ? ints_set(lr_init(s),0,4) :
  ints_len(input)!=6+initial*(width+1)+4*steps ? ints_set(lr_init(s),0,2) :
  ints_len(s)<6+(initial+steps)*(width+1) ? ints_set(lr_init(s),0,4) :
  lr_execute(s,input);
/// Updates state for linear-refutation linear refutation.
fn linear_refutation(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<6 ? ints_set(s,0,4) :
  ints_len(input)<6 || ints_get(input,0,0)!=1 ? ints_set(lr_init(s),0,2) :
  lr_dimensions(s,input);
// Compact Linux response: exactly one verdict byte, including rejection.
// Transport success (scratch word 3) is distinct from proof success (word 0).
/// Updates state for linear-refutation lr reply finalize.
fn lr_reply_finish(s:ints)->ints = ints_set(ints_set(ints_set(s,3,1),4,0),5,1);
/// Computes updated state for linear-refutation linear refutation reply.
fn linear_refutation_reply(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = lr_reply_finish(linear_refutation(s,input));
