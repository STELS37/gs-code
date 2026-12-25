// Pure-GS Pillar 1B Classic seccomp-BPF Bytecode Emitter (C-FREEZE: zero C).
// Implements docs/EFFECT_SYSCALLS_AND_SECCOMP_BPF_SPEC.md:
//   - Closed effect lattice mask (0..255)
//   - Mandatory O_NOFOLLOW (131072 / 0x20000 / 0400000) check when openat(257) is enabled
//   - Emits exact (6 + N) x 8-byte struct sock_filter instructions into buf[2..]
//   - buf[0] = insn_count (6 + N) on success, or fail-closed negative error code:
//       -102: openat(257) enabled (fs_read/fs_write) without O_NOFOLLOW
//       -103: unknown effect bit outside 0..255
//   - buf[1] = bpf_bytes ((6 + N) * 8) on success, 0 on error
//   - buf[2 + 2*k], buf[2 + 2*k + 1] = (w0, w1) little-endian u32 words of insn[k]
//   - Default action: SECCOMP_RET_KILL_PROCESS (0x80000000)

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

fn put_insn(buf: ints, idx: int, w0: int, w1: int) -> ints =
  let b1 = ints_set(buf, 2 + (idx * 2), w0) in
  ints_set(b1, 3 + (idx * 2), w1);

fn maybe_emit_nr(buf: ints, mask: int, nr: int, n: int, slot: int) -> ints =
  (eff_allowed(mask, nr) != 0)
    ? put_insn(buf, 4 + slot, ((n - slot) * 65536) + 21, nr)
    : buf;

fn next_slot(mask: int, nr: int, slot: int) -> int =
  slot + eff_allowed(mask, nr);

fn emit_bpf_valid(buf: ints, mask: int) -> ints =
  let n = eff_count_syscalls(mask) in
  let total = 6 + n in
  let b0 = ints_set(buf, 0, total) in
  let b1 = ints_set(b0, 1, total * 8) in
  // Prologue: LD arch; JEQ AUDIT_ARCH_X86_64 -> +1; RET KILL_PROCESS; LD nr
  let p0 = put_insn(b1, 0, 32, 4) in
  let p1 = put_insn(p0, 1, 65557, -1073741762) in
  let p2 = put_insn(p1, 2, 6, -2147483648) in
  let p3 = put_insn(p2, 3, 32, 0) in
  // Sorted ascending Linux x86_64 syscall allowlist jumps (jt = n - slot)
  let s0 = 0 in
  let e00 = maybe_emit_nr(p3, mask, 0, n, s0) in
  let s1 = next_slot(mask, 0, s0) in
  let e01 = maybe_emit_nr(e00, mask, 1, n, s1) in
  let s2 = next_slot(mask, 1, s1) in
  let e02 = maybe_emit_nr(e01, mask, 3, n, s2) in
  let s3 = next_slot(mask, 3, s2) in
  let e03 = maybe_emit_nr(e02, mask, 5, n, s3) in
  let s4 = next_slot(mask, 5, s3) in
  let e04 = maybe_emit_nr(e03, mask, 8, n, s4) in
  let s5 = next_slot(mask, 8, s4) in
  let e05 = maybe_emit_nr(e04, mask, 9, n, s5) in
  let s6 = next_slot(mask, 9, s5) in
  let e06 = maybe_emit_nr(e05, mask, 11, n, s6) in
  let s7 = next_slot(mask, 11, s6) in
  let e07 = maybe_emit_nr(e06, mask, 12, n, s7) in
  let s8 = next_slot(mask, 12, s7) in
  let e08 = maybe_emit_nr(e07, mask, 41, n, s8) in
  let s9 = next_slot(mask, 41, s8) in
  let e09 = maybe_emit_nr(e08, mask, 42, n, s9) in
  let s10 = next_slot(mask, 42, s9) in
  let e10 = maybe_emit_nr(e09, mask, 44, n, s10) in
  let s11 = next_slot(mask, 44, s10) in
  let e11 = maybe_emit_nr(e10, mask, 45, n, s11) in
  let s12 = next_slot(mask, 45, s11) in
  let e12 = maybe_emit_nr(e11, mask, 60, n, s12) in
  let s13 = next_slot(mask, 60, s12) in
  let e13 = maybe_emit_nr(e12, mask, 74, n, s13) in
  let s14 = next_slot(mask, 74, s13) in
  let e14 = maybe_emit_nr(e13, mask, 228, n, s14) in
  let s15 = next_slot(mask, 228, s14) in
  let e15 = maybe_emit_nr(e14, mask, 231, n, s15) in
  let s16 = next_slot(mask, 231, s15) in
  let e16 = maybe_emit_nr(e15, mask, 232, n, s16) in
  let s17 = next_slot(mask, 232, s16) in
  let e17 = maybe_emit_nr(e16, mask, 257, n, s17) in
  // Epilogue: RET SECCOMP_RET_KILL_PROCESS; RET SECCOMP_RET_ALLOW
  let f0 = put_insn(e17, 4 + n, 6, -2147483648) in
  put_insn(f0, 5 + n, 6, 2147418112);

fn emit_err(buf: ints, code: int) -> ints =
  let b0 = ints_set(buf, 0, code) in
  ints_set(b0, 1, 0);

fn seccomp_bpf_emit(buf: ints) -> ints =
  let effect_mask = ints_get(buf, 0, 0) in
  let openat_flags = ints_get(buf, 1, 0) in
  (effect_mask < 0 || effect_mask > 255)
    ? emit_err(buf, -103)
    : ((((effect_mask & 12) != 0) && ((openat_flags & 131072) == 0))
        ? emit_err(buf, -102)
        : emit_bpf_valid(buf, effect_mask));
