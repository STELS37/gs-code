// Pure-GS Unified 4f712df7 Effect -> seccomp-BPF Planner (C-FREEZE: zero C).
// Synced with std/proc.gs, std/os-fs.gs, std/tcp_hdr.gs, gs_driver_p3.c, effect_isolation_matrix.gs:
//   EF_TIME=8, EF_FS_RO=16, EF_FS_RW=32, EF_NET_TCP=64, EF_MEM=128, EF_PROC=256 (valid subset of 504).
// Error codes:
//   -101: undeclared syscall requested
//   -102: openat(257) missing O_NOFOLLOW (0x20000) or fs_ro flag violation (mask 0x20643 / 132675)
//   -103: unknown effect bit outside {8,16,32,64,128,256} (valid mask subset of 504)
//   -104: pipe2(293) flag violation outside 0x80800 (526336 = O_CLOEXEC | O_NONBLOCK)
//   -105: socket(41) non-SOCK_STREAM type when flags != 0

fn eff_has(mask: int, bit: int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask: int, nr: int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? eff_has(mask, 64) :
  (nr == 11 ? eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? eff_has(mask, 256) : 0)))));

fn eff_bpf_insns_4f712df7(mask: int) -> int =
  let t  = eff_has(mask, 8) in
  let ro = eff_has(mask, 16) in
  let rw = eff_has(mask, 32) in
  let nt = eff_has(mask, 64) in
  let mm = eff_has(mask, 128) in
  let pr = eff_has(mask, 256) in
  let any_rd = (ro == 1 || rw == 1 || nt == 1) ? 1 : 0 in
  let any_wr = (rw == 1 || nt == 1) ? 1 : 0 in
  let any_fs = (ro == 1 || rw == 1) ? 1 : 0 in
  57 + (2 * any_rd) - (3 * any_wr) + (9 * t) + (6 * any_fs) + (12 * nt) + (2 * mm) + (12 * pr);

fn eff_openat_bad(mask: int, flags: int) -> int =
  let ro_only = ((mask & 16) != 0 && (mask & 32) == 0) ? 1 : 0 in
  ((flags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (flags & 132675) != 131072) ? 1 : 0);

fn effect_seccomp_plan(effect_mask: int, req_nr: int, openat_flags: int) -> int =
  (effect_mask < 0 || effect_mask > 504 || (effect_mask & 7) != 0) ? -103 :
  ((req_nr >= 0 && eff_allowed(effect_mask, req_nr) == 0) ? -101 :
  ((req_nr == 257 && eff_openat_bad(effect_mask, openat_flags) == 1) ? -102 :
  ((req_nr == 293 && (openat_flags & (0 - 526337)) != 0) ? -104 :
  ((req_nr == 41 && openat_flags != 0 && (openat_flags % 256) != 1) ? -105 :
  eff_bpf_insns_4f712df7(effect_mask)))));
