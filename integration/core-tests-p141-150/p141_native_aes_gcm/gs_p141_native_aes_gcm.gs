// Pure-GS contract for p141_native_aes_gcm (replaces gs_p141_native_aes_gcm.c)
fn p141_xbit(a:int, b:int, p:int) -> int =
  ((a / p) % 2) == ((b / p) % 2) ? 0 : p;

fn p141_bxor(a:int, b:int) -> int =
  p141_xbit(a, b, 1) + p141_xbit(a, b, 2) + p141_xbit(a, b, 4) + p141_xbit(a, b, 8) +
  p141_xbit(a, b, 16) + p141_xbit(a, b, 32) + p141_xbit(a, b, 64) + p141_xbit(a, b, 128);

fn p141_rotl8(x:int, s:int) -> int =
  let p = s == 1 ? 2 : s == 2 ? 4 : s == 3 ? 8 : 16 in
  let q = 256 / p in
  ((x * p) % 256) + (x / q);

fn p141_xtime(a:int) -> int =
  let s = (a * 2) % 256 in
  a >= 128 ? p141_bxor(s, 27) : s;

fn p141_gf_mul(a:int, b:int) -> int =
  let a0 = a % 256 in
  let a1 = p141_xtime(a0) in
  let a2 = p141_xtime(a1) in
  let a3 = p141_xtime(a2) in
  let a4 = p141_xtime(a3) in
  let a5 = p141_xtime(a4) in
  let a6 = p141_xtime(a5) in
  let a7 = p141_xtime(a6) in
  let p0 = (b % 2) == 1 ? a0 : 0 in
  let p1 = ((b / 2) % 2) == 1 ? p141_bxor(p0, a1) : p0 in
  let p2 = ((b / 4) % 2) == 1 ? p141_bxor(p1, a2) : p1 in
  let p3 = ((b / 8) % 2) == 1 ? p141_bxor(p2, a3) : p2 in
  let p4 = ((b / 16) % 2) == 1 ? p141_bxor(p3, a4) : p3 in
  let p5 = ((b / 32) % 2) == 1 ? p141_bxor(p4, a5) : p4 in
  let p6 = ((b / 64) % 2) == 1 ? p141_bxor(p5, a6) : p5 in
  ((b / 128) % 2) == 1 ? p141_bxor(p6, a7) : p6;

// a^254 in GF(2^8): 254 = 2+4+8+16+32+64+128
fn p141_gf_inv(a:int) -> int =
  a == 0 ? 0 :
  let x1 = a % 256 in
  let x2 = p141_gf_mul(x1, x1) in
  let x4 = p141_gf_mul(x2, x2) in
  let x8 = p141_gf_mul(x4, x4) in
  let x16 = p141_gf_mul(x8, x8) in
  let x32 = p141_gf_mul(x16, x16) in
  let x64 = p141_gf_mul(x32, x32) in
  let x128 = p141_gf_mul(x64, x64) in
  let r1 = p141_gf_mul(x2, x4) in
  let r2 = p141_gf_mul(r1, x8) in
  let r3 = p141_gf_mul(r2, x16) in
  let r4 = p141_gf_mul(r3, x32) in
  let r5 = p141_gf_mul(r4, x64) in
  p141_gf_mul(r5, x128);

fn p141_aes_sbox(x:int) -> int =
  let y = p141_gf_inv(x % 256) in
  let t1 = p141_bxor(y, p141_rotl8(y, 1)) in
  let t2 = p141_bxor(t1, p141_rotl8(y, 2)) in
  let t3 = p141_bxor(t2, p141_rotl8(y, 3)) in
  let t4 = p141_bxor(t3, p141_rotl8(y, 4)) in
  p141_bxor(t4, 99);

fn p141_inv_ok(x:int) -> int =
  p141_gf_mul(x, p141_gf_inv(x)) == 1 ? 1 : 0;

fn p141_open_auth(tag_ok:int, pad_ok:int) -> int =
  (tag_ok < 0 || tag_ok > 1 || pad_ok < 0 || pad_ok > 1) ? 3 :
  (tag_ok == 1 && pad_ok == 1) ? 0 : 3;

fn gs_p141_native_aes_gcm() -> int =
  let c0 = p141_aes_sbox(0) == 99 && p141_aes_sbox(1) == 124 ? 1 : 0 in
  let c1 = c0 + (p141_aes_sbox(83) == 237 && p141_aes_sbox(255) == 22 ? 1 : 0) in
  let inv_cnt = p141_inv_ok(1) + p141_inv_ok(2) + p141_inv_ok(3) + p141_inv_ok(5) +
                p141_inv_ok(27) + p141_inv_ok(83) + p141_inv_ok(127) + p141_inv_ok(128) +
                p141_inv_ok(200) + p141_inv_ok(255) in
  let c2 = c1 + (inv_cnt == 10 ? 1 : 0) in
  let c3 = c2 + (p141_open_auth(1, 1) == 0 && p141_open_auth(0, 1) == 3 && p141_open_auth(1, 0) == 3 && p141_open_auth(2, 1) == 3 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
