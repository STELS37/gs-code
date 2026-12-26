// noncrypto_hash_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc non-cryptographic hash suite:
//   1. FNV-1a 32-bit (offset 0x811C9DC5, prime 0x01000193)
//   2. MurmurHash3_x86_32 (seeded, c1=0xCC9E2D51, c2=0x1B873593, fmix32)
//   3. xxHash32 (seeded, PRIME32_1..5, 16B stripe loop + 4B/1B tail + avalanche)
//   4. DoS / collision-resistance seed-mixing & bounds guard
// Strict linear `s:ints`: no recursion, no linear binding reuse, no overflow.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..255]      : message byte buffer (1 byte per cell)
//   s[1024..1039]  : registers (1024=err, 1025=out_h, 1026=v1, 1027=v2, 1028=v3,
//                    1029=v4, 1030=tmp, 1031=mlen, 1032=seed, 1033=pos, 1040=h2)
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    fnv_ok, mm3_ok, xxh_ok, magic)
//                    magic = 1313032264 (0x4E434848 "NCHH")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

// ---------------------------------------------------------------------------
// Overflow-safe 32-bit unsigned arithmetic on signed 32-bit `ints` cells
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn shr32(x:int, n:int) -> int =
  n == 0 ? x : (((x & 2147483647) >> n) | (x < 0 ? (1 << (31 - n)) : 0));

fn shl32(x:int, n:int) -> int =
  n == 0 ? x :
  n == 1 ? (((x & 1073741823) << 1) | ((x & 1073741824) != 0 ? -2147483648 : 0)) :
  let sb = 1 << (31 - n) in
  let low = x & ((sb * 2) - 1) in
  low >= sb ? ((low - (sb * 2)) << n) : (low << n);

fn rotl32(x:int, n:int) -> int =
  shl32(x, n) | shr32(x, 32 - n);

fn add32(a:int, b:int) -> int =
  let lo = (a & 65535) + (b & 65535) in
  let hi = (shr32(a, 16) + shr32(b, 16) + (lo >> 16)) & 65535 in
  (hi >= 32768 ? ((hi - 65536) * 65536) : (hi * 65536)) | (lo & 65535);

fn mul32(a:int, b:int) -> int =
  let a0 = a & 255 in
  let a1 = shr32(a, 8) & 255 in
  let a2 = shr32(a, 16) & 255 in
  let a3 = shr32(a, 24) & 255 in
  let b0 = b & 255 in
  let b1 = shr32(b, 8) & 255 in
  let b2 = shr32(b, 16) & 255 in
  let b3 = shr32(b, 24) & 255 in
  let t0 = a0 * b0 in
  let t1 = a0 * b1 + a1 * b0 + (t0 >> 8) in
  let t2 = a0 * b2 + a1 * b1 + a2 * b0 + (t1 >> 8) in
  let d3 = (a0 * b3 + a1 * b2 + a2 * b1 + a3 * b0 + (t2 >> 8)) & 255 in
  (t0 & 255) | ((t1 & 255) << 8) | ((t2 & 255) << 16) | shl32(d3, 24);

fn load_u32_le(s:ints, off:int) -> int =
  (r(s, off) & 255) |
  ((r(s, off + 1) & 255) << 8) |
  ((r(s, off + 2) & 255) << 16) |
  shl32(r(s, off + 3) & 255, 24);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 256), 1024, 16);
fn set_err(s:ints, code:int) -> ints = r(s, 1024) == 0 ? w(s, 1024, code) : s;

// ---------------------------------------------------------------------------
// 1. FNV-1a 32-bit
// ---------------------------------------------------------------------------
fn fnv_step(s:ints, i:int, dummy:int) -> ints =
  let h = r(s, 1025) ^ (r(s, i) & 255) in
  w(s, 1025, mul32(h, 16777619));

fn eval_fnv1a(s:ints, mlen:int) -> ints =
  iterate(fnv_step, mlen, w(s, 1025, -2128831035), 0);

// ---------------------------------------------------------------------------
// 2. MurmurHash3_x86_32
// ---------------------------------------------------------------------------
fn mm3_mix_k(k:int) -> int =
  mul32(rotl32(mul32(k, -862048943), 15), 461845907);

fn mm3_blk_step(s:ints, i:int, dummy:int) -> ints =
  let k = mm3_mix_k(load_u32_le(s, i * 4)) in
  let h = rotl32(r(s, 1025) ^ k, 13) in
  w(s, 1025, add32(mul32(h, 5), -430675100));

fn mm3_fmix(h0:int) -> int =
  let h1 = mul32(h0 ^ shr32(h0, 16), -2048144789) in
  let h2 = mul32(h1 ^ shr32(h1, 13), -1028477387) in
  h2 ^ shr32(h2, 16);

fn mm3_tail(s:ints, off:int, rem:int) -> int =
  rem == 0 ? 0 :
  let t0 = r(s, off) & 255 in
  let t1 = rem >= 2 ? ((r(s, off + 1) & 255) << 8) : 0 in
  let t2 = rem >= 3 ? ((r(s, off + 2) & 255) << 16) : 0 in
  mm3_mix_k(t0 | t1 | t2);

fn eval_mm3(s:ints, mlen:int, seed:int) -> ints =
  let nblk = mlen / 4 in
  let s1 = iterate(mm3_blk_step, nblk, w(s, 1025, seed), 0) in
  let h = r(s1, 1025) ^ mm3_tail(s1, nblk * 4, mlen - nblk * 4) in
  w(s1, 1025, mm3_fmix(h ^ mlen));

// ---------------------------------------------------------------------------
// 3. xxHash32
// ---------------------------------------------------------------------------
fn xxh_round(acc:int, inp:int) -> int =
  mul32(rotl32(add32(acc, mul32(inp, -2048144777)), 13), -1640531535);

fn xxh_stripe_step(s:ints, i:int, dummy:int) -> ints =
  let o = i * 16 in
  let v1 = xxh_round(r(s, 1026), load_u32_le(s, o)) in
  let v2 = xxh_round(r(s, 1027), load_u32_le(s, o + 4)) in
  let v3 = xxh_round(r(s, 1028), load_u32_le(s, o + 8)) in
  let v4 = xxh_round(r(s, 1029), load_u32_le(s, o + 12)) in
  w(w(w(w(s, 1026, v1), 1027, v2), 1028, v3), 1029, v4);

fn xxh_stripes(s:ints, nstr:int, seed:int) -> ints =
  let v1 = add32(add32(seed, -1640531535), -2048144777) in
  let v2 = add32(seed, -2048144777) in
  let v3 = seed in
  let v4 = add32(seed, 1640531535) in
  let s0 = w(w(w(w(s, 1026, v1), 1027, v2), 1028, v3), 1029, v4) in
  let s1 = iterate(xxh_stripe_step, nstr, s0, 0) in
  let h = add32(add32(rotl32(r(s1, 1026), 1), rotl32(r(s1, 1027), 7)),
                add32(rotl32(r(s1, 1028), 12), rotl32(r(s1, 1029), 18))) in
  w(s1, 1025, h);

fn xxh_tail4_step(s:ints, i:int, base:int) -> ints =
  let k = load_u32_le(s, base + i * 4) in
  let h = mul32(rotl32(add32(r(s, 1025), mul32(k, -1028477379)), 17), 668265263) in
  w(s, 1025, h);

fn xxh_tail1_step(s:ints, i:int, base:int) -> ints =
  let b = r(s, base + i) & 255 in
  let h = mul32(rotl32(add32(r(s, 1025), mul32(b, 374761393)), 11), -1640531535) in
  w(s, 1025, h);

fn xxh_avalanche(h0:int) -> int =
  let h1 = mul32(h0 ^ shr32(h0, 15), -2048144777) in
  let h2 = mul32(h1 ^ shr32(h1, 13), -1028477379) in
  h2 ^ shr32(h2, 16);

fn eval_xxh32(s:ints, mlen:int, seed:int) -> ints =
  let nstr = mlen / 16 in
  let s1 = mlen >= 16
    ? xxh_stripes(s, nstr, seed)
    : w(s, 1025, add32(seed, 374761393)) in
  let s2 = w(s1, 1025, add32(r(s1, 1025), mlen)) in
  let p = nstr * 16 in
  let n4 = (mlen - p) / 4 in
  let s3 = iterate(xxh_tail4_step, n4, s2, p) in
  let p2 = p + n4 * 4 in
  let s4 = iterate(xxh_tail1_step, mlen - p2, s3, p2) in
  w(s4, 1025, xxh_avalanche(r(s4, 1025)));

// ---------------------------------------------------------------------------
// 4. DoS / collision-resistance seed-mixing & bounds guard
// ---------------------------------------------------------------------------
fn is_weak_seed(seed:int) -> int =
  let b0 = seed & 255 in
  let b1 = shr32(seed, 8) & 255 in
  let b2 = shr32(seed, 16) & 255 in
  let b3 = shr32(seed, 24) & 255 in
  (b0 == b1 && b1 == b2 && b2 == b3) ? 1 : 0;

fn guarded_hash_xxh(s:ints, mlen:int, seed:int) -> ints =
  let s1 = w(s, 1024, 0) in
  let s2 = seed == 0 ? set_err(s1, 1) : s1 in
  let s3 = (r(s2, 1024) == 0 && is_weak_seed(seed) == 1) ? set_err(s2, 2) : s2 in
  let s4 = (r(s3, 1024) == 0 && mlen < 0) ? set_err(s3, 3) : s3 in
  let s5 = (r(s4, 1024) == 0 && mlen > 256) ? set_err(s4, 4) : s4 in
  r(s5, 1024) == 0 ? eval_xxh32(s5, mlen, seed) : s5;

// ---------------------------------------------------------------------------
// Test string & helper writers
// ---------------------------------------------------------------------------
fn put_a(s:ints) -> ints = w(s, 0, 97);
fn put_b(s:ints) -> ints = w(s, 0, 98);
fn put_abc(s:ints) -> ints = w(w(w(s, 0, 97), 1, 98), 2, 99);
fn put_abcd(s:ints) -> ints = w(w(w(w(s, 0, 97), 1, 98), 2, 99), 3, 100);
fn put_hello(s:ints) -> ints = w(w(w(w(w(s, 0, 104), 1, 101), 2, 108), 3, 108), 4, 111);
fn put_foobar(s:ints) -> ints = w(w(w(w(w(w(s, 0, 102), 1, 111), 2, 111), 3, 98), 4, 97), 5, 114);
fn seq_step(s:ints, i:int, dummy:int) -> ints = w(s, i, i & 255);
fn put_seq(s:ints, n:int) -> ints = iterate(seq_step, n, s, 0);

fn chk(s:ints, num:int, slot:int, expect:int) -> ints =
  w(s, 7943 + num, r(s, slot) == expect ? 1 : 0);

fn chk_neq(s:ints, num:int, s_a:int, s_b:int) -> ints =
  w(s, 7943 + num, r(s, s_a) != r(s, s_b) ? 1 : 0);

fn save_h(s:ints) -> ints = w(s, 1040, r(s, 1025));

// ---------------------------------------------------------------------------
// Checks 1..6: FNV-1a 32-bit
// ---------------------------------------------------------------------------
fn run_c1_c6(s:ints) -> ints =
  let c1 = chk(eval_fnv1a(reset_io(s), 0), 1, 1025, -2128831035) in
  let c2 = chk(eval_fnv1a(put_a(reset_io(c1)), 1), 2, 1025, -468965076) in
  let c3 = chk(eval_fnv1a(put_foobar(reset_io(c2)), 6), 3, 1025, -1080231576) in
  let c4 = chk(eval_fnv1a(put_hello(reset_io(c3)), 5), 4, 1025, 1335831723) in
  let c5 = chk(eval_fnv1a(put_abc(reset_io(c4)), 3), 5, 1025, 440920331) in
  let s6 = save_h(eval_fnv1a(put_a(reset_io(c5)), 1)) in
  chk_neq(eval_fnv1a(put_b(reset_io(s6)), 1), 6, 1025, 1040);

// ---------------------------------------------------------------------------
// Checks 7..20: MurmurHash3_x86_32
// ---------------------------------------------------------------------------
fn run_c7_c20(s:ints) -> ints =
  let c7  = chk(eval_mm3(reset_io(s), 0, 0), 7, 1025, 0) in
  let c8  = chk(eval_mm3(reset_io(c7), 0, -1756908916), 8, 1025, -340344280) in
  let c9  = chk(eval_mm3(put_a(reset_io(c8)), 1, 0), 9, 1025, 1009084850) in
  let c10 = chk(eval_mm3(put_abc(reset_io(c9)), 3, 0), 10, 1025, -1277324294) in
  let c11 = chk(eval_mm3(put_abcd(reset_io(c10)), 4, 0), 11, 1025, 1139631978) in
  let c12 = chk(eval_mm3(put_hello(reset_io(c11)), 5, 0), 12, 1025, 613153351) in
  let c13 = chk(eval_mm3(put_hello(reset_io(c12)), 5, -1756908916), 13, 1025, 1568626408) in
  let c14 = chk(eval_mm3(put_foobar(reset_io(c13)), 6, 0), 14, 1025, -1530604355) in
  let c15 = chk(eval_mm3(put_seq(reset_io(c14), 16), 16, 0), 15, 1025, 420836317) in
  let c16 = chk(eval_mm3(put_seq(reset_io(c15), 16), 16, 305419896), 16, 1025, 1407558889) in
  let c17 = chk(eval_mm3(put_seq(reset_io(c16), 32), 32, 0), 17, 1025, -893159880) in
  let c18 = chk(eval_mm3(put_seq(reset_io(c17), 32), 32, -1756908916), 18, 1025, 123992774) in
  let c19 = chk(eval_mm3(put_b(reset_io(c18)), 1, 0), 19, 1025, -1780580861) in
  let s20 = save_h(eval_mm3(put_hello(reset_io(c19)), 5, 0)) in
  chk_neq(eval_mm3(put_hello(reset_io(s20)), 5, -1756908916), 20, 1025, 1040);

// ---------------------------------------------------------------------------
// Checks 21..34: xxHash32
// ---------------------------------------------------------------------------
fn run_c21_c34(s:ints) -> ints =
  let c21 = chk(eval_xxh32(reset_io(s), 0, 0), 21, 1025, 46947589) in
  let c22 = chk(eval_xxh32(reset_io(c21), 0, -1756908916), 22, 1025, -1925496104) in
  let c23 = chk(eval_xxh32(put_abc(reset_io(c22)), 3, 0), 23, 1025, 852579327) in
  let c24 = chk(eval_xxh32(put_hello(reset_io(c23)), 5, 0), 24, 1025, -83855367) in
  let c25 = chk(eval_xxh32(put_hello(reset_io(c24)), 5, 305419896), 25, 1025, 221245083) in
  let c26 = chk(eval_xxh32(put_foobar(reset_io(c25)), 6, 0), 26, 1025, -308065617) in
  let c27 = chk(eval_xxh32(put_seq(reset_io(c26), 16), 16, 0), 27, 1025, -1222101004) in
  let c28 = chk(eval_xxh32(put_seq(reset_io(c27), 16), 16, -1756908916), 28, 1025, -1856998761) in
  let c29 = chk(eval_xxh32(put_seq(reset_io(c28), 32), 32, 0), 29, 1025, -2096676415) in
  let c30 = chk(eval_xxh32(put_seq(reset_io(c29), 32), 32, 305419896), 30, 1025, -1111564470) in
  let c31 = chk(eval_xxh32(put_seq(reset_io(c30), 19), 19, 0), 31, 1025, 466645055) in
  let c32 = chk(eval_xxh32(put_seq(reset_io(c31), 20), 20, 0), 32, 1025, -2104786532) in
  let c33 = chk(eval_xxh32(put_seq(reset_io(c32), 21), 21, 0), 33, 1025, -960842607) in
  let s34 = save_h(eval_xxh32(put_seq(reset_io(c33), 16), 16, 0)) in
  chk_neq(eval_xxh32(put_seq(reset_io(s34), 16), 16, -1756908916), 34, 1025, 1040);

// ---------------------------------------------------------------------------
// Checks 35..42: DoS seed-mixing guard & cross-algorithm separation
// ---------------------------------------------------------------------------
fn run_c35_c42(s:ints) -> ints =
  let c35 = chk(guarded_hash_xxh(put_hello(reset_io(s)), 5, 0), 35, 1024, 1) in
  let c36 = chk(guarded_hash_xxh(put_hello(reset_io(c35)), 5, 16843009), 36, 1024, 2) in
  let c37 = chk(guarded_hash_xxh(put_hello(reset_io(c36)), 5, -1756908916), 37, 1024, 0) in
  let s38a = save_h(guarded_hash_xxh(put_hello(reset_io(c37)), 5, -1756908916)) in
  let s38b = guarded_hash_xxh(put_hello(reset_io(s38a)), 5, -1756908916) in
  let c38 = w(s38b, 7943 + 38, r(s38b, 1025) == r(s38b, 1040) ? 1 : 0) in
  let s39a = save_h(guarded_hash_xxh(put_hello(reset_io(c38)), 5, -1756908916)) in
  let c39 = chk_neq(guarded_hash_xxh(put_hello(reset_io(s39a)), 5, -1756908915), 39, 1025, 1040) in
  let c40 = chk(guarded_hash_xxh(reset_io(c39), -1, -1756908916), 40, 1024, 3) in
  let c41 = chk(guarded_hash_xxh(reset_io(c40), 257, -1756908916), 41, 1024, 4) in
  let s42 = put_hello(reset_io(c41)) in
  let s42a = eval_fnv1a(s42, 5) in
  let hfnv = r(s42a, 1025) in
  let s42b = eval_mm3(s42a, 5, 0) in
  let hmm3 = r(s42b, 1025) in
  let s42c = eval_xxh32(s42b, 5, 0) in
  let hxxh = r(s42c, 1025) in
  w(s42c, 7943 + 42, (hfnv != hmm3 && hmm3 != hxxh && hfnv != hxxh) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1313032264);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c35_c42(run_c21_c34(run_c7_c20(run_c1_c6(zero_range(s, 7936, 50))))), 0));
