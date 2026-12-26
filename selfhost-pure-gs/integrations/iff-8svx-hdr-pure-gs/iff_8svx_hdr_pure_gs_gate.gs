// EA IFF-85 / Amiga 8SVX Audio Container Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16) pairs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input IFF/8SVX wire bytes (big-endian)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=pos, 1026=nchunks, 1027=seen_vhdr, 1028=seen_body,
//     1029=samples_per_sec, 1030=ct_octave, 1031=s_comp, 1032=body_size,
//     1033=in_len, 1034=done, 1035=form_size_lo
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x38535658)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (BE32 as (hi16, lo16), zero bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rbh16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);
fn rbl16(s:ints, o:int) -> int = u8(s, o + 2) * 256 + u8(s, o + 3);
fn rbu16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wbu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);
fn wbu32(s:ints, i:int, hi:int, lo:int) -> ints =
  wbu16(wbu16(s, i, hi), i + 2, lo);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn ascii_ok(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn id_ascii_ok(s:ints, o:int) -> int =
  (ascii_ok(u8(s, o)) == 1 && ascii_ok(u8(s, o + 1)) == 1 &&
   ascii_ok(u8(s, o + 2)) == 1 && ascii_ok(u8(s, o + 3)) == 1) ? 1 : 0;

fn id_eq(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (u8(s, o) == a && u8(s, o + 1) == b && u8(s, o + 2) == c && u8(s, o + 3) == d) ? 1 : 0;

// ---------------------------------------------------------------------------
// IFF/8SVX Chunk Walker (single flat iterate, cap <= 16 chunks)
// Error codes:
//   0  = OK
//   1  = truncated container (< 12 B)
//   2  = invalid "FORM" or "8SVX" magic
//   3  = invalid form_size (8 + form_size != buf_len, < 4, or bit 31 set)
//   4  = chunk truncated, non-ASCII ID, or payload/pad overflow
//   5  = chunk count cap exceeded (> 16)
//   7  = duplicate "VHDR" chunk
//   8  = invalid "VHDR" chunk size (!= 20)
//   9  = invalid VHDR.samplesPerSec (< 1000 or > 192000)
//   10 = invalid VHDR.ctOctave (not 1..8) or sCompression (not 0..1)
//   11 = duplicate "BODY" chunk
//   12 = empty "BODY" chunk (size == 0)
//   13 = missing "VHDR" chunk
//   14 = missing "BODY" chunk
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(w(s, 1024, code), 1034, 1);

fn __l_handle_vhdr(s:ints, pos:int, sz:int, next_pos:int) -> ints =
  r(s, 1027) != 0 ? __l_fail(s, 7) :
  sz != 20 ? __l_fail(s, 8) :
  let p = pos + 8 in
  let sps = rbu16(s, p + 12) in
  let oct = u8(s, p + 14) in
  let cmp = u8(s, p + 15) in
  let s1 = w(w(w(w(s, 1027, 1), 1029, sps), 1030, oct), 1031, cmp) in
  (sps < 1000 || sps > 192000) ? __l_fail(s1, 9) :
  (oct < 1 || oct > 8 || (cmp != 0 && cmp != 1)) ? __l_fail(s1, 10) :
  w(w(s1, 1025, next_pos), 1026, r(s1, 1026) + 1);

fn __l_handle_body(s:ints, sz:int, next_pos:int) -> ints =
  r(s, 1028) != 0 ? __l_fail(s, 11) :
  sz == 0 ? __l_fail(s, 12) :
  w(w(w(w(s, 1028, 1), 1032, sz), 1025, next_pos), 1026, r(s, 1026) + 1);

fn __l_parse_chunk(s:ints, pos:int, in_len:int) -> ints =
  r(s, 1026) >= 16 ? __l_fail(s, 5) :
  pos + 8 > in_len ? __l_fail(s, 4) :
  id_ascii_ok(s, pos) == 0 ? __l_fail(s, 4) :
  let szh = rbh16(s, pos + 4) in
  let szl = rbl16(s, pos + 4) in
  (szh != 0 || szl > 512) ? __l_fail(s, 4) :
  let pad = szl & 1 in
  let next_pos = pos + 8 + szl + pad in
  next_pos > in_len ? __l_fail(s, 4) :
  id_eq(s, pos, 86, 72, 68, 82) != 0 ? __l_handle_vhdr(s, pos, szl, next_pos) :
  id_eq(s, pos, 66, 79, 68, 89) != 0 ? __l_handle_body(s, szl, next_pos) :
  w(w(s, 1025, next_pos), 1026, r(s, 1026) + 1);

fn walk_step(s:ints, _i:int, _d:int) -> ints =
  r(s, 1034) != 0 ? s :
  let pos = r(s, 1025) in
  let in_len = r(s, 1033) in
  pos == in_len ? w(s, 1034, 1) :
  __l_parse_chunk(s, pos, in_len);

fn __l_finish(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1027) == 0 ? __l_fail(s, 13) :
  r(s, 1028) == 0 ? __l_fail(s, 14) :
  w(s, 1024, 0);

fn __l_walk(s:ints, in_len:int) -> ints =
  let fsh = rbh16(s, 4) in
  let fsl = rbl16(s, 4) in
  let s1 = w(w(w(w(w(w(w(s,
    1035, fsl), 1025, 12), 1026, 0), 1027, 0), 1028, 0), 1033, in_len), 1034, 0) in
  (fsh != 0 || fsl < 4 || (fsl + 8) != in_len) ? __l_fail(s1, 3) :
  __l_finish(iterate(walk_step, 17, s1, 0));

fn parse_8svx(s:ints, in_len:int) -> ints =
  let s1 = w(w(w(w(w(s, 1024, 0), 1029, 0), 1030, 0), 1031, 0), 1032, 0) in
  in_len < 12 ? __l_fail(s1, 1) :
  (id_eq(s1, 0, 70, 79, 82, 77) != 0 && id_eq(s1, 8, 56, 83, 86, 88) != 0)
    ? __l_walk(s1, in_len)
    : __l_fail(s1, 2);

// ---------------------------------------------------------------------------
// Synthetic IFF/8SVX builders
// ---------------------------------------------------------------------------
fn put_hdr(s:ints, form_size:int) -> ints =
  wb4(wbu32(wb4(zero_range(s, 0, 512), 0, 70, 79, 82, 77), 4, 0, form_size), 8, 56, 83, 86, 88);

fn put_vhdr(s:ints, o:int, sz:int, sps:int, oct:int, cmp:int) -> ints =
  let s1 = wbu32(wb4(s, o, 86, 72, 68, 82), o + 4, 0, sz) in
  let p = o + 8 in
  let s2 = wbu16(s1, p + 12, sps) in
  w(w(s2, p + 14, oct & 255), p + 15, cmp & 255);

fn put_body(s:ints, o:int, sz:int) -> ints =
  wbu32(wb4(s, o, 66, 79, 68, 89), o + 4, 0, sz);

fn put_name(s:ints, o:int, sz:int) -> ints =
  wbu32(wb4(s, o, 78, 65, 77, 69), o + 4, 0, sz);

fn put_auth(s:ints, o:int, sz:int) -> ints =
  wbu32(wb4(s, o, 65, 85, 84, 72), o + 4, 0, sz);

// Standard valid 8SVX: 12 + 28 (VHDR) + 12 (BODY size=4) = 52 B (form_size=44)
fn put_ok(s:ints) -> ints =
  put_body(put_vhdr(put_hdr(s, 44), 12, 20, 22050, 1, 0), 40, 4);

fn pad_step(s:ints, i:int, _d:int) -> ints =
  put_name(s, 52 + i * 8, 0);

fn put_n_chunks(s:ints, extra:int) -> ints =
  let fsz = 44 + extra * 8 in
  iterate(pad_step, extra, put_body(put_vhdr(put_hdr(s, fsz), 12, 20, 22050, 1, 0), 40, 4), 0);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard 8SVX (52 B)
  let s0 = chk_eq(parse_8svx(put_ok(s), 52), 0, 1024, 0) in
  // 1: reject truncated container (0 B)
  let s1 = chk_eq(parse_8svx(put_ok(s0), 0), 1, 1024, 1) in
  // 2: reject truncated container (11 B)
  let s2 = chk_eq(parse_8svx(put_ok(s1), 11), 2, 1024, 1) in
  // 3: reject wrong FORM magic ("RIFF")
  let s3 = chk_eq(parse_8svx(wb4(put_ok(s2), 0, 82, 73, 70, 70), 52), 3, 1024, 2) in
  // 4: reject wrong form type ("AIFF")
  let s4 = chk_eq(parse_8svx(wb4(put_ok(s3), 8, 65, 73, 70, 70), 52), 4, 1024, 2) in
  // 5: reject form_size mismatch (43 vs 44)
  let s5 = chk_eq(parse_8svx(wbu32(put_ok(s4), 4, 0, 43), 52), 5, 1024, 3) in
  // 6: reject form_size mismatch (45 vs 44)
  let s6 = chk_eq(parse_8svx(wbu32(put_ok(s5), 4, 0, 45), 52), 6, 1024, 3) in
  // 7: reject form_size < 4 (0)
  let s7 = chk_eq(parse_8svx(put_hdr(s6, 0), 12), 7, 1024, 3) in
  // 8: reject form_size bit 31 set
  let s8 = chk_eq(parse_8svx(wbu32(put_ok(s7), 4, 32768, 44), 52), 8, 1024, 3) in
  // 9: accept odd-size NAME chunk with even padding byte (NAME size=3 -> padded=4 -> +12 B -> 64 B)
  let s9 = chk_eq(parse_8svx(put_name(put_body(put_vhdr(put_hdr(s8, 56), 12, 20, 22050, 1, 0), 40, 4), 52, 3), 64), 9, 1024, 0) in
  // 10: reject odd-size NAME chunk missing pad byte (63 B instead of 64 B)
  chk_eq(parse_8svx(put_name(put_body(put_vhdr(put_hdr(s9, 55), 12, 20, 22050, 1, 0), 40, 4), 52, 3), 63), 10, 1024, 4);

fn run_h1(s:ints) -> ints =
  // 11: reject trailing garbage (4 bytes < 8-byte chunk header)
  let s11 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s, 48), 12, 20, 22050, 1, 0), 40, 4), 56), 11, 1024, 4) in
  // 12: reject non-ASCII chunk ID byte
  let s12 = chk_eq(parse_8svx(wb1(put_name(put_body(put_vhdr(put_hdr(s11, 52), 12, 20, 22050, 1, 0), 40, 4), 52, 0), 52, 1), 60), 12, 1024, 4) in
  // 13: reject chunk size exceeding buf_len
  let s13 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s12, 44), 12, 20, 22050, 1, 0), 40, 100), 52), 13, 1024, 4) in
  // 14: reject chunk size high word non-zero
  let s14 = chk_eq(parse_8svx(wbu32(put_ok(s13), 44, 1, 4), 52), 14, 1024, 4) in
  // 15: accept exact 16 chunks (2 + 14 extra = 16 -> fsz=156, len=164)
  let s15 = chk_eq(parse_8svx(put_n_chunks(s14, 14), 164), 15, 1024, 0) in
  // 16: reject 17 chunks (cap == 16 -> 2 + 15 extra = 17 -> fsz=164, len=172)
  let s16 = chk_eq(parse_8svx(put_n_chunks(s15, 15), 172), 16, 1024, 5) in
  // 17: accept optional AUTH chunk before BODY
  let s17 = chk_eq(parse_8svx(put_body(put_auth(put_vhdr(put_hdr(s16, 56), 12, 20, 22050, 1, 0), 40, 4), 52, 4), 64), 17, 1024, 0) in
  // 18: reject duplicate VHDR chunk
  let s18 = chk_eq(parse_8svx(put_vhdr(put_body(put_vhdr(put_hdr(s17, 72), 12, 20, 22050, 1, 0), 40, 4), 52, 20, 22050, 1, 0), 80), 18, 1024, 7) in
  // 19: reject VHDR size == 18 (not 20)
  let s19 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s18, 42), 12, 18, 22050, 1, 0), 38, 4), 50), 19, 1024, 8) in
  // 20: reject VHDR size == 22 (not 20)
  chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s19, 46), 12, 22, 22050, 1, 0), 42, 4), 54), 20, 1024, 8);

fn run_s0(s:ints) -> ints =
  // 21: accept samplesPerSec == 1000 (lower bound)
  let s21 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s, 44), 12, 20, 1000, 1, 0), 40, 4), 52), 21, 1024, 0) in
  // 22: accept samplesPerSec == 65535 (max u16)
  let s22 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s21, 44), 12, 20, 65535, 1, 0), 40, 4), 52), 22, 1024, 0) in
  // 23: reject samplesPerSec == 999
  let s23 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s22, 44), 12, 20, 999, 1, 0), 40, 4), 52), 23, 1024, 9) in
  // 24: reject samplesPerSec == 0
  let s24 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s23, 44), 12, 20, 0, 1, 0), 40, 4), 52), 24, 1024, 9) in
  // 25: accept ctOctave == 1
  let s25 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s24, 44), 12, 20, 8000, 1, 0), 40, 4), 52), 25, 1024, 0) in
  // 26: accept ctOctave == 8
  let s26 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s25, 44), 12, 20, 8000, 8, 0), 40, 4), 52), 26, 1024, 0) in
  // 27: reject ctOctave == 0
  let s27 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s26, 44), 12, 20, 8000, 0, 0), 40, 4), 52), 27, 1024, 10) in
  // 28: reject ctOctave == 9
  let s28 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s27, 44), 12, 20, 8000, 9, 0), 40, 4), 52), 28, 1024, 10) in
  // 29: accept sCompression == 1 (fibonacci-delta)
  let s29 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s28, 44), 12, 20, 8000, 1, 1), 40, 4), 52), 29, 1024, 0) in
  // 30: reject sCompression == 2
  chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s29, 44), 12, 20, 8000, 1, 2), 40, 4), 52), 30, 1024, 10);

fn run_s1(s:ints) -> ints =
  // 31: reject duplicate BODY chunk
  let s31 = chk_eq(parse_8svx(put_body(put_body(put_vhdr(put_hdr(s, 56), 12, 20, 22050, 1, 0), 40, 4), 52, 4), 64), 31, 1024, 11) in
  // 32: reject empty BODY chunk (size == 0)
  let s32 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s31, 40), 12, 20, 22050, 1, 0), 40, 0), 48), 32, 1024, 12) in
  // 33: reject missing VHDR chunk (only BODY)
  let s33 = chk_eq(parse_8svx(put_body(put_hdr(s32, 16), 12, 4), 24), 33, 1024, 13) in
  // 34: reject missing BODY chunk (only VHDR)
  let s34 = chk_eq(parse_8svx(put_vhdr(put_hdr(s33, 32), 12, 20, 22050, 1, 0), 40), 34, 1024, 14) in
  // 35: reject empty 8SVX container (no chunks, form_size == 4)
  let s35 = chk_eq(parse_8svx(put_hdr(s34, 4), 12), 35, 1024, 13) in
  // 36: accept BODY before VHDR (order-independent)
  let s36 = chk_eq(parse_8svx(put_vhdr(put_body(put_hdr(s35, 44), 12, 4), 24, 20, 11025, 2, 1), 52), 36, 1024, 0) in
  // 37..41: verify parsed fields on valid 8SVX
  let s37 = chk_eq(parse_8svx(put_body(put_vhdr(put_hdr(s36, 44), 12, 20, 11025, 3, 1), 40, 4), 52), 37, 1026, 2) in
  let s38 = chk_eq(s37, 38, 1029, 11025) in
  let s39 = chk_eq(s38, 39, 1030, 3) in
  let s40 = chk_eq(s39, 40, 1031, 1) in
  chk_eq(s40, 41, 1032, 4);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 944985688);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
