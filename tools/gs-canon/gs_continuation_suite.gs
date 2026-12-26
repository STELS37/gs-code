// Pure-GS zero-libc contract test suite for tools/gs-canon/gs_continuation.elf
// Replaces scripts/test-gs-swarm-handoff-v2.py (zero Python, zero libc, env={})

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
fn sget(st:int, slot:int) -> int = rd64(st, slot * 8);
fn sset(st:int, slot:int, val:int) -> int =
  let u = wr64(st, slot * 8, val) in st + (u & 0);

// Output buffer helper (direct write)
effect(write)
fn write_cstr(ptr:int, len:int) -> int = sys_write(1, ptr, len);

// Generic buffer writer (dst ptr in slot 2, pos in slot 3)
fn bp_put(st:int, b:int) -> int =
  let p = sget(st, 3) in
  let u = wr_b(sget(st, 2), p, b) in
  sset(st + (u & 0), 3, p + 1);

fn bp_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  bp_put(bp_put(bp_put(bp_put(st, a), b), c), d);

fn bp_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  b == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);

fn bp_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  let r = iterate(bp_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? 0 :
  let d = acc % 10 in
  let c = sget(st, 1) in
  let u = wr_b(st, 512 + c, 48 + d) in
  let s1 = sset(st + (u & 0), 1, c + 1) in
  (acc / 10) + (s1 & 0);

fn bp_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let u = bp_put(st, ub(st, 512 + (cnt - 1 - i))) in
  acc + (u & 0);

fn bp_put_uint(st:int, v:int) -> int =
  v <= 0 ? bp_put(st, 48) :
  let s1 = sset(st, 1, 0) in
  let r0 = iterate(rev_digit_step, 20, v, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(bp_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

// String pool @ st + 70000 (cursor in slot 10, max 16384 B)
fn pool_begin(st:int) -> int =
  sset(sset(st, 2, st + 70000), 3, sget(st, 10));

fn pool_end(st:int) -> int =
  let start = sget(st, 10) in
  let s1 = bp_put(st, 0) in
  let s2 = sset(s1, 10, sget(s1, 3)) in
  st + 70000 + start + (s2 & 0);

fn cstr_len_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  ub(sget(st, 31), i) == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) : acc + 1;

fn cstr_len(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  iterate(cstr_len_step, 8192, 0, s0);

fn match_at_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 33), sget(st, 34) + i) == ub(sget(st, 31), i) ? 1 : 0;

fn contains_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let nlen = sget(st, 35) in
  i + nlen > sget(st, 36) ? 0 :
  let s0 = sset(st, 34, i) in
  iterate(match_at_step, nlen, 1, s0);

fn buf_contains(st:int, hay:int, hlen:int, needle:int) -> int =
  let nlen = cstr_len(st, needle) in
  nlen <= 0 ? 1 :
  nlen > hlen ? 0 :
  let s0 = sset(sset(sset(sset(st, 31, needle), 33, hay), 35, nlen), 36, hlen) in
  iterate(contains_step, hlen - nlen + 1, 0, s0);

effect(openat, write, close)
fn write_cstr_file(st:int, path:int, data:int) -> int =
  let len = cstr_len(st, data) in
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let wr = sys_write(fd, data, len) in
  let cl = sys_close(fd + (wr & 0)) in
  wr == len ? (0 + (cl & 0)) : (0 - 1);

effect(openat, read, close)
fn read_out_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 4096, 65535) in
  let cl = sys_close(fd + (n & 0)) in
  let r = n > 0 ? n : 0 in
  let u = wr_b(st + 4096, r, 0) in
  r + (cl & 0) + (u & 0);

effect(openat, close, dup2, fork, execve, wait4)
fn run_child(st:int, bin:int, out_path:int) -> int =
  let u_env = wr64(st, 1200, 0) in
  let u_ws = wr64(st, 1280, 0) in
  let pid = sys_fork() + (u_env & 0) + (u_ws & 0) in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let fd = sys_openat(0 - 100, out_path, 577, 420) in
    let d1 = fd >= 0 ? sys_dup2(fd, 1) : (0 - 1) in
    let c1 = fd >= 0 ? sys_close(fd + (d1 & 0)) : 0 in
    let ex = sys_execve(bin + (c1 & 0), st + 1024, st + 1200) in
    sys_exit(127 + (ex & 0))
  ) : (
    let wp = sys_wait4(pid, st + 1280, 0, 0) in
    let ws = rd64(st, 1280) in
    ((ws & 127) != 0 ? (128 + (ws & 127)) : ((ws >> 8) & 255)) + (wp & 0)
  );

fn set_arg(st:int, idx:int, ptr:int) -> int =
  let u = wr64(st, 1024 + idx * 8, ptr) in st + (u & 0);

effect(openat, read, close, write, dup2, fork, execve, wait4)
fn run_check(st:int, bin:int, out_p:int, cmd:int, path:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(openat, read, close, write, dup2, fork, execve, wait4)
fn run_cmd3(st:int, bin:int, out_p:int, cmd:int, path:int, a3:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, a3), 4, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(openat, read, close, write, dup2, fork, execve, wait4)
fn run_cmd5(st:int, bin:int, out_p:int, cmd:int, path:int, a3:int, a4:int, a5:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, a3), 4, a4), 5, a5), 6, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(openat, read, close, write, dup2, fork, execve, wait4)
fn run_cmd6(st:int, bin:int, out_p:int, cmd:int, path:int, a3:int, a4:int, a5:int, a6:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, a3), 4, a4), 5, a5), 6, a6), 7, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(write, unlink, exit_group)
fn fail_code(st:int, code:int, fx_p:int, lk_p:int, out_p:int) -> int =
  let u1 = sys_unlink(fx_p) in
  let u2 = sys_unlink(lk_p) in
  let u3 = sys_unlink(out_p) in
  let b0 = wr_b(st, 2048, 70) in
  let b1 = wr_b(b0, 2049, 65) in
  let b2 = wr_b(b1, 2050, 73) in
  let b3 = wr_b(b2, 2051, 76) in
  let b4 = wr_b(b3, 2052, 32) in
  let b5 = wr_b(b4, 2053, 48 + (code / 10)) in
  let b = wr_b(b5, 2054, 48 + (code % 10)) in
  let b = wr_b(st + 2048, 7, 10) in
  let w = sys_write(1, st + 2048, 8) in
  sys_exit(code + (u1 & 0) + (u2 & 0) + (u3 & 0) + (b & 0) + (w & 0));

fn fx_cyc1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 97) in
  let p = bp_put4(p, 34, 44, 34, 107) in
  let p = bp_put4(p, 105, 110, 100, 34) in
  let p = bp_put4(p, 58, 34, 112, 34) in
  let p = bp_put4(p, 44, 34, 115, 116) in
  let p = bp_put4(p, 97, 116, 117, 115) in
  let p = bp_put4(p, 34, 58, 34, 113) in
  let p = bp_put4(p, 117, 101, 117, 101) in
  let p = bp_put4(p, 100, 34, 44, 34) in
  let p = bp_put4(p, 110, 101, 120, 116) in
  let p = bp_put4(p, 95, 115, 116, 101) in
  let p = bp_put4(p, 112, 34, 58, 34) in
  let p = bp_put4(p, 120, 34, 44, 34) in
  let p = bp_put4(p, 118, 101, 114, 105) in
  let p = bp_put4(p, 102, 121, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 44, 34, 111, 119) in
  let p = bp_put4(p, 110, 101, 114, 95) in
  let p = bp_put4(p, 108, 111, 99, 107) in
  let p = bp_put4(p, 34, 58, 110, 117) in
  let p = bp_put4(p, 108, 108, 44, 34) in
  let p = bp_put4(p, 100, 101, 112, 101) in
  let p = bp_put4(p, 110, 100, 115, 95) in
  let p = bp_put4(p, 111, 110, 34, 58) in
  let p = bp_put4(p, 91, 34, 97, 34) in
  let p = bp_put4(p, 93, 44, 34, 97) in
  let p = bp_put4(p, 99, 99, 101, 112) in
  let p = bp_put4(p, 116, 97, 110, 99) in
  let p = bp_put4(p, 101, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn fx_cyc2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 97) in
  let p = bp_put4(p, 34, 44, 34, 107) in
  let p = bp_put4(p, 105, 110, 100, 34) in
  let p = bp_put4(p, 58, 34, 112, 34) in
  let p = bp_put4(p, 44, 34, 115, 116) in
  let p = bp_put4(p, 97, 116, 117, 115) in
  let p = bp_put4(p, 34, 58, 34, 113) in
  let p = bp_put4(p, 117, 101, 117, 101) in
  let p = bp_put4(p, 100, 34, 44, 34) in
  let p = bp_put4(p, 110, 101, 120, 116) in
  let p = bp_put4(p, 95, 115, 116, 101) in
  let p = bp_put4(p, 112, 34, 58, 34) in
  let p = bp_put4(p, 120, 34, 44, 34) in
  let p = bp_put4(p, 118, 101, 114, 105) in
  let p = bp_put4(p, 102, 121, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 44, 34, 111, 119) in
  let p = bp_put4(p, 110, 101, 114, 95) in
  let p = bp_put4(p, 108, 111, 99, 107) in
  let p = bp_put4(p, 34, 58, 110, 117) in
  let p = bp_put4(p, 108, 108, 44, 34) in
  let p = bp_put4(p, 100, 101, 112, 101) in
  let p = bp_put4(p, 110, 100, 115, 95) in
  let p = bp_put4(p, 111, 110, 34, 58) in
  let p = bp_put4(p, 91, 34, 98, 34) in
  let p = bp_put4(p, 93, 44, 34, 97) in
  let p = bp_put4(p, 99, 99, 101, 112) in
  let p = bp_put4(p, 116, 97, 110, 99) in
  let p = bp_put4(p, 101, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put4(p, 10, 123, 34, 105) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 98, 34, 44, 34) in
  let p = bp_put4(p, 107, 105, 110, 100) in
  let p = bp_put4(p, 34, 58, 34, 112) in
  let p = bp_put4(p, 34, 44, 34, 115) in
  let p = bp_put4(p, 116, 97, 116, 117) in
  let p = bp_put4(p, 115, 34, 58, 34) in
  let p = bp_put4(p, 113, 117, 101, 117) in
  let p = bp_put4(p, 101, 100, 34, 44) in
  let p = bp_put4(p, 34, 110, 101, 120) in
  let p = bp_put4(p, 116, 95, 115, 116) in
  let p = bp_put4(p, 101, 112, 34, 58) in
  let p = bp_put4(p, 34, 121, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 34, 97) in
  let p = bp_put4(p, 34, 93, 44, 34) in
  let p = bp_put4(p, 97, 99, 99, 101) in
  let p = bp_put4(p, 112, 116, 97, 110) in
  let p = bp_put4(p, 99, 101, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn fx_cyc3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 97) in
  let p = bp_put4(p, 34, 44, 34, 107) in
  let p = bp_put4(p, 105, 110, 100, 34) in
  let p = bp_put4(p, 58, 34, 112, 34) in
  let p = bp_put4(p, 44, 34, 115, 116) in
  let p = bp_put4(p, 97, 116, 117, 115) in
  let p = bp_put4(p, 34, 58, 34, 113) in
  let p = bp_put4(p, 117, 101, 117, 101) in
  let p = bp_put4(p, 100, 34, 44, 34) in
  let p = bp_put4(p, 110, 101, 120, 116) in
  let p = bp_put4(p, 95, 115, 116, 101) in
  let p = bp_put4(p, 112, 34, 58, 34) in
  let p = bp_put4(p, 120, 34, 44, 34) in
  let p = bp_put4(p, 118, 101, 114, 105) in
  let p = bp_put4(p, 102, 121, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 44, 34, 111, 119) in
  let p = bp_put4(p, 110, 101, 114, 95) in
  let p = bp_put4(p, 108, 111, 99, 107) in
  let p = bp_put4(p, 34, 58, 110, 117) in
  let p = bp_put4(p, 108, 108, 44, 34) in
  let p = bp_put4(p, 100, 101, 112, 101) in
  let p = bp_put4(p, 110, 100, 115, 95) in
  let p = bp_put4(p, 111, 110, 34, 58) in
  let p = bp_put4(p, 91, 34, 98, 34) in
  let p = bp_put4(p, 93, 44, 34, 97) in
  let p = bp_put4(p, 99, 99, 101, 112) in
  let p = bp_put4(p, 116, 97, 110, 99) in
  let p = bp_put4(p, 101, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put4(p, 10, 123, 34, 105) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 98, 34, 44, 34) in
  let p = bp_put4(p, 107, 105, 110, 100) in
  let p = bp_put4(p, 34, 58, 34, 112) in
  let p = bp_put4(p, 34, 44, 34, 115) in
  let p = bp_put4(p, 116, 97, 116, 117) in
  let p = bp_put4(p, 115, 34, 58, 34) in
  let p = bp_put4(p, 113, 117, 101, 117) in
  let p = bp_put4(p, 101, 100, 34, 44) in
  let p = bp_put4(p, 34, 110, 101, 120) in
  let p = bp_put4(p, 116, 95, 115, 116) in
  let p = bp_put4(p, 101, 112, 34, 58) in
  let p = bp_put4(p, 34, 121, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 34, 99) in
  let p = bp_put4(p, 34, 93, 44, 34) in
  let p = bp_put4(p, 97, 99, 99, 101) in
  let p = bp_put4(p, 112, 116, 97, 110) in
  let p = bp_put4(p, 99, 101, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 125, 10, 123, 34) in
  let p = bp_put4(p, 105, 100, 34, 58) in
  let p = bp_put4(p, 34, 99, 34, 44) in
  let p = bp_put4(p, 34, 107, 105, 110) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 112, 34, 44, 34) in
  let p = bp_put4(p, 115, 116, 97, 116) in
  let p = bp_put4(p, 117, 115, 34, 58) in
  let p = bp_put4(p, 34, 113, 117, 101) in
  let p = bp_put4(p, 117, 101, 100, 34) in
  let p = bp_put4(p, 44, 34, 110, 101) in
  let p = bp_put4(p, 120, 116, 95, 115) in
  let p = bp_put4(p, 116, 101, 112, 34) in
  let p = bp_put4(p, 58, 34, 122, 34) in
  let p = bp_put4(p, 44, 34, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 121) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 44, 34) in
  let p = bp_put4(p, 111, 119, 110, 101) in
  let p = bp_put4(p, 114, 95, 108, 111) in
  let p = bp_put4(p, 99, 107, 34, 58) in
  let p = bp_put4(p, 110, 117, 108, 108) in
  let p = bp_put4(p, 44, 34, 100, 101) in
  let p = bp_put4(p, 112, 101, 110, 100) in
  let p = bp_put4(p, 115, 95, 111, 110) in
  let p = bp_put4(p, 34, 58, 91, 34) in
  let p = bp_put4(p, 97, 34, 93, 44) in
  let p = bp_put4(p, 34, 97, 99, 99) in
  let p = bp_put4(p, 101, 112, 116, 97) in
  let p = bp_put4(p, 110, 99, 101, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn fx_diamond(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 97) in
  let p = bp_put4(p, 34, 44, 34, 107) in
  let p = bp_put4(p, 105, 110, 100, 34) in
  let p = bp_put4(p, 58, 34, 112, 34) in
  let p = bp_put4(p, 44, 34, 115, 116) in
  let p = bp_put4(p, 97, 116, 117, 115) in
  let p = bp_put4(p, 34, 58, 34, 113) in
  let p = bp_put4(p, 117, 101, 117, 101) in
  let p = bp_put4(p, 100, 34, 44, 34) in
  let p = bp_put4(p, 110, 101, 120, 116) in
  let p = bp_put4(p, 95, 115, 116, 101) in
  let p = bp_put4(p, 112, 34, 58, 34) in
  let p = bp_put4(p, 120, 34, 44, 34) in
  let p = bp_put4(p, 118, 101, 114, 105) in
  let p = bp_put4(p, 102, 121, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 44, 34, 111, 119) in
  let p = bp_put4(p, 110, 101, 114, 95) in
  let p = bp_put4(p, 108, 111, 99, 107) in
  let p = bp_put4(p, 34, 58, 110, 117) in
  let p = bp_put4(p, 108, 108, 44, 34) in
  let p = bp_put4(p, 100, 101, 112, 101) in
  let p = bp_put4(p, 110, 100, 115, 95) in
  let p = bp_put4(p, 111, 110, 34, 58) in
  let p = bp_put4(p, 91, 34, 98, 34) in
  let p = bp_put4(p, 44, 34, 99, 34) in
  let p = bp_put4(p, 93, 44, 34, 97) in
  let p = bp_put4(p, 99, 99, 101, 112) in
  let p = bp_put4(p, 116, 97, 110, 99) in
  let p = bp_put4(p, 101, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put4(p, 10, 123, 34, 105) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 98, 34, 44, 34) in
  let p = bp_put4(p, 107, 105, 110, 100) in
  let p = bp_put4(p, 34, 58, 34, 112) in
  let p = bp_put4(p, 34, 44, 34, 115) in
  let p = bp_put4(p, 116, 97, 116, 117) in
  let p = bp_put4(p, 115, 34, 58, 34) in
  let p = bp_put4(p, 113, 117, 101, 117) in
  let p = bp_put4(p, 101, 100, 34, 44) in
  let p = bp_put4(p, 34, 110, 101, 120) in
  let p = bp_put4(p, 116, 95, 115, 116) in
  let p = bp_put4(p, 101, 112, 34, 58) in
  let p = bp_put4(p, 34, 121, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 34, 100) in
  let p = bp_put4(p, 34, 93, 44, 34) in
  let p = bp_put4(p, 97, 99, 99, 101) in
  let p = bp_put4(p, 112, 116, 97, 110) in
  let p = bp_put4(p, 99, 101, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 125, 10, 123, 34) in
  let p = bp_put4(p, 105, 100, 34, 58) in
  let p = bp_put4(p, 34, 99, 34, 44) in
  let p = bp_put4(p, 34, 107, 105, 110) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 112, 34, 44, 34) in
  let p = bp_put4(p, 115, 116, 97, 116) in
  let p = bp_put4(p, 117, 115, 34, 58) in
  let p = bp_put4(p, 34, 113, 117, 101) in
  let p = bp_put4(p, 117, 101, 100, 34) in
  let p = bp_put4(p, 44, 34, 110, 101) in
  let p = bp_put4(p, 120, 116, 95, 115) in
  let p = bp_put4(p, 116, 101, 112, 34) in
  let p = bp_put4(p, 58, 34, 122, 34) in
  let p = bp_put4(p, 44, 34, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 121) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 44, 34) in
  let p = bp_put4(p, 111, 119, 110, 101) in
  let p = bp_put4(p, 114, 95, 108, 111) in
  let p = bp_put4(p, 99, 107, 34, 58) in
  let p = bp_put4(p, 110, 117, 108, 108) in
  let p = bp_put4(p, 44, 34, 100, 101) in
  let p = bp_put4(p, 112, 101, 110, 100) in
  let p = bp_put4(p, 115, 95, 111, 110) in
  let p = bp_put4(p, 34, 58, 91, 34) in
  let p = bp_put4(p, 100, 34, 93, 44) in
  let p = bp_put4(p, 34, 97, 99, 99) in
  let p = bp_put4(p, 101, 112, 116, 97) in
  let p = bp_put4(p, 110, 99, 101, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 125, 10, 123) in
  let p = bp_put4(p, 34, 105, 100, 34) in
  let p = bp_put4(p, 58, 34, 100, 34) in
  let p = bp_put4(p, 44, 34, 107, 105) in
  let p = bp_put4(p, 110, 100, 34, 58) in
  let p = bp_put4(p, 34, 112, 34, 44) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 117, 115, 34) in
  let p = bp_put4(p, 58, 34, 100, 111) in
  let p = bp_put4(p, 110, 101, 34, 44) in
  let p = bp_put4(p, 34, 110, 101, 120) in
  let p = bp_put4(p, 116, 95, 115, 116) in
  let p = bp_put4(p, 101, 112, 34, 58) in
  let p = bp_put4(p, 34, 119, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 93, 44) in
  let p = bp_put4(p, 34, 97, 99, 99) in
  let p = bp_put4(p, 101, 112, 116, 97) in
  let p = bp_put4(p, 110, 99, 101, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn fx_gc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 101) in
  let p = bp_put4(p, 49, 34, 44, 34) in
  let p = bp_put4(p, 107, 105, 110, 100) in
  let p = bp_put4(p, 34, 58, 34, 112) in
  let p = bp_put4(p, 34, 44, 34, 115) in
  let p = bp_put4(p, 116, 97, 116, 117) in
  let p = bp_put4(p, 115, 34, 58, 34) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 101, 34, 44) in
  let p = bp_put4(p, 34, 110, 101, 120) in
  let p = bp_put4(p, 116, 95, 115, 116) in
  let p = bp_put4(p, 101, 112, 34, 58) in
  let p = bp_put4(p, 34, 49, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 123) in
  let p = bp_put4(p, 34, 97, 103, 101) in
  let p = bp_put4(p, 110, 116, 34, 58) in
  let p = bp_put4(p, 34, 97, 49, 34) in
  let p = bp_put4(p, 44, 34, 101, 120) in
  let p = bp_put4(p, 112, 105, 114, 101) in
  let p = bp_put4(p, 115, 95, 97, 116) in
  let p = bp_put4(p, 34, 58, 53, 48) in
  let p = bp_put4(p, 48, 125, 44, 34) in
  let p = bp_put4(p, 100, 101, 112, 101) in
  let p = bp_put4(p, 110, 100, 115, 95) in
  let p = bp_put4(p, 111, 110, 34, 58) in
  let p = bp_put4(p, 91, 93, 44, 34) in
  let p = bp_put4(p, 97, 99, 99, 101) in
  let p = bp_put4(p, 112, 116, 97, 110) in
  let p = bp_put4(p, 99, 101, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 125, 10, 123, 34) in
  let p = bp_put4(p, 105, 100, 34, 58) in
  let p = bp_put4(p, 34, 101, 50, 34) in
  let p = bp_put4(p, 44, 34, 107, 105) in
  let p = bp_put4(p, 110, 100, 34, 58) in
  let p = bp_put4(p, 34, 112, 34, 44) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 117, 115, 34) in
  let p = bp_put4(p, 58, 34, 97, 99) in
  let p = bp_put4(p, 116, 105, 118, 101) in
  let p = bp_put4(p, 34, 44, 34, 110) in
  let p = bp_put4(p, 101, 120, 116, 95) in
  let p = bp_put4(p, 115, 116, 101, 112) in
  let p = bp_put4(p, 34, 58, 34, 50) in
  let p = bp_put4(p, 34, 44, 34, 118) in
  let p = bp_put4(p, 101, 114, 105, 102) in
  let p = bp_put4(p, 121, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 44) in
  let p = bp_put4(p, 34, 111, 119, 110) in
  let p = bp_put4(p, 101, 114, 95, 108) in
  let p = bp_put4(p, 111, 99, 107, 34) in
  let p = bp_put4(p, 58, 123, 34, 97) in
  let p = bp_put4(p, 103, 101, 110, 116) in
  let p = bp_put4(p, 34, 58, 34, 97) in
  let p = bp_put4(p, 50, 34, 44, 34) in
  let p = bp_put4(p, 101, 120, 112, 105) in
  let p = bp_put4(p, 114, 101, 115, 95) in
  let p = bp_put4(p, 97, 116, 34, 58) in
  let p = bp_put4(p, 49, 48, 48, 48) in
  let p = bp_put4(p, 125, 44, 34, 100) in
  let p = bp_put4(p, 101, 112, 101, 110) in
  let p = bp_put4(p, 100, 115, 95, 111) in
  let p = bp_put4(p, 110, 34, 58, 91) in
  let p = bp_put4(p, 93, 44, 34, 97) in
  let p = bp_put4(p, 99, 99, 101, 112) in
  let p = bp_put4(p, 116, 97, 110, 99) in
  let p = bp_put4(p, 101, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put4(p, 10, 123, 34, 105) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 97, 49, 34, 44) in
  let p = bp_put4(p, 34, 107, 105, 110) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 112, 34, 44, 34) in
  let p = bp_put4(p, 115, 116, 97, 116) in
  let p = bp_put4(p, 117, 115, 34, 58) in
  let p = bp_put4(p, 34, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 101, 34) in
  let p = bp_put4(p, 44, 34, 110, 101) in
  let p = bp_put4(p, 120, 116, 95, 115) in
  let p = bp_put4(p, 116, 101, 112, 34) in
  let p = bp_put4(p, 58, 34, 51, 34) in
  let p = bp_put4(p, 44, 34, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 121) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 44, 34) in
  let p = bp_put4(p, 111, 119, 110, 101) in
  let p = bp_put4(p, 114, 95, 108, 111) in
  let p = bp_put4(p, 99, 107, 34, 58) in
  let p = bp_put4(p, 123, 34, 97, 103) in
  let p = bp_put4(p, 101, 110, 116, 34) in
  let p = bp_put4(p, 58, 34, 97, 51) in
  let p = bp_put4(p, 34, 44, 34, 101) in
  let p = bp_put4(p, 120, 112, 105, 114) in
  let p = bp_put4(p, 101, 115, 95, 97) in
  let p = bp_put4(p, 116, 34, 58, 50) in
  let p = bp_put4(p, 48, 48, 48, 125) in
  let p = bp_put4(p, 44, 34, 100, 101) in
  let p = bp_put4(p, 112, 101, 110, 100) in
  let p = bp_put4(p, 115, 95, 111, 110) in
  let p = bp_put4(p, 34, 58, 91, 93) in
  let p = bp_put4(p, 44, 34, 97, 99) in
  let p = bp_put4(p, 99, 101, 112, 116) in
  let p = bp_put4(p, 97, 110, 99, 101) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 125, 10) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 110) in
  let p = bp_put4(p, 49, 34, 44, 34) in
  let p = bp_put4(p, 107, 105, 110, 100) in
  let p = bp_put4(p, 34, 58, 34, 112) in
  let p = bp_put4(p, 34, 44, 34, 115) in
  let p = bp_put4(p, 116, 97, 116, 117) in
  let p = bp_put4(p, 115, 34, 58, 34) in
  let p = bp_put4(p, 113, 117, 101, 117) in
  let p = bp_put4(p, 101, 100, 34, 44) in
  let p = bp_put4(p, 34, 110, 101, 120) in
  let p = bp_put4(p, 116, 95, 115, 116) in
  let p = bp_put4(p, 101, 112, 34, 58) in
  let p = bp_put4(p, 34, 52, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 93, 44) in
  let p = bp_put4(p, 34, 97, 99, 99) in
  let p = bp_put4(p, 101, 112, 116, 97) in
  let p = bp_put4(p, 110, 99, 101, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 125, 10, 123) in
  let p = bp_put4(p, 34, 105, 100, 34) in
  let p = bp_put4(p, 58, 34, 118, 49) in
  let p = bp_put4(p, 34, 44, 34, 107) in
  let p = bp_put4(p, 105, 110, 100, 34) in
  let p = bp_put4(p, 58, 34, 112, 34) in
  let p = bp_put4(p, 44, 34, 115, 116) in
  let p = bp_put4(p, 97, 116, 117, 115) in
  let p = bp_put4(p, 34, 58, 34, 113) in
  let p = bp_put4(p, 117, 101, 117, 101) in
  let p = bp_put4(p, 100, 34, 44, 34) in
  let p = bp_put4(p, 110, 101, 120, 116) in
  let p = bp_put4(p, 95, 115, 116, 101) in
  let p = bp_put4(p, 112, 34, 58, 34) in
  let p = bp_put4(p, 53, 34, 44, 34) in
  let p = bp_put4(p, 118, 101, 114, 105) in
  let p = bp_put4(p, 102, 121, 34, 58) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn fx_bad(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 49, 34, 44) in
  let p = bp_put4(p, 34, 107, 105, 110) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 112, 34, 44, 34) in
  let p = bp_put4(p, 115, 116, 97, 116) in
  let p = bp_put4(p, 117, 115, 34, 58) in
  let p = bp_put4(p, 34, 113, 117, 101) in
  let p = bp_put4(p, 117, 101, 100, 34) in
  let p = bp_put4(p, 44, 34, 110, 101) in
  let p = bp_put4(p, 120, 116, 95, 115) in
  let p = bp_put4(p, 116, 101, 112, 34) in
  let p = bp_put4(p, 58, 34, 49, 34) in
  let p = bp_put4(p, 44, 34, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 121) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 125, 10) in
  let p = bp_put4(p, 123, 99, 111, 114) in
  let p = bp_put4(p, 114, 117, 112, 116) in
  let p = bp_put4(p, 32, 106, 115, 111) in
  let p = bp_put4(p, 110, 32, 108, 105) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn fx_topo(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 34, 105, 100) in
  let p = bp_put4(p, 34, 58, 34, 116) in
  let p = bp_put4(p, 45, 97, 34, 44) in
  let p = bp_put4(p, 34, 107, 105, 110) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 112, 34, 44, 34) in
  let p = bp_put4(p, 115, 116, 97, 116) in
  let p = bp_put4(p, 117, 115, 34, 58) in
  let p = bp_put4(p, 34, 113, 117, 101) in
  let p = bp_put4(p, 117, 101, 100, 34) in
  let p = bp_put4(p, 44, 34, 110, 101) in
  let p = bp_put4(p, 120, 116, 95, 115) in
  let p = bp_put4(p, 116, 101, 112, 34) in
  let p = bp_put4(p, 58, 34, 100, 111) in
  let p = bp_put4(p, 32, 97, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 93, 44) in
  let p = bp_put4(p, 34, 97, 99, 99) in
  let p = bp_put4(p, 101, 112, 116, 97) in
  let p = bp_put4(p, 110, 99, 101, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 125, 10, 123) in
  let p = bp_put4(p, 34, 105, 100, 34) in
  let p = bp_put4(p, 58, 34, 116, 45) in
  let p = bp_put4(p, 100, 111, 110, 101) in
  let p = bp_put4(p, 34, 44, 34, 107) in
  let p = bp_put4(p, 105, 110, 100, 34) in
  let p = bp_put4(p, 58, 34, 112, 34) in
  let p = bp_put4(p, 44, 34, 115, 116) in
  let p = bp_put4(p, 97, 116, 117, 115) in
  let p = bp_put4(p, 34, 58, 34, 100) in
  let p = bp_put4(p, 111, 110, 101, 34) in
  let p = bp_put4(p, 44, 34, 110, 101) in
  let p = bp_put4(p, 120, 116, 95, 115) in
  let p = bp_put4(p, 116, 101, 112, 34) in
  let p = bp_put4(p, 58, 34, 100, 111) in
  let p = bp_put4(p, 110, 101, 34, 44) in
  let p = bp_put4(p, 34, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 44, 34, 111) in
  let p = bp_put4(p, 119, 110, 101, 114) in
  let p = bp_put4(p, 95, 108, 111, 99) in
  let p = bp_put4(p, 107, 34, 58, 110) in
  let p = bp_put4(p, 117, 108, 108, 44) in
  let p = bp_put4(p, 34, 100, 101, 112) in
  let p = bp_put4(p, 101, 110, 100, 115) in
  let p = bp_put4(p, 95, 111, 110, 34) in
  let p = bp_put4(p, 58, 91, 93, 44) in
  let p = bp_put4(p, 34, 97, 99, 99) in
  let p = bp_put4(p, 101, 112, 116, 97) in
  let p = bp_put4(p, 110, 99, 101, 34) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put4(p, 34, 125, 10, 123) in
  let p = bp_put4(p, 34, 105, 100, 34) in
  let p = bp_put4(p, 58, 34, 116, 45) in
  let p = bp_put4(p, 98, 108, 111, 99) in
  let p = bp_put4(p, 107, 101, 100, 34) in
  let p = bp_put4(p, 44, 34, 107, 105) in
  let p = bp_put4(p, 110, 100, 34, 58) in
  let p = bp_put4(p, 34, 112, 34, 44) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 117, 115, 34) in
  let p = bp_put4(p, 58, 34, 113, 117) in
  let p = bp_put4(p, 101, 117, 101, 100) in
  let p = bp_put4(p, 34, 44, 34, 110) in
  let p = bp_put4(p, 101, 120, 116, 95) in
  let p = bp_put4(p, 115, 116, 101, 112) in
  let p = bp_put4(p, 34, 58, 34, 100) in
  let p = bp_put4(p, 111, 32, 98, 34) in
  let p = bp_put4(p, 44, 34, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 121) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 44, 34) in
  let p = bp_put4(p, 111, 119, 110, 101) in
  let p = bp_put4(p, 114, 95, 108, 111) in
  let p = bp_put4(p, 99, 107, 34, 58) in
  let p = bp_put4(p, 110, 117, 108, 108) in
  let p = bp_put4(p, 44, 34, 100, 101) in
  let p = bp_put4(p, 112, 101, 110, 100) in
  let p = bp_put4(p, 115, 95, 111, 110) in
  let p = bp_put4(p, 34, 58, 91, 34) in
  let p = bp_put4(p, 116, 45, 97, 34) in
  let p = bp_put4(p, 93, 44, 34, 97) in
  let p = bp_put4(p, 99, 99, 101, 112) in
  let p = bp_put4(p, 116, 97, 110, 99) in
  let p = bp_put4(p, 101, 34, 58, 34) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put4(p, 10, 123, 34, 105) in
  let p = bp_put4(p, 100, 34, 58, 34) in
  let p = bp_put4(p, 116, 45, 114, 101) in
  let p = bp_put4(p, 97, 100, 121, 34) in
  let p = bp_put4(p, 44, 34, 107, 105) in
  let p = bp_put4(p, 110, 100, 34, 58) in
  let p = bp_put4(p, 34, 112, 34, 44) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 117, 115, 34) in
  let p = bp_put4(p, 58, 34, 113, 117) in
  let p = bp_put4(p, 101, 117, 101, 100) in
  let p = bp_put4(p, 34, 44, 34, 110) in
  let p = bp_put4(p, 101, 120, 116, 95) in
  let p = bp_put4(p, 115, 116, 101, 112) in
  let p = bp_put4(p, 34, 58, 34, 100) in
  let p = bp_put4(p, 111, 32, 114, 34) in
  let p = bp_put4(p, 44, 34, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 121) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 44, 34) in
  let p = bp_put4(p, 111, 119, 110, 101) in
  let p = bp_put4(p, 114, 95, 108, 111) in
  let p = bp_put4(p, 99, 107, 34, 58) in
  let p = bp_put4(p, 110, 117, 108, 108) in
  let p = bp_put4(p, 44, 34, 100, 101) in
  let p = bp_put4(p, 112, 101, 110, 100) in
  let p = bp_put4(p, 115, 95, 111, 110) in
  let p = bp_put4(p, 34, 58, 91, 34) in
  let p = bp_put4(p, 116, 45, 100, 111) in
  let p = bp_put4(p, 110, 101, 34, 93) in
  let p = bp_put4(p, 44, 34, 97, 99) in
  let p = bp_put4(p, 99, 101, 112, 116) in
  let p = bp_put4(p, 97, 110, 99, 101) in
  let p = bp_put4(p, 34, 58, 34, 111) in
  let p = bp_put4(p, 107, 34, 125, 10) in
  pool_end(p);

fn def_bin(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 115, 47, 103, 115) in
  let p = bp_put4(p, 45, 99, 97, 110) in
  let p = bp_put4(p, 111, 110, 47, 103) in
  let p = bp_put4(p, 115, 95, 99, 111) in
  let p = bp_put4(p, 110, 116, 105, 110) in
  let p = bp_put4(p, 117, 97, 116, 105) in
  let p = bp_put4(p, 111, 110, 46, 101) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 102) in
  pool_end(p);

fn def_live(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 67, 79, 78, 84) in
  let p = bp_put4(p, 73, 78, 85, 65) in
  let p = bp_put4(p, 84, 73, 79, 78) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 108) in
  pool_end(p);

fn pass_banner(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 83) in
  let p = bp_put4(p, 87, 65, 82, 77) in
  let p = bp_put4(p, 95, 72, 65, 78) in
  let p = bp_put4(p, 68, 79, 70, 70) in
  let p = bp_put4(p, 95, 86, 50, 95) in
  let p = bp_put4(p, 80, 65, 83, 83) in
  let p = bp_put4(p, 32, 115, 101, 108) in
  let p = bp_put4(p, 102, 116, 101, 115) in
  let p = bp_put4(p, 116, 61, 111, 107) in
  let p = bp_put4(p, 32, 99, 121, 99) in
  let p = bp_put4(p, 108, 101, 115, 61) in
  let p = bp_put4(p, 51, 47, 51, 32) in
  let p = bp_put4(p, 100, 105, 97, 109) in
  let p = bp_put4(p, 111, 110, 100, 61) in
  let p = bp_put4(p, 111, 107, 32, 103) in
  let p = bp_put4(p, 99, 61, 50, 47) in
  let p = bp_put4(p, 48, 32, 109, 97) in
  let p = bp_put4(p, 108, 102, 111, 114) in
  let p = bp_put4(p, 109, 101, 100, 61) in
  let p = bp_put4(p, 114, 99, 49, 32) in
  let p = bp_put4(p, 100, 111, 110, 101) in
  let p = bp_put4(p, 61, 111, 107, 32) in
  let p = bp_put4(p, 116, 111, 112, 111) in
  let p = bp_put4(p, 95, 110, 101, 120) in
  let p = bp_put4(p, 116, 61, 111, 107) in
  let p = bp_put4(p, 32, 108, 105, 118) in
  let p = bp_put4(p, 101, 61, 111, 107) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn mk_c_seed(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 47, 98, 111) in
  let p = bp_put4(p, 111, 116, 115, 116) in
  let p = bp_put4(p, 114, 97, 112, 47) in
  let p = bp_put4(p, 103, 115, 45, 115) in
  let p = bp_put4(p, 101, 101, 100, 46) in
  let p = bp_put4(p, 120, 56, 54, 95) in
  let p = bp_put4(p, 54, 52, 46, 101) in
  pool_end(bp_put(bp_put(p, 108), 102));

fn mk_c_det(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 101) in
  let p = bp_put4(p, 116, 45, 99, 111) in
  let p = bp_put4(p, 109, 112, 105, 108) in
  pool_end(bp_put(p, 101));

fn mk_c_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 115, 47, 103, 115) in
  let p = bp_put4(p, 45, 99, 97, 110) in
  let p = bp_put4(p, 111, 110, 47, 103) in
  let p = bp_put4(p, 115, 95, 99, 111) in
  let p = bp_put4(p, 110, 116, 105, 110) in
  let p = bp_put4(p, 117, 97, 116, 105) in
  let p = bp_put4(p, 111, 110, 46, 103) in
  pool_end(bp_put(p, 115));

fn mk_c_noiso(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 110, 111) in
  let p = bp_put4(p, 45, 105, 115, 111) in
  pool_end(bp_put4(p, 108, 97, 116, 101));

fn mk_c_cli(st:int) -> int =
  let p = pool_begin(st) in
  pool_end(bp_put(bp_put4(p, 45, 45, 99, 108), 105));

fn mk_c_reg(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 101) in
  let p = bp_put4(p, 103, 105, 111, 110) in
  pool_end(bp_put(p, 115));

fn mk_c_sca(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 99) in
  let p = bp_put4(p, 97, 108, 97, 114) in
  pool_end(bp_put(p, 115));

fn mk_c_0(st:int) -> int = pool_end(bp_put(pool_begin(st), 48));

fn mk_tmp_bin(st:int, pid:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 99, 115, 98, 95) in
  let p = bp_put_uint(p, pid) in
  pool_end(bp_put4(p, 46, 101, 108, 102));

effect(openat, close, dup2, fork, execve, wait4)
fn build_cont_bin(st:int, out_bin:int, out_p:int) -> int =
  let seed = mk_c_seed(st) in
  let f0 = mk_c_0(st) in
  let s = set_arg(set_arg(set_arg(set_arg(st, 0, seed), 1, mk_c_det(st)), 2, mk_c_src(st)), 3, out_bin) in
  let s = set_arg(set_arg(set_arg(set_arg(s, 4, mk_c_noiso(st)), 5, mk_c_cli(st)), 6, mk_c_reg(st)), 7, f0) in
  let s = set_arg(set_arg(set_arg(s, 8, mk_c_sca(st)), 9, f0), 10, 0) in
  run_child(s, seed, out_p);

effect(openat, read, write, close, dup2, fork, execve, wait4, unlink, getpid, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(262144) in
  st <= 0 ? sys_exit(202) :
  let s0 = sset(st, 10, 0) in
  let pid = sys_getpid() in

  let tmp_bin = mk_tmp_bin(s0, pid) in
  let bin_p = argc >= 2 ? cli_argv_ptr(1) : tmp_bin in
  let live_p = argc >= 3 ? cli_argv_ptr(2) : def_live(s0) in

  // Temp paths in st + 90000..102000
  let bo = sset(sset(s0, 2, s0 + 90000), 3, 0) in
  let bo = bp_put4(bo, 47, 116, 109, 112) in
  let bo = bp_put4(bo, 47, 103, 115, 95) in
  let bo = bp_put4(bo, 99, 115, 111, 95) in
  let bo = bp_put_uint(bo, pid) in
  let bo = bp_put(bp_put4(bo, 46, 116, 120, 116), 0) in
  let out_p = s0 + 90000 + (bo & 0) in

  let bf = sset(sset(s0, 2, s0 + 94000), 3, 0) in
  let bf = bp_put4(bf, 47, 116, 109, 112) in
  let bf = bp_put4(bf, 47, 103, 115, 95) in
  let bf = bp_put4(bf, 99, 115, 102, 95) in
  let bf = bp_put_uint(bf, pid) in
  let bf = bp_put4(bf, 46, 106, 115, 111) in
  let bf = bp_put(bp_put(bp_put(bf, 110), 108), 0) in
  let fx_p = s0 + 94000 + (bf & 0) in

  let bl = sset(sset(s0, 2, s0 + 98000), 3, 0) in
  let bl = bp_put_cstr(bl, fx_p) in
  let bl = bp_put(bp_put(bp_put4(bl, 46, 108, 111, 99), 107), 0) in
  let lk_p = s0 + 98000 + (bl & 0) in

  // Strings
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 45, 45, 115, 101) in
  let _p = bp_put4(_p, 108, 102, 116, 101) in
  let _p = bp_put(_p, 115) in
  let _p = bp_put(_p, 116) in
  let c_st = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 99, 104, 101, 99) in
  let _p = bp_put(_p, 107) in
  let c_chk = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 110, 101, 120, 116) in
  let c_nxt = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 99, 108, 97, 105) in
  let _p = bp_put(_p, 109) in
  let c_clm = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 103, 99, 45, 108) in
  let _p = bp_put4(_p, 111, 99, 107, 115) in
  let c_gc = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 100, 111, 110, 101) in
  let c_don = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 83, 84, 95, 79) in
  let _p = bp_put(_p, 75) in
  let m_stok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put(_p, 79) in
  let _p = bp_put(_p, 75) in
  let m_ok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 70, 65, 73, 76) in
  let m_fail = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 99) in
  let _p = bp_put(_p, 61) in
  let _p = bp_put(_p, 48) in
  let m_c0 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 99) in
  let _p = bp_put(_p, 61) in
  let _p = bp_put(_p, 49) in
  let m_c1 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 69, 82, 82, 32) in
  let _p = bp_put4(_p, 67, 89, 67, 76) in
  let m_cycl = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 69, 82, 82, 32) in
  let _p = bp_put4(_p, 78, 79, 73, 68) in
  let m_noid = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 69, 82, 82, 32) in
  let _p = bp_put4(_p, 76, 79, 67, 75) in
  let m_lock = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 69, 82, 82, 32) in
  let _p = bp_put4(_p, 68, 79, 78, 69) in
  let m_donee = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 71, 67, 95, 79) in
  let _p = bp_put4(_p, 75, 32, 99, 61) in
  let _p = bp_put(_p, 50) in
  let m_gc2 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 71, 67, 95, 79) in
  let _p = bp_put4(_p, 75, 32, 99, 61) in
  let _p = bp_put(_p, 48) in
  let m_gc0 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 116, 45, 97, 32) in
  let _p = bp_put(_p, 124) in
  let m_ta = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 116, 45, 114, 101) in
  let _p = bp_put4(_p, 97, 100, 121, 32) in
  let _p = bp_put(_p, 124) in
  let m_tr = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 116, 45, 98, 108) in
  let _p = bp_put4(_p, 111, 99, 107, 101) in
  let _p = bp_put(_p, 100) in
  let _p = bp_put(_p, 32) in
  let _p = bp_put(_p, 124) in
  let m_tb = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 68, 79, 78, 69) in
  let _p = bp_put4(_p, 95, 79, 75, 32) in
  let _p = bp_put4(_p, 116, 45, 97, 32) in
  let _p = bp_put4(_p, 97, 98, 99, 49) in
  let _p = bp_put(_p, 50) in
  let _p = bp_put(_p, 51) in
  let _p = bp_put(_p, 52) in
  let m_dok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 34, 100, 111, 110) in
  let _p = bp_put4(_p, 101, 95, 115, 104) in
  let _p = bp_put4(_p, 97, 34, 58, 34) in
  let _p = bp_put4(_p, 97, 98, 99, 49) in
  let _p = bp_put4(_p, 50, 51, 52, 34) in
  let m_dsha = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 71, 83, 95, 67) in
  let _p = bp_put4(_p, 79, 78, 84, 95) in
  let _p = bp_put4(_p, 67, 76, 65, 73) in
  let _p = bp_put4(_p, 77, 95, 79, 75) in
  let _p = bp_put4(_p, 32, 116, 45, 97) in
  let _p = bp_put4(_p, 32, 49, 51, 48) in
  let _p = bp_put(_p, 48) in
  let m_clmok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 49, 48, 48, 48) in
  let s_1000 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 51) in
  let _p = bp_put(_p, 48) in
  let _p = bp_put(_p, 48) in
  let s_300 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 116) in
  let _p = bp_put(_p, 45) in
  let _p = bp_put(_p, 97) in
  let s_ta = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 116, 45, 100, 111) in
  let _p = bp_put(_p, 110) in
  let _p = bp_put(_p, 101) in
  let s_tdone = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 110, 111, 45, 115) in
  let _p = bp_put4(_p, 117, 99, 104, 45) in
  let _p = bp_put(_p, 105) in
  let _p = bp_put(_p, 100) in
  let s_noid = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 97, 103, 45, 49) in
  let s_ag1 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 97, 103, 45, 50) in
  let s_ag2 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 97, 98, 99, 49) in
  let _p = bp_put(_p, 50) in
  let _p = bp_put(_p, 51) in
  let _p = bp_put(_p, 52) in
  let s_sha = pool_end(_p) in

  // 0. compile gs_continuation.gs when no explicit binary arg given
  let brc = argc >= 2 ? 0 : build_cont_bin(s0, tmp_bin, out_p) in
  brc != 0 ? fail_code(s0, 10, fx_p, lk_p, out_p) :

  // 1. --selftest
  let r1 = run_child(set_arg(set_arg(set_arg(s0, 0, bin_p), 1, c_st), 2, 0), bin_p, out_p) in
  let n1 = read_out_file(s0, out_p) in
  (r1 != 0 || buf_contains(s0, s0 + 4096, n1, m_stok) == 0) ? fail_code(s0, 11, fx_p, lk_p, out_p) :

  // 2. read-only check on CONTINUATION.jsonl
  run_check(s0, bin_p, out_p, c_chk, live_p, 0, m_ok) != 0 ? fail_code(s0, 12, fx_p, lk_p, out_p) :
  buf_contains(s0, s0 + 4096, read_out_file(s0, out_p), m_c0) == 0 ? fail_code(s0, 13, fx_p, lk_p, out_p) :

  // 3. 3 cycles (self-loop, 2-cycle, 3-cycle) all rc=8
  write_cstr_file(s0, fx_p, fx_cyc1(s0)) != 0 ? fail_code(s0, 20, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_chk, fx_p, 8, m_c1) != 0 ? fail_code(s0, 21, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_nxt, fx_p, 8, m_cycl) != 0 ? fail_code(s0, 22, fx_p, lk_p, out_p) :
  write_cstr_file(s0, fx_p, fx_cyc2(s0)) != 0 ? fail_code(s0, 23, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_chk, fx_p, 8, m_c1) != 0 ? fail_code(s0, 24, fx_p, lk_p, out_p) :
  write_cstr_file(s0, fx_p, fx_cyc3(s0)) != 0 ? fail_code(s0, 25, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_chk, fx_p, 8, m_c1) != 0 ? fail_code(s0, 26, fx_p, lk_p, out_p) :

  // 4. diamond DAG (no false positive)
  write_cstr_file(s0, fx_p, fx_diamond(s0)) != 0 ? fail_code(s0, 30, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_chk, fx_p, 0, m_c0) != 0 ? fail_code(s0, 31, fx_p, lk_p, out_p) :

  // 5. gc-locks (2 expired -> 0 idempotent)
  write_cstr_file(s0, fx_p, fx_gc(s0)) != 0 ? fail_code(s0, 40, fx_p, lk_p, out_p) :
  run_cmd3(s0, bin_p, out_p, c_gc, fx_p, s_1000, 0, m_gc2) != 0 ? fail_code(s0, 41, fx_p, lk_p, out_p) :
  run_cmd3(s0, bin_p, out_p, c_gc, fx_p, s_1000, 0, m_gc0) != 0 ? fail_code(s0, 42, fx_p, lk_p, out_p) :

  // 6. malformed JSONL (rc=1)
  write_cstr_file(s0, fx_p, fx_bad(s0)) != 0 ? fail_code(s0, 50, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_chk, fx_p, 1, m_fail) != 0 ? fail_code(s0, 51, fx_p, lk_p, out_p) :

  // 7. topo next + done (pos & neg)
  write_cstr_file(s0, fx_p, fx_topo(s0)) != 0 ? fail_code(s0, 60, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_nxt, fx_p, 0, m_ta) != 0 ? fail_code(s0, 61, fx_p, lk_p, out_p) :
  let nt1 = read_out_file(s0, out_p) in
  (buf_contains(s0, s0 + 4096, nt1, m_tr) == 0 || buf_contains(s0, s0 + 4096, nt1, m_tb) != 0) ? fail_code(s0, 62, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_noid, s_ag1, s_sha, 3, m_noid) != 0 ? fail_code(s0, 63, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_tdone, s_ag1, s_sha, 9, m_donee) != 0 ? fail_code(s0, 64, fx_p, lk_p, out_p) :
  run_cmd6(s0, bin_p, out_p, c_clm, fx_p, s_ta, s_ag1, s_300, s_1000, 0, m_clmok) != 0 ? fail_code(s0, 65, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_ta, s_ag2, s_sha, 4, m_lock) != 0 ? fail_code(s0, 66, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_ta, s_ag1, s_sha, 0, m_dok) != 0 ? fail_code(s0, 67, fx_p, lk_p, out_p) :
  let nf = read_out_file(s0, fx_p) in
  buf_contains(s0, s0 + 4096, nf, m_dsha) == 0 ? fail_code(s0, 68, fx_p, lk_p, out_p) :
  run_check(s0, bin_p, out_p, c_nxt, fx_p, 0, m_tb) != 0 ? fail_code(s0, 69, fx_p, lk_p, out_p) :
  let nt2 = read_out_file(s0, out_p) in
  (buf_contains(s0, s0 + 4096, nt2, m_tr) == 0 || buf_contains(s0, s0 + 4096, nt2, m_ta) != 0) ? fail_code(s0, 70, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_ta, s_ag1, s_sha, 9, m_donee) != 0 ? fail_code(s0, 71, fx_p, lk_p, out_p) :

  // Cleanup & PASS
  let u1 = sys_unlink(fx_p) in
  let u2 = sys_unlink(lk_p) in
  let u3 = sys_unlink(out_p) in
  let u4 = argc >= 2 ? 0 : sys_unlink(tmp_bin) in
  let msg = pass_banner(s0) in
  let w = write_cstr(msg, cstr_len(s0, msg)) in
  sys_exit(0 + (u1 & 0) + (u2 & 0) + (u3 & 0) + (u4 & 0) + (w & 0));
