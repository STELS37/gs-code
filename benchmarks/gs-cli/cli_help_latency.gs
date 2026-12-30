import "std/arena.gs"
// Help-startup regression probe. Invoke ./probe from the private CI scratch dir.
// Only the freshly built ./a.elf --help is executed; reject every argument.
// Child stdout/stderr are inherited. FD 3 receives 200 little-endian u64 ns
// samples after 30 discarded warm-ups. Watchdog and output checks belong to CI.
/// Read monotonic nanoseconds into the fixed scratch timespec at m+48.
effect(clock_gettime,mmap)
fn q_now(m:int) -> int =
  k_fx_clock_mono(m + 48) != 0 ? (0 - 1) :
  k_get_u64_le(m, 48) * 1000000000 + k_get_u64_le(m, 56);
/// Launch the fixed help command, reap it, and emit the post-warmup latency sample.
effect(proc,clock_gettime,mmap,write,exit_group)
fn q_sample(m:int, i:int) -> int =
  let t0 = q_now(m) in
  t0 < 0 ? k_fx_exit(3) : (
    let pid = k_fx_fork() in
    pid < 0 ? k_fx_exit(4) :
    pid == 0 ? (
      let rc = k_fx_execve(k_get_u64_le(m, 0), m, m + 24) in
      k_fx_exit(127 + (rc & 0))
    ) : (
      let w = k_fx_wait4(pid, m + 40, 0) in
      let t1 = q_now(m) in
      (w != pid || k_get_u32_le(m, 40) != 0 || t1 < t0) ? k_fx_exit(5) :
      i < 30 ? m :
      let z = k_put_u64_le(m, 64, t1 - t0) in
      k_fx_write(3, m + 64 + (z & 0), 8) == 8 ? m : k_fx_exit(6)
    )
  );
/// Benchmark the local scratch CLI help entrypoint only; accepts no arguments.
effect(proc,clock_gettime,mmap,write,exit_group)
fn main() -> int =
  cli_argc() != 1 ? k_fx_exit(2) : (
    let m = k_fx_mmap(4096) in
    m <= 0 ? k_fx_exit(7) :
    // mmap returns zeroed argv terminator, empty envp and wait status slots.
    let h = k_put_u64_le(m, 80, 123610860105005) in // "--help\\0"
    let p = k_put_u64_le(m + (h & 0), 88, 28829629450104622) in // "./a.elf\\0"
    let a = k_put_u64_le(m + (p & 0), 0, m + 88) in
    let b = k_put_u64_le(m + (a & 0), 8, m + 80) in
    let done = iterate(q_sample, 230, m + (b & 0)) in
    k_fx_exit(done == m ? 0 : 8)
  );
