import std/proc
// Pure-GS effect(proc) Arena runner contract & accounting module.
// Verified against origin/main gs_driver_p3.elf (EF_PROC = bit 8, mask 256,
// pipe2 flags mask = 0x80800 = 526336).
//
// NOTE: File-level effect(openat..exit_group) + gs_cli_args landed in 38567b49,
// while S1-S5 lowering for sys_vfork/sys_execve/sys_wait4/sys_pipe2 (EF_PROC)
// is still pending for the full standalone Arena runner. This module codifies
// the EF_PROC capability gate, wait4 status decoding, and parity/savings
// accounting compiled cleanly to a deterministic zero-libc static ELF64.

fn arena_runner_ef_mask(fs_ro:int, fs_rw:int, proc_ok:int, time_ok:int) -> int =
  let m_t = time_ok != 0 ? 1 : 0 in
  let m_ro = fs_ro != 0 ? 16 : 0 in
  let m_rw = fs_rw != 0 ? 32 : 0 in
  let m_p = proc_ok != 0 ? 256 : 0 in
  m_t + m_ro + m_rw + m_p;

fn arena_runner_pipe2_gate(mask:int, pipe2_flags:int) effect(proc) -> int =
  std_proc_ef_proc_allows(mask, 293, pipe2_flags);

fn arena_runner_wait4_ok(status:int) -> int =
  std_proc_wifexited(status) != 0 && std_proc_wexitstatus(status) == 0 ? 1 : 0;

fn arena_runner_pct_saved(total_bytes:int, query_bytes:int) -> int =
  total_bytes <= 0 ? 0 : (((total_bytes - query_bytes) * 100) / total_bytes);

fn app_main(mask:int, pipe2_flags:int) effect(proc) -> int =
  let allow_pipe2 = arena_runner_pipe2_gate(mask, pipe2_flags) in
  let allow_exec = std_proc_ef_proc_allows(mask, 59, 0) in
  let allow_wait = std_proc_ef_proc_allows(mask, 61, 0) in
  let allow_vfork = std_proc_ef_proc_allows(mask, 58, 0) in
  (allow_pipe2 != 0 && allow_exec != 0 && allow_wait != 0 && allow_vfork != 0) ? 1 : 0;
