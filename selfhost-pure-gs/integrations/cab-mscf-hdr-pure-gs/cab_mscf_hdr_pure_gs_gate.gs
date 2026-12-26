// Microsoft Cabinet (CAB) CFHEADER ("MSCF", 36-byte LE) Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16) pairs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..127]     : input CAB wire bytes (little-endian)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=cb_hi, 1026=cb_lo, 1027=coff_lo, 1028=ver_maj,
//     1029=ver_min, 1030=cfolders, 1031=cfiles, 1032=flags, 1033=set_id,
//     1034=icab, 1035=type_compress, 1036=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4D534346)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlo16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rhi16(s:ints, o:int) -> int = u8(s, o + 2) + u8(s, o + 3) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wu16(wu16(s, i, lo), i + 2, hi);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u32_is_zero(h:int, l:int) -> int = (h == 0 && l == 0) ? 1 : 0;
fn u32_eq(ah:int, al:int, bh:int, bl:int) -> int = (ah == bh && al == bl) ? 1 : 0;
fn u32_lt(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al < bl)) ? 1 : 0;
fn u32_ge(ah:int, al:int, bh:int, bl:int) -> int =
  (ah > bh || (ah == bh && al >= bl)) ? 1 : 0;

// ---------------------------------------------------------------------------
// CAB CFHEADER Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated header (< 36 B)
//   2  = invalid magic (expected "MSCF" = 0x4D 0x53 0x43 0x46)
//   3  = non-zero reserved1 / reserved2 / reserved3
//   4  = invalid cbCabinet (!= buf_len, < 36, or bit 31 set)
//   5  = invalid version (expected major==1, minor==3)
//   6  = invalid coffFiles (< 36 or >= cbCabinet)
//   7  = invalid cFolders (outside 1..64)
//   8  = invalid cFiles (outside 1..1024)
//   9  = unknown flags bits (outside 0x0007)
//   10 = truncated CFFOLDER (< 44 B when no optional header/reserve present)
//   11 = invalid CFFOLDER.typeCompress low nibble (outside 0..3)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_folder(s:ints, in_len:int, flags:int) -> ints =
  // When flags == 0 (no reserve/prev/next), first CFFOLDER starts at offset 36
  flags != 0 ? w(s, 1024, 0) :
  in_len < 44 ? __l_fail(s, 10) :
  let tc = ru16(s, 42) in
  let s1 = w(s, 1035, tc & 15) in
  (tc & 15) > 3 ? __l_fail(s1, 11) : w(s1, 1024, 0);

fn __l_check_caps(s:ints, in_len:int, cbh:int, cbl:int) -> ints =
  let cf_h = rhi16(s, 16) in let cf_l = rlo16(s, 16) in
  let vmin = u8(s, 24) in
  let vmaj = u8(s, 25) in
  let nfold = ru16(s, 26) in
  let nfile = ru16(s, 28) in
  let flags = ru16(s, 30) in
  let sid = ru16(s, 32) in
  let icab = ru16(s, 34) in
  let s1 = w(w(w(w(w(w(w(w(s,
    1027, cf_l), 1028, vmaj), 1029, vmin), 1030, nfold),
    1031, nfile), 1032, flags), 1033, sid), 1034, icab) in
  (vmaj != 1 || vmin != 3) ? __l_fail(s1, 5) :
  (u32_ge(cf_h, cf_l, 0, 36) == 0 || u32_lt(cf_h, cf_l, cbh, cbl) == 0) ? __l_fail(s1, 6) :
  (nfold < 1 || nfold > 64) ? __l_fail(s1, 7) :
  (nfile < 1 || nfile > 1024) ? __l_fail(s1, 8) :
  // Allowed flags: 0x0001 | 0x0002 | 0x0004 = 7 -> disallowed mask = 65528
  (flags & 65528) != 0 ? __l_fail(s1, 9) :
  __l_check_folder(s1, in_len, flags);

fn __l_check_hdr(s:ints, in_len:int) -> ints =
  let r1z = u32_is_zero(rhi16(s, 4), rlo16(s, 4)) in
  let r2z = u32_is_zero(rhi16(s, 12), rlo16(s, 12)) in
  let r3z = u32_is_zero(rhi16(s, 20), rlo16(s, 20)) in
  let cbh = rhi16(s, 8) in let cbl = rlo16(s, 8) in
  let s1 = w(w(s, 1025, cbh), 1026, cbl) in
  (r1z == 0 || r2z == 0 || r3z == 0) ? __l_fail(s1, 3) :
  let in_h = (in_len >> 16) & 65535 in
  let in_l = in_len & 65535 in
  (cbh >= 32768 || u32_ge(cbh, cbl, 0, 36) == 0 || u32_eq(cbh, cbl, in_h, in_l) == 0)
    ? __l_fail(s1, 4)
    : __l_check_caps(s1, in_len, cbh, cbl);

fn parse_cab(s:ints, in_len:int) -> ints =
  let s1 = w(w(w(s, 1036, in_len), 1024, 0), 1035, 0) in
  in_len < 36 ? __l_fail(s1, 1) :
  (u8(s1, 0) == 77 && u8(s1, 1) == 83 && u8(s1, 2) == 67 && u8(s1, 3) == 70)
    ? __l_check_hdr(s1, in_len)
    : __l_fail(s1, 2);

// ---------------------------------------------------------------------------
// Synthetic CAB CFHEADER + CFFOLDER builder
// ---------------------------------------------------------------------------
fn put_cab(s:ints, cbh:int, cbl:int, coff:int, vmaj:int, vmin:int,
           nfold:int, nfile:int, flags:int, tc:int) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = wb4(s0, 0, 77, 83, 67, 70) in // "MSCF"
  let s2 = wu32_lh(s1, 8, cbh, cbl) in
  let s3 = wu32_lh(s2, 16, 0, coff) in
  let s4 = w(w(s3, 24, vmin), 25, vmaj) in
  let s5 = wu16(s4, 26, nfold) in
  let s6 = wu16(s5, 28, nfile) in
  let s7 = wu16(s6, 30, flags) in
  let s8 = wu16(s7, 32, 1234) in // setID
  let s9 = wu16(s8, 34, 0) in    // iCabinet
  let s10 = wu32_lh(s9, 36, 0, 60) in // CFFOLDER.coffCabStart
  let s11 = wu16(s10, 40, 1) in       // CFFOLDER.cCFData
  wu16(s11, 42, tc);                  // CFFOLDER.typeCompress

fn put_ok(s:ints) -> ints =
  put_cab(s, 0, 100, 44, 1, 3, 1, 4, 0, 1); // MSZIP

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard CAB (100 B, MSZIP)
  let s0 = chk_eq(parse_cab(put_ok(s), 100), 0, 1024, 0) in
  // 1: reject truncated (0 B)
  let s1 = chk_eq(parse_cab(put_ok(s0), 0), 1, 1024, 1) in
  // 2: reject truncated (35 B)
  let s2 = chk_eq(parse_cab(put_ok(s1), 35), 2, 1024, 1) in
  // 3: reject wrong magic "MZ\0\0"
  let s3 = chk_eq(parse_cab(wb4(put_ok(s2), 0, 77, 90, 0, 0), 100), 3, 1024, 2) in
  // 4: reject zero magic
  let s4 = chk_eq(parse_cab(wb4(put_ok(s3), 0, 0, 0, 0, 0), 100), 4, 1024, 2) in
  // 5: reject non-zero reserved1
  let s5 = chk_eq(parse_cab(wb1(put_ok(s4), 4, 1), 100), 5, 1024, 3) in
  // 6: reject non-zero reserved2
  let s6 = chk_eq(parse_cab(wb1(put_ok(s5), 15, 1), 100), 6, 1024, 3) in
  // 7: reject non-zero reserved3
  let s7 = chk_eq(parse_cab(wb1(put_ok(s6), 22, 1), 100), 7, 1024, 3) in
  // 8: reject cbCabinet != buf_len (99 vs 100)
  let s8 = chk_eq(parse_cab(put_cab(s7, 0, 99, 44, 1, 3, 1, 4, 0, 1), 100), 8, 1024, 4) in
  // 9: reject cbCabinet != buf_len (101 vs 100)
  let s9 = chk_eq(parse_cab(put_cab(s8, 0, 101, 44, 1, 3, 1, 4, 0, 1), 100), 9, 1024, 4) in
  // 10: reject cbCabinet bit 31 set
  chk_eq(parse_cab(put_cab(s9, 32768, 100, 44, 1, 3, 1, 4, 0, 1), 100), 10, 1024, 4);

fn run_h1(s:ints) -> ints =
  // 11: reject cbCabinet < 36 (32)
  let s11 = chk_eq(parse_cab(put_cab(s, 0, 32, 44, 1, 3, 1, 4, 0, 1), 36), 11, 1024, 4) in
  // 12: reject versionMajor == 2
  let s12 = chk_eq(parse_cab(put_cab(s11, 0, 100, 44, 2, 3, 1, 4, 0, 1), 100), 12, 1024, 5) in
  // 13: reject versionMinor == 4
  let s13 = chk_eq(parse_cab(put_cab(s12, 0, 100, 44, 1, 4, 1, 4, 0, 1), 100), 13, 1024, 5) in
  // 14: reject version 0.0
  let s14 = chk_eq(parse_cab(put_cab(s13, 0, 100, 44, 0, 0, 1, 4, 0, 1), 100), 14, 1024, 5) in
  // 15: reject coffFiles < 36 (35)
  let s15 = chk_eq(parse_cab(put_cab(s14, 0, 100, 35, 1, 3, 1, 4, 0, 1), 100), 15, 1024, 6) in
  // 16: accept coffFiles == 36
  let s16 = chk_eq(parse_cab(put_cab(s15, 0, 100, 36, 1, 3, 1, 4, 0, 1), 100), 16, 1024, 0) in
  // 17: reject coffFiles == cbCabinet (100 == 100)
  let s17 = chk_eq(parse_cab(put_cab(s16, 0, 100, 100, 1, 3, 1, 4, 0, 1), 100), 17, 1024, 6) in
  // 18: reject coffFiles > cbCabinet (120 > 100)
  let s18 = chk_eq(parse_cab(put_cab(s17, 0, 100, 120, 1, 3, 1, 4, 0, 1), 100), 18, 1024, 6) in
  // 19: reject cFolders == 0
  let s19 = chk_eq(parse_cab(put_cab(s18, 0, 100, 44, 1, 3, 0, 4, 0, 1), 100), 19, 1024, 7) in
  // 20: accept cFolders == 64
  chk_eq(parse_cab(put_cab(s19, 0, 100, 44, 1, 3, 64, 4, 0, 1), 100), 20, 1024, 0);

fn run_s0(s:ints) -> ints =
  // 21: reject cFolders == 65 (anti-bomb cap)
  let s21 = chk_eq(parse_cab(put_cab(s, 0, 100, 44, 1, 3, 65, 4, 0, 1), 100), 21, 1024, 7) in
  // 22: reject cFiles == 0
  let s22 = chk_eq(parse_cab(put_cab(s21, 0, 100, 44, 1, 3, 1, 0, 0, 1), 100), 22, 1024, 8) in
  // 23: accept cFiles == 1024
  let s23 = chk_eq(parse_cab(put_cab(s22, 0, 100, 44, 1, 3, 1, 1024, 0, 1), 100), 23, 1024, 0) in
  // 24: reject cFiles == 1025 (anti-bomb cap)
  let s24 = chk_eq(parse_cab(put_cab(s23, 0, 100, 44, 1, 3, 1, 1025, 0, 1), 100), 24, 1024, 8) in
  // 25: accept flags == 0x0001 (PREV_CABINET)
  let s25 = chk_eq(parse_cab(put_cab(s24, 0, 100, 44, 1, 3, 1, 4, 1, 1), 100), 25, 1024, 0) in
  // 26: accept flags == 0x0002 (NEXT_CABINET)
  let s26 = chk_eq(parse_cab(put_cab(s25, 0, 100, 44, 1, 3, 1, 4, 2, 1), 100), 26, 1024, 0) in
  // 27: accept flags == 0x0007 (PREV | NEXT | RESERVE_PRESENT)
  let s27 = chk_eq(parse_cab(put_cab(s26, 0, 100, 44, 1, 3, 1, 4, 7, 1), 100), 27, 1024, 0) in
  // 28: reject unknown flags bit 0x0008
  let s28 = chk_eq(parse_cab(put_cab(s27, 0, 100, 44, 1, 3, 1, 4, 8, 1), 100), 28, 1024, 9) in
  // 29: reject unknown flags bit 0x8000
  let s29 = chk_eq(parse_cab(put_cab(s28, 0, 100, 44, 1, 3, 1, 4, 32768, 1), 100), 29, 1024, 9) in
  // 30: reject truncated CFFOLDER (buf_len == 43 with flags == 0)
  chk_eq(parse_cab(put_cab(s29, 0, 43, 36, 1, 3, 1, 4, 0, 1), 43), 30, 1024, 10);

fn run_s1(s:ints) -> ints =
  // 31: accept exact CFFOLDER length 44 B
  let s31 = chk_eq(parse_cab(put_cab(s, 0, 44, 36, 1, 3, 1, 4, 0, 0), 44), 31, 1024, 0) in
  // 32: accept typeCompress == 0 (NONE)
  let s32 = chk_eq(parse_cab(put_cab(s31, 0, 100, 44, 1, 3, 1, 4, 0, 0), 100), 32, 1024, 0) in
  // 33: accept typeCompress == 2 (QUANTUM)
  let s33 = chk_eq(parse_cab(put_cab(s32, 0, 100, 44, 1, 3, 1, 4, 0, 2), 100), 33, 1024, 0) in
  // 34: accept typeCompress == 3 (LZX, window bits in high byte allowed)
  let s34 = chk_eq(parse_cab(put_cab(s33, 0, 100, 44, 1, 3, 1, 4, 0, 3843), 100), 34, 1024, 0) in
  // 35: reject typeCompress low nibble == 4
  let s35 = chk_eq(parse_cab(put_cab(s34, 0, 100, 44, 1, 3, 1, 4, 0, 4), 100), 35, 1024, 11) in
  // 36: reject typeCompress low nibble == 15
  let s36 = chk_eq(parse_cab(put_cab(s35, 0, 100, 44, 1, 3, 1, 4, 0, 15), 100), 36, 1024, 11) in
  // 37..41: verify parsed fields on valid LZX CAB
  let s37 = chk_eq(parse_cab(put_cab(s36, 0, 100, 44, 1, 3, 2, 12, 0, 3843), 100), 37, 1026, 100) in
  let s38 = chk_eq(s37, 38, 1027, 44) in
  let s39 = chk_eq(s38, 39, 1030, 2) in
  let s40 = chk_eq(s39, 40, 1031, 12) in
  chk_eq(s40, 41, 1035, 3);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1297302342);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
