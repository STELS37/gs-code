// Apache Thrift TBinaryProtocol & TCompactProtocol Security Verifier Guard
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input Thrift wire bytes
//   s[1024..1047] : parser state & outputs
//     1024=err, 1025=off, 1026=depth, 1027=last_fid, 1028=done, 1029=tlen,
//     1030=msg_type, 1031=name_len, 1032=var_val, 1033=var_len, 1034=var_err
//   s[7936..7943] : (overall_ok, passed, total, last_fail, bin_ok, cmp_ok, abi_ver=1, magic=0x54485246)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (no signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru32_cap(s:ints, off:int) -> int =
  (u8(s, off) != 0 || u8(s, off + 1) != 0) ? 65537 : (u8(s, off + 2) * 256 + u8(s, off + 3));

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = w(w(s, i, a & 255), i + 1, b & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  w(w(s, 1024, code), 1028, 1);

// ---------------------------------------------------------------------------
// Shared validators
// ---------------------------------------------------------------------------
fn is_valid_mtype(mt:int) -> int = (mt >= 1 && mt <= 4) ? 1 : 0;

fn is_valid_bin_type(t:int) -> int =
  (t == 2 || t == 3 || t == 4 || t == 6 || t == 8 || t == 10 ||
   t == 11 || t == 12 || t == 13 || t == 14 || t == 15) ? 1 : 0;

fn is_valid_cmp_type(t:int) -> int = (t >= 1 && t <= 12) ? 1 : 0;

fn ascii_step(s:ints, i:int, base:int) -> ints =
  let ch = u8(s, base + i) in
  (ch < 32 || ch > 126) ? w(s, 1034, 1) : s;

fn check_ascii_name(s:ints, base:int, nlen:int) -> ints =
  iterate(ascii_step, nlen, w(s, 1034, 0), base);

// Canonical unsigned varint (max 5 bytes, rejects trailing 0x00 continuation)
fn varint_step(s:ints, idx:int, _d:int) -> ints =
  let verr = r(s, 1034) in
  let vlen = r(s, 1033) in
  let off = r(s, 1025) in
  let tlen = r(s, 1029) in
  (verr != 0 || vlen > 0) ? s :
  (off + idx) >= tlen ? w(s, 1034, 1) :
  idx >= 5 ? w(s, 1034, 8) :
  let b = u8(s, off + idx) in
  let low = b & 127 in
  let mult = idx == 0 ? 1 : idx == 1 ? 128 : idx == 2 ? 16384 : idx == 3 ? 2097152 : 268435456 in
  let acc = idx == 4 ? r(s, 1032) : (r(s, 1032) + low * mult) in
  (b & 128) == 0 ?
    ((idx > 0 && b == 0) ? w(s, 1034, 8) :
     w(w(s, 1032, acc), 1033, idx + 1)) :
    w(s, 1032, acc);

fn read_varint_at(s:ints, off:int, tlen:int) -> ints =
  off >= tlen ? w(s, 1034, 1) :
  let b0 = u8(s, off) in
  (b0 & 128) == 0 ? w(w(w(s, 1032, b0), 1033, 1), 1025, off + 1) :
  (off + 1) >= tlen ? w(s, 1034, 1) :
  let b1 = u8(s, off + 1) in
  (b1 & 128) == 0 ? (b1 == 0 ? w(s, 1034, 8) : w(w(w(s, 1032, (b0 & 127) + b1 * 128), 1033, 2), 1025, off + 2)) :
  (off + 2) >= tlen ? w(s, 1034, 1) :
  let b2 = u8(s, off + 2) in
  (b2 & 128) == 0 ? (b2 == 0 ? w(s, 1034, 8) : w(w(w(s, 1032, (b0 & 127) + (b1 & 127) * 128 + b2 * 16384), 1033, 3), 1025, off + 3)) :
  (off + 3) >= tlen ? w(s, 1034, 1) :
  let b3 = u8(s, off + 3) in
  (b3 & 128) == 0 ? (b3 == 0 ? w(s, 1034, 8) : w(w(w(s, 1032, (b0 & 127) + (b1 & 127) * 128 + (b2 & 127) * 16384 + b3 * 2097152), 1033, 4), 1025, off + 4)) :
  (off + 4) >= tlen ? w(s, 1034, 1) :
  let b4 = u8(s, off + 4) in
  (b4 & 128) == 0 ? (b4 == 0 ? w(s, 1034, 8) : w(w(w(s, 1032, (b0 & 127) + (b1 & 127) * 128 + (b2 & 127) * 16384 + (b3 & 127) * 2097152), 1033, 5), 1025, off + 5)) :
  w(s, 1034, 8);

fn read_varint(s:ints) -> ints =
  let s0 = w(w(w(s, 1032, 0), 1033, 0), 1034, 0) in
  read_varint_at(s0, r(s0, 1025), r(s0, 1029));

// ---------------------------------------------------------------------------
// TBinaryProtocol Parser
// ---------------------------------------------------------------------------
fn bin_step_list_set(s:ints, off:int, tlen:int) -> ints =
  let et = u8(s, off) in
  let sz = ru32_cap(s, off + 1) in
  (off + 5) > tlen ? __l_fail(s, 1) :
  is_valid_bin_type(et) == 0 ? __l_fail(s, 5) :
  sz > 32 ? __l_fail(s, 10) :
  w(s, 1025, off + 5);

fn bin_step_map(s:ints, off:int, tlen:int) -> ints =
  let kt = u8(s, off) in
  let vt = u8(s, off + 1) in
  let sz = ru32_cap(s, off + 2) in
  (off + 6) > tlen ? __l_fail(s, 1) :
  (is_valid_bin_type(kt) == 0 || is_valid_bin_type(vt) == 0) ? __l_fail(s, 5) :
  sz > 32 ? __l_fail(s, 10) :
  w(s, 1025, off + 6);

fn bin_step_str(s:ints, off:int, tlen:int) -> ints =
  let slen = ru32_cap(s, off) in
  (off + 4) > tlen ? __l_fail(s, 1) :
  (slen > 256 || (off + 4 + slen) > tlen) ? __l_fail(s, 1) :
  w(s, 1025, off + 4 + slen);

fn bin_step_field(s:ints, _idx:int, _d:int) -> ints =
  let done = r(s, 1028) in
  let off = r(s, 1025) in
  let tlen = r(s, 1029) in
  let depth = r(s, 1026) in
  let ft = u8(s, off) in
  let p = off + 3 in
  done != 0 ? s :
  off >= tlen ? __l_fail(s, 6) :
  ft == 0 ?
    (depth == 0 ?
      ((off + 1) == tlen ? w(s, 1028, 1) : __l_fail(s, 6)) :
      w(w(s, 1025, off + 1), 1026, depth - 1)) :
  is_valid_bin_type(ft) == 0 ? __l_fail(s, 5) :
  (off + 3) > tlen ? __l_fail(s, 1) :
  (ft == 2 || ft == 3) ? ((p + 1) > tlen ? __l_fail(s, 1) : w(s, 1025, p + 1)) :
  ft == 6 ? ((p + 2) > tlen ? __l_fail(s, 1) : w(s, 1025, p + 2)) :
  ft == 8 ? ((p + 4) > tlen ? __l_fail(s, 1) : w(s, 1025, p + 4)) :
  (ft == 4 || ft == 10) ? ((p + 8) > tlen ? __l_fail(s, 1) : w(s, 1025, p + 8)) :
  ft == 11 ? bin_step_str(s, p, tlen) :
  ft == 12 ? (depth >= 8 ? __l_fail(s, 11) : w(w(s, 1025, p), 1026, depth + 1)) :
  (ft == 14 || ft == 15) ? bin_step_list_set(s, p, tlen) :
  ft == 13 ? bin_step_map(s, p, tlen) :
  __l_fail(s, 5);

fn __l_bin_body(s:ints, nlen:int, total_len:int) -> ints =
  let s0 = check_ascii_name(s, 8, nlen) in
  let after_hdr = 8 + nlen + 4 in
  r(s0, 1034) != 0 ? __l_fail(s0, 4) :
  after_hdr >= total_len ? __l_fail(s0, 1) :
  __l_bin_loop(w(w(s0, 1025, after_hdr), 1026, 0));

fn __l_bin_loop(s:ints) -> ints =
  let sf = iterate(bin_step_field, 24, s, 0) in
  r(sf, 1028) == 0 ? __l_fail(sf, 6) : sf;

fn parse_tbinary(s:ints, total_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1029, total_len) in
  let mt = u8(s0, 3) in
  let nlen = ru32_cap(s0, 4) in
  total_len < 8 ? __l_fail(s0, 1) :
  (u8(s0, 0) != 128 || u8(s0, 1) != 1 || u8(s0, 2) != 0) ? __l_fail(s0, 2) :
  is_valid_mtype(mt) == 0 ? __l_fail(s0, 3) :
  (nlen < 1 || nlen > 64) ? __l_fail(s0, 4) :
  (8 + nlen + 4) > total_len ? __l_fail(s0, 1) :
  __l_bin_body(w(w(s0, 1030, mt), 1031, nlen), nlen, total_len);

// ---------------------------------------------------------------------------
// TCompactProtocol Parser (no `let` inside ternary branches)
// ---------------------------------------------------------------------------
fn __l_cmp_varint_err(s:ints) -> ints =
  let o = r(s, 1025) in
  let t = r(s, 1029) in
  let b0 = u8(s, o) in
  o >= t ? __l_fail(s, 1) :
  (b0 & 128) == 0 ? w(w(w(s, 1032, b0), 1033, 1), 1025, o + 1) :
  read_varint_at(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), o, t);

fn __l_cmp_list_ext(s:ints) -> ints =
  let o = r(s, 1025) in
  let t = r(s, 1029) in
  let b0 = u8(s, o) in
  o >= t ? __l_fail(s, 1) :
  (b0 & 128) == 0 ? (b0 > 32 ? __l_fail(s, 10) : w(w(w(s, 1032, b0), 1033, 1), 1025, o + 1)) :
  read_varint_at(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), o, t);

fn cmp_step_list_set(s:ints, off:int, tlen:int) -> ints =
  let h = u8(s, off) in
  let sz0 = (h / 16) & 15 in
  let et = h & 15 in
  off >= tlen ? __l_fail(s, 1) :
  is_valid_cmp_type(et) == 0 ? __l_fail(s, 5) :
  sz0 < 15 ? w(s, 1025, off + 1) :
  __l_cmp_list_ext(w(s, 1025, off + 1));

fn __l_cmp_map_kv(s:ints) -> ints =
  let off = r(s, 1025) in
  let tlen = r(s, 1029) in
  let kv = u8(s, off) in
  off >= tlen ? __l_fail(s, 1) :
  (is_valid_cmp_type((kv / 16) & 15) == 0 || is_valid_cmp_type(kv & 15) == 0)
    ? __l_fail(s, 5)
    : w(s, 1025, off + 1);

fn cmp_step_map(s:ints) -> ints =
  let o = r(s, 1025) in
  let t = r(s, 1029) in
  let b0 = u8(s, o) in
  o >= t ? __l_fail(s, 1) :
  (b0 & 128) == 0 ? (b0 > 32 ? __l_fail(s, 10) : (b0 == 0 ? w(s, 1025, o + 1) : __l_cmp_map_kv(w(s, 1025, o + 1)))) :
  read_varint_at(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), o, t);

fn cmp_step_bin(s:ints) -> ints =
  let o = r(s, 1025) in
  let t = r(s, 1029) in
  let b0 = u8(s, o) in
  o >= t ? __l_fail(s, 1) :
  (b0 & 128) == 0 ? ((o + 1 + b0) > t ? __l_fail(s, 1) : w(s, 1025, o + 1 + b0)) :
  read_varint_at(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), o, t);

fn cmp_step_payload(s:ints, ctype:int) -> ints =
  let off = r(s, 1025) in
  let tlen = r(s, 1029) in
  let depth = r(s, 1026) in
  (ctype == 1 || ctype == 2) ? s :
  ctype == 3 ? ((off + 1) > tlen ? __l_fail(s, 1) : w(s, 1025, off + 1)) :
  (ctype == 4 || ctype == 5 || ctype == 6) ? __l_cmp_varint_err(s) :
  ctype == 7 ? ((off + 8) > tlen ? __l_fail(s, 1) : w(s, 1025, off + 8)) :
  ctype == 8 ? cmp_step_bin(s) :
  (ctype == 9 || ctype == 10) ? cmp_step_list_set(s, off, tlen) :
  ctype == 11 ? cmp_step_map(s) :
  ctype == 12 ? (depth >= 8 ? __l_fail(s, 11) : w(s, 1026, depth + 1)) :
  __l_fail(s, 5);

fn __l_cmp_delta0(s:ints, ctype:int) -> ints =
  let o = r(s, 1025) in
  let t = r(s, 1029) in
  let b0 = u8(s, o) in
  o >= t ? __l_fail(s, 1) :
  (b0 & 128) == 0 ? cmp_step_payload(w(w(s, 1025, o + 1), 1027, b0 / 2), ctype) :
  __l_fail(s, 8);

fn __l_cmp_field_go(s:ints, delta:int, ctype:int) -> ints =
  delta == 0 ? __l_cmp_delta0(s, ctype) :
  cmp_step_payload(w(s, 1027, r(s, 1027) + delta), ctype);

fn cmp_step_field(s:ints, _idx:int, _d:int) -> ints =
  let done = r(s, 1028) in
  let off = r(s, 1025) in
  let tlen = r(s, 1029) in
  let depth = r(s, 1026) in
  let fb = u8(s, off) in
  let delta = (fb / 16) & 15 in
  let ctype = fb & 15 in
  done != 0 ? s :
  off >= tlen ? __l_fail(s, 6) :
  fb == 0 ?
    (depth == 0 ?
      ((off + 1) == tlen ? w(s, 1028, 1) : __l_fail(s, 6)) :
      w(w(s, 1025, off + 1), 1026, depth - 1)) :
  is_valid_cmp_type(ctype) == 0 ? __l_fail(s, 5) :
  __l_cmp_field_go(w(s, 1025, off + 1), delta, ctype);

fn __l_cmp_loop(s:ints) -> ints =
  let sf = iterate(cmp_step_field, 24, s, 0) in
  r(sf, 1028) == 0 ? __l_fail(sf, 6) : sf;

fn __l_cmp_name(s:ints, off:int, nlen:int) -> ints =
  let s2 = check_ascii_name(s, off, nlen) in
  r(s2, 1034) != 0 ? __l_fail(s2, 4) :
  __l_cmp_loop(w(w(w(s2, 1025, off + nlen), 1026, 0), 1027, 0));

fn __l_cmp_seqid(s:ints) -> ints =
  let s1 = read_varint_at(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), 2, r(s, 1029)) in
  let ve1 = r(s1, 1034) in
  ve1 != 0 ? __l_fail(s1, ve1) :
  let _o2 = r(s1, 1025) in let _t2 = r(s1, 1029) in let s2 = read_varint_at(w(w(w(s1, 1032, 0), 1033, 0), 1034, 0), _o2, _t2) in
  let ve2 = r(s2, 1034) in
  let nlen = r(s2, 1032) in
  let off = r(s2, 1025) in
  let tlen = r(s2, 1029) in
  ve2 != 0 ? __l_fail(s2, ve2) :
  (nlen < 1 || nlen > 64) ? __l_fail(s2, 4) :
  (off + nlen) >= tlen ? __l_fail(s2, 1) :
  __l_cmp_name(s2, off, nlen);

fn parse_tcompact(s:ints, total_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1029, total_len) in
  let b1 = u8(s0, 1) in
  let ver = b1 & 31 in
  let mt = (b1 / 32) & 7 in
  total_len < 4 ? __l_fail(s0, 1) :
  u8(s0, 0) != 130 ? __l_fail(s0, 7) :
  ver != 1 ? __l_fail(s0, 7) :
  is_valid_mtype(mt) == 0 ? __l_fail(s0, 3) :
  __l_cmp_seqid(w(w(s0, 1030, mt), 1025, 2));

// ---------------------------------------------------------------------------
// Packet builders & check helpers
// ---------------------------------------------------------------------------
fn bin_hdr_ping(s:ints, mt:int) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = wb8(s0, 0, 128, 1, 0, mt, 0, 0, 0, 4) in
  let s2 = wb8(s1, 8, 112, 105, 110, 103, 0, 0, 0, 1) in
  wb1(s2, 16, 0);

fn cmp_hdr_ping(s:ints, b1:int) -> ints =
  let s0 = zero_range(s, 0, 128) in
  wb8(s0, 0, 130, b1, 1, 4, 112, 105, 110, 103);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// TBinaryProtocol checks (0..20)
// ---------------------------------------------------------------------------
fn run_bin_a(s:ints) -> ints =
  let s0 = chk_eq(parse_tbinary(bin_hdr_ping(s, 1), 17), 0, 1024, 0) in
  let b1 = wb8(wb8(wb8(zero_range(s0, 0, 64), 0, 128, 1, 0, 2, 0, 0, 0, 4), 8, 101, 99, 104, 111, 0, 0, 0, 2), 16, 8, 0, 1, 0, 0, 0, 42, 0) in
  let s1 = chk_eq(parse_tbinary(b1, 24), 1, 1024, 0) in
  let b2 = wb4(wb8(wb8(wb8(zero_range(s1, 0, 64), 0, 128, 1, 0, 3, 0, 0, 0, 3), 8, 101, 114, 114, 0, 0, 0, 3, 11), 16, 0, 1, 0, 0, 0, 2, 111, 107), 24, 0, 0, 0, 0) in
  let s2 = chk_eq(parse_tbinary(b2, 25), 2, 1024, 0) in
  let b3 = wb8(wb8(wb8(zero_range(s2, 0, 64), 0, 128, 1, 0, 4, 0, 0, 0, 3), 8, 108, 111, 103, 0, 0, 0, 4, 2), 16, 0, 1, 1, 3, 0, 2, 9, 0) in
  let s3 = chk_eq(parse_tbinary(b3, 24), 3, 1024, 0) in
  let b4 = wb8(wb8(wb8(zero_range(s3, 0, 64), 0, 128, 1, 0, 1, 0, 0, 0, 4), 8, 112, 105, 110, 103, 0, 0, 0, 1), 16, 12, 0, 1, 0, 0, 0, 0, 0) in
  let s4 = chk_eq(parse_tbinary(b4, 21), 4, 1024, 0) in
  let b5a = wb8(wb8(zero_range(s4, 0, 64), 0, 128, 1, 0, 1, 0, 0, 0, 4), 8, 112, 105, 110, 103, 0, 0, 0, 1) in
  let b5b = wb8(wb8(wb8(b5a, 16, 12, 0, 1, 12, 0, 1, 12, 0), 24, 1, 12, 0, 1, 12, 0, 1, 12), 32, 0, 1, 12, 0, 1, 12, 0, 1) in
  let b5c = wb8(wb2(b5b, 40, 0, 0), 42, 0, 0, 0, 0, 0, 0, 0, 0) in
  let s5 = chk_eq(parse_tbinary(b5c, 49), 5, 1024, 0) in
  let b6 = wb8(wb8(wb8(zero_range(s5, 0, 64), 0, 128, 1, 0, 1, 0, 0, 0, 4), 8, 112, 105, 110, 103, 0, 0, 0, 1), 16, 15, 0, 1, 8, 0, 0, 0, 32) in
  let s6 = chk_eq(parse_tbinary(wb1(b6, 24, 0), 25), 6, 1024, 0) in
  let b7a = wb8(wb8(zero_range(s6, 0, 64), 0, 128, 1, 0, 1, 0, 0, 0, 4), 8, 112, 105, 110, 103, 0, 0, 0, 1) in
  let b7b = wb8(wb8(b7a, 16, 14, 0, 1, 3, 0, 0, 0, 4), 24, 13, 0, 2, 11, 8, 0, 0, 0) in
  chk_eq(parse_tbinary(wb2(b7b, 32, 0, 0), 34), 7, 1024, 0);

fn run_bin_b(s:ints) -> ints =
  let s8 = chk_eq(parse_tbinary(bin_hdr_ping(s, 1), 7), 8, 1024, 1) in
  let s9 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s8, 1), 1, 2), 17), 9, 1024, 2) in
  let s10 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s9, 1), 2, 1), 17), 10, 1024, 2) in
  let s11 = chk_eq(parse_tbinary(bin_hdr_ping(s10, 0), 17), 11, 1024, 3) in
  let s12 = chk_eq(parse_tbinary(bin_hdr_ping(s11, 5), 17), 12, 1024, 3) in
  let s13 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s12, 1), 7, 0), 17), 13, 1024, 4) in
  let s14 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s13, 1), 7, 65), 17), 14, 1024, 4) in
  let s15 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s14, 1), 8, 10), 17), 15, 1024, 4) in
  let s16 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s15, 1), 16, 99), 17), 16, 1024, 5) in
  let s17 = chk_eq(parse_tbinary(bin_hdr_ping(s16, 1), 16), 17, 1024, 1) in
  let s18 = chk_eq(parse_tbinary(wb1(bin_hdr_ping(s17, 1), 17, 65), 18), 18, 1024, 6) in
  let b19 = wb8(wb8(wb8(zero_range(s18, 0, 64), 0, 128, 1, 0, 1, 0, 0, 0, 4), 8, 112, 105, 110, 103, 0, 0, 0, 1), 16, 15, 0, 1, 8, 0, 0, 0, 33) in
  let s19 = chk_eq(parse_tbinary(wb1(b19, 24, 0), 25), 19, 1024, 10) in
  let b20a = wb8(wb8(zero_range(s19, 0, 64), 0, 128, 1, 0, 1, 0, 0, 0, 4), 8, 112, 105, 110, 103, 0, 0, 0, 1) in
  let b20b = wb8(wb8(wb8(b20a, 16, 12, 0, 1, 12, 0, 1, 12, 0), 24, 1, 12, 0, 1, 12, 0, 1, 12), 32, 0, 1, 12, 0, 1, 12, 0, 1) in
  let b20c = wb8(wb4(b20b, 40, 12, 0, 1, 0), 44, 0, 0, 0, 0, 0, 0, 0, 0) in
  chk_eq(parse_tbinary(b20c, 53), 20, 1024, 11);

// ---------------------------------------------------------------------------
// TCompactProtocol checks (21..41)
// ---------------------------------------------------------------------------
fn run_cmp_a(s:ints) -> ints =
  let s21 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s, 33), 8, 0), 9), 21, 1024, 0) in
  let s22 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s21, 65), 8, 17, 18, 0, 0), 11), 22, 1024, 0) in
  let s23 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s22, 97), 8, 19, 7, 21, 42), 13), 23, 1024, 0) in
  let s24 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s23, 129), 8, 24, 2, 104, 105), 13), 24, 1024, 0) in
  let s25 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s24, 33), 8, 5, 10, 0, 0), 12), 25, 1024, 0) in
  let s26 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s25, 33), 8, 25, 53, 0, 0), 11), 26, 1024, 0) in
  let s27 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s26, 33), 8, 25, 245, 32, 0), 12), 27, 1024, 0) in
  let s28 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s27, 33), 8, 26, 3, 27, 0), 13), 28, 1024, 0) in
  let s29 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s28, 33), 8, 27, 2, 133, 0), 12), 29, 1024, 0) in
  let c30a = wb8(cmp_hdr_ping(s29, 33), 8, 28, 28, 28, 28, 28, 28, 28, 28) in
  let c30b = wb8(wb1(c30a, 16, 0), 17, 0, 0, 0, 0, 0, 0, 0, 0) in
  chk_eq(parse_tcompact(c30b, 25), 30, 1024, 0);

fn run_cmp_b(s:ints) -> ints =
  let s31 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s, 33), 8, 0), 2), 31, 1024, 1) in
  let s32 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s31, 33), 0, 129), 9), 32, 1024, 7) in
  let s33 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s32, 34), 8, 0), 9), 33, 1024, 7) in
  let s34 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s33, 1), 8, 0), 9), 34, 1024, 3) in
  let s35 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s34, 161), 8, 0), 9), 35, 1024, 3) in
  let s36 = chk_eq(parse_tcompact(wb2(cmp_hdr_ping(s35, 33), 2, 129, 0), 9), 36, 1024, 8) in
  let s37 = chk_eq(parse_tcompact(wb8(cmp_hdr_ping(s36, 33), 2, 129, 129, 129, 129, 129, 1, 0, 0), 10), 37, 1024, 8) in
  let s38 = chk_eq(parse_tcompact(wb1(cmp_hdr_ping(s37, 33), 3, 0), 9), 38, 1024, 4) in
  let s39 = chk_eq(parse_tcompact(wb2(cmp_hdr_ping(s38, 33), 8, 29, 0), 10), 39, 1024, 5) in
  let s40 = chk_eq(parse_tcompact(wb4(cmp_hdr_ping(s39, 33), 8, 25, 245, 33, 0), 12), 40, 1024, 10) in
  let c41a = wb8(cmp_hdr_ping(s40, 33), 8, 28, 28, 28, 28, 28, 28, 28, 28) in
  let c41b = wb8(wb2(c41a, 16, 28, 0), 18, 0, 0, 0, 0, 0, 0, 0, 0) in
  chk_eq(parse_tcompact(c41b, 27), 41, 1024, 11);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1414025798);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_cmp_b(run_cmp_a(run_bin_b(run_bin_a(zero_range(s, 7936, 50))))), 0));
