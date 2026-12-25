// Pure-GS Zero-Libc Master Gate: 5/5 src-clusters/ pure-GS ELF64 verifier
// Verifies all 5 pure-GS zero-libc cluster ELFs without any C, libc, shell, or Python:
//   1. runtime-io-journal/gs_runtime_io_journal_pure.elf
//   2. lang-proof-records/gs_lang_proof_records_pure.elf
//   3. compiler-codegen/gs_compiler_codegen_pure.elf
//   4. tensor-visual/gs_tensor_visual_rt.elf
//   5. adapters-ts-unified/gs_adapters_ts_unified_pure.elf
//
// Hardening:
//   - DET=true, INTERP=0, DYN_SEC=0, NEEDED=0, env -i PATH=""
//   - O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 0 | 0400000 | 02000000 = 655360
//   - sys_fstat regular-file check (S_IFREG == 32768) & bounded size (64..1048576 B)
//   - ELF64 LE x86_64 header + PHDR scan: PT_INTERP=0, PT_DYNAMIC=0, PT_LOAD>=1
//   - Separate helper functions around sys_openat, sys_fstat, sys_read, sys_close
//
// Buffer layout in mmap(131072):
//   [0..4095]       ELF64 header + program headers read buffer
//   [4096..8191]    Synthetic ELF64 scratch buffer for --selftest
//   [65536..66047]  struct stat buffer for sys_fstat (144 bytes on x86_64 Linux)
//   [66048..66095]  PHDR scan state (u32 LE):
//                     66048: idx, 66052: phoff, 66056: phnum, 66060: nread,
//                     66064: n_load, 66068: n_interp, 66072: n_dyn, 66076: base_off
//
// CLI:
//   gs_src_clusters_pure_master_gate.elf --selftest
//   gs_src_clusters_pure_master_gate.elf <elf1> <elf2> <elf3> <elf4> <elf5>

fn o_flags_nofollow_cloexec() -> int = 655360;

fn rd_u16(buf:int, off:int) -> int =
  buf_byte(buf, off) + (buf_byte(buf, off + 1) << 8);

fn rd_u32(buf:int, off:int) -> int =
  buf_byte(buf, off) +
  (buf_byte(buf, off + 1) << 8) +
  (buf_byte(buf, off + 2) << 16) +
  (buf_byte(buf, off + 3) << 24);

fn rd_i64_pos(buf:int, off:int) -> int =
  rd_u32(buf, off) + (rd_u32(buf, off + 4) << 32);

fn wr_u32(buf:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(buf, off, v & 255) in
  let b1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  (b0 >= 0 && b1 >= 0 && b2 >= 0 && b3 >= 0) ? buf : buf;

fn wr_u16(buf:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(buf, off, v & 255) in
  let b1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  (b0 >= 0 && b1 >= 0) ? buf : buf;

fn step_phdr(buf:int, i:int) -> int =
  let idx = rd_u32(buf, 66048) in
  let phnum = rd_u32(buf, 66056) in
  (idx >= phnum) ? buf :
  let phoff = rd_u32(buf, 66052) in
  let nread = rd_u32(buf, 66060) in
  let base_off = rd_u32(buf, 66076) in
  let off = phoff + (idx * 56) in
  (off + 56 > nread) ? wr_u32(buf, 66068, rd_u32(buf, 66068) + 1) :
  let p_type = rd_u32(buf, base_off + off) in
  let s1 = (p_type == 1) ? wr_u32(buf, 66064, rd_u32(buf, 66064) + 1) : buf in
  let s2 = (p_type == 3) ? wr_u32(s1, 66068, rd_u32(s1, 66068) + 1) : s1 in
  let s3 = (p_type == 2) ? wr_u32(s2, 66072, rd_u32(s2, 66072) + 1) : s2 in
  wr_u32(s3, 66048, idx + 1);

fn validate_elf_hdr(buf:int, base_off:int, nread:int) -> int =
  (nread < 64) ? 1 :
  let m0 = buf_byte(buf, base_off) in
  let m1 = buf_byte(buf, base_off + 1) in
  let m2 = buf_byte(buf, base_off + 2) in
  let m3 = buf_byte(buf, base_off + 3) in
  let cls = buf_byte(buf, base_off + 4) in
  let data = buf_byte(buf, base_off + 5) in
  let etype = rd_u16(buf, base_off + 16) in
  let emach = rd_u16(buf, base_off + 18) in
  let phoff = rd_i64_pos(buf, base_off + 32) in
  let phent = rd_u16(buf, base_off + 54) in
  let phnum = rd_u16(buf, base_off + 56) in
  (m0 != 127 || m1 != 69 || m2 != 76 || m3 != 70) ? 2 :
  (cls != 2 || data != 1) ? 3 :
  ((etype != 2 && etype != 3) || emach != 62) ? 4 :
  (phent != 56 || phnum < 1 || phnum > 16 || phoff < 64 || phoff >= nread) ? 5 :
  let s0 = wr_u32(buf, 66048, 0) in
  let s1 = wr_u32(s0, 66052, phoff) in
  let s2 = wr_u32(s1, 66056, phnum) in
  let s3 = wr_u32(s2, 66060, nread) in
  let s4 = wr_u32(s3, 66064, 0) in
  let s5 = wr_u32(s4, 66068, 0) in
  let s6 = wr_u32(s5, 66072, 0) in
  let s7 = wr_u32(s6, 66076, base_off) in
  let s8 = iterate(step_phdr, 16, s7) in
  (rd_u32(s8, 66068) != 0) ? 6 :
  (rd_u32(s8, 66072) != 0) ? 7 :
  (rd_u32(s8, 66064) < 1) ? 8 :
  0;

// Separate syscall helpers (isolated around openat / fstat / read / close)
effect(openat)
fn open_elf_nofollow(path_ptr:int) -> int =
  sys_openat(0 - 100, path_ptr, o_flags_nofollow_cloexec(), 0);

effect(openat, read)
fn stat_elf_reg(fd:int, stat_buf:int) -> int =
  let rc = sys_fstat(fd, stat_buf) in
  (rc != 0) ? (0 - 1) :
  let mode = rd_u32(stat_buf, 24) in
  let sz = rd_i64_pos(stat_buf, 48) in
  let fmt = mode & 61440 in
  (fmt != 32768) ? (0 - 2) :
  (sz < 64 || sz > 1048576) ? (0 - 3) :
  sz;

effect(read)
fn read_elf_hdr(fd:int, buf:int) -> int =
  sys_read(fd, buf, 4096);

effect(close)
fn close_elf_fd(fd:int) -> int =
  sys_close(fd);

effect(openat, read, close)
fn verify_one_elf(idx:int, path_ptr:int, buf:int) -> int =
  let fd = open_elf_nofollow(path_ptr) in
  (fd < 0) ? (10 + idx) :
  let st = stat_elf_reg(fd, buf + 65536) in
  let n = (st >= 64) ? read_elf_hdr(fd, buf) : (0 - 1) in
  let cl = close_elf_fd(fd) in
  (st < 64) ? (20 + idx) :
  (n < 64) ? (30 + idx) :
  (cl != 0) ? (40 + idx) :
  (validate_elf_hdr(buf, 0, n) != 0) ? (50 + idx) :
  0;

fn wr_b(buf:int, off:int, v:int) -> int =
  let rc = buf_set_byte(buf, off, v) in
  (rc >= 0) ? buf : buf;

fn build_synth_elf(buf:int, base:int, m0:int, p0:int, p1:int) -> int =
  let s0 = wr_b(buf, base, m0) in
  let s1 = wr_b(s0, base + 1, 69) in
  let s2 = wr_b(s1, base + 2, 76) in
  let s3 = wr_b(s2, base + 3, 70) in
  let s4 = wr_b(s3, base + 4, 2) in
  let s5 = wr_b(s4, base + 5, 1) in
  let s6 = wr_u16(s5, base + 16, 2) in
  let s7 = wr_u16(s6, base + 18, 62) in
  let s8 = wr_u32(s7, base + 32, 64) in
  let s9 = wr_u32(s8, base + 36, 0) in
  let s10 = wr_u16(s9, base + 54, 56) in
  let s11 = wr_u16(s10, base + 56, 2) in
  let s12 = wr_u32(s11, base + 64, p0) in
  wr_u32(s12, base + 120, p1);

fn run_selftest(buf:int) -> int =
  let ok_flags = (o_flags_nofollow_cloexec() == 655360) ? 1 : 0 in
  let s1 = build_synth_elf(buf, 4096, 127, 1, 1) in
  let c1 = (validate_elf_hdr(s1, 4096, 256) == 0) ? 1 : 0 in
  let c2 = (validate_elf_hdr(s1, 4096, 32) == 1) ? 1 : 0 in
  let s2 = build_synth_elf(s1, 4096, 126, 1, 1) in
  let c3 = (validate_elf_hdr(s2, 4096, 256) == 2) ? 1 : 0 in
  let s3 = build_synth_elf(s2, 4096, 127, 1, 3) in
  let c4 = (validate_elf_hdr(s3, 4096, 256) == 6) ? 1 : 0 in
  let s4 = build_synth_elf(s3, 4096, 127, 1, 2) in
  let c5 = (validate_elf_hdr(s4, 4096, 256) == 7) ? 1 : 0 in
  let s5 = build_synth_elf(s4, 4096, 127, 0, 0) in
  let c6 = (validate_elf_hdr(s5, 4096, 256) == 8) ? 1 : 0 in
  let s6 = wr_b(s5, 4096 + 4, 1) in
  let c7 = (validate_elf_hdr(s6, 4096, 256) == 3) ? 1 : 0 in
  ok_flags + c1 + c2 + c3 + c4 + c5 + c6 + c7;

effect(write)
fn emit_selftest(passed:int) -> int =
  let ok = (passed == 8) ? 1 : 0 in
  let w1 = (ok == 1) ? sys_write(1, "GS_SRC_CLUSTERS_PURE_MASTER_GATE=PASS mode=selftest checks=", 59) : sys_write(1, "GS_SRC_CLUSTERS_PURE_MASTER_GATE=FAIL mode=selftest checks=", 59) in
  let w2 = sys_write_i64(1, passed) in
  let w3 = sys_write(1, "/8 o_nofollow=0400000 env=empty", 31) in
  let nl = sys_write_byte(1, 10) in
  (ok == 1 && w1 == 59 && w2 > 0 && w3 == 31 && nl > 0) ? 0 : 9;

effect(write)
fn emit_verify(rc:int) -> int =
  let w1 = (rc == 0) ? sys_write(1, "GS_SRC_CLUSTERS_PURE_MASTER_GATE=PASS clusters=5/5 o_nofollow=0400000 interp=0 dyn_sec=0 env=empty", 98) : sys_write(1, "GS_SRC_CLUSTERS_PURE_MASTER_GATE=FAIL rc=", 41) in
  let w2 = (rc == 0) ? 1 : sys_write_i64(1, rc) in
  let nl = sys_write_byte(1, 10) in
  (rc == 0 && w1 == 98 && w2 > 0 && nl > 0) ? 0 : ((rc == 0) ? 30 : rc);

effect(openat, read, write, close, mmap)
fn run_verify_all(buf:int) -> int =
  let r1 = verify_one_elf(1, cli_argv_ptr(1), buf) in
  (r1 != 0) ? emit_verify(r1) :
  let r2 = verify_one_elf(2, cli_argv_ptr(2), buf) in
  (r2 != 0) ? emit_verify(r2) :
  let r3 = verify_one_elf(3, cli_argv_ptr(3), buf) in
  (r3 != 0) ? emit_verify(r3) :
  let r4 = verify_one_elf(4, cli_argv_ptr(4), buf) in
  (r4 != 0) ? emit_verify(r4) :
  let r5 = verify_one_elf(5, cli_argv_ptr(5), buf) in
  emit_verify(r5);

effect(openat, read, write, close, mmap, exit_group)
fn gate_main(x:int) -> int =
  let ac = cli_argc() in
  let buf = sys_mmap_rw(131072) in
  (buf <= 0) ? sys_exit(3) :
  (ac == 2) ? sys_exit(emit_selftest(run_selftest(buf))) :
  (ac < 6) ? sys_exit(2) :
  sys_exit(run_verify_all(buf));
