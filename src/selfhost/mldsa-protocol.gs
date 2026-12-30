// FIPS 204 pure ML-DSA over the shared packed sponge and ring laws.
// Matrix expansion is retained for the entire signing computation;
// only the final wire result crosses the record boundary.
/// Computes dsa min word count.
fn dsa_min_words()->int ensures result==32432;
/// Computes dsa input base offset.
fn dsa_input_base()->int ensures result==30000;
/// Computes dsa signature base offset.
fn dsa_signature_base()->int ensures result==31232;
/// Computes dsa random base offset.
fn dsa_random_base()->int ensures result==32400;
/// Computes dsa message base offset.
fn dsa_message_base()->int ensures result==32432;
/// Computes dsa output base offset.
fn dsa_output_base()->int ensures result==28000;
/// Computes dsa status word.
fn dsa_status_word()->int ensures result==972;
/// Computes dsa start word.
fn dsa_start_word()->int ensures result==973;
/// Computes dsa length word.
fn dsa_length_word()->int ensures result==974;
/// Computes dsa k.
fn dsa_k(set:int)->int=set==44?4:set==65?6:8;
/// Computes dsa l.
fn dsa_l(set:int)->int=set==44?4:set==65?5:7;
/// Computes dsa eta.
fn dsa_eta(set:int)->int=set==65?4:2;
/// Computes dsa tau.
fn dsa_tau(set:int)->int=set==44?39:set==65?49:60;
/// Computes dsa beta.
fn dsa_beta(set:int)->int=dsa_eta(set)*dsa_tau(set);
/// Computes dsa gamma1.
fn dsa_gamma1(set:int)->int=set==44?131072:524288;
/// Computes dsa gamma2.
fn dsa_gamma2(set:int)->int=set==44?95232:261888;
/// Computes dsa omega.
fn dsa_omega(set:int)->int=set==44?80:set==65?55:75;
/// Computes dsa challenge bytes.
fn dsa_challenge_bytes(set:int)->int=set==44?32:set==65?48:64;
/// Computes dsa eta bits.
fn dsa_eta_bits(set:int)->int=set==65?4:3;
/// Computes dsa z bits.
fn dsa_z_bits(set:int)->int=set==44?18:20;
/// Computes dsa w bits.
fn dsa_w_bits(set:int)->int=set==44?6:4;
/// Computes dsa pk word count.
fn dsa_pk_words(set:int)->int=8+80*dsa_k(set);
/// Computes dsa sk word count.
fn dsa_sk_words(set:int)->int=32+8*dsa_eta_bits(set)*(dsa_l(set)+dsa_k(set))+104*dsa_k(set);
/// Computes dsa signature bytes.
fn dsa_sig_bytes(set:int)->int=dsa_challenge_bytes(set)+32*dsa_z_bits(set)*dsa_l(set)+dsa_omega(set)+dsa_k(set);
/// Computes dsa sk.
fn dsa_sk()->int=30000;
/// Runs iteration for dsa hint base offset.
fn dsa_hint_base(set:int)->int=28001+u32_shr(dsa_challenge_bytes(set),2)+8*dsa_z_bits(set)*dsa_l(set);
/// Computes updated state for dsa seed.
fn dsa_seed(s:ints,src:int,words:int,nonce:int)->ints
  = pq_put_byte(pq_put_byte(iterate(arena_copy_at,words,s,src,976),976,4*words,u32_and(nonce,255)),976,4*words+1,u32_shr(nonce,8));
/// Computes updated state for dsa matrix column.
fn dsa_matrix_column(s:ints,j:int,rho:int,rl:int,budget:int)->ints
  = let row=u32_shr(rl,8) in let l=u32_and(rl,255) in
    pq_ok(s)?pq_sample_done(pq_sample(dsa_seed(s,rho,8,j+256*row),768,976,34,13568+256*(row*l+j),969+(1)*65536+(budget)*262144)):s;
/// Computes updated state for dsa matrix row.
fn dsa_matrix_row(s:ints,i:int,rho:int,l:int,budget:int)->ints
  = iterate(dsa_matrix_column,l,s,rho,i*256+l,budget);
/// Computes updated state for dsa matrix.
fn dsa_matrix(s:ints,rho:int,set:int,budget:int)->ints
  = iterate(dsa_matrix_row,dsa_k(set),s,rho,dsa_l(set),budget);
/// Computes updated state for dsa small.
fn dsa_small(s:ints,seed:int,nonce:int,eta:int,dst:int,budget:int)->ints
  = pq_sample_done(pq_sample(dsa_seed(s,seed,16,nonce),768,976,66,dst,969+(eta==2?2:3)*65536+(budget)*262144));
/// Computes updated state for dsa row column.
fn dsa_row_column(s:ints,j:int,row:int,l:int,vector:int)->ints
  = mldsa_accumulate(s,13568+256*(row*l+j),vector+256*j,0);
/// Computes updated state for dsa row product.
fn dsa_row_product(s:ints,row:int,l:int,vector:int)->ints
  = iterate(dsa_row_column,l,iterate(arena_zero_at,256,s,0),row,l,vector);
/// Updates state for dsa add at.
fn dsa_add_at(s:ints,i:int,dst:int,src:int)->ints
  = ints_set(s,dst+i,mldsa_add(arena_get(s,dst+i),arena_get(s,src+i)));
/// Updates state for dsa subtract at.
fn dsa_sub_at(s:ints,i:int,dst:int,src:int)->ints
  = ints_set(s,dst+i,mldsa_sub(arena_get(s,dst+i),arena_get(s,src+i)));
/// Updates state for dsa multiply at.
fn dsa_mul_at(s:ints,i:int,left:int,right:int,dst:int)->ints
  = ints_set(s,dst+i,mldsa_mul(arena_get(s,left+i),arena_get(s,right+i)));
/// Computes updated state for dsa product.
fn dsa_product(s:ints,left:int,right:int,dst:int)->ints
  = iterate(dsa_mul_at,256,s,left,right,dst);
/// Updates state for dsa signed encode.
fn dsa_signed_encode(s:ints,i:int,src:int,bound:int)->ints
  = ints_set(s,256+i,bound-mldsa_center(arena_get(s,src+i)));
/// Computes updated state for dsa signed pack.
fn dsa_signed_pack(s:ints,src:int,dst:int,bound:int,bits:int)->ints
  = pq_pack(iterate(dsa_signed_encode,256,s,src,bound),256,dst,bits);
/// Computes updated state for dsa signed decode.
fn dsa_signed_decode(s:ints,i:int,dst:int,bound:int,maximum:int)->ints
  =
    let v=arena_get(s,dst+i) in
    let n=bound-v in
    ints_set(v<=maximum?s:pq_mark(s,2),dst+i,n<0?n+8380417:n);
/// Updates state for dsa signed unpack.
fn dsa_signed_unpack(s:ints,src:int,dst:int,bound:int,bits:int,maximum:int)->ints
  = iterate(dsa_signed_decode,256,pq_unpack(s,src,dst,bits),dst,bound,maximum);
/// Updates state for dsa power high copy.
fn dsa_power_high_copy(s:ints,i:int)->ints=ints_set(s,256+i,mldsa_power_high(arena_get(s,i)));
/// Updates state for dsa power lower copy.
fn dsa_power_low_copy(s:ints,i:int)->ints=ints_set(s,256+i,mldsa_power_low(arena_get(s,i)));
/// Updates state for dsa high copy.
fn dsa_high_copy(s:ints,i:int,gamma:int)->ints=ints_set(s,256+i,mldsa_high(arena_get(s,i),gamma));

// Key generation directly writes the final public and private encodings.
/// Computes updated state for dsa key slot 1.
fn dsa_key_s1(s:ints,i:int,set:int,budget:int)->ints
  =
    let dst=2048+256*i in
    let sk=28001+dsa_pk_words(set) in
    let sampled=dsa_small(s,1008,i,dsa_eta(set),dst,budget) in
    mldsa_forward_at(dsa_signed_pack(sampled,dst,sk+32+8*dsa_eta_bits(set)*i,dsa_eta(set),dsa_eta_bits(set)),dst);
/// Computes updated state for dsa key set 2 slots.
fn dsa_key_s2(s:ints,i:int,set:int,budget:int)->ints
  =
    let dst=3840+256*i in
    let sk=28001+dsa_pk_words(set) in
    dsa_signed_pack(dsa_small(s,1008,dsa_l(set)+i,dsa_eta(set),dst,budget),
      dst,sk+32+8*dsa_eta_bits(set)*(dsa_l(set)+i),dsa_eta(set),dsa_eta_bits(set));
/// Computes updated state for dsa key row.
fn dsa_key_row(s:ints,i:int,set:int)->ints
  =
    let sk=28001+dsa_pk_words(set) in
    let t=iterate(dsa_add_at,256,mldsa_inverse(dsa_row_product(s,i,dsa_l(set),2048)),0,3840+256*i) in
    let high=pq_pack(iterate(dsa_power_high_copy,256,t),256,28009+80*i,10) in
    dsa_signed_pack(iterate(dsa_power_low_copy,256,high),256,
      sk+32+8*dsa_eta_bits(set)*(dsa_l(set)+dsa_k(set))+104*i,4096,13);
/// Computes updated state for dsa key finalize.
fn dsa_key_finish(s:ints,set:int)->ints
  =
    let sk=28001+dsa_pk_words(set) in
    let pk=iterate(arena_copy_at,8,s,1000,28001) in
    let secret=iterate(arena_copy_at,8,iterate(arena_copy_at,8,pk,1000,sk),1024,sk+8) in
    pq_hash(secret,768,28001,4*dsa_pk_words(set),sk+16,34+(31)*256+(64)*65536);
/// Computes updated state for dsa key generation.
fn dsa_keygen(s:ints,set:int,budget:int)->ints
  =
    let expanded=pq_hash(dsa_seed(s,30000,8,dsa_k(set)+256*dsa_l(set)),768,976,34,1000,34+(31)*256+(128)*65536) in
    let matrix=dsa_matrix(expanded,1000,set,budget) in
    let first=iterate(dsa_key_s1,dsa_l(set),matrix,set,budget) in
    let second=iterate(dsa_key_s2,dsa_k(set),first,set,budget) in
    dsa_key_finish(iterate(dsa_key_row,dsa_k(set),second,set),set);

// Common message binding and secret-vector decoding.
/// Computes updated state for dsa message.
fn dsa_message(s:ints,tr:int,size:int)->ints
  = pq_hash(iterate(arena_copy_at,16,s,tr,32416),768,32416,size+64,1032,34+(31)*256+(64)*65536);
/// Computes updated state for dsa secret slot 1.
fn dsa_secret_s1(s:ints,i:int,set:int)->ints
  =
    let dst=2048+256*i in
    mldsa_forward_at(dsa_signed_unpack(s,30032+8*dsa_eta_bits(set)*i,dst,dsa_eta(set),dsa_eta_bits(set),2*dsa_eta(set)),dst);
/// Computes updated state for dsa secret set 2 slots.
fn dsa_secret_s2(s:ints,i:int,set:int)->ints
  =
    let dst=3840+256*i in
    mldsa_forward_at(dsa_signed_unpack(s,30032+8*dsa_eta_bits(set)*(dsa_l(set)+i),dst,dsa_eta(set),dsa_eta_bits(set),2*dsa_eta(set)),dst);
/// Computes updated state for dsa secret t0.
fn dsa_secret_t0(s:ints,i:int,set:int)->ints
  =
    let dst=5888+256*i in
    mldsa_forward_at(dsa_signed_unpack(s,30032+8*dsa_eta_bits(set)*(dsa_l(set)+dsa_k(set))+104*i,dst,4096,13,8191),dst);
/// Computes updated state for dsa secret.
fn dsa_secret(s:ints,set:int)->ints
  = iterate(dsa_secret_t0,dsa_k(set),iterate(dsa_secret_s2,dsa_k(set),iterate(dsa_secret_s1,dsa_l(set),s,set),set),set);
/// Computes updated state for dsa mask seed.
fn dsa_mask_seed(s:ints)->ints
  =
    let key=iterate(arena_copy_at,8,s,30008,1152) in
    let rnd=iterate(arena_copy_at,8,key,32400,1160) in
    pq_hash(iterate(arena_copy_at,16,rnd,1032,1168),768,1152,128,1048,34+(31)*256+(64)*65536);

// SampleInBall follows the SHAKE stream, using the first eight bytes
// as signs and the subsequent bytes as rejection candidates.
/// Computes updated state for dsa ball byte.
fn dsa_ball_byte(s:ints,i:int,tau:int,skip:int)->ints
  =
    let at=arena_get(s,969) in
    let index=256-tau+at in
    let j=pq_byte(s,768,i) in
    let old=arena_get(s,1792+j) in
    let sign=pq_bits(s,1096,at,1) in
    i>=skip && at<tau && j<=index?
      ints_set(ints_set(ints_set(s,1792+index,old),1792+j,sign==0?1:8380416),969,at+1):s;
/// Computes updated state for dsa ball block.
fn dsa_ball_block(s:ints,i:int,tau:int)->ints
  = arena_get(s,969)>=tau?s:iterate(dsa_ball_byte,136,i==0?s:keccak_permute_at(s,768),tau,i==0?8:0);
/// Computes updated state for dsa ball finalize.
fn dsa_ball_finish(s:ints,tau:int)->ints
  = arena_get(s,969)==tau?mldsa_forward_at(s,1792):pq_mark(s,1);
/// Updates state for dsa ball.
fn dsa_ball(s:ints,src:int,set:int,budget:int)->ints
  =
    let zero=ints_set(iterate(arena_zero_at,256,s,1792),969,0) in
    let hashed=pq_sponge(zero,768,src,dsa_challenge_bytes(set),34,31) in
    dsa_ball_finish(iterate(dsa_ball_block,budget,iterate(arena_copy_at,2,hashed,768,1096),dsa_tau(set)),dsa_tau(set));

// Shared norm scans and the rejection-attempt state.
/// Updates state for dsa norm step.
fn dsa_norm_step(s:ints,i:int,base:int,bound:int)->ints
  = ints_set(s,1098,u32_or(arena_get(s,1098),mldsa_abs(arena_get(s,base+i))>=bound?1:0));
/// Updates state for dsa norm lower.
fn dsa_norm_low(s:ints,i:int,base:int,gamma:int,bound:int)->ints
  = ints_set(s,1098,u32_or(arena_get(s,1098),mldsa_abs(mldsa_low(arena_get(s,base+i),gamma))>=bound?1:0));
/// Computes updated state for dsa mask vector.
fn dsa_mask_vector(s:ints,i:int,set:int,nonce:int)->ints
  =
    let dst=7936+256*i in
    let hat=9728+256*i in
    let raw=pq_hash(dsa_seed(s,1048,16,nonce+i),768,976,66,1600,34+(31)*256+(32*dsa_z_bits(set))*65536) in
    let decoded=dsa_signed_unpack(raw,1600,dst,dsa_gamma1(set),dsa_z_bits(set),2*dsa_gamma1(set)-1) in
    mldsa_forward_at(iterate(arena_copy_at,256,decoded,dst,hat),hat);
/// Computes updated state for dsa w row.
fn dsa_w_row(s:ints,i:int,set:int)->ints
  =
    let product=mldsa_inverse(dsa_row_product(s,i,dsa_l(set),9728)) in
    let saved=iterate(arena_copy_at,256,product,0,11520+256*i) in
    pq_pack(iterate(dsa_high_copy,256,saved,dsa_gamma2(set)),256,1168+8*dsa_w_bits(set)*i,dsa_w_bits(set));
/// Computes updated state for dsa challenge hash.
fn dsa_challenge_hash(s:ints,set:int,dst:int)->ints
  = pq_hash(iterate(arena_copy_at,16,s,1032,1152),768,1152,64+32*dsa_w_bits(set)*dsa_k(set),dst,34+(31)*256+(dsa_challenge_bytes(set))*65536);
/// Computes updated state for dsa z row.
fn dsa_z_row(s:ints,i:int,set:int)->ints
  =
    let dst=7936+256*i in
    let product=mldsa_inverse(dsa_product(s,1792,2048+256*i,0)) in
    iterate(dsa_norm_step,256,iterate(dsa_add_at,256,product,dst,0),dst,dsa_gamma1(set)-dsa_beta(set));
/// Computes updated state for dsa r row.
fn dsa_r_row(s:ints,i:int,set:int)->ints
  =
    let dst=11520+256*i in
    let product=mldsa_inverse(dsa_product(s,1792,3840+256*i,0)) in
    iterate(dsa_norm_low,256,iterate(dsa_sub_at,256,product,dst,0),dst,dsa_gamma2(set),dsa_gamma2(set)-dsa_beta(set));
/// Computes updated state for dsa hint emit.
fn dsa_hint_emit(s:ints,i:int,row:int,set:int)->ints
  =
    let r=arena_get(s,11520+256*row+i) in
    let ct=arena_get(s,i) in
    let gamma=dsa_gamma2(set) in
    let at=arena_get(s,1099) in
    let hint=mldsa_high(mldsa_add(r,ct),gamma)!=mldsa_high(r,gamma) in
    !hint?s:at>=dsa_omega(set)?ints_set(s,1098,1):
      ints_set(pq_put_byte(s,dsa_hint_base(set),at,i),1099,at+1);
/// Computes updated state for dsa hint count.
fn dsa_hint_count(s:ints,row:int,set:int)->ints
  = pq_put_byte(s,dsa_hint_base(set),dsa_omega(set)+row,arena_get(s,1099));
/// Computes updated state for dsa hint row.
fn dsa_hint_row(s:ints,i:int,set:int)->ints
  =
    let product=mldsa_inverse(dsa_product(s,1792,5888+256*i,0)) in
    let checked=iterate(dsa_norm_step,256,product,0,dsa_gamma2(set)) in
    dsa_hint_count(iterate(dsa_hint_emit,256,checked,i,set),i,set);
/// Computes updated state for dsa pack z.
fn dsa_pack_z(s:ints,i:int,set:int)->ints
  = dsa_signed_pack(s,7936+256*i,28001+u32_shr(dsa_challenge_bytes(set),2)+8*dsa_z_bits(set)*i,dsa_gamma1(set),dsa_z_bits(set));
/// Updates state for dsa accept attempt.
fn dsa_accept_attempt(s:ints,set:int)->ints
  = pq_ok(s) && arena_get(s,1098)==0?
      ints_set(iterate(arena_copy_at,u32_shr(dsa_challenge_bytes(set),2),iterate(dsa_pack_z,dsa_l(set),s,set),1064,28001),971,1):s;
/// Updates state for dsa attempt hints.
fn dsa_attempt_hints(s:ints,set:int)->ints
  = arena_get(s,1098)!=0?s:
      dsa_accept_attempt(iterate(dsa_hint_row,dsa_k(set),ints_set(iterate(arena_zero_at,arena_packed_words(dsa_omega(set)+dsa_k(set)),s,dsa_hint_base(set)),1099,0),set),set);
/// Updates state for dsa attempt.
fn dsa_attempt(s:ints,i:int,set:int,budget:int)->ints
  = !pq_ok(s) || arena_get(s,971)==1?s:
    let masked=iterate(dsa_mask_vector,dsa_l(set),ints_set(s,1098,0),set,i*dsa_l(set)) in
    let w=iterate(dsa_w_row,dsa_k(set),masked,set) in
    let ball=dsa_ball(dsa_challenge_hash(w,set,1064),1064,set,budget) in
    let z=iterate(dsa_z_row,dsa_l(set),ball,set) in
    dsa_attempt_hints(iterate(dsa_r_row,dsa_k(set),z,set),set);
/// Computes dsa attempt count.
fn dsa_attempt_count(set:int)->int=set==44?16384:set==65?13107:9362;
/// Computes updated state for dsa sign finalize.
fn dsa_sign_finish(s:ints)->ints
  = arena_get(s,971)==1?s:pq_mark(s,3);
/// Computes updated state for dsa sign.
fn dsa_sign(s:ints,set:int,budget:int,size:int)->ints
  =
    let secret=dsa_secret(s,set) in
    let matrix=dsa_matrix(secret,30000,set,budget) in
    let seed=dsa_mask_seed(dsa_message(matrix,30016,size)) in
    dsa_sign_finish(iterate(dsa_attempt,dsa_attempt_count(set),ints_set(seed,971,0),set,budget));


// Verify the canonical sparse hint encoding before using it. The
// running coordinate is stored as previous+1, with zero as the
// empty-row sentinel. No out-of-range hint becomes a memory address.
/// Computes dsa signature hint base offset.
fn dsa_sig_hint_base(set:int)->int=31232+u32_shr(dsa_challenge_bytes(set),2)+8*dsa_z_bits(set)*dsa_l(set);
/// Computes updated state for dsa hint decode index.
fn dsa_hint_decode_index(s:ints,i:int,row:int,set:int,start:int)->ints
  =
    let j=pq_byte(s,dsa_sig_hint_base(set),start+i) in
    let previous=arena_get(s,1100) in
    j+1<=previous?pq_mark(s,2):
      ints_set(ints_set(s,3840+256*row+j,1),1100,j+1);
/// Computes updated state for dsa hint decode row.
fn dsa_hint_decode_row(s:ints,row:int,set:int)->ints
  =
    let start=arena_get(s,1101) in
    let end=pq_byte(s,dsa_sig_hint_base(set),dsa_omega(set)+row) in
    end<start || end>dsa_omega(set)?pq_mark(s,2):
      ints_set(iterate(dsa_hint_decode_index,end-start,ints_set(s,1100,0),row,set,start),1101,end);
/// Computes updated state for dsa hint decode tail.
fn dsa_hint_decode_tail(s:ints,i:int,set:int,start:int)->ints
  = pq_byte(s,dsa_sig_hint_base(set),start+i)==0?s:pq_mark(s,2);
/// Computes updated state for dsa hint decode finalize.
fn dsa_hint_decode_finish(s:ints,set:int)->ints
  =
    let start=arena_get(s,1101) in
    iterate(dsa_hint_decode_tail,dsa_omega(set)-start,s,set,start);
/// Updates state for dsa hint decode.
fn dsa_hint_decode(s:ints,set:int)->ints
  = dsa_hint_decode_finish(iterate(dsa_hint_decode_row,dsa_k(set),ints_set(iterate(arena_zero_at,256*dsa_k(set),s,3840),1101,0),set),set);
/// Computes updated state for dsa verify z row.
fn dsa_verify_z_row(s:ints,i:int,set:int)->ints
  =
    let dst=9728+256*i in
    let src=31232+u32_shr(dsa_challenge_bytes(set),2)+8*dsa_z_bits(set)*i in
    let decoded=dsa_signed_unpack(s,src,dst,dsa_gamma1(set),dsa_z_bits(set),2*dsa_gamma1(set)-1) in
    mldsa_forward_at(iterate(dsa_norm_step,256,decoded,dst,dsa_gamma1(set)-dsa_beta(set)),dst);
/// Updates state for dsa verify z finalize.
fn dsa_verify_z_finish(s:ints)->ints
  = arena_get(s,1098)==0?s:pq_mark(s,2);
/// Updates state for dsa scale t1.
fn dsa_scale_t1(s:ints,i:int)->ints=ints_set(s,256+i,8192*arena_get(s,256+i));
/// Updates state for dsa verify hint.
fn dsa_verify_hint(s:ints,i:int,row:int,gamma:int)->ints
  = ints_set(s,256+i,mldsa_use_hint(arena_get(s,i),arena_get(s,3840+256*row+i),gamma));
/// Computes updated state for dsa verify row.
fn dsa_verify_row(s:ints,i:int,set:int)->ints
  =
    let az=dsa_row_product(s,i,dsa_l(set),9728) in
    let t=mldsa_forward_at(iterate(dsa_scale_t1,256,pq_unpack(az,30008+80*i,256,10)),256) in
    let ct=dsa_product(t,1792,256,256) in
    let w=mldsa_inverse(iterate(dsa_sub_at,256,ct,0,256)) in
    pq_pack(iterate(dsa_verify_hint,256,w,i,dsa_gamma2(set)),256,1168+8*dsa_w_bits(set)*i,dsa_w_bits(set));
/// Updates state for dsa verify result.
fn dsa_verify_result(s:ints)->ints
  = ints_set(s,28001,pq_ok(s) && arena_get(s,970)==0?1:0);
/// Updates state for dsa verify finalize.
fn dsa_verify_finish(s:ints,set:int)->ints
  = dsa_verify_result(iterate(pq_diff_word,u32_shr(dsa_challenge_bytes(set),2),ints_set(dsa_challenge_hash(s,set,1080),970,0),31232,1080));
/// Updates state for dsa verify.
fn dsa_verify(s:ints,set:int,budget:int,size:int)->ints
  =
    let z=dsa_verify_z_finish(iterate(dsa_verify_z_row,dsa_l(set),ints_set(s,1098,0),set)) in
    let hints=dsa_hint_decode(z,set) in
    let matrix=dsa_matrix(hints,30000,set,budget) in
    let mu=dsa_message(pq_hash(matrix,768,30000,4*dsa_pk_words(set),1080,34+(31)*256+(64)*65536),1080,size) in
    let ball=dsa_ball(mu,31232,set,budget) in
    dsa_verify_finish(iterate(dsa_verify_row,dsa_k(set),ball,set),set);

// Only the final canonical byte encoding (or one result word) is
// exposed. All private state and input are cleared in the same region.
/// Computes updated state for dsa publish code.
fn dsa_publish_code(s:ints,code:int,length:int)->ints
  =
    let bytes=code==0?length:4 in
    let count=arena_packed_words(bytes) in
    let cleared=iterate(arena_zero_at,ints_len(s)-28000-count,iterate(arena_zero_at,28000,s,0),28000+count) in
    ints_set(ints_set(ints_set(ints_set(cleared,28000,code),972,1),973,112000),974,bytes);
/// Computes updated state for dsa publish.
fn dsa_publish(s:ints,length:int)->ints=dsa_publish_code(s,arena_get(s,968),length);
/// Computes updated state for dsa protocol.
fn dsa_protocol(s:ints,mode:int,set:int,budget:int,messageBytes:int)->ints
  =
    ints_len(s)<32432 || mode<0 || mode>2 || (set!=44 && set!=65 && set!=87) || budget<1 ||
      messageBytes<0 || messageBytes>4294967231 || 32432+arena_packed_words(messageBytes)>ints_len(s) ||
      (mode==0 && messageBytes!=0) ||
      (mode!=0 && (messageBytes<2 || pq_byte(s,32432,0)!=0 || pq_byte(s,32432,1)>messageBytes-2))?
      ints_set(s,972,0):
    dsa_publish(mode==0?dsa_keygen(ints_set(s,968,0),set,budget):
      mode==1?dsa_sign(ints_set(s,968,0),set,budget,messageBytes):dsa_verify(ints_set(s,968,0),set,budget,messageBytes),
      mode==0?4*(1+dsa_pk_words(set)+dsa_sk_words(set)):mode==1?4+dsa_sig_bytes(set):8);

/// Computes updated state for dsa workspace.
fn dsa_workspace()->ints=ints_concat(mldsa_workspace(),keccak_workspace());
