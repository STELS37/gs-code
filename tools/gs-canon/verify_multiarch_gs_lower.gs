import "std/arena.gs"
import "std/exec.gs"
import "std/fs_io.gs"
import "std/test.gs"
// tools/gs-canon/verify_multiarch_gs_lower.gs — Pure-GS zero-libc verifier
// for test-multiarch-gs-lower (replaces Python scripts/gs-target-emit.py).
// Verifies:
// 1. fnv256: pure-GS FNV-1a(256) == 0xfd23211052fbcb25 ((0 - 206284803933484251))
// 2. crc64s: pure-GS IEEE CRC32(64) == 0x4f82d5e0 (1333974496)
// 3. algscl: fib_iter(10)==55, fib_iter(20)==6765, sum_odd_until(20,10)==25, bit_ops(42)==320
// 4. wsmmem: real wasm32-mvp 64 KiB linear-memory roundtrip + OOB/unreachable traps via /usr/bin/node
// 5. a64oob: real 4,116 B zero-libc aarch64-linux-elf64 SIGSEGV OOB trap (rc==139) via /usr/bin/qemu-aarch64
// 6. capok1: ci/platform-capabilities.json readable & zero refs to gs-target-emit.py

/// verify_multiarch_gs_lower: nm6 (b, w6) -> int =.
effect(mmap)
fn nm6(b:int, w6:int) -> int =
  let o = k_p4(b, k_p2(b, 0, w6 & 255, (w6 >> 8) & 255), (w6 >> 16) & 255, (w6 >> 24) & 255, (w6 >> 32) & 255, (w6 >> 40) & 255) in
  let _z = ksb(b, o, 0) in
  o + 1 + (_z & 0);

/// verify_multiarch_gs_lower: put wasm mem (b) -> int =.
effect(mmap)
fn put_wasm_mem(b:int) -> int =
  let o = k_p8(b, 0, 1836278016, 1) in
  let o = k_p8(b, o, 1610746625, 25132802) in
  let o = k_p8(b, o, 16801919, 50594687) in
  let o = k_p8(b, o, 83951872, 16777475) in
  let o = k_p8(b, o, 100934919, 1869440365) in
  let o = k_p8(b, o, 162162, 7631362) in
  let o = k_p8(b, o, 1869547520, 1869373282) in
  let o = k_p8(b, o, 16802913, 1651470088) in
  let o = k_p8(b, o, 1634890847, 167903344) in
  let o = k_p8(b, o, 918302, 18874400) in
  let o = k_p8(b, o, 536871478, 141312) in
  let o = k_p8(b, o, 1090521355, 671350782) in
  let o = k_p4(b, o, 2, 0, 11, 3) in
  let o = k_p2(b, o, 0, 0) in
  let _z = ksb(b, o, 11) in
  let o = o + 1 + (_z & 0) in
  o;
/// verify_multiarch_gs_lower: put p node (b) -> int =.
effect(mmap)
fn put_p_node(b:int) -> int =
  let o = k_p8(b, 0, 1920169263, 1852400175) in
  let o = k_p4(b, o, 47, 110, 111, 100) in
  let o = k_p2(b, o, 101, 0) in
  o;
/// verify_multiarch_gs_lower: put p qemu (b) -> int =.
effect(mmap)
fn put_p_qemu(b:int) -> int =
  let o = k_p8(b, 0, 1920169263, 1852400175) in
  let o = k_p8(b, o, 1835364655, 1633758581) in
  let o = k_p4(b, o, 114, 99, 104, 54) in
  let o = k_p2(b, o, 52, 0) in
  o;
/// verify_multiarch_gs_lower: put arg e (b) -> int =.
effect(mmap)
fn put_arg_e(b:int) -> int =
  let o = k_p2(b, 0, 45, 101) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
/// verify_multiarch_gs_lower: put js (b) -> int =.
effect(mmap)
fn put_js(b:int) -> int =
  let o = k_p8(b, 0, 1936617315, 1936072820) in
  let o = k_p8(b, o, 1902473789, 1701996917) in
  let o = k_p8(b, o, 1936074536, 1664821543) in
  let o = k_p8(b, o, 1953721967, 1715298848) in
  let o = k_p8(b, o, 1701981811, 1766220897) in
  let o = k_p8(b, o, 2035508588, 1881695086) in
  let o = k_p8(b, o, 1701015410, 1630434163) in
  let o = k_p8(b, o, 1534486386, 992566577) in
  let o = k_p8(b, o, 556295785, 1096967511) in
  let o = k_p8(b, o, 1835365235, 779709538) in
  let o = k_p8(b, o, 1768710518, 1702125924) in
  let o = k_p8(b, o, 690577960, 1668248176) in
  let o = k_p8(b, o, 779318117, 1953069157) in
  let o = k_p8(b, o, 992555560, 1096967511) in
  let o = k_p8(b, o, 1835365235, 779709538) in
  let o = k_p8(b, o, 1953721961, 1769238113) in
  let o = k_p8(b, o, 677737569, 1949182306) in
  let o = k_p8(b, o, 678323560, 1852406568) in
  let o = k_p8(b, o, 1851880563, 696083811) in
  let o = k_p8(b, o, 1669021245, 1953721967) in
  let o = k_p8(b, o, 1765631264, 1635021678) in
  let o = k_p8(b, o, 778396526, 1869641829) in
  let o = k_p8(b, o, 997422194, 1697146473) in
  let o = k_p8(b, o, 678720046, 2016422960) in
  let o = k_p8(b, o, 909390131, 926167861) in
  let o = k_p8(b, o, 1027416361, 825456688) in
  let o = k_p8(b, o, 859125300, 1881749300) in
  let o = k_p8(b, o, 1701015410, 1697543027) in
  let o = k_p8(b, o, 678717816, 1815816499) in
  let o = k_p8(b, o, 1948284005, 1634090289) in
  let o = k_p8(b, o, 996504428, 2071556724) in
  let o = k_p8(b, o, 1869557349, 1869373282) in
  let o = k_p8(b, o, 690512993, 1633910075) in
  let o = k_p8(b, o, 677929844, 1954228575) in
  let o = k_p8(b, o, 1920220465, 2101044597) in
  let o = k_p8(b, o, 544499052, 1715286644) in
  let o = k_p8(b, o, 1702063201, 2037543995) in
  let o = k_p8(b, o, 1865311611, 1952408175) in
  let o = k_p8(b, o, 678453618, 1669151529) in
  let o = k_p8(b, o, 1751348321, 2066308904) in
  let o = k_p8(b, o, 1950167668, 996504946) in
  let o = k_p8(b, o, 1869770877, 1936942435) in
  let o = k_p8(b, o, 1769497902, 1948788852) in
  let o = k_p8(b, o, 1948657201, 876554546) in
  let o = k_p8(b, o, 691288626, 774470971) in
  let o = k_p8(b, o, 1668571491, 690497640) in
  let o = k_p8(b, o, 1919958589, 1936024431) in
  let o = k_p8(b, o, 2019896947, 958952553) in
  let o = k_p4(b, o, 41, 41, 59, 0) in
  o;
/// verify_multiarch_gs_lower: put p dir (b) -> int =.
effect(mmap)
fn put_p_dir(b:int) -> int =
  let o = k_p4(b, 0, 47, 116, 109, 112) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
/// verify_multiarch_gs_lower: put p wt (b) -> int =.
effect(mmap)
fn put_p_wt(b:int) -> int =
  let o = k_p8(b, 0, 1886221359, 1601398575) in
  let o = k_p8(b, o, 778856301, 1836278135) in
  let o = k_p4(b, o, 46, 116, 109, 112) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
/// verify_multiarch_gs_lower: put p w (b) -> int =.
effect(mmap)
fn put_p_w(b:int) -> int =
  let o = k_p8(b, 0, 1886221359, 1601398575) in
  let o = k_p8(b, o, 778856301, 1836278135) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
/// verify_multiarch_gs_lower: put p at (b) -> int =.
effect(mmap)
fn put_p_at(b:int) -> int =
  let o = k_p8(b, 0, 1886221359, 1601398575) in
  let o = k_p8(b, o, 1600939885, 775173729) in
  let o = k_p8(b, o, 778464357, 7368052) in
  o;
/// verify_multiarch_gs_lower: put p a (b) -> int =.
effect(mmap)
fn put_p_a(b:int) -> int =
  let o = k_p8(b, 0, 1886221359, 1601398575) in
  let o = k_p8(b, o, 1600939885, 775173729) in
  let o = k_p4(b, o, 101, 108, 102, 0) in
  o;
/// verify_multiarch_gs_lower: put p cap (b) -> int =.
effect(mmap)
fn put_p_cap(b:int) -> int =
  let o = k_p8(b, 0, 1882155363, 1718903148) in
  let o = k_p8(b, o, 762147439, 1634754915) in
  let o = k_p8(b, o, 1768712546, 1936025972) in
  let o = k_p4(b, o, 46, 106, 115, 111) in
  let o = k_p2(b, o, 110, 0) in
  o;
/// verify_multiarch_gs_lower: put needle (b) -> int =.
effect(mmap)
fn put_needle(b:int) -> int =
  let o = k_p8(b, 0, 1949135719, 1701278305) in
  let o = k_p8(b, o, 1835347316, 1882092649) in
  let o = k_p2(b, o, 121, 0) in
  o;

// Pure-GS algorithmic reference parity
/// verify_multiarch_gs_lower: fnv step (h, i, _u) -> int =.
fn fnv_step(h:int, i:int, _u:int) -> int =
  let b = (i * 37 + 13) & 255 in
  (h ^ b) * 1099511628211;

/// verify_multiarch_gs_lower: fnv1a stream (n) -> int =.
fn fnv1a_stream(n:int) -> int =
  iterate(fnv_step, n, (0 - 3750763034362895579), 0);

/// verify_multiarch_gs_lower: vmglw16 crc bit (crc, _k, _u) -> int =.
fn vmglw16_crc_bit(crc:int, _k:int, _u:int) -> int =
  ((crc & 1) != 0) ? ((crc >> 1) ^ 3988292384) : (crc >> 1);

/// verify_multiarch_gs_lower: crc byte step (crc, i, _u) -> int =.
fn crc_byte_step(crc:int, i:int, _u:int) -> int =
  let b = (i * 19 + 5) & 255 in
  iterate(vmglw16_crc_bit, 8, (crc ^ b) & 4294967295, 0) & 4294967295;

/// verify_multiarch_gs_lower: crc32 stream (n) -> int =.
fn crc32_stream(n:int) -> int =
  let c = iterate(crc_byte_step, n, 4294967295, 0) in
  (c ^ 4294967295) & 4294967295;

/// verify_multiarch_gs_lower: fib s (acc, _i, ctx) -> int =.
effect(mmap)
fn fib_s(acc:int, _i:int, ctx:int) -> int =
  let a = k_get_u64_le(ctx, 0) in
  let b = k_get_u64_le(ctx, 8) in
  let _0 = k_put_u64_le(ctx, 0, b) in
  let _1 = k_put_u64_le(ctx, 8, a + b) in
  b + ((_0 + _1) & 0) + (acc & 0);

/// verify_multiarch_gs_lower: fib iter (n, ctx) -> int =.
effect(mmap)
fn fib_iter(n:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, 0) in
  let _1 = k_put_u64_le(ctx, 8, 1) in
  let _2 = iterate(fib_s, n, 0, ctx + ((_0 + _1) & 0)) in
  k_get_u64_le(ctx, 0) + (_2 & 0);

/// verify_multiarch_gs_lower: sum odd s (acc, i, _u) -> int =.
fn sum_odd_s(acc:int, i:int, _u:int) -> int =
  let k = i + 1 in
  (k < 10 && ((k & 1) != 0)) ? (acc + k) : acc;

/// verify_multiarch_gs_lower: sum odd until20 -> int = iterate(sum_odd_s, 20, 0, 0);.
fn sum_odd_until20() -> int = iterate(sum_odd_s, 20, 0, 0);
/// verify_multiarch_gs_lower: bit ops (x) -> int = ((x << 3) | 5) ^ ((x >> 1) & 255);.
fn bit_ops(x:int) -> int = ((x << 3) | 5) ^ ((x >> 1) & 255);
/// verify_multiarch_gs_lower: check algs (ctx) -> int =.
effect(mmap)
fn check_algs(ctx:int) -> int =
  let f10 = fib_iter(10, ctx) in
  let f20 = fib_iter(20, ctx) in
  let so = sum_odd_until20() in
  let bo = bit_ops(42) in
  ((f10 == 55) ? 1 : 0) + ((f20 == 6765) ? 1 : 0) + ((so == 25) ? 1 : 0) + ((bo == 320) ? 1 : 0);

/// verify_multiarch_gs_lower: z s (acc, i, b) -> int =.
effect(mmap)
fn z_s(acc:int, i:int, b:int) -> int =
  let _0 = k_put_u64_le(b, i * 8, 0) in acc + (_0 & 0);

/// verify_multiarch_gs_lower: build a64 oob elf (b) -> int =.
effect(mmap)
fn build_a64_oob_elf(b:int) -> int =
  let _z = iterate(z_s, 515, 0, b) in
  let _e0 = ksb(b + (_z & 0), 0, 127) in
  let _e1 = ksb(b, 1, 69) in
  let _e2 = ksb(b, 2, 76) in
  let _e3 = ksb(b, 3, 70) in
  let _e4 = ksb(b, 4, 2) in
  let _e5 = ksb(b, 5, 1) in
  let _e6 = ksb(b, 6, 1) in
  let _t = k_put_u32_le(b, 16, 2 + (183 * 65536)) in
  let _v = k_put_u32_le(b, 20, 1) in
  let _en = k_put_u64_le(b, 24, 4198400) in
  let _po = k_put_u64_le(b, 32, 64) in
  let _sz = k_put_u32_le(b, 52, 64 + (56 * 65536)) in
  let _pn = k_put_u32_le(b, 56, 1 + (64 * 65536)) in
  let _p0 = k_put_u32_le(b, 64, 1) in
  let _p1 = k_put_u32_le(b, 68, 5) in
  let _p2 = k_put_u64_le(b, 72, 4096) in
  let _p3 = k_put_u64_le(b, 80, 4198400) in
  let _p4 = k_put_u64_le(b, 88, 4198400) in
  let _p5 = k_put_u64_le(b, 96, 16) in
  let _p6 = k_put_u64_le(b, 104, 16) in
  let _p7 = k_put_u64_le(b, 112, 4096) in
  // movz x1,#0 (0xd2800001); ldr x0,[x1] (0xf9400020 -> SIGSEGV rc=139); movz x8,#93; svc #0
  let _d = (_e0+_e1+_e2+_e3+_e4+_e5+_e6+_t+_v+_en+_po+_sz+_pn+_p0+_p1+_p2+_p3+_p4+_p5+_p6+_p7) & 0 in
  let _c0 = k_put_u32_le(b + _d, 4096, 3531603969) in
  let _c1 = k_put_u32_le(b, 4100, 4181721120) in
  let _c2 = k_put_u32_le(b, 4104, 3531606952) in
  let _c3 = k_put_u32_le(b, 4108, 3556769793) in
  4116 + ((_c0+_c1+_c2+_c3) & 0);

/// verify_multiarch_gs_lower: mb s (acc, i, ctx) -> int =.
effect(mmap)
fn mb_s(acc:int, i:int, ctx:int) -> int =
  let buf = k_get_u64_le(ctx, 0) in
  let ndl = k_get_u64_le(ctx, 8) in
  let pos = k_get_u64_le(ctx, 16) in
  let a = (k_get_u32_le(buf, pos + i) & 255) in
  let b = (k_get_u32_le(ndl, i) & 255) in
  (acc != 0 && a == b) ? 1 : 0;

/// verify_multiarch_gs_lower: find s (acc, pos, ctx) -> int =.
effect(mmap)
fn find_s(acc:int, pos:int, ctx:int) -> int =
  let _p = k_put_u64_le(ctx, 16, pos) in
  let nlen = k_get_u64_le(ctx, 24) in
  let m = iterate(mb_s, nlen, 1, ctx + (_p & 0)) in
  acc + m;

/// verify_multiarch_gs_lower: count substr (buf, blen, ndl, nlen, ...) -> int =.
effect(mmap)
fn count_substr(buf:int, blen:int, ndl:int, nlen:int, ctx:int) -> int =
  blen < nlen ? 0 : (
    let _0 = k_put_u64_le(ctx, 0, buf) in
    let _1 = k_put_u64_le(ctx, 8, ndl) in
    let _2 = k_put_u64_le(ctx, 24, nlen) in
    iterate(find_s, blen - nlen + 1, 0, ctx + ((_0 + _1 + _2) & 0)));

/// verify_multiarch_gs_lower: run node wasm (prog, ae, js, wp, ...) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn run_node_wasm(prog:int, ae:int, js:int, wp:int, a:int) -> int =
  let av = arena_alloc(a, 48) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 256) in
  let eb = arena_alloc(a, 256) in
  let _0 = k_put_u64_le(av, 0, prog) in
  let _1 = k_put_u64_le(av, 8, ae) in
  let _2 = k_put_u64_le(av, 16, js) in
  let _3 = k_put_u64_le(av, 24, wp) in
  let _4 = k_put_u64_le(av, 32, 0) in
  let _ex = exec_capture(prog, av + ((_0+_1+_2+_3+_4) & 0), exec_capture_cfg(wrk, 256, 256, 5000), res, ob, eb) in
  k_get_u32_le(res, 0 + (_ex & 0));

/// verify_multiarch_gs_lower: run qemu (prog, ap, a) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn run_qemu(prog:int, ap:int, a:int) -> int =
  let av = arena_alloc(a, 32) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 64) in
  let eb = arena_alloc(a, 64) in
  let _0 = k_put_u64_le(av, 0, prog) in
  let _1 = k_put_u64_le(av, 8, ap) in
  let _2 = k_put_u64_le(av, 16, 0) in
  let _ex = exec_capture(prog, av + ((_0+_1+_2) & 0), exec_capture_cfg(wrk, 64, 64, 5000), res, ob, eb) in
  k_get_u32_le(res, 0 + (_ex & 0));

/// verify_multiarch_gs_lower: main -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn main() -> int =
  let mem = k_fx_mmap(262144) in
  let st = mem in
  let out = mem + 64 in
  let scr = mem + 512 in
  let fbuf = mem + 4096 in
  let a = arena_init(mem + 70000, 180000) in
  let _ti = test_init(st) in
  let p_node = arena_alloc(a + (_ti & 0), 32) in
  let p_qemu = arena_alloc(a, 32) in
  let p_ae = arena_alloc(a, 16) in
  let p_js = arena_alloc(a, 512) in
  let p_dir = arena_alloc(a, 16) in
  let p_wt = arena_alloc(a, 48) in
  let p_w = arena_alloc(a, 48) in
  let p_at = arena_alloc(a, 48) in
  let p_a = arena_alloc(a, 48) in
  let p_cap = arena_alloc(a, 48) in
  let p_ndl = arena_alloc(a, 32) in
  let wbuf = arena_alloc(a, 256) in
  let abuf = arena_alloc(a, 4224) in
  let nm1 = arena_alloc(a, 16) in
  let nm2 = arena_alloc(a, 16) in
  let nm3 = arena_alloc(a, 16) in
  let nm4 = arena_alloc(a, 16) in
  let nm5 = arena_alloc(a, 16) in
  let nm6p = arena_alloc(a, 16) in
  let _0 = put_p_node(p_node) in
  let _1 = put_p_qemu(p_qemu) in
  let _2 = put_arg_e(p_ae) in
  let _3 = put_js(p_js) in
  let _4 = put_p_dir(p_dir) in
  let _5 = put_p_wt(p_wt) in
  let _6 = put_p_w(p_w) in
  let _7 = put_p_at(p_at) in
  let _8 = put_p_a(p_a) in
  let _9 = put_p_cap(p_cap) in
  let _10 = put_needle(p_ndl) in
  let _n1 = nm6(nm1, 59602107788902) in // fnv256
  let _n2 = nm6(nm2, 126668087980643) in // crc64s
  let _n3 = nm6(nm3, 119174393719905) in // algscl
  let _n4 = nm6(nm4, 120282395014007) in // wsmmem
  let _n5 = nm6(nm5, 108230746584673) in // a64oob
  let _n6 = nm6(nm6p, 54337500897635) in // capok1
  let _d = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_n1+_n2+_n3+_n4+_n5+_n6) & 0 in
  // 1. fnv1a_stream(256)
  let h_fnv = fnv1a_stream(256 + _d) in
  let c1 = assert_eq(st, out, h_fnv, (0 - 206284803933484251), nm1) in
  // 2. crc32_stream(64)
  let h_crc = crc32_stream(64 + (c1 & 0)) in
  let c2 = assert_eq(st, out, h_crc, 1333974496, nm2) in
  // 3. fib_iter(10)==55, fib_iter(20)==6765, sum_odd_until(20,10)==25, bit_ops(42)==320
  let ok_alg = check_algs(scr + (c2 & 0)) in
  let c3 = assert_eq(st, out, ok_alg, 4, nm3) in
  // 4. wasm32-mvp 64 KiB memory roundtrip + OOB + unreachable trap
  let wl = put_wasm_mem(wbuf + (c3 & 0)) in
  let _ww = fs_write_atomic(p_dir, p_wt, p_w, wbuf, (wl) * 4096 + ((420) & 4095), scr) in
  let rc_wm = run_node_wasm(p_node, p_ae, p_js, p_w + (_ww & 0), a) in
  let _u1 = fs_unlink(p_w + (rc_wm & 0), scr) in
  let c4 = assert_eq(st, out, rc_wm + (_u1 & 0), 42, nm4) in
  // 5. aarch64-linux-elf64 OOB SIGSEGV trap (rc==139 under qemu-aarch64)
  let al = build_a64_oob_elf(abuf + (c4 & 0)) in
  let _wa = fs_write_atomic(p_dir, p_at, p_a, abuf, (al) * 4096 + ((493) & 4095), scr) in
  let rc_ao = run_qemu(p_qemu, p_a + (_wa & 0), a) in
  let _u2 = fs_unlink(p_a + (rc_ao & 0), scr) in
  let ao_ok = (rc_ao == 139 || rc_ao == 4294967285) ? 139 : rc_ao in
  let c5 = assert_eq(st, out, ao_ok + (_u2 & 0), 139, nm5) in
  // 6. ci/platform-capabilities.json readable & zero gs-target-emit.py refs
  let clen = fs_read_all(p_cap + (c5 & 0), fbuf, 65536, scr) in
  let refs = clen > 0 ? count_substr(fbuf, clen, p_ndl, 17, scr) : 999 in
  let c6 = assert_eq(st, out, refs, 0, nm6p) in
  test_finish(st + (c6 & 0), out);
