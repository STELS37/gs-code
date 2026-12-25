// Pure-GS Unified 4f712df7 Classic seccomp-BPF Bytecode Emitter (C-FREEZE: zero C).
// Synced with std/proc.gs, std/os-fs.gs, std/tcp_hdr.gs, gs_driver_p3.c, effect_isolation_matrix.gs:
//   - Closed effect lattice mask subset of 504 (EF_TIME=8, EF_FS_RO=16, EF_FS_RW=32,
//     EF_NET_TCP=64, EF_MEM=128, EF_PROC=256)
//   - openat(257): mandatory O_NOFOLLOW (0x20000); fs_ro-only requires (flags & 0x20643) == 0x20000
//   - pipe2(293): EF_PROC requires (pipe2_flags & ~0x80800) == 0
//   - socket(41): EF_NET_TCP requires (sock_type & 0xFF) == SOCK_STREAM(1) when buf[3] != 0
//   - Input (Frame ABI v1, 64 x i32 region):
//       buf[0] = effect_mask
//       buf[1] = openat_flags
//       buf[2] = pipe2_flags
//       buf[3] = sock_type (0 = skip or SOCK_STREAM=1)
//   - Output:
//       buf[0] = insn_count (6 + N) on success, or negative error code (-102..-105)
//       buf[1] = bpf_bytes ((6 + N) * 8) on success, 0 on error
//       buf[2 + 2*k], buf[3 + 2*k] = (w0, w1) little-endian u32 words of struct sock_filter[k]
//   - Default action: SECCOMP_RET_KILL_PROCESS (0x80000000)

fn eff_has(mask: int, bit: int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask: int, nr: int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? eff_has(mask, 64) :
  (nr == 11 ? eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? eff_has(mask, 256) : 0)))));

fn eff_count_syscalls(mask: int) -> int =
  5
  + eff_allowed(mask, 3)
  + eff_allowed(mask, 11)
  + eff_allowed(mask, 41)
  + eff_allowed(mask, 58)
  + eff_allowed(mask, 59)
  + eff_allowed(mask, 61)
  + eff_allowed(mask, 228)
  + eff_allowed(mask, 232)
  + eff_allowed(mask, 257)
  + eff_allowed(mask, 293);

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
  let p0 = put_insn(b1, 0, 32, 4) in
  let p1 = put_insn(p0, 1, 65557, -1073741762) in
  let p2 = put_insn(p1, 2, 6, -2147483648) in
  let p3 = put_insn(p2, 3, 32, 0) in
  let s0 = 0 in
  let e00 = maybe_emit_nr(p3, mask, 0, n, s0) in
  let s1 = next_slot(mask, 0, s0) in
  let e01 = maybe_emit_nr(e00, mask, 1, n, s1) in
  let s2 = next_slot(mask, 1, s1) in
  let e02 = maybe_emit_nr(e01, mask, 3, n, s2) in
  let s3 = next_slot(mask, 3, s2) in
  let e03 = maybe_emit_nr(e02, mask, 9, n, s3) in
  let s4 = next_slot(mask, 9, s3) in
  let e04 = maybe_emit_nr(e03, mask, 11, n, s4) in
  let s5 = next_slot(mask, 11, s4) in
  let e05 = maybe_emit_nr(e04, mask, 41, n, s5) in
  let s6 = next_slot(mask, 41, s5) in
  let e06 = maybe_emit_nr(e05, mask, 58, n, s6) in
  let s7 = next_slot(mask, 58, s6) in
  let e07 = maybe_emit_nr(e06, mask, 59, n, s7) in
  let s8 = next_slot(mask, 59, s7) in
  let e08 = maybe_emit_nr(e07, mask, 60, n, s8) in
  let s9 = next_slot(mask, 60, s8) in
  let e09 = maybe_emit_nr(e08, mask, 61, n, s9) in
  let s10 = next_slot(mask, 61, s9) in
  let e10 = maybe_emit_nr(e09, mask, 228, n, s10) in
  let s11 = next_slot(mask, 228, s10) in
  let e11 = maybe_emit_nr(e10, mask, 231, n, s11) in
  let s12 = next_slot(mask, 231, s11) in
  let e12 = maybe_emit_nr(e11, mask, 232, n, s12) in
  let s13 = next_slot(mask, 232, s12) in
  let e13 = maybe_emit_nr(e12, mask, 257, n, s13) in
  let s14 = next_slot(mask, 257, s13) in
  let e14 = maybe_emit_nr(e13, mask, 293, n, s14) in
  let f0 = put_insn(e14, 4 + n, 6, -2147483648) in
  put_insn(f0, 5 + n, 6, 2147418112);

fn emit_err(buf: ints, code: int) -> ints =
  let b0 = ints_set(buf, 0, code) in
  ints_set(b0, 1, 0);

fn openat_flags_bad(mask: int, oflags: int) -> int =
  let ro_only = ((mask & 16) != 0 && (mask & 32) == 0) ? 1 : 0 in
  ((mask & 48) == 0) ? 0 :
  (((oflags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (oflags & 132675) != 131072) ? 1 : 0));

fn seccomp_bpf_emit(buf: ints) -> ints =
  let effect_mask = ints_get(buf, 0, 0) in
  let openat_flags = ints_get(buf, 1, 0) in
  let pipe2_flags = ints_get(buf, 2, 0) in
  let sock_type = ints_get(buf, 3, 0) in
  (effect_mask < 0 || effect_mask > 504 || (effect_mask & 7) != 0)
    ? emit_err(buf, -103)
    : (openat_flags_bad(effect_mask, openat_flags) == 1
        ? emit_err(buf, -102)
        : ((((effect_mask & 256) != 0) && ((pipe2_flags & (0 - 526337)) != 0))
            ? emit_err(buf, -104)
            : ((((effect_mask & 64) != 0) && sock_type != 0 && ((sock_type % 256) != 1))
                ? emit_err(buf, -105)
                : emit_bpf_valid(buf, effect_mask))));
