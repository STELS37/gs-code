// Pure-GS System Revolution Gate v2 (10-scalar, zero-libc, zero-Python, zero-Node)
// Enforces canonical Direct-to-Main invariants directly in compiled GS ELF64.
// Returns 0 on PASS, or fail-closed error code 101..109 on violation:
//   101: forbidden files (.py/.pyc/.js/.mjs/.cjs/.ts/.mcpbackup.*) > 0
//   102: zero-libc static ELF64 check failed
//   103: selfhost fixed-point matches != 5
//   104: S1-S5 total bytes out of (0, 786432] (384 KiB; raised from 262144 after 8c61b7b1 seccomp-BPF S5 growth: 22,559->78,303 B, total 303,979 B)
//   105: determinism check failed
//   106: apps_verified < 1 or apps_failed != 0
//   107: S1-S5 size regression (s1_s5_bytes > prev_s1_s5_bytes)
//   108: non-zero runtime probe failed
//   109: max app ELF64 size out of (0, 1048576]

fn gs_system_gate_eval(
  forbidden_files:int,
  s1_s5_bytes:int,
  prev_s1_s5_bytes:int,
  fixpoint_matches:int,
  zero_libc_ok:int,
  apps_verified:int,
  apps_failed:int,
  det_ok:int,
  nz_ok:int,
  max_app_elf_bytes:int
) -> int
  ensures result == 0 || (result >= 101 && result <= 109)
  = forbidden_files != 0 ? 101 :
    (zero_libc_ok != 1 ? 102 :
    (fixpoint_matches != 5 ? 103 :
    (s1_s5_bytes <= 0 || s1_s5_bytes > 786432 ? 104 :
    (det_ok != 1 ? 105 :
    (apps_verified < 1 || apps_failed != 0 ? 106 :
    (prev_s1_s5_bytes > 0 && s1_s5_bytes > prev_s1_s5_bytes ? 107 :
    (nz_ok != 1 ? 108 :
    (max_app_elf_bytes <= 0 || max_app_elf_bytes > 1048576 ? 109 : 0))))))));
