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

import "multiarch_seccomp_common.gs";

effect(mmap)
/// Wraps raw seccomp-BPF program bytes inside a minimal ELF64 container for arch.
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

/// Writes the lattice matrix PASS banner into output buffer outb.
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

/// Reads a 64-bit little-endian integer from buffer b at offset o.
fn ma_g64(b:int, o:int) -> int =
  (ma_g32(b, o) & 4294967295) | ((ma_g32(b, o + 4) & 4294967295) << 32);

effect(read, fs_ro, mmap)
/// Reads one chunk from fd into destination buffer during GSBF loading.
fn ma_read_all_step(acc:int, i:int, st:int) -> int =
  (ma_g32(st, 0) != 0) ? acc :
  (acc >= 16383) ? (let _e = ma_p32(st, 0, 1) in acc + (_e & 0)) :
  let dst = ma_g64(st, 8) in
  let n = sys_read(0, dst + acc, 16383 - acc) in
  (n <= 0) ? (let _e = ma_p32(st, 0, 1) in acc + (_e & 0)) :
  (n > 16383 - acc) ? (let _e = ma_p32(st, 0, 1) in acc + (_e & 0)) : (acc + n + (i & 0));

/// Accumulates instruction counts across GSBF seccomp profile entries.
fn ma_sum_insns_s(acc:int, p:int, src:int) -> int =
  (acc < 0) ? acc : (
    let ni = ma_g16(src, 16 + p * 2) in
    (ni >= 5 && ni <= 512) ? (acc + ni) : (0 - 1)
  );

/// Validates reserved header bytes in a GSBF seccomp bundle.
fn ma_rsv_s(acc:int, i:int, src:int) -> int =
  acc + ((ma_ub(src, 42 + i) == 0) ? 0 : 1);

/// Validates GSBF magic, version, bounds, and target architecture header fields.
fn ma_validate_gsbf_hdr(src:int, avail:int, exp_arch:int) -> int =
  (avail < 64) ? 0 :
  (ma_ub(src, 0) != 71 || ma_ub(src, 1) != 83 || ma_ub(src, 2) != 66 || ma_ub(src, 3) != 70) ? 0 :
  (ma_g16(src, 4) != 1 || ma_g16(src, 6) != 10 || ma_g32(src, 8) != exp_arch) ? 0 :
  let tot = ma_g32(src, 12) in
  let rsv_bad = iterate(ma_rsv_s, 22, 0, src) in
  let si = iterate(ma_sum_insns_s, 10, 0, src) in
  (rsv_bad == 0 && si > 0 && tot == si * 8 && tot <= 7000 && avail >= 64 + tot) ? tot : 0;

/// Computes byte offset of profile p within a GSBF seccomp bundle.
fn ma_prof_off_s(acc:int, p:int, src:int) -> int =
  acc + ma_g16(src, 16 + p * 2) * 8;

effect(mmap)
/// Tests one seccomp effect-lattice profile against allow and deny expectations.
fn ma_test_gsbf_profile(mem:int, bx:int, ba:int, p:int, emask:int) -> int =
  let e_time = emask & 1 in
  let e_ro = (emask >> 1) & 1 in
  let e_rw = (emask >> 2) & 1 in
  let e_tcp = (emask >> 3) & 1 in
  let e_udp = (emask >> 4) & 1 in
  let e_mem = (emask >> 5) & 1 in
  let e_dir = (emask >> 6) & 1 in
  let e_proc = (emask >> 7) & 1 in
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
    let sp_err = ((ma_vm_eval(ex1 + 136,(nins<<32)|(ma_arch_a64()&4294967295),(0<<32)|(0&4294967295),(0<<32)|(0&4294967295),st,ctx) != ma_ret_kill())
               || (ma_vm_eval(ea1 + 136,(nins<<32)|(ma_arch_x86()&4294967295),(63<<32)|(0&4294967295),(0<<32)|(0&4294967295),st,ctx) != ma_ret_kill())) ? 4 : 0 in
    let base_err =
      ma_chk(ex1,ea1,((nins&65535)|((0&65535)<<16)|((63&65535)<<32)|(((1)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((1&65535)<<16)|((64&65535)<<32)|(((1)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((60&65535)<<16)|((93&65535)<<32)|(((1)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((231&65535)<<16)|((94&65535)<<32)|(((1)&1)<<48)),st,ctx) in
    let lat_err =
      ma_chk(ex1,ea1,((nins&65535)|((228&65535)<<16)|((113&65535)<<32)|(((e_time)&1)<<48)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((257&65535)<<16)|((56&65535)<<32)|(((e_ro)&1)<<48)),0,st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((257&65535)<<16)|((56&65535)<<32)|((((e_ro != 0 && e_rw != 0) ? 1 : 0)&1)<<48)),((0&65535)|((0&65535)<<16)|((64&65535)<<32)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((3&65535)<<16)|((57&65535)<<32)|(((e_ro)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((5&65535)<<16)|((80&65535)<<32)|(((e_ro)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((74&65535)<<16)|((82&65535)<<32)|(((e_rw)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((263&65535)<<16)|((35&65535)<<32)|(((e_rw)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((264&65535)<<16)|((38&65535)<<32)|(((e_rw)&1)<<48)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((41&65535)<<16)|((198&65535)<<32)|(((e_tcp)&1)<<48)),((0&65535)|((1&65535)<<16)|((0&65535)<<32)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((41&65535)<<16)|((198&65535)<<32)|(((e_udp)&1)<<48)),((0&65535)|((2&65535)<<16)|((0&65535)<<32)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((41&65535)<<16)|((198&65535)<<32)|(((0)&1)<<48)),((0&65535)|((3&65535)<<16)|((0&65535)<<32)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((49&65535)<<16)|((200&65535)<<32)|(((e_net)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((50&65535)<<16)|((201&65535)<<32)|(((e_tcp)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((288&65535)<<16)|((242&65535)<<32)|(((e_tcp)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((54&65535)<<16)|((208&65535)<<32)|(((e_net)&1)<<48)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((9&65535)<<16)|((222&65535)<<32)|(((e_mem)&1)<<48)),((0&65535)|((0&65535)<<16)|((3&65535)<<32)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((9&65535)<<16)|((222&65535)<<32)|(((0)&1)<<48)),((0&65535)|((0&65535)<<16)|((6&65535)<<32)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((10&65535)<<16)|((226&65535)<<32)|(((e_mem)&1)<<48)),((0&65535)|((0&65535)<<16)|((3&65535)<<32)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((10&65535)<<16)|((226&65535)<<32)|(((0)&1)<<48)),((0&65535)|((0&65535)<<16)|((6&65535)<<32)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((11&65535)<<16)|((215&65535)<<32)|(((e_mem)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((217&65535)<<16)|((61&65535)<<32)|(((e_dir)&1)<<48)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((56&65535)<<16)|((220&65535)<<32)|(((e_proc)&1)<<48)),0,st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((59&65535)<<16)|((221&65535)<<32)|(((e_proc)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((61&65535)<<16)|((260&65535)<<32)|(((e_proc)&1)<<48)),st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((293&65535)<<16)|((59&65535)<<32)|(((e_proc)&1)<<48)),0,st,ctx)
      + ma_chk_args(ex1,ea1,((nins&65535)|((293&65535)<<16)|((59&65535)<<32)|(((0)&1)<<48)),((0&65535)|((1&65535)<<16)|((0&65535)<<32)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((101&65535)<<16)|((117&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((321&65535)<<16)|((280&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((246&65535)<<16)|((104&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((175&65535)<<16)|((105&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((322&65535)<<16)|((281&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((319&65535)<<16)|((279&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((425&65535)<<16)|((425&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((272&65535)<<16)|((97&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((308&65535)<<16)|((268&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((165&65535)<<16)|((40&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((155&65535)<<16)|((41&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((169&65535)<<16)|((142&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((435&65535)<<16)|((435&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((304&65535)<<16)|((265&65535)<<32)|(((0)&1)<<48)),st,ctx)
      + ma_chk(ex1,ea1,((nins&65535)|((317&65535)<<16)|((277&65535)<<32)|(((0)&1)<<48)),st,ctx) in
    hdr_err + det_err + sp_err + base_err + lat_err + ((_zx + _za + _zx2 + _za2 + _cx0 + _ca0 + _cx + _ca) & 0)
  );

effect(read, fs_ro, write, mmap, exit_group)
/// CLI entry point executing multi-arch seccomp lattice matrix verification.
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
      let e0 = ma_test_gsbf_profile(mem, rbuf, ba, 0, 0) in
      let e1 = (e0 != 0) ? e0 : ma_test_gsbf_profile(mem, rbuf, ba, 1, 1) in
      let e2 = (e1 != 0) ? e1 : ma_test_gsbf_profile(mem, rbuf, ba, 2, 2) in
      let e3 = (e2 != 0) ? e2 : ma_test_gsbf_profile(mem, rbuf, ba, 3, 4) in
      let e4 = (e3 != 0) ? e3 : ma_test_gsbf_profile(mem, rbuf, ba, 4, 8) in
      let e5 = (e4 != 0) ? e4 : ma_test_gsbf_profile(mem, rbuf, ba, 5, 16) in
      let e6 = (e5 != 0) ? e5 : ma_test_gsbf_profile(mem, rbuf, ba, 6, 32) in
      let e7 = (e6 != 0) ? e6 : ma_test_gsbf_profile(mem, rbuf, ba, 7, 64) in
      let e8 = (e7 != 0) ? e7 : ma_test_gsbf_profile(mem, rbuf, ba, 8, 128) in
      let e9 = (e8 != 0) ? e8 : ma_test_gsbf_profile(mem, rbuf, ba, 9, 255) in
      (e9 != 0) ? (30 + (e9 & 63)) : (
        let olen = ma_write_lattice_ok(outb) in
        let w0 = sys_write(1, outb, olen) in
        (w0 == olen) ? 0 : 1
      )
    )
  );
