/// Stable radix ordering of one compact physical index page.
/// Each bank contains 128 fingerprints and their associated ordinals.
/// The final bank depends only on the number of passes. Logical key
/// equality is not part of this numeric ordering.
fn primary_sort_clear(s:ints,i:int)->ints
  = ints_set(s,512+i,0);
/// Accumulate radix histogram count for one shifted key.
fn primary_sort_count(s:ints,i:int,src:int,shift:int)->ints
  = let digit=u32_and(u32_shr(ints_get(s,src+i,0),shift),15) in
    let at=512+digit in ints_set(s,at,ints_get(s,at,0)+1);
/// Compute prefix-sum offset for radix sort bucket index.
fn primary_sort_prefix(s:ints,i:int)->ints
  = let total=ints_get(s,528,0) in
    let count=ints_get(s,512+i,0) in
    ints_set(ints_set(s,512+i,total),528,total+count);
/// Scatter one element into sorted destination bucket.
fn primary_sort_scatter(s:ints,i:int,src:int,dst:int,shift:int)->ints
  = let h=ints_get(s,src+i,0) in
    let digit=u32_and(u32_shr(h,shift),15) in
    let at=512+digit in
    let slot=ints_get(s,at,0) in
    let ordinal=ints_get(s,src+128+i,0) in
    ints_set(ints_set(ints_set(s,dst+slot,h),dst+128+slot,ordinal),at,slot+1);
/// Execute one radix sort pass over n elements.
fn primary_sort_pass(s:ints,pass:int,n:int)->ints
  = let src=u32_and(pass,1)*256 in
    let dst=256-src in
    let shift=pass*4 in
    let clear=iterate(primary_sort_clear,17,s) in
    let counts=iterate(primary_sort_count,n,clear,src,shift) in
    let offsets=iterate(primary_sort_prefix,16,counts) in
    iterate(primary_sort_scatter,n,offsets,src,dst,shift);
/// Sort n primary-order elements across given radix passes.
fn primary_sort(s:ints,n:int,passes:int)->ints
  = iterate(primary_sort_pass,passes,s,n);
