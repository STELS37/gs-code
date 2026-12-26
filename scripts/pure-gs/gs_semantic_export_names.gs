
// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_get_u64_le, k_put_u32_le, k_put_u64_le)

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

fn is_id0(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_id(c:int) -> int =
  (is_id0(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

effect(openat, read, close, mmap)
fn load_file(path:int, meta:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, meta) in
  let sz = fst == 0 ? k_get_u64_le(meta, 48) : 0 in
  let want = sz < cap ? sz : cap in
  let got = (fst == 0 && want > 0) ? sys_read(fd, dst, want) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || cl != 0 || got < 0) ? (0 - 1) : got;

fn match_enum(b:int, p:int, e:int) -> int =
  (p + 5 <= e && buf_byte(b, p) == 101 && buf_byte(b, p + 1) == 110 &&
   buf_byte(b, p + 2) == 117 && buf_byte(b, p + 3) == 109 && is_ws(buf_byte(b, p + 4)) == 1) ? 1 : 0;

fn match_topo(b:int, p:int, e:int) -> int =
  (p + 9 <= e && buf_byte(b, p) == 116 && buf_byte(b, p + 1) == 111 &&
   buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 108 &&
   buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 103 && buf_byte(b, p + 7) == 121 &&
   is_ws(buf_byte(b, p + 8)) == 1) ? 1 : 0;

fn match_node(b:int, p:int, e:int) -> int =
  (p + 5 <= e && buf_byte(b, p) == 110 && buf_byte(b, p + 1) == 111 &&
   buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 101 && is_ws(buf_byte(b, p + 4)) == 1) ? 1 : 0;

fn match_mach(b:int, p:int, e:int) -> int =
  (p + 8 <= e && buf_byte(b, p) == 109 && buf_byte(b, p + 1) == 97 &&
   buf_byte(b, p + 2) == 99 && buf_byte(b, p + 3) == 104 && buf_byte(b, p + 4) == 105 &&
   buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 101 && is_ws(buf_byte(b, p + 7)) == 1) ? 1 : 0;

fn match_law(b:int, p:int, e:int) -> int =
  (p + 4 <= e && buf_byte(b, p) == 108 && buf_byte(b, p + 1) == 97 &&
   buf_byte(b, p + 2) == 119 && is_ws(buf_byte(b, p + 3)) == 1) ? 1 : 0;

fn skip_ws_step(acc:int, i:int, b:int) -> int =
  let done = acc % 2 in
  done != 0 ? acc :
  let p = acc / 2 in
  is_ws(buf_byte(b, p)) == 1 ? ((p + 1) * 2) : (p * 2 + 1);

fn skip_ws(b:int, p:int, e:int) -> int =
  p >= e ? p : (iterate(skip_ws_step, e - p, p * 2, b) / 2);

fn scan_id_step(acc:int, i:int, b:int) -> int =
  let done = acc % 2 in
  done != 0 ? acc :
  let p = acc / 2 in
  is_id(buf_byte(b, p)) == 1 ? ((p + 1) * 2) : (p * 2 + 1);

fn scan_id(b:int, p:int, e:int) -> int =
  (p >= e || is_id0(buf_byte(b, p)) == 0) ? p : (iterate(scan_id_step, e - p, p * 2, b) / 2);

effect(mmap) fn push_entry(m:int, kind:int, off:int, len:int) -> int =
  let cnt = k_get_u64_le(m, 64) in
  (cnt >= 2048 || len <= 0) ? 0 :
  let pool = k_get_u64_le(m, 56) in
  let ep = pool + cnt * 12 in
  let w0 = k_put_u32_le(ep, 0, off) in
  let w1 = k_put_u32_le(ep, 4, len) in
  let w2 = k_put_u32_le(ep, 8, kind) in
  let w3 = k_put_u64_le(m, 64, cnt + 1) in
  (w0 + w1 + w2 + w3) * 0;

effect(mmap) fn parse_line(m:int, s:int, e:int) -> int =
  let b = k_get_u64_le(m, 40) in
  let p = skip_ws(b, s, e) in
  p >= e ? 0 :
  let k = match_enum(b, p, e) == 1 ? 1 :
          match_topo(b, p, e) == 1 ? 2 :
          match_node(b, p, e) == 1 ? 3 :
          match_mach(b, p, e) == 1 ? 4 :
          match_law(b, p, e) == 1 ? 5 : 0 in
  k == 0 ? 0 :
  let kw_len = k == 1 ? 4 : k == 2 ? 8 : k == 3 ? 4 : k == 4 ? 7 : 3 in
  let ns = skip_ws(b, p + kw_len, e) in
  let ne = scan_id(b, ns, e) in
  ne <= ns ? 0 : push_entry(m, k, ns, ne - ns);

effect(mmap) fn scan_lines_step(acc:int, i:int, m:int) -> int =
  let b = k_get_u64_le(m, 40) in
  let c = buf_byte(b, i) in
  c == 10 ? (let p = parse_line(m, acc, i) in (i + 1) + p * 0) : acc;

effect(mmap) fn cmp_bytes_step(acc:int, i:int, m:int) -> int =
  acc != 0 ? acc :
  let b = k_get_u64_le(m, 40) in
  let o1 = k_get_u64_le(m, 72) in
  let o2 = k_get_u64_le(m, 80) in
  let c1 = buf_byte(b, o1 + i) in
  let c2 = buf_byte(b, o2 + i) in
  c1 < c2 ? (0 - 1) : (c1 > c2 ? 1 : 0);

effect(mmap) fn entry_cmp(m:int, i:int, j:int) -> int =
  let pool = k_get_u64_le(m, 56) in
  let e1 = pool + i * 12 in
  let e2 = pool + j * 12 in
  let k1 = k_get_u32_le(e1, 8) in
  let k2 = k_get_u32_le(e2, 8) in
  k1 < k2 ? (0 - 1) : k1 > k2 ? 1 :
  let o1 = k_get_u32_le(e1, 0) in
  let l1 = k_get_u32_le(e1, 4) in
  let o2 = k_get_u32_le(e2, 0) in
  let l2 = k_get_u32_le(e2, 4) in
  let ml = l1 < l2 ? l1 : l2 in
  let u0 = k_put_u64_le(m, 72, o1) in
  let u1 = k_put_u64_le(m, 80, o2) in
  let r = ml > 0 ? iterate(cmp_bytes_step, ml + (u0 + u1) * 0, 0, m) : 0 in
  r != 0 ? r : (l1 < l2 ? (0 - 1) : (l1 > l2 ? 1 : 0));

effect(mmap) fn entry_eq(m:int, i:int, j:int) -> int =
  let pool = k_get_u64_le(m, 56) in
  let e1 = pool + i * 12 in
  let e2 = pool + j * 12 in
  (k_get_u32_le(e1, 8) == k_get_u32_le(e2, 8) && k_get_u32_le(e1, 4) == k_get_u32_le(e2, 4) && entry_cmp(m, i, j) == 0) ? 1 : 0;

effect(mmap) fn swap_entries(m:int, i:int, j:int) -> int =
  let pool = k_get_u64_le(m, 56) in
  let e1 = pool + i * 12 in
  let e2 = pool + j * 12 in
  let t0 = k_get_u32_le(e1, 0) in
  let t1 = k_get_u32_le(e1, 4) in
  let t2 = k_get_u32_le(e1, 8) in
  let w0 = k_put_u32_le(e1, 0, k_get_u32_le(e2, 0)) in
  let w1 = k_put_u32_le(e1, 4, k_get_u32_le(e2, 4)) in
  let w2 = k_put_u32_le(e1, 8, k_get_u32_le(e2, 8)) in
  let w3 = k_put_u32_le(e2, 0, t0) in
  let w4 = k_put_u32_le(e2, 4, t1) in
  let w5 = k_put_u32_le(e2, 8, t2) in
  (w0 + w1 + w2 + w3 + w4 + w5) * 0;

effect(mmap) fn sort_inner_step(acc:int, j:int, m:int) -> int =
  let i = k_get_u64_le(m, 88) in
  let pos = i - j in
  pos <= 0 ? acc :
  entry_cmp(m, pos - 1, pos) > 0 ? swap_entries(m, pos - 1, pos) : acc;

effect(mmap) fn sort_outer_step(acc:int, i:int, m:int) -> int =
  let u = k_put_u64_le(m, 88, i) in
  i == 0 ? (acc + u * 0) : iterate(sort_inner_step, i, acc + u * 0, m);

effect(write, mmap) fn emit_kind_step(acc:int, i:int, m:int) -> int =
  let tk = k_get_u64_le(m, 96) in
  let pool = k_get_u64_le(m, 56) in
  let ep = pool + i * 12 in
  k_get_u32_le(ep, 8) != tk ? acc :
  let dedup = k_get_u64_le(m, 104) in
  let prev = k_get_u64_le(m, 112) in
  (dedup == 1 && prev != 999999 && entry_eq(m, prev, i) == 1) ? acc :
  let b = k_get_u64_le(m, 40) in
  let off = k_get_u32_le(ep, 0) in
  let len = k_get_u32_le(ep, 4) in
  let wc = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let wq1 = sys_write(1, "\"", 1) in
  let wb = sys_write(1, b + off, len) in
  let wq2 = sys_write(1, "\"", 1) in
  let up = k_put_u64_le(m, 112, i) in
  acc + 1 + (wc + wq1 + wb + wq2 + up) * 0;

effect(write, mmap) fn emit_kind(m:int, cnt:int, tk:int, dedup:int) -> int =
  let u0 = k_put_u64_le(m, 96, tk) in
  let u1 = k_put_u64_le(m, 104, dedup) in
  let u2 = k_put_u64_le(m, 112, 999999) in
  let w0 = sys_write(1, "[", 1) in
  let c = cnt > 0 ? iterate(emit_kind_step, cnt, 0 + (u0 + u1 + u2) * 0, m) : 0 in
  let w1 = sys_write(1, "]", 1) in
  w0 + c + w1;

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let m = sys_mmap_rw(4096) in
  let cap = 2097152 in
  let b = sys_mmap_rw(cap) in
  let pool = sys_mmap_rw(32768) in
  (m <= 0 || b <= 0 || pool <= 0) ? sys_exit(2) :
  let n = load_file(cli_argv_ptr(1), m, b, cap) in
  n < 0 ? sys_exit(2) :
  let u0 = k_put_u64_le(m, 40, b) in
  let u1 = k_put_u64_le(m, 48, n) in
  let u2 = k_put_u64_le(m, 56, pool) in
  let u3 = k_put_u64_le(m, 64, 0) in
  let ls = n > 0 ? iterate(scan_lines_step, n + (u0 + u1 + u2 + u3) * 0, 0, m) : 0 in
  let tail = ls < n ? parse_line(m, ls, n) : 0 in
  let cnt = k_get_u64_le(m, 64) in
  let so = cnt > 1 ? iterate(sort_outer_step, cnt, 0 + tail * 0, m) : 0 in
  let w0 = sys_write(1, "\"names\":{\"enums\":", 17) in
  let e1 = emit_kind(m, cnt, 1, 0) in
  let w1 = sys_write(1, ",\"topologies\":", 14) in
  let e2 = emit_kind(m, cnt, 2, 0) in
  let w2 = sys_write(1, ",\"nodes\":", 9) in
  let e3 = emit_kind(m, cnt, 3, 1) in
  let w3 = sys_write(1, ",\"machines\":", 12) in
  let e4 = emit_kind(m, cnt, 4, 0) in
  let w4 = sys_write(1, ",\"laws\":", 8) in
  let e5 = emit_kind(m, cnt, 5, 0) in
  let w5 = sys_write(1, "}", 1) in
  sys_exit((so + w0 + e1 + w1 + e2 + w2 + e3 + w3 + e4 + w4 + e5 + w5) > 0 ? 0 : 1);
