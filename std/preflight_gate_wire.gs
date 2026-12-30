// std/preflight_gate_wire.gs — Unified pure-GS zero-libc pre-flight gate checker
// Checks: (1) fn/pub fn and iterate() arity <= 6, (2) /// doc comment presence,
// and (3) TSV column-count and duplicate column-0 key integrity.

/// Read one unsigned byte (0..255) from raw buffer pointer at index.
effect(mmap)
fn pfg1_byte(ptr: int, idx: int) -> int =
  buf_byte(ptr, idx) & 255;

/// Return 1 if byte is horizontal ASCII whitespace (space, tab, or CR).
fn pfg1_is_ws(b: int) -> int =
  (b == 32 || b == 9 || b == 13) ? 1 : 0;

/// Return 1 if byte is an ASCII identifier character ([A-Za-z0-9_]).
fn pfg1_is_ident(b: int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95) ? 1 : 0;

/// Step helper advancing past horizontal whitespace until non-ws or len.
effect(mmap)
fn pfg1_skip_ws_step(pos: int, i: int, ptr: int, len: int) -> int =
  pos >= len ? pos :
  (pfg1_is_ws(pfg1_byte(ptr, pos)) == 1 ? pos + 1 : pos);

/// Advance position past horizontal ASCII whitespace up to len.
effect(mmap)
fn pfg1_skip_ws(ptr: int, pos: int, len: int) -> int =
  let rem = len - pos in
  rem <= 0 ? pos : iterate(pfg1_skip_ws_step, rem, pos, ptr, len);

/// Step helper finding the index of the next LF (10) byte or len.
effect(mmap)
fn pfg1_line_end_step(pos: int, i: int, ptr: int, len: int) -> int =
  pos >= len ? pos :
  (pfg1_byte(ptr, pos) == 10 ? pos : pos + 1);

/// Return index of next LF byte at or after pos, or len if none remains.
effect(mmap)
fn pfg1_line_end(ptr: int, pos: int, len: int) -> int =
  let rem = len - pos in
  rem <= 0 ? len : iterate(pfg1_line_end_step, rem, pos, ptr, len);

/// Return 1 if trimmed span [start, end) starts with a /// doc comment.
effect(mmap)
fn pfg1_line_is_doc(ptr: int, start: int, end: int) -> int =
  let p = pfg1_skip_ws(ptr, start, end) in
  p + 3 > end ? 0 :
  ((pfg1_byte(ptr, p) == 47 && pfg1_byte(ptr, p + 1) == 47 && pfg1_byte(ptr, p + 2) == 47) ? 1 : 0);

/// Return 1 if span [start, end) contains only horizontal whitespace.
effect(mmap)
fn pfg1_line_is_blank(ptr: int, start: int, end: int) -> int =
  pfg1_skip_ws(ptr, start, end) >= end ? 1 : 0;

/// Return 1 if span [pos, end) starts with "fn ".
effect(mmap)
fn pfg1_at_fn(ptr: int, pos: int, end: int) -> int =
  pos + 3 > end ? 0 :
  ((pfg1_byte(ptr, pos) == 102 && pfg1_byte(ptr, pos + 1) == 110 && pfg1_is_ws(pfg1_byte(ptr, pos + 2)) == 1) ? 1 : 0);

/// Return 1 if span [pos, end) starts with "pub ".
effect(mmap)
fn pfg1_at_pub(ptr: int, pos: int, end: int) -> int =
  pos + 4 > end ? 0 :
  ((pfg1_byte(ptr, pos) == 112 && pfg1_byte(ptr, pos + 1) == 117 && pfg1_byte(ptr, pos + 2) == 98 && pfg1_is_ws(pfg1_byte(ptr, pos + 3)) == 1) ? 1 : 0);

/// Return 1 if span [pos, end) starts with "iterate(".
effect(mmap)
fn pfg1_at_iterate(ptr: int, pos: int, end: int) -> int =
  pos + 8 > end ? 0 :
  ((pfg1_byte(ptr, pos) == 105 && pfg1_byte(ptr, pos + 1) == 116 && pfg1_byte(ptr, pos + 2) == 101 && pfg1_byte(ptr, pos + 3) == 114 &&
    pfg1_byte(ptr, pos + 4) == 97 && pfg1_byte(ptr, pos + 5) == 116 && pfg1_byte(ptr, pos + 6) == 101 && pfg1_byte(ptr, pos + 7) == 40) ? 1 : 0);

/// Step helper counting top-level comma-separated args after an opening paren.
effect(mmap)
fn pfg1_count_args_step(st: int, i: int, ptr: int, open_pos: int, end: int) -> int =
  let depth = st & 255 in
  let cnt = (st >> 8) & 255 in
  let seen = (st >> 16) & 1 in
  let done = (st >> 17) & 1 in
  done != 0 ? st :
  let p = open_pos + 1 + i in
  p >= end ? (st | (1 << 17)) :
  let b = pfg1_byte(ptr, p) in
  (b == 40 || b == 91 || b == 123) ? ((depth + 1) | (cnt << 8) | (1 << 16)) :
  ((b == 41 || b == 93 || b == 125) ?
    (depth == 1 ? (0 | (cnt << 8) | (seen << 16) | (1 << 17)) : ((depth - 1) | (cnt << 8) | (seen << 16))) :
    ((b == 44 && depth == 1) ? (depth | ((cnt + 1) << 8) | (1 << 16)) :
      (pfg1_is_ws(b) == 0 ? (depth | (cnt << 8) | (1 << 16)) : st)));

/// Count top-level arguments inside (...) starting at open_pos; returns -1 if unclosed.
effect(mmap)
fn pfg1_count_args(ptr: int, open_pos: int, end: int) -> int =
  let rem = end - open_pos - 1 in
  rem <= 0 ? -1 :
  let st = iterate(pfg1_count_args_step, rem, 1, ptr, open_pos, end) in
  let depth = st & 255 in
  let cnt = (st >> 8) & 255 in
  let seen = (st >> 16) & 1 in
  depth != 0 ? -1 : (seen == 0 ? 0 : cnt + 1);

/// Step helper finding the first '(' character index in [pos, end).
effect(mmap)
fn pfg1_find_lparen_step(found: int, i: int, ptr: int, pos: int, end: int) -> int =
  found >= 0 ? found :
  let p = pos + i in
  p >= end ? -1 :
  (pfg1_byte(ptr, p) == 40 ? p : -1);

/// Return index of first '(' in [pos, end), or -1 if absent.
effect(mmap)
fn pfg1_find_lparen(ptr: int, pos: int, end: int) -> int =
  let rem = end - pos in
  rem <= 0 ? -1 : iterate(pfg1_find_lparen_step, rem, -1, ptr, pos, end);

/// Return fn argument count if line [start, end) defines fn/pub fn, else -1.
effect(mmap)
fn pfg1_line_fn_arity(ptr: int, start: int, end: int) -> int =
  let p0 = pfg1_skip_ws(ptr, start, end) in
  let p1 = pfg1_at_pub(ptr, p0, end) == 1 ? pfg1_skip_ws(ptr, p0 + 4, end) : p0 in
  pfg1_at_fn(ptr, p1, end) == 0 ? -1 :
  let lp = pfg1_find_lparen(ptr, p1 + 3, end) in
  lp < 0 ? -1 : pfg1_count_args(ptr, lp, end);

/// Step helper returning the maximum iterate() arg count on line [start, end).
effect(mmap)
fn pfg1_line_iter_step(mx: int, i: int, ptr: int, start: int, end: int) -> int =
  let p = start + i in
  let prev_id = p > start ? pfg1_is_ident(pfg1_byte(ptr, p - 1)) : 0 in
  (prev_id == 0 && pfg1_at_iterate(ptr, p, end) == 1) ?
    (let n = pfg1_count_args(ptr, p + 7, end) in n > mx ? n : mx) : mx;

/// Return max iterate() arg count found on line [start, end), or -1 if none.
effect(mmap)
fn pfg1_line_iter_arity(ptr: int, start: int, end: int) -> int =
  let rem = end - start in
  rem < 8 ? -1 : iterate(pfg1_line_iter_step, rem - 7, -1, ptr, start, end);

/// Step helper counting tab characters (9) in line [start, end).
effect(mmap)
fn pfg1_tsv_tabs_step(cnt: int, i: int, ptr: int, start: int, end: int) -> int =
  pfg1_byte(ptr, start + i) == 9 ? cnt + 1 : cnt;

/// Return number of tab-separated columns on line [start, end).
effect(mmap)
fn pfg1_tsv_line_cols(ptr: int, start: int, end: int) -> int =
  let rem = end - start in
  rem <= 0 ? 0 : 1 + iterate(pfg1_tsv_tabs_step, rem, 0, ptr, start, end);

/// Step helper finding index of first tab byte (9) in [start, end).
effect(mmap)
fn pfg1_tsv_key_end_step(pos: int, i: int, ptr: int, start: int, end: int) -> int =
  pos < end ? pos :
  (pfg1_byte(ptr, start + i) == 9 ? start + i : end);

/// Return end index of column-0 key on TSV line [start, end).
effect(mmap)
fn pfg1_tsv_key_end(ptr: int, start: int, end: int) -> int =
  let rem = end - start in
  rem <= 0 ? start : iterate(pfg1_tsv_key_end_step, rem, end, ptr, start, end);

/// Step helper comparing two equal-length byte spans at base pointers p0 and p1.
effect(mmap)
fn pfg1_span_eq_step(ok: int, i: int, p0: int, p1: int) -> int =
  ok == 0 ? 0 : (pfg1_byte(p0, i) == pfg1_byte(p1, i) ? 1 : 0);

/// Return 1 if byte spans [a0, a1) and [b0, b1) in ptr are identical.
effect(mmap)
fn pfg1_tsv_key_eq(ptr: int, a0: int, a1: int, b0: int, b1: int) -> int =
  let la = a1 - a0 in
  let lb = b1 - b0 in
  la != lb ? 0 :
  (la <= 0 ? 1 : iterate(pfg1_span_eq_step, la, 1, ptr + a0, ptr + b0));

/// Pack GS scan summary: fn_gt6 | (iter_gt6<<8) | (undoc<<16) | (fn_total<<24).
fn pfg1_pack_res(fn_gt6: int, iter_gt6: int, undoc: int, fn_total: int) -> int =
  (fn_gt6 & 255) | ((iter_gt6 & 255) << 8) | ((undoc & 255) << 16) | ((fn_total & 65535) << 24);

/// Extract fn_gt6 count from packed GS scan result.
fn pfg1_res_fn_gt6(r: int) -> int = r & 255;

/// Extract iter_gt6 count from packed GS scan result.
fn pfg1_res_iter_gt6(r: int) -> int = (r >> 8) & 255;

/// Extract undoc count from packed GS scan result.
fn pfg1_res_undoc(r: int) -> int = (r >> 16) & 255;

/// Extract total fn definition count from packed GS scan result.
fn pfg1_res_fn_total(r: int) -> int = (r >> 24) & 65535;

/// Return 1 if packed GS scan result has zero arity and doc violations.
fn pfg1_res_ok(r: int) -> int =
  (pfg1_res_fn_gt6(r) == 0 && pfg1_res_iter_gt6(r) == 0 && pfg1_res_undoc(r) == 0) ? 1 : 0;

/// Step helper scanning one GS line starting at unpacked cursor pos.
effect(mmap)
fn pfg1_scan_gs_step(st: int, i: int, ptr: int, len: int) -> int =
  let pos = st & 65535 in
  let prev_doc = (st >> 16) & 1 in
  let fn_gt6 = (st >> 17) & 63 in
  let iter_gt6 = (st >> 23) & 63 in
  let undoc = (st >> 29) & 63 in
  let fn_tot = (st >> 35) & 1023 in
  pos >= len ? st :
  let e = pfg1_line_end(ptr, pos, len) in
  let next_p = e < len ? e + 1 : len in
  let is_doc = pfg1_line_is_doc(ptr, pos, e) in
  let is_blk = pfg1_line_is_blank(ptr, pos, e) in
  let fa = pfg1_line_fn_arity(ptr, pos, e) in
  let ia = pfg1_line_iter_arity(ptr, pos, e) in
  let new_fgt = fa > 6 ? fn_gt6 + 1 : fn_gt6 in
  let new_igt = ia > 6 ? iter_gt6 + 1 : iter_gt6 in
  let new_und = (fa >= 0 && prev_doc == 0) ? undoc + 1 : undoc in
  let new_tot = fa >= 0 ? fn_tot + 1 : fn_tot in
  let new_pd = is_doc == 1 ? 1 : (is_blk == 1 ? prev_doc : 0) in
  (next_p & 65535) | ((new_pd & 1) << 16) | ((new_fgt & 63) << 17) | ((new_igt & 63) << 23) | ((new_und & 63) << 29) | ((new_tot & 1023) << 35);

/// Scan a raw GS source buffer and return packed arity and doc summary.
effect(mmap)
fn pfg1_scan_gs_buf(ptr: int, len: int) -> int =
  len <= 0 ? 0 :
  let st = iterate(pfg1_scan_gs_step, len, 0, ptr, len) in
  pfg1_pack_res((st >> 17) & 63, (st >> 23) & 63, (st >> 29) & 63, (st >> 35) & 1023);

/// Pack TSV check summary: bad_cols | (dup_keys<<8) | (rows<<16).
fn pfg1_tsv_pack(bad_cols: int, dup_keys: int, rows: int) -> int =
  (bad_cols & 255) | ((dup_keys & 255) << 8) | ((rows & 65535) << 16);

/// Extract bad column-count row total from packed TSV check result.
fn pfg1_tsv_bad_cols(r: int) -> int = r & 255;

/// Extract duplicate column-0 key total from packed TSV check result.
fn pfg1_tsv_dup_keys(r: int) -> int = (r >> 8) & 255;

/// Extract data row total from packed TSV check result.
fn pfg1_tsv_rows(r: int) -> int = (r >> 16) & 65535;

/// Return 1 if packed TSV check result has zero column or duplicate violations.
fn pfg1_tsv_ok(r: int) -> int =
  (pfg1_tsv_bad_cols(r) == 0 && pfg1_tsv_dup_keys(r) == 0) ? 1 : 0;

/// Step helper checking whether key [k0, k1) matches any prior row before limit.
effect(mmap)
fn pfg1_tsv_has_dup_step(st: int, i: int, ptr: int, limit: int, kspan: int) -> int =
  let pos = st & 65535 in
  let found = (st >> 16) & 1 in
  (found != 0 || pos >= limit) ? st :
  let e = pfg1_line_end(ptr, pos, limit) in
  let next_p = e < limit ? e + 1 : limit in
  let p = pfg1_skip_ws(ptr, pos, e) in
  let skip = (p >= e || pfg1_byte(ptr, p) == 35) ? 1 : 0 in
  let k0 = kspan & 65535 in
  let k1 = (kspan >> 16) & 65535 in
  let pk1 = pfg1_tsv_key_end(ptr, pos, e) in
  let eq = skip == 1 ? 0 : pfg1_tsv_key_eq(ptr, pos, pk1, k0, k1) in
  (next_p & 65535) | ((eq & 1) << 16);

/// Return 1 if column-0 key [k0, k1) appeared in an earlier data row before limit.
effect(mmap)
fn pfg1_tsv_has_dup(ptr: int, limit: int, k0: int, k1: int) -> int =
  limit <= 0 ? 0 :
  let st = iterate(pfg1_tsv_has_dup_step, limit, 0, ptr, limit, (k0 & 65535) | ((k1 & 65535) << 16)) in
  (st >> 16) & 1;

/// Step helper scanning one TSV row for column count and prior duplicate key.
effect(mmap)
fn pfg1_tsv_check_step(st: int, i: int, ptr: int, len: int, exp_cols: int) -> int =
  let pos = st & 65535 in
  let bad_c = (st >> 16) & 255 in
  let dup_k = (st >> 24) & 255 in
  let rows = (st >> 32) & 65535 in
  pos >= len ? st :
  let e = pfg1_line_end(ptr, pos, len) in
  let next_p = e < len ? e + 1 : len in
  let p = pfg1_skip_ws(ptr, pos, e) in
  (p >= e || pfg1_byte(ptr, p) == 35) ?
    ((next_p & 65535) | ((bad_c & 255) << 16) | ((dup_k & 255) << 24) | ((rows & 65535) << 32)) :
  let cols = pfg1_tsv_line_cols(ptr, pos, e) in
  let nb = cols != exp_cols ? bad_c + 1 : bad_c in
  let ke = pfg1_tsv_key_end(ptr, pos, e) in
  let nd = pfg1_tsv_has_dup(ptr, pos, pos, ke) == 1 ? dup_k + 1 : dup_k in
  (next_p & 65535) | ((nb & 255) << 16) | ((nd & 255) << 24) | (((rows + 1) & 65535) << 32);

/// Check TSV buffer for exact column count and unique column-0 keys.
effect(mmap)
fn pfg1_tsv_check_buf(ptr: int, len: int, exp_cols: int) -> int =
  len <= 0 ? 0 :
  let st = iterate(pfg1_tsv_check_step, len, 0, ptr, len, exp_cols) in
  pfg1_tsv_pack((st >> 16) & 255, (st >> 24) & 255, (st >> 32) & 65535);

/// Return 1 if both GS pre-flight scan and TSV check passed cleanly.
fn pfg1_preflight_ok(gs_res: int, tsv_res: int) -> int =
  (pfg1_res_ok(gs_res) == 1 && pfg1_tsv_ok(tsv_res) == 1) ? 1 : 0;
