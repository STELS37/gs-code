import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_gse4_chain_emit.gs — Pure-GS zero-libc multi-frame GSE4 chained stream emitter.
// Verifies 4-frame chained GSE4 stream (56 B, seq=0..3, prev_tag FNV-1a-32 chaining -> 0xbc5b226d / LE 6d225bbc).
// Emits x86_64 ELF64 (472 B), aarch64 ELF64 (540 B), and wasm32-mvp (303 B):
//   /tmp/gs_chain_x64_m{0..5}.elf, /tmp/gs_chain_a64_m{0..5}.elf, /tmp/gs_chain_w32.wasm
// Modes: 0=valid (rc=0, 6d225bbc), 1=bad seq (rc=21), 2=replay (rc=22),
//        3=truncated (rc=23), 4=tampered payload/checksum (rc=24), 5=bad magic (rc=25).


effect(mmap)

effect(mmap)

effect(mmap)

effect(mmap)

/// [gs_multiarch_gse4_chain_emit] gc gse4 get32le (b, o) -> int [effect: mmap].
effect(mmap) fn gc_gse4_get32le(b:int, o:int) -> int =
  gc_get16le(b, o) | (gc_get16le(b, o + 2) << 16);

/// [gs_multiarch_gse4_chain_emit] gc zero s (acc, i, b) -> int [effect: mmap].
effect(mmap) fn gc_zero_s(acc:int, i:int, b:int) -> int =
  acc + (gc_sb(b, i, 0) & 0);

/// [gs_multiarch_gse4_chain_emit] gc zero (b, n) -> int [effect: mmap].
effect(mmap) fn gc_zero(b:int, n:int) -> int =
  iterate(gc_zero_s, n, 0, b) & 0;

/// [gs_multiarch_gse4_chain_emit] gc elf64 hdr (buf, e_machine, filesz) -> int [effect: mmap].
effect(mmap) fn gc_elf64_hdr(buf:int, e_machine:int, filesz:int) -> int =
  let _z = gc_zero(buf, 120) in
  let _0 = gc_sb(buf + (_z & 0), 0, 127) in
  let _1 = gc_sb(buf, 1, 69) in
  let _2 = gc_sb(buf, 2, 76) in
  let _3 = gc_sb(buf, 3, 70) in
  let _4 = gc_sb(buf, 4, 2) in
  let _5 = gc_sb(buf, 5, 1) in
  let _6 = gc_sb(buf, 6, 1) in
  let _7 = gc_put16le(buf, 16, 2) in
  let _8 = gc_put16le(buf, 18, e_machine) in
  let _9 = gc_put32le(buf, 20, 1) in
  let _a = gc_put64le(buf, 24, 4194424, 0) in
  let _b = gc_put64le(buf, 32, 64, 0) in
  let _c = gc_put16le(buf, 52, 64) in
  let _d = gc_put16le(buf, 54, 56) in
  let _e = gc_put16le(buf, 56, 1) in
  let _f = gc_put32le(buf, 64, 1) in
  let _g = gc_put32le(buf, 68, 5) in
  let _h = gc_put64le(buf, 72, 0, 0) in
  let _i = gc_put64le(buf, 80, 4194304, 0) in
  let _j = gc_put64le(buf, 88, 4194304, 0) in
  let _k = gc_put64le(buf, 96, filesz, 0) in
  let _l = gc_put64le(buf, 104, filesz, 0) in
  let _m = gc_put64le(buf, 112, 4096, 0) in
  120 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k + _l + _m) & 0);

/// [gs_multiarch_gse4_chain_emit] gc gse4 verify elf64 (buf, exp_machine, exp_filesz) -> int [effect: mmap].
effect(mmap) fn gc_gse4_verify_elf64(buf:int, exp_machine:int, exp_filesz:int) -> int =
  (gc_u8(buf, 0) == 127 && gc_u8(buf, 1) == 69 &&
   gc_u8(buf, 2) == 76 && gc_u8(buf, 3) == 70 &&
   gc_u8(buf, 4) == 2 && gc_get16le(buf, 18) == exp_machine &&
   gc_gse4_get32le(buf, 96) == exp_filesz) ? 1 : 0;

/// [gs_multiarch_gse4_chain_emit] gc gse4 write file (path, buf, n) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn gc_gse4_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  (fd < 0) ? (0 - 1) :
  let wr = sys_write(fd, buf, n) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (wr == n && _fs == 0 && _cl == 0) ? 0 : (0 - 2);

/// [gs_multiarch_gse4_chain_emit] gc gse4 print ok (out) -> int [effect: mmap, write].
effect(mmap,write) fn gc_gse4_print_ok(out:int) -> int =
  let _0 = gc_sb(out, 0, 71) in let _1 = gc_sb(out, 1, 83) in let _2 = gc_sb(out, 2, 69) in
  let _3 = gc_sb(out, 3, 52) in let _4 = gc_sb(out, 4, 95) in let _5 = gc_sb(out, 5, 67) in
  let _6 = gc_sb(out, 6, 72) in let _7 = gc_sb(out, 7, 65) in let _8 = gc_sb(out, 8, 73) in
  let _9 = gc_sb(out, 9, 78) in let _a = gc_sb(out, 10, 61) in let _b = gc_sb(out, 11, 80) in
  let _c = gc_sb(out, 12, 65) in let _d = gc_sb(out, 13, 83) in let _e = gc_sb(out, 14, 83) in
  let _f = gc_sb(out, 15, 10) in
  let wr = sys_write(1, out, 16) in
  (wr == 16) ? 0 : (0 - 1);

/// [gs_multiarch_gse4_chain_emit] gc x64 c0 (b) -> int [effect: mmap].
effect(mmap) fn gc_x64_c0(b:int) -> int =
  let _t0 = gc_put64le(b, 0, 1357677384, 2376903) in
  let _t1 = gc_put64le(b, 8, 876958535, 69485767) in
  let _t2 = gc_put64le(b, 16, 1263535104, 136594631) in
  let _t3 = gc_put64le(b, 24, 0 - 960286636, 203703495) in
  let _t4 = gc_put64le(b, 32, 1397169343, 270812359) in
  let _t5 = gc_put64le(b, 40, 67187781, 337921223) in
  let _t6 = gc_put64le(b, 48, 827607888, 405030087) in
  let _t7 = gc_put64le(b, 56, 1697930319, 472138951) in
  let _t8 = gc_put64le(b, 64, 876958535, 539247815) in
  let _t9 = gc_put64le(b, 72, 1263535106, 606356679) in
  let _t10 = gc_put64le(b, 80, 999633492, 673465543) in
  let _t11 = gc_put64le(b, 88, 1397226302, 740574407) in
  let _t12 = gc_put64le(b, 96, 67318853, 807683271) in
  let _t13 = gc_put64le(b, 104, 861162320, 874792135) in
  let _t14 = gc_put64le(b, 112, 0 - 1134878099, 3718209) in
  let _t15 = gc_put64le(b, 120, 0 - 2092892160, 0 - 2112931588) in
  128;
/// [gs_multiarch_gse4_chain_emit] gc x64 c1 (b) -> int [effect: mmap].
effect(mmap) fn gc_x64_c1(b:int) -> int =
  let _t0 = gc_put64le(b, 128, 183, 0 - 1647985343) in
  let _t1 = gc_put64le(b, 136, 0 - 1103003364, 0 - 1) in
  let _t2 = gc_put64le(b, 144, 1241461061, 0 - 2092834679) in
  let _t3 = gc_put64le(b, 152, 0 - 1928395521, 104) in
  let _t4 = gc_put64le(b, 160, 248474437, 135564623) in
  let _t5 = gc_put64le(b, 168, 1195016513, 255083859) in
  let _t6 = gc_put64le(b, 176, 39557, 0 - 1240514304) in
  let _t7 = gc_put64le(b, 184, 960758850, 1854803952) in
  let _t8 = gc_put64le(b, 192, 1140850688, 0 - 2062550983) in
  let _t9 = gc_put64le(b, 200, 91, 1103530305) in
  let _t10 = gc_put64le(b, 208, 67467904, 6391055) in
  let _t11 = gc_put64le(b, 216, 0 - 919535616, 103355) in
  let _t12 = gc_put64le(b, 224, 184124161, 255922291) in
  let _t13 = gc_put64le(b, 232, 1091175606, 256165169) in
  let _t14 = gc_put64le(b, 240, 0 - 1040192593, 960883691) in
  let _t15 = gc_put64le(b, 248, 0 - 2062611862, 69) in
  128;
/// [gs_multiarch_gse4_chain_emit] gc x64 c2 (b) -> int [effect: mmap].
effect(mmap) fn gc_x64_c2(b:int) -> int =
  let _t0 = gc_put64le(b, 256, 0 - 372768959, 0 - 114) in
  let _t1 = gc_put64le(b, 264, 611092804, 114496) in
  let _t2 = gc_put64le(b, 272, 0 - 1924661248, 0 - 1170201484) in
  let _t3 = gc_put64le(b, 280, 4, 440) in
  let _t4 = gc_put64le(b, 288, 822415104, 0 - 1087181825) in
  let _t5 = gc_put64le(b, 296, 21, 10473) in
  let _t6 = gc_put64le(b, 304, 1490688, 518586368) in
  let _t7 = gc_put64le(b, 312, 0 - 1090519040, 23) in
  let _t8 = gc_put64le(b, 320, 5353, 1621760) in
  let _t9 = gc_put64le(b, 328, 183042048, 0 - 1090519040) in
  let _t10 = gc_put64le(b, 336, 25, 233) in
  let _t11 = gc_put64le(b, 344, 3979264, 84869120) in
  96;
/// [gs_multiarch_gse4_chain_emit] gc x64 body (b) -> int [effect: mmap].
effect(mmap) fn gc_x64_body(b:int) -> int =
  let _k0 = gc_x64_c0(b) in
  let _k1 = gc_x64_c1(b) in
  let _k2 = gc_x64_c2(b) in
  352;
/// [gs_multiarch_gse4_chain_emit] mg4c gc x64 patch (c, mode) -> int [effect: mmap].
effect(mmap) fn mg4c_gc_x64_patch(c:int, mode:int) -> int =
  (mode == 1) ? (gc_sb(c, 72, 3)) : ((mode == 2) ? (gc_sb(c, 72, 1)) : ((mode == 3) ? (gc_sb(c, 118, 50)) : ((mode == 4) ? (gc_sb(c, 48, 81)) : ((mode == 5) ? (gc_sb(c, 64, 88)) : (0)))));
/// [gs_multiarch_gse4_chain_emit] gc build x64 (buf, mode) -> int [effect: mmap].
effect(mmap) fn gc_build_x64(buf:int, mode:int) -> int =
  let _h = gc_elf64_hdr(buf, 62, 472) in
  let c = buf + 120 + (_h & 0) in
  let _b = gc_x64_body(c) in
  let _p = mg4c_gc_x64_patch(c + (_b & 0), mode) in
  472 + (_p & 0);

/// [gs_multiarch_gse4_chain_emit] gc a64 c0 (b) -> int [effect: mmap].
effect(mmap) fn gc_a64_c0(b:int) -> int =
  let _t0 = gc_put64le(b, 0, 0 - 788446209, 1384802537) in
  let _t1 = gc_put64le(b, 8, 1923516585, 0 - 1191181335) in
  let _t2 = gc_put64le(b, 16, 1384153097, 1923705353) in
  let _t3 = gc_put64le(b, 24, 0 - 1191180311, 1384516233) in
  let _t4 = gc_put64le(b, 32, 1924716649, 0 - 1191179287) in
  let _t5 = gc_put64le(b, 40, 1384355817, 1923770601) in
  let _t6 = gc_put64le(b, 48, 0 - 1191178263, 1384548521) in
  let _t7 = gc_put64le(b, 56, 1923121193, 0 - 1191177239) in
  let _t8 = gc_put64le(b, 64, 1384737289, 1923492489) in
  let _t9 = gc_put64le(b, 72, 0 - 1191176215, 1384876521) in
  let _t10 = gc_put64le(b, 80, 1923917449, 0 - 1191175191) in
  let _t11 = gc_put64le(b, 88, 1384802537, 1923516585) in
  let _t12 = gc_put64le(b, 96, 0 - 1191174167, 1384153161) in
  let _t13 = gc_put64le(b, 104, 1923705353, 0 - 1191173143) in
  let _t14 = gc_put64le(b, 112, 1384532617, 1923576489) in
  let _t15 = gc_put64le(b, 120, 0 - 1191172119, 1386178505) in
  let _t16 = gc_put64le(b, 128, 1923770601, 0 - 1191171095) in
  let _t17 = gc_put64le(b, 136, 1384548521, 1923121257) in
  144;
/// [gs_multiarch_gse4_chain_emit] gc a64 c1 (b) -> int [effect: mmap].
effect(mmap) fn gc_a64_c1(b:int) -> int =
  let _t0 = gc_put64le(b, 144, 0 - 1191170071, 1384737289) in
  let _t1 = gc_put64le(b, 152, 1923508873, 0 - 1191169047) in
  let _t2 = gc_put64le(b, 160, 1384402345, 1924631401) in
  let _t3 = gc_put64le(b, 168, 0 - 1191168023, 1384122124) in
  let _t4 = gc_put64le(b, 176, 1895883167, 1409287811) in
  let _t5 = gc_put64le(b, 184, 1385412781, 1924146061) in
  let _t6 = gc_put64le(b, 192, 310378510, 1384120335) in
  let _t7 = gc_put64le(b, 200, 1384133232, 1923096592) in
  let _t8 = gc_put64le(b, 208, 1384120785, 1384802546) in
  let _t9 = gc_put64le(b, 216, 1923516594, 1895830015) in
  let _t10 = gc_put64le(b, 224, 1409287082, 454131177) in
  let _t11 = gc_put64le(b, 232, 0 - 1862269974, 0 - 1960230582) in
  let _t12 = gc_put64le(b, 240, 0 - 1186987701, 1796342143) in
  let _t13 = gc_put64le(b, 248, 1409287393, 960500043) in
  let _t14 = gc_put64le(b, 256, 1796079999, 1409287117) in
  let _t15 = gc_put64le(b, 264, 1796145535, 1409286977) in
  let _t16 = gc_put64le(b, 272, 705364974, 960501067) in
  let _t17 = gc_put64le(b, 280, 1895829887, 1409286977) in
  144;
/// [gs_multiarch_gse4_chain_emit] gc a64 c2 (b) -> int [effect: mmap].
effect(mmap) fn gc_a64_c2(b:int) -> int =
  let _t0 = gc_put64le(b, 288, 1384120323, 1895835775) in
  let _t1 = gc_put64le(b, 296, 1409286338, 946030916) in
  let _t2 = gc_put64le(b, 304, 1241776557, 454065581) in
  let _t3 = gc_put64le(b, 312, 285213795, 402653178) in
  let _t4 = gc_put64le(b, 320, 0 - 1203723957, 1796014463) in
  let _t5 = gc_put64le(b, 328, 1409286689, 285214191) in
  let _t6 = gc_put64le(b, 336, 402653155, 0 - 1191164947) in
  let _t7 = gc_put64le(b, 344, 0 - 763363296, 0 - 1862204447) in
  let _t8 = gc_put64le(b, 352, 0 - 763363198, 0 - 763361272) in
  let _t9 = gc_put64le(b, 360, 0 - 738197503, 0 - 763363328) in
  let _t10 = gc_put64le(b, 368, 335544331, 0 - 763362656) in
  let _t11 = gc_put64le(b, 376, 335544329, 0 - 763362624) in
  let _t12 = gc_put64le(b, 384, 335544327, 0 - 763362592) in
  let _t13 = gc_put64le(b, 392, 335544325, 0 - 763362560) in
  let _t14 = gc_put64le(b, 400, 335544323, 0 - 763362528) in
  let _t15 = gc_put64le(b, 408, 335544321, 0 - 763360344) in
  let _t16 = gc_put32le(b, 416, 0 - 738197503) in
  132;
/// [gs_multiarch_gse4_chain_emit] gc a64 body (b) -> int [effect: mmap].
effect(mmap) fn gc_a64_body(b:int) -> int =
  let _k0 = gc_a64_c0(b) in
  let _k1 = gc_a64_c1(b) in
  let _k2 = gc_a64_c2(b) in
  420;
/// [gs_multiarch_gse4_chain_emit] mg4c gc a64 patch (c, mode) -> int [effect: mmap].
effect(mmap) fn mg4c_gc_a64_patch(c:int, mode:int) -> int =
  (mode == 1) ? (gc_sb(c, 100, 105)) : ((mode == 2) ? (gc_sb(c, 100, 41)) : ((mode == 3) ? (gc_sb(c, 172, 76) + gc_sb(c, 173, 6)) : ((mode == 4) ? (gc_sb(c, 64, 41)) : ((mode == 5) ? (gc_sb(c, 88, 9) + gc_sb(c, 89, 107)) : (0)))));
/// [gs_multiarch_gse4_chain_emit] gc build a64 (buf, mode) -> int [effect: mmap].
effect(mmap) fn gc_build_a64(buf:int, mode:int) -> int =
  let _h = gc_elf64_hdr(buf, 183, 540) in
  let c = buf + 120 + (_h & 0) in
  let _b = gc_a64_body(c) in
  let _p = mg4c_gc_a64_patch(c + (_b & 0), mode) in
  540 + (_p & 0);

/// [gs_multiarch_gse4_chain_emit] gc w32 c0 (b) -> int [effect: mmap].
effect(mmap) fn gc_w32_c0(b:int) -> int =
  let _t0 = gc_put64le(b, 0, 1836278016, 1) in
  let _t1 = gc_put64le(b, 8, 1610747905, 2139062019) in
  let _t2 = gc_put64le(b, 16, 73432833, 2139062143) in
  let _t3 = gc_put64le(b, 24, 50560769, 83951618) in
  let _t4 = gc_put64le(b, 32, 16777475, 100871943) in
  let _t5 = gc_put64le(b, 40, 1869440365, 162162) in
  let _t6 = gc_put64le(b, 48, 1702061838, 1852202804) in
  let _t7 = gc_put64le(b, 56, 1600205174, 6582389) in
  let _t8 = gc_put64le(b, 64, 1936134400, 1667183717) in
  let _t9 = gc_put64le(b, 72, 1852399976, 1919252063) in
  let _t10 = gc_put64le(b, 80, 7956073, 30870017) in
  let _t11 = gc_put64le(b, 88, 16854786, 54526591) in
  let _t12 = gc_put64le(b, 96, 537075776, 17649410) in
  let _t13 = gc_put64le(b, 104, 18874400, 761922336) in
  let _t14 = gc_put64le(b, 112, 1098055680, 142640019) in
  let _t15 = gc_put64le(b, 120, 536879468, 1778467075) in
  let _t16 = gc_put64le(b, 128, 787233, 2099979) in
  let _t17 = gc_put64le(b, 136, 16884747, 18906885) in
  let _t18 = gc_put64le(b, 144, 239141408, 1074022508) in
  let _t19 = gc_put64le(b, 152, 185538369, 0 - 222575295) in
  160;
/// [gs_multiarch_gse4_chain_emit] gc w32 c1 (b) -> int [effect: mmap].
effect(mmap) fn gc_w32_c1(b:int) -> int =
  let _t0 = gc_put64le(b, 160, 69302408, 86081345) in
  let _t1 = gc_put64le(b, 168, 102826049, 1073954818) in
  let _t2 = gc_put64le(b, 176, 35653152, 536939854) in
  let _t3 = gc_put64le(b, 184, 1090920448, 560622606) in
  let _t4 = gc_put64le(b, 192, 671555591, 0 - 952041472) in
  let _t5 = gc_put64le(b, 200, 60986790, 1094714439) in
  let _t6 = gc_put64le(b, 208, 537595673, 67120391) in
  let _t7 = gc_put64le(b, 216, 136316961, 72090912) in
  let _t8 = gc_put64le(b, 224, 253116736, 537403403) in
  let _t9 = gc_put64le(b, 232, 1074022150, 185537857) in
  let _t10 = gc_put64le(b, 240, 86050848, 2950944) in
  let _t11 = gc_put64le(b, 248, 1191461125, 390152196) in
  let _t12 = gc_put64le(b, 256, 69208847, 172033824) in
  let _t13 = gc_put64le(b, 264, 69271568, 2623264) in
  let _t14 = gc_put64le(b, 272, 1191452682, 406929412) in
  let _t15 = gc_put64le(b, 280, 102763279, 560595265) in
  let _t16 = gc_put64le(b, 288, 184552454, 537075723) in
  let _t17 = gc_put32le(b, 296, 13828) in
  let _t18 = gc_sb(b, 300, 65) in
  let _t19 = gc_sb(b, 301, 0) in
  let _t20 = gc_sb(b, 302, 11) in
  143;
/// [gs_multiarch_gse4_chain_emit] gc w32 body (b) -> int [effect: mmap].
effect(mmap) fn gc_w32_body(b:int) -> int =
  let _k0 = gc_w32_c0(b) in
  let _k1 = gc_w32_c1(b) in
  303;
/// [gs_multiarch_gse4_chain_emit] gc build w32 (buf) -> int [effect: mmap].
effect(mmap) fn gc_build_w32(buf:int) -> int = gc_w32_body(buf);

/// [gs_multiarch_gse4_chain_emit] gc path (p, arch, mode) -> int [effect: mmap].
effect(mmap) fn gc_path(p:int, arch:int, mode:int) -> int =
  let _0 = gc_sb(p, 0, 47) in let _1 = gc_sb(p, 1, 116) in let _2 = gc_sb(p, 2, 109) in let _3 = gc_sb(p, 3, 112) in
  let _4 = gc_sb(p, 4, 47) in let _5 = gc_sb(p, 5, 103) in let _6 = gc_sb(p, 6, 115) in let _7 = gc_sb(p, 7, 95) in
  let _8 = gc_sb(p, 8, 99) in let _9 = gc_sb(p, 9, 104) in let _a = gc_sb(p, 10, 97) in let _b = gc_sb(p, 11, 105) in
  let _c = gc_sb(p, 12, 110) in let _d = gc_sb(p, 13, 95) in
  let _t = (arch == 2) ?
    (gc_sb(p, 14, 119) + gc_sb(p, 15, 51) + gc_sb(p, 16, 50) + gc_sb(p, 17, 46) +
     gc_sb(p, 18, 119) + gc_sb(p, 19, 97) + gc_sb(p, 20, 115) + gc_sb(p, 21, 109) + gc_sb(p, 22, 0)) :
    (((arch == 0) ? (gc_sb(p, 14, 120) + gc_sb(p, 15, 54) + gc_sb(p, 16, 52)) :
                    (gc_sb(p, 14, 97) + gc_sb(p, 15, 54) + gc_sb(p, 16, 52))) +
     gc_sb(p, 17, 95) + gc_sb(p, 18, 109) + gc_sb(p, 19, 48 + mode) +
     gc_sb(p, 20, 46) + gc_sb(p, 21, 101) + gc_sb(p, 22, 108) + gc_sb(p, 23, 102) + gc_sb(p, 24, 0)) in
  p + (_t & 0);

/// [gs_multiarch_gse4_chain_emit] gc emit arch modes (buf, pbuf, arch, m) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? gc_build_x64(buf, m) : gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 472 : 540 in
  (len != exp_sz || gc_gse4_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_gse4_write_file(gc_path(pbuf, arch, m), buf, len);

/// [gs_multiarch_gse4_chain_emit] main (argc) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = gc_emit_arch_modes(mem, mem + 8192, 0, 0) in
  let _x1 = gc_emit_arch_modes(mem, mem + 8192, 0, 1) in
  let _x2 = gc_emit_arch_modes(mem, mem + 8192, 0, 2) in
  let _x3 = gc_emit_arch_modes(mem, mem + 8192, 0, 3) in
  let _x4 = gc_emit_arch_modes(mem, mem + 8192, 0, 4) in
  let _x5 = gc_emit_arch_modes(mem, mem + 8192, 0, 5) in
  let _a0 = gc_emit_arch_modes(mem, mem + 8192, 1, 0) in
  let _a1 = gc_emit_arch_modes(mem, mem + 8192, 1, 1) in
  let _a2 = gc_emit_arch_modes(mem, mem + 8192, 1, 2) in
  let _a3 = gc_emit_arch_modes(mem, mem + 8192, 1, 3) in
  let _a4 = gc_emit_arch_modes(mem, mem + 8192, 1, 4) in
  let _a5 = gc_emit_arch_modes(mem, mem + 8192, 1, 5) in
  let lw = gc_build_w32(mem + 4096) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 303 || gc_u8(mem + 4096, 0) != 0 || gc_u8(mem + 4096, 1) != 97 ||
   gc_u8(mem + 4096, 2) != 115 || gc_u8(mem + 4096, 3) != 109 || gc_gse4_get32le(mem + 4096, 4) != 1) ? sys_exit(64) :
  let _ww = gc_gse4_write_file(gc_path(mem + 8192, 2, 0), mem + 4096, lw) in
  (_ww != 0) ? sys_exit(65) :
  (gc_gse4_print_ok(mem + 12288) == 0) ? 0 : sys_exit(66);
