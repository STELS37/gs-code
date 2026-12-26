// Pure-GS zero-libc port of integration/agent-ecosystem-gate/gs_agent_ecosystem_gate.c

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c <= 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) + buf_set_byte(b, rd64(b, 1824) + i, 0) in z != 999999999 ? b : b) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1856) + i) ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_buf_eq(b:int, a_off:int, b_off:int, n:int) -> int =
  let z = wr64(b, 1840, 1) + wr64(b, 1848, a_off) + wr64(b, 1856, b_off) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, n, b) : b in
  rd64(b1, 1840);

effect(mmap)
fn fmt_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let v = rd64(b, 1864) in
    let n = rd64(b, 1872) in
    let z = buf_set_byte(b, 1880 + n, 48 + (v % 10)) + wr64(b, 1872, n + 1) + wr64(b, 1864, v / 10) + (v < 10 ? wr64(b, 1800, 1) : 0) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn fmt_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 1872) in
  let z = buf_set_byte(b, 1920 + i, buf_byte(b, 1880 + (n - 1 - i))) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64_pos(fd:int, b:int, v:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1864, v) + wr64(b, 1872, 0) in
  let b1 = z != 999999999 ? iterate(fmt_step, 24, b) : b in
  let n = rd64(b1, 1872) in
  let b2 = iterate(fmt_rev_step, n, b1) in
  sys_write(fd, b2 + 1920, n);

effect(mmap, write)
fn put_i64(fd:int, b:int, v:int) -> int =
  v < 0 ? (
    let z0 = buf_set_byte(b, 1920, 45) in
    let w0 = z0 != 999999999 ? sys_write(fd, b + 1920, 1) : 0 in
    w0 != 999999999 ? put_u64_pos(fd, b, 0 - v) : 0
  ) : put_u64_pos(fd, b, v);

effect(mmap)
fn lit_selftest(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 115) +
  buf_set_byte(b, off + 3, 101) +
  buf_set_byte(b, off + 4, 108) +
  buf_set_byte(b, off + 5, 102) +
  buf_set_byte(b, off + 6, 116) +
  buf_set_byte(b, off + 7, 101) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 0);

effect(mmap)
fn lit_run(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 114) +
  buf_set_byte(b, off + 3, 117) +
  buf_set_byte(b, off + 4, 110) +
  buf_set_byte(b, off + 5, 0);

effect(mmap)
fn lit_check_path(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 99) +
  buf_set_byte(b, off + 3, 104) +
  buf_set_byte(b, off + 4, 101) +
  buf_set_byte(b, off + 5, 99) +
  buf_set_byte(b, off + 6, 107) +
  buf_set_byte(b, off + 7, 45) +
  buf_set_byte(b, off + 8, 112) +
  buf_set_byte(b, off + 9, 97) +
  buf_set_byte(b, off + 10, 116) +
  buf_set_byte(b, off + 11, 104) +
  buf_set_byte(b, off + 12, 0);

effect(mmap)
fn lit_p_selftest(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 116) +
  buf_set_byte(b, off + 2, 109) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 103) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 97) +
  buf_set_byte(b, off + 9, 103) +
  buf_set_byte(b, off + 10, 101) +
  buf_set_byte(b, off + 11, 110) +
  buf_set_byte(b, off + 12, 116) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 101) +
  buf_set_byte(b, off + 15, 99) +
  buf_set_byte(b, off + 16, 111) +
  buf_set_byte(b, off + 17, 95) +
  buf_set_byte(b, off + 18, 115) +
  buf_set_byte(b, off + 19, 101) +
  buf_set_byte(b, off + 20, 108) +
  buf_set_byte(b, off + 21, 102) +
  buf_set_byte(b, off + 22, 116) +
  buf_set_byte(b, off + 23, 101) +
  buf_set_byte(b, off + 24, 115) +
  buf_set_byte(b, off + 25, 116) +
  buf_set_byte(b, off + 26, 46) +
  buf_set_byte(b, off + 27, 103) +
  buf_set_byte(b, off + 28, 115) +
  buf_set_byte(b, off + 29, 101) +
  buf_set_byte(b, off + 30, 99) +
  buf_set_byte(b, off + 31, 0);

effect(mmap)
fn lit_p_run(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 116) +
  buf_set_byte(b, off + 2, 109) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 103) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 97) +
  buf_set_byte(b, off + 9, 103) +
  buf_set_byte(b, off + 10, 101) +
  buf_set_byte(b, off + 11, 110) +
  buf_set_byte(b, off + 12, 116) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 101) +
  buf_set_byte(b, off + 15, 99) +
  buf_set_byte(b, off + 16, 111) +
  buf_set_byte(b, off + 17, 95) +
  buf_set_byte(b, off + 18, 114) +
  buf_set_byte(b, off + 19, 117) +
  buf_set_byte(b, off + 20, 110) +
  buf_set_byte(b, off + 21, 46) +
  buf_set_byte(b, off + 22, 103) +
  buf_set_byte(b, off + 23, 115) +
  buf_set_byte(b, off + 24, 101) +
  buf_set_byte(b, off + 25, 99) +
  buf_set_byte(b, off + 26, 0);

effect(mmap)
fn lit_p_def(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 116) +
  buf_set_byte(b, off + 2, 109) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 103) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 97) +
  buf_set_byte(b, off + 9, 103) +
  buf_set_byte(b, off + 10, 101) +
  buf_set_byte(b, off + 11, 110) +
  buf_set_byte(b, off + 12, 116) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 101) +
  buf_set_byte(b, off + 15, 99) +
  buf_set_byte(b, off + 16, 111) +
  buf_set_byte(b, off + 17, 95) +
  buf_set_byte(b, off + 18, 100) +
  buf_set_byte(b, off + 19, 101) +
  buf_set_byte(b, off + 20, 102) +
  buf_set_byte(b, off + 21, 97) +
  buf_set_byte(b, off + 22, 117) +
  buf_set_byte(b, off + 23, 108) +
  buf_set_byte(b, off + 24, 116) +
  buf_set_byte(b, off + 25, 46) +
  buf_set_byte(b, off + 26, 103) +
  buf_set_byte(b, off + 27, 115) +
  buf_set_byte(b, off + 28, 101) +
  buf_set_byte(b, off + 29, 99) +
  buf_set_byte(b, off + 30, 0);

effect(mmap)
fn lit_p_dotdot(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 116) +
  buf_set_byte(b, off + 2, 109) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 46) +
  buf_set_byte(b, off + 6, 46) +
  buf_set_byte(b, off + 7, 47) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 99) +
  buf_set_byte(b, off + 11, 47) +
  buf_set_byte(b, off + 12, 112) +
  buf_set_byte(b, off + 13, 97) +
  buf_set_byte(b, off + 14, 115) +
  buf_set_byte(b, off + 15, 115) +
  buf_set_byte(b, off + 16, 119) +
  buf_set_byte(b, off + 17, 100) +
  buf_set_byte(b, off + 18, 0);

effect(mmap)
fn lit_err_dotdot(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 100) +
  buf_set_byte(b, off + 6, 111) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 100) +
  buf_set_byte(b, off + 9, 111) +
  buf_set_byte(b, off + 10, 116) +
  buf_set_byte(b, off + 11, 95) +
  buf_set_byte(b, off + 12, 112) +
  buf_set_byte(b, off + 13, 97) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 104) +
  buf_set_byte(b, off + 16, 95) +
  buf_set_byte(b, off + 17, 114) +
  buf_set_byte(b, off + 18, 101) +
  buf_set_byte(b, off + 19, 106) +
  buf_set_byte(b, off + 20, 101) +
  buf_set_byte(b, off + 21, 99) +
  buf_set_byte(b, off + 22, 116) +
  buf_set_byte(b, off + 23, 101) +
  buf_set_byte(b, off + 24, 100) +
  buf_set_byte(b, off + 25, 10);

effect(mmap)
fn lit_err_init(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 115) +
  buf_set_byte(b, off + 6, 116) +
  buf_set_byte(b, off + 7, 111) +
  buf_set_byte(b, off + 8, 114) +
  buf_set_byte(b, off + 9, 101) +
  buf_set_byte(b, off + 10, 95) +
  buf_set_byte(b, off + 11, 105) +
  buf_set_byte(b, off + 12, 110) +
  buf_set_byte(b, off + 13, 105) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 10);

effect(mmap)
fn lit_err_rev0(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 118) +
  buf_set_byte(b, off + 8, 48) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 115) +
  buf_set_byte(b, off + 11, 116) +
  buf_set_byte(b, off + 12, 97) +
  buf_set_byte(b, off + 13, 116) +
  buf_set_byte(b, off + 14, 101) +
  buf_set_byte(b, off + 15, 10);

effect(mmap)
fn lit_err_acc1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 97) +
  buf_set_byte(b, off + 6, 99) +
  buf_set_byte(b, off + 7, 99) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 112) +
  buf_set_byte(b, off + 10, 116) +
  buf_set_byte(b, off + 11, 95) +
  buf_set_byte(b, off + 12, 114) +
  buf_set_byte(b, off + 13, 101) +
  buf_set_byte(b, off + 14, 118) +
  buf_set_byte(b, off + 15, 49) +
  buf_set_byte(b, off + 16, 10);

effect(mmap)
fn lit_err_rev1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 118) +
  buf_set_byte(b, off + 8, 49) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 114) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 97) +
  buf_set_byte(b, off + 13, 100) +
  buf_set_byte(b, off + 14, 10);

effect(mmap)
fn lit_err_p1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 118) +
  buf_set_byte(b, off + 8, 49) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 112) +
  buf_set_byte(b, off + 11, 97) +
  buf_set_byte(b, off + 12, 114) +
  buf_set_byte(b, off + 13, 105) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 121) +
  buf_set_byte(b, off + 16, 10);

effect(mmap)
fn lit_err_acc2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 97) +
  buf_set_byte(b, off + 6, 99) +
  buf_set_byte(b, off + 7, 99) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 112) +
  buf_set_byte(b, off + 10, 116) +
  buf_set_byte(b, off + 11, 95) +
  buf_set_byte(b, off + 12, 114) +
  buf_set_byte(b, off + 13, 101) +
  buf_set_byte(b, off + 14, 118) +
  buf_set_byte(b, off + 15, 50) +
  buf_set_byte(b, off + 16, 10);

effect(mmap)
fn lit_err_rev2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 118) +
  buf_set_byte(b, off + 8, 50) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 114) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 97) +
  buf_set_byte(b, off + 13, 100) +
  buf_set_byte(b, off + 14, 10);

effect(mmap)
fn lit_err_p2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 118) +
  buf_set_byte(b, off + 8, 50) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 112) +
  buf_set_byte(b, off + 11, 97) +
  buf_set_byte(b, off + 12, 114) +
  buf_set_byte(b, off + 13, 105) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 121) +
  buf_set_byte(b, off + 16, 10);

effect(mmap)
fn lit_err_cnt(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 99) +
  buf_set_byte(b, off + 6, 111) +
  buf_set_byte(b, off + 7, 117) +
  buf_set_byte(b, off + 8, 110) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 95) +
  buf_set_byte(b, off + 11, 109) +
  buf_set_byte(b, off + 12, 105) +
  buf_set_byte(b, off + 13, 115) +
  buf_set_byte(b, off + 14, 109) +
  buf_set_byte(b, off + 15, 97) +
  buf_set_byte(b, off + 16, 116) +
  buf_set_byte(b, off + 17, 99) +
  buf_set_byte(b, off + 18, 104) +
  buf_set_byte(b, off + 19, 10);

effect(mmap)
fn lit_pass(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 71) +
  buf_set_byte(b, off + 1, 83) +
  buf_set_byte(b, off + 2, 95) +
  buf_set_byte(b, off + 3, 65) +
  buf_set_byte(b, off + 4, 71) +
  buf_set_byte(b, off + 5, 69) +
  buf_set_byte(b, off + 6, 78) +
  buf_set_byte(b, off + 7, 84) +
  buf_set_byte(b, off + 8, 95) +
  buf_set_byte(b, off + 9, 69) +
  buf_set_byte(b, off + 10, 67) +
  buf_set_byte(b, off + 11, 79) +
  buf_set_byte(b, off + 12, 83) +
  buf_set_byte(b, off + 13, 89) +
  buf_set_byte(b, off + 14, 83) +
  buf_set_byte(b, off + 15, 84) +
  buf_set_byte(b, off + 16, 69) +
  buf_set_byte(b, off + 17, 77) +
  buf_set_byte(b, off + 18, 95) +
  buf_set_byte(b, off + 19, 71) +
  buf_set_byte(b, off + 20, 65) +
  buf_set_byte(b, off + 21, 84) +
  buf_set_byte(b, off + 22, 69) +
  buf_set_byte(b, off + 23, 95) +
  buf_set_byte(b, off + 24, 80) +
  buf_set_byte(b, off + 25, 65) +
  buf_set_byte(b, off + 26, 83) +
  buf_set_byte(b, off + 27, 83) +
  buf_set_byte(b, off + 28, 32) +
  buf_set_byte(b, off + 29, 114) +
  buf_set_byte(b, off + 30, 101) +
  buf_set_byte(b, off + 31, 118) +
  buf_set_byte(b, off + 32, 61) +
  buf_set_byte(b, off + 33, 50) +
  buf_set_byte(b, off + 34, 32) +
  buf_set_byte(b, off + 35, 112) +
  buf_set_byte(b, off + 36, 97) +
  buf_set_byte(b, off + 37, 114) +
  buf_set_byte(b, off + 38, 105) +
  buf_set_byte(b, off + 39, 116) +
  buf_set_byte(b, off + 40, 121) +
  buf_set_byte(b, off + 41, 61);

effect(mmap)
fn lit_neg(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 56) +
  buf_set_byte(b, off + 2, 32) +
  buf_set_byte(b, off + 3, 110) +
  buf_set_byte(b, off + 4, 101) +
  buf_set_byte(b, off + 5, 103) +
  buf_set_byte(b, off + 6, 61);

effect(mmap)
fn lit_tail(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 54) +
  buf_set_byte(b, off + 2, 32) +
  buf_set_byte(b, off + 3, 111) +
  buf_set_byte(b, off + 4, 95) +
  buf_set_byte(b, off + 5, 110) +
  buf_set_byte(b, off + 6, 111) +
  buf_set_byte(b, off + 7, 102) +
  buf_set_byte(b, off + 8, 111) +
  buf_set_byte(b, off + 9, 108) +
  buf_set_byte(b, off + 10, 108) +
  buf_set_byte(b, off + 11, 111) +
  buf_set_byte(b, off + 12, 119) +
  buf_set_byte(b, off + 13, 61) +
  buf_set_byte(b, off + 14, 48) +
  buf_set_byte(b, off + 15, 52) +
  buf_set_byte(b, off + 16, 48) +
  buf_set_byte(b, off + 17, 48) +
  buf_set_byte(b, off + 18, 48) +
  buf_set_byte(b, off + 19, 48) +
  buf_set_byte(b, off + 20, 48) +
  buf_set_byte(b, off + 21, 32) +
  buf_set_byte(b, off + 22, 101) +
  buf_set_byte(b, off + 23, 110) +
  buf_set_byte(b, off + 24, 118) +
  buf_set_byte(b, off + 25, 61) +
  buf_set_byte(b, off + 26, 101) +
  buf_set_byte(b, off + 27, 109) +
  buf_set_byte(b, off + 28, 112) +
  buf_set_byte(b, off + 29, 116) +
  buf_set_byte(b, off + 30, 121) +
  buf_set_byte(b, off + 31, 10);

effect(mmap)
fn lit_st_ok(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 71) +
  buf_set_byte(b, off + 1, 83) +
  buf_set_byte(b, off + 2, 95) +
  buf_set_byte(b, off + 3, 65) +
  buf_set_byte(b, off + 4, 71) +
  buf_set_byte(b, off + 5, 69) +
  buf_set_byte(b, off + 6, 78) +
  buf_set_byte(b, off + 7, 84) +
  buf_set_byte(b, off + 8, 95) +
  buf_set_byte(b, off + 9, 69) +
  buf_set_byte(b, off + 10, 67) +
  buf_set_byte(b, off + 11, 79) +
  buf_set_byte(b, off + 12, 83) +
  buf_set_byte(b, off + 13, 89) +
  buf_set_byte(b, off + 14, 83) +
  buf_set_byte(b, off + 15, 84) +
  buf_set_byte(b, off + 16, 69) +
  buf_set_byte(b, off + 17, 77) +
  buf_set_byte(b, off + 18, 95) +
  buf_set_byte(b, off + 19, 71) +
  buf_set_byte(b, off + 20, 65) +
  buf_set_byte(b, off + 21, 84) +
  buf_set_byte(b, off + 22, 69) +
  buf_set_byte(b, off + 23, 95) +
  buf_set_byte(b, off + 24, 83) +
  buf_set_byte(b, off + 25, 69) +
  buf_set_byte(b, off + 26, 76) +
  buf_set_byte(b, off + 27, 70) +
  buf_set_byte(b, off + 28, 84) +
  buf_set_byte(b, off + 29, 69) +
  buf_set_byte(b, off + 30, 83) +
  buf_set_byte(b, off + 31, 84) +
  buf_set_byte(b, off + 32, 95) +
  buf_set_byte(b, off + 33, 79) +
  buf_set_byte(b, off + 34, 75) +
  buf_set_byte(b, off + 35, 32) +
  buf_set_byte(b, off + 36, 111) +
  buf_set_byte(b, off + 37, 95) +
  buf_set_byte(b, off + 38, 110) +
  buf_set_byte(b, off + 39, 111) +
  buf_set_byte(b, off + 40, 102) +
  buf_set_byte(b, off + 41, 111) +
  buf_set_byte(b, off + 42, 108) +
  buf_set_byte(b, off + 43, 108) +
  buf_set_byte(b, off + 44, 111) +
  buf_set_byte(b, off + 45, 119) +
  buf_set_byte(b, off + 46, 61) +
  buf_set_byte(b, off + 47, 48) +
  buf_set_byte(b, off + 48, 52) +
  buf_set_byte(b, off + 49, 48) +
  buf_set_byte(b, off + 50, 48) +
  buf_set_byte(b, off + 51, 48) +
  buf_set_byte(b, off + 52, 48) +
  buf_set_byte(b, off + 53, 48) +
  buf_set_byte(b, off + 54, 32) +
  buf_set_byte(b, off + 55, 101) +
  buf_set_byte(b, off + 56, 110) +
  buf_set_byte(b, off + 57, 118) +
  buf_set_byte(b, off + 58, 61) +
  buf_set_byte(b, off + 59, 101) +
  buf_set_byte(b, off + 60, 109) +
  buf_set_byte(b, off + 61, 112) +
  buf_set_byte(b, off + 62, 116) +
  buf_set_byte(b, off + 63, 121) +
  buf_set_byte(b, off + 64, 10);

effect(mmap)
fn lit_rej_path(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 82) +
  buf_set_byte(b, off + 1, 69) +
  buf_set_byte(b, off + 2, 74) +
  buf_set_byte(b, off + 3, 69) +
  buf_set_byte(b, off + 4, 67) +
  buf_set_byte(b, off + 5, 84) +
  buf_set_byte(b, off + 6, 32) +
  buf_set_byte(b, off + 7, 112) +
  buf_set_byte(b, off + 8, 97) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 104) +
  buf_set_byte(b, off + 11, 10);

effect(mmap)
fn lit_ok_path(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 79) +
  buf_set_byte(b, off + 1, 75) +
  buf_set_byte(b, off + 2, 32) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 97) +
  buf_set_byte(b, off + 5, 116) +
  buf_set_byte(b, off + 6, 104) +
  buf_set_byte(b, off + 7, 10);

effect(mmap)
fn dotdot_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let p = rd64(b, 1816) in
    let c0 = buf_byte(b, p + i) in
    c0 == 0 ? (let z = wr64(b, 1800, 1) in z != 999999999 ? b : b) : (
      let c1 = buf_byte(b, p + i + 1) in
      (c0 == 46 && c1 == 46) ? (
        let left_ok = (i == 0 || buf_byte(b, p + i - 1) == 47) in
        let right_ok = (buf_byte(b, p + i + 2) == 0 || buf_byte(b, p + i + 2) == 47) in
        (left_ok && right_ok) ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, 1) in z != 999999999 ? b : b) : b
      ) : b
    )
  );

effect(mmap)
fn has_dotdot(b:int, p:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, p) in
  let b1 = z != 999999999 ? iterate(dotdot_step, 1020, b) : b in
  rd64(b1, 1808);

fn fnv_step(h:int, v:int) -> int =
  (((h ^ (v & 4294967295)) & 4294967295) * 16777619) & 4294967295;

fn mix_state(b:int, s:int) -> int =
  let h0 = 2166136261 in
  let h1 = fnv_step(h0, rd32(b, s + 0)) in
  let h2 = fnv_step(h1, rd32(b, s + 4)) in
  let h3 = fnv_step(h2, rd32(b, s + 8)) in
  let h4 = fnv_step(h3, rd64(b, s + 16) & 4294967295) in
  fnv_step(h4, rd32(b, s + 24));

effect(mmap)
fn fill_state(b:int, s:int, rev:int, fnc:int, off:int, prov:int) -> int =
  let _w = wr32(b, s + 0, 1196643651) + wr32(b, s + 4, rev) + wr32(b, s + 8, fnc) + wr32(b, s + 12, 0) + wr64(b, s + 16, off) + wr32(b, s + 24, prov) in
  let h = _w != 999999999 ? mix_state(b, s) : 0 in
  wr32(b, s + 28, h);

effect(mmap, openat, write, close)
fn store_init(b:int, p:int, s:int) -> int =
  has_dotdot(b, p) != 0 ? (0 - 1) : (
    let fd = sys_openat(0 - 100, b + p, 1 + 64 + 128 + 131072 + 524288, 384) in
    fd < 0 ? (0 - 2) : (
      let f = fill_state(b, s, 0, 0, 0, 1) in
      let w = f != 999999999 ? sys_write(fd, b + s, 32) : 0 in
      let c = w != 999999999 ? sys_close(fd) : 0 in
      c != 999999999 ? (w == 32 ? 0 : (0 - 3)) : (0 - 3)
    )
  );

effect(mmap, openat, fstat, read, close)
fn store_read(b:int, p:int, s:int) -> int =
  has_dotdot(b, p) != 0 ? (0 - 1) : (
    let fd = sys_openat(0 - 100, b + p, 0 + 131072 + 524288, 0) in
    fd < 0 ? (0 - 2) : (
      let fs = sys_fstat(fd, b + 1152) in
      let mode = rd32(b, 1176) in
      (fs < 0 || (mode & 61440) != 32768) ? (
        let c = sys_close(fd) in c != 999999999 ? (0 - 3) : (0 - 3)
      ) : (
        let r = sys_read(fd, b + s, 32) in
        let c = r != 999999999 ? sys_close(fd) : 0 in
        c != 999999999 ? (
          r != 32 ? (0 - 4) : ((rd32(b, s + 0) != 1196643651 || rd32(b, s + 28) != mix_state(b, s)) ? (0 - 5) : 0)
        ) : (0 - 4)
      )
    )
  );

effect(mmap, openat, fstat, write, close)
fn store_write(b:int, p:int, s:int) -> int =
  has_dotdot(b, p) != 0 ? (0 - 1) : (
    let fd = sys_openat(0 - 100, b + p, 1 + 512 + 131072 + 524288, 384) in
    fd < 0 ? (0 - 2) : (
      let fs = sys_fstat(fd, b + 1152) in
      let mode = rd32(b, 1176) in
      (fs < 0 || (mode & 61440) != 32768) ? (
        let c = sys_close(fd) in c != 999999999 ? (0 - 3) : (0 - 3)
      ) : (
        let w = sys_write(fd, b + s, 32) in
        let c = w != 999999999 ? sys_close(fd) : 0 in
        c != 999999999 ? (w == 32 ? 0 : (0 - 4)) : (0 - 4)
      )
    )
  );

fn eval_quote(b:int, s:int, exp_rev:int, km:int, rate:int) -> int =
  rd32(b, s + 4) != exp_rev ? (0 - 1) :
  ((rd32(b, s + 8) < 1 || rd32(b, s + 24) != 1) ? (0 - 2) :
   ((km < 0 || rate < 0) ? (0 - 3) :
    (let val = km * rate + rd64(b, s + 16) in
     val < 0 ? (0 - 4) : val)));

effect(mmap, openat, fstat, read, write, close)
fn accept_rev(b:int, p:int, s:int, exp_rev:int, new_off:int) -> int =
  store_read(b, p, s) != 0 ? (0 - 1) : (
    rd32(b, s + 4) != exp_rev ? (0 - 2) : (
      let f = fill_state(b, s, exp_rev + 1, 1, new_off, 1) in
      f != 999999999 ? store_write(b, p, s) : (0 - 3)
    )
  );

effect(mmap, write)
fn emit_gate_pass(b:int, p_ok:int, n_ok:int) -> int =
  let l1 = lit_pass(b, 2048) in
  let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 42) : 0 in
  let n1 = put_i64(1, b, p_ok) in
  let l2 = lit_neg(b, 2048) in
  let w2 = (w1 + n1 + l2) != 999999999 ? sys_write(1, b + 2048, 7) : 0 in
  let n2 = put_i64(1, b, n_ok) in
  let l3 = lit_tail(b, 2048) in
  let w3 = (w2 + n2 + l3) != 999999999 ? sys_write(1, b + 2048, 32) : 0 in
  w3 != 999999999 ? 0 : 0;

effect(mmap, openat, fstat, read, write, close, unlinkat)
fn run_gate_p2(b:int, p:int, ok1:int, n1:int, n2:int) -> int =
  let n3 = eval_quote(b, 1024, 1, 0 - 1, 20) < 0 ? 1 : 0 in
  let n4 = eval_quote(b, 1024, 1, 100, 0 - 5) < 0 ? 1 : 0 in
  accept_rev(b, p, 1024, 1, 500) != 0 ? (
    let l = lit_err_acc2(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 1 : 1
  ) : (
    (store_read(b, p, 1088) != 0 || rd32(b, 1092) != 2) ? (
      let l = lit_err_rev2(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 15) : 0 in w != 999999999 ? 1 : 1
    ) : (
      let ok2 = (eval_quote(b, 1088, 2, 100, 20) == 2500 ? 1 : 0) +
                (eval_quote(b, 1088, 2, 0, 0) == 500 ? 1 : 0) +
                (eval_quote(b, 1088, 2, 17, 43) == 1231 ? 1 : 0) +
                (eval_quote(b, 1088, 2, 250, 12) == 3500 ? 1 : 0) in
      ok2 != 4 ? (
        let l = lit_err_p2(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 1 : 1
      ) : (
        let n5 = eval_quote(b, 1088, 1, 100, 20) < 0 ? 1 : 0 in
        let dd = lit_p_dotdot(b, 1344) in
        let n6 = (dd != 999999999 && store_read(b, 1344, 1024) != 0) ? 1 : 0 in
        let u1 = sys_unlinkat(0 - 100, b + p, 0) in
        let p_ok = ok1 + ok2 in
        let n_ok = n1 + n2 + n3 + n4 + n5 + n6 in
        (u1 != 999999999 && (p_ok != 8 || n_ok != 6)) ? (
          let l = lit_err_cnt(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 20) : 0 in w != 999999999 ? 1 : 1
        ) : emit_gate_pass(b, p_ok, n_ok)
      )
    )
  );

effect(mmap, openat, fstat, read, write, close, unlinkat)
fn run_gate(b:int, p:int) -> int =
  has_dotdot(b, p) != 0 ? (
    let l = lit_err_dotdot(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 26) : 0 in w != 999999999 ? 2 : 2
  ) : (
    let u0 = sys_unlinkat(0 - 100, b + p, 0) in
    (u0 != 999999999 && store_init(b, p, 1024) != 0) ? (
      let l = lit_err_init(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 16) : 0 in w != 999999999 ? 1 : 1
    ) : (
      let n1 = store_init(b, p, 1024) != 0 ? 1 : 0 in
      (store_read(b, p, 1024) != 0 || rd32(b, 1028) != 0 || rd32(b, 1032) != 0) ? (
        let l = lit_err_rev0(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 16) : 0 in w != 999999999 ? 1 : 1
      ) : (
        accept_rev(b, p, 1024, 0, 0) != 0 ? (
          let l = lit_err_acc1(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 1 : 1
        ) : (
          let n2 = accept_rev(b, p, 1024, 0, 999) != 0 ? 1 : 0 in
          (store_read(b, p, 1024) != 0 || rd32(b, 1028) != 1) ? (
            let l = lit_err_rev1(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 15) : 0 in w != 999999999 ? 1 : 1
          ) : (
            let ok1 = (eval_quote(b, 1024, 1, 100, 20) == 2000 ? 1 : 0) +
                      (eval_quote(b, 1024, 1, 0, 0) == 0 ? 1 : 0) +
                      (eval_quote(b, 1024, 1, 17, 43) == 731 ? 1 : 0) +
                      (eval_quote(b, 1024, 1, 250, 12) == 3000 ? 1 : 0) in
            ok1 != 4 ? (
              let l = lit_err_p1(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 1 : 1
            ) : run_gate_p2(b, p, ok1, n1, n2)
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close, unlinkat)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let ac = cli_argc() in
  ac < 2 ? (
    let p = lit_p_def(b, 0) in p != 999999999 ? run_gate(b, 0) : 1
  ) : (
    let b1 = copy_argv_z(b, 1, 0, 1023) in
    let alen = rd64(b1, 1808) in
    let l1 = lit_selftest(b1, 2048) in
    (l1 != 999999999 && alen == 10 && cmp_buf_eq(b1, 0, 2048, 10) == 1) ? (
      let p = lit_p_selftest(b1, 0) in
      let rc = p != 999999999 ? run_gate(b1, 0) : 1 in
      rc != 0 ? rc : (let l = lit_st_ok(b1, 2048) in let w = l != 999999999 ? sys_write(1, b1 + 2048, 65) : 0 in w != 999999999 ? 0 : 0)
    ) : (
      let l2 = lit_run(b1, 2048) in
      (l2 != 999999999 && alen == 5 && cmp_buf_eq(b1, 0, 2048, 5) == 1) ? (
        let b2 = ac >= 3 ? copy_argv_z(b1, 2, 0, 1023) : (lit_p_run(b1, 0) != 999999999 ? b1 : b1) in
        run_gate(b2, 0)
      ) : (
        let l3 = lit_check_path(b1, 2048) in
        (l3 != 999999999 && alen == 12 && cmp_buf_eq(b1, 0, 2048, 12) == 1) ? (
          let b2 = ac >= 3 ? copy_argv_z(b1, 2, 0, 1023) : (buf_set_byte(b1, 0, 0) != 999999999 ? b1 : b1) in
          store_read(b2, 0, 1024) != 0 ? (
            let l = lit_rej_path(b2, 2048) in let w = l != 999999999 ? sys_write(2, b2 + 2048, 12) : 0 in w != 999999999 ? 2 : 2
          ) : (
            let l = lit_ok_path(b2, 2048) in let w = l != 999999999 ? sys_write(1, b2 + 2048, 8) : 0 in w != 999999999 ? 0 : 0
          )
        ) : (
          let p = lit_p_def(b1, 0) in p != 999999999 ? run_gate(b1, 0) : 1
        )
      )
    )
  );
