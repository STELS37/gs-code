// Unified Pure-GS Zero-Libc TAR.GZ Bundle Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/tar-gz-bundle-pure-gs/
// Composes:
//   - tar-bundle-pure-gs (5876ac1a): USTAR/PAX + path/symlink/device guard + SHA-256 manifest
//   - archive-codec-pure-gs (5c05bdfa): IEEE CRC-32 + RFC 1951 DEFLATE + RFC 1952 GZIP + bomb guard
//   - std/sha256.gs (read-only)
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0,0,0,0,0,0 --region-result
// Zero libc, zero recursion (iterate-only), strict single-use linear s:ints passing.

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

// Archive Codec Core (relocated regs 7300..7338)
fn arc_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(arc_copy_step, n, s, src, dst);

fn cmp_bytes_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  (r(s, a_off + i) & 255) == (r(s, b_off + i) & 255) ? s : w(s, acc_slot, 0);
fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc_slot:int) -> ints =
  iterate(cmp_bytes_step, n, w(s, acc_slot, 1), a_off, b_off, acc_slot);
fn shr1_u32(x:int) -> int = (x >> 1) & 2147483647;

fn pack_u32le(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = ((b3 & 127) << 24) | ((b2 & 255) << 16) | ((b1 & 255) << 8) | (b0 & 255) in
  (b3 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn rd_u16le(s:ints, off:int) -> int =
  (r(s, off) & 255) | ((r(s, off + 1) & 255) << 8);

fn rd_u32le(s:ints, off:int) -> int =
  pack_u32le(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

fn wr_u16le(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v >> 8) & 255);

fn wr_u32le(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);

// Record check result at 7943+id, update passed(7937), total(7938), last_fail(7939)

// ---------------------------------------------------------------------------
// Part A: IEEE 802.3 CRC-32 (reflected poly 0xEDB88320 = -306674912 i32)
// Matches std/crc32_ieee.gs constants (KAT "123456789" -> 0xCBF43926 = -873187034)
// ---------------------------------------------------------------------------
fn crc32_bit_step(s:ints, k:int) -> ints =
  let c = r(s, 7306) in
  let sh = shr1_u32(c) in
  let next = (c & 1) != 0 ? (sh ^ (0 - 306674912)) : sh in
  w(s, 7306, next);

fn crc32_byte_step(s:ints, i:int, base:int) -> ints =
  let b = r(s, base + i) & 255 in
  iterate(crc32_bit_step, 8, w(s, 7306, r(s, 7306) ^ b));

fn crc32_xor_final(s:ints) -> ints =
  w(s, 7306, r(s, 7306) ^ (0 - 1));

fn crc32_compute(s:ints, base:int, len:int) -> ints =
  crc32_xor_final(iterate(crc32_byte_step, len, w(s, 7306, 0 - 1), base));

// ---------------------------------------------------------------------------
// Part B: RFC 1951 Bit Writer & Reader (LSB-first byte packing)
// ---------------------------------------------------------------------------
// Writer state: s[7333]=byte_pos, s[7334]=bit_pos (0..7), s[7329]=err
fn bw_init(s:ints, out_base:int, max_out:int) -> ints =
  w(w(w(zero_range(s, out_base, max_out), 7333, 0), 7334, 0), 7329, 0);

fn bw_bit(s:ints, out_base:int, max_out:int, bit:int) -> ints =
  r(s, 7329) != 0 ? s :
  let bp = r(s, 7333) in
  let bi = r(s, 7334) in
  bp >= max_out ? w(s, 7329, 1) :
  let nv = (r(s, out_base + bp) & 255) | ((bit & 1) << bi) in
  let nbi = bi + 1 in
  nbi >= 8 ? w(w(w(s, out_base + bp, nv), 7333, bp + 1), 7334, 0) :
             w(w(s, out_base + bp, nv), 7334, nbi);

fn bw_msb_step(s:ints, i:int, out_base:int, max_out:int, val:int, nbits:int) -> ints =
  bw_bit(s, out_base, max_out, (val >> (nbits - 1 - i)) & 1);

fn bw_bits_msb(s:ints, out_base:int, max_out:int, val:int, nbits:int) -> ints =
  iterate(bw_msb_step, nbits, s, out_base, max_out, val, nbits);

fn bw_finish(s:ints) -> ints =
  let bp = r(s, 7333) in
  let bi = r(s, 7334) in
  w(s, 7330, bi > 0 ? (bp + 1) : bp);

// Reader state: s[7300]=bit_pos, s[7301]=total_bytes, s[7302]=err, s[7335]=last_bit
fn br_init(s:ints, total_bytes:int) -> ints =
  w(w(w(w(s, 7300, 0), 7301, total_bytes), 7302, 0), 7335, 0);

fn br_read_bit(s:ints, in_base:int) -> ints =
  r(s, 7302) != 0 ? w(s, 7335, 0) :
  let pos = r(s, 7300) in
  let by = pos >> 3 in
  by >= r(s, 7301) ? w(w(s, 7302, 1), 7335, 0) :
  let b = (r(s, in_base + by) >> (pos & 7)) & 1 in
  w(w(s, 7300, pos + 1), 7335, b);

fn br_lsb_step(s:ints, i:int, in_base:int, acc_slot:int) -> ints =
  r(s, 7302) != 0 ? s :
  let pos = r(s, 7300) in
  let by = pos >> 3 in
  by >= r(s, 7301) ? w(s, 7302, 1) :
  let b = (r(s, in_base + by) >> (pos & 7)) & 1 in
  w(w(s, acc_slot, r(s, acc_slot) | (b << i)), 7300, pos + 1);

fn br_read_lsb(s:ints, in_base:int, nbits:int, acc_slot:int) -> ints =
  nbits <= 0 ? w(s, acc_slot, 0) :
  iterate(br_lsb_step, nbits, w(s, acc_slot, 0), in_base, acc_slot);

fn br_msb_step(s:ints, i:int, in_base:int, acc_slot:int) -> ints =
  r(s, 7302) != 0 ? s :
  let pos = r(s, 7300) in
  let by = pos >> 3 in
  by >= r(s, 7301) ? w(s, 7302, 1) :
  let b = (r(s, in_base + by) >> (pos & 7)) & 1 in
  w(w(s, acc_slot, (r(s, acc_slot) << 1) | b), 7300, pos + 1);

fn br_read_msb(s:ints, in_base:int, nbits:int, acc_slot:int) -> ints =
  nbits <= 0 ? w(s, acc_slot, 0) :
  iterate(br_msb_step, nbits, w(s, acc_slot, 0), in_base, acc_slot);

// ---------------------------------------------------------------------------
// Part C: RFC 1951 DEFLATE Stored (BTYPE=00) Encode
// ---------------------------------------------------------------------------
fn deflate_store_encode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  (in_len < 0 || in_len > 65535 || in_len + 5 > max_out) ?
    w(w(s, 7329, 1), 7330, 0) :
  let nlen = (in_len ^ 65535) & 65535 in
  w(w(copy_bytes(wr_u16le(wr_u16le(w(s, out_base, 1), out_base + 1, in_len), out_base + 3, nlen), in_base, out_base + 5, in_len), 7329, 0), 7330, in_len + 5);

// ---------------------------------------------------------------------------
// Part D: RFC 1951 DEFLATE Fixed Huffman (BTYPE=01) Encode / Decode + LZ77
// ---------------------------------------------------------------------------
fn huf_enc_sym(s:ints, out_base:int, max_out:int, sym:int) -> ints =
  sym < 144 ? bw_bits_msb(s, out_base, max_out, 48 + sym, 8) :
  sym < 256 ? bw_bits_msb(s, out_base, max_out, 400 + (sym - 144), 9) :
  sym < 280 ? bw_bits_msb(s, out_base, max_out, sym - 256, 7) :
  bw_bits_msb(s, out_base, max_out, 192 + (sym - 280), 8);

fn huf_enc_lit_step(s:ints, i:int, in_base:int, out_base:int, max_out:int) -> ints =
  huf_enc_sym(s, out_base, max_out, r(s, in_base + i) & 255);

fn deflate_fixed_encode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  bw_finish(
    huf_enc_sym(
      iterate(huf_enc_lit_step, in_len,
        bw_bit(bw_bit(bw_bit(bw_init(s, out_base, max_out), out_base, max_out, 1), out_base, max_out, 1), out_base, max_out, 0),
        in_base, out_base, max_out),
      out_base, max_out, 256));

// RFC 1951 §3.2.5 length base/extra tables (code = sym - 257, 0..28)
fn len_base(c:int) -> int =
  c < 8 ? (3 + c) :
  c < 12 ? (11 + (c - 8) * 2) :
  c < 16 ? (19 + (c - 12) * 4) :
  c < 20 ? (35 + (c - 16) * 8) :
  c < 24 ? (67 + (c - 20) * 16) :
  c < 28 ? (131 + (c - 24) * 32) : 258;

fn len_extra(c:int) -> int =
  c < 8 ? 0 :
  c < 12 ? 1 :
  c < 16 ? 2 :
  c < 20 ? 3 :
  c < 24 ? 4 :
  c < 28 ? 5 : 0;

// RFC 1951 §3.2.5 distance base/extra tables (dcode 0..29)
fn dist_base(d:int) -> int =
  d < 4 ? (1 + d) :
  d < 6 ? (5 + (d - 4) * 2) :
  d < 8 ? (9 + (d - 6) * 4) :
  d < 10 ? (17 + (d - 8) * 8) :
  d < 12 ? (33 + (d - 10) * 16) :
  d < 14 ? (65 + (d - 12) * 32) :
  d < 16 ? (129 + (d - 14) * 64) :
  d < 18 ? (257 + (d - 16) * 128) :
  d < 20 ? (513 + (d - 18) * 256) :
  d < 22 ? (1025 + (d - 20) * 512) :
  d < 24 ? (2049 + (d - 22) * 1024) :
  d < 26 ? (4097 + (d - 24) * 2048) :
  d < 28 ? (8193 + (d - 26) * 4096) :
  16385 + (d - 28) * 8192;

fn dist_extra(d:int) -> int =
  d < 4 ? 0 : (d - 2) / 2;

// Strictly linear Fixed Huffman symbol decoder (each stage reads only parameter `s`)
fn huf_dec_sym_9(s:ints, c8:int) -> ints =
  r(s, 7302) != 0 ? s :
  let c9 = (c8 << 1) | (r(s, 7335) & 1) in
  (c9 >= 400 && c9 <= 511) ? w(s, 7307, 144 + (c9 - 400)) :
  w(s, 7302, 4);

fn huf_dec_sym_8(s:ints, in_base:int, c7:int) -> ints =
  r(s, 7302) != 0 ? s :
  let c8 = (c7 << 1) | (r(s, 7335) & 1) in
  (c8 >= 48 && c8 <= 191) ? w(s, 7307, c8 - 48) :
  (c8 >= 192 && c8 <= 199) ? w(s, 7307, 280 + (c8 - 192)) :
  huf_dec_sym_9(br_read_bit(s, in_base), c8);

fn huf_dec_sym_after7(s:ints, in_base:int) -> ints =
  r(s, 7302) != 0 ? s :
  let c7 = r(s, 7309) in
  c7 <= 23 ? w(s, 7307, 256 + c7) :
  huf_dec_sym_8(br_read_bit(s, in_base), in_base, c7);

fn huf_dec_sym(s:ints, in_base:int) -> ints =
  huf_dec_sym_after7(br_read_msb(s, in_base, 7, 7309), in_base);

fn lz_copy_step(s:ints, i:int, out_base:int, max_out:int, dist:int) -> ints =
  (r(s, 7302) != 0 || r(s, 7305) != 0) ? s :
  let op = r(s, 7303) in
  op >= max_out ? w(w(s, 7305, 2), 7328, 1) :
  let v = r(s, out_base + op - dist) & 255 in
  w(w(s, out_base + op, v), 7303, op + 1);

fn huf_dec_lz_copy(s:ints, out_base:int, max_out:int, mlen:int, db:int) -> ints =
  r(s, 7302) != 0 ? s :
  let mdist = db + r(s, 7338) in
  (mdist < 1 || mdist > r(s, 7303)) ? w(s, 7302, 7) :
  iterate(lz_copy_step, mlen, s, out_base, max_out, mdist);

fn huf_dec_lz_dist(s:ints, in_base:int, out_base:int, max_out:int, mlen:int) -> ints =
  r(s, 7302) != 0 ? s :
  let dc = r(s, 7337) in
  dc >= 30 ? w(s, 7302, 6) :
  huf_dec_lz_copy(br_read_lsb(s, in_base, dist_extra(dc), 7338), out_base, max_out, mlen, dist_base(dc));

fn huf_dec_lz_after_len(s:ints, in_base:int, out_base:int, max_out:int, lb:int) -> ints =
  r(s, 7302) != 0 ? s :
  huf_dec_lz_dist(br_read_msb(s, in_base, 5, 7337), in_base, out_base, max_out, lb + r(s, 7336));

fn huf_dec_lz(s:ints, in_base:int, out_base:int, max_out:int, sym:int) -> ints =
  let lc = sym - 257 in
  lc > 28 ? w(s, 7302, 5) :
  huf_dec_lz_after_len(br_read_lsb(s, in_base, len_extra(lc), 7336), in_base, out_base, max_out, len_base(lc));

fn huf_dec_dispatch(s:ints, in_base:int, out_base:int, max_out:int) -> ints =
  r(s, 7302) != 0 ? s :
  let sym = r(s, 7307) in
  sym < 256 ?
    (r(s, 7303) >= max_out ? w(w(s, 7305, 2), 7328, 1) :
     w(w(s, out_base + r(s, 7303), sym & 255), 7303, r(s, 7303) + 1)) :
  sym == 256 ? w(s, 7308, 1) :
  huf_dec_lz(s, in_base, out_base, max_out, sym);

fn huf_dec_step(s:ints, i:int, in_base:int, out_base:int, max_out:int) -> ints =
  (r(s, 7308) != 0 || r(s, 7302) != 0 || r(s, 7305) != 0) ? s :
  huf_dec_dispatch(huf_dec_sym(s, in_base), in_base, out_base, max_out);

fn deflate_decode_stored(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 5 ? w(s, 7302, 1) :
  let slen = rd_u16le(s, in_base + 1) in
  let snlen = rd_u16le(s, in_base + 3) in
  (snlen != ((slen ^ 65535) & 65535)) ? w(s, 7302, 2) :
  slen > max_out ? w(w(s, 7305, 2), 7328, 1) :
  (5 + slen > in_len) ? w(s, 7302, 1) :
  w(w(copy_bytes(s, in_base + 5, out_base, slen), 7303, slen), 7302, 0);

fn deflate_fixed_finish(s:ints) -> ints =
  (r(s, 7302) != 0 || r(s, 7305) != 0) ? s :
  r(s, 7308) == 0 ? w(s, 7302, 8) : s;

fn deflate_decode_fixed(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  deflate_fixed_finish(iterate(huf_dec_step, max_out + 64, w(w(s, 7303, 0), 7308, 0), in_base, out_base, max_out));

fn deflate_dispatch(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  let btype = r(s, 7332) in
  btype == 0 ? deflate_decode_stored(s, in_base, in_len, out_base, max_out) :
  btype == 1 ? deflate_decode_fixed(s, in_base, in_len, out_base, max_out) :
  w(s, 7302, 3);

fn deflate_read_btype(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  deflate_dispatch(br_read_lsb(w(s, 7331, r(s, 7335)), in_base, 2, 7332), in_base, in_len, out_base, max_out);

fn deflate_decode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 1 ? w(w(w(w(s, 7302, 1), 7303, 0), 7305, 0), 7328, 0) :
  deflate_read_btype(br_read_bit(br_init(w(w(w(w(s, 7302, 0), 7303, 0), 7305, 0), 7328, 0), in_len), in_base), in_base, in_len, out_base, max_out);

// ---------------------------------------------------------------------------
// Part E: RFC 1952 GZIP wrap / unwrap with CRC-32 & ISIZE verification
// ---------------------------------------------------------------------------
fn gzip_write_frame(s:ints, in_len:int, out_base:int, crc:int) -> ints =
  let dlen = r(s, 7330) in
  let err = r(s, 7329) in
  w(w(
    wr_u32le(
      wr_u32le(
        w(w(w(w(w(w(w(w(w(w(s, out_base, 31), out_base + 1, 139), out_base + 2, 8), out_base + 3, 0), out_base + 4, 0), out_base + 5, 0), out_base + 6, 0), out_base + 7, 0), out_base + 8, 0), out_base + 9, 255),
        out_base + 10 + dlen, crc),
      out_base + 14 + dlen, in_len),
    7317, 18 + dlen),
    7314, err != 0 ? 5 : 0);

fn gzip_wrap_after_crc(s:ints, in_base:int, in_len:int, out_base:int, max_out:int, use_fixed:int) -> ints =
  let crc = r(s, 7306) in
  gzip_write_frame(
    use_fixed == 1 ?
      deflate_fixed_encode(s, in_base, in_len, out_base + 10, max_out - 18) :
      deflate_store_encode(s, in_base, in_len, out_base + 10, max_out - 18),
    in_len, out_base, crc);

fn gzip_wrap_mode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int, use_fixed:int) -> ints =
  gzip_wrap_after_crc(crc32_compute(s, in_base, in_len), in_base, in_len, out_base, max_out, use_fixed);

fn gzip_check_trailer(s:ints, want_crc:int, want_isize:int, olen:int) -> ints =
  let got_crc = r(s, 7306) in
  let err = got_crc != want_crc ? 6 : (olen != want_isize ? 7 : 0) in
  w(w(w(s, 7315, got_crc), 7316, olen), 7314, err);

fn gzip_after_deflate(s:ints, in_base:int, in_len:int, out_base:int) -> ints =
  r(s, 7328) != 0 ? w(s, 7314, 8) :
  r(s, 7302) != 0 ? w(s, 7314, 5) :
  let olen = r(s, 7303) in
  let want_crc = rd_u32le(s, in_base + in_len - 8) in
  let want_isize = rd_u32le(s, in_base + in_len - 4) in
  gzip_check_trailer(crc32_compute(s, out_base, olen), want_crc, want_isize, olen);

fn gzip_unwrap(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 18 ? w(s, 7314, 1) :
  (r(s, in_base) & 255) != 31 ? w(s, 7314, 2) :
  (r(s, in_base + 1) & 255) != 139 ? w(s, 7314, 2) :
  (r(s, in_base + 2) & 255) != 8 ? w(s, 7314, 3) :
  ((r(s, in_base + 3) & 255) & 224) != 0 ? w(s, 7314, 4) :
  gzip_after_deflate(deflate_decode(w(w(s, 7314, 0), 7313, 10), in_base + 10, in_len - 18, out_base, max_out), in_base, in_len, out_base);

// ---------------------------------------------------------------------------
// Part F: PKZIP Zip-Slip Path Guard & Bomb / Oversize Guard
// ---------------------------------------------------------------------------
fn is_sep(b:int) -> int = (b == 47 || b == 92) ? 1 : 0;

fn path_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 7327) != 0 ? s :
  let b = r(s, base + i) & 255 in
  b == 0 ? w(s, 7327, 2) :
  is_sep(b) == 1 ?
    ((r(s, 7335) == 2 && r(s, 7336) == 2) ? w(s, 7327, 5) :
     w(w(s, 7335, 0), 7336, 0)) :
  w(w(s, 7335, r(s, 7335) + 1), 7336, r(s, 7336) + (b == 46 ? 1 : 0));

fn zip_path_finish(s:ints) -> ints =
  r(s, 7327) != 0 ? s :
  (r(s, 7335) == 2 && r(s, 7336) == 2) ? w(s, 7327, 5) : s;

fn zip_path_guard(s:ints, base:int, len:int) -> ints =
  len <= 0 ? w(s, 7327, 1) :
  is_sep(r(s, base) & 255) == 1 ? w(s, 7327, 3) :
  (len >= 2 && (r(s, base + 1) & 255) == 58) ? w(s, 7327, 4) :
  zip_path_finish(iterate(path_scan_step, len, w(w(w(s, 7327, 0), 7335, 0), 7336, 0), base, len));

fn zip_bomb_guard(s:ints, comp_size:int, uncomp_size:int) -> ints =
  (uncomp_size < 0 || uncomp_size > 4096 || comp_size < 0) ? w(s, 7328, 1) :
  (comp_size > 0 && uncomp_size > comp_size * 10) ? w(s, 7328, 2) :
  (comp_size == 0 && uncomp_size > 0) ? w(s, 7328, 2) :
  w(s, 7328, 0);

// ---------------------------------------------------------------------------
// Part G: PKZIP Local File Header (0x04034B50) & Central Directory (0x02014B50)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Unified E2E TAR.GZ Verifier & Test Helpers
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints =
  let flag = ok == 1 ? 1 : 0 in
  let tot = r(s, 16130) + 1 in
  let p = r(s, 16129) + flag in
  let lf = flag == 1 ? r(s, 16131) : idx in
  w(w(w(w(s, 16135 + idx, flag), 16130, tot), 16129, p), 16131, lf);

fn set_name_a(s:ints) -> ints =
  w(w(w(w(w(s, 2560, 97), 2561, 46), 2562, 116), 2563, 120), 2564, 116);
fn set_name_b(s:ints) -> ints =
  w(w(w(w(w(s, 2560, 98), 2561, 46), 2562, 116), 2563, 120), 2564, 116);
fn set_str_dotdot_a(s:ints, off:int) -> ints =
  w(w(w(w(s, off, 46), off+1, 46), off+2, 47), off+3, 97);
fn set_str_embed_dotdot(s:ints, off:int) -> ints =
  w(w(w(w(w(w(s, off, 97), off+1, 47), off+2, 46), off+3, 46), off+4, 47), off+5, 98);
fn set_str_trail_dotdot(s:ints, off:int) -> ints =
  w(w(w(w(s, off, 97), off+1, 47), off+2, 46), off+3, 46);
fn set_str_abs_a(s:ints, off:int) -> ints =
  w(w(w(w(s, off, 47), off+1, 101), off+2, 116), off+3, 99);
fn set_str_etc_passwd(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s, off, 47), off+1, 101), off+2, 116), off+3, 99), off+4, 47),
    off+5, 112), off+6, 97), off+7, 115), off+8, 115), off+9, 119), off+10, 100);
fn set_str_sym_escape(s:ints, off:int) -> ints =
  w(w(w(w(w(w(s, off, 46), off+1, 46), off+2, 47), off+3, 111), off+4, 117), off+5, 116);
fn load_123456789(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, base, 49), base+1, 50), base+2, 51), base+3, 52), base+4, 53),
    base+5, 54), base+6, 55), base+7, 56), base+8, 57);
fn load_hello_world(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s, base, 104), base+1, 101), base+2, 108), base+3, 108),
    base+4, 111), base+5, 32), base+6, 119), base+7, 111), base+8, 114), base+9, 108),
    base+10, 100), base+11, 33);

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

fn build_2file_bundle_norm(s:ints) -> ints =
  let s1 = zero_range(s, 3072, 3072) in
  let s2 = set_name_a(s1) in
  let s3 = ustar_encode_hdr(s2, 3072, 420, 1000, 1000, 3, 1700000000, 48, 5, 0, 0, 1) in
  let s4 = w(w(w(s3, 3584, 97), 3585, 98), 3586, 99) in
  let s5 = set_name_b(s4) in
  let s6 = ustar_encode_hdr(s5, 4096, 420, 1000, 1000, 6, 1700000000, 48, 5, 0, 0, 1) in
  let s7 = w(w(w(w(w(w(s6, 4608, 104), 4609, 101), 4610, 108), 4611, 108), 4612, 111), 4613, 10) in
  let s8 = write_sha_abc(s7, 7200) in
  write_sha_hello(s8, 7232);

fn wrap_tar_gz(s:ints) -> ints = gzip_wrap_mode(s, 3072, 3072, 8192, 4096, 0);

fn tar_gz_e2e_after_gz(s:ints, expected_files:int) -> ints =
  r(s, 7314) != 0 ? set_fail(s, 0) :
  let tlen = r(s, 7316) in
  let s1 = zero_range(s, 3072, 3584) in
  let s2 = copy_bytes(s1, 12288, 3072, tlen) in
  verify_bundle(s2, tlen, expected_files);

fn tar_gz_e2e_verify(s:ints, gz_base:int, gz_len:int, max_out:int, expected_files:int) -> ints =
  let s0 = w(w(s, 3000, 0), 3001, 0) in
  let s1 = gzip_unwrap(s0, gz_base, gz_len, 12288, max_out) in
  tar_gz_e2e_after_gz(s1, expected_files);

fn tar_gz_e2e_from_len(s:ints, gz_base:int, max_out:int, expected_files:int) -> ints =
  tar_gz_e2e_verify(s, gz_base, r(s, 7317), max_out, expected_files);

fn chk_01(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = verify_bundle(s1, 3072, 2) in
  rec(s2, 1, (r(s2, 3000) == 1 && r(s2, 3016) == 2 && r(s2, 3021) == 1) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let ok = (r(s1, 7314) == 0 && r(s1, 7317) == 3095 &&
            (r(s1, 8192) & 255) == 31 && (r(s1, 8193) & 255) == 139 &&
            (r(s1, 8194) & 255) == 8 && (r(s1, 8195) & 255) == 0 &&
            rd_u32le(s1, 8192 + 3095 - 4) == 3072) ? 1 : 0 in
  rec(s1, 2, ok);
fn chk_03(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let s2 = tar_gz_e2e_from_len(s1, 8192, 3584, 2) in
  let ok = (r(s2, 7314) == 0 && r(s2, 7316) == 3072 &&
            r(s2, 3000) == 1 && r(s2, 3016) == 2 && r(s2, 3021) == 1) ? 1 : 0 in
  rec(s2, 3, ok);
fn chk_04(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let crc1 = rd_u32le(s1, 8192 + 3095 - 8) in
  let len1 = r(s1, 7317) in
  let s2 = gzip_wrap_mode(s1, 3072, 3072, 8192, 4096, 0) in
  let crc2 = rd_u32le(s2, 8192 + 3095 - 8) in
  let len2 = r(s2, 7317) in
  rec(s2, 4, (crc1 == crc2 && len1 == len2 && len1 == 3095) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  let s1 = load_hello_world(s, 7500) in
  let s2 = gzip_wrap_mode(s1, 7500, 12, 8192, 512, 1) in
  let gz_len = r(s2, 7317) in
  let s3 = gzip_unwrap(s2, 8192, gz_len, 7600, 128) in
  let s4 = bytes_eq(s3, 7500, 7600, 12, 7550) in
  rec(s4, 5, (r(s4, 7314) == 0 && r(s4, 7316) == 12 && r(s4, 7550) == 1) ? 1 : 0);
fn chk_06(s:ints) -> ints =
  let s1 = gzip_wrap_mode(s, 7500, 0, 8192, 128, 0) in
  let gz_len = r(s1, 7317) in
  let s2 = gzip_unwrap(s1, 8192, gz_len, 7600, 128) in
  rec(s2, 6, (r(s2, 7314) == 0 && r(s2, 7316) == 0 && r(s2, 7315) == 0) ? 1 : 0);
fn chk_07(s:ints) -> ints =
  let s1 = crc32_compute(load_123456789(s, 7500), 7500, 9) in
  rec(s1, 7, r(s1, 7306) == (0 - 873187034) ? 1 : 0);
fn chk_08(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = ustar_decode_hdr(w(s1, 3019, 1), 3072) in
  rec(s2, 8, (r(s2, 3000) == 1 && r(s2, 3003) == 0 && r(s2, 3004) == 0 && r(s2, 3006) == 0) ? 1 : 0);
fn chk_09(s:ints) -> ints =
  let s1 = w(wrap_tar_gz(build_2file_bundle_norm(s)), 8192, 30) in
  let s2 = tar_gz_e2e_from_len(s1, 8192, 3584, 2) in
  rec(s2, 9, (r(s2, 7314) == 2 && r(s2, 3000) == 0) ? 1 : 0);
fn chk_10(s:ints) -> ints =
  let s1 = w(wrap_tar_gz(build_2file_bundle_norm(s)), 8193, 138) in
  let s2 = tar_gz_e2e_from_len(s1, 8192, 3584, 2) in
  rec(s2, 10, (r(s2, 7314) == 2 && r(s2, 3000) == 0) ? 1 : 0);
fn chk_11(s:ints) -> ints =
  let s1 = w(wrap_tar_gz(build_2file_bundle_norm(s)), 8194, 9) in
  let s2 = tar_gz_e2e_from_len(s1, 8192, 3584, 2) in
  rec(s2, 11, (r(s2, 7314) == 3 && r(s2, 3000) == 0) ? 1 : 0);
fn chk_12(s:ints) -> ints =
  let s1 = w(wrap_tar_gz(build_2file_bundle_norm(s)), 8195, 224) in
  let s2 = tar_gz_e2e_from_len(s1, 8192, 3584, 2) in
  rec(s2, 12, (r(s2, 7314) == 4 && r(s2, 3000) == 0) ? 1 : 0);
fn chk_13(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let s2 = w(s1, 8192 + 530, r(s1, 8192 + 530) ^ 1) in
  let s3 = tar_gz_e2e_from_len(s2, 8192, 3584, 2) in
  rec(s3, 13, (r(s3, 7314) == 6 && r(s3, 3000) == 0) ? 1 : 0);
fn chk_14(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let s2 = w(s1, 8192 + 3095 - 8, r(s1, 8192 + 3095 - 8) ^ 1) in
  let s3 = tar_gz_e2e_from_len(s2, 8192, 3584, 2) in
  rec(s3, 14, (r(s3, 7314) == 6 && r(s3, 3000) == 0) ? 1 : 0);
fn chk_15(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let s2 = wr_u32le(s1, 8192 + 3095 - 4, 3071) in
  let s3 = tar_gz_e2e_from_len(s2, 8192, 3584, 2) in
  rec(s3, 15, (r(s3, 7314) == 7 && r(s3, 3000) == 0) ? 1 : 0);
fn chk_16(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let s2 = tar_gz_e2e_verify(s1, 8192, 3091, 3584, 2) in
  rec(s2, 16, (r(s2, 7314) != 0 && r(s2, 3000) == 0) ? 1 : 0);
fn chk_17(s:ints) -> ints =
  let s1 = wrap_tar_gz(build_2file_bundle_norm(s)) in
  let s2 = tar_gz_e2e_from_len(s1, 8192, 512, 2) in
  rec(s2, 17, (r(s2, 7314) == 8 && r(s2, 3000) == 0) ? 1 : 0);
fn chk_18(s:ints) -> ints =
  let s1 = zip_bomb_guard(s, 10, 1000) in
  rec(s1, 18, r(s1, 7328) == 2 ? 1 : 0);
fn chk_19(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_dotdot_a(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 19, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);
fn chk_20(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_embed_dotdot(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 6, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 20, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);
fn chk_21(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_trail_dotdot(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 21, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);
fn chk_22(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_str_abs_a(w(s, 3019, 1), 2560), 2048, 420, 0, 0, 0, 0, 48, 4, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 22, (r(s2, 3000) == 0 && r(s2, 3001) == err_path_traversal()) ? 1 : 0);
fn chk_23(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = set_str_dotdot_a(s1, 2560) in
  let s3 = ustar_encode_hdr(s2, 3072, 420, 0, 0, 3, 0, 48, 4, 0, 0, 1) in
  let s4 = tar_gz_e2e_from_len(wrap_tar_gz(s3), 8192, 3584, 2) in
  rec(s4, 23, (r(s4, 7314) == 0 && r(s4, 3000) == 0 && r(s4, 3001) == err_path_traversal()) ? 1 : 0);
fn chk_24(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = set_str_sym_escape(set_name_a(s1), 2660) in
  let s3 = ustar_encode_hdr(s2, 3072, 511, 0, 0, 0, 0, 50, 5, 6, 0, 1) in
  let s4 = tar_gz_e2e_from_len(wrap_tar_gz(s3), 8192, 3584, 2) in
  rec(s4, 24, (r(s4, 7314) == 0 && r(s4, 3000) == 0 && r(s4, 3001) == err_symlink_escape()) ? 1 : 0);
fn chk_25(s:ints) -> ints =
  let s1 = set_str_etc_passwd(set_name_a(w(s, 3019, 1)), 2660) in
  let s2 = ustar_encode_hdr(s1, 2048, 420, 0, 0, 0, 0, 49, 5, 11, 0, 1) in
  let s3 = ustar_decode_hdr(s2, 2048) in
  rec(s3, 25, (r(s3, 3000) == 0 && r(s3, 3001) == err_symlink_escape()) ? 1 : 0);
fn chk_26(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 0, 51, 5, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 26, (r(s2, 3000) == 0 && r(s2, 3001) == err_device_node()) ? 1 : 0);
fn chk_27(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 0, 52, 5, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 27, (r(s2, 3000) == 0 && r(s2, 3001) == err_device_node()) ? 1 : 0);
fn chk_28(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 0, 0, 0, 0, 54, 5, 0, 0, 1) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 28, (r(s2, 3000) == 0 && r(s2, 3001) == err_device_node()) ? 1 : 0);
fn chk_29(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = w(s1, 3584, r(s1, 3584) + 1) in
  let s3 = tar_gz_e2e_from_len(wrap_tar_gz(s2), 8192, 3584, 2) in
  rec(s3, 29, (r(s3, 7314) == 0 && r(s3, 3000) == 0 && r(s3, 3001) == err_sha256_mismatch()) ? 1 : 0);
fn chk_30(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = ustar_encode_hdr(set_name_a(s1), 3072, 420, 0, 0, 3, 1700000000, 48, 5, 0, 0, 0) in
  let s3 = tar_gz_e2e_from_len(wrap_tar_gz(s2), 8192, 3584, 2) in
  rec(s3, 30, (r(s3, 7314) == 0 && r(s3, 3000) == 0 && r(s3, 3001) == err_non_repro()) ? 1 : 0);
fn chk_31(s:ints) -> ints =
  let s1 = ustar_encode_hdr(set_name_a(w(s, 3019, 1)), 2048, 420, 1000, 0, 0, 0, 48, 5, 0, 0, 0) in
  let s2 = ustar_decode_hdr(s1, 2048) in
  rec(s2, 31, (r(s2, 3000) == 0 && r(s2, 3001) == err_non_repro()) ? 1 : 0);
fn chk_32(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = w(s1, 3072 + 2560 + 100, 1) in
  let s3 = tar_gz_e2e_from_len(wrap_tar_gz(s2), 8192, 3584, 2) in
  rec(s3, 32, (r(s3, 7314) == 0 && r(s3, 3000) == 0 && r(s3, 3001) == err_bad_eoa()) ? 1 : 0);
fn chk_33(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = gzip_wrap_mode(s1, 3072, 2000, 8192, 4096, 0) in
  let s3 = tar_gz_e2e_from_len(s2, 8192, 3584, 2) in
  rec(s3, 33, (r(s3, 7314) == 0 && r(s3, 3000) == 0 && r(s3, 3001) == err_truncated()) ? 1 : 0);
fn chk_34(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = w(s1, 3072 + 153, r(s1, 3072 + 153) == 48 ? 49 : 48) in
  let s3 = tar_gz_e2e_from_len(wrap_tar_gz(s2), 8192, 3584, 2) in
  rec(s3, 34, (r(s3, 7314) == 0 && r(s3, 3000) == 0 && r(s3, 3001) == err_bad_checksum()) ? 1 : 0);
fn chk_35(s:ints) -> ints =
  let s1 = build_2file_bundle_norm(s) in
  let s2 = write_checksum_field(w(s1, 3072 + 262, 32), 3072) in
  let s3 = tar_gz_e2e_from_len(wrap_tar_gz(s2), 8192, 3584, 2) in
  rec(s3, 35, (r(s3, 7314) == 0 && r(s3, 3000) == 0 && r(s3, 3001) == err_bad_magic()) ? 1 : 0);
fn chk_36(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(s, 3017, 0),
    2048+0, 49), 2048+1, 49), 2048+2, 32), 2048+3, 115), 2048+4, 105),
    2048+5, 122), 2048+6, 101), 2048+7, 61), 2048+8, 49), 2048+9, 50), 2048+10, 10) in
  let s2 = pax_parse_record(w(s1, 3000, 1), 2048, 11) in
  rec(s2, 36, (r(s2, 3000) == 1 && r(s2, 3017) == 12) ? 1 : 0);

fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints = w(s, dst, r(s, dst) + r(s, base + i));
fn run_group_a(s:ints) -> ints = chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))));
fn run_group_b(s:ints) -> ints = chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(s))))))))));
fn run_group_c1(s:ints) -> ints = chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s)))))))));
fn run_group_c2(s:ints) -> ints = chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(s)))))))));
fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 8, w(s, 3041, 0), 16136, 3041) in
  let s2 = iterate(sum_range_step, 10, w(s1, 3042, 0), 16144, 3042) in
  let s3 = iterate(sum_range_step, 18, w(s2, 3043, 0), 16154, 3043) in
  let a_ok = r(s3, 3041) == 8 ? 1 : 0 in
  let b_ok = r(s3, 3042) == 10 ? 1 : 0 in
  let c_ok = r(s3, 3043) == 18 ? 1 : 0 in
  let passed = r(s3, 16129) in
  let total = r(s3, 16130) in
  let ok = (passed == 36 && total == 36 && a_ok == 1 && b_ok == 1 && c_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 16128, ok), 16132, a_ok), 16133, b_ok), 16134, c_ok), 16135, 1413962306);
fn main(s:ints) -> ints =
  finish(run_group_c2(run_group_c1(run_group_b(run_group_a(zero_range(s, 16128, 64))))));
