
// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(openat, read, close, mmap)
effect(mmap) fn load_file(path:int, meta:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, meta) in
  let sz = fst == 0 ? k_get_u64_le(meta, 48) : 0 in
  let want = sz < cap ? sz : cap in
  let got = (fst == 0 && want > 0) ? sys_read(fd, dst, want) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || cl != 0 || got < 0) ? (0 - 1) : got;

fn parse_uint_step(acc:int, i:int, p:int) -> int =
  let done = acc % 2 in
  done != 0 ? acc :
  let v = acc / 2 in
  let c = buf_byte(p, i) in
  (c >= 48 && c <= 57) ? ((v * 10 + (c - 48)) * 2) : (v * 2 + 1);

fn parse_uint(p:int, max_len:int) -> int =
  max_len <= 0 ? 0 : (iterate(parse_uint_step, max_len, 0, p) / 2);

fn match_laws(b:int, p:int) -> int =
  (buf_byte(b, p) == 108 && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 119 &&
   buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 61) ? 1 : 0;

fn match_wit(b:int, p:int) -> int =
  (buf_byte(b, p) == 119 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 116 &&
   buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 115 &&
   buf_byte(b, p + 6) == 115 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 115 &&
   buf_byte(b, p + 9) == 61) ? 1 : 0;

fn match_fns(b:int, p:int) -> int =
  (buf_byte(b, p) == 102 && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 110 &&
   buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 116 && buf_byte(b, p + 5) == 105 &&
   buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 115 &&
   buf_byte(b, p + 9) == 61) ? 1 : 0;

fn match_acov(b:int, p:int) -> int =
  (buf_byte(b, p) == 97 && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 116 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 95 && buf_byte(b, p + 5) == 99 &&
   buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 118 && buf_byte(b, p + 8) == 101 &&
   buf_byte(b, p + 9) == 114 && buf_byte(b, p + 10) == 101 && buf_byte(b, p + 11) == 100 &&
   buf_byte(b, p + 12) == 61) ? 1 : 0;

fn is_sep(b:int, p:int) -> int =
  p == 0 ? 1 :
  let c = buf_byte(b, p - 1) in
  (c == 32 || c == 9 || c == 10) ? 1 : 0;

effect(mmap) fn scan_audit_step(acc:int, i:int, m:int) -> int =
  let b = k_get_u64_le(m, 72) in
  let n = k_get_u64_le(m, 80) in
  is_sep(b, i) == 0 ? acc :
  (i + 5 < n && match_laws(b, i) == 1) ? (let u = k_put_u64_le(m, 40, parse_uint(b + i + 5, 16)) in acc + u * 0) :
  (i + 10 < n && match_wit(b, i) == 1) ? (let u = k_put_u64_le(m, 48, parse_uint(b + i + 10, 16)) in acc + u * 0) :
  (i + 10 < n && match_fns(b, i) == 1) ? (let u = k_put_u64_le(m, 56, parse_uint(b + i + 10, 16)) in acc + u * 0) :
  (i + 13 < n && match_acov(b, i) == 1) ? (let u = k_put_u64_le(m, 64, parse_uint(b + i + 13, 16)) in acc + u * 0) :
  acc;

effect(mmap) fn parse_metrics(m:int, b:int, n:int, out_off:int) -> int =
  let u0 = k_put_u64_le(m, 40, 0) in
  let u1 = k_put_u64_le(m, 48, 0) in
  let u2 = k_put_u64_le(m, 56, 0) in
  let u3 = k_put_u64_le(m, 64, 0) in
  let u4 = k_put_u64_le(m, 72, b) in
  let u5 = k_put_u64_le(m, 80, n) in
  let sc = n > 0 ? iterate(scan_audit_step, n + (u0 + u1 + u2 + u3 + u4 + u5) * 0, 0, m) : 0 in
  let laws = k_get_u64_le(m, 40) in
  let wit = k_get_u64_le(m, 48) in
  let fns = k_get_u64_le(m, 56) in
  let acov = k_get_u64_le(m, 64) in
  let pct = fns > 0 ? (acov * 100 / fns) : 0 in
  let w0 = k_put_u64_le(m, out_off, laws) in
  let w1 = k_put_u64_le(m, out_off + 8, wit) in
  let w2 = k_put_u64_le(m, out_off + 16, pct) in
  let w3 = k_put_u64_le(m, out_off + 24, fns) in
  sc + (w0 + w1 + w2 + w3) * 0;

effect(write)
fn emit_pair(a:int, b:int) -> int =
  let w0 = sys_write_i64(1, a) in
  let w1 = sys_write(1, " ", 1) in
  let w2 = sys_write_i64(1, b) in
  w0 + w1 + w2;

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? sys_exit(2) :
  let m = sys_mmap_rw(4096) in
  let cap = 262144 in
  let b1 = sys_mmap_rw(cap) in
  let b2 = sys_mmap_rw(cap) in
  (m <= 0 || b1 <= 0 || b2 <= 0) ? sys_exit(2) :
  let n1 = load_file(cli_argv_ptr(1), m, b1, cap) in
  let n2 = load_file(cli_argv_ptr(2), m, b2, cap) in
  (n1 < 0 || n2 < 0) ? sys_exit(2) :
  let p1 = parse_metrics(m, b1, n1, 128) in
  let p2 = parse_metrics(m, b2, n2, 160) in
  let o_laws = k_get_u64_le(m, 128) in
  let o_wit  = k_get_u64_le(m, 136) in
  let o_pct  = k_get_u64_le(m, 144) in
  let o_fns  = k_get_u64_le(m, 152) in
  let n_laws = k_get_u64_le(m, 160) in
  let n_wit  = k_get_u64_le(m, 168) in
  let n_pct  = k_get_u64_le(m, 176) in
  let n_fns  = k_get_u64_le(m, 184) in
  let e0 = emit_pair(o_laws, n_laws) in
  let s1 = sys_write(1, " ", 1) in
  let e1 = emit_pair(o_wit, n_wit) in
  let s2 = sys_write(1, " ", 1) in
  let e2 = emit_pair(o_pct, n_pct) in
  let s3 = sys_write(1, " ", 1) in
  let e3 = emit_pair(o_fns, n_fns) in
  let nl = sys_write(1, "\n", 1) in
  sys_exit((p1 + p2 + e0 + s1 + e1 + s2 + e2 + s3 + e3 + nl) > 0 ? 0 : 1);
