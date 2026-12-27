// Capability-based zero-libc I/O policy verifier (Linux x86_64 syscall numbers).
// Implements the fail-closed allowlist contract from docs/CAPABILITY_IO_RUNTIME_SPEC.md.
// Bitmask:
//   cap:pure       = 0
//   cap:event-loop = 1
//   cap:net-tcp    = 2
//   cap:net-unix   = 4
//   cap:mmap-kv    = 8
//   cap:http1      = 16 (composite: event-loop + net-tcp/net-unix)

/// Checks whether capability bitmask mask includes bit.
fn cap_has(mask:int, bit:int) -> int =
  bit == 0 ? 1 : (((mask / bit) % 2) == 1 ? 1 : 0);

// Unconditionally forbidden syscalls across ALL capability profiles.
/// Returns 1 when syscall number nr is unconditionally denied.
fn cap_is_hard_denied(nr:int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;

// PROT_EXEC (0x4) is unconditionally forbidden for mmap (W^X invariant).
/// Checks whether mmap protection flags disallow writable-executable pages.
fn cap_mmap_safe(prot:int) -> int =
  ((prot / 4) % 2) == 0 ? 1 : 0;

// Minimum zero-privilege allowlist for cap:pure (read, write, mmap non-exec, brk, exit, exit_group).
/// Validates syscall number and flags permitted in pure mode.
fn cap_pure_syscall(nr:int, arg_flags:int) -> int =
  nr == 0 ? 1 :
  nr == 1 ? 1 :
  nr == 9 ? cap_mmap_safe(arg_flags) :
  nr == 12 ? 1 :
  nr == 60 ? 1 :
  nr == 231 ? 1 : 0;

/// Checks whether syscall number nr is allowed for event loops.
fn cap_event_loop_syscall(nr:int) -> int =
  (nr == 291 || nr == 233 || nr == 232 || nr == 281 || nr == 228 || nr == 13 || nr == 3) ? 1 : 0;

// arg_flags encodes socket domain when nr == 41 (AF_UNIX=1, AF_INET=2, AF_INET6=10).
/// Validates TCP networking syscall number and argument flags.
fn cap_net_tcp_syscall(nr:int, arg_flags:int) -> int =
  nr == 41 ? ((arg_flags == 2 || arg_flags == 10) ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 54 || nr == 55 || nr == 51 || nr == 52 || nr == 44 || nr == 45 || nr == 48 || nr == 13 || nr == 3) ? 1 : 0;

/// Validates Unix socket syscall number and argument flags.
fn cap_net_unix_syscall(nr:int, arg_flags:int) -> int =
  nr == 41 ? (arg_flags == 1 ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 44 || nr == 45 || nr == 48 || nr == 263 || nr == 3) ? 1 : 0;

/// Validates memory-mapped KV syscall number and argument flags.
fn cap_mmap_kv_syscall(nr:int, arg_flags:int) -> int =
  nr == 9 ? cap_mmap_safe(arg_flags) :
  (nr == 257 || nr == 5 || nr == 77 || nr == 11 || nr == 26 || nr == 74 || nr == 75 || nr == 17 || nr == 18 || nr == 316 || nr == 3) ? 1 : 0;

// Returns 1 if (cap_mask, syscall_nr, arg_flags) is ALLOWED, 0 if DENIED (fail-closed).
/// Evaluates capability I/O policy verdict for cap_mask, nr, and flags.
fn cap_io_policy_check(cap_mask:int, nr:int, arg_flags:int) -> int =
  cap_is_hard_denied(nr) == 1 ? 0 :
  cap_pure_syscall(nr, arg_flags) == 1 ? 1 :
  (cap_has(cap_mask, 1) == 1 && cap_event_loop_syscall(nr) == 1) ? 1 :
  (cap_has(cap_mask, 16) == 1 && cap_event_loop_syscall(nr) == 1) ? 1 :
  (cap_has(cap_mask, 2) == 1 && cap_net_tcp_syscall(nr, arg_flags) == 1) ? 1 :
  (cap_has(cap_mask, 4) == 1 && cap_net_unix_syscall(nr, arg_flags) == 1) ? 1 :
  (cap_has(cap_mask, 8) == 1 && cap_mmap_kv_syscall(nr, arg_flags) == 1) ? 1 : 0;
