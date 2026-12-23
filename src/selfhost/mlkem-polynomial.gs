// FIPS 203 polynomial arithmetic. Coefficients are canonical residues
// in Z/3329Z. This is the arithmetic kernel, not a complete KEM.
// A[0..255], B[256..511], zeta table[512..639], gamma[640..767].
// Twiddles are powers of 17 in seven-bit-reversed order. No secret
// coefficient is used as an address or a loop bound.
fn mlkem_workspace()->ints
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
    1,1729,2580,3289,2642,630,1897,848,1062,1919,193,797,2786,3260,569,1746,
    296,2447,1339,1476,3046,56,2240,1333,1426,2094,535,2882,2393,2879,1974,821,
    289,331,3253,1756,1197,2304,2277,2055,650,1977,2513,632,2865,33,1320,1915,
    2319,1435,807,452,1438,2868,1534,2402,2647,2617,1481,648,2474,3110,1227,910,
    17,2761,583,2649,1637,723,2288,1100,1409,2662,3281,233,756,2156,3015,3050,
    1703,1651,2789,1789,1847,952,1461,2687,939,2308,2437,2388,733,2337,268,641,
    1584,2298,2037,3220,375,2549,2090,1645,1063,319,2773,757,2099,561,2466,2594,
    2804,1092,403,1026,1143,2150,2775,886,1722,1212,1874,1029,2110,2935,885,2154,
    17,3312,2761,568,583,2746,2649,680,1637,1692,723,2606,2288,1041,1100,2229,
    1409,1920,2662,667,3281,48,233,3096,756,2573,2156,1173,3015,314,3050,279,
    1703,1626,1651,1678,2789,540,1789,1540,1847,1482,952,2377,1461,1868,2687,642,
    939,2390,2308,1021,2437,892,2388,941,733,2596,2337,992,268,3061,641,2688,
    1584,1745,2298,1031,2037,1292,3220,109,375,2954,2549,780,2090,1239,1645,1684,
    1063,2266,319,3010,2773,556,757,2572,2099,1230,561,2768,2466,863,2594,735,
    2804,525,1092,2237,403,2926,1026,2303,1143,2186,2150,1179,2775,554,886,2443,
    1722,1607,1212,2117,1874,1455,1029,2300,2110,1219,2935,394,885,2444,2154,1175
  );
fn mlkem_get(s:ints,i:int)->int=ints_get(s,i,0);
// For 0 <= n < 2q, the sign bit of n-q selects the correction.
// All arithmetic here denotes unsigned machine words explicitly.
fn mlkem_reduce_once(n:int)->int
  =
    let d=u32_sub(n,3329) in
    u32_add(d,u32_shr(d,31)*3329);
// For 0 <= n < 2^24, split n*5039 into base-4096 limbs.
// 5039=floor(2^24/3329); the quotient estimate errs by at most 1.
// A product of two canonical residues fits the admitted domain.
fn mlkem_reduce_product(n:int)->int
  =
    let high=u32_shr(n,12)*5039 in
    let quotient=u32_shr(high,12)+u32_shr(u32_and(high,4095)*4096+u32_and(n,4095)*5039,24) in
    mlkem_reduce_once(n-quotient*3329);
fn mlkem_add(a:int,b:int)->int=mlkem_reduce_once(a+b);
fn mlkem_sub(a:int,b:int)->int=mlkem_reduce_once(a+3329-b);
fn mlkem_mul(a:int,b:int)->int=mlkem_reduce_product(u32_mul(a,b));
// The same butterfly is used by both flattened and contiguous spans.
// Grouped stages expose independent lane intervals without changing
// the mathematical order, including aliases and out-of-range reads.
fn mlkem_forward_lane(s:ints,i:int,left:int,right:int,zIndex:int)->ints
  =
    let a=mlkem_get(s,left+i) in
    let b=mlkem_mul(mlkem_get(s,zIndex),mlkem_get(s,right+i)) in
    ints_set(ints_set(s,left+i,mlkem_add(a,b)),right+i,mlkem_sub(a,b));
fn mlkem_forward_span(s:ints,left:int,right:int,zIndex:int,width:int)->ints
  = iterate(mlkem_forward_lane,width,s,left,right,zIndex);
fn mlkem_forward_butterfly(s:ints,i:int,base:int,stage:int)->ints
  =
    let width=u32_shr(128,stage) in
    let group=u32_shr(i,7-stage) in
    let j=base+2*width*group+u32_and(i,width-1) in
    mlkem_forward_lane(s,0,j,j+width,512+u32_shl(1,stage)+group);
fn mlkem_forward_group(s:ints,group:int,base:int,width:int,zBase:int)->ints
  =
    let j=base+2*width*group in
    mlkem_forward_span(s,j,j+width,zBase+group,width);
fn mlkem_forward_stage(s:ints,stage:int,base:int)->ints
  = stage>=0 && stage<=4?
    iterate(mlkem_forward_group,u32_shl(1,stage),s,base,u32_shr(128,stage),512+u32_shl(1,stage)):
    iterate(mlkem_forward_butterfly,128,s,base,stage);
fn mlkem_forward_at(s:ints,base:int)->ints=iterate(mlkem_forward_stage,7,s,base);
fn mlkem_forward(s:ints)->ints=mlkem_forward_at(s,0);
fn mlkem_inverse_lane(s:ints,i:int,left:int,right:int,zIndex:int)->ints
  =
    let a=mlkem_get(s,left+i) in
    let b=mlkem_get(s,right+i) in
    let z=mlkem_get(s,zIndex) in
    ints_set(ints_set(s,left+i,mlkem_add(a,b)),right+i,mlkem_mul(z,mlkem_sub(b,a)));
fn mlkem_inverse_span(s:ints,left:int,right:int,zIndex:int,width:int)->ints
  = iterate(mlkem_inverse_lane,width,s,left,right,zIndex);
fn mlkem_inverse_butterfly(s:ints,i:int,base:int,stage:int)->ints
  =
    let width=u32_shl(2,stage) in
    let group=u32_shr(i,1+stage) in
    let j=base+2*width*group+u32_and(i,width-1) in
    mlkem_inverse_lane(s,0,j,j+width,512+u32_shr(128,stage)-1-group);
fn mlkem_inverse_group(s:ints,group:int,base:int,width:int,zBase:int)->ints
  =
    let j=base+2*width*group in
    mlkem_inverse_span(s,j,j+width,zBase-group,width);
fn mlkem_inverse_stage(s:ints,stage:int,base:int)->ints
  = stage>=2 && stage<=6?
    iterate(mlkem_inverse_group,u32_shr(64,stage),s,base,u32_shl(2,stage),512+u32_shr(128,stage)-1):
    iterate(mlkem_inverse_butterfly,128,s,base,stage);
fn mlkem_scale(s:ints,i:int,base:int)->ints
  = ints_set(s,base+i,mlkem_mul(mlkem_get(s,base+i),3303));
fn mlkem_inverse_at(s:ints,base:int)->ints
  = iterate(mlkem_scale,256,iterate(mlkem_inverse_stage,7,s,base),base);
fn mlkem_inverse(s:ints)->ints=mlkem_inverse_at(s,0);
fn mlkem_pair_even(a:int,b:int,c:int,d:int,gamma:int)->int
  = mlkem_add(mlkem_mul(a,c),mlkem_mul(gamma,mlkem_mul(b,d)));
fn mlkem_pair_odd(a:int,b:int,c:int,d:int)->int
  = mlkem_add(mlkem_mul(a,d),mlkem_mul(b,c));
fn mlkem_pair(s:ints,i:int)->ints
  =
    let a=mlkem_get(s,2*i) in
    let b=mlkem_get(s,2*i+1) in
    let c=mlkem_get(s,256+2*i) in
    let d=mlkem_get(s,257+2*i) in
    let gamma=mlkem_get(s,640+i) in
    ints_set(ints_set(s,2*i,mlkem_pair_even(a,b,c,d,gamma)),2*i+1,mlkem_pair_odd(a,b,c,d));
fn mlkem_multiply_ntts(s:ints)->ints=iterate(mlkem_pair,128,s);
fn mlkem_multiply(s:ints)->ints
  = mlkem_inverse(mlkem_multiply_ntts(mlkem_forward_at(mlkem_forward(s),256)));

// Canonical ring operations and the remaining coefficient transforms.
// The protocol supplies public d/eta values and canonical inputs.
fn mlkem_add_step(s:ints,i:int)->ints
  = ints_set(s,i,mlkem_add(mlkem_get(s,i),mlkem_get(s,256+i)));
fn mlkem_sub_step(s:ints,i:int)->ints
  = ints_set(s,i,mlkem_sub(mlkem_get(s,i),mlkem_get(s,256+i)));
fn mlkem_poly_add(s:ints)->ints=iterate(mlkem_add_step,256,s);
fn mlkem_poly_sub(s:ints)->ints=iterate(mlkem_sub_step,256,s);

// Exact floor(n/q) for the bounded unsigned numerator used by FIPS 203.
// The estimate from the split reciprocal is at most one too small.
fn mlkem_quotient(n:int)->int
  =
    let high=u32_shr(n,12)*5039 in
    let estimate=u32_shr(high,12)+u32_shr(u32_and(high,4095)*4096+u32_and(n,4095)*5039,24) in
    estimate+u32_shr(u32_sub(3328,n-estimate*3329),31);
fn mlkem_compress_coefficient(x:int,bits:int)->int
  = u32_and(mlkem_quotient(u32_shl(x,bits)+1664),u32_shl(1,bits)-1);
fn mlkem_decompress_coefficient(x:int,bits:int)->int
  = u32_shr(3329*x+u32_shl(1,bits-1),bits);
fn mlkem_compress_step(s:ints,i:int,bits:int)->ints
  = ints_set(s,i,mlkem_compress_coefficient(mlkem_get(s,i),bits));
fn mlkem_decompress_step(s:ints,i:int,bits:int)->ints
  = ints_set(s,i,mlkem_decompress_coefficient(mlkem_get(s,i),bits));
fn mlkem_compress_poly(s:ints,bits:int)->ints=iterate(mlkem_compress_step,256,s,bits);
fn mlkem_decompress_poly(s:ints,bits:int)->ints=iterate(mlkem_decompress_step,256,s,bits);

// The PRF byte stream is placed in the second polynomial region.
// The noise distribution is formed with fixed-address public bit clocks.
fn mlkem_noise_bit(s:ints,i:int)->int
  = u32_and(u32_shr(mlkem_get(s,256+u32_shr(i,3)),u32_and(i,7)),1);
fn mlkem_cbd_value(v:int,eta:int)->int
  =
    let a=u32_and(v,1)+u32_and(u32_shr(v,1),1)+(eta==3?u32_and(u32_shr(v,2),1):0) in
    let b=u32_and(u32_shr(v,eta),1)+u32_and(u32_shr(v,eta+1),1)+(eta==3?u32_and(u32_shr(v,eta+2),1):0) in
    mlkem_reduce_once(a+3329-b);
fn mlkem_noise_step(s:ints,i:int,eta:int)->ints
  =
    let j=2*eta*i in
    let value=mlkem_noise_bit(s,j)+2*mlkem_noise_bit(s,j+1)+4*mlkem_noise_bit(s,j+2)+8*mlkem_noise_bit(s,j+3)
      +(eta==3?16*mlkem_noise_bit(s,j+4)+32*mlkem_noise_bit(s,j+5):0) in
    ints_set(s,i,mlkem_cbd_value(value,eta));
fn mlkem_noise(s:ints,eta:int)->ints=iterate(mlkem_noise_step,256,s,eta);

// Fused inner product uses exactly the same degree-one multiplication
// law as mlkem_pair. Packed operand vectors follow the public tables.
fn mlkem_zero_step(s:ints,i:int)->ints=ints_set(s,i,0);
fn mlkem_accumulate_pair(s:ints,i:int,leftBase:int,rightBase:int,dst:int)->ints
  =
    let left=leftBase+2*i in
    let right=rightBase+2*i in
    let at=dst+2*i in
    let a=mlkem_get(s,left) in
    let b=mlkem_get(s,left+1) in
    let c=mlkem_get(s,right) in
    let d=mlkem_get(s,right+1) in
    let gamma=mlkem_get(s,640+i) in
    ints_set(ints_set(s,at,mlkem_add(mlkem_get(s,at),mlkem_pair_even(a,b,c,d,gamma))),
      at+1,mlkem_add(mlkem_get(s,at+1),mlkem_pair_odd(a,b,c,d)));
fn mlkem_accumulate(s:ints,left:int,right:int,dst:int)->ints
  = iterate(mlkem_accumulate_pair,128,s,left,right,dst);
fn mlkem_dot_step(s:ints,i:int,column:int,count:int)->ints
  = mlkem_accumulate_pair(s,i,768+256*column,768+256*(count+column),0);
fn mlkem_dot_column(s:ints,column:int,count:int)->ints
  = iterate(mlkem_dot_step,128,s,column,count);
fn mlkem_dot(s:ints,count:int)->ints
  = iterate(mlkem_dot_column,count,iterate(mlkem_zero_step,256,s),count);
