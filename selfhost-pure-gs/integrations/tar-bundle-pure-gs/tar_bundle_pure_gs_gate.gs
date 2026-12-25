// Pure-GS Zero-Libc POSIX USTAR/PAX Tar Archiver & SHA-256 Reproducible Bundle Gate
// Subsystem: selfhost-pure-gs/integrations/tar-bundle-pure-gs/
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Zero libc, zero recursion (iterate-only), strict single-use linear s:ints passing.
// Reuses std/sha256.gs read-only (does not modify std/).
//
// Region ABI (8192 i32 words):
//   s[0..194]     : std/sha256 internal state & output digest s[96..127]
//   s[256..1791]  : std/sha256 input message bytes (up to 1536 B)
//   s[2048..2559] : 512 B USTAR header scratch buffer (HDR_BUF)
//   s[2560..2659] : 100 B decoded name buffer
//   s[2660..2759] : 100 B decoded linkname buffer
//   s[2760..2914] : 155 B decoded prefix buffer
//   s[2915..2946] : 32 B expected SHA-256 digest scratch
//   s[3000..3031] : codec/verifier metadata words
//   s[3040..3055] : self-test scratch flags & group sums
//   s[3072..7167] : 4096 B archive buffer (up to 8 x 512 B blocks)
//   s[7200..7295] : 96-word manifest digest table (3 files x 32 B)
//   s[7936..7943] : summary ABI (overall_ok, passed, total, last_fail, codec_ok, sec_ok, bundle_ok, magic)
//   s[7944..7975] : per-check PASS(1)/FAIL(0) flags (checks 1..32)

import std/sha256

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// Error codes (s[3001])
fn err_ok() -> int = 0;
fn err_bad_magic() -> int = 1;
fn err_bad_checksum() -> int = 2;
fn err_bad_octal() -> int = 3;
fn err_size_overflow() -> int = 4;
fn err_path_traversal() -> int = 5;
fn err_symlink_escape() -> int = 6;
fn err_device_node() -> int = 7;
fn err_non_repro() -> int = 8;
fn err_truncated() -> int = 9;
fn err_bad_eoa() -> int = 10;
fn err_sha256_mismatch() -> int = 11;
fn err_manifest_count() -> int = 12;
fn err_bad_typeflag() -> int = 13;
fn err_pax_invalid() -> int = 14;

// Header field offsets in a 512-byte POSIX USTAR block
fn hdr_off_name() -> int = 0;       // 100 B
fn hdr_off_mode() -> int = 100;     // 8 B
fn hdr_off_uid() -> int = 108;      // 8 B
fn hdr_off_gid() -> int = 116;      // 8 B
fn hdr_off_size() -> int = 124;     // 12 B
fn hdr_off_mtime() -> int = 136;    // 12 B
fn hdr_off_chksum() -> int = 148;   // 8 B
fn hdr_off_typeflag() -> int = 156; // 1 B
fn hdr_off_linkname() -> int = 157; // 100 B
fn hdr_off_magic() -> int = 257;    // 6 B ("ustar\0")
fn hdr_off_version() -> int = 263;  // 2 B ("00")
fn hdr_off_prefix() -> int = 345;   // 155 B

fn max_entry_size() -> int = 1536; // matches std/sha256.gs single-run limit

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, len:int) -> ints = iterate(zero_step, len, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, len:int) -> ints = iterate(copy_step, len, s, src, dst);

fn set_fail(s:ints, code:int) -> ints =
  w(w(s, 3000, 0), 3001, code);

// ---------------------------------------------------------------------------
// Octal encode/decode helpers (strict fail-closed)
// ---------------------------------------------------------------------------
fn write_octal_step(s:ints, i:int, base:int, digits:int) -> ints =
  let val = r(s, 3026) in
  let d = val % 8 in
  let next_val = val / 8 in
  let pos = base + digits - 1 - i in
  w(w(s, pos, 48 + d), 3026, next_val);

// Writes `val` as `digits` ASCII octal digits + trailing NUL at `base` (field width = digits + 1)
fn write_octal(s:ints, base:int, digits:int, val:int) -> ints =
  let s1 = w(s, 3026, val < 0 ? 0 : val) in
  let s2 = iterate(write_octal_step, digits, s1, base, digits) in
  w(s2, base + digits, 0);

// Parses octal field of width `width` starting at `base`.
// Stores result in s[3026], status in s[3027] (1=ok, 0=bad_octal, 2=overflow).
// Skips leading spaces/NULs, stops at trailing space/NUL; rejects digits outside '0'..'7'.
fn parse_octal_step(s:ints, i:int, base:int) -> ints =
  let st = r(s, 3027) in
  st == 0 || st == 2 || st == 3 ? s :
  let c = r(s, base + i) in
  st == 10 ? ( // leading phase
    (c == 0 || c == 32) ? s :
    (c >= 48 && c <= 55) ? w(w(s, 3026, c - 48), 3027, 11) :
    w(s, 3027, 0)
  ) : ( // digit/trailing phase (st == 11 or 12)
    st == 12 ? (
      (c == 0 || c == 32) ? s : w(s, 3027, 0)
    ) : (
      (c == 0 || c == 32) ? w(s, 3027, 12) :
      (c >= 48 && c <= 55) ? (
        let acc = r(s, 3026) in
        acc > 268435455 ? w(s, 3027, 2) :
        w(s, 3026, acc * 8 + (c - 48))
      ) :
      w(s, 3027, 0)
    )
  );

fn parse_octal(s:ints, base:int, width:int) -> ints =
  let s1 = w(w(s, 3026, 0), 3027, 10) in
  let s2 = iterate(parse_octal_step, width, s1, base) in
  let st = r(s2, 3027) in
  (st == 10 || st == 11 || st == 12) ? w(s2, 3027, 1) : s2;

// ---------------------------------------------------------------------------
// Header Checksum (unsigned & signed char compatibility)
// ---------------------------------------------------------------------------
fn chksum_step(s:ints, i:int, base:int) -> ints =
  let raw = r(s, base + i) in
  let b = (i >= 148 && i < 156) ? 32 : u32_and(raw, 255) in
  let sb = b >= 128 ? b - 256 : b in
  w(w(s, 3009, r(s, 3009) + b), 3010, r(s, 3010) + sb);

fn compute_checksums(s:ints, base:int) -> ints =
  iterate(chksum_step, 512, w(w(s, 3009, 0), 3010, 0), base);

fn write_checksum_field(s:ints, base:int) -> ints =
  let s1 = compute_checksums(s, base) in
  let sum = r(s1, 3009) in
  let s2 = write_octal(s1, base + hdr_off_chksum(), 6, sum) in
  w(w(s2, base + 154, 0), base + 155, 32);

// ---------------------------------------------------------------------------
// Zero-block check
// ---------------------------------------------------------------------------
fn zero_blk_step(s:ints, i:int, base:int) -> ints =
  r(s, base + i) != 0 ? w(s, 3014, 0) : s;

fn check_zero_block(s:ints, base:int) -> ints =
  iterate(zero_blk_step, 512, w(s, 3014, 1), base);

// ---------------------------------------------------------------------------
// USTAR Header Encoder (reproducible normalization option)
// ---------------------------------------------------------------------------
fn fill_chksum_spaces_step(s:ints, i:int, base:int) -> ints =
  w(s, base + 148 + i, 32);

fn ustar_write_magic(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    base + 257, 117), // 'u'
    base + 258, 115), // 's'
    base + 259, 116), // 't'
    base + 260, 97),  // 'a'
    base + 261, 114), // 'r'
    base + 262, 0),   // '\0'
    base + 263, 48),  // '0'
    base + 264, 48);  // '0'

// Encodes header at `base` using name at `2560` (name_len), linkname at `2660` (link_len),
// prefix at `2760` (prefix_len).
// When `repro == 1`, forces uid=0, gid=0, mtime=0 regardless of passed values.
fn ustar_encode_hdr(s:ints, base:int, mode:int, uid:int, gid:int, size:int, mtime:int,
                    typeflag:int, name_len:int, link_len:int, prefix_len:int, repro:int) -> ints =
  let eff_uid = repro == 1 ? 0 : uid in
  let eff_gid = repro == 1 ? 0 : gid in
  let eff_mtime = repro == 1 ? 0 : mtime in
  let s1 = zero_range(s, base, 512) in
  let s2 = copy_range(s1, 2560, base + hdr_off_name(), name_len) in
  let s3 = copy_range(s2, 2660, base + hdr_off_linkname(), link_len) in
  let s4 = copy_range(s3, 2760, base + hdr_off_prefix(), prefix_len) in
  let s5 = write_octal(s4, base + hdr_off_mode(), 6, mode) in
  let s6 = write_octal(s5, base + hdr_off_uid(), 6, eff_uid) in
  let s7 = write_octal(s6, base + hdr_off_gid(), 6, eff_gid) in
  let s8 = write_octal(s7, base + hdr_off_size(), 11, size) in
  let s9 = write_octal(s8, base + hdr_off_mtime(), 11, eff_mtime) in
  let s10 = w(s9, base + hdr_off_typeflag(), typeflag) in
  let s11 = ustar_write_magic(s10, base) in
  let s12 = iterate(fill_chksum_spaces_step, 8, s11, base) in
  write_checksum_field(s12, base);

// ---------------------------------------------------------------------------
// Path Safety & Security Guards (no `../`, no leading `/`, no interior NUL)
// ---------------------------------------------------------------------------
// Measures NUL-terminated string in `field_base..field_base+max_len-1`.
// Sets s[3029]=len, s[3027]=0 if interior non-zero byte after first NUL? No, standard tar stops at first NUL.
fn cstr_len_step(s:ints, i:int, base:int) -> ints =
  r(s, 3027) == 1 ? s :
  r(s, base + i) == 0 ? w(w(s, 3029, i), 3027, 1) : s;

fn cstr_len(s:ints, base:int, max_len:int) -> ints =
  let s1 = w(w(s, 3029, max_len), 3027, 0) in
  iterate(cstr_len_step, max_len, s1, base);

// Checks path at `base` with length `len`.
// Sets s[3027] = 1 (safe) or 0 (unsafe: leading '/', '../', '/../', trailing '/..').
// Uses s[3028] = state (0=at segment start, 1=saw '.', 2=saw '..', 3=other in segment).
fn check_path_step(s:ints, i:int, base:int) -> ints =
  r(s, 3027) == 0 ? s :
  let c = r(s, base + i) in
  let st = r(s, 3028) in
  (i == 0 && c == 47) ? w(s, 3027, 0) : // leading '/'
  c == 0 ? w(s, 3027, 0) :              // interior NUL
  c == 47 ? (                           // '/'
    st == 2 ? w(s, 3027, 0) :           // '../'
    w(s, 3028, 0)
  ) :
  c == 46 ? (                           // '.'
    st == 0 ? w(s, 3028, 1) :
    st == 1 ? w(s, 3028, 2) :
    w(s, 3028, 3)
  ) :
  w(s, 3028, 3);

fn check_path_safe(s:ints, base:int, len:int) -> ints =
  len == 0 ? w(s, 3027, 1) :
  let s1 = iterate(check_path_step, len, w(w(s, 3027, 1), 3028, 0), base) in
  (r(s1, 3027) == 1 && r(s1, 3028) == 2) ? w(s1, 3027, 0) : s1;

// ---------------------------------------------------------------------------
// USTAR Header Decoder & Validator (fail-closed)
// ---------------------------------------------------------------------------
fn check_magic_ok(s:ints, base:int) -> int =
  r(s, base + 257) == 117 &&
  r(s, base + 258) == 115 &&
  r(s, base + 259) == 116 &&
  r(s, base + 260) == 97  &&
  r(s, base + 261) == 114 &&
  r(s, base + 262) == 0   &&
  r(s, base + 263) == 48  &&
  r(s, base + 264) == 48 ? 1 : 0;

fn is_allowed_typeflag(tf:int) -> int =
  (tf == 48 || tf == 53 || tf == 50 || tf == 49 || tf == 51 || tf == 52 || tf == 54 || tf == 120) ? 1 : 0;

fn dec_check_sum(s:ints, base:int) -> ints =
  let s1 = parse_octal(s, base + hdr_off_chksum(), 8) in
  let ok = r(s1, 3027) == 1 ? 1 : 0 in
  let s2 = ok == 0 ? set_fail(s1, err_bad_checksum()) :
    compute_checksums(w(s1, 3008, r(s1, 3026)), base) in
  r(s2, 3000) == 0 ? s2 :
  (r(s2, 3008) != r(s2, 3009) && r(s2, 3008) != r(s2, 3010)) ?
    set_fail(s2, err_bad_checksum()) : s2;

fn dec_oct_field(s:ints, base:int, off:int, width:int, dst:int) -> ints =
  r(s, 3000) == 0 ? s :
  let s1 = parse_octal(s, base + off, width) in
  r(s1, 3027) != 1 ? set_fail(s1, err_bad_octal()) :
  w(s1, dst, r(s1, 3026));

fn dec_size_field(s:ints, base:int) -> ints =
  r(s, 3000) == 0 ? s :
  let s1 = parse_octal(s, base + hdr_off_size(), 12) in
  let st = r(s1, 3027) in
  st == 2 ? set_fail(s1, err_size_overflow()) :
  st != 1 ? set_fail(s1, err_bad_octal()) :
  r(s1, 3026) > max_entry_size() ? set_fail(s1, err_size_overflow()) :
  w(s1, 3005, r(s1, 3026));

fn dec_typeflag(s:ints, base:int) -> ints =
  r(s, 3000) == 0 ? s :
  let tf = r(s, base + hdr_off_typeflag()) in
  is_allowed_typeflag(tf) == 0 ? set_fail(s, err_bad_typeflag()) :
  (tf == 51 || tf == 52 || tf == 54) ? set_fail(w(s, 3007, tf), err_device_node()) :
  w(s, 3007, tf);

fn dec_path_field(s:ints, base:int, off:int, max_len:int, dst:int, len_slot:int, err_code:int) -> ints =
  r(s, 3000) == 0 ? s :
  let s1 = cstr_len(s, base + off, max_len) in
  let flen = r(s1, 3029) in
  let s2 = copy_range(w(s1, len_slot, flen), base + off, dst, flen) in
  let s3 = check_path_safe(s2, dst, flen) in
  r(s3, 3027) == 0 ? set_fail(s3, err_code) : s3;

fn dec_link_field(s:ints, base:int) -> ints =
  r(s, 3000) == 0 ? s :
  let tf = r(s, 3007) in
  (tf == 50 || tf == 49) ?
    dec_path_field(s, base, hdr_off_linkname(), 100, 2660, 3012, err_symlink_escape()) :
    let s1 = cstr_len(s, base + hdr_off_linkname(), 100) in
    let llen = r(s1, 3029) in
    copy_range(w(s1, 3012, llen), base + hdr_off_linkname(), 2660, llen);

fn dec_check_repro(s:ints) -> ints =
  r(s, 3000) == 0 ? s :
  (r(s, 3019) == 1 && (r(s, 3003) != 0 || r(s, 3004) != 0 || r(s, 3006) != 0)) ?
    set_fail(s, err_non_repro()) : s;

fn ustar_decode_body(s:ints, base:int) -> ints =
  let s1 = check_magic_ok(s, base) == 0 ? set_fail(s, err_bad_magic()) : s in
  let s2 = r(s1, 3000) == 0 ? s1 : dec_check_sum(s1, base) in
  let s3 = dec_oct_field(s2, base, hdr_off_mode(), 8, 3002) in
  let s4 = dec_oct_field(s3, base, hdr_off_uid(), 8, 3003) in
  let s5 = dec_oct_field(s4, base, hdr_off_gid(), 8, 3004) in
  let s6 = dec_size_field(s5, base) in
  let s7 = dec_oct_field(s6, base, hdr_off_mtime(), 12, 3006) in
  let s8 = dec_typeflag(s7, base) in
  let s9 = dec_path_field(s8, base, hdr_off_name(), 100, 2560, 3011, err_path_traversal()) in
  let s10 = dec_path_field(s9, base, hdr_off_prefix(), 155, 2760, 3013, err_path_traversal()) in
  let s11 = dec_link_field(s10, base) in
  dec_check_repro(s11);

fn ustar_decode_hdr(s:ints, base:int) -> ints =
  let s0 = w(w(w(s, 3000, 1), 3001, 0), 3014, 0) in
  let s1 = check_zero_block(s0, base) in
  r(s1, 3014) == 1 ? s1 : ustar_decode_body(s1, base);

// ---------------------------------------------------------------------------
// Minimal PAX Extended Header Parser ("<len> size=<decimal>\n")
// ---------------------------------------------------------------------------
fn pax_parse_dec_step(s:ints, i:int, base:int) -> ints =
  r(s, 3027) == 0 ? s :
  let c = r(s, base + i) in
  (c >= 48 && c <= 57) ? w(s, 3026, r(s, 3026) * 10 + (c - 48)) :
  w(s, 3027, 0);

// Parses single PAX record at `base` of total length `len`.
// Accepts `<len> size=<val>\n` and stores parsed size in s[3017].
fn pax_parse_record(s:ints, base:int, len:int) -> ints =
  (len < 10 || r(s, base + len - 1) != 10) ? set_fail(s, err_pax_invalid()) :
  // Find first space (must be at index 1..3 for small test records)
  let sp = r(s, base + 1) == 32 ? 1 : r(s, base + 2) == 32 ? 2 : r(s, base + 3) == 32 ? 3 : 0 in
  sp == 0 ? set_fail(s, err_pax_invalid()) :
  let s1 = iterate(pax_parse_dec_step, sp, w(w(s, 3026, 0), 3027, 1), base) in
  (r(s1, 3027) != 1 || r(s1, 3026) != len) ? set_fail(s1, err_pax_invalid()) :
  let k = base + sp + 1 in
  // Check "size="
  (k + 5 >= base + len - 1 ||
   r(s1, k) != 115 || r(s1, k + 1) != 105 || r(s1, k + 2) != 122 ||
   r(s1, k + 3) != 101 || r(s1, k + 4) != 61) ? set_fail(s1, err_pax_invalid()) :
  let v_off = k + 5 in
  let v_len = (base + len - 1) - v_off in
  v_len <= 0 ? set_fail(s1, err_pax_invalid()) :
  let s2 = iterate(pax_parse_dec_step, v_len, w(w(s1, 3026, 0), 3027, 1), v_off) in
  r(s2, 3027) != 1 ? set_fail(s2, err_pax_invalid()) :
  w(s2, 3017, r(s2, 3026));

// ---------------------------------------------------------------------------
// SHA-256 Digest Comparison Helper
// ---------------------------------------------------------------------------
fn cmp_sha_step(s:ints, i:int, exp_off:int) -> ints =
  r(s, 96 + i) != r(s, exp_off + i) ? w(s, 3027, 0) : s;

fn verify_payload_sha256(s:ints, payload_off:int, payload_len:int, exp_off:int) -> ints =
  let s1 = copy_range(s, payload_off, 256, payload_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, payload_len) in
  r(s2, 192) != 1 ? w(s2, 3027, 0) :
  iterate(cmp_sha_step, 32, w(s2, 3027, 1), exp_off);

// ---------------------------------------------------------------------------
// Reproducible Archive Bundle Verifier (up to 4 iterations over ARCH_BUF)
// ---------------------------------------------------------------------------
fn round_up_512(n:int) -> int =
  n <= 0 ? 0 : ((n + 511) / 512) * 512;

fn verify_bundle_step(s:ints, iter_idx:int) -> ints =
  (r(s, 3022) != 0 || r(s, 3021) == 1) ? s :
  let pos = r(s, 3020) in
  let alen = r(s, 3015) in
  // Must have at least 512 B for header
  pos + 512 > alen ? w(s, 3022, err_truncated()) :
  let s1 = ustar_decode_hdr(s, 3072 + pos) in
  r(s1, 3000) == 0 ? w(s1, 3022, r(s1, 3001)) :
  r(s1, 3014) == 1 ? (
    // First zero block seen; require second zero block immediately after
    pos + 1024 > alen ? w(s1, 3022, err_bad_eoa()) :
    let s2 = check_zero_block(s1, 3072 + pos + 512) in
    r(s2, 3014) != 1 ? w(s2, 3022, err_bad_eoa()) :
    w(w(s2, 3021, 1), 3020, pos + 1024)
  ) : (
    let sz = r(s1, 3005) in
    let tf = r(s1, 3007) in
    let padded = round_up_512(sz) in
    pos + 512 + padded > alen ? w(s1, 3022, err_truncated()) :
    let s2 = tf == 48 ? ( // regular file: verify SHA-256 against manifest table
      let fidx = r(s1, 3016) in
      let exp_off = 7200 + fidx * 32 in
      let sv = verify_payload_sha256(s1, 3072 + pos + 512, sz, exp_off) in
      r(sv, 3027) != 1 ? w(sv, 3022, err_sha256_mismatch()) :
      w(sv, 3016, fidx + 1)
    ) : s1 in
    w(s2, 3020, pos + 512 + padded)
  );

fn verify_bundle(s:ints, archive_len:int, expected_files:int) -> ints =
  let s1 = w(w(w(w(w(s, 3015, archive_len), 3016, 0), 3020, 0), 3021, 0), 3022, 0) in
  let s2 = w(w(s1, 3019, 1), 3025, expected_files) in
  let s3 = iterate(verify_bundle_step, 4, s2) in
  r(s3, 3022) != 0 ? set_fail(s3, r(s3, 3022)) :
  r(s3, 3021) != 1 ? set_fail(s3, err_bad_eoa()) :
  r(s3, 3016) != r(s3, 3025) ? set_fail(s3, err_manifest_count()) :
  w(w(s3, 3000, 1), 3001, 0);

// ---------------------------------------------------------------------------
// Test Helpers & Fixture Builders
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints =
  let flag = ok == 1 ? 1 : 0 in
  let tot = r(s, 7938) + 1 in
  let p = r(s, 7937) + flag in
  let lf = flag == 1 ? r(s, 7939) : idx in
  w(w(w(w(s, 7943 + idx, flag), 7938, tot), 7937, p), 7939, lf);

fn set_name_a(s:ints) -> ints = // "a.txt" (len=5)
  w(w(w(w(w(s, 2560, 97), 2561, 46), 2562, 116), 2563, 120), 2564, 116);

fn set_name_dir(s:ints) -> ints = // "dir/" (len=4)
  w(w(w(w(s, 2560, 100), 2561, 105), 2562, 114), 2563, 47);

fn set_name_gate(s:ints) -> ints = // "gate.elf" (len=8)
  w(w(w(w(w(w(w(w(s, 2560, 103), 2561, 97), 2562, 116), 2563, 101), 2564, 46), 2565, 101), 2566, 108), 2567, 102);

fn set_prefix_opt(s:ints) -> ints = // "opt/gs/bin" (len=10)
  w(w(w(w(w(w(w(w(w(w(s, 2760, 111), 2761, 112), 2762, 116), 2763, 47), 2764, 103),
    2765, 115), 2766, 47), 2767, 98), 2768, 105), 2769, 110);

fn set_name_b(s:ints) -> ints = // "b.txt" (len=5)
  w(w(w(w(w(s, 2560, 98), 2561, 46), 2562, 116), 2563, 120), 2564, 116);

// FIPS 180-4 SHA-256("abc") = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
fn write_sha_abc(s:ints, off:int) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s,
    off+0, 186), off+1, 120), off+2, 22), off+3, 191),
    off+4, 143), off+5, 1), off+6, 207), off+7, 234) in
  let s2 = w(w(w(w(w(w(w(w(s1,
    off+8, 65), off+9, 65), off+10, 64), off+11, 222),
    off+12, 93), off+13, 174), off+14, 34), off+15, 35) in
  let s3 = w(w(w(w(w(w(w(w(s2,
    off+16, 176), off+17, 3), off+18, 97), off+19, 163),
    off+20, 150), off+21, 23), off+22, 122), off+23, 156) in
  w(w(w(w(w(w(w(w(s3,
    off+24, 180), off+25, 16), off+26, 255), off+27, 97),
    off+28, 242), off+29, 0), off+30, 21), off+31, 173);

// FIPS 180-4 SHA-256("hello\n") = 5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03
fn write_sha_hello(s:ints, off:int) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s,
    off+0, 88), off+1, 145), off+2, 181), off+3, 181),
    off+4, 34), off+5, 213), off+6, 223), off+7, 8) in
  let s2 = w(w(w(w(w(w(w(w(s1,
    off+8, 109), off+9, 15), off+10, 240), off+11, 177),
    off+12, 16), off+13, 251), off+14, 217), off+15, 210) in
  let s3 = w(w(w(w(w(w(w(w(s2,
    off+16, 27), off+17, 180), off+18, 252), off+19, 113),
    off+20, 99), off+21, 175), off+22, 52), off+23, 208) in
  w(w(w(w(w(w(w(w(s3,
    off+24, 130), off+25, 134), off+26, 162), off+27, 232),
    off+28, 70), off+29, 246), off+30, 190), off+31, 3);

// Builds 2-file reproducible bundle at ARCH_BUF (s[3072..6143], total 3072 B):
//   block 0: header "a.txt", size=3, mode=0644, uid=0, gid=0, mtime=0
//   block 1: "abc" + zeros
//   block 2: header "b.txt", size=6, mode=0644, uid=0, gid=0, mtime=0
//   block 3: "hello\n" + zeros
//   block 4..5: 2 x 512 zero EOA blocks
fn build_2file_bundle(s:ints) -> ints =
  let s1 = zero_range(s, 3072, 3072) in
  let s2 = set_name_a(s1) in
  let s3 = ustar_encode_hdr(s2, 3072, 420, 0, 0, 3, 0, 48, 5, 0, 0, 1) in
  let s4 = w(w(w(s3, 3584, 97), 3585, 98), 3586, 99) in // "abc"
  let s5 = set_name_b(s4) in
  let s6 = ustar_encode_hdr(s5, 4096, 420, 0, 0, 6, 0, 48, 5, 0, 0, 1) in
  let s7 = w(w(w(w(w(w(s6, 4608, 104), 4609, 101), 4610, 108), 4611, 108), 4612, 111), 4613, 10) in // "hello\n"
  let s8 = write_sha_abc(s7, 7200) in
  write_sha_hello(s8, 7232);

// ---------------------------------------------------------------------------
// Group A: USTAR 512 B Header Codec & Checksum (Checks 1..10)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 12, 0, 48, 5, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  let ok = (r(s2, 3000) == 1 && r(s2, 3002) == 420 && r(s2, 3005) == 12 && r(s2, 3007) == 48 && r(s2, 3011) == 5) ? 1 : 0 in
  rec(s2, 1, ok);

fn chk_02(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_dir(w(s, 3019, 1)), 2048, 493, 0, 0, 0, 0, 53, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  let ok = (r(s2, 3000) == 1 && r(s2, 3002) == 493 && r(s2, 3005) == 0 && r(s2, 3007) == 53 && r(s2, 3011) == 4) ? 1 : 0 in
  rec(s2, 2, ok);

fn chk_03(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_prefix_opt(set_name_gate(w(s, 3019, 1))), 2048, 493, 0, 0, 64, 0, 48, 8, 0, 10, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  let ok = (r(s2, 3000) == 1 && r(s2, 3011) == 8 && r(s2, 3013) == 10 && r(s2, 2760) == 111) ? 1 : 0 in
  rec(s2, 3, ok);

fn chk_04(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 1000, 1000, 5, 1700000000, 48, 5, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  let ok = (r(s2, 3000) == 1 && r(s2, 3003) == 0 && r(s2, 3004) == 0 && r(s2, 3006) == 0) ? 1 : 0 in
  rec(s2, 4, ok);

fn chk_05(s:ints) -> ints =
  let s1 = w(set_name_a(w(s, 3019, 1)), 2560, 224) in // high-bit byte 0xE0
  let s2 = ustar_encode_hdr(s1, 2048, 420, 0, 0, 1, 0, 48, 5, 0, 0, 1) in
  let s3 = ustar_decode_hdr(s2, 2048) in
  let ok = (r(s3, 3000) == 1 && r(s3, 3009) != r(s3, 3010)) ? 1 : 0 in
  rec(s3, 5, ok);

fn chk_06(s:ints) -> ints =
  let s1 = w(set_name_a(w(s, 3019, 1)), 2560, 224) in
  let s2 = ustar_encode_hdr(s1, 2048, 420, 0, 0, 1, 0, 48, 5, 0, 0, 1) in
  let s3 = compute_checksums(s2, 2048) in
  let ssum = r(s3, 3010) in
  let s4 = w(w(write_octal(s3, 2048 + hdr_off_chksum(), 6, ssum), 2048 + 154, 0), 2048 + 155, 32) in
  let s5 = ustar_decode_hdr(s4, 2048) in
  rec(s5, 6, r(s5, 3000) == 1 ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 1, 0, 48, 5, 0, 0, 1) in
  let s2 = w(s1, 2048 + 153, r(s1, 2048 + 153) == 48 ? 49 : 48) in
  let s3 = ustar_decode_hdr(s2, 2048) in
  rec(s3, 7, (r(s3, 3000) == 0 && r(s3, 3001) == err_bad_checksum()) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 1, 0, 48, 5, 0, 0, 1) in
  let s2 = write_checksum_field(w(s1, 2048 + 262, 32), 2048) in // "ustar " instead of "ustar\0"
  let s3 = ustar_decode_hdr(s2, 2048) in
  rec(s3, 8, (r(s3, 3000) == 0 && r(s3, 3001) == err_bad_magic()) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 1, 0, 48, 5, 0, 0, 1) in
  let s2 = write_checksum_field(w(s1, 2048 + 264, 49), 2048) in // version "01"
  let s3 = ustar_decode_hdr(s2, 2048) in
  rec(s3, 9, (r(s3, 3000) == 0 && r(s3, 3001) == err_bad_magic()) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 1, 0, 48, 5, 0, 0, 1) in
  let s2 = write_checksum_field(w(s1, 2048 + hdr_off_size() + 10, 56), 2048) in // '8' invalid octal
  let s3 = ustar_decode_hdr(s2, 2048) in
  rec(s3, 10, (r(s3, 3000) == 0 && r(s3, 3001) == err_bad_octal()) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group B: Security Guards (Checks 11..22)
// ---------------------------------------------------------------------------
fn set_str_dotdot_a(s:ints, off:int) -> ints = // "../a" (len=4)
  w(w(w(w(s, off, 46), off+1, 46), off+2, 47), off+3, 97);

fn set_str_embed_dotdot(s:ints, off:int) -> ints = // "a/../b" (len=6)
  w(w(w(w(w(w(s, off, 97), off+1, 47), off+2, 46), off+3, 46), off+4, 47), off+5, 98);

fn set_str_trail_dotdot(s:ints, off:int) -> ints = // "a/.." (len=4)
  w(w(w(w(s, off, 97), off+1, 47), off+2, 46), off+3, 46);

fn set_str_abs_a(s:ints, off:int) -> ints = // "/etc" (len=4)
  w(w(w(w(s, off, 47), off+1, 101), off+2, 116), off+3, 99);

fn chk_11(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_dotdot_a(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 11, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_embed_dotdot(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 6, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 12, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_trail_dotdot(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 13, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_abs_a(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 14, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_dotdot_a(set_name_a(w(s, 3019, 1)), 2760), 2048, 420, 0, 0, 0, 0, 48, 5, 0, 4, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 15, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_dotdot_a(set_name_a(w(s, 3019, 1)), 2660), 2048, 493, 0, 0, 0, 0, 50, 5, 4, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 16, (r(s2, 3000) == 0 && r(s2, 3001) == err_symlink_escape()) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_abs_a(set_name_a(w(s, 3019, 1)), 2660), 2048, 493, 0, 0, 0, 0, 50, 5, 4, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 17, (r(s2, 3000) == 0 && r(s2, 3001) == err_symlink_escape()) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_dotdot_a(set_name_a(w(s, 3019, 1)), 2660), 2048, 420, 0, 0, 0, 0, 49, 5, 4, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 18, (r(s2, 3000) == 0 && r(s2, 3001) == err_symlink_escape()) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 0, 51, 5, 0, 0, 1) in // '3' char dev
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 19, (r(s2, 3000) == 0 && r(s2, 3001) == err_device_node()) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 0, 52, 5, 0, 0, 1) in // '4' block dev
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 20, (r(s2, 3000) == 0 && r(s2, 3001) == err_device_node()) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 0, 54, 5, 0, 0, 1) in // '6' FIFO
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 21, (r(s2, 3000) == 0 && r(s2, 3001) == err_device_node()) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 2048, 0, 48, 5, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 22, (r(s2, 3000) == 0 && r(s2, 3001) == err_size_overflow()) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group C: PAX, Reproducibility, EOA, Truncation & SHA-256 Bundle (Checks 23..32)
// ---------------------------------------------------------------------------
fn chk_23(s:ints) -> ints =
  let s1 = check_zero_block(zero_range(s, 2048, 512), 2048) in
  let z1 = r(s1, 3014) in
  let s2 = check_zero_block(w(s1, 2048 + 511, 1), 2048) in
  let z2 = r(s2, 3014) in
  rec(s2, 23, (z1 == 1 && z2 == 0) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let s1 = set_name_b(set_name_a(w(s, 3019, 1))) in
  let s2 = copy_range(s1, 2560, 2660, 5) in // linkname = "b.txt" (safe relative)
  let s3 = ustar_encode_hdr(set_name_a(s2), 2048, 493, 0, 0, 0, 0, 50, 5, 5, 0, 1) in
  let s4 = ustar_decode_hdr(s3, 2048) in
  rec(s4, 24, (r(s4, 3000) == 1 && r(s4, 3007) == 50) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 1, 48, 5, 0, 0, 0) in // mtime=1, repro=0
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 25, (r(s2, 3000) == 0 && r(s2, 3001) == err_non_repro()) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 1000, 0, 0, 0, 48, 5, 0, 0, 0) in // uid=1000, repro=0
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 26, (r(s2, 3000) == 0 && r(s2, 3001) == err_non_repro()) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // PAX record: "11 size=12\n" (11 bytes)
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(s, 3017, 0),
    2048+0, 49), 2048+1, 49), 2048+2, 32), 2048+3, 115), 2048+4, 105),
    2048+5, 122), 2048+6, 101), 2048+7, 61), 2048+8, 49), 2048+9, 50), 2048+10, 10) in
  let s2 = pax_parse_record(w(s1, 3000, 1), 2048, 11) in
  rec(s2, 27, (r(s2, 3000) == 1 && r(s2, 3017) == 12) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Malformed PAX record: wrong declared length "99 size=12\n"
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(s, 3000, 1),
    2048+0, 57), 2048+1, 57), 2048+2, 32), 2048+3, 115), 2048+4, 105),
    2048+5, 122), 2048+6, 101), 2048+7, 61), 2048+8, 49), 2048+9, 50), 2048+10, 10) in
  let s2 = pax_parse_record(s1, 2048, 11) in
  rec(s2, 28, (r(s2, 3000) == 0 && r(s2, 3001) == err_pax_invalid()) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let s1 = build_2file_bundle(s) in
  let s2 = verify_bundle(s1, 3072, 2) in
  rec(s2, 29, (r(s2, 3000) == 1 && r(s2, 3016) == 2 && r(s2, 3021) == 1) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let s1 = build_2file_bundle(s) in
  let s2 = w(s1, 3584, r(s1, 3584) + 1) in // 1-byte tamper in "abc" -> "bbc"
  let s3 = verify_bundle(s2, 3072, 2) in
  rec(s3, 30, (r(s3, 3000) == 0 && r(s3, 3001) == err_sha256_mismatch()) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let s1 = build_2file_bundle(s) in
  let s2 = verify_bundle(s1, 2000, 2) in // truncated archive
  rec(s2, 31, (r(s2, 3000) == 0 && r(s2, 3001) == err_truncated()) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let s1 = build_2file_bundle(s) in
  let s2 = w(s1, 3072 + 2560 + 100, 1) in // non-zero byte inside 2nd EOA zero block
  let s3 = verify_bundle(s2, 3072, 2) in
  rec(s3, 32, (r(s3, 3000) == 0 && r(s3, 3001) == err_bad_eoa()) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_group_a(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_group_b(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))))))));

fn run_group_c(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 10, w(s, 3041, 0), 7944, 3041) in
  let s2 = iterate(sum_range_step, 12, w(s1, 3042, 0), 7954, 3042) in
  let s3 = iterate(sum_range_step, 10, w(s2, 3043, 0), 7966, 3043) in
  let a_ok = r(s3, 3041) == 10 ? 1 : 0 in
  let b_ok = r(s3, 3042) == 12 ? 1 : 0 in
  let c_ok = r(s3, 3043) == 10 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 32 && total == 32 && a_ok == 1 && b_ok == 1 && c_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, a_ok), 7941, b_ok), 7942, c_ok), 7943, 1413567042);

fn main(s:ints) -> ints =
  finish(run_group_c(run_group_b(run_group_a(zero_range(s, 7936, 48)))));
