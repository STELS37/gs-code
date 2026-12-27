// tools/gs-canon/gs_multiarch_gse4_emit.gs — Pure-GS zero-libc GSE4 framing + FNV-1a-32 multi-arch emitter.
// Emits bit-exact x86_64 ELF64 (285 B), aarch64 ELF64 (336 B), and wasm32-mvp (271 B) artifacts:
//   /tmp/gs_emit_gse4_x64_m{0,1,2,3}.elf
//   /tmp/gs_emit_gse4_a64_m{0,1,2,3}.elf
//   /tmp/gs_emit_gse4_w32.wasm
// Modes: 0=valid "GSE4"+len(4)+"PING"+LE32(0x39324f06) -> rc=0 hex=064f3239
//        1=OOB len=250 -> rc=11, 2=bad magic 'X' -> rc=12, 3=tampered payload 'Q' -> rc=13.

/// [gs_multiarch_gse4_emit] gse4 u8 (b, o) -> int [effect: mmap].
effect(mmap) fn gse4_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// [gs_multiarch_gse4_emit] gse4 sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn gse4_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// [gs_multiarch_gse4_emit] gse4 put16le (b, o, v) -> int [effect: mmap].
effect(mmap) fn gse4_put16le(b:int, o:int, v:int) -> int =
  let _0 = gse4_sb(b, o, v & 255) in
  let _1 = gse4_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

/// [gs_multiarch_gse4_emit] gse4 put32le (b, o, v) -> int [effect: mmap].
effect(mmap) fn gse4_put32le(b:int, o:int, v:int) -> int =
  let _0 = gse4_put16le(b, o, v & 65535) in
  let _1 = gse4_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

/// [gs_multiarch_gse4_emit] gse4 put64le (b, o, lo, hi) -> int [effect: mmap].
effect(mmap) fn gse4_put64le(b:int, o:int, lo:int, hi:int) -> int =
  let _0 = gse4_put32le(b, o, lo) in
  let _1 = gse4_put32le(b, o + 4, hi) in
  (_0 + _1) & 0;

/// [gs_multiarch_gse4_emit] gse4 get16le (b, o) -> int [effect: mmap].
effect(mmap) fn gse4_get16le(b:int, o:int) -> int =
  gse4_u8(b, o) | (gse4_u8(b, o + 1) << 8);

/// [gs_multiarch_gse4_emit] gse4 get32le (b, o) -> int [effect: mmap].
effect(mmap) fn gse4_get32le(b:int, o:int) -> int =
  gse4_get16le(b, o) | (gse4_get16le(b, o + 2) << 16);

/// [gs_multiarch_gse4_emit] gse4 zero s (acc, i, b) -> int [effect: mmap].
effect(mmap) fn gse4_zero_s(acc:int, i:int, b:int) -> int =
  acc + (gse4_sb(b, i, 0) & 0);

/// [gs_multiarch_gse4_emit] gse4 zero (b, n) -> int [effect: mmap].
effect(mmap) fn gse4_zero(b:int, n:int) -> int =
  iterate(gse4_zero_s, n, 0, b) & 0;

/// [gs_multiarch_gse4_emit] gse4 elf64 hdr (buf, e_machine, filesz) -> int [effect: mmap].
effect(mmap) fn gse4_elf64_hdr(buf:int, e_machine:int, filesz:int) -> int =
  let _z = gse4_zero(buf, 120) in
  let _0 = gse4_sb(buf + (_z & 0), 0, 127) in
  let _1 = gse4_sb(buf, 1, 69) in
  let _2 = gse4_sb(buf, 2, 76) in
  let _3 = gse4_sb(buf, 3, 70) in
  let _4 = gse4_sb(buf, 4, 2) in
  let _5 = gse4_sb(buf, 5, 1) in
  let _6 = gse4_sb(buf, 6, 1) in
  let _7 = gse4_put16le(buf, 16, 2) in
  let _8 = gse4_put16le(buf, 18, e_machine) in
  let _9 = gse4_put32le(buf, 20, 1) in
  let _a = gse4_put64le(buf, 24, 4194424, 0) in
  let _b = gse4_put64le(buf, 32, 64, 0) in
  let _c = gse4_put16le(buf, 52, 64) in
  let _d = gse4_put16le(buf, 54, 56) in
  let _e = gse4_put16le(buf, 56, 1) in
  let _f = gse4_put32le(buf, 64, 1) in
  let _g = gse4_put32le(buf, 68, 5) in
  let _h = gse4_put64le(buf, 72, 0, 0) in
  let _i = gse4_put64le(buf, 80, 4194304, 0) in
  let _j = gse4_put64le(buf, 88, 4194304, 0) in
  let _k = gse4_put64le(buf, 96, filesz, 0) in
  let _l = gse4_put64le(buf, 104, filesz, 0) in
  let _m = gse4_put64le(buf, 112, 4096, 0) in
  120 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k + _l + _m) & 0);

/// [gs_multiarch_gse4_emit] gse4 verify elf64 (buf, exp_machine, exp_filesz) -> int [effect: mmap].
effect(mmap) fn gse4_verify_elf64(buf:int, exp_machine:int, exp_filesz:int) -> int =
  (gse4_u8(buf, 0) == 127 && gse4_u8(buf, 1) == 69 &&
   gse4_u8(buf, 2) == 76 && gse4_u8(buf, 3) == 70 &&
   gse4_u8(buf, 4) == 2 && gse4_get16le(buf, 18) == exp_machine &&
   gse4_get32le(buf, 96) == exp_filesz) ? 1 : 0;

/// [gs_multiarch_gse4_emit] gse4 write file (path, buf, n) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn gse4_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  (fd < 0) ? (0 - 1) :
  let wr = sys_write(fd, buf, n) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (wr == n && _fs == 0 && _cl == 0) ? 0 : (0 - 2);

/// [gs_multiarch_gse4_emit] gse4 print ok (out) -> int [effect: mmap, write].
effect(mmap,write) fn gse4_print_ok(out:int) -> int =
  let _0 = gse4_sb(out, 0, 71) in
  let _1 = gse4_sb(out, 1, 83) in
  let _2 = gse4_sb(out, 2, 69) in
  let _3 = gse4_sb(out, 3, 52) in
  let _4 = gse4_sb(out, 4, 95) in
  let _5 = gse4_sb(out, 5, 69) in
  let _6 = gse4_sb(out, 6, 77) in
  let _7 = gse4_sb(out, 7, 73) in
  let _8 = gse4_sb(out, 8, 84) in
  let _9 = gse4_sb(out, 9, 61) in
  let _a = gse4_sb(out, 10, 80) in
  let _b = gse4_sb(out, 11, 65) in
  let _c = gse4_sb(out, 12, 83) in
  let _d = gse4_sb(out, 13, 83) in
  let _e = gse4_sb(out, 14, 10) in
  let wr = sys_write(1, out, 15) in
  (wr == 15) ? 0 : (0 - 1);

/// [gs_multiarch_gse4_emit] gse4 x64 body (b) -> int [effect: mmap].
effect(mmap) fn gse4_x64_body(b:int) -> int =
  let _t0 = gse4_put64le(b, 0, 552371016, 2376903) in
  let _t1 = gse4_put64le(b, 8, 876958535, 69485767) in
  let _t2 = gse4_put64le(b, 16, 1313427460, 136594631) in
  let _t3 = gse4_put64le(b, 24, 844039751, 203703494) in
  let _t4 = gse4_put64le(b, 32, 0 - 1240513479, 1090790468) in
  let _t5 = gse4_put64le(b, 40, 15792257, 1534525440) in
  let _t6 = gse4_put64le(b, 48, 155749701, 234455873) in
  let _t7 = gse4_put64le(b, 56, 1015107959, 1163085604) in
  let _t8 = gse4_put64le(b, 64, 0 - 1202752204, 0 - 2128831035) in
  let _t9 = gse4_put64le(b, 72, 103353, 1351435521) in
  let _t10 = gse4_put64le(b, 80, 1154625797, 259248697) in
  let _t11 = gse4_put64le(b, 88, 481693508, 0 - 667859948) in
  let _t12 = gse4_put64le(b, 96, 0 - 4083953, 1122823106) in
  let _t13 = gse4_put64le(b, 104, 1964246075, 608471340) in
  let _t14 = gse4_put64le(b, 112, 114448, 0 - 1924661248) in
  let _t15 = gse4_put64le(b, 120, 0 - 1173347212, 4) in
  let _t16 = gse4_put64le(b, 128, 440, 822415104) in
  let _t17 = gse4_put64le(b, 136, 0 - 1089213441, 11) in
  let _t18 = gse4_put64le(b, 144, 213847275, 0 - 352321536) in
  let _t19 = gse4_put64le(b, 152, 900869, 1018691584) in
  let _t20 = gse4_put32le(b, 160, 251658240) in
  let _t21 = gse4_sb(b, 164, 5) in
  165;

/// [gs_multiarch_gse4_emit] gse4 build x64 (buf, mode) -> int [effect: mmap].
effect(mmap) fn gse4_build_x64(buf:int, mode:int) -> int =
  let _h = gse4_elf64_hdr(buf, 62, 285) in
  let c = buf + 120 + (_h & 0) in
  let _b = gse4_x64_body(c) in
  let _p = (mode == 1) ? gse4_sb(c + (_b & 0), 16, 250) :
           ((mode == 2) ? gse4_sb(c + (_b & 0), 8, 88) :
           ((mode == 3) ? gse4_sb(c + (_b & 0), 17, 81) : 0)) in
  285 + (_p & 0);

/// [gs_multiarch_gse4_emit] gse4 a64 body (b) -> int [effect: mmap].
effect(mmap) fn gse4_a64_body(b:int) -> int =
  let _t0 = gse4_put64le(b, 0, 0 - 788495361, 1384802537) in
  let _t1 = gse4_put64le(b, 8, 1923516585, 0 - 1191181335) in
  let _t2 = gse4_put64le(b, 16, 1384775817, 1923729705) in
  let _t3 = gse4_put64le(b, 24, 0 - 1191180311, 1384171753) in
  let _t4 = gse4_put64le(b, 32, 1923500521, 0 - 1191179287) in
  let _t5 = gse4_put64le(b, 40, 1384122153, 956314601) in
  let _t6 = gse4_put64le(b, 48, 960500712, 1896071455) in
  let _t7 = gse4_put64le(b, 56, 1409287208, 285222153) in
  let _t8 = gse4_put64le(b, 64, 1895839039, 1409287112) in
  let _t9 = gse4_put64le(b, 72, 0 - 1186987031, 1384802538) in
  let _t10 = gse4_put64le(b, 80, 1923516586, 1795817791) in
  let _t11 = gse4_put64le(b, 88, 1409287009, 1385412774) in
  let _t12 = gse4_put64le(b, 96, 1924146054, 1384133223) in
  let _t13 = gse4_put64le(b, 104, 1923096583, 285218058) in
  let _t14 = gse4_put64le(b, 112, 1384120331, 1795817855) in
  let _t15 = gse4_put64le(b, 120, 1409286338, 946564073) in
  let _t16 = gse4_put64le(b, 128, 1242104006, 453475526) in
  let _t17 = gse4_put64le(b, 136, 285214059, 402653178) in
  let _t18 = gse4_put64le(b, 144, 0 - 1200985111, 1795752159) in
  let _t19 = gse4_put64le(b, 152, 1409286561, 0 - 1191177242) in
  let _t20 = gse4_put64le(b, 160, 0 - 763363296, 0 - 1862253599) in
  let _t21 = gse4_put64le(b, 168, 0 - 763363198, 0 - 763361272) in
  let _t22 = gse4_put64le(b, 176, 0 - 738197503, 0 - 763363328) in
  let _t23 = gse4_put64le(b, 184, 335544326, 0 - 763362976) in
  let _t24 = gse4_put64le(b, 192, 335544324, 0 - 763362944) in
  let _t25 = gse4_put64le(b, 200, 335544322, 0 - 763362912) in
  let _t26 = gse4_put64le(b, 208, 0 - 763360312, 0 - 738197503) in
  216;

/// [gs_multiarch_gse4_emit] gse4 build a64 (buf, mode) -> int [effect: mmap].
effect(mmap) fn gse4_build_a64(buf:int, mode:int) -> int =
  let _h = gse4_elf64_hdr(buf, 183, 336) in
  let c = buf + 120 + (_h & 0) in
  let _b = gse4_a64_body(c) in
  let _p = (mode == 1) ? (gse4_sb(c + (_b & 0), 16, 73) + gse4_sb(c, 17, 31)) :
           ((mode == 2) ? (gse4_sb(c + (_b & 0), 4, 9) + gse4_sb(c, 5, 107)) :
           ((mode == 3) ? gse4_sb(c + (_b & 0), 17, 32) : 0)) in
  336 + (_p & 0);

/// [gs_multiarch_gse4_emit] gse4 build w32 (b) -> int [effect: mmap].
effect(mmap) fn gse4_build_w32(b:int) -> int =
  let _t0 = gse4_put64le(b, 0, 1836278016, 1) in
  let _t1 = gse4_put64le(b, 8, 1610747393, 25132802) in
  let _t2 = gse4_put64le(b, 16, 2130927743, 2130804607) in
  let _t3 = gse4_put64le(b, 24, 131843, 16975105) in
  let _t4 = gse4_put64le(b, 32, 621216000, 1701643779) in
  let _t5 = gse4_put64le(b, 40, 2037542765, 1728708610) in
  let _t6 = gse4_put64le(b, 48, 1597269363, 829845094) in
  let _t7 = gse4_put64le(b, 56, 184549473, 879063911) in
  let _t8 = gse4_put64le(b, 64, 1919252063, 7956073) in
  let _t9 = gse4_put64le(b, 72, 29559297, 33635074) in
  let _t10 = gse4_put64le(b, 80, 0 - 1144700545, 561547506) in
  let _t11 = gse4_put64le(b, 88, 553664771, 54526466) in
  let _t12 = gse4_put64le(b, 96, 537010240, 17649409) in
  let _t13 = gse4_put64le(b, 104, 2097952, 761922080) in
  let _t14 = gse4_put64le(b, 112, 1098055680, 142640019) in
  let _t15 = gse4_put64le(b, 120, 537076076, 1778467074) in
  let _t16 = gse4_put64le(b, 128, 786977, 52431627) in
  let _t17 = gse4_put64le(b, 136, 16876555, 2129667) in
  let _t18 = gse4_put64le(b, 144, 71827521, 252395840) in
  let _t19 = gse4_put64le(b, 152, 1090592779, 1074022409) in
  let _t20 = gse4_put64le(b, 160, 185535297, 18874912) in
  let _t21 = gse4_put64le(b, 168, 1094714440, 537595659) in
  let _t22 = gse4_put64le(b, 176, 67120384, 52429601) in
  let _t23 = gse4_put64le(b, 184, 1258418241, 188825604) in
  let _t24 = gse4_put64le(b, 192, 52431631, 543820097) in
  let _t25 = gse4_put64le(b, 200, 1074023169, 185535297) in
  let _t26 = gse4_put64le(b, 208, 36175904, 0 - 1496891136) in
  let _t27 = gse4_put64le(b, 216, 1191420565, 205602820) in
  let _t28 = gse4_put64le(b, 224, 2099983, 88146720) in
  let _t29 = gse4_put64le(b, 232, 553652330, 536879108) in
  let _t30 = gse4_put64le(b, 240, 1778729219, 10346) in
  let _t31 = gse4_put64le(b, 248, 69207329, 71763232) in
  let _t32 = gse4_put64le(b, 256, 252526912, 536879115) in
  let _t33 = gse4_put32le(b, 264, 268449284) in
  let _t34 = gse4_sb(b, 268, 65) in
  let _t35 = gse4_sb(b, 269, 0) in
  let _t36 = gse4_sb(b, 270, 11) in
  271;

/// [gs_multiarch_gse4_emit] gse4 path (p, kind, mode) -> int [effect: mmap].
effect(mmap) fn gse4_path(p:int, kind:int, mode:int) -> int =
  let _0 = gse4_sb(p, 0, 47) in let _1 = gse4_sb(p, 1, 116) in let _2 = gse4_sb(p, 2, 109) in let _3 = gse4_sb(p, 3, 112) in
  let _4 = gse4_sb(p, 4, 47) in let _5 = gse4_sb(p, 5, 103) in let _6 = gse4_sb(p, 6, 115) in let _7 = gse4_sb(p, 7, 95) in
  let _8 = gse4_sb(p, 8, 101) in let _9 = gse4_sb(p, 9, 109) in let _10 = gse4_sb(p, 10, 105) in let _11 = gse4_sb(p, 11, 116) in
  let _12 = gse4_sb(p, 12, 95) in let _13 = gse4_sb(p, 13, 103) in let _14 = gse4_sb(p, 14, 115) in let _15 = gse4_sb(p, 15, 101) in
  let _16 = gse4_sb(p, 16, 52) in let _17 = gse4_sb(p, 17, 95) in
  let _d = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17) & 0 in
  (kind == 2) ? (
    let _a = gse4_sb(p + _d, 18, 119) in let _b = gse4_sb(p, 19, 51) in let _c = gse4_sb(p, 20, 50) in
    let _e = gse4_sb(p, 21, 46) in let _f = gse4_sb(p, 22, 119) in let _g = gse4_sb(p, 23, 97) in
    let _h = gse4_sb(p, 24, 115) in let _i = gse4_sb(p, 25, 109) in let _z = gse4_sb(p, 26, 0) in
    p + ((_a+_b+_c+_e+_f+_g+_h+_i+_z) & 0)
  ) : (
    let _a = gse4_sb(p + _d, 18, (kind == 0) ? 120 : 97) in
    let _b = gse4_sb(p, 19, 54) in let _c = gse4_sb(p, 20, 52) in let _e = gse4_sb(p, 21, 95) in
    let _f = gse4_sb(p, 22, 109) in let _g = gse4_sb(p, 23, 48 + mode) in
    let _h = gse4_sb(p, 24, 46) in let _i = gse4_sb(p, 25, 101) in let _j = gse4_sb(p, 26, 108) in
    let _k = gse4_sb(p, 27, 102) in let _z = gse4_sb(p, 28, 0) in
    p + ((_a+_b+_c+_e+_f+_g+_h+_i+_j+_k+_z) & 0)
  );


/// [gs_multiarch_gse4_emit] main (argc) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? sys_exit(10) :
  let gx0 = mem + 0 in
  let gx1 = mem + 512 in
  let gx2 = mem + 1024 in
  let gx3 = mem + 1536 in
  let ga0 = mem + 2048 in
  let ga1 = mem + 2560 in
  let ga2 = mem + 3072 in
  let ga3 = mem + 3584 in
  let gw0 = mem + 4096 in
  let lgx0 = gse4_build_x64(gx0, 0) in
  let lgx1 = gse4_build_x64(gx1, 1) in
  let lgx2 = gse4_build_x64(gx2, 2) in
  let lgx3 = gse4_build_x64(gx3, 3) in
  let lga0 = gse4_build_a64(ga0, 0) in
  let lga1 = gse4_build_a64(ga1, 1) in
  let lga2 = gse4_build_a64(ga2, 2) in
  let lga3 = gse4_build_a64(ga3, 3) in
  let lgw0 = gse4_build_w32(gw0) in
  (lgx0 != 285 || lgx1 != 285 || lgx2 != 285 || lgx3 != 285 ||
   gse4_verify_elf64(gx0 + (lgw0 & 0), 62, 285) != 1 || gse4_verify_elf64(gx3, 62, 285) != 1) ? sys_exit(62) :
  (lga0 != 336 || lga1 != 336 || lga2 != 336 || lga3 != 336 ||
   gse4_verify_elf64(ga0, 183, 336) != 1 || gse4_verify_elf64(ga3, 183, 336) != 1) ? sys_exit(63) :
  (lgw0 != 271 || gse4_u8(gw0, 0) != 0 || gse4_u8(gw0, 1) != 97 ||
   gse4_u8(gw0, 2) != 115 || gse4_u8(gw0, 3) != 109 || gse4_get32le(gw0, 4) != 1) ? sys_exit(64) :
  let _wgx0 = gse4_write_file(gse4_path(mem + 8192, 0, 0), gx0, lgx0) in
  let _wgx1 = gse4_write_file(gse4_path(mem + 8320, 0, 1), gx1, lgx1) in
  let _wgx2 = gse4_write_file(gse4_path(mem + 8448, 0, 2), gx2, lgx2) in
  let _wgx3 = gse4_write_file(gse4_path(mem + 8576, 0, 3), gx3, lgx3) in
  let _wga0 = gse4_write_file(gse4_path(mem + 8704, 1, 0), ga0, lga0) in
  let _wga1 = gse4_write_file(gse4_path(mem + 8832, 1, 1), ga1, lga1) in
  let _wga2 = gse4_write_file(gse4_path(mem + 8960, 1, 2), ga2, lga2) in
  let _wga3 = gse4_write_file(gse4_path(mem + 9088, 1, 3), ga3, lga3) in
  let _wgw0 = gse4_write_file(gse4_path(mem + 9216, 2, 0), gw0, lgw0) in
  ((_wgx0 | _wgx1 | _wgx2 | _wgx3 | _wga0 | _wga1 | _wga2 | _wga3 | _wgw0) != 0) ? sys_exit(65) :
  (gse4_print_ok(mem + 12288) == 0) ? 0 : sys_exit(66);
