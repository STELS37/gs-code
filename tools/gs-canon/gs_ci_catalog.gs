// tools/gs-canon/gs_ci_catalog.gs
// Pure-GS Zero-Libc CI Catalog Validator (DET=1, zero_libc=1)
// Prototype replacement for scripts/gs-ci-catalog.py (JSON parse, dup id check,
// depends_on resolution, iterative Kahn topo-sort + cycle detection).
//
// Subcommands:
//   --selftest
//   check <catalog.json>
//   validate <catalog.json>
//
// Exit codes (matching scripts/gs-ci-catalog.py):
//   0   RC_OK
//   10  RC_SCHEMA
//   11  RC_DUPLICATE
//   13  RC_DEPENDENCY (unknown depends_on or cycle)
//   201 RC_USAGE
//   202 RC_MMAP
//   203 RC_IO

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);

fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);

// Array helpers (8-byte elements at st + base_off)
fn aget(st:int, base_off:int, idx:int) -> int = rd64(st, base_off + idx * 8);
fn aset(st:int, base_off:int, idx:int, v:int) -> int = wr64(st, base_off + idx * 8, v);

// Table offsets inside 1 MiB mmap buffer `st`:
//   0..1023       scalar slots (0..127)
//   512..767      int reverse-digit buffer
//   1024..61439   output buffer (up to 60000 B)
//   65536..589823 input JSON buffer (up to 524288 B)
//   600000        CHK_OFF   (512 * 8 = 4096)
//   604096        CHK_LEN   (512 * 8 = 4096)
//   608192        CHK_MAND  (512 * 8 = 4096)
//   612288        CHK_INDEG (512 * 8 = 4096)
//   616384        CHK_DONE  (512 * 8 = 4096)
//   620480        EDGE_FROM (2048 * 8 = 16384)
//   636864        EDGE_OFF  (2048 * 8 = 16384)
//   653248        EDGE_LEN  (2048 * 8 = 16384)
//   669632        EDGE_TO   (2048 * 8 = 16384)

fn off_chk_off() -> int = 600000;
fn off_chk_len() -> int = 604096;
fn off_chk_mand() -> int = 608192;
fn off_chk_indeg() -> int = 612288;
fn off_chk_done() -> int = 616384;
fn off_edge_from() -> int = 620480;
fn off_edge_off() -> int = 636864;
fn off_edge_len() -> int = 653248;
fn off_edge_to() -> int = 669632;

// Output buffer helpers
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put2(st:int, a:int, b:int) -> int = ob_put(ob_put(st, a), b);
fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

fn ob_slice_step(acc:int, i:int, st:int) -> int =
  let u = ob_put(st, ub(sget(st, 5), sget(st, 13) + i)) in
  acc + (u & 0);

fn ob_put_slice(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let s0 = sset(st, 13, off) in
  let r = iterate(ob_slice_step, len, 0, s0) in
  s0 + (r & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// File reader into st + 65536 (up to 524288 B)
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 16, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Slice comparison inside input buffer
fn slice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let buf = sget(st, 5) in
  ub(buf, sget(st, 13) + i) == ub(buf, sget(st, 15) + i) ? 1 : 0;

fn slice_eq(st:int, off_a:int, len_a:int, off_b:int, len_b:int) -> int =
  len_a != len_b ? 0 :
  len_a == 0 ? 1 :
  let s0 = sset(sset(st, 13, off_a), 15, off_b) in
  iterate(slice_eq_step, len_a, 1, s0);

// Exact ASCII key matchers against (in_ptr + off, len)
fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn is_key_id(buf:int, off:int, len:int) -> int =
  len == 2 && ub(buf, off) == 105 && ub(buf, off + 1) == 100 ? 1 : 0;

fn is_key_checks(buf:int, off:int, len:int) -> int =
  len == 6
  && ub(buf, off) == 99 && ub(buf, off + 1) == 104 && ub(buf, off + 2) == 101
  && ub(buf, off + 3) == 99 && ub(buf, off + 4) == 107 && ub(buf, off + 5) == 115 ? 1 : 0;

fn is_key_mandatory(buf:int, off:int, len:int) -> int =
  len == 9
  && ub(buf, off) == 109 && ub(buf, off + 1) == 97 && ub(buf, off + 2) == 110
  && ub(buf, off + 3) == 100 && ub(buf, off + 4) == 97 && ub(buf, off + 5) == 116
  && ub(buf, off + 6) == 111 && ub(buf, off + 7) == 114 && ub(buf, off + 8) == 121 ? 1 : 0;

fn is_key_depends_on(buf:int, off:int, len:int) -> int =
  len == 10
  && ub(buf, off) == 100 && ub(buf, off + 1) == 101 && ub(buf, off + 2) == 112
  && ub(buf, off + 3) == 101 && ub(buf, off + 4) == 110 && ub(buf, off + 5) == 100
  && ub(buf, off + 6) == 115 && ub(buf, off + 7) == 95 && ub(buf, off + 8) == 111
  && ub(buf, off + 9) == 110 ? 1 : 0;

fn is_key_schema_ver(buf:int, off:int, len:int) -> int =
  len == 14
  && ub(buf, off) == 115 && ub(buf, off + 1) == 99 && ub(buf, off + 2) == 104
  && ub(buf, off + 3) == 101 && ub(buf, off + 4) == 109 && ub(buf, off + 5) == 97
  && ub(buf, off + 6) == 95 && ub(buf, off + 7) == 118 && ub(buf, off + 8) == 101
  && ub(buf, off + 9) == 114 && ub(buf, off + 10) == 115 && ub(buf, off + 11) == 105
  && ub(buf, off + 12) == 111 && ub(buf, off + 13) == 110 ? 1 : 0;

// "gs-ci-catalog/v1" (16 bytes)
fn is_val_sv_v1(buf:int, off:int, len:int) -> int =
  len == 16
  && ub(buf, off) == 103 && ub(buf, off + 1) == 115 && ub(buf, off + 2) == 45
  && ub(buf, off + 3) == 99 && ub(buf, off + 4) == 105 && ub(buf, off + 5) == 45
  && ub(buf, off + 6) == 99 && ub(buf, off + 7) == 97 && ub(buf, off + 8) == 116
  && ub(buf, off + 9) == 97 && ub(buf, off + 10) == 108 && ub(buf, off + 11) == 111
  && ub(buf, off + 12) == 103 && ub(buf, off + 13) == 47 && ub(buf, off + 14) == 118
  && ub(buf, off + 15) == 49 ? 1 : 0;

// JSON parser primitives
// Slot 4=in_len, 5=in_ptr, 6=pos, 25=parse_fail, 35=str_off, 36=str_len
fn skip_ws_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let pos = sget(st, 6) in
  let n = sget(st, 4) in
  pos >= n ? (0 - 1) :
  is_ws(ub(sget(st, 5), pos)) == 0 ? (0 - 1) :
  let s1 = sset(st, 6, pos + 1) in
  acc + 1 + (s1 & 0);

fn skip_ws(st:int) -> int =
  let r = iterate(skip_ws_step, 65536, 0, st) in
  st + (r & 0);

// Scan string after opening '"' (slots 37=esc, 38=done)
fn scan_str_step(acc:int, i:int, st:int) -> int =
  sget(st, 38) != 0 ? acc :
  let pos = sget(st, 6) in
  let n = sget(st, 4) in
  pos >= n ? (let s1 = sset(sset(st, 25, 1), 38, 1) in acc + (s1 & 0)) :
  let c = ub(sget(st, 5), pos) in
  let esc = sget(st, 37) in
  esc != 0 ? (let s1 = sset(sset(st, 37, 0), 6, pos + 1) in acc + (s1 & 0)) :
  c == 92 ? (let s1 = sset(sset(st, 37, 1), 6, pos + 1) in acc + (s1 & 0)) :
  c == 34 ? (
    let s1 = sset(st, 36, pos - sget(st, 35)) in
    let s2 = sset(sset(s1, 6, pos + 1), 38, 1) in
    acc + (s2 & 0)
  ) :
  let s1 = sset(st, 6, pos + 1) in
  acc + (s1 & 0);

fn parse_str(st:int) -> int =
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  (pos >= n || ub(sget(s0, 5), pos) != 34) ? (let f = sset(s0, 25, 1) in 0 + (f & 0)) :
  let s1 = sset(sset(sset(sset(s0, 35, pos + 1), 36, 0), 6, pos + 1), 37, 0) in
  let s2 = sset(s1, 38, 0) in
  let r = iterate(scan_str_step, 16384, 0, s2) in
  (sget(s2 + (r & 0), 25) == 0 && sget(s2, 38) != 0) ? 1 : 0;

// Iterative JSON value skipper
// Uses slots: 37=esc, 38=done, 39=depth, 40=in_str
fn skip_compound_step(acc:int, i:int, st:int) -> int =
  sget(st, 38) != 0 ? acc :
  let pos = sget(st, 6) in
  let n = sget(st, 4) in
  pos >= n ? (let s1 = sset(sset(st, 25, 1), 38, 1) in acc + (s1 & 0)) :
  let c = ub(sget(st, 5), pos) in
  let in_str = sget(st, 40) in
  let esc = sget(st, 37) in
  in_str != 0 ? (
    esc != 0 ? (let s1 = sset(sset(st, 37, 0), 6, pos + 1) in acc + (s1 & 0)) :
    c == 92 ? (let s1 = sset(sset(st, 37, 1), 6, pos + 1) in acc + (s1 & 0)) :
    c == 34 ? (let s1 = sset(sset(st, 40, 0), 6, pos + 1) in acc + (s1 & 0)) :
    (let s1 = sset(st, 6, pos + 1) in acc + (s1 & 0))
  ) :
  c == 34 ? (let s1 = sset(sset(st, 40, 1), 6, pos + 1) in acc + (s1 & 0)) :
  (c == 123 || c == 91) ? (let s1 = sset(s_inc(st, 39), 6, pos + 1) in acc + (s1 & 0)) :
  (c == 125 || c == 93) ? (
    let d = sget(st, 39) - 1 in
    let s1 = sset(sset(st, 39, d), 6, pos + 1) in
    let s2 = d <= 0 ? sset(s1, 38, 1) : s1 in
    acc + (s2 & 0)
  ) :
  let s1 = sset(st, 6, pos + 1) in
  acc + (s1 & 0);

fn skip_prim_step(acc:int, i:int, st:int) -> int =
  sget(st, 38) != 0 ? acc :
  let pos = sget(st, 6) in
  let n = sget(st, 4) in
  pos >= n ? (let s1 = sset(st, 38, 1) in acc + (s1 & 0)) :
  let c = ub(sget(st, 5), pos) in
  (c == 44 || c == 125 || c == 93 || is_ws(c) == 1) ?
    (let s1 = sset(st, 38, 1) in acc + (s1 & 0)) :
    (let s1 = sset(st, 6, pos + 1) in acc + (s1 & 0));

fn skip_value(st:int) -> int =
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  pos >= n ? sset(s0, 25, 1) :
  let c = ub(sget(s0, 5), pos) in
  c == 34 ? (let ok = parse_str(s0) in s0 + (ok & 0)) :
  (c == 123 || c == 91) ? (
    let s1 = sset(sset(sset(sset(s0, 39, 1), 40, 0), 37, 0), 38, 0) in
    let s2 = sset(s1, 6, pos + 1) in
    let r = iterate(skip_compound_step, 131072, 0, s2) in
    s2 + (r & 0)
  ) :
  let s1 = sset(s0, 38, 0) in
  let r = iterate(skip_prim_step, 1024, 0, s1) in
  s1 + (r & 0);

// Parse bool ("true" / "false") into slot 22
fn parse_bool(st:int) -> int =
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  let buf = sget(s0, 5) in
  (pos + 4 <= n && ub(buf, pos) == 116 && ub(buf, pos + 1) == 114
   && ub(buf, pos + 2) == 117 && ub(buf, pos + 3) == 101) ?
    sset(sset(s0, 22, 1), 6, pos + 4) :
  (pos + 5 <= n && ub(buf, pos) == 102 && ub(buf, pos + 1) == 97
   && ub(buf, pos + 2) == 108 && ub(buf, pos + 3) == 115
   && ub(buf, pos + 4) == 101) ?
    sset(sset(s0, 22, 0), 6, pos + 5) :
  sset(s0, 25, 1);

// Parse depends_on array for current check (slot 17)
fn parse_dep_step(acc:int, i:int, st:int) -> int =
  (sget(st, 25) != 0 || sget(st, 45) != 0) ? acc :
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  pos >= n ? (let f = sset(s0, 25, 1) in acc + (f & 0)) :
  let c = ub(sget(s0, 5), pos) in
  c == 93 ? (let s1 = sset(sset(s0, 6, pos + 1), 45, 1) in acc + (s1 & 0)) :
  let ok = parse_str(s0) in
  ok == 0 ? acc :
  let en = sget(s0, 10) in
  en >= 2048 ? (let f = sset(s0, 25, 1) in acc + (f & 0)) :
  let u0 = aset(s0, off_edge_from(), en, sget(s0, 17)) in
  let u1 = aset(u0, off_edge_off(), en, sget(u0, 35)) in
  let u2 = aset(u1, off_edge_len(), en, sget(u1, 36)) in
  let u3 = aset(u2, off_edge_to(), en, 0 - 1) in
  let u4 = s_inc(u3, 10) in
  let s1 = skip_ws(u4) in
  let p2 = sget(s1, 6) in
  p2 >= n ? (let f = sset(s1, 25, 1) in acc + (f & 0)) :
  let c2 = ub(sget(s1, 5), p2) in
  c2 == 44 ? (let s2 = sset(s1, 6, p2 + 1) in acc + (s2 & 0)) :
  c2 == 93 ? (let s2 = sset(sset(s1, 6, p2 + 1), 45, 1) in acc + (s2 & 0)) :
  (let f = sset(s1, 25, 1) in acc + (f & 0));

fn parse_dep_array(st:int) -> int =
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  (pos >= n || ub(sget(s0, 5), pos) != 91) ? sset(s0, 25, 1) :
  let s1 = sset(sset(s0, 6, pos + 1), 45, 0) in
  let r = iterate(parse_dep_step, 512, 0, s1) in
  s1 + (r & 0);

// Parse single check object { ... }
// Slot 17=cur_chk_idx, 18=has_id, 22=mand, 46=obj_done, 47=koff, 48=klen
fn parse_chk_field_step(acc:int, i:int, st:int) -> int =
  (sget(st, 25) != 0 || sget(st, 46) != 0) ? acc :
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  pos >= n ? (let f = sset(s0, 25, 1) in acc + (f & 0)) :
  ub(sget(s0, 5), pos) == 125 ?
    (let s1 = sset(sset(s0, 6, pos + 1), 46, 1) in acc + (s1 & 0)) :
  let ok = parse_str(s0) in
  ok == 0 ? acc :
  let koff = sget(s0, 35) in
  let klen = sget(s0, 36) in
  let s1 = skip_ws(s0) in
  let p2 = sget(s1, 6) in
  (p2 >= n || ub(sget(s1, 5), p2) != 58) ? (let f = sset(s1, 25, 1) in acc + (f & 0)) :
  let s2 = skip_ws(sset(s1, 6, p2 + 1)) in
  let buf = sget(s2, 5) in
  let s3 =
    is_key_id(buf, koff, klen) == 1 ? (
      let ok2 = parse_str(s2) in
      ok2 == 0 ? sset(s2, 25, 1) :
      let ci = sget(s2, 17) in
      let u0 = aset(s2, off_chk_off(), ci, sget(s2, 35)) in
      let u1 = aset(u0, off_chk_len(), ci, sget(u0, 36)) in
      sset(u1, 18, 1)
    ) :
    is_key_depends_on(buf, koff, klen) == 1 ? parse_dep_array(s2) :
    is_key_mandatory(buf, koff, klen) == 1 ? parse_bool(s2) :
    skip_value(s2)
  in
  let s4 = skip_ws(s3) in
  let p3 = sget(s4, 6) in
  p3 >= n ? (let f = sset(s4, 25, 1) in acc + (f & 0)) :
  let c3 = ub(sget(s4, 5), p3) in
  c3 == 44 ? (let s5 = sset(s4, 6, p3 + 1) in acc + (s5 & 0)) :
  c3 == 125 ? (let s5 = sset(sset(s4, 6, p3 + 1), 46, 1) in acc + (s5 & 0)) :
  (let f = sset(s4, 25, 1) in acc + (f & 0));

fn parse_check_obj(st:int) -> int =
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  let ci = sget(s0, 8) in
  ci >= 512 ? sset(s0, 25, 1) :
  (pos >= n || ub(sget(s0, 5), pos) != 123) ? sset(s0, 25, 1) :
  let s1 = sset(sset(sset(sset(s0, 6, pos + 1), 17, ci), 18, 0), 22, 0) in
  let s2 = sset(s1, 46, 0) in
  let r = iterate(parse_chk_field_step, 64, 0, s2) in
  let s3 = s2 + (r & 0) in
  sget(s3, 25) != 0 ? s3 :
  (sget(s3, 18) == 0 || aget(s3, off_chk_len(), ci) == 0) ? sset(s3, 25, 1) :
  let u0 = aset(s3, off_chk_mand(), ci, sget(s3, 22)) in
  let u1 = aset(u0, off_chk_indeg(), ci, 0) in
  let u2 = aset(u1, off_chk_done(), ci, 0) in
  let u3 = sget(u2, 22) == 1 ? s_inc(u2, 9) : u2 in
  s_inc(u3, 8);

// Parse checks array [ { ... }, ... ]
fn parse_checks_step(acc:int, i:int, st:int) -> int =
  (sget(st, 25) != 0 || sget(st, 49) != 0) ? acc :
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  pos >= n ? (let f = sset(s0, 25, 1) in acc + (f & 0)) :
  ub(sget(s0, 5), pos) == 93 ?
    (let s1 = sset(sset(s0, 6, pos + 1), 49, 1) in acc + (s1 & 0)) :
  let s1 = parse_check_obj(s0) in
  sget(s1, 25) != 0 ? acc :
  let s2 = skip_ws(s1) in
  let p2 = sget(s2, 6) in
  p2 >= n ? (let f = sset(s2, 25, 1) in acc + (f & 0)) :
  let c2 = ub(sget(s2, 5), p2) in
  c2 == 44 ? (let s3 = sset(s2, 6, p2 + 1) in acc + (s3 & 0)) :
  c2 == 93 ? (let s3 = sset(sset(s2, 6, p2 + 1), 49, 1) in acc + (s3 & 0)) :
  (let f = sset(s2, 25, 1) in acc + (f & 0));

fn parse_checks_array(st:int) -> int =
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  (pos >= n || ub(sget(s0, 5), pos) != 91) ? sset(s0, 25, 1) :
  let s1 = sset(sset(sset(s0, 6, pos + 1), 49, 0), 12, 1) in
  let r = iterate(parse_checks_step, 512, 0, s1) in
  s1 + (r & 0);

// Parse root object { ... }
// Slot 11=sv_ok, 12=checks_ok, 50=root_done
fn parse_root_step(acc:int, i:int, st:int) -> int =
  (sget(st, 25) != 0 || sget(st, 50) != 0) ? acc :
  let s0 = skip_ws(st) in
  let pos = sget(s0, 6) in
  let n = sget(s0, 4) in
  pos >= n ? (let f = sset(s0, 25, 1) in acc + (f & 0)) :
  ub(sget(s0, 5), pos) == 125 ?
    (let s1 = sset(sset(s0, 6, pos + 1), 50, 1) in acc + (s1 & 0)) :
  let ok = parse_str(s0) in
  ok == 0 ? acc :
  let koff = sget(s0, 35) in
  let klen = sget(s0, 36) in
  let s1 = skip_ws(s0) in
  let p2 = sget(s1, 6) in
  (p2 >= n || ub(sget(s1, 5), p2) != 58) ? (let f = sset(s1, 25, 1) in acc + (f & 0)) :
  let s2 = skip_ws(sset(s1, 6, p2 + 1)) in
  let buf = sget(s2, 5) in
  let s3 =
    is_key_schema_ver(buf, koff, klen) == 1 ? (
      let ok2 = parse_str(s2) in
      ok2 == 0 ? sset(s2, 25, 1) :
      is_val_sv_v1(sget(s2, 5), sget(s2, 35), sget(s2, 36)) == 1 ?
        sset(s2, 11, 1) : sset(s2, 25, 1)
    ) :
    is_key_checks(buf, koff, klen) == 1 ? parse_checks_array(s2) :
    skip_value(s2)
  in
  let s4 = skip_ws(s3) in
  let p3 = sget(s4, 6) in
  p3 >= n ? (let f = sset(s4, 25, 1) in acc + (f & 0)) :
  let c3 = ub(sget(s4, 5), p3) in
  c3 == 44 ? (let s5 = sset(s4, 6, p3 + 1) in acc + (s5 & 0)) :
  c3 == 125 ? (let s5 = sset(sset(s4, 6, p3 + 1), 50, 1) in acc + (s5 & 0)) :
  (let f = sset(s4, 25, 1) in acc + (f & 0));

// Validation Step 1: duplicate check IDs (O(N^2), N<=512)
fn dup_inner_step(acc:int, j:int, st:int) -> int =
  sget(st, 31) != 0 ? acc :
  let i = sget(st, 51) in
  j <= i ? acc :
  let oa = aget(st, off_chk_off(), i) in
  let la = aget(st, off_chk_len(), i) in
  let ob = aget(st, off_chk_off(), j) in
  let lb = aget(st, off_chk_len(), j) in
  slice_eq(st, oa, la, ob, lb) == 1 ?
    (let s1 = sset(sset(st, 31, 1), 42, j) in acc + (s1 & 0)) : acc;

fn dup_outer_step(acc:int, i:int, st:int) -> int =
  sget(st, 31) != 0 ? acc :
  let s0 = sset(st, 51, i) in
  let r = iterate(dup_inner_step, sget(s0, 8), 0, s0) in
  acc + (r & 0);

// Validation Step 2: resolve depends_on edges -> check indices + build indegrees
fn dep_find_step(acc:int, v:int, st:int) -> int =
  acc >= 0 ? acc :
  let e = sget(st, 52) in
  let eoff = aget(st, off_edge_off(), e) in
  let elen = aget(st, off_edge_len(), e) in
  let voff = aget(st, off_chk_off(), v) in
  let vlen = aget(st, off_chk_len(), v) in
  slice_eq(st, eoff, elen, voff, vlen) == 1 ? v : acc;

fn dep_resolve_step(acc:int, e:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let s0 = sset(st, 52, e) in
  let v = iterate(dep_find_step, sget(s0, 8), 0 - 1, s0) in
  v < 0 ? (let s1 = sset(sset(s0, 32, 1), 43, e) in acc + (s1 & 0)) :
  let u0 = aset(s0, off_edge_to(), e, v) in
  let from = aget(u0, off_edge_from(), e) in
  let cur = aget(u0, off_chk_indeg(), from) in
  let u1 = aset(u0, off_chk_indeg(), from, cur + 1) in
  acc + (u1 & 0);

// Validation Step 3: Kahn's iterative topological sort + cycle detection
fn kahn_find_step(acc:int, u:int, st:int) -> int =
  acc >= 0 ? acc :
  (aget(st, off_chk_done(), u) == 0 && aget(st, off_chk_indeg(), u) == 0) ? u : acc;

fn kahn_dec_step(acc:int, e:int, st:int) -> int =
  aget(st, off_edge_to(), e) != sget(st, 53) ? acc :
  let from = aget(st, off_edge_from(), e) in
  let cur = aget(st, off_chk_indeg(), from) in
  let u1 = aset(st, off_chk_indeg(), from, cur - 1) in
  acc + (u1 & 0);

fn kahn_outer_step(acc:int, step:int, st:int) -> int =
  sget(st, 33) != 0 ? acc :
  let u = iterate(kahn_find_step, sget(st, 8), 0 - 1, st) in
  u < 0 ? (let s1 = sset(st, 33, 1) in acc + (s1 & 0)) :
  let u0 = aset(st, off_chk_done(), u, 1) in
  let u1 = s_inc(sset(u0, 53, u), 26) in
  let r = iterate(kahn_dec_step, sget(u1, 10), 0, u1) in
  acc + (r & 0);

// Core validator entry: assumes input buffer at st+65536 (len=in_len)
// Returns exit code (0=OK, 10=SCHEMA, 11=DUP, 13=DEPENDENCY)
// Sets slot 41=err_code (0=ok, 1=schema, 2=dup, 3=unk_dep, 4=cycle)
fn validate_buf(st:int, in_len:int) -> int =
  let s0 = sset(sset(sset(st, 4, in_len), 5, st + 65536), 6, 0) in
  let s1 = sset(sset(sset(sset(s0, 8, 0), 9, 0), 10, 0), 11, 0) in
  let s2 = sset(sset(sset(sset(s1, 12, 0), 25, 0), 26, 0), 31, 0) in
  let s3 = sset(sset(sset(sset(s2, 32, 0), 33, 0), 41, 0), 50, 0) in
  let s4 = skip_ws(s3) in
  let pos = sget(s4, 6) in
  (pos >= in_len || ub(sget(s4, 5), pos) != 123) ?
    (let f = sset(s4, 41, 1) in 10 + (f & 0)) :
  let s5 = sset(s4, 6, pos + 1) in
  let rp = iterate(parse_root_step, 128, 0, s5) in
  let s6 = s5 + (rp & 0) in
  (sget(s6, 25) != 0 || sget(s6, 11) == 0 || sget(s6, 12) == 0 || sget(s6, 8) == 0) ?
    (let f = sset(s6, 41, 1) in 10 + (f & 0)) :
  // Duplicate check
  let rd = iterate(dup_outer_step, sget(s6, 8), 0, s6) in
  let s7 = s6 + (rd & 0) in
  sget(s7, 31) != 0 ? (let f = sset(s7, 41, 2) in 11 + (f & 0)) :
  // Unknown depends_on check
  let re = iterate(dep_resolve_step, sget(s7, 10), 0, s7) in
  let s8 = s7 + (re & 0) in
  sget(s8, 32) != 0 ? (let f = sset(s8, 41, 3) in 13 + (f & 0)) :
  // Topo-sort + cycle detection
  let rk = iterate(kahn_outer_step, sget(s8, 8), 0, s8) in
  let s9 = s8 + (rk & 0) in
  (sget(s9, 33) != 0 || sget(s9, 26) != sget(s9, 8)) ?
    (let f = sset(s9, 41, 4) in 13 + (f & 0)) :
  0;

// Emit result line
effect(write)
fn emit_result(st:int, rc:int) -> int =
  let o = sset(st, 0, 0) in
  rc == 0 ? (
    // "GS_CI_CATALOG_OK checks=N mandatory=M deps=D topo=T\n"
    let o = ob_put4(o, 71, 83, 95, 67) in
    let o = ob_put4(o, 73, 95, 67, 65) in
    let o = ob_put4(o, 84, 65, 76, 79) in
    let o = ob_put4(o, 71, 95, 79, 75) in
    let o = ob_put4(o, 32, 99, 104, 101) in
    let o = ob_put4(o, 99, 107, 115, 61) in
    let o = ob_put_int(o, sget(st, 8)) in
    let o = ob_put4(o, 32, 109, 97, 110) in
    let o = ob_put4(o, 100, 97, 116, 111) in
    let o = ob_put2(o, 114, 121) in
    let o = ob_put_int(ob_put(o, 61), sget(st, 9)) in
    let o = ob_put4(o, 32, 100, 101, 112) in
    let o = ob_put_int(ob_put2(o, 115, 61), sget(st, 10)) in
    let o = ob_put4(o, 32, 116, 111, 112) in
    let o = ob_put_int(ob_put2(o, 111, 61), sget(st, 26)) in
    let o = ob_put(o, 10) in
    ob_flush(o)
  ) :
  let ec = sget(st, 41) in
  let o = ob_put4(o, 71, 83, 95, 67) in
  let o = ob_put4(o, 73, 95, 67, 65) in
  let o = ob_put4(o, 84, 65, 76, 79) in
  let o = ob_put4(o, 71, 95, 70, 65) in
  let o = ob_put4(o, 73, 76, 32, 114) in
  let o = ob_put_int(ob_put2(o, 99, 61), rc) in
  let o = ob_put4(o, 32, 99, 111, 100) in
  let o = ob_put2(o, 101, 61) in
  let o = ec == 1 ? ob_put4(o, 83, 67, 72, 77) :
          ec == 2 ? ob_put4(o, 68, 85, 80, 73) :
          ec == 3 ? ob_put4(o, 85, 78, 75, 68) :
          ec == 4 ? ob_put4(o, 67, 89, 67, 76) :
          ob_put4(o, 73, 79, 69, 82) in
  let o = ob_put(o, 10) in
  ob_flush(o);

// Built-in byte writer for self-test fixtures
fn pb(base:int, off:int, b:int) -> int =
  let u = wr_b(base, off, b) in off + 1 + (u & 0);

// Write '{"schema_version":"gs-ci-catalog/v1","checks":['
fn put_hdr(b:int) -> int =
  let o = pb(b, 0, 123) in
  let o = pb(b, o, 34) in
  let o = pb(b, o, 115) in let o = pb(b, o, 99) in let o = pb(b, o, 104) in let o = pb(b, o, 101) in
  let o = pb(b, o, 109) in let o = pb(b, o, 97) in let o = pb(b, o, 95) in let o = pb(b, o, 118) in
  let o = pb(b, o, 101) in let o = pb(b, o, 114) in let o = pb(b, o, 115) in let o = pb(b, o, 105) in
  let o = pb(b, o, 111) in let o = pb(b, o, 110) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  let o = pb(b, o, 34) in
  let o = pb(b, o, 103) in let o = pb(b, o, 115) in let o = pb(b, o, 45) in let o = pb(b, o, 99) in
  let o = pb(b, o, 105) in let o = pb(b, o, 45) in let o = pb(b, o, 99) in let o = pb(b, o, 97) in
  let o = pb(b, o, 116) in let o = pb(b, o, 97) in let o = pb(b, o, 108) in let o = pb(b, o, 111) in
  let o = pb(b, o, 103) in let o = pb(b, o, 47) in let o = pb(b, o, 118) in let o = pb(b, o, 49) in
  let o = pb(b, o, 34) in let o = pb(b, o, 44) in let o = pb(b, o, 34) in
  let o = pb(b, o, 99) in let o = pb(b, o, 104) in let o = pb(b, o, 101) in let o = pb(b, o, 99) in
  let o = pb(b, o, 107) in let o = pb(b, o, 115) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  pb(b, o, 91);

// Write '{"id":"<id>","depends_on":["<dep>"],"mandatory":true}' (if dep==0: [])
fn put_chk(b:int, off:int, id_ch:int, dep_ch:int) -> int =
  let o = pb(b, off, 123) in
  let o = pb(b, o, 34) in let o = pb(b, o, 105) in let o = pb(b, o, 100) in
  let o = pb(b, o, 34) in let o = pb(b, o, 58) in let o = pb(b, o, 34) in
  let o = pb(b, o, id_ch) in let o = pb(b, o, 34) in let o = pb(b, o, 44) in
  let o = pb(b, o, 34) in let o = pb(b, o, 100) in let o = pb(b, o, 101) in
  let o = pb(b, o, 112) in let o = pb(b, o, 101) in let o = pb(b, o, 110) in
  let o = pb(b, o, 100) in let o = pb(b, o, 115) in let o = pb(b, o, 95) in
  let o = pb(b, o, 111) in let o = pb(b, o, 110) in let o = pb(b, o, 34) in
  let o = pb(b, o, 58) in let o = pb(b, o, 91) in
  let o = dep_ch == 0 ? o : pb(b, pb(b, pb(b, o, 34), dep_ch), 34) in
  let o = pb(b, o, 93) in let o = pb(b, o, 44) in
  let o = pb(b, o, 34) in let o = pb(b, o, 109) in let o = pb(b, o, 97) in
  let o = pb(b, o, 110) in let o = pb(b, o, 100) in let o = pb(b, o, 97) in
  let o = pb(b, o, 116) in let o = pb(b, o, 111) in let o = pb(b, o, 114) in
  let o = pb(b, o, 121) in let o = pb(b, o, 34) in let o = pb(b, o, 58) in
  let o = pb(b, o, 116) in let o = pb(b, o, 114) in let o = pb(b, o, 117) in
  let o = pb(b, o, 101) in pb(b, o, 125);

effect(write)
fn run_selftest(st:int) -> int =
  let b = st + 65536 in
  // T1: valid chain a -> b (expect rc=0)
  let o1 = put_hdr(b) in
  let o1 = put_chk(b, o1, 97, 0) in
  let o1 = pb(b, o1, 44) in
  let o1 = put_chk(b, o1, 98, 97) in
  let o1 = pb(b, pb(b, o1, 93), 125) in
  let r1 = validate_buf(st, o1) in
  let p1 = (r1 == 0 && sget(st, 8) == 2 && sget(st, 10) == 1 && sget(st, 26) == 2) ? 1 : 0 in

  // T2: cycle a -> b -> a (expect rc=13, ec=4)
  let o2 = put_hdr(b) in
  let o2 = put_chk(b, o2, 97, 98) in
  let o2 = pb(b, o2, 44) in
  let o2 = put_chk(b, o2, 98, 97) in
  let o2 = pb(b, pb(b, o2, 93), 125) in
  let r2 = validate_buf(st, o2) in
  let p2 = (r2 == 13 && sget(st, 41) == 4) ? 1 : 0 in

  // T3: unknown depends_on a -> z (expect rc=13, ec=3)
  let o3 = put_hdr(b) in
  let o3 = put_chk(b, o3, 97, 122) in
  let o3 = pb(b, pb(b, o3, 93), 125) in
  let r3 = validate_buf(st, o3) in
  let p3 = (r3 == 13 && sget(st, 41) == 3) ? 1 : 0 in

  // T4: duplicate id a, a (expect rc=11, ec=2)
  let o4 = put_hdr(b) in
  let o4 = put_chk(b, o4, 97, 0) in
  let o4 = pb(b, o4, 44) in
  let o4 = put_chk(b, o4, 97, 0) in
  let o4 = pb(b, pb(b, o4, 93), 125) in
  let r4 = validate_buf(st, o4) in
  let p4 = (r4 == 11 && sget(st, 41) == 2) ? 1 : 0 in

  let passed = p1 + p2 + p3 + p4 in
  let o = sset(st, 0, 0) in
  let o = ob_put4(o, 71, 83, 95, 67) in
  let o = ob_put4(o, 73, 95, 67, 65) in
  let o = ob_put4(o, 84, 95, 83, 84) in
  let o = ob_put(o, 32) in
  let o = ob_put_int(o, passed) in
  let o = ob_put(o, 47) in
  let o = ob_put(o, 52) in
  let o = ob_put(o, 32) in
  let o = passed == 4 ? ob_put2(o, 79, 75) : ob_put4(o, 70, 65, 73, 76) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (passed == 4 ? 0 : 1) + (fl & 0);

fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_check(p:int) -> int =
  (ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101)
  || (ub(p, 0) == 118 && ub(p, 1) == 97 && ub(p, 2) == 108) ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  is_check(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let path = cli_argv_ptr(2) in
    let n = read_file(st, path) in
    n <= 0 ? (
      let s0 = sset(st, 41, 5) in
      let fl = emit_result(s0, 203) in
      sys_exit(203 + (fl & 0))
    ) :
    let rc = validate_buf(st, n) in
    let fl = emit_result(st, rc) in
    sys_exit(rc + (fl & 0))
  ) : sys_exit(201);
