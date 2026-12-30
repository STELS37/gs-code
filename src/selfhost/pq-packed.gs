// Shared packed little-endian bytes, bit fields and relocatable FIPS 202
// sponge. The mathematical region is immutable; the physical compiler
// admits exclusive ownership and reuses the same arena.
/// Computes pq-packed post-quantum mask.
fn pq_mask(n:int)->int=n<=0?0:n>=32?4294967295:u32_sub(u32_shl(1,n),1);
// floor(n/rate) for the five FIPS 202 rates in 32-bit words.
// floor(2^32/rate) gives an estimate at most one below the quotient.
/// Computes pq-packed post-quantum rate reciprocal.
fn pq_rate_reciprocal(rate:int)->int=rate==18?238609294:rate==26?165191049:rate==34?126322567:rate==36?119304647:102261126;
/// Computes pq-packed post-quantum rate quotient.
fn pq_rate_quotient(n:int,rate:int)->int
  =
    let estimate=u32_mul_hi(n,pq_rate_reciprocal(rate)) in
    estimate+(n-estimate*rate>=rate?1:0);
/// Computes pq-packed post-quantum byte.
fn pq_byte(s:ints,base:int,i:int)->int=u32_and(u32_shr(arena_get(s,base+u32_shr(i,2)),8*u32_and(i,3)),255);
/// Computes updated state for pq-packed post-quantum write byte.
fn pq_put_byte(s:ints,base:int,i:int,v:int)->ints
  =
    let at=base+u32_shr(i,2) in
    let shift=8*u32_and(i,3) in
    ints_set(s,at,u32_or(u32_and(arena_get(s,at),u32_xor(u32_shl(255,shift),4294967295)),u32_shl(u32_and(v,255),shift)));
/// Computes updated state for pq-packed post-quantum copy byte.
fn pq_copy_byte(s:ints,i:int,src:int,dst:int)->ints=pq_put_byte(s,dst,i,pq_byte(s,src,i));
/// Computes pq-packed post-quantum bits.
fn pq_bits(s:ints,base:int,offset:int,width:int)->int
  =
    let at=base+u32_shr(offset,5) in
    let shift=u32_and(offset,31) in
    let lo=u32_shr(arena_get(s,at),shift) in
    u32_and(shift+width>32?u32_or(lo,u32_shl(arena_get(s,at+1),32-shift)):lo,pq_mask(width));
/// Computes updated state for pq-packed post-quantum pack step.
fn pq_pack_step(s:ints,i:int,src:int,dst:int,width:int)->ints
  =
    let offset=i*width in
    let at=dst+u32_shr(offset,5) in
    let shift=u32_and(offset,31) in
    let value=u32_and(arena_get(s,src+i),pq_mask(width)) in
    let lo=u32_or(arena_get(s,at),u32_shl(value,shift)) in
    let hi=u32_or(arena_get(s,at+1),u32_shr(value,32-shift)) in
    shift+width>32?ints_set(ints_set(s,at,lo),at+1,hi):ints_set(s,at,lo);
/// Computes updated state for pq-packed post-quantum pack.
fn pq_pack(s:ints,src:int,dst:int,width:int)->ints
  = iterate(pq_pack_step,256,iterate(arena_zero_at,8*width,s,dst),src,dst,width);
/// Updates state for pq-packed post-quantum unpack step.
fn pq_unpack_step(s:ints,i:int,src:int,dst:int,width:int)->ints
  = ints_set(s,dst+i,pq_bits(s,src,i*width,width));
/// Computes updated state for pq-packed post-quantum unpack.
fn pq_unpack(s:ints,src:int,dst:int,width:int)->ints
  = iterate(pq_unpack_step,256,s,src,dst,width);

// A sponge at any owned word coordinate. Constants are initialized
// from the existing public keccak workspace; no second permutation.
/// Computes updated state for pq-packed post-quantum absorb block.
fn pq_absorb_block(s:ints,i:int,base:int,src:int,rate:int)->ints
  = keccak_absorb_at(s,rate,src+i*rate,base);
/// Computes updated state for pq-packed post-quantum tail.
fn pq_tail(s:ints,i:int,src:int,rrs:int,base:int)->ints
  =
    let remain=u32_and(rrs,255) in
    let rate=u32_and(u32_shr(rrs,8),255) in
    let suffix=u32_shr(rrs,16) in
    let left=remain-4*i in
    let w=left>=4?arena_get(s,src+i):
      left>=0?u32_or(u32_and(arena_get(s,src+i),pq_mask(8*left)),u32_shl(suffix,8*left)):0 in
    ints_set(s,base+158+i,i==rate-1?u32_xor(w,2147483648):w);
/// Computes updated state for pq-packed post-quantum sponge.
fn pq_sponge(s:ints,base:int,src:int,size:int,rate:int,suffix:int)->ints
  =
    let blocks=pq_rate_quotient(u32_shr(size,2),rate) in
    let remain=size-blocks*4*rate in
    let absorbed=iterate(pq_absorb_block,blocks,iterate(arena_zero_at,110,s,base),base,src,rate) in
    let padded=iterate(pq_tail,rate,absorbed,src+blocks*rate,remain+rate*256+suffix*65536,base) in
    keccak_absorb_at(padded,rate,base+158,base);
/// Computes updated state for pq-packed post-quantum squeeze block.
fn pq_squeeze_block(s:ints,i:int,base:int,dst:int,rs:int)->ints
  =
    let rate=u32_and(rs,255) in
    let size=rs/256 in
    let state=i==0?s:keccak_permute_at(s,base) in
    let count=arena_packed_words(size)-i*rate in
    iterate(arena_copy_at,count<rate?count:rate,state,base,dst+i*rate);
/// Updates state for pq-packed post-quantum squeeze finalize.
fn pq_squeeze_finish(s:ints,dst:int,size:int)->ints
  = size==0?s:ints_set(s,dst+arena_packed_words(size)-1,u32_and(arena_get(s,dst+arena_packed_words(size)-1),pq_mask(u32_and(size,3)==0?32:8*u32_and(size,3))));
/// Computes updated state for pq-packed post-quantum squeeze.
fn pq_squeeze(s:ints,base:int,dst:int,rate:int,size:int)->ints
  =
    let words=arena_packed_words(size) in
    let blocks=pq_rate_quotient(words+rate-1,rate) in
    pq_squeeze_finish(iterate(pq_squeeze_block,blocks,s,base,dst,rate+size*256),dst,size);
/// Computes updated state for pq-packed post-quantum hash.
fn pq_hash(s:ints,base:int,src:int,size:int,dst:int,rsl:int)->ints
  = let rate=u32_and(rsl,255) in
    let suffix=u32_and(u32_shr(rsl,8),255) in
    let length=rsl/65536 in
    pq_squeeze(pq_sponge(s,base,src,size,rate,suffix),base,dst,rate,length);


// Rejection sampling over a common stream. A budget is an execution
// quantum, not a distribution change: the caller may replay from the
// same seed with a larger quantum. No incomplete polynomial is valid.
// Mode 0: FIPS 203 12-bit candidates; 1: FIPS 204 23-bit candidates
// in three bytes; 2/3: FIPS 204 small coefficients for eta=2/4.
/// Computes pq-packed post-quantum candidate width.
fn pq_candidate_width(mode:int)->int=mode==0?12:mode==1?24:4;
/// Computes pq-packed post-quantum candidate limit.
fn pq_candidate_limit(mode:int)->int=mode==0?3329:mode==1?8380417:mode==2?15:9;
/// Computes pq-packed post-quantum candidate value.
fn pq_candidate_value(x:int,mode:int)->int
  =
    let n=mode==2?2-(x-5*u32_shr(x*13,6)):4-x in
    mode<2?x:n<0?n+8380417:n;
/// Computes updated state for pq-packed post-quantum candidate.
fn pq_candidate(s:ints,i:int,base:int,dst:int,cm:int)->ints
  =
    let clock=u32_and(cm,65535) in
    let mode=cm/65536 in
    let at=arena_get(s,clock) in
    let raw=pq_bits(s,base,i*pq_candidate_width(mode),pq_candidate_width(mode)) in
    let x=mode==1?u32_and(raw,8388607):raw in
    at<256 && x<pq_candidate_limit(mode)
      ? ints_set(ints_set(s,dst+at,pq_candidate_value(x,mode)),clock,at+1):s;
/// Computes updated state for pq-packed post-quantum sample block.
fn pq_sample_block(s:ints,i:int,base:int,dst:int,cm:int)->ints
  =
    let clock=u32_and(cm,65535) in
    let mode=cm/65536 in
    let count=mode==0?112:mode==1?56:272 in
    arena_get(s,clock)>=256?s:
      iterate(pq_candidate,count,i==0?s:keccak_permute_at(s,base),base,dst,cm);
/// Updates state for pq-packed post-quantum sample.
fn pq_sample(s:ints,base:int,src:int,size:int,dst:int,cmb:int)->ints
  = let clock=u32_and(cmb,65535) in
    let mode=u32_and(cmb/65536,3) in
    let budget=cmb/262144 in
    iterate(pq_sample_block,budget,pq_sponge(ints_set(s,clock,0),base,src,size,mode<2?42:34,31),base,dst,clock+mode*65536);

// Shared PQ protocol arena helpers (consolidated from mldsa-protocol.gs & mlkem-protocol.gs).
/// Returns whether pq-packed post-quantum check ok status.
fn pq_ok(s:ints)->bool=arena_get(s,968)==0;
/// Updates state for pq-packed post-quantum diff word.
fn pq_diff_word(s:ints,i:int,first:int,second:int)->ints
  = ints_set(s,970,u32_or(arena_get(s,970),u32_xor(arena_get(s,first+i),arena_get(s,second+i))));
/// Updates state for pq-packed post-quantum mark.
fn pq_mark(s:ints,code:int)->ints=ints_set(s,968,pq_ok(s)?code:arena_get(s,968));
/// Computes updated state for pq-packed post-quantum sample done.
fn pq_sample_done(s:ints)->ints=arena_get(s,969)==256?s:pq_mark(s,1);
