// Standalone Pure-GS Zero-Libc LZ4 Frame Format v1.6.x + LZ4 Block Codec + XXH32 Gate
// Subsystem: selfhost-pure-gs/integrations/lz4-frame-pure-gs/lz4_frame_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Strict single-use linear `s:ints` (zero recursion, refcount == 1 per `ints` binding,
// reads and branches happen only on function parameters `s:ints`).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : raw input / frame byte buffer
//   s[1024..2047] : compressed / encoded frame byte buffer
//   s[2048..3071] : decompressed / round-trip byte buffer
//   s[3072..3199] : XXH32 & LZ4 codec state / decoded header registers
//   s[7936..7943] : gate summary (overall_ok, passed, total, last_fail,
//                                 xxh_ok, hdr_ok, blk_ok, magic=0x4C5A3446)
//   s[7944..7977] : per-check PASS(1)/FAIL(0) flags for checks 1..34

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(copy_step, n, s, src, dst);

fn fill_step(s:ints, i:int, base:int, val:int) -> ints = w(s, base + i, val);
fn fill_range(s:ints, base:int, n:int, val:int) -> ints =
  n <= 0 ? s : iterate(fill_step, n, s, base, val);

fn pack_u32(lo:int, hi:int) -> int =
  let base = ((hi & 32767) << 16) | (lo & 65535) in
  (hi & 32768) != 0 ? (base - 2147483647 - 1) : base;

fn lo16(x:int) -> int = x & 65535;
fn hi16(x:int) -> int = (x >> 16) & 65535;

fn add32(a:int, b:int) -> int =
  let l = lo16(a) + lo16(b) in
  let h = hi16(a) + hi16(b) + (l >> 16) in
  pack_u32(l & 65535, h & 65535);

fn sub32(a:int, b:int) -> int =
  let l = lo16(a) - lo16(b) in
  let br = l < 0 ? 1 : 0 in
  pack_u32(l & 65535, (hi16(a) - hi16(b) - br) & 65535);

fn shr32(x:int, n:int) -> int =
  n <= 0 ? x :
  n >= 32 ? 0 :
  ((x >> 1) & 2147483647) >> (n - 1);

fn rotl32(x:int, n:int) -> int =
  n <= 0 ? x :
  n >= 32 ? x :
  let y = (x << n) | shr32(x, 32 - n) in
  pack_u32(lo16(y), hi16(y));

fn xor32(a:int, b:int) -> int =
  let y = a ^ b in
  pack_u32(lo16(y), hi16(y));

fn mul32(a:int, b:int) -> int =
  let a0 = a & 255 in
  let a1 = (a >> 8) & 255 in
  let a2 = (a >> 16) & 255 in
  let a3 = (a >> 24) & 255 in
  let b0 = b & 255 in
  let b1 = (b >> 8) & 255 in
  let b2 = (b >> 16) & 255 in
  let b3 = (b >> 24) & 255 in
  let p0 = a0 * b0 in
  let p1 = a0 * b1 + a1 * b0 + (p0 >> 8) in
  let p2 = a0 * b2 + a1 * b1 + a2 * b0 + (p1 >> 8) in
  let p3 = a0 * b3 + a1 * b2 + a2 * b1 + a3 * b0 + (p2 >> 8) in
  pack_u32((p0 & 255) | ((p1 & 255) << 8), (p2 & 255) | ((p3 & 255) << 8));

fn u8(s:ints, off:int) -> int = r(s, off) & 255;

fn read_le16(s:ints, off:int) -> int =
  u8(s, off) | (u8(s, off + 1) << 8);

fn read_le32(s:ints, off:int) -> int =
  let lo = u8(s, off) | (u8(s, off + 1) << 8) in
  let hi = u8(s, off + 2) | (u8(s, off + 3) << 8) in
  pack_u32(lo, hi);

fn write_le32(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, v & 255) in
  let s2 = w(s1, off + 1, (v >> 8) & 255) in
  let s3 = w(s2, off + 2, (v >> 16) & 255) in
  w(s3, off + 3, (v >> 24) & 255);

// ---------------------------------------------------------------------------
// XXH32
// ---------------------------------------------------------------------------
fn xxh_p1() -> int = -1640531535;
fn xxh_p2() -> int = -2048144777;
fn xxh_p3() -> int = -1028477379;
fn xxh_p4() -> int = 668265263;
fn xxh_p5() -> int = 374761393;

fn xxh_round(acc:int, lane:int) -> int =
  mul32(rotl32(add32(acc, mul32(lane, xxh_p2())), 13), xxh_p1());

fn xxh_avalanche(h:int) -> int =
  let h1 = mul32(xor32(h, shr32(h, 15)), xxh_p2()) in
  let h2 = mul32(xor32(h1, shr32(h1, 13)), xxh_p3()) in
  xor32(h2, shr32(h2, 16));

fn xxh_upd_lane(s:ints, slot:int, off:int) -> ints =
  w(s, slot, xxh_round(r(s, slot), read_le32(s, off)));

fn xxh_stripe_step(s:ints, i:int, base:int) -> ints =
  let p = base + i * 16 in
  let s1 = xxh_upd_lane(s, 3072, p) in
  let s2 = xxh_upd_lane(s1, 3073, p + 4) in
  let s3 = xxh_upd_lane(s2, 3074, p + 8) in
  let s4 = xxh_upd_lane(s3, 3075, p + 12) in
  w(s4, 3077, p + 16);

fn xxh_tail4_step(s:ints, i:int, base:int) -> ints =
  let p = r(s, 3077) in
  let h = mul32(rotl32(add32(r(s, 3076), mul32(read_le32(s, p), xxh_p3())), 17), xxh_p4()) in
  w(w(s, 3076, h), 3077, p + 4);

fn xxh_tail1_step(s:ints, i:int, base:int) -> ints =
  let p = r(s, 3077) in
  let h = mul32(rotl32(add32(r(s, 3076), mul32(u8(s, p), xxh_p5())), 11), xxh_p1()) in
  w(w(s, 3076, h), 3077, p + 1);

fn xxh_merge_stripes(s:ints) -> ints =
  let h = add32(add32(rotl32(r(s, 3072), 1), rotl32(r(s, 3073), 7)),
                add32(rotl32(r(s, 3074), 12), rotl32(r(s, 3075), 18))) in
  w(s, 3076, h);

fn xxh_init_ge16(s:ints, base:int, nstripes:int, seed:int) -> ints =
  let s1 = w(s, 3072, add32(add32(seed, xxh_p1()), xxh_p2())) in
  let s2 = w(s1, 3073, add32(seed, xxh_p2())) in
  let s3 = w(s2, 3074, seed) in
  let s4 = w(s3, 3075, sub32(seed, xxh_p1())) in
  let s5 = w(s4, 3077, base) in
  xxh_merge_stripes(iterate(xxh_stripe_step, nstripes, s5, base));

fn xxh_add_len(s:ints, len:int) -> ints =
  w(s, 3076, add32(r(s, 3076), len));

fn xxh_do_tail4(s:ints, base:int, len:int) -> ints =
  let n4 = (len - (r(s, 3077) - base)) / 4 in
  n4 > 0 ? iterate(xxh_tail4_step, n4, s, base) : s;

fn xxh_do_tail1(s:ints, base:int, len:int) -> ints =
  let rem = len - (r(s, 3077) - base) in
  rem > 0 ? iterate(xxh_tail1_step, rem, s, base) : s;

fn xxh_do_avalanche(s:ints) -> ints =
  w(s, 3076, xxh_avalanche(r(s, 3076)));

fn xxh32_run(s:ints, base:int, len:int, seed:int) -> ints =
  let s0 = len >= 16 ? xxh_init_ge16(s, base, len / 16, seed)
                     : w(w(s, 3076, add32(seed, xxh_p5())), 3077, base) in
  let s1 = xxh_add_len(s0, len) in
  let s2 = xxh_do_tail4(s1, base, len) in
  let s3 = xxh_do_tail1(s2, base, len) in
  xxh_do_avalanche(s3);

fn xxh32_hc(h:int) -> int = (h >> 8) & 255;

// ---------------------------------------------------------------------------
// LZ4 Frame Header v1.6.x
// ---------------------------------------------------------------------------
fn lz4_magic() -> int = 407708164;

fn lz4_bd_max_bytes(bsize:int) -> int =
  bsize == 4 ? 65536 :
  bsize == 5 ? 262144 :
  bsize == 6 ? 1048576 :
  bsize == 7 ? 4194304 : 0;

fn lz4_hdr_fail(s:ints, code:int) -> ints =
  w(w(s, 3080, 0), 3081, code);

fn lz4_hdr_check_hc(s:ints, base:int, flg:int, bd:int, hdr_len:int) -> ints =
  let has_cs = (flg >> 3) & 1 in
  let has_di = flg & 1 in
  let hc_got = u8(s, base + hdr_len - 1) in
  let hc_exp = xxh32_hc(r(s, 3076)) in
  hc_got != hc_exp ? lz4_hdr_fail(s, 7) :
  let di_off = base + 6 + (has_cs == 1 ? 8 : 0) in
  let cs_lo = has_cs == 1 ? read_le32(s, base + 6) : 0 in
  let cs_hi = has_cs == 1 ? read_le32(s, base + 10) : 0 in
  let di = has_di == 1 ? read_le32(s, di_off) : 0 in
  let s1 = w(s, 3080, 1) in
  let s2 = w(s1, 3081, 0) in
  let s3 = w(s2, 3082, hdr_len) in
  let s4 = w(s3, 3083, (flg >> 5) & 1) in
  let s5 = w(s4, 3084, (flg >> 4) & 1) in
  let s6 = w(s5, 3085, has_cs) in
  let s7 = w(s6, 3086, (flg >> 2) & 1) in
  let s8 = w(s7, 3087, has_di) in
  let s9 = w(s8, 3088, lz4_bd_max_bytes((bd >> 4) & 7)) in
  let s10 = w(s9, 3089, cs_lo) in
  let s11 = w(s10, 3090, cs_hi) in
  w(s11, 3091, di);

fn lz4_hdr_finish(s:ints, base:int, flg:int, bd:int, hdr_len:int) -> ints =
  lz4_hdr_check_hc(xxh32_run(s, base + 4, hdr_len - 5, 0), base, flg, bd, hdr_len);

fn lz4_parse_header(s:ints, base:int, len:int) -> ints =
  len < 7 ? lz4_hdr_fail(s, 1) :
  read_le32(s, base) != lz4_magic() ? lz4_hdr_fail(s, 2) :
  let flg = u8(s, base + 4) in
  let bd = u8(s, base + 5) in
  ((flg >> 6) & 3) != 1 ? lz4_hdr_fail(s, 3) :
  (flg & 2) != 0 ? lz4_hdr_fail(s, 4) :
  (bd & 143) != 0 ? lz4_hdr_fail(s, 5) :
  lz4_bd_max_bytes((bd >> 4) & 7) == 0 ? lz4_hdr_fail(s, 6) :
  let hdr_len = 7 + (((flg >> 3) & 1) * 8) + ((flg & 1) * 4) in
  len < hdr_len ? lz4_hdr_fail(s, 1) :
  lz4_hdr_finish(s, base, flg, bd, hdr_len);

// ---------------------------------------------------------------------------
// LZ4 Block Decoder
// ---------------------------------------------------------------------------
fn dec_err(s:ints, code:int) -> ints =
  w(w(w(s, 3100, 0), 3101, code), 3107, 1);

fn ext_len_adv(s:ints, sp:int, b:int, acc:int) -> ints =
  let s1 = w(w(s, 3102, sp + 1), 3108, acc) in
  b < 255 ? w(s1, 3109, 1) : s1;

fn ext_len_step(s:ints, i:int) -> ints =
  r(s, 3107) == 1 || r(s, 3109) == 1 ? s :
  let sp = r(s, 3102) in
  sp >= r(s, 3103) ? dec_err(s, 1) :
  let b = u8(s, sp) in
  let acc = r(s, 3108) + b in
  acc > 65536 ? dec_err(s, 2) :
  ext_len_adv(s, sp, b, acc);

fn dec_ext_finalize(s:ints) -> ints =
  r(s, 3107) == 1 ? s :
  r(s, 3109) == 0 ? dec_err(s, 2) : s;

fn dec_read_ext(s:ints, init_len:int) -> ints =
  init_len < 15 ? w(s, 3108, init_len) :
  dec_ext_finalize(iterate(ext_len_step, 16, w(w(s, 3108, init_len), 3109, 0)));

fn lit_copy_step(s:ints, i:int) -> ints =
  let sp = r(s, 3102) in
  let dp = r(s, 3104) in
  w(w(w(s, dp, u8(s, sp)), 3102, sp + 1), 3104, dp + 1);

fn match_copy_step(s:ints, i:int, off:int) -> ints =
  let dp = r(s, 3104) in
  w(w(s, dp, u8(s, dp - off)), 3104, dp + 1);

fn dec_match_exec(s:ints, off:int) -> ints =
  r(s, 3107) == 1 ? s :
  let mlen = r(s, 3108) + 4 in
  r(s, 3104) + mlen > r(s, 3106) ? dec_err(s, 2) :
  iterate(match_copy_step, mlen, s, off);

fn dec_match_part(s:ints, tok:int) -> ints =
  r(s, 3107) == 1 ? s :
  let sp = r(s, 3102) in
  let se = r(s, 3103) in
  sp == se ? w(s, 3107, 1) :
  sp + 2 > se ? dec_err(s, 1) :
  let off = read_le16(s, sp) in
  off == 0 ? dec_err(s, 3) :
  off > (r(s, 3104) - r(s, 3105)) ? dec_err(s, 4) :
  dec_match_exec(dec_read_ext(w(s, 3102, sp + 2), tok & 15), off);

fn dec_seq_body(s:ints, tok:int) -> ints =
  r(s, 3107) == 1 ? s :
  let llen = r(s, 3108) in
  r(s, 3102) + llen > r(s, 3103) ? dec_err(s, 1) :
  r(s, 3104) + llen > r(s, 3106) ? dec_err(s, 2) :
  dec_match_part(llen > 0 ? iterate(lit_copy_step, llen, s) : s, tok);

fn dec_seq_step(s:ints, i:int) -> ints =
  r(s, 3107) == 1 ? s :
  let sp = r(s, 3102) in
  sp >= r(s, 3103) ? w(s, 3107, 1) :
  let tok = u8(s, sp) in
  dec_seq_body(dec_read_ext(w(s, 3102, sp + 1), (tok >> 4) & 15), tok);

fn dec_finalize(s:ints) -> ints =
  r(s, 3100) == 1 && r(s, 3102) != r(s, 3103) ? dec_err(s, 1) : s;

fn lz4_block_decode(s:ints, src_off:int, src_len:int, dst_off:int, dst_cap:int) -> ints =
  src_len < 0 || dst_cap < 0 ? dec_err(s, 1) :
  src_len == 0 ? w(w(w(w(w(s, 3100, 1), 3101, 0), 3104, dst_off), 3105, dst_off), 3107, 1) :
  let s1 = w(s, 3100, 1) in
  let s2 = w(s1, 3101, 0) in
  let s3 = w(s2, 3102, src_off) in
  let s4 = w(s3, 3103, src_off + src_len) in
  let s5 = w(s4, 3104, dst_off) in
  let s6 = w(s5, 3105, dst_off) in
  let s7 = w(s6, 3106, dst_off + dst_cap) in
  let s8 = w(s7, 3107, 0) in
  dec_finalize(iterate(dec_seq_step, src_len + 1, s8));

// ---------------------------------------------------------------------------
// LZ4 Block Encoder
// ---------------------------------------------------------------------------
fn emit_byte(s:ints, b:int) -> ints =
  let dp = r(s, 3120) in
  dp >= r(s, 3124) ? w(s, 3127, 0) : w(w(s, dp, b & 255), 3120, dp + 1);

fn emit_ext_step(s:ints, i:int, rem_slot:int) -> ints =
  let rem = r(s, rem_slot) in
  rem < 255 ? s : w(emit_byte(s, 255), rem_slot, rem - 255);

fn emit_ext_tail(s:ints) -> ints =
  emit_byte(s, r(s, 3128));

fn emit_ext_len(s:ints, extra:int) -> ints =
  extra < 0 ? s :
  emit_ext_tail(iterate(emit_ext_step, 8, w(s, 3128, extra), 3128));

fn emit_lit_range_step(s:ints, i:int, base:int) -> ints =
  emit_byte(s, u8(s, base + i));

fn emit_tail_lits(s:ints, lstart:int, rem:int) -> ints =
  rem <= 0 ? s :
  let thi = rem >= 15 ? 15 : rem in
  let s1 = emit_byte(s, thi << 4) in
  let s2 = rem >= 15 ? emit_ext_len(s1, rem - 15) : s1 in
  iterate(emit_lit_range_step, rem, s2, lstart);

fn emit_literals_only(s:ints, src_off:int, src_len:int, dst_off:int, dst_cap:int) -> ints =
  let s1 = w(w(w(w(s, 3120, dst_off), 3124, dst_off + dst_cap), 3127, 1), 3128, 0) in
  emit_tail_lits(s1, src_off, src_len);

fn match_len_step(s:ints, i:int, pos:int, off:int, end_p:int) -> ints =
  r(s, 3129) == 1 ? s :
  (pos + i >= end_p) ? w(s, 3129, 1) :
  u8(s, pos + i) == u8(s, pos + i - off) ? w(s, 3130, r(s, 3130) + 1) : w(s, 3129, 1);

fn try_offset_upd(s:ints, off:int) -> ints =
  let ml = r(s, 3130) in
  ml >= 4 && ml > r(s, 3126) ? w(w(s, 3125, off), 3126, ml) : s;

fn try_offset_step(s:ints, i:int, pos:int, base:int, end_p:int) -> ints =
  let off = i + 1 in
  pos - off < base ? s :
  u8(s, pos) != u8(s, pos - off) ? s :
  try_offset_upd(iterate(match_len_step, 128, w(w(s, 3129, 0), 3130, 0), pos, off, end_p), off);

fn emit_seq(s:ints, lstart:int, llen:int, off:int, mlen:int) -> ints =
  let thi = llen >= 15 ? 15 : llen in
  let tlo = (mlen - 4) >= 15 ? 15 : (mlen - 4) in
  let s1 = emit_byte(s, (thi << 4) | tlo) in
  let s2 = llen >= 15 ? emit_ext_len(s1, llen - 15) : s1 in
  let s3 = llen > 0 ? iterate(emit_lit_range_step, llen, s2, lstart) : s2 in
  let s4 = w(emit_byte(emit_byte(s3, off & 255), (off >> 8) & 255), 3128, 0) in
  (mlen - 4) >= 15 ? emit_ext_len(s4, mlen - 19) : s4;

fn enc_loop_apply(s:ints, pos:int) -> ints =
  let ml = r(s, 3126) in
  let off = r(s, 3125) in
  ml >= 4 ?
    w(w(emit_seq(s, r(s, 3122), pos - r(s, 3122), off, ml), 3121, pos + ml), 3122, pos + ml)
  : w(s, 3121, pos + 1);

fn enc_loop_step(s:ints, i:int, base:int, end_p:int) -> ints =
  let pos = r(s, 3121) in
  pos >= end_p ? s :
  pos + 4 > end_p ? w(s, 3121, pos + 1) :
  let max_off = (pos - base) > 16 ? 16 : (pos - base) in
  let s1 = w(w(s, 3125, 0), 3126, 0) in
  enc_loop_apply(max_off > 0 ? iterate(try_offset_step, max_off, s1, pos, base, end_p) : s1, pos);

fn enc_finish(s:ints, end_p:int) -> ints =
  emit_tail_lits(s, r(s, 3122), end_p - r(s, 3122));

fn lz4_block_encode(s:ints, src_off:int, src_len:int, dst_off:int, dst_cap:int) -> ints =
  let s1 = w(w(w(w(w(s, 3120, dst_off), 3121, src_off), 3122, src_off), 3124, dst_off + dst_cap), 3127, 1) in
  src_len == 0 ? s1 :
  enc_finish(iterate(enc_loop_step, src_len, s1, src_off, src_off + src_len), src_off + src_len);

// ---------------------------------------------------------------------------
// Full LZ4 Frame Encode / Decode
// ---------------------------------------------------------------------------
fn fr_enc_tail(s:ints, src_off:int, src_len:int, dst_off:int, blk_dat_off:int) -> ints =
  let csize = r(s, 3120) - blk_dat_off in
  let s1 = write_le32(s, blk_dat_off - 4, csize) in
  let s2 = xxh32_run(s1, blk_dat_off, csize, 0) in
  let bc_off = blk_dat_off + csize in
  let s3 = write_le32(s2, bc_off, r(s2, 3076)) in
  let s4 = write_le32(s3, bc_off + 4, 0) in
  let s5 = xxh32_run(s4, src_off, src_len, 0) in
  let s6 = write_le32(s5, bc_off + 8, r(s5, 3076)) in
  w(s6, 3140, (bc_off + 12) - dst_off);

fn fr_enc_hdr_hc(s:ints, dst_off:int) -> ints =
  w(s, dst_off + 14, xxh32_hc(r(s, 3076)));

fn lz4_frame_encode(s:ints, src_off:int, src_len:int, dst_off:int, dst_cap:int) -> ints =
  let s1 = write_le32(s, dst_off, lz4_magic()) in
  let s2 = w(w(s1, dst_off + 4, 124), dst_off + 5, 64) in
  let s3 = write_le32(write_le32(s2, dst_off + 6, src_len), dst_off + 10, 0) in
  let s4 = fr_enc_hdr_hc(xxh32_run(s3, dst_off + 4, 10, 0), dst_off) in
  let s5 = lz4_block_encode(s4, src_off, src_len, dst_off + 19, dst_cap - 31) in
  fr_enc_tail(s5, src_off, src_len, dst_off, dst_off + 19);

fn fr_fail(s:ints, code:int) -> ints = w(w(s, 3141, 0), 3142, code);

fn fr_dec_cc_check(s:ints, p_cc:int, dlen:int) -> ints =
  r(s, 3076) != read_le32(s, p_cc) ? fr_fail(s, 8) :
  w(w(w(s, 3141, 1), 3142, 0), 3143, dlen);

fn fr_dec_after_blk(s:ints, f_off:int, f_len:int, out_off:int, p_em:int) -> ints =
  r(s, 3100) != 1 ? fr_fail(s, 5) :
  let dlen = r(s, 3104) - out_off in
  (p_em + 4 > f_off + f_len) ? fr_fail(s, 2) :
  read_le32(s, p_em) != 0 ? fr_fail(s, 6) :
  (r(s, 3085) == 1 && (r(s, 3089) != dlen || r(s, 3090) != 0)) ? fr_fail(s, 7) :
  r(s, 3086) == 0 ? w(w(w(s, 3141, 1), 3142, 0), 3143, dlen) :
  (p_em + 8 > f_off + f_len) ? fr_fail(s, 2) :
  fr_dec_cc_check(xxh32_run(s, out_off, dlen, 0), p_em + 4, dlen);

fn fr_dec_run_blk(s:ints, f_off:int, f_len:int, out_off:int, out_cap:int, p_dat:int, bsize:int, is_uncomp:int) -> ints =
  let has_bc = r(s, 3084) in
  let p_em = p_dat + bsize + (has_bc == 1 ? 4 : 0) in
  (has_bc == 1 && r(s, 3076) != read_le32(s, p_dat + bsize)) ? fr_fail(s, 4) :
  let s1 = is_uncomp == 1 ?
    (bsize > out_cap ? w(s, 3100, 0) : w(w(copy_range(s, p_dat, out_off, bsize), 3100, 1), 3104, out_off + bsize))
    : lz4_block_decode(s, p_dat, bsize, out_off, out_cap) in
  fr_dec_after_blk(s1, f_off, f_len, out_off, p_em);

fn lz4_frame_decode_body(s:ints, f_off:int, f_len:int, out_off:int, out_cap:int, pos:int) -> ints =
  pos + 4 > f_off + f_len ? fr_fail(s, 2) :
  let raw_bs = read_le32(s, pos) in
  let is_uncomp = (raw_bs & (-2147483647 - 1)) != 0 ? 1 : 0 in
  let bsize = raw_bs & 2147483647 in
  bsize > r(s, 3088) ? fr_fail(s, 3) :
  let p_dat = pos + 4 in
  p_dat + bsize > f_off + f_len ? fr_fail(s, 2) :
  (r(s, 3084) == 1 && p_dat + bsize + 4 > f_off + f_len) ? fr_fail(s, 2) :
  fr_dec_run_blk(r(s, 3084) == 1 ? xxh32_run(s, p_dat, bsize, 0) : s, f_off, f_len, out_off, out_cap, p_dat, bsize, is_uncomp);

fn fr_dec_after_hdr(s:ints, f_off:int, f_len:int, out_off:int, out_cap:int) -> ints =
  r(s, 3080) != 1 ? fr_fail(s, 1) :
  lz4_frame_decode_body(s, f_off, f_len, out_off, out_cap, f_off + r(s, 3082));

fn lz4_frame_decode(s:ints, f_off:int, f_len:int, out_off:int, out_cap:int) -> ints =
  fr_dec_after_hdr(lz4_parse_header(s, f_off, f_len), f_off, f_len, out_off, out_cap);

// ---------------------------------------------------------------------------
// Gate Bookkeeping & Test Fixtures
// ---------------------------------------------------------------------------
fn rec_cnt(s:ints, idx:int, ok:int) -> ints =
  ok == 1 ? w(s, 7937, r(s, 7937) + 1) : w(s, 7939, idx);

fn rec(s:ints, idx:int, ok:int) -> ints =
  rec_cnt(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

fn eq_range_step(s:ints, i:int, a:int, b:int) -> ints =
  u8(s, a + i) != u8(s, b + i) ? w(s, 3150, 0) : s;

fn eq_range(s:ints, a:int, b:int, n:int) -> ints =
  iterate(eq_range_step, n, w(s, 3150, 1), a, b);

fn put_abc(s:ints, base:int) -> ints =
  w(w(w(s, base, 97), base + 1, 98), base + 2, 99);

fn put_16b_step(s:ints, i:int, base:int) -> ints =
  w(s, base + i, i < 9 ? (49 + i) : i == 9 ? 48 : (49 + i - 10));

fn put_pat128_step(s:ints, i:int, b:int) -> ints =
  w(s, b + i, 65 + (i % 4));

fn put_fox43(s:ints, b:int) -> ints =
  let s1 = w(w(w(w(w(w(w(w(w(w(s, b, 84), b+1, 104), b+2, 101), b+3, 32), b+4, 113), b+5, 117), b+6, 105), b+7, 99), b+8, 107), b+9, 32) in
  let s2 = w(w(w(w(w(w(w(w(w(w(s1, b+10, 98), b+11, 114), b+12, 111), b+13, 119), b+14, 110), b+15, 32), b+16, 102), b+17, 111), b+18, 120), b+19, 32) in
  let s3 = w(w(w(w(w(w(w(w(w(w(s2, b+20, 106), b+21, 117), b+22, 109), b+23, 112), b+24, 115), b+25, 32), b+26, 111), b+27, 118), b+28, 101), b+29, 114) in
  let s4 = w(w(s3, b+30, 32), b+31, 116) in
  w(w(w(w(w(w(w(w(w(w(w(s4, b+32, 104), b+33, 101), b+34, 32), b+35, 108), b+36, 97), b+37, 122), b+38, 121), b+39, 32), b+40, 100), b+41, 111), b+42, 103);

fn mk_min_hdr_hc(s:ints, b:int) -> ints =
  w(s, b + 6, xxh32_hc(r(s, 3076)));

fn mk_min_hdr(s:ints, b:int, flg:int, bd:int) -> ints =
  mk_min_hdr_hc(xxh32_run(w(w(write_le32(s, b, lz4_magic()), b + 4, flg), b + 5, bd), b + 4, 2, 0), b);

// Linear check helpers
fn chk_xxh(s:ints, idx:int, exp:int) -> ints =
  rec(s, idx, r(s, 3076) == exp ? 1 : 0);

fn chk_hc(s:ints, idx:int, exp:int) -> ints =
  rec(s, idx, xxh32_hc(r(s, 3076)) == exp ? 1 : 0);

fn chk_hdr_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 3080) == 0 && r(s, 3081) == exp_err) ? 1 : 0);

fn chk_blk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 3100) == 0 && r(s, 3101) == exp_err) ? 1 : 0);

fn chk_fr_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 3141) == 0 && r(s, 3142) == exp_err) ? 1 : 0);

fn chk_blk_rt(s:ints, idx:int, exp_dp:int) -> ints =
  rec(s, idx, (r(s, 3100) == 1 && r(s, 3104) == exp_dp && r(s, 3150) == 1) ? 1 : 0);

fn chk_fr_rt(s:ints, idx:int, exp_len:int) -> ints =
  rec(s, idx, (r(s, 3141) == 1 && r(s, 3143) == exp_len && r(s, 3150) == 1) ? 1 : 0);

fn chk_grp(s:ints, slot:int, exp_passed:int) -> ints =
  w(s, slot, r(s, 7937) == exp_passed ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1..8: XXH32
// ---------------------------------------------------------------------------
fn run_xxh_checks(s:ints) -> ints =
  let s1 = chk_xxh(xxh32_run(s, 0, 0, 0), 1, 46947589) in
  let s2 = chk_xxh(xxh32_run(put_abc(s1, 0), 0, 3, 0), 2, 852579327) in
  let s3 = chk_xxh(xxh32_run(s2, 0, 3, xxh_p1()), 3, -1582401783) in
  let s4 = chk_xxh(xxh32_run(iterate(put_16b_step, 16, s3, 0), 0, 16, 0), 4, 62869842) in
  let s5 = chk_xxh(xxh32_run(put_fox43(s4, 0), 0, 43, 0), 5, -396450594) in
  let s6 = chk_xxh(xxh32_run(fill_range(s5, 0, 64, 90), 0, 64, 0), 6, 1861192933) in
  let s7 = chk_hc(xxh32_run(w(w(s6, 0, 96), 1, 64), 0, 2, 0), 7, 130) in
  let s8 = chk_xxh(xxh32_run(w(put_abc(s7, 0), 2, 100), 0, 3, 0), 8, -669646574) in
  chk_grp(s8, 7940, 8);

// ---------------------------------------------------------------------------
// Checks 9..18: LZ4 Frame Header v1.6.x
// ---------------------------------------------------------------------------
fn c9_check(s:ints) -> ints =
  rec(s, 9, (r(s, 3080) == 1 && r(s, 3082) == 7 && r(s, 3083) == 1 && r(s, 3088) == 65536) ? 1 : 0);

fn c10_hc(s:ints) -> ints = w(s, 18, xxh32_hc(r(s, 3076)));
fn c10_check(s:ints) -> ints =
  rec(s, 10, (r(s, 3080) == 1 && r(s, 3082) == 19 && r(s, 3088) == 262144 && r(s, 3089) == 1234 && r(s, 3091) == 98765) ? 1 : 0);

fn c11_b(s:ints) -> ints =
  r(s, 3080) == 1 && r(s, 3088) == 1048576 ? lz4_parse_header(mk_min_hdr(s, 0, 96, 112), 0, 7) : w(s, 3080, 0);
fn c11_check(s:ints) -> ints =
  rec(s, 11, (r(s, 3080) == 1 && r(s, 3088) == 4194304) ? 1 : 0);

fn flip_byte(s:ints, off:int) -> ints = w(s, off, r(s, off) ^ 1);

fn run_hdr_checks(s:ints) -> ints =
  let s9 = c9_check(lz4_parse_header(mk_min_hdr(s, 0, 96, 64), 0, 7)) in
  let h10a = write_le32(w(w(write_le32(s9, 0, lz4_magic()), 4, 125), 5, 80), 6, 1234) in
  let h10b = write_le32(write_le32(h10a, 10, 0), 14, 98765) in
  let s10 = c10_check(lz4_parse_header(c10_hc(xxh32_run(h10b, 4, 14, 0)), 0, 19)) in
  let s11 = c11_check(c11_b(lz4_parse_header(mk_min_hdr(s10, 0, 96, 96), 0, 7))) in
  let s12 = chk_hdr_err(lz4_parse_header(write_le32(mk_min_hdr(s11, 0, 96, 64), 0, 407708165), 0, 7), 12, 2) in
  let s13 = chk_hdr_err(lz4_parse_header(mk_min_hdr(s12, 0, 160, 64), 0, 7), 13, 3) in
  let s14 = chk_hdr_err(lz4_parse_header(mk_min_hdr(s13, 0, 98, 64), 0, 7), 14, 4) in
  let s15 = chk_hdr_err(lz4_parse_header(mk_min_hdr(s14, 0, 96, 65), 0, 7), 15, 5) in
  let s16 = chk_hdr_err(lz4_parse_header(mk_min_hdr(s15, 0, 96, 48), 0, 7), 16, 6) in
  let s17 = chk_hdr_err(lz4_parse_header(flip_byte(mk_min_hdr(s16, 0, 96, 64), 6), 0, 7), 17, 7) in
  let s18 = chk_hdr_err(lz4_parse_header(mk_min_hdr(s17, 0, 96, 64), 0, 6), 18, 1) in
  chk_grp(s18, 7941, 18);

// ---------------------------------------------------------------------------
// Checks 19..28: LZ4 Block Codec
// ---------------------------------------------------------------------------
fn c19_check(s:ints) -> ints = rec(s, 19, (r(s, 3100) == 1 && r(s, 3104) == 2048) ? 1 : 0);
fn dec_lit_from_enc(s:ints, cap:int) -> ints = lz4_block_decode(s, 1024, r(s, 3120) - 1024, 2048, cap);
fn c22_check(s:ints) -> ints =
  rec(s, 22, (r(s, 3100) == 1 && r(s, 3104) == 2056 && u8(s, 2052) == 65 && u8(s, 2055) == 68) ? 1 : 0);
fn c25_dec(s:ints) -> ints =
  let cl = r(s, 3120) - 1024 in
  eq_range(lz4_block_decode(w(s, 3151, cl), 1024, cl, 2048, 256), 0, 2048, 128);
fn c25_check(s:ints) -> ints =
  rec(s, 25, (r(s, 3100) == 1 && r(s, 3104) == 2176 && r(s, 3151) < 128 && r(s, 3150) == 1) ? 1 : 0);

fn mk_m24(s:ints) -> ints =
  w(w(w(w(w(w(s, 1024, 31), 1025, 90), 1026, 1), 1027, 0), 1028, 255), 1029, 5);

fn run_blk_checks(s:ints) -> ints =
  let s19 = c19_check(lz4_block_decode(s, 0, 0, 2048, 64)) in
  let s20 = chk_blk_rt(eq_range(dec_lit_from_enc(emit_literals_only(put_abc(s19, 0), 0, 3, 1024, 64), 64), 0, 2048, 3), 20, 2051) in
  let s21 = chk_blk_rt(eq_range(dec_lit_from_enc(emit_literals_only(fill_range(s20, 0, 30, 77), 0, 30, 1024, 64), 64), 0, 2048, 30), 21, 2078) in
  let m22 = w(w(w(w(w(w(w(s21, 1024, 64), 1025, 65), 1026, 66), 1027, 67), 1028, 68), 1029, 4), 1030, 0) in
  let s22 = c22_check(lz4_block_decode(m22, 1024, 7, 2048, 64)) in
  let m23 = w(w(w(w(w(s22, 1024, 31), 1025, 65), 1026, 1), 1027, 0), 1028, 20) in
  let s23 = chk_blk_rt(eq_range(fill_range(lz4_block_decode(m23, 1024, 5, 2048, 64), 0, 40, 65), 0, 2048, 40), 23, 2088) in
  let s24 = chk_blk_rt(eq_range(fill_range(lz4_block_decode(mk_m24(s23), 1024, 6, 2048, 512), 0, 280, 90), 0, 2048, 280), 24, 2328) in
  let s25 = c25_check(c25_dec(lz4_block_encode(iterate(put_pat128_step, 128, s24, 0), 0, 128, 1024, 256))) in
  let m26 = w(w(w(w(s25, 1024, 16), 1025, 65), 1026, 0), 1027, 0) in
  let s26 = chk_blk_err(lz4_block_decode(m26, 1024, 4, 2048, 64), 26, 3) in
  let m27 = w(w(w(w(s26, 1024, 16), 1025, 65), 1026, 5), 1027, 0) in
  let s27 = chk_blk_err(lz4_block_decode(m27, 1024, 4, 2048, 64), 27, 4) in
  let s28 = chk_blk_err(lz4_block_decode(mk_m24(s27), 1024, 6, 2048, 64), 28, 2) in
  chk_grp(s28, 7942, 28);

// ---------------------------------------------------------------------------
// Checks 29..34: Full LZ4 Frame Round-Trip & Tamper Rejection
// ---------------------------------------------------------------------------
fn dec_enc_frame(s:ints) -> ints =
  lz4_frame_decode(s, 1024, r(s, 3140), 2048, 256);

fn tamper_and_dec(s:ints, rel_off:int) -> ints =
  lz4_frame_decode(flip_byte(s, 1024 + rel_off), 1024, r(s, 3140), 2048, 256);

fn tamper_bc_dec(s:ints) -> ints =
  let fl = r(s, 3140) in
  lz4_frame_decode(flip_byte(s, 1024 + fl - 9), 1024, fl, 2048, 256);

fn tamper_cc_dec(s:ints) -> ints =
  let fl = r(s, 3140) in
  lz4_frame_decode(flip_byte(s, 1024 + fl - 1), 1024, fl, 2048, 256);

fn t34_hc_dec(s:ints) -> ints =
  lz4_frame_decode(w(s, 1024 + 14, xxh32_hc(r(s, 3076))), 1024, r(s, 3140), 2048, 256);

fn run_frame_checks(s:ints) -> ints =
  let s29 = chk_fr_rt(eq_range(dec_enc_frame(lz4_frame_encode(iterate(put_pat128_step, 128, s, 0), 0, 128, 1024, 512)), 0, 2048, 128), 29, 128) in
  let h30 = write_le32(mk_min_hdr(put_abc(s29, 0), 1024, 96, 64), 1031, -2147483645) in
  let h30b = write_le32(copy_range(h30, 0, 1035, 3), 1038, 0) in
  let s30 = chk_fr_rt(eq_range(lz4_frame_decode(h30b, 1024, 18, 2048, 64), 0, 2048, 3), 30, 3) in
  let s31 = chk_fr_err(tamper_bc_dec(lz4_frame_encode(s30, 0, 128, 1024, 512)), 31, 4) in
  let s32 = chk_fr_err(tamper_cc_dec(lz4_frame_encode(s31, 0, 128, 1024, 512)), 32, 8) in
  let s33 = chk_fr_err(tamper_and_dec(lz4_frame_encode(s32, 0, 128, 1024, 512), 19), 33, 4) in
  let t34a = write_le32(lz4_frame_encode(s33, 0, 128, 1024, 512), 1024 + 6, 99) in
  chk_fr_err(t34_hc_dec(xxh32_run(t34a, 1024 + 4, 10, 0)), 34, 7);

// ---------------------------------------------------------------------------
// Checks 35..44: Skippable Frames & Extended Security Guards (BL-051)
// ---------------------------------------------------------------------------
fn lz4_skip_check(s:ints, off:int, blen:int) -> int =
  blen < 8 ? 0 :
  (u8(s, off + 3) != 24 || u8(s, off + 2) != 77 || u8(s, off + 1) != 42 ||
   u8(s, off) < 80 || u8(s, off) > 95) ? 0 :
  u8(s, off + 7) > 127 ? 0 :
  (8 + u8(s, off + 4) + u8(s, off + 5) * 256 + u8(s, off + 6) * 65536 + u8(s, off + 7) * 16777216) == blen ? 1 : 0;

fn csize_guard_ok(hi32:int, lo32:int) -> int =
  (hi32 == 0 && lo32 >= 0 && lo32 <= 16777216) ? 1 : 0;

fn put_skip_hdr(s:ints, b:int, m0:int, sz_b0:int, sz_b3:int) -> ints =
  w(w(w(w(w(w(w(w(s, b, m0), b+1, 42), b+2, 77), b+3, 24), b+4, sz_b0), b+5, 0), b+6, 0), b+7, sz_b3);

fn endmark_ok(s:ints, off:int, blen:int, has_cchk:int) -> int =
  (off + 4) > blen ? 0 :
  (u8(s, off) != 0 || u8(s, off + 1) != 0 || u8(s, off + 2) != 0 || u8(s, off + 3) != 0) ? 0 :
  ((off + 4 + (has_cchk == 1 ? 4 : 0)) == blen) ? 1 : 0;

fn blk_sz_guard_ok(bms_id:int, bsz:int) -> int =
  bms_id == 4 ? (bsz <= 65536 ? 1 : 0) :
  bms_id == 5 ? (bsz <= 262144 ? 1 : 0) :
  bms_id == 6 ? (bsz <= 1048576 ? 1 : 0) :
  bms_id == 7 ? (bsz <= 4194304 ? 1 : 0) : 0;

fn chk_skip(s:ints, idx:int, blen:int, want_ok:int) -> ints =
  rec(s, idx, (want_ok == 1 ? lz4_skip_check(s, 0, blen) : (lz4_skip_check(s, 0, blen) == 0 ? 1 : 0)));

fn chk_endm(s:ints, idx:int, off:int, blen:int, has_cchk:int, want_ok:int) -> ints =
  rec(s, idx, (want_ok == 1 ? endmark_ok(s, off, blen, has_cchk) : (endmark_ok(s, off, blen, has_cchk) == 0 ? 1 : 0)));

fn run_sec_checks(s:ints) -> ints =
  let s35 = chk_skip(put_skip_hdr(s, 0, 80, 0, 0), 35, 8, 1) in
  let s36 = chk_skip(put_skip_hdr(s35, 0, 95, 4, 0), 36, 12, 1) in
  let s37 = chk_skip(put_skip_hdr(s36, 0, 80, 10, 0), 37, 12, 0) in
  let s38 = chk_skip(put_skip_hdr(s37, 0, 80, 0, 128), 38, 8, 0) in
  let s39 = rec(s38, 39, csize_guard_ok(0, 16777217) == 0 ? 1 : 0) in
  let s40 = rec(s39, 40, csize_guard_ok(1, 0) == 0 ? 1 : 0) in
  let s41 = chk_endm(zero_range(s40, 0, 12), 41, 7, 12, 0, 0) in
  let s42 = chk_endm(zero_range(s41, 0, 10), 42, 7, 10, 0, 0) in
  let s43 = rec(s42, 43, blk_sz_guard_ok(4, 65537) == 0 ? 1 : 0) in
  chk_hdr_err(lz4_parse_header(mk_min_hdr(s43, 0, 96, 0), 0, 7), 44, 6);

fn finalize_gate(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(s, 7936, ok), 7943, 1280980038);

fn main(s:ints) -> ints =
  finalize_gate(run_sec_checks(run_frame_checks(run_blk_checks(run_hdr_checks(run_xxh_checks(zero_range(s, 7936, 56)))))));
