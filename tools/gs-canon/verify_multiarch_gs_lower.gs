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

effect(mmap)
/// verify_multiarch_gs_lower: p2 (b, o, c0, c1) -> int =.
fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in let _1 = ksb(b, o + 1, c1) in o + 2 + ((_0 + _1) & 0);
effect(mmap)
/// verify_multiarch_gs_lower: p4 (b, o, c0, c1, ...) -> int =.
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  p2(b, p2(b, o, c0, c1), c2, c3);
effect(mmap)
/// verify_multiarch_gs_lower: p8 (b, o, c0, c1, ...) -> int =.
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);
effect(mmap)
/// verify_multiarch_gs_lower: nm6 (b, c0, c1, c2, ...) -> int =.
fn nm6(b:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  let o = p4(b, p2(b, 0, c0, c1), c2, c3, c4, c5) in
  let _z = ksb(b, o, 0) in
  o + 1 + (_z & 0);

effect(mmap)
/// verify_multiarch_gs_lower: put wasm mem (b) -> int =.
fn put_wasm_mem(b:int) -> int =
  let o = p8(b, 0, 0, 97, 115, 109, 1, 0, 0, 0) in
  let o = p8(b, o, 1, 11, 2, 96, 2, 127, 127, 1) in
  let o = p8(b, o, 127, 96, 0, 1, 127, 3, 4, 3) in
  let o = p8(b, o, 0, 1, 1, 5, 3, 1, 0, 1) in
  let o = p8(b, o, 7, 37, 4, 6, 109, 101, 109, 111) in
  let o = p8(b, o, 114, 121, 2, 0, 2, 114, 116, 0) in
  let o = p8(b, o, 0, 8, 111, 111, 98, 95, 108, 111) in
  let o = p8(b, o, 97, 100, 0, 1, 8, 111, 111, 98) in
  let o = p8(b, o, 95, 116, 114, 97, 112, 0, 2, 10) in
  let o = p8(b, o, 30, 3, 14, 0, 32, 0, 32, 1) in
  let o = p8(b, o, 54, 2, 0, 32, 0, 40, 2, 0) in
  let o = p8(b, o, 11, 9, 0, 65, 254, 255, 3, 40) in
  let o = p4(b, o, 2, 0, 11, 3) in
  let o = p2(b, o, 0, 0) in
  let _z = ksb(b, o, 11) in
  let o = o + 1 + (_z & 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p node (b) -> int =.
fn put_p_node(b:int) -> int =
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  let o = p4(b, o, 47, 110, 111, 100) in
  let o = p2(b, o, 101, 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p qemu (b) -> int =.
fn put_p_qemu(b:int) -> int =
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  let o = p8(b, o, 47, 113, 101, 109, 117, 45, 97, 97) in
  let o = p4(b, o, 114, 99, 104, 54) in
  let o = p2(b, o, 52, 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put arg e (b) -> int =.
fn put_arg_e(b:int) -> int =
  let o = p2(b, 0, 45, 101) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put js (b) -> int =.
fn put_js(b:int) -> int =
  let o = p8(b, 0, 99, 111, 110, 115, 116, 32, 102, 115) in
  let o = p8(b, o, 61, 114, 101, 113, 117, 105, 114, 101) in
  let o = p8(b, o, 40, 39, 102, 115, 39, 41, 59, 99) in
  let o = p8(b, o, 111, 110, 115, 116, 32, 98, 61, 102) in
  let o = p8(b, o, 115, 46, 114, 101, 97, 100, 70, 105) in
  let o = p8(b, o, 108, 101, 83, 121, 110, 99, 40, 112) in
  let o = p8(b, o, 114, 111, 99, 101, 115, 115, 46, 97) in
  let o = p8(b, o, 114, 103, 118, 91, 49, 93, 41, 59) in
  let o = p8(b, o, 105, 102, 40, 33, 87, 101, 98, 65) in
  let o = p8(b, o, 115, 115, 101, 109, 98, 108, 121, 46) in
  let o = p8(b, o, 118, 97, 108, 105, 100, 97, 116, 101) in
  let o = p8(b, o, 40, 98, 41, 41, 112, 114, 111, 99) in
  let o = p8(b, o, 101, 115, 115, 46, 101, 120, 105, 116) in
  let o = p8(b, o, 40, 50, 41, 59, 87, 101, 98, 65) in
  let o = p8(b, o, 115, 115, 101, 109, 98, 108, 121, 46) in
  let o = p8(b, o, 105, 110, 115, 116, 97, 110, 116, 105) in
  let o = p8(b, o, 97, 116, 101, 40, 98, 41, 46, 116) in
  let o = p8(b, o, 104, 101, 110, 40, 40, 123, 105, 110) in
  let o = p8(b, o, 115, 116, 97, 110, 99, 101, 125, 41) in
  let o = p8(b, o, 61, 62, 123, 99, 111, 110, 115, 116) in
  let o = p8(b, o, 32, 101, 61, 105, 110, 115, 116, 97) in
  let o = p8(b, o, 110, 99, 101, 46, 101, 120, 112, 111) in
  let o = p8(b, o, 114, 116, 115, 59, 105, 102, 40, 101) in
  let o = p8(b, o, 46, 114, 116, 40, 48, 44, 48, 120) in
  let o = p8(b, o, 51, 49, 52, 54, 53, 51, 52, 55) in
  let o = p8(b, o, 41, 33, 61, 61, 48, 120, 51, 49) in
  let o = p8(b, o, 52, 54, 53, 51, 52, 55, 41, 112) in
  let o = p8(b, o, 114, 111, 99, 101, 115, 115, 46, 101) in
  let o = p8(b, o, 120, 105, 116, 40, 51, 41, 59, 108) in
  let o = p8(b, o, 101, 116, 32, 116, 49, 61, 102, 97) in
  let o = p8(b, o, 108, 115, 101, 59, 116, 114, 121, 123) in
  let o = p8(b, o, 101, 46, 111, 111, 98, 95, 108, 111) in
  let o = p8(b, o, 97, 100, 40, 41, 59, 125, 99, 97) in
  let o = p8(b, o, 116, 99, 104, 40, 95, 41, 123, 116) in
  let o = p8(b, o, 49, 61, 116, 114, 117, 101, 59, 125) in
  let o = p8(b, o, 108, 101, 116, 32, 116, 50, 61, 102) in
  let o = p8(b, o, 97, 108, 115, 101, 59, 116, 114, 121) in
  let o = p8(b, o, 123, 101, 46, 111, 111, 98, 95, 116) in
  let o = p8(b, o, 114, 97, 112, 40, 41, 59, 125, 99) in
  let o = p8(b, o, 97, 116, 99, 104, 40, 95, 41, 123) in
  let o = p8(b, o, 116, 50, 61, 116, 114, 117, 101, 59) in
  let o = p8(b, o, 125, 112, 114, 111, 99, 101, 115, 115) in
  let o = p8(b, o, 46, 101, 120, 105, 116, 40, 40, 116) in
  let o = p8(b, o, 49, 38, 38, 116, 50, 41, 63, 52) in
  let o = p8(b, o, 50, 58, 52, 41, 59, 125, 41, 46) in
  let o = p8(b, o, 99, 97, 116, 99, 104, 40, 40, 41) in
  let o = p8(b, o, 61, 62, 112, 114, 111, 99, 101, 115) in
  let o = p8(b, o, 115, 46, 101, 120, 105, 116, 40, 57) in
  let o = p4(b, o, 41, 41, 59, 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p dir (b) -> int =.
fn put_p_dir(b:int) -> int =
  let o = p4(b, 0, 47, 116, 109, 112) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p wt (b) -> int =.
fn put_p_wt(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 109, 103, 108, 46, 119, 97, 115, 109) in
  let o = p4(b, o, 46, 116, 109, 112) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p w (b) -> int =.
fn put_p_w(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 109, 103, 108, 46, 119, 97, 115, 109) in
  let _z = ksb(b, o, 0) in
  let o = o + 1 + (_z & 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p at (b) -> int =.
fn put_p_at(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 109, 103, 108, 95, 97, 54, 52, 46) in
  let o = p8(b, o, 101, 108, 102, 46, 116, 109, 112, 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p a (b) -> int =.
fn put_p_a(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 109, 103, 108, 95, 97, 54, 52, 46) in
  let o = p4(b, o, 101, 108, 102, 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put p cap (b) -> int =.
fn put_p_cap(b:int) -> int =
  let o = p8(b, 0, 99, 105, 47, 112, 108, 97, 116, 102) in
  let o = p8(b, o, 111, 114, 109, 45, 99, 97, 112, 97) in
  let o = p8(b, o, 98, 105, 108, 105, 116, 105, 101, 115) in
  let o = p4(b, o, 46, 106, 115, 111) in
  let o = p2(b, o, 110, 0) in
  o;
effect(mmap)
/// verify_multiarch_gs_lower: put needle (b) -> int =.
fn put_needle(b:int) -> int =
  let o = p8(b, 0, 103, 115, 45, 116, 97, 114, 103, 101) in
  let o = p8(b, o, 116, 45, 101, 109, 105, 116, 46, 112) in
  let o = p2(b, o, 121, 0) in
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

effect(mmap)
/// verify_multiarch_gs_lower: fib s (acc, _i, ctx) -> int =.
fn fib_s(acc:int, _i:int, ctx:int) -> int =
  let a = k_get_u64_le(ctx, 0) in
  let b = k_get_u64_le(ctx, 8) in
  let _0 = k_put_u64_le(ctx, 0, b) in
  let _1 = k_put_u64_le(ctx, 8, a + b) in
  b + ((_0 + _1) & 0) + (acc & 0);

effect(mmap)
/// verify_multiarch_gs_lower: fib iter (n, ctx) -> int =.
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
effect(mmap)
/// verify_multiarch_gs_lower: check algs (ctx) -> int =.
fn check_algs(ctx:int) -> int =
  let f10 = fib_iter(10, ctx) in
  let f20 = fib_iter(20, ctx) in
  let so = sum_odd_until20() in
  let bo = bit_ops(42) in
  ((f10 == 55) ? 1 : 0) + ((f20 == 6765) ? 1 : 0) + ((so == 25) ? 1 : 0) + ((bo == 320) ? 1 : 0);

effect(mmap)
/// verify_multiarch_gs_lower: z s (acc, i, b) -> int =.
fn z_s(acc:int, i:int, b:int) -> int =
  let _0 = k_put_u64_le(b, i * 8, 0) in acc + (_0 & 0);

effect(mmap)
/// verify_multiarch_gs_lower: build a64 oob elf (b) -> int =.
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

effect(mmap)
/// verify_multiarch_gs_lower: mb s (acc, i, ctx) -> int =.
fn mb_s(acc:int, i:int, ctx:int) -> int =
  let buf = k_get_u64_le(ctx, 0) in
  let ndl = k_get_u64_le(ctx, 8) in
  let pos = k_get_u64_le(ctx, 16) in
  let a = (k_get_u32_le(buf, pos + i) & 255) in
  let b = (k_get_u32_le(ndl, i) & 255) in
  (acc != 0 && a == b) ? 1 : 0;

effect(mmap)
/// verify_multiarch_gs_lower: find s (acc, pos, ctx) -> int =.
fn find_s(acc:int, pos:int, ctx:int) -> int =
  let _p = k_put_u64_le(ctx, 16, pos) in
  let nlen = k_get_u64_le(ctx, 24) in
  let m = iterate(mb_s, nlen, 1, ctx + (_p & 0)) in
  acc + m;

effect(mmap)
/// verify_multiarch_gs_lower: count substr (buf, blen, ndl, nlen, ...) -> int =.
fn count_substr(buf:int, blen:int, ndl:int, nlen:int, ctx:int) -> int =
  blen < nlen ? 0 : (
    let _0 = k_put_u64_le(ctx, 0, buf) in
    let _1 = k_put_u64_le(ctx, 8, ndl) in
    let _2 = k_put_u64_le(ctx, 24, nlen) in
    iterate(find_s, blen - nlen + 1, 0, ctx + ((_0 + _1 + _2) & 0)));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_multiarch_gs_lower: run node wasm (prog, ae, js, wp, ...) -> int =.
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
  let _ex = exec_capture(prog, av + ((_0+_1+_2+_3+_4) & 0), wrk, res, ob, 256, eb, 256, 5000) in
  k_get_u32_le(res, 0 + (_ex & 0));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_multiarch_gs_lower: run qemu (prog, ap, a) -> int =.
fn run_qemu(prog:int, ap:int, a:int) -> int =
  let av = arena_alloc(a, 32) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 64) in
  let eb = arena_alloc(a, 64) in
  let _0 = k_put_u64_le(av, 0, prog) in
  let _1 = k_put_u64_le(av, 8, ap) in
  let _2 = k_put_u64_le(av, 16, 0) in
  let _ex = exec_capture(prog, av + ((_0+_1+_2) & 0), wrk, res, ob, 64, eb, 64, 5000) in
  k_get_u32_le(res, 0 + (_ex & 0));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_multiarch_gs_lower: main -> int =.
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
  let _n1 = nm6(nm1, 102, 110, 118, 50, 53, 54) in // fnv256
  let _n2 = nm6(nm2, 99, 114, 99, 54, 52, 115) in // crc64s
  let _n3 = nm6(nm3, 97, 108, 103, 115, 99, 108) in // algscl
  let _n4 = nm6(nm4, 119, 115, 109, 109, 101, 109) in // wsmmem
  let _n5 = nm6(nm5, 97, 54, 52, 111, 111, 98) in // a64oob
  let _n6 = nm6(nm6p, 99, 97, 112, 111, 107, 49) in // capok1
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
  let _ww = fs_write_atomic(p_dir, p_wt, p_w, wbuf, wl, 420, scr) in
  let rc_wm = run_node_wasm(p_node, p_ae, p_js, p_w + (_ww & 0), a) in
  let _u1 = fs_unlink(p_w + (rc_wm & 0), scr) in
  let c4 = assert_eq(st, out, rc_wm + (_u1 & 0), 42, nm4) in
  // 5. aarch64-linux-elf64 OOB SIGSEGV trap (rc==139 under qemu-aarch64)
  let al = build_a64_oob_elf(abuf + (c4 & 0)) in
  let _wa = fs_write_atomic(p_dir, p_at, p_a, abuf, al, 493, scr) in
  let rc_ao = run_qemu(p_qemu, p_a + (_wa & 0), a) in
  let _u2 = fs_unlink(p_a + (rc_ao & 0), scr) in
  let ao_ok = (rc_ao == 139 || rc_ao == 4294967285) ? 139 : rc_ao in
  let c5 = assert_eq(st, out, ao_ok + (_u2 & 0), 139, nm5) in
  // 6. ci/platform-capabilities.json readable & zero gs-target-emit.py refs
  let clen = fs_read_all(p_cap + (c5 & 0), fbuf, 65536, scr) in
  let refs = clen > 0 ? count_substr(fbuf, clen, p_ndl, 17, scr) : 999 in
  let c6 = assert_eq(st, out, refs, 0, nm6p) in
  test_finish(st + (c6 & 0), out);
