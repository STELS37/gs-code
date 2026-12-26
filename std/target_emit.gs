// std/target_emit.gs — Canonical Contour 4 pure-GS zero-libc multi-arch emitter CLI.
// Replaces retired scripts/gs-target-emit.py atop std/slice.gs & std/target_{abi,header,layout}.gs invariants.
// Emits real deterministic binary artifacts to disk via openat/write/fsync/close:
//   - /tmp/gs_emit_x86_64.elf   (129 B: ELF64 + PT_LOAD + x86_64 _exit(0), e_machine=62,  zero-libc)
//   - /tmp/gs_emit_aarch64.elf  (132 B: ELF64 + PT_LOAD + aarch64 _exit(0), e_machine=183, zero-libc)
//   - /tmp/gs_emit_wasm32.wasm  (39 B:  WASM32 MVP module exporting "_start" -> i32.const 42)
// Compile sequentially with nice -n 10 using --cli (preserves REPO_ELF_COUNT=7).
// Exit codes: 0=PASS, 11=mmap, 21=x86_64_verify, 22=aarch64_verify, 23=wasm_verify,
//             24=arch_diff, 25=neg_zero_libc, 26=open_write_x86_64, 27=open_write_aarch64,
//             28=open_write_wasm32, 29=stdout.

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

// x86_64 _exit(0): mov eax, 60; xor edi, edi; syscall (9 bytes)
effect(mmap)
fn temit_build_x86_64(buf:int) -> int =
  let h = temit_elf64_hdr(buf, 62, 4194304, 129, 4096) in
  let _0 = temit_sb(buf + (h & 0), 120, 184) in
  let _1 = temit_sb(buf + (_0 & 0), 121, 60) in
  let _2 = temit_sb(buf + (_1 & 0), 122, 0) in
  let _3 = temit_sb(buf + (_2 & 0), 123, 0) in
  let _4 = temit_sb(buf + (_3 & 0), 124, 0) in
  let _5 = temit_sb(buf + (_4 & 0), 125, 49) in
  let _6 = temit_sb(buf + (_5 & 0), 126, 255) in
  let _7 = temit_sb(buf + (_6 & 0), 127, 15) in
  let _8 = temit_sb(buf + (_7 & 0), 128, 5) in
  129 + (_8 & 0);

// aarch64 _exit(0): movz x8, #93; movz x0, #0; svc #0 (12 bytes LE)
effect(mmap)
fn temit_build_aarch64(buf:int) -> int =
  let h = temit_elf64_hdr(buf, 183, 4194304, 132, 4096) in
  let _0 = temit_put32le(buf + (h & 0), 120, 3531606952) in
  let _1 = temit_put32le(buf + (_0 & 0), 124, 3531603968) in
  let _2 = temit_put32le(buf + (_1 & 0), 128, 3556769793) in
  132 + (_2 & 0);

// wasm32 MVP module returning i32.const 42 from exported "_start" (39 bytes)
effect(mmap)
fn temit_build_wasm32(buf:int) -> int =
  let _z = temit_fill(buf, 0, 64, 0) in
  let _0 = temit_sb(buf + (_z & 0), 0, 0) in
  let _1 = temit_sb(buf + (_0 & 0), 1, 97) in
  let _2 = temit_sb(buf + (_1 & 0), 2, 115) in
  let _3 = temit_sb(buf + (_2 & 0), 3, 109) in
  let _4 = temit_put32le(buf + (_3 & 0), 4, 1) in
  let _t0 = temit_sb(buf + (_4 & 0), 8, 1) in
  let _t1 = temit_sb(buf + (_t0 & 0), 9, 5) in
  let _t2 = temit_sb(buf + (_t1 & 0), 10, 1) in
  let _t3 = temit_sb(buf + (_t2 & 0), 11, 96) in
  let _t4 = temit_sb(buf + (_t3 & 0), 12, 0) in
  let _t5 = temit_sb(buf + (_t4 & 0), 13, 1) in
  let _t6 = temit_sb(buf + (_t5 & 0), 14, 127) in
  let _f0 = temit_sb(buf + (_t6 & 0), 15, 3) in
  let _f1 = temit_sb(buf + (_f0 & 0), 16, 2) in
  let _f2 = temit_sb(buf + (_f1 & 0), 17, 1) in
  let _f3 = temit_sb(buf + (_f2 & 0), 18, 0) in
  let _e0 = temit_sb(buf + (_f3 & 0), 19, 7) in
  let _e1 = temit_sb(buf + (_e0 & 0), 20, 10) in
  let _e2 = temit_sb(buf + (_e1 & 0), 21, 1) in
  let _e3 = temit_sb(buf + (_e2 & 0), 22, 6) in
  let _e4 = temit_sb(buf + (_e3 & 0), 23, 95) in
  let _e5 = temit_sb(buf + (_e4 & 0), 24, 115) in
  let _e6 = temit_sb(buf + (_e5 & 0), 25, 116) in
  let _e7 = temit_sb(buf + (_e6 & 0), 26, 97) in
  let _e8 = temit_sb(buf + (_e7 & 0), 27, 114) in
  let _e9 = temit_sb(buf + (_e8 & 0), 28, 116) in
  let _ea = temit_sb(buf + (_e9 & 0), 29, 0) in
  let _eb = temit_sb(buf + (_ea & 0), 30, 0) in
  let _c0 = temit_sb(buf + (_eb & 0), 31, 10) in
  let _c1 = temit_sb(buf + (_c0 & 0), 32, 6) in
  let _c2 = temit_sb(buf + (_c1 & 0), 33, 1) in
  let _c3 = temit_sb(buf + (_c2 & 0), 34, 4) in
  let _c4 = temit_sb(buf + (_c3 & 0), 35, 0) in
  let _c5 = temit_sb(buf + (_c4 & 0), 36, 65) in
  let _c6 = temit_sb(buf + (_c5 & 0), 37, 42) in
  let _c7 = temit_sb(buf + (_c6 & 0), 38, 11) in
  39 + (_c7 & 0);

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

effect(mmap)
fn temit_put_prefix(p:int) -> int =
  let _0 = temit_sb(p, 0, 47) in
  let _1 = temit_sb(p + (_0 & 0), 1, 116) in
  let _2 = temit_sb(p + (_1 & 0), 2, 109) in
  let _3 = temit_sb(p + (_2 & 0), 3, 112) in
  let _4 = temit_sb(p + (_3 & 0), 4, 47) in
  let _5 = temit_sb(p + (_4 & 0), 5, 103) in
  let _6 = temit_sb(p + (_5 & 0), 6, 115) in
  let _7 = temit_sb(p + (_6 & 0), 7, 95) in
  let _8 = temit_sb(p + (_7 & 0), 8, 101) in
  let _9 = temit_sb(p + (_8 & 0), 9, 109) in
  let _a = temit_sb(p + (_9 & 0), 10, 105) in
  let _b = temit_sb(p + (_a & 0), 11, 116) in
  let _c = temit_sb(p + (_b & 0), 12, 95) in
  13 + (_c & 0);

effect(mmap)
fn temit_path_x86(p:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 13, 120) in
  let _1 = temit_sb(p + (_0 & 0), 14, 56) in
  let _2 = temit_sb(p + (_1 & 0), 15, 54) in
  let _3 = temit_sb(p + (_2 & 0), 16, 95) in
  let _4 = temit_sb(p + (_3 & 0), 17, 54) in
  let _5 = temit_sb(p + (_4 & 0), 18, 52) in
  let _6 = temit_sb(p + (_5 & 0), 19, 46) in
  let _7 = temit_sb(p + (_6 & 0), 20, 101) in
  let _8 = temit_sb(p + (_7 & 0), 21, 108) in
  let _9 = temit_sb(p + (_8 & 0), 22, 102) in
  let _z = temit_sb(p + (_9 & 0), 23, 0) in
  p + (_z & 0);

effect(mmap)
fn temit_path_arm(p:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 13, 97) in
  let _1 = temit_sb(p + (_0 & 0), 14, 97) in
  let _2 = temit_sb(p + (_1 & 0), 15, 114) in
  let _3 = temit_sb(p + (_2 & 0), 16, 99) in
  let _4 = temit_sb(p + (_3 & 0), 17, 104) in
  let _5 = temit_sb(p + (_4 & 0), 18, 54) in
  let _6 = temit_sb(p + (_5 & 0), 19, 52) in
  let _7 = temit_sb(p + (_6 & 0), 20, 46) in
  let _8 = temit_sb(p + (_7 & 0), 21, 101) in
  let _9 = temit_sb(p + (_8 & 0), 22, 108) in
  let _a = temit_sb(p + (_9 & 0), 23, 102) in
  let _z = temit_sb(p + (_a & 0), 24, 0) in
  p + (_z & 0);

effect(mmap)
fn temit_path_wasm(p:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 13, 119) in
  let _1 = temit_sb(p + (_0 & 0), 14, 97) in
  let _2 = temit_sb(p + (_1 & 0), 15, 115) in
  let _3 = temit_sb(p + (_2 & 0), 16, 109) in
  let _4 = temit_sb(p + (_3 & 0), 17, 51) in
  let _5 = temit_sb(p + (_4 & 0), 18, 50) in
  let _6 = temit_sb(p + (_5 & 0), 19, 46) in
  let _7 = temit_sb(p + (_6 & 0), 20, 119) in
  let _8 = temit_sb(p + (_7 & 0), 21, 97) in
  let _9 = temit_sb(p + (_8 & 0), 22, 115) in
  let _a = temit_sb(p + (_9 & 0), 23, 109) in
  let _z = temit_sb(p + (_a & 0), 24, 0) in
  p + (_z & 0);

effect(mmap,write)
fn temit_print_ok(out:int) -> int =
  let _0 = temit_sb(out, 0, 84) in
  let _1 = temit_sb(out + (_0 & 0), 1, 65) in
  let _2 = temit_sb(out + (_1 & 0), 2, 82) in
  let _3 = temit_sb(out + (_2 & 0), 3, 71) in
  let _4 = temit_sb(out + (_3 & 0), 4, 69) in
  let _5 = temit_sb(out + (_4 & 0), 5, 84) in
  let _6 = temit_sb(out + (_5 & 0), 6, 95) in
  let _7 = temit_sb(out + (_6 & 0), 7, 69) in
  let _8 = temit_sb(out + (_7 & 0), 8, 77) in
  let _9 = temit_sb(out + (_8 & 0), 9, 73) in
  let _a = temit_sb(out + (_9 & 0), 10, 84) in
  let _b = temit_sb(out + (_a & 0), 11, 61) in
  let _c = temit_sb(out + (_b & 0), 12, 80) in
  let _d = temit_sb(out + (_c & 0), 13, 65) in
  let _e = temit_sb(out + (_d & 0), 14, 83) in
  let _f = temit_sb(out + (_e & 0), 15, 83) in
  let _g = temit_sb(out + (_f & 0), 16, 10) in
  sys_write(1, out + (_g & 0), 17);

effect(mmap,openat,write,fsync,close,exit_group)
fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) :
  let bx = mem + (_a & 0) in
  let ba = mem + 512 in
  let bw = mem + 1024 in
  let lx = temit_build_x86_64(bx) in
  let la = temit_build_aarch64(ba + (lx & 0)) in
  let lw = temit_build_wasm32(bw + (la & 0)) in
  (lx != 129 || temit_verify_elf64(bx + (lw & 0), 62, 129) != 1) ? sys_exit(21) :
  (la != 132 || temit_verify_elf64(ba, 183, 132) != 1) ? sys_exit(22) :
  (lw != 39 || temit_u8(bw, 0) != 0 || temit_u8(bw, 1) != 97 ||
   temit_u8(bw, 2) != 115 || temit_u8(bw, 3) != 109 || temit_get32le(bw, 4) != 1) ? sys_exit(23) :
  let diffs = temit_diff_n(bx, ba, 64, mem + 2048) in
  (diffs != 1 || temit_fnv(bx, 0, lx) == temit_fnv(ba, 0, la)) ? sys_exit(24) :
  let _bad = temit_put32le(mem + 2560, 64, 3) in
  (temit_verify_elf64(mem + 2560 + (_bad & 0), 62, 129) != 0) ? sys_exit(25) :
  let px = temit_path_x86(mem + 3072) in
  let pa = temit_path_arm(mem + 3200) in
  let pw = temit_path_wasm(mem + 3328) in
  (temit_write_file(px, bx, lx) != 0) ? sys_exit(26) :
  (temit_write_file(pa, ba, la) != 0) ? sys_exit(27) :
  (temit_write_file(pw, bw, lw) != 0) ? sys_exit(28) :
  let _wr = temit_print_ok(mem + 3584) in
  sys_exit((_wr == 17) ? 0 : 29);
