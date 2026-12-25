// Canonical GS Standard Library: std/proc (ABI v1)
// Zero-libc Linux x86-64 process lifecycle syscall constants, wait4 status
// decoders, pipe2/dup2/kill flags, and argv/env validation primitives.
import std/hdr_status
import std/bits

// Linux x86-64 syscall numbers
fn std_sys_dup2() -> int = 33;
fn std_sys_fork() -> int = 57;
fn std_sys_vfork() -> int = 58;
fn std_sys_execve() -> int = 59;
fn std_sys_wait4() -> int = 61;
fn std_sys_kill() -> int = 62;
fn std_sys_exit_group() -> int = 231;
fn std_sys_pipe2() -> int = 293;

// pipe2(2), wait4(2), and signal constants
fn std_o_cloexec() -> int = 524288;
fn std_sigkill() -> int = 9;
fn std_sigterm() -> int = 15;

// POSIX wait status decoders
fn std_proc_wtermsig(status:int) -> int =
  status & 127;

fn std_proc_wifexited(status:int) -> int =
  std_proc_wtermsig(status) == 0 ? 1 : 0;

fn std_proc_wifsignaled(status:int) -> int =
  let sig = std_proc_wtermsig(status) in
  (sig > 0 && sig < 127) ? 1 : 0;

fn std_proc_wexitstatus(status:int) -> int =
  (status & 65280) / 256;

// Canonical shell-compatible result code: 0..255 for exit, 128+sig for signal, -1 otherwise
fn std_proc_wait_result(status:int) -> int =
  std_proc_wifexited(status) == 1 ? std_proc_wexitstatus(status) :
  (std_proc_wifsignaled(status) == 1 ? 128 + std_proc_wtermsig(status) : -1);

// Bounded validation helpers
fn std_proc_valid_pid(pid:int) -> int =
  (pid > 0 && pid <= 4194304) ? 1 : 0;

fn std_proc_valid_fd(fd:int) -> int =
  (fd >= 0 && fd <= 1048576) ? 1 : 0;

fn std_proc_valid_signal(sig:int) -> int =
  (sig >= 0 && sig <= 64) ? 1 : 0;

fn std_proc_pipe2_flags_valid(flags:int) -> int =
  (flags & (0 - 1 - 526336)) == 0 ? 1 : 0;

fn std_proc_argv_env_valid(argc:int, envc:int, total_bytes:int) -> int =
  (argc >= 1 && argc <= 4096 && envc >= 0 && envc <= 4096 &&
   total_bytes >= 0 && total_bytes <= 131072) ? 1 : 0;

fn std_proc_is_kill_allowed(pid:int, sig:int) -> int =
  (std_proc_valid_pid(pid) == 1 && std_proc_valid_signal(sig) == 1) ? 1 : 0;

// Effect(proc) contract synced with origin/main 4f712df7 (EF_PROC bit 8, mask 256)
fn std_ef_proc() -> int = 256;
fn std_pipe2_flag_mask() -> int = 526336; // 0x80800 = O_CLOEXEC | O_NONBLOCK

fn std_proc_is_ef_proc_syscall(nr:int) -> int =
  (nr == 58 || nr == 59 || nr == 61 || nr == 293) ? 1 : 0;

fn std_proc_ef_proc_allows(mask:int, nr:int, pipe2_flags:int) -> int =
  ((mask & std_ef_proc()) == 0) ? 0 :
  ((nr == 58 || nr == 59 || nr == 61) ? 1 :
  (nr == 293 ? std_proc_pipe2_flags_valid(pipe2_flags) : 0));

// Effect(proc) contract synced with origin/main 4f712df7 (EF_PROC bit 8, mask 256)
fn std_ef_proc() -> int = 256;
fn std_pipe2_flag_mask() -> int = 526336; // 0x80800 = O_CLOEXEC | O_NONBLOCK

fn std_proc_is_ef_proc_syscall(nr:int) -> int =
  (nr == 58 || nr == 59 || nr == 61 || nr == 293) ? 1 : 0;

fn std_proc_ef_proc_allows(mask:int, nr:int, pipe2_flags:int) -> int =
  ((mask & std_ef_proc()) == 0) ? 0 :
  ((nr == 58 || nr == 59 || nr == 61) ? 1 :
  (nr == 293 ? std_proc_pipe2_flags_valid(pipe2_flags) : 0));
