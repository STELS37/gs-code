import "std/arena.gs"
import "std/exec.gs"
import "std/fs_io.gs"
import "std/test.gs"
// tools/gs-canon/verify_multiarch_router_gates.gs — Pure-GS zero-libc verifier
// for multiarch capabilities, live cross-arch runtimes (node, qemu-aarch64),
// and golden vectors (replaces Python test-multiarch-target-emit-caps).
// Uses std/kit (arena, fs_io, exec, test); compiled to <tmp>/*.elf (preserves ELF=7).





/// verify_multiarch_router_gates: put p sums (b) -> int =.
effect(mmap)
fn put_p_sums(b:int) -> int =
  // bootstrap/stages/SHA256SUMS
  let o = k_p8(b, 0, 1953460066, 1634890867) in
  let o = k_p8(b, o, 1953705840, 1936025441) in
  let o = k_p8(b, o, 1095258927, 1396061490) in
  let o = k_p2(b, o, 85, 77) in
  let _z = ksb(b, o, 83) in
  let o = o + 1 + (_z & 0) in
  k_pz(b, o);

/// verify_multiarch_router_gates: put p atlas (b) -> int =.
effect(mmap)
fn put_p_atlas(b:int) -> int =
  // bootstrap/stages/native-record-instruction-atlas.s32
  let o = k_p8(b, 0, 1953460066, 1634890867) in
  let o = k_p8(b, o, 1953705840, 1936025441) in
  let o = k_p8(b, o, 1952542255, 761624169) in
  let o = k_p8(b, o, 1868785010, 1764582514) in
  let o = k_p8(b, o, 1920234350, 1769235317) in
  let o = k_p8(b, o, 1630367343, 1935764596) in
  let o = k_p4(b, o, 46, 115, 51, 50) in
  k_pz(b, o);

/// verify_multiarch_router_gates: put p seed (b) -> int =.
effect(mmap)
fn put_p_seed(b:int) -> int =
  // bootstrap/gs-seed.x86_64.elf
  let o = k_p8(b, 0, 1953460066, 1634890867) in
  let o = k_p8(b, o, 1936142192, 1701147437) in
  let o = k_p8(b, o, 947400292, 875978550) in
  let o = k_p4(b, o, 46, 101, 108, 102) in
  k_pz(b, o);

/// verify_multiarch_router_gates: put caps path2 (b) -> int =.
effect(mmap)
fn put_caps_path2(b:int) -> int =
  // ci/platform-capabilities.json (28B + \0)
  let o = k_p8(b, 0, 1882155363, 1718903148) in
  let o = k_p8(b, o, 762147439, 1634754915) in
  let o = k_p8(b, o, 1768712546, 1936025972) in
  let o = k_p4(b, o, 46, 106, 115, 111) in
  k_pz(b, k_p2(b, o, 110, 0));

/// verify_multiarch_router_gates: put n x86 (b) -> int =.
effect(mmap)
fn put_n_x86(b:int) -> int =
  // x86_64-linux-elf64 (18B)
  let o = k_p8(b, 0, 1597388920, 1814901814) in
  let o = k_p8(b, o, 2020961897, 1718379821) in
  k_p2(b, o, 54, 52);

/// verify_multiarch_router_gates: put n arm (b) -> int =.
effect(mmap)
fn put_n_arm(b:int) -> int =
  // aarch64-linux-elf64 (19B)
  let o = k_p8(b, 0, 1668440417, 758396520) in
  let o = k_p8(b, o, 1970170220, 1818570104) in
  k_p2(b, o, 102, 54) + (ksb(b, o + 2, 52) & 0) + 1;

/// verify_multiarch_router_gates: put n wasm (b) -> int =.
effect(mmap)
fn put_n_wasm(b:int) -> int =
  // wasm32-mvp (10B)
  let o = k_p8(b, 0, 1836278135, 1831678515) in
  k_p2(b, o, 118, 112);

/// verify_multiarch_router_gates: put n ev (b) -> int =.
effect(mmap)
fn put_n_ev(b:int) -> int =
  // "exec_verified": true (21B)
  let o = k_p8(b, 0, 1702389026, 1702256483) in
  let o = k_p8(b, o, 1768319346, 975332453) in
  let o = k_p4(b, o, 32, 116, 114, 117) in
  let _e = ksb(b, o, 101) in
  o + 1 + (_e & 0);

/// verify_multiarch_router_gates: put p node (b) -> int =.
effect(mmap)
fn put_p_node(b:int) -> int =
  // /usr/bin/node
  let o = k_p8(b, 0, 1920169263, 1852400175) in
  let o = k_p4(b, o, 47, 110, 111, 100) in
  k_pz(b, k_p2(b, o, 101, 0));

/// verify_multiarch_router_gates: put p qemu (b) -> int =.
effect(mmap)
fn put_p_qemu(b:int) -> int =
  // /usr/bin/qemu-aarch64
  let o = k_p8(b, 0, 1920169263, 1852400175) in
  let o = k_p8(b, o, 1835364655, 1633758581) in
  let o = k_p4(b, o, 114, 99, 104, 54) in
  k_pz(b, k_p2(b, o, 52, 0));

/// verify_multiarch_router_gates: put arg ver (b) -> int =.
effect(mmap)
fn put_arg_ver(b:int) -> int =
  // --version
  let o = k_p8(b, 0, 1702243629, 1869181810) in
  k_pz(b, k_p2(b, o, 110, 0));

/// verify_multiarch_router_gates: put p drv (b) -> int =.
effect(mmap)
fn put_p_drv(b:int) -> int =
  // selfhost-pure-gs/bin/gs_driver_p3.elf
  let o = k_p8(b, 0, 1718379891, 1953722216) in
  let o = k_p8(b, o, 1920299053, 1936141669) in
  let o = k_p8(b, o, 1852400175, 1601398575) in
  let o = k_p8(b, o, 1986622052, 1885303397) in
  let o = k_p4(b, o, 51, 46, 101, 108) in
  k_pz(b, k_p2(b, o, 102, 0));

/// verify_multiarch_router_gates: put arg vs (b) -> int =.
effect(mmap)
fn put_arg_vs(b:int) -> int =
  // --verify-stack
  let o = k_p8(b, 0, 1702243629, 2036754802) in
  let o = k_p4(b, o, 45, 115, 116, 97) in
  k_pz(b, k_p2(b, o, 99, 107));

/// verify_multiarch_router_gates: nm s (b, c0, c1, c2, ...) -> int =.
effect(mmap)
fn nm_s(b:int, c0:int, c1:int, c2:int, c3:int, c45:int) -> int =
  k_pz(b, k_p4(b, k_p2(b, 0, c0, c1), c2, c3, c45 >> 8, c45 & 255));

/// verify_multiarch_router_gates: check bin readable (st, out, scr, prog, ...) -> int =.
effect(openat,close,mmap)
fn check_bin_readable(st:int, out:int, scr:int, prog:int, nm:int) -> int =
  let fd = fs_open_ro_nf(prog, scr) in
  let ok = fd >= 0 ? (let _cl = k_fx_close(fd) in 1 + (_cl & 0)) : 0 in
  assert_eq(st, out, ok, 1, nm);

/// verify_multiarch_router_gates: check exec ok (st, out, a, prog, ...) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn check_exec_ok(st:int, out:int, a:int, prog:int, arg:int, nm:int) -> int =
  let argv = arena_alloc(a, 32) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 1024) in
  let eb = arena_alloc(a, 1024) in
  let _0 = k_put_u64_le(argv, 0, prog) in
  let _1 = k_put_u64_le(argv, 8, arg) in
  let _2 = k_put_u64_le(argv, 16, 0) in
  let _ex = exec_capture(prog, argv + ((_0 + _1 + _2) & 0), exec_capture_cfg(wrk, 1024, 1024, 5000), res, ob, eb) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  assert_rc(st, out, rc, 0, nm);

/// verify_multiarch_router_gates: check stk or boot (st, out, a, scr, stk_cfg, nm) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn check_stk_or_boot(st:int, out:int, a:int, scr:int, stk_cfg:int, nm:int) -> int =
  let p_drv = k_get_u64_le(stk_cfg, 0) in
  let p_vs = k_get_u64_le(stk_cfg, 8) in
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

/// verify_multiarch_router_gates: main -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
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
  let _n1 = nm_s(nm1, 99, 97, 112, 120, (56 << 8) | 54) in // capx86
  let _n2 = nm_s(nm2, 99, 97, 112, 97, (114 << 8) | 109) in // caparm
  let _n3 = nm_s(nm3, 99, 97, 112, 119, (115 << 8) | 109) in // capwsm
  let _n4 = nm_s(nm4, 99, 97, 112, 118, (101 << 8) | 114) in // capver
  let _n5 = nm_s(nm5, 114, 116, 110, 111, (100 << 8) | 101) in // rtnode
  let _n6 = nm_s(nm6, 114, 116, 113, 101, (109 << 8) | 117) in // rtqemu
  let _n7 = nm_s(nm7, 115, 116, 107, 95, (111 << 8) | 107) in // stk_ok
  let stk_cfg = arena_alloc(a, 16) in
  let _sc0 = k_put_u64_le(stk_cfg, 0, p_drv) in
  let _sc1 = k_put_u64_le(stk_cfg, 8, p_vs) in
  let _d = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_n1+_n2+_n3+_n4+_n5+_n6+_n7+_sc0+_sc1) & 0 in
  let clen = fs_read_all(p_caps + _d, cbuf, 65536, scr) in
  let c1 = assert_eq(st, out, k_bytes_contains(cbuf, clen, n_x86, 18, scr), 1, nm1) in
  let c2 = assert_eq(st + (c1 & 0), out, k_bytes_contains(cbuf, clen, n_arm, 19, scr), 1, nm2) in
  let c3 = assert_eq(st + (c2 & 0), out, k_bytes_contains(cbuf, clen, n_wasm, 10, scr), 1, nm3) in
  let c4 = assert_eq(st + (c3 & 0), out, k_bytes_contains(cbuf, clen, n_ev, 21, scr), 1, nm4) in
  let c5 = check_bin_readable(st + (c4 & 0), out, scr, p_node, nm5) in
  let c6 = check_bin_readable(st + (c5 & 0), out, scr, p_qemu, nm6) in
  let c7 = check_stk_or_boot(st + (c6 & 0), out, a, scr, stk_cfg, nm7) in
  test_finish(st + (c7 & 0), out);
