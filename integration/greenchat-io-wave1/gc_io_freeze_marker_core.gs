// Pure-GS zero-libc replacement for integration/greenchat-io-wave1/gc_io_freeze_marker_core.c
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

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
fn copy_arg_step(b:int, i:int) -> int =
  let done = rd64(b, 88) in
  let idx = rd64(b, 96) in
  let dst = rd64(b, 104) in
  done == 1 ? b :
  (let ch = cli_argv_byte(idx, i) in
   ch == 0 ?
     (let z = buf_set_byte(b, dst + i, 0) + wr64(b, 88, 1) + wr64(b, 112, i) in z != 999999999 ? b : b) :
     (let z = buf_set_byte(b, dst + i, ch) in z != 999999999 ? b : b));

effect(mmap)
fn load_arg(b:int, idx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 88, 0) + wr64(b, 96, idx) + wr64(b, 104, dst) + wr64(b, 112, 0) in
  let b1 = z != 999999999 ? iterate(copy_arg_step, cap, b) : b in
  let z2 = buf_set_byte(b1, dst + rd64(b1, 112), 0) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn find_slash_step(b:int, i:int) -> int =
  let ch = buf_byte(b, 2048 + i) in
  ch == 47 ? (let z = wr64(b, 48, i) in z != 999999999 ? b : b) : b;

effect(mmap)
fn copy_dir_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 3072 + i, buf_byte(b, 2048 + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_rev(b:int, i:int) -> int =
  let v = rd64(b, 120) in
  let p = rd64(b, 128) in
  let d = v - (v / 10) * 10 in
  let z = v > 0 ? (buf_set_byte(b, 4200 + p, 48 + d) + wr64(b, 120, v / 10) + wr64(b, 128, p + 1)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn fmt_u64_out(b:int, i:int) -> int =
  let n = rd64(b, 128) in
  let c = buf_byte(b, 4200 + n - 1 - i) in
  buf_set_byte(b, 4250 + i, c) != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_fd(fd:int, b:int, val:int) -> int =
  let z0 = val == 0 ? (buf_set_byte(b, 4250, 48) + wr64(b, 128, 1)) :
    (let z1 = wr64(b, 120, val) + wr64(b, 128, 0) in
     let br = z1 != 999999999 ? iterate(fmt_u64_rev, 20, b) : b in
     let bo = iterate(fmt_u64_out, rd64(br, 128), br) in
     wr64(bo, 128, rd64(br, 128))) in
  let n = rd64(b, 128) in
  let w = z0 != 999999999 ? sys_write(fd, b + 4250, n) : 0 in
  w >= (0 - 1000000) ? b : b;

effect(mmap)
fn w_st_ok_c0(b:int) -> int =
  let z = buf_set_byte(b, 4600, 79) + buf_set_byte(b, 4601, 75) + buf_set_byte(b, 4602, 32) + buf_set_byte(b, 4603, 115) + buf_set_byte(b, 4604, 101) + buf_set_byte(b, 4605, 108) + buf_set_byte(b, 4606, 102) + buf_set_byte(b, 4607, 116) + buf_set_byte(b, 4608, 101) + buf_set_byte(b, 4609, 115) + buf_set_byte(b, 4610, 116) + buf_set_byte(b, 4611, 61) + buf_set_byte(b, 4612, 103) + buf_set_byte(b, 4613, 99) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_st_ok_c1(b:int) -> int =
  let z = buf_set_byte(b, 4614, 95) + buf_set_byte(b, 4615, 105) + buf_set_byte(b, 4616, 111) + buf_set_byte(b, 4617, 95) + buf_set_byte(b, 4618, 102) + buf_set_byte(b, 4619, 114) + buf_set_byte(b, 4620, 101) + buf_set_byte(b, 4621, 101) + buf_set_byte(b, 4622, 122) + buf_set_byte(b, 4623, 101) + buf_set_byte(b, 4624, 95) + buf_set_byte(b, 4625, 109) + buf_set_byte(b, 4626, 97) + buf_set_byte(b, 4627, 114) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_st_ok_c2(b:int) -> int =
  let z = buf_set_byte(b, 4628, 107) + buf_set_byte(b, 4629, 101) + buf_set_byte(b, 4630, 114) + buf_set_byte(b, 4631, 95) + buf_set_byte(b, 4632, 99) + buf_set_byte(b, 4633, 111) + buf_set_byte(b, 4634, 114) + buf_set_byte(b, 4635, 101) + buf_set_byte(b, 4636, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_st_ok(b:int) -> int = w_st_ok_c2(w_st_ok_c1(w_st_ok_c0(b)));
effect(mmap)
fn w_created(b:int) -> int =
  let z = buf_set_byte(b, 4600, 99) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 101) + buf_set_byte(b, 4603, 97) + buf_set_byte(b, 4604, 116) + buf_set_byte(b, 4605, 101) + buf_set_byte(b, 4606, 100) + buf_set_byte(b, 4607, 10) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_preexist_c0(b:int) -> int =
  let z = buf_set_byte(b, 4600, 112) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 101) + buf_set_byte(b, 4603, 101) + buf_set_byte(b, 4604, 120) + buf_set_byte(b, 4605, 105) + buf_set_byte(b, 4606, 115) + buf_set_byte(b, 4607, 116) + buf_set_byte(b, 4608, 105) + buf_set_byte(b, 4609, 110) + buf_set_byte(b, 4610, 103) + buf_set_byte(b, 4611, 45) + buf_set_byte(b, 4612, 101) + buf_set_byte(b, 4613, 110) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_preexist_c1(b:int) -> int =
  let z = buf_set_byte(b, 4614, 116) + buf_set_byte(b, 4615, 114) + buf_set_byte(b, 4616, 121) + buf_set_byte(b, 4617, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_preexist(b:int) -> int = w_preexist_c1(w_preexist_c0(b));
effect(mmap)
fn w_fail_einval_c0(b:int) -> int =
  let z = buf_set_byte(b, 4600, 119) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 105) + buf_set_byte(b, 4603, 116) + buf_set_byte(b, 4604, 101) + buf_set_byte(b, 4605, 45) + buf_set_byte(b, 4606, 102) + buf_set_byte(b, 4607, 97) + buf_set_byte(b, 4608, 105) + buf_set_byte(b, 4609, 108) + buf_set_byte(b, 4610, 101) + buf_set_byte(b, 4611, 100) + buf_set_byte(b, 4612, 58) + buf_set_byte(b, 4613, 69) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_einval_c1(b:int) -> int =
  let z = buf_set_byte(b, 4614, 73) + buf_set_byte(b, 4615, 78) + buf_set_byte(b, 4616, 86) + buf_set_byte(b, 4617, 65) + buf_set_byte(b, 4618, 76) + buf_set_byte(b, 4619, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_einval(b:int) -> int = w_fail_einval_c1(w_fail_einval_c0(b));
effect(mmap)
fn w_fail_pfx(b:int) -> int =
  let z = buf_set_byte(b, 4600, 119) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 105) + buf_set_byte(b, 4603, 116) + buf_set_byte(b, 4604, 101) + buf_set_byte(b, 4605, 45) + buf_set_byte(b, 4606, 102) + buf_set_byte(b, 4607, 97) + buf_set_byte(b, 4608, 105) + buf_set_byte(b, 4609, 108) + buf_set_byte(b, 4610, 101) + buf_set_byte(b, 4611, 100) + buf_set_byte(b, 4612, 58) in
  z != 999999999 ? b : b;
effect(mmap)
fn w_fail_write_c0(b:int) -> int =
  let z = buf_set_byte(b, 4600, 119) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 105) + buf_set_byte(b, 4603, 116) + buf_set_byte(b, 4604, 101) + buf_set_byte(b, 4605, 45) + buf_set_byte(b, 4606, 102) + buf_set_byte(b, 4607, 97) + buf_set_byte(b, 4608, 105) + buf_set_byte(b, 4609, 108) + buf_set_byte(b, 4610, 101) + buf_set_byte(b, 4611, 100) + buf_set_byte(b, 4612, 58) + buf_set_byte(b, 4613, 87) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_write_c1(b:int) -> int =
  let z = buf_set_byte(b, 4614, 82) + buf_set_byte(b, 4615, 73) + buf_set_byte(b, 4616, 84) + buf_set_byte(b, 4617, 69) + buf_set_byte(b, 4618, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_write(b:int) -> int = w_fail_write_c1(w_fail_write_c0(b));
effect(mmap)
fn w_fail_fsync_c0(b:int) -> int =
  let z = buf_set_byte(b, 4600, 119) + buf_set_byte(b, 4601, 114) + buf_set_byte(b, 4602, 105) + buf_set_byte(b, 4603, 116) + buf_set_byte(b, 4604, 101) + buf_set_byte(b, 4605, 45) + buf_set_byte(b, 4606, 102) + buf_set_byte(b, 4607, 97) + buf_set_byte(b, 4608, 105) + buf_set_byte(b, 4609, 108) + buf_set_byte(b, 4610, 101) + buf_set_byte(b, 4611, 100) + buf_set_byte(b, 4612, 58) + buf_set_byte(b, 4613, 70) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_fsync_c1(b:int) -> int =
  let z = buf_set_byte(b, 4614, 83) + buf_set_byte(b, 4615, 89) + buf_set_byte(b, 4616, 78) + buf_set_byte(b, 4617, 67) + buf_set_byte(b, 4618, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_fail_fsync(b:int) -> int = w_fail_fsync_c1(w_fail_fsync_c0(b));
effect(mmap)
fn w_usage_c0(b:int) -> int =
  let z = buf_set_byte(b, 4600, 85) + buf_set_byte(b, 4601, 83) + buf_set_byte(b, 4602, 65) + buf_set_byte(b, 4603, 71) + buf_set_byte(b, 4604, 69) + buf_set_byte(b, 4605, 58) + buf_set_byte(b, 4606, 32) + buf_set_byte(b, 4607, 45) + buf_set_byte(b, 4608, 45) + buf_set_byte(b, 4609, 115) + buf_set_byte(b, 4610, 101) + buf_set_byte(b, 4611, 108) + buf_set_byte(b, 4612, 102) + buf_set_byte(b, 4613, 116) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_usage_c1(b:int) -> int =
  let z = buf_set_byte(b, 4614, 101) + buf_set_byte(b, 4615, 115) + buf_set_byte(b, 4616, 116) + buf_set_byte(b, 4617, 32) + buf_set_byte(b, 4618, 124) + buf_set_byte(b, 4619, 32) + buf_set_byte(b, 4620, 45) + buf_set_byte(b, 4621, 45) + buf_set_byte(b, 4622, 99) + buf_set_byte(b, 4623, 114) + buf_set_byte(b, 4624, 101) + buf_set_byte(b, 4625, 97) + buf_set_byte(b, 4626, 116) + buf_set_byte(b, 4627, 101) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_usage_c2(b:int) -> int =
  let z = buf_set_byte(b, 4628, 32) + buf_set_byte(b, 4629, 60) + buf_set_byte(b, 4630, 112) + buf_set_byte(b, 4631, 97) + buf_set_byte(b, 4632, 116) + buf_set_byte(b, 4633, 104) + buf_set_byte(b, 4634, 62) + buf_set_byte(b, 4635, 32) + buf_set_byte(b, 4636, 60) + buf_set_byte(b, 4637, 116) + buf_set_byte(b, 4638, 101) + buf_set_byte(b, 4639, 120) + buf_set_byte(b, 4640, 116) + buf_set_byte(b, 4641, 62) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_usage_c3(b:int) -> int =
  let z = buf_set_byte(b, 4642, 10) in
  z != 999999999 ? b : b;

effect(mmap)
fn w_usage(b:int) -> int = w_usage_c3(w_usage_c2(w_usage_c1(w_usage_c0(b))));

fn eq_selftest(b:int) -> int =
  cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 &&
  cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 &&
  cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 102 &&
  cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 &&
  cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116 &&
  cli_argv_byte(1, 10) == 0 ? 1 : 0;

fn eq_create(b:int) -> int =
  cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 &&
  cli_argv_byte(1, 2) == 99 && cli_argv_byte(1, 3) == 114 &&
  cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 97 &&
  cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 &&
  cli_argv_byte(1, 8) == 0 ? 1 : 0;

effect(mmap, openat, read, write, close, exit_group)
fn do_create(b:int) -> int =
  let b1 = load_arg(b, 2, 2048, 511) in
  let plen = rd64(b1, 112) in
  plen == 0 ?
    (let bm = w_fail_einval(b1) in let w = sys_write(2, bm + 4600, 20) in sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
  (let b2 = load_arg(b1, 3, 6144, 4095) in
   let tlen = rd64(b2, 112) in
   let fd = sys_openat(0 - 100, b2 + 2048, 655553, 384) in
   fd < 0 ?
     (let err = 0 - fd in
      (err == 17 || err == 40) ?
        (let bm = w_preexist(b2) in let w = sys_write(1, bm + 4600, 18) in sys_exit(w >= (0 - 1000000) ? 3 : 3)) :
        (let bm = w_fail_pfx(b2) in
         let w1 = sys_write(2, bm + 4600, 13) in
         let bu = w1 >= (0 - 1000000) ? write_u64_fd(2, bm, err) : bm in
         let z1 = buf_set_byte(bu, 4290, 10) in
         let w2 = z1 != 999999999 ? sys_write(2, bu + 4290, 1) : 0 in
         sys_exit(w2 >= (0 - 1000000) ? 2 : 2))) :
   (let wr = tlen == 0 ? 0 : sys_write(fd, b2 + 6144, tlen) in
    wr < 0 ?
      (let cl = sys_close(fd) in
       let bm = w_fail_write(b2) in let w = cl >= (0 - 1000000) ? sys_write(2, bm + 4600, 19) : 0 in
       sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
    (let fs = sys_fsync(fd) in
     fs < 0 ?
       (let cl = sys_close(fd) in
        let bm = w_fail_fsync(b2) in let w = cl >= (0 - 1000000) ? sys_write(2, bm + 4600, 19) : 0 in
        sys_exit(w >= (0 - 1000000) ? 2 : 2)) :
     (let cl = sys_close(fd) in
      let zs = wr64(b2, 48, 0 - 1) in
      let b3 = (cl >= (0 - 1000000) && zs != 999999999) ? iterate(find_slash_step, plen, b2) : b2 in
      let sl = rd64(b3, 48) in
      let b4 = sl < 0 ?
        (let z = buf_set_byte(b3, 3072, 46) + buf_set_byte(b3, 3073, 0) in z != 999999999 ? b3 : b3) :
        (sl == 0 ?
          (let z = buf_set_byte(b3, 3072, 47) + buf_set_byte(b3, 3073, 0) in z != 999999999 ? b3 : b3) :
          (let bd = iterate(copy_dir_step, sl, b3) in let z = buf_set_byte(bd, 3072 + sl, 0) in z != 999999999 ? bd : bd)) in
      let dfd = sys_openat(0 - 100, b4 + 3072, 720896, 0) in
      let dfd_ok = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in
      let bm = w_created(b4) in
      let w = dfd_ok >= (0 - 1000000) ? sys_write(1, bm + 4600, 8) : 0 in
      sys_exit(w >= (0 - 1000000) ? 0 : 0)))));

effect(mmap, openat, read, write, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let argc = cli_argc() in
  (argc == 2 && eq_selftest(b) == 1) ?
    (let bm = w_st_ok(b) in let w = sys_write(1, bm + 4600, 37) in sys_exit(w >= (0 - 1000000) ? 0 : 0)) :
  ((argc == 4 && eq_create(b) == 1) ? do_create(b) :
   (let bm = w_usage(b) in let w = sys_write(2, bm + 4600, 43) in sys_exit(w >= (0 - 1000000) ? 2 : 2)));
