// ISO/IEC 10918 JPEG Marker Stream & Security Verifier Guard
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input JPEG bytes
//   s[1024..1047] : parser state & outputs
//     1024=err, 1025=off, 1026=tlen, 1027=strict_mode, 1028=done, 1029=markers,
//     1030=has_sof, 1031=sof_comps, 1032=has_sos, 1033=in_scan, 1034=sof_w, 1035=sof_h
//   s[7936..7943] : (overall_ok, passed, total, last_fail, frame_ok, sec_ok, abi_ver=1, magic=0x4A504547)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn be16(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);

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
// SOF / DQT / DHT / SOS validators (zero nested iterate)
// ---------------------------------------------------------------------------
fn valid_sf(b:int) -> int =
  let h = (b / 16) & 15 in
  let v = b & 15 in
  (h >= 1 && h <= 4 && v >= 1 && v <= 4) ? 1 : 0;

fn check_sof_comps(s:ints, base:int, nf:int) -> int =
  let id0 = u8(s, base) in
  let sf0 = u8(s, base + 1) in
  let id1 = nf >= 3 ? u8(s, base + 3) : 0 in
  let sf1 = nf >= 3 ? u8(s, base + 4) : 17 in
  let id2 = nf >= 3 ? u8(s, base + 6) : 0 in
  let sf2 = nf >= 3 ? u8(s, base + 7) : 17 in
  let id3 = nf == 4 ? u8(s, base + 9) : 0 in
  let sf3 = nf == 4 ? u8(s, base + 10) : 17 in
  (valid_sf(sf0) == 0 || valid_sf(sf1) == 0 || valid_sf(sf2) == 0 || valid_sf(sf3) == 0) ? 0 :
  (nf == 3 && (id0 == id1 || id0 == id2 || id1 == id2)) ? 0 :
  (nf == 4 && (id0 == id1 || id0 == id2 || id0 == id3 || id1 == id2 || id1 == id3 || id2 == id3)) ? 0 :
  1;

fn __l_sof(s:ints, p:int, seg_len:int) -> ints =
  let strict = r(s, 1027) in
  let has_sof = r(s, 1030) in
  let prec = u8(s, p) in
  let h = be16(s, p + 1) in
  let wd = be16(s, p + 3) in
  let nf = u8(s, p + 5) in
  (strict == 1 && has_sof == 1) ? __l_fail(s, 9) :
  seg_len < 8 ? __l_fail(s, 5) :
  prec != 8 ? __l_fail(s, 6) :
  (wd < 1 || wd > 16384 || h < 1 || h > 16384) ? __l_fail(s, 7) :
  (nf != 1 && nf != 3 && nf != 4) ? __l_fail(s, 8) :
  seg_len != (8 + nf * 3) ? __l_fail(s, 5) :
  check_sof_comps(s, p + 6, nf) == 0 ? __l_fail(s, 8) :
  w(w(w(w(w(s, 1025, p + seg_len - 2), 1030, 1), 1031, nf), 1034, wd), 1035, h);

fn __l_dqt(s:ints, p:int, seg_len:int) -> ints =
  let pq_tq = u8(s, p) in
  let pq = (pq_tq / 16) & 15 in
  let tq = pq_tq & 15 in
  (seg_len < 67 || ((seg_len - 2) % 65) != 0) ? __l_fail(s, 11) :
  (pq != 0 || tq > 3) ? __l_fail(s, 11) :
  w(s, 1025, p + seg_len - 2);

fn __l_dht(s:ints, p:int, seg_len:int) -> ints =
  let tc_th = u8(s, p) in
  let tc = (tc_th / 16) & 15 in
  let th = tc_th & 15 in
  seg_len < 19 ? __l_fail(s, 12) :
  (tc > 1 || th > 3) ? __l_fail(s, 12) :
  w(s, 1025, p + seg_len - 2);

fn __l_sos(s:ints, p:int, seg_len:int) -> ints =
  let has_sof = r(s, 1030) in
  let sof_nf = r(s, 1031) in
  let ns = u8(s, p) in
  has_sof == 0 ? __l_fail(s, 10) :
  seg_len < 6 ? __l_fail(s, 5) :
  ns != sof_nf ? __l_fail(s, 10) :
  seg_len != (6 + ns * 2) ? __l_fail(s, 5) :
  w(w(w(s, 1025, p + seg_len - 2), 1032, 1), 1033, 1);

fn is_valid_app_or_com(m:int) -> int =
  ((m >= 224 && m <= 239) || m == 254 || m == 221 || m == 219 || m == 196) ? 1 : 0;

// ---------------------------------------------------------------------------
// JPEG marker stream step (flat iterate over markers + entropy scan bytes)
// ---------------------------------------------------------------------------
fn __l_marker_body(s:ints, m:int, off:int, tlen:int, markers:int) -> ints =
  let seg_len = be16(s, off + 2) in
  let p = off + 4 in
  markers >= 32 ? __l_fail(s, 4) :
  (off + 4) > tlen ? __l_fail(s, 1) :
  (seg_len < 2 || (off + 2 + seg_len) > tlen) ? __l_fail(s, 5) :
  let s1 = w(s, 1029, markers + 1) in
  (m == 192 || m == 194) ? __l_sof(s1, p, seg_len) :
  m == 219 ? __l_dqt(s1, p, seg_len) :
  m == 196 ? __l_dht(s1, p, seg_len) :
  m == 218 ? __l_sos(s1, p, seg_len) :
  is_valid_app_or_com(m) == 1 ? w(s1, 1025, off + 2 + seg_len) :
  __l_fail(s1, 4);

fn __l_scan_ff(s:ints, off:int, tlen:int) -> ints =
  let b1 = u8(s, off + 1) in
  (off + 1) >= tlen ? __l_fail(s, 1) :
  // Byte-stuffed 0xFF 0x00
  b1 == 0 ? w(s, 1025, off + 2) :
  // Fill byte 0xFF 0xFF
  b1 == 255 ? w(s, 1025, off + 1) :
  // Restart markers RST0..RST7 (0xD0..0xD7)
  (b1 >= 208 && b1 <= 215) ? w(s, 1025, off + 2) :
  // EOI 0xFF 0xD9
  b1 == 217 ? ((off + 2) == tlen ? w(w(s, 1025, off + 2), 1028, 1) : __l_fail(s, 3)) :
  __l_fail(s, 4);

fn __l_marker_dispatch(s:ints, off:int, tlen:int, markers:int) -> ints =
  let b1 = u8(s, off + 1) in
  u8(s, off) != 255 ? __l_fail(s, 4) :
  (off + 1) >= tlen ? __l_fail(s, 1) :
  // Skip 0xFF fill byte
  b1 == 255 ? w(s, 1025, off + 1) :
  // EOI 0xFF 0xD9
  b1 == 217 ?
    (markers >= 32 ? __l_fail(s, 4) :
     (off + 2) == tlen ? w(w(w(s, 1025, off + 2), 1029, markers + 1), 1028, 1) :
     __l_fail(s, 3)) :
  // Unexpected duplicate SOI or standalone RST outside scan
  (b1 == 216 || b1 == 0) ? __l_fail(s, 4) :
  __l_marker_body(s, b1, off, tlen, markers);

fn jpeg_step(s:ints, _idx:int, _d:int) -> ints =
  let done = r(s, 1028) in
  let in_scan = r(s, 1033) in
  let off = r(s, 1025) in
  let tlen = r(s, 1026) in
  let markers = r(s, 1029) in
  done != 0 ? s :
  off >= tlen ? __l_fail(s, 3) :
  in_scan == 1 ?
    (u8(s, off) == 255 ? __l_scan_ff(s, off, tlen) : w(s, 1025, off + 1)) :
  __l_marker_dispatch(s, off, tlen, markers);

fn __l_jpeg_after(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1028) == 0 ? __l_fail(s, 3) : s;

fn parse_jpeg(s:ints, total_len:int, strict_mode:int) -> ints =
  let s0 = w(w(zero_range(s, 1024, 16), 1026, total_len), 1027, strict_mode) in
  total_len < 4 ? __l_fail(s0, 1) :
  (u8(s0, 0) != 255 || u8(s0, 1) != 216) ? __l_fail(s0, 2) :
  __l_jpeg_after(iterate(jpeg_step, 160, w(w(s0, 1025, 2), 1029, 1), 0));

// ---------------------------------------------------------------------------
// Packet builders (minimal valid JPEG fragments)
// ---------------------------------------------------------------------------
fn put_soi(s:ints) -> ints = wb2(zero_range(s, 0, 256), 0, 255, 216);
fn put_eoi(s:ints, i:int) -> ints = wb2(s, i, 255, 217);
fn put_app0(s:ints, i:int) -> ints = wb4(s, i, 255, 224, 0, 2);
fn put_appn(s:ints, i:int, app:int, pay:int) -> ints = wb4(s, i, 255, app, 0, 2 + pay);
// SOF0 1-comp 8x8 (len=11, total=13 B): FF C0 00 0B 08 HH HH WW WW 01 01 11 00
fn put_sof1(s:ints, i:int, m:int, hh:int, ww:int) -> ints =
  let s0 = wb8(s, i, 255, m, 0, 11, 8, (hh / 256) & 255, hh & 255, (ww / 256) & 255) in
  wb4(wb1(s0, i + 8, ww & 255), i + 9, 1, 1, 17, 0);
// SOF0 3-comp 16x16 (len=17, total=19 B)
fn put_sof3(s:ints, i:int, hh:int, ww:int) -> ints =
  let s0 = wb8(s, i, 255, 192, 0, 17, 8, (hh / 256) & 255, hh & 255, (ww / 256) & 255) in
  let s1 = wb8(s0, i + 8, ww & 255, 3, 1, 34, 0, 2, 17, 1) in
  wb4(s1, i + 16, 3, 17, 1, 0);
// SOF0 4-comp 8x8 (len=20, total=22 B)
fn put_sof4(s:ints, i:int) -> ints =
  let s0 = wb8(s, i, 255, 192, 0, 20, 8, 0, 8, 0) in
  let s1 = wb8(s0, i + 8, 8, 4, 1, 17, 0, 2, 17, 0) in
  wb8(s1, i + 16, 3, 17, 0, 4, 17, 0, 0, 0);
// SOS 1-comp (len=8, total=10 B): FF DA 00 08 01 01 00 00 3F 00
fn put_sos1(s:ints, i:int) -> ints =
  wb8(wb2(s, i, 255, 218), i + 2, 0, 8, 1, 1, 0, 0, 63, 0);
// SOS 3-comp (len=12, total=14 B)
fn put_sos3(s:ints, i:int) -> ints =
  let s0 = wb8(s, i, 255, 218, 0, 12, 3, 1, 0, 2) in
  wb8(s0, i + 8, 17, 3, 17, 0, 63, 0, 0, 0);
// DQT 1 table (len=67, total=69 B)
fn put_dqt1(s:ints, i:int, pq_tq:int) -> ints =
  wb4(wb1(s, i, 255), i + 1, 219, 0, 67, pq_tq);
// DHT minimal (len=19, total=21 B)
fn put_dht1(s:ints, i:int, tc_th:int) -> ints =
  wb4(wb1(s, i, 255), i + 1, 196, 0, 19, tc_th);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..20: JPEG framing & marker stream
// ---------------------------------------------------------------------------
fn run_j0(s:ints) -> ints =
  // 0: minimal SOI + EOI (4 B)
  let s0 = chk_eq(parse_jpeg(put_eoi(put_soi(s), 2), 4, 1), 0, 1024, 0) in
  // 1: SOI + APP0(2) + EOI (8 B)
  let s1 = chk_eq(parse_jpeg(put_eoi(put_app0(put_soi(s0), 2), 6), 8, 1), 1, 1024, 0) in
  // 2: SOI + APP15(4) + EOI (12 B)
  let s2 = chk_eq(parse_jpeg(put_eoi(put_appn(put_soi(s1), 2, 239, 4), 10), 12, 1), 2, 1024, 0) in
  // 3: SOI + fill 0xFF 0xFF + APP0 + EOI
  let b3 = put_eoi(put_app0(wb2(put_soi(s2), 2, 255, 255), 4), 8) in
  let s3 = chk_eq(parse_jpeg(b3, 10, 1), 3, 1024, 0) in
  // 4: SOI + COM(0xFE, len=4) + EOI
  let s4 = chk_eq(parse_jpeg(put_eoi(put_appn(put_soi(s3), 2, 254, 2), 8), 10, 1), 4, 1024, 0) in
  // 5: SOI + SOF0(1-comp 8x8) + SOS(1) + scan(2 B) + EOI
  let b5 = put_eoi(wb2(put_sos1(put_sof1(put_soi(s4), 2, 192, 8, 8), 15), 25, 17, 34), 27) in
  let s5 = chk_eq(parse_jpeg(b5, 29, 1), 5, 1024, 0) in
  // 6: SOI + SOF2(progressive, 1-comp 16x32) + SOS(1) + EOI
  let b6 = put_eoi(put_sos1(put_sof1(put_soi(s5), 2, 194, 16, 32), 15), 25) in
  let s6 = chk_eq(parse_jpeg(b6, 27, 1), 6, 1024, 0) in
  // 7: SOI + SOF0(3-comp 16x16) + SOS(3) + EOI
  let b7 = put_eoi(put_sos3(put_sof3(put_soi(s6), 2, 16, 16), 21), 35) in
  let s7 = chk_eq(parse_jpeg(b7, 37, 1), 7, 1024, 0) in
  // 8: SOI + SOF0(4-comp 8x8) + EOI
  let s8 = chk_eq(parse_jpeg(put_eoi(put_sof4(put_soi(s7), 2), 24), 26, 1), 8, 1024, 0) in
  // 9: SOS entropy scan with byte-stuffed FF 00 and RST0 (FF D0)
  let b9 = put_eoi(wb4(put_sos1(put_sof1(put_soi(s8), 2, 192, 8, 8), 15), 25, 255, 0, 255, 208), 29) in
  chk_eq(parse_jpeg(b9, 31, 1), 9, 1024, 0);

fn run_j1(s:ints) -> ints =
  // 10: valid DQT (1 table, 67 B) + EOI
  let s10 = chk_eq(parse_jpeg(put_eoi(put_dqt1(put_soi(s), 2, 0), 71), 73, 1), 10, 1024, 0) in
  // 11: valid DHT (tc=0, th=1, 19 B) + EOI
  let s11 = chk_eq(parse_jpeg(put_eoi(put_dht1(put_soi(s10), 2, 1), 23), 25, 1), 11, 1024, 0) in
  // 12: valid exact 16384x16384 SOF0 anti-bomb upper boundary
  let s12 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_soi(s11), 2, 192, 16384, 16384), 15), 17, 1), 12, 1024, 0) in
  // 13: truncated buffer (2 B)
  let s13 = chk_eq(parse_jpeg(put_soi(s12), 2, 1), 13, 1024, 1) in
  // 14: missing leading SOI
  let s14 = chk_eq(parse_jpeg(put_eoi(wb2(zero_range(s13, 0, 32), 0, 255, 224), 2), 4, 1), 14, 1024, 2) in
  // 15: missing trailing EOI
  let s15 = chk_eq(parse_jpeg(put_app0(put_soi(s14), 2), 6, 1), 15, 1024, 3) in
  // 16: trailing garbage after EOI
  let s16 = chk_eq(parse_jpeg(wb1(put_eoi(put_soi(s15), 2), 4, 170), 5, 1), 16, 1024, 3) in
  // 17: trailing garbage after scan EOI
  let b17 = wb1(put_eoi(put_sos1(put_sof1(put_soi(s16), 2, 192, 8, 8), 15), 25), 27, 99) in
  let s17 = chk_eq(parse_jpeg(b17, 28, 1), 17, 1024, 3) in
  // 18: non-0xFF marker alignment
  let s18 = chk_eq(parse_jpeg(put_eoi(wb2(put_soi(s17), 2, 18, 52), 4), 6, 1), 18, 1024, 4) in
  // 19: segment length < 2 (0x0001)
  let s19 = chk_eq(parse_jpeg(put_eoi(wb4(put_soi(s18), 2, 255, 224, 0, 1), 6), 8, 1), 19, 1024, 5) in
  // 20: segment length overflows buffer
  chk_eq(parse_jpeg(put_eoi(wb4(put_soi(s19), 2, 255, 224, 0, 40), 6), 8, 1), 20, 1024, 5);

// ---------------------------------------------------------------------------
// Checks 21..41: SOF/SOS/DQT/DHT security & anti-bomb guards
// ---------------------------------------------------------------------------
fn app0_fill_step(s:ints, k:int, base:int) -> ints =
  put_app0(s, base + k * 4);

fn put_31_app0_eoi(s:ints) -> ints =
  put_eoi(iterate(app0_fill_step, 31, put_soi(s), 2), 126);

fn run_s0(s:ints) -> ints =
  // 21: marker count cap exceeded (SOI + 31 APP0 + EOI = 33 markers > 32)
  let s21 = chk_eq(parse_jpeg(put_31_app0_eoi(s), 128, 1), 21, 1024, 4) in
  // 22: valid 32 markers exact cap (SOI + 30 APP0 + EOI = 32)
  let s22 = chk_eq(parse_jpeg(put_eoi(iterate(app0_fill_step, 30, put_soi(s21), 2), 122), 124, 1), 22, 1024, 0) in
  // 23: unknown/forbidden marker 0xFF 0xF0
  let s23 = chk_eq(parse_jpeg(put_eoi(wb4(put_soi(s22), 2, 255, 240, 0, 2), 6), 8, 1), 23, 1024, 4) in
  // 24: unexpected duplicate SOI inside stream
  let s24 = chk_eq(parse_jpeg(put_eoi(wb2(put_soi(s23), 2, 255, 216), 4), 6, 1), 24, 1024, 4) in
  // 25: SOF precision != 8 (12-bit)
  let s25 = chk_eq(parse_jpeg(put_eoi(wb1(put_sof1(put_soi(s24), 2, 192, 8, 8), 6, 12), 15), 17, 1), 25, 1024, 6) in
  // 26: SOF width == 0 (anti-bomb)
  let s26 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_soi(s25), 2, 192, 8, 0), 15), 17, 1), 26, 1024, 7) in
  // 27: SOF height == 0 (anti-bomb)
  let s27 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_soi(s26), 2, 192, 0, 8), 15), 17, 1), 27, 1024, 7) in
  // 28: SOF width == 16385 (anti-bomb > 16384)
  let s28 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_soi(s27), 2, 192, 8, 16385), 15), 17, 1), 28, 1024, 7) in
  // 29: SOF height == 16385 (anti-bomb > 16384)
  let s29 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_soi(s28), 2, 192, 16385, 8), 15), 17, 1), 29, 1024, 7) in
  // 30: SOF invalid component count (nf=2)
  let s30 = chk_eq(parse_jpeg(put_eoi(wb1(put_sof1(put_soi(s29), 2, 192, 8, 8), 11, 2), 15), 17, 1), 30, 1024, 8) in
  // 31: SOF invalid sampling factor (0x00)
  chk_eq(parse_jpeg(put_eoi(wb1(put_sof1(put_soi(s30), 2, 192, 8, 8), 13, 0), 15), 17, 1), 31, 1024, 8);

fn run_s1(s:ints) -> ints =
  // 32: SOF invalid sampling factor (0x51 -> H=5 > 4)
  let s32 = chk_eq(parse_jpeg(put_eoi(wb1(put_sof1(put_soi(s), 2, 192, 8, 8), 13, 81), 15), 17, 1), 32, 1024, 8) in
  // 33: SOF3 duplicate component IDs (id0=1, id1=1)
  let s33 = chk_eq(parse_jpeg(put_eoi(wb1(put_sof3(put_soi(s32), 2, 8, 8), 15, 1), 21), 23, 1), 33, 1024, 8) in
  // 34: duplicate SOF rejected in strict_mode=1
  let s34 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_sof1(put_soi(s33), 2, 192, 8, 8), 15, 192, 8, 8), 28), 30, 1), 34, 1024, 9) in
  // 35: duplicate SOF allowed when strict_mode=0
  let s35 = chk_eq(parse_jpeg(put_eoi(put_sof1(put_sof1(put_soi(s34), 2, 192, 8, 8), 15, 192, 8, 8), 28), 30, 0), 35, 1024, 0) in
  // 36: SOS before SOF rejected
  let s36 = chk_eq(parse_jpeg(put_eoi(put_sos1(put_soi(s35), 2), 12), 14, 1), 36, 1024, 10) in
  // 37: SOS component count mismatch (SOF=3, SOS=1)
  let s37 = chk_eq(parse_jpeg(put_eoi(put_sos1(put_sof3(put_soi(s36), 2, 8, 8), 21), 31), 33, 1), 37, 1024, 10) in
  // 38: DQT bad length (len=10, not 2+k*65)
  let s38 = chk_eq(parse_jpeg(put_eoi(wb4(put_soi(s37), 2, 255, 219, 0, 10), 12), 14, 1), 38, 1024, 11) in
  // 39: DQT bad precision (pq=1, 16-bit)
  let s39 = chk_eq(parse_jpeg(put_eoi(put_dqt1(put_soi(s38), 2, 16), 71), 73, 1), 39, 1024, 11) in
  // 40: DQT bad table ID (tq=4 > 3)
  let s40 = chk_eq(parse_jpeg(put_eoi(put_dqt1(put_soi(s39), 2, 4), 71), 73, 1), 40, 1024, 11) in
  // 41: DHT bad length (<19)
  chk_eq(parse_jpeg(put_eoi(wb4(put_soi(s40), 2, 255, 196, 0, 10), 12), 14, 1), 41, 1024, 12);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1246774599);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_j1(run_j0(zero_range(s, 7936, 50))))), 0));
