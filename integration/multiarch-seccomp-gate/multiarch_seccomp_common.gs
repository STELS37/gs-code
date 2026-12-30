// integration/multiarch-seccomp-gate/multiarch_seccomp_common.gs
// Shared constants, LE buffer/I/O helpers, cBPF VM, and FNV-32 for multiarch seccomp gates.

/// Returns the Linux AUDIT_ARCH_X86_64 constant.
fn ma_arch_x86() -> int = 3221225534;     // AUDIT_ARCH_X86_64  (0xC000003E)
/// Returns the Linux AUDIT_ARCH_AARCH64 constant.
fn ma_arch_a64() -> int = 3221225655;     // AUDIT_ARCH_AARCH64 (0xC00000B7)
/// Returns the SECCOMP_RET_ALLOW BPF return action.
fn ma_ret_allow() -> int = 2147418112;    // SECCOMP_RET_ALLOW        (0x7FFF0000)
/// Returns the SECCOMP_RET_KILL_PROCESS BPF return action.
fn ma_ret_kill() -> int = 2147483648;     // SECCOMP_RET_KILL_PROCESS (0x80000000)

/// Loads an unsigned byte from a buffer at the given offset.
effect(mmap) fn ma_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
effect(mmap) fn ma_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Writes a 16-bit integer in little-endian order.
effect(mmap) fn ma_p16(b:int, o:int, v:int) -> int =
  let _0 = ma_sb(b, o, v & 255) in
  let _1 = ma_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
/// Writes a 32-bit integer in little-endian order.
effect(mmap) fn ma_p32(b:int, o:int, v:int) -> int =
  let _0 = ma_p16(b, o, v & 65535) in
  let _1 = ma_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
/// Writes a 64-bit integer in little-endian order.
effect(mmap) fn ma_p64(b:int, o:int, v:int) -> int =
  let _0 = ma_p32(b, o, v & 4294967295) in
  let _1 = ma_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;
/// Reads a 16-bit integer in little-endian order.
effect(mmap) fn ma_g16(b:int, o:int) -> int = buf_u64(b, o) & 65535;
/// Reads a 32-bit integer in little-endian order.
effect(mmap) fn ma_g32(b:int, o:int) -> int =
  ma_ub(b, o) | (ma_ub(b, o + 1) << 8) | (ma_ub(b, o + 2) << 16) | (ma_ub(b, o + 3) << 24);

/// Recursively zeroes bytes in a buffer range.
effect(mmap) fn ma_zero_s(dst:int, i:int, _u:int) -> int =
  let _w = ma_sb(dst, i, 0) in dst + (_w & 0);
/// Zero-fills a byte buffer of the requested length.
effect(mmap) fn ma_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(ma_zero_s, n, b, 0) & 0);
/// Recursively copies bytes between buffers.
effect(mmap) fn ma_copy_s(dst:int, i:int, src:int) -> int =
  let _w = ma_sb(dst, i, ma_ub(src, i)) in dst + (_w & 0);
/// Copies a byte slice between buffers.
effect(mmap) fn ma_copy(dst:int, src:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(ma_copy_s, n, dst, src) & 0);

/// Recursively reads remaining bytes from a file descriptor.
effect(fs_ro, mmap) fn ma_read_step(st:int, _i:int, ctx:int) -> int =
  let rem = ma_g32(st, 0) in
  (rem == 0 || ma_g32(st, 4) != 0) ? st : (
    let base = ma_g32(ctx, 0) | (ma_g32(ctx, 4) << 32) in
    let off = ma_g32(st, 8) in
    let r = sys_read(0, base + off, rem) in
    (r <= 0) ? (
      let _e = ma_p32(st, 4, 1) in st + (_e & 0)
    ) : (r > rem) ? (
      let _e = ma_p32(st, 4, 1) in st + (_e & 0)
    ) : (
      let _0 = ma_p32(st, 0, rem - r) in
      let _1 = ma_p32(st, 8, off + r) in
      st + ((_0 + _1) & 0)
    )
  );
/// Reads an exact byte count from a file descriptor.
effect(fs_ro, mmap) fn ma_read_exact(dst:int, need:int, st:int, ctx:int) -> int =
  let _0 = ma_p32(st, 0, need) in
  let _1 = ma_p32(st, 4, 0) in
  let _2 = ma_p32(st, 8, 0) in
  let _3 = ma_p32(ctx, 0, dst & 4294967295) in
  let _4 = ma_p32(ctx, 4, (dst >> 32) & 4294967295) in
  let st2 = iterate(ma_read_step, need, st + ((_0 + _1 + _2 + _3 + _4) & 0), ctx) in
  (ma_g32(st2, 0) == 0 && ma_g32(st2, 4) == 0) ? need : (0 - 1);

/// Executes one classic BPF virtual machine instruction step.
effect(mmap) fn ma_vm_step(st:int, _i:int, ctx:int) -> int =
  let done = ma_g32(st, 8) in
  (done != 0) ? st : (
    let pc = ma_g32(st, 0) in
    let acc = ma_g32(st, 4) in
    let prog = ma_g32(ctx, 0) | (ma_g32(ctx, 4) << 32) in
    let nins = ma_g32(ctx, 8) in
    (pc >= nins) ? (
      let _0 = ma_p32(st, 8, 1) in
      let _1 = ma_p32(st, 12, ma_ret_kill()) in
      st + ((_0 + _1) & 0)
    ) : (
      let o = pc * 8 in
      let op = ma_g16(prog, o) in
      let jt = ma_ub(prog, o + 2) in
      let jf = ma_ub(prog, o + 3) in
      let k  = ma_g32(prog, o + 4) in
      let q_arch = ma_g32(ctx, 12) in
      let q_nr   = ma_g32(ctx, 16) in
      let q_a0   = ma_g32(ctx, 20) in
      let q_a1   = ma_g32(ctx, 24) in
      let q_a2   = ma_g32(ctx, 28) in
      (op == 32) ? (
        let nv = (k == 4) ? q_arch : ((k == 0) ? q_nr : ((k == 16) ? q_a0 : ((k == 24) ? q_a1 : ((k == 32) ? q_a2 : 0)))) in
        let _0 = ma_p32(st, 4, nv) in
        let _1 = ma_p32(st, 0, pc + 1) in
        st + ((_0 + _1) & 0)
      ) : (op == 84) ? (
        let _0 = ma_p32(st, 4, acc & k) in
        let _1 = ma_p32(st, 0, pc + 1) in
        st + ((_0 + _1) & 0)
      ) : (op == 21) ? (
        let npc = (acc == k) ? (pc + 1 + jt) : (pc + 1 + jf) in
        let _0 = ma_p32(st, 0, npc) in
        st + (_0 & 0)
      ) : (op == 6) ? (
        let _0 = ma_p32(st, 8, 1) in
        let _1 = ma_p32(st, 12, k) in
        st + ((_0 + _1) & 0)
      ) : (
        let _0 = ma_p32(st, 8, 1) in
        let _1 = ma_p32(st, 12, ma_ret_kill()) in
        st + ((_0 + _1) & 0)
      )
    )
  );

/// Evaluates a classic BPF filter against synthetic seccomp_data.
effect(mmap) fn ma_vm_eval(prog:int, na:int, nr0:int, a12:int, st:int, ctx:int) -> int =
  let nins = (na >> 32) & 4294967295 in
  let arch = na & 4294967295 in
  let nr = (nr0 >> 32) & 4294967295 in
  let a0 = nr0 & 4294967295 in
  let a1 = (a12 >> 32) & 4294967295 in
  let a2 = a12 & 4294967295 in
  let _0 = ma_p32(st, 0, 0) in
  let _1 = ma_p32(st, 4, 0) in
  let _2 = ma_p32(st, 8, 0) in
  let _3 = ma_p32(st, 12, 0) in
  let _4 = ma_p32(ctx, 0, prog & 4294967295) in
  let _5 = ma_p32(ctx, 4, (prog >> 32) & 4294967295) in
  let _6 = ma_p32(ctx, 8, nins) in
  let _7 = ma_p32(ctx, 12, arch) in
  let _8 = ma_p32(ctx, 16, nr) in
  let _9 = ma_p32(ctx, 20, a0) in
  let _a = ma_p32(ctx, 24, a1) in
  let _b = ma_p32(ctx, 28, a2) in
  let st2 = iterate(ma_vm_step, nins + 6, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0), ctx) in
  ma_g32(st2, 12);

/// Checks whether a syscall number and arguments match expected policy.
effect(mmap) fn ma_chk_args(ex:int, ea:int, nxaw:int, a012:int, st:int, ctx:int) -> int =
  let nins = nxaw & 65535 in
  let xnr = (nxaw >> 16) & 65535 in
  let anr = (nxaw >> 32) & 65535 in
  let want = (nxaw >> 48) & 1 in
  let a0 = a012 & 65535 in
  let a1 = (a012 >> 16) & 65535 in
  let a2 = (a012 >> 32) & 65535 in
  let exp = (want != 0) ? ma_ret_allow() : ma_ret_kill() in
  let rx = ma_vm_eval(ex + 136,(nins<<32)|(ma_arch_x86()&4294967295),(xnr<<32)|(a0&4294967295),(a1<<32)|(a2&4294967295),st,ctx) in
  let ra = ma_vm_eval(ea + 136,(nins<<32)|(ma_arch_a64()&4294967295),(anr<<32)|(a0&4294967295),(a1<<32)|(a2&4294967295),st,ctx) in
  (rx == exp && ra == exp) ? 0 : 1;
/// Validates one seccomp BPF rule probe result.
effect(mmap) fn ma_chk(ex:int, ea:int, nxaw:int, st:int, ctx:int) -> int =
  ma_chk_args(ex, ea, nxaw, 0, st, ctx);

/// Folds one byte into a running FNV-1a 32-bit hash recursively.
effect(mmap) fn ma_fnv_step(st:int, i:int, ctx:int) -> int =
  let p = ma_g32(ctx, 0) | (ma_g32(ctx, 4) << 32) in
  let h = ma_g32(st, 0) in
  let h2 = ((h ^ ma_ub(p, i)) * 16777619) & 4294967295 in
  let _0 = ma_p32(st, 0, h2) in
  st + (_0 & 0);

/// Computes the FNV-1a 32-bit hash of a buffer slice.
effect(mmap) fn ma_fnv32(p:int, n:int, st:int, ctx:int) -> int =
  let _0 = ma_p32(st, 0, 2166136261) in
  let _1 = ma_p32(ctx, 0, p & 4294967295) in
  let _2 = ma_p32(ctx, 4, (p >> 32) & 4294967295) in
  let st2 = iterate(ma_fnv_step, n, st + ((_0 + _1 + _2) & 0), ctx) in
  ma_g32(st2, 0);
