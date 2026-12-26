// integration/multiarch-seccomp-gate/multiarch_seccomp_artifact_gate.gs
// Contour 4 / Mission 4.3: End-to-End Multiarch (x86_64 + aarch64)
// seccomp-BPF Artifact Verification Gate.
// Emits static zero-libc ELF64 artifacts for both x86_64 (e_machine=62) and
// aarch64 (e_machine=183) with embedded effect-driven cBPF seccomp filters,
// verifies paired positive/negative enforcement on both arches via built-in
// cBPF VM, verifies cross-arch spoof rejection, and confirms 2-run byte parity.

fn ma_arch_x86() -> int = 3221225534;     // AUDIT_ARCH_X86_64  (0xC000003E)
fn ma_arch_a64() -> int = 3221225655;     // AUDIT_ARCH_AARCH64 (0xC00000B7)
fn ma_ret_allow() -> int = 2147418112;    // SECCOMP_RET_ALLOW        (0x7FFF0000)
fn ma_ret_kill() -> int = 2147483648;     // SECCOMP_RET_KILL_PROCESS (0x80000000)

effect(mmap) fn ma_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn ma_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn ma_p16(b:int, o:int, v:int) -> int =
  let _0 = ma_sb(b, o, v & 255) in
  let _1 = ma_sb(b, o + 1, (v >> 8) & 255) in (_0 + _1) & 0;
effect(mmap) fn ma_p32(b:int, o:int, v:int) -> int =
  let _0 = ma_p16(b, o, v & 65535) in
  let _1 = ma_p16(b, o + 2, (v >> 16) & 65535) in (_0 + _1) & 0;
effect(mmap) fn ma_p64(b:int, o:int, v:int) -> int =
  let _0 = ma_p32(b, o, v & 4294967295) in
  let _1 = ma_p32(b, o + 4, (v >> 32) & 4294967295) in (_0 + _1) & 0;
effect(mmap) fn ma_g16(b:int, o:int) -> int = ma_ub(b, o) | (ma_ub(b, o + 1) << 8);
effect(mmap) fn ma_g32(b:int, o:int) -> int =
  ma_ub(b, o) | (ma_ub(b, o + 1) << 8) | (ma_ub(b, o + 2) << 16) | (ma_ub(b, o + 3) << 24);

effect(mmap) fn ma_zero_s(dst:int, i:int, _u:int) -> int =
  let _w = ma_sb(dst, i, 0) in dst + (_w & 0);
effect(mmap) fn ma_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(ma_zero_s, n, b, 0) & 0);

effect(mmap) fn ma_ins(p:int, idx:int, op:int, jt:int, jf:int, k:int) -> int =
  let o = idx * 8 in
  let _0 = ma_p16(p, o, op) in
  let _1 = ma_sb(p, o + 2, jt) in
  let _2 = ma_sb(p, o + 3, jf) in
  let _3 = ma_p32(p, o + 4, k) in
  idx + 1 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn ma_allow(p:int, idx:int, k:int) -> int =
  let i1 = ma_ins(p, idx, 21, 0, 1, k) in
  ma_ins(p, i1, 6, 0, 0, ma_ret_allow());

effect(mmap) fn ma_allow_opt(p:int, idx:int, en:int, k:int) -> int =
  (en != 0) ? ma_allow(p, idx, k) : idx;

effect(mmap)
fn ma_allow_socktype(p:int, off:int, on:int, nr:int, stype:int) -> int =
  (on == 0) ? off : (
    let i0 = ma_ins(p, off, 21, 0, 4, nr) in
    let i1 = ma_ins(p, i0,  32, 0, 0, 24) in
    let i2 = ma_ins(p, i1,  84, 0, 0, 15) in
    let i3 = ma_ins(p, i2,  21, 0, 1, stype) in
    let i4 = ma_ins(p, i3,   6, 0, 0, ma_ret_allow()) in
    ma_ins(p, i4, 32, 0, 0, 0)
  );

fn ma_emit_bpf_u(p:int, arch:int, e_time:int, e_ro:int, e_rw:int, e_tcp:int, e_udp:int, e_mem:int, e_dir:int, e_proc:int) -> int =
  let e_fs = (e_ro != 0 || e_rw != 0) ? 1 : 0 in
  let e_net = (e_tcp != 0 || e_udp != 0) ? 1 : 0 in
  let i0 = ma_ins(p, 0,  32, 0, 0, 4) in
  let i1 = ma_ins(p, i0, 21, 1, 0, (arch == 0) ? ma_arch_x86() : ma_arch_a64()) in
  let i2 = ma_ins(p, i1, 6,  0, 0, ma_ret_kill()) in
  let i3 = ma_ins(p, i2, 32, 0, 0, 0) in
  let i4 = ma_allow(p, i3, (arch == 0) ? 0   : 63) in
  let i5 = ma_allow(p, i4, (arch == 0) ? 1   : 64) in
  let i6 = ma_allow(p, i5, (arch == 0) ? 60  : 93) in
  let i7 = ma_allow(p, i6, (arch == 0) ? 231 : 94) in
  let t0 = ma_allow_opt(p, i7, e_time, (arch == 0) ? 228 : 113) in
  let t1 = ma_allow_opt(p, t0, e_time, (arch == 0) ? 35  : 101) in
  let t2 = ma_allow_opt(p, t1, e_time, (arch == 0) ? 318 : 278) in
  let f0 = ma_allow_opt(p, t2, e_fs,   (arch == 0) ? 257 : 56) in
  let f1 = ma_allow_opt(p, f0, e_fs,   (arch == 0) ? 3   : 57) in
  let f2 = ma_allow_opt(p, f1, e_fs,   (arch == 0) ? 5   : 80) in
  let f3 = ma_allow_opt(p, f2, e_fs,   (arch == 0) ? 8   : 62) in
  let w0 = ma_allow_opt(p, f3, e_rw,   (arch == 0) ? 74  : 82) in
  let w1 = ma_allow_opt(p, w0, e_rw,   (arch == 0) ? 77  : 46) in
  let w2 = ma_allow_opt(p, w1, e_rw,   (arch == 0) ? 316 : 276) in
  let n0 = ma_allow_socktype(p, w2, e_tcp, (arch == 0) ? 41 : 198, 1) in
  let n1 = ma_allow_socktype(p, n0, e_udp, (arch == 0) ? 41 : 198, 2) in
  let n2 = ma_allow_opt(p, n1, e_tcp,  (arch == 0) ? 42  : 203) in
  let n3 = ma_allow_opt(p, n2, e_tcp,  (arch == 0) ? 43  : 202) in
  let n4 = ma_allow_opt(p, n3, e_net,  (arch == 0) ? 49  : 200) in
  let n5 = ma_allow_opt(p, n4, e_tcp,  (arch == 0) ? 50  : 201) in
  let n6 = ma_allow_opt(p, n5, e_net,  (arch == 0) ? 44  : 206) in
  let n7 = ma_allow_opt(p, n6, e_net,  (arch == 0) ? 45  : 207) in
  let m0 = ma_allow_opt(p, n7, e_mem,  (arch == 0) ? 9   : 222) in
  let m1 = ma_allow_opt(p, m0, e_mem,  (arch == 0) ? 10  : 226) in
  let m2 = ma_allow_opt(p, m1, e_mem,  (arch == 0) ? 11  : 215) in
  let m3 = ma_allow_opt(p, m2, e_mem,  (arch == 0) ? 12  : 214) in
  let d0 = ma_allow_opt(p, m3, e_dir,  (arch == 0) ? 217 : 61) in
  let r0 = ma_allow_opt(p, d0, e_proc, (arch == 0) ? 56  : 220) in
  let r1 = ma_allow_opt(p, r0, e_proc, (arch == 0) ? 59  : 221) in
  let r2 = ma_allow_opt(p, r1, e_proc, (arch == 0) ? 61  : 260) in
  let r3 = ma_allow_opt(p, r2, e_proc, (arch == 0) ? 293 : 59) in
  ma_ins(p, r3, 6, 0, 0, ma_ret_kill());

effect(mmap)
fn ma_emit_elf64_u(buf:int, arch:int, e_time:int, e_ro:int, e_rw:int, e_tcp:int, e_udp:int, e_mem:int, e_dir:int, e_proc:int) -> int =
  let _z = ma_zero(buf, 1024) in
  let nins = ma_emit_bpf_u(buf + 136, arch, e_time, e_ro, e_rw, e_tcp, e_udp, e_mem, e_dir, e_proc) in
  let fsz = 136 + nins * 8 in
  let em = (arch == 0) ? 62 : 183 in
  let _0  = ma_p32(buf, 0, 1179403647) in
  let _1  = ma_sb(buf, 4, 2) in
  let _2  = ma_sb(buf, 5, 1) in
  let _3  = ma_sb(buf, 6, 1) in
  let _4  = ma_p16(buf, 16, 2) in
  let _5  = ma_p16(buf, 18, em) in
  let _6  = ma_p32(buf, 20, 1) in
  let _7  = ma_p64(buf, 24, 4194424) in
  let _8  = ma_p64(buf, 32, 64) in
  let _9  = ma_p16(buf, 52, 64) in
  let _10 = ma_p16(buf, 54, 56) in
  let _11 = ma_p16(buf, 56, 1) in
  let _12 = ma_p32(buf, 64, 1) in
  let _13 = ma_p32(buf, 68, 5) in
  let _14 = ma_p64(buf, 72, 0) in
  let _15 = ma_p64(buf, 80, 4194304) in
  let _16 = ma_p64(buf, 88, 4194304) in
  let _17 = ma_p64(buf, 96, fsz) in
  let _18 = ma_p64(buf, 104, fsz) in
  let _19 = ma_p64(buf, 112, 4096) in
  let _20 = (arch == 0) ? (
    let a = ma_p32(buf, 120, 184) in
    let b = ma_p32(buf, 124, 60) in
    let c = ma_sb(buf, 128, 0) in
    let d = ma_p32(buf, 129, 0) in
    let e = ma_p16(buf, 133, 0) in
    let f = ma_p16(buf, 134, 1285) in
    (a + b + c + d + e + f) & 0
  ) : (
    let a = ma_p32(buf, 120, 3531604232) in
    let b = ma_p32(buf, 124, 3531603968) in
    let c = ma_p32(buf, 128, 3556769793) in
    let d = ma_p32(buf, 132, 3558866944) in
    (a + b + c + d) & 0
  ) in
  fsz + ((_z + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20) & 0);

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
      let q_a1   = ma_g32(ctx, 20) in
      (op == 32) ? (
        let nv = (k == 4) ? q_arch : ((k == 0) ? q_nr : ((k == 24) ? q_a1 : 0)) in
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

effect(mmap) fn ma_vm_eval_a1(prog:int, nins:int, arch:int, nr:int, a1:int, st:int, ctx:int) -> int =
  let _0 = ma_p32(st, 0, 0) in
  let _1 = ma_p32(st, 4, 0) in
  let _2 = ma_p32(st, 8, 0) in
  let _3 = ma_p32(st, 12, 0) in
  let _4 = ma_p32(ctx, 0, prog & 4294967295) in
  let _5 = ma_p32(ctx, 4, (prog >> 32) & 4294967295) in
  let _6 = ma_p32(ctx, 8, nins) in
  let _7 = ma_p32(ctx, 12, arch) in
  let _8 = ma_p32(ctx, 16, nr) in
  let _9 = ma_p32(ctx, 20, a1) in
  let st2 = iterate(ma_vm_step, nins + 4, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0), ctx) in
  ma_g32(st2, 12);

effect(mmap) fn ma_chk_a1(ex:int, ea:int, nins:int, xnr:int, anr:int, a1:int, want:int, st:int, ctx:int) -> int =
  let exp = (want != 0) ? ma_ret_allow() : ma_ret_kill() in
  let rx = ma_vm_eval_a1(ex + 136, nins, ma_arch_x86(), xnr, a1, st, ctx) in
  let ra = ma_vm_eval_a1(ea + 136, nins, ma_arch_a64(), anr, a1, st, ctx) in
  (rx == exp && ra == exp) ? 0 : 1;

effect(mmap) fn ma_chk(ex:int, ea:int, nins:int, xnr:int, anr:int, want:int, st:int, ctx:int) -> int =
  ma_chk_a1(ex, ea, nins, xnr, anr, 0, want, st, ctx);

effect(mmap) fn ma_fnv_step(st:int, i:int, ctx:int) -> int =
  let p = ma_g32(ctx, 0) | (ma_g32(ctx, 4) << 32) in
  let h = ma_g32(st, 0) in
  let h2 = ((h ^ ma_ub(p, i)) * 16777619) & 4294967295 in
  let _0 = ma_p32(st, 0, h2) in
  st + (_0 & 0);

effect(mmap) fn ma_fnv32(p:int, n:int, st:int, ctx:int) -> int =
  let _0 = ma_p32(st, 0, 2166136261) in
  let _1 = ma_p32(ctx, 0, p & 4294967295) in
  let _2 = ma_p32(ctx, 4, (p >> 32) & 4294967295) in
  let st2 = iterate(ma_fnv_step, n, st + ((_0 + _1 + _2) & 0), ctx) in
  ma_g32(st2, 0);

effect(mmap) fn ma_write_lattice_ok(outb:int) -> int =
  let c0  = ma_sb(outb, 0,  77) in // M
  let c1  = ma_sb(outb, 1,  65) in // A
  let c2  = ma_sb(outb, 2,  95) in // _
  let c3  = ma_sb(outb, 3,  76) in // L
  let c4  = ma_sb(outb, 4,  65) in // A
  let c5  = ma_sb(outb, 5,  84) in // T
  let c6  = ma_sb(outb, 6,  84) in // T
  let c7  = ma_sb(outb, 7,  73) in // I
  let c8  = ma_sb(outb, 8,  67) in // C
  let c9  = ma_sb(outb, 9,  69) in // E
  let c10 = ma_sb(outb, 10, 95) in // _
  let c11 = ma_sb(outb, 11, 79) in // O
  let c12 = ma_sb(outb, 12, 75) in // K
  let c13 = ma_sb(outb, 13, 10) in // \n
  14 + ((c0+c1+c2+c3+c4+c5+c6+c7+c8+c9+c10+c11+c12+c13) & 0);

effect(mmap)
fn ma_test_profile(mem:int, e_time:int, e_ro:int, e_rw:int, e_tcp:int, e_udp:int, e_mem:int, e_dir:int, e_proc:int) -> int =
  let ex1 = mem in
  let ea1 = mem + 1024 in
  let ex2 = mem + 2048 in
  let ea2 = mem + 3072 in
  let st  = mem + 4096 in
  let ctx = mem + 4160 in
  let sx1 = ma_emit_elf64_u(ex1, 0, e_time, e_ro, e_rw, e_tcp, e_udp, e_mem, e_dir, e_proc) in
  let sa1 = ma_emit_elf64_u(ea1, 1, e_time, e_ro, e_rw, e_tcp, e_udp, e_mem, e_dir, e_proc) in
  let sx2 = ma_emit_elf64_u(ex2, 0, e_time, e_ro, e_rw, e_tcp, e_udp, e_mem, e_dir, e_proc) in
  let sa2 = ma_emit_elf64_u(ea2, 1, e_time, e_ro, e_rw, e_tcp, e_udp, e_mem, e_dir, e_proc) in
  let nins = (sx1 - 136) / 8 in
  let e_fs = (e_ro != 0 || e_rw != 0) ? 1 : 0 in
  let e_net = (e_tcp != 0 || e_udp != 0) ? 1 : 0 in
  let hdr_err = ((sx1 != sa1) || (sx1 != sx2) || (sa1 != sa2)
              || (ma_g32(ex1, 0) != 1179403647) || (ma_g32(ea1, 0) != 1179403647)
              || (ma_g16(ex1, 18) != 62) || (ma_g16(ea1, 18) != 183)
              || (ma_g16(ex1, 56) != 1) || (ma_g16(ea1, 56) != 1)) ? 1 : 0 in
  let hx1 = ma_fnv32(ex1, sx1, st, ctx) in
  let hx2 = ma_fnv32(ex2, sx2, st, ctx) in
  let ha1 = ma_fnv32(ea1, sa1, st, ctx) in
  let ha2 = ma_fnv32(ea2, sa2, st, ctx) in
  let det_err = ((hx1 != hx2) || (ha1 != ha2) || (hx1 == ha1)) ? 2 : 0 in
  let sp_err = ((ma_vm_eval_a1(ex1 + 136, nins, ma_arch_a64(), 0, 0, st, ctx) != ma_ret_kill())
             || (ma_vm_eval_a1(ea1 + 136, nins, ma_arch_x86(), 63, 0, st, ctx) != ma_ret_kill())) ? 4 : 0 in
  let base_err =
    ma_chk(ex1, ea1, nins, 0,   63,  1, st, ctx)
    + ma_chk(ex1, ea1, nins, 1,   64,  1, st, ctx)
    + ma_chk(ex1, ea1, nins, 60,  93,  1, st, ctx)
    + ma_chk(ex1, ea1, nins, 231, 94,  1, st, ctx) in
  let lat_err =
    ma_chk(ex1, ea1, nins, 228, 113, e_time, st, ctx)
    + ma_chk(ex1, ea1, nins, 35,  101, e_time, st, ctx)
    + ma_chk(ex1, ea1, nins, 318, 278, e_time, st, ctx)
    + ma_chk(ex1, ea1, nins, 257, 56,  e_fs,   st, ctx)
    + ma_chk(ex1, ea1, nins, 3,   57,  e_fs,   st, ctx)
    + ma_chk(ex1, ea1, nins, 74,  82,  e_rw,   st, ctx)
    + ma_chk(ex1, ea1, nins, 77,  46,  e_rw,   st, ctx)
    + ma_chk_a1(ex1, ea1, nins, 41, 198, 1, e_tcp, st, ctx)
    + ma_chk_a1(ex1, ea1, nins, 41, 198, 2, e_udp, st, ctx)
    + ma_chk_a1(ex1, ea1, nins, 41, 198, 3, 0,     st, ctx)
    + ma_chk(ex1, ea1, nins, 42,  203, e_tcp,  st, ctx)
    + ma_chk(ex1, ea1, nins, 43,  202, e_tcp,  st, ctx)
    + ma_chk(ex1, ea1, nins, 44,  206, e_net,  st, ctx)
    + ma_chk(ex1, ea1, nins, 45,  207, e_net,  st, ctx)
    + ma_chk(ex1, ea1, nins, 9,   222, e_mem,  st, ctx)
    + ma_chk(ex1, ea1, nins, 10,  226, e_mem,  st, ctx)
    + ma_chk(ex1, ea1, nins, 11,  215, e_mem,  st, ctx)
    + ma_chk(ex1, ea1, nins, 217, 61,  e_dir,  st, ctx)
    + ma_chk(ex1, ea1, nins, 56,  220, e_proc, st, ctx)
    + ma_chk(ex1, ea1, nins, 59,  221, e_proc, st, ctx)
    + ma_chk(ex1, ea1, nins, 61,  260, e_proc, st, ctx)
    + ma_chk(ex1, ea1, nins, 293, 59,  e_proc, st, ctx)
    + ma_chk(ex1, ea1, nins, 101, 117, 0,      st, ctx)
    + ma_chk(ex1, ea1, nins, 169, 142, 0,      st, ctx) in
  hdr_err + det_err + sp_err + base_err + lat_err;

effect(write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? 10 : (
    let outb = mem + 4224 in
    // 10 profiles: empty, 8 individual lattices (incl. net_tcp & net_udp), full union
    let e0 = ma_test_profile(mem, 0, 0, 0, 0, 0, 0, 0, 0) in
    let e1 = ma_test_profile(mem, 1, 0, 0, 0, 0, 0, 0, 0) in
    let e2 = ma_test_profile(mem, 0, 1, 0, 0, 0, 0, 0, 0) in
    let e3 = ma_test_profile(mem, 0, 0, 1, 0, 0, 0, 0, 0) in
    let e4 = ma_test_profile(mem, 0, 0, 0, 1, 0, 0, 0, 0) in
    let e5 = ma_test_profile(mem, 0, 0, 0, 0, 1, 0, 0, 0) in
    let e6 = ma_test_profile(mem, 0, 0, 0, 0, 0, 1, 0, 0) in
    let e7 = ma_test_profile(mem, 0, 0, 0, 0, 0, 0, 1, 0) in
    let e8 = ma_test_profile(mem, 0, 0, 0, 0, 0, 0, 0, 1) in
    let e9 = ma_test_profile(mem, 1, 1, 1, 1, 1, 1, 1, 1) in
    let errs = e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7 + e8 + e9 in
    (errs != 0) ? (30 + (errs & 63)) : (
      let olen = ma_write_lattice_ok(outb) in
      let w0 = sys_write(1, outb, olen) in
      (w0 == olen) ? 0 : 1
    )
  );
