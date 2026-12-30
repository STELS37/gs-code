import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_siphash24_emit.gs — Pure-GS zero-libc 3-way SipHash-2-4 emitter.
// Spec vector: key=00..0f, msg=00..0e -> 0xa129ca6149be45e5 (LE e545be4961ca29a1).
// Verifies GSE4 framed packet (29 B: "GSE4" + seq + len=15 + msg(15) + tag_le64(8)).
// Emits x86_64 ELF64 (600 B, m=0..5), aarch64 ELF64 (752 B, m=0..5), and wasm32-mvp (1223 B):
//   <tmp>/gs_sip_x64_m{0..5}.elf, <tmp>/gs_sip_a64_m{0..5}.elf, <tmp>/gs_sip_w32.wasm
// Modes: 0=valid (rc=0, e545be4961ca29a1), 1=1-bit flip (rc=41), 2=truncated (rc=42),
//        3=len overflow (rc=43), 4=bad magic (rc=44), 5=bad seq/replay (rc=45).








/// gs_multiarch_siphash24_emit: msip gc x64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _1 = gc_put64le(b, 16, 4063234, 1) in
  let _2 = gc_put64le(b, 24, 4194424, 0) in
  let _3 = gc_put64le(b, 32, 64, 0) in
  let _4 = gc_put64le(b, 48, 0, 3670080) in
  let _5 = gc_put64le(b, 56, 1, 0) in
  let _6 = gc_put64le(b, 64, 1, 5) in
  let _7 = gc_put64le(b, 80, 4194304, 0) in
  let _8 = gc_put64le(b, 88, 4194304, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0;

/// gs_multiarch_siphash24_emit: msip gc x64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 96, 600, 0) in
  let _1 = gc_put64le(b, 104, 600, 0) in
  let _2 = gc_put64le(b, 112, 4096, 0) in
  let _3 = gc_put64le(b, 120, 2835713356, 1275068417) in
  let _4 = gc_put64le(b, 128, 29494669, 498597888) in
  let _5 = gc_put64le(b, 136, 2197815296, 2182028792) in
  let _6 = gc_put64le(b, 144, 308, 1194885441) in
  let _7 = gc_put64le(b, 152, 255083859, 80773) in
  let _8 = gc_put64le(b, 160, 2021671168, 2232352772) in
  let _9 = gc_put64le(b, 168, 314, 91783233) in
  let _10 = gc_put64le(b, 176, 461704975, 1224736769) in
  let _11 = gc_put64le(b, 184, 2336817547, 3158902865) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc x64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 192, 1886610805, 1936682341) in
  let _1 = gc_put64le(b, 200, 1237594441, 1685024189) in
  let _2 = gc_put64le(b, 208, 1869767022, 3576777060) in
  let _3 = gc_put64le(b, 216, 1919008329, 1734700645) in
  let _4 = gc_put64le(b, 224, 826895481, 1941916102) in
  let _5 = gc_put64le(b, 232, 1652126821, 1232364900) in
  let _6 = gc_put64le(b, 240, 2336872241, 826869312) in
  let _7 = gc_put64le(b, 248, 16378055, 4108845056) in
  let _8 = gc_put64le(b, 256, 1224736768, 3091776561) in
  let _9 = gc_put64le(b, 264, 0, 251658240) in
  let _10 = gc_put64le(b, 272, 1219891009, 3356051470) in
  let _11 = gc_put64le(b, 280, 1219891009, 3787540495) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc x64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 288, 3356051464, 1219891009) in
  let _1 = gc_put64le(b, 296, 3787540496, 3356051472) in
  let _2 = gc_put64le(b, 304, 1219891009, 3787540497) in
  let _3 = gc_put64le(b, 312, 3356051480, 1219891009) in
  let _4 = gc_put64le(b, 320, 3787540498, 3356051488) in
  let _5 = gc_put64le(b, 328, 1219891009, 3787540499) in
  let _6 = gc_put64le(b, 336, 3356051496, 1219891009) in
  let _7 = gc_put64le(b, 344, 3787540500, 3356051504) in
  let _8 = gc_put64le(b, 352, 3905368393, 143) in
  let _9 = gc_put64le(b, 360, 35560, 3291564288) in
  let _10 = gc_put64le(b, 368, 4294345033, 3892314112) in
  let _11 = gc_put64le(b, 376, 123, 30440) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc x64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 384, 7464960, 1827143680) in
  let _1 = gc_put64le(b, 392, 1275068416, 827121801) in
  let _2 = gc_put64le(b, 400, 4029762792, 1241002316) in
  let _3 = gc_put64le(b, 408, 253050939, 7557) in
  let _4 = gc_put64le(b, 416, 28856320, 3204448256) in
  let _5 = gc_put64le(b, 424, 1, 3135670600) in
  let _6 = gc_put64le(b, 432, 8, 827852047) in
  let _7 = gc_put64le(b, 440, 3336703, 700383232) in
  let _8 = gc_put64le(b, 448, 3909091328, 40) in
  let _9 = gc_put64le(b, 456, 10943, 2025728) in
  let _10 = gc_put64le(b, 464, 733937664, 3909091328) in
  let _11 = gc_put64le(b, 472, 20, 11455) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc x64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 480, 715008, 767492096) in
  let _1 = gc_put64le(b, 488, 3909091328, 0) in
  let _2 = gc_put64le(b, 496, 59320, 1292177152) in
  let _3 = gc_put64le(b, 504, 3242847233, 827133381) in
  let _4 = gc_put64le(b, 512, 3301001701, 4261498144) in
  let _5 = gc_put64le(b, 520, 281526601, 1308045645) in
  let _6 = gc_put64le(b, 528, 3242851329, 827135431) in
  let _7 = gc_put64le(b, 536, 3993062887, 298172745) in
  let _8 = gc_put64le(b, 544, 1240805709, 3273705153) in
  let _9 = gc_put64le(b, 552, 876958535, 16781056) in
  let _10 = gc_put64le(b, 560, 84148994, 151521030) in
  let _11 = gc_put64le(b, 568, 218893066, 3192251662) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc x64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_x64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 576, 701129033, 161) in
  let _1 = gc_put64le(b, 584, 50462976, 117835012) in
  let _2 = gc_put64le(b, 592, 185207048, 252579084) in
  (_0 + _1 + _2) & 0;

/// gs_multiarch_siphash24_emit: gc x64 patch [effect(mmap)] (b, m) -> int =.
effect(mmap) fn gc_x64_patch(b:int, m:int) -> int =
  (m == 1) ? gc_sb(b, 565, 6) :
  (m == 2) ? gc_sb(b, 135, 20) :
  (m == 3) ? gc_sb(b, 557, 250) :
  (m == 4) ? gc_sb(b, 552, 88) :
  (m == 5) ? gc_sb(b, 556, 1) :
  0;

/// gs_multiarch_siphash24_emit: msip gc build x64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn msip_gc_build_x64(b:int, m:int) -> int =
  let _c0 = msip_gc_x64_c0(b) in
  let _c1 = msip_gc_x64_c1(b) in
  let _c2 = msip_gc_x64_c2(b) in
  let _c3 = msip_gc_x64_c3(b) in
  let _c4 = msip_gc_x64_c4(b) in
  let _c5 = msip_gc_x64_c5(b) in
  let _c6 = msip_gc_x64_c6(b) in
  let _p = gc_x64_patch(b, m) in
  600 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _p) & 0);

/// gs_multiarch_siphash24_emit: msip gc a64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _1 = gc_put64le(b, 16, 11993090, 1) in
  let _2 = gc_put64le(b, 24, 4194424, 0) in
  let _3 = gc_put64le(b, 32, 64, 0) in
  let _4 = gc_put64le(b, 48, 0, 3670080) in
  let _5 = gc_put64le(b, 56, 1, 0) in
  let _6 = gc_put64le(b, 64, 1, 5) in
  let _7 = gc_put64le(b, 80, 4194304, 0) in
  let _8 = gc_put64le(b, 88, 4194304, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 96, 752, 0) in
  let _1 = gc_put64le(b, 104, 752, 0) in
  let _2 = gc_put64le(b, 112, 4096, 0) in
  let _3 = gc_put64le(b, 120, 268440147, 268440372) in
  let _4 = gc_put64le(b, 128, 1384121257, 1895855423) in
  let _5 = gc_put64le(b, 136, 1409289891, 960496233) in
  let _6 = gc_put64le(b, 144, 1895898431, 1409289921) in
  let _7 = gc_put64le(b, 152, 960497257, 1895910719) in
  let _8 = gc_put64le(b, 160, 1409289825, 960498281) in
  let _9 = gc_put64le(b, 168, 1895896383, 1409289729) in
  let _10 = gc_put64le(b, 176, 960499305, 1895878975) in
  let _11 = gc_put64le(b, 184, 1409289633, 960500329) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 192, 1895825727, 1409289601) in
  let _1 = gc_put64le(b, 200, 960501353, 1895841087) in
  let _2 = gc_put64le(b, 208, 1409289377, 4181721738) in
  let _3 = gc_put64le(b, 216, 4181722763, 3532435125) in
  let _4 = gc_put64le(b, 224, 4071493237, 4073565365) in
  let _5 = gc_put64le(b, 232, 4075711989, 3389653685) in
  let _6 = gc_put64le(b, 240, 3532516790, 4071476374) in
  let _7 = gc_put64le(b, 248, 4073606198, 4075589110) in
  let _8 = gc_put64le(b, 256, 3389719254, 3532540983) in
  let _9 = gc_put64le(b, 264, 4071476407, 4073516215) in
  let _10 = gc_put64le(b, 272, 4075654967, 3389653751) in
  let _11 = gc_put64le(b, 280, 3532435064, 4071567000) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 288, 4073491544, 4075719864) in
  let _1 = gc_put64le(b, 296, 3389719320, 960502380) in
  let _2 = gc_put64le(b, 304, 960503405, 2852987276) in
  let _3 = gc_put64le(b, 312, 960504429, 2852995468) in
  let _4 = gc_put64le(b, 320, 960505453, 2853003660) in
  let _5 = gc_put64le(b, 328, 960506477, 2853011852) in
  let _6 = gc_put64le(b, 336, 960507501, 2853020044) in
  let _7 = gc_put64le(b, 344, 960508525, 2853028236) in
  let _8 = gc_put64le(b, 352, 960509549, 2853036428) in
  let _9 = gc_put64le(b, 360, 3389784856, 2483028038) in
  let _10 = gc_put64le(b, 368, 2483028037, 3389784757) in
  let _11 = gc_put64le(b, 376, 3538018316, 960510573) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 384, 2852979084, 960511597) in
  let _1 = gc_put64le(b, 392, 2852987276, 960512621) in
  let _2 = gc_put64le(b, 400, 2852995468, 960513645) in
  let _3 = gc_put64le(b, 408, 2853003660, 960514669) in
  let _4 = gc_put64le(b, 416, 2853011852, 960515693) in
  let _5 = gc_put64le(b, 424, 2853020044, 960516717) in
  let _6 = gc_put64le(b, 432, 2853028236, 3389784856) in
  let _7 = gc_put64le(b, 440, 2483028019, 2483028018) in
  let _8 = gc_put64le(b, 448, 3389784757, 3531612141) in
  let _9 = gc_put64le(b, 456, 3389850359, 2483028014) in
  let _10 = gc_put64le(b, 464, 2483028013, 2483028012) in
  let _11 = gc_put64le(b, 472, 2483028011, 3390440108) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 480, 3390505356, 3390570892) in
  let _1 = gc_put64le(b, 488, 960517742, 960518765) in
  let _2 = gc_put64le(b, 496, 2852987342, 960519789) in
  let _3 = gc_put64le(b, 504, 2852995534, 960520813) in
  let _4 = gc_put64le(b, 512, 2853003726, 960521837) in
  let _5 = gc_put64le(b, 520, 2853011918, 960522861) in
  let _6 = gc_put64le(b, 528, 2853020110, 960523885) in
  let _7 = gc_put64le(b, 536, 2853028302, 960524909) in
  let _8 = gc_put64le(b, 544, 2853036494, 3943563679) in
  let _9 = gc_put64le(b, 552, 1409286497, 3506455551) in
  let _10 = gc_put64le(b, 560, 4177527788, 1384120352) in
  let _11 = gc_put64le(b, 568, 2432697313, 1384120578) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 576, 1384122376, 3556769793) in
  let _1 = gc_put64le(b, 584, 2432713727, 1384120320) in
  let _2 = gc_put64le(b, 592, 335544331, 1384121632) in
  let _3 = gc_put64le(b, 600, 335544329, 1384121664) in
  let _4 = gc_put64le(b, 608, 335544327, 1384121696) in
  let _5 = gc_put64le(b, 616, 335544325, 1384121728) in
  let _6 = gc_put64le(b, 624, 335544323, 1384121760) in
  let _7 = gc_put64le(b, 632, 335544321, 1384123336) in
  let _8 = gc_put64le(b, 640, 3556769793, 2333475509) in
  let _9 = gc_put64le(b, 648, 2480328406, 3390374614) in
  let _10 = gc_put64le(b, 656, 2480243381, 2333606647) in
  let _11 = gc_put64le(b, 664, 2480456472, 3390505752) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc a64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_a64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 672, 2333606581, 2480451352) in
  let _1 = gc_put64le(b, 680, 3390374680, 2333475575) in
  let _2 = gc_put64le(b, 688, 2480324310, 3390505686) in
  let _3 = gc_put64le(b, 696, 2480374519, 3596551104) in
  let _4 = gc_put64le(b, 704, 876958535, 16781056) in
  let _5 = gc_put64le(b, 712, 84148994, 151521030) in
  let _6 = gc_put64le(b, 720, 218893066, 3192251662) in
  let _7 = gc_put64le(b, 728, 701129033, 161) in
  let _8 = gc_put64le(b, 736, 50462976, 117835012) in
  let _9 = gc_put64le(b, 744, 185207048, 252579084) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0;

/// gs_multiarch_siphash24_emit: gc a64 patch [effect(mmap)] (b, m) -> int =.
effect(mmap) fn gc_a64_patch(b:int, m:int) -> int =
  (m == 1) ? gc_sb(b, 717, 6) :
  (m == 2) ? (gc_sb(b, 128, 137) | gc_sb(b, 129, 2)) :
  (m == 3) ? gc_sb(b, 709, 250) :
  (m == 4) ? gc_sb(b, 704, 88) :
  (m == 5) ? gc_sb(b, 708, 1) :
  0;

/// gs_multiarch_siphash24_emit: msip gc build a64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn msip_gc_build_a64(b:int, m:int) -> int =
  let _c0 = msip_gc_a64_c0(b) in
  let _c1 = msip_gc_a64_c1(b) in
  let _c2 = msip_gc_a64_c2(b) in
  let _c3 = msip_gc_a64_c3(b) in
  let _c4 = msip_gc_a64_c4(b) in
  let _c5 = msip_gc_a64_c5(b) in
  let _c6 = msip_gc_a64_c6(b) in
  let _c7 = msip_gc_a64_c7(b) in
  let _p = gc_a64_patch(b, m) in
  752 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _p) & 0);

/// gs_multiarch_siphash24_emit: msip gc w32 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1836278016, 1) in
  let _1 = gc_put64le(b, 8, 1610748417, 2139062020) in
  let _2 = gc_put64le(b, 16, 1618936191, 2139062021) in
  let _3 = gc_put64le(b, 24, 2130804607, 131843) in
  let _4 = gc_put64le(b, 32, 16975105, 856097024) in
  let _5 = gc_put64le(b, 40, 1701643779, 2037542765) in
  let _6 = gc_put64le(b, 48, 1930231810, 1634234473) in
  let _7 = gc_put64le(b, 56, 875718771, 2002874975) in
  let _8 = gc_put64le(b, 64, 1930821632, 1634234473) in
  let _9 = gc_put64le(b, 72, 875718771, 1634887263) in
  let _10 = gc_put64le(b, 80, 1985963373, 1718186597) in
  let _11 = gc_put64le(b, 88, 167837817, 2298611945) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c1(b:int) -> int =
  let _0 = gc_put64le(b, 96, 2114454024, 2129667) in
  let _1 = gc_put64le(b, 104, 553648169, 687874052) in
  let _2 = gc_put64le(b, 112, 86050816, 4114744352) in
  let _3 = gc_put64le(b, 120, 3615739338, 4088912812) in
  let _4 = gc_put64le(b, 128, 102860032, 3980526880) in
  let _5 = gc_put64le(b, 136, 2532544990, 3837254860) in
  let _6 = gc_put64le(b, 144, 119637248, 3779200032) in
  let _7 = gc_put64le(b, 152, 3606287844, 3971799532) in
  let _8 = gc_put64le(b, 160, 136414464, 4081190176) in
  let _9 = gc_put64le(b, 168, 2815152586, 4105361804) in
  let _10 = gc_put64le(b, 176, 153191680, 2017526304) in
  let _11 = gc_put64le(b, 184, 1091379569, 34349312) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c2(b:int) -> int =
  let _0 = gc_put64le(b, 192, 541066048, 1326260236) in
  let _1 = gc_put64le(b, 200, 18874637, 694815776) in
  let _2 = gc_put64le(b, 208, 169934848, 169871648) in
  let _3 = gc_put64le(b, 216, 537469317, 2080841734) in
  let _4 = gc_put64le(b, 224, 119539233, 562629954) in
  let _5 = gc_put64le(b, 232, 537337863, 119637254) in
  let _6 = gc_put64le(b, 240, 541197856, 537272713) in
  let _7 = gc_put64le(b, 248, 2080972808, 153094177) in
  let _8 = gc_put64le(b, 256, 562630722, 537468937) in
  let _9 = gc_put64le(b, 264, 153191688, 153093664) in
  let _10 = gc_put64le(b, 272, 537272700, 2299871753) in
  let _11 = gc_put64le(b, 280, 153094433, 562365984) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c3(b:int) -> int =
  let _0 = gc_put64le(b, 288, 537403401, 136412167) in
  let _1 = gc_put64le(b, 296, 289539872, 537338249) in
  let _2 = gc_put64le(b, 304, 2231902215, 136316705) in
  let _3 = gc_put64le(b, 312, 562634818, 537272328) in
  let _4 = gc_put64le(b, 320, 102857735, 222431008) in
  let _5 = gc_put64le(b, 328, 537338249, 2231771143) in
  let _6 = gc_put64le(b, 336, 102762273, 562634818) in
  let _7 = gc_put64le(b, 344, 537403398, 136412169) in
  let _8 = gc_put64le(b, 352, 272763168, 537469321) in
  let _9 = gc_put64le(b, 360, 2231902217, 102762785) in
  let _10 = gc_put64le(b, 368, 561776928, 1107894278) in
  let _11 = gc_put64le(b, 376, 153192725, 102762784) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c4(b:int) -> int =
  let _0 = gc_put64le(b, 384, 537469317, 2080841736) in
  let _1 = gc_put64le(b, 392, 119539745, 562630978) in
  let _2 = gc_put64le(b, 400, 537337863, 119637256) in
  let _3 = gc_put64le(b, 408, 541198368, 537403785) in
  let _4 = gc_put64le(b, 416, 2232033286, 203425313) in
  let _5 = gc_put64le(b, 424, 560597057, 184552460) in
  let _6 = gc_put64le(b, 432, 1090658315, 2909864447) in
  let _7 = gc_put64le(b, 440, 562444354, 1090658315) in
  let _8 = gc_put64le(b, 448, 237072647, 203489345) in
  let _9 = gc_put64le(b, 456, 1073954818, 236981280) in
  let _10 = gc_put64le(b, 464, 536939855, 536944651) in
  let _11 = gc_put64le(b, 472, 1779179533, 12650) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c5(b:int) -> int =
  let _0 = gc_put64le(b, 480, 54594592, 2223418740) in
  let _1 = gc_put64le(b, 488, 203426593, 560595265) in
  let _2 = gc_put64le(b, 496, 184552460, 537468939) in
  let _3 = gc_put64le(b, 504, 153191691, 119539232) in
  let _4 = gc_put64le(b, 512, 537272700, 2299347463) in
  let _5 = gc_put64le(b, 520, 119539489, 562365984) in
  let _6 = gc_put64le(b, 528, 1107697671, 102861088) in
  let _7 = gc_put64le(b, 536, 153094176, 537403772) in
  let _8 = gc_put64le(b, 544, 2299544073, 153094433) in
  let _9 = gc_put64le(b, 552, 562366496, 537272329) in
  let _10 = gc_put64le(b, 560, 102857737, 356649248) in
  let _11 = gc_put64le(b, 568, 537469321, 2231771145) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c6(b:int) -> int =
  let _0 = gc_put64le(b, 576, 136317217, 561776416) in
  let _1 = gc_put64le(b, 584, 1107763208, 119638289) in
  let _2 = gc_put64le(b, 592, 136316704, 537338245) in
  let _3 = gc_put64le(b, 600, 2300592648, 102762529) in
  let _4 = gc_put64le(b, 608, 561776416, 1107763206) in
  let _5 = gc_put64le(b, 616, 119638285, 102762272) in
  let _6 = gc_put64le(b, 624, 537338245, 2300592646) in
  let _7 = gc_put64le(b, 632, 136316449, 561776928) in
  let _8 = gc_put64le(b, 640, 1107894280, 153192720) in
  let _9 = gc_put64le(b, 648, 136317216, 537469317) in
  let _10 = gc_put64le(b, 656, 2080972806, 153093665) in
  let _11 = gc_put64le(b, 664, 562632002, 537468937) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c7(b:int) -> int =
  let _0 = gc_put64le(b, 672, 153191686, 119539744) in
  let _1 = gc_put64le(b, 680, 537403772, 2299609607) in
  let _2 = gc_put64le(b, 688, 119539489, 562366496) in
  let _3 = gc_put64le(b, 696, 1107828743, 136415520) in
  let _4 = gc_put64le(b, 704, 186648096, 537272709) in
  let _5 = gc_put64le(b, 712, 33505800, 537403781) in
  let _6 = gc_put64le(b, 720, 2080841734, 119539233) in
  let _7 = gc_put64le(b, 728, 562629954, 537337863) in
  let _8 = gc_put64le(b, 736, 119637254, 541197856) in
  let _9 = gc_put64le(b, 744, 537272713, 2080972808) in
  let _10 = gc_put64le(b, 752, 153094177, 562630722) in
  let _11 = gc_put64le(b, 760, 537468937, 153191688) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c8(b:int) -> int =
  let _0 = gc_put64le(b, 768, 153093664, 537272700) in
  let _1 = gc_put64le(b, 776, 2299871753, 153094433) in
  let _2 = gc_put64le(b, 784, 562365984, 537403401) in
  let _3 = gc_put64le(b, 792, 136412167, 289539872) in
  let _4 = gc_put64le(b, 800, 537338249, 2231902215) in
  let _5 = gc_put64le(b, 808, 136316705, 562634818) in
  let _6 = gc_put64le(b, 816, 537272328, 102857735) in
  let _7 = gc_put64le(b, 824, 222431008, 537338249) in
  let _8 = gc_put64le(b, 832, 2231771143, 102762273) in
  let _9 = gc_put64le(b, 840, 562634818, 537403398) in
  let _10 = gc_put64le(b, 848, 136412169, 272763168) in
  let _11 = gc_put64le(b, 856, 537469321, 2231902217) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c9(b:int) -> int =
  let _0 = gc_put64le(b, 864, 102762785, 561776928) in
  let _1 = gc_put64le(b, 872, 1107894278, 153192725) in
  let _2 = gc_put64le(b, 880, 102762784, 537469317) in
  let _3 = gc_put64le(b, 888, 2080841736, 119539745) in
  let _4 = gc_put64le(b, 896, 562630978, 537337863) in
  let _5 = gc_put64le(b, 904, 119637256, 541198368) in
  let _6 = gc_put64le(b, 912, 537403785, 2080841734) in
  let _7 = gc_put64le(b, 920, 119539233, 562629954) in
  let _8 = gc_put64le(b, 928, 537337863, 119637254) in
  let _9 = gc_put64le(b, 936, 541197856, 537272713) in
  let _10 = gc_put64le(b, 944, 2080972808, 153094177) in
  let _11 = gc_put64le(b, 952, 562630722, 537468937) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c10(b:int) -> int =
  let _0 = gc_put64le(b, 960, 153191688, 153093664) in
  let _1 = gc_put64le(b, 968, 537272700, 2299871753) in
  let _2 = gc_put64le(b, 976, 153094433, 562365984) in
  let _3 = gc_put64le(b, 984, 537403401, 136412167) in
  let _4 = gc_put64le(b, 992, 289539872, 537338249) in
  let _5 = gc_put64le(b, 1000, 2231902215, 136316705) in
  let _6 = gc_put64le(b, 1008, 562634818, 537272328) in
  let _7 = gc_put64le(b, 1016, 102857735, 222431008) in
  let _8 = gc_put64le(b, 1024, 537338249, 2231771143) in
  let _9 = gc_put64le(b, 1032, 102762273, 562634818) in
  let _10 = gc_put64le(b, 1040, 537403398, 136412169) in
  let _11 = gc_put64le(b, 1048, 272763168, 537469321) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1056, 2231902217, 102762785) in
  let _1 = gc_put64le(b, 1064, 561776928, 1107894278) in
  let _2 = gc_put64le(b, 1072, 153192725, 102762784) in
  let _3 = gc_put64le(b, 1080, 537469317, 2080841736) in
  let _4 = gc_put64le(b, 1088, 119539745, 562630978) in
  let _5 = gc_put64le(b, 1096, 537337863, 119637256) in
  let _6 = gc_put64le(b, 1104, 541198368, 537403785) in
  let _7 = gc_put64le(b, 1112, 537272323, 136348935) in
  let _8 = gc_put64le(b, 1120, 2231967877, 1090519095) in
  let _9 = gc_put64le(b, 1128, 6032128, 490799392) in
  let _10 = gc_put64le(b, 1136, 1094714441, 537595690) in
  let _11 = gc_put64le(b, 1144, 10240, 2510735169) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_siphash24_emit: msip gc w32 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_w32_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 71762850, 254558528) in
  let _1 = gc_put64le(b, 1160, 754982923, 35652608) in
  let _2 = gc_put64le(b, 1168, 1094714439, 537595693) in
  let _3 = gc_put64le(b, 1176, 83897600, 71765825) in
  let _4 = gc_put64le(b, 1184, 254492992, 537075723) in
  let _5 = gc_put64le(b, 1192, 1778794752, 69209921) in
  let _6 = gc_put64le(b, 1200, 538574864, 10500) in
  let _7 = gc_put64le(b, 1208, 2687008, 1074024981) in
  let _8 = gc_put32le(b, 1216, 185542977) in
  let _9 = gc_sb(b, 1220, 65) in
  let _10 = gc_sb(b, 1222, 11) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0;

/// gs_multiarch_siphash24_emit: msip gc build w32 [effect(mmap)] (b) -> int =.
effect(mmap) fn msip_gc_build_w32(b:int) -> int =
  let _c0 = msip_gc_w32_c0(b) in
  let _c1 = msip_gc_w32_c1(b) in
  let _c2 = msip_gc_w32_c2(b) in
  let _c3 = msip_gc_w32_c3(b) in
  let _c4 = msip_gc_w32_c4(b) in
  let _c5 = msip_gc_w32_c5(b) in
  let _c6 = msip_gc_w32_c6(b) in
  let _c7 = msip_gc_w32_c7(b) in
  let _c8 = msip_gc_w32_c8(b) in
  let _c9 = msip_gc_w32_c9(b) in
  let _c10 = msip_gc_w32_c10(b) in
  let _c11 = msip_gc_w32_c11(b) in
  let _c12 = msip_gc_w32_c12(b) in
  1223 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12) & 0);

/// gs_multiarch_siphash24_emit: msip gc path [effect(mmap)] (p, arch, m) -> int =.
effect(mmap) fn msip_gc_path(p:int, arch:int, m:int) -> int =
  let _11_u0 = gc_sb_pack8(p, 0, 6877954509372224559, 8) in
  let _11 = gc_sb_pack8(p, 8, 1601202547, 4) in
  (arch == 2) ? (
    let _w20_u0 = gc_sb_pack8(p, 12, 7886754536959914871, 8) in
    let _w20 = gc_sb_pack8(p, 20, 0, 1) in
    p + ((_11_u0 + _11 + _w20_u0 + _w20) & 0)
  ) : (
    let _e12 = gc_sb(p, 12, (arch == 0) ? 120 : 97) in
    let _e16 = gc_sb_pack8(p, 13, 1834955830, 4) in
    let _e17 = gc_sb(p, 17, 48 + m) in
    let _e22 = gc_sb_pack8(p, 18, 1718379822, 5) in
    p + ((_11_u0 + _11 + _e12 + _e16 + _e17 + _e22) & 0)
  );

/// gs_multiarch_siphash24_emit: msip gc ok msg [effect(mmap)] (p) -> int =.
effect(mmap) fn msip_gc_ok_msg(p:int) -> int =
  let _z_u0 = gc_sb_pack8(p, 0, 5785246864698069831, 8) in
  let _z_u1 = gc_sb_pack8(p, 8, 5781834887180009800, 8) in
  let _z = gc_sb_pack8(p, 16, 173232961, 5) in
  p + ((_z_u0 + _z_u1 + _z) & 0);


/// gs_multiarch_siphash24_emit: msip gc print ok [effect(mmap,write)] (p) -> int =.
effect(mmap,write) fn msip_gc_print_ok(p:int) -> int =
  let msg = msip_gc_ok_msg(p) in
  let nw = sys_write(1, msg, 20) in
  (nw == 20) ? 0 : (0 - 1);

/// gs_multiarch_siphash24_emit: msip gc emit arch modes [effect(mmap,openat,write,fsync,close)] (buf, pbuf, arch, m) -> int =.
effect(mmap,openat,write,fsync,close) fn msip_gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? msip_gc_build_x64(buf, m) : msip_gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 600 : 752 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(msip_gc_path(pbuf, arch, m), buf, len);

/// gs_multiarch_siphash24_emit: main [effect(mmap,openat,write,fsync,close)] (argc) -> int =.
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = msip_gc_emit_arch_modes(mem, mem + 8192, 0, 0) in
  let _x1 = msip_gc_emit_arch_modes(mem, mem + 8192, 0, 1) in
  let _x2 = msip_gc_emit_arch_modes(mem, mem + 8192, 0, 2) in
  let _x3 = msip_gc_emit_arch_modes(mem, mem + 8192, 0, 3) in
  let _x4 = msip_gc_emit_arch_modes(mem, mem + 8192, 0, 4) in
  let _x5 = msip_gc_emit_arch_modes(mem, mem + 8192, 0, 5) in
  let _a0 = msip_gc_emit_arch_modes(mem, mem + 8192, 1, 0) in
  let _a1 = msip_gc_emit_arch_modes(mem, mem + 8192, 1, 1) in
  let _a2 = msip_gc_emit_arch_modes(mem, mem + 8192, 1, 2) in
  let _a3 = msip_gc_emit_arch_modes(mem, mem + 8192, 1, 3) in
  let _a4 = msip_gc_emit_arch_modes(mem, mem + 8192, 1, 4) in
  let _a5 = msip_gc_emit_arch_modes(mem, mem + 8192, 1, 5) in
  let lw = msip_gc_build_w32(mem + 4096) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 1223 || gc_u8(mem + 4096, 0) != 0 || gc_u8(mem + 4096, 1) != 97 ||
   gc_u8(mem + 4096, 2) != 115 || gc_u8(mem + 4096, 3) != 109 || gc_get32le(mem + 4096, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(msip_gc_path(mem + 8192, 2, 0), mem + 4096, lw) in
  (_ww != 0) ? sys_exit(65) :
  (msip_gc_print_ok(mem + 12288) == 0) ? 0 : sys_exit(66);
