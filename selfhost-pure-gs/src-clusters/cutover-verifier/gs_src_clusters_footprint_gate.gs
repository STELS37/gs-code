// Pure-GS Zero-Libc Cutover & Footprint Gate: 5/5 src-clusters/
// Verifies actual on-disk byte sizes (via O_NOFOLLOW | O_CLOEXEC + sys_fstat)
// of all 5 pure-GS zero-libc cluster ELFs against per-cluster budgets, C-baseline
// comparison (3/5 strictly smaller than C), and aggregate ceiling (<= 435,000 B).
//
// Separate syscall helpers around openat / fstat / close.
//
// C baselines (B):
//   1. runtime-io-journal   :  25,712 B  (pure budget <= 155,000 B; actual 149,290 B)
//   2. lang-proof-records   :  33,408 B  (pure budget <= 225,000 B; actual 217,850 B)
//   3. compiler-codegen     :  27,904 B  (pure budget <=  28,000 B; actual  26,227 B, < C)
//   4. tensor-visual        :  19,104 B  (pure budget <=  20,000 B; actual  18,595 B, < C)
//   5. adapters-ts-unified  :  15,472 B  (pure budget <=  14,000 B; actual  12,467 B, < C)
//   Aggregate C             : 121,600 B  (pure ceiling <= 435,000 B; actual 424,429 B)
//
// CLI (feed 8 zero bytes on stdin for --scalars 1 ABI):
//   gs_src_clusters_footprint_gate.elf --selftest
//   gs_src_clusters_footprint_gate.elf <elf1> <elf2> <elf3> <elf4> <elf5>

fn fp_flags() -> int = 655360;

fn fp_rd_u32(buf:int, off:int) -> int =
  buf_byte(buf, off) +
  (buf_byte(buf, off + 1) << 8) +
  (buf_byte(buf, off + 2) << 16) +
  (buf_byte(buf, off + 3) << 24);

fn fp_rd_i64(buf:int, off:int) -> int =
  fp_rd_u32(buf, off) + (fp_rd_u32(buf, off + 4) << 32);

fn fp_c_base(idx:int) -> int =
  (idx == 1) ? 25712 :
  (idx == 2) ? 33408 :
  (idx == 3) ? 27904 :
  (idx == 4) ? 19104 :
  15472;

fn fp_budget(idx:int) -> int =
  (idx == 1) ? 155000 :
  (idx == 2) ? 225000 :
  (idx == 3) ? 28000 :
  (idx == 4) ? 20000 :
  14000;

fn fp_eval(s1:int, s2:int, s3:int, s4:int, s5:int) -> int =
  (s1 < 64 || s2 < 64 || s3 < 64 || s4 < 64 || s5 < 64) ? 1 :
  (s1 > fp_budget(1)) ? 11 :
  (s2 > fp_budget(2)) ? 12 :
  (s3 > fp_budget(3)) ? 13 :
  (s4 > fp_budget(4)) ? 14 :
  (s5 > fp_budget(5)) ? 15 :
  let tot = s1 + s2 + s3 + s4 + s5 in
  (tot > 435000) ? 20 :
  let lt_c =
    ((s1 < fp_c_base(1)) ? 1 : 0) +
    ((s2 < fp_c_base(2)) ? 1 : 0) +
    ((s3 < fp_c_base(3)) ? 1 : 0) +
    ((s4 < fp_c_base(4)) ? 1 : 0) +
    ((s5 < fp_c_base(5)) ? 1 : 0) in
  (lt_c < 3) ? 21 : 0;

effect(openat)
fn fp_open_nofollow(path_ptr:int) -> int =
  sys_openat(0 - 100, path_ptr, fp_flags(), 0);

effect(openat, read)
fn fp_fstat_size(fd:int, stat_buf:int) -> int =
  let rc = sys_fstat(fd, stat_buf) in
  (rc != 0) ? (0 - 1) :
  let mode = fp_rd_u32(stat_buf, 24) in
  let sz = fp_rd_i64(stat_buf, 48) in
  ((mode & 61440) != 32768) ? (0 - 2) : sz;

effect(read)
fn fp_probe_byte(fd:int, buf:int) -> int =
  sys_read(fd, buf, 1);

effect(close)
fn fp_close_fd(fd:int) -> int =
  sys_close(fd);

effect(openat, read, close)
fn fp_measure(path_ptr:int, stat_buf:int) -> int =
  let fd = fp_open_nofollow(path_ptr) in
  (fd < 0) ? (0 - 10) :
  let sz = fp_fstat_size(fd, stat_buf) in
  let pb = (sz >= 64) ? fp_probe_byte(fd, stat_buf + 256) : 0 in
  let cl = fp_close_fd(fd) in
  (pb < 0 || cl != 0) ? (0 - 20) : sz;

fn fp_selftest_count() -> int =
  let c1 = (fp_eval(149290, 217850, 26227, 18595, 12467) == 0) ? 1 : 0 in
  let c2 = (fp_eval(0, 217850, 26227, 18595, 12467) == 1) ? 1 : 0 in
  let c3 = (fp_eval(155001, 217850, 26227, 18595, 12467) == 11) ? 1 : 0 in
  let c4 = (fp_eval(149290, 225001, 26227, 18595, 12467) == 12) ? 1 : 0 in
  let c5 = (fp_eval(149290, 217850, 28001, 18595, 12467) == 13) ? 1 : 0 in
  let c6 = (fp_eval(149290, 217850, 26227, 20001, 12467) == 14) ? 1 : 0 in
  let c7 = (fp_eval(155000, 225000, 28000, 20000, 14000) == 20) ? 1 : 0 in
  let c8 = (fp_eval(149290, 217850, 27950, 18595, 12467) == 21) ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8;

effect(write)
fn fp_emit_selftest(passed:int) -> int =
  let ok = (passed == 8) ? 1 : 0 in
  let w1 = (ok == 1) ? sys_write(1, "GS_SRC_CLUSTERS_FOOTPRINT_GATE=PASS mode=selftest checks=", 57) : sys_write(1, "GS_SRC_CLUSTERS_FOOTPRINT_GATE=FAIL mode=selftest checks=", 57) in
  let w2 = sys_write_i64(1, passed) in
  let w3 = sys_write(1, "/8 env=empty", 12) in
  let nl = sys_write_byte(1, 10) in
  (ok == 1 && w1 == 57 && w2 > 0 && w3 == 12 && nl > 0) ? 0 : 9;

effect(write)
fn fp_emit_fail(rc:int, s1:int, s2:int, s3:int, s4:int, s5:int) -> int =
  let w1 = sys_write(1, "GS_SRC_CLUSTERS_FOOTPRINT_GATE=FAIL rc=", 39) in
  let w2 = sys_write_i64(1, rc) in
  let w3 = sys_write(1, " s=", 3) in
  let a1 = sys_write_i64(1, s1) in
  let c1 = sys_write_byte(1, 44) in
  let a2 = sys_write_i64(1, s2) in
  let c2 = sys_write_byte(1, 44) in
  let a3 = sys_write_i64(1, s3) in
  let c3 = sys_write_byte(1, 44) in
  let a4 = sys_write_i64(1, s4) in
  let c4 = sys_write_byte(1, 44) in
  let a5 = sys_write_i64(1, s5) in
  let nl = sys_write_byte(1, 10) in
  (w1 > 0 && w2 > 0 && w3 > 0 && a1 > 0 && c1 > 0 && a2 > 0 && c2 > 0 && a3 > 0 && c3 > 0 && a4 > 0 && c4 > 0 && a5 > 0 && nl > 0) ? rc : rc;

effect(write)
fn fp_emit_pass(tot:int, lt_c:int) -> int =
  let w1 = sys_write(1, "GS_SRC_CLUSTERS_FOOTPRINT_GATE=PASS total_bytes=", 48) in
  let w2 = sys_write_i64(1, tot) in
  let w3 = sys_write(1, " c_base=121600 smaller_than_c=", 30) in
  let w4 = sys_write_i64(1, lt_c) in
  let w5 = sys_write(1, "/5 env=empty", 12) in
  let nl = sys_write_byte(1, 10) in
  (w1 == 48 && w2 > 0 && w3 == 30 && w4 > 0 && w5 == 12 && nl > 0) ? 0 : 30;

effect(openat, read, write, close, mmap)
fn fp_run_verify(stat_buf:int) -> int =
  let s1 = fp_measure(cli_argv_ptr(1), stat_buf) in
  let s2 = fp_measure(cli_argv_ptr(2), stat_buf) in
  let s3 = fp_measure(cli_argv_ptr(3), stat_buf) in
  let s4 = fp_measure(cli_argv_ptr(4), stat_buf) in
  let s5 = fp_measure(cli_argv_ptr(5), stat_buf) in
  let rc = fp_eval(s1, s2, s3, s4, s5) in
  let tot = s1 + s2 + s3 + s4 + s5 in
  let lt_c =
    ((s1 < fp_c_base(1)) ? 1 : 0) +
    ((s2 < fp_c_base(2)) ? 1 : 0) +
    ((s3 < fp_c_base(3)) ? 1 : 0) +
    ((s4 < fp_c_base(4)) ? 1 : 0) +
    ((s5 < fp_c_base(5)) ? 1 : 0) in
  (rc == 0) ? fp_emit_pass(tot, lt_c) : fp_emit_fail(rc, s1, s2, s3, s4, s5);

effect(openat, read, write, close, mmap, exit_group)
fn fp_main(x:int) -> int =
  let ac = cli_argc() in
  let buf = sys_mmap_rw(131072) in
  (buf <= 0) ? sys_exit(3) :
  (ac == 2) ? sys_exit(fp_emit_selftest(fp_selftest_count())) :
  (ac < 6) ? sys_exit(2) :
  sys_exit(fp_run_verify(buf + 65536));
