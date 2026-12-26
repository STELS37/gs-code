// Standalone Pure-GS Zero-Libc RFC 3032/5462 MPLS Stack & RFC 8955 BGP Flowspec Guard
// Subsystem: selfhost-pure-gs/integrations/mpls-flowspec-pure-gs/mpls_flowspec_pure_gs_gate.{gs,elf}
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
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w(w(s, p, a), p + 1, b), p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF packet / NLRI byte buffer
//   7000..7039  STATE:
//     7000 = err
//     7001 = mpls_pos
//     7002 = mpls_end
//     7003 = mpls_depth
//     7004 = mpls_done
//     7005 = mpls_last_label
//     7006 = fs_pos
//     7007 = fs_end
//     7008 = fs_prev_type
//     7009 = fs_comp_count
//     7010 = fs_done
//     7011 = fs_op_done
//     7012 = fs_op_err
//     7013 = fs_nlri_len
//     7014 = mpls_bos_seen
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = mpls_ok (1)
//     7941 = flowspec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x4D504C53 ("MPLS" = 1297108051)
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
// MPLS 4-byte LSE builder & validator (RFC 3032 / RFC 5462)
// Errors:
//   1 = truncated (< 4 bytes remaining)
//   2 = stack depth > max_depth (8)
//   3 = TTL == 0 (drop/loop guard)
//   4 = Implicit-Null label 3 forbidden on wire
//   5 = reserved special-purpose label (4..12, 15) in strict mode
//   6 = missing Bottom-of-Stack (S=1)
//   7 = IPv4/IPv6 Explicit-Null (0/2) at non-BOS in strict mode
//   8 = Router-Alert (1) at BOS in strict mode
//   9 = trailing garbage after BOS (when exact_len == 1)
// ---------------------------------------------------------------------------
fn write_lse(s:ints, off:int, label:int, tc:int, bos:int, ttl:int) -> ints =
  let b0 = (label >> 12) & 255 in
  let b1 = (label >> 4) & 255 in
  let b2 = ((label & 15) << 4) | ((tc & 7) << 1) | (bos & 1) in
  w4(s, off, b0, b1, b2, ttl & 255);

fn lse_label(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 12) | ((r(s, off + 1) & 255) << 4) | ((r(s, off + 2) >> 4) & 15);

fn __l_mpls_check_lse(s:ints, label:int, bos:int, ttl:int, pos:int, end:int, depth:int, strict:int, exact:int) -> ints =
  let is_res = ((label >= 4 && label <= 12) || label == 15) ? 1 : 0 in
  let err = (ttl == 0) ? 3 :
    ((label == 3) ? 4 :
    ((strict != 0 && is_res != 0) ? 5 :
    ((strict != 0 && (label == 0 || label == 2) && bos == 0) ? 7 :
    ((strict != 0 && label == 1 && bos == 1) ? 8 : 0)))) in
  let s1 = w(w(w(s, 7003, depth + 1), 7005, label), 7001, pos + 4) in
  (err != 0) ? w(w(s1, 7000, err), 7004, 1) :
  ((bos == 1) ?
    ((exact != 0 && (pos + 4) != end) ?
      w(w(w(s1, 7000, 9), 7014, 1), 7004, 1) :
      w(w(s1, 7014, 1), 7004, 1)) :
    s1);

fn mpls_step(s:ints, i:int, packed:int) -> ints =
  let max_d = packed & 255 in
  let strict = (packed >> 8) & 1 in
  let exact = (packed >> 9) & 1 in
  (r(s, 7004) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  let depth = r(s, 7003) in
  (pos + 4 > end) ? w(w(s, 7000, 1), 7004, 1) :
  ((depth >= max_d) ? w(w(s, 7000, 2), 7004, 1) :
  __l_mpls_check_lse(s, lse_label(s, pos), r(s, pos + 2) & 1, r(s, pos + 3) & 255, pos, end, depth, strict, exact));

fn __l_mpls_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  ((r(s, 7014) == 0) ? w(s, 7000, 6) : s);

fn validate_mpls_stack(s:ints, off:int, avail:int, max_depth:int, strict:int, exact:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 7000, 0), 7001, off), 7002, off + avail), 7003, 0), 7004, 0), 7014, 0) in
  let s1 = iterate(mpls_step, max_depth + 1, s0, max_depth | (strict << 8) | (exact << 9)) in
  __l_mpls_fin(s1);

// ---------------------------------------------------------------------------
// RFC 8955 BGP Flowspec NLRI Component Filter Guard
// Errors:
//   20 = avail < 1 or 2-byte length prefix truncated
//   21 = nlri_len == 0
//   22 = nlri_len exceeds avail (truncated NLRI)
//   23 = invalid component type (not in 1..12)
//   24 = duplicate component type
//   25 = out-of-order component type (not strictly ascending)
//   26 = invalid IPv4 prefix length (> 32)
//   27 = truncated component / operator value
//   28 = operator list missing EO=1 terminator or > 8 ops
// ---------------------------------------------------------------------------
fn __l_fs_op_step(s:ints, pos:int, end:int) -> ints =
  (pos >= end) ? w(w(w(s, 7000, 28), 7011, 1), 7012, 1) :
  let op = r(s, pos) & 255 in
  let eo = (op >> 7) & 1 in
  let vlen = 1 << ((op >> 4) & 3) in
  (pos + 1 + vlen > end) ? w(w(w(s, 7000, 27), 7011, 1), 7012, 1) :
  let s1 = w(s, 7006, pos + 1 + vlen) in
  (eo == 1) ? w(s1, 7011, 1) : s1;

fn fs_op_step(s:ints, i:int, end:int) -> ints =
  (r(s, 7011) != 0) ? s :
  __l_fs_op_step(s, r(s, 7006), end);

fn __l_fs_after_ops(s:ints) -> ints =
  (r(s, 7012) != 0) ? w(s, 7010, 1) :
  ((r(s, 7011) == 0) ? w(w(s, 7000, 28), 7010, 1) : s);

fn __l_fs_prefix(s:ints, pos:int, end:int) -> ints =
  (pos >= end) ? w(w(s, 7000, 27), 7010, 1) :
  let plen = r(s, pos) & 255 in
  let pbytes = (plen + 7) / 8 in
  (plen > 32) ? w(w(s, 7000, 26), 7010, 1) :
  ((pos + 1 + pbytes > end) ? w(w(s, 7000, 27), 7010, 1) :
  w(s, 7006, pos + 1 + pbytes));

fn __l_fs_comp_body(s:ints, ctype:int, pos:int, end:int) -> ints =
  let prev = r(s, 7008) in
  (ctype < 1 || ctype > 12) ? w(w(s, 7000, 23), 7010, 1) :
  ((ctype == prev) ? w(w(s, 7000, 24), 7010, 1) :
  ((ctype < prev) ? w(w(s, 7000, 25), 7010, 1) :
  let s1 = w(w(w(s, 7008, ctype), 7009, r(s, 7009) + 1), 7006, pos + 1) in
  ((ctype == 1 || ctype == 2) ?
    __l_fs_prefix(s1, pos + 1, end) :
    __l_fs_after_ops(iterate(fs_op_step, 8, w(w(s1, 7011, 0), 7012, 0), end)))));

fn fs_comp_step(s:ints, i:int, unused:int) -> ints =
  (r(s, 7010) != 0) ? s :
  let pos = r(s, 7006) in
  let end = r(s, 7007) in
  (pos >= end) ? w(s, 7010, 1) :
  __l_fs_comp_body(s, r(s, pos) & 255, pos, end);

fn __l_fs_parse_body(s:ints, hdr_pos:int, nlri_len:int, avail_end:int) -> ints =
  (nlri_len == 0) ? w(s, 7000, 21) :
  ((hdr_pos + nlri_len > avail_end) ? w(s, 7000, 22) :
  let s0 = w(w(w(w(w(w(s, 7000, 0), 7006, hdr_pos), 7007, hdr_pos + nlri_len), 7008, 0), 7009, 0), 7010, 0) in
  let s1 = w(s0, 7013, nlri_len) in
  iterate(fs_comp_step, 13, s1, 0));

fn validate_flowspec(s:ints, off:int, avail:int) -> ints =
  (avail < 1) ? w(s, 7000, 20) :
  let b0 = r(s, off) & 255 in
  (b0 < 240) ? __l_fs_parse_body(s, off + 1, b0, off + avail) :
  ((avail < 2) ? w(s, 7000, 20) :
  __l_fs_parse_body(s, off + 2, ((b0 & 15) << 8) | (r(s, off + 1) & 255), off + avail));

// ---------------------------------------------------------------------------
// Tests 1..42
// ---------------------------------------------------------------------------
fn tests_1_15(s:ints) -> ints =
  // 1..15: MPLS label stack (RFC 3032 / RFC 5462)
  // 1: valid single label 100, S=1, TTL=64
  let s1 = chk_err(validate_mpls_stack(write_lse(s, 0, 100, 0, 1, 64), 0, 4, 8, 1, 1), 1, 0) in
  // 2: valid 2-label stack (1000, 2000 S=1)
  let s2 = chk_err(validate_mpls_stack(write_lse(write_lse(s1, 0, 1000, 5, 0, 64), 4, 2000, 2, 1, 32), 0, 8, 8, 1, 1), 2, 0) in
  // 3: valid 3-label stack with IPv4 Explicit-Null (0) at BOS
  let s3 = chk_err(validate_mpls_stack(write_lse(write_lse(write_lse(s2, 0, 100, 0, 0, 64), 4, 200, 0, 0, 63), 8, 0, 0, 1, 62), 0, 12, 8, 1, 1), 3, 0) in
  // 4: valid IPv6 Explicit-Null (2) at BOS
  let s4 = chk_err(validate_mpls_stack(write_lse(s3, 0, 2, 0, 1, 64), 0, 4, 8, 1, 1), 4, 0) in
  // 5: valid Router-Alert (1) non-BOS followed by label 500 BOS
  let s5 = chk_err(validate_mpls_stack(write_lse(write_lse(s4, 0, 1, 0, 0, 1), 4, 500, 0, 1, 64), 0, 8, 8, 1, 1), 5, 0) in
  // 6: valid GAL (13) at BOS
  let s6 = chk_err(validate_mpls_stack(write_lse(s5, 0, 13, 0, 1, 1), 0, 4, 8, 1, 1), 6, 0) in
  // 7: valid OAM-Alert (14) at BOS
  let s7 = chk_err(validate_mpls_stack(write_lse(s6, 0, 14, 0, 1, 1), 0, 4, 8, 1, 1), 7, 0) in
  // 8: reject TTL == 0 -> ERR 3
  let s8 = chk_err(validate_mpls_stack(write_lse(s7, 0, 100, 0, 1, 0), 0, 4, 8, 1, 1), 8, 3) in
  // 9: reject Implicit-Null (3) on wire -> ERR 4
  let s9 = chk_err(validate_mpls_stack(write_lse(s8, 0, 3, 0, 1, 64), 0, 4, 8, 1, 1), 9, 4) in
  // 10: reject reserved label 7 in strict mode -> ERR 5
  let s10 = chk_err(validate_mpls_stack(write_lse(s9, 0, 7, 0, 1, 64), 0, 4, 8, 1, 1), 10, 5) in
  // 11: reject reserved label 15 in strict mode -> ERR 5
  let s11 = chk_err(validate_mpls_stack(write_lse(s10, 0, 15, 0, 1, 64), 0, 4, 8, 1, 1), 11, 5) in
  // 12: reject Explicit-Null (0) at non-BOS -> ERR 7
  let s12 = chk_err(validate_mpls_stack(write_lse(write_lse(s11, 0, 0, 0, 0, 64), 4, 100, 0, 1, 64), 0, 8, 8, 1, 1), 12, 7) in
  // 13: reject Router-Alert (1) at BOS -> ERR 8
  let s13 = chk_err(validate_mpls_stack(write_lse(s12, 0, 1, 0, 1, 64), 0, 4, 8, 1, 1), 13, 8) in
  // 14: reject truncation (avail=3) -> ERR 1
  let s14 = chk_err(validate_mpls_stack(write_lse(s13, 0, 100, 0, 1, 64), 0, 3, 8, 1, 1), 14, 1) in
  // 15: reject trailing garbage after BOS (avail=8, BOS on 1st LSE) -> ERR 9
  chk_err(validate_mpls_stack(write_lse(write_lse(s14, 0, 100, 0, 1, 64), 4, 200, 0, 1, 64), 0, 8, 8, 1, 1), 15, 9);

fn write_lse_seq(s:ints, i:int, base:int) -> ints =
  write_lse(s, base + i * 4, 100 + i, 0, 0, 64);

fn tests_16_20(s:ints) -> ints =
  // 16: reject stack depth > 8 (9 LSEs) -> ERR 2
  let s16a = write_lse(iterate(write_lse_seq, 8, s, 0), 32, 200, 0, 1, 64) in
  let s16 = chk_err(validate_mpls_stack(s16a, 0, 36, 8, 1, 1), 16, 2) in
  // 17: valid exact max depth 8 (7 non-BOS + 1 BOS)
  let s17a = write_lse(iterate(write_lse_seq, 7, s16, 0), 28, 200, 0, 1, 64) in
  let s17 = chk_err(validate_mpls_stack(s17a, 0, 32, 8, 1, 1), 17, 0) in
  // 18: reject missing BOS (end of buffer after 2 non-BOS LSEs -> ERR 1 on next read)
  let s18a = write_lse(write_lse(s17, 0, 100, 0, 0, 64), 4, 200, 0, 0, 64) in
  let s18 = chk_err(validate_mpls_stack(s18a, 0, 8, 8, 1, 1), 18, 1) in
  // 19: allow reserved label 7 in permissive mode (strict=0)
  let s19 = chk_err(validate_mpls_stack(write_lse(s18, 0, 7, 0, 1, 64), 0, 4, 8, 0, 1), 19, 0) in
  // 20: allow trailing payload when exact=0
  chk_err(validate_mpls_stack(write_lse(write_lse(s19, 0, 100, 0, 1, 64), 4, 200, 0, 1, 64), 0, 8, 8, 1, 0), 20, 0);

fn tests_21_36(s:ints) -> ints =
  // 21..36: BGP Flowspec RFC 8955 NLRI
  // 21: valid DstPrefix 10.0.0.0/8 (len=3: [1, 8, 10])
  let s21 = chk_err(validate_flowspec(w4(s, 0, 3, 1, 8, 10), 0, 4), 21, 0) in
  // 22: valid DstPrefix 192.0.2.0/24 (len=5: [1, 24, 192, 0, 2])
  let s22 = chk_err(validate_flowspec(w2(w4(s21, 0, 5, 1, 24, 192), 4, 0, 2), 0, 6), 22, 0) in
  // 23: valid SrcPrefix /0 (len=2: [2, 0])
  let s23 = chk_err(validate_flowspec(w3(s22, 0, 2, 2, 0), 0, 3), 23, 0) in
  // 24: valid IP Proto == TCP (type=3, op=0x81 [EO=1,len=1,eq=1], val=6) -> len=3
  let s24 = chk_err(validate_flowspec(w4(s23, 0, 3, 3, 129, 6), 0, 4), 24, 0) in
  // 25: valid multi-component ascending: type 1 (/8) + type 3 (TCP) + type 5 (dst port 443, 2B op=0x91)
  //     [1,8,10] (3) + [3,0x81,6] (3) + [5,0x91,0x01,0xBB] (4) = 10B
  let s25a = w4(w4(w3(s24, 0, 10, 1, 8), 3, 10, 3, 129, 6), 7, 5, 145, 1, 187) in
  let s25 = chk_err(validate_flowspec(s25a, 0, 11), 25, 0) in
  // 26: valid multi-op component: proto == 6 OR == 17 ([3, 0x01, 6, 0x81, 17]) -> len=5
  let s26 = chk_err(validate_flowspec(w2(w4(s25, 0, 5, 3, 1, 6), 4, 129, 17), 0, 6), 26, 0) in
  // 27: valid Fragment type 12 (len=3: [12, 0x81, 0x02])
  let s27 = chk_err(validate_flowspec(w4(s26, 0, 3, 12, 129, 2), 0, 4), 27, 0) in
  // 28: valid 2-byte length prefix (0xF0, 0x03 -> len=3)
  let s28 = chk_err(validate_flowspec(w4(w(s27, 0, 240), 1, 3, 3, 129, 6), 0, 5), 28, 0) in
  // 29: reject empty avail=0 -> ERR 20
  let s29 = chk_err(validate_flowspec(s28, 0, 0), 29, 20) in
  // 30: reject truncated 2-byte len prefix (0xF0, avail=1) -> ERR 20
  let s30 = chk_err(validate_flowspec(w(s29, 0, 240), 0, 1), 30, 20) in
  // 31: reject zero nlri_len=0 -> ERR 21
  let s31 = chk_err(validate_flowspec(w(s30, 0, 0), 0, 4), 31, 21) in
  // 32: reject truncated NLRI (len=10, avail=5) -> ERR 22
  let s32 = chk_err(validate_flowspec(w4(s31, 0, 10, 3, 129, 6), 0, 5), 32, 22) in
  // 33: reject invalid component type 0 -> ERR 23
  let s33 = chk_err(validate_flowspec(w4(s32, 0, 3, 0, 129, 6), 0, 4), 33, 23) in
  // 34: reject invalid component type 13 -> ERR 23
  let s34 = chk_err(validate_flowspec(w4(s33, 0, 3, 13, 129, 6), 0, 4), 34, 23) in
  // 35: reject duplicate component type (3 then 3) -> ERR 24
  let s35 = chk_err(validate_flowspec(w3(w4(s34, 0, 6, 3, 129, 6), 4, 3, 129, 17), 0, 7), 35, 24) in
  // 36: reject out-of-order component type (5 then 3) -> ERR 25
  chk_err(validate_flowspec(w3(w4(s35, 0, 6, 5, 129, 80), 4, 3, 129, 6), 0, 7), 36, 25);

fn tests_37_42(s:ints) -> ints =
  // 37: reject IPv4 prefix length 33 (> 32) -> ERR 26
  let s37 = chk_err(validate_flowspec(w4(s, 0, 3, 1, 33, 10), 0, 4), 37, 26) in
  // 38: reject truncated IPv4 prefix bytes (/24 with only 1 byte) -> ERR 27
  let s38 = chk_err(validate_flowspec(w4(s37, 0, 3, 1, 24, 192), 0, 4), 38, 27) in
  // 39: reject truncated operator value (2B op 0x91 with 1B value) -> ERR 27
  let s39 = chk_err(validate_flowspec(w4(s38, 0, 3, 5, 145, 80), 0, 4), 39, 27) in
  // 40: reject operator list missing EO=1 terminator (0x01, 6, no EO) -> ERR 28
  let s40 = chk_err(validate_flowspec(w4(s39, 0, 3, 3, 1, 6), 0, 4), 40, 28) in
  // 41: valid 20-bit max normal label (1048575 = 0xFFFFF)
  let s41 = chk_err(validate_mpls_stack(write_lse(s40, 0, 1048575, 7, 1, 255), 0, 4, 8, 1, 1), 41, 0) in
  // 42: combined Flowspec (valid 2-byte len prefix, DstPrefix 10.1.0.0/16 + SrcPort 443) + MPLS label check
  let s42a = __l_save_err_7015(validate_flowspec(w4(w4(w2(s41, 0, 240, 8), 2, 1, 16, 10, 1), 6, 6, 145, 1, 187), 0, 10)) in
  let s42b = validate_mpls_stack(write_lse(s42a, 100, 3, 0, 1, 64), 100, 4, 8, 1, 1) in
  __l_chk_t42(s42b);

fn __l_save_err_7015(s:ints) -> ints = w(s, 7015, r(s, 7000));

fn __l_chk_t42(s:ints) -> ints =
  rec(s, 42, (r(s, 7015) == 0 && r(s, 7000) == 4) ? 1 : 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4D504C53 = "MPLS" = 1297108051
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1297108051);

fn main(s:ints) -> ints =
  finalize(tests_37_42(tests_21_36(tests_16_20(tests_1_15(zero_range(s, 7936, 64))))));
