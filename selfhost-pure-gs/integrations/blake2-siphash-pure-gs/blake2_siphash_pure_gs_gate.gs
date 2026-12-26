// blake2_siphash_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc RFC 7693 BLAKE2s (32-bit, keyed &
// unkeyed, salt/personalization) and SipHash-2-4 (64-bit keyed PRF using
// exact (lo32, hi32) unsigned arithmetic) with constant-time MAC verification.
// Strict linear `s:ints`: no recursion, no linear binding reuse.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..191]      : message byte buffer (1 byte per cell)
//   s[200..231]    : key byte buffer (up to 32 bytes)
//   s[240..247]    : salt byte buffer (8 bytes)
//   s[256..263]    : personalization byte buffer (8 bytes)
//   s[300..331]    : tag/expected byte or word comparison buffer
//   s[340..347]    : saved digest words h[0..7]
//   s[500..507]    : BLAKE2s IV
//   s[512..671]    : BLAKE2s SIGMA (10 x 16)
//   s[700..715]    : BLAKE2s work vector v[0..15]
//   s[720..727]    : BLAKE2s state h[0..7]
//   s[740..755]    : BLAKE2s message block words m[0..15]
//   s[800..807]    : SipHash-2-4 state (v0..v3 as lo32, hi32)
//   s[816..817]    : SipHash-2-4 output (lo32, hi32)
//   s[1024..1039]  : state registers (1024=err, 1025=b2_ok, 1026=sip_ok,
//                    1027=ct_diff, 1028=ct_eq, 1029=t_lo, 1030=t_hi)
//   s[7936..7943]  : Summary tuple (overall_ok, passed, total, last_fail,
//                    b2_ok, sip_ok, abi_ver, magic)
//                    abi_ver = 1, magic = 1112296275 (0x42325353 "B2SS")
//   s[7944..7983]  : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u32(x:int) -> int = x;
fn shr32(x:int, n:int) -> int =
  n == 0 ? x : (((x & 2147483647) >> n) | (x < 0 ? (1 << (31 - n)) : 0));
fn shl32(x:int, n:int) -> int =
  n == 0 ? x :
  n == 1 ? (((x & 1073741823) << 1) | ((x & 1073741824) != 0 ? -2147483648 : 0)) :
  let sb = 1 << (31 - n) in
  let low = x & ((sb * 2) - 1) in
  low >= sb ? ((low - (sb * 2)) << n) : (low << n);
fn rotr32(x:int, n:int) -> int =
  shr32(x, n) | shl32(x, 32 - n);
fn add32(a:int, b:int) -> int =
  let lo = (a & 65535) + (b & 65535) in
  let hi = (shr32(a, 16) + shr32(b, 16) + (lo >> 16)) & 65535 in
  (hi >= 32768 ? ((hi - 65536) * 65536) : (hi * 65536)) | (lo & 65535);
fn ult32(a:int, b:int) -> int =
  (a ^ -2147483648) < (b ^ -2147483648) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_io(s:ints) -> ints =
  zero_range(zero_range(zero_range(zero_range(zero_range(s, 0, 192), 200, 32), 240, 24), 720, 40), 1024, 16);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

// Constant-time equality over N words at baseA vs baseB
fn ct_step(s:ints, i:int, pair:int) -> ints =
  let a = (pair >> 16) & 65535 in
  let b = pair & 65535 in
  w(s, 1027, r(s, 1027) | (r(s, a + i) ^ r(s, b + i)));

fn ct_eq_words(s:ints, baseA:int, baseB:int, n:int) -> ints =
  let s1 = iterate(ct_step, n, w(s, 1027, 0), (baseA << 16) | baseB) in
  w(s1, 1028, r(s1, 1027) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// 1. BLAKE2s (RFC 7693) tables & compression
// ---------------------------------------------------------------------------
fn init_b2_iv(s:ints) -> ints =
  put4(put4(s, 500, 1779033703, -1150833019, 1013904242, -1521486534),
               504, 1359893119, -1694144372, 528734635,  1541459225);

fn init_b2_sigma(s:ints) -> ints =
  let s0 = put4(put4(put4(put4(s,  512, 0,1,2,3), 516, 4,5,6,7), 520, 8,9,10,11), 524, 12,13,14,15) in
  let s1 = put4(put4(put4(put4(s0, 528, 14,10,4,8), 532, 9,15,13,6), 536, 1,12,0,2), 540, 11,7,5,3) in
  let s2 = put4(put4(put4(put4(s1, 544, 11,8,12,0), 548, 5,2,15,13), 552, 10,14,3,6), 556, 7,1,9,4) in
  let s3 = put4(put4(put4(put4(s2, 560, 7,9,3,1), 564, 13,12,11,14), 568, 2,6,5,10), 572, 4,0,15,8) in
  let s4 = put4(put4(put4(put4(s3, 576, 9,0,5,7), 580, 2,4,10,15), 584, 14,1,11,12), 588, 6,8,3,13) in
  let s5 = put4(put4(put4(put4(s4, 592, 2,12,6,10), 596, 0,11,8,3), 600, 4,13,7,5), 604, 15,14,1,9) in
  let s6 = put4(put4(put4(put4(s5, 608, 12,5,1,15), 612, 14,13,4,10), 616, 0,7,6,3), 620, 9,2,8,11) in
  let s7 = put4(put4(put4(put4(s6, 624, 13,11,7,14), 628, 12,1,3,9), 632, 5,0,15,4), 636, 8,6,2,10) in
  let s8 = put4(put4(put4(put4(s7, 640, 6,15,14,9), 644, 11,3,0,8), 648, 12,2,13,7), 652, 1,4,10,5) in
  put4(put4(put4(put4(s8, 656, 10,2,8,4), 660, 7,6,1,5), 664, 15,11,9,14), 668, 3,12,13,0);

fn b2_g(s:ints, a:int, b:int, c:int, d:int, ox:int, oy:int) -> ints =
  let x = r(s, 740 + r(s, ox)) in
  let y = r(s, 740 + r(s, oy)) in
  let va = add32(add32(r(s, 700 + a), r(s, 700 + b)), x) in
  let vd = rotr32(r(s, 700 + d) ^ va, 16) in
  let vc = add32(r(s, 700 + c), vd) in
  let vb = rotr32(r(s, 700 + b) ^ vc, 12) in
  let va2 = add32(add32(va, vb), y) in
  let vd2 = rotr32(vd ^ va2, 8) in
  let vc2 = add32(vc, vd2) in
  let vb2 = rotr32(vb ^ vc2, 7) in
  w(w(w(w(s, 700 + a, va2), 700 + b, vb2), 700 + c, vc2), 700 + d, vd2);

fn b2_round(s:ints, rnd:int, dummy:int) -> ints =
  let o = 512 + rnd * 16 in
  let s1 = b2_g(s,  0, 4,  8, 12, o + 0,  o + 1) in
  let s2 = b2_g(s1, 1, 5,  9, 13, o + 2,  o + 3) in
  let s3 = b2_g(s2, 2, 6, 10, 14, o + 4,  o + 5) in
  let s4 = b2_g(s3, 3, 7, 11, 15, o + 6,  o + 7) in
  let s5 = b2_g(s4, 0, 5, 10, 15, o + 8,  o + 9) in
  let s6 = b2_g(s5, 1, 6, 11, 12, o + 10, o + 11) in
  let s7 = b2_g(s6, 2, 7,  8, 13, o + 12, o + 13) in
  b2_g(s7, 3, 4,  9, 14, o + 14, o + 15);

fn b2_init_v_step(s:ints, i:int, dummy:int) -> ints =
  w(w(s, 700 + i, r(s, 720 + i)), 700 + 8 + i, r(s, 500 + i));

fn b2_xor_h_step(s:ints, i:int, dummy:int) -> ints =
  w(s, 720 + i, r(s, 720 + i) ^ r(s, 700 + i) ^ r(s, 700 + 8 + i));

fn b2_compress(s:ints, t0:int, is_last:int) -> ints =
  let s1 = iterate(b2_init_v_step, 8, s, 0) in
  let s2 = w(s1, 700 + 12, r(s1, 700 + 12) ^ t0) in
  let s3 = is_last == 1 ? w(s2, 700 + 14, r(s2, 700 + 14) ^ -1) : s2 in
  let s4 = iterate(b2_round, 10, s3, 0) in
  iterate(b2_xor_h_step, 8, s4, 0);

fn load_word_le(s:ints, base:int, idx:int, limit:int) -> int =
  let o = base + idx * 4 in
  let b0 = (idx * 4 < limit) ? (r(s, o) & 255) : 0 in
  let b1 = (idx * 4 + 1 < limit) ? (r(s, o + 1) & 255) : 0 in
  let b2 = (idx * 4 + 2 < limit) ? (r(s, o + 2) & 255) : 0 in
  let b3 = (idx * 4 + 3 < limit) ? (r(s, o + 3) & 255) : 0 in
  b0 | (b1 << 8) | (b2 << 16) | shl32(b3, 24);

fn b2_load_key_blk(s:ints, i:int, klen:int) -> ints =
  w(s, 740 + i, load_word_le(s, 200, i, klen));

fn b2_load_msg_step(s:ints, i:int, off_lim:int) -> ints =
  let base = (off_lim >> 16) & 65535 in
  let rem = off_lim & 65535 in
  let o = base + i * 4 in
  let b0 = (i * 4 < rem) ? (r(s, o) & 255) : 0 in
  let b1 = (i * 4 + 1 < rem) ? (r(s, o + 1) & 255) : 0 in
  let b2 = (i * 4 + 2 < rem) ? (r(s, o + 2) & 255) : 0 in
  let b3 = (i * 4 + 3 < rem) ? (r(s, o + 3) & 255) : 0 in
  w(s, 740 + i, b0 | (b1 << 8) | (b2 << 16) | shl32(b3, 24));

fn b2_init_h(s:ints, outlen:int, klen:int) -> ints =
  let p0 = outlen | (klen << 8) | (1 << 16) | (1 << 24) in
  let p4 = load_word_le(s, 240, 0, 8) in
  let p5 = load_word_le(s, 240, 1, 8) in
  let p6 = load_word_le(s, 256, 0, 8) in
  let p7 = load_word_le(s, 256, 1, 8) in
  put4(put4(s, 720, r(s, 500) ^ p0, r(s, 501), r(s, 502), r(s, 503)),
               724, r(s, 504) ^ p4, r(s, 505) ^ p5, r(s, 506) ^ p6, r(s, 507) ^ p7);

fn b2_hash_2blk(s:ints, mlen:int, tbase:int) -> ints =
  let sa = b2_compress(iterate(b2_load_msg_step, 16, s, 64), tbase + 64, 0) in
  b2_compress(iterate(b2_load_msg_step, 16, sa, (64 << 16) | (mlen - 64)), tbase + mlen, 1);

fn b2_hash_3blk(s:ints, mlen:int, tbase:int) -> ints =
  let sa = b2_compress(iterate(b2_load_msg_step, 16, s, 64), tbase + 64, 0) in
  let sb = b2_compress(iterate(b2_load_msg_step, 16, sa, (64 << 16) | 64), tbase + 128, 0) in
  b2_compress(iterate(b2_load_msg_step, 16, sb, (128 << 16) | (mlen - 128)), tbase + mlen, 1);

// Supports messages 0..192 bytes (up to 3 full blocks) + optional key block
fn b2_hash_body(s:ints, mlen:int, klen:int, outlen:int) -> ints =
  let s0 = b2_init_h(s, outlen, klen) in
  let s1 = klen > 0
    ? b2_compress(iterate(b2_load_key_blk, 16, s0, klen), 64, mlen == 0 ? 1 : 0)
    : s0 in
  let tbase = klen > 0 ? 64 : 0 in
  let s2 = (klen > 0 && mlen == 0) ? s1 :
    (mlen <= 64
      ? b2_compress(iterate(b2_load_msg_step, 16, s1, mlen), tbase + mlen, 1)
      : (mlen <= 128 ? b2_hash_2blk(s1, mlen, tbase) : b2_hash_3blk(s1, mlen, tbase))) in
  w(s2, 1025, 1);

fn eval_blake2s(s:ints, mlen:int, klen:int, outlen:int) -> ints =
  let s1 = w(s, 1025, 0) in
  let s2 = (klen < 0 || klen > 32) ? set_err(s1, 1) : s1 in
  let s3 = (r(s2, 1024) == 0 && (outlen <= 0 || outlen > 32)) ? set_err(s2, 2) : s2 in
  r(s3, 1024) == 0 ? b2_hash_body(s3, mlen, klen, outlen) : s3;

// ---------------------------------------------------------------------------
// 2. SipHash-2-4 (exact unsigned 64-bit via (lo32, hi32) pairs)
// ---------------------------------------------------------------------------
fn add64_pair(s:ints, ia:int, ib:int) -> ints =
  let al = r(s, 800 + ia * 2) in
  let ah = r(s, 800 + ia * 2 + 1) in
  let bl = r(s, 800 + ib * 2) in
  let bh = r(s, 800 + ib * 2 + 1) in
  let sl = add32(al, bl) in
  let cy = ult32(sl, al) in
  w(w(s, 800 + ia * 2, sl), 800 + ia * 2 + 1, add32(add32(ah, bh), cy));

fn xor64_pair(s:ints, ia:int, ib:int) -> ints =
  w(w(s, 800 + ia * 2, r(s, 800 + ia * 2) ^ r(s, 800 + ib * 2)),
       800 + ia * 2 + 1, r(s, 800 + ia * 2 + 1) ^ r(s, 800 + ib * 2 + 1));

fn rotl64_idx(s:ints, idx:int, n:int) -> ints =
  let lo = r(s, 800 + idx * 2) in
  let hi = r(s, 800 + idx * 2 + 1) in
  n == 32
    ? w(w(s, 800 + idx * 2, hi), 800 + idx * 2 + 1, lo)
    : w(w(s, 800 + idx * 2, shl32(lo, n) | shr32(hi, 32 - n)),
           800 + idx * 2 + 1, shl32(hi, n) | shr32(lo, 32 - n));

fn sipround(s:ints, i:int, dummy:int) -> ints =
  let s1 = rotl64_idx(xor64_pair(rotl64_idx(add64_pair(s, 0, 1), 1, 13), 1, 0), 0, 32) in
  let s2 = xor64_pair(rotl64_idx(add64_pair(s1, 2, 3), 3, 16), 3, 2) in
  let s3 = xor64_pair(rotl64_idx(add64_pair(s2, 0, 3), 3, 21), 3, 0) in
  rotl64_idx(xor64_pair(rotl64_idx(add64_pair(s3, 2, 1), 1, 17), 1, 2), 2, 32);

fn sip_xor_m(s:ints, idx:int, ml:int, mh:int) -> ints =
  w(w(s, 800 + idx * 2, r(s, 800 + idx * 2) ^ ml),
       800 + idx * 2 + 1, r(s, 800 + idx * 2 + 1) ^ mh);

fn sip_absorb_block(s:ints, off:int, mlen:int) -> ints =
  let ml = (off < mlen ? (r(s, off) & 255) : 0) |
           (off + 1 < mlen ? ((r(s, off + 1) & 255) << 8) : 0) |
           (off + 2 < mlen ? ((r(s, off + 2) & 255) << 16) : 0) |
           (off + 3 < mlen ? shl32(r(s, off + 3) & 255, 24) : 0) in
  let mh = (off + 4 < mlen ? (r(s, off + 4) & 255) : 0) |
           (off + 5 < mlen ? ((r(s, off + 5) & 255) << 8) : 0) |
           (off + 6 < mlen ? ((r(s, off + 6) & 255) << 16) : 0) |
           (off + 7 < mlen ? shl32(r(s, off + 7) & 255, 24) : 0) in
  let s1 = iterate(sipround, 2, sip_xor_m(s, 3, ml, mh), 0) in
  sip_xor_m(s1, 0, ml, mh);

fn sip_full_step(s:ints, i:int, mlen:int) -> ints =
  sip_absorb_block(s, i * 8, mlen);

fn sip_body(s:ints, mlen:int) -> ints =
  let k0l = load_word_le(s, 200, 0, 16) in
  let k0h = load_word_le(s, 200, 1, 16) in
  let k1l = load_word_le(s, 200, 2, 16) in
  let k1h = load_word_le(s, 200, 3, 16) in
  let s0 = put4(put4(s, 800,
    1886610805 ^ k0l, 1936682341 ^ k0h,
    1852075885 ^ k1l, 1685025377 ^ k1h),
    804,
    1852142177 ^ k0l, 1819895653 ^ k0h,
    2037671283 ^ k1l, 1952801890 ^ k1h) in
  let nfull = mlen / 8 in
  let s1 = iterate(sip_full_step, nfull, s0, mlen) in
  let off = nfull * 8 in
  let tl = (off < mlen ? (r(s1, off) & 255) : 0) |
           (off + 1 < mlen ? ((r(s1, off + 1) & 255) << 8) : 0) |
           (off + 2 < mlen ? ((r(s1, off + 2) & 255) << 16) : 0) |
           (off + 3 < mlen ? shl32(r(s1, off + 3) & 255, 24) : 0) in
  let th = (off + 4 < mlen ? (r(s1, off + 4) & 255) : 0) |
           (off + 5 < mlen ? ((r(s1, off + 5) & 255) << 8) : 0) |
           (off + 6 < mlen ? ((r(s1, off + 6) & 255) << 16) : 0) |
           shl32(mlen & 255, 24) in
  let s2 = iterate(sipround, 2, sip_xor_m(s1, 3, tl, th), 0) in
  let s3 = sip_xor_m(s2, 0, tl, th) in
  let s4 = w(s3, 804, r(s3, 804) ^ 255) in
  let s5 = iterate(sipround, 4, s4, 0) in
  let ol = r(s5, 800) ^ r(s5, 802) ^ r(s5, 804) ^ r(s5, 806) in
  let oh = r(s5, 801) ^ r(s5, 803) ^ r(s5, 805) ^ r(s5, 807) in
  w(w(w(s5, 816, ol), 817, oh), 1026, 1);

fn eval_siphash(s:ints, mlen:int, klen:int) -> ints =
  let s1 = w(s, 1026, 0) in
  let s2 = klen != 16 ? set_err(s1, 3) : s1 in
  let s3 = (r(s2, 1024) == 0 && mlen < 0) ? set_err(s2, 4) : s2 in
  r(s3, 1024) == 0 ? sip_body(s3, mlen) : s3;

// ---------------------------------------------------------------------------
// Test vector writers
// ---------------------------------------------------------------------------
fn put_abc(s:ints) -> ints = w(w(w(s, 0, 97), 1, 98), 2, 99);
fn seq_step(s:ints, i:int, base:int) -> ints = w(s, base + i, i & 255);
fn put_seq(s:ints, base:int, n:int) -> ints = iterate(seq_step, n, s, base);

fn put_pers(s:ints) -> ints =
  put4(put4(s, 256, 103, 115, 45, 112), 260, 117, 114, 101, 33); // "gs-pure!"
fn put_salt(s:ints) -> ints =
  put4(put4(s, 240, 49, 50, 51, 52), 244, 53, 54, 55, 56); // "12345678"

fn save_h_step(s:ints, i:int, dummy:int) -> ints = w(s, 340 + i, r(s, 720 + i));
fn save_h(s:ints) -> ints = iterate(save_h_step, 8, s, 0);

fn chk(s:ints, num:int, slot:int, expect:int) -> ints =
  w(s, 7943 + num, r(s, slot) == expect ? 1 : 0);

fn chk_sip(s:ints, num:int, mlen:int, el:int, eh:int) -> ints =
  let sa = eval_siphash(put_seq(put_seq(reset_io(s), 200, 16), 0, mlen), mlen, 16) in
  w(sa, 7943 + num, (r(sa, 816) == el && r(sa, 817) == eh) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1..10: BLAKE2s RFC 7693 vectors & constant-time MAC compare
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  let s1  = eval_blake2s(reset_io(s), 0, 0, 32) in
  let c1  = chk(ct_eq_words(put4(put4(s1, 300, 813310313, -1803513735, -803139103, 2085238082), 304, 1219908895, 514171180, -49470181, -101789666), 720, 300, 8), 1, 1028, 1) in
  let c2  = chk(c1, 2, 1024, 0) in
  let s3  = eval_blake2s(put_abc(reset_io(c2)), 3, 0, 32) in
  let c3  = chk(ct_eq_words(put4(put4(s3, 300, -1939960752, -501973966, -1557420063, 793111374), 304, 545998135, 691721886, 1285265741, -2108070010), 720, 300, 8), 3, 1028, 1) in
  let c4  = chk(c3, 4, 720, -1939960752) in
  let s5  = eval_blake2s(put_seq(put_abc(reset_io(c4)), 200, 32), 3, 32, 32) in
  let c5  = chk(ct_eq_words(put4(put4(s5, 300, 636977570, -1486272139, 922678786, 2098944508), 304, 1265534703, -834791568, 482357056, 1701530886), 720, 300, 8), 5, 1028, 1) in
  let s6  = eval_blake2s(put_seq(reset_io(c5), 0, 128), 128, 0, 32) in
  let c6  = chk(ct_eq_words(put4(put4(s6, 300, -562583521, 429729127, 875182726, 714524348), 304, -1073994453, 2127412828, -1558212642, -1767405466), 720, 300, 8), 6, 1028, 1) in
  let s7  = eval_blake2s(put_abc(reset_io(c6)), 3, 0, 16) in
  let c7  = chk(ct_eq_words(put4(s7, 300, 288901546, -1194910309, -3097988, -1362100014), 720, 300, 4), 7, 1028, 1) in
  let s8  = eval_blake2s(put_pers(put_salt(put_abc(reset_io(c7)))), 3, 0, 32) in
  let c8  = chk(ct_eq_words(put4(put4(s8, 300, 1218600740, 1711871096, -414328687, 1940406215), 304, -755764497, 248791340, 559592152, 1024489995), 720, 300, 8), 8, 1028, 1) in
  let c9  = chk(ct_eq_words(save_h(c8), 720, 340, 8), 9, 1028, 1) in
  chk(ct_eq_words(flip_slot(c9, 340), 720, 340, 8), 10, 1028, 0);

fn flip_slot(s:ints, idx:int) -> ints = w(s, idx, r(s, idx) ^ 1);

// ---------------------------------------------------------------------------
// Checks 11..20: BLAKE2s negative/error guards & tamper checks
// ---------------------------------------------------------------------------
fn run_c11_c20(s:ints) -> ints =
  let c11 = chk(ct_eq_words(flip_slot(save_h(s), 347), 720, 340, 8), 11, 1028, 0) in
  let c12 = chk(eval_blake2s(reset_io(c11), 3, 33, 32), 12, 1024, 1) in
  let c13 = chk(eval_blake2s(reset_io(c12), 3, -1, 32), 13, 1024, 1) in
  let c14 = chk(eval_blake2s(reset_io(c13), 3, 0, 0), 14, 1024, 2) in
  let c15 = chk(eval_blake2s(reset_io(c14), 3, 0, 33), 15, 1024, 2) in
  let c16 = chk(eval_blake2s(reset_io(c15), 3, 0, -5), 16, 1024, 2) in
  let s17 = save_h(eval_blake2s(put_abc(reset_io(c16)), 3, 0, 32)) in
  let c17 = chk(ct_eq_words(eval_blake2s(put_abc(reset_io(s17)), 3, 0, 32), 720, 340, 8), 17, 1028, 1) in
  let s18 = save_h(eval_blake2s(put_seq(put_abc(reset_io(c17)), 200, 32), 3, 32, 32)) in
  let c18 = chk(ct_eq_words(eval_blake2s(w(put_seq(put_abc(reset_io(s18)), 200, 32), 200, 1), 3, 32, 32), 720, 340, 8), 18, 1028, 0) in
  let s19 = save_h(eval_blake2s(put_salt(put_abc(reset_io(c18))), 3, 0, 32)) in
  let c19 = chk(ct_eq_words(eval_blake2s(w(put_salt(put_abc(reset_io(s19))), 240, 0), 3, 0, 32), 720, 340, 8), 19, 1028, 0) in
  let s20 = save_h(eval_blake2s(put_pers(put_abc(reset_io(c19))), 3, 0, 32)) in
  chk(ct_eq_words(eval_blake2s(w(put_pers(put_abc(reset_io(s20))), 256, 0), 3, 0, 32), 720, 340, 8), 20, 1028, 0);

// ---------------------------------------------------------------------------
// Checks 21..30: SipHash-2-4 official Aumasson/Bernstein vectors
// ---------------------------------------------------------------------------
fn run_c21_c30(s:ints) -> ints =
  let c21 = chk_sip(s,   21,  0, -586281423, 1919933255) in
  let c22 = chk_sip(c21, 22,  1, -1814272003, 1962424773) in
  let c23 = chk_sip(c22, 23,  2, -643215526, 225214473) in
  let c24 = chk_sip(c23, 24,  7, -1962815177, -1425932043) in
  let c25 = chk_sip(c24, 25,  8, -1701632926, -1812597383) in
  let c26 = chk_sip(c25, 26,  9, 195683504,  -1644133665) in
  let c27 = chk_sip(c26, 27, 14, -1904545042, -148649328) in
  let c28 = chk_sip(c27, 28, 15, 1237206501, -1591096735) in
  let c29 = chk_sip(c28, 29, 16, 1472371675, 1059769471) in
  chk_sip(c29, 30, 20, 446885528, -1093247758);

// ---------------------------------------------------------------------------
// Checks 31..40: SipHash-2-4 error guards, CT compare, avalanche
// ---------------------------------------------------------------------------
fn save_sip(s:ints) -> ints =
  w(w(s, 1029, r(s, 816)), 1030, r(s, 817));

fn run_c31_c40(s:ints) -> ints =
  let c31 = chk(eval_siphash(reset_io(s), 4, 15), 31, 1024, 3) in
  let c32 = chk(eval_siphash(reset_io(c31), 4, 17), 32, 1024, 3) in
  let c33 = chk(eval_siphash(reset_io(c32), 4, 0), 33, 1024, 3) in
  let c34 = chk(eval_siphash(reset_io(c33), -1, 16), 34, 1024, 4) in
  let s35 = save_sip(eval_siphash(put_seq(put_seq(reset_io(c34), 200, 16), 0, 15), 15, 16)) in
  let c35 = chk(ct_eq_words(s35, 816, 1029, 2), 35, 1028, 1) in
  let c36 = chk(ct_eq_words(flip_slot(c35, 1029), 816, 1029, 2), 36, 1028, 0) in
  let c37 = chk(ct_eq_words(flip_slot(save_sip(c36), 1030), 816, 1029, 2), 37, 1028, 0) in
  let s38 = eval_siphash(w(put_seq(put_seq(reset_io(c37), 200, 16), 0, 15), 0, 1), 15, 16) in
  let c38 = chk(ct_eq_words(s38, 816, 1029, 2), 38, 1028, 0) in
  let s39 = eval_siphash(w(put_seq(put_seq(reset_io(c38), 200, 16), 0, 15), 200, 1), 15, 16) in
  let c39 = chk(ct_eq_words(s39, 816, 1029, 2), 39, 1028, 0) in
  let s40 = eval_siphash(put_seq(put_seq(reset_io(c39), 200, 16), 0, 15), 15, 16) in
  w(s40, 7943 + 40, (r(s40, 816) == 1237206501 && r(s40, 817) == -1591096735) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1112296275);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c21_c30(run_c11_c20(run_c1_c10(
      init_b2_sigma(init_b2_iv(zero_range(s, 7936, 48))))))), 0));
