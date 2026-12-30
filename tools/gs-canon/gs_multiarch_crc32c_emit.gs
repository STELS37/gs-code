import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_crc32c_emit.gs — Pure-GS zero-libc 3-way CRC32C (Castagnoli) stream emitter.
// Polynomial 0x82f63b78 (RFC 3720 / iSCSI vector "123456789" == 0xe3069283).
// Verifies 4-frame chained GSE4 stream (56 B, seq=0..3 -> final tag 0x0ab0f5f4 / LE 0ab0f5f4).
// Emits x86_64 ELF64 (396 B, m=0..5), aarch64 ELF64 (512 B, m=0..5), and wasm32-mvp (353 B):
//   <tmp>/gs_crc_x64_m{0..5}.elf, <tmp>/gs_crc_a64_m{0..5}.elf, <tmp>/gs_crc_w32.wasm
// Modes: 0=valid (rc=0, 0ab0f5f4), 1=1-bit flip (rc=31), 2=truncated (rc=32),
//        3=len overflow (rc=33), 4=bad magic (rc=34), 5=bad seq/replay (rc=35).








/// [gs_multiarch_crc32c_emit] mcrc gc x64 c0 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_x64_c0(b:int) -> int =
  let _v0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _v1 = gc_put64le(b, 8, 0, 0) in
  let _v2 = gc_put64le(b, 16, 4063234, 1) in
  let _v3 = gc_put64le(b, 24, 4194424, 0) in
  let _v4 = gc_put64le(b, 32, 64, 0) in
  let _v5 = gc_put64le(b, 40, 0, 0) in
  let _v6 = gc_put64le(b, 48, 0, 3670080) in
  let _v7 = gc_put64le(b, 56, 1, 0) in
  let _v8 = gc_put64le(b, 64, 1, 5) in
  let _v9 = gc_put64le(b, 72, 0, 0) in
  let _v10 = gc_put64le(b, 80, 4194304, 0) in
  let _v11 = gc_put64le(b, 88, 4194304, 0) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc x64 c1 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_x64_c1(b:int) -> int =
  let _v0 = gc_put64le(b, 96, 396, 0) in
  let _v1 = gc_put64le(b, 104, 396, 0) in
  let _v2 = gc_put64le(b, 112, 4096, 0) in
  let _v3 = gc_put64le(b, 120, 3573910860, 1090519040) in
  let _v4 = gc_put64le(b, 128, 14524, 79511808) in
  let _v5 = gc_put64le(b, 136, 1090519040, 255392899) in
  let _v6 = gc_put64le(b, 144, 39554, 4290658560) in
  let _v7 = gc_put64le(b, 152, 1174405119, 960874801) in
  let _v8 = gc_put64le(b, 160, 1164342249, 1326371179) in
  let _v9 = gc_put64le(b, 168, 1091572877, 1397176961) in
  let _v10 = gc_put64le(b, 176, 2232366149, 133) in
  let _v11 = gc_put64le(b, 184, 71973445, 8553743) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc x64 c2 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_x64_c2(b:int) -> int =
  let _v0 = gc_put64le(b, 192, 2151743488, 251921786) in
  let _v1 = gc_put64le(b, 200, 27013, 4035527680) in
  let _v2 = gc_put64le(b, 208, 4186163505, 1092776714) in
  let _v3 = gc_put64le(b, 216, 169129487, 146722865) in
  let _v4 = gc_put64le(b, 224, 2298478592, 4142453186) in
  let _v5 = gc_put64le(b, 232, 91488706, 4131092533) in
  let _v6 = gc_put64le(b, 240, 1976500098, 3955359726) in
  let _v7 = gc_put64le(b, 248, 3330884057, 994169079) in
  let _v8 = gc_put64le(b, 256, 611650114, 3955359553) in
  let _v9 = gc_put64le(b, 264, 4035527829, 3092304119) in
  let _v10 = gc_put64le(b, 272, 1, 447) in
  let _v11 = gc_put64le(b, 280, 3867756544, 1210) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc x64 c3 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_x64_c3(b:int) -> int =
  let _v0 = gc_put64le(b, 288, 1476726528, 602668849) in
  let _v1 = gc_put64le(b, 296, 8127, 3206343424) in
  let _v2 = gc_put64le(b, 304, 32, 566171115) in
  let _v3 = gc_put64le(b, 312, 3942645760, 2277134) in
  let _v4 = gc_put64le(b, 320, 132841472, 9151) in
  let _v5 = gc_put64le(b, 328, 3087067904, 231) in
  let _v6 = gc_put64le(b, 336, 2425357583, 876958535) in
  let _v7 = gc_put64le(b, 344, 1263535104, 3578015828) in
  let _v8 = gc_put64le(b, 352, 1397188392, 67187781) in
  let _v9 = gc_put64le(b, 360, 827607888, 1500713860) in
  let _v10 = gc_put64le(b, 368, 876958535, 1263535106) in
  let _v11 = gc_put64le(b, 376, 2283024980, 1397219513) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc x64 c4 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_x64_c4(b:int) -> int =
  let _v0 = gc_put64le(b, 384, 67318853, 861162320) in
  let _v1 = gc_put32le(b, 392, 4109742090) in
  (_v0 + _v1) & 0;

/// [gs_multiarch_crc32c_emit] gc x64 all (b) -> int [effect: mmap].
effect(mmap) fn gc_x64_all(b:int) -> int =
  let _s0 = mcrc_gc_x64_c0(b) in
  let _s1 = mcrc_gc_x64_c1(b) in
  let _s2 = mcrc_gc_x64_c2(b) in
  let _s3 = mcrc_gc_x64_c3(b) in
  let _s4 = mcrc_gc_x64_c4(b) in
  396 + ((_s0 + _s1 + _s2 + _s3 + _s4) & 0);

/// [gs_multiarch_crc32c_emit] mcrc gc a64 c0 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_a64_c0(b:int) -> int =
  let _v0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _v1 = gc_put64le(b, 8, 0, 0) in
  let _v2 = gc_put64le(b, 16, 11993090, 1) in
  let _v3 = gc_put64le(b, 24, 4194424, 0) in
  let _v4 = gc_put64le(b, 32, 64, 0) in
  let _v5 = gc_put64le(b, 40, 0, 0) in
  let _v6 = gc_put64le(b, 48, 0, 3670080) in
  let _v7 = gc_put64le(b, 56, 1, 0) in
  let _v8 = gc_put64le(b, 64, 1, 5) in
  let _v9 = gc_put64le(b, 72, 0, 0) in
  let _v10 = gc_put64le(b, 80, 4194304, 0) in
  let _v11 = gc_put64le(b, 88, 4194304, 0) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc a64 c1 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_a64_c1(b:int) -> int =
  let _v0 = gc_put64le(b, 96, 512, 0) in
  let _v1 = gc_put64le(b, 104, 512, 0) in
  let _v2 = gc_put64le(b, 112, 4096, 0) in
  let _v3 = gc_put64le(b, 120, 268438163, 1384122132) in
  let _v4 = gc_put64le(b, 128, 1384120469, 1895883423) in
  let _v5 = gc_put64le(b, 136, 1409288387, 310378518) in
  let _v6 = gc_put64le(b, 144, 1384120343, 1384607512) in
  let _v7 = gc_put64le(b, 152, 1924161240, 1384120793) in
  let _v8 = gc_put64le(b, 160, 1796539135, 1409287746) in
  let _v9 = gc_put64le(b, 168, 454655722, 2332689002) in
  let _v10 = gc_put64le(b, 176, 960495947, 1895898495) in
  let _v11 = gc_put64le(b, 184, 1409288129, 960496971) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc a64 c2 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_a64_c2(b:int) -> int =
  let _v0 = gc_put64le(b, 192, 1895910783, 1409288033) in
  let _v1 = gc_put64le(b, 200, 960497995, 1895896447) in
  let _v2 = gc_put64le(b, 208, 1409287937, 960499019) in
  let _v3 = gc_put64le(b, 216, 1895879039, 1409287841) in
  let _v4 = gc_put64le(b, 224, 960500043, 1796669823) in
  let _v5 = gc_put64le(b, 232, 1409287809, 960501067) in
  let _v6 = gc_put64le(b, 240, 1895829887, 1409287585) in
  let _v7 = gc_put64le(b, 248, 1243546316, 1384120333) in
  let _v8 = gc_put64le(b, 256, 1895836095, 1409286562) in
  let _v9 = gc_put64le(b, 264, 946694478, 1242431884) in
  let _v10 = gc_put64le(b, 272, 1384120591, 705430512) in
  let _v11 = gc_put64le(b, 280, 1392606604, 905969744) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc a64 c3 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_a64_c3(b:int) -> int =
  let _v0 = gc_put64le(b, 288, 1243087244, 1358956015) in
  let _v1 = gc_put64le(b, 296, 1895825919, 1426063169) in
  let _v2 = gc_put64le(b, 304, 2432697773, 402653171) in
  let _v3 = gc_put64le(b, 312, 1243546006, 707527660) in
  let _v4 = gc_put64le(b, 320, 960506190, 960507215) in
  let _v5 = gc_put64le(b, 328, 705634766, 960508239) in
  let _v6 = gc_put64le(b, 336, 705642958, 960509263) in
  let _v7 = gc_put64le(b, 344, 705651150, 1796080031) in
  let _v8 = gc_put64le(b, 352, 1409286593, 285214455) in
  let _v9 = gc_put64le(b, 360, 402653134, 708183020) in
  let _v10 = gc_put64le(b, 368, 3506455551, 3103785964) in
  let _v11 = gc_put64le(b, 376, 1384120352, 2432697313) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc a64 c4 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_a64_c4(b:int) -> int =
  let _v0 = gc_put64le(b, 384, 1384120450, 1384122376) in
  let _v1 = gc_put64le(b, 392, 3556769793, 2432713727) in
  let _v2 = gc_put64le(b, 400, 1384120320, 335544331) in
  let _v3 = gc_put64le(b, 408, 1384121312, 335544329) in
  let _v4 = gc_put64le(b, 416, 1384121344, 335544327) in
  let _v5 = gc_put64le(b, 424, 1384121376, 335544325) in
  let _v6 = gc_put64le(b, 432, 1384121408, 335544323) in
  let _v7 = gc_put64le(b, 440, 1384121440, 335544321) in
  let _v8 = gc_put64le(b, 448, 1384123336, 3556769793) in
  let _v9 = gc_put64le(b, 456, 876958535, 1263535104) in
  let _v10 = gc_put64le(b, 464, 3578015828, 1397188392) in
  let _v11 = gc_put64le(b, 472, 67187781, 827607888) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc a64 c5 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_a64_c5(b:int) -> int =
  let _v0 = gc_put64le(b, 480, 1500713860, 876958535) in
  let _v1 = gc_put64le(b, 488, 1263535106, 2283024980) in
  let _v2 = gc_put64le(b, 496, 1397219513, 67318853) in
  let _v3 = gc_put64le(b, 504, 861162320, 4109742090) in
  (_v0 + _v1 + _v2 + _v3) & 0;

/// [gs_multiarch_crc32c_emit] gc a64 all (b) -> int [effect: mmap].
effect(mmap) fn gc_a64_all(b:int) -> int =
  let _s0 = mcrc_gc_a64_c0(b) in
  let _s1 = mcrc_gc_a64_c1(b) in
  let _s2 = mcrc_gc_a64_c2(b) in
  let _s3 = mcrc_gc_a64_c3(b) in
  let _s4 = mcrc_gc_a64_c4(b) in
  let _s5 = mcrc_gc_a64_c5(b) in
  512 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5) & 0);

/// [gs_multiarch_crc32c_emit] mcrc gc w32 c0 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_w32_c0(b:int) -> int =
  let _v0 = gc_put64le(b, 0, 1836278016, 1) in
  let _v1 = gc_put64le(b, 8, 1610814977, 25132802) in
  let _v2 = gc_put64le(b, 16, 2130993279, 25132927) in
  let _v3 = gc_put64le(b, 24, 2130927743, 2130804607) in
  let _v4 = gc_put64le(b, 32, 33752067, 50659584) in
  let _v5 = gc_put64le(b, 40, 117506049, 1829110574) in
  let _v6 = gc_put64le(b, 48, 1919905125, 167772793) in
  let _v7 = gc_put64le(b, 56, 862155363, 1918853938) in
  let _v8 = gc_put64le(b, 64, 16807777, 1668440852) in
  let _v9 = gc_put64le(b, 72, 1600336435, 1701999731) in
  let _v10 = gc_put64le(b, 80, 1985965409, 1718186597) in
  let _v11 = gc_put64le(b, 88, 167903353, 1493369475) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc w32 c1 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_w32_c1(b:int) -> int =
  let _v0 = gc_put64le(b, 96, 1098842625, 33759488) in
  let _v1 = gc_put64le(b, 104, 541066048, 1325539331) in
  let _v2 = gc_put64le(b, 112, 2097421, 52429088) in
  let _v3 = gc_put64le(b, 120, 11626, 1090527603) in
  let _v4 = gc_put64le(b, 128, 50602248, 1090527296) in
  let _v5 = gc_put64le(b, 136, 2130997505, 21037088) in
  let _v6 = gc_put64le(b, 144, 4143464822, 1937283032) in
  let _v7 = gc_put64le(b, 152, 1090527237, 554399233) in
  let _v8 = gc_put64le(b, 160, 1090789376, 69364481) in
  let _v9 = gc_put64le(b, 168, 537591821, 1778467075) in
  let _v10 = gc_put64le(b, 176, 787233, 2099979) in
  let _v11 = gc_put64le(b, 184, 1090522379, 536879231) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc w32 c2 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_w32_c2(b:int) -> int =
  let _v0 = gc_put64le(b, 192, 1090523137, 2550887295) in
  let _v1 = gc_put64le(b, 200, 2131099905, 35651872) in
  let _v2 = gc_put64le(b, 208, 1231818305, 541147140) in
  let _v3 = gc_put64le(b, 216, 2134969103, 4260897) in
  let _v4 = gc_put64le(b, 224, 1073874209, 85999619) in
  let _v5 = gc_put64le(b, 232, 223281696, 536879105) in
  let _v6 = gc_put64le(b, 240, 1812873477, 537272682) in
  let _v7 = gc_put64le(b, 248, 10246, 2510735169) in
  let _v8 = gc_put64le(b, 256, 71762850, 253903168) in
  let _v9 = gc_put64le(b, 264, 755376139, 85984256) in
  let _v10 = gc_put64le(b, 272, 1094714439, 537595683) in
  let _v11 = gc_put64le(b, 280, 83897606, 71763009) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8 + _v9 + _v10 + _v11) & 0;

/// [gs_multiarch_crc32c_emit] mcrc gc w32 c3 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_w32_c3(b:int) -> int =
  let _v0 = gc_put64le(b, 288, 253837632, 537141259) in
  let _v1 = gc_put64le(b, 296, 269107462, 537338112) in
  let _v2 = gc_put64le(b, 304, 1937719559, 102762529) in
  let _v3 = gc_put64le(b, 312, 554303528, 537403401) in
  let _v4 = gc_put64le(b, 320, 1074022153, 185540417) in
  let _v5 = gc_put64le(b, 328, 69273376, 21038368) in
  let _v6 = gc_put64le(b, 336, 201662826, 537594624) in
  let _v7 = gc_put64le(b, 344, 906502147, 4259840) in
  let _v8 = gc_sb(b, 352, 11) in
  (_v0 + _v1 + _v2 + _v3 + _v4 + _v5 + _v6 + _v7 + _v8) & 0;

/// [gs_multiarch_crc32c_emit] gc w32 all (b) -> int [effect: mmap].
effect(mmap) fn gc_w32_all(b:int) -> int =
  let _s0 = mcrc_gc_w32_c0(b) in
  let _s1 = mcrc_gc_w32_c1(b) in
  let _s2 = mcrc_gc_w32_c2(b) in
  let _s3 = mcrc_gc_w32_c3(b) in
  353 + ((_s0 + _s1 + _s2 + _s3) & 0);

/// [gs_multiarch_crc32c_emit] mcrc gc build x64 (b, m) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_build_x64(b:int, m:int) -> int =
  let sz = gc_x64_all(b) in
  let _p = (m == 1) ? gc_sb(b, 360, 81) :
           (m == 2) ? gc_sb(b, 129, 50) :
           (m == 3) ? gc_sb(b, 373, 250) :
           (m == 4) ? gc_sb(b, 382, 88) :
           (m == 5) ? gc_sb(b, 372, 1) : 0 in
  sz + (_p & 0);

/// [gs_multiarch_crc32c_emit] mcrc gc build a64 (b, m) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_build_a64(b:int, m:int) -> int =
  let sz = gc_a64_all(b) in
  let _p = (m == 1) ? gc_sb(b, 476, 81) :
           (m == 2) ? (gc_sb(b, 124, 84) + gc_sb(b, 125, 6)) :
           (m == 3) ? gc_sb(b, 489, 250) :
           (m == 4) ? gc_sb(b, 498, 88) :
           (m == 5) ? gc_sb(b, 488, 1) : 0 in
  sz + (_p & 0);

/// [gs_multiarch_crc32c_emit] mcrc gc build w32 (b) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_build_w32(b:int) -> int =
  gc_w32_all(b);

/// [gs_multiarch_crc32c_emit] mcrc gc path (p, arch, m) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_path(p:int, arch:int, m:int) -> int =
  let _0 = gc_sb(p, 0, 47) in let _1 = gc_sb(p, 1, 116) in
  let _2 = gc_sb(p, 2, 109) in let _3 = gc_sb(p, 3, 112) in
  let _4 = gc_sb(p, 4, 47) in let _5 = gc_sb(p, 5, 103) in
  let _6 = gc_sb(p, 6, 115) in let _7 = gc_sb(p, 7, 95) in
  let _8 = gc_sb(p, 8, 99) in let _9 = gc_sb(p, 9, 114) in
  let _a = gc_sb(p, 10, 99) in let _b = gc_sb(p, 11, 95) in
  let _c = (arch == 0) ? (gc_sb(p, 12, 120) + gc_sb(p, 13, 54) + gc_sb(p, 14, 52)) :
           (arch == 1) ? (gc_sb(p, 12, 97) + gc_sb(p, 13, 54) + gc_sb(p, 14, 52)) :
                         (gc_sb(p, 12, 119) + gc_sb(p, 13, 51) + gc_sb(p, 14, 50)) in
  let _d = (arch == 2) ?
    (gc_sb(p, 15, 46) + gc_sb(p, 16, 119) + gc_sb(p, 17, 97) + gc_sb(p, 18, 115) + gc_sb(p, 19, 109) + gc_sb(p, 20, 0)) :
    (gc_sb(p, 15, 95) + gc_sb(p, 16, 109) + gc_sb(p, 17, 48 + m) + gc_sb(p, 18, 46) + gc_sb(p, 19, 101) + gc_sb(p, 20, 108) + gc_sb(p, 21, 102) + gc_sb(p, 22, 0)) in
  p + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) & 0);

/// [gs_multiarch_crc32c_emit] mcrc gc ok msg (p) -> int [effect: mmap].
effect(mmap) fn mcrc_gc_ok_msg(p:int) -> int =
  let _z_u0 = gc_sb_pack8(p, 0, 4851013824809358151, 8) in
  let _z_u1 = gc_sb_pack8(p, 8, 6004214541096006195, 8) in
  let _z = gc_sb_pack8(p, 16, 10, 2) in
  p + ((_z_u0 + _z_u1 + _z) & 0);


/// [gs_multiarch_crc32c_emit] mcrc gc print ok (p) -> int [effect: mmap, write].
effect(mmap,write) fn mcrc_gc_print_ok(p:int) -> int =
  let msg = mcrc_gc_ok_msg(p) in
  let nw = sys_write(1, msg, 17) in
  (nw == 17) ? 0 : (0 - 1);

/// [gs_multiarch_crc32c_emit] mcrc gc emit arch modes (buf, pbuf, arch, m) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn mcrc_gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? mcrc_gc_build_x64(buf, m) : mcrc_gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 396 : 512 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(mcrc_gc_path(pbuf, arch, m), buf, len);

/// [gs_multiarch_crc32c_emit] main (argc) -> int [effect: mmap, openat, write, fsync, close].
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 0, 0) in
  let _x1 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 0, 1) in
  let _x2 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 0, 2) in
  let _x3 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 0, 3) in
  let _x4 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 0, 4) in
  let _x5 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 0, 5) in
  let _a0 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 1, 0) in
  let _a1 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 1, 1) in
  let _a2 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 1, 2) in
  let _a3 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 1, 3) in
  let _a4 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 1, 4) in
  let _a5 = mcrc_gc_emit_arch_modes(mem, mem + 8192, 1, 5) in
  let lw = mcrc_gc_build_w32(mem + 4096) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 353 || gc_u8(mem + 4096, 0) != 0 || gc_u8(mem + 4096, 1) != 97 ||
   gc_u8(mem + 4096, 2) != 115 || gc_u8(mem + 4096, 3) != 109 || gc_get32le(mem + 4096, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(mcrc_gc_path(mem + 8192, 2, 0), mem + 4096, lw) in
  (_ww != 0) ? sys_exit(65) :
  (mcrc_gc_print_ok(mem + 12288) == 0) ? 0 : sys_exit(66);
