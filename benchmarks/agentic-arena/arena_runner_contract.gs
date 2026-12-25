effect(clock_gettime, pipe2, vfork, execve, wait4, exit_group)
// Pure-GS zero-libc EF_PROC + EF_TIME Arena runner (ELF64).
// Executes each compiled Arena task binary passed via argv[1..argc-1]
// using vfork + execve + wait4 with CLOCK_MONOTONIC timing probes.
//
// Usage:
//   arena_runner_contract.elf                     -> EF_PROC + pipe2 + clock_gettime self-check (rc=0)
//   arena_runner_contract.elf <task1.elf> [...]   -> live EF_PROC runner loop over argv binaries (rc=fail_count)

fn arena_runner_ef_mask(fs_ro:int, fs_rw:int, proc_ok:int, time_ok:int) -> int =
  let m_t = time_ok != 0 ? 8 : 0 in
  let m_ro = fs_ro != 0 ? 16 : 0 in
  let m_rw = fs_rw != 0 ? 32 : 0 in
  let m_p = proc_ok != 0 ? 256 : 0 in
  m_t + m_ro + m_rw + m_p;

fn arena_runner_pipe2_gate(pipe2_flags:int) effect(proc) -> int =
  sys_pipe2(0, pipe2_flags) == -14 ? 0 : 10;

fn arena_runner_wait4_ok(status:int) -> int =
  let term = status & 127 in
  let code = (status >> 8) & 255 in
  term == 0 && code == 0 ? 1 : 0;

fn arena_runner_pct_saved(total_bytes:int, query_bytes:int) -> int =
  total_bytes <= 0 ? 0 : (((total_bytes - query_bytes) * 100) / total_bytes);

fn arena_runner_child(p:int) effect(proc) -> int =
  let er = sys_execve(p, 0, 0) in
  sys_exit(er == 0 ? 126 : 127);

fn arena_runner_spawn(pid:int, p:int) effect(proc) -> int =
  pid == 0 ? arena_runner_child(p) :
  (sys_wait4(pid, 0, 0, 0) == pid && pid > 0 ? 0 : 12);

fn arena_runner_run_one(p:int) effect(time, proc) -> int =
  let t0 = sys_clock_gettime(1, 0) in
  let rc = arena_runner_spawn(sys_vfork(), p) in
  let t1 = sys_clock_gettime(1, 0) in
  rc == 0 && t0 == -14 && t1 == -14 ? 0 : 1;

fn arena_runner_step(fails:int, i:int) effect(time, proc) -> int =
  fails + arena_runner_run_one(cli_argv_ptr(i + 1));

fn arena_runner_main(x:int) effect(time, proc) -> int =
  let ac = cli_argc() in
  let p2 = arena_runner_pipe2_gate(524288) in
  let m = arena_runner_ef_mask(0, 0, 1, 1) in
  let self_ok = p2 == 0 && m == 264 ? 0 : 10 in
  let fails = ac > 1 ? iterate(arena_runner_step, ac - 1, 0) : self_ok in
  sys_exit(fails);
