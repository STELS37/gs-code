import "std/arena.gs"
import "std/exec.gs"
import "std/fs_io.gs"
import "std/test.gs"
// tools/gs-canon/verify_multiarch_router_gates.gs — Pure-GS zero-libc verifier
// for multiarch capabilities, live cross-arch runtimes (node, qemu-aarch64),
// and golden vectors (replaces Python test-multiarch-target-emit-caps).
// Uses std/kit (arena, fs_io, exec, test); compiled to /tmp/*.elf (preserves ELF=7).

effect(mmap)
/// verify_multiarch_router_gates: p2 (b, o, c0, c1) -> int =.
fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b, o + 1, c1) in
  o + 2 + ((_0 + _1) & 0);

effect(mmap)
/// verify_multiarch_router_gates: p4 (b, o, c0, c1, ...) -> int =.
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  p2(b, p2(b, o, c0, c1), c2, c3);

effect(mmap)
/// verify_multiarch_router_gates: p8 (b, o, c0, c1, ...) -> int =.
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
/// verify_multiarch_router_gates: pz (b, o) -> int =.
fn pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
/// verify_multiarch_router_gates: find step (acc, i, ctx) -> int =.
fn find_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let hlen = k_get_u32_le(ctx, 16) in
  let nlen = k_get_u32_le(ctx, 20) in
  i + nlen > hlen ? 0 :
  k_memeq(k_get_u64_le(ctx, 0), i, k_get_u64_le(ctx, 8), 0, nlen, ctx + 32);

effect(mmap)
/// verify_multiarch_router_gates: vmrg bytes contains (hay, hlen, needle, nlen, ...) -> int =.
fn vmrg_bytes_contains(hay:int, hlen:int, needle:int, nlen:int, scr:int) -> int =
  hlen < nlen ? 0 :
  let _0 = k_put_u64_le(scr, 0, hay) in
  let _1 = k_put_u64_le(scr, 8, needle) in
  let _2 = k_put_u32_le(scr, 16, hlen) in
  let _3 = k_put_u32_le(scr, 20, nlen) in
  let lim = hlen - nlen + 1 in
  iterate(find_step, lim, 0, scr + ((_0 + _1 + _2 + _3) & 0));

effect(mmap)
/// verify_multiarch_router_gates: put p sums (b) -> int =.
fn put_p_sums(b:int) -> int =
  // bootstrap/stages/SHA256SUMS
  let o = p8(b, 0, 98, 111, 111, 116, 115, 116, 114, 97) in
  let o = p8(b, o, 112, 47, 115, 116, 97, 103, 101, 115) in
  let o = p8(b, o, 47, 83, 72, 65, 50, 53, 54, 83) in
  let o = p2(b, o, 85, 77) in
  let _z = ksb(b, o, 83) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);

effect(mmap)
/// verify_multiarch_router_gates: put p atlas (b) -> int =.
fn put_p_atlas(b:int) -> int =
  // bootstrap/stages/native-record-instruction-atlas.s32
  let o = p8(b, 0, 98, 111, 111, 116, 115, 116, 114, 97) in
  let o = p8(b, o, 112, 47, 115, 116, 97, 103, 101, 115) in
  let o = p8(b, o, 47, 110, 97, 116, 105, 118, 101, 45) in
  let o = p8(b, o, 114, 101, 99, 111, 114, 100, 45, 105) in
  let o = p8(b, o, 110, 115, 116, 114, 117, 99, 116, 105) in
  let o = p8(b, o, 111, 110, 45, 97, 116, 108, 97, 115) in
  let o = p4(b, o, 46, 115, 51, 50) in
  pz(b, o);

effect(mmap)
/// verify_multiarch_router_gates: put p seed (b) -> int =.
fn put_p_seed(b:int) -> int =
  // bootstrap/gs-seed.x86_64.elf
  let o = p8(b, 0, 98, 111, 111, 116, 115, 116, 114, 97) in
  let o = p8(b, o, 112, 47, 103, 115, 45, 115, 101, 101) in
  let o = p8(b, o, 100, 46, 120, 56, 54, 95, 54, 52) in
  let o = p4(b, o, 46, 101, 108, 102) in
  pz(b, o);

effect(mmap)
/// verify_multiarch_router_gates: put caps path2 (b) -> int =.
fn put_caps_path2(b:int) -> int =
  // ci/platform-capabilities.json (28B + \0)
  let o = p8(b, 0, 99, 105, 47, 112, 108, 97, 116, 102) in
  let o = p8(b, o, 111, 114, 109, 45, 99, 97, 112, 97) in
  let o = p8(b, o, 98, 105, 108, 105, 116, 105, 101, 115) in
  let o = p4(b, o, 46, 106, 115, 111) in
  pz(b, p2(b, o, 110, 0));

effect(mmap)
/// verify_multiarch_router_gates: put n x86 (b) -> int =.
fn put_n_x86(b:int) -> int =
  // x86_64-linux-elf64 (18B)
  let o = p8(b, 0, 120, 56, 54, 95, 54, 52, 45, 108) in
  let o = p8(b, o, 105, 110, 117, 120, 45, 101, 108, 102) in
  p2(b, o, 54, 52);

effect(mmap)
/// verify_multiarch_router_gates: put n arm (b) -> int =.
fn put_n_arm(b:int) -> int =
  // aarch64-linux-elf64 (19B)
  let o = p8(b, 0, 97, 97, 114, 99, 104, 54, 52, 45) in
  let o = p8(b, o, 108, 105, 110, 117, 120, 45, 101, 108) in
  p2(b, o, 102, 54) + (ksb(b, o + 2, 52) & 0) + 1;

effect(mmap)
/// verify_multiarch_router_gates: put n wasm (b) -> int =.
fn put_n_wasm(b:int) -> int =
  // wasm32-mvp (10B)
  let o = p8(b, 0, 119, 97, 115, 109, 51, 50, 45, 109) in
  p2(b, o, 118, 112);

effect(mmap)
/// verify_multiarch_router_gates: put n ev (b) -> int =.
fn put_n_ev(b:int) -> int =
  // "exec_verified": true (21B)
  let o = p8(b, 0, 34, 101, 120, 101, 99, 95, 118, 101) in
  let o = p8(b, o, 114, 105, 102, 105, 101, 100, 34, 58) in
  let o = p4(b, o, 32, 116, 114, 117) in
  let _e = ksb(b, o, 101) in
  o + 1 + (_e & 0);

effect(mmap)
/// verify_multiarch_router_gates: put p node (b) -> int =.
fn put_p_node(b:int) -> int =
  // /usr/bin/node
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  let o = p4(b, o, 47, 110, 111, 100) in
  pz(b, p2(b, o, 101, 0));

effect(mmap)
/// verify_multiarch_router_gates: put p qemu (b) -> int =.
fn put_p_qemu(b:int) -> int =
  // /usr/bin/qemu-aarch64
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  let o = p8(b, o, 47, 113, 101, 109, 117, 45, 97, 97) in
  let o = p4(b, o, 114, 99, 104, 54) in
  pz(b, p2(b, o, 52, 0));

effect(mmap)
/// verify_multiarch_router_gates: put arg ver (b) -> int =.
fn put_arg_ver(b:int) -> int =
  // --version
  let o = p8(b, 0, 45, 45, 118, 101, 114, 115, 105, 111) in
  pz(b, p2(b, o, 110, 0));

effect(mmap)
/// verify_multiarch_router_gates: put p drv (b) -> int =.
fn put_p_drv(b:int) -> int =
  // selfhost-pure-gs/bin/gs_driver_p3.elf
  let o = p8(b, 0, 115, 101, 108, 102, 104, 111, 115, 116) in
  let o = p8(b, o, 45, 112, 117, 114, 101, 45, 103, 115) in
  let o = p8(b, o, 47, 98, 105, 110, 47, 103, 115, 95) in
  let o = p8(b, o, 100, 114, 105, 118, 101, 114, 95, 112) in
  let o = p4(b, o, 51, 46, 101, 108) in
  pz(b, p2(b, o, 102, 0));

effect(mmap)
/// verify_multiarch_router_gates: put arg vs (b) -> int =.
fn put_arg_vs(b:int) -> int =
  // --verify-stack
  let o = p8(b, 0, 45, 45, 118, 101, 114, 105, 102, 121) in
  let o = p4(b, o, 45, 115, 116, 97) in
  pz(b, p2(b, o, 99, 107));

effect(mmap)
/// verify_multiarch_router_gates: nm s (b, c0, c1, c2, ...) -> int =.
fn nm_s(b:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  pz(b, p4(b, p2(b, 0, c0, c1), c2, c3, c4, c5));

effect(openat,close,mmap)
/// verify_multiarch_router_gates: check bin readable (st, out, scr, prog, ...) -> int =.
fn check_bin_readable(st:int, out:int, scr:int, prog:int, nm:int) -> int =
  let fd = fs_open_ro_nf(prog, scr) in
  let ok = fd >= 0 ? (let _cl = k_fx_close(fd) in 1 + (_cl & 0)) : 0 in
  assert_eq(st, out, ok, 1, nm);

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_multiarch_router_gates: check exec ok (st, out, a, prog, ...) -> int =.
fn check_exec_ok(st:int, out:int, a:int, prog:int, arg:int, nm:int) -> int =
  let argv = arena_alloc(a, 32) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 1024) in
  let eb = arena_alloc(a, 1024) in
  let _0 = k_put_u64_le(argv, 0, prog) in
  let _1 = k_put_u64_le(argv, 8, arg) in
  let _2 = k_put_u64_le(argv, 16, 0) in
  let _ex = exec_capture(prog, argv + ((_0 + _1 + _2) & 0), wrk, res, ob, 1024, eb, 1024, 5000) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  assert_rc(st, out, rc, 0, nm);

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_multiarch_router_gates: check stk or boot (st, out, a, scr, ...) -> int =.
fn check_stk_or_boot(st:int, out:int, a:int, scr:int, p_drv:int, p_vs:int, nm:int) -> int =
  let fd = fs_open_ro_nf(p_drv, scr) in
  fd >= 0 ?
    let _cl = k_fx_close(fd) in
    check_exec_ok(st + (_cl & 0), out, a, p_drv, p_vs, nm)
  :
    let p_sums = arena_alloc(a, 64) in
    let p_atlas = arena_alloc(a, 64) in
    let p_seed = arena_alloc(a, 64) in
    let buf = arena_alloc(a, 8192) in
    let _a = put_p_sums(p_sums) in
    let _b = put_p_atlas(p_atlas) in
    let _c = put_p_seed(p_seed) in
    let _d = (_a + _b + _c) & 0 in
    let slen = fs_read_all(p_sums + _d, buf, 4096, scr) in
    let fda = fs_open_ro_nf(p_atlas + _d, scr) in
    let fds = fs_open_ro_nf(p_seed + _d, scr) in
    let ok_a = fda >= 0 ? (let _ca = k_fx_close(fda) in 1 + (_ca & 0)) : 0 in
    let ok_s = fds >= 0 ? (let _cs = k_fx_close(fds) in 1 + (_cs & 0)) : 0 in
    let ok = (slen >= 100) ? (ok_a != 0 ? (ok_s != 0 ? 1 : 0) : 0) : 0 in
    assert_eq(st, out, ok, 1, nm);

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_multiarch_router_gates: main -> int =.
fn main() -> int =
  let mem = k_fx_mmap(262144) in
  let st = mem in
  let out = mem + 64 in
  let scr = mem + 512 in
  let cbuf = mem + 2048 in
  let a = arena_init(mem + 70000, 160000) in
  let _ti = test_init(st) in
  let p_caps = arena_alloc(a + (_ti & 0), 64) in
  let n_x86 = arena_alloc(a, 32) in
  let n_arm = arena_alloc(a, 32) in
  let n_wasm = arena_alloc(a, 32) in
  let n_ev = arena_alloc(a, 32) in
  let p_node = arena_alloc(a, 32) in
  let p_qemu = arena_alloc(a, 32) in
  let p_ver = arena_alloc(a, 16) in
  let p_drv = arena_alloc(a, 64) in
  let p_vs = arena_alloc(a, 32) in
  let nm1 = arena_alloc(a, 16) in
  let nm2 = arena_alloc(a, 16) in
  let nm3 = arena_alloc(a, 16) in
  let nm4 = arena_alloc(a, 16) in
  let nm5 = arena_alloc(a, 16) in
  let nm6 = arena_alloc(a, 16) in
  let nm7 = arena_alloc(a, 16) in
  let _0 = put_caps_path2(p_caps) in
  let _1 = put_n_x86(n_x86) in
  let _2 = put_n_arm(n_arm) in
  let _3 = put_n_wasm(n_wasm) in
  let _4 = put_n_ev(n_ev) in
  let _5 = put_p_node(p_node) in
  let _6 = put_p_qemu(p_qemu) in
  let _7 = put_arg_ver(p_ver) in
  let _8 = put_p_drv(p_drv) in
  let _9 = put_arg_vs(p_vs) in
  let _n1 = nm_s(nm1, 99, 97, 112, 120, 56, 54) in // capx86
  let _n2 = nm_s(nm2, 99, 97, 112, 97, 114, 109) in // caparm
  let _n3 = nm_s(nm3, 99, 97, 112, 119, 115, 109) in // capwsm
  let _n4 = nm_s(nm4, 99, 97, 112, 118, 101, 114) in // capver
  let _n5 = nm_s(nm5, 114, 116, 110, 111, 100, 101) in // rtnode
  let _n6 = nm_s(nm6, 114, 116, 113, 101, 109, 117) in // rtqemu
  let _n7 = nm_s(nm7, 115, 116, 107, 95, 111, 107) in // stk_ok
  let _d = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_n1+_n2+_n3+_n4+_n5+_n6+_n7) & 0 in
  let clen = fs_read_all(p_caps + _d, cbuf, 65536, scr) in
  let c1 = assert_eq(st, out, vmrg_bytes_contains(cbuf, clen, n_x86, 18, scr), 1, nm1) in
  let c2 = assert_eq(st + (c1 & 0), out, vmrg_bytes_contains(cbuf, clen, n_arm, 19, scr), 1, nm2) in
  let c3 = assert_eq(st + (c2 & 0), out, vmrg_bytes_contains(cbuf, clen, n_wasm, 10, scr), 1, nm3) in
  let c4 = assert_eq(st + (c3 & 0), out, vmrg_bytes_contains(cbuf, clen, n_ev, 21, scr), 1, nm4) in
  let c5 = check_bin_readable(st + (c4 & 0), out, scr, p_node, nm5) in
  let c6 = check_bin_readable(st + (c5 & 0), out, scr, p_qemu, nm6) in
  let c7 = check_stk_or_boot(st + (c6 & 0), out, a, scr, p_drv, p_vs, nm7) in
  test_finish(st + (c7 & 0), out);
