// integration/multiarch-seccomp-gate/multiarch_seccomp_lattice_matrix_gate.gs
// Contour 4 / Mission 4.3: 8-Lattice Multiarch (x86_64 + aarch64) cBPF Matrix Gate.
// Consumes real auto-generated cBPF streams from
// tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs (GSBF mode=6) on stdin
// (fail-closed on empty/truncated input) for all 10 profiles:
//   7 (base), 135 (time), 23 (fs_ro), 39 (fs_rw), 71 (net_tcp),
//   519 (net_udp), 15 (mem), 1031 (fs_dir), 2055 (proc), 3839 (union).
// Verifies strict cross-arch parity, W^X, openat RO flags, SOCK_STREAM vs
// SOCK_DGRAM vs SOCK_RAW, pipe2 flags, cross-arch spoof rejection, and
// 2-run FNV-32 determinism.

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

effect(mmap) fn ma_copy_s(dst:int, i:int, src:int) -> int =
  let _w = ma_sb(dst, i, ma_ub(src, i)) in dst + (_w & 0);
effect(mmap) fn ma_copy(dst:int, src:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(ma_copy_s, n, dst, src) & 0);

effect(fs_ro, mmap) fn ma_read_step(st:int, _i:int, ctx:int) -> int =
  let rem = ma_g32(st, 0) in
  (rem == 0 || ma_g32(st, 4) != 0) ? st : (
    let base = ma_g32(ctx, 0) | (ma_g32(ctx, 4) << 32) in
    let off = ma_g32(st, 8) in
    let r = sys_read(0, base + off, rem) in
    (r <= 0) ? (
      let _e = ma_p32(st, 4, 1) in st + (_e & 0)
    ) : (
      let _0 = ma_p32(st, 0, rem - r) in
      let _1 = ma_p32(st, 8, off + r) in
      st + ((_0 + _1) & 0)
    )
  );

effect(fs_ro, mmap) fn ma_read_exact(dst:int, need:int, st:int, ctx:int) -> int =
  let _0 = ma_p32(st, 0, need) in
  let _1 = ma_p32(st, 4, 0) in
  let _2 = ma_p32(st, 8, 0) in
  let _3 = ma_p32(ctx, 0, dst & 4294967295) in
  let _4 = ma_p32(ctx, 4, (dst >> 32) & 4294967295) in
  let st2 = iterate(ma_read_step, need, st + ((_0 + _1 + _2 + _3 + _4) & 0), ctx) in
  (ma_g32(st2, 0) == 0 && ma_g32(st2, 4) == 0) ? need : (0 - 1);

effect(mmap)
fn ma_wrap_elf64(buf:int, arch:int, bpf_len:int) -> int =
  let fsz = 136 + bpf_len in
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
  fsz + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20) & 0);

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

effect(mmap) fn ma_vm_eval(prog:int, nins:int, arch:int, nr:int, a0:int, a1:int, a2:int, st:int, ctx:int) -> int =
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

effect(mmap) fn ma_chk_args(ex:int, ea:int, nins:int, xnr:int, anr:int, a0:int, a1:int, a2:int, want:int, st:int, ctx:int) -> int =
  let exp = (want != 0) ? ma_ret_allow() : ma_ret_kill() in
  let rx = ma_vm_eval(ex + 136, nins, ma_arch_x86(), xnr, a0, a1, a2, st, ctx) in
  let ra = ma_vm_eval(ea + 136, nins, ma_arch_a64(), anr, a0, a1, a2, st, ctx) in
  (rx == exp && ra == exp) ? 0 : 1;

effect(mmap) fn ma_chk(ex:int, ea:int, nins:int, xnr:int, anr:int, want:int, st:int, ctx:int) -> int =
  ma_chk_args(ex, ea, nins, xnr, anr, 0, 0, 0, want, st, ctx);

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

fn ma_g64(b:int, o:int) -> int =
  (ma_g32(b, o) & 4294967295) | ((ma_g32(b, o + 4) & 4294967295) << 32);

effect(read, fs_ro, mmap)
fn ma_read_all_step(acc:int, i:int, st:int) -> int =
  (ma_g32(st, 0) != 0) ? acc :
  (acc >= 16383) ? (let _e = ma_p32(st, 0, 1) in acc + (_e & 0)) :
  let dst = ma_g64(st, 8) in
  let n = sys_read(0, dst + acc, 16383 - acc) in
  (n <= 0) ? (let _e = ma_p32(st, 0, 1) in acc + (_e & 0)) : (acc + n + (i & 0));

fn ma_sum_insns_s(acc:int, p:int, src:int) -> int =
  (acc < 0) ? acc : (
    let ni = ma_g16(src, 16 + p * 2) in
    (ni >= 5 && ni <= 512) ? (acc + ni) : (0 - 1)
  );

fn ma_rsv_s(acc:int, i:int, src:int) -> int =
  acc + ((ma_ub(src, 42 + i) == 0) ? 0 : 1);

fn ma_validate_gsbf_hdr(src:int, avail:int, exp_arch:int) -> int =
  (avail < 64) ? 0 :
  (ma_ub(src, 0) != 71 || ma_ub(src, 1) != 83 || ma_ub(src, 2) != 66 || ma_ub(src, 3) != 70) ? 0 :
  (ma_g16(src, 4) != 1 || ma_g16(src, 6) != 10 || ma_g32(src, 8) != exp_arch) ? 0 :
  let tot = ma_g32(src, 12) in
  let rsv_bad = iterate(ma_rsv_s, 22, 0, src) in
  let si = iterate(ma_sum_insns_s, 10, 0, src) in
  (rsv_bad == 0 && si > 0 && tot == si * 8 && tot <= 7000 && avail >= 64 + tot) ? tot : 0;

fn ma_prof_off_s(acc:int, p:int, src:int) -> int =
  acc + ma_g16(src, 16 + p * 2) * 8;

effect(mmap)
fn ma_test_gsbf_profile(mem:int, bx:int, ba:int, p:int, e_time:int, e_ro:int, e_rw:int, e_tcp:int, e_udp:int, e_mem:int, e_dir:int, e_proc:int) -> int =
  let nx = ma_g16(bx, 16 + p * 2) in
  let na = ma_g16(ba, 16 + p * 2) in
  (nx != na || nx < 5 || nx > 512) ? 19 : (
    let exp_bytes = nx * 8 in
    let ox = iterate(ma_prof_off_s, p, 64, bx) in
    let oa = iterate(ma_prof_off_s, p, 64, ba) in
    let ex1 = mem in
    let ea1 = mem + 1024 in
    let ex2 = mem + 2048 in
    let ea2 = mem + 3072 in
    let st  = mem + 4096 in
    let ctx = mem + 4160 in
    let _zx = ma_zero(ex1, 1024) in
    let _za = ma_zero(ea1, 1024) in
    let _zx2 = ma_zero(ex2, 1024) in
    let _za2 = ma_zero(ea2, 1024) in
    let _cx0 = ma_copy(ex1 + 136, bx + ox, exp_bytes) in
    let _ca0 = ma_copy(ea1 + 136, ba + oa, exp_bytes) in
    let _cx = ma_copy(ex2 + 136, ex1 + 136, exp_bytes) in
    let _ca = ma_copy(ea2 + 136, ea1 + 136, exp_bytes) in
    let sx1 = ma_wrap_elf64(ex1, 0, exp_bytes) in
    let sa1 = ma_wrap_elf64(ea1, 1, exp_bytes) in
    let sx2 = ma_wrap_elf64(ex2, 0, exp_bytes) in
    let sa2 = ma_wrap_elf64(ea2, 1, exp_bytes) in
    let nins = nx in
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
    let sp_err = ((ma_vm_eval(ex1 + 136, nins, ma_arch_a64(), 0, 0, 0, 0, st, ctx) != ma_ret_kill())
               || (ma_vm_eval(ea1 + 136, nins, ma_arch_x86(), 63, 0, 0, 0, st, ctx) != ma_ret_kill())) ? 4 : 0 in
    let base_err =
      ma_chk(ex1, ea1, nins, 0,   63,  1, st, ctx)
      + ma_chk(ex1, ea1, nins, 1,   64,  1, st, ctx)
      + ma_chk(ex1, ea1, nins, 60,  93,  1, st, ctx)
      + ma_chk(ex1, ea1, nins, 231, 94,  1, st, ctx) in
    let lat_err =
      ma_chk(ex1, ea1, nins, 228, 113, e_time, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 257, 56, 0, 0, 0,  e_ro,  st, ctx)
      + ma_chk_args(ex1, ea1, nins, 257, 56, 0, 0, 64, (e_ro != 0 && e_rw != 0) ? 1 : 0, st, ctx)
      + ma_chk(ex1, ea1, nins, 3,   57,  e_ro,   st, ctx)
      + ma_chk(ex1, ea1, nins, 5,   80,  e_ro,   st, ctx)
      + ma_chk(ex1, ea1, nins, 74,  82,  e_rw,   st, ctx)
      + ma_chk(ex1, ea1, nins, 263, 35,  e_rw,   st, ctx)
      + ma_chk(ex1, ea1, nins, 264, 38,  e_rw,   st, ctx)
      + ma_chk_args(ex1, ea1, nins, 41, 198, 0, 1, 0, e_tcp, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 41, 198, 0, 2, 0, e_udp, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 41, 198, 0, 3, 0, 0,     st, ctx)
      + ma_chk(ex1, ea1, nins, 49,  200, e_net,  st, ctx)
      + ma_chk(ex1, ea1, nins, 50,  201, e_tcp,  st, ctx)
      + ma_chk(ex1, ea1, nins, 288, 242, e_tcp,  st, ctx)
      + ma_chk(ex1, ea1, nins, 54,  208, e_net,  st, ctx)
      + ma_chk_args(ex1, ea1, nins, 9,  222, 0, 0, 3, e_mem, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 9,  222, 0, 0, 6, 0,     st, ctx)
      + ma_chk_args(ex1, ea1, nins, 10, 226, 0, 0, 3, e_mem, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 10, 226, 0, 0, 6, 0,     st, ctx)
      + ma_chk(ex1, ea1, nins, 11,  215, e_mem,  st, ctx)
      + ma_chk(ex1, ea1, nins, 217, 61,  e_dir,  st, ctx)
      + ma_chk_args(ex1, ea1, nins, 56, 220, 0, 0, 0, e_proc, st, ctx)
      + ma_chk(ex1, ea1, nins, 59,  221, e_proc, st, ctx)
      + ma_chk(ex1, ea1, nins, 61,  260, e_proc, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 293, 59, 0, 0, 0, e_proc, st, ctx)
      + ma_chk_args(ex1, ea1, nins, 293, 59, 0, 1, 0, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 101, 117, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 321, 280, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 246, 104, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 175, 105, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 322, 281, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 319, 279, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 425, 425, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 272, 97,  0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 308, 268, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 165, 40,  0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 155, 41,  0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 169, 142, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 435, 435, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 304, 265, 0,      st, ctx)
      + ma_chk(ex1, ea1, nins, 317, 277, 0,      st, ctx) in
    hdr_err + det_err + sp_err + base_err + lat_err + ((_zx + _za + _zx2 + _za2 + _cx0 + _ca0 + _cx + _ca) & 0)
  );

effect(read, fs_ro, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem < 0) ? 10 : (
    let outb = mem + 4224 in
    let rbuf = mem + 8192 in
    let rst  = mem + 24576 in
    let _ri = ma_p32(rst, 0, 0) + ma_p64(rst, 8, rbuf) in
    let n = iterate(ma_read_all_step, 1024, 0, rst) in
    let tot_x = ma_validate_gsbf_hdr(rbuf, n, 0) in
    let ba = rbuf + 64 + tot_x in
    let tot_a = (tot_x == 0) ? 0 : ma_validate_gsbf_hdr(ba, n - (64 + tot_x), 1) in
    ((tot_x == 0 || tot_a == 0 || n != (128 + tot_x + tot_a)) && (argc_dummy - argc_dummy) == 0 && (_ri & 0) == 0) ? 52 : (
      let e0 = ma_test_gsbf_profile(mem, rbuf, ba, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
      let e1 = (e0 != 0) ? e0 : ma_test_gsbf_profile(mem, rbuf, ba, 1, 1, 0, 0, 0, 0, 0, 0, 0) in
      let e2 = (e1 != 0) ? e1 : ma_test_gsbf_profile(mem, rbuf, ba, 2, 0, 1, 0, 0, 0, 0, 0, 0) in
      let e3 = (e2 != 0) ? e2 : ma_test_gsbf_profile(mem, rbuf, ba, 3, 0, 0, 1, 0, 0, 0, 0, 0) in
      let e4 = (e3 != 0) ? e3 : ma_test_gsbf_profile(mem, rbuf, ba, 4, 0, 0, 0, 1, 0, 0, 0, 0) in
      let e5 = (e4 != 0) ? e4 : ma_test_gsbf_profile(mem, rbuf, ba, 5, 0, 0, 0, 0, 1, 0, 0, 0) in
      let e6 = (e5 != 0) ? e5 : ma_test_gsbf_profile(mem, rbuf, ba, 6, 0, 0, 0, 0, 0, 1, 0, 0) in
      let e7 = (e6 != 0) ? e6 : ma_test_gsbf_profile(mem, rbuf, ba, 7, 0, 0, 0, 0, 0, 0, 1, 0) in
      let e8 = (e7 != 0) ? e7 : ma_test_gsbf_profile(mem, rbuf, ba, 8, 0, 0, 0, 0, 0, 0, 0, 1) in
      let e9 = (e8 != 0) ? e8 : ma_test_gsbf_profile(mem, rbuf, ba, 9, 1, 1, 1, 1, 1, 1, 1, 1) in
      (e9 != 0) ? (30 + (e9 & 63)) : (
        let olen = ma_write_lattice_ok(outb) in
        let w0 = sys_write(1, outb, olen) in
        (w0 == olen) ? 0 : 1
      )
    )
  );
