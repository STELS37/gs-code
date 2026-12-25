// Pure-GS Syscall-Blocker & Effect-Lattice Classifier Contract (C-FREEZE: zero C).
// Encodes verified 38567b49 (Wave A) and c_b766e40f/c_b27cf25e + 4f712df7 (Wave B)
// syscall capability sets for scripts/zero-libc-generators/ & tools/gs-symbol-store/.
//
// Input buffer (ints, len=4):
//   buf[0] = req_wave_a_mask (bits: 0=openat, 1=read, 2=write, 3=close, 4=socket,
//                                    5=connect, 6=mmap, 7=clock_gettime, 8=exit_group)
//   buf[1] = req_wave_b_mask (bits: 0=fstat, 1=mkdir, 2=chmod, 3=umask,
//                                    4=argc_argv, 5=pipe2, 6=vfork, 7=execve, 8=wait4)
//   buf[2] = req_missing_mask (bits: 0=getdents64, 1=lstat, 2=fork, 3=dup2,
//                                     4=readlink, 5=chdir, 6=poll, 7=fsync,
//                                     8=rename, 9=unlink, 10=getpid, 11=nanosleep)
//   buf[3] = flags (bit 0 = sha256_present)
//
// Output (buf[0] packed i32, also reflected in buf[1..3]):
//   bits [1:0]   = bucket (0=WaveA_unblocked, 1=WaveB_pending_siblings, 2=WaveC_missing_syscalls)
//   bits [15:8]  = missing_count (popcount of lower 12 bits of buf[2])
//   bits [27:16] = missing_mask (lower 12 bits of buf[2])

fn zlg_syscall_gate_kernel(buf: ints) -> ints =
  let req_b = ints_get(buf, 1, 0) & 511 in
  let req_m = ints_get(buf, 2, 0) & 4095 in
  let c0 = ((req_m & 1) != 0) ? 1 : 0 in
  let c1 = ((req_m & 2) != 0) ? 1 : 0 in
  let c2 = ((req_m & 4) != 0) ? 1 : 0 in
  let c3 = ((req_m & 8) != 0) ? 1 : 0 in
  let c4 = ((req_m & 16) != 0) ? 1 : 0 in
  let c5 = ((req_m & 32) != 0) ? 1 : 0 in
  let c6 = ((req_m & 64) != 0) ? 1 : 0 in
  let c7 = ((req_m & 128) != 0) ? 1 : 0 in
  let c8 = ((req_m & 256) != 0) ? 1 : 0 in
  let c9 = ((req_m & 512) != 0) ? 1 : 0 in
  let c10 = ((req_m & 1024) != 0) ? 1 : 0 in
  let c11 = ((req_m & 2048) != 0) ? 1 : 0 in
  let mcnt = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 in
  let bucket = (req_m != 0) ? 2 : ((req_b != 0) ? 1 : 0) in
  let packed = bucket | (mcnt * 256) | (req_m * 65536) in
  let pending_b = (req_m != 0) ? 0 : req_b in
  ints_set(ints_set(ints_set(ints_set(buf, 0, packed), 1, req_m), 2, pending_b), 3, mcnt);
