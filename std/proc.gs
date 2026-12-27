// Canonical GS Standard Library: std/proc (ABI v1)
// Zero-libc Linux x86-64 process lifecycle syscall constants, wait4 status
// decoders, pipe2/dup2/kill flags, and argv/env validation primitives.
import "std/hdr_status.gs"
import "std/bits.gs"

// Linux x86-64 syscall numbers
/// [proc] std sys dup2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_dup2() -> int = 33;
/// [proc] std sys fork. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_fork() -> int = 57;
/// [proc] std sys vfork. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_vfork() -> int = 58;
/// [proc] std sys execve. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_execve() -> int = 59;
/// [proc] std sys kill. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_kill() -> int = 62;
/// [proc] std sys nanosleep. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_nanosleep() -> int = 35;
/// [proc] std sys exit group. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_exit_group() -> int = 231;
/// [proc] std sys pipe2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_pipe2() -> int = 293;

// pipe2(2), wait4(2), and signal constants
/// [proc] std proc wtermsig. Params: (status). Returns: int (negative/non-zero signals contract error).
fn std_proc_wtermsig(status:int) -> int =
  status & 127;

/// [proc] std proc wifexited. Params: (status). Returns: int (negative/non-zero signals contract error).
fn std_proc_wifexited(status:int) -> int =
  std_proc_wtermsig(status) == 0 ? 1 : 0;

/// [proc] std proc wifsignaled. Params: (status). Returns: int (negative/non-zero signals contract error).
fn std_proc_wifsignaled(status:int) -> int =
  let sig = std_proc_wtermsig(status) in
  (sig > 0 && sig < 127) ? 1 : 0;

/// [proc] std proc wexitstatus. Params: (status). Returns: int (negative/non-zero signals contract error).
fn std_proc_wexitstatus(status:int) -> int =
  (status & 65280) / 256;

// Canonical shell-compatible result code: 0..255 for exit, 128+sig for signal, -1 otherwise
/// [proc] std proc wait result. Params: (status). Returns: int (negative/non-zero signals contract error).
fn std_proc_wait_result(status:int) -> int =
  std_proc_wifexited(status) == 1 ? std_proc_wexitstatus(status) :
  (std_proc_wifsignaled(status) == 1 ? 128 + std_proc_wtermsig(status) : -1);

// Bounded validation helpers
/// [proc] std proc valid pid. Params: (pid). Returns: int (negative/non-zero signals contract error).
fn std_proc_valid_pid(pid:int) -> int =
  (pid > 0 && pid <= 4194304) ? 1 : 0;

/// [proc] std proc valid fd. Params: (fd). Returns: int (negative/non-zero signals contract error).
fn std_proc_valid_fd(fd:int) -> int =
  (fd >= 0 && fd <= 1048576) ? 1 : 0;

/// [proc] std proc valid signal. Params: (sig). Returns: int (negative/non-zero signals contract error).
fn std_proc_valid_signal(sig:int) -> int =
  (sig >= 0 && sig <= 64) ? 1 : 0;

/// [proc] std proc pipe2 flags valid. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn std_proc_pipe2_flags_valid(flags:int) -> int =
  (flags & (0 - 1 - 526336)) == 0 ? 1 : 0;

/// [proc] std proc argv env valid. Params: (argc, envc, total_bytes). Returns: int (negative/non-zero signals contract error).
fn std_proc_argv_env_valid(argc:int, envc:int, total_bytes:int) -> int =
  (argc >= 1 && argc <= 4096 && envc >= 0 && envc <= 4096 &&
   total_bytes >= 0 && total_bytes <= 131072) ? 1 : 0;

/// [proc] std proc is kill allowed. Params: (pid, sig). Returns: int (negative/non-zero signals contract error).
fn std_proc_is_kill_allowed(pid:int, sig:int) -> int =
  (std_proc_valid_pid(pid) == 1 && std_proc_valid_signal(sig) == 1) ? 1 : 0;

// Effect(proc) contract synced with origin/main 4f712df7 (EF_PROC bit 8, mask 256)
/// [proc] std pipe2 flag mask. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_pipe2_flag_mask() -> int = 526336; // 0x80800 = O_CLOEXEC | O_NONBLOCK

/// [proc] std proc is ef proc syscall. Params: (nr). Returns: int (negative/non-zero signals contract error).
fn std_proc_is_ef_proc_syscall(nr:int) -> int =
  (nr == 58 || nr == 59 || nr == 61 || nr == 293) ? 1 : 0;

/// [proc] std proc ef proc allows. Params: (mask, nr, pipe2_flags). Returns: int (negative/non-zero signals contract error).
fn std_proc_ef_proc_allows(mask:int, nr:int, pipe2_flags:int) -> int =
  ((mask & 256) == 0) ? 0 :
  ((nr == 58 || nr == 59 || nr == 61) ? 1 :
  (nr == 293 ? std_proc_pipe2_flags_valid(pipe2_flags) : 0));

/// Restored Wave 8 PQC-safe std helper `std_sys_fstat`.
fn std_sys_fstat() -> int = 5;
/// Restored Wave 8 PQC-safe std helper `std_sys_lstat`.
fn std_sys_lstat() -> int = 6;
