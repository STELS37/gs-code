// Consolidated pure-GS domain module: std/cli_text_util.gs
// Members: std/args.gs, std/cli.gs, std/diff.gs, std/fmt.gs

// === begin std/args.gs ===
// std/args.gs — std/kit Layer 2 CLI parser: arg_has("--json"),
// arg_str("--manifest", default), arg_i64("--runs", 10).
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

/// Perform arg argc live (effect: mmap).
effect(mmap) fn arg_argc_live() -> int = cli_argc();

effect(mmap)
/// [cli text util] arg off s. Params: (tbl, i, scr). Returns: int (negative/non-zero signals contract error).
fn arg_off_s(tbl:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 8) != 4294967295 ? 0 :
    let off = k_get_u32_le(scr, 0) in
    let end = k_get_u32_le(scr, 12) in
    off >= end ? 0 :
    let cur = k_get_u32_le(scr, 4) in
    cur == k_get_u32_le(scr, 16) ? k_put_u32_le(scr, 8, off) :
    let c = kb(tbl, off) in
    let _o = k_put_u32_le(scr, 0, off + 1) in
    c == 0 ? k_put_u32_le(scr, 4, cur + 1 + (_o & 0)) : (_o & 0) in
  tbl + (_u & 0);

effect(mmap)
/// [cli text util] arg off at. Params: (tbl, end, idx, scr). Returns: int (negative/non-zero signals contract error).
fn arg_off_at(tbl:int, end:int, idx:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u32_le(scr, 8, 4294967295) in
  let _3 = k_put_u32_le(scr, 12, end) in
  let _4 = k_put_u32_le(scr, 16, idx) in
  let _it = end > 0 ? iterate(arg_off_s, end, tbl, scr + ((_0+_1+_2+_3+_4) & 0)) : 0 in
  let f = k_get_u32_le(scr, 8 + (_it & 0)) in
  f == 4294967295 ? (0 - 1) : f;

effect(mmap)
/// [cli text util] arg has s. Params: (tbl, i, scr). Returns: int (negative/non-zero signals contract error).
fn arg_has_s(tbl:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 20) == 1 ? 0 :
    let aoff = arg_off_at(tbl, k_get_u32_le(scr, 24), i, scr + 40) in
    aoff < 0 ? 0 :
    k_cstr_eq(tbl, aoff, k_get_u64_le(scr, 28), 0, 128, scr + 40) == 1 ? k_put_u32_le(scr, 20, 1) : 0 in
  tbl + (_u & 0);

/// Compare flags within the legacy 128-byte bound; argv scan includes index 0 when argc>1 and does not stop at --.
/// Return 1 for an exact flag token, else 0; attached flag=value does not match and argc<=1 returns 0.
effect(mmap) fn arg_has(tbl:int, end:int, argc:int, flag:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 20, 0) in
  let _1 = k_put_u32_le(scr, 24, end) in
  let _2 = k_put_u64_le(scr, 28, flag) in
  argc <= 1 ? ((_0+_1+_2) & 0) :
  let _it = iterate(arg_has_s, argc, tbl, scr + ((_0+_1+_2) & 0)) in
  k_get_u32_le(scr, 20 + (_it & 0));

effect(mmap)
/// [cli text util] arg pref s. Params: (tbl_aoff, i, scr). Returns: int (negative/non-zero signals contract error).
fn arg_pref_s(tbl_aoff:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let fc = kb(k_get_u64_le(scr, 8), i) in
    fc == 0 ?
      (kb(tbl_aoff, i) == 61 ?
        let _a = k_put_u32_le(scr, 4, i + 1) in k_put_u32_le(scr, 0, 1 + (_a & 0)) :
        k_put_u32_le(scr, 0, 2)) :
    kb(tbl_aoff, i) != fc ? k_put_u32_le(scr, 0, 2) : 0 in
  tbl_aoff + (_u & 0);

effect(mmap)
/// [cli text util] arg pref match. Params: (tbl, aoff, flag, scr). Returns: int (negative/non-zero signals contract error).
fn arg_pref_match(tbl:int, aoff:int, flag:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u64_le(scr, 8, flag) in
  let _it = iterate(arg_pref_s, 128, tbl + aoff, scr + ((_0+_1+_2) & 0)) in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? (aoff + k_get_u32_le(scr, 4)) : (0 - 1);

effect(mmap)
/// [cli text util] arg val s. Params: (tbl, i, scr). Returns: int (negative/non-zero signals contract error).
fn arg_val_s(tbl:int, i:int, scr:int) -> int =
  let _u = i == 0 || k_get_u32_le(scr, 20) != 4294967295 ? 0 :
    let end = k_get_u32_le(scr, 24) in
    let argc = k_get_u32_le(scr, 28) in
    let flag = k_get_u64_le(scr, 32) in
    let aoff = arg_off_at(tbl, end, i, scr + 40) in
    aoff < 0 ? 0 :
    let eq_off = arg_pref_match(tbl, aoff, flag, scr + 40) in
    eq_off >= 0 ? k_put_u32_le(scr, 20, eq_off) :
    k_cstr_eq(tbl, aoff, flag, 0, 128, scr + 40) == 1 && i + 1 < argc ?
      let voff = arg_off_at(tbl, end, i + 1, scr + 40) in
      voff >= 0 ? k_put_u32_le(scr, 20, voff) : 0 :
    0 in
  tbl + (_u & 0);

/// Match flags within 128 bytes; scan indices >=1 for first attached flag=value (including empty) or next token after exact flag.
/// Return a pointer into caller-owned argv bytes or default_ptr; does not classify the next token or stop at --.
effect(mmap) fn arg_str(tbl:int, end:int, argc:int, flag:int, default_ptr:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 20, 4294967295) in
  let _1 = k_put_u32_le(scr, 24, end) in
  let _2 = k_put_u32_le(scr, 28, argc) in
  let _3 = k_put_u64_le(scr, 32, flag) in
  argc <= 1 ? default_ptr + ((_0+_1+_2+_3) & 0) :
  let _it = iterate(arg_val_s, argc, tbl, scr + ((_0+_1+_2+_3) & 0)) in
  let off = k_get_u32_le(scr, 20 + (_it & 0)) in
  off == 4294967295 ? default_ptr : (tbl + off);

/// Parse the legacy signed decimal prefix via k_parse_i64 with a 24-digit scan bound; absent or no digit uses default_val.
/// Signed negative, zero and positive results are data, not status; no strict whole-token or range validation.
effect(mmap) fn arg_i64(tbl:int, end:int, argc:int, flag:int, default_val:int, scr:int) -> int =
  let p = arg_str(tbl, end, argc, flag, 0, scr) in
  p == 0 ? default_val :
  let v = k_parse_i64(p, 0, 24, scr) in
  k_get_u32_le(scr, 8 + (v & 0)) == 1 ? v : default_val;
// === end std/args.gs ===

// === begin std/cli.gs ===
// Canonical GS Standard Library: std/cli (ABI v1)
// Zero-alloc deterministic CLI flag/option/argument parsing contract primitives:
// --key=val, --flag, -- terminator, duplicate/unknown/overflow rejection.
import "std/hdr_status.gs"
import "std/math.gs"

/// [cli text util] std cli is flag char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_cli_is_flag_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

/// [cli text util] std cli argc ok. Params: (argc). Returns: int (negative/non-zero signals contract error).
fn std_cli_argc_ok(argc:int) -> int =
  (argc >= 0 && argc <= 128) ? 1 : 0;

/// [cli text util] std cli arg len ok. Params: (len). Returns: int (negative/non-zero signals contract error).
fn std_cli_arg_len_ok(len:int) -> int =
  (len >= 0 && len <= 4096) ? 1 : 0;

/// [cli text util] std cli seen before. Params: (mask, bit). Returns: int (negative/non-zero signals contract error).
fn std_cli_seen_before(mask:int, bit:int) -> int =
  (bit < 0 || bit >= 62) ? 1 : (((mask / (1 << bit)) % 2) != 0 ? 1 : 0);
// === end std/cli.gs ===

// === begin std/diff.gs ===
// Canonical GS Standard Library: std/diff (ABI v1)
// Deterministic bounded line-diff / LCS edit-distance contracts for zero-libc CI & manifest auditing.

/// Return 1 iff both supplied line counts are in 0..256 inclusive, else 0. Checks counts only, not text or LCS consistency.
fn std_diff_bounds_ok(a_lines:int, b_lines:int) -> int =
  (a_lines >= 0 && b_lines >= 0 && a_lines <= 256 && b_lines <= 256) ? 1 : 0;

/// Given line counts and 0 <= lcs_len <= min(a_lines,b_lines), return insertion-plus-deletion count (a_lines-lcs_len)+(b_lines-lcs_len).
/// Return -1 for inconsistent counts. The caller must keep the sum representable as a signed int. This does not enforce the 256-line bounds checked by std_diff_bounds_ok.
fn std_diff_edit_distance_from_lcs(a_lines:int, b_lines:int, lcs_len:int) -> int =
  (a_lines >= lcs_len && b_lines >= lcs_len && lcs_len >= 0) ? ((a_lines - lcs_len) + (b_lines - lcs_len)) : -1;

/// Return 1 exactly when both line counts and their supplied longest-common-subsequence line count are equal and nonnegative; otherwise return 0.
/// This checks only the supplied counts, not the actual text or std_diff_bounds_ok line limit.
fn std_diff_is_identical(a_lines:int, b_lines:int, lcs_len:int) -> int =
  (a_lines == b_lines && lcs_len == a_lines && a_lines >= 0) ? 1 : 0;
// === end std/diff.gs ===

// === begin std/fmt.gs ===
// Canonical GS Standard Library: std/fmt (ABI v1)
// Deterministic integer/hex/base/padding/escaping/format primitives
// compatible with zero-libc native ELF64 compilation.

/// Return the ASCII code for a lowercase hexadecimal digit '0'..'9' or 'a'..'f' for n in 0..15.
/// Return -1 for every other signed integer input; nonzero ASCII codes are valid output.
fn std_fmt_hex_nibble(n:int) -> int =
  n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (87 + n) : (0 - 1));

/// Return the ASCII code for an uppercase hexadecimal digit '0'..'9' or 'A'..'F' for n in 0..15.
/// Return -1 for every other signed integer input; nonzero ASCII codes are valid output.
fn std_fmt_hex_nibble_upper(n:int) -> int =
  n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (55 + n) : (0 - 1));

/// Return ASCII magnitude digit at the positive scale, or -1 for a nonpositive scale.
fn std_fmt_dec_digit_at(val:int, pow10:int) -> int =
  pow10 > 0 ? (48 + std_abs((val / pow10) % 10)) : (0 - 1);

/// For nonnegative content length and target width in the same caller-supplied units, return max(0, target_width - content_len) padding units.
/// The implementation returns target_width - max(0, content_len) when target_width > content_len, otherwise 0.
/// Negative arguments are not validated and can yield a negative result, not a separate error status.
fn std_fmt_pad_width(content_len:int, target_width:int) -> int =
  target_width > content_len ? (target_width - std_max(0, content_len)) : 0;

/// Return 1 when ch is a JSON escape-required byte (0..31, 34, 92), else 0; a predicate, not byte validation or an error code.
fn std_fmt_needs_json_escape(ch:int) -> int =
  ch == 34 || ch == 92 || (ch >= 0 && ch < 32) ? 1 : 0;

/// Return the JSON escape length in output bytes for one input byte, excluding surrounding quotes: 2 for quote, backslash, BS, TAB, LF, FF, or CR; 6 for other bytes 0..31; otherwise 1.
/// Other signed integer inputs also take the default path; this helper does not validate byte range or compute the UTF-8 width of a Unicode scalar.
fn std_fmt_escape_len(ch:int) -> int =
  ch == 34 || ch == 92 || ch == 8 || ch == 9 || ch == 10 || ch == 12 || ch == 13 ? 2 :
  ((ch >= 0 && ch < 32) ? 6 : 1);

/// Return 1 if ch is a CSV quote-triggering byte (10, 13, 34, 44), else 0; a predicate, not field validation or an error code.
fn std_fmt_csv_needs_quote(ch:int) -> int =
  ch == 44 || ch == 34 || ch == 10 || ch == 13 ? 1 : 0;

/// [cli text util] std fmt base64 padded len. Params: (raw_len). Returns: int (negative/non-zero signals contract error).
fn std_fmt_base64_padded_len(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (((raw_len + 2) / 3) * 4);

/// Length arithmetic only; this does not encode data or check buffer capacity.
/// Return 2*raw_len ASCII hex characters for 1..4611686018427387903 input bytes; raw_len<=0 returns 0. Larger lengths have no promised result.
fn std_fmt_hex_byte_len(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (raw_len * 2);

/// Return 1 for an explicit integer radix 2..36 inclusive, otherwise 0; a predicate, not digit validation or an error code.
fn std_fmt_base_valid(base:int) -> int =
  base >= 2 && base <= 36 ? 1 : 0;
// === end std/fmt.gs ===

/// Restored Wave 7 (4e6e0510e): CLI maximum argv count.
fn std_cli_max_argc() -> int = 128;
/// Restored Wave 7 (4e6e0510e): CLI ok status code.
fn std_cli_ok() -> int = 0;
/// Restored Wave 7 (4e6e0510e): CLI unknown error code.
fn std_cli_err_unknown() -> int = 1;

/// Restored Wave 8 PQC-safe std helper `std_cli_max_arg_len`.
fn std_cli_max_arg_len() -> int = 4096;
