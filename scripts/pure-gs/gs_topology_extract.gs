// Pure-GS zero-libc topology reachability matrix extractor (zero recursion).
// Reads a .gs source file from argv[1], extracts topology nodes/edges/forbids
// and fn->fn call edges (incl. HOF callbacks), collapses through unannotated
// helpers, and emits: "<call_lo> <call_hi> <allow_lo> <allow_hi> <forb_lo> <forb_hi> <ncnt>\n"
// or "OVERFLOW <ncnt>\n" when ncnt > 8.

fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  w0 + w1;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_alnum(c:int) -> int =
  (is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn pow2(e:int) -> int =
  e == 0 ? 1 : e == 1 ? 2 : e == 2 ? 4 : e == 3 ? 8 :
  e == 4 ? 16 : e == 5 ? 32 : e == 6 ? 64 : e == 7 ? 128 :
  e == 8 ? 256 : e == 9 ? 512 : e == 10 ? 1024 : e == 11 ? 2048 :
  e == 12 ? 4096 : e == 13 ? 8192 : e == 14 ? 16384 : e == 15 ? 32768 :
  e == 16 ? 65536 : e == 17 ? 131072 : e == 18 ? 262144 : e == 19 ? 524288 :
  e == 20 ? 1048576 : e == 21 ? 2097152 : e == 22 ? 4194304 : e == 23 ? 8388608 :
  e == 24 ? 16777216 : e == 25 ? 33554432 : e == 26 ? 67108864 : e == 27 ? 134217728 :
  e == 28 ? 268435456 : e == 29 ? 536870912 : e == 30 ? 1073741824 : 2147483648;

fn bit_set(val:int, bit:int) -> int =
  let p = pow2(bit) in
  ((val / p) % 2 == 1) ? val : (val + p);

fn or_bit_step(acc:int, i:int, b:int) -> int =
  let a = buf_byte(b, 440) in
  let c = buf_byte(b, 441) in
  let p = pow2(i) in
  let ba = (a / p) % 2 in
  let bc = (c / p) % 2 in
  (ba == 1 || bc == 1) ? (acc + p) : acc;

fn or_byte(b:int, a:int, c:int) -> int =
  let u0 = buf_set_byte(b, 440, a) in
  let u1 = buf_set_byte(b, 441, c) in
  iterate(or_bit_step, 8 + (u0 + u1) * 0, 0, b);

fn set_matrix_bit(b:int, off_lo:int, i:int, j:int) -> int =
  (i < 0 || i >= 8 || j < 0 || j >= 8) ? 0 :
  i < 4 ? (
    let v = rd_u32(b, off_lo) in
    wr_u32(b, off_lo, bit_set(v, i * 8 + j))
  ) : (
    let v = rd_u32(b, off_lo + 8) in
    wr_u32(b, off_lo + 8, bit_set(v, (i - 4) * 8 + j))
  );

// Generic non-recursive scanners using scratch slots [448..460]
fn skip_ws_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  (p < e && is_ws(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

fn skip_ws(b:int, p:int, e:int) -> int =
  let u = wr_u32(b, 448, e) in
  let r = iterate(skip_ws_step, (e > p ? e - p : 0) + u * 0, p, b) in
  r % 1048576;

fn trim_end_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let s = rd_u32(b, 448) in
  (e > s && is_ws(buf_byte(b, 65536 + e - 1)) == 1) ? (e - 1) : (1048576 + e);

fn trim_end_ws(b:int, s:int, e:int) -> int =
  let u = wr_u32(b, 448, s) in
  let r = iterate(trim_end_step, (e > s ? e - s : 0) + u * 0, e, b) in
  r % 1048576;

fn skip_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  (p < e && is_alnum(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

fn skip_ident(b:int, p:int, e:int) -> int =
  let u = wr_u32(b, 448, e) in
  let r = iterate(skip_ident_step, (e > p ? e - p : 0) + u * 0, p, b) in
  r % 1048576;

fn find_ch_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  let ch = rd_u32(b, 452) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == ch ? (1048576 + p) : (p + 1);

fn find_char(b:int, p:int, e:int, ch:int) -> int =
  p >= e ? e :
  let u0 = wr_u32(b, 448, e) in
  let u1 = wr_u32(b, 452, ch) in
  let r = iterate(find_ch_step, (e - p) + (u0 + u1) * 0, p, b) in
  r % 1048576;

fn find_arrow_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  p + 1 >= e ? (1048576 + e) :
  (buf_byte(b, 65536 + p) == 45 && buf_byte(b, 65536 + p + 1) == 62) ? (1048576 + p) : (p + 1);

fn find_arrow(b:int, p:int, e:int) -> int =
  p + 1 >= e ? e :
  let u = wr_u32(b, 448, e) in
  let r = iterate(find_arrow_step, (e - p) + u * 0, p, b) in
  r % 1048576;

fn strip_cmt_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  p + 1 >= e ? (1048576 + e) :
  (buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (1048576 + p) : (p + 1);

fn line_strip_comment(b:int, s:int, e:int) -> int =
  s + 1 >= e ? e :
  let u = wr_u32(b, 448, e) in
  let r = iterate(strip_cmt_step, (e - s) + u * 0, s, b) in
  r % 1048576;

// Name tables: nodes @ 1024 (16x64), fns @ 4096 (256x64)
fn eq_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = rd_u32(b, 352) in
  let ent = rd_u32(b, 360) in
  (buf_byte(b, 65536 + s + k) == buf_byte(b, ent + 1 + k)) ? 1 : 0;

fn copy_name_step(acc:int, k:int, b:int) -> int =
  let s = rd_u32(b, 352) in
  let ent = rd_u32(b, 360) in
  let w = buf_set_byte(b, ent + 1 + k, buf_byte(b, 65536 + s + k)) in
  acc + w * 0;

fn match_entry(b:int, s:int, len:int, ent:int) -> int =
  let elen = buf_byte(b, ent) in
  elen != len ? 0 :
  let u0 = wr_u32(b, 352, s) in
  let u1 = wr_u32(b, 360, ent) in
  iterate(eq_step, len + (u0 + u1) * 0, 1, b);

fn find_table_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = rd_u32(b, 368) in
  let s = rd_u32(b, 424) in
  let len = rd_u32(b, 432) in
  match_entry(b, s, len, base + i * 64) == 1 ? i : acc;

fn table_lookup(b:int, base:int, cnt:int, s:int, len:int) -> int =
  (cnt == 0 || len <= 0 || len > 62) ? (0 - 1) :
  let u0 = wr_u32(b, 368, base) in
  let u1 = wr_u32(b, 424, s) in
  let u2 = wr_u32(b, 432, len) in
  iterate(find_table_step, cnt + (u0 + u1 + u2) * 0, 0 - 1, b);

fn node_add(b:int, s:int, len:int) -> int =
  (len <= 0 || len > 62) ? (0 - 1) :
  let ncnt = rd_u32(b, 264) in
  let ex = table_lookup(b, 1024, ncnt, s, len) in
  ex >= 0 ? ex :
  ncnt >= 16 ? (0 - 1) :
  let ent = 1024 + ncnt * 64 in
  let u0 = buf_set_byte(b, ent, len) in
  let u1 = wr_u32(b, 352, s) in
  let u2 = wr_u32(b, 360, ent) in
  let c0 = iterate(copy_name_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = wr_u32(b, 264, ncnt + 1 + c0 * 0) in
  ncnt + u3 * 0;

fn fn_add(b:int, s:int, len:int) -> int =
  (len <= 0 || len > 62) ? (0 - 1) :
  let fcnt = rd_u32(b, 272) in
  let ex = table_lookup(b, 4096, fcnt, s, len) in
  ex >= 0 ? ex :
  fcnt >= 256 ? (0 - 1) :
  let ent = 4096 + fcnt * 64 in
  let u0 = buf_set_byte(b, ent, len) in
  let u1 = wr_u32(b, 352, s) in
  let u2 = wr_u32(b, 360, ent) in
  let c0 = iterate(copy_name_step, len + (u0 + u1 + u2) * 0, 0, b) in
  let u3 = buf_set_byte(b, 20480 + fcnt, 255 + c0 * 0) in
  let u4 = wr_u32(b, 272, fcnt + 1 + u3 * 0) in
  fcnt + u4 * 0;

fn is_kw_node(b:int, p:int, e:int) -> int =
  (p + 4 <= e && buf_byte(b, 65536 + p) == 110 && buf_byte(b, 65536 + p + 1) == 111 &&
   buf_byte(b, 65536 + p + 2) == 100 && buf_byte(b, 65536 + p + 3) == 101) ? 1 : 0;

fn is_kw_edge(b:int, p:int, e:int) -> int =
  (p + 4 <= e && buf_byte(b, 65536 + p) == 101 && buf_byte(b, 65536 + p + 1) == 100 &&
   buf_byte(b, 65536 + p + 2) == 103 && buf_byte(b, 65536 + p + 3) == 101) ? 1 : 0;

fn is_kw_forbid(b:int, p:int, e:int) -> int =
  (p + 6 <= e && buf_byte(b, 65536 + p) == 102 && buf_byte(b, 65536 + p + 1) == 111 &&
   buf_byte(b, 65536 + p + 2) == 114 && buf_byte(b, 65536 + p + 3) == 98 &&
   buf_byte(b, 65536 + p + 4) == 105 && buf_byte(b, 65536 + p + 5) == 100) ? 1 : 0;

fn is_kw_topo(b:int, p:int, e:int) -> int =
  (p + 8 <= e && buf_byte(b, 65536 + p) == 116 && buf_byte(b, 65536 + p + 1) == 111 &&
   buf_byte(b, 65536 + p + 2) == 112 && buf_byte(b, 65536 + p + 3) == 111 &&
   buf_byte(b, 65536 + p + 4) == 108 && buf_byte(b, 65536 + p + 5) == 111 &&
   buf_byte(b, 65536 + p + 6) == 103 && buf_byte(b, 65536 + p + 7) == 121) ? 1 : 0;

fn is_kw_effect(b:int, p:int, e:int) -> int =
  (p + 6 <= e && buf_byte(b, 65536 + p) == 101 && buf_byte(b, 65536 + p + 1) == 102 &&
   buf_byte(b, 65536 + p + 2) == 102 && buf_byte(b, 65536 + p + 3) == 101 &&
   buf_byte(b, 65536 + p + 4) == 99 && buf_byte(b, 65536 + p + 5) == 116) ? 1 : 0;

fn is_kw_fn(b:int, p:int, e:int) -> int =
  (p + 3 <= e && buf_byte(b, 65536 + p) == 102 && buf_byte(b, 65536 + p + 1) == 110 &&
   is_ws(buf_byte(b, 65536 + p + 2)) == 1) ? 1 : 0;

fn parse_topo_stmt(b:int, p0:int, e0:int) -> int =
  let p = skip_ws(b, p0, e0) in
  let e = trim_end_ws(b, p, e0) in
  p >= e ? 0 :
  (is_kw_node(b, p, e) == 1 && p + 4 < e && is_ws(buf_byte(b, 65536 + p + 4)) == 1) ? (
    let ns = skip_ws(b, p + 4, e) in
    let ne = skip_ident(b, ns, e) in
    ne > ns ? node_add(b, ns, ne - ns) : 0
  ) :
  (is_kw_edge(b, p, e) == 1 && p + 4 < e && is_ws(buf_byte(b, 65536 + p + 4)) == 1) ? (
    let ls = skip_ws(b, p + 4, e) in
    let ap = find_arrow(b, ls, e) in
    ap >= e ? 0 :
    let le = trim_end_ws(b, ls, ap) in
    let rs = skip_ws(b, ap + 2, e) in
    let re = skip_ident(b, rs, e) in
    let li = node_add(b, ls, le - ls) in
    let ri = node_add(b, rs, re - rs) in
    set_matrix_bit(b, 280, li, ri)
  ) :
  (is_kw_forbid(b, p, e) == 1 && p + 6 < e && is_ws(buf_byte(b, 65536 + p + 6)) == 1) ? (
    let ls = skip_ws(b, p + 6, e) in
    let ap = find_arrow(b, ls, e) in
    ap >= e ? 0 :
    let le = trim_end_ws(b, ls, ap) in
    let rs = skip_ws(b, ap + 2, e) in
    let re = skip_ident(b, rs, e) in
    let li = node_add(b, ls, le - ls) in
    let ri = node_add(b, rs, re - rs) in
    set_matrix_bit(b, 296, li, ri)
  ) : 0;

fn topo_stmts_step(acc:int, k:int, b:int) -> int =
  let e = rd_u32(b, 464) in
  acc >= e ? acc :
  let sc = find_char(b, acc, e, 59) in
  let r0 = parse_topo_stmt(b, acc, sc) in
  (sc + 1 + r0 * 0);

fn parse_topo_stmts(b:int, p:int, e:int) -> int =
  p >= e ? 0 :
  let u = wr_u32(b, 464, e) in
  iterate(topo_stmts_step, 32 + u * 0, p, b);

fn parse_fn_after_prefix(b:int, s:int, e:int) -> int =
  let p = skip_ws(b, s, e) in
  (is_kw_fn(b, p, e) == 1) ? (
    let ns = skip_ws(b, p + 2, e) in
    let ne = skip_ident(b, ns, e) in
    let lp = skip_ws(b, ne, e) in
    (ne > ns && lp < e && buf_byte(b, 65536 + lp) == 40) ? (
      let fi = fn_add(b, ns, ne - ns) in
      fi < 0 ? 0 :
      let pn = rd_u32(b, 336) in
      let u0 = (pn != 255) ? (buf_set_byte(b, 20480 + fi, pn) + wr_u32(b, 336, 255)) : 0 in
      let u1 = wr_u32(b, 22528 + fi * 4, p) in
      let u2 = wr_u32(b, 24576 + fi * 4, e) in
      let u3 = wr_u32(b, 344, fi) in
      u0 + u1 + u2 + u3
    ) : 0
  ) : 0;

fn parse_line_content(b:int, s0:int, e0:int) -> int =
  let e1 = line_strip_comment(b, s0, e0) in
  let s = skip_ws(b, s0, e1) in
  let e = trim_end_ws(b, s, e1) in
  s >= e ? 0 :
  let in_t = rd_u32(b, 328) in
  in_t == 1 ? (
    let cb = find_char(b, s, e, 125) in
    cb < e ? (wr_u32(b, 328, 0) + parse_topo_stmts(b, s, cb)) : parse_topo_stmts(b, s, e)
  ) :
  (is_kw_topo(b, s, e) == 1 && s + 8 < e && is_ws(buf_byte(b, 65536 + s + 8)) == 1) ? (
    let lb = find_char(b, s + 8, e, 123) in
    let cb = find_char(b, lb, e, 125) in
    (lb < e && cb < e) ? parse_topo_stmts(b, lb + 1, cb) :
    (lb < e) ? (wr_u32(b, 328, 1) + parse_topo_stmts(b, lb + 1, e)) : 0
  ) :
  (is_kw_node(b, s, e) == 1) ? (
    let lp = skip_ws(b, s + 4, e) in
    (lp < e && buf_byte(b, 65536 + lp) == 40) ? (
      let ns = skip_ws(b, lp + 1, e) in
      let ne = skip_ident(b, ns, e) in
      let rp = skip_ws(b, ne, e) in
      (ne > ns && rp < e && buf_byte(b, 65536 + rp) == 41) ? (
        let ni = node_add(b, ns, ne - ns) in
        let u0 = wr_u32(b, 336, ni >= 0 ? ni : 255) in
        let rest = skip_ws(b, rp + 1, e) in
        (rest < e) ? (parse_fn_after_prefix(b, rest, e) + u0 * 0) : u0
      ) : 0
    ) : 0
  ) :
  (is_kw_effect(b, s, e) == 1) ? (
    let lp = skip_ws(b, s + 6, e) in
    (lp < e && buf_byte(b, 65536 + lp) == 40) ? (
      let rp = find_char(b, lp + 1, e, 41) in
      rp < e ? parse_fn_after_prefix(b, rp + 1, e) : 0
    ) : 0
  ) :
  (is_kw_fn(b, s, e) == 1) ? parse_fn_after_prefix(b, s, e) :
  let cf = rd_u32(b, 344) in
  cf < 256 ? wr_u32(b, 24576 + cf * 4, e) : 0;

fn lines_step(acc:int, k:int, b:int) -> int =
  let sz = rd_u32(b, 256) in
  acc >= sz ? acc :
  let nl = find_char(b, acc, sz, 10) in
  let r = parse_line_content(b, acc, nl) in
  nl + 1 + r * 0;

fn add_call_edge(b:int, u:int, v:int) -> int =
  (u < 0 || v < 0 || u == v) ? 0 :
  let ec = rd_u32(b, 408) in
  ec >= 4096 ? 0 :
  let u0 = wr_u16(b, 32768 + ec * 4, u) in
  let u1 = wr_u16(b, 32768 + ec * 4 + 2, v) in
  wr_u32(b, 408, ec + 1) + (u0 + u1) * 0;

fn find_eq_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  let st = rd_u32(b, 452) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == 61 ? (
    let prev = p > st ? buf_byte(b, 65536 + p - 1) : 0 in
    let nxt = p + 1 < e ? buf_byte(b, 65536 + p + 1) : 0 in
    (prev != 60 && prev != 62 && prev != 61 && prev != 33 && nxt != 61) ? (1048576 + p) : (p + 1)
  ) : (p + 1);

fn find_body_eq(b:int, p:int, e:int) -> int =
  p >= e ? e :
  let u0 = wr_u32(b, 448, e) in
  let u1 = wr_u32(b, 452, p) in
  let r = iterate(find_eq_step, (e - p) + (u0 + u1) * 0, p, b) in
  r % 1048576;

fn scan_calls_step(acc:int, k:int, b:int) -> int =
  let e = rd_u32(b, 472) in
  acc >= e ? acc :
  let p = acc in
  (p + 1 < e && buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (
    find_char(b, p, e, 10) + 1
  ) :
  is_alpha(buf_byte(b, 65536 + p)) == 1 ? (
    let fi = rd_u32(b, 476) in
    let fcnt = rd_u32(b, 272) in
    let ie = skip_ident(b, p, e) in
    let sp = skip_ws(b, ie, e) in
    let r0 = (sp < e && buf_byte(b, 65536 + sp) == 40) ? (
      let callee = table_lookup(b, 4096, fcnt, p, ie - p) in
      let e0 = callee >= 0 ? add_call_edge(b, fi, callee) : 0 in
      let ns = skip_ws(b, sp + 1, e) in
      let ne = (ns < e && is_alpha(buf_byte(b, 65536 + ns)) == 1) ? skip_ident(b, ns, e) : ns in
      let cm = skip_ws(b, ne, e) in
      let e1 = (ne > ns && cm < e && buf_byte(b, 65536 + cm) == 44) ? (
        let cb = table_lookup(b, 4096, fcnt, ns, ne - ns) in
        cb >= 0 ? add_call_edge(b, fi, cb) : 0
      ) : 0 in
      e0 + e1
    ) : 0 in
    ie + r0 * 0
  ) : (p + 1);

fn scan_fn_calls_step(acc:int, fi:int, b:int) -> int =
  let bs = rd_u32(b, 22528 + fi * 4) in
  let be = rd_u32(b, 24576 + fi * 4) in
  let eqp = find_body_eq(b, bs, be) in
  eqp >= be ? acc :
  let u0 = wr_u32(b, 472, be) in
  let u1 = wr_u32(b, 476, fi) in
  let span = be - (eqp + 1) in
  let r = iterate(scan_calls_step, span + (u0 + u1) * 0, eqp + 1, b) in
  acc + r * 0;

fn prop_edge_step(acc:int, i:int, b:int) -> int =
  let u = rd_u16(b, 32768 + i * 4) in
  let v = rd_u16(b, 32768 + i * 4 + 2) in
  let vn = buf_byte(b, 20480 + v) in
  let contrib = vn < 8 ? pow2(vn) : buf_byte(b, 26624 + v) in
  let cur = buf_byte(b, 26624 + u) in
  let nxt = or_byte(b, cur, contrib) in
  nxt != cur ? (buf_set_byte(b, 26624 + u, nxt) + acc) : acc;

fn prop_pass(acc:int, p:int, b:int) -> int =
  let ec = rd_u32(b, 408) in
  let r = iterate(prop_edge_step, ec, 0, b) in
  acc + r * 0 + p * 0;

fn collect_bit_step(acc:int, n2:int, b:int) -> int =
  let n1 = rd_u32(b, 480) in
  let mask = rd_u32(b, 484) in
  let r0 = (n1 != n2 && ((mask / pow2(n2)) % 2) == 1) ? set_matrix_bit(b, 312, n1, n2) : 0 in
  acc + r0 * 0;

fn collect_calls_step(acc:int, fi:int, b:int) -> int =
  let n1 = buf_byte(b, 20480 + fi) in
  n1 >= 8 ? acc :
  let u0 = wr_u32(b, 480, n1) in
  let u1 = wr_u32(b, 484, buf_byte(b, 26624 + fi)) in
  let r = iterate(collect_bit_step, 8 + (u0 + u1) * 0, 0, b) in
  acc + r * 0;

effect(write, exit_group)
fn emit_overflow(ncnt:int) -> int =
  let w0 = sys_write(1, "OVERFLOW ", 9) in
  let w1 = sys_write_i64(1, ncnt) in
  let w2 = sys_write(1, "\n", 1) in
  sys_exit((w0 + w1 + w2) > 0 ? 0 : 1);

effect(write, exit_group)
fn emit_result(b:int, ncnt:int) -> int =
  let w0 = sys_write_i64(1, rd_u32(b, 312)) in
  let w1 = sys_write(1, " ", 1) in
  let w2 = sys_write_i64(1, rd_u32(b, 320)) in
  let w3 = sys_write(1, " ", 1) in
  let w4 = sys_write_i64(1, rd_u32(b, 280)) in
  let w5 = sys_write(1, " ", 1) in
  let w6 = sys_write_i64(1, rd_u32(b, 288)) in
  let w7 = sys_write(1, " ", 1) in
  let w8 = sys_write_i64(1, rd_u32(b, 296)) in
  let w9 = sys_write(1, " ", 1) in
  let wa = sys_write_i64(1, rd_u32(b, 304)) in
  let wb = sys_write(1, " ", 1) in
  let wc = sys_write_i64(1, ncnt) in
  let wd = sys_write(1, "\n", 1) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + wa + wb + wc + wd) > 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_file(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? sys_exit(1) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 262144) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 65536, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? sys_exit(1) :
  let u0 = wr_u32(b, 256, got) in
  let u1 = wr_u32(b, 336, 255) in
  let u2 = wr_u32(b, 344, 256) in
  let p0 = iterate(lines_step, 4096 + (u0 + u1 + u2) * 0, 0, b) in
  let ncnt = rd_u32(b, 264 + p0 * 0) in
  ncnt > 8 ? emit_overflow(ncnt) :
  let fcnt = rd_u32(b, 272) in
  let s0 = iterate(scan_fn_calls_step, fcnt, 0, b) in
  let s1 = iterate(prop_pass, 8 + s0 * 0, 0, b) in
  let s2 = iterate(collect_calls_step, fcnt + s1 * 0, 0, b) in
  emit_result(b, ncnt + s2 * 0);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  cli_argc() != 2 ? sys_exit(2) :
  let b = sys_mmap_rw(340000) in
  b <= 0 ? sys_exit(1) :
  run_file(cli_argv_ptr(1), b);
