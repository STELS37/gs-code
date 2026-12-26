import "std/slice.gs"

// Pure-GS zero-libc symbol impact analyzer (zero recursion).
// Usage: gs_impact.elf <file.gs> <symbol> [--json]

/// Reads a little-endian 16-bit unsigned integer from buffer b at offset off.
fn w22_gs_impact_197516_rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

/// Reads a little-endian 32-bit unsigned integer from buffer b at offset off.
fn w22_gs_impact_197516_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset off.
fn w22_gs_impact_197516_rd_u64(b:int, off:int) -> int =
  w22_gs_impact_197516_rd_u32(b, off) + w22_gs_impact_197516_rd_u32(b, off + 4) * 4294967296;

/// Writes a little-endian 16-bit unsigned integer into buffer b at offset off.
fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  w0 + w1;

/// Writes a little-endian 32-bit unsigned integer into buffer b at offset off.
fn w22_gs_impact_197516_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

/// Returns 1 if byte c is ASCII whitespace.
fn w29_impact_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Returns 1 if byte c is an ASCII letter or underscore.
fn w29_impact_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Returns 1 if byte c is an ASCII letter, digit, or underscore.
fn w22_gs_impact_197516_is_alnum(c:int) -> int =
  (w29_impact_is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Computes 2 raised to integer exponent e.
fn w22_gs_impact_197516_pow2(e:int) -> int =
  e == 0 ? 1 : e == 1 ? 2 : e == 2 ? 4 : e == 3 ? 8 :
  e == 4 ? 16 : e == 5 ? 32 : e == 6 ? 64 : e == 7 ? 128 :
  e == 8 ? 256 : e == 9 ? 512 : e == 10 ? 1024 : e == 11 ? 2048 :
  e == 12 ? 4096 : e == 13 ? 8192 : e == 14 ? 16384 : e == 15 ? 32768 :
  e == 16 ? 65536 : e == 17 ? 131072 : e == 18 ? 262144 : e == 19 ? 524288 :
  e == 20 ? 1048576 : e == 21 ? 2097152 : e == 22 ? 4194304 : e == 23 ? 8388608 :
  e == 24 ? 16777216 : e == 25 ? 33554432 : e == 26 ? 67108864 : e == 27 ? 134217728 :
  e == 28 ? 268435456 : e == 29 ? 536870912 : e == 30 ? 1073741824 : 2147483648;

/// Bitwise-ORs one 32-bit word pair across effect mask arrays.
fn or_u32_step(acc:int, i:int, b:int) -> int =
  let a = w22_gs_impact_197516_rd_u32(b, 440) in
  let c = w22_gs_impact_197516_rd_u32(b, 444) in
  let p = w22_gs_impact_197516_pow2(i) in
  (((a / p) % 2) == 1 || ((c / p) % 2) == 1) ? (acc + p) : acc;

/// Bitwise-ORs multi-word effect masks from c into a inside buffer b.
fn or_u32(b:int, a:int, c:int) -> int =
  let u0 = w22_gs_impact_197516_wr_u32(b, 440, a) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 444, c) in
  iterate(or_u32_step, 32 + (u0 + u1) * 0, 0, b);



effect(write, mmap)
/// Writes NUL-terminated string at pointer p to file descriptor fd.
fn w22_gs_impact_197516_wr_cstr(fd:int, p:int) -> int =
  sys_write(fd, p, bslice_cstr_len(p, 65536));

// Generic non-recursive scanners on input @ b+65536
/// Advances cursor past one whitespace byte if present.
fn w22_gs_impact_197516_skip_ws_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = w22_gs_impact_197516_rd_u32(b, 448) in
  (p < e && w29_impact_is_ws(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

/// Skips leading whitespace in buffer range [p, e).
fn w22_gs_impact_197516_skip_ws(b:int, p:int, e:int) -> int =
  let u = w22_gs_impact_197516_wr_u32(b, 448, e) in
  (iterate(w22_gs_impact_197516_skip_ws_step, (e > p ? e - p : 0) + u * 0, p, b)) % 1048576;

/// Decrements end cursor past one trailing whitespace byte if present.
fn trim_end_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let s = w22_gs_impact_197516_rd_u32(b, 448) in
  (e > s && w29_impact_is_ws(buf_byte(b, 65536 + e - 1)) == 1) ? (e - 1) : (1048576 + e);

/// Trims trailing whitespace in buffer range [s, e).
fn trim_end_ws(b:int, s:int, e:int) -> int =
  let u = w22_gs_impact_197516_wr_u32(b, 448, s) in
  (iterate(trim_end_step, (e > s ? e - s : 0) + u * 0, e, b)) % 1048576;

/// Advances cursor past one identifier character if valid.
fn w22_gs_impact_197516_skip_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = w22_gs_impact_197516_rd_u32(b, 448) in
  (p < e && w22_gs_impact_197516_is_alnum(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

/// Skips identifier characters in buffer range [p, e).
fn w22_gs_impact_197516_skip_ident(b:int, p:int, e:int) -> int =
  let u = w22_gs_impact_197516_wr_u32(b, 448, e) in
  (iterate(w22_gs_impact_197516_skip_ident_step, (e > p ? e - p : 0) + u * 0, p, b)) % 1048576;

/// Scans one byte forward searching for delimiter character.
fn w22_gs_impact_197516_find_ch_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = w22_gs_impact_197516_rd_u32(b, 448) in
  let ch = w22_gs_impact_197516_rd_u32(b, 452) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == ch ? (1048576 + p) : (p + 1);

/// Returns offset of first occurrence of byte ch in [p, e), or -1.
fn w22_gs_impact_197516_find_char(b:int, p:int, e:int, ch:int) -> int =
  p >= e ? e :
  let u0 = w22_gs_impact_197516_wr_u32(b, 448, e) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 452, ch) in
  (iterate(w22_gs_impact_197516_find_ch_step, (e - p) + (u0 + u1) * 0, p, b)) % 1048576;

/// Scans for a double-slash line comment marker.
fn strip_cmt_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = w22_gs_impact_197516_rd_u32(b, 448) in
  p + 1 >= e ? (1048576 + e) :
  (buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (1048576 + p) : (p + 1);

/// Returns effective end offset of [s, e) with trailing line comment stripped.
fn line_strip_comment(b:int, s:int, e:int) -> int =
  s + 1 >= e ? e :
  let u = w22_gs_impact_197516_wr_u32(b, 448, e) in
  (iterate(strip_cmt_step, (e - s) + u * 0, s, b)) % 1048576;

// Name tables: [len: u8, bytes...] with stride 64
/// Compares one byte pair and clears equality state on mismatch.
fn w22_gs_impact_197516_eq_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = w22_gs_impact_197516_rd_u32(b, 352) in
  let ent = w22_gs_impact_197516_rd_u32(b, 360) in
  (buf_byte(b, s + k) == buf_byte(b, ent + 1 + k)) ? 1 : 0;

/// Copies one byte within buffer b during bounded copy.
fn w22_gs_impact_197516_copy_b_step(acc:int, k:int, b:int) -> int =
  let s = w22_gs_impact_197516_rd_u32(b, 352) in
  let dst = w22_gs_impact_197516_rd_u32(b, 360) in
  let w = buf_set_byte(b, dst + k, buf_byte(b, s + k)) in
  acc + w * 0;

/// Returns 1 if slice [abs_s, len) matches symbol table entry ent.
fn match_entry(b:int, abs_s:int, len:int, ent:int) -> int =
  buf_byte(b, ent) != len ? 0 :
  let u0 = w22_gs_impact_197516_wr_u32(b, 352, abs_s) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 360, ent) in
  iterate(w22_gs_impact_197516_eq_step, len + (u0 + u1) * 0, 1, b);

/// Checks table entry i for a match against query slice.
fn find_tbl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = w22_gs_impact_197516_rd_u32(b, 368) in
  let abs_s = w22_gs_impact_197516_rd_u32(b, 424) in
  let len = w22_gs_impact_197516_rd_u32(b, 432) in
  match_entry(b, abs_s, len, base + i * 64) == 1 ? i : acc;

/// Looks up slice [abs_s, len) in table [base, cnt) and returns index or -1.
fn tbl_lookup_abs(b:int, base:int, cnt:int, abs_s:int, len:int) -> int =
  (cnt == 0 || len <= 0 || len > 62) ? (0 - 1) :
  let u0 = w22_gs_impact_197516_wr_u32(b, 368, base) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 424, abs_s) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 432, len) in
  iterate(find_tbl_step, cnt + (u0 + u1 + u2) * 0, 0 - 1, b);

// Lexicographic compare of two table entries [len, bytes...] -> 1 if a < b
/// Compares one byte pair for lexicographical ordering of table entries.
fn cmp_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc :
  let ea = w22_gs_impact_197516_rd_u32(b, 352) in
  let eb = w22_gs_impact_197516_rd_u32(b, 360) in
  let ca = buf_byte(b, ea + 1 + k) in
  let cb = buf_byte(b, eb + 1 + k) in
  ca < cb ? 1 : (ca > cb ? 2 : 0);

/// Returns 1 if table entry ea sorts lexicographically before eb.
fn entry_lt(b:int, ea:int, eb:int) -> int =
  let la = buf_byte(b, ea) in
  let lb = buf_byte(b, eb) in
  let ml = la < lb ? la : lb in
  let u0 = w22_gs_impact_197516_wr_u32(b, 352, ea) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 360, eb) in
  let r = iterate(cmp_step, ml + (u0 + u1) * 0, 0, b) in
  r == 1 ? 1 : (r == 2 ? 0 : (la < lb ? 1 : 0));

// Effect name management @ 1024 (max 32 x 64 B -> 1024..3071)
/// Registers effect token [abs_s, len) if absent and returns its effect index.
fn eff_add_abs(b:int, abs_s:int, len:int) -> int =
  (len <= 0 || len > 62) ? (0 - 1) :
  let ec = w22_gs_impact_197516_rd_u32(b, 288) in
  let ex = tbl_lookup_abs(b, 1024, ec, abs_s, len) in
  ex >= 0 ? ex :
  ec >= 32 ? (0 - 1) :
  let ent = 1024 + ec * 64 in
  let u0 = buf_set_byte(b, ent, len) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 352, abs_s) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 360, ent + 1) in
  let c0 = iterate(w22_gs_impact_197516_copy_b_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = w22_gs_impact_197516_wr_u32(b, 288, ec + 1 + c0 * 0) in
  ec + u3 * 0;

// Check if bytes[abs_s..abs_s+len) == "pure"
/// Returns 1 if slice [abs_s, len) equals the pure effect keyword.
fn is_pure_abs(b:int, abs_s:int, len:int) -> int =
  (len == 4 && buf_byte(b, abs_s) == 112 && buf_byte(b, abs_s + 1) == 117 &&
   buf_byte(b, abs_s + 2) == 114 && buf_byte(b, abs_s + 3) == 101) ? 1 : 0;

// Parse comma-separated effect list stored at b+3072 (len in b+3071), OR into fn_decl_eff_mask[fi]
/// Copies one non-whitespace byte of an effect annotation slice.
fn copy_eff_strip_step(acc:int, k:int, b:int) -> int =
  let p = w22_gs_impact_197516_rd_u32(b, 352) + k in
  let c = buf_byte(b, 65536 + p) in
  (c == 32 || c == 9 || c == 13) ? acc :
  acc >= 60 ? acc :
  let w = buf_set_byte(b, 3072 + acc, c) in
  acc + 1 + w * 0;

/// Stores pending effect annotation range [s, e) for the upcoming fn declaration.
fn save_pending_eff(b:int, s:int, e:int) -> int =
  let u0 = w22_gs_impact_197516_wr_u32(b, 352, s) in
  let n = iterate(copy_eff_strip_step, (e > s ? e - s : 0) + u0 * 0, 0, b) in
  w22_gs_impact_197516_wr_u32(b, 3064, n);

/// Splits and records one effect token from the pending effect clause.
fn add_eff_tokens_step(acc:int, k:int, b:int) -> int =
  let total = w22_gs_impact_197516_rd_u32(b, 3064) in
  acc >= total ? acc :
  let fi = w22_gs_impact_197516_rd_u32(b, 476) in
  let s = acc in
  let e = (iterate(find_ch_eff_step, total - s, s, b)) % 65536 in
  let len = e - s in
  let r0 = (len > 0 && is_pure_abs(b, 3072 + s, len) == 0) ? (
    let ei = eff_add_abs(b, 3072 + s, len) in
    ei >= 0 ? (
      let cur = w22_gs_impact_197516_rd_u32(b, 24576 + fi * 4) in
      w22_gs_impact_197516_wr_u32(b, 24576 + fi * 4, or_u32(b, cur, w22_gs_impact_197516_pow2(ei)))
    ) : 0
  ) : 0 in
  e + 1 + r0 * 0;

/// Scans for delimiter inside a pending effect clause.
fn find_ch_eff_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let p = acc % 65536 in
  done == 1 ? acc :
  let tot = w22_gs_impact_197516_rd_u32(b, 3064) in
  p >= tot ? (65536 + tot) :
  buf_byte(b, 3072 + p) == 44 ? (65536 + p) : (p + 1);

/// Attaches saved pending effect annotations to function entry fi.
fn apply_pending_eff(b:int, fi:int) -> int =
  let n = w22_gs_impact_197516_rd_u32(b, 3064) in
  let dst = 26624 + fi * 64 in
  n == 0 ? (
    let w0 = buf_set_byte(b, dst, 4) in
    let w1 = buf_set_byte(b, dst + 1, 112) in
    let w2 = buf_set_byte(b, dst + 2, 117) in
    let w3 = buf_set_byte(b, dst + 3, 114) in
    let w4 = buf_set_byte(b, dst + 4, 101) in
    w22_gs_impact_197516_wr_u32(b, 3064, 0) + (w0 + w1 + w2 + w3 + w4) * 0
  ) : (
    let u0 = buf_set_byte(b, dst, n) in
    let u1 = w22_gs_impact_197516_wr_u32(b, 352, 3072) in
    let u2 = w22_gs_impact_197516_wr_u32(b, 360, dst + 1) in
    let c0 = iterate(w22_gs_impact_197516_copy_b_step, n + (u0 + u1 + u2) * 0, 0, b) in
    let u3 = w22_gs_impact_197516_wr_u32(b, 476, fi) in
    let t0 = iterate(add_eff_tokens_step, 32 + (c0 + u3) * 0, 0, b) in
    w22_gs_impact_197516_wr_u32(b, 3064, 0) + t0 * 0
  );

// Keywords
/// Returns 1 if slice [p, e) equals the keyword "law".
fn is_kw_law(b:int, p:int, e:int) -> int =
  (p + 4 <= e && buf_byte(b, 65536 + p) == 108 && buf_byte(b, 65536 + p + 1) == 97 &&
   buf_byte(b, 65536 + p + 2) == 119 && w29_impact_is_ws(buf_byte(b, 65536 + p + 3)) == 1) ? 1 : 0;

/// Returns 1 if slice [p, e) equals the keyword "effect".
fn is_kw_effect(b:int, p:int, e:int) -> int =
  (p + 6 <= e && buf_byte(b, 65536 + p) == 101 && buf_byte(b, 65536 + p + 1) == 102 &&
   buf_byte(b, 65536 + p + 2) == 102 && buf_byte(b, 65536 + p + 3) == 101 &&
   buf_byte(b, 65536 + p + 4) == 99 && buf_byte(b, 65536 + p + 5) == 116) ? 1 : 0;

/// Returns 1 if slice [p, e) equals the keyword "fn".
fn is_kw_fn(b:int, p:int, e:int) -> int =
  (p + 3 <= e && buf_byte(b, 65536 + p) == 102 && buf_byte(b, 65536 + p + 1) == 110 &&
   w29_impact_is_ws(buf_byte(b, 65536 + p + 2)) == 1) ? 1 : 0;

/// Registers a function symbol entry with body bounds [nr, e) in buffer b.
fn fn_add(b:int, s:int, len:int, nr:int, e:int) -> int =
  let fcnt = w22_gs_impact_197516_rd_u32(b, 272) in
  (fcnt >= 256 || len <= 0 || len > 62) ? (0 - 1) :
  let cf = w22_gs_impact_197516_rd_u32(b, 344) in
  let c0 = (cf < 256 && w22_gs_impact_197516_rd_u32(b, 21504 + cf * 4) == 0) ? w22_gs_impact_197516_wr_u32(b, 21504 + cf * 4, nr - 1) : 0 in
  let ent = 4096 + fcnt * 64 in
  let u0 = buf_set_byte(b, ent, len + c0 * 0) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 352, 65536 + s) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 360, ent + 1) in
  let cp = iterate(w22_gs_impact_197516_copy_b_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = w22_gs_impact_197516_wr_u32(b, 20480 + fcnt * 4, nr) in
  let u4 = w22_gs_impact_197516_wr_u32(b, 21504 + fcnt * 4, 0) in
  let u5 = w22_gs_impact_197516_wr_u32(b, 22528 + fcnt * 4, s) in
  let u6 = w22_gs_impact_197516_wr_u32(b, 23552 + fcnt * 4, e) in
  let u7 = w22_gs_impact_197516_wr_u32(b, 344, fcnt) in
  let u8 = w22_gs_impact_197516_wr_u32(b, 272, fcnt + 1 + cp * 0) in
  let ef = apply_pending_eff(b, fcnt + (u3 + u4 + u5 + u6 + u7 + u8) * 0) in
  fcnt + ef * 0;

/// Registers a law declaration entry with body bounds [ls, le) in buffer b.
fn law_add(b:int, s:int, len:int, ls:int, le:int) -> int =
  let lc = w22_gs_impact_197516_rd_u32(b, 280) in
  (lc >= 64 || len <= 0 || len > 62) ? 0 :
  let ent = 53248 + lc * 64 in
  let u0 = buf_set_byte(b, ent, len) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 352, 65536 + s) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 360, ent + 1) in
  let cp = iterate(w22_gs_impact_197516_copy_b_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = w22_gs_impact_197516_wr_u32(b, 57344 + lc * 4, ls) in
  let u4 = w22_gs_impact_197516_wr_u32(b, 57600 + lc * 4, le) in
  w22_gs_impact_197516_wr_u32(b, 280, lc + 1) + (cp + u3 + u4) * 0;

/// Parses a function declaration line and attaches any pending effects.
fn parse_fn_decl(b:int, s:int, e:int, nr:int) -> int =
  let ns = w22_gs_impact_197516_skip_ws(b, s + 2, e) in
  let ne = w22_gs_impact_197516_skip_ident(b, ns, e) in
  let lp = w22_gs_impact_197516_skip_ws(b, ne, e) in
  (ne > ns && lp < e && buf_byte(b, 65536 + lp) == 40) ? fn_add(b, ns, ne - ns, nr, e) : 0;

/// Classifies and parses one source line for effect, fn, or law declarations.
fn w22_gs_impact_197516_parse_line(b:int, s0:int, e0:int, nr:int) -> int =
  let e1 = line_strip_comment(b, s0, e0) in
  let s = w22_gs_impact_197516_skip_ws(b, s0, e1) in
  let e = trim_end_ws(b, s, e1) in
  s >= e ? 0 :
  let u_ne = w22_gs_impact_197516_wr_u32(b, 336, nr) in
  is_kw_law(b, s, e) == 1 ? (
    let ns = w22_gs_impact_197516_skip_ws(b, s + 3, e) in
    let ne = w22_gs_impact_197516_skip_ident(b, ns, e) in
    (ne > ns ? law_add(b, ns, ne - ns, s, e) : 0) + u_ne * 0
  ) :
  is_kw_effect(b, s, e) == 1 ? (
    let lp = w22_gs_impact_197516_skip_ws(b, s + 6, e) in
    (lp < e && buf_byte(b, 65536 + lp) == 40) ? (
      let rp = w22_gs_impact_197516_find_char(b, lp + 1, e, 41) in
      rp >= e ? 0 :
      let sv = save_pending_eff(b, lp + 1, rp) in
      let rest = w22_gs_impact_197516_skip_ws(b, rp + 1, e) in
      rest < e && is_kw_fn(b, rest, e) == 1 ? (parse_fn_decl(b, rest, e, nr) + (sv + u_ne) * 0) : (sv + u_ne * 0)
    ) : 0
  ) :
  is_kw_fn(b, s, e) == 1 ? (parse_fn_decl(b, s, e, nr) + u_ne * 0) :
  let cf = w22_gs_impact_197516_rd_u32(b, 344) in
  (cf < 256 ? w22_gs_impact_197516_wr_u32(b, 23552 + cf * 4, e) : 0) + u_ne * 0;

/// Splits input source buffer into lines and parses each declaration.
fn lines_step(acc:int, k:int, b:int) -> int =
  let sz = w22_gs_impact_197516_rd_u32(b, 256) in
  acc >= sz ? acc :
  let nr = w22_gs_impact_197516_rd_u32(b, 328) + 1 in
  let u = w22_gs_impact_197516_wr_u32(b, 328, nr) in
  let nl = w22_gs_impact_197516_find_char(b, acc, sz, 10) in
  let r = w22_gs_impact_197516_parse_line(b, acc, nl, nr) in
  nl + 1 + (u + r) * 0;

/// Records a directed call graph edge from caller u to callee v.
fn w22_gs_impact_197516_add_edge(b:int, u:int, v:int) -> int =
  (u < 0 || v < 0 || u == v) ? 0 :
  let ec = w22_gs_impact_197516_rd_u32(b, 408) in
  ec >= 4096 ? 0 :
  let u0 = wr_u16(b, 36864 + ec * 4, u) in
  let u1 = wr_u16(b, 36864 + ec * 4 + 2, v) in
  w22_gs_impact_197516_wr_u32(b, 408, ec + 1) + (u0 + u1) * 0;

/// Scans forward for the first equals sign in a function declaration.
fn w22_gs_impact_197516_find_eq_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = w22_gs_impact_197516_rd_u32(b, 448) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == 61 ? (1048576 + p) : (p + 1);

/// Returns offset of first '=' in [p, e), or -1 if absent.
fn find_first_eq(b:int, p:int, e:int) -> int =
  p >= e ? e :
  let u = w22_gs_impact_197516_wr_u32(b, 448, e) in
  (iterate(w22_gs_impact_197516_find_eq_step, (e - p) + u * 0, p, b)) % 1048576;

/// Scans one identifier token inside a function body for callee edges.
fn w22_gs_impact_197516_scan_calls_step(acc:int, k:int, b:int) -> int =
  let e = w22_gs_impact_197516_rd_u32(b, 472) in
  acc >= e ? acc :
  let p = acc in
  (p + 1 < e && buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (
    w22_gs_impact_197516_find_char(b, p, e, 10) + 1
  ) :
  w29_impact_is_alpha(buf_byte(b, 65536 + p)) == 1 ? (
    let fi = w22_gs_impact_197516_rd_u32(b, 476) in
    let fcnt = w22_gs_impact_197516_rd_u32(b, 272) in
    let ie = w22_gs_impact_197516_skip_ident(b, p, e) in
    let sp = w22_gs_impact_197516_skip_ws(b, ie, e) in
    let r0 = (sp < e && buf_byte(b, 65536 + sp) == 40) ? (
      let callee = tbl_lookup_abs(b, 4096, fcnt, 65536 + p, ie - p) in
      callee >= 0 ? w22_gs_impact_197516_add_edge(b, fi, callee) : 0
    ) : 0 in
    ie + r0 * 0
  ) : (p + 1);

/// Extracts all callee references inside function entry fi.
fn scan_fn_calls_step(acc:int, fi:int, b:int) -> int =
  let bs = w22_gs_impact_197516_rd_u32(b, 22528 + fi * 4) in
  let be = w22_gs_impact_197516_rd_u32(b, 23552 + fi * 4) in
  let eqp = find_first_eq(b, bs, be) in
  eqp >= be ? acc :
  let u0 = w22_gs_impact_197516_wr_u32(b, 472, be) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 476, fi) in
  let r = iterate(w22_gs_impact_197516_scan_calls_step, (be - (eqp + 1)) + (u0 + u1) * 0, eqp + 1, b) in
  acc + r * 0;

// Copy decl -> req eff masks
/// Copies direct effects of function fi into its transitive effect mask.
fn copy_eff_step(acc:int, fi:int, b:int) -> int =
  w22_gs_impact_197516_wr_u32(b, 25600 + fi * 4, w22_gs_impact_197516_rd_u32(b, 24576 + fi * 4)) + acc * 0;

// Transitive effect propagation over edge list
/// Propagates callee transitive effects across one call graph edge i.
fn prop_eff_step(acc:int, i:int, b:int) -> int =
  let u = w22_gs_impact_197516_rd_u16(b, 36864 + i * 4) in
  let v = w22_gs_impact_197516_rd_u16(b, 36864 + i * 4 + 2) in
  let mu = w22_gs_impact_197516_rd_u32(b, 25600 + u * 4) in
  let mv = w22_gs_impact_197516_rd_u32(b, 25600 + v * 4) in
  let nxt = or_u32(b, mu, mv) in
  nxt != mu ? (w22_gs_impact_197516_wr_u32(b, 25600 + u * 4, nxt) + acc) : acc;

/// Runs one fixed-point transitive effect propagation pass.
fn prop_eff_pass(acc:int, p:int, b:int) -> int =
  let ec = w22_gs_impact_197516_rd_u32(b, 408) in
  iterate(prop_eff_step, ec, 0, b) + acc * 0 + p * 0;

// Collect unique callers/callees for target_i
/// Checks whether 16-bit entry k equals target value val.
fn has_u16_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let base = w22_gs_impact_197516_rd_u32(b, 456) in
  let want = w22_gs_impact_197516_rd_u32(b, 460) in
  w22_gs_impact_197516_rd_u16(b, base + k * 2) == want ? 1 : 0;

/// Appends val to unique 16-bit array at base if not already present.
fn add_unique_u16(b:int, base:int, cnt_off:int, val:int) -> int =
  let cnt = w22_gs_impact_197516_rd_u32(b, cnt_off) in
  let u0 = w22_gs_impact_197516_wr_u32(b, 456, base) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 460, val) in
  let found = cnt > 0 ? iterate(has_u16_step, cnt + (u0 + u1) * 0, 0, b) : 0 in
  found == 1 ? 0 :
  let w = wr_u16(b, base + cnt * 2, val) in
  w22_gs_impact_197516_wr_u32(b, cnt_off, cnt + 1) + w * 0;

/// Collects transitive callers or callees for impact reachability step i.
fn collect_cc_step(acc:int, i:int, b:int) -> int =
  let ti = w22_gs_impact_197516_rd_u32(b, 296) in
  let u = w22_gs_impact_197516_rd_u16(b, 36864 + i * 4) in
  let v = w22_gs_impact_197516_rd_u16(b, 36864 + i * 4 + 2) in
  let r0 = v == ti ? add_unique_u16(b, 58368, 480, u) : 0 in
  let r1 = u == ti ? add_unique_u16(b, 58880, 484, v) : 0 in
  acc + (r0 + r1) * 0;

// Check if target symbol appears as whole word inside law body
/// Checks whether law li references any impacted function symbol.
fn law_match_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let s = w22_gs_impact_197516_rd_u32(b, 448) in
  let e = w22_gs_impact_197516_rd_u32(b, 452) in
  let ti = w22_gs_impact_197516_rd_u32(b, 296) in
  let ent = 4096 + ti * 64 in
  let slen = buf_byte(b, ent) in
  let p = s + k in
  (p + slen > e) ? 0 :
  let before_ok = (p == s || w22_gs_impact_197516_is_alnum(buf_byte(b, 65536 + p - 1)) == 0) ? 1 : 0 in
  let after_ok = (p + slen == e || w22_gs_impact_197516_is_alnum(buf_byte(b, 65536 + p + slen)) == 0) ? 1 : 0 in
  (before_ok == 1 && after_ok == 1 && match_entry(b, 65536 + p, slen, ent) == 1) ? 1 : 0;

/// Appends law li to the impacted law list if it references an impacted symbol.
fn collect_laws_step(acc:int, li:int, b:int) -> int =
  let ls = w22_gs_impact_197516_rd_u32(b, 57344 + li * 4) in
  let le = w22_gs_impact_197516_rd_u32(b, 57600 + li * 4) in
  let u0 = w22_gs_impact_197516_wr_u32(b, 448, ls) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 452, le) in
  let m = le > ls ? iterate(law_match_step, (le - ls) + (u0 + u1) * 0, 0, b) : 0 in
  let r = m == 1 ? add_unique_u16(b, 59392, 488, li) : 0 in
  acc + r * 0;

// Selection sort on u16 index array pointing into name table @ tbl_base
/// Performs one inner selection/insertion comparison for sorting u16 indices.
fn w22_gs_impact_197516_sort_inner_step(acc:int, j:int, b:int) -> int =
  let arr = w22_gs_impact_197516_rd_u32(b, 456) in
  let tbl = w22_gs_impact_197516_rd_u32(b, 460) in
  let i = w22_gs_impact_197516_rd_u32(b, 464) in
  let jj = i + 1 + j in
  let vi = w22_gs_impact_197516_rd_u16(b, arr + i * 2) in
  let vj = w22_gs_impact_197516_rd_u16(b, arr + jj * 2) in
  entry_lt(b, tbl + vj * 64, tbl + vi * 64) == 1 ? (
    let w0 = wr_u16(b, arr + i * 2, vj) in
    let w1 = wr_u16(b, arr + jj * 2, vi) in
    acc + (w0 + w1) * 0
  ) : acc;

/// Runs one outer pass of lexicographical index sorting.
fn w22_gs_impact_197516_sort_outer_step(acc:int, i:int, b:int) -> int =
  let cnt = w22_gs_impact_197516_rd_u32(b, 468) in
  let rem = cnt - i - 1 in
  rem <= 0 ? acc :
  let u = w22_gs_impact_197516_wr_u32(b, 464, i) in
  iterate(w22_gs_impact_197516_sort_inner_step, rem + u * 0, 0, b) + acc * 0;

/// Sorts u16 index array [arr, cnt) lexicographically by symbol table tbl.
fn sort_u16_by_tbl(b:int, arr:int, cnt:int, tbl:int) -> int =
  cnt <= 1 ? 0 :
  let u0 = w22_gs_impact_197516_wr_u32(b, 456, arr) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 460, tbl) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 468, cnt) in
  iterate(w22_gs_impact_197516_sort_outer_step, cnt + (u0 + u1 + u2) * 0, 0, b);

// Collect transitive effects for target_i
/// Collects transitive effect index ei into the output effect list.
fn collect_teff_step(acc:int, ei:int, b:int) -> int =
  let mask = w22_gs_impact_197516_rd_u32(b, 496) in
  ((mask / w22_gs_impact_197516_pow2(ei)) % 2) == 1 ? add_unique_u16(b, 59520, 492, ei) : acc;

// Write [len, bytes...] entry
effect(write)
/// Writes the name string of table entry ent to stdout.
fn wr_entry(b:int, ent:int) -> int =
  sys_write(1, b + ent + 1, buf_byte(b, ent));

effect(write, mmap)
/// Writes formatted effect entry i in impact output.
fn wr_eff_list_step(acc:int, i:int, b:int) -> int =
  let ei = w22_gs_impact_197516_rd_u16(b, 59520 + i * 2) in
  let w0 = i > 0 ? sys_write(1, ",", 1) : 0 in
  let w1 = wr_entry(b, 1024 + ei * 64) in
  acc + w0 + w1;

effect(write, mmap)
/// Writes plain-text impact list entry i to stdout.
fn wr_list_txt_step(acc:int, i:int, b:int) -> int =
  let arr = w22_gs_impact_197516_rd_u32(b, 456) in
  let tbl = w22_gs_impact_197516_rd_u32(b, 460) in
  let idx = w22_gs_impact_197516_rd_u16(b, arr + i * 2) in
  let w0 = sys_write(1, " ", 1) in
  let w1 = wr_entry(b, tbl + idx * 64) in
  acc + w0 + w1;

effect(write, mmap)
/// Writes JSON-formatted impact list entry i to stdout.
fn wr_list_json_step(acc:int, i:int, b:int) -> int =
  let arr = w22_gs_impact_197516_rd_u32(b, 456) in
  let tbl = w22_gs_impact_197516_rd_u32(b, 460) in
  let idx = w22_gs_impact_197516_rd_u16(b, arr + i * 2) in
  let w0 = i > 0 ? sys_write(1, ",\"", 2) : sys_write(1, "\"", 1) in
  let w1 = wr_entry(b, tbl + idx * 64) in
  let w2 = sys_write(1, "\"", 1) in
  acc + w0 + w1 + w2;

effect(write, exit_group, mmap)
/// Emits symbol-not-found diagnostic for sym_p in file_p.
fn emit_not_found(file_p:int, sym_p:int) -> int =
  let w0 = sys_write(2, "GS_IMPACT=FAIL reason=symbol_not_found symbol=", 46) in
  let w1 = w22_gs_impact_197516_wr_cstr(2, sym_p) in
  let w2 = sys_write(2, " file=", 6) in
  let w3 = w22_gs_impact_197516_wr_cstr(2, file_p) in
  let w4 = sys_write(2, "\n", 1) in
  sys_exit((w0 + w1 + w2 + w3 + w4) >= 0 ? 1 : 1);

effect(write, exit_group, mmap)
/// Writes full impact analysis report for target function ti as JSON.
fn emit_json(b:int, file_p:int, sym_p:int, ti:int) -> int =
  let nc = w22_gs_impact_197516_rd_u32(b, 480) in
  let ne = w22_gs_impact_197516_rd_u32(b, 484) in
  let nl = w22_gs_impact_197516_rd_u32(b, 488) in
  let nte = w22_gs_impact_197516_rd_u32(b, 492) in
  let a0 = sys_write(1, "{\"file\":\"", 9) in
  let a1 = w22_gs_impact_197516_wr_cstr(1, file_p) in
  let a2 = sys_write(1, "\",\"symbol\":\"", 12) in
  let a3 = w22_gs_impact_197516_wr_cstr(1, sym_p) in
  let a4 = sys_write(1, "\",\"start\":", 10) in
  let a5 = sys_write_i64(1, w22_gs_impact_197516_rd_u32(b, 20480 + ti * 4)) in
  let a6 = sys_write(1, ",\"end\":", 7) in
  let a7 = sys_write_i64(1, w22_gs_impact_197516_rd_u32(b, 21504 + ti * 4)) in
  let a8 = sys_write(1, ",\"declared_effects\":\"", 21) in
  let a9 = wr_entry(b, 26624 + ti * 64) in
  let aa = sys_write(1, "\",\"transitive_effects\":\"", 24) in
  let ab = nte == 0 ? sys_write(1, "pure", 4) : iterate(wr_eff_list_step, nte, 0, b) in
  let ac = sys_write(1, "\",\"callers\":[", 13) in
  let u0 = w22_gs_impact_197516_wr_u32(b, 456, 58368) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 460, 4096) in
  let ad = iterate(wr_list_json_step, nc + (u0 + u1) * 0, 0, b) in
  let ae = sys_write(1, "],\"callees\":[", 13) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 456, 58880) in
  let u3 = w22_gs_impact_197516_wr_u32(b, 460, 4096) in
  let af = iterate(wr_list_json_step, ne + (u2 + u3) * 0, 0, b) in
  let ag = sys_write(1, "],\"laws\":[", 10) in
  let u4 = w22_gs_impact_197516_wr_u32(b, 456, 59392) in
  let u5 = w22_gs_impact_197516_wr_u32(b, 460, 53248) in
  let ah = iterate(wr_list_json_step, nl + (u4 + u5) * 0, 0, b) in
  let ai = sys_write(1, "]}\n", 3) in
  sys_exit((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + aa + ab + ac + ad + ae + af + ag + ah + ai) > 0 ? 0 : 1);

effect(write, exit_group, mmap)
/// Writes full impact analysis report for target function ti as plain text.
fn emit_text(b:int, file_p:int, sym_p:int, ti:int) -> int =
  let nc = w22_gs_impact_197516_rd_u32(b, 480) in
  let ne = w22_gs_impact_197516_rd_u32(b, 484) in
  let nl = w22_gs_impact_197516_rd_u32(b, 488) in
  let nte = w22_gs_impact_197516_rd_u32(b, 492) in
  let a0 = sys_write(1, "IMPACT ", 7) in
  let a1 = w22_gs_impact_197516_wr_cstr(1, file_p) in
  let a2 = sys_write(1, " :: ", 4) in
  let a3 = w22_gs_impact_197516_wr_cstr(1, sym_p) in
  let a4 = sys_write(1, " (L", 3) in
  let a5 = sys_write_i64(1, w22_gs_impact_197516_rd_u32(b, 20480 + ti * 4)) in
  let a6 = sys_write(1, "-", 1) in
  let a7 = sys_write_i64(1, w22_gs_impact_197516_rd_u32(b, 21504 + ti * 4)) in
  let a8 = sys_write(1, ")\n  EFF_DECLARED:   ", 20) in
  let a9 = wr_entry(b, 26624 + ti * 64) in
  let aa = sys_write(1, "\n  EFF_TRANSITIVE: ", 19) in
  let ab = nte == 0 ? sys_write(1, "pure", 4) : iterate(wr_eff_list_step, nte, 0, b) in
  let ac = sys_write(1, "\n  CALLERS:", 11) in
  let u0 = w22_gs_impact_197516_wr_u32(b, 456, 58368) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 460, 4096) in
  let ad = nc == 0 ? sys_write(1, " (none)", 7) : iterate(wr_list_txt_step, nc + (u0 + u1) * 0, 0, b) in
  let ae = sys_write(1, "\n  CALLEES:", 11) in
  let u2 = w22_gs_impact_197516_wr_u32(b, 456, 58880) in
  let u3 = w22_gs_impact_197516_wr_u32(b, 460, 4096) in
  let af = ne == 0 ? sys_write(1, " (none)", 7) : iterate(wr_list_txt_step, ne + (u2 + u3) * 0, 0, b) in
  let ag = sys_write(1, "\n  LAWS:", 8) in
  let u4 = w22_gs_impact_197516_wr_u32(b, 456, 59392) in
  let u5 = w22_gs_impact_197516_wr_u32(b, 460, 53248) in
  let ah = nl == 0 ? sys_write(1, " (none)", 7) : iterate(wr_list_txt_step, nl + (u4 + u5) * 0, 0, b) in
  let ai = sys_write(1, "\n", 1) in
  sys_exit((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + aa + ab + ac + ad + ae + af + ag + ah + ai) > 0 ? 0 : 1);

/// Copies one byte of the target CLI symbol argument into buffer b.
fn copy_sym_step(acc:int, k:int, b:int) -> int =
  let p = cli_argv_ptr(2) in
  let c = buf_byte(p, k) in
  c == 0 ? acc :
  let w = buf_set_byte(b, 3200 + k, c) in
  acc + 1 + w * 0;

effect(openat, read, write, close, mmap, exit_group)
/// Loads file_p, builds call/effect/law graphs, and emits impact report for sym_p.
fn run_impact(file_p:int, sym_p:int, is_json:int, b:int) -> int =
  let fd = sys_openat(0 - 100, file_p, 131072, 0) in
  fd < 0 ? sys_exit(1) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? w22_gs_impact_197516_rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 262144) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 65536, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? sys_exit(1) :
  let u0 = w22_gs_impact_197516_wr_u32(b, 256, got) in
  let u1 = w22_gs_impact_197516_wr_u32(b, 344, 256) in
  let p0 = iterate(lines_step, 8192 + (u0 + u1) * 0, 0, b) in
  let fcnt = w22_gs_impact_197516_rd_u32(b, 272 + p0 * 0) in
  let cf = w22_gs_impact_197516_rd_u32(b, 344) in
  let lne = w22_gs_impact_197516_rd_u32(b, 336) in
  let cend = (cf < 256 && w22_gs_impact_197516_rd_u32(b, 21504 + cf * 4) == 0) ? w22_gs_impact_197516_wr_u32(b, 21504 + cf * 4, lne) : 0 in
  let slen = bslice_cstr_len(sym_p, 65536) in
  let csym = iterate(copy_sym_step, slen + cend * 0, 0, b) in
  let ti = tbl_lookup_abs(b, 4096, fcnt, 3200, csym) in
  ti < 0 ? emit_not_found(file_p, sym_p) :
  let wt = w22_gs_impact_197516_wr_u32(b, 296, ti) in
  let s0 = iterate(scan_fn_calls_step, fcnt + wt * 0, 0, b) in
  let s1 = iterate(copy_eff_step, fcnt + s0 * 0, 0, b) in
  let s2 = iterate(prop_eff_pass, 8 + s1 * 0, 0, b) in
  let s3 = iterate(collect_cc_step, w22_gs_impact_197516_rd_u32(b, 408) + s2 * 0, 0, b) in
  let s4 = iterate(collect_laws_step, w22_gs_impact_197516_rd_u32(b, 280) + s3 * 0, 0, b) in
  let wm = w22_gs_impact_197516_wr_u32(b, 496, w22_gs_impact_197516_rd_u32(b, 25600 + ti * 4) + s4 * 0) in
  let s5 = iterate(collect_teff_step, w22_gs_impact_197516_rd_u32(b, 288) + wm * 0, 0, b) in
  let so0 = sort_u16_by_tbl(b, 58368, w22_gs_impact_197516_rd_u32(b, 480) + s5 * 0, 4096) in
  let so1 = sort_u16_by_tbl(b, 58880, w22_gs_impact_197516_rd_u32(b, 484) + so0 * 0, 4096) in
  let so2 = sort_u16_by_tbl(b, 59392, w22_gs_impact_197516_rd_u32(b, 488) + so1 * 0, 53248) in
  let so3 = sort_u16_by_tbl(b, 59520, w22_gs_impact_197516_rd_u32(b, 492) + so2 * 0, 1024) in
  is_json == 1 ? emit_json(b, file_p, sym_p, ti + so3 * 0) : emit_text(b, file_p, sym_p, ti + so3 * 0);

effect(openat, read, write, close, mmap, exit_group)
/// Entrypoint parsing CLI arguments and running gs_impact analysis.
fn main(x:int) -> int =
  let ac = cli_argc() in
  (ac != 3 && ac != 4) ? sys_exit(2) :
  let is_j = (ac == 4 && (buf_byte(cli_argv_ptr(3), 0) == 45 && buf_byte(cli_argv_ptr(3), 1) == 45 && buf_byte(cli_argv_ptr(3), 2) == 106 && buf_byte(cli_argv_ptr(3), 3) == 115 && buf_byte(cli_argv_ptr(3), 4) == 111 && buf_byte(cli_argv_ptr(3), 5) == 110 && buf_byte(cli_argv_ptr(3), 6) == 0)) ? 1 : 0 in
  let b = sys_mmap_rw(340000) in
  b <= 0 ? sys_exit(1) :
  run_impact(cli_argv_ptr(1), cli_argv_ptr(2), is_j, b);
