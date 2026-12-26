// std/target_emit.gs — Canonical Contour 4 pure-GS zero-libc multi-arch emitter CLI (v3).
// Multi-basic-block arithmetic + conditional branch lowering atop std/slice.gs & std/target_{abi,header,layout}.gs:
//   - fn classify(x) = (x > 10) ? (x * 2 + 1) : (x + 5)
//   - x86_64-linux-elf64  (147 B: mov edi,x; cmp edi,10; jle else; shl edi,1; add edi,1; jmp exit; else: add edi,5; exit: mov eax,60; syscall)
//   - aarch64-linux-elf64 (156 B: movz x0,#x; cmp x0,#10; b.le else; add x0,x0,x0; add x0,x0,#1; b exit; else: add x0,x0,#5; exit: movz x8,#93; svc #0)
//   - wasm32-mvp          (62 B:  WASM32 MVP exporting classify(i32)->i32 using structured if/else control flow)
// Emits /tmp/gs_emit_cls_{x86_64_hi,x86_64_lo,aarch64_hi,aarch64_lo}.elf and /tmp/gs_emit_cls_wasm32.wasm.
// Compile sequentially with nice -n 10 using --cli (preserves REPO_ELF_COUNT=7).

effect(mmap) fn temit_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn temit_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn temit_put16le(b:int, o:int, v:int) -> int =
  let _0 = temit_sb(b, o, v & 255) in
  let _1 = temit_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn temit_get16le(b:int, o:int) -> int =
  temit_u8(b, o) | (temit_u8(b, o + 1) << 8);

effect(mmap)
fn temit_put32le(b:int, o:int, v:int) -> int =
  let _0 = temit_put16le(b, o, v & 65535) in
  let _1 = temit_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
fn temit_get32le(b:int, o:int) -> int =
  temit_u8(b, o) | (temit_u8(b, o + 1) << 8) | (temit_u8(b, o + 2) << 16) | (temit_u8(b, o + 3) << 24);

effect(mmap)
fn temit_put64le(b:int, o:int, v:int) -> int =
  let _0 = temit_put32le(b, o, v & 4294967295) in
  let _1 = temit_put32le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn temit_get64le(b:int, o:int) -> int =
  temit_get32le(b, o) | (temit_get32le(b, o + 4) << 32);

effect(mmap)
fn temit_fill_s(dst:int, i:int, val:int) -> int =
  let _w = temit_sb(dst, i, val) in dst + (_w & 0);

effect(mmap)
fn temit_fill(dst:int, off:int, n:int, val:int) -> int =
  n <= 0 ? 0 : (iterate(temit_fill_s, n, dst + off, val & 255) & 0);

effect(mmap)
fn temit_fnv_s(h:int, i:int, ptr:int) -> int =
  ((h ^ temit_u8(ptr, i)) * 16777619) & 4294967295;

effect(mmap)
fn temit_fnv(buf:int, off:int, n:int) -> int =
  n <= 0 ? 2166136261 : iterate(temit_fnv_s, n, 2166136261, buf + off);

effect(mmap)
fn temit_diff_s(acc:int, i:int, ctx:int) -> int =
  let a = temit_get64le(ctx, 0) in
  let b = temit_get64le(ctx, 8) in
  acc + (temit_u8(a, i) != temit_u8(b, i) ? 1 : 0);

effect(mmap)
fn temit_diff_n(a:int, b:int, n:int, scr:int) -> int =
  let _0 = temit_put64le(scr, 0, a) in
  let _1 = temit_put64le(scr, 8, b) in
  iterate(temit_diff_s, n, 0, scr + ((_0 + _1) & 0));

effect(mmap)
fn temit_elf64_hdr(buf:int, e_machine:int, vaddr:int, filesz:int, page:int) -> int =
  let _z = temit_fill(buf, 0, 120, 0) in
  let _m0 = temit_sb(buf + (_z & 0), 0, 127) in
  let _m1 = temit_sb(buf + (_m0 & 0), 1, 69) in
  let _m2 = temit_sb(buf + (_m1 & 0), 2, 76) in
  let _m3 = temit_sb(buf + (_m2 & 0), 3, 70) in
  let _m4 = temit_sb(buf + (_m3 & 0), 4, 2) in
  let _m5 = temit_sb(buf + (_m4 & 0), 5, 1) in
  let _m6 = temit_sb(buf + (_m5 & 0), 6, 1) in
  let _h0 = temit_put16le(buf + (_m6 & 0), 16, 2) in
  let _h1 = temit_put16le(buf + (_h0 & 0), 18, e_machine) in
  let _h2 = temit_put32le(buf + (_h1 & 0), 20, 1) in
  let _h3 = temit_put64le(buf + (_h2 & 0), 24, vaddr + 120) in
  let _h4 = temit_put64le(buf + (_h3 & 0), 32, 64) in
  let _h5 = temit_put16le(buf + (_h4 & 0), 52, 64) in
  let _h6 = temit_put16le(buf + (_h5 & 0), 54, 56) in
  let _h7 = temit_put16le(buf + (_h6 & 0), 56, 1) in
  let _h8 = temit_put16le(buf + (_h7 & 0), 58, 64) in
  let _p0 = temit_put32le(buf + (_h8 & 0), 64, 1) in
  let _p1 = temit_put32le(buf + (_p0 & 0), 68, 5) in
  let _p2 = temit_put64le(buf + (_p1 & 0), 72, 0) in
  let _p3 = temit_put64le(buf + (_p2 & 0), 80, vaddr) in
  let _p4 = temit_put64le(buf + (_p3 & 0), 88, vaddr) in
  let _p5 = temit_put64le(buf + (_p4 & 0), 96, filesz) in
  let _p6 = temit_put64le(buf + (_p5 & 0), 104, filesz) in
  let _p7 = temit_put64le(buf + (_p6 & 0), 112, page) in
  120 + (_p7 & 0);

// x86_64 multi-basic-block lowering: classify(x) = (x > 10) ? (x * 2 + 1) : (x + 5) (147 B)
effect(mmap)
fn temit_build_x86_64_cls(buf:int, x:int) -> int =
  let h = temit_elf64_hdr(buf, 62, 4194304, 147, 4096) in
  let _0 = temit_sb(buf + (h & 0), 120, 191) in
  let _1 = temit_put32le(buf + (_0 & 0), 121, x & 255) in
  let _2 = temit_sb(buf + (_1 & 0), 125, 131) in
  let _3 = temit_sb(buf + (_2 & 0), 126, 255) in
  let _4 = temit_sb(buf + (_3 & 0), 127, 10) in
  let _5 = temit_sb(buf + (_4 & 0), 128, 126) in
  let _6 = temit_sb(buf + (_5 & 0), 129, 7) in
  let _7 = temit_sb(buf + (_6 & 0), 130, 209) in
  let _8 = temit_sb(buf + (_7 & 0), 131, 231) in
  let _9 = temit_sb(buf + (_8 & 0), 132, 131) in
  let _a = temit_sb(buf + (_9 & 0), 133, 199) in
  let _b = temit_sb(buf + (_a & 0), 134, 1) in
  let _c = temit_sb(buf + (_b & 0), 135, 235) in
  let _d = temit_sb(buf + (_c & 0), 136, 3) in
  let _e = temit_sb(buf + (_d & 0), 137, 131) in
  let _f = temit_sb(buf + (_e & 0), 138, 199) in
  let _g = temit_sb(buf + (_f & 0), 139, 5) in
  let _i = temit_sb(buf + (_g & 0), 140, 184) in
  let _j = temit_put32le(buf + (_i & 0), 141, 60) in
  let _k = temit_sb(buf + (_j & 0), 145, 15) in
  let _l = temit_sb(buf + (_k & 0), 146, 5) in
  147 + (_l & 0);

// aarch64 multi-basic-block lowering: classify(x) = (x > 10) ? (x * 2 + 1) : (x + 5) (156 B)
effect(mmap)
fn temit_build_aarch64_cls(buf:int, x:int) -> int =
  let h = temit_elf64_hdr(buf, 183, 4194304, 156, 4096) in
  let _0 = temit_put32le(buf + (h & 0), 120, 3531603968 | ((x & 255) << 5)) in
  let _1 = temit_put32le(buf + (_0 & 0), 124, 4043319327) in
  let _2 = temit_put32le(buf + (_1 & 0), 128, 1409286285) in
  let _3 = temit_put32le(buf + (_2 & 0), 132, 2332033024) in
  let _4 = temit_put32le(buf + (_3 & 0), 136, 2432697344) in
  let _5 = temit_put32le(buf + (_4 & 0), 140, 335544322) in
  let _6 = temit_put32le(buf + (_5 & 0), 144, 2432701440) in
  let _7 = temit_put32le(buf + (_6 & 0), 148, 3531606952) in
  let _8 = temit_put32le(buf + (_7 & 0), 152, 3556769793) in
  156 + (_8 & 0);

// wasm32-mvp multi-block lowering: export fn classify(x:i32) -> i32 = (x > 10) ? (x*2+1) : (x+5) (62 B)
effect(mmap)
fn temit_build_wasm32_cls(buf:int) -> int =
  let _z = temit_fill(buf, 0, 80, 0) in
  let _0 = temit_sb(buf + (_z & 0), 0, 0) in
  let _1 = temit_sb(buf + (_0 & 0), 1, 97) in
  let _2 = temit_sb(buf + (_1 & 0), 2, 115) in
  let _3 = temit_sb(buf + (_2 & 0), 3, 109) in
  let _4 = temit_put32le(buf + (_3 & 0), 4, 1) in
  let _t0 = temit_sb(buf + (_4 & 0), 8, 1) in
  let _t1 = temit_sb(buf + (_t0 & 0), 9, 6) in
  let _t2 = temit_sb(buf + (_t1 & 0), 10, 1) in
  let _t3 = temit_sb(buf + (_t2 & 0), 11, 96) in
  let _t4 = temit_sb(buf + (_t3 & 0), 12, 1) in
  let _t5 = temit_sb(buf + (_t4 & 0), 13, 127) in
  let _t6 = temit_sb(buf + (_t5 & 0), 14, 1) in
  let _t7 = temit_sb(buf + (_t6 & 0), 15, 127) in
  let _f0 = temit_sb(buf + (_t7 & 0), 16, 3) in
  let _f1 = temit_sb(buf + (_f0 & 0), 17, 2) in
  let _f2 = temit_sb(buf + (_f1 & 0), 18, 1) in
  let _f3 = temit_sb(buf + (_f2 & 0), 19, 0) in
  let _e0 = temit_sb(buf + (_f3 & 0), 20, 7) in
  let _e1 = temit_sb(buf + (_e0 & 0), 21, 12) in
  let _e2 = temit_sb(buf + (_e1 & 0), 22, 1) in
  let _e3 = temit_sb(buf + (_e2 & 0), 23, 8) in
  let _e4 = temit_sb(buf + (_e3 & 0), 24, 99) in
  let _e5 = temit_sb(buf + (_e4 & 0), 25, 108) in
  let _e6 = temit_sb(buf + (_e5 & 0), 26, 97) in
  let _e7 = temit_sb(buf + (_e6 & 0), 27, 115) in
  let _e8 = temit_sb(buf + (_e7 & 0), 28, 115) in
  let _e9 = temit_sb(buf + (_e8 & 0), 29, 105) in
  let _ea = temit_sb(buf + (_e9 & 0), 30, 102) in
  let _eb = temit_sb(buf + (_ea & 0), 31, 121) in
  let _ec = temit_sb(buf + (_eb & 0), 32, 0) in
  let _ed = temit_sb(buf + (_ec & 0), 33, 0) in
  let _c0 = temit_sb(buf + (_ed & 0), 34, 10) in
  let _c1 = temit_sb(buf + (_c0 & 0), 35, 26) in
  let _c2 = temit_sb(buf + (_c1 & 0), 36, 1) in
  let _c3 = temit_sb(buf + (_c2 & 0), 37, 24) in
  let _c4 = temit_sb(buf + (_c3 & 0), 38, 0) in
  let _c5 = temit_sb(buf + (_c4 & 0), 39, 32) in
  let _c6 = temit_sb(buf + (_c5 & 0), 40, 0) in
  let _c7 = temit_sb(buf + (_c6 & 0), 41, 65) in
  let _c8 = temit_sb(buf + (_c7 & 0), 42, 10) in
  let _c9 = temit_sb(buf + (_c8 & 0), 43, 74) in
  let _ca = temit_sb(buf + (_c9 & 0), 44, 4) in
  let _cb = temit_sb(buf + (_ca & 0), 45, 127) in
  let _cc = temit_sb(buf + (_cb & 0), 46, 32) in
  let _cd = temit_sb(buf + (_cc & 0), 47, 0) in
  let _ce = temit_sb(buf + (_cd & 0), 48, 65) in
  let _cf = temit_sb(buf + (_ce & 0), 49, 2) in
  let _cg = temit_sb(buf + (_cf & 0), 50, 108) in
  let _ch = temit_sb(buf + (_cg & 0), 51, 65) in
  let _ci = temit_sb(buf + (_ch & 0), 52, 1) in
  let _cj = temit_sb(buf + (_ci & 0), 53, 106) in
  let _ck = temit_sb(buf + (_cj & 0), 54, 5) in
  let _cl = temit_sb(buf + (_ck & 0), 55, 32) in
  let _cm = temit_sb(buf + (_cl & 0), 56, 0) in
  let _cn = temit_sb(buf + (_cm & 0), 57, 65) in
  let _co = temit_sb(buf + (_cn & 0), 58, 5) in
  let _cp = temit_sb(buf + (_co & 0), 59, 106) in
  let _cq = temit_sb(buf + (_cp & 0), 60, 11) in
  let _cr = temit_sb(buf + (_cq & 0), 61, 11) in
  62 + (_cr & 0);

effect(mmap)
fn temit_verify_elf64(buf:int, exp_machine:int, exp_filesz:int) -> int =
  let m = (temit_u8(buf, 0) == 127 && temit_u8(buf, 1) == 69 &&
           temit_u8(buf, 2) == 76 && temit_u8(buf, 3) == 70 &&
           temit_u8(buf, 4) == 2 && temit_u8(buf, 5) == 1 && temit_u8(buf, 6) == 1) ? 1 : 0 in
  let h = (temit_get16le(buf, 16) == 2 && temit_get16le(buf, 18) == exp_machine &&
           temit_get16le(buf, 52) == 64 && temit_get16le(buf, 54) == 56 &&
           temit_get16le(buf, 56) == 1 && temit_get16le(buf, 58) == 64) ? 1 : 0 in
  let p = (temit_get32le(buf, 64) == 1 && temit_get64le(buf, 112) == 4096 &&
           temit_get64le(buf, 96) == exp_filesz && temit_get64le(buf, 104) == exp_filesz) ? 1 : 0 in
  (m == 1 && h == 1 && p == 1) ? 1 : 0;

effect(openat,write,fsync,close)
fn temit_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 493) in
  (fd < 0) ? (0 - 1) :
  let nw = sys_write(fd, buf, n) in
  let fs = sys_fsync(fd + (nw & 0)) in
  let cl = sys_close(fd + (fs & 0)) in
  (nw == n && fs == 0 && cl == 0) ? 0 : (0 - 2);

// "/tmp/gs_emit_cls_" (17 bytes)
effect(mmap)
fn temit_put_prefix(p:int) -> int =
  let _0 = temit_sb(p, 0, 47) in let _1 = temit_sb(p + (_0 & 0), 1, 116) in
  let _2 = temit_sb(p + (_1 & 0), 2, 109) in let _3 = temit_sb(p + (_2 & 0), 3, 112) in
  let _4 = temit_sb(p + (_3 & 0), 4, 47) in let _5 = temit_sb(p + (_4 & 0), 5, 103) in
  let _6 = temit_sb(p + (_5 & 0), 6, 115) in let _7 = temit_sb(p + (_6 & 0), 7, 95) in
  let _8 = temit_sb(p + (_7 & 0), 8, 101) in let _9 = temit_sb(p + (_8 & 0), 9, 109) in
  let _a = temit_sb(p + (_9 & 0), 10, 105) in let _b = temit_sb(p + (_a & 0), 11, 116) in
  let _c = temit_sb(p + (_b & 0), 12, 95) in let _d = temit_sb(p + (_c & 0), 13, 99) in
  let _e = temit_sb(p + (_d & 0), 14, 108) in let _f = temit_sb(p + (_e & 0), 15, 115) in
  let _g = temit_sb(p + (_f & 0), 16, 95) in
  17 + (_g & 0);

effect(mmap)
fn temit_path_x86(p:int, is_hi:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 17, 120) in let _1 = temit_sb(p + (_0 & 0), 18, 56) in
  let _2 = temit_sb(p + (_1 & 0), 19, 54) in let _3 = temit_sb(p + (_2 & 0), 20, 95) in
  let _4 = temit_sb(p + (_3 & 0), 21, 54) in let _5 = temit_sb(p + (_4 & 0), 22, 52) in
  let _6 = temit_sb(p + (_5 & 0), 23, 95) in
  let _7 = temit_sb(p + (_6 & 0), 24, is_hi == 1 ? 104 : 108) in
  let _8 = temit_sb(p + (_7 & 0), 25, is_hi == 1 ? 105 : 111) in
  let _9 = temit_sb(p + (_8 & 0), 26, 46) in let _a = temit_sb(p + (_9 & 0), 27, 101) in
  let _b = temit_sb(p + (_a & 0), 28, 108) in let _c = temit_sb(p + (_b & 0), 29, 102) in
  let _z = temit_sb(p + (_c & 0), 30, 0) in
  p + (_z & 0);

effect(mmap)
fn temit_path_arm(p:int, is_hi:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 17, 97) in let _1 = temit_sb(p + (_0 & 0), 18, 97) in
  let _2 = temit_sb(p + (_1 & 0), 19, 114) in let _3 = temit_sb(p + (_2 & 0), 20, 99) in
  let _4 = temit_sb(p + (_3 & 0), 21, 104) in let _5 = temit_sb(p + (_4 & 0), 22, 54) in
  let _6 = temit_sb(p + (_5 & 0), 23, 52) in let _7 = temit_sb(p + (_6 & 0), 24, 95) in
  let _8 = temit_sb(p + (_7 & 0), 25, is_hi == 1 ? 104 : 108) in
  let _9 = temit_sb(p + (_8 & 0), 26, is_hi == 1 ? 105 : 111) in
  let _a = temit_sb(p + (_9 & 0), 27, 46) in let _b = temit_sb(p + (_a & 0), 28, 101) in
  let _c = temit_sb(p + (_b & 0), 29, 108) in let _d = temit_sb(p + (_c & 0), 30, 102) in
  let _z = temit_sb(p + (_d & 0), 31, 0) in
  p + (_z & 0);

effect(mmap)
fn temit_path_wasm(p:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 17, 119) in let _1 = temit_sb(p + (_0 & 0), 18, 97) in
  let _2 = temit_sb(p + (_1 & 0), 19, 115) in let _3 = temit_sb(p + (_2 & 0), 20, 109) in
  let _4 = temit_sb(p + (_3 & 0), 21, 51) in let _5 = temit_sb(p + (_4 & 0), 22, 50) in
  let _6 = temit_sb(p + (_5 & 0), 23, 46) in let _7 = temit_sb(p + (_6 & 0), 24, 119) in
  let _8 = temit_sb(p + (_7 & 0), 25, 97) in let _9 = temit_sb(p + (_8 & 0), 26, 115) in
  let _a = temit_sb(p + (_9 & 0), 27, 109) in let _z = temit_sb(p + (_a & 0), 28, 0) in
  p + (_z & 0);

effect(mmap,write)
fn temit_print_ok(out:int) -> int =
  // "TARGET_EMIT_V3=PASS\n" (20 bytes)
  let _0 = temit_sb(out, 0, 84) in let _1 = temit_sb(out + (_0 & 0), 1, 65) in
  let _2 = temit_sb(out + (_1 & 0), 2, 82) in let _3 = temit_sb(out + (_2 & 0), 3, 71) in
  let _4 = temit_sb(out + (_3 & 0), 4, 69) in let _5 = temit_sb(out + (_4 & 0), 5, 84) in
  let _6 = temit_sb(out + (_5 & 0), 6, 95) in let _7 = temit_sb(out + (_6 & 0), 7, 69) in
  let _8 = temit_sb(out + (_7 & 0), 8, 77) in let _9 = temit_sb(out + (_8 & 0), 9, 73) in
  let _a = temit_sb(out + (_9 & 0), 10, 84) in let _b = temit_sb(out + (_a & 0), 11, 95) in
  let _c = temit_sb(out + (_b & 0), 12, 86) in let _d = temit_sb(out + (_c & 0), 13, 51) in
  let _e = temit_sb(out + (_d & 0), 14, 61) in let _f = temit_sb(out + (_e & 0), 15, 80) in
  let _g = temit_sb(out + (_f & 0), 16, 65) in let _h = temit_sb(out + (_g & 0), 17, 83) in
  let _i = temit_sb(out + (_h & 0), 18, 83) in let _j = temit_sb(out + (_i & 0), 19, 10) in
  sys_write(1, out + (_j & 0), 20);

effect(mmap,openat,write,fsync,close,exit_group)
fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) :
  let xh = mem + (_a & 0) in
  let xl = mem + 512 in
  let ah = mem + 1024 in
  let al = mem + 1536 in
  let ww = mem + 2048 in
  let lxh = temit_build_x86_64_cls(xh, 20) in
  let lxl = temit_build_x86_64_cls(xl + (lxh & 0), 3) in
  let lah = temit_build_aarch64_cls(ah + (lxl & 0), 20) in
  let lal = temit_build_aarch64_cls(al + (lah & 0), 3) in
  let lw = temit_build_wasm32_cls(ww + (lal & 0)) in
  (lxh != 147 || lxl != 147 || temit_verify_elf64(xh + (lw & 0), 62, 147) != 1 || temit_verify_elf64(xl, 62, 147) != 1) ? sys_exit(21) :
  (lah != 156 || lal != 156 || temit_verify_elf64(ah, 183, 156) != 1 || temit_verify_elf64(al, 183, 156) != 1) ? sys_exit(22) :
  (lw != 62 || temit_u8(ww, 0) != 0 || temit_u8(ww, 1) != 97 ||
   temit_u8(ww, 2) != 115 || temit_u8(ww, 3) != 109 || temit_get32le(ww, 4) != 1) ? sys_exit(23) :
  let diffs = temit_diff_n(xh, ah, 64, mem + 2560) in
  (diffs != 1 || temit_fnv(xh, 0, lxh) == temit_fnv(ah, 0, lah)) ? sys_exit(24) :
  let _bad = temit_put32le(mem + 3072, 64, 3) in
  (temit_verify_elf64(mem + 3072 + (_bad & 0), 62, 147) != 0) ? sys_exit(25) :
  let pxh = temit_path_x86(mem + 3584, 1) in
  let pxl = temit_path_x86(mem + 3712, 0) in
  let pah = temit_path_arm(mem + 3840, 1) in
  let pal = temit_path_arm(mem + 3968, 0) in
  let pw = temit_path_wasm(mem + 4096) in
  (temit_write_file(pxh, xh, lxh) != 0) ? sys_exit(26) :
  (temit_write_file(pxl, xl, lxl) != 0) ? sys_exit(27) :
  (temit_write_file(pah, ah, lah) != 0) ? sys_exit(28) :
  (temit_write_file(pal, al, lal) != 0) ? sys_exit(29) :
  (temit_write_file(pw, ww, lw) != 0) ? sys_exit(30) :
  let _wr = temit_print_ok(mem + 4608) in
  sys_exit((_wr == 20) ? 0 : 31);
