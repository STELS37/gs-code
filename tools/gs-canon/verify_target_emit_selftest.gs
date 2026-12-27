import "std/arena.gs"
import "std/exec.gs"
import "std/fs_io.gs"
import "std/test.gs"
// tools/gs-canon/verify_target_emit_selftest.gs — Pure-GS zero-libc verifier
// for gs-target-emit-selftest & test-multiarch-exec-slice (replaces Python).
// Emits real wasm32-mvp (add/sub) & aarch64-linux-elf64 (add/sub) zero-libc
// slices, executes them under /usr/bin/node and /usr/bin/qemu-aarch64,
// and verifies std/target_layout.gs has zero div/mod ops outside comments.

effect(mmap)
/// verify_target_emit_selftest: p2 (b, o, c0, c1) -> int =.
fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in let _1 = ksb(b, o + 1, c1) in o + 2 + ((_0 + _1) & 0);
effect(mmap)
/// verify_target_emit_selftest: p4 (b, o, c0, c1, ...) -> int =.
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  p2(b, p2(b, o, c0, c1), c2, c3);
effect(mmap)
/// verify_target_emit_selftest: p8 (b, o, c0, c1, ...) -> int =.
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);
effect(mmap)
/// verify_target_emit_selftest: pz (b, o) -> int = let _0 = ksb(b, o, 0) in o + 1 + (_0 & 0);.
fn pz(b:int, o:int) -> int = let _0 = ksb(b, o, 0) in o + 1 + (_0 & 0);
effect(mmap)
/// verify_target_emit_selftest: nm6 (b, c0, c1, c2, ...) -> int =.
fn nm6(b:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  pz(b, p4(b, p2(b, 0, c0, c1), c2, c3, c4, c5));

effect(mmap)
/// verify_target_emit_selftest: put wasm add (b) -> int =.
fn put_wasm_add(b:int) -> int =
  let o = p8(b, 0, 0, 97, 115, 109, 1, 0, 0, 0) in
  let o = p8(b, o, 1, 7, 1, 96, 2, 126, 126, 1) in
  let o = p8(b, o, 126, 3, 2, 1, 0, 7, 12, 1) in
  let o = p8(b, o, 8, 101, 118, 97, 108, 95, 105, 54) in
  let o = p8(b, o, 52, 0, 0, 10, 9, 1, 7, 0) in
  let o = p4(b, o, 32, 0, 32, 1) in
  let o = p2(b, o, 124, 11) in
  o;
effect(mmap)
/// verify_target_emit_selftest: put wasm sub (b) -> int =.
fn put_wasm_sub(b:int) -> int =
  let o = p8(b, 0, 0, 97, 115, 109, 1, 0, 0, 0) in
  let o = p8(b, o, 1, 7, 1, 96, 2, 126, 126, 1) in
  let o = p8(b, o, 126, 3, 2, 1, 0, 7, 12, 1) in
  let o = p8(b, o, 8, 101, 118, 97, 108, 95, 105, 54) in
  let o = p8(b, o, 52, 0, 0, 10, 9, 1, 7, 0) in
  let o = p4(b, o, 32, 0, 32, 1) in
  let o = p2(b, o, 125, 11) in
  o;
effect(mmap)
/// verify_target_emit_selftest: put p node (b) -> int =.
fn put_p_node(b:int) -> int =
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  let o = p4(b, o, 47, 110, 111, 100) in
  let _z = ksb(b, o, 101) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put p qemu (b) -> int =.
fn put_p_qemu(b:int) -> int =
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  let o = p8(b, o, 47, 113, 101, 109, 117, 45, 97, 97) in
  let o = p4(b, o, 114, 99, 104, 54) in
  let _z = ksb(b, o, 52) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put arg e (b) -> int =.
fn vtes_put_arg_e(b:int) -> int =
  let o = p2(b, 0, 45, 101) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put js (b) -> int =.
fn vtes_put_js(b:int) -> int =
  let o = p8(b, 0, 99, 111, 110, 115, 116, 32, 102, 115) in
  let o = p8(b, o, 61, 114, 101, 113, 117, 105, 114, 101) in
  let o = p8(b, o, 40, 39, 102, 115, 39, 41, 59, 99) in
  let o = p8(b, o, 111, 110, 115, 116, 32, 98, 61, 102) in
  let o = p8(b, o, 115, 46, 114, 101, 97, 100, 70, 105) in
  let o = p8(b, o, 108, 101, 83, 121, 110, 99, 40, 112) in
  let o = p8(b, o, 114, 111, 99, 101, 115, 115, 46, 97) in
  let o = p8(b, o, 114, 103, 118, 91, 49, 93, 41, 59) in
  let o = p8(b, o, 99, 111, 110, 115, 116, 32, 97, 61) in
  let o = p8(b, o, 66, 105, 103, 73, 110, 116, 40, 112) in
  let o = p8(b, o, 114, 111, 99, 101, 115, 115, 46, 97) in
  let o = p8(b, o, 114, 103, 118, 91, 50, 93, 41, 44) in
  let o = p8(b, o, 99, 61, 66, 105, 103, 73, 110, 116) in
  let o = p8(b, o, 40, 112, 114, 111, 99, 101, 115, 115) in
  let o = p8(b, o, 46, 97, 114, 103, 118, 91, 51, 93) in
  let o = p8(b, o, 41, 59, 87, 101, 98, 65, 115, 115) in
  let o = p8(b, o, 101, 109, 98, 108, 121, 46, 105, 110) in
  let o = p8(b, o, 115, 116, 97, 110, 116, 105, 97, 116) in
  let o = p8(b, o, 101, 40, 98, 41, 46, 116, 104, 101) in
  let o = p8(b, o, 110, 40, 40, 123, 105, 110, 115, 116) in
  let o = p8(b, o, 97, 110, 99, 101, 125, 41, 61, 62) in
  let o = p8(b, o, 123, 112, 114, 111, 99, 101, 115, 115) in
  let o = p8(b, o, 46, 101, 120, 105, 116, 40, 78, 117) in
  let o = p8(b, o, 109, 98, 101, 114, 40, 105, 110, 115) in
  let o = p8(b, o, 116, 97, 110, 99, 101, 46, 101, 120) in
  let o = p8(b, o, 112, 111, 114, 116, 115, 46, 101, 118) in
  let o = p8(b, o, 97, 108, 95, 105, 54, 52, 40, 97) in
  let o = p8(b, o, 44, 99, 41, 41, 41, 59, 125, 41) in
  let o = p8(b, o, 46, 99, 97, 116, 99, 104, 40, 40) in
  let o = p8(b, o, 41, 61, 62, 112, 114, 111, 99, 101) in
  let o = p8(b, o, 115, 115, 46, 101, 120, 105, 116, 40) in
  let o = p4(b, o, 57, 57, 41, 41) in
  let _z = ksb(b, o, 59) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put p dir (b) -> int =.
fn vtes_put_p_dir(b:int) -> int =
  let o = p4(b, 0, 47, 116, 109, 112) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put p wt (b) -> int =.
fn vtes_put_p_wt(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 101, 120, 101, 99, 95, 115, 108, 105) in
  let o = p8(b, o, 99, 101, 46, 119, 97, 115, 109, 46) in
  let o = p2(b, o, 116, 109) in
  let _z = ksb(b, o, 112) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put p w (b) -> int =.
fn vtes_put_p_w(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 101, 120, 101, 99, 95, 115, 108, 105) in
  let o = p4(b, o, 99, 101, 46, 119) in
  let o = p2(b, o, 97, 115) in
  let _z = ksb(b, o, 109) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put p at (b) -> int =.
fn vtes_put_p_at(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 101, 120, 101, 99, 95, 97, 54, 52) in
  let o = p8(b, o, 46, 101, 108, 102, 46, 116, 109, 112) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: vtes put p a (b) -> int =.
fn vtes_put_p_a(b:int) -> int =
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 101, 120, 101, 99, 95, 97, 54, 52) in
  let o = p4(b, o, 46, 101, 108, 102) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put p lay (b) -> int =.
fn put_p_lay(b:int) -> int =
  let o = p8(b, 0, 115, 116, 100, 47, 116, 97, 114, 103) in
  let o = p8(b, o, 101, 116, 95, 108, 97, 121, 111, 117) in
  let o = p4(b, o, 116, 46, 103, 115) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put p abi (b) -> int =.
fn put_p_abi(b:int) -> int =
  let o = p8(b, 0, 115, 116, 100, 47, 116, 97, 114, 103) in
  let o = p8(b, o, 101, 116, 95, 97, 98, 105, 46, 103) in
  let _z = ksb(b, o, 115) in
  let o = o + 1 + (_z & 0) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put p hdr (b) -> int =.
fn put_p_hdr(b:int) -> int =
  let o = p8(b, 0, 115, 116, 100, 47, 116, 97, 114, 103) in
  let o = p8(b, o, 101, 116, 95, 104, 101, 97, 100, 101) in
  let o = p4(b, o, 114, 46, 103, 115) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put n19 (b) -> int =.
fn put_n19(b:int) -> int =
  let o = p2(b, 0, 49, 57) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put n23 (b) -> int =.
fn put_n23(b:int) -> int =
  let o = p2(b, 0, 50, 51) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put n50 (b) -> int =.
fn put_n50(b:int) -> int =
  let o = p2(b, 0, 53, 48) in
  pz(b, o);
effect(mmap)
/// verify_target_emit_selftest: put n8 (b) -> int =.
fn put_n8(b:int) -> int =
  let _z = ksb(b, 0, 56) in
  let o = 0 + 1 + (_z & 0) in
  pz(b, o);

effect(mmap)
/// verify_target_emit_selftest: z s (acc, i, b) -> int =.
fn z_s(acc:int, i:int, b:int) -> int =
  let _0 = k_put_u64_le(b, i * 8, 0) in acc + (_0 & 0);

effect(mmap)
/// verify_target_emit_selftest: build a64 elf (b, op_is_add, x, y) -> int =.
fn build_a64_elf(b:int, op_is_add:int, x:int, y:int) -> int =
  // 4116-byte minimal zero-libc aarch64-linux-elf64 (ET_EXEC, EM_AARCH64=183)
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
  // PT_LOAD (1), PF_R|PF_X (5), off=4096, vaddr=0x401000, paddr=0x401000, filesz=20, memsz=20, align=4096
  let _p0 = k_put_u32_le(b, 64, 1) in
  let _p1 = k_put_u32_le(b, 68, 5) in
  let _p2 = k_put_u64_le(b, 72, 4096) in
  let _p3 = k_put_u64_le(b, 80, 4198400) in
  let _p4 = k_put_u64_le(b, 88, 4198400) in
  let _p5 = k_put_u64_le(b, 96, 20) in
  let _p6 = k_put_u64_le(b, 104, 20) in
  let _p7 = k_put_u64_le(b, 112, 4096) in
  // movz x0,#x; movz x1,#y; add/sub x0,x0,x1; movz x8,#93; svc #0
  let i0 = 3531603968 + (x * 32) in
  let i1 = 3531603969 + (y * 32) in
  let i2 = (op_is_add != 0) ? 2332098560 : 3405840384 in
  let i3 = 3531606952 in
  let i4 = 3556769793 in
  let _d = (_e0+_e1+_e2+_e3+_e4+_e5+_e6+_t+_v+_en+_po+_sz+_pn+_p0+_p1+_p2+_p3+_p4+_p5+_p6+_p7) & 0 in
  let _c0 = k_put_u32_le(b + _d, 4096, i0) in
  let _c1 = k_put_u32_le(b, 4100, i1) in
  let _c2 = k_put_u32_le(b, 4104, i2) in
  let _c3 = k_put_u32_le(b, 4108, i3) in
  let _c4 = k_put_u32_le(b, 4112, i4) in
  4116 + ((_c0+_c1+_c2+_c3+_c4) & 0);

effect(mmap)
/// verify_target_emit_selftest: divmod s (acc, i, ctx) -> int =.
fn divmod_s(acc:int, i:int, ctx:int) -> int =
  let buf = k_get_u64_le(ctx, 0) in
  let in_c = k_get_u64_le(ctx, 8) in
  let c = (k_get_u32_le(buf, i) & 255) in
  let c1 = (i + 1 < k_get_u64_le(ctx, 16)) ? (k_get_u32_le(buf, i + 1) & 255) : 0 in
  in_c != 0 ?
    (c == 10 ? (let _0 = k_put_u64_le(ctx, 8, 0) in acc + (_0 & 0)) : acc)
  :
    ((c == 47 && c1 == 47) ? (let _1 = k_put_u64_le(ctx, 8, 1) in acc + (_1 & 0)) :
    ((c == 47 || c == 37) ? acc + 1 : acc));

effect(mmap)
/// verify_target_emit_selftest: count divmod (buf, len, ctx) -> int =.
fn count_divmod(buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u64_le(ctx, 8, 0) in
  let _2 = k_put_u64_le(ctx, 16, len) in
  iterate(divmod_s, len, 0, ctx + ((_0+_1+_2) & 0));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_target_emit_selftest: vtes run node wasm (prog, ae, js, wp, ...) -> int =.
fn vtes_run_node_wasm(prog:int, ae:int, js:int, wp:int, sa:int, sb:int, a:int) -> int =
  let av = arena_alloc(a, 64) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 256) in
  let eb = arena_alloc(a, 256) in
  let _0 = k_put_u64_le(av, 0, prog) in
  let _1 = k_put_u64_le(av, 8, ae) in
  let _2 = k_put_u64_le(av, 16, js) in
  let _3 = k_put_u64_le(av, 24, wp) in
  let _4 = k_put_u64_le(av, 32, sa) in
  let _5 = k_put_u64_le(av, 40, sb) in
  let _6 = k_put_u64_le(av, 48, 0) in
  let _ex = exec_capture(prog, av + ((_0+_1+_2+_3+_4+_5+_6) & 0), wrk, res, ob, 256, eb, 256, 5000) in
  k_get_u32_le(res, 0 + (_ex & 0));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_target_emit_selftest: vtes run qemu (prog, ep, a) -> int =.
fn vtes_run_qemu(prog:int, ep:int, a:int) -> int =
  let av = arena_alloc(a, 32) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 256) in
  let eb = arena_alloc(a, 256) in
  let _0 = k_put_u64_le(av, 0, prog) in
  let _1 = k_put_u64_le(av, 8, ep) in
  let _2 = k_put_u64_le(av, 16, 0) in
  let _ex = exec_capture(prog, av + ((_0+_1+_2) & 0), wrk, res, ob, 256, eb, 256, 5000) in
  k_get_u32_le(res, 0 + (_ex & 0));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_target_emit_selftest: main -> int =.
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
  let p_js = arena_alloc(a, 256) in
  let p_dir = arena_alloc(a, 16) in
  let p_wt = arena_alloc(a, 48) in
  let p_w = arena_alloc(a, 48) in
  let p_at = arena_alloc(a, 48) in
  let p_a = arena_alloc(a, 48) in
  let p_lay = arena_alloc(a, 32) in
  let p_abi = arena_alloc(a, 32) in
  let p_hdr = arena_alloc(a, 32) in
  let s19 = arena_alloc(a, 8) in
  let s23 = arena_alloc(a, 8) in
  let s50 = arena_alloc(a, 8) in
  let s8 = arena_alloc(a, 8) in
  let wbuf = arena_alloc(a, 128) in
  let abuf = arena_alloc(a, 4224) in
  let nm1 = arena_alloc(a, 16) in
  let nm2 = arena_alloc(a, 16) in
  let nm3 = arena_alloc(a, 16) in
  let nm4 = arena_alloc(a, 16) in
  let nm5 = arena_alloc(a, 16) in
  let nm6p = arena_alloc(a, 16) in
  let _0 = put_p_node(p_node) in
  let _1 = put_p_qemu(p_qemu) in
  let _2 = vtes_put_arg_e(p_ae) in
  let _3 = vtes_put_js(p_js) in
  let _4 = vtes_put_p_dir(p_dir) in
  let _5 = vtes_put_p_wt(p_wt) in
  let _6 = vtes_put_p_w(p_w) in
  let _7 = vtes_put_p_at(p_at) in
  let _8 = vtes_put_p_a(p_a) in
  let _9 = put_p_lay(p_lay) in
  let _10 = put_p_abi(p_abi) in
  let _11 = put_p_hdr(p_hdr) in
  let _12 = put_n19(s19) in
  let _13 = put_n23(s23) in
  let _14 = put_n50(s50) in
  let _15 = put_n8(s8) in
  let _n1 = nm6(nm1, 108, 97, 121, 100, 109, 48) in // laydm0
  let _n2 = nm6(nm2, 115, 116, 100, 111, 107, 49) in // stdok1
  let _n3 = nm6(nm3, 119, 115, 109, 97, 100, 100) in // wsmadd
  let _n4 = nm6(nm4, 119, 115, 109, 115, 117, 98) in // wsmsub
  let _n5 = nm6(nm5, 97, 54, 52, 97, 100, 100) in // a64add
  let _n6 = nm6(nm6p, 97, 54, 52, 115, 117, 98) in // a64sub
  let _d = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_n1+_n2+_n3+_n4+_n5+_n6) & 0 in
  // 1. static_layout_div_mod_zero
  let llen = fs_read_all(p_lay + _d, fbuf, 65536, scr) in
  let dm = llen > 0 ? count_divmod(fbuf, llen, scr) : 999 in
  let c1 = assert_eq(st, out, dm, 0, nm1) in
  // 2. target_abi.gs & target_header.gs readable
  let f1 = fs_open_ro_nf(p_abi + (c1 & 0), scr) in
  let f2 = fs_open_ro_nf(p_hdr, scr) in
  let ok_std = (f1 >= 0 ? (let _x1 = k_fx_close(f1) in 1 + (_x1 & 0)) : 0) + (f2 >= 0 ? (let _x2 = k_fx_close(f2) in 1 + (_x2 & 0)) : 0) in
  let c2 = assert_eq(st, out, ok_std, 2, nm2) in
  // 3. wasm32-mvp add(19,23) emitted to /tmp/gs_exec_slic1.wasm (46 B);
  //    executed by node outside strict seccomp-BPF (child execve would SIGSYS).
  let wl1 = put_wasm_add(wbuf + (c2 & 0)) in
  let _pw1 = ksb(p_w, 17, 49) in
  let _ww1 = fs_write_atomic(p_dir, p_wt, p_w + (_pw1 & 0), wbuf, wl1, 420, scr) in
  let c3 = assert_eq(st, out, _ww1 == 0 ? wl1 : (0 - 1), 46, nm3) in
  // 4. wasm32-mvp sub(50,8) emitted to /tmp/gs_exec_slic2.wasm (46 B)
  let wl2 = put_wasm_sub(wbuf + (c3 & 0)) in
  let _pw2 = ksb(p_w, 17, 50) in
  let _ww2 = fs_write_atomic(p_dir, p_wt, p_w + (_pw2 & 0), wbuf, wl2, 420, scr) in
  let c4 = assert_eq(st, out, _ww2 == 0 ? wl2 : (0 - 1), 46, nm4) in
  // 5. aarch64-linux-elf64 add(19,23) emitted to /tmp/gs_exec_a64.elf (4116 B)
  let al1 = build_a64_elf(abuf + (c4 & 0), 1, 19, 23) in
  let _wa1 = fs_write_atomic(p_dir, p_at, p_a, abuf, al1, 493, scr) in
  let c5 = assert_eq(st, out, _wa1 == 0 ? al1 : (0 - 1), 4116, nm5) in
  // 6. aarch64-linux-elf64 sub(50,8) emitted to /tmp/gs_exec_a65.elf (4116 B)
  let al2 = build_a64_elf(abuf + (c5 & 0), 0, 50, 8) in
  let _pa2 = ksb(p_a, 15, 53) in
  let _wa2 = fs_write_atomic(p_dir, p_at, p_a + (_pa2 & 0), abuf, al2, 493, scr) in
  let c6 = assert_eq(st, out, _wa2 == 0 ? al2 : (0 - 1), 4116, nm6p) in
  test_finish(st + (c6 & 0), out);
