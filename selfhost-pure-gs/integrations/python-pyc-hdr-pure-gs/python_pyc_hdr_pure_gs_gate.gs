// Autonomous deterministic Pure-GS zero-libc CPython .pyc (PEP 552) header & marshal sanity verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; branchless writes avoid eager-ternary mutation.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : input byte buffer (0..255 per cell)
//   s[7900..7907] : parser outputs
//     7900: err (0=OK)
//     7901: magic_u16 (3413..3571)
//     7902: py_ver (308..313)
//     7903: bit_field (0, 1, 3)
//     7904: source_size (timestamp mode)
//     7905: hash_nonzero (hash mode)
//     7906: marshal_type (raw byte at offset 16)
//     7907: buf_len
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: magic_hdr_ok (1..16), 7941: pep552_ok (17..30), 7942: hash_marshal_ok (31..44)
//     7943: magic (0x50594333 = 1348027187 "PYC3")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s);

fn wr1(s:ints, off:int, b:int) -> ints = w(s, off, b & 255);
fn wr2le(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v >> 8) & 255);
fn wr4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);

fn __l_u16le_b(b0:int, b1:int) -> int = b0 + (b1 * 256);
fn __l_u16le_a(b0:int, s:ints, off:int) -> int = __l_u16le_b(b0, r(s, off + 1));
fn rd2le(s:ints, off:int) -> int = __l_u16le_a(r(s, off), s, off);

fn reset_out(s:ints, buf_len:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0),
    7904, 0), 7905, 0), 7906, 0), 7907, buf_len);

fn magic_to_ver(m:int) -> int =
  m == 3413 ? 308 :
  (m == 3425 ? 309 :
  (m == 3439 ? 310 :
  (m == 3495 ? 311 :
  (m == 3531 ? 312 :
  (m == 3571 ? 313 : 0)))));

// === Step 4: marshal top-level type byte ===
fn __l_chk_marshal2(s:ints, mbyte:int) -> ints =
  let bad = ((mbyte & 127) != 99) ? 1 : 0 in
  w(w(s, 7906, mbyte), 7900, bad != 0 ? 8 : 0);

fn __l_chk_marshal(s:ints) -> ints =
  __l_chk_marshal2(s, r(s, 16));

// === Step 3b: hash mode (8-byte SipHash-2-4 at 8..15 must be non-zero) ===
fn __l_hash_or(s:ints, i:int, acc:int) -> int =
  r(s, 8 + i) != 0 ? 1 : acc;

fn __l_chk_hash_step(s:ints, i:int) -> ints =
  r(s, 8 + i) != 0 ? w(s, 7905, 1) : s;

fn __l_chk_hash_end(s:ints, hnz:int) -> ints =
  hnz == 0 ? w(s, 7900, 7) : __l_chk_marshal(s);

fn __l_chk_hash_after(s:ints) -> ints =
  __l_chk_hash_end(s, r(s, 7905));

fn __l_chk_hash(s:ints) -> ints =
  __l_chk_hash_after(iterate(__l_chk_hash_step, 8, w(s, 7905, 0)));

// === Step 3a: timestamp mode (source_size at 12..15 must be in 1..16777216) ===
fn __l_chk_srcsz2(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  let all0 = (b0 == 0 && b1 == 0 && b2 == 0 && b3 == 0) ? 1 : 0 in
  let gt16m = (b3 > 1 || (b3 == 1 && (b0 != 0 || b1 != 0 || b2 != 0))) ? 1 : 0 in
  let err = all0 != 0 ? 5 : (gt16m != 0 ? 6 : 0) in
  let sz = (err == 0) ? (b0 + (b1 * 256) + (b2 * 65536) + (b3 * 16777216)) : 0 in
  let s1 = w(w(s, 7904, sz), 7900, err) in
  err != 0 ? s1 : __l_chk_marshal(s1);

fn __l_chk_srcsz(s:ints) -> ints =
  __l_chk_srcsz2(s, r(s, 12), r(s, 13), r(s, 14), r(s, 15));

// === Step 2: PEP 552 bit_field at 4..7 ===
fn __l_chk_bf2(s:ints, b4:int, b5:int, b6:int, b7:int) -> ints =
  let hi_bad = (b5 != 0 || b6 != 0 || b7 != 0) ? 1 : 0 in
  let bf_bad = (hi_bad != 0 || (b4 != 0 && b4 != 1 && b4 != 3)) ? 1 : 0 in
  let s1 = w(w(s, 7903, b4), 7900, bf_bad != 0 ? 4 : 0) in
  bf_bad != 0 ? s1 : (b4 == 0 ? __l_chk_srcsz(s1) : __l_chk_hash(s1));

fn __l_chk_bf(s:ints) -> ints =
  __l_chk_bf2(s, r(s, 4), r(s, 5), r(s, 6), r(s, 7));

// === Step 1: Magic & CRLF framing ===
fn __l_chk_magic2(s:ints, m:int) -> ints =
  let ver = magic_to_ver(m) in
  let s1 = w(w(w(s, 7901, m), 7902, ver), 7900, ver == 0 ? 3 : 0) in
  ver == 0 ? s1 : __l_chk_bf(s1);

fn __l_chk_crlf2(s:ints, c0:int, c1:int) -> ints =
  (c0 != 13 || c1 != 10) ? w(s, 7900, 2) : __l_chk_magic2(s, rd2le(s, 0));

fn __l_chk_crlf(s:ints) -> ints =
  __l_chk_crlf2(s, r(s, 2), r(s, 3));

fn parse_pyc(s:ints, buf_len:int) -> ints =
  let s0 = reset_out(s, buf_len) in
  buf_len <= 16 ? w(s0, 7900, 1) : __l_chk_crlf(s0);

// === Fixture builders ===
// Timestamp-mode Python 3.12 (magic=3531), source_size=1024, marshal type=0x63 ('c')
fn wr_pyc_ts(s:ints, magic:int) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = wr2le(s0, 0, magic) in
  let s2 = wr1(wr1(s1, 2, 13), 3, 10) in
  let s3 = wr4b(s2, 4, 0, 0, 0, 0) in        // bit_field = 0x00
  let s4 = wr4b(s3, 8, 1, 2, 3, 4) in        // mtime
  let s5 = wr4b(s4, 12, 0, 4, 0, 0) in       // source_size = 1024
  wr1(s5, 16, 99);                           // 'c' (0x63)

// Hash-mode Python 3.12 (magic=3531), bit_field=0x01 or 0x03, non-zero hash, marshal=0xE3
fn wr_pyc_hash(s:ints, magic:int, bf:int) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = wr2le(s0, 0, magic) in
  let s2 = wr1(wr1(s1, 2, 13), 3, 10) in
  let s3 = wr4b(s2, 4, bf, 0, 0, 0) in
  let s4 = wr4b(s3, 8, 17, 34, 51, 68) in
  let s5 = wr4b(s4, 12, 85, 102, 119, 136) in
  wr1(s5, 16, 227);                          // FLAG_REF | 'c' (0xE3)

// === Result recorders ===
fn __l_rec2(s:ints, idx:int, flag:int, old_pass:int, old_tot:int, old_ff:int) -> ints =
  w(w(w(w(s, 7943 + idx, flag), 7937, old_pass + flag), 7938, old_tot + 1), 7939, (flag == 0 && old_ff == 0) ? idx : old_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(s, idx, ok != 0 ? 1 : 0, r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, r(s, 7900) == exp_err ? 1 : 0);

fn chk_ok(s:ints, idx:int, exp_ver:int, exp_bf:int) -> ints =
  rec(s, idx, (r(s, 7900) == 0 && r(s, 7902) == exp_ver && r(s, 7903) == exp_bf) ? 1 : 0);

// === Group 1: magic allowlist, CRLF & truncation (1..16) ===
fn run_g1(s:ints) -> ints =
  let s1 = chk_ok(parse_pyc(wr_pyc_ts(s, 3413), 24), 1, 308, 0) in
  let s2 = chk_ok(parse_pyc(wr_pyc_ts(s1, 3425), 24), 2, 309, 0) in
  let s3 = chk_ok(parse_pyc(wr_pyc_ts(s2, 3439), 24), 3, 310, 0) in
  let s4 = chk_ok(parse_pyc(wr_pyc_ts(s3, 3495), 24), 4, 311, 0) in
  let s5 = chk_ok(parse_pyc(wr_pyc_ts(s4, 3531), 24), 5, 312, 0) in
  let s6 = chk_ok(parse_pyc(wr_pyc_ts(s5, 3571), 24), 6, 313, 0) in
  let s7 = chk_err(parse_pyc(wr_pyc_ts(s6, 3531), 0), 7, 1) in
  let s8 = chk_err(parse_pyc(wr_pyc_ts(s7, 3531), 15), 8, 1) in
  let s9 = chk_err(parse_pyc(wr_pyc_ts(s8, 3531), 16), 9, 1) in
  let s10 = chk_err(parse_pyc(wr1(wr_pyc_ts(s9, 3531), 2, 10), 24), 10, 2) in
  let s11 = chk_err(parse_pyc(wr1(wr_pyc_ts(s10, 3531), 3, 13), 24), 11, 2) in
  let s12 = chk_err(parse_pyc(wr_pyc_ts(s11, 3379), 24), 12, 3) in
  let s13 = chk_err(parse_pyc(wr_pyc_ts(s12, 3400), 24), 13, 3) in
  let s14 = chk_err(parse_pyc(wr_pyc_ts(s13, 3572), 24), 14, 3) in
  let s15 = chk_err(parse_pyc(wr_pyc_ts(s14, 0), 24), 15, 3) in
  chk_err(parse_pyc(wr_pyc_ts(s15, 65535), 24), 16, 3);

// === Group 2: PEP 552 bit_field & source_size anti-bomb (17..30) ===
fn run_g2(s:ints) -> ints =
  let s1 = chk_ok(parse_pyc(wr_pyc_ts(s, 3531), 24), 17, 312, 0) in
  let s2 = chk_ok(parse_pyc(wr_pyc_hash(s1, 3531, 1), 24), 18, 312, 1) in
  let s3 = chk_ok(parse_pyc(wr_pyc_hash(s2, 3531, 3), 24), 19, 312, 3) in
  let s4 = chk_err(parse_pyc(wr1(wr_pyc_ts(s3, 3531), 4, 2), 24), 20, 4) in      // 0x02 invalid
  let s5 = chk_err(parse_pyc(wr1(wr_pyc_ts(s4, 3531), 4, 4), 24), 21, 4) in      // reserved bit 2
  let s6 = chk_err(parse_pyc(wr1(wr_pyc_ts(s5, 3531), 4, 8), 24), 22, 4) in      // reserved bit 3
  let s7 = chk_err(parse_pyc(wr1(wr_pyc_ts(s6, 3531), 4, 128), 24), 23, 4) in    // reserved bit 7
  let s8 = chk_err(parse_pyc(wr1(wr_pyc_ts(s7, 3531), 5, 1), 24), 24, 4) in      // byte 5 != 0
  let s9 = chk_err(parse_pyc(wr1(wr_pyc_ts(s8, 3531), 6, 1), 24), 25, 4) in      // byte 6 != 0
  let s10 = chk_err(parse_pyc(wr1(wr_pyc_ts(s9, 3531), 7, 128), 24), 26, 4) in   // byte 7 bit 31
  let s11 = chk_err(parse_pyc(wr4b(wr_pyc_ts(s10, 3531), 12, 0, 0, 0, 0), 24), 27, 5) in
  let s12 = chk_ok(parse_pyc(wr4b(wr_pyc_ts(s11, 3531), 12, 1, 0, 0, 0), 24), 28, 312, 0) in
  let s13 = chk_ok(parse_pyc(wr4b(wr_pyc_ts(s12, 3531), 12, 0, 0, 0, 1), 24), 29, 312, 0) in // exact 16 MiB
  chk_err(parse_pyc(wr4b(wr_pyc_ts(s13, 3531), 12, 1, 0, 0, 1), 24), 30, 6);                 // 16 MiB + 1

// === Group 3: hash-mode checks & marshal top-level type (31..44) ===
fn run_g3(s:ints) -> ints =
  let s1 = chk_err(parse_pyc(wr4b(wr_pyc_ts(s, 3531), 12, 0, 0, 0, 128), 24), 31, 6) in
  let s2 = chk_err(parse_pyc(wr4b(wr4b(wr_pyc_hash(s1, 3531, 1), 8, 0, 0, 0, 0), 12, 0, 0, 0, 0), 24), 32, 7) in
  let s3 = chk_ok(parse_pyc(wr4b(wr4b(wr_pyc_hash(s2, 3531, 1), 8, 1, 0, 0, 0), 12, 0, 0, 0, 0), 24), 33, 312, 1) in
  let s4 = chk_ok(parse_pyc(wr4b(wr4b(wr_pyc_hash(s3, 3531, 1), 8, 0, 0, 0, 0), 12, 0, 0, 0, 1), 24), 34, 312, 1) in
  let s5 = chk_err(parse_pyc(wr4b(wr4b(wr_pyc_hash(s4, 3531, 3), 8, 0, 0, 0, 0), 12, 0, 0, 0, 0), 24), 35, 7) in
  let s6 = chk_ok(parse_pyc(wr_pyc_hash(s5, 3531, 3), 24), 36, 312, 3) in
  let s7 = chk_ok(parse_pyc(wr1(wr_pyc_ts(s6, 3531), 16, 99), 24), 37, 312, 0) in
  let s8 = chk_ok(parse_pyc(wr1(wr_pyc_ts(s7, 3531), 16, 227), 24), 38, 312, 0) in
  let s9 = chk_err(parse_pyc(wr1(wr_pyc_ts(s8, 3531), 16, 105), 24), 39, 8) in    // 'i'
  let s10 = chk_err(parse_pyc(wr1(wr_pyc_ts(s9, 3531), 16, 115), 24), 40, 8) in   // 's'
  let s11 = chk_err(parse_pyc(wr1(wr_pyc_ts(s10, 3531), 16, 0), 24), 41, 8) in    // NUL
  let s12 = chk_err(parse_pyc(wr1(wr_pyc_ts(s11, 3531), 16, 255), 24), 42, 8) in  // 0xFF
  let s13 = chk_err(parse_pyc(wr1(wr_pyc_ts(s12, 3531), 16, 78), 24), 43, 8) in   // 'N'
  chk_ok(parse_pyc(wr_pyc_hash(s13, 3571, 3), 24), 44, 313, 3);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1348027187);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_g3(run_g2(run_g1(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
