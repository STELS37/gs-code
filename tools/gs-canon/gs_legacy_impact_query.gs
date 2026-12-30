import "std/slice.gs"

// Native historical pillar5 impact query port pinned to
// 44a70c6022e1c17ab9c6ba22fe36d767a94695e5:scripts/pure-gs/gs_impact.gs
// SHA256 ac4ba34abe41334b9634b46ea273ddff9700effb364a44595635eacb057a226f.
// Uses canonical std/slice primitives; no shell, network, or output writes.
// Pure-GS zero-libc symbol impact analyzer (zero recursion).
// Usage: gs_impact.elf <file.gs> <symbol> [--json]

/// Historical impact query: is ws.
fn liq_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Historical impact query: is alpha.
fn liq_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Historical impact query: is alnum.
fn liq_is_alnum(c:int) -> int =
  (liq_is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Historical impact query: pow2.
fn liq_pow2(e:int) -> int =
  e == 0 ? 1 : e == 1 ? 2 : e == 2 ? 4 : e == 3 ? 8 :
  e == 4 ? 16 : e == 5 ? 32 : e == 6 ? 64 : e == 7 ? 128 :
  e == 8 ? 256 : e == 9 ? 512 : e == 10 ? 1024 : e == 11 ? 2048 :
  e == 12 ? 4096 : e == 13 ? 8192 : e == 14 ? 16384 : e == 15 ? 32768 :
  e == 16 ? 65536 : e == 17 ? 131072 : e == 18 ? 262144 : e == 19 ? 524288 :
  e == 20 ? 1048576 : e == 21 ? 2097152 : e == 22 ? 4194304 : e == 23 ? 8388608 :
  e == 24 ? 16777216 : e == 25 ? 33554432 : e == 26 ? 67108864 : e == 27 ? 134217728 :
  e == 28 ? 268435456 : e == 29 ? 536870912 : e == 30 ? 1073741824 : 2147483648;

/// Historical impact query: or u32 step.
fn liq_or_u32_step(acc:int, i:int, b:int) -> int =
  let a = bslice_get_u32_le(b, 440) in
  let c = bslice_get_u32_le(b, 444) in
  let p = liq_pow2(i) in
  (((a / p) % 2) == 1 || ((c / p) % 2) == 1) ? (acc + p) : acc;

/// Historical impact query: or u32.
fn liq_or_u32(b:int, a:int, c:int) -> int =
  let u0 = bslice_put_u32_le(b, 440, a) in
  let u1 = bslice_put_u32_le(b, 444, c) in
  iterate(liq_or_u32_step, 32 + (u0 + u1) * 0, 0, b);


/// Historical impact query: cstr len.
fn liq_cstr_len(p:int) -> int = bslice_cstr_len(p,4096);

/// Historical impact query: wr cstr.
effect(write) fn liq_wr_cstr(fd:int, p:int) -> int =
  sys_write(fd, p, liq_cstr_len(p));

// Generic non-recursive scanners on input @ b+65536
/// Historical impact query: skip ws step.
fn liq_skip_ws_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = bslice_get_u32_le(b, 448) in
  (p < e && liq_is_ws(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

/// Historical impact query: skip ws.
fn liq_skip_ws(b:int, p:int, e:int) -> int =
  let u = bslice_put_u32_le(b, 448, e) in
  (iterate(liq_skip_ws_step, (e > p ? e - p : 0) + u * 0, p, b)) % 1048576;

/// Historical impact query: trim end step.
fn liq_trim_end_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let s = bslice_get_u32_le(b, 448) in
  (e > s && liq_is_ws(buf_byte(b, 65536 + e - 1)) == 1) ? (e - 1) : (1048576 + e);

/// Historical impact query: trim end ws.
fn liq_trim_end_ws(b:int, s:int, e:int) -> int =
  let u = bslice_put_u32_le(b, 448, s) in
  (iterate(liq_trim_end_step, (e > s ? e - s : 0) + u * 0, e, b)) % 1048576;

/// Historical impact query: skip ident step.
fn liq_skip_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = bslice_get_u32_le(b, 448) in
  (p < e && liq_is_alnum(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

/// Historical impact query: skip ident.
fn liq_skip_ident(b:int, p:int, e:int) -> int =
  let u = bslice_put_u32_le(b, 448, e) in
  (iterate(liq_skip_ident_step, (e > p ? e - p : 0) + u * 0, p, b)) % 1048576;

/// Historical impact query: find ch step.
fn liq_find_ch_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = bslice_get_u32_le(b, 448) in
  let ch = bslice_get_u32_le(b, 452) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == ch ? (1048576 + p) : (p + 1);

/// Historical impact query: find char.
fn liq_find_char(b:int, p:int, e:int, ch:int) -> int =
  p >= e ? e :
  let u0 = bslice_put_u32_le(b, 448, e) in
  let u1 = bslice_put_u32_le(b, 452, ch) in
  (iterate(liq_find_ch_step, (e - p) + (u0 + u1) * 0, p, b)) % 1048576;

/// Historical impact query: strip cmt step.
fn liq_strip_cmt_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = bslice_get_u32_le(b, 448) in
  p + 1 >= e ? (1048576 + e) :
  (buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (1048576 + p) : (p + 1);

/// Historical impact query: line strip comment.
fn liq_line_strip_comment(b:int, s:int, e:int) -> int =
  s + 1 >= e ? e :
  let u = bslice_put_u32_le(b, 448, e) in
  (iterate(liq_strip_cmt_step, (e - s) + u * 0, s, b)) % 1048576;

// Name tables: [len: u8, bytes...] with stride 64
/// Historical impact query: eq step.
fn liq_eq_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = bslice_get_u32_le(b, 352) in
  let ent = bslice_get_u32_le(b, 360) in
  (buf_byte(b, s + k) == buf_byte(b, ent + 1 + k)) ? 1 : 0;

/// Historical impact query: copy b step.
fn liq_copy_b_step(acc:int, k:int, b:int) -> int =
  let s = bslice_get_u32_le(b, 352) in
  let dst = bslice_get_u32_le(b, 360) in
  let w = buf_set_byte(b, dst + k, buf_byte(b, s + k)) in
  acc + w * 0;

/// Historical impact query: match entry.
fn liq_match_entry(b:int, abs_s:int, len:int, ent:int) -> int =
  buf_byte(b, ent) != len ? 0 :
  let u0 = bslice_put_u32_le(b, 352, abs_s) in
  let u1 = bslice_put_u32_le(b, 360, ent) in
  iterate(liq_eq_step, len + (u0 + u1) * 0, 1, b);

/// Historical impact query: find tbl step.
fn liq_find_tbl_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = bslice_get_u32_le(b, 368) in
  let abs_s = bslice_get_u32_le(b, 424) in
  let len = bslice_get_u32_le(b, 432) in
  liq_match_entry(b, abs_s, len, base + i * 64) == 1 ? i : acc;

/// Historical impact query: tbl lookup abs.
fn liq_tbl_lookup_abs(b:int, base:int, cnt:int, abs_s:int, len:int) -> int =
  (cnt == 0 || len <= 0 || len > 62) ? (0 - 1) :
  let u0 = bslice_put_u32_le(b, 368, base) in
  let u1 = bslice_put_u32_le(b, 424, abs_s) in
  let u2 = bslice_put_u32_le(b, 432, len) in
  iterate(liq_find_tbl_step, cnt + (u0 + u1 + u2) * 0, 0 - 1, b);

// Lexicographic compare of two table entries [len, bytes...] -> 1 if a < b
/// Historical impact query: cmp step.
fn liq_cmp_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc :
  let ea = bslice_get_u32_le(b, 352) in
  let eb = bslice_get_u32_le(b, 360) in
  let ca = buf_byte(b, ea + 1 + k) in
  let cb = buf_byte(b, eb + 1 + k) in
  ca < cb ? 1 : (ca > cb ? 2 : 0);

/// Historical impact query: entry lt.
fn liq_entry_lt(b:int, ea:int, eb:int) -> int =
  let la = buf_byte(b, ea) in
  let lb = buf_byte(b, eb) in
  let ml = la < lb ? la : lb in
  let u0 = bslice_put_u32_le(b, 352, ea) in
  let u1 = bslice_put_u32_le(b, 360, eb) in
  let r = iterate(liq_cmp_step, ml + (u0 + u1) * 0, 0, b) in
  r == 1 ? 1 : (r == 2 ? 0 : (la < lb ? 1 : 0));

// Effect name management @ 1024 (max 32 x 64 B -> 1024..3071)
/// Historical impact query: eff add abs.
fn liq_eff_add_abs(b:int, abs_s:int, len:int) -> int =
  (len <= 0 || len > 62) ? (0 - 1+(bslice_put_u32_le(b,500,1)&0)) :
  let ec = bslice_get_u32_le(b, 288) in
  let ex = liq_tbl_lookup_abs(b, 1024, ec, abs_s, len) in
  ex >= 0 ? ex :
  ec >= 32 ? (0 - 1+(bslice_put_u32_le(b,500,1)&0)) :
  let ent = 1024 + ec * 64 in
  let u0 = buf_set_byte(b, ent, len) in
  let u1 = bslice_put_u32_le(b, 352, abs_s) in
  let u2 = bslice_put_u32_le(b, 360, ent + 1) in
  let c0 = iterate(liq_copy_b_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = bslice_put_u32_le(b, 288, ec + 1 + c0 * 0) in
  ec + u3 * 0;

// Check if bytes[abs_s..abs_s+len) == "pure"
/// Historical impact query: is pure abs.
fn liq_is_pure_abs(b:int, abs_s:int, len:int) -> int =
  (len == 4 && buf_byte(b, abs_s) == 112 && buf_byte(b, abs_s + 1) == 117 &&
   buf_byte(b, abs_s + 2) == 114 && buf_byte(b, abs_s + 3) == 101) ? 1 : 0;

// Parse comma-separated effect list stored at b+3072 (len in b+3071), OR into fn_decl_eff_mask[fi]
/// Historical impact query: copy eff strip step.
fn liq_copy_eff_strip_step(acc:int, k:int, b:int) -> int =
  let p = bslice_get_u32_le(b, 352) + k in
  let c = buf_byte(b, 65536 + p) in
  (c == 32 || c == 9 || c == 13) ? acc :
  acc >= 60 ? acc+(bslice_put_u32_le(b,500,1)&0) :
  let w = buf_set_byte(b, 3072 + acc, c) in
  acc + 1 + w * 0;

/// Historical impact query: save pending eff.
fn liq_save_pending_eff(b:int, s:int, e:int) -> int =
  let u0 = bslice_put_u32_le(b, 352, s) in
  let n = iterate(liq_copy_eff_strip_step, (e > s ? e - s : 0) + u0 * 0, 0, b) in
  bslice_put_u32_le(b, 3064, n);

/// Historical impact query: add eff tokens step.
fn liq_add_eff_tokens_step(acc:int, k:int, b:int) -> int =
  let total = bslice_get_u32_le(b, 3064) in
  acc >= total ? acc :
  let fi = bslice_get_u32_le(b, 476) in
  let s = acc in
  let e = (iterate(liq_find_ch_eff_step, total - s, s, b)) % 65536 in
  let len = e - s in
  let r0 = (len > 0 && liq_is_pure_abs(b, 3072 + s, len) == 0) ? (
    let ei = liq_eff_add_abs(b, 3072 + s, len) in
    ei >= 0 ? (
      let cur = bslice_get_u32_le(b, 24576 + fi * 4) in
      bslice_put_u32_le(b, 24576 + fi * 4, liq_or_u32(b, cur, liq_pow2(ei)))
    ) : 0
  ) : 0 in
  e + 1 + r0 * 0;

/// Historical impact query: find ch eff step.
fn liq_find_ch_eff_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let p = acc % 65536 in
  done == 1 ? acc :
  let tot = bslice_get_u32_le(b, 3064) in
  p >= tot ? (65536 + tot) :
  buf_byte(b, 3072 + p) == 44 ? (65536 + p) : (p + 1);

/// Historical impact query: apply pending eff.
fn liq_apply_pending_eff(b:int, fi:int) -> int =
  let n = bslice_get_u32_le(b, 3064) in
  let dst = 26624 + fi * 64 in
  n == 0 ? (
    let w0 = buf_set_byte(b, dst, 4) in
    let w1 = buf_set_byte(b, dst + 1, 112) in
    let w2 = buf_set_byte(b, dst + 2, 117) in
    let w3 = buf_set_byte(b, dst + 3, 114) in
    let w4 = buf_set_byte(b, dst + 4, 101) in
    bslice_put_u32_le(b, 3064, 0) + (w0 + w1 + w2 + w3 + w4) * 0
  ) : (
    let u0 = buf_set_byte(b, dst, n) in
    let u1 = bslice_put_u32_le(b, 352, 3072) in
    let u2 = bslice_put_u32_le(b, 360, dst + 1) in
    let c0 = iterate(liq_copy_b_step, n + (u0 + u1 + u2) * 0, 0, b) in
    let u3 = bslice_put_u32_le(b, 476, fi) in
    let t0 = iterate(liq_add_eff_tokens_step, 32 + (c0 + u3) * 0, 0, b) in
    bslice_put_u32_le(b, 3064, 0) + t0 * 0
  );

// Keywords
/// Historical impact query: is kw law.
fn liq_is_kw_law(b:int, p:int, e:int) -> int =
  (p + 4 <= e && buf_byte(b, 65536 + p) == 108 && buf_byte(b, 65536 + p + 1) == 97 &&
   buf_byte(b, 65536 + p + 2) == 119 && liq_is_ws(buf_byte(b, 65536 + p + 3)) == 1) ? 1 : 0;

/// Historical impact query: is kw effect.
fn liq_is_kw_effect(b:int, p:int, e:int) -> int =
  (p + 6 <= e && buf_byte(b, 65536 + p) == 101 && buf_byte(b, 65536 + p + 1) == 102 &&
   buf_byte(b, 65536 + p + 2) == 102 && buf_byte(b, 65536 + p + 3) == 101 &&
   buf_byte(b, 65536 + p + 4) == 99 && buf_byte(b, 65536 + p + 5) == 116) ? 1 : 0;

/// Historical impact query: is kw fn.
fn liq_is_kw_fn(b:int, p:int, e:int) -> int =
  (p + 3 <= e && buf_byte(b, 65536 + p) == 102 && buf_byte(b, 65536 + p + 1) == 110 &&
   liq_is_ws(buf_byte(b, 65536 + p + 2)) == 1) ? 1 : 0;

/// Historical impact query: fn add.
fn liq_fn_add(b:int, s:int, len:int, nr:int, e:int) -> int =
  let fcnt = bslice_get_u32_le(b, 272) in
  (fcnt >= 256 || len <= 0 || len > 62) ? (0 - 1 + (bslice_put_u32_le(b,500,1)&0)) :
  let cf = bslice_get_u32_le(b, 344) in
  let c0 = (cf < 256 && bslice_get_u32_le(b, 21504 + cf * 4) == 0) ? bslice_put_u32_le(b, 21504 + cf * 4, nr - 1) : 0 in
  let ent = 4096 + fcnt * 64 in
  let u0 = buf_set_byte(b, ent, len + c0 * 0) in
  let u1 = bslice_put_u32_le(b, 352, 65536 + s) in
  let u2 = bslice_put_u32_le(b, 360, ent + 1) in
  let cp = iterate(liq_copy_b_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = bslice_put_u32_le(b, 20480 + fcnt * 4, nr) in
  let u4 = bslice_put_u32_le(b, 21504 + fcnt * 4, 0) in
  let u5 = bslice_put_u32_le(b, 22528 + fcnt * 4, s) in
  let u6 = bslice_put_u32_le(b, 23552 + fcnt * 4, e) in
  let u7 = bslice_put_u32_le(b, 344, fcnt) in
  let u8 = bslice_put_u32_le(b, 272, fcnt + 1 + cp * 0) in
  let ef = liq_apply_pending_eff(b, fcnt + (u3 + u4 + u5 + u6 + u7 + u8) * 0) in
  fcnt + ef * 0;

/// Historical impact query: law add.
fn liq_law_add(b:int, s:int, len:int, ls:int, le:int) -> int =
  let lc = bslice_get_u32_le(b, 280) in
  (lc >= 64 || len <= 0 || len > 62) ? bslice_put_u32_le(b,500,1) :
  let ent = 53248 + lc * 64 in
  let u0 = buf_set_byte(b, ent, len) in
  let u1 = bslice_put_u32_le(b, 352, 65536 + s) in
  let u2 = bslice_put_u32_le(b, 360, ent + 1) in
  let cp = iterate(liq_copy_b_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = bslice_put_u32_le(b, 57344 + lc * 4, ls) in
  let u4 = bslice_put_u32_le(b, 57600 + lc * 4, le) in
  bslice_put_u32_le(b, 280, lc + 1) + (cp + u3 + u4) * 0;

/// Historical impact query: parse fn decl.
fn liq_parse_fn_decl(b:int, s:int, e:int, nr:int) -> int =
  let ns = liq_skip_ws(b, s + 2, e) in
  let ne = liq_skip_ident(b, ns, e) in
  let lp = liq_skip_ws(b, ne, e) in
  (ne > ns && lp < e && buf_byte(b, 65536 + lp) == 40) ? liq_fn_add(b, ns, ne - ns, nr, e) : 0;

/// Historical impact query: parse line.
fn liq_parse_line(b:int, s0:int, e0:int, nr:int) -> int =
  let e1 = liq_line_strip_comment(b, s0, e0) in
  let s = liq_skip_ws(b, s0, e1) in
  let e = liq_trim_end_ws(b, s, e1) in
  s >= e ? 0 :
  let u_ne = bslice_put_u32_le(b, 336, nr) in
  liq_is_kw_law(b, s, e) == 1 ? (
    let ns = liq_skip_ws(b, s + 3, e) in
    let ne = liq_skip_ident(b, ns, e) in
    (ne > ns ? liq_law_add(b, ns, ne - ns, s, e) : 0) + u_ne * 0
  ) :
  liq_is_kw_effect(b, s, e) == 1 ? (
    let lp = liq_skip_ws(b, s + 6, e) in
    (lp < e && buf_byte(b, 65536 + lp) == 40) ? (
      let rp = liq_find_char(b, lp + 1, e, 41) in
      rp >= e ? 0 :
      let sv = liq_save_pending_eff(b, lp + 1, rp) in
      let rest = liq_skip_ws(b, rp + 1, e) in
      rest < e && liq_is_kw_fn(b, rest, e) == 1 ? (liq_parse_fn_decl(b, rest, e, nr) + (sv + u_ne) * 0) : (sv + u_ne * 0)
    ) : 0
  ) :
  liq_is_kw_fn(b, s, e) == 1 ? (liq_parse_fn_decl(b, s, e, nr) + u_ne * 0) :
  let cf = bslice_get_u32_le(b, 344) in
  (cf < 256 ? bslice_put_u32_le(b, 23552 + cf * 4, e) : 0) + u_ne * 0;

/// Historical impact query: lines step.
fn liq_lines_step(acc:int, k:int, b:int) -> int =
  let sz = bslice_get_u32_le(b, 256) in
  acc >= sz ? acc :
  let nr = bslice_get_u32_le(b, 328) + 1 in
  let u = bslice_put_u32_le(b, 328, nr) in
  let nl = liq_find_char(b, acc, sz, 10) in
  let r = liq_parse_line(b, acc, nl, nr) in
  nl + 1 + (u + r) * 0;

/// Historical impact query: add edge.
fn liq_add_edge(b:int, u:int, v:int) -> int =
  (u < 0 || v < 0 || u == v) ? 0 :
  let ec = bslice_get_u32_le(b, 408) in
  ec >= 4096 ? bslice_put_u32_le(b,500,1) :
  let u0 = bslice_put_u16_le(b, 36864 + ec * 4, u) in
  let u1 = bslice_put_u16_le(b, 36864 + ec * 4 + 2, v) in
  bslice_put_u32_le(b, 408, ec + 1) + (u0 + u1) * 0;

/// Historical impact query: find eq step.
fn liq_find_eq_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = bslice_get_u32_le(b, 448) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == 61 ? (1048576 + p) : (p + 1);

/// Historical impact query: find first eq.
fn liq_find_first_eq(b:int, p:int, e:int) -> int =
  p >= e ? e :
  let u = bslice_put_u32_le(b, 448, e) in
  (iterate(liq_find_eq_step, (e - p) + u * 0, p, b)) % 1048576;

/// Historical impact query: scan calls step.
fn liq_scan_calls_step(acc:int, k:int, b:int) -> int =
  let e = bslice_get_u32_le(b, 472) in
  acc >= e ? acc :
  let p = acc in
  (p + 1 < e && buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (
    liq_find_char(b, p, e, 10) + 1
  ) :
  liq_is_alpha(buf_byte(b, 65536 + p)) == 1 ? (
    let fi = bslice_get_u32_le(b, 476) in
    let fcnt = bslice_get_u32_le(b, 272) in
    let ie = liq_skip_ident(b, p, e) in
    let sp = liq_skip_ws(b, ie, e) in
    let r0 = (sp < e && buf_byte(b, 65536 + sp) == 40) ? (
      let callee = liq_tbl_lookup_abs(b, 4096, fcnt, 65536 + p, ie - p) in
      callee >= 0 ? liq_add_edge(b, fi, callee) : 0
    ) : 0 in
    ie + r0 * 0
  ) : (p + 1);

/// Historical impact query: scan fn calls step.
fn liq_scan_fn_calls_step(acc:int, fi:int, b:int) -> int =
  let bs = bslice_get_u32_le(b, 22528 + fi * 4) in
  let be = bslice_get_u32_le(b, 23552 + fi * 4) in
  let eqp = liq_find_first_eq(b, bs, be) in
  eqp >= be ? acc :
  let u0 = bslice_put_u32_le(b, 472, be) in
  let u1 = bslice_put_u32_le(b, 476, fi) in
  let r = iterate(liq_scan_calls_step, (be - (eqp + 1)) + (u0 + u1) * 0, eqp + 1, b) in
  acc + r * 0;

// Copy decl -> req eff masks
/// Historical impact query: copy eff step.
fn liq_copy_eff_step(acc:int, fi:int, b:int) -> int =
  bslice_put_u32_le(b, 25600 + fi * 4, bslice_get_u32_le(b, 24576 + fi * 4)) + acc * 0;

// Transitive effect propagation over edge list
/// Historical impact query: prop eff step.
fn liq_prop_eff_step(acc:int, i:int, b:int) -> int =
  let u = bslice_get_u16_le(b, 36864 + i * 4) in
  let v = bslice_get_u16_le(b, 36864 + i * 4 + 2) in
  let mu = bslice_get_u32_le(b, 25600 + u * 4) in
  let mv = bslice_get_u32_le(b, 25600 + v * 4) in
  let nxt = liq_or_u32(b, mu, mv) in
  nxt != mu ? (bslice_put_u32_le(b, 25600 + u * 4, nxt) + acc) : acc;

/// Historical impact query: prop eff pass.
fn liq_prop_eff_pass(acc:int, p:int, b:int) -> int =
  let ec = bslice_get_u32_le(b, 408) in
  iterate(liq_prop_eff_step, ec, 0, b) + acc * 0 + p * 0;

// Collect unique callers/callees for target_i
/// Historical impact query: has u16 step.
fn liq_has_u16_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let base = bslice_get_u32_le(b, 456) in
  let want = bslice_get_u32_le(b, 460) in
  bslice_get_u16_le(b, base + k * 2) == want ? 1 : 0;

/// Historical impact query: add unique u16.
fn liq_add_unique_u16(b:int, base:int, cnt_off:int, val:int) -> int =
  let cnt = bslice_get_u32_le(b, cnt_off) in
  let u0 = bslice_put_u32_le(b, 456, base) in
  let u1 = bslice_put_u32_le(b, 460, val) in
  let found = cnt > 0 ? iterate(liq_has_u16_step, cnt + (u0 + u1) * 0, 0, b) : 0 in
  found == 1 ? 0 :
  let w = bslice_put_u16_le(b, base + cnt * 2, val) in
  bslice_put_u32_le(b, cnt_off, cnt + 1) + w * 0;

/// Historical impact query: collect cc step.
fn liq_collect_cc_step(acc:int, i:int, b:int) -> int =
  let ti = bslice_get_u32_le(b, 296) in
  let u = bslice_get_u16_le(b, 36864 + i * 4) in
  let v = bslice_get_u16_le(b, 36864 + i * 4 + 2) in
  let r0 = v == ti ? liq_add_unique_u16(b, 58368, 480, u) : 0 in
  let r1 = u == ti ? liq_add_unique_u16(b, 58880, 484, v) : 0 in
  acc + (r0 + r1) * 0;

// Check if target symbol appears as whole word inside law body
/// Historical impact query: law match step.
fn liq_law_match_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let s = bslice_get_u32_le(b, 448) in
  let e = bslice_get_u32_le(b, 452) in
  let ti = bslice_get_u32_le(b, 296) in
  let ent = 4096 + ti * 64 in
  let slen = buf_byte(b, ent) in
  let p = s + k in
  (p + slen > e) ? 0 :
  let before_ok = (p == s || liq_is_alnum(buf_byte(b, 65536 + p - 1)) == 0) ? 1 : 0 in
  let after_ok = (p + slen == e || liq_is_alnum(buf_byte(b, 65536 + p + slen)) == 0) ? 1 : 0 in
  (before_ok == 1 && after_ok == 1 && liq_match_entry(b, 65536 + p, slen, ent) == 1) ? 1 : 0;

/// Historical impact query: collect laws step.
fn liq_collect_laws_step(acc:int, li:int, b:int) -> int =
  let ls = bslice_get_u32_le(b, 57344 + li * 4) in
  let le = bslice_get_u32_le(b, 57600 + li * 4) in
  let u0 = bslice_put_u32_le(b, 448, ls) in
  let u1 = bslice_put_u32_le(b, 452, le) in
  let m = le > ls ? iterate(liq_law_match_step, (le - ls) + (u0 + u1) * 0, 0, b) : 0 in
  let r = m == 1 ? liq_add_unique_u16(b, 59392, 488, li) : 0 in
  acc + r * 0;

// Selection sort on u16 index array pointing into name table @ tbl_base
/// Historical impact query: sort inner step.
fn liq_sort_inner_step(acc:int, j:int, b:int) -> int =
  let arr = bslice_get_u32_le(b, 456) in
  let tbl = bslice_get_u32_le(b, 460) in
  let i = bslice_get_u32_le(b, 464) in
  let jj = i + 1 + j in
  let vi = bslice_get_u16_le(b, arr + i * 2) in
  let vj = bslice_get_u16_le(b, arr + jj * 2) in
  liq_entry_lt(b, tbl + vj * 64, tbl + vi * 64) == 1 ? (
    let w0 = bslice_put_u16_le(b, arr + i * 2, vj) in
    let w1 = bslice_put_u16_le(b, arr + jj * 2, vi) in
    acc + (w0 + w1) * 0
  ) : acc;

/// Historical impact query: sort outer step.
fn liq_sort_outer_step(acc:int, i:int, b:int) -> int =
  let cnt = bslice_get_u32_le(b, 468) in
  let rem = cnt - i - 1 in
  rem <= 0 ? acc :
  let u = bslice_put_u32_le(b, 464, i) in
  iterate(liq_sort_inner_step, rem + u * 0, 0, b) + acc * 0;

/// Historical impact query: sort u16 by tbl.
fn liq_sort_u16_by_tbl(b:int, arr:int, cnt:int, tbl:int) -> int =
  cnt <= 1 ? 0 :
  let u0 = bslice_put_u32_le(b, 456, arr) in
  let u1 = bslice_put_u32_le(b, 460, tbl) in
  let u2 = bslice_put_u32_le(b, 468, cnt) in
  iterate(liq_sort_outer_step, cnt + (u0 + u1 + u2) * 0, 0, b);

// Collect transitive effects for target_i
/// Historical impact query: collect teff step.
fn liq_collect_teff_step(acc:int, ei:int, b:int) -> int =
  let mask = bslice_get_u32_le(b, 496) in
  ((mask / liq_pow2(ei)) % 2) == 1 ? liq_add_unique_u16(b, 59520, 492, ei) : acc;

// Write [len, bytes...] entry
/// Historical impact query: wr entry.
effect(write) fn liq_wr_entry(b:int, ent:int) -> int =
  sys_write(1, b + ent + 1, buf_byte(b, ent));

/// Historical impact query: wr eff list step.
effect(write) fn liq_wr_eff_list_step(acc:int, i:int, b:int) -> int =
  let ei = bslice_get_u16_le(b, 59520 + i * 2) in
  let w0 = i > 0 ? sys_write(1, ",", 1) : 0 in
  let w1 = liq_wr_entry(b, 1024 + ei * 64) in
  acc + w0 + w1;

/// Historical impact query: wr list txt step.
effect(write) fn liq_wr_list_txt_step(acc:int, i:int, b:int) -> int =
  let arr = bslice_get_u32_le(b, 456) in
  let tbl = bslice_get_u32_le(b, 460) in
  let idx = bslice_get_u16_le(b, arr + i * 2) in
  let w0 = sys_write(1, " ", 1) in
  let w1 = liq_wr_entry(b, tbl + idx * 64) in
  acc + w0 + w1;

/// Historical impact query: wr list json step.
effect(write) fn liq_wr_list_json_step(acc:int, i:int, b:int) -> int =
  let arr = bslice_get_u32_le(b, 456) in
  let tbl = bslice_get_u32_le(b, 460) in
  let idx = bslice_get_u16_le(b, arr + i * 2) in
  let w0 = i > 0 ? sys_write(1, ",\"", 2) : sys_write(1, "\"", 1) in
  let w1 = liq_wr_entry(b, tbl + idx * 64) in
  let w2 = sys_write(1, "\"", 1) in
  acc + w0 + w1 + w2;

/// Historical impact query: emit not found.
effect(write, exit_group) fn liq_emit_not_found(file_p:int, sym_p:int) -> int =
  let w0 = sys_write(2, "GS_IMPACT=FAIL reason=symbol_not_found symbol=", 46) in
  let w1 = liq_wr_cstr(2, sym_p) in
  let w2 = sys_write(2, "ERR:  file=", 11) in
  let w3 = liq_wr_cstr(2, file_p) in
  let w4 = sys_write(2, "ERR: \n", 6) in
  sys_exit((w0 + w1 + w2 + w3 + w4) >= 0 ? 1 : 1);

/// Historical impact query: emit json.
effect(write, exit_group) fn liq_emit_json(b:int, file_p:int, sym_p:int, ti:int) -> int =
  let nc = bslice_get_u32_le(b, 480) in
  let ne = bslice_get_u32_le(b, 484) in
  let nl = bslice_get_u32_le(b, 488) in
  let nte = bslice_get_u32_le(b, 492) in
  let a0 = sys_write(1, "{\"file\":\"", 9) in
  let a1 = liq_wr_cstr(1, file_p) in
  let a2 = sys_write(1, "\",\"symbol\":\"", 12) in
  let a3 = liq_wr_cstr(1, sym_p) in
  let a4 = sys_write(1, "\",\"start\":", 10) in
  let a5 = sys_write_i64(1, bslice_get_u32_le(b, 20480 + ti * 4)) in
  let a6 = sys_write(1, ",\"end\":", 7) in
  let a7 = sys_write_i64(1, bslice_get_u32_le(b, 21504 + ti * 4)) in
  let a8 = sys_write(1, ",\"declared_effects\":\"", 21) in
  let a9 = liq_wr_entry(b, 26624 + ti * 64) in
  let aa = sys_write(1, "\",\"transitive_effects\":\"", 24) in
  let ab = nte == 0 ? sys_write(1, "pure", 4) : iterate(liq_wr_eff_list_step, nte, 0, b) in
  let ac = sys_write(1, "\",\"callers\":[", 13) in
  let u0 = bslice_put_u32_le(b, 456, 58368) in
  let u1 = bslice_put_u32_le(b, 460, 4096) in
  let ad = iterate(liq_wr_list_json_step, nc + (u0 + u1) * 0, 0, b) in
  let ae = sys_write(1, "],\"callees\":[", 13) in
  let u2 = bslice_put_u32_le(b, 456, 58880) in
  let u3 = bslice_put_u32_le(b, 460, 4096) in
  let af = iterate(liq_wr_list_json_step, ne + (u2 + u3) * 0, 0, b) in
  let ag = sys_write(1, "],\"laws\":[", 10) in
  let u4 = bslice_put_u32_le(b, 456, 59392) in
  let u5 = bslice_put_u32_le(b, 460, 53248) in
  let ah = iterate(liq_wr_list_json_step, nl + (u4 + u5) * 0, 0, b) in
  let ai = sys_write(1, "]}\n", 3) in
  sys_exit((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + aa + ab + ac + ad + ae + af + ag + ah + ai) > 0 ? 0 : 1);

/// Historical impact query: emit text.
effect(write, exit_group) fn liq_emit_text(b:int, file_p:int, sym_p:int, ti:int) -> int =
  let nc = bslice_get_u32_le(b, 480) in
  let ne = bslice_get_u32_le(b, 484) in
  let nl = bslice_get_u32_le(b, 488) in
  let nte = bslice_get_u32_le(b, 492) in
  let a0 = sys_write(1, "IMPACT ", 7) in
  let a1 = liq_wr_cstr(1, file_p) in
  let a2 = sys_write(1, " :: ", 4) in
  let a3 = liq_wr_cstr(1, sym_p) in
  let a4 = sys_write(1, " (L", 3) in
  let a5 = sys_write_i64(1, bslice_get_u32_le(b, 20480 + ti * 4)) in
  let a6 = sys_write(1, "-", 1) in
  let a7 = sys_write_i64(1, bslice_get_u32_le(b, 21504 + ti * 4)) in
  let a8 = sys_write(1, ")\n  EFF_DECLARED:   ", 20) in
  let a9 = liq_wr_entry(b, 26624 + ti * 64) in
  let aa = sys_write(1, "\n  EFF_TRANSITIVE: ", 19) in
  let ab = nte == 0 ? sys_write(1, "pure", 4) : iterate(liq_wr_eff_list_step, nte, 0, b) in
  let ac = sys_write(1, "\n  CALLERS:", 11) in
  let u0 = bslice_put_u32_le(b, 456, 58368) in
  let u1 = bslice_put_u32_le(b, 460, 4096) in
  let ad = nc == 0 ? sys_write(1, " (none)", 7) : iterate(liq_wr_list_txt_step, nc + (u0 + u1) * 0, 0, b) in
  let ae = sys_write(1, "\n  CALLEES:", 11) in
  let u2 = bslice_put_u32_le(b, 456, 58880) in
  let u3 = bslice_put_u32_le(b, 460, 4096) in
  let af = ne == 0 ? sys_write(1, " (none)", 7) : iterate(liq_wr_list_txt_step, ne + (u2 + u3) * 0, 0, b) in
  let ag = sys_write(1, "\n  LAWS:", 8) in
  let u4 = bslice_put_u32_le(b, 456, 59392) in
  let u5 = bslice_put_u32_le(b, 460, 53248) in
  let ah = nl == 0 ? sys_write(1, " (none)", 7) : iterate(liq_wr_list_txt_step, nl + (u4 + u5) * 0, 0, b) in
  let ai = sys_write(1, "\n", 1) in
  sys_exit((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + aa + ab + ac + ad + ae + af + ag + ah + ai) > 0 ? 0 : 1);

/// Historical impact query: copy sym step.
fn liq_copy_sym_step(acc:int, k:int, b:int) -> int =
  let p = cli_argv_ptr(2) in
  let c = buf_byte(p, k) in
  c == 0 ? acc :
  let w = buf_set_byte(b, 3200 + k, c) in
  acc + 1 + w * 0;

/// Historical impact query: run impact.
effect(openat, read, write, close, mmap, exit_group) fn liq_run_impact(file_p:int, sym_p:int, is_json:int, b:int) -> int =
  let fd = sys_openat(0 - 100, file_p, 657408, 0) in
  fd < 0 ? sys_exit(1) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? bslice_get_u64_le(b, 48) : 0 in
  let ok = (fst == 0 && (bslice_get_u32_le(b,24)&61440)==32768 && sz > 0 && sz <= 262144) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 65536, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? sys_exit(1) :
  let u0 = bslice_put_u32_le(b, 256, got) in
  let u1 = bslice_put_u32_le(b, 344, 256) in
  let p0 = iterate(liq_lines_step, 8192 + (u0 + u1) * 0, 0, b) in
  p0 < got || bslice_get_u32_le(b,500)!=0 ? sys_exit(1) :
  let fcnt = bslice_get_u32_le(b, 272 + p0 * 0) in
  let cf = bslice_get_u32_le(b, 344) in
  let lne = bslice_get_u32_le(b, 336) in
  let cend = (cf < 256 && bslice_get_u32_le(b, 21504 + cf * 4) == 0) ? bslice_put_u32_le(b, 21504 + cf * 4, lne) : 0 in
  let slen = liq_cstr_len(sym_p) in
  slen<=0||slen>62?sys_exit(1):
  let csym = iterate(liq_copy_sym_step, slen + cend * 0, 0, b) in
  let ti = liq_tbl_lookup_abs(b, 4096, fcnt, 3200, csym) in
  ti < 0 ? liq_emit_not_found(file_p, sym_p) :
  let wt = bslice_put_u32_le(b, 296, ti) in
  let s0 = iterate(liq_scan_fn_calls_step, fcnt + wt * 0, 0, b) in
  bslice_get_u32_le(b,500+(s0&0))!=0?sys_exit(1):
  let s1 = iterate(liq_copy_eff_step, fcnt + s0 * 0, 0, b) in
  let s2 = iterate(liq_prop_eff_pass, 8 + s1 * 0, 0, b) in
  let s3 = iterate(liq_collect_cc_step, bslice_get_u32_le(b, 408) + s2 * 0, 0, b) in
  let s4 = iterate(liq_collect_laws_step, bslice_get_u32_le(b, 280) + s3 * 0, 0, b) in
  let wm = bslice_put_u32_le(b, 496, bslice_get_u32_le(b, 25600 + ti * 4) + s4 * 0) in
  let s5 = iterate(liq_collect_teff_step, bslice_get_u32_le(b, 288) + wm * 0, 0, b) in
  let so0 = liq_sort_u16_by_tbl(b, 58368, bslice_get_u32_le(b, 480) + s5 * 0, 4096) in
  let so1 = liq_sort_u16_by_tbl(b, 58880, bslice_get_u32_le(b, 484) + so0 * 0, 4096) in
  let so2 = liq_sort_u16_by_tbl(b, 59392, bslice_get_u32_le(b, 488) + so1 * 0, 53248) in
  let so3 = liq_sort_u16_by_tbl(b, 59520, bslice_get_u32_le(b, 492) + so2 * 0, 1024) in
  is_json == 1 ? liq_emit_json(b, file_p, sym_p, ti + so3 * 0) : liq_emit_text(b, file_p, sym_p, ti + so3 * 0);

/// Validate a printable path/symbol token before historical text or JSON emission.
effect(mmap) fn liq_path_byte(ok:int,i:int,p:int)->int =
  let x=buf_byte(p,i) in ok==1&&x>=32&&x<=126&&x!=34&&x!=92?1:0;
/// Require a bounded nonempty path or symbol string.
effect(mmap) fn liq_safe_string(p:int)->int =
  let n=bslice_cstr_len(p,4096) in n>0&&n<4096?iterate(liq_path_byte,n,1,p):0;

/// Historical impact query: main.
effect(openat, read, write, close, mmap, exit_group) fn main(x:int) -> int =
  let ac = cli_argc() in
  (ac != 3 && ac != 4) ? sys_exit(2) :
  let flag=ac==4?cli_argv_ptr(3):0 in
  let is_j=ac==4&&(buf_u64(flag,0)&72057594037927935)==121424956763437?1:0 in
  ac==4&&is_j!=1?sys_exit(2):
  liq_safe_string(cli_argv_ptr(1))!=1||liq_safe_string(cli_argv_ptr(2))!=1?sys_exit(2):
  let b = sys_mmap_rw(340000) in
  b <= 0 ? sys_exit(1) :
  liq_run_impact(cli_argv_ptr(1), cli_argv_ptr(2), is_j, b);
