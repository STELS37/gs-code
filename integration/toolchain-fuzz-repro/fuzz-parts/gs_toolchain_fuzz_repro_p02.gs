fn step_rev_u(b:int, i:int) -> int =
  let n = ls(b, 41) in
  let z = i >= n / 2 ? 0 : (
    let a = ld8(b, 21920 + i), c = ld8(b, 21920 + (n - 1 - i)) in
    st8(b, 21920 + i, c) + st8(b, 21920 + (n - 1 - i), a)
  ) in z != 999999999 ? b : b;
effect(write) fn put_u(b:int, v:int) -> int =
  let z = ss(b, 40, v) + ss(b, 41, 0) in
  let z1 = z != 999999999 ? iterate(step_fmt_u, 20, b) : 0 in
  let z2 = z1 != 999999999 ? iterate(step_rev_u, 10, b) : 0 in
  z2 != 999999999 ? fx_write(1, b + 21920, ls(b, 41)) : 0;

effect(read) fn step_ph(b:int, i:int) -> int =
  let z = (i >= ls(b, 18) || ls(b, 19) != 0) ? 0 : (
    let nr = fx_read(ls(b, 13), b + 21824, ls(b, 17)) in
    nr != ls(b, 17) ? ss(b, 19, 1) :
    let pt = rd32(b, 21824) in
    (pt == 2 || pt == 3) ? ss(b, 19, 1) : 0
  ) in z != 999999999 ? b : b;

effect(openat, read, close, fstat) fn check_elf_hyg(b:int, path_off:int) -> int =
  let fd = fx_open_ro_nf(b + path_off) in
  fd < 0 ? 0 :
  let z0 = iterate(step_zero_stat, 144, b) in
  let fsr = z0 != 999999999 ? fx_fstat(fd, b + 21600) : (0 - 1) in
  let mode = rd32(b, 21600 + 24), fsz = rd64(b, 21600 + 48) in
  (fsr < 0 || (mode & 61440) != 32768 || fsz < 64) ? (fx_close(fd) != 999999999 ? 0 : 0) :
  let nr = fx_read(fd, b + 21760, 64) in
  (nr != 64 || ld8(b, 21760) != 127 || ld8(b, 21760 + 1) != 69 || ld8(b, 21760 + 2) != 76 || ld8(b, 21760 + 3) != 70 || ld8(b, 21760 + 4) != 2 || ld8(b, 21760 + 5) != 1 || rd16(b, 21760 + 18) != 62) ? (fx_close(fd) != 999999999 ? 0 : 0) :
  let e_phoff = rd64(b, 21760 + 32), e_phentsize = rd16(b, 21760 + 54), e_phnum = rd16(b, 21760 + 56) in
  (e_phentsize < 56 || e_phnum == 0 || e_phnum > 64 || e_phoff + e_phentsize * e_phnum > fsz) ? (fx_close(fd) != 999999999 ? 0 : 0) :
  let sk = fx_lseek(fd, e_phoff) in
  sk < 0 ? (fx_close(fd) != 999999999 ? 0 : 0) :
  let z1 = ss(b, 13, fd) + ss(b, 17, e_phentsize) + ss(b, 18, e_phnum) + ss(b, 19, 0) in
  let z2 = z1 != 999999999 ? iterate(step_ph, 64, b) : 0 in
  let cl = z2 != 999999999 ? fx_close(fd) : 0 in
  (cl != 999999999 && ls(b, 19) == 0) ? 1 : 0;

effect(openat, read, write, close, fstat) fn check_one_hyg(b:int, rel_off:int) -> int =
  st_join(b, 19456, 16384, rel_off) != 1 ? 0 :
  check_elf_hyg(b, 19456) == 1 ? 1 :
  ((w_fail_hyg(b, 2) + put_z(b, 2, 0 + rel_off) + w_nl(b, 2)) != 999999999 ? 0 : 0);

effect(openat, read, write, close, fstat) fn check_all_hyg(b:int) -> int = let h0 = check_one_hyg(b, 494) in let h1 = check_one_hyg(b, 528) in let h2 = check_one_hyg(b, 879) in let h3 = check_one_hyg(b, 935) in let h4 = check_one_hyg(b, 992) in let h5 = check_one_hyg(b, 1038) in let h6 = check_one_hyg(b, 1086) in let h7 = check_one_hyg(b, 1135) in let h8 = check_one_hyg(b, 1182) in let h9 = check_one_hyg(b, 1225) in let h10 = check_one_hyg(b, 439) in let h11 = check_one_hyg(b, 1261) in let h12 = check_one_hyg(b, 1334) in let h13 = check_one_hyg(b, 1405) in let h14 = check_one_hyg(b, 1466) in let h15 = check_one_hyg(b, 1531) in let h16 = check_one_hyg(b, 1594) in let h17 = check_one_hyg(b, 1677) in let h18 = check_one_hyg(b, 1754) in let h19 = check_one_hyg(b, 1839) in h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8 + h9 + h10 + h11 + h12 + h13 + h14 + h15 + h16 + h17 + h18 + h19;

effect(openat, read, write, close, proc, exit_group) fn run_cmd_cap(b:int, cwd_off:int, exe_off:int, out_off:int, cap_off:int) -> int =
  let cfd = fx_open_cap(b + cap_off) in
  cfd < 0 ? 0 :
  let pid = fx_fork() in
  pid < 0 ? (fx_close(cfd) != 999999999 ? 0 : 0) :
  pid == 0 ? (
    let d1 = fx_dup2(cfd, 1) in
    let d2 = d1 != 999999999 ? fx_dup2(cfd, 2) : 0 in
    let cl = d2 != 999999999 ? fx_close(cfd) : 0 in
    let ch = cl != 999999999 ? fx_chdir(b + cwd_off) : (0 - 1) in
    ch < 0 ? fx_exit(125) :
    let ex = fx_execve(b + exe_off, b + 21504, b + 21568) in
    ex != 999999999 ? fx_exit(127) : fx_exit(127)
  ) :
  let clp = fx_close(cfd) in
  let z0 = clp != 999999999 ? wr64(b, 21888, 0) : 0 in
  let wr = z0 != 999999999 ? fx_wait4(pid, b + 21888) : (0 - 1) in
  let st = rd32(b, 21888) in
  let rfd = wr >= 0 ? fx_open_ro_nf(b + cap_off) : (0 - 1) in
  let nr = rfd >= 0 ? fx_read(rfd, b + out_off, 4096) : 0 in
  let cl2 = rfd >= 0 ? fx_close(rfd) : 0 in
  let unl = cl2 != 999999999 ? fx_unlink(b + cap_off) : 0 in
  unl == 999999999 ? 0 :
  wr < 0 ? 0 :
  let sig = st & 127 in
  let z1 = ss(b, 20, sig == 0 ? ((st >> 8) & 255) : (0 - 1)) + ss(b, 21, sig != 0 ? 1 : 0) + ss(b, 22, nr > 0 ? nr : 0) in
  z1 != 999999999 ? 1 : 0;

effect(openat, read, write, close, proc, exit_group) fn test_cross_cwd(b:int, exe_off:int, expect_zero:int, lbl_off:int) -> int =
  let ok1 = run_cmd_cap(b, 575, exe_off, 22016, 613) in
  let ra_rc = ls(b, 20), ra_sig = ls(b, 21), ra_len = ls(b, 22) in
  let ok2 = ok1 == 1 ? run_cmd_cap(b, 594, exe_off, 26112, 639) : 0 in
  let rb_rc = ls(b, 20), rb_sig = ls(b, 21), rb_len = ls(b, 22) in
  (ok1 != 1 || ok2 != 1) ? ((w_fail_spn(b, 2) + put_z(b, 2, 0 + lbl_off) + w_nl(b, 2)) != 999999999 ? 0 : 0) :
  (ra_sig != 0 || rb_sig != 0) ? ((ss(b, 33, ls(b, 33) + 1) + w_fail_sig(b, 2) + put_z(b, 2, 0 + lbl_off) + w_nl(b, 2)) != 999999999 ? 0 : 0) :
  (ra_rc != rb_rc || ra_len != rb_len || outs_eq(b, ra_len) != 1) ? ((ss(b, 34, ls(b, 34) + 1) + w_fail_nd(b, 2) + put_z(b, 2, 0 + lbl_off) + w_nl(b, 2)) != 999999999 ? 0 : 0) :
  (expect_zero == 1 && ra_rc != 0) ? ((w_fail_ez(b, 2) + put_z(b, 2, 0 + lbl_off) + w_nl(b, 2)) != 999999999 ? 0 : 0) :
  (expect_zero == 0 && ra_rc == 0) ? ((w_fail_on(b, 2) + put_z(b, 2, 0 + lbl_off) + w_nl(b, 2)) != 999999999 ? 0 : 0) :
  1;

fn av1(b:int, a0:int) -> int = wr64(b, 21504, b + a0) + wr64(b, 21504 + 8, 0);
fn av2(b:int, a0:int, a1:int) -> int = wr64(b, 21504, b + a0) + wr64(b, 21504 + 8, b + a1) + wr64(b, 21504 + 16, 0);
fn av5(b:int, a0:int, a1:int, a2:int, a3:int, a4:int) -> int =
  wr64(b, 21504, b + a0) + wr64(b, 21504 + 8, b + a1) + wr64(b, 21504 + 16, b + a2) +
  wr64(b, 21504 + 24, b + a3) + wr64(b, 21504 + 32, b + a4) + wr64(b, 21504 + 40, 0);

effect(openat, read, write, close, proc, exit_group) fn test_dom(b:int, dom_off:int) -> int =
  let z = av5(b, 17920, 349, 16896, 0 + dom_off, 338) in
  z != 999999999 ? test_cross_cwd(b, 17920, 1, dom_off) : 0;

effect(openat, read, write, close, proc, exit_group) fn test_all_doms(b:int) -> int = let e0 = test_dom(b, 1893) in let e1 = test_dom(b, 1909) in let e2 = test_dom(b, 1922) in let e3 = test_dom(b, 1930) in let e4 = test_dom(b, 1937) in let e5 = test_dom(b, 1943) in let e6 = test_dom(b, 1955) in let e7 = test_dom(b, 1971) in let e8 = test_dom(b, 1985) in let e9 = test_dom(b, 1994) in let e10 = test_dom(b, 2007) in let e11 = test_dom(b, 2020) in let e12 = test_dom(b, 2036) in let e13 = test_dom(b, 2051) in let e14 = test_dom(b, 2065) in e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7 + e8 + e9 + e10 + e11 + e12 + e13 + e14;

effect(openat, read, write, close, proc, exit_group) fn test_neg_dispatch(b:int) -> int =
  let n0 = av1(b, 17920) != 999999999 ? test_cross_cwd(b, 17920, 0, 2082) : 0 in
  let n1 = av2(b, 17920, 773) != 999999999 ? test_cross_cwd(b, 17920, 0, 2098) : 0 in
  let n2 = av2(b, 17920, 786) != 999999999 ? test_cross_cwd(b, 17920, 0, 2113) : 0 in
  let n3 = av2(b, 17920, 20992) != 999999999 ? test_cross_cwd(b, 17920, 0, 2128) : 0 in
  let n4 = av5(b, 17920, 349, 787, 1893, 338) != 999999999 ? test_cross_cwd(b, 17920, 0, 2146) : 0 in
  let n5 = av5(b, 17920, 349, 17408, 1893, 338) != 999999999 ? test_cross_cwd(b, 17920, 0, 2164) : 0 in
  let n6 = av5(b, 17920, 349, 801, 1893, 338) != 999999999 ? test_cross_cwd(b, 17920, 0, 2184) : 0 in
  let n7 = av2(b, 17920, 747) != 999999999 ? test_cross_cwd(b, 17920, 0, 2204) : 0 in
  n0 + n1 + n2 + n3 + n4 + n5 + n6 + n7;

effect(openat, read, write, close, proc, exit_group) fn test_neg_driver(b:int) -> int =
  let n0 = av1(b, 18432) != 999999999 ? test_cross_cwd(b, 18432, 0, 2224) : 0 in
  let n1 = av2(b, 18432, 809) != 999999999 ? test_cross_cwd(b, 18432, 0, 2238) : 0 in
  let n2 = av2(b, 18432, 665) != 999999999 ? test_cross_cwd(b, 18432, 0, 2251) : 0 in
  let n3 = av2(b, 18432, 691) != 999999999 ? test_cross_cwd(b, 18432, 0, 2268) : 0 in
  let n4 = av2(b, 18432, 817) != 999999999 ? test_cross_cwd(b, 18432, 0, 2286) : 0 in
  let n5 = av2(b, 18432, 855) != 999999999 ? test_cross_cwd(b, 18432, 0, 2301) : 0 in
  let n6 = av2(b, 18432, 747) != 999999999 ? test_cross_cwd(b, 18432, 0, 2317) : 0 in
  n0 + n1 + n2 + n3 + n4 + n5 + n6;

effect(openat, read, write, close, proc, exit_group) fn test_neg_comp(b:int) -> int =
  let n0 = av1(b, 18944) != 999999999 ? test_cross_cwd(b, 18944, 0, 2332) : 0 in
  let n1 = av2(b, 18944, 665) != 999999999 ? test_cross_cwd(b, 18944, 0, 2348) : 0 in
  let n2 = av2(b, 18944, 691) != 999999999 ? test_cross_cwd(b, 18944, 0, 2367) : 0 in
  let n3 = av2(b, 18944, 817) != 999999999 ? test_cross_cwd(b, 18944, 0, 2387) : 0 in
  let n4 = av2(b, 18944, 747) != 999999999 ? test_cross_cwd(b, 18944, 0, 2404) : 0 in
  n0 + n1 + n2 + n3 + n4;

effect(openat, write, close) fn write_bytes(b:int, path_off:int, buf_off:int, ln:int) -> int =
  let fd = fx_open_wr_new(b + path_off) in
  fd < 0 ? 0 :
  let w = ln > 0 ? fx_write(fd, b + buf_off, ln) : 0 in
  let c = w != 999999999 ? fx_close(fd) : 0 in
  c != 999999999 ? 1 : 0;

effect(openat, write, close) fn setup_sandbox(b:int) -> int =
  let z0 = fx_mkdir(b + 575) + fx_mkdir(b + 594) in
  let z1 = z0 != 999999999 ? (st8(b, 30784, 0) + st8(b, 30784 + 1, 255) + st8(b, 30784 + 2, 254) + st8(b, 30784 + 3, 1)) : 0 in
  let z2 = z1 != 999999999 ? (
    st8(b, 30800, 115) + st8(b, 30800 + 1, 121) + st8(b, 30800 + 2, 110) + st8(b, 30800 + 3, 116) +
    st8(b, 30800 + 4, 104) + st8(b, 30800 + 5, 101) + st8(b, 30800 + 6, 116) + st8(b, 30800 + 7, 105) +
    st8(b, 30800 + 8, 99) + st8(b, 30800 + 9, 45) + st8(b, 30800 + 10, 100) + st8(b, 30800 + 11, 101) +
    st8(b, 30800 + 12, 99) + st8(b, 30800 + 13, 111) + st8(b, 30800 + 14, 121) + st8(b, 30800 + 15, 10)
  ) : 0 in
  let z3 = z2 != 999999999 ? (write_bytes(b, 665, 30784, 4) + write_bytes(b, 691, 30784, 0) + write_bytes(b, 719, 30800, 16)) : 0 in
  let z4 = z3 != 999999999 ? fx_unlink(b + 747) : 0 in
  let z5 = z4 != 999999999 ? fx_symlink(b + 719, b + 747) : 0 in
  z5 != 999999999 ? 1 : 0;

effect(write) fn cleanup_sandbox(b:int) -> int =
  let z0 = fx_unlink(b + 747) in
  let z1 = z0 != 999999999 ? fx_unlink(b + 719) : 0 in
  let z2 = z1 != 999999999 ? fx_unlink(b + 691) : 0 in
  let z3 = z2 != 999999999 ? fx_unlink(b + 665) : 0 in
  let z4 = z3 != 999999999 ? fx_rmdir(b + 575) : 0 in
  let z5 = z4 != 999999999 ? fx_rmdir(b + 594) : 0 in
  z5 != 999999999 ? 1 : 0;

effect(write) fn print_summary(b:int, hyg:int, eng:int, neg:int, cr:int, nd:int) -> int =
  let ok = (hyg == 20 && eng == 15 && neg == 20 && cr == 0 && nd == 0) ? 1 : 0 in
  let w0 = ok == 1 ? w_pass(b, 1) : w_fail(b, 1) in
  let w1 = w0 != 999999999 ? (w_m_hyg(b, 1) + put_u(b, hyg) + w_m_20(b, 1)) : 0 in
  let w2 = w1 != 999999999 ? (w_m_eng(b, 1) + put_u(b, eng) + w_m_15(b, 1)) : 0 in
  let w3 = w2 != 999999999 ? (w_m_neg(b, 1) + put_u(b, neg) + w_m_20(b, 1)) : 0 in
  let w4 = w3 != 999999999 ? (w_m_cr(b, 1) + put_u(b, cr)) : 0 in
  let w5 = w4 != 999999999 ? (w_m_nd(b, 1) + put_u(b, nd) + w_m_tail(b, 1)) : 0 in
  w5 != 999999999 ? (ok == 1 ? 0 : 1) : 1;

effect(openat, read, write, close, fstat, proc, exit_group) fn run_suite(b:int) -> int =
  let j0 = st_join(b, 16896, 16384, 400) in
  let j1 = j0 != 999999999 ? st_join(b, 17408, 16384, 412) : 0 in
  let j2 = j1 != 999999999 ? st_join(b, 17920, 16384, 439) : 0 in
  let j3 = j2 != 999999999 ? st_join(b, 18432, 16384, 494) : 0 in
  let j4 = j3 != 999999999 ? st_join(b, 18944, 16384, 528) : 0 in
  (j0 != 1 || j1 != 1 || j2 != 1 || j3 != 1 || j4 != 1) ? (w_err_plen(b, 2) != 999999999 ? 2 : 2) :
  let hyg = check_all_hyg(b) in
  let sb = hyg != 999999999 ? setup_sandbox(b) : 0 in
  let fb = sb != 999999999 ? iterate(step_fill_big, 300, b) : 0 in
  let st8z = fb != 999999999 ? st8(b, 20992 + 300, 0) : 0 in
  let eng = st8z != 999999999 ? test_all_doms(b) : 0 in
  let nd0 = eng != 999999999 ? test_neg_dispatch(b) : 0 in
  let nd1 = nd0 != 999999999 ? test_neg_driver(b) : 0 in
  let nd2 = nd1 != 999999999 ? test_neg_comp(b) : 0 in
  let cl = nd2 != 999999999 ? cleanup_sandbox(b) : 0 in
  cl != 999999999 ? print_summary(b, hyg, eng, nd0 + nd1 + nd2, ls(b, 33), ls(b, 34)) : 1;

effect(openat, read, write, close, fstat, proc, exit_group) fn do_main(b:int) -> int =
  let z = init_pool(b) + wr64(b, 21568, 0) + ss(b, 33, 0) + ss(b, 34, 0) in
  let ac = cli_argc() in
  let c1 = (z != 999999999 && ac >= 2) ? copy_arg(b, 1, 19968) : 0 in
  (ac >= 2 && c1 != 999999999 && streq(b, 19968, 338) == 1) ? (w_selftest(b, 1) != 999999999 ? 0 : 0) :
  let use_root = (ac >= 3 && c1 != 999999999 && streq(b, 19968, 349) == 1) ? 1 : 0 in
  let c2 = use_root == 1 ? copy_arg(b, 2, 16384) : 0 in
  (use_root == 1 && (c2 == 999999999 || ld8(b, 16384) != 47)) ? (w_err_abs(b, 2) != 999999999 ? 2 : 2) :
  (use_root == 1 && has_dotdot(b, 16384) == 1) ? (w_err_trav(b, 2) != 999999999 ? 2 : 2) :
  let zr = use_root == 0 ? st_join(b, 16384, 786, 356) : 1 in
  let _def = (use_root == 0 && zr != 999999999) ? 1 : 1 in
  run_suite(b);

effect(mmap, openat, read, write, close, fstat, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  b <= 0 ? fx_exit(127) : fx_exit(do_main(b));
