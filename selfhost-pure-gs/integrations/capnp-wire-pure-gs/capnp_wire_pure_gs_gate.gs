// Standalone Pure-GS Zero-Libc Cap'n Proto Wire Framing & Security Guard
// Subsystem: selfhost-pure-gs/integrations/capnp-wire-pure-gs/capnp_wire_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.
// Avoids signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn w_u16le(s:ints, p:int, v:int) -> ints = w2(s, p, v & 255, (v >> 8) & 255);
fn w_u32le_low24(s:ints, p:int, v:int) -> ints =
  w4(s, p, v & 255, (v >> 8) & 255, (v >> 16) & 255, 0);

fn rd_u16le(s:ints, p:int) -> int = (r(s, p) & 255) | ((r(s, p + 1) & 255) << 8);
fn rd_u24le(s:ints, p:int) -> int =
  (r(s, p) & 255) | ((r(s, p + 1) & 255) << 8) | ((r(s, p + 2) & 255) << 16);

fn u64_is_zero(s:ints, p:int) -> int =
  ((r(s, p) & 255) == 0 && (r(s, p + 1) & 255) == 0 &&
   (r(s, p + 2) & 255) == 0 && (r(s, p + 3) & 255) == 0 &&
   (r(s, p + 4) & 255) == 0 && (r(s, p + 5) & 255) == 0 &&
   (r(s, p + 6) & 255) == 0 && (r(s, p + 7) & 255) == 0) ? 1 : 0;

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF Cap'n Proto wire message bytes
//   7000..7039  STATE:
//     7000 = err
//     7001 = seg_count
//     7002 = hdr_bytes
//     7003 = total_words
//     7004 = seg_err
//     7005 = traversed_words
//     7006 = cur_seg
//     7007 = cur_word
//     7008 = cur_depth
//     7009 = trav_done
//     7010 = tmp_save
//   7100..7131  segment table: [7100 + 2*i] = base_byte_off, [7101 + 2*i] = size_words
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = seg_ok (1)
//     7941 = ptr_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x4341504E ("CAPN" = 1128353870)
//     7944..7985 = checks 1..42
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Segment table parser & validator
// Errors:
//   1 = avail < 4 or hdr_bytes > avail (truncated segment header)
//   2 = segment_count > 16 (anti-DoS) or header count high byte != 0
//   3 = non-zero 4-byte padding when segment_count is even
//   4 = segment size overflow (high byte != 0 or > max_seg_words)
//   5 = truncated segment payload (total_bytes > avail)
//   6 = trailing garbage (exact == 1 and total_bytes != avail)
//   7 = segment 0 size == 0 (missing root pointer)
// ---------------------------------------------------------------------------
fn seg_size_step(s:ints, i:int, packed:int) -> ints =
  let off = packed & 4095 in
  let max_sw = (packed >> 12) & 4095 in
  (r(s, 7004) != 0) ? s :
  let sp = off + 4 + i * 4 in
  let hi = r(s, sp + 3) & 255 in
  let sw = rd_u24le(s, sp) in
  (hi != 0 || sw > max_sw) ? w(s, 7004, 4) :
  let tw = r(s, 7003) in
  let base_b = r(s, 7002) + tw * 8 in
  w(w(w(s, 7100 + i * 2, base_b), 7101 + i * 2, sw), 7003, tw + sw);

fn __l_seg_fin(s:ints, off:int, avail:int, exact:int) -> ints =
  (r(s, 7004) != 0) ? w(s, 7000, r(s, 7004)) :
  let total_b = r(s, 7002) + r(s, 7003) * 8 in
  ((total_b > avail) ? w(s, 7000, 5) :
  ((exact != 0 && total_b != avail) ? w(s, 7000, 6) :
  ((r(s, 7101) == 0) ? w(s, 7000, 7) : w(s, 7000, 0))));

fn __l_seg_pad_and_sizes(s:ints, off:int, avail:int, sc:int, hdr_b:int, max_sw:int, exact:int) -> ints =
  let pad_bad = ((sc & 1) == 0) ?
    (((r(s, off + 4 + sc * 4) | r(s, off + 5 + sc * 4) |
       r(s, off + 6 + sc * 4) | r(s, off + 7 + sc * 4)) & 255) != 0 ? 1 : 0) : 0 in
  (pad_bad != 0) ? w(s, 7000, 3) :
  let s0 = w(w(w(w(s, 7001, sc), 7002, hdr_b), 7003, 0), 7004, 0) in
  let s1 = iterate(seg_size_step, sc, s0, off | (max_sw << 12)) in
  __l_seg_fin(s1, off, avail, exact);

fn __l_seg_hdr(s:ints, off:int, avail:int, max_sw:int, exact:int) -> ints =
  let hi = r(s, off + 3) & 255 in
  let sc_m1 = rd_u24le(s, off) in
  let sc = sc_m1 + 1 in
  (hi != 0 || sc_m1 >= 16) ? w(s, 7000, 2) :
  let raw_h = 4 + sc * 4 in
  let hdr_b = ((sc & 1) == 0) ? (raw_h + 4) : raw_h in
  (hdr_b > avail) ? w(s, 7000, 1) :
  __l_seg_pad_and_sizes(s, off, avail, sc, hdr_b, max_sw, exact);

fn parse_seg_table(s:ints, off:int, avail:int, max_sw:int, exact:int) -> ints =
  (avail < 4) ? w(s, 7000, 1) :
  __l_seg_hdr(s, off, avail, max_sw, exact);

// ---------------------------------------------------------------------------
// Pointer decoders & bounds validators (64-bit LE, zero bit-31 shifts)
// Errors:
//   10 = Struct target out of segment bounds
//   11 = Struct traversal exceeds trav_limit (amplification bomb)
//   12 = List element count overflow (high bit set)
//   13 = List target out of segment bounds
//   14 = List traversal exceeds trav_limit (amplification bomb)
//   15 = Far pointer offset overflow (high bit set)
//   16 = Far pointer out-of-bounds segment index / high bytes != 0
//   17 = Far pointer landing pad out of target segment bounds
//   18 = Far double-far cycle (landing pad points to another double-far)
//   19 = Capability pointer has non-zero reserved bits
//   20 = Capability index out of bounds / high bytes != 0
//   21 = Traversal nesting depth > max_depth (8)
// ---------------------------------------------------------------------------
// Computes target word = (ptr_word + 1) + signed_30bit_offset (magnitude capped safely)
fn ptr_target_word(s:ints, p:int, ptr_word:int) -> int =
  let b0 = r(s, p) & 255 in
  let b1 = r(s, p + 1) & 255 in
  let b2 = r(s, p + 2) & 255 in
  let b3 = r(s, p + 3) & 255 in
  let mag = ((b0 >> 2) & 63) | (b1 << 6) | (b2 << 14) | ((b3 & 127) << 22) in
  let neg = (b3 & 128) != 0 ? 1 : 0 in
  // Two's complement 30-bit negative: only small offsets fit in segment
  (neg == 0) ? (ptr_word + 1 + mag) : (ptr_word + 1 - (134217728 - mag));

fn list_words(esize:int, cnt:int) -> int =
  (esize == 0) ? 0 :
  ((esize == 1) ? ((cnt + 63) / 64) :
  ((esize == 2) ? ((cnt + 7) / 8) :
  ((esize == 3) ? ((cnt + 3) / 4) :
  ((esize == 4) ? ((cnt + 1) / 2) :
  ((esize == 5) ? cnt :
  ((esize == 6) ? cnt : (cnt + 1)))))));

fn __l_ptr_struct(s:ints, p:int, seg_id:int, ptr_word:int, trav_limit:int) -> ints =
  let sw = r(s, 7101 + seg_id * 2) in
  let tgt = ptr_target_word(s, p, ptr_word) in
  let dw = rd_u16le(s, p + 4) in
  let pw = rd_u16le(s, p + 6) in
  let tot = dw + pw in
  let tr = r(s, 7005) in
  (tgt < 0 || tgt + tot > sw) ? w(s, 7000, 10) :
  ((tr + tot > trav_limit) ? w(s, 7000, 11) :
  w(w(s, 7005, tr + tot), 7000, 0));

fn __l_ptr_list(s:ints, p:int, seg_id:int, ptr_word:int, trav_limit:int) -> ints =
  let b7 = r(s, p + 7) & 255 in
  ((b7 & 128) != 0) ? w(s, 7000, 12) :
  let sw = r(s, 7101 + seg_id * 2) in
  let tgt = ptr_target_word(s, p, ptr_word) in
  let b4 = r(s, p + 4) & 255 in
  let esize = b4 & 7 in
  let cnt = ((b4 >> 3) & 31) | ((r(s, p + 5) & 255) << 5) |
            ((r(s, p + 6) & 255) << 13) | ((b7 & 127) << 21) in
  let lw = list_words(esize, cnt) in
  let tr = r(s, 7005) in
  (tgt < 0 || tgt + lw > sw) ? w(s, 7000, 13) :
  ((tr + lw > trav_limit) ? w(s, 7000, 14) :
  w(w(s, 7005, tr + lw), 7000, 0));

fn __l_ptr_far_dbl_chk(s:ints, tseg:int, pad:int) -> ints =
  let tsw = r(s, 7101 + tseg * 2) in
  let tbase = r(s, 7100 + tseg * 2) in
  (pad + 1 >= tsw) ? w(s, 7000, 17) :
  let lp = tbase + pad * 8 in
  let lp_tag = r(s, lp) & 3 in
  let lp_dbl = (r(s, lp) >> 2) & 1 in
  (lp_tag == 2 && lp_dbl == 1) ? w(s, 7000, 18) : w(s, 7000, 0);

fn __l_ptr_far(s:ints, p:int) -> ints =
  let b3 = r(s, p + 3) & 255 in
  let b6 = r(s, p + 6) & 255 in
  let b7 = r(s, p + 7) & 255 in
  let dbl = (r(s, p) >> 2) & 1 in
  let pad = ((r(s, p) >> 3) & 31) | ((r(s, p + 1) & 255) << 5) |
            ((r(s, p + 2) & 255) << 13) | ((b3 & 127) << 21) in
  let tseg = rd_u16le(s, p + 4) in
  let sc = r(s, 7001) in
  ((b3 & 128) != 0) ? w(s, 7000, 15) :
  ((b6 != 0 || b7 != 0 || tseg >= sc) ? w(s, 7000, 16) :
  (let tsw = r(s, 7101 + tseg * 2) in
   (pad >= tsw) ? w(s, 7000, 17) :
   ((dbl == 1) ? __l_ptr_far_dbl_chk(s, tseg, pad) : w(s, 7000, 0))));

fn __l_ptr_cap(s:ints, p:int, max_caps:int) -> ints =
  let rsv = ((r(s, p) >> 2) & 63) | (r(s, p + 1) & 255) | (r(s, p + 2) & 255) | (r(s, p + 3) & 255) in
  let b6 = r(s, p + 6) & 255 in
  let b7 = r(s, p + 7) & 255 in
  let cidx = rd_u16le(s, p + 4) in
  (rsv != 0) ? w(s, 7000, 19) :
  ((b6 != 0 || b7 != 0 || cidx >= max_caps) ? w(s, 7000, 20) : w(s, 7000, 0));

fn validate_ptr(s:ints, seg_id:int, ptr_word:int, trav_limit:int, max_caps:int) -> ints =
  let p = r(s, 7100 + seg_id * 2) + ptr_word * 8 in
  (u64_is_zero(s, p) != 0) ? w(s, 7000, 0) :
  let tag = r(s, p) & 3 in
  (tag == 0) ? __l_ptr_struct(s, p, seg_id, ptr_word, trav_limit) :
  ((tag == 1) ? __l_ptr_list(s, p, seg_id, ptr_word, trav_limit) :
  ((tag == 2) ? __l_ptr_far(s, p) :
  __l_ptr_cap(s, p, max_caps)));

// Iterative struct-pointer chain depth guard (max_depth <= 8)
fn __l_depth_advance(s:ints, seg_id:int, ptr_word:int, max_d:int) -> ints =
  (r(s, 7000) != 0) ? w(s, 7009, 1) :
  let p = r(s, 7100 + seg_id * 2) + ptr_word * 8 in
  (u64_is_zero(s, p) != 0) ? w(s, 7009, 1) :
  ((r(s, p) & 3) != 0 ? w(s, 7009, 1) :
  let d = r(s, 7008) in
  (d >= max_d) ? w(w(s, 7000, 21), 7009, 1) :
  let tgt = ptr_target_word(s, p, ptr_word) in
  let dw = rd_u16le(s, p + 4) in
  w(w(s, 7007, tgt + dw), 7008, d + 1));

fn depth_step(s:ints, i:int, packed:int) -> ints =
  let max_d = packed & 255 in
  let trav = (packed >> 8) & 4095 in
  (r(s, 7009) != 0) ? s :
  let seg = r(s, 7006) in
  let pw = r(s, 7007) in
  __l_depth_advance(validate_ptr(s, seg, pw, trav, 64), seg, pw, max_d);

fn validate_ptr_chain(s:ints, seg_id:int, root_word:int, max_d:int, trav_limit:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 7000, 0), 7005, 0), 7006, seg_id), 7007, root_word), 7008, 0), 7009, 0) in
  iterate(depth_step, max_d + 2, s0, max_d | (trav_limit << 8));

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------
fn write_struct_ptr(s:ints, p:int, off_w:int, dw:int, pw:int) -> ints =
  let v = (off_w << 2) & 16777215 in
  w_u16le(w_u16le(w_u32le_low24(s, p, v), p + 4, dw), p + 6, pw);

fn write_list_ptr(s:ints, p:int, off_w:int, esize:int, cnt:int) -> ints =
  let v = ((off_w << 2) | 1) & 16777215 in
  let hi = ((cnt << 3) | (esize & 7)) & 16777215 in
  w_u32le_low24(w_u32le_low24(s, p, v), p + 4, hi);

fn write_far_ptr(s:ints, p:int, dbl:int, pad_w:int, seg_id:int) -> ints =
  let v = ((pad_w << 3) | ((dbl & 1) << 2) | 2) & 16777215 in
  w_u32le_low24(w_u32le_low24(s, p, v), p + 4, seg_id);

fn write_cap_ptr(s:ints, p:int, cidx:int) -> ints =
  w_u32le_low24(w_u32le_low24(s, p, 3), p + 4, cidx);

fn mk_1seg(s:ints, sw:int) -> ints =
  w_u32le_low24(w_u32le_low24(zero_range(s, 0, 8 + sw * 8), 0, 0), 4, sw);

fn mk_2seg(s:ints, sw0:int, sw1:int) -> ints =
  let s0 = zero_range(s, 0, 16 + (sw0 + sw1) * 8) in
  w_u32le_low24(w_u32le_low24(w_u32le_low24(s0, 0, 1), 4, sw0), 8, sw1);

fn mk_3seg(s:ints, sw0:int, sw1:int, sw2:int) -> ints =
  let s0 = zero_range(s, 0, 16 + (sw0 + sw1 + sw2) * 8) in
  w_u32le_low24(w_u32le_low24(w_u32le_low24(w_u32le_low24(s0, 0, 2), 4, sw0), 8, sw1), 12, sw2);

// ---------------------------------------------------------------------------
// Tests 1..42
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  // 1..12: Segment table framing, padding, anti-DoS, truncation, exact size
  let s1  = chk_err(parse_seg_table(mk_1seg(s, 4), 0, 40, 256, 1), 1, 0) in
  let s2  = chk_err(parse_seg_table(mk_2seg(s1, 2, 3), 0, 56, 256, 1), 2, 0) in
  let s3  = chk_err(parse_seg_table(mk_3seg(s2, 1, 2, 1), 0, 48, 256, 1), 3, 0) in
  // 4: reject avail < 4 -> ERR 1
  let s4  = chk_err(parse_seg_table(mk_1seg(s3, 1), 0, 3, 256, 1), 4, 1) in
  // 5: reject truncated header (seg_count=2 requires 16B hdr, avail=12) -> ERR 1
  let s5  = chk_err(parse_seg_table(mk_2seg(s4, 1, 1), 0, 12, 256, 1), 5, 1) in
  // 6: reject seg_count == 17 (seg_count_minus_1 == 16) anti-DoS -> ERR 2
  let s6  = chk_err(parse_seg_table(w_u32le_low24(zero_range(s5, 0, 16), 0, 16), 0, 16, 256, 1), 6, 2) in
  // 7: reject seg_count high byte != 0 -> ERR 2
  let s7  = chk_err(parse_seg_table(w(zero_range(s6, 0, 16), 3, 1), 0, 16, 256, 1), 7, 2) in
  // 8: reject non-zero 4-byte padding on even segment count -> ERR 3
  let s8  = chk_err(parse_seg_table(w(mk_2seg(s7, 1, 1), 12, 1), 0, 32, 256, 1), 8, 3) in
  // 9: reject segment size > max_seg_words -> ERR 4
  let s9  = chk_err(parse_seg_table(mk_1seg(s8, 300), 0, 2408, 256, 1), 9, 4) in
  // 10: reject truncated segment payload -> ERR 5
  let s10 = chk_err(parse_seg_table(mk_1seg(s9, 4), 0, 32, 256, 1), 10, 5) in
  // 11: reject trailing garbage when exact=1 -> ERR 6
  let s11 = chk_err(parse_seg_table(mk_1seg(s10, 2), 0, 32, 256, 1), 11, 6) in
  // 12: reject segment 0 size == 0 -> ERR 7
  chk_err(parse_seg_table(mk_1seg(s11, 0), 0, 8, 256, 1), 12, 7);

fn tests_13_22(s:ints) -> ints =
  // 13..22: Struct pointer decoding & traversal limits (1-seg hdr=8B)
  let b = mk_1seg(s, 6) in
  let s13 = chk_err(validate_ptr(parse_seg_table(b, 0, 56, 256, 1), 0, 0, 64, 16), 13, 0) in // null ptr
  let s14 = chk_err(validate_ptr(parse_seg_table(write_struct_ptr(s13, 8, 0, 2, 1), 0, 56, 256, 1), 0, 0, 64, 16), 14, 0) in
  let s15 = chk_err(validate_ptr(parse_seg_table(write_struct_ptr(s14, 8, 1, 2, 1), 0, 56, 256, 1), 0, 0, 64, 16), 15, 0) in
  // 16: reject struct OOB (off=4, target=5, dw=2 -> 7 > 6) -> ERR 10
  let s16 = chk_err(validate_ptr(parse_seg_table(write_struct_ptr(s15, 8, 4, 2, 0), 0, 56, 256, 1), 0, 0, 64, 16), 16, 10) in
  // 17: reject struct amplification (tot=4 > trav_limit=2) -> ERR 11
  let s17 = chk_err(validate_ptr(w(parse_seg_table(write_struct_ptr(s16, 8, 0, 2, 2), 0, 56, 256, 1), 7005, 0), 0, 0, 2, 16), 17, 11) in
  // 18: valid empty struct (dw=0, pw=0)
  let s18 = chk_err(validate_ptr(parse_seg_table(write_struct_ptr(s17, 8, 0, 0, 0), 0, 56, 256, 1), 0, 0, 64, 16), 18, 0) in
  // 19: valid struct at exact end of segment (target=1, dw=5 -> 6 == 6)
  let s19 = chk_err(validate_ptr(w(parse_seg_table(write_struct_ptr(s18, 8, 0, 5, 0), 0, 56, 256, 1), 7005, 0), 0, 0, 64, 16), 19, 0) in
  // 20: reject struct exceeding end by 1 word (target=1, dw=6 -> 7 > 6) -> ERR 10
  let s20 = chk_err(validate_ptr(parse_seg_table(write_struct_ptr(s19, 8, 0, 6, 0), 0, 56, 256, 1), 0, 0, 64, 16), 20, 10) in
  // 21: allow trailing bytes when exact=0
  let s21 = chk_err(parse_seg_table(mk_1seg(s20, 2), 0, 32, 256, 0), 21, 0) in
  // 22: valid 1-seg with 10 words
  chk_err(parse_seg_table(mk_1seg(s21, 10), 0, 88, 256, 1), 22, 0);

fn tests_23_32(s:ints) -> ints =
  // 23..32: List pointer (element sizes 0..7, bounds, overflow, trav limit)
  let b = mk_1seg(s, 8) in
  let s23 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(b,   8, 0, 0, 100), 0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 23, 0) in // void
  let s24 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s23, 8, 0, 1, 64),  0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 24, 0) in // 1-bit -> 1w
  let s25 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s24, 8, 0, 2, 16),  0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 25, 0) in // 1B -> 2w
  let s26 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s25, 8, 0, 3, 8),   0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 26, 0) in // 2B -> 2w
  let s27 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s26, 8, 0, 4, 4),   0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 27, 0) in // 4B -> 2w
  let s28 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s27, 8, 0, 5, 4),   0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 28, 0) in // 8B -> 4w
  let s29 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s28, 8, 0, 7, 3),   0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 29, 0) in // composite -> 4w
  // 30: reject list count high bit set (overflow) -> ERR 12
  let s30 = chk_err(validate_ptr(parse_seg_table(w(write_list_ptr(s29, 8, 0, 5, 1), 15, 128), 0, 72, 256, 1), 0, 0, 64, 16), 30, 12) in
  // 31: reject list OOB (8B * 8 = 8w from word 1 -> 9 > 8) -> ERR 13
  let s31 = chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s30, 8, 0, 5, 8), 0, 72, 256, 1), 7005, 0), 0, 0, 64, 16), 31, 13) in
  // 32: reject list traversal limit (6w > trav_limit=3) -> ERR 14
  chk_err(validate_ptr(w(parse_seg_table(write_list_ptr(s31, 8, 0, 5, 6), 0, 72, 256, 1), 7005, 0), 0, 0, 3, 16), 32, 14);

fn write_chain_step(s:ints, i:int, base:int) -> ints =
  write_struct_ptr(s, base + i * 8, 0, 0, 1);

fn tests_33_42(s:ints) -> ints =
  // 33..42: Far, Capability, double-far cycle, depth cap, E2E
  let b2 = mk_2seg(s, 2, 3) in // hdr=16B, seg0=16..31 (2w), seg1=32..55 (3w), total=56B
  // 33: valid single-far pointer to seg 1, word 1
  let s33 = chk_err(validate_ptr(parse_seg_table(write_far_ptr(b2, 16, 0, 1, 1), 0, 56, 256, 1), 0, 0, 64, 16), 33, 0) in
  // 34: reject far pointer OOB seg_id=2 (>= 2) -> ERR 16
  let s34 = chk_err(validate_ptr(parse_seg_table(write_far_ptr(s33, 16, 0, 0, 2), 0, 56, 256, 1), 0, 0, 64, 16), 34, 16) in
  // 35: reject far pointer OOB landing pad=3 (>= 3) -> ERR 17
  let s35 = chk_err(validate_ptr(parse_seg_table(write_far_ptr(s34, 16, 0, 3, 1), 0, 56, 256, 1), 0, 0, 64, 16), 35, 17) in
  // 36: valid double-far pointer (pad=0 in seg1, landing pad word0 is single-far)
  let s36a = write_far_ptr(write_far_ptr(s35, 16, 1, 0, 1), 32, 0, 0, 0) in
  let s36 = chk_err(validate_ptr(parse_seg_table(s36a, 0, 56, 256, 1), 0, 0, 64, 16), 36, 0) in
  // 37: reject double-far cycle (landing pad word0 is ALSO double-far!) -> ERR 18
  let s37a = write_far_ptr(write_far_ptr(s36, 16, 1, 0, 1), 32, 1, 0, 1) in
  let s37 = chk_err(validate_ptr(parse_seg_table(s37a, 0, 56, 256, 1), 0, 0, 64, 16), 37, 18) in
  // 38: valid capability pointer idx=5 (< 16)
  let s38 = chk_err(validate_ptr(parse_seg_table(write_cap_ptr(s37, 16, 5), 0, 56, 256, 1), 0, 0, 64, 16), 38, 0) in
  // 39: reject capability pointer with non-zero reserved byte -> ERR 19
  let s39 = chk_err(validate_ptr(parse_seg_table(w(write_cap_ptr(s38, 16, 5), 17, 1), 0, 56, 256, 1), 0, 0, 64, 16), 39, 19) in
  // 40: reject capability index out of bounds (16 >= 16) -> ERR 20
  let s40 = chk_err(validate_ptr(parse_seg_table(write_cap_ptr(s39, 16, 16), 0, 56, 256, 1), 0, 0, 64, 16), 40, 20) in
  // 41: reject nesting depth > 8 (chain of 9 struct ptrs in 11-word seg0) -> ERR 21
  let s41a = iterate(write_chain_step, 9, mk_1seg(s40, 11), 8) in
  let s41 = chk_err(validate_ptr_chain(parse_seg_table(s41a, 0, 96, 256, 1), 0, 0, 8, 64), 41, 21) in
  // 42: valid nesting depth 4 (chain of 4 struct ptrs terminated by null)
  let s42a = iterate(write_chain_step, 4, mk_1seg(s41, 6), 8) in
  chk_err(validate_ptr_chain(parse_seg_table(s42a, 0, 56, 256, 1), 0, 0, 8, 64), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4341504E = "CAPN" = 1128353870
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1128353870);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
