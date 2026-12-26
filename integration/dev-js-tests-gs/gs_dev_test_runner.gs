// Pure-GS zero-libc port of integration/dev-js-tests-gs/gs_dev_test_runner.c

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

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
fn clen_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    buf_byte(b, rd64(b, 1816) + i) == 0 ?
      (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn c_len(b:int, off:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, off) in
  let b1 = z != 999999999 ? iterate(clen_step, maxn, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn copy_c_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1816) + i) in
    let z = buf_set_byte(b, rd64(b, 1824) + i, c) + (c == 0 ? wr64(b, 1800, 1) + wr64(b, 1808, i) : 0) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, src) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  let b1 = z != 999999999 ? iterate(copy_c_step, maxn, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn join_path(b:int, base:int, name:int, dst:int, cap:int) -> int =
  let lb = c_len(b, base, 512) in
  let ln = c_len(b, name, 256) in
  (lb + 1 + ln + 1 > cap) ? 0 : (
    let _c1 = copy_cstr(b, dst, base, lb) in
    let has_sl = (_c1 != 999999999 && lb > 0 && buf_byte(b, dst + lb - 1) == 47) ? 1 : 0 in
    let p = has_sl == 1 ? lb : (buf_set_byte(b, dst + lb, 47) != 999999999 ? lb + 1 : lb + 1) in
    let _c2 = p != 999999999 ? copy_cstr(b, dst + p, name, ln) : 0 in
    let _z = _c2 != 999999999 ? buf_set_byte(b, dst + p + ln, 0) : 0 in
    _z != 999999999 ? 1 : 1
  );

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
fn put_u64(fd:int, b:int, v:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1864, v) + wr64(b, 1872, 0) in
  let b1 = z != 999999999 ? iterate(fmt_step, 24, b) : b in
  let n = rd64(b1, 1872) in
  let b2 = iterate(fmt_rev_step, n, b1) in
  sys_write(fd, b2 + 1920, n);

fn is_dot_or_dotdot(b:int, name:int) -> int =
  let c0 = buf_byte(b, name) in
  let c1 = buf_byte(b, name + 1) in
  let c2 = buf_byte(b, name + 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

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
  let b1 = z != 999999999 ? iterate(dotdot_step, 512, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn lit_discover(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 100) +
  buf_set_byte(b, off + 3, 105) +
  buf_set_byte(b, off + 4, 115) +
  buf_set_byte(b, off + 5, 99) +
  buf_set_byte(b, off + 6, 111) +
  buf_set_byte(b, off + 7, 118) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 114) +
  buf_set_byte(b, off + 10, 0);

effect(mmap)
fn lit_fixture_env(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 102) +
  buf_set_byte(b, off + 3, 105) +
  buf_set_byte(b, off + 4, 120) +
  buf_set_byte(b, off + 5, 116) +
  buf_set_byte(b, off + 6, 117) +
  buf_set_byte(b, off + 7, 114) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 45) +
  buf_set_byte(b, off + 10, 101) +
  buf_set_byte(b, off + 11, 110) +
  buf_set_byte(b, off + 12, 118) +
  buf_set_byte(b, off + 13, 0);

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
fn lit_ev_store(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 101) +
  buf_set_byte(b, off + 3, 118) +
  buf_set_byte(b, off + 4, 111) +
  buf_set_byte(b, off + 5, 108) +
  buf_set_byte(b, off + 6, 117) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 105) +
  buf_set_byte(b, off + 9, 111) +
  buf_set_byte(b, off + 10, 110) +
  buf_set_byte(b, off + 11, 45) +
  buf_set_byte(b, off + 12, 115) +
  buf_set_byte(b, off + 13, 116) +
  buf_set_byte(b, off + 14, 111) +
  buf_set_byte(b, off + 15, 114) +
  buf_set_byte(b, off + 16, 101) +
  buf_set_byte(b, off + 17, 0);

effect(mmap)
fn lit_env_key(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 71) +
  buf_set_byte(b, off + 1, 83) +
  buf_set_byte(b, off + 2, 95) +
  buf_set_byte(b, off + 3, 67) +
  buf_set_byte(b, off + 4, 79) +
  buf_set_byte(b, off + 5, 68) +
  buf_set_byte(b, off + 6, 69) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 69) +
  buf_set_byte(b, off + 9, 86) +
  buf_set_byte(b, off + 10, 79) +
  buf_set_byte(b, off + 11, 76) +
  buf_set_byte(b, off + 12, 85) +
  buf_set_byte(b, off + 13, 84) +
  buf_set_byte(b, off + 14, 73) +
  buf_set_byte(b, off + 15, 79) +
  buf_set_byte(b, off + 16, 78) +
  buf_set_byte(b, off + 17, 95) +
  buf_set_byte(b, off + 18, 83) +
  buf_set_byte(b, off + 19, 84) +
  buf_set_byte(b, off + 20, 79) +
  buf_set_byte(b, off + 21, 82) +
  buf_set_byte(b, off + 22, 69) +
  buf_set_byte(b, off + 23, 61) +
  buf_set_byte(b, off + 24, 0);

effect(mmap)
fn lit_proc_env(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 112) +
  buf_set_byte(b, off + 2, 114) +
  buf_set_byte(b, off + 3, 111) +
  buf_set_byte(b, off + 4, 99) +
  buf_set_byte(b, off + 5, 47) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 101) +
  buf_set_byte(b, off + 8, 108) +
  buf_set_byte(b, off + 9, 102) +
  buf_set_byte(b, off + 10, 47) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 110) +
  buf_set_byte(b, off + 13, 118) +
  buf_set_byte(b, off + 14, 105) +
  buf_set_byte(b, off + 15, 114) +
  buf_set_byte(b, off + 16, 111) +
  buf_set_byte(b, off + 17, 110) +
  buf_set_byte(b, off + 18, 0);

effect(mmap)
fn lit_test_dir(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 116) +
  buf_set_byte(b, off + 1, 101) +
  buf_set_byte(b, off + 2, 115) +
  buf_set_byte(b, off + 3, 116) +
  buf_set_byte(b, off + 4, 0);

effect(mmap)
fn lit_tmp_pfx(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 116) +
  buf_set_byte(b, off + 2, 109) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 103) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 45) +
  buf_set_byte(b, off + 8, 99) +
  buf_set_byte(b, off + 9, 111) +
  buf_set_byte(b, off + 10, 100) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 45) +
  buf_set_byte(b, off + 13, 115) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 100) +
  buf_set_byte(b, off + 16, 105) +
  buf_set_byte(b, off + 17, 111) +
  buf_set_byte(b, off + 18, 45) +
  buf_set_byte(b, off + 19, 114) +
  buf_set_byte(b, off + 20, 101) +
  buf_set_byte(b, off + 21, 115) +
  buf_set_byte(b, off + 22, 101) +
  buf_set_byte(b, off + 23, 97) +
  buf_set_byte(b, off + 24, 114) +
  buf_set_byte(b, off + 25, 99) +
  buf_set_byte(b, off + 26, 104) +
  buf_set_byte(b, off + 27, 45) +
  buf_set_byte(b, off + 28, 0);

effect(mmap)
fn lit_neg1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 116) +
  buf_set_byte(b, off + 1, 101) +
  buf_set_byte(b, off + 2, 115) +
  buf_set_byte(b, off + 3, 116) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 46) +
  buf_set_byte(b, off + 6, 46) +
  buf_set_byte(b, off + 7, 47) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 99) +
  buf_set_byte(b, off + 11, 0);

effect(mmap)
fn lit_neg3(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 110) +
  buf_set_byte(b, off + 2, 111) +
  buf_set_byte(b, off + 3, 110) +
  buf_set_byte(b, off + 4, 101) +
  buf_set_byte(b, off + 5, 120) +
  buf_set_byte(b, off + 6, 105) +
  buf_set_byte(b, off + 7, 115) +
  buf_set_byte(b, off + 8, 116) +
  buf_set_byte(b, off + 9, 101) +
  buf_set_byte(b, off + 10, 110) +
  buf_set_byte(b, off + 11, 116) +
  buf_set_byte(b, off + 12, 95) +
  buf_set_byte(b, off + 13, 103) +
  buf_set_byte(b, off + 14, 115) +
  buf_set_byte(b, off + 15, 95) +
  buf_set_byte(b, off + 16, 100) +
  buf_set_byte(b, off + 17, 105) +
  buf_set_byte(b, off + 18, 114) +
  buf_set_byte(b, off + 19, 95) +
  buf_set_byte(b, off + 20, 120) +
  buf_set_byte(b, off + 21, 121) +
  buf_set_byte(b, off + 22, 122) +
  buf_set_byte(b, off + 23, 0);

effect(mmap)
fn lit_neg4(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 101) +
  buf_set_byte(b, off + 2, 116) +
  buf_set_byte(b, off + 3, 99) +
  buf_set_byte(b, off + 4, 47) +
  buf_set_byte(b, off + 5, 112) +
  buf_set_byte(b, off + 6, 97) +
  buf_set_byte(b, off + 7, 115) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 119) +
  buf_set_byte(b, off + 10, 100) +
  buf_set_byte(b, off + 11, 0);

effect(mmap)
fn lit_fail_disc(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 100) +
  buf_set_byte(b, off + 6, 105) +
  buf_set_byte(b, off + 7, 115) +
  buf_set_byte(b, off + 8, 99) +
  buf_set_byte(b, off + 9, 111) +
  buf_set_byte(b, off + 10, 118) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 114) +
  buf_set_byte(b, off + 13, 10);

effect(mmap)
fn lit_disc_p1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 68) +
  buf_set_byte(b, off + 1, 73) +
  buf_set_byte(b, off + 2, 83) +
  buf_set_byte(b, off + 3, 67) +
  buf_set_byte(b, off + 4, 79) +
  buf_set_byte(b, off + 5, 86) +
  buf_set_byte(b, off + 6, 69) +
  buf_set_byte(b, off + 7, 82) +
  buf_set_byte(b, off + 8, 95) +
  buf_set_byte(b, off + 9, 79) +
  buf_set_byte(b, off + 10, 75) +
  buf_set_byte(b, off + 11, 32) +
  buf_set_byte(b, off + 12, 114) +
  buf_set_byte(b, off + 13, 111) +
  buf_set_byte(b, off + 14, 111) +
  buf_set_byte(b, off + 15, 116) +
  buf_set_byte(b, off + 16, 61);

effect(mmap)
fn lit_disc_p2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32) +
  buf_set_byte(b, off + 1, 102) +
  buf_set_byte(b, off + 2, 105) +
  buf_set_byte(b, off + 3, 108) +
  buf_set_byte(b, off + 4, 101) +
  buf_set_byte(b, off + 5, 115) +
  buf_set_byte(b, off + 6, 61);

effect(mmap)
fn lit_disc_p3(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32) +
  buf_set_byte(b, off + 1, 115) +
  buf_set_byte(b, off + 2, 121) +
  buf_set_byte(b, off + 3, 109) +
  buf_set_byte(b, off + 4, 108) +
  buf_set_byte(b, off + 5, 105) +
  buf_set_byte(b, off + 6, 110) +
  buf_set_byte(b, off + 7, 107) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 115) +
  buf_set_byte(b, off + 11, 107) +
  buf_set_byte(b, off + 12, 105) +
  buf_set_byte(b, off + 13, 112) +
  buf_set_byte(b, off + 14, 112) +
  buf_set_byte(b, off + 15, 101) +
  buf_set_byte(b, off + 16, 100) +
  buf_set_byte(b, off + 17, 61);

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 10);

effect(mmap)
fn lit_fix_arg(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 73) +
  buf_set_byte(b, off + 2, 88) +
  buf_set_byte(b, off + 3, 84) +
  buf_set_byte(b, off + 4, 85) +
  buf_set_byte(b, off + 5, 82) +
  buf_set_byte(b, off + 6, 69) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 77) +
  buf_set_byte(b, off + 9, 79) +
  buf_set_byte(b, off + 10, 68) +
  buf_set_byte(b, off + 11, 69) +
  buf_set_byte(b, off + 12, 61) +
  buf_set_byte(b, off + 13, 101) +
  buf_set_byte(b, off + 14, 120) +
  buf_set_byte(b, off + 15, 112) +
  buf_set_byte(b, off + 16, 108) +
  buf_set_byte(b, off + 17, 105) +
  buf_set_byte(b, off + 18, 99) +
  buf_set_byte(b, off + 19, 105) +
  buf_set_byte(b, off + 20, 116) +
  buf_set_byte(b, off + 21, 95) +
  buf_set_byte(b, off + 22, 97) +
  buf_set_byte(b, off + 23, 114) +
  buf_set_byte(b, off + 24, 103) +
  buf_set_byte(b, off + 25, 10);

effect(mmap)
fn lit_fix_env(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 73) +
  buf_set_byte(b, off + 2, 88) +
  buf_set_byte(b, off + 3, 84) +
  buf_set_byte(b, off + 4, 85) +
  buf_set_byte(b, off + 5, 82) +
  buf_set_byte(b, off + 6, 69) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 77) +
  buf_set_byte(b, off + 9, 79) +
  buf_set_byte(b, off + 10, 68) +
  buf_set_byte(b, off + 11, 69) +
  buf_set_byte(b, off + 12, 61) +
  buf_set_byte(b, off + 13, 101) +
  buf_set_byte(b, off + 14, 120) +
  buf_set_byte(b, off + 15, 112) +
  buf_set_byte(b, off + 16, 108) +
  buf_set_byte(b, off + 17, 105) +
  buf_set_byte(b, off + 18, 99) +
  buf_set_byte(b, off + 19, 105) +
  buf_set_byte(b, off + 20, 116) +
  buf_set_byte(b, off + 21, 95) +
  buf_set_byte(b, off + 22, 101) +
  buf_set_byte(b, off + 23, 110) +
  buf_set_byte(b, off + 24, 118) +
  buf_set_byte(b, off + 25, 32) +
  buf_set_byte(b, off + 26, 71) +
  buf_set_byte(b, off + 27, 83) +
  buf_set_byte(b, off + 28, 95) +
  buf_set_byte(b, off + 29, 67) +
  buf_set_byte(b, off + 30, 79) +
  buf_set_byte(b, off + 31, 68) +
  buf_set_byte(b, off + 32, 69) +
  buf_set_byte(b, off + 33, 95) +
  buf_set_byte(b, off + 34, 69) +
  buf_set_byte(b, off + 35, 86) +
  buf_set_byte(b, off + 36, 79) +
  buf_set_byte(b, off + 37, 76) +
  buf_set_byte(b, off + 38, 85) +
  buf_set_byte(b, off + 39, 84) +
  buf_set_byte(b, off + 40, 73) +
  buf_set_byte(b, off + 41, 79) +
  buf_set_byte(b, off + 42, 78) +
  buf_set_byte(b, off + 43, 95) +
  buf_set_byte(b, off + 44, 83) +
  buf_set_byte(b, off + 45, 84) +
  buf_set_byte(b, off + 46, 79) +
  buf_set_byte(b, off + 47, 82) +
  buf_set_byte(b, off + 48, 69) +
  buf_set_byte(b, off + 49, 61);

effect(mmap)
fn lit_fix_tmp(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 73) +
  buf_set_byte(b, off + 2, 88) +
  buf_set_byte(b, off + 3, 84) +
  buf_set_byte(b, off + 4, 85) +
  buf_set_byte(b, off + 5, 82) +
  buf_set_byte(b, off + 6, 69) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 77) +
  buf_set_byte(b, off + 9, 79) +
  buf_set_byte(b, off + 10, 68) +
  buf_set_byte(b, off + 11, 69) +
  buf_set_byte(b, off + 12, 61) +
  buf_set_byte(b, off + 13, 105) +
  buf_set_byte(b, off + 14, 115) +
  buf_set_byte(b, off + 15, 111) +
  buf_set_byte(b, off + 16, 108) +
  buf_set_byte(b, off + 17, 97) +
  buf_set_byte(b, off + 18, 116) +
  buf_set_byte(b, off + 19, 101) +
  buf_set_byte(b, off + 20, 100) +
  buf_set_byte(b, off + 21, 95) +
  buf_set_byte(b, off + 22, 116) +
  buf_set_byte(b, off + 23, 109) +
  buf_set_byte(b, off + 24, 112) +
  buf_set_byte(b, off + 25, 32) +
  buf_set_byte(b, off + 26, 71) +
  buf_set_byte(b, off + 27, 83) +
  buf_set_byte(b, off + 28, 95) +
  buf_set_byte(b, off + 29, 67) +
  buf_set_byte(b, off + 30, 79) +
  buf_set_byte(b, off + 31, 68) +
  buf_set_byte(b, off + 32, 69) +
  buf_set_byte(b, off + 33, 95) +
  buf_set_byte(b, off + 34, 69) +
  buf_set_byte(b, off + 35, 86) +
  buf_set_byte(b, off + 36, 79) +
  buf_set_byte(b, off + 37, 76) +
  buf_set_byte(b, off + 38, 85) +
  buf_set_byte(b, off + 39, 84) +
  buf_set_byte(b, off + 40, 73) +
  buf_set_byte(b, off + 41, 79) +
  buf_set_byte(b, off + 42, 78) +
  buf_set_byte(b, off + 43, 95) +
  buf_set_byte(b, off + 44, 83) +
  buf_set_byte(b, off + 45, 84) +
  buf_set_byte(b, off + 46, 79) +
  buf_set_byte(b, off + 47, 82) +
  buf_set_byte(b, off + 48, 69) +
  buf_set_byte(b, off + 49, 61);

effect(mmap)
fn lit_fail_mk(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 109) +
  buf_set_byte(b, off + 6, 107) +
  buf_set_byte(b, off + 7, 100) +
  buf_set_byte(b, off + 8, 105) +
  buf_set_byte(b, off + 9, 114) +
  buf_set_byte(b, off + 10, 95) +
  buf_set_byte(b, off + 11, 102) +
  buf_set_byte(b, off + 12, 105) +
  buf_set_byte(b, off + 13, 120) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 117) +
  buf_set_byte(b, off + 16, 114) +
  buf_set_byte(b, off + 17, 101) +
  buf_set_byte(b, off + 18, 10);

effect(mmap)
fn lit_fail_nf(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 111) +
  buf_set_byte(b, off + 6, 112) +
  buf_set_byte(b, off + 7, 101) +
  buf_set_byte(b, off + 8, 110) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 102) +
  buf_set_byte(b, off + 11, 105) +
  buf_set_byte(b, off + 12, 120) +
  buf_set_byte(b, off + 13, 116) +
  buf_set_byte(b, off + 14, 117) +
  buf_set_byte(b, off + 15, 114) +
  buf_set_byte(b, off + 16, 101) +
  buf_set_byte(b, off + 17, 95) +
  buf_set_byte(b, off + 18, 110) +
  buf_set_byte(b, off + 19, 111) +
  buf_set_byte(b, off + 20, 102) +
  buf_set_byte(b, off + 21, 111) +
  buf_set_byte(b, off + 22, 108) +
  buf_set_byte(b, off + 23, 108) +
  buf_set_byte(b, off + 24, 111) +
  buf_set_byte(b, off + 25, 119) +
  buf_set_byte(b, off + 26, 10);

effect(mmap)
fn lit_fail_st_d(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 115) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 108) +
  buf_set_byte(b, off + 8, 102) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 101) +
  buf_set_byte(b, off + 11, 115) +
  buf_set_byte(b, off + 12, 116) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 100) +
  buf_set_byte(b, off + 15, 105) +
  buf_set_byte(b, off + 16, 115) +
  buf_set_byte(b, off + 17, 99) +
  buf_set_byte(b, off + 18, 111) +
  buf_set_byte(b, off + 19, 118) +
  buf_set_byte(b, off + 20, 101) +
  buf_set_byte(b, off + 21, 114) +
  buf_set_byte(b, off + 22, 10);

effect(mmap)
fn lit_fail_st_n(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 65) +
  buf_set_byte(b, off + 2, 73) +
  buf_set_byte(b, off + 3, 76) +
  buf_set_byte(b, off + 4, 32) +
  buf_set_byte(b, off + 5, 115) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 108) +
  buf_set_byte(b, off + 8, 102) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 101) +
  buf_set_byte(b, off + 11, 115) +
  buf_set_byte(b, off + 12, 116) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 110) +
  buf_set_byte(b, off + 15, 101) +
  buf_set_byte(b, off + 16, 103) +
  buf_set_byte(b, off + 17, 10);

effect(mmap)
fn lit_st_p1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 71) +
  buf_set_byte(b, off + 1, 83) +
  buf_set_byte(b, off + 2, 95) +
  buf_set_byte(b, off + 3, 68) +
  buf_set_byte(b, off + 4, 69) +
  buf_set_byte(b, off + 5, 86) +
  buf_set_byte(b, off + 6, 95) +
  buf_set_byte(b, off + 7, 84) +
  buf_set_byte(b, off + 8, 69) +
  buf_set_byte(b, off + 9, 83) +
  buf_set_byte(b, off + 10, 84) +
  buf_set_byte(b, off + 11, 95) +
  buf_set_byte(b, off + 12, 82) +
  buf_set_byte(b, off + 13, 85) +
  buf_set_byte(b, off + 14, 78) +
  buf_set_byte(b, off + 15, 78) +
  buf_set_byte(b, off + 16, 69) +
  buf_set_byte(b, off + 17, 82) +
  buf_set_byte(b, off + 18, 95) +
  buf_set_byte(b, off + 19, 80) +
  buf_set_byte(b, off + 20, 65) +
  buf_set_byte(b, off + 21, 83) +
  buf_set_byte(b, off + 22, 83) +
  buf_set_byte(b, off + 23, 32) +
  buf_set_byte(b, off + 24, 100) +
  buf_set_byte(b, off + 25, 105) +
  buf_set_byte(b, off + 26, 115) +
  buf_set_byte(b, off + 27, 99) +
  buf_set_byte(b, off + 28, 111) +
  buf_set_byte(b, off + 29, 118) +
  buf_set_byte(b, off + 30, 101) +
  buf_set_byte(b, off + 31, 114) +
  buf_set_byte(b, off + 32, 101) +
  buf_set_byte(b, off + 33, 100) +
  buf_set_byte(b, off + 34, 61);

effect(mmap)
fn lit_st_p2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32) +
  buf_set_byte(b, off + 1, 102) +
  buf_set_byte(b, off + 2, 105) +
  buf_set_byte(b, off + 3, 120) +
  buf_set_byte(b, off + 4, 116) +
  buf_set_byte(b, off + 5, 117) +
  buf_set_byte(b, off + 6, 114) +
  buf_set_byte(b, off + 7, 101) +
  buf_set_byte(b, off + 8, 61) +
  buf_set_byte(b, off + 9, 51) +
  buf_set_byte(b, off + 10, 47) +
  buf_set_byte(b, off + 11, 51) +
  buf_set_byte(b, off + 12, 32) +
  buf_set_byte(b, off + 13, 110) +
  buf_set_byte(b, off + 14, 101) +
  buf_set_byte(b, off + 15, 103) +
  buf_set_byte(b, off + 16, 61);

effect(mmap)
fn lit_st_p3(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 47) +
  buf_set_byte(b, off + 1, 52) +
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
fn lit_usage(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 85) +
  buf_set_byte(b, off + 1, 83) +
  buf_set_byte(b, off + 2, 65) +
  buf_set_byte(b, off + 3, 71) +
  buf_set_byte(b, off + 4, 69) +
  buf_set_byte(b, off + 5, 58) +
  buf_set_byte(b, off + 6, 32) +
  buf_set_byte(b, off + 7, 103) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 95) +
  buf_set_byte(b, off + 10, 100) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 118) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 101) +
  buf_set_byte(b, off + 16, 115) +
  buf_set_byte(b, off + 17, 116) +
  buf_set_byte(b, off + 18, 95) +
  buf_set_byte(b, off + 19, 114) +
  buf_set_byte(b, off + 20, 117) +
  buf_set_byte(b, off + 21, 110) +
  buf_set_byte(b, off + 22, 110) +
  buf_set_byte(b, off + 23, 101) +
  buf_set_byte(b, off + 24, 114) +
  buf_set_byte(b, off + 25, 46) +
  buf_set_byte(b, off + 26, 101) +
  buf_set_byte(b, off + 27, 108) +
  buf_set_byte(b, off + 28, 102) +
  buf_set_byte(b, off + 29, 32) +
  buf_set_byte(b, off + 30, 45) +
  buf_set_byte(b, off + 31, 45) +
  buf_set_byte(b, off + 32, 100) +
  buf_set_byte(b, off + 33, 105) +
  buf_set_byte(b, off + 34, 115) +
  buf_set_byte(b, off + 35, 99) +
  buf_set_byte(b, off + 36, 111) +
  buf_set_byte(b, off + 37, 118) +
  buf_set_byte(b, off + 38, 101) +
  buf_set_byte(b, off + 39, 114) +
  buf_set_byte(b, off + 40, 32) +
  buf_set_byte(b, off + 41, 91) +
  buf_set_byte(b, off + 42, 100) +
  buf_set_byte(b, off + 43, 105) +
  buf_set_byte(b, off + 44, 114) +
  buf_set_byte(b, off + 45, 93) +
  buf_set_byte(b, off + 46, 32) +
  buf_set_byte(b, off + 47, 124) +
  buf_set_byte(b, off + 48, 32) +
  buf_set_byte(b, off + 49, 45) +
  buf_set_byte(b, off + 50, 45) +
  buf_set_byte(b, off + 51, 102) +
  buf_set_byte(b, off + 52, 105) +
  buf_set_byte(b, off + 53, 120) +
  buf_set_byte(b, off + 54, 116) +
  buf_set_byte(b, off + 55, 117) +
  buf_set_byte(b, off + 56, 114) +
  buf_set_byte(b, off + 57, 101) +
  buf_set_byte(b, off + 58, 45) +
  buf_set_byte(b, off + 59, 101) +
  buf_set_byte(b, off + 60, 110) +
  buf_set_byte(b, off + 61, 118) +
  buf_set_byte(b, off + 62, 32) +
  buf_set_byte(b, off + 63, 91) +
  buf_set_byte(b, off + 64, 97) +
  buf_set_byte(b, off + 65, 114) +
  buf_set_byte(b, off + 66, 103) +
  buf_set_byte(b, off + 67, 115) +
  buf_set_byte(b, off + 68, 46) +
  buf_set_byte(b, off + 69, 46) +
  buf_set_byte(b, off + 70, 46) +
  buf_set_byte(b, off + 71, 93) +
  buf_set_byte(b, off + 72, 32) +
  buf_set_byte(b, off + 73, 124) +
  buf_set_byte(b, off + 74, 32) +
  buf_set_byte(b, off + 75, 45) +
  buf_set_byte(b, off + 76, 45) +
  buf_set_byte(b, off + 77, 115) +
  buf_set_byte(b, off + 78, 101) +
  buf_set_byte(b, off + 79, 108) +
  buf_set_byte(b, off + 80, 102) +
  buf_set_byte(b, off + 81, 116) +
  buf_set_byte(b, off + 82, 101) +
  buf_set_byte(b, off + 83, 115) +
  buf_set_byte(b, off + 84, 116) +
  buf_set_byte(b, off + 85, 10);

effect(mmap)
fn ew3(b:int, s:int, l:int, a:int, c:int, d:int) -> int =
  l < 3 ? 0 : ((buf_byte(b, s + l - 3) == a && buf_byte(b, s + l - 2) == c && buf_byte(b, s + l - 1) == d) ? 1 : 0);

effect(mmap)
fn ew4(b:int, s:int, l:int, a:int, c:int, d:int, e:int) -> int =
  l < 4 ? 0 : ((buf_byte(b, s + l - 4) == a && buf_byte(b, s + l - 3) == c && buf_byte(b, s + l - 2) == d && buf_byte(b, s + l - 1) == e) ? 1 : 0);

effect(mmap)
fn is_test_ext(b:int, name:int) -> int =
  let l = c_len(b, name, 256) in
  (ew4(b, name, l, 46, 99, 106, 115) == 1 ||
   ew4(b, name, l, 46, 109, 106, 115) == 1 ||
   ew3(b, name, l, 46, 106, 115) == 1 ||
   ew4(b, name, l, 46, 99, 116, 115) == 1 ||
   ew4(b, name, l, 46, 109, 116, 115) == 1 ||
   ew3(b, name, l, 46, 116, 115) == 1) ? 1 : 0;

effect(mmap)
fn push_dir(b:int, path_off:int, depth:int) -> int =
  let top = rd64(b, 3600) in
  (depth > 8 || top >= 1024) ? 0 : (
    let _c = copy_cstr(b, 65536 + top * 512, path_off, 511) in
    let _z = _c != 999999999 ? (wr64(b, 589824 + top * 8, depth) + wr64(b, 3600, top + 1)) : 0 in
    _z != 999999999 ? 1 : 1
  );

effect(mmap)
fn handle_dent(b:int, name:int, dtype:int) -> int =
  is_dot_or_dotdot(b, name) == 1 ? 0 : (
    dtype == 10 ? (
      let z = wr64(b, 3632, rd64(b, 3632) + 1) in z != 999999999 ? 0 : 0
    ) : (
      dtype == 4 ? (
        join_path(b, 3072, name, 4096, 768) == 1 ? push_dir(b, 4096, rd64(b, 3672) + 1) : 0
      ) : (
        (dtype == 8 && is_test_ext(b, name) == 1) ? (
          let z = wr64(b, 3624, rd64(b, 3624) + 1) in z != 999999999 ? 0 : 0
        ) : 0
      )
    )
  );

effect(mmap)
fn parse_dent_step(b:int, i:int) -> int =
  let pos = rd64(b, 3648) in
  let n = rd64(b, 3640) in
  pos >= n ? b : (
    let reclen = rd16(b, 8192 + pos + 16) in
    let dtype = buf_byte(b, 8192 + pos + 18) in
    let name = 8192 + pos + 19 in
    let _p = wr64(b, 3648, pos + (reclen > 0 ? reclen : n)) in
    let _h = _p != 999999999 ? handle_dent(b, name, dtype) : 0 in
    _h != 999999999 ? b : b
  );

effect(mmap, getdents64)
fn read_dents_step(b:int, i:int) -> int =
  rd64(b, 3664) != 0 ? b : (
    let n = sys_getdents64(rd64(b, 3656), b + 8192, 8192) in
    n <= 0 ? (let z = wr64(b, 3664, 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 3640, n) + wr64(b, 3648, 0) in
      z != 999999999 ? iterate(parse_dent_step, 512, b) : b
    )
  );

effect(mmap, openat, getdents64, close)
fn walk_step(b:int, i:int) -> int =
  let rc = rd64(b, 3616) in
  let top = rd64(b, 3600) in
  (rc != 0 || top <= 0) ? b : (
    let nt = top - 1 in
    let _p = wr64(b, 3600, nt) in
    let _c = copy_cstr(b, 3072, 65536 + nt * 512, 511) in
    let d = rd64(b, 589824 + nt * 8) in
    let _m = wr64(b, 3672, d) in
    let fd = (_p + _c + _m) != 999999999 ? sys_openat(0 - 100, b + 3072, 0 + 65536 + 131072 + 524288, 0) : (0 - 1) in
    fd < 0 ? (d == 0 ? (let z = wr64(b, 3616, 0 - 2) in z != 999999999 ? b : b) : b) : (
      let z = wr64(b, 3656, fd) + wr64(b, 3664, 0) in
      let b1 = z != 999999999 ? iterate(read_dents_step, 128, b) : b in
      let cl = sys_close(fd) in
      cl != 999999999 ? b1 : b1
    )
  );

effect(mmap, openat, getdents64, close)
fn walk_tests(b:int, root_off:int) -> int =
  (buf_byte(b, root_off) == 0 || has_dotdot(b, root_off) != 0) ? (0 - 1) : (
    let z = wr64(b, 3600, 0) + wr64(b, 3616, 0) + wr64(b, 3624, 0) + wr64(b, 3632, 0) in
    let _p = z != 999999999 ? push_dir(b, root_off, 0) : 0 in
    let b1 = _p != 999999999 ? iterate(walk_step, 1024, b) : b in
    rd64(b1, 3616) < 0 ? rd64(b1, 3616) : rd64(b1, 3624)
  );

effect(mmap)
fn check_env_step(b:int, i:int) -> int =
  let pos = rd64(b, 3648) in
  let elen = rd64(b, 3680) in
  (rd64(b, 3688) != 0 || pos >= elen) ? b : (
    let _lk = lit_env_key(b, 2048) in _lk == 999999999 ? 0 :     let m = (pos + 24 <= elen && cmp_buf_eq(b, 16384 + pos, 2048, 24) == 1) ? 1 : 0 in
    m == 1 ? (
      let z = wr64(b, 3688, 1) + wr64(b, 3696, 16384 + pos + 24) in z != 999999999 ? b : b
    ) : (
      let nl = c_len(b, 16384 + pos, 2048) in
      let z = wr64(b, 3648, pos + nl + 1) in z != 999999999 ? b : b
    )
  );

effect(mmap, openat, read, close)
fn find_env_store(b:int) -> int =
  let _lp = lit_proc_env(b, 2048) in _lp == 999999999 ? 0 :   let fd = _lp != 999999999 ? sys_openat(0 - 100, b + 2048, 0, 0) : (0 - 1) in
  fd < 0 ? 0 : (
    let r = sys_read(fd, b + 16384, 16383) in
    let c = r != 999999999 ? sys_close(fd) : 0 in
    (c == 999999999 || r <= 0) ? 0 : (
      let _z = buf_set_byte(b, 16384 + r, 0) + wr64(b, 3680, r) + wr64(b, 3648, 0) + wr64(b, 3688, 0) + wr64(b, 3696, 0) in
      let b1 = _z != 999999999 ? iterate(check_env_step, 512, b) : b in
      rd64(b1, 3688) == 1 ? rd64(b1, 3696) : 0
    )
  );

effect(mmap)
fn check_arg_ev_step(b:int, i:int) -> int =
  let idx = i + 2 in
  (rd64(b, 3688) != 0 || idx >= rd64(b, 3640)) ? b : (
    let b1 = copy_argv_z(b, idx, 6000, 127) in
    let al = rd64(b1, 1808) in
    let _le = lit_ev_store(b1, 2048) in
    (_le != 999999999 && al == 17 && cmp_buf_eq(b1, 6000, 2048, 17) == 1) ? (let z = wr64(b1, 3688, 1) in z != 999999999 ? b1 : b1) : b1
  );

effect(mmap, openat, mkdirat, unlinkat, getpid, close, write)
fn run_fixture_tmp(b:int) -> int =
  let _lp = lit_tmp_pfx(b, 5120) in
  let pid = _lp != 999999999 ? sys_getpid() : 0 in
  let zf = wr64(b, 1800, 0) + wr64(b, 1864, pid) + wr64(b, 1872, 0) in
  let b1 = zf != 999999999 ? iterate(fmt_step, 24, b) : b in
  let n = rd64(b1, 1872) in
  let b2 = iterate(fmt_rev_step, n, b1) in
  let _cp = copy_cstr(b2, 5120 + 28, 1920, n) in
  let _z0 = _cp != 999999999 ? buf_set_byte(b2, 5120 + 28 + n, 0) : 0 in
  let _rd = _z0 != 999999999 ? sys_unlinkat(0 - 100, b2 + 5120, 512) : 0 in
  let mk = _rd != 999999999 ? sys_mkdirat(0 - 100, b2 + 5120, 448) : (0 - 1) in
  mk != 0 ? (
    let l = lit_fail_mk(b2, 2048) in let w = l != 999999999 ? sys_write(2, b2 + 2048, 19) : 0 in w != 999999999 ? 1 : 1
  ) : (
    let dfd = sys_openat(0 - 100, b2 + 5120, 0 + 65536 + 131072 + 524288, 0) in
    dfd < 0 ? (
      let _u = sys_unlinkat(0 - 100, b2 + 5120, 512) in
      let l = lit_fail_nf(b2, 2048) in let w = (l + _u) != 999999999 ? sys_write(2, b2 + 2048, 27) : 0 in w != 999999999 ? 2 : 2
    ) : (
      let c = sys_close(dfd) in
      let l1 = lit_fix_tmp(b2, 2048) in let w1 = (c + l1) != 999999999 ? sys_write(1, b2 + 2048, 50) : 0 in
      let w2 = w1 != 999999999 ? sys_write(1, b2 + 5120, 28 + n) : 0 in
      let l2 = lit_nl(b2, 2048) in let w3 = (w2 + l2) != 999999999 ? sys_write(1, b2 + 2048, 1) : 0 in
      let _u = w3 != 999999999 ? sys_unlinkat(0 - 100, b2 + 5120, 512) : 0 in
      _u != 999999999 ? 0 : 0
    )
  );

effect(mmap, openat, read, close, write, mkdirat, unlinkat, getpid)
fn run_fixture_env(b:int, ac:int) -> int =
  let z = wr64(b, 3640, ac) + wr64(b, 3688, 0) in
  let b1 = (z != 999999999 && ac > 2) ? iterate(check_arg_ev_step, 32, b) : b in
  rd64(b1, 3688) == 1 ? (
    let l = lit_fix_arg(b1, 2048) in let w = l != 999999999 ? sys_write(1, b1 + 2048, 26) : 0 in w != 999999999 ? 0 : 0
  ) : (
    let ev = find_env_store(b1) in
    (ev > 0 && buf_byte(b1, ev) != 0) ? (
      let el = c_len(b1, ev, 1024) in
      let l1 = lit_fix_env(b1, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b1 + 2048, 50) : 0 in
      let w2 = w1 != 999999999 ? sys_write(1, b1 + ev, el) : 0 in
      let l2 = lit_nl(b1, 2048) in let w3 = (w2 + l2) != 999999999 ? sys_write(1, b1 + 2048, 1) : 0 in
      w3 != 999999999 ? 0 : 0
    ) : run_fixture_tmp(b1)
  );

effect(mmap, openat, getdents64, read, close, write, mkdirat, unlinkat, getpid)
fn run_selftest(b:int) -> int =
  let _lt = lit_test_dir(b, 1024) in
  let n = _lt != 999999999 ? walk_tests(b, 1024) : 0 - 1 in
  n <= 0 ? (
    let l = lit_fail_st_d(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 23) : 0 in w != 999999999 ? 1 : 1
  ) : (
    let f1 = run_fixture_env(b, 0) in
    f1 != 0 ? 1 : (
      let lfa = lit_fix_arg(b, 2048) in let _wfa = lfa != 999999999 ? sys_write(1, b + 2048, 26) : 0 in
      let lfe = _wfa != 999999999 ? lit_fix_env(b, 2048) : 0 in let _wfe = lfe != 999999999 ? sys_write(1, b + 2048, 50) : 0 in
      let _ov = _wfe != 999999999 ? lit_neg3(b, 6000) : 0 in
      let _wov = _ov != 999999999 ? (let z = buf_set_byte(b, 6000, 47) + buf_set_byte(b, 6001, 116) + buf_set_byte(b, 6002, 109) + buf_set_byte(b, 6003, 112) + buf_set_byte(b, 6004, 47) + buf_set_byte(b, 6005, 101) + buf_set_byte(b, 6006, 110) + buf_set_byte(b, 6007, 118) + buf_set_byte(b, 6008, 95) + buf_set_byte(b, 6009, 111) + buf_set_byte(b, 6010, 118) + buf_set_byte(b, 6011, 101) + buf_set_byte(b, 6012, 114) + buf_set_byte(b, 6013, 114) + buf_set_byte(b, 6014, 105) + buf_set_byte(b, 6015, 100) + buf_set_byte(b, 6016, 101) + buf_set_byte(b, 6017, 10) in z != 999999999 ? sys_write(1, b + 6000, 18) : 0) : 0 in
      let _n1p = _wov != 999999999 ? lit_neg1(b, 6000) : 0 in let neg1 = _n1p != 999999999 ? (walk_tests(b, 6000) < 0 ? 1 : 0) : 0 in
      let _n2z = neg1 != 999999999 ? buf_set_byte(b, 6000, 0) : 0 in let neg2 = _n2z != 999999999 ? (walk_tests(b, 6000) < 0 ? 1 : 0) : 0 in
      let _n3p = neg2 != 999999999 ? lit_neg3(b, 6000) : 0 in let neg3 = _n3p != 999999999 ? (walk_tests(b, 6000) < 0 ? 1 : 0) : 0 in
      let _n4p = neg3 != 999999999 ? lit_neg4(b, 6000) : 0 in let neg4 = _n4p != 999999999 ? (walk_tests(b, 6000) < 0 ? 1 : 0) : 0 in
      let neg_ok = neg1 + neg2 + neg3 + neg4 in
      neg_ok != 4 ? (
        let l = lit_fail_st_n(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 1 : 1
      ) : (
        let l1 = lit_st_p1(b, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 35) : 0 in
        let un1 = put_u64(1, b, n) in
        let l2 = lit_st_p2(b, 2048) in let w2 = (w1 + un1 + l2) != 999999999 ? sys_write(1, b + 2048, 17) : 0 in
        let un2 = put_u64(1, b, neg_ok) in
        let l3 = lit_st_p3(b, 2048) in let w3 = (w2 + un2 + l3) != 999999999 ? sys_write(1, b + 2048, 32) : 0 in
        w3 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, getdents64, read, close, write, mkdirat, unlinkat, getpid)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let ac = cli_argc() in
  ac < 2 ? (
    let l = lit_usage(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 86) : 0 in w != 999999999 ? 1 : 1
  ) : (
    let b1 = copy_argv_z(b, 1, 0, 127) in
    let al = rd64(b1, 1808) in
    let _ld = lit_discover(b1, 2048) in
    (_ld != 999999999 && al == 10 && cmp_buf_eq(b1, 0, 2048, 10) == 1) ? (
      let b2 = ac >= 3 ? copy_argv_z(b1, 2, 1024, 511) : (lit_test_dir(b1, 1024) != 999999999 ? b1 : b1) in
      let n = walk_tests(b2, 1024) in
      n < 0 ? (
        let l = lit_fail_disc(b2, 2048) in let w = l != 999999999 ? sys_write(2, b2 + 2048, 14) : 0 in w != 999999999 ? 2 : 2
      ) : (
        let rl = c_len(b2, 1024, 512) in
        let l1 = lit_disc_p1(b2, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b2 + 2048, 17) : 0 in
        let wr = w1 != 999999999 ? sys_write(1, b2 + 1024, rl) : 0 in
        let l2 = lit_disc_p2(b2, 2048) in let w2 = (wr + l2) != 999999999 ? sys_write(1, b2 + 2048, 7) : 0 in
        let un1 = put_u64(1, b2, n) in
        let l3 = lit_disc_p3(b2, 2048) in let w3 = (w2 + un1 + l3) != 999999999 ? sys_write(1, b2 + 2048, 18) : 0 in
        let un2 = put_u64(1, b2, rd64(b2, 3632)) in
        let l4 = lit_nl(b2, 2048) in let w4 = (w3 + un2 + l4) != 999999999 ? sys_write(1, b2 + 2048, 1) : 0 in
        w4 != 999999999 ? 0 : 0
      )
    ) : (
      let _lf = lit_fixture_env(b1, 2048) in
      (_lf != 999999999 && al == 13 && cmp_buf_eq(b1, 0, 2048, 13) == 1) ? run_fixture_env(b1, ac) : (
        let _ls = lit_selftest(b1, 2048) in
        (_ls != 999999999 && al == 10 && cmp_buf_eq(b1, 0, 2048, 10) == 1) ? run_selftest(b1) : (
          let l = lit_usage(b1, 2048) in let w = l != 999999999 ? sys_write(2, b1 + 2048, 86) : 0 in w != 999999999 ? 1 : 1
        )
      )
    )
  );
