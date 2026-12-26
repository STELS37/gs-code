// Apple XAR (eXtensible ARchive) Header & TOC Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..127]     : input XAR header + start of compressed TOC
//   s[1024..1034] : parser state & outputs
//     1024=err, 1025=header_size, 1026=version, 1027=toc_comp, 1028=toc_uncomp,
//     1029=cksum_alg, 1030=zlib_cmf, 1031=zlib_flg, 1032=strict_mode,
//     1033=in_len, 1034=buf_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x58415231)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16_be(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);

// Cap BE64 at 16777217 (> 16 MiB = 16777216) to avoid signed bit-31 shifts
fn ru64_be_cap(s:ints, o:int) -> int =
  (u8(s, o) != 0 || u8(s, o + 1) != 0 || u8(s, o + 2) != 0 ||
   u8(s, o + 3) != 0 || u8(s, o + 4) > 1) ? 16777217
  : (u8(s, o + 4) == 1 ? ((u8(s, o + 5) | u8(s, o + 6) | u8(s, o + 7)) != 0 ? 16777217 : 16777216)
    : (u8(s, o + 5) * 65536 + u8(s, o + 6) * 256 + u8(s, o + 7)));

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = w(w(s, i, a & 255), i + 1, b & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);

fn wu16_be(s:ints, i:int, v:int) -> ints = wb2(s, i, (v >> 8) & 255, v & 255);
fn wu32_be(s:ints, i:int, v:int) -> ints =
  wb4(s, i, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// XAR Header & TOC Security Parser
// Error codes:
//   0  = OK
//   1  = truncated header (<28 B, or <32 B when header_size==32)
//   2  = bad magic (expected "xar!" = 0x78 0x61 0x72 0x21)
//   3  = invalid header_size (expected 28 or 32)
//   4  = invalid version (expected 1)
//   5  = non-zero padding in bytes 28..31 when header_size==32
//   6  = invalid toc_length_compressed (== 0 or > 16 MiB)
//   7  = header_size + toc_length_compressed > buf_len
//   8  = toc_length_uncompressed < toc_length_compressed (or > 16 MiB high bytes)
//   9  = toc_length_uncompressed > 16 MiB anti-bomb cap
//   10 = compression ratio > 100x anti-bomb cap
//   11 = invalid cksum_alg (outside 0..4, or 2 MD5 in strict_mode==1)
//   12 = invalid zlib header at start of compressed TOC (expected 0x78 & %31==0)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_zlib(s:ints, hsz:int, comp:int) -> ints =
  comp < 2 ? __l_fail(s, 12) :
  let cmf = u8(s, hsz) in
  let flg = u8(s, hsz + 1) in
  let s1 = w(w(s, 1030, cmf), 1031, flg) in
  (cmf != 120 || ((cmf * 256 + flg) % 31) != 0) ? __l_fail(s1, 12) :
  w(s1, 1024, 0);

fn __l_check_cksum(s:ints, hsz:int, comp:int, strict_mode:int) -> ints =
  let high_nz = (u8(s, 24) != 0 || u8(s, 25) != 0 || u8(s, 26) != 0) ? 1 : 0 in
  let alg = u8(s, 27) in
  let s1 = w(s, 1029, alg) in
  (high_nz != 0 || alg > 4) ? __l_fail(s1, 11) :
  (strict_mode == 1 && alg == 2) ? __l_fail(s1, 11) :
  __l_check_zlib(s1, hsz, comp);

fn __l_check_toc(s:ints, hsz:int, buf_len:int, strict_mode:int) -> ints =
  let comp = ru64_be_cap(s, 8) in
  let uncomp = ru64_be_cap(s, 16) in
  let s1 = w(w(s, 1027, comp), 1028, uncomp) in
  (comp == 0 || comp > 16777216) ? __l_fail(s1, 6) :
  (comp > buf_len - hsz) ? __l_fail(s1, 7) :
  (uncomp == 16777217) ? __l_fail(s1, 9) :
  (uncomp < comp) ? __l_fail(s1, 8) :
  (uncomp > 16777216) ? __l_fail(s1, 9) :
  (comp <= 167772 && uncomp > comp * 100) ? __l_fail(s1, 10) :
  __l_check_cksum(s1, hsz, comp, strict_mode);

fn __l_check_hdr(s:ints, in_len:int, buf_len:int, strict_mode:int) -> ints =
  (u8(s, 0) != 120 || u8(s, 1) != 97 || u8(s, 2) != 114 || u8(s, 3) != 33)
    ? __l_fail(s, 2) :
  let hsz = ru16_be(s, 4) in
  let ver = ru16_be(s, 6) in
  let s1 = w(w(s, 1025, hsz), 1026, ver) in
  (hsz != 28 && hsz != 32) ? __l_fail(s1, 3) :
  ver != 1 ? __l_fail(s1, 4) :
  (hsz == 32 && in_len < 32) ? __l_fail(s1, 1) :
  (hsz == 32 && (u8(s1, 28) != 0 || u8(s1, 29) != 0 || u8(s1, 30) != 0 || u8(s1, 31) != 0))
    ? __l_fail(s1, 5) :
  __l_check_toc(s1, hsz, buf_len, strict_mode);

fn parse_xar(s:ints, in_len:int, buf_len:int, strict_mode:int) -> ints =
  let s0 = w(w(w(zero_range(s, 1024, 11), 1032, strict_mode), 1033, in_len), 1034, buf_len) in
  in_len < 28 ? __l_fail(s0, 1) : __l_check_hdr(s0, in_len, buf_len, strict_mode);

// ---------------------------------------------------------------------------
// Synthetic XAR builder (strictly linear)
// ---------------------------------------------------------------------------
fn put_xar(s:ints, hsz:int, ver:int, comp:int, uncomp:int, alg:int, cmf:int, flg:int) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wb4(s0, 0, 120, 97, 114, 33) in         // "xar!"
  let s2 = wu16_be(wu16_be(s1, 4, hsz), 6, ver) in
  let s3 = wu32_be(wu32_be(s2, 12, comp), 20, uncomp) in
  wb2(wu32_be(s3, 24, alg), hsz, cmf, flg);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Test suite: 42 checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid 28-byte header, SHA-1 (alg=1), zlib 0x78 0x9C
  let s0 = chk_eq(parse_xar(put_xar(s, 28, 1, 16, 128, 1, 120, 156), 44, 44, 1), 0, 1024, 0) in
  // 1: valid 32-byte header with zero pad, SHA-512 (alg=4), zlib 0x78 0xDA
  let s1 = chk_eq(parse_xar(put_xar(s0, 32, 1, 16, 128, 4, 120, 218), 48, 48, 1), 1, 1024, 0) in
  // 2: valid alg=0 (none), zlib 0x78 0x01
  let s2 = chk_eq(parse_xar(put_xar(s1, 28, 1, 10, 10, 0, 120, 1), 38, 38, 1), 2, 1024, 0) in
  // 3: valid alg=3 (SHA-256)
  let s3 = chk_eq(parse_xar(put_xar(s2, 28, 1, 16, 1600, 3, 120, 156), 44, 44, 1), 3, 1024, 0) in
  // 4: valid alg=2 (MD5) in non-strict mode (strict=0)
  let s4 = chk_eq(parse_xar(put_xar(s3, 28, 1, 16, 64, 2, 120, 156), 44, 44, 0), 4, 1024, 0) in
  // 5: reject alg=2 (MD5) in strict mode (strict=1)
  let s5 = chk_eq(parse_xar(put_xar(s4, 28, 1, 16, 64, 2, 120, 156), 44, 44, 1), 5, 1024, 11) in
  // 6: valid exact 100x ratio boundary (16 -> 1600)
  let s6 = chk_eq(parse_xar(put_xar(s5, 28, 1, 16, 1600, 3, 120, 156), 44, 44, 1), 6, 1024, 0) in
  // 7: valid exact 16 MiB uncompressed boundary (comp=200000 -> uncomp=16777216)
  let s7 = chk_eq(parse_xar(put_xar(s6, 28, 1, 200000, 16777216, 3, 120, 156), 44, 200028, 1), 7, 1024, 0) in
  // 8: reject truncated header len=27
  let s8 = chk_eq(parse_xar(put_xar(s7, 28, 1, 16, 128, 1, 120, 156), 27, 44, 1), 8, 1024, 1) in
  // 9: reject truncated header len=0
  let s9 = chk_eq(parse_xar(put_xar(s8, 28, 1, 16, 128, 1, 120, 156), 0, 44, 1), 9, 1024, 1) in
  // 10: reject bad magic byte 0
  chk_eq(parse_xar(wb1(put_xar(s9, 28, 1, 16, 128, 1, 120, 156), 0, 121), 44, 44, 1), 10, 1024, 2);

fn run_h1(s:ints) -> ints =
  // 11: reject bad magic byte 3
  let s11 = chk_eq(parse_xar(wb1(put_xar(s, 28, 1, 16, 128, 1, 120, 156), 3, 63), 44, 44, 1), 11, 1024, 2) in
  // 12: reject invalid header_size == 24
  let s12 = chk_eq(parse_xar(put_xar(s11, 24, 1, 16, 128, 1, 120, 156), 44, 44, 1), 12, 1024, 3) in
  // 13: reject invalid header_size == 30
  let s13 = chk_eq(parse_xar(put_xar(s12, 30, 1, 16, 128, 1, 120, 156), 44, 44, 1), 13, 1024, 3) in
  // 14: reject invalid header_size == 64
  let s14 = chk_eq(parse_xar(put_xar(s13, 64, 1, 16, 128, 1, 120, 156), 44, 44, 1), 14, 1024, 3) in
  // 15: reject invalid version == 0
  let s15 = chk_eq(parse_xar(put_xar(s14, 28, 0, 16, 128, 1, 120, 156), 44, 44, 1), 15, 1024, 4) in
  // 16: reject invalid version == 2
  let s16 = chk_eq(parse_xar(put_xar(s15, 28, 2, 16, 128, 1, 120, 156), 44, 44, 1), 16, 1024, 4) in
  // 17: reject truncated 32-byte header (in_len == 31)
  let s17 = chk_eq(parse_xar(put_xar(s16, 32, 1, 16, 128, 4, 120, 156), 31, 48, 1), 17, 1024, 1) in
  // 18: reject non-zero padding byte 28 in 32-byte header
  let s18 = chk_eq(parse_xar(wb1(put_xar(s17, 32, 1, 16, 128, 4, 120, 156), 28, 1), 48, 48, 1), 18, 1024, 5) in
  // 19: reject non-zero padding byte 31 in 32-byte header
  let s19 = chk_eq(parse_xar(wb1(put_xar(s18, 32, 1, 16, 128, 4, 120, 156), 31, 255), 48, 48, 1), 19, 1024, 5) in
  // 20: reject toc_length_compressed == 0
  let s20 = chk_eq(parse_xar(put_xar(s19, 28, 1, 0, 128, 1, 120, 156), 44, 44, 1), 20, 1024, 6) in
  // 21: reject toc_length_compressed > 16 MiB
  chk_eq(parse_xar(put_xar(s20, 28, 1, 16777217, 16777217, 1, 120, 156), 44, 20000000, 1), 21, 1024, 6);

fn run_s0(s:ints) -> ints =
  // 22: reject toc_length_compressed high u64 byte set
  let s22 = chk_eq(parse_xar(wb1(put_xar(s, 28, 1, 16, 128, 1, 120, 156), 8, 1), 44, 44, 1), 22, 1024, 6) in
  // 23: reject header_size + toc_length_compressed > buf_len (43 < 44)
  let s23 = chk_eq(parse_xar(put_xar(s22, 28, 1, 16, 128, 1, 120, 156), 44, 43, 1), 23, 1024, 7) in
  // 24: reject uncomp < comp (15 < 16)
  let s24 = chk_eq(parse_xar(put_xar(s23, 28, 1, 16, 15, 1, 120, 156), 44, 44, 1), 24, 1024, 8) in
  // 25: reject uncomp == 0
  let s25 = chk_eq(parse_xar(put_xar(s24, 28, 1, 16, 0, 1, 120, 156), 44, 44, 1), 25, 1024, 8) in
  // 26: reject uncomp > 16 MiB (16777217)
  let s26 = chk_eq(parse_xar(put_xar(s25, 28, 1, 200000, 16777217, 1, 120, 156), 44, 200028, 1), 26, 1024, 9) in
  // 27: reject uncomp high u64 byte set
  let s27 = chk_eq(parse_xar(wb1(put_xar(s26, 28, 1, 16, 128, 1, 120, 156), 16, 128), 44, 44, 1), 27, 1024, 9) in
  // 28: reject anti-bomb ratio 101x (16 -> 1601)
  let s28 = chk_eq(parse_xar(put_xar(s27, 28, 1, 16, 1601, 1, 120, 156), 44, 44, 1), 28, 1024, 10) in
  // 29: reject anti-bomb ratio (1000 -> 100001)
  let s29 = chk_eq(parse_xar(put_xar(s28, 28, 1, 1000, 100001, 1, 120, 156), 44, 1028, 1), 29, 1024, 10) in
  // 30: reject cksum_alg == 5
  let s30 = chk_eq(parse_xar(put_xar(s29, 28, 1, 16, 128, 5, 120, 156), 44, 44, 1), 30, 1024, 11) in
  // 31: reject cksum_alg high byte set (0x00010001)
  chk_eq(parse_xar(wb1(put_xar(s30, 28, 1, 16, 128, 1, 120, 156), 25, 1), 44, 44, 1), 31, 1024, 11);

fn run_s1(s:ints) -> ints =
  // 32: reject zlib CMF != 0x78 (0x68 0x9C)
  let s32 = chk_eq(parse_xar(put_xar(s, 28, 1, 16, 128, 1, 104, 156), 44, 44, 1), 32, 1024, 12) in
  // 33: reject zlib FCHECK fail (0x78 0x9D)
  let s33 = chk_eq(parse_xar(put_xar(s32, 28, 1, 16, 128, 1, 120, 157), 44, 44, 1), 33, 1024, 12) in
  // 34: reject toc_comp == 1 (too short for 2-byte zlib header)
  let s34 = chk_eq(parse_xar(put_xar(s33, 28, 1, 1, 1, 1, 120, 156), 44, 44, 1), 34, 1024, 12) in
  // 35: accept zlib 0x78 0x5E (fast compression)
  let s35 = chk_eq(parse_xar(put_xar(s34, 28, 1, 16, 128, 3, 120, 94), 44, 44, 1), 35, 1024, 0) in
  // 36..41: verify parsed fields on valid 32-byte SHA-512 XAR
  let s36 = chk_eq(parse_xar(put_xar(s35, 32, 1, 32, 256, 4, 120, 156), 64, 64, 1), 36, 1025, 32) in
  let s37 = chk_eq(s36, 37, 1026, 1) in
  let s38 = chk_eq(s37, 38, 1027, 32) in
  let s39 = chk_eq(s38, 39, 1028, 256) in
  let s40 = chk_eq(s39, 40, 1029, 4) in
  chk_eq(s40, 41, 1030, 120);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1480675889);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
