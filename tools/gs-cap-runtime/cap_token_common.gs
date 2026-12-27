// tools/gs-cap-runtime/cap_token_common.gs — Single source of truth for cap-token validation.

/// Checks whether bitmask mask includes the given capability bit.
fn ct_has(mask:int, bit:int) -> int =
  bit == 0 ? 1 : (((mask / bit) % 2) == 1 ? 1 : 0);
/// Returns 1 when syscall number nr is unconditionally denied.
fn ct_is_hard_denied(nr:int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;
/// Checks whether mmap prot flags exclude unsafe writable-executable mappings.
fn ct_mmap_safe(prot:int) -> int =
  ((prot / 4) % 2) == 0 ? 1 : 0;
/// Verifies that capability mask stays within the allowed scope mask.
fn ct_within_scope(cap_mask:int, scope_mask:int) -> int =
  ((ct_has(cap_mask, 1) == 1 && ct_has(scope_mask, 1) == 0) ||
   (ct_has(cap_mask, 2) == 1 && ct_has(scope_mask, 2) == 0) ||
   (ct_has(cap_mask, 4) == 1 && ct_has(scope_mask, 4) == 0) ||
   (ct_has(cap_mask, 8) == 1 && ct_has(scope_mask, 8) == 0) ||
   (ct_has(cap_mask, 16) == 1 && ct_has(scope_mask, 16) == 0)) ? 0 : 1;
/// Checks whether syscall number nr belongs to the event-loop allowlist.
fn ct_event_loop_syscall(nr:int) -> int =
  (nr == 291 || nr == 233 || nr == 232 || nr == 281 || nr == 228 || nr == 3) ? 1 : 0;
/// Validates TCP networking syscall number and argument flags.
fn ct_net_tcp_syscall(nr:int, arg_flags:int) -> int =
  nr == 41 ? ((arg_flags == 2 || arg_flags == 10) ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 54 || nr == 51 || nr == 52 || nr == 44 || nr == 45 || nr == 48 || nr == 3) ? 1 : 0;
/// Validates Unix domain socket syscall number and argument flags.
fn ct_net_unix_syscall(nr:int, arg_flags:int) -> int =
  nr == 41 ? (arg_flags == 1 ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 44 || nr == 45 || nr == 48 || nr == 263 || nr == 3) ? 1 : 0;
/// Validates memory-mapped KV store syscall number and argument flags.
fn ct_mmap_kv_syscall(nr:int, arg_flags:int) -> int =
  nr == 9 ? ct_mmap_safe(arg_flags) :
  (nr == 257 || nr == 5 || nr == 77 || nr == 11 || nr == 26 || nr == 74 || nr == 75 || nr == 17 || nr == 18 || nr == 316 || nr == 3) ? 1 : 0;
/// Evaluates capability token scope, TTL, and syscall authorization.
fn cap_token_check(cap_mask:int, scope_mask:int, ttl_s:int, nr:int, arg_flags:int) -> int =
  ttl_s <= 0 ? 0 :
  ct_is_hard_denied(nr) == 1 ? 0 :
  ct_within_scope(cap_mask, scope_mask) == 0 ? 0 :
  ct_pure_syscall(nr, arg_flags) == 1 ? 1 :
  (ct_has(cap_mask, 1) == 1 && ct_event_loop_syscall(nr) == 1) ? 1 :
  (ct_has(cap_mask, 16) == 1 && ct_event_loop_syscall(nr) == 1) ? 1 :
  (ct_has(cap_mask, 2) == 1 && ct_net_tcp_syscall(nr, arg_flags) == 1) ? 1 :
  (ct_has(cap_mask, 4) == 1 && ct_net_unix_syscall(nr, arg_flags) == 1) ? 1 :
  (ct_has(cap_mask, 8) == 1 && ct_mmap_kv_syscall(nr, arg_flags) == 1) ? 1 : 0;

/// Validates syscall number and flags permitted in pure computation mode.
fn ct_pure_syscall(nr:int, arg_flags:int) -> int =
  nr == 0 ? 1 :
  nr == 1 ? 1 :
  nr == 9 ? ct_mmap_safe(arg_flags) :
  nr == 12 ? 1 :
  nr == 60 ? 1 :
  nr == 231 ? 1 : 0;
