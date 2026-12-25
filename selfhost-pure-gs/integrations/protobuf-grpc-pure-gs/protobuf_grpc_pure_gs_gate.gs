// Standalone Pure-GS Zero-Libc Protocol Buffers v3 Wire Codec & gRPC LPM Framing Gate
// Subsystem: selfhost-pure-gs/integrations/protobuf-grpc-pure-gs/protobuf_grpc_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : Protobuf v3 wire buffer (1 byte per i32 word, masked & 255)
//   s[1024..1055] : Protobuf parsed output area
//     1024 = pb_err (0=OK, 1=TRUNC, 2=OVERFLOW, 3=NON_CANONICAL, 4=INVALID_WIRE_TYPE,
//                    5=INVALID_FIELD_NUM, 6=DEPTH_EXCEEDED, 7=LEN_BOUNDS, 8=BAD_TAG)
//     1025 = pb_val_lo (low 32 bits of decoded varint / fixed / zigzag)
//     1026 = pb_val_hi (high 32 bits of decoded varint / fixed / zigzag)
//     1027 = pb_len (bytes consumed)
//     1028 = pb_field_num (decoded field number)
//     1029 = pb_wire_type (0=varint, 1=i64, 2=len, 5=i32)
//     1030 = pb_payload_off (start offset of length-delimited payload)
//     1031 = pb_payload_len (length of length-delimited payload)
//     1032 = pb_fields_seen (count of fields skipped/validated)
//     1033 = pb_depth (nesting depth reached/current)
//     1034 = pb_cursor (final offset after parse/skip)
//   s[1536..1791] : Scratch (loop accumulators, varint state, frame stack)
//   s[2048..2079] : gRPC LPM & status/message output area
//     2048 = grpc_err (0=OK, 1=TRUNC, 2=BAD_COMP_FLAG, 3=COMP_MISMATCH,
//                      4=MAX_FRAME_EXCEEDED, 5=BAD_STATUS, 6=BAD_MESSAGE, 7=TRAILING_BYTES)
//     2049 = grpc_comp_flag (0 or 1)
//     2050 = grpc_msg_len (u32 BE message length)
//     2051 = grpc_payload_off (off + 5)
//     2052 = grpc_consumed (5 + msg_len)
//     2053 = grpc_status_code (0..16)
//     2054 = grpc_msg_ok (1 if valid)
//     2055 = grpc_msg_byte_len (validated message length)
//   s[3072..4095] : gRPC wire buffer
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, pb_ok, grpc_ok, abi_ver, magic)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn cmp_bytes_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  (r(s, a_off + i) & 255) == (r(s, b_off + i) & 255) ? s : w(s, acc_slot, 0);

fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc_slot:int) -> ints =
  iterate(cmp_bytes_step, n, w(s, acc_slot, 1), a_off, b_off, acc_slot);

fn wr_u32le(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);

fn pack_u32le(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = (b0 & 255) | ((b1 & 255) << 8) | ((b2 & 255) << 16) | ((b3 & 127) << 24) in
  (b3 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn rd_u32le(s:ints, off:int) -> int =
  pack_u32le(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

fn wr_u32be(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v >> 24) & 255), off + 1, (v >> 16) & 255), off + 2, (v >> 8) & 255), off + 3, v & 255);

fn pack_u32be(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = ((b0 & 127) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255) in
  (b0 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn rd_u32be(s:ints, off:int) -> int =
  pack_u32be(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

// Record check result at 7943+id, update passed(7937), total(7938), last_fail(7939)
fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

// ---------------------------------------------------------------------------
// Part A: Protobuf v3 Base-128 Varint (64-bit unsigned as (hi, lo))
// Scratch: 1536=hi, 1537=lo, 1538=len, 1539=done
// ---------------------------------------------------------------------------
fn lshr7_u32(x:int) -> int =
  let lo = (x & 2147483647) >> 7 in
  x < 0 ? (lo | 16777216) : lo;

fn pb_varint_enc_step(s:ints, i:int, off:int) -> ints =
  r(s, 1539) == 1 ? s :
  let hi = r(s, 1536) in
  let lo = r(s, 1537) in
  let pos = r(s, 1538) in
  let b = lo & 127 in
  let new_lo = lshr7_u32(lo) | ((hi & 63) << 25) | ((hi & 64) != 0 ? (-2147483647 - 1) : 0) in
  let new_hi = lshr7_u32(hi) in
  let more = (new_hi != 0 || new_lo != 0) ? 1 : 0 in
  let out_b = more == 1 ? (b | 128) : b in
  w(w(w(w(w(s, off + pos, out_b), 1536, new_hi), 1537, new_lo), 1538, pos + 1), 1539, more == 1 ? 0 : 1);

fn pb_varint_enc(s:ints, off:int, hi:int, lo:int) -> ints =
  let s1 = iterate(pb_varint_enc_step, 10, w(w(w(w(s, 1536, hi), 1537, lo), 1538, 0), 1539, 0), off) in
  w(w(s1, 1024, 0), 1027, r(s1, 1538));

// Decode base-128 varint from s[off..off+avail).
// Strict checks: TRUNC (1), OVERFLOW >64-bit (2), NON_CANONICAL trailing 0x00 (3).
// Scratch: 1540=hi, 1541=lo, 1542=shift, 1543=len, 1544=done, 1545=err
fn pb_varint_dec_step(s:ints, i:int, off:int, avail:int) -> ints =
  (r(s, 1544) == 1 || r(s, 1545) != 0) ? s :
  (i >= avail ? w(s, 1545, 1) :
  let b = r(s, off + i) & 255 in
  let low7 = b & 127 in
  let cont = (b & 128) != 0 ? 1 : 0 in
  let hi = r(s, 1540) in
  let lo = r(s, 1541) in
  let sh = r(s, 1542) in
  i == 9 ?
    (cont == 1 || low7 > 1 ? w(s, 1545, 2) :
    (b == 0 ? w(s, 1545, 3) :
    w(w(w(w(s, 1540, low7 == 1 ? (hi | (-2147483647 - 1)) : hi), 1541, lo), 1543, 10), 1544, 1))) :
  let lo_add = sh == 0 ? low7 : (sh == 7 ? (low7 << 7) : (sh == 14 ? (low7 << 14) : (sh == 21 ? (low7 << 21) : (sh == 28 ? (((low7 & 7) << 28) | ((low7 & 8) != 0 ? (-2147483647 - 1) : 0)) : 0)))) in
  let hi_add = sh == 28 ? (low7 >> 4) : (sh == 35 ? (low7 << 3) : (sh == 42 ? (low7 << 10) : (sh == 49 ? (low7 << 17) : (sh == 56 ? (low7 << 24) : 0)))) in
  let new_lo = lo | lo_add in
  let new_hi = hi | hi_add in
  cont == 0 ?
    (i > 0 && b == 0 ? w(s, 1545, 3) :
    w(w(w(w(s, 1540, new_hi), 1541, new_lo), 1543, i + 1), 1544, 1)) :
    w(w(w(w(s, 1540, new_hi), 1541, new_lo), 1542, sh + 7), 1543, i + 1));

fn pb_varint_dec(s:ints, off:int, avail:int) -> ints =
  let s1 = iterate(pb_varint_dec_step, 10,
    w(w(w(w(w(w(s, 1540, 0), 1541, 0), 1542, 0), 1543, 0), 1544, 0), 1545, 0),
    off, avail) in
  let err0 = r(s1, 1545) in
  let done = r(s1, 1544) in
  let err = err0 != 0 ? err0 : (done == 0 ? 2 : 0) in
  err != 0 ?
    w(w(w(w(s1, 1024, err), 1025, 0), 1026, 0), 1027, 0) :
    w(w(w(w(s1, 1024, 0), 1025, r(s1, 1541)), 1026, r(s1, 1540)), 1027, r(s1, 1543));

// ---------------------------------------------------------------------------
// Part B: ZigZag sint32 / sint64 (trap-free on all i32 bit patterns)
// ---------------------------------------------------------------------------
fn shl1_u32(x:int) -> int =
  let lo = (x & 1073741823) << 1 in
  (x & 1073741824) != 0 ? (lo | (-2147483647 - 1)) : lo;

fn lshr1_u32(x:int) -> int =
  let lo = (x & 2147483647) >> 1 in
  x < 0 ? (lo | 1073741824) : lo;

fn zz32_enc(n:int) -> int = shl1_u32(n) ^ (n < 0 ? -1 : 0);
fn zz32_dec(u:int) -> int = lshr1_u32(u) ^ ((u & 1) == 1 ? -1 : 0);

fn zz64_enc_to(s:ints, hi:int, lo:int) -> ints =
  let sign = hi < 0 ? -1 : 0 in
  let sh_lo = shl1_u32(lo) in
  let sh_hi = shl1_u32(hi) | (lo < 0 ? 1 : 0) in
  w(w(w(s, 1024, 0), 1025, sh_lo ^ sign), 1026, sh_hi ^ sign);

fn zz64_dec_to(s:ints, hi:int, lo:int) -> ints =
  let mask = (lo & 1) == 1 ? -1 : 0 in
  let sh_lo = lshr1_u32(lo) | ((hi & 1) == 1 ? (-2147483647 - 1) : 0) in
  let sh_hi = lshr1_u32(hi) in
  w(w(w(s, 1024, 0), 1025, sh_lo ^ mask), 1026, sh_hi ^ mask);

// ---------------------------------------------------------------------------
// Part C: fixed32 / fixed64 (LE)
// ---------------------------------------------------------------------------
fn pb_fixed32_enc(s:ints, off:int, v:int) -> ints =
  w(w(wr_u32le(s, off, v), 1024, 0), 1027, 4);

fn pb_fixed32_dec(s:ints, off:int, avail:int) -> ints =
  avail < 4 ? w(w(w(s, 1024, 1), 1025, 0), 1027, 0) :
  w(w(w(w(s, 1024, 0), 1025, rd_u32le(s, off)), 1026, 0), 1027, 4);

fn pb_fixed64_enc(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(wr_u32le(wr_u32le(s, off, lo), off + 4, hi), 1024, 0), 1027, 8);

fn pb_fixed64_dec(s:ints, off:int, avail:int) -> ints =
  avail < 8 ? w(w(w(w(s, 1024, 1), 1025, 0), 1026, 0), 1027, 0) :
  w(w(w(w(s, 1024, 0), 1025, rd_u32le(s, off)), 1026, rd_u32le(s, off + 4)), 1027, 8);

// ---------------------------------------------------------------------------
// Part D: Field Tag & Length-Delimited Codecs
// ---------------------------------------------------------------------------
fn pb_tag_enc(s:ints, off:int, fnum:int, wt:int) -> ints =
  fnum <= 0 ? w(w(s, 1024, 5), 1027, 0) :
  ((wt < 0 || wt > 5) ? w(w(s, 1024, 4), 1027, 0) :
  pb_varint_enc(s, off, (fnum >> 29) & 7, (fnum << 3) | (wt & 7)));

fn pb_tag_dec(s:ints, off:int, avail:int) -> ints =
  let s1 = pb_varint_dec(s, off, avail) in
  r(s1, 1024) != 0 ? s1 :
  let lo = r(s1, 1025) in
  let hi = r(s1, 1026) in
  let wt = lo & 7 in
  let fnum = ((lo >> 3) & 536870911) | ((hi & 7) << 29) in
  (hi & -8) != 0 ? w(s1, 1024, 8) :
  ((wt == 6 || wt == 7) ? w(s1, 1024, 4) :
  (fnum == 0 ? w(s1, 1024, 5) :
  w(w(w(s1, 1024, 0), 1028, fnum), 1029, wt)));

// Length-delimited field encode: tag + len varint + payload bytes (max 512)
fn pb_ld_enc(s:ints, off:int, fnum:int, src_off:int, n:int) -> ints =
  (n < 0 || n > 512) ? w(w(s, 1024, 7), 1027, 0) :
  let s1 = pb_tag_enc(s, off, fnum, 2) in
  r(s1, 1024) != 0 ? s1 :
  let tlen = r(s1, 1027) in
  let s2 = pb_varint_enc(s1, off + tlen, 0, n) in
  let llen = r(s2, 1027) in
  let s3 = copy_bytes(s2, src_off, off + tlen + llen, n) in
  w(w(w(w(s3, 1024, 0), 1027, tlen + llen + n), 1030, off + tlen + llen), 1031, n);

// Decode length-delimited payload starting at the length varint
fn pb_ld_payload_dec(s:ints, off:int, avail:int) -> ints =
  let s1 = pb_varint_dec(s, off, avail) in
  r(s1, 1024) != 0 ? s1 :
  let hi = r(s1, 1026) in
  let n = r(s1, 1025) in
  let vlen = r(s1, 1027) in
  (hi != 0 || n < 0 || n > 512 || n > (avail - vlen)) ? w(s1, 1024, 7) :
  w(w(w(w(s1, 1024, 0), 1030, off + vlen), 1031, n), 1027, vlen + n);

// ---------------------------------------------------------------------------
// Part E: Unknown-Field Skip & Nested Message Depth/Length Validator
// Scratch: 1550=cur, 1551=end, 1552=fields, 1553=err, 1554=done
// ---------------------------------------------------------------------------
fn pb_skip_step(s:ints, i:int) -> ints =
  (r(s, 1554) == 1 || r(s, 1553) != 0) ? s :
  let cur = r(s, 1550) in
  let end = r(s, 1551) in
  cur >= end ? w(s, 1554, 1) :
  let avail = end - cur in
  let s1 = pb_tag_dec(s, cur, avail) in
  let e1 = r(s1, 1024) in
  e1 != 0 ? w(s1, 1553, e1) :
  let tlen = r(s1, 1027) in
  let wt = r(s1, 1029) in
  let p = cur + tlen in
  let pav = end - p in
  wt == 0 ?
    let s2 = pb_varint_dec(s1, p, pav) in
    let e2 = r(s2, 1024) in
    e2 != 0 ? w(s2, 1553, e2) :
    w(w(s2, 1550, p + r(s2, 1027)), 1552, r(s2, 1552) + 1) :
  (wt == 1 ?
    (pav < 8 ? w(s1, 1553, 1) :
    w(w(s1, 1550, p + 8), 1552, r(s1, 1552) + 1)) :
  (wt == 2 ?
    let s2 = pb_ld_payload_dec(s1, p, pav) in
    let e2 = r(s2, 1024) in
    e2 != 0 ? w(s2, 1553, e2) :
    w(w(s2, 1550, p + r(s2, 1027)), 1552, r(s2, 1552) + 1) :
  (wt == 5 ?
    (pav < 4 ? w(s1, 1553, 1) :
    w(w(s1, 1550, p + 4), 1552, r(s1, 1552) + 1)) :
    w(s1, 1553, 4))));

fn pb_skip_all(s:ints, start:int, end:int, max_fields:int) -> ints =
  let s1 = iterate(pb_skip_step, max_fields,
    w(w(w(w(w(s, 1550, start), 1551, end), 1552, 0), 1553, 0), 1554, 0)) in
  let err = r(s1, 1553) in
  w(w(w(w(s1, 1024, err), 1032, r(s1, 1552)), 1034, r(s1, 1550)), 1027, r(s1, 1550) - start);

// Validate nested length-delimited message chain where every field with wire type 2
// and field_number == 10 (nested message marker) is entered iteratively.
// Stack: sp at 1560, entries at 1600+sp (end_off) and 1632+sp (depth).
// Tracking: 1561=cur, 1562=end, 1563=depth, 1564=max_depth, 1565=fields, 1566=err, 1567=done, 1568=max_seen_depth
fn pb_nested_push(s:ints, end:int, depth:int, sub_off:int, sub_len:int) -> ints =
  let nd = depth + 1 in
  nd > r(s, 1564) ? w(s, 1566, 6) :
  let sp = r(s, 1560) in
  sp >= 16 ? w(s, 1566, 6) :
  let max_seen = nd > r(s, 1568) ? nd : r(s, 1568) in
  w(w(w(w(w(w(w(w(s,
    1600 + sp, end),
    1632 + sp, depth),
    1560, sp + 1),
    1561, sub_off),
    1562, sub_off + sub_len),
    1563, nd),
    1568, max_seen),
    1565, r(s, 1565) + 1);

fn pb_nested_step(s:ints, i:int) -> ints =
  (r(s, 1567) == 1 || r(s, 1566) != 0) ? s :
  let cur = r(s, 1561) in
  let end = r(s, 1562) in
  let depth = r(s, 1563) in
  cur == end ?
    (r(s, 1560) == 0 ? w(s, 1567, 1) :
    let nsp = r(s, 1560) - 1 in
    w(w(w(s, 1560, nsp), 1562, r(s, 1600 + nsp)), 1563, r(s, 1632 + nsp))) :
  (cur > end ? w(s, 1566, 7) :
  let s1 = pb_tag_dec(s, cur, end - cur) in
  r(s1, 1024) != 0 ? w(s1, 1566, r(s1, 1024)) :
  let fnum = r(s1, 1028) in
  let wt = r(s1, 1029) in
  let p = cur + r(s1, 1027) in
  let pav = end - p in
  (wt == 2 && fnum == 10) ?
    let s2 = pb_ld_payload_dec(s1, p, pav) in
    r(s2, 1024) != 0 ? w(s2, 1566, r(s2, 1024)) :
    pb_nested_push(s2, end, depth, r(s2, 1030), r(s2, 1031)) :
  (wt == 0 ?
    let s2 = pb_varint_dec(s1, p, pav) in
    r(s2, 1024) != 0 ? w(s2, 1566, r(s2, 1024)) :
    w(w(s2, 1561, p + r(s2, 1027)), 1565, r(s2, 1565) + 1) :
  (wt == 2 ?
    let s2 = pb_ld_payload_dec(s1, p, pav) in
    r(s2, 1024) != 0 ? w(s2, 1566, r(s2, 1024)) :
    w(w(s2, 1561, p + r(s2, 1027)), 1565, r(s2, 1565) + 1) :
  (wt == 1 ?
    (pav < 8 ? w(s1, 1566, 1) : w(w(s1, 1561, p + 8), 1565, r(s1, 1565) + 1)) :
  (wt == 5 ?
    (pav < 4 ? w(s1, 1566, 1) : w(w(s1, 1561, p + 4), 1565, r(s1, 1565) + 1)) :
    w(s1, 1566, 4))))));

fn pb_validate_nested(s:ints, start:int, end:int, max_depth:int) -> ints =
  let s1 = w(w(w(w(w(w(w(w(w(s,
    1560, 0), 1561, start), 1562, end), 1563, 0),
    1564, max_depth), 1565, 0), 1566, 0), 1567, 0), 1568, 0) in
  let s2 = iterate(pb_nested_step, 64, s1) in
  let err = r(s2, 1566) in
  w(w(w(w(s2, 1024, err), 1032, r(s2, 1565)), 1033, r(s2, 1568)), 1034, r(s2, 1561));

// ---------------------------------------------------------------------------
// Part F: gRPC Length-Prefixed-Message (LPM) Framing & Status/Message Validation
// ---------------------------------------------------------------------------
fn grpc_lpm_enc(s:ints, off:int, comp_flag:int, src_off:int, msg_len:int, max_frame_len:int) -> ints =
  (comp_flag != 0 && comp_flag != 1) ? w(s, 2048, 2) :
  ((msg_len < 0 || msg_len > max_frame_len) ? w(s, 2048, 4) :
  let s1 = wr_u32be(w(s, off, comp_flag), off + 1, msg_len) in
  let s2 = copy_bytes(s1, src_off, off + 5, msg_len) in
  w(w(w(w(w(s2, 2048, 0), 2049, comp_flag), 2050, msg_len), 2051, off + 5), 2052, 5 + msg_len));

fn grpc_lpm_dec(s:ints, off:int, avail:int, expect_comp:int, max_frame_len:int, strict_exact:int) -> ints =
  avail < 5 ? w(s, 2048, 1) :
  let flag = r(s, off) & 255 in
  (flag != 0 && flag != 1) ? w(s, 2048, 2) :
  ((expect_comp >= 0 && flag != expect_comp) ? w(s, 2048, 3) :
  let mlen = rd_u32be(s, off + 1) in
  (mlen < 0 || mlen > max_frame_len) ? w(s, 2048, 4) :
  (mlen > (avail - 5) ? w(s, 2048, 1) :
  ((strict_exact == 1 && (5 + mlen) != avail) ? w(s, 2048, 7) :
  w(w(w(w(w(s, 2048, 0), 2049, flag), 2050, mlen), 2051, off + 5), 2052, 5 + mlen))));

fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn is_hex(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;

// Validate canonical grpc-status string (0..16, no leading zero like "01")
fn grpc_status_val(s:ints, off:int, n:int) -> ints =
  (n <= 0 || n > 2) ? w(w(s, 2048, 5), 2053, -1) :
  let b0 = r(s, off) & 255 in
  is_digit(b0) == 0 ? w(w(s, 2048, 5), 2053, -1) :
  (n == 1 ?
    w(w(s, 2048, 0), 2053, b0 - 48) :
    let b1 = r(s, off + 1) & 255 in
    (b0 == 48 || is_digit(b1) == 0) ? w(w(s, 2048, 5), 2053, -1) :
    let code = (b0 - 48) * 10 + (b1 - 48) in
    code > 16 ? w(w(s, 2048, 5), 2053, -1) :
    w(w(s, 2048, 0), 2053, code));

// Validate grpc-message: printable ASCII (0x20..0x7e) and valid %XX percent-encoding
// Scratch: 1580=pct_rem, 1581=err
fn grpc_msg_step(s:ints, i:int, off:int) -> ints =
  r(s, 1581) != 0 ? s :
  let b = r(s, off + i) & 255 in
  let rem = r(s, 1580) in
  rem > 0 ?
    (is_hex(b) == 0 ? w(s, 1581, 6) : w(s, 1580, rem - 1)) :
  (b == 37 ? w(s, 1580, 2) :
  ((b >= 32 && b <= 126) ? s : w(s, 1581, 6)));

fn grpc_message_val(s:ints, off:int, n:int, max_len:int) -> ints =
  (n < 0 || n > max_len) ? w(w(w(s, 2048, 6), 2054, 0), 2055, 0) :
  let s1 = iterate(grpc_msg_step, n, w(w(s, 1580, 0), 1581, 0), off) in
  let err = r(s1, 1581) != 0 ? 6 : (r(s1, 1580) != 0 ? 6 : 0) in
  err != 0 ?
    w(w(w(s1, 2048, 6), 2054, 0), 2055, 0) :
    w(w(w(s1, 2048, 0), 2054, 1), 2055, n);

// ---------------------------------------------------------------------------
// Checks 1..20: Protobuf v3 Wire Codec
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  // Varint 1-byte roundtrip: 0, 1, 127
  let a = pb_varint_dec(pb_varint_enc(s, 0, 0, 0), 0, 1) in
  let ok0 = (r(a, 1024) == 0 && r(a, 1025) == 0 && r(a, 1026) == 0 && r(a, 1027) == 1 && r(a, 0) == 0) ? 1 : 0 in
  let b = pb_varint_dec(pb_varint_enc(a, 0, 0, 1), 0, 1) in
  let ok1 = (r(b, 1024) == 0 && r(b, 1025) == 1 && r(b, 1027) == 1 && r(b, 0) == 1) ? 1 : 0 in
  let c = pb_varint_dec(pb_varint_enc(b, 0, 0, 127), 0, 1) in
  let ok2 = (r(c, 1024) == 0 && r(c, 1025) == 127 && r(c, 1027) == 1 && r(c, 0) == 127) ? 1 : 0 in
  rec(c, 1, (ok0 == 1 && ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  // Varint multi-byte: 150 -> [0x96, 0x01], 300 -> [0xac, 0x02], 16384 -> [0x80, 0x80, 0x01]
  let a = pb_varint_dec(pb_varint_enc(s, 0, 0, 150), 0, 2) in
  let ok0 = (r(a, 1024) == 0 && r(a, 1025) == 150 && r(a, 1027) == 2 && r(a, 0) == 150 && r(a, 1) == 1) ? 1 : 0 in
  let b = pb_varint_dec(pb_varint_enc(a, 0, 0, 300), 0, 2) in
  let ok1 = (r(b, 1024) == 0 && r(b, 1025) == 300 && r(b, 1027) == 2 && r(b, 0) == 172 && r(b, 1) == 2) ? 1 : 0 in
  let c = pb_varint_dec(pb_varint_enc(b, 0, 0, 16384), 0, 3) in
  let ok2 = (r(c, 1024) == 0 && r(c, 1025) == 16384 && r(c, 1027) == 3 && r(c, 0) == 128 && r(c, 1) == 128 && r(c, 2) == 1) ? 1 : 0 in
  rec(c, 2, (ok0 == 1 && ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  // Varint 64-bit max (0xffffffffffffffff = 10 bytes: 9x 0xff, 0x01)
  let a = pb_varint_enc(s, 0, -1, -1) in
  let ok_enc = (r(a, 1024) == 0 && r(a, 1027) == 10 && r(a, 0) == 255 && r(a, 8) == 255 && r(a, 9) == 1) ? 1 : 0 in
  let b = pb_varint_dec(a, 0, 10) in
  let ok_dec = (r(b, 1024) == 0 && r(b, 1025) == -1 && r(b, 1026) == -1 && r(b, 1027) == 10) ? 1 : 0 in
  rec(b, 3, (ok_enc == 1 && ok_dec == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  // Reject varint overflow > 64-bit (10th byte = 0x02, and 11-byte stream with cont bit set)
  let s1 = w(w(w(w(w(w(w(w(w(w(s, 0, 255), 1, 255), 2, 255), 3, 255), 4, 255), 5, 255), 6, 255), 7, 255), 8, 255), 9, 2) in
  let e1 = r(pb_varint_dec(s1, 0, 10), 1024) in
  let s2 = w(w(s1, 9, 129), 10, 1) in
  let e2 = r(pb_varint_dec(s2, 0, 11), 1024) in
  rec(s2, 4, (e1 == 2 && e2 == 2) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  // Reject truncated varint (empty buffer & high bit set at EOF)
  let e0 = r(pb_varint_dec(s, 0, 0), 1024) in
  let s1 = w(w(s, 0, 172), 1, 128) in
  let e1 = r(pb_varint_dec(s1, 0, 2), 1024) in
  rec(s1, 5, (e0 == 1 && e1 == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  // Reject non-canonical overlong varint ([0x80, 0x00] and [0x81, 0x80, 0x00])
  let s1 = w(w(s, 0, 128), 1, 0) in
  let e1 = r(pb_varint_dec(s1, 0, 2), 1024) in
  let s2 = w(w(w(s1, 0, 129), 1, 128), 2, 0) in
  let e2 = r(pb_varint_dec(s2, 0, 3), 1024) in
  rec(s2, 6, (e1 == 3 && e2 == 3) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  // ZigZag sint32 roundtrip
  let ok0 = (zz32_enc(0) == 0 && zz32_dec(0) == 0) ? 1 : 0 in
  let ok1 = (zz32_enc(-1) == 1 && zz32_dec(1) == -1) ? 1 : 0 in
  let ok2 = (zz32_enc(1) == 2 && zz32_dec(2) == 1) ? 1 : 0 in
  let ok3 = (zz32_enc(-2) == 3 && zz32_dec(3) == -2) ? 1 : 0 in
  let ok4 = (zz32_enc(2147483647) == -2 && zz32_dec(-2) == 2147483647) ? 1 : 0 in
  let imin = -2147483647 - 1 in
  let ok5 = (zz32_enc(imin) == -1 && zz32_dec(-1) == imin) ? 1 : 0 in
  rec(s, 7, (ok0 == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  // ZigZag sint64 roundtrip: -1->1, -1000000->1999999, int64_min->uint64_max
  let a = zz64_enc_to(s, -1, -1) in
  let ok0 = (r(a, 1026) == 0 && r(a, 1025) == 1) ? 1 : 0 in
  let b = zz64_dec_to(a, 0, 1) in
  let ok1 = (r(b, 1026) == -1 && r(b, 1025) == -1) ? 1 : 0 in
  let c = zz64_enc_to(b, -1, -1000000) in
  let ok2 = (r(c, 1026) == 0 && r(c, 1025) == 1999999) ? 1 : 0 in
  let d = zz64_dec_to(c, 0, 1999999) in
  let ok3 = (r(d, 1026) == -1 && r(d, 1025) == -1000000) ? 1 : 0 in
  let imin = -2147483647 - 1 in
  let e = zz64_enc_to(d, imin, 0) in
  let ok4 = (r(e, 1026) == -1 && r(e, 1025) == -1) ? 1 : 0 in
  let f = zz64_dec_to(e, -1, -1) in
  let ok5 = (r(f, 1026) == imin && r(f, 1025) == 0) ? 1 : 0 in
  rec(f, 8, (ok0 == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  // fixed32 LE roundtrip
  let a = pb_fixed32_dec(pb_fixed32_enc(s, 0, 305419896), 0, 4) in // 0x12345678
  let ok0 = (r(a, 1024) == 0 && r(a, 1025) == 305419896 && r(a, 0) == 120 && r(a, 3) == 18 && r(a, 1027) == 4) ? 1 : 0 in
  let v2 = -559038737 in // 0xdeadbeef
  let b = pb_fixed32_dec(pb_fixed32_enc(a, 0, v2), 0, 4) in
  let ok1 = (r(b, 1024) == 0 && r(b, 1025) == v2 && r(b, 0) == 239 && r(b, 3) == 222) ? 1 : 0 in
  rec(b, 9, (ok0 == 1 && ok1 == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  // Reject truncated fixed32 (< 4 bytes)
  let e1 = r(pb_fixed32_dec(s, 0, 3), 1024) in
  let e2 = r(pb_fixed32_dec(s, 0, 0), 1024) in
  rec(s, 10, (e1 == 1 && e2 == 1) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  // fixed64 LE roundtrip (hi=0x01020304=16909060, lo=0x05060708=84281096)
  let a = pb_fixed64_dec(pb_fixed64_enc(s, 0, 16909060, 84281096), 0, 8) in
  let ok = (r(a, 1024) == 0 && r(a, 1026) == 16909060 && r(a, 1025) == 84281096 && r(a, 0) == 8 && r(a, 7) == 1 && r(a, 1027) == 8) ? 1 : 0 in
  rec(a, 11, ok);

fn chk_12(s:ints) -> ints =
  // Reject truncated fixed64 (< 8 bytes)
  let e1 = r(pb_fixed64_dec(s, 0, 7), 1024) in
  let e2 = r(pb_fixed64_dec(s, 0, 4), 1024) in
  rec(s, 12, (e1 == 1 && e2 == 1) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // Field tag encode/decode roundtrip (f1/w0, f15/w2, f2047/w5)
  let a = pb_tag_dec(pb_tag_enc(s, 0, 1, 0), 0, 4) in
  let ok0 = (r(a, 1024) == 0 && r(a, 1028) == 1 && r(a, 1029) == 0 && r(a, 1027) == 1 && r(a, 0) == 8) ? 1 : 0 in
  let b = pb_tag_dec(pb_tag_enc(a, 0, 15, 2), 0, 4) in
  let ok1 = (r(b, 1024) == 0 && r(b, 1028) == 15 && r(b, 1029) == 2 && r(b, 1027) == 1 && r(b, 0) == 122) ? 1 : 0 in
  let c = pb_tag_dec(pb_tag_enc(b, 0, 2047, 5), 0, 4) in
  let ok2 = (r(c, 1024) == 0 && r(c, 1028) == 2047 && r(c, 1029) == 5 && r(c, 1027) == 2) ? 1 : 0 in
  rec(c, 13, (ok0 == 1 && ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // Reject field_number == 0 (both encode and decode)
  let e_enc = r(pb_tag_enc(s, 0, 0, 0), 1024) in
  let e_dec = r(pb_tag_dec(w(s, 0, 2), 0, 1), 1024) in // field 0, wire type 2
  rec(s, 14, (e_enc == 5 && e_dec == 5) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  // Reject invalid wire types 6 and 7 (encode and decode)
  let e_enc6 = r(pb_tag_enc(s, 0, 1, 6), 1024) in
  let e_enc7 = r(pb_tag_enc(s, 0, 1, 7), 1024) in
  let e_dec6 = r(pb_tag_dec(w(s, 0, 14), 0, 1), 1024) in // (1<<3)|6 = 14
  let e_dec7 = r(pb_tag_dec(w(s, 0, 15), 0, 1), 1024) in // (1<<3)|7 = 15
  rec(s, 15, (e_enc6 == 4 && e_enc7 == 4 && e_dec6 == 4 && e_dec7 == 4) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // Length-delimited empty "" and "testing" (field 2, wire 2 -> 0x12 0x07 "testing")
  let s0 = pb_ld_enc(s, 0, 2, 500, 0) in
  let ok0 = (r(s0, 1024) == 0 && r(s0, 1027) == 2 && r(s0, 0) == 18 && r(s0, 1) == 0) ? 1 : 0 in
  let s1 = w(w(w(w(w(w(w(s0, 500, 116), 501, 101), 502, 115), 503, 116), 504, 105), 505, 110), 506, 103) in
  let s2 = pb_ld_enc(s1, 0, 2, 500, 7) in
  let ok1 = (r(s2, 1024) == 0 && r(s2, 1027) == 9 && r(s2, 0) == 18 && r(s2, 1) == 7) ? 1 : 0 in
  let s3 = pb_ld_payload_dec(s2, 1, 8) in
  let s4 = bytes_eq(s3, r(s3, 1030), 500, 7, 1599) in
  let ok2 = (r(s4, 1024) == 0 && r(s4, 1031) == 7 && r(s4, 1599) == 1) ? 1 : 0 in
  rec(s4, 16, (ok0 == 1 && ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  // Reject length-delimited out of bounds (declared len > avail, and > MAX_PB_LEN=512)
  let s1 = w(w(w(s, 0, 10), 1, 1), 2, 2) in // len=10, avail=3
  let e1 = r(pb_ld_payload_dec(s1, 0, 3), 1024) in
  let s2 = pb_varint_enc(s1, 0, 0, 600) in
  let e2 = r(pb_ld_payload_dec(s2, 0, 100), 1024) in
  rec(s2, 17, (e1 == 7 && e2 == 7) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  // Unknown-field skip across wire types 0 (varint), 1 (fixed64), 2 (len-delim), 5 (fixed32)
  let s0 = pb_tag_enc(s, 0, 1, 0) in
  let p1 = r(s0, 1027) in
  let s1 = pb_varint_enc(s0, p1, 0, 300) in
  let p2 = p1 + r(s1, 1027) in
  let s2 = pb_tag_enc(s1, p2, 2, 1) in
  let p3 = p2 + r(s2, 1027) in
  let s3 = pb_fixed64_enc(s2, p3, 1, 2) in
  let p4 = p3 + 8 in
  let s4 = pb_ld_enc(s3, p4, 3, 500, 3) in
  let p5 = p4 + r(s4, 1027) in
  let s5 = pb_tag_enc(s4, p5, 4, 5) in
  let p6 = p5 + r(s5, 1027) in
  let s6 = pb_fixed32_enc(s5, p6, 42) in
  let total = p6 + 4 in
  let s7 = pb_skip_all(s6, 0, total, 8) in
  rec(s7, 18, (r(s7, 1024) == 0 && r(s7, 1032) == 4 && r(s7, 1034) == total) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  // Nested message valid depth 2: field 10 { field 10 { field 1 = 150 } }
  let inner = pb_varint_enc(pb_tag_enc(s, 600, 1, 0), 601, 0, 150) in // 3 bytes at 600
  let mid = pb_ld_enc(inner, 620, 10, 600, 3) in // 5 bytes at 620
  let outer = pb_ld_enc(mid, 0, 10, 620, 5) in // 7 bytes at 0
  let v = pb_validate_nested(outer, 0, 7, 8) in
  rec(v, 19, (r(v, 1024) == 0 && r(v, 1033) == 2 && r(v, 1032) == 3) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  // Nested message reject: depth exceeded (> max_depth=2) & inner length > outer length
  let inner = pb_varint_enc(pb_tag_enc(s, 600, 1, 0), 601, 0, 1) in // 2 bytes
  let l1 = pb_ld_enc(inner, 620, 10, 600, 2) in // 4 bytes
  let l2 = pb_ld_enc(l1, 640, 10, 620, 4) in // 6 bytes
  let l3 = pb_ld_enc(l2, 0, 10, 640, 6) in // 8 bytes (depth 3)
  let e_depth = r(pb_validate_nested(l3, 0, 8, 2), 1024) in
  // Corrupted inner length exceeding outer frame
  let bad = w(w(w(w(l3, 0, 82), 1, 3), 2, 82), 3, 5) in // f10 len=3, inside f10 len=5 (> remaining 1)
  let e_len = r(pb_validate_nested(bad, 0, 5, 8), 1024) in
  rec(bad, 20, (e_depth == 6 && e_len == 7) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 21..32: gRPC LPM Framing & Status/Message Validation
// ---------------------------------------------------------------------------
fn chk_21(s:ints) -> ints =
  // Uncompressed LPM encode/decode ("hello" = 5 bytes)
  let s0 = w(w(w(w(w(s, 3500, 104), 3501, 101), 3502, 108), 3503, 108), 3504, 111) in
  let s1 = grpc_lpm_enc(s0, 3072, 0, 3500, 5, 4096) in
  let ok_hdr = (r(s1, 3072) == 0 && r(s1, 3073) == 0 && r(s1, 3074) == 0 && r(s1, 3075) == 0 && r(s1, 3076) == 5) ? 1 : 0 in
  let s2 = grpc_lpm_dec(s1, 3072, 10, 0, 4096, 1) in
  let s3 = bytes_eq(s2, r(s2, 2051), 3500, 5, 1599) in
  rec(s3, 21, (ok_hdr == 1 && r(s3, 2048) == 0 && r(s3, 2049) == 0 && r(s3, 2050) == 5 && r(s3, 2052) == 10 && r(s3, 1599) == 1) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Compressed LPM frame (flag=1, 12 bytes, expect_comp=1)
  let s1 = grpc_lpm_enc(s, 3072, 1, 3500, 12, 4096) in
  let s2 = grpc_lpm_dec(s1, 3072, 17, 1, 4096, 1) in
  rec(s2, 22, (r(s2, 2048) == 0 && r(s2, 2049) == 1 && r(s2, 2050) == 12 && r(s2, 2052) == 17) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Empty payload LPM frame (flag=0, len=0, 5 bytes)
  let s1 = grpc_lpm_enc(s, 3072, 0, 3500, 0, 4096) in
  let s2 = grpc_lpm_dec(s1, 3072, 5, 0, 4096, 1) in
  rec(s2, 23, (r(s2, 2048) == 0 && r(s2, 2050) == 0 && r(s2, 2052) == 5) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // Reject truncated LPM header (< 5 bytes)
  let e1 = r(grpc_lpm_dec(s, 3072, 4, -1, 4096, 0), 2048) in
  let e2 = r(grpc_lpm_dec(s, 3072, 0, -1, 4096, 0), 2048) in
  rec(s, 24, (e1 == 1 && e2 == 1) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // Reject truncated LPM payload (declared len=10, avail=12 -> needs 15)
  let s1 = wr_u32be(w(s, 3072, 0), 3073, 10) in
  let e1 = r(grpc_lpm_dec(s1, 3072, 12, -1, 4096, 0), 2048) in
  rec(s1, 25, e1 == 1 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Reject invalid compressed flag (0x02, 0xff)
  let s1 = wr_u32be(w(s, 3072, 2), 3073, 0) in
  let e1 = r(grpc_lpm_dec(s1, 3072, 5, -1, 4096, 0), 2048) in
  let s2 = w(s1, 3072, 255) in
  let e2 = r(grpc_lpm_dec(s2, 3072, 5, -1, 4096, 0), 2048) in
  let e3 = r(grpc_lpm_enc(s2, 3072, 2, 3500, 0, 4096), 2048) in
  rec(s2, 26, (e1 == 2 && e2 == 2 && e3 == 2) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // Compressed-flag mismatch guard (flag=1 when expect=0, flag=0 when expect=1)
  let s1 = wr_u32be(w(s, 3072, 1), 3073, 0) in
  let e1 = r(grpc_lpm_dec(s1, 3072, 5, 0, 4096, 0), 2048) in
  let s2 = w(s1, 3072, 0) in
  let e2 = r(grpc_lpm_dec(s2, 3072, 5, 1, 4096, 0), 2048) in
  rec(s2, 27, (e1 == 3 && e2 == 3) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Max frame size guard (declared len=1025 > max=1024, and encode > max)
  let s1 = wr_u32be(w(s, 3072, 0), 3073, 1025) in
  let e1 = r(grpc_lpm_dec(s1, 3072, 2000, -1, 1024, 0), 2048) in
  let e2 = r(grpc_lpm_enc(s1, 3072, 0, 3500, 1025, 1024), 2048) in
  rec(s1, 28, (e1 == 4 && e2 == 4) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  // Reject trailing bytes in strict single-frame decode
  let s1 = wr_u32be(w(s, 3072, 0), 3073, 3) in
  let e1 = r(grpc_lpm_dec(s1, 3072, 9, -1, 4096, 1), 2048) in // 5+3=8 != 9
  rec(s1, 29, e1 == 7 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // Valid grpc-status codes: "0", "3", "14", "16"
  let a = grpc_status_val(w(s, 3600, 48), 3600, 1) in
  let ok0 = (r(a, 2048) == 0 && r(a, 2053) == 0) ? 1 : 0 in
  let b = grpc_status_val(w(a, 3600, 51), 3600, 1) in
  let ok1 = (r(b, 2048) == 0 && r(b, 2053) == 3) ? 1 : 0 in
  let c = grpc_status_val(w(w(b, 3600, 49), 3601, 52), 3600, 2) in
  let ok2 = (r(c, 2048) == 0 && r(c, 2053) == 14) ? 1 : 0 in
  let d = grpc_status_val(w(w(c, 3600, 49), 3601, 54), 3600, 2) in
  let ok3 = (r(d, 2048) == 0 && r(d, 2053) == 16) ? 1 : 0 in
  rec(d, 30, (ok0 == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  // Reject invalid grpc-status: empty, "17", "0a", "01"
  let e0 = r(grpc_status_val(s, 3600, 0), 2048) in
  let e1 = r(grpc_status_val(w(w(s, 3600, 49), 3601, 55), 3600, 2), 2048) in // "17"
  let e2 = r(grpc_status_val(w(w(s, 3600, 48), 3601, 97), 3600, 2), 2048) in // "0a"
  let e3 = r(grpc_status_val(w(w(s, 3600, 48), 3601, 49), 3600, 2), 2048) in // "01"
  rec(s, 31, (e0 == 5 && e1 == 5 && e2 == 5 && e3 == 5) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // grpc-message: accept "bad%20ok" (8 bytes), reject control (0x0a), invalid "%2Z", truncated "%2"
  let s1 = w(w(w(w(w(w(w(w(s, 3700, 98), 3701, 97), 3702, 100), 3703, 37), 3704, 50), 3705, 48), 3706, 111), 3707, 107) in
  let a = grpc_message_val(s1, 3700, 8, 128) in
  let ok0 = (r(a, 2048) == 0 && r(a, 2054) == 1 && r(a, 2055) == 8) ? 1 : 0 in
  let e1 = r(grpc_message_val(w(a, 3700, 10), 3700, 1, 128), 2048) in // LF
  let e2 = r(grpc_message_val(w(w(w(a, 3700, 37), 3701, 50), 3702, 90), 3700, 3, 128), 2048) in // %2Z
  let e3 = r(grpc_message_val(w(w(a, 3700, 37), 3701, 50), 3700, 2, 128), 2048) in // %2
  rec(a, 32, (ok0 == 1 && e1 == 6 && e2 == 6 && e3 == 6) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_pb_a(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_pb_b(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))))));

fn run_grpc(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 20, w(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_range_step, 12, w(s1, 1597, 0), 7964, 1597) in
  let pb_ok = r(s2, 1598) == 20 ? 1 : 0 in
  let grpc_ok = r(s2, 1597) == 12 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 32 && total == 32 && pb_ok == 1 && grpc_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, pb_ok), 7941, grpc_ok), 7942, 1), 7943, 1346520914);

fn main(s:ints) -> ints =
  finish(run_grpc(run_pb_b(run_pb_a(zero_range(s, 7936, 48)))));
