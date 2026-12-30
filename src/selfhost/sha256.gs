// SHA-256 compression, FIPS 180-4. Word arithmetic is explicit:
// every u32 operation denotes a total modular projection of GS int.
// One owned 96-word workspace:
// [0..7] chaining value; [8..15] working state;
// [16..31] rolling 16-word schedule; [32..95] standard round constants.
// Round t overwrites W[t-16] only after all its old operands are read.
// The caller supplies the first sixteen message words in big-endian order.
/// Computes updated state for sha256 SHA-256 workspace.
fn sha256_workspace()->ints
  ensures ints_len(result)==96
  =
  ints(
    1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225,
    0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,
    1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,
    3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,
    3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,
    2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,
    666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,
    2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,
    430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,
    1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298
  );

/// Computes sha256 SHA-256 xor3.
fn sha256_xor3(a:int,b:int,c:int)->int=u32_xor(u32_xor(a,b),c);
/// Computes sha256 SHA-256 small0.
fn sha256_small0(x:int)->int=sha256_xor3(u32_rotr(x,7),u32_rotr(x,18),u32_shr(x,3));
/// Computes sha256 SHA-256 small1.
fn sha256_small1(x:int)->int=sha256_xor3(u32_rotr(x,17),u32_rotr(x,19),u32_shr(x,10));
/// Computes sha256 SHA-256 big0.
fn sha256_big0(x:int)->int=sha256_xor3(u32_rotr(x,2),u32_rotr(x,13),u32_rotr(x,22));
/// Computes sha256 SHA-256 big1.
fn sha256_big1(x:int)->int=sha256_xor3(u32_rotr(x,6),u32_rotr(x,11),u32_rotr(x,25));
/// Computes sha256 SHA-256 choose.
fn sha256_choose(e:int,f:int,g:int)->int=u32_xor(g,u32_and(e,u32_xor(f,g)));
/// Computes sha256 SHA-256 majority.
fn sha256_majority(a:int,b:int,c:int)->int=u32_or(u32_and(a,b),u32_and(c,u32_or(a,b)));
/// Updates state for sha256 SHA-256 begin.
fn sha256_begin(s:ints,i:int)->ints=ints_set(s,8+i,arena_get(s,i));
/// Computes updated state for sha256 SHA-256 round.
fn sha256_round(s:ints,i:int)->ints
  =
    let a=arena_get(s,8) in
    let b=arena_get(s,9) in
    let c=arena_get(s,10) in
    let d=arena_get(s,11) in
    let e=arena_get(s,12) in
    let f=arena_get(s,13) in
    let g=arena_get(s,14) in
    let h=arena_get(s,15) in
    let j=u32_and(i,15) in
    let w=i<16?arena_get(s,16+j):
      u32_add(u32_add(sha256_small1(arena_get(s,16+u32_and(i-2,15))),arena_get(s,16+u32_and(i-7,15))),
        u32_add(sha256_small0(arena_get(s,16+u32_and(i-15,15))),arena_get(s,16+j))) in
    let t1=u32_add(u32_add(u32_add(h,sha256_big1(e)),sha256_choose(e,f,g)),u32_add(arena_get(s,32+i),w)) in
    let t2=u32_add(sha256_big0(a),sha256_majority(a,b,c)) in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,16+j,w),
      8,u32_add(t1,t2)),9,a),10,b),11,c),12,u32_add(d,t1)),13,e),14,f),15,g);
/// Updates state for sha256 SHA-256 accumulate.
fn sha256_accumulate(s:ints,i:int)->ints
  = ints_set(s,i,u32_add(arena_get(s,i),arena_get(s,8+i)));
/// Computes updated state for sha256 SHA-256 compress.
fn sha256_compress(s:ints)->ints
  = iterate(sha256_accumulate,8,iterate(sha256_round,64,iterate(sha256_begin,8,s)));

// HMAC's inner/outer pad block is a word-wise XOR of the normalized
// 64-byte key. The chaining value supplied here is the SHA-256 IV.
/// Updates state for sha256 SHA-256 hmac pad.
fn sha256_hmac_pad(s:ints,i:int,mask:int)->ints
  = ints_set(s,16+i,u32_xor(arena_get(s,16+i),mask));
/// Computes updated state for sha256 SHA-256 hmac seed.
fn sha256_hmac_seed(s:ints,mask:int)->ints
  = sha256_compress(iterate(sha256_hmac_pad,16,s,mask));

// The same compression function consumes a packed stream staged after
// the 96-word workspace. WASM words are little-endian; SHA-256 words are
// big-endian. The physical page capacity is chosen by the host adapter.
/// Computes sha256 SHA-256 bswap.
fn sha256_bswap(w:int)->int
  = u32_or(u32_or(u32_shl(w,24),u32_and(u32_shl(w,8),16711680)),
      u32_or(u32_and(u32_shr(w,8),65280),u32_shr(w,24)));
/// Updates state for sha256 SHA-256 load word.
fn sha256_load_word(s:ints,i:int,base:int)->ints
  = ints_set(s,16+i,sha256_bswap(arena_get(s,96+base+i)));
/// Computes updated state for sha256 SHA-256 batch step.
fn sha256_batch_step(s:ints,i:int)->ints
  = sha256_compress(iterate(sha256_load_word,16,s,16*i));
/// Computes updated state for sha256 SHA-256 batch.
fn sha256_batch(s:ints,n:int)->ints=iterate(sha256_batch_step,n,s);

// Observable chaining projection: the rolling schedule and working words
// are temporary, while chaining words, round constants and staged input
// remain part of the caller-owned region. Full blocks only; framing is a
// separate operation. This gives machine targets one canonical boundary.
/// Updates state for sha256 SHA-256 clear work.
fn sha256_clear_work(s:ints,i:int)->ints=ints_set(s,8+i,0);
/// Computes updated state for sha256 SHA-256 chain.
fn sha256_chain(s:ints)->ints
  = ints_len(s)<96?s:iterate(sha256_clear_work,24,sha256_batch(s,u32_shr(ints_len(s)-96,4)));

// An owned-region SHA chain over any disjoint packed input window.
// The complete-block boundary is shared by digest, HMAC and HKDF.
// Invalid mathematical geometry leaves the region unchanged.
/// Computes updated state for sha256 SHA-256 range step.
fn sha256_range_step(s:ints,i:int,start:int)->ints
  = sha256_compress(iterate(sha256_load_word,16,s,start-96+16*i));
/// Computes updated state for sha256 SHA-256 chain range.
fn sha256_chain_range(s:ints,start:int,blocks:int)->ints
  = start<96 || start>ints_len(s) || blocks<0 || blocks>u32_shr(ints_len(s)-start,4)
    ? s : iterate(sha256_clear_work,24,iterate(sha256_range_step,blocks,s,start));

// Byte-level composition uses the same complete-block primitive. The
// public input is packed little-endian, the SHA working words remain
// big-endian. A single owned region carries all intermediate secrets.
// [96..103] saved IV, [104..119] normalized HMAC key,
// [120..135] pad block, [136..167] final blocks, [168..175] inner digest.
// [188..190] output status/start-byte/length. Output begins at 192,
// followed by packed key, message, eight previous-digest words and info.
/// Computes sha256 SHA-256 protocol header.
fn sha256_protocol_header()->int ensures result==192;
/// Computes sha256 SHA-256 protocol status.
fn sha256_protocol_status()->int ensures result==188;
/// Runs iteration for sha256 SHA-256 protocol start.
fn sha256_protocol_start()->int ensures result==189;
/// Runs iteration for sha256 SHA-256 protocol length.
fn sha256_protocol_length()->int ensures result==190;
/// Computes updated state for sha256 SHA-256 save IV.
fn sha256_save_iv(s:ints)->ints=iterate(arena_copy_at,8,s,0,96);
/// Updates state for sha256 SHA-256 reset IV.
fn sha256_reset_iv(s:ints)->ints=iterate(arena_copy_at,8,s,96,0);
/// Updates state for sha256 SHA-256 digest word.
fn sha256_digest_word(s:ints,i:int,dst:int)->ints
  = ints_set(s,dst+i,sha256_bswap(arena_get(s,i)));
/// Computes sha256 SHA-256 little-endian mask.
fn sha256_le_mask(n:int)->int
  = n<=0?0:n>=4?4294967295:u32_sub(u32_shl(1,8*n),1);
/// Computes updated state for sha256 SHA-256 tail word.
fn sha256_tail_word(s:ints,i:int,src:int,remain:int,total:int)->ints
  =
    let count=remain<56?16:32 in
    let left=remain-4*i in
    let w=i==count-2?sha256_bswap(u32_shr(total,29)):
      i==count-1?sha256_bswap(u32_shl(total,3)):
      left>=4?arena_get(s,src+i):
      left>=0?u32_or(u32_and(arena_get(s,src+i),sha256_le_mask(left)),u32_shl(128,8*left)):0 in
    ints_set(s,136+i,w);
/// Computes updated state for sha256 SHA-256 finalize range.
fn sha256_finish_range(s:ints,src:int,size:int,prefix:int)->ints
  =
    let blocks=u32_shr(size,6) in
    let remain=u32_and(size,63) in
    let count=remain<56?16:32 in
    let chained=sha256_chain_range(s,src,blocks) in
    let padded=iterate(sha256_tail_word,count,chained,src+16*blocks,remain,prefix+size) in
    sha256_chain_range(padded,136,u32_shr(count,4));
/// Computes updated state for sha256 SHA-256 hash range.
fn sha256_hash_range(s:ints,src:int,size:int)->ints
  = sha256_finish_range(sha256_reset_iv(s),src,size,0);
/// Updates state for sha256 SHA-256 key word.
fn sha256_key_word(s:ints,i:int,src:int,size:int)->ints
  = ints_set(s,104+i,u32_and(arena_get(s,src+i),sha256_le_mask(size-4*i)));
/// Computes updated state for sha256 SHA-256 load key.
fn sha256_load_key(s:ints,src:int,size:int)->ints
  = size>64
    ? iterate(sha256_digest_word,8,iterate(arena_zero_at,16,sha256_hash_range(s,src,size),104),104)
    : iterate(sha256_key_word,16,s,src,size);
/// Updates state for sha256 SHA-256 pad word.
fn sha256_pad_word(s:ints,i:int,mask:int)->ints
  = ints_set(s,120+i,u32_xor(arena_get(s,104+i),mask));
/// Computes updated state for sha256 SHA-256 keyed prefix.
fn sha256_keyed_prefix(s:ints,mask:int)->ints
  = sha256_chain_range(iterate(sha256_pad_word,16,sha256_reset_iv(s),mask),120,1);
/// Computes updated state for sha256 SHA-256 hmac range.
fn sha256_hmac_range(s:ints,src:int,size:int)->ints
  =
    let inner=sha256_finish_range(sha256_keyed_prefix(s,909522486),src,size,64) in
    let saved=iterate(sha256_digest_word,8,inner,168) in
    sha256_finish_range(sha256_keyed_prefix(saved,1549556828),168,32,64);
/// Computes updated state for sha256 SHA-256 output word.
fn sha256_output_word(s:ints,i:int,offset:int,length:int)->ints
  =
    let remain=length-4*(offset+i) in
    remain<=0?s:ints_set(s,192+offset+i,u32_and(sha256_bswap(arena_get(s,i)),sha256_le_mask(remain)));
/// Computes updated state for sha256 SHA-256 expand counter.
fn sha256_expand_counter(s:ints,info:int,size:int,counter:int)->ints
  =
    let index=info+u32_shr(size,2) in
    let shift=8*u32_and(size,3) in
    ints_set(s,index,u32_or(u32_and(arena_get(s,index),u32_xor(u32_shl(255,shift),4294967295)),u32_shl(counter,shift)));
/// Computes updated state for sha256 SHA-256 expand step.
fn sha256_expand_step(s:ints,i:int,info:int,size:int,length:int)->ints
  =
    let framed=sha256_expand_counter(s,info,size,i+1) in
    let digest=sha256_hmac_range(framed,i==0?info:info-8,size+1+(i==0?0:32)) in
    let previous=iterate(sha256_digest_word,8,digest,info-8) in
    iterate(sha256_output_word,8,previous,8*i,length);
/// Computes updated state for sha256 SHA-256 hkdf extract.
fn sha256_hkdf_extract(s:ints,key:int,keyBytes:int,data:int,dataBytes:int)->ints
  =
    let extracted=sha256_hmac_range(sha256_load_key(s,key,keyBytes),data,dataBytes) in
    iterate(sha256_digest_word,8,iterate(arena_zero_at,16,extracted,104),104);
/// Computes updated state for sha256 SHA-256 hkdf range.
fn sha256_hkdf_range(normalized:ints,info:int,infoBytes:int,length:int)->ints
  =
    iterate(sha256_expand_step,u32_shr(length,5)+(u32_and(length,31)==0?0:1),normalized,info,infoBytes,length);
/// Computes updated state for sha256 SHA-256 protocol publish.
fn sha256_protocol_publish(s:ints,key:int,length:int)->ints
  =
    let clean=iterate(arena_zero_at,ints_len(s)-key,iterate(arena_zero_at,192,s,0),key) in
    ints_set(ints_set(ints_set(clean,188,1),189,768),190,length);
/// Computes updated state for sha256 SHA-256 protocol.
fn sha256_protocol(s:ints,mode:int,keyBytes:int,dataBytes:int,infoBytes:int,length:int)->ints
  =
    let key=192+arena_packed_words(length) in
    let data=key+arena_packed_words(keyBytes) in
    let info=data+arena_packed_words(dataBytes)+8 in
    let end=info+arena_packed_words(infoBytes+1) in
    mode<0 || mode>2 || keyBytes<0 || dataBytes<0 || infoBytes<0 || length<0 ||
      keyBytes>4294967231 || dataBytes>4294967231 || infoBytes>4294967198 ||
      length>8160 || end>ints_len(s) ||
      (mode<2 && length!=32) || (mode==0 && keyBytes!=0) || (mode<2 && infoBytes!=0)
    ? ints_set(s,188,0) :
    let init=sha256_save_iv(s) in
    let computed=mode==0?iterate(sha256_output_word,8,sha256_hash_range(init,data,dataBytes),0,length):
      mode==1?iterate(sha256_output_word,8,sha256_hmac_range(sha256_load_key(init,key,keyBytes),data,dataBytes),0,length):
      sha256_hkdf_range(sha256_hkdf_extract(init,key,keyBytes,data,dataBytes),info,infoBytes,length) in
    sha256_protocol_publish(computed,key,length);
