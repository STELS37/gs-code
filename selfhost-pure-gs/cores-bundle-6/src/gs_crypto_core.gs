fn cr_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn cr_rem_s(n:int,m:int) -> int = n>=m?n-m:n;
fn cr_div_s(n:int,m:int,q:int) -> int = n>=m?q:0;

fn cr_div16_floor(n:int) -> int =
  n<=0?0:
  let r0=cr_rem_s(n,16384) in let q0=cr_div_s(n,16384,1024) in
  let r1=cr_rem_s(r0,8192) in let q1=q0+cr_div_s(r0,8192,512) in
  let r2=cr_rem_s(r1,4096) in let q2=q1+cr_div_s(r1,4096,256) in
  let r3=cr_rem_s(r2,2048) in let q3=q2+cr_div_s(r2,2048,128) in
  let r4=cr_rem_s(r3,1024) in let q4=q3+cr_div_s(r3,1024,64) in
  let r5=cr_rem_s(r4,512) in let q5=q4+cr_div_s(r4,512,32) in
  let r6=cr_rem_s(r5,256) in let q6=q5+cr_div_s(r5,256,16) in
  let r7=cr_rem_s(r6,128) in let q7=q6+cr_div_s(r6,128,8) in
  let r8=cr_rem_s(r7,64) in let q8=q7+cr_div_s(r7,64,4) in
  let r9=cr_rem_s(r8,32) in let q9=q8+cr_div_s(r8,32,2) in
  q9+cr_div_s(r9,16,1);

fn cr_ceil16(n:int) -> int =
  n<0?0-1:
  n==0?0:
  let q=cr_div16_floor(n) in
  q*16==n?q:q+1;

fn cr_sha256_tail_bytes(used:int) -> int =
  used<0?0-1:used>=64?0-1:
  used<56?64:128;

fn cr_hkdf_extent_ok(len:int) -> int =
  len<0?0:len<=8160?1:0;

fn cr_gcm_shape_ok(klen:int,nlen:int,tlen:int,dec:int,alen:int,dlen:int,rbytes:int) -> int =
  klen!=32?0:
  nlen!=12?0:
  (dec!=0?(tlen!=16?0:1):1)==0?0:
  alen<0?0:dlen<0?0:rbytes<0?0:
  alen>rbytes?0:dlen>rbytes?0:1;

fn cr_gcm_total_words(hdr:int,alen:int,dlen:int) -> int =
  hdr<0?0-1:alen<0?0-1:dlen<0?0-1:
  hdr+4*cr_ceil16(alen)+4*cr_ceil16(dlen);

fn cr_mlkem_profile(p_set:int,fld:int) -> int =
  let k=p_set==512?2:p_set==768?3:p_set==1024?4:0 in
  k==0?0-1:
  let eta1=p_set==512?3:2 in
  let eta2=2 in
  let du=p_set==1024?11:10 in
  let dv=p_set==1024?5:4 in
  fld==0?k:
  fld==1?eta1:
  fld==2?eta2:
  fld==3?du:
  fld==4?dv:
  fld==5?384*k+32:
  fld==6?768*k+96:
  fld==7?32*(du*k+dv):
  0-1;

fn cr_hmac_key_hash(klen:int) -> int =
  klen<0?0-1:klen>64?1:0;

fn cr_keccak_valid(is_shake:int,bits:int) -> int =
  is_shake!=0?(bits==128?1:bits==256?1:0):
  (bits==224?1:bits==256?1:bits==384?1:bits==512?1:0);

fn gs_crypto_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=cr_g(g,0) in
  op==0?cr_sha256_tail_bytes(cr_g(g,1)):
  op==1?cr_hkdf_extent_ok(cr_g(g,1)):
  op==2?cr_gcm_shape_ok(cr_g(g,1),cr_g(g,2),cr_g(g,3),cr_g(g,4),cr_g(g,5),cr_g(g,6),cr_g(g,7)):
  op==3?cr_ceil16(cr_g(g,1)):
  op==4?cr_gcm_total_words(cr_g(g,1),cr_g(g,2),cr_g(g,3)):
  op==5?cr_mlkem_profile(cr_g(g,1),cr_g(g,2)):
  op==6?cr_hmac_key_hash(cr_g(g,1)):
  op==7?cr_keccak_valid(cr_g(g,1),cr_g(g,2)):
  0-2;
