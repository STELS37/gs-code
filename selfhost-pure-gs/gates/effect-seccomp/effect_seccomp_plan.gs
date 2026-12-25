// Pure-GS Pillar 1B Effect -> Minimal seccomp-BPF Planner (C-FREEZE: zero C).
// Computes exact classic BPF instruction count (6 + N) and enforces fail-closed invariants:
//   -101: undeclared syscall requested
//   -102: openat(257) without O_NOFOLLOW (131072 / 0x20000 / 0400000)
//   -103: unknown effect bit outside 0..255

fn eff_has(mask: int, bit: int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask: int, nr: int) -> int =
  (nr == 60 || nr == 231) ? 1 :
  (nr == 0 ? (((mask & 5) != 0) ? 1 : 0) :
  (nr == 1 ? (((mask & 10) != 0) ? 1 : 0) :
  (nr == 3 ? (((mask & 76) != 0) ? 1 : 0) :
  (nr == 5 ? (((mask & 12) != 0) ? 1 : 0) :
  (nr == 8 ? eff_has(mask, 4) :
  (nr == 74 ? eff_has(mask, 8) :
  (nr == 257 ? (((mask & 12) != 0) ? 1 : 0) :
  (nr == 228 ? eff_has(mask, 16) :
  ((nr == 9 || nr == 11 || nr == 12) ? eff_has(mask, 32) :
  ((nr == 41 || nr == 42 || nr == 44 || nr == 45) ? eff_has(mask, 64) :
  (nr == 232 ? eff_has(mask, 128) : 0)))))))))));

fn eff_count_syscalls(mask: int) -> int =
  2
  + eff_allowed(mask, 0)
  + eff_allowed(mask, 1)
  + eff_allowed(mask, 3)
  + eff_allowed(mask, 5)
  + eff_allowed(mask, 8)
  + eff_allowed(mask, 9)
  + eff_allowed(mask, 11)
  + eff_allowed(mask, 12)
  + eff_allowed(mask, 41)
  + eff_allowed(mask, 42)
  + eff_allowed(mask, 44)
  + eff_allowed(mask, 45)
  + eff_allowed(mask, 74)
  + eff_allowed(mask, 228)
  + eff_allowed(mask, 232)
  + eff_allowed(mask, 257);

fn effect_seccomp_plan(effect_mask: int, req_nr: int, openat_flags: int) -> int =
  (effect_mask < 0 || effect_mask > 255) ? -103 :
  ((req_nr >= 0 && eff_allowed(effect_mask, req_nr) == 0) ? -101 :
  ((req_nr == 257 && (openat_flags & 131072) == 0) ? -102 :
  (6 + eff_count_syscalls(effect_mask))));
