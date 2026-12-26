// Shared pure-GS zero-libc HMAC-SHA256 and HKDF (RFC 2104 / RFC 5869 / TLS 1.3 RFC 8446).
// Reuses selfhost-pure-gs/src-clusters/shared_sha256_pure.gs via --dep (zero duplicate SHA-256).
// Caller provides a 2048 B scratchpad at `ws`:
//   ws +    0 .. 1023 : shared_sha256_pure.gs context (`c`)
//   ws + 1024 .. 1087 : normalized key K0[64]
//   ws + 1088 .. 1151 : ipad[64] (K0 ^ 0x36)
//   ws + 1152 .. 1215 : opad[64] (K0 ^ 0x5c)
//   ws + 1216 .. 1247 : inner digest[32]
//   ws + 1248 .. 1503 : HKDF-Expand-Label info buffer (256 B)

effect(mmap)
fn hm_zero_step(acc:int, i:int, dst:int) -> int =
  let _w = buf_set_byte(dst, i, 0) in acc + (_w & 0);

effect(mmap)
fn hm_copy_step(acc:int, i:int, dst:int) -> int =
  let src = acc & 281474976710655 in
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  src + (_w & 0);

effect(mmap)
fn hm_xor_pad_step(acc:int, i:int, ws:int) -> int =
  let k = buf_byte(ws, 1024 + i) & 255 in
  let _i = buf_set_byte(ws, 1088 + i, k ^ 54) in
  let _o = buf_set_byte(ws, 1152 + i, k ^ 92) in
  acc + ((_i + _o) & 0);

effect(mmap)
fn hm_sha256_raw(ws:int, msg:int, mlen:int, out:int) -> int =
  let _i = s256_init(ws) in
  let _u = s256_update(ws + (_i & 0), msg, mlen) in
  let _f = s256_final_hex(ws + ((_i + _u) & 0)) in
  let _c = iterate(hm_copy_step, 32, ws + (_f & 0), out) in
  (_i + _u + _f + _c) & 0;

// HMAC-SHA256(key[klen], msg[mlen]) -> 32 raw bytes at out
effect(mmap)
fn hmac_s256_raw(ws:int, key:int, klen:int, msg:int, mlen:int, out:int) -> int =
  let _z = iterate(hm_zero_step, 64, 0, ws + 1024) in
  let _k = klen > 64 ?
    hm_sha256_raw(ws + (_z & 0), key, klen, ws + 1024) :
    (klen > 0 ? iterate(hm_copy_step, klen, key, ws + 1024 + (_z & 0)) : 0) in
  let _p = iterate(hm_xor_pad_step, 64, 0, ws + (_k & 0)) in
  let _i0 = s256_init(ws + (_p & 0)) in
  let _i1 = s256_update(ws + (_i0 & 0), ws + 1088, 64) in
  let _i2 = s256_update(ws + (_i1 & 0), msg, mlen) in
  let _i3 = s256_final_hex(ws + ((_i0 + _i1 + _i2) & 0)) in
  let _ic = iterate(hm_copy_step, 32, ws + (_i3 & 0), ws + 1216) in
  let _o0 = s256_init(ws + (_ic & 0)) in
  let _o1 = s256_update(ws + (_o0 & 0), ws + 1152, 64) in
  let _o2 = s256_update(ws + (_o1 & 0), ws + 1216, 32) in
  let _o3 = s256_final_hex(ws + ((_o0 + _o1 + _o2) & 0)) in
  let _oc = iterate(hm_copy_step, 32, ws + (_o3 & 0), out) in
  (_z + _k + _p + _i3 + _ic + _o3 + _oc) & 0;

// HKDF-Extract(salt[slen], ikm[ilen]) -> 32 raw bytes at prk
effect(mmap)
fn hkdf_s256_extract(ws:int, salt:int, slen:int, ikm:int, ilen:int, prk:int) -> int =
  slen > 0 ?
    hmac_s256_raw(ws, salt, slen, ikm, ilen, prk) :
    (let _z = iterate(hm_zero_step, 32, 0, ws + 1248) in
     hmac_s256_raw(ws + (_z & 0), ws + 1248, 32, ikm, ilen, prk));
