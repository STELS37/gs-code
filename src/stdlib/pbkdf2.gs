// PBKDF2-HMAC-SHA256, RFC 8018 section 5.2.
// Compose with selfhost/sha256.gs. Byte inputs are borrowed packed LE u32
// regions. All mutable secrets live in the caller-owned result region.
// SHA workspace: 0..175; cached HMAC chaining states: 176..191;
// current U: 192..199; XOR accumulator: 200..207; output starts at 224.
// The public entry initializes SHA constants itself and erases temporary
// password/key/hash state before publishing status/start-byte/byte-count.
/// Header -> int ensures result.
fn pbkdf2_header()->int ensures result==224;
/// Words (passwordBytes, saltBytes, length) -> int.
fn pbkdf2_words(passwordBytes:int,saltBytes:int,length:int)->int =
  224+sha256_packed_words(length)+sha256_packed_words(passwordBytes)+sha256_packed_words(saltBytes)+1;
/// Initialize word (s, i) -> ints.
fn pbkdf2_init_word(s:ints,i:int)->ints =
  ints_set(s,i,ints_get(sha256_workspace(),i,0));
/// Copy input (s, i, input, ...) -> ints.
fn pbkdf2_copy_input(s:ints,i:int,input:ints,dst:int,n:int)->ints =
  ints_set(s,dst+i,u32_and(ints_get(input,i,0),sha256_le_mask(n-4*i)));
/// Put byte (s, base, index, value) -> ints.
fn pbkdf2_put_byte(s:ints,base:int,index:int,value:int)->ints =
  let at=base+u32_shr(index,2),shift=8*u32_and(index,3),mask=u32_shl(255,shift) in
  ints_set(s,at,u32_or(u32_and(sha256_get(s,at),u32_xor(mask,4294967295)),u32_shl(u32_and(value,255),shift)));
/// Key (s, key, n) -> ints.
fn pbkdf2_key(s:ints,key:int,n:int)->ints =
  let normalized=sha256_load_key(s,key,n),
    inner=iterate(sha256_copy_word,8,sha256_keyed_prefix(normalized,909522486),0,176) in
  iterate(sha256_copy_word,8,sha256_keyed_prefix(inner,1549556828),0,184);
/// HMAC (s, data, n) -> ints.
fn pbkdf2_hmac(s:ints,data:int,n:int)->ints =
  let inner=sha256_finish_range(iterate(sha256_copy_word,8,s,176,0),data,n,64),
    digest=iterate(sha256_digest_word,8,inner,168) in
  sha256_finish_range(iterate(sha256_copy_word,8,digest,184,0),168,32,64);
/// Xor word (s, i) -> ints.
fn pbkdf2_xor_word(s:ints,i:int)->ints =
  ints_set(s,200+i,u32_xor(sha256_get(s,200+i),sha256_get(s,192+i)));
/// Round (s, i) -> ints.
fn pbkdf2_round(s:ints,i:int)->ints =
  iterate(pbkdf2_xor_word,8,iterate(sha256_digest_word,8,pbkdf2_hmac(s,192,32),192));
/// Counter (s, salt, n, counter) -> ints.
fn pbkdf2_counter(s:ints,salt:int,n:int,counter:int)->ints =
  pbkdf2_put_byte(pbkdf2_put_byte(pbkdf2_put_byte(pbkdf2_put_byte(s,salt,n,u32_shr(counter,24)),
    salt,n+1,u32_shr(counter,16)),salt,n+2,u32_shr(counter,8)),salt,n+3,counter);
/// Result word (s, i, block, length) -> ints.
fn pbkdf2_result_word(s:ints,i:int,block:int,length:int)->ints =
  let index=8*block+i,remain=length-4*index in
  remain<=0?s:ints_set(s,224+index,u32_and(sha256_get(s,200+i),sha256_le_mask(remain)));
/// Stage block parameters (s, salt, saltBytes, iterations, length) -> ints.
fn pbkdf2_stage_meta(s:ints,salt:int,saltBytes:int,iterations:int,length:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s,208,salt),209,saltBytes),210,iterations),211,length);
/// Block (s, block) -> ints.
fn pbkdf2_block(s:ints,block:int)->ints =
  let salt=ints_get(s,208,0),saltBytes=ints_get(s,209,0),iterations=ints_get(s,210,0),length=ints_get(s,211,0),
    first=iterate(sha256_digest_word,8,pbkdf2_hmac(pbkdf2_counter(s,salt,saltBytes,block+1),salt,saltBytes+4),192),
    sum=iterate(sha256_copy_word,8,first,192,200),
    done=iterate(pbkdf2_round,iterations-1,sum) in
  iterate(pbkdf2_result_word,8,done,block,length);
/// Compute (s, password, passwordBytes) -> ints.
fn pbkdf2_compute(s:ints,password:int,passwordBytes:int)->ints =
  let length=ints_get(s,211,0),
    initialized=sha256_save_iv(iterate(pbkdf2_init_word,96,s)),
    keyed=pbkdf2_key(initialized,password,passwordBytes),
    blocks=u32_shr(length,5)+(u32_and(length,31)==0?0:1) in
  iterate(pbkdf2_block,blocks,keyed);
/// Fail (s, status) -> ints.
fn pbkdf2_fail(s:ints,status:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,status);
/// Publish (s, length) -> ints.
fn pbkdf2_publish(s:ints,length:int)->ints =
  let end=224+sha256_packed_words(length),
    clean=iterate(sha256_zero_word,ints_len(s)-end,iterate(sha256_zero_word,224,s,0),end) in
  ints_set(ints_set(ints_set(clean,0,1),1,896),2,length);
/// SHA-256 (s, password, passwordBytes, salt, saltBytes) -> ints (iterations in s[210], length in s[211]).
fn pbkdf2_sha256(s:ints,password:ints,passwordBytes:int,salt:ints,saltBytes:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let iterations=ints_get(s,210,0),length=ints_get(s,211,0) in
    passwordBytes<0||passwordBytes>4294967295||passwordBytes>4*ints_len(password)||
    saltBytes<0||saltBytes>4294967227||saltBytes>4*ints_len(salt)||
    iterations<1||iterations>4294967295||length<1||length>4294967295
    ?pbkdf2_fail(s,2):
    ints_len(s)<pbkdf2_words(passwordBytes,saltBytes,length)?pbkdf2_fail(s,3):
    let key=224+sha256_packed_words(length),message=key+sha256_packed_words(passwordBytes),
      copied=iterate(pbkdf2_copy_input,sha256_packed_words(saltBytes),
        iterate(pbkdf2_copy_input,sha256_packed_words(passwordBytes),s,password,key,passwordBytes),salt,message,saltBytes) in
    pbkdf2_publish(pbkdf2_compute(pbkdf2_stage_meta(copied,message,saltBytes,iterations,length),key,passwordBytes),length);
