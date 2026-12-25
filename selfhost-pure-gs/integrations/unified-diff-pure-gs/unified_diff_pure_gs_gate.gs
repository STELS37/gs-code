// Standalone Pure-GS Zero-Libc Unified Diff Parser & Safe Dry-Run Applier Gate
// Subsystem: selfhost-pure-gs/integrations/unified-diff-pure-gs/unified_diff_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : Source file (orig) byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..2047] : Unified diff patch byte buffer
//   s[2048..3071] : Committed dry-run output buffer (populated ONLY on atomic success)
//   s[3072..4095] : Staging output buffer (working copy during hunk application)
//   s[4096..4159] : State / parsed metadata / error code
//     4096 = err_code (0=OK,
//                      1=ERR_BAD_HEADER, 2=ERR_PATH_TRAVERSAL, 3=ERR_BOTH_DEV_NULL,
//                      4=ERR_BINARY_PATCH, 5=ERR_BAD_HUNK_HDR, 6=ERR_HUNK_OVERFLOW,
//                      7=ERR_HUNK_COUNT_MISMATCH, 8=ERR_HUNK_ORDER_OVERLAP,
//                      9=ERR_BAD_HUNK_PREFIX, 10=ERR_CONTEXT_MISMATCH,
//                      11=ERR_REMOVE_MISMATCH, 12=ERR_RANGE_OOB, 13=ERR_NO_HUNKS,
//                      14=ERR_BAD_NO_NEWLINE, 15=ERR_CREATE_NONEMPTY, 16=ERR_DELETE_LEFTOVER)
//     4097 = mode (0=modify, 1=create, 2=delete)
//     4098 = old_path_off, 4099 = old_path_len
//     4100 = new_path_off, 4101 = new_path_len
//     4102 = hunk_count
//     4103 = out_len
//     4104 = out_committed (0/1)
//     4105 = orig_lines
//     4106 = out_lines
//     4107 = old_no_eol (0/1)
//     4108 = new_no_eol (0/1)
//     4109 = added_lines
//     4110 = removed_lines
//     4111 = context_lines
//     4112 = cur_patch_pos
//     4113 = cur_orig_line (1-based cursor into orig)
//     4114 = cur_stage_len
//     4115 = prev_old_start
//     4116 = prev_old_count
//     4117 = cur_hunk_old_start
//     4118 = cur_hunk_old_count
//     4119 = cur_hunk_new_start
//     4120 = cur_hunk_new_count
//     4121 = seen_old
//     4122 = seen_new
//     4123 = prev_line_kind (0=none, 1=context, 2=remove, 3=add)
//     4124 = hunk_done (0/1)
//     4125 = line_end_pos
//     4126 = num_val
//     4127 = num_digits
//     4128 = num_ok
//     4129 = line_match_ok
//     4130 = seg_len
//     4131 = seg_dots
//     4132 = seg_all_dot
//     4133 = has_eol
//     4134 = copy_err
//     4135 = orig_len
//     4136 = patch_len
//     4137 = stop_flag
//     4138 = scan_pos
//     4139 = out_has_no_eol
//     4140 = cur_line_idx
//   s[4200..4455] : orig line table (up to 128 lines: off=4200+i*2, len=4201+i*2)
//   s[4500..4627] : Normalized old_path bytes (up to 128)
//   s[4628..4755] : Normalized new_path bytes (up to 128)
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, parse_ok, apply_ok, sec_ok, magic)
//   s[7944..7979] : Per-check PASS(1)/FAIL(0) flags for checks 1..36

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
fn orig_base() -> int =
  0;
fn patch_base() -> int =
  1024;
fn out_base() -> int =
  2048;
fn stage_base() -> int =
  3072;
fn max_buf() -> int =
  1024;
fn max_lines() -> int =
  64;
fn max_hunks() -> int =
  8;
fn max_path() -> int =
  128;

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int =
  ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints =
  ints_set(s, i, v);
fn b(s:ints, i:int) -> int =
  r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints =
  w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints =
  iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, b(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  n > 0 ?
  iterate(copy_step, n, s, src, dst) :
  s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 4096) == 0 ?
  w(s, 4096, code) :
  s;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ?
  1 :
  0;

// Byte equality helper against s[a..a+n) vs s[c..c+n) -> flag slot
fn eq_step(s:ints, i:int, a:int, c:int, flag:int) -> ints =
  b(s, a + i) == b(s, c + i) ?
  s :
  w(s, flag, 0);

fn bytes_eq_to_flag(s:ints, a:int, c:int, n:int, flag:int) -> ints =
  iterate(eq_step, n, w(s, flag, 1), a, c, flag);

// Reset working state for a new apply_unified_diff call
fn reset_state(s:ints, olen:int, plen:int) -> ints =
  let s1 = zero_range(s, 4096, 64) in
  let s2 = zero_range(s1, 4200, 256) in
  let s3 = zero_range(s2, 4500, 256) in
  let s4 = zero_range(s3, out_base(), 128) in
  let s5 = zero_range(s4, stage_base(), 128) in
  w(w(w(s5, 4135, olen), 4136, plen), 4113, 1);

// ---------------------------------------------------------------------------
// Line scanning helpers
// ---------------------------------------------------------------------------
// Scan for '\n' (10) in patch starting at s[4138], bounded by end. Result in s[4125].
fn find_nl_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 4137) in
  let pos = r(s, 4138) in
  (done != 0 || pos >= end) ?
  s :
  b(s, patch_base() + pos) == 10 ?
  w(w(s, 4125, pos), 4137, 1) :
  w(s, 4138, pos + 1);

fn find_patch_nl(s:ints, start:int, end:int) -> ints =
  let s1 = w(w(w(s, 4125, end), 4137, 0), 4138, start) in
  iterate(find_nl_step, end - start, s1, end);

// Index orig lines into s[4200..4455].
fn index_orig_step(s:ints, i:int, olen:int) -> ints =
  let cur_l = r(s, 4105) in
  let line_start = r(s, 4138) in
  let c = b(s, orig_base() + i) in
  r(s, 4096) != 0 ?
  s :
  c == 10 ?
  (
    cur_l >= max_lines() ? set_err(s, 6) :
    let off_slot = 4200 + cur_l * 2 in
    let s1 = w(w(s, off_slot, line_start), off_slot + 1, i - line_start) in
    w(w(s1, 4105, cur_l + 1), 4138, i + 1)
  ) :
  s;

fn index_orig_tail(s:ints, olen:int) -> ints =
  let line_start = r(s, 4138) in
  let cur_l = r(s, 4105) in
  (r(s, 4096) != 0 || line_start >= olen) ?
  s :
  cur_l >= max_lines() ?
  set_err(s, 6) :
  let off_slot = 4200 + cur_l * 2 in
  w(w(w(s, off_slot, line_start), off_slot + 1, olen - line_start), 4105, cur_l + 1);

fn index_orig(s:ints, olen:int) -> ints =
  olen <= 0 ?
  s :
  olen > max_buf() ?
  set_err(s, 6) :
  let s1 = w(w(s, 4105, 0), 4138, 0) in
  let s2 = iterate(index_orig_step, olen, s1, olen) in
  index_orig_tail(s2, olen);

// ---------------------------------------------------------------------------
// Security Guard: NUL & binary patch detection
// ---------------------------------------------------------------------------
fn check_nul_step(s:ints, i:int) -> ints =
  b(s, patch_base() + i) == 0 ?
  set_err(s, 4) :
  s;

fn match_lit12(s:ints, pos:int, end:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, c8:int, c9:int, c10:int, c11:int) -> int =
  (pos + 12 <= end &&
   b(s, pos) == c0 && b(s, pos + 1) == c1 && b(s, pos + 2) == c2 && b(s, pos + 3) == c3 &&
   b(s, pos + 4) == c4 && b(s, pos + 5) == c5 && b(s, pos + 6) == c6 && b(s, pos + 7) == c7 &&
   b(s, pos + 8) == c8 && b(s, pos + 9) == c9 && b(s, pos + 10) == c10 && b(s, pos + 11) == c11) ?
  1 :
  0;

// Detect "GIT binary p" or "Binary files" at start of any line
fn check_binary_line_step(s:ints, i:int, plen:int) -> ints =
  r(s, 4096) != 0 ?
  s :
  let at_bol = (i == 0 || b(s, patch_base() + i - 1) == 10) ?
  1 :
  0 in
  at_bol == 0 ?
  s :
  let p = patch_base() + i in
  let end = patch_base() + plen in
  let is_git_bin = match_lit12(s, p, end, 71, 73, 84, 32, 98, 105, 110, 97, 114, 121, 32, 112) in
  let is_bin_files = match_lit12(s, p, end, 66, 105, 110, 97, 114, 121, 32, 102, 105, 108, 101, 115) in
  (is_git_bin == 1 || is_bin_files == 1) ?
  set_err(s, 4) :
  s;

fn scan_binary_guards(s:ints, plen:int) -> ints =
  let s1 = iterate(check_nul_step, plen, s) in
  iterate(check_binary_line_step, plen, s1, plen);

// ---------------------------------------------------------------------------
// Security Guard: Path validation
// ---------------------------------------------------------------------------
// Check if slice s[p..p+n) equals "/dev/null" (9 bytes: 47,100,101,118,47,110,117,108,108)
fn is_dev_null(s:ints, p:int, n:int) -> int =
  (n == 9 &&
   b(s, p) == 47 && b(s, p + 1) == 100 && b(s, p + 2) == 101 && b(s, p + 3) == 118 &&
   b(s, p + 4) == 47 && b(s, p + 5) == 110 && b(s, p + 6) == 117 && b(s, p + 7) == 108 &&
   b(s, p + 8) == 108) ?
  1 :
  0;

// Validate normalized path at s[p..p+n) (reject leading '/', '\', NUL, empty, '..' segment)
fn check_path_step(s:ints, i:int, p:int) -> ints =
  r(s, 4096) != 0 ?
  s :
  let c = b(s, p + i) in
  (c == 0 || c == 92) ?
  set_err(s, 2) :
  c == 47 ?
  (
    let sl = r(s, 4130) in
    let sd = r(s, 4131) in
    let bad_seg = (sl == 2 && sd == 2) ? 1 : 0 in
    bad_seg == 1 ? set_err(s, 2) : w(w(s, 4130, 0), 4131, 0)
  ) :
  let sl = r(s, 4130) in
  let sd = r(s, 4131) in
  w(w(s, 4130, sl + 1), 4131, c == 46 ? (sd + 1) : sd);

fn check_path_tail(s:ints) -> ints =
  r(s, 4096) != 0 ?
  s :
  let sl = r(s, 4130) in
  let sd = r(s, 4131) in
  (sl == 2 && sd == 2) ?
  set_err(s, 2) :
  s;

fn validate_path(s:ints, p:int, n:int) -> ints =
  is_dev_null(s, p, n) == 1 ?
  s :
  (n <= 0 || n >= max_path()) ?
  set_err(s, 2) :
  b(s, p) == 47 ?
  set_err(s, 2) :
  let s1 = w(w(s, 4130, 0), 4131, 0) in
  let s2 = iterate(check_path_step, n, s1, p) in
  check_path_tail(s2);

// Parse path ending at '\t' (9) or end of line. Write normalized path (strip a/ or b/) to dst.
fn find_tab_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 4137) in
  let pos = r(s, 4138) in
  (done != 0 || pos >= end) ?
  s :
  b(s, pos) == 9 ?
  w(w(s, 4125, pos), 4137, 1) :
  w(s, 4138, pos + 1);

fn __l_1(s3:ints, n_off:int, dst:int, n_len:int, off_slot:int, len_slot:int) -> ints =
  r(s3, 4096) != 0 ?
  s3 :
  let s4 = copy_bytes(s3, n_off, dst, n_len) in
  w(w(s4, off_slot, dst), len_slot, n_len);
fn __l_2(s2:ints, start:int, prefix_char:int, dst:int, off_slot:int, len_slot:int) -> ints =
  let pend = r(s2, 4125) in
  let raw_len = pend - start in
  raw_len <= 0 ?
  set_err(s2, 1) :
  let is_null = is_dev_null(s2, start, raw_len) in
  let strip = (is_null == 0 && raw_len >= 2 && b(s2, start) == prefix_char && b(s2, start + 1) == 47) ?
  2 :
  0 in
  let n_off = start + strip in
  let n_len = raw_len - strip in
  __l_1(validate_path(s2, n_off, n_len), n_off, dst, n_len, off_slot, len_slot);
fn parse_header_path(s:ints, start:int, line_end:int, prefix_char:int, dst:int, len_slot:int, off_slot:int) -> ints =
  let s1 = w(w(w(s, 4125, line_end), 4137, 0), 4138, start) in
  __l_2(iterate(find_tab_step, line_end - start, s1, line_end), start, prefix_char, dst, off_slot, len_slot);

// Parse "--- <old>\n+++ <new>\n" header starting at s[4112]
fn __l_3(s4:ints, l2_end:int, plen:int) -> ints =
  r(s4, 4096) != 0 ?
  s4 :
  let old_null = is_dev_null(s4, 4500, r(s4, 4099)) in
  let new_null = is_dev_null(s4, 4628, r(s4, 4101)) in
  (old_null == 1 && new_null == 1) ?
  set_err(s4, 3) :
  let mode = old_null == 1 ?
  1 :
  (new_null == 1 ? 2 : 0) in
  let next_pos = l2_end < plen ?
  (l2_end + 1) :
  plen in
  w(w(s4, 4097, mode), 4112, next_pos);
fn __l_4(s3:ints, p2:int, plen:int) -> ints =
  let l2_end = r(s3, 4125) in
  __l_3(parse_header_path(s3, p2 + 4, patch_base() + l2_end, 98, 4628, 4101, 4100), l2_end, plen);
fn __l_5(s2:ints, l1_end:int, plen:int) -> ints =
  r(s2, 4096) != 0 ?
  s2 :
  let pos2 = l1_end + 1 in
  let p2 = patch_base() + pos2 in
  (pos2 + 4 > plen || b(s2, p2) != 43 || b(s2, p2 + 1) != 43 || b(s2, p2 + 2) != 43 || b(s2, p2 + 3) != 32) ?
  set_err(s2, 1) :
  __l_4(find_patch_nl(s2, pos2 + 4, plen), p2, plen);
fn __l_6(s1:ints, plen:int, p:int) -> ints =
  let l1_end = r(s1, 4125) in
  l1_end >= plen ?
  set_err(s1, 1) :
  __l_5(parse_header_path(s1, p + 4, patch_base() + l1_end, 97, 4500, 4099, 4098), l1_end, plen);
fn parse_file_headers(s:ints, plen:int) -> ints =
  let pos = r(s, 4112) in
  let p = patch_base() + pos in
  let end = patch_base() + plen in
  (pos + 4 > plen || b(s, p) != 45 || b(s, p + 1) != 45 || b(s, p + 2) != 45 || b(s, p + 3) != 32) ?
  set_err(s, 1) :
  __l_6(find_patch_nl(s, pos + 4, plen), plen, p);

// ---------------------------------------------------------------------------
// Hunk header parser: "@@ -old_start[,old_count] +new_start[,new_count] @@"
// ---------------------------------------------------------------------------
fn parse_uint_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 4137) in
  let pos = r(s, 4138) in
  (done != 0 || pos >= end) ?
  s :
  let c = b(s, pos) in
  is_digit(c) == 0 ?
  w(s, 4137, 1) :
  let d = r(s, 4127) in
  let v = r(s, 4126) in
  d >= 6 ?
  w(w(s, 4128, 0), 4137, 1) :
  w(w(w(s, 4126, v * 10 + (c - 48)), 4127, d + 1), 4138, pos + 1);

fn __l_7(s2:ints) -> ints =
  r(s2, 4127) == 0 ?
  w(s2, 4128, 0) :
  s2;
fn parse_uint(s:ints, start:int, end:int) -> ints =
  let s1 = w(w(w(w(w(s, 4126, 0), 4127, 0), 4128, 1), 4137, 0), 4138, start) in
  __l_7(iterate(parse_uint_step, end - start, s1, end));

fn __l_8(s4:ints, has_nc:int, pe:int, oc:int, os:int, ns:int) -> ints =
  (has_nc == 1 && r(s4, 4128) == 0) ?
  set_err(s4, 5) :
  let nc = r(s4, 4126) in
  let pos4 = r(s4, 4138) in
  (pos4 + 3 > pe || b(s4, pos4) != 32 || b(s4, pos4 + 1) != 64 || b(s4, pos4 + 2) != 64) ?
  set_err(s4, 5) :
  (oc > max_lines() || nc > max_lines() || os > max_lines() + 1 || ns > max_lines() + 1) ?
  set_err(s4, 6) :
  ((oc > 0 && os == 0) || (nc > 0 && ns == 0)) ?
  set_err(s4, 5) :
  w(w(w(w(s4, 4117, os), 4118, oc), 4119, ns), 4120, nc);
fn __l_9(s3:ints, pe:int, oc:int, os:int) -> ints =
  r(s3, 4128) == 0 ?
  set_err(s3, 5) :
  let ns = r(s3, 4126) in
  let pos3 = r(s3, 4138) in
  let has_nc = (pos3 < pe && b(s3, pos3) == 44) ?
  1 :
  0 in
  __l_8(has_nc == 1 ?
  parse_uint(s3, pos3 + 1, pe) :
  w(w(s3, 4126, 1), 4128, 1), has_nc, pe, oc, os, ns);
fn __l_10(s2:ints, has_oc:int, pe:int, os:int) -> ints =
  (has_oc == 1 && r(s2, 4128) == 0) ?
  set_err(s2, 5) :
  let oc = r(s2, 4126) in
  let pos2 = r(s2, 4138) in
  (pos2 + 2 > pe || b(s2, pos2) != 32 || b(s2, pos2 + 1) != 43) ?
  set_err(s2, 5) :
  __l_9(parse_uint(s2, pos2 + 2, pe), pe, oc, os);
fn __l_11(s1:ints, pe:int) -> ints =
  r(s1, 4128) == 0 ?
  set_err(s1, 5) :
  let os = r(s1, 4126) in
  let pos1 = r(s1, 4138) in
  let has_oc = (pos1 < pe && b(s1, pos1) == 44) ?
  1 :
  0 in
  __l_10(has_oc == 1 ?
  parse_uint(s1, pos1 + 1, pe) :
  w(w(s1, 4126, 1), 4128, 1), has_oc, pe, os);
fn parse_hunk_header(s:ints, start:int, line_end:int) -> ints =
  let p = patch_base() + start in
  let pe = patch_base() + line_end in
  (p + 5 > pe || b(s, p) != 64 || b(s, p + 1) != 64 || b(s, p + 2) != 32 || b(s, p + 3) != 45) ?
  set_err(s, 5) :
  __l_11(parse_uint(s, p + 4, pe), pe);

// ---------------------------------------------------------------------------
// Buffer & line comparison helpers for dry-run apply
// ---------------------------------------------------------------------------
fn append_stage_byte(s:ints, ch:int) -> ints =
  r(s, 4096) != 0 ?
  s :
  let slen = r(s, 4114) in
  slen >= max_buf() ?
  set_err(s, 6) :
  w(w(s, stage_base() + slen, ch & 255), 4114, slen + 1);

fn append_stage_bytes_step(s:ints, i:int, src:int) -> ints =
  append_stage_byte(s, b(s, src + i));

fn __l_12(s1:ints, add_nl:int) -> ints =
  add_nl == 1 ?
  append_stage_byte(s1, 10) :
  s1;
fn append_stage_slice(s:ints, src:int, n:int, add_nl:int) -> ints =
  __l_12(n > 0 ?
  iterate(append_stage_bytes_step, n, s, src) :
  s, add_nl);

// Check if orig line (1-based line_no) has a trailing '\n'
fn orig_line_has_nl(s:ints, line_no:int) -> int =
  let slot = 4200 + (line_no - 1) * 2 in
  let loff = r(s, slot) in
  let llen = r(s, slot + 1) in
  let olen = r(s, 4135) in
  (loff + llen < olen && b(s, orig_base() + loff + llen) == 10) ?
  1 :
  0;

// Copy orig line (1-based line_no) into stage buffer
fn copy_orig_line_to_stage_body(s:ints, line_no:int) -> ints =
  let slot = 4200 + (line_no - 1) * 2 in
  let loff = r(s, slot) in
  let llen = r(s, slot + 1) in
  let hnl = orig_line_has_nl(s, line_no) in
  append_stage_slice(s, orig_base() + loff, llen, hnl);

fn copy_orig_line_to_stage(s:ints, line_no:int) -> ints =
  (line_no < 1 || line_no > r(s, 4105)) ?
  set_err(s, 12) :
  copy_orig_line_to_stage_body(s, line_no);

// Copy prefix orig lines [cur_orig_line .. target_start)
fn __l_13(s1:ints, cur:int) -> ints =
  r(s1, 4096) != 0 ?
  s1 :
  w(s1, 4113, cur + 1);
fn copy_prefix_step_body(s:ints, cur:int) -> ints =
  __l_13(copy_orig_line_to_stage(s, cur), cur);

fn copy_prefix_step(s:ints, i:int, target_start:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4113) >= target_start) ?
  s :
  copy_prefix_step_body(s, r(s, 4113));

fn copy_prefix_lines(s:ints, target_start:int) -> ints =
  let cur = r(s, 4113) in
  target_start <= cur ?
  s :
  iterate(copy_prefix_step, target_start - cur, s, target_start);

// Compare patch line content s[p_off..p_off+p_len) with orig line (1-based line_no)
fn compare_orig_line_body(s:ints, line_no:int, p_off:int, p_len:int) -> ints =
  let slot = 4200 + (line_no - 1) * 2 in
  let loff = r(s, slot) in
  let llen = r(s, slot + 1) in
  llen != p_len ?
  w(s, 4129, 0) :
  llen == 0 ?
  w(s, 4129, 1) :
  bytes_eq_to_flag(s, orig_base() + loff, p_off, llen, 4129);

fn compare_orig_line(s:ints, line_no:int, p_off:int, p_len:int) -> ints =
  (line_no < 1 || line_no > r(s, 4105)) ?
  w(s, 4129, 0) :
  compare_orig_line_body(s, line_no, p_off, p_len);

// Remove trailing '\n' from stage buffer if present (for \ No newline on add/context)
fn strip_stage_trailing_nl(s:ints) -> ints =
  let slen = r(s, 4114) in
  (slen > 0 && b(s, stage_base() + slen - 1) == 10) ?
  w(s, 4114, slen - 1) :
  s;

// Check "\ No newline at end of file" (27 bytes starting with '\' + ' ')
fn is_no_newline_marker(s:ints, p:int, n:int) -> int =
  (n >= 12 &&
   b(s, p) == 92 && b(s, p + 1) == 32 && b(s, p + 2) == 78 && b(s, p + 3) == 111 &&
   b(s, p + 4) == 32 && b(s, p + 5) == 110 && b(s, p + 6) == 101 && b(s, p + 7) == 119 &&
   b(s, p + 8) == 108 && b(s, p + 9) == 105 && b(s, p + 10) == 110 && b(s, p + 11) == 101) ?
  1 :
  0;

// ---------------------------------------------------------------------------
// Apply a single hunk body line
// ---------------------------------------------------------------------------
fn __l_14(s2:ints, cur_l:int) -> ints =
  w(w(w(w(s2, 4113, cur_l + 1), 4121, r(s2, 4121) + 1), 4122, r(s2, 4122) + 1), 4123, 1);
fn __l_15(s1:ints, c_off:int, c_len:int, cur_l:int) -> ints =
  r(s1, 4129) == 0 ?
  set_err(s1, 10) :
  __l_14(append_stage_slice(s1, c_off, c_len, 1), cur_l);
fn apply_context_line(s:ints, c_off:int, c_len:int) -> ints =
  let cur_l = r(s, 4113) in
  __l_15(compare_orig_line(s, cur_l, c_off, c_len), c_off, c_len, cur_l);

fn __l_16(s1:ints, cur_l:int) -> ints =
  r(s1, 4129) == 0 ?
  set_err(s1, 11) :
  w(w(w(w(s1, 4113, cur_l + 1), 4121, r(s1, 4121) + 1), 4110, r(s1, 4110) + 1), 4123, 2);
fn apply_remove_line(s:ints, c_off:int, c_len:int) -> ints =
  let cur_l = r(s, 4113) in
  __l_16(compare_orig_line(s, cur_l, c_off, c_len), cur_l);

fn __l_17(s1:ints) -> ints =
  w(w(w(s1, 4122, r(s1, 4122) + 1), 4109, r(s1, 4109) + 1), 4123, 3);
fn apply_add_line(s:ints, c_off:int, c_len:int) -> ints =
  __l_17(append_stage_slice(s, c_off, c_len, 1));

fn apply_no_eol_line(s:ints) -> ints =
  let pk = r(s, 4123) in
  pk == 0 ?
  set_err(s, 14) :
  pk == 2 ?
  w(s, 4107, 1) :
  pk == 3 ?
  w(strip_stage_trailing_nl(s), 4108, 1) :
  w(w(strip_stage_trailing_nl(s), 4107, 1), 4108, 1);

fn __l_18(s1:ints) -> ints =
  r(s1, 4096) != 0 ?
  s1 :
  w(s1, 4111, r(s1, 4111) + 1);
fn hunk_ctx_checked(s:ints, c_off:int, c_len:int, need_old:int, need_new:int) -> ints =
  (need_old <= 0 || need_new <= 0) ?
  set_err(s, 7) :
  __l_18(apply_context_line(s, c_off, c_len));

fn hunk_rem_checked(s:ints, c_off:int, c_len:int, need_old:int) -> ints =
  need_old <= 0 ?
  set_err(s, 7) :
  apply_remove_line(s, c_off, c_len);

fn hunk_add_checked(s:ints, c_off:int, c_len:int, need_new:int) -> ints =
  need_new <= 0 ?
  set_err(s, 7) :
  apply_add_line(s, c_off, c_len);

fn hunk_dispatch_line(s:ints, p:int, l_len:int, next_pos:int, plen:int) -> ints =
  let c0 = b(s, p) in
  let need_old = r(s, 4118) - r(s, 4121) in
  let need_new = r(s, 4120) - r(s, 4122) in
  c0 == 92 ?
  (is_no_newline_marker(s, p, l_len) == 1 ? apply_no_eol_line(s) : set_err(s, 14)) :
  (need_old == 0 && need_new == 0) ?
  ((l_len == 0 && next_pos >= plen) ? w(s, 4124, 1) : set_err(s, 7)) :
  c0 == 32 ?
  hunk_ctx_checked(s, p + 1, l_len - 1, need_old, need_new) :
  c0 == 45 ?
  hunk_rem_checked(s, p + 1, l_len - 1, need_old) :
  c0 == 43 ?
  hunk_add_checked(s, p + 1, l_len - 1, need_new) :
  set_err(s, 9);

fn __l_19(s1:ints, pos:int, plen:int, p:int) -> ints =
  let l_end = r(s1, 4125) in
  let l_len = l_end - pos in
  let next_pos = l_end < plen ?
  (l_end + 1) :
  plen in
  let s2 = w(s1, 4112, next_pos) in
  hunk_dispatch_line(s2, p, l_len, next_pos, plen);
fn hunk_line_step_body(s:ints, pos:int, plen:int) -> ints =
  let p = patch_base() + pos in
  __l_19(find_patch_nl(s, pos, plen), pos, plen, p);

fn hunk_line_step_check(s:ints, pos:int, plen:int) -> ints =
  let p = patch_base() + pos in
  (b(s, p) == 64 && pos + 1 < plen && b(s, p + 1) == 64) ?
  w(s, 4124, 1) :
  hunk_line_step_body(s, pos, plen);

fn hunk_line_step(s:ints, i:int, plen:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4124) != 0) ?
  s :
  r(s, 4112) >= plen ?
  w(s, 4124, 1) :
  hunk_line_step_check(s, r(s, 4112), plen);

// Process one hunk starting at s[4112]
fn __l_20(s5:ints, os:int, oc:int, hc:int) -> ints =
  r(s5, 4096) != 0 ?
  s5 :
  (r(s5, 4121) != r(s5, 4118) || r(s5, 4122) != r(s5, 4120)) ?
  set_err(s5, 7) :
  w(w(w(s5, 4115, os), 4116, oc), 4102, hc + 1);
fn __l_21(s4:ints, oc:int, plen:int, os:int, hc:int) -> ints =
  let max_iter = oc + r(s4, 4120) + 4 in
  __l_20(iterate(hunk_line_step, max_iter, s4, plen), os, oc, hc);
fn __l_22(s3:ints, next_pos:int, oc:int, plen:int, os:int, hc:int) -> ints =
  r(s3, 4096) != 0 ?
  s3 :
  __l_21(w(w(w(w(w(s3, 4112, next_pos), 4121, 0), 4122, 0), 4123, 0), 4124, 0), oc, plen, os, hc);
fn process_one_hunk_exec(s:ints, pos:int, l_end:int, plen:int) -> ints =
  let os = r(s, 4117) in
  let oc = r(s, 4118) in
  let hc = r(s, 4102) in
  let next_pos = l_end < plen ?
  (l_end + 1) :
  plen in
  let copy_target = oc == 0 ?
  (os + 1) :
  os in
  __l_22(copy_prefix_lines(s, copy_target), next_pos, oc, plen, os, hc);

fn process_one_hunk_validate(s:ints, pos:int, l_end:int, plen:int) -> ints =
  let os = r(s, 4117) in
  let oc = r(s, 4118) in
  let hc = r(s, 4102) in
  let prev_os = r(s, 4115) in
  let prev_oc = r(s, 4116) in
  let min_next = hc == 0 ?
  0 :
  (prev_oc == 0 ? (prev_os + 1) : (prev_os + prev_oc)) in
  let orig_lines = r(s, 4105) in
  let mode = r(s, 4097) in
  hc >= max_hunks() ?
  set_err(s, 6) :
  (hc > 0 && os < min_next) ?
  set_err(s, 8) :
  (mode == 1 && (orig_lines > 0 || oc > 0)) ?
  set_err(s, 15) :
  (mode == 2 && r(s, 4120) > 0) ?
  set_err(s, 16) :
  (os + oc - 1 > orig_lines && oc > 0) ?
  set_err(s, 12) :
  (oc == 0 && os > orig_lines) ?
  set_err(s, 12) :
  process_one_hunk_exec(s, pos, l_end, plen);

fn __l_23(s2:ints, pos:int, l_end:int, plen:int) -> ints =
  r(s2, 4096) != 0 ?
  s2 :
  process_one_hunk_validate(s2, pos, l_end, plen);
fn __l_24(s1:ints, pos:int, plen:int) -> ints =
  let l_end = r(s1, 4125) in
  __l_23(parse_hunk_header(s1, pos, l_end), pos, l_end, plen);
fn process_one_hunk_body(s:ints, pos:int, plen:int) -> ints =
  let p = patch_base() + pos in
  (pos + 2 > plen || b(s, p) != 64 || b(s, p + 1) != 64) ?
  set_err(s, 5) :
  __l_24(find_patch_nl(s, pos, plen), pos, plen);

fn process_one_hunk(s:ints, i:int, plen:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4112) >= plen) ?
  s :
  process_one_hunk_body(s, r(s, 4112), plen);

// Copy remaining tail lines after the last hunk
fn copy_tail_lines(s:ints) -> ints =
  r(s, 4096) != 0 ?
  s :
  let cur = r(s, 4113) in
  let orig_lines = r(s, 4105) in
  cur > orig_lines ?
  s :
  iterate(copy_prefix_step, orig_lines - cur + 1, s, orig_lines + 1);

// Count output lines in stage buffer
fn count_out_lines_step(s:ints, i:int, slen:int) -> ints =
  b(s, stage_base() + i) == 10 ?
  w(s, 4106, r(s, 4106) + 1) :
  s;

fn __l_25(s1:ints, slen:int) -> ints =
  b(s1, stage_base() + slen - 1) == 10 ?
  s1 :
  w(s1, 4106, r(s1, 4106) + 1);
fn count_out_lines(s:ints) -> ints =
  let slen = r(s, 4114) in
  slen == 0 ?
  w(s, 4106, 0) :
  __l_25(iterate(count_out_lines_step, slen, w(s, 4106, 0), slen), slen);

// Atomic commit: copy stage -> out ONLY if err_code == 0, else zero out
fn atomic_commit(s:ints) -> ints =
  r(s, 4096) != 0 ?
  w(w(zero_range(s, out_base(), 128), 4103, 0), 4104, 0) :
  let slen = r(s, 4114) in
  let s1 = copy_bytes(s, stage_base(), out_base(), slen) in
  let s2 = count_out_lines(s1) in
  w(w(s2, 4103, slen), 4104, 1);

// Top-level unified diff parse + dry-run apply
fn __l_26(s6:ints) -> ints =
  let s7 = (r(s6, 4097) == 2 && r(s6, 4114) != 0) ?
  set_err(s6, 16) :
  s6 in
  atomic_commit(s7);
fn __l_27(s5:ints) -> ints =
  r(s5, 4096) != 0 ?
  atomic_commit(s5) :
  r(s5, 4102) == 0 ?
  atomic_commit(set_err(s5, 13)) :
  __l_26(copy_tail_lines(s5));
fn __l_28(s4:ints, plen:int) -> ints =
  r(s4, 4096) != 0 ?
  atomic_commit(s4) :
  __l_27(iterate(process_one_hunk, max_hunks() + 1, s4, plen));
fn __l_29(s3:ints, plen:int) -> ints =
  r(s3, 4096) != 0 ?
  atomic_commit(s3) :
  __l_28(parse_file_headers(s3, plen), plen);
fn __l_30(s2:ints, olen:int, plen:int) -> ints =
  r(s2, 4096) != 0 ?
  atomic_commit(s2) :
  __l_29(index_orig(s2, olen), plen);
fn apply_unified_diff(s:ints, olen:int, plen:int) -> ints =
  let s1 = reset_state(s, olen, plen) in
  __l_30(scan_binary_guards(s1, plen), olen, plen);

// ---------------------------------------------------------------------------
// Test helper primitives (write compact byte sequences cleanly)
// ---------------------------------------------------------------------------
fn w4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

fn w8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  w4(w4(s, off, c0, c1, c2, c3), off + 4, c4, c5, c6, c7);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) + ok in
  let total = r(s, 7938) + 1 in
  let lf = ok == 1 ?
  r(s, 7939) :
  idx in
  w(w(w(w(s, 7943 + idx, ok), 7937, passed), 7938, total), 7939, lf);

// Common header builders
// "--- a/f.txt\n+++ b/f.txt\n" (24 bytes)
fn put_hdr_std(s:ints, off:int) -> ints =
  let s1 = w8(s, off, 45, 45, 45, 32, 97, 47, 102, 46) in
  let s2 = w8(s1, off + 8, 116, 120, 116, 10, 43, 43, 43, 32) in
  w8(s2, off + 16, 98, 47, 102, 46, 116, 120, 116, 10);

// "a\nb\nc\n" (6 bytes)
fn put_orig_abc(s:ints) -> ints =
  w4(w(w(s, 4, 99), 5, 10), 0, 97, 10, 98, 10);

// Check helper: out[0..n) matches expected at s[e_off..e_off+n)
fn check_out_eq_step(s:ints, i:int, e_off:int) -> ints =
  b(s, out_base() + i) == b(s, e_off + i) ?
  s :
  w(s, 4129, 0);

// Build literal in scratch 4800..4927
fn put_no_nl(s:ints, off:int) -> ints =
  let s1 = w8(s, off, 92, 32, 78, 111, 32, 110, 101, 119) in
  let s2 = w8(s1, off + 8, 108, 105, 110, 101, 32, 97, 116, 32) in
  let s3 = w8(s2, off + 16, 101, 110, 100, 32, 111, 102, 32, 102) in
  w4(s3, off + 24, 105, 108, 101, 10);

// ---------------------------------------------------------------------------
// Group A: Parse & Header / Hunk Parsing (Checks 1..12)
// ---------------------------------------------------------------------------
// 1: Valid --- a/f.txt / +++ b/f.txt header stripping
fn __l_31(a:ints) -> ints =
  let ok = (r(a, 4096) == 0 && r(a, 4097) == 0 && r(a, 4099) == 5 && r(a, 4101) == 5 && b(a, 4500) == 102 && b(a, 4628) == 102) ?
  1 :
  0 in
  rec(a, 1, ok);
fn chk_01(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 50, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 50, 44, 49, 32, 64, 64, 10) in
  let p3 = w4(w(w(p2, patch_base() + 44, 66), patch_base() + 45, 10), patch_base() + 40, 45, 98, 10, 43) in
  __l_31(apply_unified_diff(p3, 6, 46));

// 2: Header with optional \t timestamp stripped
fn __l_32(a:ints) -> ints =
  rec(a, 2, (r(a, 4096) == 0 && r(a, 4099) == 5 && r(a, 4101) == 5) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 97, 47, 102, 46) in
  let p2 = w8(p1, patch_base() + 8, 116, 120, 116, 9, 50, 48, 50, 54) in
  let p3 = w8(p2, patch_base() + 16, 10, 43, 43, 43, 32, 98, 47, 102) in
  let p4 = w8(p3, patch_base() + 24, 46, 116, 120, 116, 9, 50, 48, 50) in
  let p5 = w(w(p4, patch_base() + 32, 55), patch_base() + 33, 10) in
  let p6 = w8(p5, patch_base() + 34, 64, 64, 32, 45, 50, 44, 49, 32) in
  let p7 = w8(p6, patch_base() + 42, 43, 50, 44, 49, 32, 64, 64, 10) in
  let p8 = w4(w(w(p7, patch_base() + 54, 66), patch_base() + 55, 10), patch_base() + 50, 45, 98, 10, 43) in
  __l_32(apply_unified_diff(p8, 6, 56));

// 3: Create mode --- /dev/null +++ b/n.txt
fn __l_33(a:ints) -> ints =
  rec(a, 3, (r(a, 4096) == 0 && r(a, 4097) == 1 && r(a, 4103) == 3 && r(a, 4104) == 1) ? 1 : 0);
fn chk_03(s:ints) -> ints =
  let p1 = w8(s, patch_base(), 45, 45, 45, 32, 47, 100, 101, 118) in
  let p2 = w8(p1, patch_base() + 8, 47, 110, 117, 108, 108, 10, 43, 43) in
  let p3 = w8(p2, patch_base() + 16, 43, 32, 98, 47, 110, 46, 116, 120) in
  let p4 = w(w(p3, patch_base() + 24, 116), patch_base() + 25, 10) in
  let p5 = w8(p4, patch_base() + 26, 64, 64, 32, 45, 48, 44, 48, 32) in
  let p6 = w8(p5, patch_base() + 34, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p7 = w4(p6, patch_base() + 42, 43, 104, 105, 10) in
  __l_33(apply_unified_diff(p7, 0, 46));

// 4: Delete mode --- a/o.txt +++ /dev/null
fn __l_34(a:ints) -> ints =
  rec(a, 4, (r(a, 4096) == 0 && r(a, 4097) == 2 && r(a, 4103) == 0 && r(a, 4104) == 1) ? 1 : 0);
fn chk_04(s:ints) -> ints =
  let p0 = w(w(s, 0, 120), 1, 10) in
  let p1 = w8(p0, patch_base(), 45, 45, 45, 32, 97, 47, 111, 46) in
  let p2 = w8(p1, patch_base() + 8, 116, 120, 116, 10, 43, 43, 43, 32) in
  let p3 = w8(p2, patch_base() + 16, 47, 100, 101, 118, 47, 110, 117, 108) in
  let p4 = w(w(p3, patch_base() + 24, 108), patch_base() + 25, 10) in
  let p5 = w8(p4, patch_base() + 26, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p6 = w8(p5, patch_base() + 34, 43, 48, 44, 48, 32, 64, 64, 10) in
  let p7 = w4(p6, patch_base() + 42, 45, 120, 10, 0) in
  __l_34(apply_unified_diff(p7, 2, 45));

// 5: Reject both /dev/null
fn __l_35(a:ints) -> ints =
  rec(a, 5, (r(a, 4096) == 3 && r(a, 4104) == 0) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  let p1 = w8(s, patch_base(), 45, 45, 45, 32, 47, 100, 101, 118) in
  let p2 = w8(p1, patch_base() + 8, 47, 110, 117, 108, 108, 10, 43, 43) in
  let p3 = w8(p2, patch_base() + 16, 43, 32, 47, 100, 101, 118, 47, 110) in
  let p4 = w4(p3, patch_base() + 24, 117, 108, 108, 10) in
  __l_35(apply_unified_diff(p4, 0, 28));

// 6: Reject missing --- / +++ header
fn __l_36(a:ints) -> ints =
  rec(a, 6, (r(a, 4096) == 1 && r(a, 4104) == 0) ? 1 : 0);
fn chk_06(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 8, 43, 49, 44, 49, 32, 64, 64, 10) in
  __l_36(apply_unified_diff(p2, 6, 16));

// 7: Valid hunk header @@ -2,2 +2,2 @@ exact parsed values
fn __l_37(a:ints) -> ints =
  let ok = (r(a, 4096) == 0 && r(a, 4117) == 2 && r(a, 4118) == 2 && r(a, 4119) == 2 && r(a, 4120) == 2 && r(a, 4102) == 1) ?
  1 :
  0 in
  rec(a, 7, ok);
fn chk_07(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 50, 44, 50, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 50, 44, 50, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 32, 98, 10, 45, 99, 10, 43, 67) in
  let p4 = w(p3, patch_base() + 48, 10) in
  __l_37(apply_unified_diff(p4, 6, 49));

// 8: Omitted hunk counts @@ -1 +1 @@ default to 1
fn __l_38(a:ints) -> ints =
  rec(a, 8, (r(a, 4096) == 0 && r(a, 4118) == 1 && r(a, 4120) == 1 && b(a, out_base()) == 65) ? 1 : 0);
fn chk_08(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 32, 43, 49) in
  let p2 = w8(p1, patch_base() + 32, 32, 64, 64, 10, 45, 97, 10, 43) in
  let p3 = w(w(p2, patch_base() + 40, 65), patch_base() + 41, 10) in
  __l_38(apply_unified_diff(p3, 6, 42));

// 9: Hunk header with trailing context text "@@ -1,1 +1,1 @@ fn x"
fn __l_39(a:ints) -> ints =
  rec(a, 9, (r(a, 4096) == 0 && r(a, 4104) == 1 && b(a, out_base()) == 65) ? 1 : 0);
fn chk_09(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 32, 64, 64, 32) in
  let p3 = w8(p2, patch_base() + 40, 102, 110, 32, 120, 10, 45, 97, 10) in
  let p4 = w4(p3, patch_base() + 48, 43, 65, 10, 0) in
  __l_39(apply_unified_diff(p4, 6, 51));

// 10: Reject malformed hunk header (missing closing @@)
fn __l_40(a:ints) -> ints =
  rec(a, 10, (r(a, 4096) == 5 && r(a, 4104) == 0) ? 1 : 0);
fn chk_10(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 10, 45, 97, 10) in
  __l_40(apply_unified_diff(p2, 6, 40));

// 11: Exact line counters (context=1, remove=1, add=2)
fn __l_41(a:ints) -> ints =
  let ok = (r(a, 4096) == 0 && r(a, 4111) == 1 && r(a, 4110) == 1 && r(a, 4109) == 2 && r(a, 4106) == 4) ?
  1 :
  0 in
  rec(a, 11, ok);
fn chk_11(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 50, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 51, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 32, 97, 10, 45, 98, 10, 43, 88) in
  let p4 = w4(p3, patch_base() + 48, 10, 43, 89, 10) in
  __l_41(apply_unified_diff(p4, 6, 52));

// 12: "\ No newline at end of file" on both old & new does not change counts
fn __l_42(a:ints) -> ints =
  let ok = (r(a, 4096) == 0 && r(a, 4107) == 1 && r(a, 4108) == 1 && r(a, 4103) == 1 && b(a, out_base()) == 65) ?
  1 :
  0 in
  rec(a, 12, ok);
fn chk_12(s:ints) -> ints =
  let p = put_hdr_std(w(s, 0, 97), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p3 = w4(p2, patch_base() + 40, 45, 97, 10, 0) in
  let p4 = put_no_nl(p3, patch_base() + 43) in
  let p5 = w4(p4, patch_base() + 71, 43, 65, 10, 0) in
  let p6 = put_no_nl(p5, patch_base() + 74) in
  __l_42(apply_unified_diff(p6, 1, 102));

// ---------------------------------------------------------------------------
// Group B: Safe Dry-Run Apply & Atomicity (Checks 13..24)
// ---------------------------------------------------------------------------
// 13: Single-hunk replace exact output "a\nB\nc\n"
fn __l_43(a2:ints) -> ints =
  rec(a2, 13, (r(a2, 4096) == 0 && r(a2, 4103) == 6 && r(a2, 4104) == 1 && r(a2, 4129) == 1) ? 1 : 0);
fn chk_13(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 50, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 50, 44, 49, 32, 64, 64, 10) in
  let p3 = w4(w(w(p2, patch_base() + 44, 66), patch_base() + 45, 10), patch_base() + 40, 45, 98, 10, 43) in
  let a = apply_unified_diff(p3, 6, 46) in
  let e = w4(w(w(a, 4804, 99), 4805, 10), 4800, 97, 10, 66, 10) in
  __l_43(iterate(check_out_eq_step, 6, w(e, 4129, 1), 4800));

// 14: Pure insertion hunk (old_count=0, new_count=2)
fn __l_44(a2:ints) -> ints =
  rec(a2, 14, (r(a2, 4096) == 0 && r(a2, 4103) == 10 && r(a2, 4129) == 1) ? 1 : 0);
fn chk_14(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 48, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 50, 44, 50, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 43, 88, 10, 43, 89, 10, 0, 0) in
  let a = apply_unified_diff(p3, 6, 46) in
  let e = w8(a, 4800, 97, 10, 88, 10, 89, 10, 98, 10) in
  let e2 = w(w(e, 4808, 99), 4809, 10) in
  __l_44(iterate(check_out_eq_step, 10, w(e2, 4129, 1), 4800));

// 15: Pure deletion hunk (old_count=2, new_count=0)
fn __l_45(a:ints) -> ints =
  rec(a, 15, (r(a, 4096) == 0 && r(a, 4103) == 2 && b(a, out_base()) == 99 && b(a, out_base() + 1) == 10) ? 1 : 0);
fn chk_15(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 50, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 48, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 45, 97, 10, 45, 98, 10, 0, 0) in
  __l_45(apply_unified_diff(p3, 6, 46));

// 16: Multi-hunk patch (2 ascending non-overlapping hunks)
fn __l_46(a2:ints) -> ints =
  rec(a2, 16, (r(a2, 4096) == 0 && r(a2, 4102) == 2 && r(a2, 4103) == 6 && r(a2, 4129) == 1) ? 1 : 0);
fn chk_16(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 45, 97, 10, 43, 65, 10, 64, 64) in
  let p4 = w8(p3, patch_base() + 48, 32, 45, 51, 44, 49, 32, 43, 51) in
  let p5 = w8(p4, patch_base() + 56, 44, 49, 32, 64, 64, 10, 45, 99) in
  let p6 = w4(p5, patch_base() + 64, 10, 43, 67, 10) in
  let a = apply_unified_diff(p6, 6, 68) in
  let e = w4(w(w(a, 4804, 67), 4805, 10), 4800, 65, 10, 98, 10) in
  __l_46(iterate(check_out_eq_step, 6, w(e, 4129, 1), 4800));

// 17: Create file reject when orig is non-empty (ERR_CREATE_NONEMPTY=15)
fn __l_47(a:ints) -> ints =
  rec(a, 17, (r(a, 4096) == 15 && r(a, 4104) == 0) ? 1 : 0);
fn chk_17(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 47, 100, 101, 118) in
  let p2 = w8(p1, patch_base() + 8, 47, 110, 117, 108, 108, 10, 43, 43) in
  let p3 = w8(p2, patch_base() + 16, 43, 32, 98, 47, 110, 46, 116, 120) in
  let p4 = w(w(p3, patch_base() + 24, 116), patch_base() + 25, 10) in
  let p5 = w8(p4, patch_base() + 26, 64, 64, 32, 45, 48, 44, 48, 32) in
  let p6 = w8(p5, patch_base() + 34, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p7 = w4(p6, patch_base() + 42, 43, 104, 105, 10) in
  __l_47(apply_unified_diff(p7, 6, 46));

// 18: Delete file reject when orig has leftover lines (ERR_DELETE_LEFTOVER=16)
fn __l_48(a:ints) -> ints =
  rec(a, 18, (r(a, 4096) == 16 && r(a, 4104) == 0) ? 1 : 0);
fn chk_18(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 97, 47, 111, 46) in
  let p2 = w8(p1, patch_base() + 8, 116, 120, 116, 10, 43, 43, 43, 32) in
  let p3 = w8(p2, patch_base() + 16, 47, 100, 101, 118, 47, 110, 117, 108) in
  let p4 = w(w(p3, patch_base() + 24, 108), patch_base() + 25, 10) in
  let p5 = w8(p4, patch_base() + 26, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p6 = w8(p5, patch_base() + 34, 43, 48, 44, 48, 32, 64, 64, 10) in
  let p7 = w4(p6, patch_base() + 42, 45, 97, 10, 0) in
  __l_48(apply_unified_diff(p7, 6, 45));

// 19: Patch adding final newline (old_no_eol=1, new_no_eol=0)
fn __l_49(a:ints) -> ints =
  rec(a, 19, (r(a, 4096) == 0 && r(a, 4107) == 1 && r(a, 4108) == 0 && r(a, 4103) == 2 && b(a, out_base() + 1) == 10) ? 1 : 0);
fn chk_19(s:ints) -> ints =
  let p = put_hdr_std(w(s, 0, 97), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p3 = w4(p2, patch_base() + 40, 45, 97, 10, 0) in
  let p4 = put_no_nl(p3, patch_base() + 43) in
  let p5 = w4(p4, patch_base() + 71, 43, 65, 10, 0) in
  __l_49(apply_unified_diff(p5, 1, 74));

// 20: Patch removing final newline (old_no_eol=0, new_no_eol=1)
fn __l_50(a:ints) -> ints =
  rec(a, 20, (r(a, 4096) == 0 && r(a, 4107) == 0 && r(a, 4108) == 1 && r(a, 4103) == 1 && b(a, out_base()) == 65) ? 1 : 0);
fn chk_20(s:ints) -> ints =
  let p = put_hdr_std(w(w(s, 0, 97), 1, 10), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 45, 97, 10, 43, 65, 10, 0, 0) in
  let p4 = put_no_nl(p3, patch_base() + 46) in
  __l_50(apply_unified_diff(p4, 2, 74));

// 21: Conflict on context line mismatch fails closed
fn __l_51(a:ints) -> ints =
  rec(a, 21, (r(a, 4096) == 10 && r(a, 4104) == 0 && r(a, 4103) == 0) ? 1 : 0);
fn chk_21(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 50, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 50, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 32, 122, 10, 45, 98, 10, 43, 66) in
  let p4 = w(p3, patch_base() + 48, 10) in
  __l_51(apply_unified_diff(p4, 6, 49));

// 22: Conflict on removed line mismatch fails closed
fn __l_52(a:ints) -> ints =
  rec(a, 22, (r(a, 4096) == 11 && r(a, 4104) == 0 && r(a, 4103) == 0) ? 1 : 0);
fn chk_22(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 50, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 50, 44, 49, 32, 64, 64, 10) in
  let p3 = w4(w(w(p2, patch_base() + 44, 66), patch_base() + 45, 10), patch_base() + 40, 45, 122, 10, 43) in
  __l_52(apply_unified_diff(p3, 6, 46));

// 23: Conflict on hunk offset past EOF fails closed
fn __l_53(a:ints) -> ints =
  rec(a, 23, (r(a, 4096) == 12 && r(a, 4104) == 0) ? 1 : 0);
fn chk_23(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 57, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 57, 44, 49, 32, 64, 64, 10) in
  let p3 = w4(w(w(p2, patch_base() + 44, 66), patch_base() + 45, 10), patch_base() + 40, 45, 98, 10, 43) in
  __l_53(apply_unified_diff(p3, 6, 46));

// 24: Atomic rollback when hunk 1 succeeds and hunk 2 conflicts
fn __l_54(a:ints) -> ints =
  rec(a, 24, (r(a, 4096) == 11 && r(a, 4104) == 0 && r(a, 4103) == 0 && b(a, out_base()) == 0) ? 1 : 0);
fn chk_24(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 49, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 45, 97, 10, 43, 65, 10, 64, 64) in
  let p4 = w8(p3, patch_base() + 48, 32, 45, 51, 44, 49, 32, 43, 51) in
  let p5 = w8(p4, patch_base() + 56, 44, 49, 32, 64, 64, 10, 45, 122) in
  let p6 = w4(p5, patch_base() + 64, 10, 43, 67, 10) in
  __l_54(apply_unified_diff(p6, 6, 68));

// ---------------------------------------------------------------------------
// Group C: Security Guards (Checks 25..36)
// ---------------------------------------------------------------------------
// 25: Reject path traversal "../etc/p"
fn __l_55(a:ints) -> ints =
  rec(a, 25, (r(a, 4096) == 2 && r(a, 4104) == 0) ? 1 : 0);
fn chk_25(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 46, 46, 47, 101) in
  let p2 = w8(p1, patch_base() + 8, 116, 99, 47, 112, 10, 43, 43, 43) in
  let p3 = w8(p2, patch_base() + 16, 32, 98, 47, 102, 46, 116, 120, 116) in
  let p4 = w(p3, patch_base() + 24, 10) in
  __l_55(apply_unified_diff(p4, 6, 25));

// 26: Reject nested traversal "a/x/../../y"
fn __l_56(a:ints) -> ints =
  rec(a, 26, (r(a, 4096) == 2 && r(a, 4104) == 0) ? 1 : 0);
fn chk_26(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 97, 47, 120, 47) in
  let p2 = w8(p1, patch_base() + 8, 46, 46, 47, 46, 46, 47, 121, 10) in
  let p3 = w8(p2, patch_base() + 16, 43, 43, 43, 32, 98, 47, 121, 10) in
  __l_56(apply_unified_diff(p3, 6, 24));

// 27: Reject trailing ".." segment "a/x/.."
fn __l_57(a:ints) -> ints =
  rec(a, 27, (r(a, 4096) == 2 && r(a, 4104) == 0) ? 1 : 0);
fn chk_27(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 97, 47, 120, 47) in
  let p2 = w8(p1, patch_base() + 8, 46, 46, 10, 43, 43, 43, 32, 98) in
  let p3 = w4(p2, patch_base() + 16, 47, 120, 10, 0) in
  __l_57(apply_unified_diff(p3, 6, 19));

// 28: Reject leading '/' absolute path "--- /etc/passwd"
fn __l_58(a:ints) -> ints =
  rec(a, 28, (r(a, 4096) == 2 && r(a, 4104) == 0) ? 1 : 0);
fn chk_28(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 47, 101, 116, 99) in
  let p2 = w8(p1, patch_base() + 8, 47, 112, 97, 115, 115, 119, 100, 10) in
  let p3 = w8(p2, patch_base() + 16, 43, 43, 43, 32, 98, 47, 102, 10) in
  __l_58(apply_unified_diff(p3, 6, 24));

// 29: Reject backslash '\' in path
fn __l_59(a:ints) -> ints =
  rec(a, 29, (r(a, 4096) == 2 && r(a, 4104) == 0) ? 1 : 0);
fn chk_29(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 45, 45, 45, 32, 97, 47, 120, 92) in
  let p2 = w8(p1, patch_base() + 8, 121, 10, 43, 43, 43, 32, 98, 47) in
  let p3 = w4(p2, patch_base() + 16, 120, 10, 0, 0) in
  __l_59(apply_unified_diff(p3, 6, 18));

// 30: Reject NUL byte inside patch
fn __l_60(a:ints) -> ints =
  rec(a, 30, (r(a, 4096) == 4 && r(a, 4104) == 0) ? 1 : 0);
fn chk_30(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w(p, patch_base() + 10, 0) in
  __l_60(apply_unified_diff(p1, 6, 24));

// 31: Reject "GIT binary patch"
fn __l_61(a:ints) -> ints =
  rec(a, 31, (r(a, 4096) == 4 && r(a, 4104) == 0) ? 1 : 0);
fn chk_31(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 71, 73, 84, 32, 98, 105, 110, 97) in
  let p2 = w8(p1, patch_base() + 32, 114, 121, 32, 112, 97, 116, 99, 104) in
  let p3 = w(p2, patch_base() + 40, 10) in
  __l_61(apply_unified_diff(p3, 6, 41));

// 32: Reject "Binary files a/x and b/x differ"
fn __l_62(a:ints) -> ints =
  rec(a, 32, (r(a, 4096) == 4 && r(a, 4104) == 0) ? 1 : 0);
fn chk_32(s:ints) -> ints =
  let p1 = w8(put_orig_abc(s), patch_base(), 66, 105, 110, 97, 114, 121, 32, 102) in
  let p2 = w8(p1, patch_base() + 8, 105, 108, 101, 115, 32, 97, 47, 120) in
  __l_62(apply_unified_diff(p2, 6, 16));

// 33: Reject malformed hunk count mismatch (claims -1,2 +1,2 but only 1 remove + 1 add)
fn __l_63(a:ints) -> ints =
  rec(a, 33, (r(a, 4096) == 7 && r(a, 4104) == 0) ? 1 : 0);
fn chk_33(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 50, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 50, 32, 64, 64, 10) in
  let p3 = w4(w(w(p2, patch_base() + 44, 65), patch_base() + 45, 10), patch_base() + 40, 45, 97, 10, 43) in
  __l_63(apply_unified_diff(p3, 6, 46));

// 34: Reject overlapping hunks (-1,2 then -2,1)
fn __l_64(a:ints) -> ints =
  rec(a, 34, (r(a, 4096) == 8 && r(a, 4104) == 0) ? 1 : 0);
fn chk_34(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 50, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 49, 44, 50, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 32, 97, 10, 45, 98, 10, 43, 66) in
  let p4 = w8(p3, patch_base() + 48, 10, 64, 64, 32, 45, 50, 44, 49) in
  let p5 = w8(p4, patch_base() + 56, 32, 43, 50, 44, 49, 32, 64, 64) in
  let p6 = w(p5, patch_base() + 64, 10) in
  __l_64(apply_unified_diff(p6, 6, 65));

// 35: Reject out-of-order hunks (-3,1 then -1,1)
fn __l_65(a:ints) -> ints =
  rec(a, 35, (r(a, 4096) == 8 && r(a, 4104) == 0) ? 1 : 0);
fn chk_35(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 51, 44, 49, 32) in
  let p2 = w8(p1, patch_base() + 32, 43, 51, 44, 49, 32, 64, 64, 10) in
  let p3 = w8(p2, patch_base() + 40, 45, 99, 10, 43, 67, 10, 64, 64) in
  let p4 = w8(p3, patch_base() + 48, 32, 45, 49, 44, 49, 32, 43, 49) in
  let p5 = w8(p4, patch_base() + 56, 44, 49, 32, 64, 64, 10, 0, 0) in
  __l_65(apply_unified_diff(p5, 6, 62));

// 36: Reject hunk line overflow (old_count=65 > MAX_LINES=64)
fn __l_66(a:ints) -> ints =
  rec(a, 36, (r(a, 4096) == 6 && r(a, 4104) == 0) ? 1 : 0);
fn chk_36(s:ints) -> ints =
  let p = put_hdr_std(put_orig_abc(s), patch_base()) in
  let p1 = w8(p, patch_base() + 24, 64, 64, 32, 45, 49, 44, 54, 53) in
  let p2 = w8(p1, patch_base() + 32, 32, 43, 49, 44, 49, 32, 64, 64) in
  let p3 = w(p2, patch_base() + 40, 10) in
  __l_66(apply_unified_diff(p3, 6, 41));

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_a1(s:ints) -> ints =
  chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))));
fn run_a2(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(s))))));
fn run_b1(s:ints) -> ints =
  chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))));
fn run_b2(s:ints) -> ints =
  chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s))))));
fn run_c1(s:ints) -> ints =
  chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(s))))));
fn run_c2(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(s))))));

fn __l_67(s3:ints) -> ints =
  let parse_ok = r(s3, 4150) == 12 ?
  1 :
  0 in
  let apply_ok = r(s3, 4151) == 12 ?
  1 :
  0 in
  let sec_ok = r(s3, 4152) == 12 ?
  1 :
  0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 36 && total == 36 && parse_ok == 1 && apply_ok == 1 && sec_ok == 1) ?
  1 :
  0 in
  w(w(w(w(w(w(s3, 7936, ok), 7940, parse_ok), 7941, apply_ok), 7942, sec_ok), 7943, 1430538566), 4153, 1);
fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 4150, 0), 7944, 4150) in
  let s2 = iterate(sum_range_step, 12, w(s1, 4151, 0), 7956, 4151) in
  __l_67(iterate(sum_range_step, 12, w(s2, 4152, 0), 7968, 4152));

fn main(s:ints) -> ints =
  finish(run_c2(run_c1(run_b2(run_b1(run_a2(run_a1(zero_range(s, 7936, 48))))))));
