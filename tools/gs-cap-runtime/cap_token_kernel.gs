import "cap_token_common.gs"
// Pure-GS zero-libc Capability Token & Policy Verifier Kernel (Shift #5).
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 Node, 0 Python).
//
// Enforces fail-closed scoped capability tokens at launch & syscall-policy checks:
//   Inputs (5 scalars):
//     cap_mask   : requested capability bitmask (0=pure, 1=event-loop, 2=net-tcp, 4=net-unix, 8=mmap-kv, 16=http1)
//     scope_mask : maximum capability bitmask granted by manifest.json
//     ttl_s      : remaining token TTL in seconds (<= 0 is expired -> DENY)
//     nr         : Linux x86_64 syscall number
//     arg_flags  : mmap prot flags (nr==9) or socket domain (nr==41: 1=AF_UNIX, 2=AF_INET, 10=AF_INET6)
//
//   Invariants:
//     1. Unconditionally hard-denied: execve(59), execveat(322), ptrace(101), bpf(321),
//        mount(165), kexec_load(246), io_uring_setup(425) -> 0
//     2. W^X: mmap(9) with PROT_EXEC (bit 2 = 4) -> 0
//     3. Expired token (ttl_s <= 0) -> 0
//     4. Non-escalation: any bit set in cap_mask that is NOT set in scope_mask -> 0
//     5. Otherwise allow iff syscall is permitted by cap_mask (fail-closed)
//
//   Returns: 1 (ALLOW) or 0 (DENY).





fn ct_pure_syscall(nr:int, arg_flags:int) -> int =
  nr == 0 ? 1 :
  nr == 1 ? 1 :
  nr == 9 ? ct_mmap_safe(arg_flags) :
  nr == 12 ? 1 :
  nr == 60 ? 1 :
  nr == 231 ? 1 : 0;





