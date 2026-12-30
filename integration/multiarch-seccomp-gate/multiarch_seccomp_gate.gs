// integration/multiarch-seccomp-gate/multiarch_seccomp_gate.gs
// Contour 4 / Mission 4.3: Pure-GS zero-libc multiarch (x86_64 + aarch64)
// effect-driven seccomp-BPF policy parity verifier.
// Consumes real auto-generated cBPF streams from
// tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs (GSBF mode=6) on stdin
// (fail-closed on empty/truncated input) across 9 profiles:
//   7 (base), 135 (time), 23 (fs_ro), 39 (fs_rw), 71 (net_tcp),
//   15 (mem), 1031 (fs_dir), 2055 (proc), 3327 (union).
// No libc, no external scripts, zero heap allocations.

/// Returns the Linux AUDIT_ARCH_X86_64 constant.
fn ms_arch_x86() -> int = 3221225534;     // AUDIT_ARCH_X86_64  (0xC000003E)
/// Returns the Linux AUDIT_ARCH_AARCH64 constant.
fn ms_arch_a64() -> int = 3221225655;     // AUDIT_ARCH_AARCH64 (0xC00000B7)
/// Returns the SECCOMP_RET_ALLOW BPF return action.
fn ms_ret_allow() -> int = 2147418112;    // SECCOMP_RET_ALLOW        (0x7FFF0000)
/// Returns the SECCOMP_RET_KILL_PROCESS BPF return action.
fn ms_ret_kill() -> int = 2147483648;     // SECCOMP_RET_KILL_PROCESS (0x80000000)

/// Loads an unsigned byte from a buffer at the given offset.
effect(mmap) fn ms_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
effect(mmap) fn ms_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Writes a 16-bit integer in little-endian order.
effect(mmap) fn ms_p16(b:int, o:int, v:int) -> int =
  let _0 = ms_sb(b, o, v & 255) in
  let _1 = ms_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
/// Writes a 32-bit integer in little-endian order.
effect(mmap) fn ms_p32(b:int, o:int, v:int) -> int =
  let _0 = ms_p16(b, o, v & 65535) in
  let _1 = ms_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
/// Reads a 16-bit integer in little-endian order.
effect(mmap) fn ms_g16(b:int, o:int) -> int = buf_u64(b, o) & 65535;
/// Reads a 32-bit integer in little-endian order.
effect(mmap) fn ms_g32(b:int, o:int) -> int =
  ms_ub(b, o) | (ms_ub(b, o + 1) << 8) | (ms_ub(b, o + 2) << 16) | (ms_ub(b, o + 3) << 24);

/// Recursively copies bytes between buffers.
effect(mmap) fn ms_copy_s(dst:int, i:int, src:int) -> int =
  let _w = ms_sb(dst, i, ms_ub(src, i)) in dst + (_w & 0);
/// Copies a byte slice between buffers.
effect(mmap) fn ms_copy(dst:int, src:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(ms_copy_s, n, dst, src) & 0);

/// Recursively reads remaining bytes from a file descriptor.
effect(fs_ro, mmap) fn ms_read_step(st:int, _i:int, ctx:int) -> int =
  let rem = ms_g32(st, 0) in
  (rem == 0 || ms_g32(st, 4) != 0) ? st : (
    let base = ms_g32(ctx, 0) | (ms_g32(ctx, 4) << 32) in
    let off = ms_g32(st, 8) in
    let r = sys_read(0, base + off, rem) in
    (r <= 0) ? (
      let _e = ms_p32(st, 4, 1) in st + (_e & 0)
    ) : (r > rem) ? (
      let _e = ms_p32(st, 4, 1) in st + (_e & 0)
    ) : (
      let _0 = ms_p32(st, 0, rem - r) in
      let _1 = ms_p32(st, 8, off + r) in
      st + ((_0 + _1) & 0)
    )
  );

/// Reads an exact byte count from a file descriptor.
effect(fs_ro, mmap) fn ms_read_exact(dst:int, need:int, st:int, ctx:int) -> int =
  let _0 = ms_p32(st, 0, need) in
  let _1 = ms_p32(st, 4, 0) in
  let _2 = ms_p32(st, 8, 0) in
  let _3 = ms_p32(ctx, 0, dst & 4294967295) in
  let _4 = ms_p32(ctx, 4, (dst >> 32) & 4294967295) in
  let st2 = iterate(ms_read_step, need, st + ((_0 + _1 + _2 + _3 + _4) & 0), ctx) in
  (ms_g32(st2, 0) == 0 && ms_g32(st2, 4) == 0) ? need : (0 - 1);

// Pure-GS cBPF VM step & evaluator (handles LD|W|ABS, ALU|AND|K, JMP|JEQ|K, RET|K)
/// Executes one classic BPF virtual machine instruction step.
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
      let q_a0   = ms_g32(ctx, 20) in
      let q_a1   = ms_g32(ctx, 24) in
      let q_a2   = ms_g32(ctx, 28) in
      (op == 32) ? (
        let nv = (k == 4) ? q_arch : ((k == 0) ? q_nr : ((k == 16) ? q_a0 : ((k == 24) ? q_a1 : ((k == 32) ? q_a2 : 0)))) in
        let _0 = ms_p32(st, 4, nv) in
        let _1 = ms_p32(st, 0, pc + 1) in
        st + ((_0 + _1) & 0)
      ) : (op == 84) ? (
        let _0 = ms_p32(st, 4, acc & k) in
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

/// Evaluates a classic BPF filter against a synthetic seccomp_data struct.
effect(mmap) fn ms_vm_eval(prog:int, na:int, nr0:int, a12:int, st:int, ctx:int) -> int =
  let nins = (na >> 32) & 4294967295 in
  let arch = na & 4294967295 in
  let nr = (nr0 >> 32) & 4294967295 in
  let a0 = nr0 & 4294967295 in
  let a1 = (a12 >> 32) & 4294967295 in
  let a2 = a12 & 4294967295 in
  let _0 = ms_p32(st, 0, 0) in
  let _1 = ms_p32(st, 4, 0) in
  let _2 = ms_p32(st, 8, 0) in
  let _3 = ms_p32(st, 12, 0) in
  let _4 = ms_p32(ctx, 0, prog & 4294967295) in
  let _5 = ms_p32(ctx, 4, (prog >> 32) & 4294967295) in
  let _6 = ms_p32(ctx, 8, nins) in
  let _7 = ms_p32(ctx, 12, arch) in
  let _8 = ms_p32(ctx, 16, nr) in
  let _9 = ms_p32(ctx, 20, a0) in
  let _a = ms_p32(ctx, 24, a1) in
  let _b = ms_p32(ctx, 28, a2) in
  let st2 = iterate(ms_vm_step, nins + 6, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0), ctx) in
  ms_g32(st2, 12);

/// Checks whether a syscall number and argument match expected policy.
effect(mmap) fn ms_chk_args(px:int, pa:int, nxaw:int, a012:int, st:int, ctx:int) -> int =
  let nins = nxaw & 65535 in
  let xnr = (nxaw >> 16) & 65535 in
  let anr = (nxaw >> 32) & 65535 in
  let want = (nxaw >> 48) & 1 in
  let a0 = a012 & 65535 in
  let a1 = (a012 >> 16) & 65535 in
  let a2 = (a012 >> 32) & 65535 in
  let exp = (want != 0) ? ms_ret_allow() : ms_ret_kill() in
  let rx = ms_vm_eval(px,(nins<<32)|(ms_arch_x86()&4294967295),(xnr<<32)|(a0&4294967295),(a1<<32)|(a2&4294967295),st,ctx) in
  let ra = ms_vm_eval(pa,(nins<<32)|(ms_arch_a64()&4294967295),(anr<<32)|(a0&4294967295),(a1<<32)|(a2&4294967295),st,ctx) in
  (rx == exp && ra == exp) ? 0 : 1;

/// Validates allow/deny outcomes for a pair of architecture probes.
effect(mmap) fn ms_chk_pair(px:int, pa:int, nxaw:int, st:int, ctx:int) -> int =
  ms_chk_args(px, pa, nxaw, 0, st, ctx);

/// Folds one byte into a running FNV-1a 32-bit hash recursively.
effect(mmap) fn ms_fnv_step(st:int, i:int, ctx:int) -> int =
  let p = ms_g32(ctx, 0) | (ms_g32(ctx, 4) << 32) in
  let h = ms_g32(st, 0) in
  let b = ms_ub(p, i) in
  let nh = ((h ^ b) * 16777619) & 4294967295 in
  let _0 = ms_p32(st, 0, nh) in
  st + (_0 & 0);

/// Computes the FNV-1a 32-bit hash of a buffer slice.
effect(mmap) fn ms_fnv32(p:int, n:int, st:int, ctx:int) -> int =
  let _0 = ms_p32(st, 0, 2166136261) in
  let _1 = ms_p32(ctx, 0, p & 4294967295) in
  let _2 = ms_p32(ctx, 4, (p >> 32) & 4294967295) in
  let st2 = iterate(ms_fnv_step, n, st + ((_0 + _1 + _2) & 0), ctx) in
  ms_g32(st2, 0);

effect(read, fs_ro, mmap)
/// Reads and parses a GSBF9 multiarch seccomp profile file.
effect(fs_ro, mmap) fn ms_read_gsbf9(hdr:int, payload:int, want_arch:int, st:int, ctx:int) -> int =
  let rh = ms_read_exact(hdr, 64, st, ctx) in
  (rh != 64) ? (0 - 1) :
  let ok_m = (buf_u64(hdr, 0) == 2533280264115015) ? 1 : 0 in
  let ok_v = (ms_g32(hdr, 8) == want_arch) ? 1 : 0 in
  let tot = ms_g32(hdr, 12) in
  let sum_n = ms_g16(hdr, 16) + ms_g16(hdr, 18) + ms_g16(hdr, 20) + ms_g16(hdr, 22) + ms_g16(hdr, 24) + ms_g16(hdr, 26) + ms_g16(hdr, 28) + ms_g16(hdr, 30) + ms_g16(hdr, 32) in
  (ok_m != 1 || ok_v != 1 || tot <= 0 || tot > 4096 || sum_n * 8 != tot) ? (0 - 1) :
  ms_read_exact(payload, tot, st, ctx);

/// Verifies a GSBF9 seccomp profile across x86-64 and AArch64 rules (emask bits: 0=time,1=ro,2=rw,3=tcp,4=mem,5=dir,6=proc).
fn ms_verify_profile(px:int, pa:int, exp_bytes:int, emask:int, st:int, ctx:int) -> int =
  let e_time = emask & 1 in
  let e_ro = (emask >> 1) & 1 in
  let e_rw = (emask >> 2) & 1 in
  let e_tcp = (emask >> 3) & 1 in
  let e_mem = (emask >> 4) & 1 in
  let e_dir = (emask >> 5) & 1 in
  let e_proc = (emask >> 6) & 1 in
  (exp_bytes <= 0 || (exp_bytes & 7) != 0) ? 52 : (
    let nins = exp_bytes / 8 in
    let sp1 = (ms_vm_eval(px,(nins<<32)|(ms_arch_a64()&4294967295),(0<<32)|(0&4294967295),(0<<32)|(0&4294967295),st,ctx) == ms_ret_kill()) ? 0 : 1 in
    let sp2 = (ms_vm_eval(pa,(nins<<32)|(ms_arch_x86()&4294967295),(63<<32)|(0&4294967295),(0<<32)|(0&4294967295),st,ctx) == ms_ret_kill()) ? 0 : 1 in
    let b0 = ms_chk_pair(px,pa,((nins&65535)|((0&65535)<<16)|((63&65535)<<32)|(((1)&1)<<48)),st,ctx) in
    let b1 = ms_chk_pair(px,pa,((nins&65535)|((1&65535)<<16)|((64&65535)<<32)|(((1)&1)<<48)),st,ctx) in
    let b2 = ms_chk_pair(px,pa,((nins&65535)|((60&65535)<<16)|((93&65535)<<32)|(((1)&1)<<48)),st,ctx) in
    let b3 = ms_chk_pair(px,pa,((nins&65535)|((231&65535)<<16)|((94&65535)<<32)|(((1)&1)<<48)),st,ctx) in
    let t0 = ms_chk_pair(px,pa,((nins&65535)|((228&65535)<<16)|((113&65535)<<32)|(((e_time)&1)<<48)),st,ctx) in
    let f0 = ms_chk_args(px,pa,((nins&65535)|((257&65535)<<16)|((56&65535)<<32)|(((e_ro)&1)<<48)),0,st,ctx) in
    let f1 = ms_chk_args(px,pa,((nins&65535)|((257&65535)<<16)|((56&65535)<<32)|((((e_ro != 0 && e_rw != 0) ? 1 : 0)&1)<<48)),((0&65535)|((0&65535)<<16)|((64&65535)<<32)),st,ctx) in
    let f2 = ms_chk_pair(px,pa,((nins&65535)|((3&65535)<<16)|((57&65535)<<32)|(((e_ro)&1)<<48)),st,ctx) in
    let f3 = ms_chk_pair(px,pa,((nins&65535)|((5&65535)<<16)|((80&65535)<<32)|(((e_ro)&1)<<48)),st,ctx) in
    let w0 = ms_chk_pair(px,pa,((nins&65535)|((74&65535)<<16)|((82&65535)<<32)|(((e_rw)&1)<<48)),st,ctx) in
    let n0 = ms_chk_args(px,pa,((nins&65535)|((41&65535)<<16)|((198&65535)<<32)|(((e_tcp)&1)<<48)),((0&65535)|((1&65535)<<16)|((0&65535)<<32)),st,ctx) in
    let n1 = ms_chk_args(px,pa,((nins&65535)|((41&65535)<<16)|((198&65535)<<32)|(((0)&1)<<48)),((0&65535)|((2&65535)<<16)|((0&65535)<<32)),st,ctx) in
    let n2 = ms_chk_args(px,pa,((nins&65535)|((41&65535)<<16)|((198&65535)<<32)|(((0)&1)<<48)),((0&65535)|((3&65535)<<16)|((0&65535)<<32)),st,ctx) in
    let n3 = ms_chk_pair(px,pa,((nins&65535)|((49&65535)<<16)|((200&65535)<<32)|(((e_tcp)&1)<<48)),st,ctx) in
    let n4 = ms_chk_pair(px,pa,((nins&65535)|((50&65535)<<16)|((201&65535)<<32)|(((e_tcp)&1)<<48)),st,ctx) in
    let n5 = ms_chk_pair(px,pa,((nins&65535)|((288&65535)<<16)|((242&65535)<<32)|(((e_tcp)&1)<<48)),st,ctx) in
    let n6 = ms_chk_pair(px,pa,((nins&65535)|((54&65535)<<16)|((208&65535)<<32)|(((e_tcp)&1)<<48)),st,ctx) in
    let m0 = ms_chk_args(px,pa,((nins&65535)|((9&65535)<<16)|((222&65535)<<32)|(((e_mem)&1)<<48)),((0&65535)|((0&65535)<<16)|((3&65535)<<32)),st,ctx) in
    let m1 = ms_chk_args(px,pa,((nins&65535)|((9&65535)<<16)|((222&65535)<<32)|(((0)&1)<<48)),((0&65535)|((0&65535)<<16)|((6&65535)<<32)),st,ctx) in
    let m2 = ms_chk_args(px,pa,((nins&65535)|((10&65535)<<16)|((226&65535)<<32)|(((e_mem)&1)<<48)),((0&65535)|((0&65535)<<16)|((3&65535)<<32)),st,ctx) in
    let m3 = ms_chk_args(px,pa,((nins&65535)|((10&65535)<<16)|((226&65535)<<32)|(((0)&1)<<48)),((0&65535)|((0&65535)<<16)|((6&65535)<<32)),st,ctx) in
    let m4 = ms_chk_pair(px,pa,((nins&65535)|((11&65535)<<16)|((215&65535)<<32)|(((e_mem)&1)<<48)),st,ctx) in
    let d0 = ms_chk_pair(px,pa,((nins&65535)|((217&65535)<<16)|((61&65535)<<32)|(((e_dir)&1)<<48)),st,ctx) in
    let p0 = ms_chk_args(px,pa,((nins&65535)|((56&65535)<<16)|((220&65535)<<32)|(((e_proc)&1)<<48)),0,st,ctx) in
    let p1 = ms_chk_pair(px,pa,((nins&65535)|((59&65535)<<16)|((221&65535)<<32)|(((e_proc)&1)<<48)),st,ctx) in
    let p2 = ms_chk_pair(px,pa,((nins&65535)|((61&65535)<<16)|((260&65535)<<32)|(((e_proc)&1)<<48)),st,ctx) in
    let p3 = ms_chk_args(px,pa,((nins&65535)|((293&65535)<<16)|((59&65535)<<32)|(((e_proc)&1)<<48)),0,st,ctx) in
    let p4 = ms_chk_args(px,pa,((nins&65535)|((293&65535)<<16)|((59&65535)<<32)|(((0)&1)<<48)),((0&65535)|((1&65535)<<16)|((0&65535)<<32)),st,ctx) in
    // Dangerous syscalls always killed: ptrace, reboot, execveat, memfd_create, io_uring_setup, bpf, kexec_load, init_module
    let k0 = ms_chk_pair(px,pa,((nins&65535)|((101&65535)<<16)|((117&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k1 = ms_chk_pair(px,pa,((nins&65535)|((169&65535)<<16)|((142&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k2 = ms_chk_pair(px,pa,((nins&65535)|((322&65535)<<16)|((281&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k3 = ms_chk_pair(px,pa,((nins&65535)|((319&65535)<<16)|((279&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k4 = ms_chk_pair(px,pa,((nins&65535)|((425&65535)<<16)|((425&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k5 = ms_chk_pair(px,pa,((nins&65535)|((321&65535)<<16)|((280&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k6 = ms_chk_pair(px,pa,((nins&65535)|((246&65535)<<16)|((104&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    let k7 = ms_chk_pair(px,pa,((nins&65535)|((175&65535)<<16)|((105&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    sp1 + sp2 + b0 + b1 + b2 + b3 + t0 + f0 + f1 + f2 + f3 + w0
    + n0 + n1 + n2 + n3 + n4 + n5 + n6 + m0 + m1 + m2 + m3 + m4
    + d0 + p0 + p1 + p2 + p3 + p4 + k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7
  );

/// Writes the multiarch seccomp gate PASS message to stdout.
effect(mmap) fn ms_write_ok(outb:int) -> int =
  let _0  = ms_sb(outb, 0,  77) in // M
  let _1  = ms_sb(outb, 1,  83) in // S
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

effect(read, fs_ro, write, mmap, exit_group)
/// Entry point for the multiarch seccomp profile verification gate.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem < 0) ? 10 : (
    let bx = mem in
    let ba = mem + 4096 in
    let px2 = mem + 8192 in
    let pa2 = mem + 12288 in
    let hx = mem + 16384 in
    let ha = mem + 16448 in
    let st = mem + 16512 in
    let ctx = mem + 16576 in
    let outb = mem + 16640 in
    // 9 auto-BPF profiles (x86_64 + aarch64) via framed GSBF mode=6 3 0/1 0
    let rx = ms_read_gsbf9(hx, bx, 0, st, ctx) in
    let ra = (rx > 0) ? ms_read_gsbf9(ha, ba, 1, st, ctx) : (0 - 1) in
    let tr = (rx > 0 && ra == rx) ? sys_read(0, st + 32, 1) : (0 - 1) in
    let hdr_match = (tr == 0 && ms_g16(hx, 16) == ms_g16(ha, 16) && ms_g16(hx, 18) == ms_g16(ha, 18) && ms_g16(hx, 20) == ms_g16(ha, 20) && ms_g16(hx, 22) == ms_g16(ha, 22) && ms_g16(hx, 24) == ms_g16(ha, 24) && ms_g16(hx, 26) == ms_g16(ha, 26) && ms_g16(hx, 28) == ms_g16(ha, 28) && ms_g16(hx, 30) == ms_g16(ha, 30) && ms_g16(hx, 32) == ms_g16(ha, 32)) ? 1 : 0 in
    (hdr_match != 1) ? 52 : (
      let s0 = ms_g16(hx, 16) * 8 in let o0 = 0 in
      let s1 = ms_g16(hx, 18) * 8 in let o1 = o0 + s0 in
      let s2 = ms_g16(hx, 20) * 8 in let o2 = o1 + s1 in
      let s3 = ms_g16(hx, 22) * 8 in let o3 = o2 + s2 in
      let s4 = ms_g16(hx, 24) * 8 in let o4 = o3 + s3 in
      let s5 = ms_g16(hx, 26) * 8 in let o5 = o4 + s4 in
      let s6 = ms_g16(hx, 28) * 8 in let o6 = o5 + s5 in
      let s7 = ms_g16(hx, 30) * 8 in let o7 = o6 + s6 in
      let s8 = ms_g16(hx, 32) * 8 in let o8 = o7 + s7 in
      let f0 = ms_verify_profile(bx + o0, ba + o0, s0, 0, st, ctx) in // mask=7
      let f1 = (f0 != 0) ? f0 : ms_verify_profile(bx + o1, ba + o1, s1, 1, st, ctx) in // mask=135
      let f2 = (f1 != 0) ? f1 : ms_verify_profile(bx + o2, ba + o2, s2, 2, st, ctx) in // mask=23
      let f3 = (f2 != 0) ? f2 : ms_verify_profile(bx + o3, ba + o3, s3, 4, st, ctx) in // mask=39
      let f4 = (f3 != 0) ? f3 : ms_verify_profile(bx + o4, ba + o4, s4, 8, st, ctx) in // mask=71
      let f5 = (f4 != 0) ? f4 : ms_verify_profile(bx + o5, ba + o5, s5, 16, st, ctx) in // mask=15
      let f6 = (f5 != 0) ? f5 : ms_verify_profile(bx + o6, ba + o6, s6, 32, st, ctx) in // mask=1031
      let f7 = (f6 != 0) ? f6 : ms_verify_profile(bx + o7, ba + o7, s7, 64, st, ctx) in // mask=2055
      let f8 = (f7 != 0) ? f7 : ms_verify_profile(bx + o8, ba + o8, s8, 127, st, ctx) in // mask=3327
      let px = bx + o8 in
      let pa = ba + o8 in
      (f8 != 0) ? (20 + (f8 & 63)) : (
        let _cx = ms_copy(px2, px, s8) in
        let _ca = ms_copy(pa2, pa, s8) in
        let hx1 = ms_fnv32(px,  s8, st, ctx) in
        let hx2 = ms_fnv32(px2, s8, st, ctx) in
        let ha1 = ms_fnv32(pa,  s8, st, ctx) in
        let ha2 = ms_fnv32(pa2, s8, st, ctx) in
        ((hx1 != hx2) || (ha1 != ha2) || (hx1 == ha1) || (((_cx + _ca) & 0) != 0)) ? 30 : (
          let olen = ms_write_ok(outb) in
          let _w = sys_write(1, outb, olen) in
          (_w == olen) ? 0 : 1
        )
      )
    )
  );
