// FIPS 204 arithmetic over Z/8380417Z and degree-256 negacyclic ring.
// A[0..255], B[256..511], powers of 1753[512..767] in bit-reversed order.
/// Computes updated state for mldsa-polynomial ML-DSA workspace.
fn mldsa_workspace()->ints
  ensures ints_len(result)==768
  =
  ints(
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    1,4808194,3765607,3761513,5178923,5496691,5234739,5178987,7778734,3542485,2682288,2129892,3764867,7375178,557458,7159240,
    5010068,4317364,2663378,6705802,4855975,7946292,676590,7044481,5152541,1714295,2453983,1460718,7737789,4795319,2815639,2283733,
    3602218,3182878,2740543,4793971,5269599,2101410,3704823,1159875,394148,928749,1095468,4874037,2071829,4361428,3241972,2156050,
    3415069,1759347,7562881,4805951,3756790,6444618,6663429,4430364,5483103,3192354,556856,3870317,2917338,1853806,3345963,1858416,
    3073009,1277625,5744944,3852015,4183372,5157610,5258977,8106357,2508980,2028118,1937570,4564692,2811291,5396636,7270901,4158088,
    1528066,482649,1148858,5418153,7814814,169688,2462444,5046034,4213992,4892034,1987814,5183169,1736313,235407,5130263,3258457,
    5801164,1787943,5989328,6125690,3482206,4197502,7080401,6018354,7062739,2461387,3035980,621164,3901472,7153756,2925816,3374250,
    1356448,5604662,2683270,5601629,4912752,2312838,7727142,7921254,348812,8052569,1011223,6026202,4561790,6458164,6143691,1744507,
    1753,6444997,5720892,6924527,2660408,6600190,8321269,2772600,1182243,87208,636927,4415111,4423672,6084020,5095502,4663471,
    8352605,822541,1009365,5926272,6400920,1596822,4423473,4620952,6695264,4969849,2678278,4611469,4829411,635956,8129971,5925040,
    4234153,6607829,2192938,6653329,2387513,4768667,8111961,5199961,3747250,2296099,1239911,4541938,3195676,2642980,1254190,8368000,
    2998219,141835,8291116,2513018,7025525,613238,7070156,6161950,7921677,6458423,4040196,4908348,2039144,6500539,7561656,6201452,
    6757063,2105286,6006015,6346610,586241,7200804,527981,5637006,6903432,1994046,2491325,6987258,507927,7192532,7655613,6545891,
    5346675,8041997,2647994,3009748,5767564,4148469,749577,4357667,3980599,2569011,6764887,1723229,1665318,2028038,1163598,5011144,
    3994671,8368538,7009900,3020393,3363542,214880,545376,7609976,3105558,7277073,508145,7826699,860144,3430436,140244,6866265,
    6195333,3123762,2358373,6187330,5365997,6663603,2926054,7987710,8077412,3531229,4405932,4606686,1900052,7598542,1054478,7648983
  );
/// Computes mldsa-polynomial ML-DSA reduce once.
fn mldsa_reduce_once(n:int)->int
  =
    let d=u32_sub(n,8380417) in
    u32_add(d,u32_shr(d,31)*8380417);
/// Computes mldsa-polynomial ML-DSA add.
fn mldsa_add(a:int,b:int)->int=mldsa_reduce_once(a+b);
/// Computes mldsa-polynomial ML-DSA subtract.
fn mldsa_sub(a:int,b:int)->int=mldsa_reduce_once(a+8380417-b);
// For canonical residues, n=a*b fits 46 bits. In base 2^23,
// 2^23 == 8191 modulo q. Fold the product using exact unsigned
// low/high words, then fold the smaller residue twice.
/// Computes mldsa-polynomial ML-DSA multiply.
fn mldsa_mul(a:int,b:int)->int
  =
    let low=u32_mul(a,b) in
    let high=u32_mul_hi(a,b) in
    let l=u32_and(low,8388607) in
    let h=u32_or(u32_shl(high,9),u32_shr(low,23)) in
    let w=u32_mul(h,8191) in
    let wh=u32_mul_hi(h,8191) in
    let m=l+u32_and(w,8388607)+8191*u32_or(u32_shl(wh,9),u32_shr(w,23)) in
    mldsa_reduce_once(u32_and(m,8388607)+8191*u32_shr(m,23));
// The same butterfly is used by both flattened and contiguous spans.
// Grouped stages expose independent lane intervals without changing
// the mathematical order, including aliases and out-of-range reads.
/// Computes updated state for mldsa-polynomial ML-DSA forward lane.
fn mldsa_forward_lane(s:ints,i:int,left:int,right:int,zIndex:int)->ints
  =
    let a=arena_get(s,left+i) in
    let b=mldsa_mul(arena_get(s,zIndex),arena_get(s,right+i)) in
    ints_set(ints_set(s,left+i,mldsa_add(a,b)),right+i,mldsa_sub(a,b));
/// Computes updated state for mldsa-polynomial ML-DSA forward span.
fn mldsa_forward_span(s:ints,left:int,right:int,zIndex:int,width:int)->ints
  = iterate(mldsa_forward_lane,width,s,left,right,zIndex);
/// Computes updated state for mldsa-polynomial ML-DSA forward butterfly.
fn mldsa_forward_butterfly(s:ints,i:int,base:int,stage:int)->ints
  =
    let width=u32_shr(128,stage) in
    let group=u32_shr(i,7-stage) in
    let j=base+2*width*group+u32_and(i,width-1) in
    mldsa_forward_lane(s,0,j,j+width,512+u32_shl(1,stage)+group);
/// Computes updated state for mldsa-polynomial ML-DSA forward group.
fn mldsa_forward_group(s:ints,group:int,base:int,width:int,zBase:int)->ints
  =
    let j=base+2*width*group in
    mldsa_forward_span(s,j,j+width,zBase+group,width);
/// Computes updated state for mldsa-polynomial ML-DSA forward stage.
fn mldsa_forward_stage(s:ints,stage:int,base:int)->ints
  = stage>=0 && stage<=4?
    iterate(mldsa_forward_group,u32_shl(1,stage),s,base,u32_shr(128,stage),512+u32_shl(1,stage)):
    iterate(mldsa_forward_butterfly,128,s,base,stage);
/// Computes updated state for mldsa-polynomial ML-DSA forward at.
fn mldsa_forward_at(s:ints,base:int)->ints=iterate(mldsa_forward_stage,8,s,base);
/// Computes updated state for mldsa-polynomial ML-DSA forward.
fn mldsa_forward(s:ints)->ints=mldsa_forward_at(s,0);
/// Computes updated state for mldsa-polynomial ML-DSA inverse lane.
fn mldsa_inverse_lane(s:ints,i:int,left:int,right:int,zIndex:int)->ints
  =
    let a=arena_get(s,left+i) in
    let b=arena_get(s,right+i) in
    let z=arena_get(s,zIndex) in
    ints_set(ints_set(s,left+i,mldsa_add(a,b)),right+i,mldsa_mul(z,mldsa_sub(b,a)));
/// Computes updated state for mldsa-polynomial ML-DSA inverse span.
fn mldsa_inverse_span(s:ints,left:int,right:int,zIndex:int,width:int)->ints
  = iterate(mldsa_inverse_lane,width,s,left,right,zIndex);
/// Computes updated state for mldsa-polynomial ML-DSA inverse butterfly.
fn mldsa_inverse_butterfly(s:ints,i:int,base:int,stage:int)->ints
  =
    let width=u32_shl(1,stage) in
    let group=u32_shr(i,stage) in
    let j=base+2*width*group+u32_and(i,width-1) in
    mldsa_inverse_lane(s,0,j,j+width,512+u32_shr(256,stage)-1-group);
/// Computes updated state for mldsa-polynomial ML-DSA inverse group.
fn mldsa_inverse_group(s:ints,group:int,base:int,width:int,zBase:int)->ints
  =
    let j=base+2*width*group in
    mldsa_inverse_span(s,j,j+width,zBase-group,width);
/// Computes updated state for mldsa-polynomial ML-DSA inverse stage.
fn mldsa_inverse_stage(s:ints,stage:int,base:int)->ints
  = stage>=3 && stage<=7?
    iterate(mldsa_inverse_group,u32_shr(128,stage),s,base,u32_shl(1,stage),512+u32_shr(256,stage)-1):
    iterate(mldsa_inverse_butterfly,128,s,base,stage);
/// Updates state for mldsa-polynomial ML-DSA scale.
fn mldsa_scale(s:ints,i:int,base:int)->ints
  = ints_set(s,base+i,mldsa_mul(arena_get(s,base+i),8347681));
/// Computes updated state for mldsa-polynomial ML-DSA inverse at.
fn mldsa_inverse_at(s:ints,base:int)->ints
  = iterate(mldsa_scale,256,iterate(mldsa_inverse_stage,8,s,base),base);
/// Updates state for mldsa-polynomial ML-DSA inverse.
fn mldsa_inverse(s:ints)->ints=mldsa_inverse_at(s,0);
/// Updates state for mldsa-polynomial ML-DSA product step.
fn mldsa_product_step(s:ints,i:int)->ints
  = ints_set(s,i,mldsa_mul(arena_get(s,i),arena_get(s,256+i)));
/// Computes updated state for mldsa-polynomial ML-DSA multiply ntts.
fn mldsa_multiply_ntts(s:ints)->ints=iterate(mldsa_product_step,256,s);
/// Computes updated state for mldsa-polynomial ML-DSA multiply.
fn mldsa_multiply(s:ints)->ints
  = mldsa_inverse(mldsa_multiply_ntts(mldsa_forward_at(mldsa_forward(s),256)));

// Coefficient transforms shared by key generation, signing and verification.
// Residues remain canonical, including signed representatives encoded mod q.
/// Computes mldsa-polynomial ML-DSA center.
fn mldsa_center(a:int)->int=a>4190208?a-8380417:a;
/// Computes mldsa-polynomial ML-DSA abs.
fn mldsa_abs(a:int)->int=a>4190208?8380417-a:a;
/// Computes mldsa-polynomial ML-DSA power high bits.
fn mldsa_power_high(a:int)->int=u32_shr(a+4095,13);
/// Computes mldsa-polynomial ML-DSA power low bits.
fn mldsa_power_low(a:int)->int=mldsa_sub(a,8192*mldsa_power_high(a));
// Quotient estimate is at most one below the exact quotient on this domain.
// gamma is one of the two public FIPS 204 parameters.
/// Computes mldsa-polynomial ML-DSA high bits.
fn mldsa_high(a:int,gamma:int)->int
  =
    let alpha=2*gamma in
    let n=a+gamma-1 in
    let estimate=u32_mul_hi(n,gamma==95232?22550:8200) in
    let h=estimate+u32_shr(u32_sub(alpha-1,n-estimate*alpha),31) in
    h==(gamma==95232?44:16)?0:h;
/// Computes mldsa-polynomial ML-DSA low bits.
fn mldsa_low(a:int,gamma:int)->int=mldsa_sub(a,mldsa_high(a,gamma)*2*gamma);
/// Computes mldsa-polynomial ML-DSA use hint.
fn mldsa_use_hint(a:int,h:int,gamma:int)->int
  =
    let high=mldsa_high(a,gamma) in
    let low=mldsa_low(a,gamma) in
    let maximum=gamma==95232?43:15 in
    h==0?high:
    low>0 && low<=4190208?(high==maximum?0:high+1):(high==0?maximum:high-1);
/// Updates state for mldsa-polynomial ML-DSA add step.
fn mldsa_add_step(s:ints,i:int)->ints=ints_set(s,i,mldsa_add(arena_get(s,i),arena_get(s,256+i)));
/// Updates state for mldsa-polynomial ML-DSA subtract step.
fn mldsa_sub_step(s:ints,i:int)->ints=ints_set(s,i,mldsa_sub(arena_get(s,i),arena_get(s,256+i)));
/// Updates state for mldsa-polynomial ML-DSA polynomial add.
fn mldsa_poly_add(s:ints)->ints=iterate(mldsa_add_step,256,s);
/// Updates state for mldsa-polynomial ML-DSA polynomial subtract.
fn mldsa_poly_sub(s:ints)->ints=iterate(mldsa_sub_step,256,s);
/// Updates state for mldsa-polynomial ML-DSA power high bits step.
fn mldsa_power_high_step(s:ints,i:int)->ints=ints_set(s,i,mldsa_power_high(arena_get(s,i)));
/// Updates state for mldsa-polynomial ML-DSA power low bits step.
fn mldsa_power_low_step(s:ints,i:int)->ints=ints_set(s,i,mldsa_power_low(arena_get(s,i)));
/// Updates state for mldsa-polynomial ML-DSA power high bits polynomial.
fn mldsa_power_high_poly(s:ints)->ints=iterate(mldsa_power_high_step,256,s);
/// Updates state for mldsa-polynomial ML-DSA power low bits polynomial.
fn mldsa_power_low_poly(s:ints)->ints=iterate(mldsa_power_low_step,256,s);
/// Updates state for mldsa-polynomial ML-DSA high bits step.
fn mldsa_high_step(s:ints,i:int,gamma:int)->ints=ints_set(s,i,mldsa_high(arena_get(s,i),gamma));
/// Updates state for mldsa-polynomial ML-DSA low bits step.
fn mldsa_low_step(s:ints,i:int,gamma:int)->ints=ints_set(s,i,mldsa_low(arena_get(s,i),gamma));
/// Computes updated state for mldsa-polynomial ML-DSA high bits polynomial.
fn mldsa_high_poly(s:ints,gamma:int)->ints=iterate(mldsa_high_step,256,s,gamma);
/// Computes updated state for mldsa-polynomial ML-DSA low bits polynomial.
fn mldsa_low_poly(s:ints,gamma:int)->ints=iterate(mldsa_low_step,256,s,gamma);
/// Computes updated state for mldsa-polynomial ML-DSA hint step.
fn mldsa_hint_step(s:ints,i:int,gamma:int)->ints
  =
    let a=arena_get(s,i) in
    let b=arena_get(s,256+i) in
    ints_set(s,i,mldsa_high(a,gamma)==mldsa_high(b,gamma)?0:1);
/// Updates state for mldsa-polynomial ML-DSA hint polynomial.
fn mldsa_hint_poly(s:ints,gamma:int)->ints=iterate(mldsa_hint_step,256,s,gamma);
/// Updates state for mldsa-polynomial ML-DSA use hint step.
fn mldsa_use_hint_step(s:ints,i:int,gamma:int)->ints=ints_set(s,i,mldsa_use_hint(arena_get(s,i),arena_get(s,256+i),gamma));
/// Updates state for mldsa-polynomial ML-DSA use hint polynomial.
fn mldsa_use_hint_poly(s:ints,gamma:int)->ints=iterate(mldsa_use_hint_step,256,s,gamma);
/// Updates state for mldsa-polynomial ML-DSA scale public step.
fn mldsa_scale_public_step(s:ints,i:int)->ints=ints_set(s,i,arena_get(s,i)*8192);
/// Computes updated state for mldsa-polynomial ML-DSA scale public.
fn mldsa_scale_public(s:ints)->ints=iterate(mldsa_scale_public_step,256,s);
// Constant-count scan. The second region's first word accumulates a
// rejection bit. All 256 coefficients are inspected.
/// Updates state for mldsa-polynomial ML-DSA norm step.
fn mldsa_norm_step(s:ints,i:int,bound:int)->ints
  = ints_set(s,256,u32_or(arena_get(s,256),mldsa_abs(arena_get(s,i))>=bound?1:0));
/// Updates state for mldsa-polynomial ML-DSA norm.
fn mldsa_norm(s:ints,bound:int)->ints
  = iterate(mldsa_norm_step,256,ints_set(s,256,0),bound);

// Fused transform-domain inner product. The existing workspace and
// twiddle table are unchanged; two public-count operand vectors follow
// it. The result occupies the first polynomial. No intermediate
// polynomial crosses the physical ABI.
/// Updates state for mldsa-polynomial ML-DSA accumulate step.
fn mldsa_accumulate_step(s:ints,i:int,left:int,right:int,dst:int)->ints
  = ints_set(s,dst+i,mldsa_add(arena_get(s,dst+i),mldsa_mul(arena_get(s,left+i),arena_get(s,right+i))));
/// Computes updated state for mldsa-polynomial ML-DSA accumulate.
fn mldsa_accumulate(s:ints,left:int,right:int,dst:int)->ints
  = iterate(mldsa_accumulate_step,256,s,left,right,dst);
/// Computes updated state for mldsa-polynomial ML-DSA dot step.
fn mldsa_dot_step(s:ints,i:int,column:int,count:int)->ints
  = mldsa_accumulate_step(s,i,768+256*column,768+256*(count+column),0);
/// Computes updated state for mldsa-polynomial ML-DSA dot column.
fn mldsa_dot_column(s:ints,column:int,count:int)->ints
  = iterate(mldsa_dot_step,256,s,column,count);
/// Computes updated state for mldsa-polynomial ML-DSA dot.
fn mldsa_dot(s:ints,count:int)->ints
  = iterate(mldsa_dot_column,count,iterate(arena_zero,256,s),count);
