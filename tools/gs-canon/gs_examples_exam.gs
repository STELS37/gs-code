// tools/gs-canon/gs_examples_exam.gs — Pure-GS zero-libc exam runner for examples/.
// Verifies double --det-compile byte-exact determinism, ELF64 PHDR zero-libc (PT_INTERP=0, PT_DYNAMIC=0),
// and live stdin/stdout runtime vectors under empty envp:
//   1. examples/universal-std-hello/main.gs              : (42, 7) == 127880
//   2. examples/std-service-pilot/main.gs                : (100, 2024) == 66058 & (5000, 2024) == 413
//   3. examples/zero-copy-frame-abi/frame_abi_example.gs : region (-1) & scalar (3) det+zero-libc
//
// Compile: sh scripts/gs-selfhost-compile.sh tools/gs-canon/gs_examples_exam.gs <out.elf> --regions 0 --scalars 1

effect(mmap)
fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
effect(mmap)
fn wr_b(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255);

effect(mmap)
fn wr_u32_le(base:int, off:int, v:int) -> int =
  let a = wr_b(base, off, v) in
  let b = wr_b(base, off + 1, v >> 8) in
  let c = wr_b(base, off + 2, v >> 16) in
  let d = wr_b(base, off + 3, v >> 24) in
  (a + b + c + d) & 0;

effect(mmap)
fn rd_u16_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8);

effect(mmap)
fn rd_u32_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8) | (ub(base, off + 2) << 16) | (ub(base, off + 3) << 24);

effect(mmap)
fn wr_u64_le(base:int, off:int, v:int) -> int =
  let a = wr_u32_le(base, off, v) in
  let b = wr_u32_le(base, off + 4, v >> 32) in
  (a + b) & 0;

effect(mmap)
fn rd_u64_le(base:int, off:int) -> int =
  rd_u32_le(base, off) | (rd_u32_le(base, off + 4) << 32);

effect(mmap)
fn put_c(p:int, o:int, ch:int) -> int =
  let w = wr_b(p, o, ch) in
  o + 1 + (w & 0);

effect(mmap)
fn wr_pid_hex8(dst:int, off:int, pid:int) -> int =
  let h0 = wr_b(dst, off + 0, (((pid >> 28) & 15) < 10) ? (48 + ((pid >> 28) & 15)) : (87 + ((pid >> 28) & 15))) in
  let h1 = wr_b(dst, off + 1, (((pid >> 24) & 15) < 10) ? (48 + ((pid >> 24) & 15)) : (87 + ((pid >> 24) & 15))) in
  let h2 = wr_b(dst, off + 2, (((pid >> 20) & 15) < 10) ? (48 + ((pid >> 20) & 15)) : (87 + ((pid >> 20) & 15))) in
  let h3 = wr_b(dst, off + 3, (((pid >> 16) & 15) < 10) ? (48 + ((pid >> 16) & 15)) : (87 + ((pid >> 16) & 15))) in
  let h4 = wr_b(dst, off + 4, (((pid >> 12) & 15) < 10) ? (48 + ((pid >> 12) & 15)) : (87 + ((pid >> 12) & 15))) in
  let h5 = wr_b(dst, off + 5, (((pid >> 8) & 15) < 10) ? (48 + ((pid >> 8) & 15)) : (87 + ((pid >> 8) & 15))) in
  let h6 = wr_b(dst, off + 6, (((pid >> 4) & 15) < 10) ? (48 + ((pid >> 4) & 15)) : (87 + ((pid >> 4) & 15))) in
  let h7 = wr_b(dst, off + 7, ((pid & 15) < 10) ? (48 + (pid & 15)) : (87 + (pid & 15))) in
  off + 8 + ((h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7) & 0);

effect(mmap)
fn mk_seed(p:int) -> int =
  let s = put_c(p, 0, 46) in let s = put_c(p, s, 47) in let s = put_c(p, s, 98) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 116) in let s = put_c(p, s, 115) in let s = put_c(p, s, 116) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 47) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 101) in let s = put_c(p, s, 100) in let s = put_c(p, s, 46) in
  let s = put_c(p, s, 120) in let s = put_c(p, s, 56) in let s = put_c(p, s, 54) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 54) in let s = put_c(p, s, 52) in let s = put_c(p, s, 46) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 108) in let s = put_c(p, s, 102) in let z = put_c(p, s, 0) in
  p + (z & 0);

effect(mmap)
fn mk_hello(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 117) in let s = put_c(p, s, 110) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 118) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 108) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 116) in let s = put_c(p, s, 100) in let s = put_c(p, s, 45) in let s = put_c(p, s, 104) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 108) in let s = put_c(p, s, 108) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 110) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_pilot(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 115) in let s = put_c(p, s, 116) in let s = put_c(p, s, 100) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 118) in let s = put_c(p, s, 105) in let s = put_c(p, s, 99) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 112) in let s = put_c(p, s, 105) in let s = put_c(p, s, 108) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 116) in let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in let s = put_c(p, s, 46) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_fabi(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 102) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in let s = put_c(p, s, 95) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in let s = put_c(p, s, 95) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in
  let s = put_c(p, s, 115) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_f_det(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 100) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 116) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in let s = put_c(p, s, 105) in let s = put_c(p, s, 108) in
  let s = put_c(p, s, 101) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_f_reg(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 105) in let s = put_c(p, s, 111) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 115) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_f_sca(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 99) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 108) in let s = put_c(p, s, 97) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 115) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_f_sres(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 99) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 108) in let s = put_c(p, s, 97) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 117) in let s = put_c(p, s, 108) in let s = put_c(p, s, 116) in let z = put_c(p, s, 0) in
  p + (z & 0);

effect(mmap)
fn mk_f_rres(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 105) in let s = put_c(p, s, 111) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 117) in let s = put_c(p, s, 108) in let s = put_c(p, s, 116) in let z = put_c(p, s, 0) in
  p + (z & 0);

effect(mmap)
fn mk_f_ord(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 111) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 100) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 108) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_f_geo(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 103) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 111) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_geo64(p:int) -> int =
  let s = put_c(p, 0, 54) in let s = put_c(p, s, 52) in let s = put_c(p, s, 44) in let s = put_c(p, s, 48) in
  let s = put_c(p, s, 44) in let s = put_c(p, s, 48) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_lit1(p:int, c0:int) -> int =
  let s = put_c(p, 0, c0) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_lit2(p:int, c0:int, c1:int) -> int =
  let s = put_c(p, 0, c0) in let s = put_c(p, s, c1) in let z = put_c(p, s, 0) in p + (z & 0);

effect(mmap)
fn mk_tmp(p:int, pid:int, tag:int) -> int =
  let s = put_c(p, 0, 47) in let s = put_c(p, s, 116) in let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 95) in let s = wr_pid_hex8(p, s, pid) in
  let s = put_c(p, s, 95) in let s = put_c(p, s, tag) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in
  let z = put_c(p, s, 0) in p + (z & 0);

effect(read, mem)
fn rd_step(cur:int, i:int, ctx:int) -> int =
  let fd = rd_u64_le(ctx, 0) in
  let dst = rd_u64_le(ctx, 8) in
  let max_n = rd_u64_le(ctx, 16) in
  cur >= max_n ? cur :
  let got = sys_read(fd, dst + cur, max_n - cur) in
  got <= 0 ? cur : (cur + got);

effect(openat, read, close, mem)
fn read_file(path:int, dst:int, max_n:int, ctx:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let a = wr_u64_le(ctx, 0, fd) in
  let b = wr_u64_le(ctx, 8, dst) in
  let c = wr_u64_le(ctx, 16, max_n) in
  let total = iterate(rd_step, 32, 0, ctx + ((a + b + c) & 0)) in
  let cl = sys_close(fd + (total & 0)) in
  total + (cl & 0);

effect(mmap)
fn phdr_bad_step(acc:int, i:int, ctx:int) -> int =
  let buf = rd_u64_le(ctx, 0) in
  let n = rd_u64_le(ctx, 8) in
  let e_phoff = rd_u64_le(ctx, 16) in
  let e_phentsize = rd_u64_le(ctx, 24) in
  let off = e_phoff + i * e_phentsize in
  (off + 4) > n ? (acc + 1) :
  let ptype = rd_u32_le(buf, off) in
  (ptype == 3 || ptype == 2) ? (acc + 1) : acc;

effect(mmap)
fn check_zero_libc_elf(buf:int, n:int, ctx:int) -> int =
  n < 64 ? 0 :
  let m0 = ub(buf, 0) in let m1 = ub(buf, 1) in let m2 = ub(buf, 2) in let m3 = ub(buf, 3) in
  let cls = ub(buf, 4) in
  (m0 != 127 || m1 != 69 || m2 != 76 || m3 != 70 || cls != 2) ? 0 :
  let e_phoff = rd_u64_le(buf, 32) in
  let e_phentsize = rd_u16_le(buf, 54) in
  let e_phnum = rd_u16_le(buf, 56) in
  (e_phoff <= 0 || e_phentsize < 32 || e_phnum <= 0 || e_phnum > 64) ? 0 :
  let w0 = wr_u64_le(ctx, 0, buf) in
  let w1 = wr_u64_le(ctx, 8, n) in
  let w2 = wr_u64_le(ctx, 16, e_phoff) in
  let w3 = wr_u64_le(ctx, 24, e_phentsize) in
  let bad = iterate(phdr_bad_step, e_phnum, 0, ctx + ((w0 + w1 + w2 + w3) & 0)) in
  bad == 0 ? 1 : 0;

effect(mmap)
fn eq_step(diff:int, i:int, ctx:int) -> int =
  diff != 0 ? diff :
  let a = rd_u64_le(ctx, 0) in
  let b = rd_u64_le(ctx, 8) in
  ub(a, i) != ub(b, i) ? 1 : 0;

effect(mmap)
fn bytes_eq(a:int, b:int, n:int, ctx:int) -> int =
  let w0 = wr_u64_le(ctx, 0, a) in
  let w1 = wr_u64_le(ctx, 8, b) in
  let diff = iterate(eq_step, n, 0, ctx + ((w0 + w1) & 0)) in
  diff == 0 ? 1 : 0;

effect(fork, execve, wait4, exit_group, mem)
fn run_det_scalar(st:int, seed:int, src:int, out_p:int) -> int =
  let a0 = wr_u64_le(st, 65536, seed) in
  let a1 = wr_u64_le(st, 65544, st + 512) in
  let a2 = wr_u64_le(st, 65552, src) in
  let a3 = wr_u64_le(st, 65560, out_p) in
  let a4 = wr_u64_le(st, 65568, st + 560) in
  let a5 = wr_u64_le(st, 65576, st + 896) in
  let a6 = wr_u64_le(st, 65584, st + 608) in
  let a7 = wr_u64_le(st, 65592, st + 928) in
  let a8 = wr_u64_le(st, 65600, st + 656) in
  let a9 = wr_u64_le(st, 65608, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(seed + z, st + 65536, st + 66560) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

effect(fork, execve, wait4, exit_group, mem)
fn run_det_fabi(st:int, seed:int, src:int, out_p:int, ord_s:int, res_flag:int) -> int =
  let a0 = wr_u64_le(st, 65536, seed) in
  let a1 = wr_u64_le(st, 65544, st + 512) in
  let a2 = wr_u64_le(st, 65552, src) in
  let a3 = wr_u64_le(st, 65560, out_p) in
  let a4 = wr_u64_le(st, 65568, st + 752) in
  let a5 = wr_u64_le(st, 65576, ord_s) in
  let a6 = wr_u64_le(st, 65584, st + 560) in
  let a7 = wr_u64_le(st, 65592, st + 912) in
  let a8 = wr_u64_le(st, 65600, st + 608) in
  let a9 = wr_u64_le(st, 65608, st + 896) in
  let a10 = wr_u64_le(st, 65616, st + 800) in
  let a11 = wr_u64_le(st, 65624, st + 848) in
  let a12 = wr_u64_le(st, 65632, res_flag) in
  let a13 = wr_u64_le(st, 65640, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(seed + z, st + 65536, st + 66560) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mem)
fn run_bin_2u64(st:int, elf_p:int, fin_p:int, fout_p:int, v0:int, v1:int) -> int =
  let p0 = wr_u64_le(st, 70000, v0) in
  let p1 = wr_u64_le(st, 70008, v1) in
  let wfd = sys_openat(0 - 100, fin_p + ((p0 + p1) & 0), 577, 384) in
  wfd < 0 ? (0 - 999999999) :
  let wr = sys_write(wfd, st + 70000, 16) in
  let c0 = sys_close(wfd + (wr & 0)) in
  let a0 = wr_u64_le(st, 65536, elf_p) in
  let a1 = wr_u64_le(st, 65544, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + e0 + c0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 999999999) :
  pid == 0 ? (
    let ifd = sys_openat(0 - 100, fin_p, 0, 0) in
    let ofd = sys_openat(0 - 100, fout_p, 577, 384) in
    let d1 = ifd >= 0 ? sys_dup2(ifd, 0) : 0 in
    let d2 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let c1 = ifd >= 0 ? sys_close(ifd + (d1 & 0)) : 0 in
    let c2 = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
    let ex = sys_execve(elf_p + ((c1 + c2 + d1 + d2 + z) & 0), st + 65536, st + 66560) in
    sys_exit(127 + (ex & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    (w < 0 || (status & 127) != 0 || ((status >> 8) & 255) != 0) ? (0 - 999999999) :
    let n = read_file(fout_p, st + 112000, 16, st + 2048) in
    n < 8 ? (0 - 999999999) : rd_u64_le(st, 112000)
  );

effect(openat, read, close, mem)
fn verify_det_pair(st:int, out1:int, out2:int) -> int =
  let buf1 = st + 120000 in
  let buf2 = st + 520000 in
  let n1 = read_file(out1, buf1, 327680, st + 2048) in
  let n2 = read_file(out2, buf2, 327680, st + 2048) in
  (n1 <= 64 || n1 != n2) ? 0 :
  let eq = bytes_eq(buf1, buf2, n1, st + 2048) in
  let zl = check_zero_libc_elf(buf1, n1, st + 2048) in
  (eq == 1 && zl == 1) ? n1 : 0;

effect(write, mmap)
fn print_pass(p:int, passed:int) -> int =
  let s = put_c(p, 0, 71) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 80) in let s = put_c(p, s, 76) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 95) in let s = put_c(p, s, 80) in
  let s = put_c(p, s, 65) in let s = put_c(p, s, 83) in let s = put_c(p, s, 83) in
  let s = put_c(p, s, 61) in let s = put_c(p, s, 48 + (passed & 7)) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 51) in let s = put_c(p, s, 10) in
  sys_write(1, p, s);

effect(write, mmap)
fn print_fail(p:int, code:int) -> int =
  let d0 = code / 100 in
  let r0 = code - d0 * 100 in
  let d1 = r0 / 10 in
  let d2 = r0 - d1 * 10 in
  let s = put_c(p, 0, 71) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 80) in let s = put_c(p, s, 76) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 95) in let s = put_c(p, s, 70) in
  let s = put_c(p, s, 65) in let s = put_c(p, s, 73) in let s = put_c(p, s, 76) in
  let s = put_c(p, s, 61) in let s = put_c(p, s, 48 + d0) in
  let s = put_c(p, s, 48 + d1) in let s = put_c(p, s, 48 + d2) in let s = put_c(p, s, 10) in
  sys_write(1, p, s);

effect(mmap, mem, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, proc)
fn main(_unused:int) -> int =
  let st = sys_mmap_rw(1048576) in
  st <= 0 ? 1 :
  let pid = sys_getpid() in
  let seed    = mk_seed(st + 0) in
  let p_hello = mk_hello(st + 128) in
  let p_pilot = mk_pilot(st + 256) in
  let p_fabi  = mk_fabi(st + 384) in
  let f0 = mk_f_det(st + 512) in
  let f1 = mk_f_reg(st + 560) in
  let f2 = mk_f_sca(st + 608) in
  let f3 = mk_f_sres(st + 656) in
  let f4 = mk_f_rres(st + 704) in
  let f5 = mk_f_ord(st + 752) in
  let f6 = mk_f_geo(st + 800) in
  let f7 = mk_geo64(st + 848) in
  let v0 = mk_lit1(st + 896, 48) in
  let v1 = mk_lit1(st + 912, 49) in
  let v2 = mk_lit1(st + 928, 50) in
  let v3 = mk_lit1(st + 944, 51) in
  let vm1 = mk_lit2(st + 960, 45, 49) in
  let out1 = mk_tmp(st + 1280, pid, 49) in
  let out2 = mk_tmp(st + 1408, pid, 50) in
  let fin  = mk_tmp(st + 1536, pid, 105) in
  let fout = mk_tmp(st + 1664, pid, 111) in
  let fz = (f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + v0 + v1 + v2 + v3 + vm1) & 0 in

  let hc1 = run_det_scalar(st + fz, seed, p_hello, out1) in
  let hc2 = run_det_scalar(st + fz, seed, p_hello, out2) in
  let hsz = (hc1 == 0 && hc2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let hval = hsz > 0 ? run_bin_2u64(st, out1, fin, fout, 42, 7) : (0 - 1) in
  let ok1 = (hsz > 0 && hval == 127880) ? 1 : 0 in

  let pc1 = run_det_scalar(st, seed, p_pilot, out1) in
  let pc2 = run_det_scalar(st, seed, p_pilot, out2) in
  let psz = (pc1 == 0 && pc2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let p_ok = psz > 0 ? run_bin_2u64(st, out1, fin, fout, 100, 2024) : (0 - 1) in
  let p_er = psz > 0 ? run_bin_2u64(st, out1, fin, fout, 5000, 2024) : (0 - 1) in
  let ok2 = (psz > 0 && p_ok == 66058 && p_er == 413) ? 1 : 0 in

  let fr1 = run_det_fabi(st, seed, p_fabi, out1, vm1, f4) in
  let fr2 = run_det_fabi(st, seed, p_fabi, out2, vm1, f4) in
  let frsz = (fr1 == 0 && fr2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let fs1 = run_det_fabi(st, seed, p_fabi, out1, v3, f3) in
  let fs2 = run_det_fabi(st, seed, p_fabi, out2, v3, f3) in
  let fssz = (fs1 == 0 && fs2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let ok3 = (frsz > 0 && fssz > 0) ? 1 : 0 in

  let u1 = sys_unlink(out1) in
  let u2 = sys_unlink(out2) in
  let u3 = sys_unlink(fin) in
  let u4 = sys_unlink(fout) in
  let uz = (u1 + u2 + u3 + u4) & 0 in
  let passed = ok1 + ok2 + ok3 + uz in
  passed == 3 ? (let _ = print_pass(st + 3072, passed) in 0) : (let _ = print_fail(st + 3072, ok1 * 100 + ok2 * 10 + ok3) in 1);
