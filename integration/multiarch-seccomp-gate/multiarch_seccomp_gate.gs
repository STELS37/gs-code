// integration/multiarch-seccomp-gate/multiarch_seccomp_gate.gs
// Contour 4 / Mission 4.3: Pure-GS zero-libc multiarch (x86_64 + aarch64)
// effect-driven seccomp-BPF policy generator & parity verifier.
// Deterministic cBPF emission + built-in BPF VM verification across all effect bits.
// No libc, no external scripts, zero heap allocations.

// Effect bitmask (matches src/selfhost/record-elf-linker.gs el_seccomp_filter_caps)
//   bit 0 (1):  EF_TIME
//   bit 1 (2):  EF_FS_RO
//   bit 2 (4):  EF_FS_RW
//   bit 3 (8):  EF_NET_TCP
//   bit 4 (16): EF_MEM
//   bit 5 (32): EF_FS_DIR
//   bit 6 (64): EF_PROC

fn ms_arch_x86() -> int = 3221225534;     // AUDIT_ARCH_X86_64  (0xC000003E)
fn ms_arch_a64() -> int = 3221225655;     // AUDIT_ARCH_AARCH64 (0xC00000B7)
fn ms_ret_allow() -> int = 2147418112;    // SECCOMP_RET_ALLOW        (0x7FFF0000)
fn ms_ret_kill() -> int = 2147483648;     // SECCOMP_RET_KILL_PROCESS (0x80000000)

// Low-level buffer helpers (struct sock_filter = 8 bytes LE: u16 code, u8 jt, u8 jf, u32 k)
effect(mmap) fn ms_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn ms_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn ms_p16(b:int, o:int, v:int) -> int =
  let _0 = ms_sb(b, o, v & 255) in
  let _1 = ms_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
effect(mmap) fn ms_p32(b:int, o:int, v:int) -> int =
  let _0 = ms_p16(b, o, v & 65535) in
  let _1 = ms_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
effect(mmap) fn ms_g16(b:int, o:int) -> int = ms_ub(b, o) | (ms_ub(b, o + 1) << 8);
effect(mmap) fn ms_g32(b:int, o:int) -> int =
  ms_ub(b, o) | (ms_ub(b, o + 1) << 8) | (ms_ub(b, o + 2) << 16) | (ms_ub(b, o + 3) << 24);

// Emit one 8-byte sock_filter instruction at index idx; returns idx + 1.
effect(mmap) fn ms_ins(p:int, idx:int, op:int, jt:int, jf:int, k:int) -> int =
  let o = idx * 8 in
  let _0 = ms_p16(p, o, op) in
  let _1 = ms_sb(p, o + 2, jt) in
  let _2 = ms_sb(p, o + 3, jf) in
  let _3 = ms_p32(p, o + 4, k) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

// Allow a single syscall number: if (nr == k) return ALLOW;
effect(mmap) fn ms_allow(p:int, idx:int, k:int) -> int =
  let i1 = ms_ins(p, idx, 21, 0, 1, k) in
  ms_ins(p, i1, 6, 0, 0, ms_ret_allow());

effect(mmap) fn ms_allow_opt(p:int, idx:int, en:int, k:int) -> int =
  (en != 0) ? ms_allow(p, idx, k) : idx;

// Canonical multiarch syscall emission from effect mask (arch: 0=x86_64, 1=aarch64).
// Returns instruction count.
effect(mmap) fn ms_emit_policy(p:int, arch:int, mask:int) -> int =
  let expected_arch = (arch == 0) ? ms_arch_x86() : ms_arch_a64() in
  let e_time = (mask & 1) != 0 ? 1 : 0 in
  let e_ro   = (mask & 2) != 0 ? 1 : 0 in
  let e_rw   = (mask & 4) != 0 ? 1 : 0 in
  let e_net  = (mask & 8) != 0 ? 1 : 0 in
  let e_mem  = (mask & 16) != 0 ? 1 : 0 in
  let e_dir  = (mask & 32) != 0 ? 1 : 0 in
  let e_proc = (mask & 64) != 0 ? 1 : 0 in
  let e_fs   = (e_ro != 0 || e_rw != 0) ? 1 : 0 in
  // Prologue: load arch (offset 4), verify match, load nr (offset 0)
  let i0 = ms_ins(p, 0,  32, 0, 0, 4) in
  let i1 = ms_ins(p, i0, 21, 1, 0, expected_arch) in
  let i2 = ms_ins(p, i1, 6,  0, 0, ms_ret_kill()) in
  let i3 = ms_ins(p, i2, 32, 0, 0, 0) in
  // Base zero-libc allowlist: read, write, exit, exit_group
  let i4 = ms_allow(p, i3, (arch == 0) ? 0   : 63) in
  let i5 = ms_allow(p, i4, (arch == 0) ? 1   : 64) in
  let i6 = ms_allow(p, i5, (arch == 0) ? 60  : 93) in
  let i7 = ms_allow(p, i6, (arch == 0) ? 231 : 94) in
  // EF_TIME: clock_gettime, nanosleep, getrandom
  let t0 = ms_allow_opt(p, i7, e_time, (arch == 0) ? 228 : 113) in
  let t1 = ms_allow_opt(p, t0, e_time, (arch == 0) ? 35  : 101) in
  let t2 = ms_allow_opt(p, t1, e_time, (arch == 0) ? 318 : 278) in
  // EF_FS (RO or RW): openat, close, fstat, lseek
  let f0 = ms_allow_opt(p, t2, e_fs, (arch == 0) ? 257 : 56) in
  let f1 = ms_allow_opt(p, f0, e_fs, (arch == 0) ? 3   : 57) in
  let f2 = ms_allow_opt(p, f1, e_fs, (arch == 0) ? 5   : 80) in
  let f3 = ms_allow_opt(p, f2, e_fs, (arch == 0) ? 8   : 62) in
  // EF_FS_RW extensions: fsync, ftruncate, renameat2
  let w0 = ms_allow_opt(p, f3, e_rw, (arch == 0) ? 74  : 82) in
  let w1 = ms_allow_opt(p, w0, e_rw, (arch == 0) ? 77  : 46) in
  let w2 = ms_allow_opt(p, w1, e_rw, (arch == 0) ? 316 : 276) in
  // EF_NET_TCP: socket, connect, accept, bind, listen, sendto, recvfrom
  let n0 = ms_allow_opt(p, w2, e_net, (arch == 0) ? 41 : 198) in
  let n1 = ms_allow_opt(p, n0, e_net, (arch == 0) ? 42 : 203) in
  let n2 = ms_allow_opt(p, n1, e_net, (arch == 0) ? 43 : 202) in
  let n3 = ms_allow_opt(p, n2, e_net, (arch == 0) ? 49 : 200) in
  let n4 = ms_allow_opt(p, n3, e_net, (arch == 0) ? 50 : 201) in
  let n5 = ms_allow_opt(p, n4, e_net, (arch == 0) ? 44 : 206) in
  let n6 = ms_allow_opt(p, n5, e_net, (arch == 0) ? 45 : 207) in
  // EF_MEM: mmap, munmap, brk
  let m0 = ms_allow_opt(p, n6, e_mem, (arch == 0) ? 9  : 222) in
  let m1 = ms_allow_opt(p, m0, e_mem, (arch == 0) ? 11 : 215) in
  let m2 = ms_allow_opt(p, m1, e_mem, (arch == 0) ? 12 : 214) in
  // EF_FS_DIR: getdents64
  let d0 = ms_allow_opt(p, m2, e_dir, (arch == 0) ? 217 : 61) in
  // EF_PROC: clone, execve, wait4, pipe2
  let r0 = ms_allow_opt(p, d0, e_proc, (arch == 0) ? 56  : 220) in
  let r1 = ms_allow_opt(p, r0, e_proc, (arch == 0) ? 59  : 221) in
  let r2 = ms_allow_opt(p, r1, e_proc, (arch == 0) ? 61  : 260) in
  let r3 = ms_allow_opt(p, r2, e_proc, (arch == 0) ? 293 : 59) in
  // Fail-closed default: SECCOMP_RET_KILL_PROCESS
  ms_ins(p, r3, 6, 0, 0, ms_ret_kill());

// Pure-GS cBPF VM step & evaluator (handles LD|W|ABS, JMP|JEQ|K, RET|K)
// State buffer layout (32B): [0..3]=pc, [4..7]=A, [8..11]=done, [12..15]=ret
// Ctx buffer layout (32B): [0..7]=prog_ptr, [8..11]=n_insns, [12..15]=arch, [16..19]=nr
effect(mmap) fn ms_vm_step(st:int, _i:int, ctx:int) -> int =
  let done = ms_g32(st, 8) in
  (done != 0) ? st : (
    let pc = ms_g32(st, 0) in
    let acc = ms_g32(st, 4) in
    let prog = ms_g32(ctx, 0) | (ms_g32(ctx, 4) << 32) in
    let nins = ms_g32(ctx, 8) in
    (pc >= nins) ? (
      let _0 = ms_p32(st, 8, 1) in
      let _1 = ms_p32(st, 12, ms_ret_kill()) in
      st + ((_0 + _1) & 0)
    ) : (
      let o = pc * 8 in
      let op = ms_g16(prog, o) in
      let jt = ms_ub(prog, o + 2) in
      let jf = ms_ub(prog, o + 3) in
      let k  = ms_g32(prog, o + 4) in
      let q_arch = ms_g32(ctx, 12) in
      let q_nr   = ms_g32(ctx, 16) in
      (op == 32) ? (
        let nv = (k == 4) ? q_arch : ((k == 0) ? q_nr : 0) in
        let _0 = ms_p32(st, 4, nv) in
        let _1 = ms_p32(st, 0, pc + 1) in
        st + ((_0 + _1) & 0)
      ) : (op == 21) ? (
        let npc = (acc == k) ? (pc + 1 + jt) : (pc + 1 + jf) in
        let _0 = ms_p32(st, 0, npc) in
        st + (_0 & 0)
      ) : (op == 6) ? (
        let _0 = ms_p32(st, 8, 1) in
        let _1 = ms_p32(st, 12, k) in
        st + ((_0 + _1) & 0)
      ) : (
        let _0 = ms_p32(st, 8, 1) in
        let _1 = ms_p32(st, 12, ms_ret_kill()) in
        st + ((_0 + _1) & 0)
      )
    )
  );

effect(mmap) fn ms_vm_eval(prog:int, nins:int, arch:int, nr:int, st:int, ctx:int) -> int =
  let _0 = ms_p32(st, 0, 0) in
  let _1 = ms_p32(st, 4, 0) in
  let _2 = ms_p32(st, 8, 0) in
  let _3 = ms_p32(st, 12, 0) in
  let _4 = ms_p32(ctx, 0, prog & 4294967295) in
  let _5 = ms_p32(ctx, 4, (prog >> 32) & 4294967295) in
  let _6 = ms_p32(ctx, 8, nins) in
  let _7 = ms_p32(ctx, 12, arch) in
  let _8 = ms_p32(ctx, 16, nr) in
  let st2 = iterate(ms_vm_step, nins + 2, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0), ctx) in
  ms_g32(st2, 12);

// Check one syscall pair (x86_nr, a64_nr) against expected decision (1=allow, 0=kill)
effect(mmap) fn ms_chk_pair(px:int, nx:int, pa:int, na:int, xnr:int, anr:int, want:int, st:int, ctx:int) -> int =
  let exp = (want != 0) ? ms_ret_allow() : ms_ret_kill() in
  let rx = ms_vm_eval(px, nx, ms_arch_x86(), xnr, st, ctx) in
  let ra = ms_vm_eval(pa, na, ms_arch_a64(), anr, st, ctx) in
  (rx == exp && ra == exp) ? 0 : 1;

// Verify full effect parity for a given effect mask. Returns 0 on PASS, nonzero on FAIL.
effect(mmap) fn ms_verify_profile(px:int, pa:int, mask:int, st:int, ctx:int) -> int =
  let nx = ms_emit_policy(px, 0, mask) in
  let na = ms_emit_policy(pa, 1, mask) in
  // 1) Structural instruction-count parity
  let e_cnt = (nx == na && nx >= 13) ? 0 : 1 in
  // 2) Cross-arch spoof rejection (x86 arch on a64 filter and vice versa)
  let rx_spoof = ms_vm_eval(px, nx, ms_arch_a64(), 0, st, ctx) in
  let ra_spoof = ms_vm_eval(pa, na, ms_arch_x86(), 63, st, ctx) in
  let e_sp = (rx_spoof == ms_ret_kill() && ra_spoof == ms_ret_kill()) ? 0 : 2 in
  // 3) Base syscalls always allowed on both arches
  let e_b = ms_chk_pair(px, nx, pa, na, 0, 63, 1, st, ctx)
          + ms_chk_pair(px, nx, pa, na, 1, 64, 1, st, ctx)
          + ms_chk_pair(px, nx, pa, na, 60, 93, 1, st, ctx)
          + ms_chk_pair(px, nx, pa, na, 231, 94, 1, st, ctx) in
  // 4) Effect-gated syscalls (positive if granted, negative if not)
  let e_time = ((mask & 1) != 0) ? 1 : 0 in
  let e_fs   = ((mask & 6) != 0) ? 1 : 0 in
  let e_rw   = ((mask & 4) != 0) ? 1 : 0 in
  let e_net  = ((mask & 8) != 0) ? 1 : 0 in
  let e_mem  = ((mask & 16) != 0) ? 1 : 0 in
  let e_dir  = ((mask & 32) != 0) ? 1 : 0 in
  let e_proc = ((mask & 64) != 0) ? 1 : 0 in
  let e_ef = ms_chk_pair(px, nx, pa, na, 228, 113, e_time, st, ctx)
           + ms_chk_pair(px, nx, pa, na, 257, 56,  e_fs,   st, ctx)
           + ms_chk_pair(px, nx, pa, na, 74,  82,  e_rw,   st, ctx)
           + ms_chk_pair(px, nx, pa, na, 41,  198, e_net,  st, ctx)
           + ms_chk_pair(px, nx, pa, na, 9,   222, e_mem,  st, ctx)
           + ms_chk_pair(px, nx, pa, na, 217, 61,  e_dir,  st, ctx)
           + ms_chk_pair(px, nx, pa, na, 59,  221, e_proc, st, ctx) in
  // 5) Always-denied dangerous syscalls (ptrace: 101/117, reboot: 169/142)
  let e_deny = ms_chk_pair(px, nx, pa, na, 101, 117, 0, st, ctx)
             + ms_chk_pair(px, nx, pa, na, 169, 142, 0, st, ctx) in
  e_cnt + e_sp + e_b + e_ef + e_deny;

// FNV-1a 32-bit hash over byte buffer [0..len)
effect(mmap) fn ms_fnv_step(st:int, i:int, ctx:int) -> int =
  let p = ms_g32(ctx, 0) | (ms_g32(ctx, 4) << 32) in
  let h = ms_g32(st, 0) in
  let b = ms_ub(p, i) in
  let nh = ((h ^ b) * 16777619) & 4294967295 in
  let _0 = ms_p32(st, 0, nh) in
  st + (_0 & 0);

effect(mmap) fn ms_fnv32(p:int, nbytes:int, st:int, ctx:int) -> int =
  let _0 = ms_p32(st, 0, 2166136261) in
  let _1 = ms_p32(ctx, 0, p & 4294967295) in
  let _2 = ms_p32(ctx, 4, (p >> 32) & 4294967295) in
  let st2 = iterate(ms_fnv_step, nbytes, st + ((_0 + _1 + _2) & 0), ctx) in
  ms_g32(st2, 0);

effect(mmap) fn ms_write_ok(outb:int) -> int =
  let _0  = ms_sb(outb, 0,  77) in // M
  let _1  = ms_sb(outb, 1,  65) in // A
  let _2  = ms_sb(outb, 2,  95) in // _
  let _3  = ms_sb(outb, 3,  83) in // S
  let _4  = ms_sb(outb, 4,  69) in // E
  let _5  = ms_sb(outb, 5,  67) in // C
  let _6  = ms_sb(outb, 6,  67) in // C
  let _7  = ms_sb(outb, 7,  79) in // O
  let _8  = ms_sb(outb, 8,  77) in // M
  let _9  = ms_sb(outb, 9,  80) in // P
  let _10 = ms_sb(outb, 10, 95) in // _
  let _11 = ms_sb(outb, 11, 79) in // O
  let _12 = ms_sb(outb, 12, 75) in // K
  let _13 = ms_sb(outb, 13, 10) in // \n
  14 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);

effect(write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? 10 : (
    let px = mem in
    let pa = mem + 2048 in
    let px2 = mem + 4096 in
    let pa2 = mem + 6144 in
    let st = mem + 8192 in
    let ctx = mem + 8256 in
    let outb = mem + 8320 in
    let f0 = ms_verify_profile(px, pa, 0,   st, ctx) in
    let f1 = ms_verify_profile(px, pa, 1,   st, ctx) in
    let f2 = ms_verify_profile(px, pa, 2,   st, ctx) in
    let f3 = ms_verify_profile(px, pa, 4,   st, ctx) in
    let f4 = ms_verify_profile(px, pa, 8,   st, ctx) in
    let f5 = ms_verify_profile(px, pa, 16,  st, ctx) in
    let f6 = ms_verify_profile(px, pa, 32,  st, ctx) in
    let f7 = ms_verify_profile(px, pa, 64,  st, ctx) in
    let f8 = ms_verify_profile(px, pa, 127, st, ctx) in
    let errs = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8 in
    (errs != 0) ? (20 + (errs & 63)) : (
      let n1x = ms_emit_policy(px,  0, 127) in
      let n2x = ms_emit_policy(px2, 0, 127) in
      let n1a = ms_emit_policy(pa,  1, 127) in
      let n2a = ms_emit_policy(pa2, 1, 127) in
      let hx1 = ms_fnv32(px,  n1x * 8, st, ctx) in
      let hx2 = ms_fnv32(px2, n2x * 8, st, ctx) in
      let ha1 = ms_fnv32(pa,  n1a * 8, st, ctx) in
      let ha2 = ms_fnv32(pa2, n2a * 8, st, ctx) in
      ((n1x != n2x) || (n1a != n2a) || (hx1 != hx2) || (ha1 != ha2) || (hx1 == ha1)) ? 30 : (
        let olen = ms_write_ok(outb) in
        let _w = sys_write(1, outb, olen) in
        0
      )
    )
  );
