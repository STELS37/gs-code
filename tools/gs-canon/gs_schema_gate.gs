// tools/gs-canon/gs_schema_gate.gs
// Pure-GS Zero-Libc Schema & SHA256SUMS Gate (DET=1, zero_libc=1)
// Replaces key structural checks of retired scripts/test-std-schema.py:
//   - std/manifest.tsv: 7-col TSV, non-empty module_id/source_path, unique module_id (rc=2), unique source_path (rc=3), bad cols (rc=6)
//   - std/SHA256SUMS:   64 lowercase hex + "  " + non-empty filename (rc=4), unique filename (rc=5)
// Usage:
//   gs_schema_gate.elf <manifest.tsv> <SHA256SUMS>
// Exit codes: 0=OK, 1=IO/usage, 2=dup_id, 3=dup_path, 4=bad_sum, 5=dup_sum, 6=bad_cols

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

// Output buffer at st + 1024 (up to 4096 B), rev digits at st + 512
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 4000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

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

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// Read file into st + sget(st, 22) (max 262144 B)
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 262144 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 262144 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + sget(st, 22) + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int, dst_off:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(sset(st, 2, fd), 3, 0), 22, dst_off) in
  let n = iterate(read_fd_step, 8, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Byte slice equality inside buffer at st + sget(st, 22)
// slots: 12=offA, 13=offB, 14=len
fn slice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = st + sget(st, 22) in
  ub(base, sget(st, 12) + i) == ub(base, sget(st, 13) + i) ? 1 : 0;

fn slice_eq(st:int, off_a:int, len_a:int, off_b:int, len_b:int) -> int =
  len_a != len_b ? 0 :
  len_a == 0 ? 1 :
  let s0 = sset(sset(sset(st, 12, off_a), 13, off_b), 14, len_a) in
  iterate(slice_eq_step, len_a, 1, s0);

// Duplicate check in table at st + tbl_off (slot 24=tbl_off, 10=cur_off, 11=cur_len)
fn dup_check_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let tbl = st + sget(st, 24) in
  let prev_off = rd32(tbl, i * 8) & 4294967295 in
  let prev_len = rd32(tbl, i * 8 + 4) & 4294967295 in
  slice_eq(st, prev_off, prev_len, sget(st, 10), sget(st, 11));

fn tbl_find_dup(st:int, tbl_off:int, cnt:int, cur_off:int, cur_len:int) -> int =
  cnt <= 0 ? 0 :
  let s0 = sset(sset(sset(st, 24, tbl_off), 10, cur_off), 11, cur_len) in
  iterate(dup_check_step, cnt, 0, s0);

fn tbl_store(st:int, tbl_off:int, idx:int, off:int, len:int) -> int =
  let u1 = wr32(st + tbl_off, idx * 8, off) in
  let u2 = wr32(st + tbl_off, idx * 8 + 4, len) in
  st + (u1 & 0) + (u2 & 0);

// Count tabs & find col0/col1 bounds for line [ls, le)
// slots: 8=ls, 15=tabs, 16=col0_len, 17=col1_start, 18=col1_len
fn manifest_scan_step(acc:int, i:int, st:int) -> int =
  let ls = sget(st, 8) in
  let ch = ub(st + sget(st, 22), ls + i) in
  ch != 9 ? acc :
  let t = sget(st, 15) in
  let s0 = t == 0 ? sset(sset(st, 16, i), 17, ls + i + 1) :
           (t == 1 ? sset(st, 18, ls + i - sget(st, 17)) : st) in
  let s1 = sset(s0, 15, t + 1) in
  acc + (s1 & 0);

fn check_manifest_line(st:int, ls:int, le:int) -> int =
  sget(st, 7) != 0 ? 0 :
  let len = le - ls in
  len <= 0 ? 0 :
  ub(st + sget(st, 22), ls) == 35 ? 0 :
  let s0 = sset(sset(sset(sset(sset(st, 8, ls), 15, 0), 16, 0), 17, 0), 18, 0) in
  let r0 = iterate(manifest_scan_step, len, 0, s0) in
  let s1 = s0 + (r0 & 0) in
  let tabs = sget(s1, 15) in
  let c0_len = sget(s1, 16) in
  let c1_start = sget(s1, 17) in
  let c1_len = sget(s1, 18) in
  tabs != 6 || c0_len <= 0 || c1_len <= 0 ? sset(s1, 7, 6) :
  let cnt = sget(s1, 5) in
  cnt >= 1024 ? sset(s1, 7, 6) :
  tbl_find_dup(s1, 65536, cnt, ls, c0_len) != 0 ? sset(s1, 7, 2) :
  tbl_find_dup(s1, 73728, cnt, c1_start, c1_len) != 0 ? sset(s1, 7, 3) :
  let u1 = tbl_store(s1, 65536, cnt, ls, c0_len) in
  let u2 = tbl_store(u1, 73728, cnt, c1_start, c1_len) in
  sset(u2, 5, cnt + 1);

fn manifest_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let n = sget(st, 4) in
  let base = st + sget(st, 22) in
  let is_end = (i == n) || (ub(base, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let le = (i > acc && ub(base, i - 1) == 13) ? (i - 1) : i in
  let u = check_manifest_line(st, acc, le) in
  (i + 1) + (u & 0);

// Validate SHA256SUMS line [ls, le)
fn is_lhex(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

fn hex64_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  is_lhex(ub(st + sget(st, 22), sget(st, 8) + i));

fn check_sums_line(st:int, ls:int, le:int) -> int =
  sget(st, 7) != 0 ? 0 :
  let len = le - ls in
  len <= 0 ? 0 :
  let base = st + sget(st, 22) in
  ub(base, ls) == 35 ? 0 :
  len < 67 ? sset(st, 7, 4) :
  ub(base, ls + 64) != 32 || ub(base, ls + 65) != 32 ? sset(st, 7, 4) :
  let s0 = sset(st, 8, ls) in
  let hok = iterate(hex64_step, 64, 1, s0) in
  hok == 0 ? sset(s0, 7, 4) :
  let fn_start = ls + 66 in
  let fn_len = le - fn_start in
  fn_len <= 0 ? sset(s0, 7, 4) :
  let cnt = sget(s0, 6) in
  cnt >= 1024 ? sset(s0, 7, 4) :
  tbl_find_dup(s0, 81920, cnt, fn_start, fn_len) != 0 ? sset(s0, 7, 5) :
  let u = tbl_store(s0, 81920, cnt, fn_start, fn_len) in
  sset(u, 6, cnt + 1);

fn sums_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let n = sget(st, 4) in
  let base = st + sget(st, 22) in
  let is_end = (i == n) || (ub(base, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let le = (i > acc && ub(base, i - 1) == 13) ? (i - 1) : i in
  let u = check_sums_line(st, acc, le) in
  (i + 1) + (u & 0);

effect(write)
fn emit_ok(st:int) -> int =
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 83) in // GS_S
  let o = ob_put4(o, 67, 72, 69, 77) in              // CHEM
  let o = ob_put4(o, 65, 95, 71, 65) in              // A_GA
  let o = ob_put4(o, 84, 69, 95, 79) in              // TE_O
  let o = ob_put(o, 75) in                           // K
  let o = ob_put_int(ob_put4(o, 32, 109, 61, 32), sget(st, 5)) in
  let o = ob_put_int(ob_put4(o, 32, 115, 61, 32), sget(st, 6)) in
  let o = ob_put(o, 10) in
  ob_flush(o);

effect(write)
fn emit_fail(st:int, code:int) -> int =
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 83) in // GS_S
  let o = ob_put4(o, 67, 72, 69, 77) in              // CHEM
  let o = ob_put4(o, 65, 95, 70, 65) in              // A_FA
  let o = ob_put4(o, 73, 76, 32, 114) in             // IL r
  let o = ob_put_int(ob_put(ob_put(o, 99), 61), code) in
  let o = ob_put(o, 10) in
  ob_flush(o);

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? sys_exit(1) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(1) :
  let s0 = sset(sset(sset(st, 5, 0), 6, 0), 7, 0) in
  let mlen = read_file(s0, cli_argv_ptr(1), 131072) in
  mlen < 0 ? (let f = emit_fail(s0, 1) in sys_exit(1 + (f & 0))) :
  let s1 = sset(sset(s0, 4, mlen), 22, 131072) in
  let r1 = iterate(manifest_line_step, mlen + 1, 0, s1) in
  let err1 = sget(s1 + (r1 & 0), 7) in
  err1 != 0 ? (let f = emit_fail(s1, err1) in sys_exit(err1 + (f & 0))) :
  let slen = read_file(s1, cli_argv_ptr(2), 393216) in
  slen < 0 ? (let f = emit_fail(s1, 1) in sys_exit(1 + (f & 0))) :
  let s2 = sset(sset(s1, 4, slen), 22, 393216) in
  let r2 = iterate(sums_line_step, slen + 1, 0, s2) in
  let err2 = sget(s2 + (r2 & 0), 7) in
  err2 != 0 ? (let f = emit_fail(s2, err2) in sys_exit(err2 + (f & 0))) :
  let fl = emit_ok(s2) in
  sys_exit(0 + (fl & 0));
