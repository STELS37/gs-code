// ===========================================================================
// glTF 2.0 Binary (.glb) Container Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[0..1023]    : GLB input buffer (1 byte per slot)
//   s[1024..1031] : parser state (err, off, blen, seen_json, seen_bin, done, chunks, first_done)
//   s[7936..7943] : summary (1, passed, 44, 44-passed, 1, 1, 1, 1196179778)
//   s[7944..7987] : 44 per-check pass flags (1 = PASS)
//
// Error codes:
//   0  OK
//   1  ERR_TRUNC_HDR (buf_len < 12)
//   2  ERR_BAD_MAGIC (not "glTF" LE: 0x67 0x6C 0x54 0x46)
//   3  ERR_BAD_VERSION (version != 2)
//   4  ERR_LENGTH_TOO_SMALL (total_length < 20)
//   5  ERR_LENGTH_BOMB (total_length_hi16 != 0 or > 65535)
//   6  ERR_LENGTH_MISMATCH (total_length != buf_len)
//   7  ERR_TRAILING (1..7 trailing bytes after header/chunks)
//   8  ERR_FIRST_NOT_JSON (chunk 0 is not JSON 0x4E4F534A)
//   9  ERR_DUP_JSON (duplicate JSON chunk)
//   10 ERR_DUP_BIN (duplicate BIN chunk)
//   11 ERR_UNKNOWN_CHUNK (unknown critical chunk type)
//   12 ERR_CHUNK_ALIGN (chunk_length % 4 != 0)
//   13 ERR_CHUNK_OOB (chunk_length_hi16 != 0 or 8 + chunk_length > remaining)
//   14 ERR_EMPTY_JSON (JSON chunk_length == 0)
//   15 ERR_JSON_START (JSON chunk does not start with '{' after optional whitespace)
//   16 ERR_TOO_MANY_CHUNKS (chunk count > 4 anti-DoS cap)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn u32_hi(s:ints, o:int) -> int = r(s, o + 3) * 256 + r(s, o + 2);
fn u32_lo(s:ints, o:int) -> int = r(s, o + 1) * 256 + r(s, o);

fn is_magic_glb(s:ints) -> int =
  (r(s, 0) == 103 && r(s, 1) == 108 && r(s, 2) == 84 && r(s, 3) == 70) ? 1 : 0;

fn is_type_json(s:ints, o:int) -> int =
  (r(s, o) == 74 && r(s, o + 1) == 83 && r(s, o + 2) == 79 && r(s, o + 3) == 78) ? 1 : 0;

fn is_type_bin(s:ints, o:int) -> int =
  (r(s, o) == 66 && r(s, o + 1) == 73 && r(s, o + 2) == 78 && r(s, o + 3) == 0) ? 1 : 0;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn ws_or_brace(s:ints, pos:int, endp:int) -> int =
  let c = pos < endp ? r(s, pos) : 0 in
  pos >= endp ? 0 : (c == 123 ? 1 : (is_ws(c) == 1 ? 2 : 0));

fn ws_step_acc(s:ints, acc:int, pos:int, endp:int) -> int =
  acc != 2 ? acc : ws_or_brace(s, pos, endp);

fn check_json_start(s:ints, st:int, endp:int) -> int =
  let r0 = ws_or_brace(s, st, endp) in
  let r1 = ws_step_acc(s, r0, st + 1, endp) in
  let r2 = ws_step_acc(s, r1, st + 2, endp) in
  let r3 = ws_step_acc(s, r2, st + 3, endp) in
  let r4 = ws_step_acc(s, r3, st + 4, endp) in
  let r5 = ws_step_acc(s, r4, st + 5, endp) in
  let r6 = ws_step_acc(s, r5, st + 6, endp) in
  let r7 = ws_step_acc(s, r6, st + 7, endp) in
  let r8 = ws_step_acc(s, r7, st + 8, endp) in
  r8 == 1 ? 1 : 0;

fn check_hdr(s:ints, blen:int) -> int =
  let v_hi = u32_hi(s, 4) in
  let v_lo = u32_lo(s, 4) in
  let l_hi = u32_hi(s, 8) in
  let l_lo = u32_lo(s, 8) in
  blen < 12 ? 1 :
  (is_magic_glb(s) == 0 ? 2 :
  ((v_hi != 0 || v_lo != 2) ? 3 :
  ((l_hi != 0) ? 5 :
  (l_lo < 20 ? 4 :
  (l_lo != blen ? 6 : 0)))));

fn check_chunk_err(s:ints, off:int, blen:int, seen_j:int, seen_b:int, chunks:int, first_d:int) -> int =
  let rem = blen - off in
  let cl_hi = u32_hi(s, off) in
  let cl_lo = u32_lo(s, off) in
  let is_j = is_type_json(s, off + 4) in
  let is_b = is_type_bin(s, off + 4) in
  let bad_first = (first_d == 0 && is_j == 0) ? 1 : 0 in
  let bad_dup_j = (first_d == 1 && is_j == 1 && seen_j == 1) ? 1 : 0 in
  let bad_dup_b = (is_b == 1 && seen_b == 1) ? 1 : 0 in
  let bad_unk = (is_j == 0 && is_b == 0) ? 1 : 0 in
  let bad_oob = (cl_hi != 0 || (8 + cl_lo) > rem) ? 1 : 0 in
  let bad_align = ((cl_lo % 4) != 0) ? 1 : 0 in
  let bad_emp_j = (is_j == 1 && cl_lo == 0) ? 1 : 0 in
  chunks >= 4 ? 16 :
  (rem < 8 ? 7 :
  (bad_oob == 1 ? 13 :
  (bad_align == 1 ? 12 :
  (bad_first == 1 ? 8 :
  (bad_dup_j == 1 ? 9 :
  (bad_dup_b == 1 ? 10 :
  (bad_unk == 1 ? 11 :
  (bad_emp_j == 1 ? 14 : 0))))))));

fn step_chunk_apply(s:ints, off:int, blen:int, seen_j:int, seen_b:int, chunks:int, first_d:int) -> ints =
  let rem = blen - off in
  let cl_lo = u32_lo(s, off) in
  let is_j = is_type_json(s, off + 4) in
  let is_b = is_type_bin(s, off + 4) in
  let ce = check_chunk_err(s, off, blen, seen_j, seen_b, chunks, first_d) in
  let j_ok = (ce == 0 && is_j == 1) ? check_json_start(s, off + 8, off + 8 + cl_lo) : 1 in
  let err = ce != 0 ? ce : (j_ok == 0 ? 15 : 0) in
  let noff = err == 0 ? (off + 8 + cl_lo) : off in
  let ndone = (err != 0 || noff >= blen) ? 1 : 0 in
  let s1 = w(s, 1024, err) in
  let s2 = w(s1, 1025, noff) in
  let s3 = w(s2, 1027, (err == 0 && is_j == 1) ? 1 : seen_j) in
  let s4 = w(s3, 1028, (err == 0 && is_b == 1) ? 1 : seen_b) in
  let s5 = w(s4, 1029, ndone) in
  let s6 = w(s5, 1030, err == 0 ? (chunks + 1) : chunks) in
  w(s6, 1031, err == 0 ? 1 : first_d);

fn step_chunk(s:ints, i:int, p:int) -> ints =
  let done = r(s, 1029) in
  let off = r(s, 1025) in
  let blen = r(s, 1026) in
  let seen_j = r(s, 1027) in
  let seen_b = r(s, 1028) in
  let chunks = r(s, 1030) in
  let first_d = r(s, 1031) in
  done == 1 ? s : (off == blen ? w(s, 1029, 1) : step_chunk_apply(s, off, blen, seen_j, seen_b, chunks, first_d));

fn parse_glb(s:ints, blen:int) -> ints =
  let herr = check_hdr(s, blen) in
  let s1 = w(s, 1024, herr) in
  let s2 = w(s1, 1025, 12) in
  let s3 = w(s2, 1026, blen) in
  let s4 = w(s3, 1027, 0) in
  let s5 = w(s4, 1028, 0) in
  let s6 = w(s5, 1029, herr != 0 ? 1 : 0) in
  let s7 = w(s6, 1030, 0) in
  let s8 = w(s7, 1031, 0) in
  iterate(step_chunk, 6, s8, 0);

// Builders
fn wr32(s:ints, o:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, o, lo % 256), o + 1, (lo / 256) % 256), o + 2, hi % 256), o + 3, (hi / 256) % 256);

fn wr4(s:ints, o:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, o, b0), o + 1, b1), o + 2, b2), o + 3, b3);

fn wr_hdr(s:ints, ver_lo:int, len_hi:int, len_lo:int) -> ints =
  wr32(wr32(wr4(s, 0, 103, 108, 84, 70), 4, 0, ver_lo), 8, len_hi, len_lo);

fn wr_ch_json(s:ints, o:int, clen:int) -> ints =
  wr4(wr32(s, o, 0, clen), o + 4, 74, 83, 79, 78);

fn wr_ch_bin(s:ints, o:int, clen:int) -> ints =
  wr4(wr32(s, o, 0, clen), o + 4, 66, 73, 78, 0);

fn wr_ch_unk(s:ints, o:int, clen:int) -> ints =
  wr4(wr32(s, o, 0, clen), o + 4, 88, 88, 88, 88);

// Standard 4-byte JSON "{  }" -> 123, 32, 32, 125
fn mk_json4(s:ints) -> ints =
  wr4(wr_ch_json(wr_hdr(s, 2, 0, 24), 12, 4), 20, 123, 32, 32, 125);

// 8-byte JSON with leading ws "  {   } " -> 32,32,123,32,32,32,125,32
fn mk_json8_ws(s:ints) -> ints =
  wr4(wr4(wr_ch_json(wr_hdr(s, 2, 0, 28), 12, 8), 20, 32, 32, 123, 32), 24, 32, 32, 125, 32);

// 8-byte JSON with tab/cr/lf ws "\t\r\n{  } "
fn mk_json8_crlf(s:ints) -> ints =
  wr4(wr4(wr_ch_json(wr_hdr(s, 2, 0, 28), 12, 8), 20, 9, 13, 10, 123), 24, 32, 32, 125, 32);

// Standard JSON(4) + BIN(4) = 36 bytes
fn mk_json_bin(s:ints) -> ints =
  wr4(wr_ch_bin(wr4(wr_ch_json(wr_hdr(s, 2, 0, 36), 12, 4), 20, 123, 32, 32, 125), 24, 4), 32, 1, 2, 3, 4);

// Standard JSON(4) + BIN(0) = 32 bytes
fn mk_json_bin0(s:ints) -> ints =
  wr_ch_bin(wr4(wr_ch_json(wr_hdr(s, 2, 0, 32), 12, 4), 20, 123, 32, 32, 125), 24, 0);

// Standard JSON(4) + BIN(12) = 44 bytes
fn mk_json_bin12(s:ints) -> ints =
  wr_ch_bin(wr4(wr_ch_json(wr_hdr(s, 2, 0, 44), 12, 4), 20, 123, 32, 32, 125), 24, 12);

// Standard JSON(8) + BIN(8) = 44 bytes
fn mk_json8_bin8(s:ints) -> ints =
  wr_ch_bin(wr4(wr4(wr_ch_json(wr_hdr(s, 2, 0, 44), 12, 8), 20, 123, 34, 97, 34), 24, 58, 49, 125, 32), 28, 8);

// Standard JSON(12) = 32 bytes
fn mk_json12(s:ints) -> ints =
  wr4(wr4(wr4(wr_ch_json(wr_hdr(s, 2, 0, 32), 12, 12), 20, 32, 123, 34, 97), 24, 34, 58, 123, 125), 28, 125, 32, 32, 32);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let f = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, p + (ok == 1 ? 1 : 0)) in
  w(s2, 7939, f + (ok == 1 ? 0 : 1));

fn chk(s:ints, idx:int, blen:int, exp_err:int) -> ints =
  let s1 = parse_glb(s, blen) in
  let got = r(s1, 1024) in
  rec(s1, idx, got == exp_err ? 1 : 0);

fn run_part1(s:ints) -> ints =
  // 0..9: valid GLB 2.0 containers
  let s0 = chk(mk_json4(s), 0, 24, 0) in
  let s1 = chk(mk_json8_ws(s0), 1, 28, 0) in
  let s2 = chk(mk_json8_crlf(s1), 2, 28, 0) in
  let s3 = chk(mk_json_bin(s2), 3, 36, 0) in
  let s4 = chk(mk_json_bin0(s3), 4, 32, 0) in
  let s5 = chk(mk_json_bin12(s4), 5, 44, 0) in
  let s6 = chk(mk_json8_bin8(s5), 6, 44, 0) in
  let s7 = chk(mk_json12(s6), 7, 32, 0) in
  let j16 = wr4(wr_ch_json(wr_hdr(s7, 2, 0, 36), 12, 16), 20, 123, 32, 32, 125) in
  let s8 = chk(j16, 8, 36, 0) in
  let j20 = wr4(wr4(wr4(wr_ch_json(wr_hdr(s8, 2, 0, 40), 12, 20), 20, 32, 32, 32, 32), 24, 32, 32, 32, 32), 28, 123, 125, 32, 32) in
  chk(j20, 9, 40, 0);

fn run_part2(s:ints) -> ints =
  // 10..21: header errors (trunc, magic, version, len_small, len_bomb, len_mismatch)
  let s0 = chk(mk_json4(s), 10, 0, 1) in
  let s1 = chk(mk_json4(s0), 11, 11, 1) in
  let s2 = chk(w(mk_json4(s1), 0, 104), 12, 24, 2) in
  let s3 = chk(w(mk_json4(s2), 1, 109), 13, 24, 2) in
  let s4 = chk(w(mk_json4(s3), 2, 85), 14, 24, 2) in
  let s5 = chk(w(mk_json4(s4), 3, 71), 15, 24, 2) in
  let s6 = chk(wr_hdr(s5, 1, 0, 24), 16, 24, 3) in
  let s7 = chk(wr_hdr(s6, 3, 0, 24), 17, 24, 3) in
  let s8 = chk(wr32(mk_json4(s7), 4, 1, 2), 18, 24, 3) in
  let s9 = chk(wr_hdr(s8, 2, 0, 19), 19, 19, 4) in
  let s10 = chk(wr_hdr(s9, 2, 1, 24), 20, 24, 5) in
  chk(wr_hdr(s10, 2, 0, 28), 21, 24, 6);

fn run_part3(s:ints) -> ints =
  // 22..33: more mismatch, trailing, first chunk, duplicates, unknown chunk
  let s0 = chk(wr_hdr(s, 2, 0, 24), 22, 28, 6) in
  let s1 = chk(wr_ch_unk(wr_hdr(s0, 2, 0, 20), 12, 0), 23, 20, 8) in
  let s2 = chk(wr_ch_json(wr_hdr(s1, 2, 0, 16), 12, 4), 24, 16, 4) in
  let s3 = chk(wr_ch_bin(wr_hdr(s2, 2, 0, 24), 12, 4), 25, 24, 8) in
  let s4 = chk(wr_ch_unk(wr_hdr(s3, 2, 0, 24), 12, 4), 26, 24, 8) in
  let dj = wr4(wr_ch_json(wr4(wr_ch_json(wr_hdr(s4, 2, 0, 36), 12, 4), 20, 123, 32, 32, 125), 24, 4), 32, 123, 32, 32, 125) in
  let s5 = chk(dj, 27, 36, 9) in
  let db = wr4(wr_ch_bin(wr4(wr_ch_bin(wr4(wr_ch_json(wr_hdr(s5, 2, 0, 48), 12, 4), 20, 123, 32, 32, 125), 24, 4), 32, 1, 2, 3, 4), 36, 4), 44, 5, 6, 7, 8) in
  let s6 = chk(db, 28, 48, 10) in
  let uk = wr4(wr_ch_unk(wr4(wr_ch_json(wr_hdr(s6, 2, 0, 36), 12, 4), 20, 123, 32, 32, 125), 24, 4), 32, 1, 2, 3, 4) in
  let s7 = chk(uk, 29, 36, 11) in
  let tr1 = wr4(wr_ch_json(wr_hdr(s7, 2, 0, 25), 12, 4), 20, 123, 32, 32, 125) in
  let s8 = chk(tr1, 30, 25, 7) in
  let tr7 = wr4(wr_ch_json(wr_hdr(s8, 2, 0, 31), 12, 4), 20, 123, 32, 32, 125) in
  let s9 = chk(tr7, 31, 31, 7) in
  let j0 = wr_ch_json(wr_hdr(s9, 2, 0, 20), 12, 0) in
  let s10 = chk(j0, 32, 20, 14) in
  let dj3 = wr4(wr_ch_json(wr4(wr_ch_bin(wr4(wr_ch_json(wr_hdr(s10, 2, 0, 48), 12, 4), 20, 123, 32, 32, 125), 24, 4), 32, 1, 2, 3, 4), 36, 4), 44, 123, 32, 32, 125) in
  chk(dj3, 33, 48, 9);

fn run_part4(s:ints) -> ints =
  // 34..43: alignment, OOB/overflow, JSON start validation
  let s0 = chk(wr_ch_json(wr_hdr(s, 2, 0, 21), 12, 1), 34, 21, 12) in
  let s1 = chk(wr_ch_json(wr_hdr(s0, 2, 0, 22), 12, 2), 35, 22, 12) in
  let s2 = chk(wr_ch_json(wr_hdr(s1, 2, 0, 23), 12, 3), 36, 23, 12) in
  let s3 = chk(wr_ch_json(wr_hdr(s2, 2, 0, 24), 12, 8), 37, 24, 13) in
  let s4 = chk(wr4(wr_ch_json(wr_hdr(s3, 2, 0, 32), 12, 4), 20, 123, 32, 32, 125), 38, 32, 13) in
  let s5 = chk(wr_ch_bin(wr4(wr_ch_json(wr_hdr(s4, 2, 0, 36), 12, 4), 20, 123, 32, 32, 125), 24, 8), 39, 36, 13) in
  let s6 = chk(wr4(wr32(wr_ch_json(wr_hdr(s5, 2, 0, 24), 12, 4), 12, 1, 4), 20, 123, 32, 32, 125), 40, 24, 13) in
  let s7 = chk(wr4(wr_ch_json(wr_hdr(s6, 2, 0, 24), 12, 4), 20, 91, 93, 32, 32), 41, 24, 15) in
  let s8 = chk(wr4(wr_ch_json(wr_hdr(s7, 2, 0, 24), 12, 4), 20, 32, 32, 32, 32), 42, 24, 15) in
  let s9 = chk(wr4(wr_ch_json(wr_hdr(s8, 2, 0, 24), 12, 4), 20, 34, 97, 34, 32), 43, 24, 15) in
  s9;

fn finalize(s:ints) -> ints =
  let pass = r(s, 7937) in
  let fail = r(s, 7939) in
  let s1 = w(s, 7936, (pass == 44 && fail == 0) ? 1 : 0) in
  let s2 = w(s1, 7938, 44) in
  let s3 = w(s2, 7940, 1) in
  let s4 = w(s3, 7941, 1) in
  let s5 = w(s4, 7942, 1) in
  w(s5, 7943, 1196179778);

fn main(s:ints) -> ints =
  let s1 = run_part1(s) in
  let s2 = run_part2(s1) in
  let s3 = run_part3(s2) in
  let s4 = run_part4(s3) in
  finalize(s4);
