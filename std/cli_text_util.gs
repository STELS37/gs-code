// Consolidated pure-GS domain module: std/cli_text_util.gs
// Members: std/args.gs, std/cli.gs, std/diff.gs, std/fmt.gs

// === begin std/args.gs ===
// std/args.gs — std/kit Layer 2 CLI parser: arg_has("--json"),
// arg_str("--manifest", default), arg_i64("--runs", 10).
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

/// Perform arg argc live (effect: mmap).
effect(mmap) fn arg_argc_live() -> int = cli_argc();

/// [cli text util] arg off s. Params: (tbl, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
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

/// [cli text util] arg off at. Params: (tbl, end, idx, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn arg_off_at(tbl:int, end:int, idx:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u32_le(scr, 8, 4294967295) in
  let _3 = k_put_u32_le(scr, 12, end) in
  let _4 = k_put_u32_le(scr, 16, idx) in
  let _it = end > 0 ? iterate(arg_off_s, end, tbl, scr + ((_0+_1+_2+_3+_4) & 0)) : 0 in
  let f = k_get_u32_le(scr, 8 + (_it & 0)) in
  f == 4294967295 ? (0 - 1) : f;

/// [cli text util] arg has s. Params: (tbl, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn arg_has_s(tbl:int, i:int, scr:int) -> int =
  let _u = i == 0 || k_get_u32_le(scr, 20) == 1 ? 0 :
    let aoff = arg_off_at(tbl, k_get_u32_le(scr, 24), i, scr + 40) in
    aoff < 0 ? 0 :
    k_cstr_eq(tbl, aoff, k_get_u64_le(scr, 28), 0, 128, scr + 40) == 1 ? k_put_u32_le(scr, 20, 1) : 0 in
  tbl + (_u & 0);

/// [cli text util] arg has. Params: (tbl, end, argc, flag, scr). Returns: int (negative/non-zero signals contract error).
/// Match complete NUL-terminated option strings after the program-name slot (index 0).
effect(mmap)
fn arg_has(tbl:int, end:int, argc:int, flag:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 20, 0) in
  let _1 = k_put_u32_le(scr, 24, end) in
  let _2 = k_put_u64_le(scr, 28, flag) in
  argc <= 1 ? ((_0+_1+_2) & 0) :
  let _it = iterate(arg_has_s, argc, tbl, scr + ((_0+_1+_2) & 0)) in
  k_get_u32_le(scr, 20 + (_it & 0));

/// [cli text util] arg pref s. Params: (tbl_aoff, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn arg_pref_s(tbl_aoff:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let fc = kb(k_get_u64_le(scr, 8), i) in
    fc == 0 ?
      (kb(tbl_aoff, i) == 61 ?
        let _a = k_put_u32_le(scr, 4, i + 1) in k_put_u32_le(scr, 0, 1 + (_a & 0)) :
        k_put_u32_le(scr, 0, 2)) :
    kb(tbl_aoff, i) != fc ? k_put_u32_le(scr, 0, 2) : 0 in
  tbl_aoff + (_u & 0);

/// [cli text util] arg pref match. Params: (tbl, aoff, flag, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn arg_pref_match(tbl:int, aoff:int, flag:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u64_le(scr, 8, flag) in
  let _it = iterate(arg_pref_s, 128, tbl + aoff, scr + ((_0+_1+_2) & 0)) in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? (aoff + k_get_u32_le(scr, 4)) : (0 - 1);

/// [cli text util] arg val s. Params: (tbl, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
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

/// [cli text util] arg str. Params: (tbl, end, argc, flag, default_ptr, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn arg_str(tbl:int, end:int, argc:int, flag:int, default_ptr:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 20, 4294967295) in
  let _1 = k_put_u32_le(scr, 24, end) in
  let _2 = k_put_u32_le(scr, 28, argc) in
  let _3 = k_put_u64_le(scr, 32, flag) in
  argc <= 1 ? default_ptr + ((_0+_1+_2+_3) & 0) :
  let _it = iterate(arg_val_s, argc, tbl, scr + ((_0+_1+_2+_3) & 0)) in
  let off = k_get_u32_le(scr, 20 + (_it & 0)) in
  off == 4294967295 ? default_ptr : (tbl + off);

/// [cli text util] arg i64. Params: (tbl, end, argc, flag, default_val, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn arg_i64(tbl:int, end:int, argc:int, flag:int, default_val:int, scr:int) -> int =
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

/// [cli text util] std diff bounds ok. Params: (a_lines, b_lines). Returns: int (negative/non-zero signals contract error).
fn std_diff_bounds_ok(a_lines:int, b_lines:int) -> int =
  (a_lines >= 0 && b_lines >= 0 && a_lines <= 256 && b_lines <= 256) ? 1 : 0;

/// [cli text util] std diff edit distance from lcs. Params: (a_lines, b_lines, lcs_len). Returns: int (negative/non-zero signals contract error).
fn std_diff_edit_distance_from_lcs(a_lines:int, b_lines:int, lcs_len:int) -> int =
  (a_lines >= lcs_len && b_lines >= lcs_len && lcs_len >= 0) ? ((a_lines - lcs_len) + (b_lines - lcs_len)) : -1;

/// [cli text util] std diff is identical. Params: (a_lines, b_lines, lcs_len). Returns: int (negative/non-zero signals contract error).
fn std_diff_is_identical(a_lines:int, b_lines:int, lcs_len:int) -> int =
  (a_lines == b_lines && lcs_len == a_lines && a_lines >= 0) ? 1 : 0;

/// Number of caller-owned workspace cells for the bounded LCS row and diagonal.
/// Counts 0..256 are admitted; all other counts return -1.
fn std_diff_lcs_workspace_words_v1(b_len:int)->int =
  b_len>=0 && b_len<=256 ? b_len+2 : -1;

/// Check a nonnegative abstract cell interval after the two reserved receipt cells.
fn std_diff_lcs_interval_fits_v1(cap:int,off:int,n:int)->bool =
  cap>=2 && off>=2 && n>=0 && off<=cap && n<=cap-off;

/// Compare two validated nonnegative mathematical cell intervals without end addition.
fn std_diff_lcs_intervals_disjoint_v1(a:int,n:int,b:int,m:int)->bool =
  a<0 || b<0 || n<0 || m<0 ? false :
  n==0 || m==0 ? true :
  a<=b ? n<=b-a : m<=a-b;

/// LCS geometry status: 1 admitted, 2 insufficient declared workspace,
/// 3 invalid counts/intervals/overlap. The whole declared workspace is disjoint
/// from both inputs; cells 0 and 1 are reserved, all offsets are in cells.
fn std_diff_lcs_geometry_status_v1(cap:int,a:int,b:int,w:int,wcap:int,nm:int)->int =
  let n=nm<0 ? -1 : nm/1024 in
  let m=nm<0 ? -1 : nm%1024 in
  std_diff_bounds_ok(n,m)!=1 ||
  !std_diff_lcs_interval_fits_v1(cap,a,n) ||
  !std_diff_lcs_interval_fits_v1(cap,b,m) ||
  !std_diff_lcs_interval_fits_v1(cap,w,wcap) ||
  !std_diff_lcs_intervals_disjoint_v1(a,n,b,m) ||
  !std_diff_lcs_intervals_disjoint_v1(a,n,w,wcap) ||
  !std_diff_lcs_intervals_disjoint_v1(b,m,w,wcap) ? 3 :
  wcap<std_diff_lcs_workspace_words_v1(m) ? 2 : 1;

/// Clear one cell of the explicitly admitted LCS workspace prefix.
fn std_diff_lcs_zero_v1(s:ints,i:int,w:int)->ints =
  ints_set(s,w+i,0);

/// Update one cell of the in-place dynamic-programming row.
/// Save the old upper cell as the diagonal for the next column.
fn std_diff_lcs_cell_v1(s:ints,j:int,av:int,bm:int,w:int)->ints =
  let b=bm/1024 in let m=bm%1024 in
  let left=ints_get(s,w+j,0) in let up=ints_get(s,w+j+1,0) in
  let diag=ints_get(s,w+m+1,0) in
  let v=av==ints_get(s,b+j,0)?diag+1:std_max(left,up) in
  ints_set(ints_set(s,w+j+1,v),w+m+1,up);

/// Iterate one input scalar across the admitted second sequence.
fn std_diff_lcs_row_v1(s:ints,i:int,a:int,bm:int,w:int)->ints =
  let m=bm%1024 in
  let av=ints_get(s,a+i,0) in
  iterate(std_diff_lcs_cell_v1,m,ints_set(s,w+m+1,0),av,bm,w);

/// Exact bounded LCS length for two disjoint finite integer sequences (0..256 each).
/// Caller owns the region and its disjoint workspace; the two inputs remain unchanged.
/// Receipt s[0]=1 and s[1]=length on success, otherwise status 2/3 and length -1.
/// On failure only the two reserved receipt cells change; too-short receipt is unchanged.
/// The used m+2 workspace prefix is scratch; unused capacity is preserved.
/// Time O(n*m), additional workspace m+2 caller cells, no external IO.
fn std_diff_lcs_region_v1(s:ints,a:int,b:int,w:int,wcap:int,nm:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2?s:
    let n=nm<0 ? -1 : nm/1024 in
    let m=nm<0 ? -1 : nm%1024 in
    let status=std_diff_lcs_geometry_status_v1(ints_len(s),a,b,w,wcap,nm) in
    status!=1 ? ints_set(ints_set(s,0,status),1,-1) :
    let init=iterate(std_diff_lcs_zero_v1,std_diff_lcs_workspace_words_v1(m),s,w) in
    let bm=b*1024+m in
    let rows=iterate(std_diff_lcs_row_v1,n,init,a,bm,w) in
    ints_set(ints_set(rows,0,1),1,ints_get(rows,w+m,0));

// === end std/diff.gs ===

// === begin std/fmt.gs ===
// Canonical GS Standard Library: std/fmt (ABI v1)
// Deterministic integer/hex/base/padding/escaping/format primitives
// compatible with zero-libc native ELF64 compilation.

/// [cli text util] std fmt hex nibble. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_fmt_hex_nibble(n:int) -> int =
  n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (87 + n) : (0 - 1));

/// [cli text util] std fmt hex nibble upper. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_fmt_hex_nibble_upper(n:int) -> int =
  n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (55 + n) : (0 - 1));

/// Return ASCII magnitude digit at the positive scale, or -1 for a nonpositive scale.
fn std_fmt_dec_digit_at(val:int, pow10:int) -> int =
  pow10 > 0 ? (48 + std_abs((val / pow10) % 10)) : (0 - 1);

/// [cli text util] std fmt pad width. Params: (content_len, target_width). Returns: int (negative/non-zero signals contract error).
fn std_fmt_pad_width(content_len:int, target_width:int) -> int =
  target_width > content_len ? (target_width - std_max(0, content_len)) : 0;

/// [cli text util] std fmt needs json escape. Params: (ch). Returns: int (negative/non-zero signals contract error).
fn std_fmt_needs_json_escape(ch:int) -> int =
  ch == 34 || ch == 92 || (ch >= 0 && ch < 32) ? 1 : 0;

/// [cli text util] std fmt escape len. Params: (ch). Returns: int (negative/non-zero signals contract error).
fn std_fmt_escape_len(ch:int) -> int =
  ch == 34 || ch == 92 || ch == 8 || ch == 9 || ch == 10 || ch == 12 || ch == 13 ? 2 :
  ((ch >= 0 && ch < 32) ? 6 : 1);

/// [cli text util] std fmt csv needs quote. Params: (ch). Returns: int (negative/non-zero signals contract error).
fn std_fmt_csv_needs_quote(ch:int) -> int =
  ch == 44 || ch == 34 || ch == 10 || ch == 13 ? 1 : 0;

/// [cli text util] std fmt base64 padded len. Params: (raw_len). Returns: int (negative/non-zero signals contract error).
fn std_fmt_base64_padded_len(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (((raw_len + 2) / 3) * 4);

/// [cli text util] std fmt hex byte len. Params: (raw_len). Returns: int (negative/non-zero signals contract error).
fn std_fmt_hex_byte_len(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (raw_len * 2);

/// [cli text util] std fmt base valid. Params: (base). Returns: int (negative/non-zero signals contract error).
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
