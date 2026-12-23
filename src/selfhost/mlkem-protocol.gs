// FIPS 203 deterministic protocol in one owned word arena. The
// existing polynomial and packed sponge definitions are the only
// arithmetic kernels. Host supplies entropy and public initial tables.
// A failed sampling quantum is explicitly replayable, never a partial
// key or biased coefficient. The byte result starts at word 4300.
fn kem_arena_words()->int ensures result==8192;
fn kem_output_base()->int ensures result==4300;
fn kem_input_base()->int ensures result==6000;
fn kem_extra_base()->int ensures result==6800;
fn kem_status_word()->int ensures result==972;
fn kem_start_word()->int ensures result==973;
fn kem_length_word()->int ensures result==974;
fn kem_eta(k:int)->int=k==2?3:2;
fn kem_du(k:int)->int=k==4?11:10;
fn kem_dv(k:int)->int=k==4?5:4;
fn kem_ek_words(k:int)->int=96*k+8;
fn kem_dk_words(k:int)->int=192*k+24;
fn kem_ct_words(k:int)->int=8*(kem_du(k)*k+kem_dv(k));
fn kem_ok(s:ints)->bool=pq_get(s,968)==0;
fn kem_mark(s:ints,code:int)->ints=ints_set(s,968,kem_ok(s)?code:pq_get(s,968));
fn kem_sampling_done(s:ints)->ints=pq_get(s,969)==256?s:kem_mark(s,1);
fn kem_seed(s:ints,src:int,nonce:int)->ints
  = pq_put_byte(iterate(pq_copy,8,s,src,976),976,32,nonce);
fn kem_matrix(s:ints,rho:int,row:int,column:int,budget:int)->ints
  = kem_sampling_done(pq_sample(pq_put_byte(kem_seed(s,rho,column),976,33,row),768,976,34,256,969,0,budget));
fn kem_noise_coefficient(s:ints,i:int,dst:int,eta:int)->ints
  = ints_set(s,dst+i,mlkem_cbd_value(pq_bits(s,3200,2*eta*i,2*eta),eta));
fn kem_noise(s:ints,seed:int,nonce:int,eta:int,dst:int)->ints
  = iterate(kem_noise_coefficient,256,pq_hash(kem_seed(s,seed,nonce),768,976,33,3200,34,31,64*eta),dst,eta);
fn kem_add_at(s:ints,i:int,dst:int,src:int)->ints
  = ints_set(s,dst+i,mlkem_add(pq_get(s,dst+i),pq_get(s,src+i)));
fn kem_sub_at(s:ints,i:int,dst:int,src:int)->ints
  = ints_set(s,dst+i,mlkem_sub(pq_get(s,dst+i),pq_get(s,src+i)));
fn kem_compress_at(s:ints,i:int,base:int,bits:int)->ints
  = ints_set(s,base+i,mlkem_compress_coefficient(pq_get(s,base+i),bits));
fn kem_decompress_at(s:ints,i:int,base:int,bits:int)->ints
  = ints_set(s,base+i,mlkem_decompress_coefficient(pq_get(s,base+i),bits));
fn kem_check_coeff(s:ints,i:int,base:int)->ints
  = pq_get(s,base+i)<3329?s:kem_mark(s,2);
fn kem_decode(s:ints,src:int,dst:int)->ints
  = iterate(kem_check_coeff,256,pq_unpack(s,src,dst,12),dst);
fn kem_encode_compressed(s:ints,base:int,dst:int,bits:int)->ints
  = pq_pack(iterate(kem_compress_at,256,s,base,bits),base,dst,bits);
fn kem_decode_compressed(s:ints,src:int,dst:int,bits:int)->ints
  = iterate(kem_decompress_at,256,pq_unpack(s,src,dst,bits),dst,bits);

// Generate a whole transform-domain vector from a single PRF seed.
fn kem_vector_noise(s:ints,i:int,seed:int,eta:int)->ints
  = mlkem_forward_at(kem_noise(s,seed,i,eta,1056+256*i),1056+256*i);
fn kem_matrix_column(s:ints,j:int,rho:int,row:int,transpose:bool,budget:int)->ints
  = kem_ok(s)?
      mlkem_accumulate(kem_matrix(s,rho,transpose?j:row,transpose?row:j,budget),256,1056+256*j,0):s;
fn kem_matrix_row(s:ints,rho:int,row:int,k:int,transpose:bool,budget:int)->ints
  = iterate(kem_matrix_column,k,iterate(pq_zero,256,s,0),rho,row,transpose,budget);

// K-PKE key generation. Secret polynomials and each output row are
// encoded directly into their final FIPS 203 wire coordinates.
fn kem_pack_secret(s:ints,i:int,sk:int)->ints=pq_pack(s,1056+256*i,sk+96*i,12);
fn kem_key_row(s:ints,i:int,k:int,budget:int)->ints
  =
    let product=kem_matrix_row(s,1000,i,k,false,budget) in
    let error=mlkem_forward_at(kem_noise(product,1008,k+i,kem_eta(k),256),256) in
    pq_pack(iterate(kem_add_at,256,error,0,256),0,4301+96*i,12);
fn kem_key_append(s:ints,k:int)->ints
  =
    let ek=kem_ek_words(k) in
    let sk=4301+ek in
    let pk=iterate(pq_copy,8,s,1000,4301+96*k) in
    let combined=iterate(pq_copy,ek,pk,4301,sk+96*k) in
    iterate(pq_copy,8,pq_hash(combined,768,4301,4*ek,sk+96*k+ek,34,6,32),6008,sk+96*k+ek+8);
fn kem_keygen(s:ints,k:int,budget:int)->ints
  =
    let expanded=pq_hash(kem_seed(s,6000,k),768,976,33,1000,18,6,64) in
    let secret=iterate(kem_vector_noise,k,expanded,1008,kem_eta(k)) in
    let packed=iterate(kem_pack_secret,k,secret,4301+kem_ek_words(k)) in
    kem_key_append(iterate(kem_key_row,k,packed,k,budget),k);

// K-PKE encryption. The same row law is used with swapped coordinates.
// Only the accumulator, one matrix polynomial and one vector reside.
fn kem_encrypt_row(s:ints,i:int,k:int,pk:int,dst:int,budget:int)->ints
  =
    let product=mlkem_inverse(kem_matrix_row(s,pk+96*k,i,k,true,budget)) in
    let noise=kem_noise(product,1008,k+i,2,256) in
    kem_encode_compressed(iterate(kem_add_at,256,noise,0,256),0,dst+8*kem_du(k)*i,kem_du(k));
fn kem_public_column(s:ints,j:int,pk:int)->ints
  = mlkem_accumulate(kem_decode(s,pk+96*j,256),256,1056+256*j,0);
fn kem_encrypt_v(s:ints,k:int,pk:int,dst:int)->ints
  =
    let product=mlkem_inverse(iterate(kem_public_column,k,iterate(pq_zero,256,s,0),pk)) in
    let noise=iterate(kem_add_at,256,kem_noise(product,1008,2*k,2,256),0,256) in
    let message=kem_decode_compressed(noise,1032,256,1) in
    kem_encode_compressed(iterate(kem_add_at,256,message,0,256),0,dst+8*kem_du(k)*k,kem_dv(k));
fn kem_encrypt(s:ints,k:int,pk:int,dst:int,budget:int)->ints
  =
    let vector=iterate(kem_vector_noise,k,s,1008,kem_eta(k)) in
    kem_encrypt_v(iterate(kem_encrypt_row,k,vector,k,pk,dst,budget),k,pk,dst);

// K-PKE decryption. Every encoded secret coefficient is checked;
// ciphertext uses the full standard compressed bit domain.
fn kem_decrypt_column(s:ints,j:int,k:int)->ints
  =
    let secret=kem_decode(s,6000+96*j,1056+256*j) in
    let u=mlkem_forward_at(kem_decode_compressed(secret,6800+8*kem_du(k)*j,256,kem_du(k)),256) in
    mlkem_accumulate(u,1056+256*j,256,0);
fn kem_decrypt(s:ints,k:int)->ints
  =
    let product=mlkem_inverse(iterate(kem_decrypt_column,k,iterate(pq_zero,256,s,0),k)) in
    let v=kem_decode_compressed(product,6800+8*kem_du(k)*k,256,kem_dv(k)) in
    kem_encode_compressed(iterate(kem_sub_at,256,v,256,0),256,1032,1);

// The equality reduction scans every word. Decapsulation selects the
// standard implicit-rejection value without an externally visible flag.
fn kem_diff_word(s:ints,i:int,first:int,second:int)->ints
  = ints_set(s,970,u32_or(pq_get(s,970),u32_xor(pq_get(s,first+i),pq_get(s,second+i))));
fn kem_diff(s:ints,first:int,second:int,words:int)->ints
  = iterate(kem_diff_word,words,ints_set(s,970,0),first,second);
fn kem_check_hash(s:ints)->ints=pq_get(s,970)==0?s:kem_mark(s,2);
fn kem_g(s:ints,h:int)->ints
  =
    let m=iterate(pq_copy,8,s,1032,976) in
    let framed=iterate(pq_copy,8,m,h,984) in
    pq_hash(framed,768,976,64,1000,18,6,64);
fn kem_encap(s:ints,k:int,budget:int)->ints
  =
    let h=pq_hash(iterate(pq_copy,8,s,6800,1032),768,6000,4*kem_ek_words(k),1016,34,6,32) in
    let encrypted=kem_encrypt(kem_g(h,1016),k,6000,4301,budget) in
    iterate(pq_copy,8,encrypted,1000,4301+kem_ct_words(k));
fn kem_fallback(s:ints,k:int,z:int)->ints
  =
    let framed=iterate(pq_copy,kem_ct_words(k),iterate(pq_copy,8,s,z,5500),6800,5508) in
    pq_hash(framed,768,5500,4*(8+kem_ct_words(k)),1024,34,31,32);
fn kem_select_word(s:ints,i:int)->ints
  =
    let d=pq_get(s,970) in
    let mask=u32_sub(0,1-u32_shr(u32_or(d,u32_sub(0,d)),31)) in
    ints_set(s,4301+i,u32_or(u32_and(pq_get(s,1000+i),mask),u32_and(pq_get(s,1024+i),u32_xor(mask,4294967295))));
fn kem_decap(s:ints,k:int,budget:int)->ints
  =
    let pk=6000+96*k in
    let h=pk+kem_ek_words(k) in
    let checked=kem_check_hash(kem_diff(pq_hash(s,768,pk,4*kem_ek_words(k),1016,34,6,32),h,1016,8)) in
    let fallback=kem_fallback(kem_g(kem_decrypt(checked,k),h),k,h+8) in
    let encrypted=kem_encrypt(fallback,k,pk,4301,budget) in
    iterate(kem_select_word,8,kem_diff(encrypted,4301,6800,kem_ct_words(k)));

// The complete result span is the code word and the final wire values.
// No intermediate secret is published. The resident entry also clears
// its arena after every frame, including failed execution.
fn kem_publish_code(s:ints,code:int,words:int)->ints
  =
    let count=code==0?words:1 in
    let cleared=iterate(pq_zero,ints_len(s)-4300-count,iterate(pq_zero,4300,s,0),4300+count) in
    ints_set(ints_set(ints_set(ints_set(cleared,4300,code),972,1),973,17200),974,4*count);
fn kem_publish(s:ints,words:int)->ints=kem_publish_code(s,pq_get(s,968),words);
fn kem_protocol(s:ints,mode:int,k:int,budget:int)->ints
  =
    ints_len(s)<8192 || mode<0 || mode>2 || k<2 || k>4 || budget<1?ints_set(s,972,0):
    kem_publish(mode==0?kem_keygen(ints_set(s,968,0),k,budget):
      mode==1?kem_encap(ints_set(s,968,0),k,budget):kem_decap(ints_set(s,968,0),k,budget),
      mode==0?1+kem_ek_words(k)+kem_dk_words(k):mode==1?1+kem_ct_words(k)+8:9);

fn kem_workspace()->ints=ints_concat(mlkem_workspace(),keccak_workspace());
