// Standalone Pure-GS Zero-Libc Config Parser & Validator Gate
// Covers:
//   1. INI / systemd unit drop-in syntax
//   2. TOML v1.0 core subset
//   3. YAML safe-subset (with billion-laughs anchor/alias bomb guard)
//
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly linear (single-use).
// All loops use `iterate` (zero recursion).
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn max_input() -> int = 1024;
fn max_yaml_depth() -> int = 8;
fn max_dedup_keys() -> int = 64;
fn max_inline_keys() -> int = 32;

// Gate helpers
fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(s, 7938, tot), 7937, pas), 7939, nff);

fn g_mark(s:ints, slot:int, expected:int) -> ints =
  let ok = (ints_get(s, 7937, 0) == ints_get(s, 7938, 0) &&
            ints_get(s, 7938, 0) == expected) ? 1 : 0 in
  w(s, slot, ok);

// Character predicates
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));
fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_key_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn is_val_delim(c:int) -> int =
  (c == -1 || c == 32 || c == 9 || c == 44 || c == 125 || c == 35 || c == 10) ? 1 : 0;

// Zeroing helpers
fn zero_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 0);
fn zero_range(s:ints, off:int, n:int) -> ints =
  n <= 0 ? s : iterate(zero_step, n, s, off);
fn fill_sp_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 32);

// Reset parser state for a new input of length n in s[1024..1024+n-1]
fn p_init(s:ints, n:int) -> ints =
  let s1 = zero_range(s, 0, 28) in
  let s2 = zero_range(s1, 2048, 16) in
  let s3 = zero_range(s2, 2200, 128) in
  let s4 = zero_range(s3, 2500, 32) in
  let bad = (n < 0 || n > max_input()) ? 1 : 0 in
  w(w(w(w(w(s4, 0, bad == 1 ? 0 : 1), 1, bad == 1 ? -10 : 0), 2, 0), 3, n), 4, 1);

fn p_fail(s:ints, code:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : w(w(s, 0, 0), 1, code);

// Input byte reader
fn inp(s:ints, idx:int) -> int =
  (idx < 0 || idx >= ints_get(s, 3, 0)) ? -1 : ints_get(s, 1024 + idx, -1);

// Hash slice [a, b) with FNV-like mixing (non-negative 30-bit)
fn hash_step(h:int, i:int, s:ints, a:int) -> int =
  let c = inp(s, a + i) in
  (((h ^ c) * 16777619) & 1073741823);

fn hash_slice(s:ints, a:int, b:int) -> int =
  b <= a ? 216613626 : iterate(hash_step, b - a, 216613626, s, a);

// Pre-scan for NUL (0) or CR (13) injection
fn nul_cr_step(err:int, i:int, s:ints) -> int =
  let c = inp(s, i) in
  err != 0 ? err : (c == 0 ? -1 : (c == 13 ? -2 : 0));

fn check_no_nul_cr(s:ints, err_nul:int, err_cr:int) -> ints =
  let n = ints_get(s, 3, 0) in
  let r = n <= 0 ? 0 : iterate(nul_cr_step, n, 0, s) in
  r == -1 ? p_fail(s, err_nul) : (r == -2 ? p_fail(s, err_cr) : s);

// Skip horizontal spaces (space only if allow_tab==0)
fn skip_ws_step(pos:int, i:int, s:ints, lim:int, allow_tab:int) -> int =
  let c = pos >= lim ? -1 : inp(s, pos) in
  (c == 32 || (allow_tab == 1 && c == 9)) ? (pos + 1) : pos;

fn skip_ws_to(s:ints, pos:int, lim:int, allow_tab:int) -> int =
  lim <= pos ? pos : iterate(skip_ws_step, lim - pos, pos, s, lim, allow_tab);

// Find end of current line (index of '\n' or len)
fn eol_step(pos:int, i:int, s:ints, lim:int) -> int =
  pos >= lim ? pos : (inp(s, pos) == 10 ? pos : pos + 1);

fn find_eol(s:ints, pos:int) -> int =
  let lim = ints_get(s, 3, 0) in
  lim <= pos ? lim : iterate(eol_step, lim - pos, pos, s, lim);

// Check duplicate key in s[2200..] for (sec_h, key_h)
fn dedup_find_step(found:int, i:int, s:ints, sh:int, kh:int) -> int =
  found == 1 ? 1 :
  ((ints_get(s, 2200 + i * 2, -1) == sh && ints_get(s, 2201 + i * 2, -1) == kh) ? 1 : 0);

fn dedup_add(s:ints, sh:int, kh:int, err_dup:int) -> ints =
  let cnt = ints_get(s, 16, 0) in
  let dup = cnt <= 0 ? 0 : iterate(dedup_find_step, cnt, 0, s, sh, kh) in
  dup == 1 ? p_fail(s, err_dup) :
  (cnt >= max_dedup_keys() ? p_fail(s, err_dup) :
    w(w(w(s, 2200 + cnt * 2, sh), 2201 + cnt * 2, kh), 16, cnt + 1));

// Check duplicate key in inline table s[2500..]
fn idedup_find_step(found:int, i:int, s:ints, kh:int) -> int =
  found == 1 ? 1 : (ints_get(s, 2500 + i, -1) == kh ? 1 : 0);

fn idedup_add(s:ints, kh:int) -> ints =
  let cnt = ints_get(s, 20, 0) in
  let dup = cnt <= 0 ? 0 : iterate(idedup_find_step, cnt, 0, s, kh) in
  dup == 1 ? p_fail(s, -13) :
  (cnt >= max_inline_keys() ? p_fail(s, -17) :
    w(w(s, 2500 + cnt, kh), 20, cnt + 1));

// Find byte ch in [a, b), returns index or -1
fn find_ch_step(res:int, i:int, s:ints, a:int, ch:int) -> int =
  res >= 0 ? res : (inp(s, a + i) == ch ? (a + i) : -1);

fn find_ch(s:ints, a:int, b:int, ch:int) -> int =
  b <= a ? -1 : iterate(find_ch_step, b - a, -1, s, a, ch);

fn has_nonws_step(found:int, i:int, s:ints, a:int) -> int =
  found == 1 ? 1 : (is_ws(inp(s, a + i)) == 0 ? 1 : 0);

fn has_nonws(s:ints, a:int, b:int) -> int =
  b <= a ? 0 : iterate(has_nonws_step, b - a, 0, s, a);

// =====================================================================
// 1. INI / systemd unit drop-in parser
// =====================================================================

fn ini_parse_section(s:ints, a:int, eol:int) -> ints =
  let rb = find_ch(s, a + 1, eol, 93) in
  let name_s = rb < 0 ? a : skip_ws_to(s, a + 1, rb, 1) in
  let has_n = rb < 0 ? 0 : has_nonws(s, name_s, rb) in
  let trailing = rb < 0 ? 0 : has_nonws(s, rb + 1, eol) in
  let sh = (rb < 0 || has_n == 0 || trailing == 1) ? 0 : hash_slice(s, name_s, rb) in
  rb < 0 ? p_fail(s, -3) :
  (has_n == 0 ? p_fail(s, -5) :
  (trailing == 1 ? p_fail(s, -6) :
    w(w(w(s, 5, ints_get(s, 5, 0) + 1), 14, sh), 15, 1)));

fn ini_parse_kv(s:ints, a:int, eol:int) -> ints =
  let eq = find_ch(s, a, eol, 61) in
  let has_k = eq < 0 ? 0 : has_nonws(s, a, eq) in
  let val_s = eq < 0 ? eol : skip_ws_to(s, eq + 1, eol, 1) in
  let is_reset = (eq >= 0 && has_nonws(s, val_s, eol) == 0) ? 1 : 0 in
  eq < 0 ? p_fail(s, -4) :
  (has_k == 0 ? p_fail(s, -5) :
    w(w(s, 6, ints_get(s, 6, 0) + 1), 8, ints_get(s, 8, 0) + is_reset));

fn ini_line(s:ints, a:int, eol:int) -> ints =
  let st = skip_ws_to(s, a, eol, 1) in
  let c = st >= eol ? -1 : inp(s, st) in
  st >= eol ? s :
  ((c == 35 || c == 59) ? w(s, 9, ints_get(s, 9, 0) + 1) :
  (c == 91 ? ini_parse_section(s, st, eol) : ini_parse_kv(s, st, eol)));

fn ini_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 0, 0) in
  let pos = ints_get(s, 2, 0) in
  let lim = ints_get(s, 3, 0) in
  let eol = (ok == 0 || pos >= lim) ? lim : find_eol(s, pos) in
  let npos = eol < lim ? (eol + 1) : lim in
  (ok == 0 || pos >= lim) ? s :
    w(w(ini_line(s, pos, eol), 2, npos), 4, ints_get(s, 4, 0) + 1);

fn ini_step_safe(s:ints, i:int) -> ints =
  let ok = ints_get(s, 0, 0) in
  let pos = ints_get(s, 2, 0) in
  let lim = ints_get(s, 3, 0) in
  (ok == 0 || pos >= lim) ? s : ini_step_run(s, pos, lim);

fn ini_step_run(s:ints, pos:int, lim:int) -> ints =
  let eol = find_eol(s, pos) in
  let npos = eol < lim ? (eol + 1) : lim in
  let lno = ints_get(s, 4, 0) + 1 in
  w(w(ini_line(s, pos, eol), 2, npos), 4, lno);

fn parse_ini_body(s:ints, n:int) -> ints =
  (ints_get(s, 0, 0) == 0 || n <= 0) ? s : iterate(ini_step_safe, n + 1, s);

fn parse_ini(s:ints, n:int) -> ints =
  parse_ini_body(check_no_nul_cr(p_init(s, n), -1, -2), n);

// =====================================================================
// 2. TOML v1.0 core subset parser
// =====================================================================

// st packing: -2 = err, >=1000000 = done, 10000.. = escaped, else normal pos
fn toml_bstr_esc(s:ints, st:int, lim:int) -> int =
  let p = st - 10000 in
  let c = p >= lim ? -1 : inp(s, p) in
  (c == 34 || c == 92 || c == 110 || c == 114 || c == 116 || c == 98 || c == 102) ? (p + 1) : -2;

fn toml_bstr_norm(s:ints, st:int, lim:int) -> int =
  let c = st >= lim ? -1 : inp(s, st) in
  st >= lim ? -2 :
  (c == 34 ? (1000000 + st + 1) : (c == 92 ? (10000 + st + 1) : (c == 10 ? -2 : st + 1)));

fn toml_bstr_step(st:int, i:int, s:ints, lim:int) -> int =
  (st < 0 || st >= 1000000) ? st :
  (st >= 10000 ? toml_bstr_esc(s, st, lim) : toml_bstr_norm(s, st, lim));

fn toml_scan_bstr(s:ints, a:int, lim:int) -> int =
  let r = a + 1 > lim ? -1 : iterate(toml_bstr_step, lim - a + 1, a + 1, s, lim) in
  r >= 1000000 ? (r - 1000000) : -1;

fn toml_lstr_step(st:int, i:int, s:ints, lim:int) -> int =
  let c = (st < 0 || st >= 1000000 || st >= lim) ? -1 : inp(s, st) in
  (st < 0 || st >= 1000000) ? st :
  (st >= lim ? -2 : (c == 39 ? (1000000 + st + 1) : (c == 10 ? -2 : st + 1)));

fn toml_scan_lstr(s:ints, a:int, lim:int) -> int =
  let r = a + 1 > lim ? -1 : iterate(toml_lstr_step, lim - a + 1, a + 1, s, lim) in
  r >= 1000000 ? (r - 1000000) : -1;

fn toml_hex_step(acc:int, i:int, s:ints, a:int) -> int =
  let c = inp(s, a + i) in
  let hv = hex_val(c) in
  acc < 0 ? acc : (c == 95 ? acc : (hv < 0 ? -1 : (acc * 16 + hv)));

fn toml_bad_u_step(bad:int, i:int, s:ints, a:int, len:int) -> int =
  let c = inp(s, a + i) in
  bad == 1 ? 1 : ((c == 95 && (i == 0 || i == len - 1 || inp(s, a + i + 1) == 95)) ? 1 : 0);

fn toml_dec_step(acc:int, i:int, s:ints, a:int) -> int =
  let c = inp(s, a + i) in
  acc < 0 ? acc : (c == 95 ? acc : (is_digit(c) == 1 ? (acc * 10 + (c - 48)) : -1));

fn toml_val_end_step(pos:int, i:int, s:ints, lim:int) -> int =
  pos >= lim ? pos : (is_val_delim(inp(s, pos)) == 1 ? pos : pos + 1);

fn toml_val_end(s:ints, a:int, lim:int) -> int =
  lim <= a ? a : iterate(toml_val_end_step, lim - a, a, s, lim);

fn toml_parse_hex(s:ints, a:int, b:int) -> ints =
  let hlen = b - a - 2 in
  let bad_u = hlen <= 0 ? 1 : iterate(toml_bad_u_step, hlen, 0, s, a + 2, hlen) in
  let hv = (hlen <= 0 || bad_u == 1) ? -1 : iterate(toml_hex_step, hlen, 0, s, a + 2) in
  hv < 0 ? p_fail(s, -16) : w(w(w(s, 11, 4), 12, hv), 22, b);

fn toml_parse_dec(s:ints, a:int, b:int) -> ints =
  let neg = inp(s, a) == 45 ? 1 : 0 in
  let ds = a + neg in
  let dlen = b - ds in
  let bad_u = dlen <= 0 ? 1 : iterate(toml_bad_u_step, dlen, 0, s, ds, dlen) in
  let dv = (dlen <= 0 || bad_u == 1) ? -1 : iterate(toml_dec_step, dlen, 0, s, ds) in
  let sv = neg == 1 ? (0 - dv) : dv in
  dv < 0 ? p_fail(s, -16) : w(w(w(s, 11, 4), 12, sv), 22, b);

fn toml_parse_int(s:ints, a:int, b:int) -> ints =
  let len = b - a in
  let is_h = (len >= 2 && inp(s, a) == 48 && (inp(s, a + 1) == 120 || inp(s, a + 1) == 88)) ? 1 : 0 in
  len <= 0 ? p_fail(s, -16) : (is_h == 1 ? toml_parse_hex(s, a, b) : toml_parse_dec(s, a, b));

fn is_true(s:ints, a:int, b:int) -> int =
  (b - a == 4 && inp(s, a) == 116 && inp(s, a + 1) == 114 && inp(s, a + 2) == 117 && inp(s, a + 3) == 101) ? 1 : 0;
fn is_false(s:ints, a:int, b:int) -> int =
  (b - a == 5 && inp(s, a) == 102 && inp(s, a + 1) == 97 && inp(s, a + 2) == 108 && inp(s, a + 3) == 115 && inp(s, a + 4) == 101) ? 1 : 0;

fn toml_scalar_bstr(s:ints, a:int, lim:int) -> ints =
  let e = toml_scan_bstr(s, a, lim) in
  e < 0 ? p_fail(s, -14) : w(w(s, 11, 1), 22, e);

fn toml_scalar_lstr(s:ints, a:int, lim:int) -> ints =
  let e = toml_scan_lstr(s, a, lim) in
  e < 0 ? p_fail(s, -14) : w(w(s, 11, 2), 22, e);

fn toml_scalar_other(s:ints, a:int, lim:int) -> ints =
  let e = toml_val_end(s, a, lim) in
  let c = inp(s, a) in
  e <= a ? p_fail(s, -10) :
  (is_true(s, a, e) == 1 ? w(w(w(s, 11, 3), 13, 1), 22, e) :
  (is_false(s, a, e) == 1 ? w(w(w(s, 11, 3), 13, 0), 22, e) :
  (is_alpha(c) == 1 ? p_fail(s, -15) : toml_parse_int(s, a, e))));

fn toml_parse_scalar(s:ints, a:int, lim:int) -> ints =
  let c = a >= lim ? -1 : inp(s, a) in
  a >= lim ? p_fail(s, -10) :
  (c == 34 ? toml_scalar_bstr(s, a, lim) :
  (c == 39 ? toml_scalar_lstr(s, a, lim) : toml_scalar_other(s, a, lim)));

fn toml_k_end_step(pos:int, i:int, s:ints, lim:int) -> int =
  pos >= lim ? pos : (is_key_char(inp(s, pos)) == 1 ? pos + 1 : pos);

fn toml_k_end(s:ints, a:int, lim:int) -> int =
  lim <= a ? a : iterate(toml_k_end_step, lim - a, a, s, lim);

fn toml_itbl_after_val(s:ints, lim:int) -> ints =
  let nx = skip_ws_to(s, ints_get(s, 22, 0), lim, 1) in
  let nc = nx >= lim ? -1 : inp(s, nx) in
  let after_c = nc == 44 ? skip_ws_to(s, nx + 1, lim, 1) : nx in
  nx >= lim ? p_fail(s, -17) :
  (nc == 125 ? w(w(s, 21, 0), 22, nx + 1) :
  (nc == 44 ? ((after_c >= lim || inp(s, after_c) == 125) ? p_fail(s, -17) : w(s, 22, after_c)) :
    p_fail(s, -17)));

fn toml_itbl_after_ok(s:ints, lim:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : toml_itbl_after_val(s, lim);

fn toml_itbl_scalar_ok(s:ints, vs:int, lim:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : toml_itbl_after_ok(toml_parse_scalar(s, vs, lim), lim);

fn toml_itbl_kv(s:ints, ks:int, ke:int, eq:int, lim:int) -> ints =
  let vs = skip_ws_to(s, eq + 1, lim, 1) in
  let kh = hash_slice(s, ks, ke) in
  toml_itbl_scalar_ok(idedup_add(s, kh), vs, lim);

fn toml_itbl_entry(s:ints, pos:int, lim:int) -> ints =
  let ks = skip_ws_to(s, pos, lim, 1) in
  let ke = ks >= lim ? ks : toml_k_end(s, ks, lim) in
  let eq = ke <= ks ? lim : skip_ws_to(s, ke, lim, 1) in
  ks >= lim ? p_fail(s, -17) :
  (inp(s, ks) == 125 ? w(w(s, 21, 0), 22, ks + 1) :
  (ke <= ks ? p_fail(s, -18) :
  ((eq >= lim || inp(s, eq) != 61) ? p_fail(s, -11) : toml_itbl_kv(s, ks, ke, eq, lim))));

fn toml_itbl_step(s:ints, i:int, lim:int) -> ints =
  (ints_get(s, 0, 0) == 0 || ints_get(s, 21, 0) == 0) ? s :
  toml_itbl_entry(s, ints_get(s, 22, 0), lim);

fn toml_itbl_done(s:ints) -> ints =
  ints_get(s, 0, 0) == 0 ? s :
  (ints_get(s, 21, 0) == 1 ? p_fail(s, -17) : w(s, 11, 5));

fn toml_parse_itbl(s:ints, a:int, lim:int) -> ints =
  let s0 = w(w(w(zero_range(s, 2500, 32), 20, 0), 21, 1), 22, a + 1) in
  toml_itbl_done(iterate(toml_itbl_step, max_inline_keys() + 1, s0, lim));

fn toml_val_trail(s:ints, eol:int) -> ints =
  let rest = skip_ws_to(s, ints_get(s, 22, 0), eol, 1) in
  (rest < eol && inp(s, rest) != 35) ? p_fail(s, -10) : s;

fn toml_val_trail_ok(s:ints, eol:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : toml_val_trail(s, eol);

fn toml_parse_value(s:ints, a:int, eol:int) -> ints =
  let vs = skip_ws_to(s, a, eol, 1) in
  let is_tbl = (vs < eol && inp(s, vs) == 123) ? 1 : 0 in
  toml_val_trail_ok(
    vs >= eol ? p_fail(s, -10) :
    (is_tbl == 1 ? toml_parse_itbl(s, vs, eol) : toml_parse_scalar(s, vs, eol)),
    eol);

fn toml_header_set(s:ints, ns:int, rb:int, is_arr:int) -> ints =
  let sh = hash_slice(s, ns, rb) in
  let sc = ints_get(s, is_arr == 1 ? 7 : 5, 0) + 1 in
  w(w(w(s, 14, sh), 15, 1), is_arr == 1 ? 7 : 5, sc);

fn toml_parse_header(s:ints, a:int, eol:int) -> ints =
  let is_arr = (a + 1 < eol && inp(s, a + 1) == 91) ? 1 : 0 in
  let ns = skip_ws_to(s, a + 1 + is_arr, eol, 1) in
  let rb = find_ch(s, ns, eol, 93) in
  let bad_arr = (is_arr == 1 && (rb < 0 || rb + 1 >= eol || inp(s, rb + 1) != 93)) ? 1 : 0 in
  let has_n = rb < 0 ? 0 : has_nonws(s, ns, rb) in
  let after = rb < 0 ? eol : skip_ws_to(s, rb + 1 + is_arr, eol, 1) in
  rb < 0 ? p_fail(s, -11) :
  (bad_arr == 1 ? p_fail(s, -11) :
  (has_n == 0 ? p_fail(s, -18) :
  ((after < eol && inp(s, after) != 35) ? p_fail(s, -11) : toml_header_set(s, ns, rb, is_arr))));

fn toml_kv_inc_ok(s:ints) -> ints =
  ints_get(s, 0, 0) == 0 ? s : w(s, 6, ints_get(s, 6, 0) + 1);

fn toml_kv_val_ok(s:ints, eq:int, eol:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : toml_kv_inc_ok(toml_parse_value(s, eq + 1, eol));

fn toml_kv_run(s:ints, a:int, ke:int, eq:int, eol:int) -> ints =
  let sh = ints_get(s, 14, 0) in
  let kh = hash_slice(s, a, ke) in
  toml_kv_val_ok(dedup_add(s, sh, kh, -12), eq, eol);

fn toml_parse_kv(s:ints, a:int, eol:int) -> ints =
  let ke = toml_k_end(s, a, eol) in
  let eq = ke <= a ? eol : skip_ws_to(s, ke, eol, 1) in
  ke <= a ? p_fail(s, -18) :
  ((eq >= eol || inp(s, eq) != 61) ? p_fail(s, -11) : toml_kv_run(s, a, ke, eq, eol));

fn toml_line(s:ints, a:int, eol:int) -> ints =
  let st = skip_ws_to(s, a, eol, 1) in
  let c = st >= eol ? -1 : inp(s, st) in
  st >= eol ? s :
  (c == 35 ? w(s, 9, ints_get(s, 9, 0) + 1) :
  (c == 91 ? toml_parse_header(s, st, eol) : toml_parse_kv(s, st, eol)));

fn toml_step_run(s:ints, pos:int, lim:int) -> ints =
  let eol = find_eol(s, pos) in
  let npos = eol < lim ? (eol + 1) : lim in
  let lno = ints_get(s, 4, 0) + 1 in
  w(w(toml_line(s, pos, eol), 2, npos), 4, lno);

fn toml_step_safe(s:ints, i:int) -> ints =
  let ok = ints_get(s, 0, 0) in
  let pos = ints_get(s, 2, 0) in
  let lim = ints_get(s, 3, 0) in
  (ok == 0 || pos >= lim) ? s : toml_step_run(s, pos, lim);

fn parse_toml_body(s:ints, n:int) -> ints =
  (ints_get(s, 0, 0) == 0 || n <= 0) ? s : iterate(toml_step_safe, n + 1, s);

fn parse_toml(s:ints, n:int) -> ints =
  parse_toml_body(check_no_nul_cr(p_init(s, n), -1, -2), n);

// =====================================================================
// 3. YAML safe-subset parser
// =====================================================================

fn yaml_indent_step(cnt:int, i:int, s:ints, a:int) -> int =
  let c = inp(s, a + i) in
  (cnt < 0 || cnt >= 1000000) ? cnt :
  (c == 32 ? (cnt + 1) : (c == 9 ? -1 : (1000000 + cnt)));

fn yaml_count_indent(s:ints, a:int, eol:int) -> int =
  let r = eol <= a ? 0 : iterate(yaml_indent_step, eol - a, 0, s, a) in
  r < 0 ? -1 : (r >= 1000000 ? (r - 1000000) : r);

fn yaml_check_bomb(s:ints, a:int, eol:int) -> ints =
  let vs = skip_ws_to(s, a, eol, 0) in
  let c = vs >= eol ? -1 : inp(s, vs) in
  vs >= eol ? s : (c == 38 ? p_fail(s, -21) : (c == 42 ? p_fail(s, -22) : s));

fn yaml_dq_esc(st:int, lim:int) -> int =
  let p = st - 10000 in
  p >= lim ? -2 : (p + 1);

fn yaml_dq_norm(s:ints, st:int, lim:int) -> int =
  let c = st >= lim ? -1 : inp(s, st) in
  st >= lim ? -2 : (c == 34 ? (1000000 + st + 1) : (c == 92 ? (10000 + st + 1) : (st + 1)));

fn yaml_dquote_step(st:int, i:int, s:ints, lim:int) -> int =
  (st < 0 || st >= 1000000) ? st :
  (st >= 10000 ? yaml_dq_esc(st, lim) : yaml_dq_norm(s, st, lim));

fn yaml_squote_step(st:int, i:int, s:ints, lim:int) -> int =
  let c = (st < 0 || st >= 1000000 || st >= lim) ? -1 : inp(s, st) in
  (st < 0 || st >= 1000000) ? st :
  (st >= lim ? -2 : (c == 39 ? (1000000 + st + 1) : (st + 1)));

fn yaml_check_dq(s:ints, vs:int, eol:int) -> ints =
  let r = iterate(yaml_dquote_step, eol - vs + 1, vs + 1, s, eol) in
  r >= 1000000 ? s : p_fail(s, -23);

fn yaml_check_sq(s:ints, vs:int, eol:int) -> ints =
  let r = iterate(yaml_squote_step, eol - vs + 1, vs + 1, s, eol) in
  r >= 1000000 ? s : p_fail(s, -23);

fn yaml_check_val_q(s:ints, vs:int, eol:int) -> ints =
  let c = inp(s, vs) in
  c == 34 ? yaml_check_dq(s, vs, eol) :
  (c == 39 ? yaml_check_sq(s, vs, eol) : s);

fn yaml_check_val_ok(s:ints, vs:int, eol:int) -> ints =
  (vs >= eol || ints_get(s, 0, 0) == 0) ? s : yaml_check_val_q(s, vs, eol);

fn yaml_check_val(s:ints, a:int, eol:int) -> ints =
  let vs = skip_ws_to(s, a, eol, 0) in
  yaml_check_val_ok(vs >= eol ? s : yaml_check_bomb(s, vs, eol), vs, eol);

fn yaml_pop_step(sp:int, i:int, s:ints, ind:int) -> int =
  sp <= 0 ? 0 : (ints_get(s, 2048 + sp - 1, 0) > ind ? (sp - 1) : sp);

fn yaml_push_indent(s:ints, sp:int, ind:int) -> ints =
  let md = ints_get(s, 10, 0) in
  let nsp = sp + 1 in
  sp >= max_yaml_depth() ? p_fail(s, -25) :
    w(w(w(w(s, 2048 + sp, ind), 18, nsp), 17, nsp), 10, nsp > md ? nsp : md);

fn yaml_pop_indent(s:ints, sp:int, ind:int) -> ints =
  let nsp = sp <= 0 ? 0 : iterate(yaml_pop_step, sp, sp, s, ind) in
  w(w(s, 18, nsp), 17, nsp);

fn yaml_update_indent(s:ints, ind:int) -> ints =
  let sp = ints_get(s, 18, 0) in
  let top = sp == 0 ? 0 : ints_get(s, 2048 + sp - 1, 0) in
  ind > top ? yaml_push_indent(s, sp, ind) : yaml_pop_indent(s, sp, ind);

fn yaml_inc_slot_ok(s:ints, slot:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : w(s, slot, ints_get(s, slot, 0) + 1);

fn yaml_seq_item(s:ints, a:int, eol:int) -> ints =
  yaml_inc_slot_ok(yaml_check_val(s, a + 1, eol), 7);

fn yaml_map_entry(s:ints, a:int, eol:int) -> ints =
  let col = find_ch(s, a, eol, 58) in
  let bad_c = (col <= a || (col + 1 < eol && inp(s, col + 1) != 32)) ? 1 : 0 in
  yaml_inc_slot_ok(bad_c == 1 ? p_fail(s, -24) : yaml_check_val(s, col + 1, eol), 6);

fn yaml_parse_content(s:ints, a:int, eol:int) -> ints =
  let c = inp(s, a) in
  let is_seq = (c == 45 && (a + 1 == eol || inp(s, a + 1) == 32)) ? 1 : 0 in
  c == 38 ? p_fail(s, -21) :
  (c == 42 ? p_fail(s, -22) :
  (is_seq == 1 ? yaml_seq_item(s, a, eol) : yaml_map_entry(s, a, eol)));

fn yaml_content_ok(s:ints, st:int, eol:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s : yaml_parse_content(s, st, eol);

fn yaml_line_ind(s:ints, st:int, eol:int, ind:int) -> ints =
  yaml_content_ok(yaml_update_indent(s, ind), st, eol);

fn yaml_line(s:ints, a:int, eol:int) -> ints =
  let ind = yaml_count_indent(s, a, eol) in
  let st = ind < 0 ? eol : (a + ind) in
  ind < 0 ? p_fail(s, -20) :
  (st >= eol ? s :
  (inp(s, st) == 35 ? w(s, 9, ints_get(s, 9, 0) + 1) : yaml_line_ind(s, st, eol, ind)));

fn yaml_step_run(s:ints, pos:int, lim:int) -> ints =
  let eol = find_eol(s, pos) in
  let npos = eol < lim ? (eol + 1) : lim in
  let lno = ints_get(s, 4, 0) + 1 in
  w(w(yaml_line(s, pos, eol), 2, npos), 4, lno);

fn yaml_step_safe(s:ints, i:int) -> ints =
  let ok = ints_get(s, 0, 0) in
  let pos = ints_get(s, 2, 0) in
  let lim = ints_get(s, 3, 0) in
  (ok == 0 || pos >= lim) ? s : yaml_step_run(s, pos, lim);

fn parse_yaml_body(s:ints, n:int) -> ints =
  (ints_get(s, 0, 0) == 0 || n <= 0) ? s : iterate(yaml_step_safe, n + 1, s);

fn parse_yaml(s:ints, n:int) -> ints =
  parse_yaml_body(check_no_nul_cr(p_init(s, n), -26, -26), n);

// =====================================================================
// Byte-writer helpers for deterministic test vectors
// =====================================================================
fn wb(s:ints, o:int, v:int) -> ints = w(s, 1024 + o, v);

fn c_err(s:ints, id:int, code:int) -> ints =
  g_rec(s, id, (ints_get(s, 0, 0) == 0 && ints_get(s, 1, 0) == code) ? 1 : 0);
fn c_ok_eq(s:ints, id:int, slot:int, expect:int) -> ints =
  g_rec(s, id, (ints_get(s, 0, 0) == 1 && ints_get(s, slot, -999) == expect) ? 1 : 0);
fn c_ok_eq2(s:ints, id:int, s1:int, e1:int, s2:int, e2:int) -> ints =
  g_rec(s, id, (ints_get(s, 0, 0) == 1 &&
                ints_get(s, s1, -999) == e1 &&
                ints_get(s, s2, -999) == e2) ? 1 : 0);

// =====================================================================
// INI / systemd unit tests (1..10)
// =====================================================================
fn wr_ini1(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 91), 1, 85), 2, 110), 3, 105), 4, 116), 5, 93), 6, 10),
    7, 97), 8, 61), 9, 49), 10, 10),
    11, 91), 12, 83), 13, 101), 14, 114), 15, 118), 16, 105), 17, 99), 18, 101), 19, 93), 20, 10),
    21, 98), 22, 61), 23, 50), 24, 10), 25, 32), 26, 10);

fn wr_ini2(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 35), 1, 32), 2, 99), 3, 49), 4, 10),
    5, 59), 6, 32), 7, 99), 8, 50), 9, 10),
    10, 107), 11, 61), 12, 118), 13, 10);

fn wr_ini3(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 91), 1, 83), 2, 93), 3, 10),
    4, 69), 5, 120), 6, 101), 7, 99), 8, 83), 9, 116), 10, 97), 11, 114), 12, 116), 13, 61), 14, 10),
    15, 69), 16, 120), 17, 101), 18, 99), 19, 83), 20, 116), 21, 97), 22, 114), 23, 116), 24, 61), 25, 47), 26, 97), 27, 10);

fn wr_ini4(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 91), 1, 65), 2, 93), 3, 10),
    4, 32), 5, 107), 6, 32), 7, 61), 8, 32), 9, 118), 10, 32), 11, 10),
    12, 120), 13, 61), 14, 121), 15, 10);

fn wr_ini5(s:ints) -> ints = wb(wb(wb(wb(s, 0, 98), 1, 97), 2, 100), 3, 10);
fn wr_ini6(s:ints) -> ints = wb(wb(wb(wb(wb(wb(s, 0, 91), 1, 85), 2, 110), 3, 105), 4, 116), 5, 10);
fn wr_ini7(s:ints) -> ints = wb(wb(wb(wb(wb(wb(s, 0, 91), 1, 65), 2, 93), 3, 32), 4, 120), 5, 10);
fn wr_ini8(s:ints) -> ints = wb(wb(wb(s, 0, 91), 1, 93), 2, 10);
fn wr_ini9(s:ints) -> ints = wb(wb(wb(wb(s, 0, 97), 1, 61), 2, 49), 3, 0);
fn wr_ini10(s:ints) -> ints = wb(wb(wb(wb(wb(s, 0, 97), 1, 61), 2, 49), 3, 13), 4, 10);

fn g_ini_1_10(s:ints) -> ints =
  let c1  = c_ok_eq2(parse_ini(wr_ini1(s), 27), 1, 5, 2, 6, 2) in
  let c2  = c_ok_eq2(parse_ini(wr_ini2(c1), 14), 2, 9, 2, 6, 1) in
  let c3  = c_ok_eq2(parse_ini(wr_ini3(c2), 28), 3, 8, 1, 6, 2) in
  let c4  = c_ok_eq2(parse_ini(wr_ini4(c3), 16), 4, 5, 1, 6, 2) in
  let c5  = c_err(parse_ini(wr_ini5(c4), 4), 5, -4) in
  let c6  = c_err(parse_ini(wr_ini6(c5), 6), 6, -3) in
  let c7  = c_err(parse_ini(wr_ini7(c6), 6), 7, -6) in
  let c8  = c_err(parse_ini(wr_ini8(c7), 3), 8, -5) in
  let c9  = c_err(parse_ini(wr_ini9(c8), 4), 9, -1) in
  let c10 = c_err(parse_ini(wr_ini10(c9), 5), 10, -2) in
  g_mark(c10, 7940, 10);

// =====================================================================
// TOML v1.0 core subset tests (11..22)
// =====================================================================
fn wr_toml11(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 91), 1, 116), 2, 93), 3, 10),
    4, 107), 5, 32), 6, 61), 7, 32), 8, 34), 9, 104), 10, 105), 11, 34), 12, 10);

fn wr_toml12(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 91), 1, 91), 2, 97), 3, 93), 4, 93), 5, 10),
    6, 107), 7, 32), 8, 61), 9, 32), 10, 39), 11, 114), 12, 97), 13, 119), 14, 39), 15, 10);

fn wr_toml13(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 115), 1, 32), 2, 61), 3, 32), 4, 34),
    5, 97), 6, 92), 7, 34), 8, 98), 9, 92), 10, 110), 11, 99), 12, 34);

fn wr_toml14(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 97), 1, 61), 2, 116), 3, 114), 4, 117), 5, 101), 6, 10),
    7, 98), 8, 61), 9, 102), 10, 97), 11, 108), 12, 115), 13, 101), 14, 10);

fn wr_toml15(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 110), 1, 32), 2, 61), 3, 32), 4, 54), 5, 53), 6, 95), 7, 53), 8, 51), 9, 53);

fn wr_toml16(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 104), 1, 32), 2, 61), 3, 32), 4, 48), 5, 120), 6, 49), 7, 97), 8, 95), 9, 50), 10, 98);

fn wr_toml17(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 99), 1, 32), 2, 61), 3, 32), 4, 123), 5, 32),
    6, 97), 7, 32), 8, 61), 9, 32), 10, 49), 11, 44), 12, 32),
    13, 98), 14, 32), 15, 61), 16, 32), 17, 116), 18, 114), 19, 117), 20, 101), 21, 32), 22, 125);

fn wr_toml18(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 97), 1, 61), 2, 49), 3, 10), 4, 97), 5, 61), 6, 50), 7, 10);

fn wr_toml19(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 99), 1, 61), 2, 123), 3, 97), 4, 61), 5, 49), 6, 44), 7, 97), 8, 61), 9, 50), 10, 125);

fn wr_toml20(s:ints) -> ints =
  wb(wb(wb(wb(wb(s, 0, 97), 1, 61), 2, 34), 3, 104), 4, 105);

fn wr_toml21(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(s, 0, 99), 1, 61), 2, 123), 3, 97), 4, 61), 5, 49);

fn wr_toml22(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(s, 0, 110), 1, 61), 2, 49), 3, 95), 4, 95), 5, 50);

fn g_toml_11_22(s:ints) -> ints =
  let c11 = c_ok_eq2(parse_toml(wr_toml11(s), 13), 11, 5, 1, 11, 1) in
  let c12 = c_ok_eq2(parse_toml(wr_toml12(c11), 16), 12, 7, 1, 11, 2) in
  let c13 = c_ok_eq(parse_toml(wr_toml13(c12), 13), 13, 11, 1) in
  let c14 = c_ok_eq2(parse_toml(wr_toml14(c13), 15), 14, 6, 2, 11, 3) in
  let c15 = c_ok_eq2(parse_toml(wr_toml15(c14), 10), 15, 11, 4, 12, 65535) in
  let c16 = c_ok_eq2(parse_toml(wr_toml16(c15), 11), 16, 11, 4, 12, 6699) in
  let c17 = c_ok_eq2(parse_toml(wr_toml17(c16), 23), 17, 11, 5, 20, 2) in
  let c18 = c_err(parse_toml(wr_toml18(c17), 8), 18, -12) in
  let c19 = c_err(parse_toml(wr_toml19(c18), 11), 19, -13) in
  let c20 = c_err(parse_toml(wr_toml20(c19), 5), 20, -14) in
  let c21 = c_err(parse_toml(wr_toml21(c20), 6), 21, -17) in
  let c22 = c_err(parse_toml(wr_toml22(c21), 6), 22, -16) in
  g_mark(c22, 7941, 22);

// =====================================================================
// YAML safe-subset tests (23..34)
// =====================================================================
fn wr_yaml23(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 104), 1, 58), 2, 32), 3, 120), 4, 10),
    5, 112), 6, 58), 7, 32), 8, 56), 9, 10);

fn wr_yaml24(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 108), 1, 58), 2, 10),
    3, 32), 4, 32), 5, 45), 6, 32), 7, 97), 8, 10),
    9, 32), 10, 32), 11, 45), 12, 32), 13, 98), 14, 10);

fn wr_yaml25(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 97), 1, 58), 2, 10),
    3, 32), 4, 32), 5, 98), 6, 58), 7, 10),
    8, 32), 9, 32), 10, 32), 11, 32), 12, 99), 13, 58), 14, 32), 15, 49), 16, 10);

fn wr_yaml26(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 35), 1, 32), 2, 99), 3, 10),
    4, 107), 5, 58), 6, 32), 7, 34), 8, 97), 9, 58), 10, 32), 11, 98), 12, 34), 13, 10);

fn wr_yaml27(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 107), 1, 58), 2, 32), 3, 39), 4, 111), 5, 107), 6, 39), 7, 10);

fn wr_yaml28(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 97), 1, 58), 2, 10), 3, 9), 4, 98), 5, 58), 6, 32), 7, 49), 8, 10);

fn wr_yaml29(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(s,
    0, 107), 1, 58), 2, 32), 3, 38), 4, 98), 5, 32), 6, 120), 7, 10);

fn wr_yaml30(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(s,
    0, 107), 1, 58), 2, 32), 3, 42), 4, 98), 5, 10);

fn wr_yaml31(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(s,
    0, 107), 1, 58), 2, 32), 3, 34), 4, 104), 5, 105), 6, 10);

fn wr_yaml32(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(s,
    0, 107), 1, 58), 2, 32), 3, 39), 4, 104), 5, 105), 6, 10);

fn wr_yaml33(s:ints) -> ints =
  wb(wb(wb(wb(s, 0, 107), 1, 58), 2, 118), 3, 10);

fn wr_yaml_depth_line(s:ints, lvl:int, off:int) -> ints =
  let s1 = lvl <= 0 ? s : iterate(fill_sp_step, lvl, s, 1024 + off) in
  wb(wb(wb(s1, off + lvl, 97 + lvl), off + lvl + 1, 58), off + lvl + 2, 10);

fn wr_yaml34(s:ints) -> ints =
  let s0 = wr_yaml_depth_line(s, 0, 0) in
  let s1 = wr_yaml_depth_line(s0, 1, 3) in
  let s2 = wr_yaml_depth_line(s1, 2, 7) in
  let s3 = wr_yaml_depth_line(s2, 3, 12) in
  let s4 = wr_yaml_depth_line(s3, 4, 18) in
  let s5 = wr_yaml_depth_line(s4, 5, 25) in
  let s6 = wr_yaml_depth_line(s5, 6, 33) in
  let s7 = wr_yaml_depth_line(s6, 7, 42) in
  let s8 = wr_yaml_depth_line(s7, 8, 52) in
  wr_yaml_depth_line(s8, 9, 63);

fn g_yaml_23_34(s:ints) -> ints =
  let c23 = c_ok_eq(parse_yaml(wr_yaml23(s), 10), 23, 6, 2) in
  let c24 = c_ok_eq2(parse_yaml(wr_yaml24(c23), 15), 24, 6, 1, 7, 2) in
  let c25 = c_ok_eq(parse_yaml(wr_yaml25(c24), 17), 25, 10, 2) in
  let c26 = c_ok_eq2(parse_yaml(wr_yaml26(c25), 14), 26, 9, 1, 6, 1) in
  let c27 = c_ok_eq(parse_yaml(wr_yaml27(c26), 8), 27, 6, 1) in
  let c28 = c_err(parse_yaml(wr_yaml28(c27), 9), 28, -20) in
  let c29 = c_err(parse_yaml(wr_yaml29(c28), 8), 29, -21) in
  let c30 = c_err(parse_yaml(wr_yaml30(c29), 6), 30, -22) in
  let c31 = c_err(parse_yaml(wr_yaml31(c30), 7), 31, -23) in
  let c32 = c_err(parse_yaml(wr_yaml32(c31), 7), 32, -23) in
  let c33 = c_err(parse_yaml(wr_yaml33(c32), 4), 33, -24) in
  let c34 = c_err(parse_yaml(wr_yaml34(c33), 75), 34, -25) in
  g_mark(c34, 7942, 34);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let ok     = (passed == total && total == 34) ? 1 : 0 in
  w(w(w(s, 7936, ok), 7943, total), 7947, max_yaml_depth());

fn main(s:ints) -> ints =
  g_finish(g_yaml_23_34(g_toml_11_22(g_ini_1_10(
    w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0)))));
