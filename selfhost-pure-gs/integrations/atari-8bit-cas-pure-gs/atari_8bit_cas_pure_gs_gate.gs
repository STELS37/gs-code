// Atari 8-bit (.cas) Chunk Stream Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input .cas wire bytes (8-byte chunk headers + payloads)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=done, 1026=pos, 1027=chunks_seen, 1028=fuji_seen,
//     1029=baud_count, 1030=data_count, 1031=pwm_count, 1032=last_baud,
//     1033=last_type, 1034=last_len, 1035=last_aux, 1036=total_data_bytes,
//     1037=in_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x41384331)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// Atari 8-bit .cas Chunk Stream Parser & Validator
// Chunk types:
//   1 = "FUJI" (70, 85, 74, 73)
//   2 = "baud" (98, 97, 117, 100)
//   3 = "data" (100, 97, 116, 97)
//   4 = "pwms" (112, 119, 109, 115)
//   5 = "pwmc" (112, 119, 109, 99)
//   6 = "pwmd" (112, 119, 109, 100)
//   7 = "pwml" (112, 119, 109, 108)
// Error codes:
//   0 = OK
//   1 = truncated/empty stream (in_len < 8)
//   2 = missing "FUJI" first chunk
//   3 = truncated chunk header (0 < in_len - pos < 8)
//   4 = unknown chunk type
//   5 = duplicate "FUJI" chunk after index 0
//   6 = OOB chunk_len (in_len - pos - 8 < chunk_len)
//   7 = invalid "baud" rate (aux < 300 || aux > 12000)
//   8 = invalid "baud" payload length (chunk_len != 0)
//   9 = chunk cap exceeded / unconsumed trailing bytes (pos != in_len)
// ---------------------------------------------------------------------------
fn ct(s:ints, o:int) -> int =
  let b0 = u8(s, o) in
  let b1 = u8(s, o + 1) in
  let b2 = u8(s, o + 2) in
  let b3 = u8(s, o + 3) in
  (b0 == 70 && b1 == 85 && b2 == 74 && b3 == 73) ? 1 :
  (b0 == 98 && b1 == 97 && b2 == 117 && b3 == 100) ? 2 :
  (b0 == 100 && b1 == 97 && b2 == 116 && b3 == 97) ? 3 :
  (b0 == 112 && b1 == 119 && b2 == 109 && b3 == 115) ? 4 :
  (b0 == 112 && b1 == 119 && b2 == 109 && b3 == 99) ? 5 :
  (b0 == 112 && b1 == 119 && b2 == 109 && b3 == 100) ? 6 :
  (b0 == 112 && b1 == 119 && b2 == 109 && b3 == 108) ? 7 : 0;

fn __l_fail(s:ints, code:int) -> ints = w(w(s, 1024, code), 1025, 1);

fn __l_commit(s:ints, typ:int, clen:int, aux:int, nxt:int) -> ints =
  let fuj = r(s, 1028) + (typ == 1 ? 1 : 0) in
  let bcnt = r(s, 1029) + (typ == 2 ? 1 : 0) in
  let dcnt = r(s, 1030) + (typ == 3 ? 1 : 0) in
  let pcnt = r(s, 1031) + (typ >= 4 ? 1 : 0) in
  let lbaud = typ == 2 ? aux : r(s, 1032) in
  let dbytes = r(s, 1036) + (typ == 3 ? clen : 0) in
  let s1 = w(w(w(w(s, 1026, nxt), 1027, r(s, 1027) + 1), 1028, fuj), 1029, bcnt) in
  let s2 = w(w(w(w(s1, 1030, dcnt), 1031, pcnt), 1032, lbaud), 1033, typ) in
  w(w(w(s2, 1034, clen), 1035, aux), 1036, dbytes);

fn __l_chk_baud(s:ints, clen:int, aux:int, nxt:int) -> ints =
  (clen != 0) ? __l_fail(s, 8) :
  (aux < 300 || aux > 12000) ? __l_fail(s, 7) :
  __l_commit(s, 2, clen, aux, nxt);

fn __l_chk_chunk(s:ints, pos:int, in_len:int) -> ints =
  let typ = ct(s, pos) in
  typ == 0 ? __l_fail(s, 4) :
  (typ == 1 && r(s, 1027) > 0) ? __l_fail(s, 5) :
  let clen = rlu16(s, pos + 4) in
  (in_len - pos - 8 < clen) ? __l_fail(s, 6) :
  let aux = rlu16(s, pos + 6) in
  let nxt = pos + 8 + clen in
  typ == 2 ? __l_chk_baud(s, clen, aux, nxt) :
  __l_commit(s, typ, clen, aux, nxt);

fn chunk_step(s:ints, _i:int, in_len:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1025) != 0) ? s :
  let pos = r(s, 1026) in
  pos == in_len ? w(s, 1025, 1) :
  (in_len - pos < 8) ? __l_fail(s, 3) :
  __l_chk_chunk(s, pos, in_len);

fn __l_post(s:ints, in_len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1026) != in_len ? __l_fail(s, 9) : s;

fn parse_cas(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 14), 1037, in_len) in
  in_len < 8 ? __l_fail(s0, 1) :
  ct(s0, 0) != 1 ? __l_fail(s0, 2) :
  __l_post(iterate(chunk_step, 16, s0, in_len), in_len);

// ---------------------------------------------------------------------------
// Test-vector builders
// ---------------------------------------------------------------------------
fn put_hdr(s:ints, off:int, b0:int, b1:int, b2:int, b3:int, clen:int, aux:int) -> ints =
  wlu16(wlu16(wb4(s, off, b0, b1, b2, b3), off + 4, clen), off + 6, aux);

fn put_fuji(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 70, 85, 74, 73, clen, aux);
fn put_baud(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 98, 97, 117, 100, clen, aux);
fn put_data(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 100, 97, 116, 97, clen, aux);
fn put_pwms(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 112, 119, 109, 115, clen, aux);
fn put_pwmc(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 112, 119, 109, 99, clen, aux);
fn put_pwmd(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 112, 119, 109, 100, clen, aux);
fn put_pwml(s:ints, off:int, clen:int, aux:int) -> ints =
  put_hdr(s, off, 112, 119, 109, 108, clen, aux);

// Canonical valid stream (32 B):
//   0..7   : FUJI len=0 aux=0
//   8..15  : baud len=0 aux=600
//   16..31 : data len=8 aux=250 (payload 8 B zeroed)
fn put_ok(s:ints) -> ints =
  put_data(put_baud(put_fuji(zero_range(s, 0, 128), 0, 0, 0), 8, 0, 600), 16, 8, 250);

// 17-chunk stream (136 B): 1 FUJI + 16 data(len=0)
fn _put17_step(s:ints, i:int, _d:int) -> ints =
  put_data(s, 8 + i * 8, 0, 100);
fn put_17_chunks(s:ints) -> ints =
  iterate(_put17_step, 16, put_fuji(zero_range(s, 0, 160), 0, 0, 0), 0);

// 16-chunk stream (128 B): 1 FUJI + 15 data(len=0)
fn _put16_step(s:ints, i:int, _d:int) -> ints =
  put_data(s, 8 + i * 8, 0, 100);
fn put_16_chunks(s:ints) -> ints =
  iterate(_put16_step, 15, put_fuji(zero_range(s, 0, 160), 0, 0, 0), 0);

// ---------------------------------------------------------------------------
// Check recording helper
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive canonical stream & field extraction
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_cas(put_ok(s), 32), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1027, 3) in
  let s2  = chk_eq(s1, 2, 1028, 1) in
  let s3  = chk_eq(s2, 3, 1029, 1) in
  let s4  = chk_eq(s3, 4, 1030, 1) in
  let s5  = chk_eq(s4, 5, 1031, 0) in
  let s6  = chk_eq(s5, 6, 1032, 600) in
  let s7  = chk_eq(s6, 7, 1033, 3) in
  let s8  = chk_eq(s7, 8, 1034, 8) in
  let s9  = chk_eq(s8, 9, 1035, 250) in
  let s10 = chk_eq(s9, 10, 1036, 8) in
  chk_eq(s10, 11, 1026, 32);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive boundary & chunk-type variants
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: FUJI-only 8 B
  let s12 = chk_eq(parse_cas(put_fuji(zero_range(s, 0, 32), 0, 0, 0), 8), 12, 1024, 0) in
  // 13: FUJI with description payload (12 B total)
  let s13 = chk_eq(parse_cas(put_fuji(zero_range(s12, 0, 32), 0, 4, 0), 12), 13, 1024, 0) in
  // 14: baud lower bound 300
  let s14 = chk_eq(parse_cas(wlu16(put_ok(s13), 14, 300), 32), 14, 1024, 0) in
  // 15: baud upper bound 12000
  let s15 = chk_eq(parse_cas(wlu16(put_ok(s14), 14, 12000), 32), 15, 1024, 0) in
  // 16: data aux gap max 65535
  let s16 = chk_eq(parse_cas(wlu16(put_ok(s15), 22, 65535), 32), 16, 1024, 0) in
  // 17: data aux gap 0, len=0
  let s17 = chk_eq(parse_cas(put_data(put_fuji(zero_range(s16, 0, 32), 0, 0, 0), 8, 0, 0), 16), 17, 1024, 0) in
  // 18: pwms chunk accepted
  let s18 = chk_eq(parse_cas(put_pwms(put_fuji(zero_range(s17, 0, 32), 0, 0, 0), 8, 2, 1), 18), 18, 1024, 0) in
  // 19: pwmc chunk accepted
  let s19 = chk_eq(parse_cas(put_pwmc(put_fuji(zero_range(s18, 0, 32), 0, 0, 0), 8, 0, 3), 16), 19, 1024, 0) in
  // 20: pwmd chunk accepted
  let s20 = chk_eq(parse_cas(put_pwmd(put_fuji(zero_range(s19, 0, 32), 0, 0, 0), 8, 4, 2), 20), 20, 1024, 0) in
  // 21: pwml chunk accepted + pwm_count=4
  let s21 = parse_cas(
    put_pwml(put_pwmd(put_pwmc(put_pwms(put_fuji(zero_range(s20, 0, 64), 0, 0, 0), 8, 0, 0), 16, 0, 0), 24, 0, 0), 32, 0, 0),
    40
  ) in
  chk_eq(s21, 21, 1031, 4);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative header & magic checks
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty stream (0 B)
  let s22 = chk_eq(parse_cas(put_ok(s), 0), 22, 1024, 1) in
  // 23: truncated first chunk (7 B)
  let s23 = chk_eq(parse_cas(put_ok(s22), 7), 23, 1024, 1) in
  // 24: missing FUJI first chunk (starts with baud)
  let s24 = chk_eq(parse_cas(put_baud(zero_range(s23, 0, 32), 0, 0, 600), 8), 24, 1024, 2) in
  // 25: missing FUJI first chunk (starts with data)
  let s25 = chk_eq(parse_cas(put_data(zero_range(s24, 0, 32), 0, 0, 0), 8), 25, 1024, 2) in
  // 26: lowercase "fuji" rejected as first chunk
  let s26 = chk_eq(parse_cas(wb4(put_ok(s25), 0, 102, 117, 106, 105), 32), 26, 1024, 2) in
  // 27: corrupted FUJI byte 3
  let s27 = chk_eq(parse_cas(wb1(put_ok(s26), 3, 74), 32), 27, 1024, 2) in
  // 28: truncated second chunk header (15 B total)
  let s28 = chk_eq(parse_cas(put_ok(s27), 15), 28, 1024, 3) in
  // 29: trailing 1 byte after valid stream (33 B)
  let s29 = chk_eq(parse_cas(put_ok(s28), 33), 29, 1024, 3) in
  // 30: unknown chunk type "BAUD" (uppercase)
  let s30 = chk_eq(parse_cas(wb4(put_ok(s29), 8, 66, 65, 85, 68), 32), 30, 1024, 4) in
  // 31: unknown chunk type "pwmx"
  let s31 = chk_eq(parse_cas(wb4(put_ok(s30), 16, 112, 119, 109, 120), 32), 31, 1024, 4) in
  // 32: unknown chunk type "xxxx"
  chk_eq(parse_cas(wb4(put_ok(s31), 16, 120, 120, 120, 120), 32), 32, 1024, 4);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative bounds, baud, duplicate FUJI & cap checks
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: duplicate FUJI at chunk 1
  let s33 = chk_eq(parse_cas(put_fuji(put_fuji(zero_range(s, 0, 32), 0, 0, 0), 8, 0, 0), 16), 33, 1024, 5) in
  // 34: FUJI payload length exceeds buffer (len=1, in_len=8)
  let s34 = chk_eq(parse_cas(put_fuji(zero_range(s33, 0, 32), 0, 1, 0), 8), 34, 1024, 6) in
  // 35: data payload length exceeds buffer by 1 B (len=9 at off=16, in_len=32)
  let s35 = chk_eq(parse_cas(wlu16(put_ok(s34), 20, 9), 32), 35, 1024, 6) in
  // 36: data payload length 65535 OOB
  let s36 = chk_eq(parse_cas(wlu16(put_ok(s35), 20, 65535), 32), 36, 1024, 6) in
  // 37: baud rate too low (299)
  let s37 = chk_eq(parse_cas(wlu16(put_ok(s36), 14, 299), 32), 37, 1024, 7) in
  // 38: baud rate zero (0)
  let s38 = chk_eq(parse_cas(wlu16(put_ok(s37), 14, 0), 32), 38, 1024, 7) in
  // 39: baud rate too high (12001)
  let s39 = chk_eq(parse_cas(wlu16(put_ok(s38), 14, 12001), 32), 39, 1024, 7) in
  // 40: baud rate 65535 rejected
  let s40 = chk_eq(parse_cas(wlu16(put_ok(s39), 14, 65535), 32), 40, 1024, 7) in
  // 41: baud with non-zero payload length (len=2)
  let s41 = chk_eq(parse_cas(put_baud(put_fuji(zero_range(s40, 0, 32), 0, 0, 0), 8, 2, 600), 18), 41, 1024, 8) in
  // 42: chunk cap exceeded (17 chunks = 136 B > 16 chunk step limit)
  let s42 = chk_eq(parse_cas(put_17_chunks(s41), 136), 42, 1024, 9) in
  // 43: exact 16-chunk stream accepted
  chk_eq(parse_cas(put_16_chunks(s42), 128), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1094206257);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
