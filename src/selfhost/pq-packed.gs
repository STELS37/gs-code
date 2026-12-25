// Shared packed little-endian bytes, bit fields and relocatable FIPS 202
// sponge. The mathematical region is immutable; the physical compiler
// admits exclusive ownership and reuses the same arena.
fn pq_words(n:int)->int=u32_shr(n,2)+(u32_and(n,3)==0?0:1);
fn pq_mask(n:int)->int=n<=0?0:n>=32?4294967295:u32_sub(u32_shl(1,n),1);
// floor(n/rate) for the five FIPS 202 rates in 32-bit words.
// floor(2^32/rate) gives an estimate at most one below the quotient.
fn pq_rate_reciprocal(rate:int)->int=rate==18?238609294:rate==26?165191049:rate==34?126322567:rate==36?119304647:102261126;
fn pq_rate_quotient(n:int,rate:int)->int
  =
    let estimate=u32_mul_hi(n,pq_rate_reciprocal(rate)) in
    estimate+(n-estimate*rate>=rate?1:0);
fn pq_get(s:ints,i:int)->int=ints_get(s,i,0);
fn pq_byte(s:ints,base:int,i:int)->int=u32_and(u32_shr(pq_get(s,base+u32_shr(i,2)),8*u32_and(i,3)),255);
fn pq_put_byte(s:ints,base:int,i:int,v:int)->ints
  =
    let at=base+u32_shr(i,2) in
    let shift=8*u32_and(i,3) in
    ints_set(s,at,u32_or(u32_and(pq_get(s,at),u32_xor(u32_shl(255,shift),4294967295)),u32_shl(u32_and(v,255),shift)));
fn pq_zero(s:ints,i:int,base:int)->ints=ints_set(s,base+i,0);
fn pq_copy(s:ints,i:int,src:int,dst:int)->ints=ints_set(s,dst+i,pq_get(s,src+i));
fn pq_copy_byte(s:ints,i:int,src:int,dst:int)->ints=pq_put_byte(s,dst,i,pq_byte(s,src,i));
fn pq_bits(s:ints,base:int,offset:int,width:int)->int
  =
    let at=base+u32_shr(offset,5) in
    let shift=u32_and(offset,31) in
    let lo=u32_shr(pq_get(s,at),shift) in
    u32_and(shift+width>32?u32_or(lo,u32_shl(pq_get(s,at+1),32-shift)):lo,pq_mask(width));
fn pq_pack_step(s:ints,i:int,src:int,dst:int,width:int)->ints
  =
    let offset=i*width in
    let at=dst+u32_shr(offset,5) in
    let shift=u32_and(offset,31) in
    let value=u32_and(pq_get(s,src+i),pq_mask(width)) in
    let lo=u32_or(pq_get(s,at),u32_shl(value,shift)) in
    let hi=u32_or(pq_get(s,at+1),u32_shr(value,32-shift)) in
    shift+width>32?ints_set(ints_set(s,at,lo),at+1,hi):ints_set(s,at,lo);
fn pq_pack(s:ints,src:int,dst:int,width:int)->ints
  = iterate(pq_pack_step,256,iterate(pq_zero,8*width,s,dst),src,dst,width);
fn pq_unpack_step(s:ints,i:int,src:int,dst:int,width:int)->ints
  = ints_set(s,dst+i,pq_bits(s,src,i*width,width));
fn pq_unpack(s:ints,src:int,dst:int,width:int)->ints
  = iterate(pq_unpack_step,256,s,src,dst,width);

// A sponge at any owned word coordinate. Constants are initialized
// from the existing public keccak workspace; no second permutation.
fn pq_absorb_block(s:ints,i:int,base:int,src:int,rate:int)->ints
  = keccak_absorb_at(s,rate,src+i*rate,base);
fn pq_tail(s:ints,i:int,src:int,remain:int,rate:int,suffix:int,base:int)->ints
  =
    let left=remain-4*i in
    let w=left>=4?pq_get(s,src+i):
      left>=0?u32_or(u32_and(pq_get(s,src+i),pq_mask(8*left)),u32_shl(suffix,8*left)):0 in
    ints_set(s,base+158+i,i==rate-1?u32_xor(w,2147483648):w);
fn pq_sponge(s:ints,base:int,src:int,size:int,rate:int,suffix:int)->ints
  =
    let blocks=pq_rate_quotient(u32_shr(size,2),rate) in
    let remain=size-blocks*4*rate in
    let absorbed=iterate(pq_absorb_block,blocks,iterate(pq_zero,110,s,base),base,src,rate) in
    let padded=iterate(pq_tail,rate,absorbed,src+blocks*rate,remain,rate,suffix,base) in
    keccak_absorb_at(padded,rate,base+158,base);
fn pq_squeeze_block(s:ints,i:int,base:int,dst:int,rate:int,size:int)->ints
  =
    let state=i==0?s:keccak_permute_at(s,base) in
    let count=pq_words(size)-i*rate in
    iterate(pq_copy,count<rate?count:rate,state,base,dst+i*rate);
fn pq_squeeze_finish(s:ints,dst:int,size:int)->ints
  = size==0?s:ints_set(s,dst+pq_words(size)-1,u32_and(pq_get(s,dst+pq_words(size)-1),pq_mask(u32_and(size,3)==0?32:8*u32_and(size,3))));
fn pq_squeeze(s:ints,base:int,dst:int,rate:int,size:int)->ints
  =
    let words=pq_words(size) in
    let blocks=pq_rate_quotient(words+rate-1,rate) in
    pq_squeeze_finish(iterate(pq_squeeze_block,blocks,s,base,dst,rate,size),dst,size);
fn pq_hash(s:ints,base:int,src:int,size:int,dst:int,rate:int,suffix:int,length:int)->ints
  = pq_squeeze(pq_sponge(s,base,src,size,rate,suffix),base,dst,rate,length);


// Rejection sampling over a common stream. A budget is an execution
// quantum, not a distribution change: the caller may replay from the
// same seed with a larger quantum. No incomplete polynomial is valid.
// Mode 0: FIPS 203 12-bit candidates; 1: FIPS 204 23-bit candidates
// in three bytes; 2/3: FIPS 204 small coefficients for eta=2/4.
fn pq_candidate_width(mode:int)->int=mode==0?12:mode==1?24:4;
fn pq_candidate_limit(mode:int)->int=mode==0?3329:mode==1?8380417:mode==2?15:9;
fn pq_candidate_value(x:int,mode:int)->int
  =
    let n=mode==2?2-(x-5*u32_shr(x*13,6)):4-x in
    mode<2?x:n<0?n+8380417:n;
fn pq_candidate(s:ints,i:int,base:int,dst:int,clock:int,mode:int)->ints
  =
    let at=pq_get(s,clock) in
    let raw=pq_bits(s,base,i*pq_candidate_width(mode),pq_candidate_width(mode)) in
    let x=mode==1?u32_and(raw,8388607):raw in
    at<256 && x<pq_candidate_limit(mode)
      ? ints_set(ints_set(s,dst+at,pq_candidate_value(x,mode)),clock,at+1):s;
fn pq_sample_block(s:ints,i:int,base:int,dst:int,clock:int,mode:int)->ints
  =
    let count=mode==0?112:mode==1?56:272 in
    pq_get(s,clock)>=256?s:
      iterate(pq_candidate,count,i==0?s:keccak_permute_at(s,base),base,dst,clock,mode);
fn pq_sample(s:ints,base:int,src:int,size:int,dst:int,clock:int,mode:int,budget:int)->ints
  = iterate(pq_sample_block,budget,pq_sponge(ints_set(s,clock,0),base,src,size,mode<2?42:34,31),base,dst,clock,mode);

// Shared PQ protocol arena helpers (consolidated from mldsa-protocol.gs & mlkem-protocol.gs).
fn pq_ok(s:ints)->bool=pq_get(s,968)==0;
fn pq_diff_word(s:ints,i:int,first:int,second:int)->ints
  = ints_set(s,970,u32_or(pq_get(s,970),u32_xor(pq_get(s,first+i),pq_get(s,second+i))));
fn pq_mark(s:ints,code:int)->ints=ints_set(s,968,pq_ok(s)?code:pq_get(s,968));
fn pq_sample_done(s:ints)->ints=pq_get(s,969)==256?s:pq_mark(s,1);
