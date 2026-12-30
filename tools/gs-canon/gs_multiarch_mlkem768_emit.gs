import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_mlkem768_emit.gs — Pure-GS zero-libc 3-way ML-KEM-768 (FIPS 203, strict PQC-Only) emitter.
// Full KeyGen / Encaps / Decaps + implicit rejection (SHAKE256(z || ct_bad, 32)) on GSE4 framed packet (102 B).
// ss=7625a22ec9fc7fd194138cb38723013eb5d3bdf7407c2d469c53e9ff7fb59af2 (32 B)
// ss_rej=6a4858a158e50b56169c39da433f6a8d7db21660292dcaff002a0eb89573ea08 (32 B, ct[0]^=1 implicit rejection)
// Emits x86_64 ELF64 (6926 B, m=0..5), aarch64 ELF64 (6006 B, m=0..5), and wasm32-mvp (5463 B):
//   <tmp>/gs_mlkem768_x64_m{0..5}.elf, <tmp>/gs_mlkem768_a64_m{0..5}.elf, <tmp>/gs_mlkem768_w32.wasm
// Modes: 0=valid (rc=0, 32B ss), 1=ct tamper -> implicit rejection (rc=41, 32B ss_rej),
//        2=truncated (rc=42), 3=len overflow (rc=43), 4=bad magic (rc=44), 5=bad seq/replay (rc=45).








/// gs_multiarch_mlkem768_emit: mmlk gc patch mode [effect(mmap)] (b, foff, loff, toff, ...) -> int =.
effect(mmap) fn mmlk_gc_patch_mode(b:int, foff:int, loff:int, toff:int, m:int) -> int =
  (m == 1) ? gc_sb(b, toff, 1) :
  (m == 2) ? gc_put32le(b, loff, 70) :
  (m == 3) ? gc_sb(b, foff + 5, 250) :
  (m == 4) ? gc_sb(b, foff + 0, 88) :
  (m == 5) ? gc_sb(b, foff + 4, 1) : 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _1 = gc_put64le(b, 8, 0, 0) in
  let _2 = gc_put64le(b, 16, 4063234, 1) in
  let _3 = gc_put64le(b, 24, 4194424, 0) in
  let _4 = gc_put64le(b, 32, 64, 0) in
  let _5 = gc_put64le(b, 40, 0, 0) in
  let _6 = gc_put64le(b, 48, 0, 3670080) in
  let _7 = gc_put64le(b, 56, 1, 0) in
  let _8 = gc_put64le(b, 64, 1, 7) in
  let _9 = gc_put64le(b, 72, 0, 0) in
  let _10 = gc_put64le(b, 80, 4194304, 0) in
  let _11 = gc_put64le(b, 88, 4194304, 0) in
  let _12 = gc_put64le(b, 96, 6926, 0) in
  let _13 = gc_put64le(b, 104, 11022, 0) in
  let _14 = gc_put64le(b, 112, 4096, 0) in
  let _15 = gc_put64le(b, 120, 1450217, 256) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 0, 8421888) in
  let _1 = gc_put64le(b, 136, 0, 8423936) in
  let _2 = gc_put64le(b, 144, 0, 8388736) in
  let _3 = gc_put64le(b, 152, 128, 8424320) in
  let _4 = gc_put64le(b, 160, 0, 256) in
  let _5 = gc_put64le(b, 168, 128, 8421632) in
  let _6 = gc_put64le(b, 176, 128, 8391040) in
  let _7 = gc_put64le(b, 184, 0, 35456) in
  let _8 = gc_put64le(b, 192, 0, 34816) in
  let _9 = gc_put64le(b, 200, 0, 8390912) in
  let _10 = gc_put64le(b, 208, 128, 2560) in
  let _11 = gc_put64le(b, 216, 128, 8424192) in
  let _12 = gc_put64le(b, 224, 128, 35584) in
  let _13 = gc_put64le(b, 232, 0, 8423808) in
  let _14 = gc_put64le(b, 240, 0, 8389504) in
  let _15 = gc_put64le(b, 248, 0, 8389248) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 0, 32896) in
  let _1 = gc_put64le(b, 264, 0, 8391296) in
  let _2 = gc_put64le(b, 272, 0, 2560) in
  let _3 = gc_put64le(b, 280, 128, 8421760) in
  let _4 = gc_put64le(b, 288, 128, 8421504) in
  let _5 = gc_put64le(b, 296, 0, 384) in
  let _6 = gc_put64le(b, 304, 128, 8390656) in
  let _7 = gc_put64le(b, 312, 128, 100860288) in
  let _8 = gc_put64le(b, 320, 471142154, 37170468) in
  let _9 = gc_put64le(b, 328, 942217998, 1043011848) in
  let _10 = gc_put64le(b, 336, 339552018, 185010732) in
  let _11 = gc_put64le(b, 344, 84087313, 404031504) in
  let _12 = gc_put64le(b, 352, 320278276, 335678477) in
  let _13 = gc_put64le(b, 360, 101258766, 257) in
  let _14 = gc_put64le(b, 368, 442624, 660480) in
  let _15 = gc_put64le(b, 376, 841984, 676352) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 161280, 485632) in
  let _1 = gc_put64le(b, 392, 217088, 271872) in
  let _2 = gc_put64le(b, 400, 491264, 49408) in
  let _3 = gc_put64le(b, 408, 204032, 713216) in
  let _4 = gc_put64le(b, 416, 834560, 145664) in
  let _5 = gc_put64le(b, 424, 446976, 75776) in
  let _6 = gc_put64le(b, 432, 626432, 342784) in
  let _7 = gc_put64le(b, 440, 377856, 779776) in
  let _8 = gc_put64le(b, 448, 14336, 573440) in
  let _9 = gc_put64le(b, 456, 341248, 365056) in
  let _10 = gc_put64le(b, 464, 536064, 136960) in
  let _11 = gc_put64le(b, 472, 737792, 612608) in
  let _12 = gc_put64le(b, 480, 737024, 505344) in
  let _13 = gc_put64le(b, 488, 210176, 73984) in
  let _14 = gc_put64le(b, 496, 84736, 832768) in
  let _15 = gc_put64le(b, 504, 449536, 306432) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 589824, 582912) in
  let _1 = gc_put64le(b, 520, 526080, 166400) in
  let _2 = gc_put64le(b, 528, 506112, 643328) in
  let _3 = gc_put64le(b, 536, 161792, 733440) in
  let _4 = gc_put64le(b, 544, 8448, 337920) in
  let _5 = gc_put64le(b, 552, 490240, 593664) in
  let _6 = gc_put64le(b, 560, 367360, 206592) in
  let _7 = gc_put64le(b, 568, 115712, 368128) in
  let _8 = gc_put64le(b, 576, 734208, 392704) in
  let _9 = gc_put64le(b, 584, 614912, 677632) in
  let _10 = gc_put64le(b, 592, 669952, 379136) in
  let _11 = gc_put64le(b, 600, 165888, 633344) in
  let _12 = gc_put64le(b, 608, 796160, 314112) in
  let _13 = gc_put64le(b, 616, 232960, 4352) in
  let _14 = gc_put64le(b, 624, 706816, 149248) in
  let _15 = gc_put64le(b, 632, 678144, 419072) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 185088, 585728) in
  let _1 = gc_put64le(b, 648, 281600, 360704) in
  let _2 = gc_put64le(b, 656, 681472, 839936) in
  let _3 = gc_put64le(b, 664, 59648, 193536) in
  let _4 = gc_put64le(b, 672, 551936, 771840) in
  let _5 = gc_put64le(b, 680, 780800, 435968) in
  let _6 = gc_put64le(b, 688, 422656, 713984) in
  let _7 = gc_put64le(b, 696, 457984, 472832) in
  let _8 = gc_put64le(b, 704, 243712, 374016) in
  let _9 = gc_put64le(b, 712, 687872, 240384) in
  let _10 = gc_put64le(b, 720, 590848, 623872) in
  let _11 = gc_put64le(b, 728, 611328, 187648) in
  let _12 = gc_put64le(b, 736, 598272, 68608) in
  let _13 = gc_put64le(b, 744, 164096, 405504) in
  let _14 = gc_put64le(b, 752, 588288, 521472) in
  let _15 = gc_put64le(b, 760, 824320, 96000) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 652544, 535040) in
  let _1 = gc_put64le(b, 776, 421120, 272128) in
  let _2 = gc_put64le(b, 784, 81664, 709888) in
  let _3 = gc_put64le(b, 792, 193792, 537344) in
  let _4 = gc_put64le(b, 800, 143616, 631296) in
  let _5 = gc_put64le(b, 808, 664064, 717824) in
  let _6 = gc_put64le(b, 816, 279552, 103168) in
  let _7 = gc_put64le(b, 824, 262656, 292608) in
  let _8 = gc_put64le(b, 832, 550400, 710400) in
  let _9 = gc_put64le(b, 840, 226816, 440832) in
  let _10 = gc_put64le(b, 848, 310272, 479744) in
  let _11 = gc_put64le(b, 856, 263424, 540160) in
  let _12 = gc_put64le(b, 864, 751360, 226560) in
  let _13 = gc_put64le(b, 872, 551424, 4352) in
  let _14 = gc_put64le(b, 880, 847872, 706816) in
  let _15 = gc_put64le(b, 888, 145408, 149248) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 702976, 678144) in
  let _1 = gc_put64le(b, 904, 174080, 419072) in
  let _2 = gc_put64le(b, 912, 433152, 185088) in
  let _3 = gc_put64le(b, 920, 667136, 585728) in
  let _4 = gc_put64le(b, 928, 266496, 281600) in
  let _5 = gc_put64le(b, 936, 570624, 360704) in
  let _6 = gc_put64le(b, 944, 491520, 681472) in
  let _7 = gc_put64le(b, 952, 170752, 839936) in
  let _8 = gc_put64le(b, 960, 12288, 59648) in
  let _9 = gc_put64le(b, 968, 792576, 193536) in
  let _10 = gc_put64le(b, 976, 658688, 551936) in
  let _11 = gc_put64le(b, 984, 300288, 771840) in
  let _12 = gc_put64le(b, 992, 80384, 780800) in
  let _13 = gc_put64le(b, 1000, 71424, 435968) in
  let _14 = gc_put64le(b, 1008, 416256, 422656) in
  let _15 = gc_put64le(b, 1016, 429568, 713984) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 138240, 457984) in
  let _1 = gc_put64le(b, 1032, 394240, 472832) in
  let _2 = gc_put64le(b, 1040, 379392, 243712) in
  let _3 = gc_put64le(b, 1048, 608512, 374016) in
  let _4 = gc_put64le(b, 1056, 478208, 687872) in
  let _5 = gc_put64le(b, 1064, 164352, 240384) in
  let _6 = gc_put64le(b, 1072, 611840, 590848) in
  let _7 = gc_put64le(b, 1080, 261376, 623872) in
  let _8 = gc_put64le(b, 1088, 228352, 611328) in
  let _9 = gc_put64le(b, 1096, 240896, 187648) in
  let _10 = gc_put64le(b, 1104, 664576, 598272) in
  let _11 = gc_put64le(b, 1112, 253952, 68608) in
  let _12 = gc_put64le(b, 1120, 783616, 164096) in
  let _13 = gc_put64le(b, 1128, 688128, 405504) in
  let _14 = gc_put64le(b, 1136, 446720, 588288) in
  let _15 = gc_put64le(b, 1144, 263936, 521472) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 330752, 824320) in
  let _1 = gc_put64le(b, 1160, 27904, 96000) in
  let _2 = gc_put64le(b, 1168, 756224, 652544) in
  let _3 = gc_put64le(b, 1176, 199680, 535040) in
  let _4 = gc_put64le(b, 1184, 317184, 421120) in
  let _5 = gc_put64le(b, 1192, 431104, 272128) in
  let _6 = gc_put64le(b, 1200, 580096, 81664) in
  let _7 = gc_put64le(b, 1208, 770560, 709888) in
  let _8 = gc_put64le(b, 1216, 142336, 193792) in
  let _9 = gc_put64le(b, 1224, 658432, 537344) in
  let _10 = gc_put64le(b, 1232, 314880, 143616) in
  let _11 = gc_put64le(b, 1240, 708608, 631296) in
  let _12 = gc_put64le(b, 1248, 220928, 664064) in
  let _13 = gc_put64le(b, 1256, 188160, 717824) in
  let _14 = gc_put64le(b, 1264, 134400, 279552) in
  let _15 = gc_put64le(b, 1272, 572672, 103168) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 749056, 262656) in
  let _1 = gc_put64le(b, 1288, 589568, 292608) in
  let _2 = gc_put64le(b, 1296, 559616, 550400) in
  let _3 = gc_put64le(b, 1304, 301824, 710400) in
  let _4 = gc_put64le(b, 1312, 141824, 226816) in
  let _5 = gc_put64le(b, 1320, 625408, 440832) in
  let _6 = gc_put64le(b, 1328, 411392, 310272) in
  let _7 = gc_put64le(b, 1336, 541952, 479744) in
  let _8 = gc_put64le(b, 1344, 372480, 263424) in
  let _9 = gc_put64le(b, 1352, 588800, 540160) in
  let _10 = gc_put64le(b, 1360, 312064, 751360) in
  let _11 = gc_put64le(b, 1368, 100864, 226560) in
  let _12 = gc_put64le(b, 1376, 625664, 551424) in
  let _13 = gc_put64le(b, 1384, 300800, 826298624) in
  let _14 = gc_put64le(b, 1392, 3510192329, 1213199) in
  let _15 = gc_put64le(b, 1400, 255852544, 1074660534) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 1208943752, 3909206403) in
  let _1 = gc_put64le(b, 1416, 4294967269, 1079100249) in
  let _2 = gc_put64le(b, 1424, 826329393, 3510192320) in
  let _3 = gc_put64le(b, 1432, 885519, 2285895680) in
  let _4 = gc_put64le(b, 1440, 2202537732, 3941138881) in
  let _5 = gc_put64le(b, 1448, 1509949439, 1096111043) in
  let _6 = gc_put64le(b, 1456, 1096171861, 3867757911) in
  let _7 = gc_put64le(b, 1464, 13009737, 1239910733) in
  let _8 = gc_put64le(b, 1472, 16828289, 826605568) in
  let _9 = gc_put64le(b, 1480, 4253239789, 3833794328) in
  let _10 = gc_put64le(b, 1488, 1073741825, 2202585393) in
  let _11 = gc_put64le(b, 1496, 2198799865, 64) in
  let _12 = gc_put64le(b, 1504, 3456404297, 1221232968) in
  let _13 = gc_put64le(b, 1512, 1292223107, 1289094283) in
  let _14 = gc_put64le(b, 1520, 2202583089, 2337080770) in
  let _15 = gc_put64le(b, 1528, 827119108, 3263383744) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc x64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_x64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 76238085, 3224456406) in
  let _1 = gc_put64le(b, 1544, 96633672, 3590622029) in
  let _2 = gc_put64le(b, 1552, 1237332300, 1221526665) in
  let _3 = gc_put64le(b, 1560, 3909206403, 4294967222) in
  let _4 = gc_put64le(b, 1568, 1221144896, 252049795) in
  let _5 = gc_put64le(b, 1576, 36995, 3364440064) in
  let _6 = gc_put64le(b, 1584, 79725384, 100172616) in
  let _7 = gc_put64le(b, 1592, 295439, 2202533888) in
  let _8 = gc_put64le(b, 1600, 2337080808, 2303248132) in
  let _9 = gc_put64le(b, 1608, 3229829320, 4169353217) in
  let _10 = gc_put64le(b, 1616, 75632389, 1207959552) in
  let _11 = gc_put64le(b, 1624, 1292232835, 1237781643) in
  let _12 = gc_put64le(b, 1632, 1291960769, 2303248433) in
  let _13 = gc_put64le(b, 1640, 76237258, 3224456406) in
  let _14 = gc_put64le(b, 1648, 3590621513, 96633672) in
  let _15 = gc_put64le(b, 1656, 3590622025, 1237332300) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc x64 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_x64_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 1221985417, 1225114243) in
  let _1 = gc_put64le(b, 1672, 1289094283, 2303311921) in
  let _2 = gc_put64le(b, 1680, 2202588676, 2336818626) in
  let _3 = gc_put64le(b, 1688, 827119108, 76106176) in
  let _4 = gc_put64le(b, 1696, 3263383766, 76237061) in
  let _5 = gc_put64le(b, 1704, 3224456406, 3590621513) in
  let _6 = gc_put64le(b, 1712, 96633672, 29459272) in
  let _7 = gc_put64le(b, 1720, 4294928105, 1183534591) in
  let _8 = gc_put64le(b, 1728, 495798280, 4294965901) in
  let _9 = gc_put64le(b, 1736, 1848479048, 1174405114) in
  let _10 = gc_put64le(b, 1744, 2202650929, 2198804729) in
  let _11 = gc_put64le(b, 1752, 37, 347475778) in
  let _12 = gc_put64le(b, 1760, 344673547, 3054453462) in
  let _13 = gc_put64le(b, 1768, 1275071820, 3544760457) in
  let _14 = gc_put64le(b, 1776, 76106176, 3498659286) in
  let _15 = gc_put64le(b, 1784, 29459273, 4294955497) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc x64 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_x64_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 3375449599, 435782473) in
  let _1 = gc_put64le(b, 1800, 9208591, 826277888) in
  let _2 = gc_put64le(b, 1808, 4186130633, 394465029) in
  let _3 = gc_put64le(b, 1816, 1275068416, 21547657) in
  let _4 = gc_put64le(b, 1824, 76237258, 76106198) in
  let _5 = gc_put64le(b, 1832, 3246606543, 4292864257) in
  let _6 = gc_put64le(b, 1840, 826343423, 4186130633) in
  let _7 = gc_put64le(b, 1848, 1384320773, 1291845632) in
  let _8 = gc_put64le(b, 1856, 1221526667, 2202585225) in
  let _9 = gc_put64le(b, 1864, 2202534336, 2182022648) in
  let _10 = gc_put64le(b, 1872, 4, 99124040) in
  let _11 = gc_put64le(b, 1880, 3340012365, 1221785417) in
  let _12 = gc_put64le(b, 1888, 2202585225, 2202534592) in
  let _13 = gc_put64le(b, 1896, 2182022648, 4) in
  let _14 = gc_put64le(b, 1904, 99124040, 3340536653) in
  let _15 = gc_put64le(b, 1912, 1306141005, 2303512625) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc x64 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_x64_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 3389081802, 3590621517) in
  let _1 = gc_put64le(b, 1928, 29459272, 4294943977) in
  let _2 = gc_put64le(b, 1936, 3246606847, 4285196549) in
  let _3 = gc_put64le(b, 1944, 2370371583, 4294499357) in
  let _4 = gc_put64le(b, 1952, 76237567, 109792747) in
  let _5 = gc_put64le(b, 1960, 1304441161, 2202601097) in
  let _6 = gc_put64le(b, 1968, 317260229, 1107296254) in
  let _7 = gc_put64le(b, 1976, 1096696159, 3277544797) in
  let _8 = gc_put64le(b, 1984, 1430345043, 1463899713) in
  let _9 = gc_put64le(b, 1992, 1224444232, 2303325577) in
  let _10 = gc_put64le(b, 2000, 3465103829, 1103595853) in
  let _11 = gc_put64le(b, 2008, 3884534865, 13075272) in
  let _12 = gc_put64le(b, 2016, 13154880, 2749890560) in
  let _13 = gc_put64le(b, 2024, 1308622845, 2182086201) in
  let _14 = gc_put64le(b, 2032, 55, 1288253760) in
  let _15 = gc_put64le(b, 2040, 2198862137, 27) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc x64 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_x64_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 1152782145, 255918093) in
  let _1 = gc_put64le(b, 2056, 1208751286, 2286010929) in
  let _2 = gc_put64le(b, 2064, 2202536980, 3706257857) in
  let _3 = gc_put64le(b, 2072, 3909091327, 4294966669) in
  let _4 = gc_put64le(b, 2080, 1308426573, 3236560425) in
  let _5 = gc_put64le(b, 2088, 1090519039, 961333553) in
  let _6 = gc_put64le(b, 2096, 461574129, 1090519040) in
  let _7 = gc_put64le(b, 2104, 222606863, 3054452992) in
  let _8 = gc_put64le(b, 2112, 826805268, 344474050) in
  let _9 = gc_put64le(b, 2120, 3246606348, 4292667649) in
  let _10 = gc_put64le(b, 2128, 1497497599, 347475779) in
  let _11 = gc_put64le(b, 2136, 3392228404, 873760835) in
  let _12 = gc_put64le(b, 2144, 1224313164, 1090644355) in
  let _13 = gc_put64le(b, 2152, 202683919, 2163376456) in
  let _14 = gc_put64le(b, 2160, 1090519040, 3893105800) in
  let _15 = gc_put64le(b, 2168, 4294966577, 16614216) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 4686863, 2303262720) in
  let _1 = gc_put64le(b, 2184, 4164505064, 230927) in
  let _2 = gc_put64le(b, 2192, 2303524864, 3375448312) in
  let _3 = gc_put64le(b, 2200, 264321356, 4739) in
  let _4 = gc_put64le(b, 2208, 3054452992, 2285898756) in
  let _5 = gc_put64le(b, 2216, 2202536708, 3857252801) in
  let _6 = gc_put64le(b, 2224, 1291845631, 692896513) in
  let _7 = gc_put64le(b, 2232, 4253239493, 176426752) in
  let _8 = gc_put64le(b, 2240, 3892314112, 4294966501) in
  let _9 = gc_put64le(b, 2248, 4294946793, 1096761855) in
  let _10 = gc_put64le(b, 2256, 1566392670, 1431552859) in
  let _11 = gc_put64le(b, 2264, 1447122241, 2303285057) in
  let _12 = gc_put64le(b, 2272, 1032670462, 4294965381) in
  let _13 = gc_put64le(b, 2280, 113985, 3141533696) in
  let _14 = gc_put64le(b, 2288, 128, 50037576) in
  let _15 = gc_put64le(b, 2296, 10715663, 826277888) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 4253108461, 256) in
  let _1 = gc_put64le(b, 2312, 9077519, 2336686080) in
  let _2 = gc_put64le(b, 2320, 2202644228, 2303263173) in
  let _3 = gc_put64le(b, 2328, 3934865897, 1306132809) in
  let _4 = gc_put64le(b, 2336, 2198851897, 101) in
  let _5 = gc_put64le(b, 2344, 1221167436, 2336348417) in
  let _6 = gc_put64le(b, 2352, 256478724, 826327215) in
  let _7 = gc_put64le(b, 2360, 29049298, 1224736781) in
  let _8 = gc_put64le(b, 2368, 2303259639, 881542096) in
  let _9 = gc_put64le(b, 2376, 4152969358, 29851976) in
  let _10 = gc_put64le(b, 2384, 1207959565, 1213253417) in
  let _11 = gc_put64le(b, 2392, 826341513, 29049298) in
  let _12 = gc_put64le(b, 2400, 1224736781, 2303259639) in
  let _13 = gc_put64le(b, 2408, 76104144, 21518478) in
  let _14 = gc_put64le(b, 2416, 3526443248, 218217281) in
  let _15 = gc_put64le(b, 2424, 4148756480, 3498658035) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 2382661955, 29459273) in
  let _1 = gc_put64le(b, 2440, 4294939369, 3707848959) in
  let _2 = gc_put64le(b, 2448, 3923575112, 4294967145) in
  let _3 = gc_put64le(b, 2456, 32227656, 4294923241) in
  let _4 = gc_put64le(b, 2464, 1096761855, 1566392670) in
  let _5 = gc_put64le(b, 2472, 1431552859, 1447122241) in
  let _6 = gc_put64le(b, 2480, 2303285057, 1032670462) in
  let _7 = gc_put64le(b, 2488, 4294965169, 8371521) in
  let _8 = gc_put64le(b, 2496, 3141533696, 2) in
  let _9 = gc_put64le(b, 2504, 2163966280, 251658240) in
  let _10 = gc_put64le(b, 2512, 37511, 3979427840) in
  let _11 = gc_put64le(b, 2520, 16613704, 251658241) in
  let _12 = gc_put64le(b, 2528, 31107, 76236544) in
  let _13 = gc_put64le(b, 2536, 3984804271, 3918088449) in
  let _14 = gc_put64le(b, 2544, 1240107337, 961403393) in
  let _15 = gc_put64le(b, 2552, 1417875409, 1275068416) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 21547401, 881542105) in
  let _1 = gc_put64le(b, 2568, 1015759246, 4035528846) in
  let _2 = gc_put64le(b, 2576, 1089995080, 3141653041) in
  let _3 = gc_put64le(b, 2584, 3329, 1223948105) in
  let _4 = gc_put64le(b, 2592, 2302922889, 2303233540) in
  let _5 = gc_put64le(b, 2600, 3229698296, 3329) in
  let _6 = gc_put64le(b, 2608, 1240475976, 1086369551) in
  let _7 = gc_put64le(b, 2616, 3141653041, 3329) in
  let _8 = gc_put64le(b, 2624, 1223948105, 2302791817) in
  let _9 = gc_put64le(b, 2632, 2202635780, 2749956545) in
  let _10 = gc_put64le(b, 2640, 1224736767, 21552385) in
  let _11 = gc_put64le(b, 2648, 4286245341, 3242786815) in
  let _12 = gc_put64le(b, 2656, 1642660323, 1090519039) in
  let _13 = gc_put64le(b, 2664, 3091319089, 3303) in
  let _14 = gc_put64le(b, 2672, 16351560, 251658241) in
  let _15 = gc_put64le(b, 2680, 9347, 76235008) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 2937014670, 3526443200) in
  let _1 = gc_put64le(b, 2696, 218217281, 4148756480) in
  let _2 = gc_put64le(b, 2704, 3498658035, 2382661953) in
  let _3 = gc_put64le(b, 2712, 29459272, 4294954985) in
  let _4 = gc_put64le(b, 2720, 1096761855, 1566392670) in
  let _5 = gc_put64le(b, 2728, 1431552859, 1447122241) in
  let _6 = gc_put64le(b, 2736, 2303285057, 4136192509) in
  let _7 = gc_put64le(b, 2744, 1222084937, 4171963789) in
  let _8 = gc_put64le(b, 2752, 826343423, 4185999561) in
  let _9 = gc_put64le(b, 2760, 128, 9863951) in
  let _10 = gc_put64le(b, 2768, 2303197184, 3854649549) in
  let _11 = gc_put64le(b, 2776, 76236033, 210453934) in
  let _12 = gc_put64le(b, 2784, 3230223535, 3249475401) in
  let _13 = gc_put64le(b, 2792, 3934865744, 29524809) in
  let _14 = gc_put64le(b, 2800, 2516880199, 2534181703) in
  let _15 = gc_put64le(b, 2808, 1237354828, 1153543951) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 1233849483, 1103212303) in
  let _1 = gc_put64le(b, 2824, 3355528281, 2907474757) in
  let _2 = gc_put64le(b, 2832, 3355528192, 1104294208) in
  let _3 = gc_put64le(b, 2840, 852411, 4093069568) in
  let _4 = gc_put64le(b, 2848, 1104185672, 11355273) in
  let _5 = gc_put64le(b, 2856, 2919533381, 2534181703) in
  let _6 = gc_put64le(b, 2864, 3249475405, 2516880195) in
  let _7 = gc_put64le(b, 2872, 2936834885, 3249475401) in
  let _8 = gc_put64le(b, 2880, 1203765580, 9784459) in
  let _9 = gc_put64le(b, 2888, 1086849356, 3141653041) in
  let _10 = gc_put64le(b, 2896, 3329, 1223948105) in
  let _11 = gc_put64le(b, 2904, 2302922889, 1207997764) in
  let _12 = gc_put64le(b, 2912, 3909206403, 4294967133) in
  let _13 = gc_put64le(b, 2920, 1581342529, 1532845377) in
  let _14 = gc_put64le(b, 2928, 3515435459, 1221144896) in
  let _15 = gc_put64le(b, 2936, 16841089, 2198798336) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c23 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c23(b:int) -> int =
  let _0 = gc_put64le(b, 2944, 39, 2382662464) in
  let _1 = gc_put64le(b, 2952, 2298776389, 1086325068) in
  let _2 = gc_put64le(b, 2960, 3141653041, 3329) in
  let _3 = gc_put64le(b, 2968, 1223948105, 2302726281) in
  let _4 = gc_put64le(b, 2976, 2202570500, 3437822401) in
  let _5 = gc_put64le(b, 2984, 3288334335, 1087473993) in
  let _6 = gc_put64le(b, 2992, 2169030961, 65785) in
  let _7 = gc_put64le(b, 3000, 780340992, 1073741824) in
  let _8 = gc_put64le(b, 3008, 1217266827, 218218625) in
  let _9 = gc_put64le(b, 3016, 2336555008, 692881668) in
  let _10 = gc_put64le(b, 3024, 3526443200, 218217281) in
  let _11 = gc_put64le(b, 3032, 4148756480, 3498658035) in
  let _12 = gc_put64le(b, 3040, 2399439168, 29459272) in
  let _13 = gc_put64le(b, 3048, 4294952425, 1431553023) in
  let _14 = gc_put64le(b, 3056, 1447122241, 1291749705) in
  let _15 = gc_put64le(b, 3064, 2169038729, 131271) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c24 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c24(b:int) -> int =
  let _0 = gc_put64le(b, 3072, 1079071232, 8378) in
  let _1 = gc_put64le(b, 3080, 4183812096, 1515847679) in
  let _2 = gc_put64le(b, 3088, 1223133516, 33605505) in
  let _3 = gc_put64le(b, 3096, 2285895680, 2285903959) in
  let _4 = gc_put64le(b, 3104, 2303467855, 3347138791) in
  let _5 = gc_put64le(b, 3112, 1792, 55098944) in
  let _6 = gc_put64le(b, 3120, 2303459328, 3263252706) in
  let _7 = gc_put64le(b, 3128, 512, 2275648) in
  let _8 = gc_put64le(b, 3136, 3091267584, 168) in
  let _9 = gc_put64le(b, 3144, 2079041, 1843920896) in
  let _10 = gc_put64le(b, 3152, 1308622843, 2169103753) in
  let _11 = gc_put64le(b, 3160, 458949, 3677437952) in
  let _12 = gc_put64le(b, 3168, 1223504192, 16842113) in
  let _13 = gc_put64le(b, 3176, 2198798336, 118) in
  let _14 = gc_put64le(b, 3184, 1152782149, 2202533917) in
  let _15 = gc_put64le(b, 3192, 256180675, 1920182) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c25 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c25(b:int) -> int =
  let _0 = gc_put64le(b, 3200, 29590344, 1421217605) in
  let _1 = gc_put64le(b, 3208, 2202533917, 2303459779) in
  let _2 = gc_put64le(b, 3216, 3766700232, 3770763279) in
  let _3 = gc_put64le(b, 3224, 3221834760, 33063240) in
  let _4 = gc_put64le(b, 3232, 251658253, 2179) in
  let _5 = gc_put64le(b, 3240, 76103936, 3313715374) in
  let _6 = gc_put64le(b, 3248, 4253108225, 256) in
  let _7 = gc_put64le(b, 3256, 2654991, 2303459328) in
  let _8 = gc_put64le(b, 3264, 3904981192, 3804317956) in
  let _9 = gc_put64le(b, 3272, 3490270212, 33063240) in
  let _10 = gc_put64le(b, 3280, 251658253, 4294937219) in
  let _11 = gc_put64le(b, 3288, 76104191, 3313715374) in
  let _12 = gc_put64le(b, 3296, 4286441729, 1581383679) in
  let _13 = gc_put64le(b, 3304, 1532845377, 1430344643) in
  let _14 = gc_put64le(b, 3312, 1291684169, 2169038729) in
  let _15 = gc_put64le(b, 3320, 131271, 3124777472) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c26 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c26(b:int) -> int =
  let _0 = gc_put64le(b, 3328, 32, 4294468840) in
  let _1 = gc_put64le(b, 3336, 2303482623, 3347138791) in
  let _2 = gc_put64le(b, 3344, 512, 542607424) in
  let _3 = gc_put64le(b, 3352, 1223133516, 117491585) in
  let _4 = gc_put64le(b, 3360, 3191865344, 128) in
  let _5 = gc_put64le(b, 3368, 1222805836, 33604225) in
  let _6 = gc_put64le(b, 3376, 3107979264, 33) in
  let _7 = gc_put64le(b, 3384, 8960065, 3108044800) in
  let _8 = gc_put64le(b, 3392, 31, 4294604776) in
  let _9 = gc_put64le(b, 3400, 3817426175, 12812616) in
  let _10 = gc_put64le(b, 3408, 1073741831, 2202585393) in
  let _11 = gc_put64le(b, 3416, 2198814969, 405) in
  let _12 = gc_put64le(b, 3424, 1221232968, 1140974273) in
  let _13 = gc_put64le(b, 3432, 319075855, 29524808) in
  let _14 = gc_put64le(b, 3440, 213258052, 3787540755) in
  let _15 = gc_put64le(b, 3448, 3356052744, 1287752013) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c27 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c27(b:int) -> int =
  let _0 = gc_put64le(b, 3456, 2202585225, 2303525344) in
  let _1 = gc_put64le(b, 3464, 3938535882, 3800254721) in
  let _2 = gc_put64le(b, 3472, 3489745921, 29393224) in
  let _3 = gc_put64le(b, 3480, 1291845645, 3242838665) in
  let _4 = gc_put64le(b, 3488, 2202600170, 692847074) in
  let _5 = gc_put64le(b, 3496, 3397995984, 65716553) in
  let _6 = gc_put64le(b, 3504, 31621961, 1087383884) in
  let _7 = gc_put64le(b, 3512, 3141653041, 3329) in
  let _8 = gc_put64le(b, 3520, 1223948105, 2303250569) in
  let _9 = gc_put64le(b, 3528, 3804317898, 1149845762) in
  let _10 = gc_put64le(b, 3536, 2303525013, 3921758657) in
  let _11 = gc_put64le(b, 3544, 3364441092, 31490888) in
  let _12 = gc_put64le(b, 3552, 1238010189, 1224862401) in
  let _13 = gc_put64le(b, 3560, 1275191939, 2169032705) in
  let _14 = gc_put64le(b, 3568, 852416, 3397995776) in
  let _15 = gc_put64le(b, 3576, 48939337, 31621961) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c28 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c28(b:int) -> int =
  let _0 = gc_put64le(b, 3584, 1305487692, 3242838665) in
  let _1 = gc_put64le(b, 3592, 2202600426, 692847074) in
  let _2 = gc_put64le(b, 3600, 3526443216, 218217281) in
  let _3 = gc_put64le(b, 3608, 4148756480, 3498658035) in
  let _4 = gc_put64le(b, 3616, 1221232968, 1208148673) in
  let _5 = gc_put64le(b, 3624, 1090634371, 9782409) in
  let _6 = gc_put64le(b, 3632, 1237420365, 1275652545) in
  let _7 = gc_put64le(b, 3640, 2202585225, 2303525344) in
  let _8 = gc_put64le(b, 3648, 3938535882, 3800254721) in
  let _9 = gc_put64le(b, 3656, 3489745921, 29393224) in
  let _10 = gc_put64le(b, 3664, 1291845645, 3242838665) in
  let _11 = gc_put64le(b, 3672, 2202600170, 692847074) in
  let _12 = gc_put64le(b, 3680, 3397995984, 65716553) in
  let _13 = gc_put64le(b, 3688, 31621961, 1087383884) in
  let _14 = gc_put64le(b, 3696, 3141653041, 3329) in
  let _15 = gc_put64le(b, 3704, 1223948105, 2303250569) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c29 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c29(b:int) -> int =
  let _0 = gc_put64le(b, 3712, 3804317898, 3263383554) in
  let _1 = gc_put64le(b, 3720, 1149845762, 2303525013) in
  let _2 = gc_put64le(b, 3728, 3921758657, 3364441100) in
  let _3 = gc_put64le(b, 3736, 31490888, 1238010189) in
  let _4 = gc_put64le(b, 3744, 1224862401, 1275191939) in
  let _5 = gc_put64le(b, 3752, 2169032705, 852416) in
  let _6 = gc_put64le(b, 3760, 3397995776, 48939337) in
  let _7 = gc_put64le(b, 3768, 31621961, 1305487692) in
  let _8 = gc_put64le(b, 3776, 3242838665, 2202600426) in
  let _9 = gc_put64le(b, 3784, 692847074, 3526443216) in
  let _10 = gc_put64le(b, 3792, 218217281, 4148756480) in
  let _11 = gc_put64le(b, 3800, 3498658035, 1221232968) in
  let _12 = gc_put64le(b, 3808, 1208148673, 1090765443) in
  let _13 = gc_put64le(b, 3816, 9782409, 29459272) in
  let _14 = gc_put64le(b, 3824, 4294861289, 1532838399) in
  let _15 = gc_put64le(b, 3832, 3375448259, 112705) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c30 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c30(b:int) -> int =
  let _0 = gc_put64le(b, 3840, 1213267968, 3544838537) in
  let _1 = gc_put64le(b, 3848, 2202622432, 2168979944) in
  let _2 = gc_put64le(b, 3856, 65785, 797118208) in
  let _3 = gc_put64le(b, 3864, 1073741824, 1368327307) in
  let _4 = gc_put64le(b, 3872, 1223788872, 1213849811) in
  let _5 = gc_put64le(b, 3880, 109101185, 826277888) in
  let _6 = gc_put64le(b, 3888, 29049298, 1224736781) in
  let _7 = gc_put64le(b, 3896, 558691319, 76103872) in
  let _8 = gc_put64le(b, 3904, 3246606479, 4291094785) in
  let _9 = gc_put64le(b, 3912, 1086586879, 3091319089) in
  let _10 = gc_put64le(b, 3920, 1, 1240566089) in
  let _11 = gc_put64le(b, 3928, 1359079811, 1237944652) in
  let _12 = gc_put64le(b, 3936, 1213849811, 16841089) in
  let _13 = gc_put64le(b, 3944, 2198798336, 38) in
  let _14 = gc_put64le(b, 3952, 2399439680, 218216769) in
  let _15 = gc_put64le(b, 3960, 256442368, 21807535) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c31 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c31(b:int) -> int =
  let _0 = gc_put64le(b, 3968, 2303218112, 3906160881) in
  let _1 = gc_put64le(b, 3976, 76103769, 3246606479) in
  let _2 = gc_put64le(b, 3984, 4291684609, 1405353983) in
  let _3 = gc_put64le(b, 3992, 1096106325, 4253632854) in
  let _4 = gc_put64le(b, 4000, 1224116553, 826659721) in
  let _5 = gc_put64le(b, 4008, 3375449536, 1104294213) in
  let _6 = gc_put64le(b, 4016, 443, 3649652736) in
  let _7 = gc_put64le(b, 4024, 1239667529, 1073867651) in
  let _8 = gc_put64le(b, 4032, 2169040177, 65789) in
  let _9 = gc_put64le(b, 4040, 1015222016, 1090519040) in
  let _10 = gc_put64le(b, 4048, 1286472843, 2303514657) in
  let _11 = gc_put64le(b, 4056, 3771943113, 1237322057) in
  let _12 = gc_put64le(b, 4064, 2202654977, 2182023417) in
  let _13 = gc_put64le(b, 4072, 22, 356812871) in
  let _14 = gc_put64le(b, 4080, 3263383808, 3904981249) in
  let _15 = gc_put64le(b, 4088, 3917695240, 4292929800) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c32 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c32(b:int) -> int =
  let _0 = gc_put64le(b, 4096, 2202599423, 3085500869) in
  let _1 = gc_put64le(b, 4104, 1107296255, 1566392670) in
  let _2 = gc_put64le(b, 4112, 1431552859, 1447122241) in
  let _3 = gc_put64le(b, 4120, 1241352521, 2303260297) in
  let _4 = gc_put64le(b, 4128, 3224454611, 1170813253) in
  let _5 = gc_put64le(b, 4136, 3141653041, 1) in
  let _6 = gc_put64le(b, 4144, 1238993224, 2202657747) in
  let _7 = gc_put64le(b, 4152, 826278379, 4253108461) in
  let _8 = gc_put64le(b, 4160, 256, 4293391) in
  let _9 = gc_put64le(b, 4168, 961085440, 461574105) in
  let _10 = gc_put64le(b, 4176, 1124073472, 369407503) in
  let _11 = gc_put64le(b, 4184, 29524809, 1221167436) in
  let _12 = gc_put64le(b, 4192, 155836627, 3246606784) in
  let _13 = gc_put64le(b, 4200, 4292667656, 2303524863) in
  let _14 = gc_put64le(b, 4208, 3626060992, 2906949953) in
  let _15 = gc_put64le(b, 4216, 3649652736, 1239995209) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c33 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c33(b:int) -> int =
  let _0 = gc_put64le(b, 4224, 2202589481, 3001614789) in
  let _1 = gc_put64le(b, 4232, 1107296255, 1566392670) in
  let _2 = gc_put64le(b, 4240, 1431552859, 1447122241) in
  let _3 = gc_put64le(b, 4248, 2303219521, 3884535038) in
  let _4 = gc_put64le(b, 4256, 13074760, 1073741826) in
  let _5 = gc_put64le(b, 4264, 8378, 4105955328) in
  let _6 = gc_put64le(b, 4272, 2303524863, 3347138791) in
  let _7 = gc_put64le(b, 4280, 512, 243776) in
  let _8 = gc_put64le(b, 4288, 2285895680, 2303467591) in
  let _9 = gc_put64le(b, 4296, 3347138791, 9472) in
  let _10 = gc_put64le(b, 4304, 4243008, 2303459328) in
  let _11 = gc_put64le(b, 4312, 3263252706, 512) in
  let _12 = gc_put64le(b, 4320, 2210112, 3091267584) in
  let _13 = gc_put64le(b, 4328, 72, 440641) in
  let _14 = gc_put64le(b, 4336, 3387424768, 1174405110) in
  let _15 = gc_put64le(b, 4344, 2202660145, 2198799357) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c34 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c34(b:int) -> int =
  let _0 = gc_put64le(b, 4352, 97, 1223657804) in
  let _1 = gc_put64le(b, 4360, 1275783105, 2169038593) in
  let _2 = gc_put64le(b, 4368, 3408071, 3867757568) in
  let _3 = gc_put64le(b, 4376, 549880136, 1275068453) in
  let _4 = gc_put64le(b, 4384, 3898075785, 4294966213) in
  let _5 = gc_put64le(b, 4392, 4155041887, 2303524863) in
  let _6 = gc_put64le(b, 4400, 3888204015, 3875621898) in
  let _7 = gc_put64le(b, 4408, 13074760, 1275068480) in
  let _8 = gc_put64le(b, 4416, 2169038473, 2433222) in
  let _9 = gc_put64le(b, 4424, 3934866432, 63079240) in
  let _10 = gc_put64le(b, 4432, 4221036631, 3898605567) in
  let _11 = gc_put64le(b, 4440, 4294965114, 29721417) in
  let _12 = gc_put64le(b, 4448, 4294940137, 3979429375) in
  let _13 = gc_put64le(b, 4456, 66945865, 16745231) in
  let _14 = gc_put64le(b, 4464, 2303459328, 3347138791) in
  let _15 = gc_put64le(b, 4472, 10240, 67156544) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c35 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c35(b:int) -> int =
  let _0 = gc_put64le(b, 4480, 132644864, 1174405108) in
  let _1 = gc_put64le(b, 4488, 2202662449, 2198799358) in
  let _2 = gc_put64le(b, 4496, 82, 1223133516) in
  let _3 = gc_put64le(b, 4504, 738248577, 2303459328) in
  let _4 = gc_put64le(b, 4512, 3330361574, 9472) in
  let _5 = gc_put64le(b, 4520, 1290963276, 1005119881) in
  let _6 = gc_put64le(b, 4528, 1291845626, 2169038729) in
  let _7 = gc_put64le(b, 4536, 2621639, 3867757568) in
  let _8 = gc_put64le(b, 4544, 13009224, 1275068460) in
  let _9 = gc_put64le(b, 4552, 3242783369, 21760738) in
  let _10 = gc_put64le(b, 4560, 3263252706, 13312) in
  let _11 = gc_put64le(b, 4568, 4294495720, 3330492927) in
  let _12 = gc_put64le(b, 4576, 4288997633, 2303524863) in
  let _13 = gc_put64le(b, 4584, 3347138791, 10240) in
  let _14 = gc_put64le(b, 4592, 1291749704, 3242781321) in
  let _15 = gc_put64le(b, 4600, 21760738, 3263252706) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c36 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c36(b:int) -> int =
  let _0 = gc_put64le(b, 4608, 16384, 4294535400) in
  let _1 = gc_put64le(b, 4616, 4018752767, 25212992) in
  let _2 = gc_put64le(b, 4624, 256376832, 21821615) in
  let _3 = gc_put64le(b, 4632, 3347138791, 2816) in
  let _4 = gc_put64le(b, 4640, 1223067980, 671139457) in
  let _5 = gc_put64le(b, 4648, 3124756480, 12) in
  let _6 = gc_put64le(b, 4656, 4294796008, 4018752767) in
  let _7 = gc_put64le(b, 4664, 25212992, 256376832) in
  let _8 = gc_put64le(b, 4672, 21821615, 3347138791) in
  let _9 = gc_put64le(b, 4680, 4096, 1223592268) in
  let _10 = gc_put64le(b, 4688, 1275782849, 2169038337) in
  let _11 = gc_put64le(b, 4696, 3408070, 213532672) in
  let _12 = gc_put64le(b, 4704, 3892314112, 4294966575) in
  let _13 = gc_put64le(b, 4712, 29721417, 4294899689) in
  let _14 = gc_put64le(b, 4720, 3884535039, 2160558408) in
  let _15 = gc_put64le(b, 4728, 1275068431, 2169038473) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c37 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c37(b:int) -> int =
  let _0 = gc_put64le(b, 4736, 2425030, 549076992) in
  let _1 = gc_put64le(b, 4744, 3892314112, 4294963933) in
  let _2 = gc_put64le(b, 4752, 1581342529, 1532845377) in
  let _3 = gc_put64le(b, 4760, 1096111043, 1096171861) in
  let _4 = gc_put64le(b, 4768, 4220078167, 1391823176) in
  let _5 = gc_put64le(b, 4776, 1171229001, 2202660145) in
  let _6 = gc_put64le(b, 4784, 2198799357, 76) in
  let _7 = gc_put64le(b, 4792, 1223657804, 1275783105) in
  let _8 = gc_put64le(b, 4800, 2169038593, 3408071) in
  let _9 = gc_put64le(b, 4808, 4270410752, 1474988364) in
  let _10 = gc_put64le(b, 4816, 4294580456, 4226310143) in
  let _11 = gc_put64le(b, 4824, 1291845621, 3242782601) in
  let _12 = gc_put64le(b, 4832, 21760743, 3347138791) in
  let _13 = gc_put64le(b, 4840, 16384, 1291749708) in
  let _14 = gc_put64le(b, 4848, 2202593929, 4075291586) in
  let _15 = gc_put64le(b, 4856, 1241513977, 3909207427) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c38 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c38(b:int) -> int =
  let _0 = gc_put64le(b, 4864, 4294967210, 1240281413) in
  let _1 = gc_put64le(b, 4872, 251919747, 59779) in
  let _2 = gc_put64le(b, 4880, 3884534784, 13074760) in
  let _3 = gc_put64le(b, 4888, 1073741864, 262330) in
  let _4 = gc_put64le(b, 4896, 4066961408, 826671103) in
  let _5 = gc_put64le(b, 4904, 4270017014, 1384320771) in
  let _6 = gc_put64le(b, 4912, 1275068416, 2169038729) in
  let _7 = gc_put64le(b, 4920, 2883783, 4001974272) in
  let _8 = gc_put64le(b, 4928, 2160492872, 1275068420) in
  let _9 = gc_put64le(b, 4936, 2303519369, 4171032817) in
  let _10 = gc_put64le(b, 4944, 2303524863, 3347138791) in
  let _11 = gc_put64le(b, 4952, 10240, 1223067980) in
  let _12 = gc_put64le(b, 4960, 738248321, 2303459328) in
  let _13 = gc_put64le(b, 4968, 3804317938, 3791735818) in
  let _14 = gc_put64le(b, 4976, 12747080, 3892314164) in
  let _15 = gc_put64le(b, 4984, 4294965038, 29786953) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c39 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c39(b:int) -> int =
  let _0 = gc_put64le(b, 4992, 4294943977, 3884535039) in
  let _1 = gc_put64le(b, 5000, 13074760, 3892314152) in
  let _2 = gc_put64le(b, 5008, 4294964758, 1223133516) in
  let _3 = gc_put64le(b, 5016, 671139713, 2303197184) in
  let _4 = gc_put64le(b, 5024, 3934866686, 182632776) in
  let _5 = gc_put64le(b, 5032, 1222771020, 1073791617) in
  let _6 = gc_put64le(b, 5040, 3135766528, 1291845623) in
  let _7 = gc_put64le(b, 5048, 2169038729, 2621639) in
  let _8 = gc_put64le(b, 5056, 180240384, 3892314112) in
  let _9 = gc_put64le(b, 5064, 4294966061, 1089440076) in
  let _10 = gc_put64le(b, 5072, 82104, 2937014272) in
  let _11 = gc_put64le(b, 5080, 3741403384, 1223067980) in
  let _12 = gc_put64le(b, 5088, 671139457, 3124756480) in
  let _13 = gc_put64le(b, 5096, 10, 4294682344) in
  let _14 = gc_put64le(b, 5104, 3313715711, 4279101697) in
  let _15 = gc_put64le(b, 5112, 2303524863, 3347138791) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c40 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c40(b:int) -> int =
  let _0 = gc_put64le(b, 5120, 10240, 67156544) in
  let _1 = gc_put64le(b, 5128, 2145910784, 1174405105) in
  let _2 = gc_put64le(b, 5136, 2202662449, 2198799358) in
  let _3 = gc_put64le(b, 5144, 88, 1223133516) in
  let _4 = gc_put64le(b, 5152, 738248577, 2303459328) in
  let _5 = gc_put64le(b, 5160, 2159558902, 1207959553) in
  let _6 = gc_put64le(b, 5168, 1223733007, 3124817409) in
  let _7 = gc_put64le(b, 5176, 12, 4294693352) in
  let _8 = gc_put64le(b, 5184, 3884535039, 13074760) in
  let _9 = gc_put64le(b, 5192, 1275068456, 2169038473) in
  let _10 = gc_put64le(b, 5200, 2883782, 4069084160) in
  let _11 = gc_put64le(b, 5208, 182632776, 1222771020) in
  let _12 = gc_put64le(b, 5216, 872465025, 1072168960) in
  let _13 = gc_put64le(b, 5224, 1241513974, 3909207683) in
  let _14 = gc_put64le(b, 5232, 4294967198, 1223133516) in
  let _15 = gc_put64le(b, 5240, 671139713, 669515776) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c41 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c41(b:int) -> int =
  let _0 = gc_put64le(b, 5248, 1291845621, 2169038729) in
  let _1 = gc_put64le(b, 5256, 2883783, 4270410752) in
  let _2 = gc_put64le(b, 5264, 440896, 1390936064) in
  let _3 = gc_put64le(b, 5272, 1291845624, 2169038729) in
  let _4 = gc_put64le(b, 5280, 2621639, 4270409728) in
  let _5 = gc_put64le(b, 5288, 1222805836, 738247297) in
  let _6 = gc_put64le(b, 5296, 3135766528, 1593835510) in
  let _7 = gc_put64le(b, 5304, 1223133516, 805357441) in
  let _8 = gc_put64le(b, 5312, 3124756480, 1) in
  let _9 = gc_put64le(b, 5320, 4294657512, 3884535039) in
  let _10 = gc_put64le(b, 5328, 13074760, 1073741872) in
  let _11 = gc_put64le(b, 5336, 446, 4201244672) in
  let _12 = gc_put64le(b, 5344, 2303524863, 3347138791) in
  let _13 = gc_put64le(b, 5352, 10240, 1291749704) in
  let _14 = gc_put64le(b, 5360, 2169037449, 3145922) in
  let _15 = gc_put64le(b, 5368, 4134791168, 2303524863) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c42 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c42(b:int) -> int =
  let _0 = gc_put64le(b, 5376, 3347138791, 10240) in
  let _1 = gc_put64le(b, 5384, 310848, 3873964032) in
  let _2 = gc_put64le(b, 5392, 1224736761, 2169036681) in
  let _3 = gc_put64le(b, 5400, 245959, 3867757568) in
  let _4 = gc_put64le(b, 5408, 13009224, 1073741864) in
  let _5 = gc_put64le(b, 5416, 1210, 4200982528) in
  let _6 = gc_put64le(b, 5424, 1598160895, 1564565057) in
  let _7 = gc_put64le(b, 5432, 1405311837, 1096106325) in
  let _8 = gc_put64le(b, 5440, 1230455126, 2303262345) in
  let _9 = gc_put64le(b, 5448, 3616098805, 1223133516) in
  let _10 = gc_put64le(b, 5456, 671139713, 3124756480) in
  let _11 = gc_put64le(b, 5464, 1024, 4293930472) in
  let _12 = gc_put64le(b, 5472, 3979429375, 66945865) in
  let _13 = gc_put64le(b, 5480, 10126095, 2303459328) in
  let _14 = gc_put64le(b, 5488, 3347138791, 11264) in
  let _15 = gc_put64le(b, 5496, 1089374540, 82104) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c43 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c43(b:int) -> int =
  let _0 = gc_put64le(b, 5504, 2937014272, 4261498096) in
  let _1 = gc_put64le(b, 5512, 703040, 2145910784) in
  let _2 = gc_put64le(b, 5520, 1291845626, 2169038729) in
  let _3 = gc_put64le(b, 5528, 2883783, 180240384) in
  let _4 = gc_put64le(b, 5536, 3892314112, 4294965667) in
  let _5 = gc_put64le(b, 5544, 1223133516, 738248577) in
  let _6 = gc_put64le(b, 5552, 535298048, 1291845619) in
  let _7 = gc_put64le(b, 5560, 2169038729, 3145927) in
  let _8 = gc_put64le(b, 5568, 4001975296, 25212992) in
  let _9 = gc_put64le(b, 5576, 256376832, 21557423) in
  let _10 = gc_put64le(b, 5584, 213532910, 3892314112) in
  let _11 = gc_put64le(b, 5592, 4294965814, 1223133516) in
  let _12 = gc_put64le(b, 5600, 671139713, 2303459328) in
  let _13 = gc_put64le(b, 5608, 3330361574, 12288) in
  let _14 = gc_put64le(b, 5616, 1222805836, 738247297) in
  let _15 = gc_put64le(b, 5624, 2884108288, 1241513972) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c44 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c44(b:int) -> int =
  let _0 = gc_put64le(b, 5632, 3909207427, 4294967132) in
  let _1 = gc_put64le(b, 5640, 1223133516, 671139713) in
  let _2 = gc_put64le(b, 5648, 2481455104, 1291845619) in
  let _3 = gc_put64le(b, 5656, 2169038729, 2883783) in
  let _4 = gc_put64le(b, 5664, 4270410752, 3234234696) in
  let _5 = gc_put64le(b, 5672, 1073741827, 1210) in
  let _6 = gc_put64le(b, 5680, 4192004096, 2303524863) in
  let _7 = gc_put64le(b, 5688, 3347138791, 11264) in
  let _8 = gc_put64le(b, 5696, 310848, 15204352) in
  let _9 = gc_put64le(b, 5704, 1291845625, 2169038729) in
  let _10 = gc_put64le(b, 5712, 2883783, 4270409728) in
  let _11 = gc_put64le(b, 5720, 1222805836, 671138433) in
  let _12 = gc_put64le(b, 5728, 1172832256, 1291845621) in
  let _13 = gc_put64le(b, 5736, 2169038729, 2883783) in
  let _14 = gc_put64le(b, 5744, 29245440, 3892314112) in
  let _15 = gc_put64le(b, 5752, 4294965373, 1291290956) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c45 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c45(b:int) -> int =
  let _0 = gc_put64le(b, 5760, 2169038473, 2883782) in
  let _1 = gc_put64le(b, 5768, 28983296, 3892314112) in
  let _2 = gc_put64le(b, 5776, 4294965507, 1581342529) in
  let _3 = gc_put64le(b, 5784, 1532845377, 163070147) in
  let _4 = gc_put64le(b, 5792, 1073741824, 3191930673) in
  let _5 = gc_put64le(b, 5800, 32768, 244288) in
  let _6 = gc_put64le(b, 5808, 3124822016, 34) in
  let _7 = gc_put64le(b, 5816, 4294948937, 4294967295) in
  let _8 = gc_put64le(b, 5824, 826671103, 1225068489) in
  let _9 = gc_put64le(b, 5832, 2370618505, 251693) in
  let _10 = gc_put64le(b, 5840, 93145088, 972) in
  let _11 = gc_put64le(b, 5848, 1227918148, 258408067) in
  let _12 = gc_put64le(b, 5856, 2947, 717176832) in
  let _13 = gc_put64le(b, 5864, 3909091328, 939) in
  let _14 = gc_put64le(b, 5872, 4557633, 1207468360) in
  let _15 = gc_put64le(b, 5880, 255083859, 2948) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c46 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c46(b:int) -> int =
  let _0 = gc_put64le(b, 5888, 750731264, 3909091328) in
  let _1 = gc_put64le(b, 5896, 911, 1169559361) in
  let _2 = gc_put64le(b, 5904, 4169353220, 193203968) in
  let _3 = gc_put64le(b, 5912, 1073741824, 11711) in
  let _4 = gc_put64le(b, 5920, 58059008, 255918080) in
  let _5 = gc_put64le(b, 5928, 1208305078, 253819011) in
  let _6 = gc_put64le(b, 5936, 2948, 733954048) in
  let _7 = gc_put64le(b, 5944, 3909091328, 859) in
  let _8 = gc_put64le(b, 5952, 1223657804, 3892758403) in
  let _9 = gc_put64le(b, 5960, 4294965574, 1223133516) in
  let _10 = gc_put64le(b, 5968, 343984001, 2303459328) in
  let _11 = gc_put64le(b, 5976, 3330361574, 2816) in
  let _12 = gc_put64le(b, 5984, 77642304, 48758784) in
  let _13 = gc_put64le(b, 5992, 1291845614, 2169038729) in
  let _14 = gc_put64le(b, 6000, 2457799, 549339136) in
  let _15 = gc_put64le(b, 6008, 1275068416, 2169037449) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c47 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c47(b:int) -> int =
  let _0 = gc_put64le(b, 6016, 721090, 2696495104) in
  let _1 = gc_put64le(b, 6024, 1090519044, 35000) in
  let _2 = gc_put64le(b, 6032, 112804096, 3892314112) in
  let _3 = gc_put64le(b, 6040, 4294963236, 1223133516) in
  let _4 = gc_put64le(b, 6048, 421578625, 2303459328) in
  let _5 = gc_put64le(b, 6056, 3330361574, 9600) in
  let _6 = gc_put64le(b, 6064, 2144832, 3001548800) in
  let _7 = gc_put64le(b, 6072, 1291845613, 2169038729) in
  let _8 = gc_put64le(b, 6080, 1654983, 4001975296) in
  let _9 = gc_put64le(b, 6088, 650543944, 2144832) in
  let _10 = gc_put64le(b, 6096, 2531786752, 1291845613) in
  let _11 = gc_put64le(b, 6104, 2169038729, 131271) in
  let _12 = gc_put64le(b, 6112, 4001975296, 1187414856) in
  let _13 = gc_put64le(b, 6120, 2144832, 2062024704) in
  let _14 = gc_put64le(b, 6128, 1291845613, 2169038729) in
  let _15 = gc_put64le(b, 6136, 139463, 3867757568) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c48 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c48(b:int) -> int =
  let _0 = gc_put64le(b, 6144, 2160492872, 1073741861) in
  let _1 = gc_put64le(b, 6152, 8378, 3982223360) in
  let _2 = gc_put64le(b, 6160, 2303524863, 3347138791) in
  let _3 = gc_put64le(b, 6168, 9472, 4243008) in
  let _4 = gc_put64le(b, 6176, 2303459328, 3263252706) in
  let _5 = gc_put64le(b, 6184, 512, 4241728) in
  let _6 = gc_put64le(b, 6192, 3091267584, 72) in
  let _7 = gc_put64le(b, 6200, 440641, 2112356352) in
  let _8 = gc_put64le(b, 6208, 1291845615, 2169038729) in
  let _9 = gc_put64le(b, 6216, 2359495, 3867757568) in
  let _10 = gc_put64le(b, 6224, 13009224, 1073741861) in
  let _11 = gc_put64le(b, 6232, 8378, 3976980480) in
  let _12 = gc_put64le(b, 6240, 2303524863, 3347138791) in
  let _13 = gc_put64le(b, 6248, 6656, 1223067980) in
  let _14 = gc_put64le(b, 6256, 184600193, 2303459328) in
  let _15 = gc_put64le(b, 6264, 3263383786, 3783871558) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c49 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c49(b:int) -> int =
  let _0 = gc_put64le(b, 6272, 549552456, 3892314149) in
  let _1 = gc_put64le(b, 6280, 4294965773, 268799304) in
  let _2 = gc_put64le(b, 6288, 1073741826, 1208006159) in
  let _3 = gc_put64le(b, 6296, 251721859, 5508) in
  let _4 = gc_put64le(b, 6304, 3884534784, 13074760) in
  let _5 = gc_put64le(b, 6312, 1073741850, 1208989199) in
  let _6 = gc_put64le(b, 6320, 1073869187, 2303463304) in
  let _7 = gc_put64le(b, 6328, 3347138791, 9408) in
  let _8 = gc_put64le(b, 6336, 1223067980, 268486273) in
  let _9 = gc_put64le(b, 6344, 2303459328, 3263252706) in
  let _10 = gc_put64le(b, 6352, 6656, 4294730472) in
  let _11 = gc_put64le(b, 6360, 3884535039, 13074760) in
  let _12 = gc_put64le(b, 6368, 1275068418, 2169038473) in
  let _13 = gc_put64le(b, 6376, 2408646, 549076992) in
  let _14 = gc_put64le(b, 6384, 3892314112, 4294962293) in
  let _15 = gc_put64le(b, 6392, 1223133516, 35702657) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c50 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c50(b:int) -> int =
  let _0 = gc_put64le(b, 6400, 2303459328, 3330361574) in
  let _1 = gc_put64le(b, 6408, 6432, 2144832) in
  let _2 = gc_put64le(b, 6416, 1458044928, 1291845612) in
  let _3 = gc_put64le(b, 6424, 2169038729, 2425031) in
  let _4 = gc_put64le(b, 6432, 1086210048, 1275068416) in
  let _5 = gc_put64le(b, 6440, 2169037449, 131266) in
  let _6 = gc_put64le(b, 6448, 1085882368, 1090519040) in
  let _7 = gc_put64le(b, 6456, 18616, 112804096) in
  let _8 = gc_put64le(b, 6464, 3892314112, 4294962808) in
  let _9 = gc_put64le(b, 6472, 1223133516, 33605505) in
  let _10 = gc_put64le(b, 6480, 2303459328, 3330361574) in
  let _11 = gc_put64le(b, 6488, 6464, 2144832) in
  let _12 = gc_put64le(b, 6496, 115867648, 1291845612) in
  let _13 = gc_put64le(b, 6504, 2169038729, 139463) in
  let _14 = gc_put64le(b, 6512, 3867757568, 13009224) in
  let _15 = gc_put64le(b, 6520, 1073741850, 278714) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c51 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c51(b:int) -> int =
  let _0 = gc_put64le(b, 6528, 3957843968, 2303524863) in
  let _1 = gc_put64le(b, 6536, 3347138791, 9344) in
  let _2 = gc_put64le(b, 6544, 2145856, 2303459328) in
  let _3 = gc_put64le(b, 6552, 3263252706, 512) in
  let _4 = gc_put64le(b, 6560, 73447744, 3091267584) in
  let _5 = gc_put64le(b, 6568, 136, 2079041) in
  let _6 = gc_put64le(b, 6576, 166199296, 1291845614) in
  let _7 = gc_put64le(b, 6584, 2169038729, 2031815) in
  let _8 = gc_put64le(b, 6592, 3867757568, 2160492872) in
  let _9 = gc_put64le(b, 6600, 1275068436, 2169037449) in
  let _10 = gc_put64le(b, 6608, 2408642, 3783871488) in
  let _11 = gc_put64le(b, 6616, 549552456, 3892314149) in
  let _12 = gc_put64le(b, 6624, 4294965429, 1086337349) in
  let _13 = gc_put64le(b, 6632, 2303510833, 3330361574) in
  let _14 = gc_put64le(b, 6640, 6656, 1223133516) in
  let _15 = gc_put64le(b, 6648, 520144769, 2168979456) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c52 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c52(b:int) -> int =
  let _0 = gc_put64le(b, 6656, 278777, 428019456) in
  let _1 = gc_put64le(b, 6664, 1073741824, 235189775) in
  let _2 = gc_put64le(b, 6672, 347475776, 3492890639) in
  let _3 = gc_put64le(b, 6680, 1220544841, 3909206403) in
  let _4 = gc_put64le(b, 6688, 4294967258, 16286537) in
  let _5 = gc_put64le(b, 6696, 2589967, 2303459328) in
  let _6 = gc_put64le(b, 6704, 3347138791, 9280) in
  let _7 = gc_put64le(b, 6712, 1223067980, 620807809) in
  let _8 = gc_put64le(b, 6720, 3124756480, 32) in
  let _9 = gc_put64le(b, 6728, 4293599464, 4281419263) in
  let _10 = gc_put64le(b, 6736, 9705, 3884534784) in
  let _11 = gc_put64le(b, 6744, 1086816584, 1275068452) in
  let _12 = gc_put64le(b, 6752, 2169038473, 2392262) in
  let _13 = gc_put64le(b, 6760, 549076992, 3892314112) in
  let _14 = gc_put64le(b, 6768, 4294961913, 2735937) in
  let _15 = gc_put64le(b, 6776, 3091202048, 1) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c53 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c53(b:int) -> int =
  let _0 = gc_put64le(b, 6784, 114496, 2303459328) in
  let _1 = gc_put64le(b, 6792, 3330361574, 9280) in
  let _2 = gc_put64le(b, 6800, 2144832, 84869120) in
  let _3 = gc_put64le(b, 6808, 1090488652, 15544) in
  let _4 = gc_put64le(b, 6816, 331520, 102) in
  let _5 = gc_put64le(b, 6824, 876958535, 571547648) in
  let _6 = gc_put64le(b, 6832, 1716864051, 2862188663) in
  let _7 = gc_put64le(b, 6840, 4007513275, 841027839) in
  let _8 = gc_put64le(b, 6848, 1986352195, 3131676807) in
  let _9 = gc_put64le(b, 6856, 4277001419, 1817518095) in
  let _10 = gc_put64le(b, 6864, 3367082627, 604894943) in
  let _11 = gc_put64le(b, 6872, 2154385979, 3703942807) in
  let _12 = gc_put64le(b, 6880, 941689587, 2491246159) in
  let _13 = gc_put64le(b, 6888, 4040802987, 3097042439) in
  let _14 = gc_put64le(b, 6896, 873854679, 2962322003) in
  let _15 = gc_put64le(b, 6904, 739110607, 2827577931) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc x64 c54 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_x64_c54(b:int) -> int =
  let _0 = gc_put64le(b, 6912, 604366535, 2692833859) in
  let _1 = gc_put64le(b, 6920, 486399679, 23099) in
  (_0 + _1) & 0;

/// gs_multiarch_mlkem768_emit: gc build x64 raw [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_build_x64_raw(b:int) -> int =
  let _0 = mmlk_gc_x64_c0(b) in
  let _1 = mmlk_gc_x64_c1(b) in
  let _2 = mmlk_gc_x64_c2(b) in
  let _3 = mmlk_gc_x64_c3(b) in
  let _4 = mmlk_gc_x64_c4(b) in
  let _5 = mmlk_gc_x64_c5(b) in
  let _6 = mmlk_gc_x64_c6(b) in
  let _7 = mmlk_gc_x64_c7(b) in
  let _8 = mmlk_gc_x64_c8(b) in
  let _9 = mmlk_gc_x64_c9(b) in
  let _10 = mmlk_gc_x64_c10(b) in
  let _11 = mmlk_gc_x64_c11(b) in
  let _12 = mmlk_gc_x64_c12(b) in
  let _13 = mlk768_gc_x64_c13(b) in
  let _14 = mlk768_gc_x64_c14(b) in
  let _15 = mlk768_gc_x64_c15(b) in
  let _16 = mlk768_gc_x64_c16(b) in
  let _17 = gc_x64_c17(b) in
  let _18 = gc_x64_c18(b) in
  let _19 = gc_x64_c19(b) in
  let _20 = gc_x64_c20(b) in
  let _21 = gc_x64_c21(b) in
  let _22 = gc_x64_c22(b) in
  let _23 = gc_x64_c23(b) in
  let _24 = gc_x64_c24(b) in
  let _25 = gc_x64_c25(b) in
  let _26 = gc_x64_c26(b) in
  let _27 = gc_x64_c27(b) in
  let _28 = gc_x64_c28(b) in
  let _29 = gc_x64_c29(b) in
  let _30 = gc_x64_c30(b) in
  let _31 = gc_x64_c31(b) in
  let _32 = gc_x64_c32(b) in
  let _33 = gc_x64_c33(b) in
  let _34 = gc_x64_c34(b) in
  let _35 = gc_x64_c35(b) in
  let _36 = gc_x64_c36(b) in
  let _37 = gc_x64_c37(b) in
  let _38 = gc_x64_c38(b) in
  let _39 = gc_x64_c39(b) in
  let _40 = gc_x64_c40(b) in
  let _41 = gc_x64_c41(b) in
  let _42 = gc_x64_c42(b) in
  let _43 = gc_x64_c43(b) in
  let _44 = gc_x64_c44(b) in
  let _45 = gc_x64_c45(b) in
  let _46 = gc_x64_c46(b) in
  let _47 = gc_x64_c47(b) in
  let _48 = gc_x64_c48(b) in
  let _49 = gc_x64_c49(b) in
  let _50 = gc_x64_c50(b) in
  let _51 = gc_x64_c51(b) in
  let _52 = gc_x64_c52(b) in
  let _53 = gc_x64_c53(b) in
  let _54 = gc_x64_c54(b) in
  6926 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35 + _36 + _37 + _38 + _39 + _40 + _41 + _42 + _43 + _44 + _45 + _46 + _47 + _48 + _49 + _50 + _51 + _52 + _53 + _54) & 0);

/// gs_multiarch_mlkem768_emit: mmlk gc build x64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mmlk_gc_build_x64(b:int, m:int) -> int =
  let n = gc_build_x64_raw(b) in
  let _p = mmlk_gc_patch_mode(b, 6824, 6820, 6819, m) in
  n + (_p & 0);

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _1 = gc_put64le(b, 8, 0, 0) in
  let _2 = gc_put64le(b, 16, 11993090, 1) in
  let _3 = gc_put64le(b, 24, 4194424, 0) in
  let _4 = gc_put64le(b, 32, 64, 0) in
  let _5 = gc_put64le(b, 40, 0, 0) in
  let _6 = gc_put64le(b, 48, 0, 3670080) in
  let _7 = gc_put64le(b, 56, 1, 0) in
  let _8 = gc_put64le(b, 64, 1, 7) in
  let _9 = gc_put64le(b, 72, 0, 0) in
  let _10 = gc_put64le(b, 80, 4194304, 0) in
  let _11 = gc_put64le(b, 88, 4194304, 0) in
  let _12 = gc_put64le(b, 96, 6006, 0) in
  let _13 = gc_put64le(b, 104, 10102, 0) in
  let _14 = gc_put64le(b, 112, 4096, 0) in
  let _15 = gc_put64le(b, 120, 335545574, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 1, 0) in
  let _1 = gc_put64le(b, 136, 32898, 0) in
  let _2 = gc_put64le(b, 144, 32906, 2147483648) in
  let _3 = gc_put64le(b, 152, 2147516416, 2147483648) in
  let _4 = gc_put64le(b, 160, 32907, 0) in
  let _5 = gc_put64le(b, 168, 2147483649, 0) in
  let _6 = gc_put64le(b, 176, 2147516545, 2147483648) in
  let _7 = gc_put64le(b, 184, 32777, 2147483648) in
  let _8 = gc_put64le(b, 192, 138, 0) in
  let _9 = gc_put64le(b, 200, 136, 0) in
  let _10 = gc_put64le(b, 208, 2147516425, 0) in
  let _11 = gc_put64le(b, 216, 2147483658, 0) in
  let _12 = gc_put64le(b, 224, 2147516555, 0) in
  let _13 = gc_put64le(b, 232, 139, 2147483648) in
  let _14 = gc_put64le(b, 240, 32905, 2147483648) in
  let _15 = gc_put64le(b, 248, 32771, 2147483648) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 32770, 2147483648) in
  let _1 = gc_put64le(b, 264, 128, 2147483648) in
  let _2 = gc_put64le(b, 272, 32778, 0) in
  let _3 = gc_put64le(b, 280, 2147483658, 2147483648) in
  let _4 = gc_put64le(b, 288, 2147516545, 2147483648) in
  let _5 = gc_put64le(b, 296, 32896, 2147483648) in
  let _6 = gc_put64le(b, 304, 2147483649, 0) in
  let _7 = gc_put64le(b, 312, 2147516424, 2147483648) in
  let _8 = gc_put64le(b, 320, 168166145, 605820175) in
  let _9 = gc_put64le(b, 328, 235026221, 137898267) in
  let _10 = gc_put64le(b, 336, 306064153, 739523879) in
  let _11 = gc_put64le(b, 344, 285935370, 268763922) in
  let _12 = gc_put64le(b, 352, 68687112, 219354895) in
  let _13 = gc_put64le(b, 360, 236192268, 17172758) in
  let _14 = gc_put64le(b, 368, 1, 1729) in
  let _15 = gc_put64le(b, 376, 2580, 3289) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 2642, 630) in
  let _1 = gc_put64le(b, 392, 1897, 848) in
  let _2 = gc_put64le(b, 400, 1062, 1919) in
  let _3 = gc_put64le(b, 408, 193, 797) in
  let _4 = gc_put64le(b, 416, 2786, 3260) in
  let _5 = gc_put64le(b, 424, 569, 1746) in
  let _6 = gc_put64le(b, 432, 296, 2447) in
  let _7 = gc_put64le(b, 440, 1339, 1476) in
  let _8 = gc_put64le(b, 448, 3046, 56) in
  let _9 = gc_put64le(b, 456, 2240, 1333) in
  let _10 = gc_put64le(b, 464, 1426, 2094) in
  let _11 = gc_put64le(b, 472, 535, 2882) in
  let _12 = gc_put64le(b, 480, 2393, 2879) in
  let _13 = gc_put64le(b, 488, 1974, 821) in
  let _14 = gc_put64le(b, 496, 289, 331) in
  let _15 = gc_put64le(b, 504, 3253, 1756) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 1197, 2304) in
  let _1 = gc_put64le(b, 520, 2277, 2055) in
  let _2 = gc_put64le(b, 528, 650, 1977) in
  let _3 = gc_put64le(b, 536, 2513, 632) in
  let _4 = gc_put64le(b, 544, 2865, 33) in
  let _5 = gc_put64le(b, 552, 1320, 1915) in
  let _6 = gc_put64le(b, 560, 2319, 1435) in
  let _7 = gc_put64le(b, 568, 807, 452) in
  let _8 = gc_put64le(b, 576, 1438, 2868) in
  let _9 = gc_put64le(b, 584, 1534, 2402) in
  let _10 = gc_put64le(b, 592, 2647, 2617) in
  let _11 = gc_put64le(b, 600, 1481, 648) in
  let _12 = gc_put64le(b, 608, 2474, 3110) in
  let _13 = gc_put64le(b, 616, 1227, 910) in
  let _14 = gc_put64le(b, 624, 17, 2761) in
  let _15 = gc_put64le(b, 632, 583, 2649) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 1637, 723) in
  let _1 = gc_put64le(b, 648, 2288, 1100) in
  let _2 = gc_put64le(b, 656, 1409, 2662) in
  let _3 = gc_put64le(b, 664, 3281, 233) in
  let _4 = gc_put64le(b, 672, 756, 2156) in
  let _5 = gc_put64le(b, 680, 3015, 3050) in
  let _6 = gc_put64le(b, 688, 1703, 1651) in
  let _7 = gc_put64le(b, 696, 2789, 1789) in
  let _8 = gc_put64le(b, 704, 1847, 952) in
  let _9 = gc_put64le(b, 712, 1461, 2687) in
  let _10 = gc_put64le(b, 720, 939, 2308) in
  let _11 = gc_put64le(b, 728, 2437, 2388) in
  let _12 = gc_put64le(b, 736, 733, 2337) in
  let _13 = gc_put64le(b, 744, 268, 641) in
  let _14 = gc_put64le(b, 752, 1584, 2298) in
  let _15 = gc_put64le(b, 760, 2037, 3220) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 375, 2549) in
  let _1 = gc_put64le(b, 776, 2090, 1645) in
  let _2 = gc_put64le(b, 784, 1063, 319) in
  let _3 = gc_put64le(b, 792, 2773, 757) in
  let _4 = gc_put64le(b, 800, 2099, 561) in
  let _5 = gc_put64le(b, 808, 2466, 2594) in
  let _6 = gc_put64le(b, 816, 2804, 1092) in
  let _7 = gc_put64le(b, 824, 403, 1026) in
  let _8 = gc_put64le(b, 832, 1143, 2150) in
  let _9 = gc_put64le(b, 840, 2775, 886) in
  let _10 = gc_put64le(b, 848, 1722, 1212) in
  let _11 = gc_put64le(b, 856, 1874, 1029) in
  let _12 = gc_put64le(b, 864, 2110, 2935) in
  let _13 = gc_put64le(b, 872, 885, 2154) in
  let _14 = gc_put64le(b, 880, 17, 3312) in
  let _15 = gc_put64le(b, 888, 2761, 568) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 583, 2746) in
  let _1 = gc_put64le(b, 904, 2649, 680) in
  let _2 = gc_put64le(b, 912, 1637, 1692) in
  let _3 = gc_put64le(b, 920, 723, 2606) in
  let _4 = gc_put64le(b, 928, 2288, 1041) in
  let _5 = gc_put64le(b, 936, 1100, 2229) in
  let _6 = gc_put64le(b, 944, 1409, 1920) in
  let _7 = gc_put64le(b, 952, 2662, 667) in
  let _8 = gc_put64le(b, 960, 3281, 48) in
  let _9 = gc_put64le(b, 968, 233, 3096) in
  let _10 = gc_put64le(b, 976, 756, 2573) in
  let _11 = gc_put64le(b, 984, 2156, 1173) in
  let _12 = gc_put64le(b, 992, 3015, 314) in
  let _13 = gc_put64le(b, 1000, 3050, 279) in
  let _14 = gc_put64le(b, 1008, 1703, 1626) in
  let _15 = gc_put64le(b, 1016, 1651, 1678) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 2789, 540) in
  let _1 = gc_put64le(b, 1032, 1789, 1540) in
  let _2 = gc_put64le(b, 1040, 1847, 1482) in
  let _3 = gc_put64le(b, 1048, 952, 2377) in
  let _4 = gc_put64le(b, 1056, 1461, 1868) in
  let _5 = gc_put64le(b, 1064, 2687, 642) in
  let _6 = gc_put64le(b, 1072, 939, 2390) in
  let _7 = gc_put64le(b, 1080, 2308, 1021) in
  let _8 = gc_put64le(b, 1088, 2437, 892) in
  let _9 = gc_put64le(b, 1096, 2388, 941) in
  let _10 = gc_put64le(b, 1104, 733, 2596) in
  let _11 = gc_put64le(b, 1112, 2337, 992) in
  let _12 = gc_put64le(b, 1120, 268, 3061) in
  let _13 = gc_put64le(b, 1128, 641, 2688) in
  let _14 = gc_put64le(b, 1136, 1584, 1745) in
  let _15 = gc_put64le(b, 1144, 2298, 1031) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 2037, 1292) in
  let _1 = gc_put64le(b, 1160, 3220, 109) in
  let _2 = gc_put64le(b, 1168, 375, 2954) in
  let _3 = gc_put64le(b, 1176, 2549, 780) in
  let _4 = gc_put64le(b, 1184, 2090, 1239) in
  let _5 = gc_put64le(b, 1192, 1645, 1684) in
  let _6 = gc_put64le(b, 1200, 1063, 2266) in
  let _7 = gc_put64le(b, 1208, 319, 3010) in
  let _8 = gc_put64le(b, 1216, 2773, 556) in
  let _9 = gc_put64le(b, 1224, 757, 2572) in
  let _10 = gc_put64le(b, 1232, 2099, 1230) in
  let _11 = gc_put64le(b, 1240, 561, 2768) in
  let _12 = gc_put64le(b, 1248, 2466, 863) in
  let _13 = gc_put64le(b, 1256, 2594, 735) in
  let _14 = gc_put64le(b, 1264, 2804, 525) in
  let _15 = gc_put64le(b, 1272, 1092, 2237) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 403, 2926) in
  let _1 = gc_put64le(b, 1288, 1026, 2303) in
  let _2 = gc_put64le(b, 1296, 1143, 2186) in
  let _3 = gc_put64le(b, 1304, 2150, 1179) in
  let _4 = gc_put64le(b, 1312, 2775, 554) in
  let _5 = gc_put64le(b, 1320, 886, 2443) in
  let _6 = gc_put64le(b, 1328, 1722, 1607) in
  let _7 = gc_put64le(b, 1336, 1212, 2117) in
  let _8 = gc_put64le(b, 1344, 1874, 1455) in
  let _9 = gc_put64le(b, 1352, 1029, 2300) in
  let _10 = gc_put64le(b, 1360, 2110, 1219) in
  let _11 = gc_put64le(b, 1368, 2935, 394) in
  let _12 = gc_put64le(b, 1376, 885, 2444) in
  let _13 = gc_put64le(b, 1384, 2154, 1175) in
  let _14 = gc_put64le(b, 1392, 3531603971, 3942776959) in
  let _15 = gc_put64le(b, 1400, 1409286306, 946038820) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 941844484, 2432697443) in
  let _1 = gc_put64le(b, 1416, 402653179, 3596551104) in
  let _2 = gc_put64le(b, 1424, 3531603971, 3531603972) in
  let _3 = gc_put64le(b, 1432, 3942711423, 1409286274) in
  let _4 = gc_put64le(b, 1440, 941844484, 2432697443) in
  let _5 = gc_put64le(b, 1448, 402653180, 3596551104) in
  let _6 = gc_put64le(b, 1456, 2847888371, 2847890421) in
  let _7 = gc_put64le(b, 1464, 2847898615, 2853962739) in
  let _8 = gc_put64le(b, 1472, 2432959380, 285203637) in
  let _9 = gc_put64le(b, 1480, 285203414, 285201847) in
  let _10 = gc_put64le(b, 1488, 3531603983, 4043334143) in
  let _11 = gc_put64le(b, 1496, 1409289698, 3531603971) in
  let _12 = gc_put64le(b, 1504, 4043314303, 1409286690) in
  let _13 = gc_put64le(b, 1512, 4167268964, 2432701541) in
  let _14 = gc_put64le(b, 1520, 4167400038, 3389390980) in
  let _15 = gc_put64le(b, 1528, 2432701605, 4167400038) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 3389390980, 2432701605) in
  let _1 = gc_put64le(b, 1544, 4167400038, 3389390980) in
  let _2 = gc_put64le(b, 1552, 2432701605, 4167400038) in
  let _3 = gc_put64le(b, 1560, 3389390980, 4163074692) in
  let _4 = gc_put64le(b, 1568, 2432697443, 402653167) in
  let _5 = gc_put64le(b, 1576, 3531603971, 4043314303) in
  let _6 = gc_put64le(b, 1584, 1409287298, 2432700516) in
  let _7 = gc_put64le(b, 1592, 4043314335, 1409286211) in
  let _8 = gc_put64le(b, 1600, 3506443396, 4167334534) in
  let _9 = gc_put64le(b, 1608, 2432697444, 4043314335) in
  let _10 = gc_put64le(b, 1616, 1409286211, 3506443396) in
  let _11 = gc_put64le(b, 1624, 4167334535, 2479357159) in
  let _12 = gc_put64le(b, 1632, 3389456582, 2852324325) in
  let _13 = gc_put64le(b, 1640, 4167400036, 3389390980) in
  let _14 = gc_put64le(b, 1648, 4163205732, 2432701605) in
  let _15 = gc_put64le(b, 1656, 4167400036, 3389390980) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 4163205732, 2432701605) in
  let _1 = gc_put64le(b, 1672, 4167400036, 3389390980) in
  let _2 = gc_put64le(b, 1680, 4163205732, 2432701605) in
  let _3 = gc_put64le(b, 1688, 4167400036, 3389390980) in
  let _4 = gc_put64le(b, 1696, 4163205732, 2432701605) in
  let _5 = gc_put64le(b, 1704, 4167400036, 3389390980) in
  let _6 = gc_put64le(b, 1712, 4163205732, 2432701605) in
  let _7 = gc_put64le(b, 1720, 2432697443, 402653148) in
  let _8 = gc_put64le(b, 1728, 4181722726, 3531603977) in
  let _9 = gc_put64le(b, 1736, 4043333951, 1409286466) in
  let _10 = gc_put64le(b, 1744, 946432677, 4167400042) in
  let _11 = gc_put64le(b, 1752, 946432715, 3406496752) in
  let _12 = gc_put64le(b, 1760, 2597334212, 4163205732) in
  let _13 = gc_put64le(b, 1768, 2852783078, 2432697641) in
  let _14 = gc_put64le(b, 1776, 402653174, 3531603977) in
  let _15 = gc_put64le(b, 1784, 4043334975, 1409287170) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 3531603971, 4043314303) in
  let _1 = gc_put64le(b, 1800, 1409286338, 2332229925) in
  let _2 = gc_put64le(b, 1808, 4167400036, 4163074692) in
  let _3 = gc_put64le(b, 1816, 2432697443, 402653178) in
  let _4 = gc_put64le(b, 1824, 3531603971, 4043314303) in
  let _5 = gc_put64le(b, 1832, 1409286754, 4167268998) in
  let _6 = gc_put64le(b, 1840, 2432697444, 4043314335) in
  let _7 = gc_put64le(b, 1848, 1409286211, 3506443396) in
  let _8 = gc_put64le(b, 1856, 4167334535, 2854683623) in
  let _9 = gc_put64le(b, 1864, 2432698468, 4043314335) in
  let _10 = gc_put64le(b, 1872, 1409286211, 3506443396) in
  let _11 = gc_put64le(b, 1880, 4167334536, 2315780327) in
  let _12 = gc_put64le(b, 1888, 3389456582, 2332229925) in
  let _13 = gc_put64le(b, 1896, 4163205734, 2432697443) in
  let _14 = gc_put64le(b, 1904, 402653165, 2432701737) in
  let _15 = gc_put64le(b, 1912, 402653152, 4168055524) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 4181721702, 3389259974) in
  let _1 = gc_put64le(b, 1928, 4177527398, 2432697839) in
  let _2 = gc_put64le(b, 1936, 402653073, 2831252471) in
  let _3 = gc_put64le(b, 1944, 2831244277, 2831242227) in
  let _4 = gc_put64le(b, 1952, 3596551104, 2847888371) in
  let _5 = gc_put64le(b, 1960, 2847890421, 2847892471) in
  let _6 = gc_put64le(b, 1968, 2847898617, 2852127731) in
  let _7 = gc_put64le(b, 1976, 2852193268, 2852258805) in
  let _8 = gc_put64le(b, 1984, 2852324342, 2852389879) in
  let _9 = gc_put64le(b, 1992, 2852455416, 2853962720) in
  let _10 = gc_put64le(b, 2000, 3531610369, 2550136687) in
  let _11 = gc_put64le(b, 2008, 3944153823, 1409286595) in
  let _12 = gc_put64le(b, 2016, 3531603971, 3944153215) in
  let _13 = gc_put64le(b, 2024, 1409286370, 946039460) in
  let _14 = gc_put64le(b, 2032, 946039685, 3389259941) in
  let _15 = gc_put64le(b, 2040, 941845381, 2432697443) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 402653177, 2550136683) in
  let _1 = gc_put64le(b, 2056, 2333541045, 3407282902) in
  let _2 = gc_put64le(b, 2064, 402653170, 3531603971) in
  let _3 = gc_put64le(b, 2072, 3944087679, 1409286370) in
  let _4 = gc_put64le(b, 2080, 946039460, 946039685) in
  let _5 = gc_put64le(b, 2088, 3389259941, 941845381) in
  let _6 = gc_put64le(b, 2096, 2432697443, 402653177) in
  let _7 = gc_put64le(b, 2104, 947284869, 3390570661) in
  let _8 = gc_put64le(b, 2112, 943090565, 3506439907) in
  let _9 = gc_put64le(b, 2120, 946039685, 3531608070) in
  let _10 = gc_put64le(b, 2128, 3389391013, 941845381) in
  let _11 = gc_put64le(b, 2136, 2550136662, 4043309727) in
  let _12 = gc_put64le(b, 2144, 1409286720, 2853438438) in
  let _13 = gc_put64le(b, 2152, 3944153311, 1409286217) in
  let _14 = gc_put64le(b, 2160, 2853635046, 3531603971) in
  let _15 = gc_put64le(b, 2168, 3943039103, 1409286306) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 946039684, 941845092) in
  let _1 = gc_put64le(b, 2184, 2432697443, 402653179) in
  let _2 = gc_put64le(b, 2192, 2332426867, 3406168724) in
  let _3 = gc_put64le(b, 2200, 4043309727, 1409286240) in
  let _4 = gc_put64le(b, 2208, 2550136644, 402653166) in
  let _5 = gc_put64le(b, 2216, 2831252473, 2831246327) in
  let _6 = gc_put64le(b, 2224, 2831244277, 2831242227) in
  let _7 = gc_put64le(b, 2232, 3596551104, 2847888371) in
  let _8 = gc_put64le(b, 2240, 2847890421, 2852127731) in
  let _9 = gc_put64le(b, 2248, 285197652, 3531604021) in
  let _10 = gc_put64le(b, 2256, 3531608086, 4043311839) in
  let _11 = gc_put64le(b, 2264, 1409287267, 3531603971) in
  let _12 = gc_put64le(b, 2272, 4043571327, 1409287106) in
  let _13 = gc_put64le(b, 2280, 3094706824, 2432698037) in
  let _14 = gc_put64le(b, 2288, 2852324329, 2333474922) in
  let _15 = gc_put64le(b, 2296, 3943301439, 1409286818) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 2333475115, 3094051428) in
  let _1 = gc_put64le(b, 2312, 2601024644, 3531710512) in
  let _2 = gc_put64le(b, 2320, 2597324945, 2601554468) in
  let _3 = gc_put64le(b, 2328, 3093920357, 2436105382) in
  let _4 = gc_put64le(b, 2336, 3406037190, 3531710512) in
  let _5 = gc_put64le(b, 2344, 2597325009, 2601556518) in
  let _6 = gc_put64le(b, 2352, 3089857126, 2332295334) in
  let _7 = gc_put64le(b, 2360, 3531710512, 2597325009) in
  let _8 = gc_put64le(b, 2368, 2601556518, 3089726054) in
  let _9 = gc_put64le(b, 2376, 2432697641, 402653163) in
  let _10 = gc_put64le(b, 2384, 2333474915, 2333474915) in
  let _11 = gc_put64le(b, 2392, 402653154, 3544317654) in
  let _12 = gc_put64le(b, 2400, 402653149, 2831244277) in
  let _13 = gc_put64le(b, 2408, 2831242227, 3596551104) in
  let _14 = gc_put64le(b, 2416, 2847888371, 2847890421) in
  let _15 = gc_put64le(b, 2424, 2852127731, 285196212) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 3531608053, 3531604054) in
  let _1 = gc_put64le(b, 2440, 4043440863, 1409287176) in
  let _2 = gc_put64le(b, 2448, 3531603971, 4043571327) in
  let _3 = gc_put64le(b, 2456, 1409287010, 3094706824) in
  let _4 = gc_put64le(b, 2464, 3506439861, 2852324329) in
  let _5 = gc_put64le(b, 2472, 2333474922, 3943301439) in
  let _6 = gc_put64le(b, 2480, 1409286722, 2333475115) in
  let _7 = gc_put64le(b, 2488, 3093920356, 3094051429) in
  let _8 = gc_put64le(b, 2496, 2332360838, 3531710512) in
  let _9 = gc_put64le(b, 2504, 2597325009, 2601556518) in
  let _10 = gc_put64le(b, 2512, 3089726054, 2436105382) in
  let _11 = gc_put64le(b, 2520, 3406037190, 2601024710) in
  let _12 = gc_put64le(b, 2528, 3531710512, 2597325009) in
  let _13 = gc_put64le(b, 2536, 2601556518, 3089857126) in
  let _14 = gc_put64le(b, 2544, 2432697641, 402653166) in
  let _15 = gc_put64le(b, 2552, 2333474915, 2333474915) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 402653157, 3548379862) in
  let _1 = gc_put64le(b, 2568, 402653152, 3531603971) in
  let _2 = gc_put64le(b, 2576, 3531709672, 4043571327) in
  let _3 = gc_put64le(b, 2584, 1409286434, 3093527140) in
  let _4 = gc_put64le(b, 2592, 2601024644, 3531710512) in
  let _5 = gc_put64le(b, 2600, 2597324945, 2601554468) in
  let _6 = gc_put64le(b, 2608, 3089332836, 2432697443) in
  let _7 = gc_put64le(b, 2616, 402653175, 2831244277) in
  let _8 = gc_put64le(b, 2624, 2831242227, 3596551104) in
  let _9 = gc_put64le(b, 2632, 2847888371, 2847890421) in
  let _10 = gc_put64le(b, 2640, 2852127731, 2852193268) in
  let _11 = gc_put64le(b, 2648, 2852258805, 285198518) in
  let _12 = gc_put64le(b, 2656, 3531603971, 4043440255) in
  let _13 = gc_put64le(b, 2664, 1409287074, 3548379236) in
  let _14 = gc_put64le(b, 2672, 2432697477, 3093592710) in
  let _15 = gc_put64le(b, 2680, 3093592743, 3093658248) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 3093658281, 3093527242) in
  let _1 = gc_put64le(b, 2696, 2600959179, 2601090316) in
  let _2 = gc_put64le(b, 2704, 2601155980, 2332819819) in
  let _3 = gc_put64le(b, 2712, 3093592685, 2332885355) in
  let _4 = gc_put64le(b, 2720, 3531710512, 2597325169) in
  let _5 = gc_put64le(b, 2728, 2601561643, 3089398379) in
  let _6 = gc_put64le(b, 2736, 2601090251, 2600959244) in
  let _7 = gc_put64le(b, 2744, 2332819819, 3093658221) in
  let _8 = gc_put64le(b, 2752, 2332885355, 3531710512) in
  let _9 = gc_put64le(b, 2760, 2597325169, 2601561643) in
  let _10 = gc_put64le(b, 2768, 3089463915, 2432697443) in
  let _11 = gc_put64le(b, 2776, 402653155, 2831244277) in
  let _12 = gc_put64le(b, 2784, 2831242227, 3596551104) in
  let _13 = gc_put64le(b, 2792, 3531603971, 4043571327) in
  let _14 = gc_put64le(b, 2800, 1409286466, 3093526564) in
  let _15 = gc_put64le(b, 2808, 3093526597, 2332360836) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc a64 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_a64_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 3531710512, 2597324945) in
  let _1 = gc_put64le(b, 2824, 2601554468, 3089332228) in
  let _2 = gc_put64le(b, 2832, 2432697443, 402653174) in
  let _3 = gc_put64le(b, 2840, 3596551104, 3531603971) in
  let _4 = gc_put64le(b, 2848, 4043571327, 1409286498) in
  let _5 = gc_put64le(b, 2856, 3093526564, 2436105348) in
  let _6 = gc_put64le(b, 2864, 3093526597, 3406102660) in
  let _7 = gc_put64le(b, 2872, 3531710512, 2597324945) in
  let _8 = gc_put64le(b, 2880, 2601554468, 3089332228) in
  let _9 = gc_put64le(b, 2888, 2432697443, 402653173) in
  let _10 = gc_put64le(b, 2896, 3596551104, 2847888371) in
  let _11 = gc_put64le(b, 2904, 2847890421, 2847898615) in
  let _12 = gc_put64le(b, 2912, 2852127731, 2852258804) in
  let _13 = gc_put64le(b, 2920, 2852324341, 2433221504) in
  let _14 = gc_put64le(b, 2928, 3531604994, 2550136447) in
  let _15 = gc_put64le(b, 2936, 2433221504, 956334100) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc a64 c23 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_a64_c23(b:int) -> int =
  let _0 = gc_put64le(b, 2944, 956335125, 2434532224) in
  let _1 = gc_put64le(b, 2952, 3531630849, 2433221506) in
  let _2 = gc_put64le(b, 2960, 3531605059, 3531609348) in
  let _3 = gc_put64le(b, 2968, 3531604965, 2550136578) in
  let _4 = gc_put64le(b, 2976, 2434532244, 3531603989) in
  let _5 = gc_put64le(b, 2984, 3531603990, 4043571935) in
  let _6 = gc_put64le(b, 2992, 1409287010, 947219076) in
  let _7 = gc_put64le(b, 3000, 2432698037, 947219077) in
  let _8 = gc_put64le(b, 3008, 2432698037, 947219078) in
  let _9 = gc_put64le(b, 3016, 2432698037, 3531604455) in
  let _10 = gc_put64le(b, 3024, 2315714728, 3547913480) in
  let _11 = gc_put64le(b, 3032, 2852389128, 3531710505) in
  let _12 = gc_put64le(b, 3040, 3943235871, 1409286242) in
  let _13 = gc_put64le(b, 3048, 3090578024, 2432698070) in
  let _14 = gc_put64le(b, 3056, 4043571935, 1409286466) in
  let _15 = gc_put64le(b, 3064, 3544513704, 3548179654) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc a64 c24 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_a64_c24(b:int) -> int =
  let _0 = gc_put64le(b, 3072, 2852520200, 3531710505) in
  let _1 = gc_put64le(b, 3080, 3943235871, 1426062594) in
  let _2 = gc_put64le(b, 3088, 3090578024, 2432698070) in
  let _3 = gc_put64le(b, 3096, 402653157, 2831252471) in
  let _4 = gc_put64le(b, 3104, 2831244277, 2831242227) in
  let _5 = gc_put64le(b, 3112, 3596551104, 2847888371) in
  let _6 = gc_put64le(b, 3120, 2847898613, 2852127731) in
  let _7 = gc_put64le(b, 3128, 2852258804, 2433221504) in
  let _8 = gc_put64le(b, 3136, 3531604994, 2550136395) in
  let _9 = gc_put64le(b, 3144, 2433221504, 956334100) in
  let _10 = gc_put64le(b, 3152, 2434532224, 3531608065) in
  let _11 = gc_put64le(b, 3160, 2433221506, 3531605027) in
  let _12 = gc_put64le(b, 3168, 3531608324, 3531604965) in
  let _13 = gc_put64le(b, 3176, 2550136527, 2434532244) in
  let _14 = gc_put64le(b, 3184, 3531603971, 4043374719) in
  let _15 = gc_put64le(b, 3192, 1409288738, 3548379236) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c25 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c25(b:int) -> int =
  let _0 = gc_put64le(b, 3200, 946104965, 2432697476) in
  let _1 = gc_put64le(b, 3208, 946104966, 3547913414) in
  let _2 = gc_put64le(b, 3216, 2852520101, 3531604010) in
  let _3 = gc_put64le(b, 3224, 2852455398, 2315911367) in
  let _4 = gc_put64le(b, 3232, 3544317128, 2315911432) in
  let _5 = gc_put64le(b, 3240, 2332557543, 2436105447) in
  let _6 = gc_put64le(b, 3248, 3544382664, 2315911432) in
  let _7 = gc_put64le(b, 3256, 3406299367, 3544448200) in
  let _8 = gc_put64le(b, 3264, 2315911432, 3406299367) in
  let _9 = gc_put64le(b, 3272, 3531710512, 2597325041) in
  let _10 = gc_put64le(b, 3280, 2601557543, 3548312681) in
  let _11 = gc_put64le(b, 3288, 3089726055, 3544513702) in
  let _12 = gc_put64le(b, 3296, 2315911367, 3544317128) in
  let _13 = gc_put64le(b, 3304, 2315911432, 2332557543) in
  let _14 = gc_put64le(b, 3312, 2436105447, 3544382664) in
  let _15 = gc_put64le(b, 3320, 2315911432, 3406299367) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c26 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c26(b:int) -> int =
  let _0 = gc_put64le(b, 3328, 3544448200, 2315911432) in
  let _1 = gc_put64le(b, 3336, 3406299367, 3531710512) in
  let _2 = gc_put64le(b, 3344, 2597325041, 2601557543) in
  let _3 = gc_put64le(b, 3352, 3548312681, 2432697641) in
  let _4 = gc_put64le(b, 3360, 3089726055, 3544775846) in
  let _5 = gc_put64le(b, 3368, 2315911367, 3544317128) in
  let _6 = gc_put64le(b, 3376, 2315911432, 2332557543) in
  let _7 = gc_put64le(b, 3384, 2436105447, 3544382664) in
  let _8 = gc_put64le(b, 3392, 2315911432, 3406299367) in
  let _9 = gc_put64le(b, 3400, 3544448200, 2315911432) in
  let _10 = gc_put64le(b, 3408, 3406299367, 3531710512) in
  let _11 = gc_put64le(b, 3416, 2597325041, 2601557543) in
  let _12 = gc_put64le(b, 3424, 3548312681, 2432698665) in
  let _13 = gc_put64le(b, 3432, 3089726055, 3545037990) in
  let _14 = gc_put64le(b, 3440, 2315911367, 3544317128) in
  let _15 = gc_put64le(b, 3448, 2315911432, 2332557543) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c27 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c27(b:int) -> int =
  let _0 = gc_put64le(b, 3456, 2436105447, 3544382664) in
  let _1 = gc_put64le(b, 3464, 2315911432, 3406299367) in
  let _2 = gc_put64le(b, 3472, 3544448200, 2315911432) in
  let _3 = gc_put64le(b, 3480, 3406299367, 3531710512) in
  let _4 = gc_put64le(b, 3488, 2597325041, 2601557543) in
  let _5 = gc_put64le(b, 3496, 3548312681, 2432699689) in
  let _6 = gc_put64le(b, 3504, 3089726055, 2432697443) in
  let _7 = gc_put64le(b, 3512, 402653103, 2831252469) in
  let _8 = gc_put64le(b, 3520, 2831242227, 3596551104) in
  let _9 = gc_put64le(b, 3528, 3531603971, 3531604004) in
  let _10 = gc_put64le(b, 3536, 2596348036, 3506439300) in
  let _11 = gc_put64le(b, 3544, 4043571327, 1409286466) in
  let _12 = gc_put64le(b, 3552, 3093526533, 2596348069) in
  let _13 = gc_put64le(b, 3560, 2434400421, 3531710512) in
  let _14 = gc_put64le(b, 3568, 2597324965, 2315518117) in
  let _15 = gc_put64le(b, 3576, 3089332229, 2432697443) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c28 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c28(b:int) -> int =
  let _0 = gc_put64le(b, 3584, 402653174, 3596551104) in
  let _1 = gc_put64le(b, 3592, 3531603971, 3506439204) in
  let _2 = gc_put64le(b, 3600, 3531604005, 2596544677) in
  let _3 = gc_put64le(b, 3608, 3531710502, 4043571327) in
  let _4 = gc_put64le(b, 3616, 1409286402, 3093526535) in
  let _5 = gc_put64le(b, 3624, 2600893671, 2332360935) in
  let _6 = gc_put64le(b, 3632, 2596349159, 3089332231) in
  let _7 = gc_put64le(b, 3640, 2432697443, 402653176) in
  let _8 = gc_put64le(b, 3648, 3596551104, 3531603971) in
  let _9 = gc_put64le(b, 3656, 3531603972, 3531603973) in
  let _10 = gc_put64le(b, 3664, 3531604006, 2596413638) in
  let _11 = gc_put64le(b, 3672, 3506439366, 3531603975) in
  let _12 = gc_put64le(b, 3680, 4043571455, 1409286626) in
  let _13 = gc_put64le(b, 3688, 3093788712, 2315649288) in
  let _14 = gc_put64le(b, 3696, 2596544776, 2852651107) in
  let _15 = gc_put64le(b, 3704, 2332164228, 4043317407) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c29 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c29(b:int) -> int =
  let _0 = gc_put64le(b, 3712, 1409286339, 941975555) in
  let _1 = gc_put64le(b, 3720, 2432697509, 3544775779) in
  let _2 = gc_put64le(b, 3728, 3506446468, 402653178) in
  let _3 = gc_put64le(b, 3736, 2432697575, 402653169) in
  let _4 = gc_put64le(b, 3744, 3596551104, 3531603971) in
  let _5 = gc_put64le(b, 3752, 3531603972, 3531603973) in
  let _6 = gc_put64le(b, 3760, 3531604006, 2596413638) in
  let _7 = gc_put64le(b, 3768, 3506439366, 3531603975) in
  let _8 = gc_put64le(b, 3776, 4043571455, 1409286626) in
  let _9 = gc_put64le(b, 3784, 3942776991, 1409286370) in
  let _10 = gc_put64le(b, 3792, 946169896, 2432697509) in
  let _11 = gc_put64le(b, 3800, 2596544776, 2852651107) in
  let _12 = gc_put64le(b, 3808, 2432704644, 402653177) in
  let _13 = gc_put64le(b, 3816, 2315649128, 3089594376) in
  let _14 = gc_put64le(b, 3824, 2596414563, 3405906052) in
  let _15 = gc_put64le(b, 3832, 2432697575, 402653169) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c30 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c30(b:int) -> int =
  let _0 = gc_put64le(b, 3840, 3596551104, 2847888371) in
  let _1 = gc_put64le(b, 3848, 2847898613, 2852127713) in
  let _2 = gc_put64le(b, 3856, 2433221504, 3531604994) in
  let _3 = gc_put64le(b, 3864, 2550136214, 2433221504) in
  let _4 = gc_put64le(b, 3872, 3531604067, 956334083) in
  let _5 = gc_put64le(b, 3880, 2436893568, 2434007040) in
  let _6 = gc_put64le(b, 3888, 3531606017, 2433221506) in
  let _7 = gc_put64le(b, 3896, 3531605027, 3531606276) in
  let _8 = gc_put64le(b, 3904, 3531604165, 2550136344) in
  let _9 = gc_put64le(b, 3912, 3531603987, 4043312767) in
  let _10 = gc_put64le(b, 3920, 1409286914, 3547780725) in
  let _11 = gc_put64le(b, 3928, 2333868725, 2436894389) in
  let _12 = gc_put64le(b, 3936, 2433745589, 2853503968) in
  let _13 = gc_put64le(b, 3944, 2436893569, 2434039841) in
  let _14 = gc_put64le(b, 3952, 2853372898, 2550136622) in
  let _15 = gc_put64le(b, 3960, 2853503968, 2550136400) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c31 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c31(b:int) -> int =
  let _0 = gc_put64le(b, 3968, 3547780725, 2333868725) in
  let _1 = gc_put64le(b, 3976, 2436895413, 2853503968) in
  let _2 = gc_put64le(b, 3984, 2436893569, 2434039841) in
  let _3 = gc_put64le(b, 3992, 2432700002, 2550136612) in
  let _4 = gc_put64le(b, 4000, 2853503968, 2550136390) in
  let _5 = gc_put64le(b, 4008, 2432697971, 402653160) in
  let _6 = gc_put64le(b, 4016, 3531603987, 4043312767) in
  let _7 = gc_put64le(b, 4024, 1409287842, 2436893568) in
  let _8 = gc_put64le(b, 4032, 2434793472, 3531636737) in
  let _9 = gc_put64le(b, 4040, 2550136178, 3531603988) in
  let _10 = gc_put64le(b, 4048, 4043312799, 1409286754) in
  let _11 = gc_put64le(b, 4056, 2436893568, 2435842048) in
  let _12 = gc_put64le(b, 4064, 2436893569, 2434007073) in
  let _13 = gc_put64le(b, 4072, 2853438434, 2853372899) in
  let _14 = gc_put64le(b, 4080, 2550136537, 2436893568) in
  let _15 = gc_put64le(b, 4088, 2434793472, 2436893569) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c32 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c32(b:int) -> int =
  let _0 = gc_put64le(b, 4096, 2435842081, 3547780738) in
  let _1 = gc_put64le(b, 4104, 2333868098, 2436893762) in
  let _2 = gc_put64le(b, 4112, 2433744962, 2550136461) in
  let _3 = gc_put64le(b, 4120, 2432698004, 402653165) in
  let _4 = gc_put64le(b, 4128, 2436893568, 2434793472) in
  let _5 = gc_put64le(b, 4136, 2852127713, 3547780706) in
  let _6 = gc_put64le(b, 4144, 2333868098, 2436894786) in
  let _7 = gc_put64le(b, 4152, 2550136492, 3531616259) in
  let _8 = gc_put64le(b, 4160, 2600697440, 2333868032) in
  let _9 = gc_put64le(b, 4168, 2435579904, 2436893569) in
  let _10 = gc_put64le(b, 4176, 2434793505, 3531604354) in
  let _11 = gc_put64le(b, 4184, 2550136699, 3531616259) in
  let _12 = gc_put64le(b, 4192, 2600697440, 2333868032) in
  let _13 = gc_put64le(b, 4200, 2436891648, 3547780705) in
  let _14 = gc_put64le(b, 4208, 2333868065, 2436893729) in
  let _15 = gc_put64le(b, 4216, 2433744929, 3531604354) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c33 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c33(b:int) -> int =
  let _0 = gc_put64le(b, 4224, 2550136689, 2432697971) in
  let _1 = gc_put64le(b, 4232, 402653131, 2436760448) in
  let _2 = gc_put64le(b, 4240, 2436893569, 2434007073) in
  let _3 = gc_put64le(b, 4248, 3531604994, 2550136117) in
  let _4 = gc_put64le(b, 4256, 2831252469, 2831242227) in
  let _5 = gc_put64le(b, 4264, 3596551104, 2847888371) in
  let _6 = gc_put64le(b, 4272, 2847890421, 2847892471) in
  let _7 = gc_put64le(b, 4280, 2847898617, 2852127733) in
  let _8 = gc_put64le(b, 4288, 2852193270, 2852258807) in
  let _9 = gc_put64le(b, 4296, 2852324344, 3531603987) in
  let _10 = gc_put64le(b, 4304, 4043312767, 1409286786) in
  let _11 = gc_put64le(b, 4312, 3547780729, 2333868857) in
  let _12 = gc_put64le(b, 4320, 2436894521, 2433745721) in
  let _13 = gc_put64le(b, 4328, 2853766112, 2853700577) in
  let _14 = gc_put64le(b, 4336, 2853372898, 2550136526) in
  let _15 = gc_put64le(b, 4344, 2853766112, 2550136304) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c34 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c34(b:int) -> int =
  let _0 = gc_put64le(b, 4352, 3547780729, 2333868857) in
  let _1 = gc_put64le(b, 4360, 2436895545, 2853766112) in
  let _2 = gc_put64le(b, 4368, 2853700577, 2432700002) in
  let _3 = gc_put64le(b, 4376, 2550136517, 2432697971) in
  let _4 = gc_put64le(b, 4384, 402653164, 3531603987) in
  let _5 = gc_put64le(b, 4392, 4043312767, 1409287682) in
  let _6 = gc_put64le(b, 4400, 2436893568, 2434793472) in
  let _7 = gc_put64le(b, 4408, 3531636737, 2550136085) in
  let _8 = gc_put64le(b, 4416, 3531603988, 4043312799) in
  let _9 = gc_put64le(b, 4424, 1409286722, 2436893568) in
  let _10 = gc_put64le(b, 4432, 2435842048, 2433876673) in
  let _11 = gc_put64le(b, 4440, 2853372898, 2853438435) in
  let _12 = gc_put64le(b, 4448, 2550136445, 2436893568) in
  let _13 = gc_put64le(b, 4456, 2434793472, 2436893569) in
  let _14 = gc_put64le(b, 4464, 2435842081, 3547780738) in
  let _15 = gc_put64le(b, 4472, 2333868098, 2436893762) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c35 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c35(b:int) -> int =
  let _0 = gc_put64le(b, 4480, 2433744962, 2550136369) in
  let _1 = gc_put64le(b, 4488, 2432698004, 402653166) in
  let _2 = gc_put64le(b, 4496, 2436893568, 2434793472) in
  let _3 = gc_put64le(b, 4504, 2550136310, 2436893568) in
  let _4 = gc_put64le(b, 4512, 2434793472, 2852127713) in
  let _5 = gc_put64le(b, 4520, 3547780706, 2333868098) in
  let _6 = gc_put64le(b, 4528, 2436894786, 2550136397) in
  let _7 = gc_put64le(b, 4536, 2436893568, 2434793472) in
  let _8 = gc_put64le(b, 4544, 3531604289, 2550136577) in
  let _9 = gc_put64le(b, 4552, 3531614211, 2600697440) in
  let _10 = gc_put64le(b, 4560, 2333409280, 2436893569) in
  let _11 = gc_put64le(b, 4568, 2434793505, 3531604290) in
  let _12 = gc_put64le(b, 4576, 2550136601, 2432697971) in
  let _13 = gc_put64le(b, 4584, 402653136, 2436893568) in
  let _14 = gc_put64le(b, 4592, 2434793472, 3531636737) in
  let _15 = gc_put64le(b, 4600, 2550136038, 3531603988) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c36 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c36(b:int) -> int =
  let _0 = gc_put64le(b, 4608, 4043312799, 1409286754) in
  let _1 = gc_put64le(b, 4616, 2436893568, 2435842048) in
  let _2 = gc_put64le(b, 4624, 3531616259, 2600697473) in
  let _3 = gc_put64le(b, 4632, 2333474849, 3531604354) in
  let _4 = gc_put64le(b, 4640, 2550136609, 2436893568) in
  let _5 = gc_put64le(b, 4648, 2434793472, 2436893569) in
  let _6 = gc_put64le(b, 4656, 2435842081, 3547780738) in
  let _7 = gc_put64le(b, 4664, 2333868098, 2436893762) in
  let _8 = gc_put64le(b, 4672, 2433744962, 2550136321) in
  let _9 = gc_put64le(b, 4680, 2432698004, 402653165) in
  let _10 = gc_put64le(b, 4688, 2436893568, 2434793472) in
  let _11 = gc_put64le(b, 4696, 2550136262, 2436893568) in
  let _12 = gc_put64le(b, 4704, 2435842048, 2853700577) in
  let _13 = gc_put64le(b, 4712, 3531604162, 2550136432) in
  let _14 = gc_put64le(b, 4720, 2436893568, 2434793472) in
  let _15 = gc_put64le(b, 4728, 2852127713, 2436893570) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c37 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c37(b:int) -> int =
  let _0 = gc_put64le(b, 4736, 2435842114, 2550136345) in
  let _1 = gc_put64le(b, 4744, 2436894592, 2853635041) in
  let _2 = gc_put64le(b, 4752, 3531604002, 2550136580) in
  let _3 = gc_put64le(b, 4760, 2436894592, 3531604001) in
  let _4 = gc_put64le(b, 4768, 2550136538, 2436893568) in
  let _5 = gc_put64le(b, 4776, 2434793472, 2852127713) in
  let _6 = gc_put64le(b, 4784, 2436894594, 2550136333) in
  let _7 = gc_put64le(b, 4792, 2436893568, 2434793472) in
  let _8 = gc_put64le(b, 4800, 3531604097, 2550136513) in
  let _9 = gc_put64le(b, 4808, 2433680032, 2436893569) in
  let _10 = gc_put64le(b, 4816, 2434793505, 3531604098) in
  let _11 = gc_put64le(b, 4824, 2550136539, 2831252473) in
  let _12 = gc_put64le(b, 4832, 2831246327, 2831244277) in
  let _13 = gc_put64le(b, 4840, 2831242227, 3596551104) in
  let _14 = gc_put64le(b, 4848, 2847888371, 2847890421) in
  let _15 = gc_put64le(b, 4856, 2847898615, 2852127732) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c38 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c38(b:int) -> int =
  let _0 = gc_put64le(b, 4864, 2852193269, 2852258806) in
  let _1 = gc_put64le(b, 4872, 2436893568, 2434793472) in
  let _2 = gc_put64le(b, 4880, 3531636737, 2550135967) in
  let _3 = gc_put64le(b, 4888, 3531603987, 4043312767) in
  let _4 = gc_put64le(b, 4896, 1409287074, 2436893568) in
  let _5 = gc_put64le(b, 4904, 2435842048, 3531614211) in
  let _6 = gc_put64le(b, 4912, 2600697441, 2333474849) in
  let _7 = gc_put64le(b, 4920, 3531604290, 2550136538) in
  let _8 = gc_put64le(b, 4928, 2436893568, 2435842048) in
  let _9 = gc_put64le(b, 4936, 3531604289, 2550136495) in
  let _10 = gc_put64le(b, 4944, 2436893568, 2435842048) in
  let _11 = gc_put64le(b, 4952, 2550136153, 2436894592) in
  let _12 = gc_put64le(b, 4960, 3531616259, 2600697441) in
  let _13 = gc_put64le(b, 4968, 2333409313, 3531604354) in
  let _14 = gc_put64le(b, 4976, 2550136525, 2436893568) in
  let _15 = gc_put64le(b, 4984, 2434793472, 2436894593) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c39 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c39(b:int) -> int =
  let _0 = gc_put64le(b, 4992, 2436893570, 2435842114) in
  let _1 = gc_put64le(b, 5000, 2550136240, 2432697971) in
  let _2 = gc_put64le(b, 5008, 402653155, 2436893568) in
  let _3 = gc_put64le(b, 5016, 2434793472, 2550136181) in
  let _4 = gc_put64le(b, 5024, 2436893568, 2435842048) in
  let _5 = gc_put64le(b, 5032, 2433680065, 3531604098) in
  let _6 = gc_put64le(b, 5040, 2550136509, 2436893568) in
  let _7 = gc_put64le(b, 5048, 2435842048, 3531604097) in
  let _8 = gc_put64le(b, 5056, 2550136466, 2436893568) in
  let _9 = gc_put64le(b, 5064, 2435842048, 2852127713) in
  let _10 = gc_put64le(b, 5072, 2436893570, 2434793538) in
  let _11 = gc_put64le(b, 5080, 2550136273, 2436893568) in
  let _12 = gc_put64le(b, 5088, 2435842048, 3531604001) in
  let _13 = gc_put64le(b, 5096, 2550136440, 2853438432) in
  let _14 = gc_put64le(b, 5104, 2436893569, 2435842081) in
  let _15 = gc_put64le(b, 5112, 3531604002, 2550136466) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c40 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c40(b:int) -> int =
  let _0 = gc_put64le(b, 5120, 2831252471, 2831244277) in
  let _1 = gc_put64le(b, 5128, 2831242227, 3596551104) in
  let _2 = gc_put64le(b, 5136, 3531611080, 3531603968) in
  let _3 = gc_put64le(b, 5144, 3532652545, 3531604066) in
  let _4 = gc_put64le(b, 5152, 3531605059, 2457862148) in
  let _5 = gc_put64le(b, 5160, 3531603973, 3556769793) in
  let _6 = gc_put64le(b, 5168, 2852127740, 268441338) in
  let _7 = gc_put64le(b, 5176, 268441251, 3107979387) in
  let _8 = gc_put64le(b, 5184, 4043414399, 1409286242) in
  let _9 = gc_put64le(b, 5192, 3531605312, 335544493) in
  let _10 = gc_put64le(b, 5200, 3107980099, 3532286180) in
  let _11 = gc_put64le(b, 5208, 4071000228, 3942908031) in
  let _12 = gc_put64le(b, 5216, 1409286240, 3531605376) in
  let _13 = gc_put64le(b, 5224, 335544486, 960500547) in
  let _14 = gc_put64le(b, 5232, 4043309183, 1409286240) in
  let _15 = gc_put64le(b, 5240, 3531605408, 335544481) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c41 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c41(b:int) -> int =
  let _0 = gc_put64le(b, 5248, 960501571, 4043341951) in
  let _1 = gc_put64le(b, 5256, 1409286240, 3531605344) in
  let _2 = gc_put64le(b, 5264, 335544476, 2432703296) in
  let _3 = gc_put64le(b, 5272, 2550136475, 2436892544) in
  let _4 = gc_put64le(b, 5280, 2433875968, 2435580801) in
  let _5 = gc_put64le(b, 5288, 3531641858, 2550135857) in
  let _6 = gc_put64le(b, 5296, 2436893568, 2434138112) in
  let _7 = gc_put64le(b, 5304, 3531604993, 2435580802) in
  let _8 = gc_put64le(b, 5312, 3531641859, 3531608324) in
  let _9 = gc_put64le(b, 5320, 3531604165, 2550135990) in
  let _10 = gc_put64le(b, 5328, 2436892544, 2435088384) in
  let _11 = gc_put64le(b, 5336, 2436893569, 2434138145) in
  let _12 = gc_put64le(b, 5344, 3531604994, 2550135843) in
  let _13 = gc_put64le(b, 5352, 2436892544, 2435121152) in
  let _14 = gc_put64le(b, 5360, 2432736065, 3531604994) in
  let _15 = gc_put64le(b, 5368, 2550135838, 2433221504) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c42 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c42(b:int) -> int =
  let _0 = gc_put64le(b, 5376, 2432768833, 3531604994) in
  let _1 = gc_put64le(b, 5384, 2550135834, 2433254272) in
  let _2 = gc_put64le(b, 5392, 2436893569, 2434138145) in
  let _3 = gc_put64le(b, 5400, 3531604994, 2550135829) in
  let _4 = gc_put64le(b, 5408, 2436893568, 2434007040) in
  let _5 = gc_put64le(b, 5416, 3531606017, 2433221506) in
  let _6 = gc_put64le(b, 5424, 3531606019, 3531606276) in
  let _7 = gc_put64le(b, 5432, 3531604165, 2550135962) in
  let _8 = gc_put64le(b, 5440, 2436893568, 2433744896) in
  let _9 = gc_put64le(b, 5448, 2436893569, 2434007073) in
  let _10 = gc_put64le(b, 5456, 3531604994, 2550135815) in
  let _11 = gc_put64le(b, 5464, 2436892544, 2435317760) in
  let _12 = gc_put64le(b, 5472, 2435580801, 2432768834) in
  let _13 = gc_put64le(b, 5480, 2436893571, 2434039907) in
  let _14 = gc_put64le(b, 5488, 2550136527, 268438691) in
  let _15 = gc_put64le(b, 5496, 960495715, 4043309183) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c43 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c43(b:int) -> int =
  let _0 = gc_put64le(b, 5504, 1409286368, 2436892548) in
  let _1 = gc_put64le(b, 5512, 2435317892, 960495749) in
  let _2 = gc_put64le(b, 5520, 3531604006, 3389391013) in
  let _3 = gc_put64le(b, 5528, 956301445, 2436893568) in
  let _4 = gc_put64le(b, 5536, 2433941504, 2436892545) in
  let _5 = gc_put64le(b, 5544, 2436892546, 2435317826) in
  let _6 = gc_put64le(b, 5552, 2550136656, 2433221504) in
  let _7 = gc_put64le(b, 5560, 2436893569, 2433941537) in
  let _8 = gc_put64le(b, 5568, 3531604994, 2550135787) in
  let _9 = gc_put64le(b, 5576, 2433254272, 2436892545) in
  let _10 = gc_put64le(b, 5584, 2435088417, 3531604994) in
  let _11 = gc_put64le(b, 5592, 2550135782, 2436893568) in
  let _12 = gc_put64le(b, 5600, 2434007040, 3531606017) in
  let _13 = gc_put64le(b, 5608, 2433221506, 3531606019) in
  let _14 = gc_put64le(b, 5616, 3531606276, 3531604165) in
  let _15 = gc_put64le(b, 5624, 2550135915, 2433221504) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c44 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c44(b:int) -> int =
  let _0 = gc_put64le(b, 5632, 2436892545, 2435121185) in
  let _1 = gc_put64le(b, 5640, 3531604994, 2550135769) in
  let _2 = gc_put64le(b, 5648, 2433254272, 2436892545) in
  let _3 = gc_put64le(b, 5656, 2435317793, 3531638786) in
  let _4 = gc_put64le(b, 5664, 2550135764, 2436893568) in
  let _5 = gc_put64le(b, 5672, 2433875968, 3531604993) in
  let _6 = gc_put64le(b, 5680, 2433221506, 3531639811) in
  let _7 = gc_put64le(b, 5688, 3531608324, 3531604965) in
  let _8 = gc_put64le(b, 5696, 2550135897, 2436892544) in
  let _9 = gc_put64le(b, 5704, 2436628480, 2436892545) in
  let _10 = gc_put64le(b, 5712, 2433876001, 2436893570) in
  let _11 = gc_put64le(b, 5720, 2433941570, 2436893571) in
  let _12 = gc_put64le(b, 5728, 2434039907, 2550136466) in
  let _13 = gc_put64le(b, 5736, 3531603976, 3531603971) in
  let _14 = gc_put64le(b, 5744, 2436892545, 2435317793) in
  let _15 = gc_put64le(b, 5752, 2436892546, 2436628546) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c45 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c45(b:int) -> int =
  let _0 = gc_put64le(b, 5760, 4044423295, 1409286370) in
  let _1 = gc_put64le(b, 5768, 946038820, 946038853) in
  let _2 = gc_put64le(b, 5776, 3389325444, 2852389128) in
  let _3 = gc_put64le(b, 5784, 2432697443, 402653177) in
  let _4 = gc_put64le(b, 5792, 4043309343, 1409286433) in
  let _5 = gc_put64le(b, 5800, 2436893568, 2433810432) in
  let _6 = gc_put64le(b, 5808, 2436893569, 2434007073) in
  let _7 = gc_put64le(b, 5816, 3531604994, 2550135725) in
  let _8 = gc_put64le(b, 5824, 3531603993, 335544328) in
  let _9 = gc_put64le(b, 5832, 2436893568, 2433810432) in
  let _10 = gc_put64le(b, 5840, 2436893569, 2433876001) in
  let _11 = gc_put64le(b, 5848, 3531604994, 2550135717) in
  let _12 = gc_put64le(b, 5856, 3531605305, 3531606024) in
  let _13 = gc_put64le(b, 5864, 3531604000, 2436893569) in
  let _14 = gc_put64le(b, 5872, 2433810465, 3531604994) in
  let _15 = gc_put64le(b, 5880, 3556769793, 2853766112) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: gc a64 c46 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_a64_c46(b:int) -> int =
  let _0 = gc_put64le(b, 5888, 3531606952, 3556769793) in
  let _1 = gc_put64le(b, 5896, 0, 102) in
  let _2 = gc_put64le(b, 5904, 876958535, 571547648) in
  let _3 = gc_put64le(b, 5912, 1716864051, 2862188663) in
  let _4 = gc_put64le(b, 5920, 4007513275, 841027839) in
  let _5 = gc_put64le(b, 5928, 1986352195, 3131676807) in
  let _6 = gc_put64le(b, 5936, 4277001419, 1817518095) in
  let _7 = gc_put64le(b, 5944, 3367082627, 604894943) in
  let _8 = gc_put64le(b, 5952, 2154385979, 3703942807) in
  let _9 = gc_put64le(b, 5960, 941689587, 2491246159) in
  let _10 = gc_put64le(b, 5968, 4040802987, 3097042439) in
  let _11 = gc_put64le(b, 5976, 873854679, 2962322003) in
  let _12 = gc_put64le(b, 5984, 739110607, 2827577931) in
  let _13 = gc_put64le(b, 5992, 604366535, 2692833859) in
  let _14 = gc_put64le(b, 6000, 486399679, 23099) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0;

/// gs_multiarch_mlkem768_emit: gc build a64 raw [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_build_a64_raw(b:int) -> int =
  let _0 = mmlk_gc_a64_c0(b) in
  let _1 = mmlk_gc_a64_c1(b) in
  let _2 = mmlk_gc_a64_c2(b) in
  let _3 = mmlk_gc_a64_c3(b) in
  let _4 = mmlk_gc_a64_c4(b) in
  let _5 = mmlk_gc_a64_c5(b) in
  let _6 = mmlk_gc_a64_c6(b) in
  let _7 = mmlk_gc_a64_c7(b) in
  let _8 = mmlk_gc_a64_c8(b) in
  let _9 = mmlk_gc_a64_c9(b) in
  let _10 = mmlk_gc_a64_c10(b) in
  let _11 = mmlk_gc_a64_c11(b) in
  let _12 = mmlk_gc_a64_c12(b) in
  let _13 = mmlk_gc_a64_c13(b) in
  let _14 = mmlk_gc_a64_c14(b) in
  let _15 = mmlk_gc_a64_c15(b) in
  let _16 = mmlk_gc_a64_c16(b) in
  let _17 = mmlk_gc_a64_c17(b) in
  let _18 = mmlk_gc_a64_c18(b) in
  let _19 = mmlk_gc_a64_c19(b) in
  let _20 = mmlk_gc_a64_c20(b) in
  let _21 = mmlk_gc_a64_c21(b) in
  let _22 = mmlk_gc_a64_c22(b) in
  let _23 = mlk768_gc_a64_c23(b) in
  let _24 = mlk768_gc_a64_c24(b) in
  let _25 = gc_a64_c25(b) in
  let _26 = gc_a64_c26(b) in
  let _27 = gc_a64_c27(b) in
  let _28 = gc_a64_c28(b) in
  let _29 = gc_a64_c29(b) in
  let _30 = gc_a64_c30(b) in
  let _31 = gc_a64_c31(b) in
  let _32 = gc_a64_c32(b) in
  let _33 = gc_a64_c33(b) in
  let _34 = gc_a64_c34(b) in
  let _35 = gc_a64_c35(b) in
  let _36 = gc_a64_c36(b) in
  let _37 = gc_a64_c37(b) in
  let _38 = gc_a64_c38(b) in
  let _39 = gc_a64_c39(b) in
  let _40 = gc_a64_c40(b) in
  let _41 = gc_a64_c41(b) in
  let _42 = gc_a64_c42(b) in
  let _43 = gc_a64_c43(b) in
  let _44 = gc_a64_c44(b) in
  let _45 = gc_a64_c45(b) in
  let _46 = gc_a64_c46(b) in
  6006 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35 + _36 + _37 + _38 + _39 + _40 + _41 + _42 + _43 + _44 + _45 + _46) & 0);

/// gs_multiarch_mlkem768_emit: mmlk gc build a64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mmlk_gc_build_a64(b:int, m:int) -> int =
  let n = gc_build_a64_raw(b) in
  let _p = mmlk_gc_patch_mode(b, 5904, 5900, 5896, m) in
  n + (_p & 0);

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1836278016, 1) in
  let _1 = gc_put64le(b, 8, 1611082753, 2139062019) in
  let _2 = gc_put64le(b, 16, 2130862080, 6291583) in
  let _3 = gc_put64le(b, 24, 2131124224, 2139062143) in
  let _4 = gc_put64le(b, 32, 23068799, 73400447) in
  let _5 = gc_put64le(b, 40, 2139062143, 2131058688) in
  let _6 = gc_put64le(b, 48, 2139062143, 335773441) in
  let _7 = gc_put64le(b, 56, 33619987, 263171) in
  let _8 = gc_put64le(b, 64, 327680, 257) in
  let _9 = gc_put64le(b, 72, 100664580, 66309) in
  let _10 = gc_put64le(b, 80, 35784450, 1835363590) in
  let _11 = gc_put64le(b, 88, 41513583, 1819088128) in
  let _12 = gc_put64le(b, 96, 929916267, 1717516342) in
  let _13 = gc_put64le(b, 104, 1701667186, 1919252063) in
  let _14 = gc_put64le(b, 112, 7956073, 533006866) in
  let _15 = gc_put64le(b, 120, 16854547, 553664895) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 54526467, 537075776) in
  let _1 = gc_put64le(b, 136, 17649410, 52428832) in
  let _2 = gc_put64le(b, 144, 536944746, 2976259) in
  let _3 = gc_put64le(b, 152, 14848, 21037856) in
  let _4 = gc_put64le(b, 160, 201531754, 185273088) in
  let _5 = gc_put64le(b, 168, 2130772264, 35717185) in
  let _6 = gc_put64le(b, 176, 1073954818, 18874912) in
  let _7 = gc_put64le(b, 184, 536939855, 1778524160) in
  let _8 = gc_put64le(b, 192, 3801153, 1090658304) in
  let _9 = gc_put64le(b, 200, 35744257, 185270284) in
  let _10 = gc_put64le(b, 208, 50653963, 2114092804) in
  let _11 = gc_put64le(b, 216, 4292353, 1073872929) in
  let _12 = gc_put64le(b, 224, 2113539, 223287361) in
  let _13 = gc_put64le(b, 232, 553664769, 54526465) in
  let _14 = gc_put64le(b, 240, 1090592832, 17649413) in
  let _15 = gc_put64le(b, 248, 76709953, 54591776) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 2151770740, 18875536) in
  let _1 = gc_put64le(b, 264, 1785987905, 1090519849) in
  let _2 = gc_put64le(b, 272, 537170088, 1946370305) in
  let _3 = gc_put64le(b, 280, 207210, 2429567365) in
  let _4 = gc_put64le(b, 288, 1090592772, 694842371) in
  let _5 = gc_put64le(b, 296, 1099235331, 537170168) in
  let _6 = gc_put64le(b, 304, 1946370305, 207210) in
  let _7 = gc_put64le(b, 312, 2443198853, 1090592772) in
  let _8 = gc_put64le(b, 320, 694842371, 931463171) in
  let _9 = gc_put64le(b, 328, 18874371, 560595265) in
  let _10 = gc_put64le(b, 336, 184552449, 553664779) in
  let _11 = gc_put64le(b, 344, 54526465, 1090592832) in
  let _12 = gc_put64le(b, 352, 17649413, 76709953) in
  let _13 = gc_put64le(b, 360, 71368992, 1879392618) in
  let _14 = gc_put64le(b, 368, 1785987905, 1090519849) in
  let _15 = gc_put64le(b, 376, 537170560, 1778467073) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 1097860417, 694842371) in
  let _1 = gc_put64le(b, 392, 21102595, 69305737) in
  let _2 = gc_put64le(b, 400, 76578881, 54591776) in
  let _3 = gc_put64le(b, 408, 52587124, 53019424) in
  let _4 = gc_put64le(b, 416, 2231640064, 1090519863) in
  let _5 = gc_put64le(b, 424, 537170088, 1946370305) in
  let _6 = gc_put64le(b, 432, 537076330, 207107) in
  let _7 = gc_put64le(b, 440, 931464224, 3493920771) in
  let _8 = gc_put64le(b, 448, 18875536, 1785987905) in
  let _9 = gc_put64le(b, 456, 52429602, 536871721) in
  let _10 = gc_put64le(b, 464, 53970180, 2432188672) in
  let _11 = gc_put64le(b, 472, 1090592772, 577401859) in
  let _12 = gc_put64le(b, 480, 688070659, 69206019) in
  let _13 = gc_put64le(b, 488, 210821, 76652609) in
  let _14 = gc_put64le(b, 496, 54591776, 52587124) in
  let _15 = gc_put64le(b, 504, 53019424, 2231640064) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 536871735, 1778467073) in
  let _1 = gc_put64le(b, 520, 786721, 2285964043) in
  let _2 = gc_put64le(b, 528, 53019792, 1090789632) in
  let _3 = gc_put64le(b, 536, 33628416, 541066048) in
  let _4 = gc_put64le(b, 544, 1326989569, 3762356493) in
  let _5 = gc_put64le(b, 552, 18875521, 11626) in
  let _6 = gc_put64le(b, 560, 1098122049, 1778684032) in
  let _7 = gc_put64le(b, 568, 52429601, 553648937) in
  let _8 = gc_put64le(b, 576, 537075717, 2176860420) in
  let _9 = gc_put64le(b, 584, 1778458628, 2902458413) in
  let _10 = gc_put64le(b, 592, 210825, 69272864) in
  let _11 = gc_put64le(b, 600, 21037344, 201400682) in
  let _12 = gc_put64le(b, 608, 1091242752, 33693952) in
  let _13 = gc_put64le(b, 616, 541066048, 1327055106) in
  let _14 = gc_put64le(b, 624, 4260109, 1073873185) in
  let _15 = gc_put64le(b, 632, 18890755, 223282497) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 2457878785, 1090592772) in
  let _1 = gc_put64le(b, 648, 1097495555, 537170048) in
  let _2 = gc_put64le(b, 656, 1778458626, 1785987905) in
  let _3 = gc_put64le(b, 664, 922747689, 18874371) in
  let _4 = gc_put64le(b, 672, 560595265, 184552449) in
  let _5 = gc_put64le(b, 680, 553664779, 54526465) in
  let _6 = gc_put64le(b, 688, 1090592832, 17649413) in
  let _7 = gc_put64le(b, 696, 76578881, 18874912) in
  let _8 = gc_put64le(b, 704, 1946370410, 2457878890) in
  let _9 = gc_put64le(b, 712, 1090592772, 694842371) in
  let _10 = gc_put64le(b, 720, 2151743491, 18875538) in
  let _11 = gc_put64le(b, 728, 1097466177, 54620165) in
  let _12 = gc_put64le(b, 736, 53045876, 2239709696) in
  let _13 = gc_put64le(b, 744, 76709953, 37814560) in
  let _14 = gc_put64le(b, 752, 1879392618, 1785987905) in
  let _15 = gc_put64le(b, 760, 2197816105, 210821) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 21037344, 201400682) in
  let _1 = gc_put64le(b, 776, 537594624, 1778729218) in
  let _2 = gc_put64le(b, 784, 786977, 2151746315) in
  let _3 = gc_put64le(b, 792, 2151744656, 53019792) in
  let _4 = gc_put64le(b, 800, 2155888896, 1090527236) in
  let _5 = gc_put64le(b, 808, 694842371, 931463171) in
  let _6 = gc_put64le(b, 816, 2097155, 560595265) in
  let _7 = gc_put64le(b, 824, 184552448, 45288203) in
  let _8 = gc_put64le(b, 832, 1098842625, 1090818176) in
  let _9 = gc_put64le(b, 840, 17826248, 1073954818) in
  let _10 = gc_put64le(b, 848, 69206816, 1090587977) in
  let _11 = gc_put64le(b, 856, 33956096, 541066048) in
  let _12 = gc_put64le(b, 864, 1325670406, 2151743757) in
  let _13 = gc_put64le(b, 872, 102761616, 2424324458) in
  let _14 = gc_put64le(b, 880, 1778786308, 536870957) in
  let _15 = gc_put64le(b, 888, 1778786306, 1929379885) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 536870970, 1778467078) in
  let _1 = gc_put64le(b, 904, 788001, 34605835) in
  let _2 = gc_put64le(b, 912, 69206560, 537010538) in
  let _3 = gc_put64le(b, 920, 1795432451, 787233) in
  let _4 = gc_put64le(b, 928, 4262667, 1073874465) in
  let _5 = gc_put64le(b, 936, 102776835, 223281952) in
  let _6 = gc_put64le(b, 944, 2424324353, 1778786308) in
  let _7 = gc_put64le(b, 952, 76578881, 761923104) in
  let _8 = gc_put64le(b, 960, 35651584, 761923104) in
  let _9 = gc_put64le(b, 968, 980615168, 102760448) in
  let _10 = gc_put64le(b, 976, 560595265, 184552454) in
  let _11 = gc_put64le(b, 984, 2424324363, 1778589700) in
  let _12 = gc_put64le(b, 992, 76578881, 761922336) in
  let _13 = gc_put64le(b, 1000, 85983232, 14963) in
  let _14 = gc_put64le(b, 1008, 76578881, 1097466912) in
  let _15 = gc_put64le(b, 1016, 2151770881, 69207184) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 1795244394, 1090519085) in
  let _1 = gc_put64le(b, 1032, 980615552, 34603008) in
  let _2 = gc_put64le(b, 1040, 1073954818, 4260128) in
  let _3 = gc_put64le(b, 1048, 536939846, 537338113) in
  let _4 = gc_put64le(b, 1056, 1258561543, 69222404) in
  let _5 = gc_put64le(b, 1064, 1091241761, 33956096) in
  let _6 = gc_put64le(b, 1072, 541066048, 1325867014) in
  let _7 = gc_put64le(b, 1080, 2097421, 1097467424) in
  let _8 = gc_put64le(b, 1088, 537170048, 2976262) in
  let _9 = gc_put64le(b, 1096, 14848, 21038624) in
  let _10 = gc_put64le(b, 1104, 201728362, 537594624) in
  let _11 = gc_put64le(b, 1112, 1778851840, 18874401) in
  let _12 = gc_put64le(b, 1120, 560662304, 1090592769) in
  let _13 = gc_put64le(b, 1128, 17647104, 786960) in
  let _14 = gc_put64le(b, 1136, 3289058059, 2131362049) in
  let _15 = gc_put64le(b, 1144, 18940225, 553746497) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 54526466, 1090658368) in
  let _1 = gc_put64le(b, 1160, 17647874, 52494401) in
  let _2 = gc_put64le(b, 1168, 1073954818, 2151744288) in
  let _3 = gc_put64le(b, 1176, 17649410, 75661377) in
  let _4 = gc_put64le(b, 1184, 37814560, 36203124) in
  let _5 = gc_put64le(b, 1192, 537141504, 1778467073) in
  let _6 = gc_put64le(b, 1200, 52429089, 52430113) in
  let _7 = gc_put64le(b, 1208, 560595488, 54526470) in
  let _8 = gc_put64le(b, 1216, 537206848, 17649414) in
  let _9 = gc_put64le(b, 1224, 85983264, 1785987649) in
  let _10 = gc_put64le(b, 1232, 2099489, 35652896) in
  let _11 = gc_put64le(b, 1240, 1946304874, 537534826) in
  let _12 = gc_put64le(b, 1248, 671752196, 1097596930) in
  let _13 = gc_put64le(b, 1256, 560994945, 671686663) in
  let _14 = gc_put64le(b, 1264, 136380418, 136317472) in
  let _15 = gc_put64le(b, 1272, 1780121921, 1097533216) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 913316481, 153092098) in
  let _1 = gc_put64le(b, 1288, 119539744, 444678506) in
  let _2 = gc_put64le(b, 1296, 145008, 21038368) in
  let _3 = gc_put64le(b, 1304, 201662826, 537594624) in
  let _4 = gc_put64le(b, 1312, 1090658307, 560624641) in
  let _5 = gc_put64le(b, 1320, 184552451, 1090658315) in
  let _6 = gc_put64le(b, 1328, 35747329, 185270284) in
  let _7 = gc_put64le(b, 1336, 16905739, 4282482442) in
  let _8 = gc_put64le(b, 1344, 1090593024, 33693954) in
  let _9 = gc_put64le(b, 1352, 541066048, 25182466) in
  let _10 = gc_put64le(b, 1360, 1090587979, 33759488) in
  let _11 = gc_put64le(b, 1368, 541066048, 41959683) in
  let _12 = gc_put64le(b, 1376, 1090587983, 537166464) in
  let _13 = gc_put64le(b, 1384, 1946304769, 141418) in
  let _14 = gc_put64le(b, 1392, 18875425, 560660801) in
  let _15 = gc_put64le(b, 1400, 553852929, 537075717) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 102853122, 1073954818) in
  let _1 = gc_put64le(b, 1416, 102761760, 536939855) in
  let _2 = gc_put64le(b, 1424, 1090854912, 560624642) in
  let _3 = gc_put64le(b, 1432, 536879113, 1778524165) in
  let _4 = gc_put64le(b, 1440, 1785987649, 153094689) in
  let _5 = gc_put64le(b, 1448, 553648680, 671752199) in
  let _6 = gc_put64le(b, 1456, 136380418, 119540000) in
  let _7 = gc_put64le(b, 1464, 1097467936, 913316481) in
  let _8 = gc_put64le(b, 1472, 169869314, 2168522784) in
  let _9 = gc_put64le(b, 1480, 119564826, 1812209771) in
  let _10 = gc_put64le(b, 1488, 1880785217, 536871478) in
  let _11 = gc_put64le(b, 1496, 1778467077, 787745) in
  let _12 = gc_put64le(b, 1504, 52431627, 21037600) in
  let _13 = gc_put64le(b, 1512, 52521588, 185270284) in
  let _14 = gc_put64le(b, 1520, 21037600, 201466228) in
  let _15 = gc_put64le(b, 1528, 1091242752, 33890560) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 541066048, 41959685) in
  let _1 = gc_put64le(b, 1544, 536939855, 1090854912) in
  let _2 = gc_put64le(b, 1552, 577401858, 671686665) in
  let _3 = gc_put64le(b, 1560, 3879796738, 2168548377) in
  let _4 = gc_put64le(b, 1568, 37122074, 1090854912) in
  let _5 = gc_put64le(b, 1576, 86075905, 185270284) in
  let _6 = gc_put64le(b, 1584, 16888587, 4292360) in
  let _7 = gc_put64le(b, 1592, 1073873697, 52445187) in
  let _8 = gc_put64le(b, 1600, 1325498433, 52429069) in
  let _9 = gc_put64le(b, 1608, 561251137, 1090789380) in
  let _10 = gc_put64le(b, 1616, 86075908, 69206304) in
  let _11 = gc_put64le(b, 1624, 141418, 35653153) in
  let _12 = gc_put64le(b, 1632, 678036512, 119603202) in
  let _13 = gc_put64le(b, 1640, 85983520, 141418) in
  let _14 = gc_put64le(b, 1648, 35653665, 678036768) in
  let _15 = gc_put64le(b, 1656, 153157634, 75923521) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 37815072, 36203124) in
  let _1 = gc_put64le(b, 1672, 537534720, 1778655232) in
  let _2 = gc_put64le(b, 1680, 119539232, 444678508) in
  let _3 = gc_put64le(b, 1688, 537403504, 2168548361) in
  let _4 = gc_put64le(b, 1696, 169898010, 444678508) in
  let _5 = gc_put64le(b, 1704, 2124400, 678036512) in
  let _6 = gc_put64le(b, 1712, 1097465858, 913316481) in
  let _7 = gc_put64le(b, 1720, 2097154, 543819040) in
  let _8 = gc_put64le(b, 1728, 1812537350, 119539744) in
  let _9 = gc_put64le(b, 1736, 2124396, 678036768) in
  let _10 = gc_put64le(b, 1744, 1097465858, 913316481) in
  let _11 = gc_put64le(b, 1752, 52428802, 560595265) in
  let _12 = gc_put64le(b, 1760, 184552451, 21170955) in
  let _13 = gc_put64le(b, 1768, 4292354, 1073873697) in
  let _14 = gc_put64le(b, 1776, 52445187, 1325563969) in
  let _15 = gc_put64le(b, 1784, 52429069, 561250881) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 536879108, 18901508) in
  let _1 = gc_put64le(b, 1800, 678036512, 35651586) in
  let _2 = gc_put64le(b, 1808, 678036512, 1097465858) in
  let _3 = gc_put64le(b, 1816, 913316481, 52428802) in
  let _4 = gc_put64le(b, 1824, 560595265, 184552451) in
  let _5 = gc_put64le(b, 1832, 21433099, 4292354) in
  let _6 = gc_put64le(b, 1840, 1073873697, 52445187) in
  let _7 = gc_put64le(b, 1848, 1325563969, 52429069) in
  let _8 = gc_put64le(b, 1856, 561250881, 536879108) in
  let _9 = gc_put64le(b, 1864, 18901508, 678036512) in
  let _10 = gc_put64le(b, 1872, 2168520706, 35678746) in
  let _11 = gc_put64le(b, 1880, 678036512, 1097531394) in
  let _12 = gc_put64le(b, 1888, 913316481, 52428802) in
  let _13 = gc_put64le(b, 1896, 560595265, 184552451) in
  let _14 = gc_put64le(b, 1904, 30673675, 1098843905) in
  let _15 = gc_put64le(b, 1912, 537171072, 270549249) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 2493530368, 973217796) in
  let _1 = gc_put64le(b, 1928, 2705391616, 52429972) in
  let _2 = gc_put64le(b, 1936, 1090519098, 1090821760) in
  let _3 = gc_put64le(b, 1944, 2151745224, 574686356) in
  let _4 = gc_put64le(b, 1952, 1090627649, 1090719775) in
  let _5 = gc_put64le(b, 1960, 1090789632, 33890560) in
  let _6 = gc_put64le(b, 1968, 541066048, 41959685) in
  let _7 = gc_put64le(b, 1976, 1090587983, 537173632) in
  let _8 = gc_put64le(b, 1984, 2976260, 1090920704) in
  let _9 = gc_put64le(b, 1992, 537173633, 2976260) in
  let _10 = gc_put64le(b, 2000, 1090986240, 537173634) in
  let _11 = gc_put64le(b, 2008, 2976260, 537403648) in
  let _12 = gc_put64le(b, 2016, 1778598148, 102761505) in
  let _13 = gc_put64le(b, 2024, 255919904, 1946698097) in
  let _14 = gc_put64le(b, 2032, 537469298, 1979990279) in
  let _15 = gc_put64le(b, 2040, 71370784, 169964148) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 2168523040, 1074022682) in
  let _1 = gc_put64le(b, 2056, 85983264, 1785987649) in
  let _2 = gc_put64le(b, 2064, 37095712, 1090854912) in
  let _3 = gc_put64le(b, 2072, 86075905, 1091182603) in
  let _4 = gc_put64le(b, 2080, 71899777, 1090854976) in
  let _5 = gc_put64le(b, 2088, 71893632, 536879168) in
  let _6 = gc_put64le(b, 2096, 1946304773, 906633322) in
  let _7 = gc_put64le(b, 2104, 85983234, 560595265) in
  let _8 = gc_put64le(b, 2112, 202050309, 185273088) in
  let _9 = gc_put64le(b, 2120, 50397911, 2491433343) in
  let _10 = gc_put64le(b, 2128, 1090592772, 1090523168) in
  let _11 = gc_put64le(b, 2136, 537171104, 14850) in
  let _12 = gc_put64le(b, 2144, 77496385, 1090617409) in
  let _13 = gc_put64le(b, 2152, 1090819200, 25706785) in
  let _14 = gc_put64le(b, 2160, 51388225, 52494401) in
  let _15 = gc_put64le(b, 2168, 1073954818, 3225486112) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 17649408, 77496385) in
  let _1 = gc_put64le(b, 2184, 21037856, 2976372) in
  let _2 = gc_put64le(b, 2192, 2659270912, 1090723844) in
  let _3 = gc_put64le(b, 2200, 761951233, 138477568) in
  let _4 = gc_put64le(b, 2208, 69300852, 86049824) in
  let _5 = gc_put64le(b, 2216, 52428832, 1098122305) in
  let _6 = gc_put64le(b, 2224, 543844864, 1895907589) in
  let _7 = gc_put64le(b, 2232, 21038368, 1895907702) in
  let _8 = gc_put64le(b, 2240, 444678506, 1090855018) in
  let _9 = gc_put64le(b, 2248, 21067266, 86010737) in
  let _10 = gc_put64le(b, 2256, 1098253121, 1097560321) in
  let _11 = gc_put64le(b, 2264, 913316481, 69206018) in
  let _12 = gc_put64le(b, 2272, 561382465, 536879109) in
  let _13 = gc_put64le(b, 2280, 1946435843, 1785332801) in
  let _14 = gc_put64le(b, 2288, 21038368, 1090855025) in
  let _15 = gc_put64le(b, 2296, 21067265, 2168547953) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 86010394, 1098252865) in
  let _1 = gc_put64le(b, 2312, 543912193, 1979924741) in
  let _2 = gc_put64le(b, 2320, 1802568001, 1880785217) in
  let _3 = gc_put64le(b, 2328, 536871478, 1980252420) in
  let _4 = gc_put64le(b, 2336, 2098465, 71369504) in
  let _5 = gc_put64le(b, 2344, 1778925940, 1090855018) in
  let _6 = gc_put64le(b, 2352, 86012161, 1098252609) in
  let _7 = gc_put64le(b, 2360, 1097494785, 543824513) in
  let _8 = gc_put64le(b, 2368, 1979859205, 1802568001) in
  let _9 = gc_put64le(b, 2376, 54592800, 1895907702) in
  let _10 = gc_put64le(b, 2384, 444678507, 145008) in
  let _11 = gc_put64le(b, 2392, 205587488, 537207158) in
  let _12 = gc_put64le(b, 2400, 1090723840, 205616132) in
  let _13 = gc_put64le(b, 2408, 86010474, 544276801) in
  let _14 = gc_put64le(b, 2416, 1979793669, 1785790785) in
  let _15 = gc_put64le(b, 2424, 1780121921, 37815584) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 1895907702, 1090855019) in
  let _1 = gc_put64le(b, 2440, 21067267, 2168548209) in
  let _2 = gc_put64le(b, 2448, 37122074, 1090723840) in
  let _3 = gc_put64le(b, 2456, 52521473, 185270284) in
  let _4 = gc_put64le(b, 2464, 50415883, 536953215) in
  let _5 = gc_put64le(b, 2472, 21066753, 1090724203) in
  let _6 = gc_put64le(b, 2480, 33693952, 541066048) in
  let _7 = gc_put64le(b, 2488, 41959682, 536939855) in
  let _8 = gc_put64le(b, 2496, 1090658304, 577401858) in
  let _9 = gc_put64le(b, 2504, 671358980, 18874370) in
  let _10 = gc_put64le(b, 2512, 226509172, 444678506) in
  let _11 = gc_put64le(b, 2520, 1896030318, 536871478) in
  let _12 = gc_put64le(b, 2528, 1778467074, 786977) in
  let _13 = gc_put64le(b, 2536, 1158351627, 1098842881) in
  let _14 = gc_put64le(b, 2544, 1090592769, 561277697) in
  let _15 = gc_put64le(b, 2552, 553664771, 54526466) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 1090658368, 223281792) in
  let _1 = gc_put64le(b, 2568, 536879105, 1946304770) in
  let _2 = gc_put64le(b, 2576, 537141866, 141316) in
  let _3 = gc_put64le(b, 2584, 1813676353, 543818528) in
  let _4 = gc_put64le(b, 2592, 37123585, 1090658304) in
  let _5 = gc_put64le(b, 2600, 35744257, 185270284) in
  let _6 = gc_put64le(b, 2608, 16875531, 4292357) in
  let _7 = gc_put64le(b, 2616, 4260641, 4260897) in
  let _8 = gc_put64le(b, 2624, 21038369, 1098121760) in
  let _9 = gc_put64le(b, 2632, 102853377, 119603265) in
  let _10 = gc_put64le(b, 2640, 1073954818, 2151745312) in
  let _11 = gc_put64le(b, 2648, 17649410, 18875168) in
  let _12 = gc_put64le(b, 2656, 37816096, 36203124) in
  let _13 = gc_put64le(b, 2664, 1896226816, 1920205856) in
  let _14 = gc_put64le(b, 2672, 69206817, 560595488) in
  let _15 = gc_put64le(b, 2680, 54526468, 1090789440) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 17647880, 85983264) in
  let _1 = gc_put64le(b, 2696, 973283434, 85983232) in
  let _2 = gc_put64le(b, 2704, 560595265, 1090723845) in
  let _3 = gc_put64le(b, 2712, 52524552, 138478624) in
  let _4 = gc_put64le(b, 2720, 201597291, 537594624) in
  let _5 = gc_put64le(b, 2728, 1778467079, 788257) in
  let _6 = gc_put64le(b, 2736, 2148207371, 2131034369) in
  let _7 = gc_put64le(b, 2744, 52494401, 69271617) in
  let _8 = gc_put64le(b, 2752, 86048833, 35651905) in
  let _9 = gc_put64le(b, 2760, 1795244404, 4261409) in
  let _10 = gc_put64le(b, 2768, 1073874721, 119554051) in
  let _11 = gc_put64le(b, 2776, 1325563969, 1073873165) in
  let _12 = gc_put64le(b, 2784, 69222403, 223281696) in
  let _13 = gc_put64le(b, 2792, 537075713, 1778720769) in
  let _14 = gc_put64le(b, 2800, 536870957, 561148932) in
  let _15 = gc_put64le(b, 2808, 1090854915, 86075905) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc w32 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_w32_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 138478624, 201597290) in
  let _1 = gc_put64le(b, 2824, 537594624, 1090985984) in
  let _2 = gc_put64le(b, 2832, 543847426, 1896226819) in
  let _3 = gc_put64le(b, 2840, 536871478, 1979850755) in
  let _4 = gc_put64le(b, 2848, 69206817, 560661024) in
  let _5 = gc_put64le(b, 2856, 1090985988, 119630337) in
  let _6 = gc_put64le(b, 2864, 185270284, 16950027) in
  let _7 = gc_put64le(b, 2872, 2151776003, 2098324) in
  let _8 = gc_put64le(b, 2880, 1056833, 76849217) in
  let _9 = gc_put64le(b, 2888, 3801921, 3665838336) in
  let _10 = gc_put64le(b, 2896, 12599556, 76841025) in
  let _11 = gc_put64le(b, 2904, 3359711553, 268845312) in
  let _12 = gc_put64le(b, 2912, 553664771, 54526465) in
  let _13 = gc_put64le(b, 2920, 1090592832, 17649411) in
  let _14 = gc_put64le(b, 2928, 83394625, 172032288) in
  let _15 = gc_put64le(b, 2936, 52587124, 81436737) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c23 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c23(b:int) -> int =
  let _0 = gc_put64le(b, 2944, 168821024, 68158240) in
  let _1 = gc_put64le(b, 2952, 93356097, 172032288) in
  let _2 = gc_put64le(b, 2960, 52587124, 81436737) in
  let _3 = gc_put64le(b, 2968, 54591776, 537530474) in
  let _4 = gc_put64le(b, 2976, 537137155, 1778467073) in
  let _5 = gc_put64le(b, 2984, 786721, 4262667) in
  let _6 = gc_put64le(b, 2992, 1073873185, 18890755) in
  let _7 = gc_put64le(b, 3000, 223281985, 3766501633) in
  let _8 = gc_put64le(b, 3008, 142622980, 4260112) in
  let _9 = gc_put64le(b, 3016, 1073873441, 35667971) in
  let _10 = gc_put64le(b, 3024, 223281985, 3900719361) in
  let _11 = gc_put64le(b, 3032, 3665838340, 537010180) in
  let _12 = gc_put64le(b, 3040, 1091112961, 1090838656) in
  let _13 = gc_put64le(b, 3048, 1090840704, 537196672) in
  let _14 = gc_put64le(b, 3056, 1946829058, 537268330) in
  let _15 = gc_put64le(b, 3064, 1778467074, 786977) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c24 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c24(b:int) -> int =
  let _0 = gc_put64le(b, 3072, 2151746315, 2151744736) in
  let _1 = gc_put64le(b, 3080, 2151744736, 18875792) in
  let _2 = gc_put64le(b, 3088, 1785989697, 2151745296) in
  let _3 = gc_put64le(b, 3096, 18875558, 1812168769) in
  let _4 = gc_put64le(b, 3104, 3766501738, 269238532) in
  let _5 = gc_put64le(b, 3112, 2961195277, 1090592772) in
  let _6 = gc_put64le(b, 3120, 1785463680, 83394625) in
  let _7 = gc_put64le(b, 3128, 172032288, 205613684) in
  let _8 = gc_put64le(b, 3136, 18877712, 560595265) in
  let _9 = gc_put64le(b, 3144, 184552449, 2944418059) in
  let _10 = gc_put64le(b, 3152, 3665838340, 270549252) in
  let _11 = gc_put64le(b, 3160, 49744640, 1098842881) in
  let _12 = gc_put64le(b, 3168, 33825024, 541066048) in
  let _13 = gc_put64le(b, 3176, 1325613316, 2151743757) in
  let _14 = gc_put64le(b, 3184, 69207288, 1785989697) in
  let _15 = gc_put64le(b, 3192, 52430370, 168821792) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c25 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c25(b:int) -> int =
  let _0 = gc_put64le(b, 3200, 68159008, 93356097) in
  let _1 = gc_put64le(b, 3208, 172033056, 52456052) in
  let _2 = gc_put64le(b, 3216, 54592544, 537530474) in
  let _3 = gc_put64le(b, 3224, 1778467076, 787489) in
  let _4 = gc_put64le(b, 3232, 4262667, 1073873953) in
  let _5 = gc_put64le(b, 3240, 69222403, 223281985) in
  let _6 = gc_put64le(b, 3248, 3766501633, 142622980) in
  let _7 = gc_put64le(b, 3256, 4260112, 1073874209) in
  let _8 = gc_put64le(b, 3264, 85999619, 223281985) in
  let _9 = gc_put64le(b, 3272, 3900719361, 1090592772) in
  let _10 = gc_put64le(b, 3280, 543820160, 268771332) in
  let _11 = gc_put64le(b, 3288, 3766501641, 3900719364) in
  let _12 = gc_put64le(b, 3296, 4169154820, 1090854916) in
  let _13 = gc_put64le(b, 3304, 275411978, 1090854918) in
  let _14 = gc_put64le(b, 3312, 86075905, 185270284) in
  let _15 = gc_put64le(b, 3320, 81821761, 2151744784) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c26 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c26(b:int) -> int =
  let _0 = gc_put64le(b, 3328, 2151744736, 2151744736) in
  let _1 = gc_put64le(b, 3336, 69207440, 1785989697) in
  let _2 = gc_put64le(b, 3344, 2151745296, 172033248) in
  let _3 = gc_put64le(b, 3352, 2099984, 3225486368) in
  let _4 = gc_put64le(b, 3360, 1097493506, 1090838656) in
  let _5 = gc_put64le(b, 3368, 537726986, 1778467076) in
  let _6 = gc_put64le(b, 3376, 787489, 2151746315) in
  let _7 = gc_put64le(b, 3384, 2151744736, 1090588680) in
  let _8 = gc_put64le(b, 3392, 33890560, 541066048) in
  let _9 = gc_put64le(b, 3400, 1325613317, 2151743757) in
  let _10 = gc_put64le(b, 3408, 18875624, 2151744800) in
  let _11 = gc_put64le(b, 3416, 1097493507, 1091440652) in
  let _12 = gc_put64le(b, 3424, 1090838656, 1090840704) in
  let _13 = gc_put64le(b, 3432, 537196672, 1946829061) in
  let _14 = gc_put64le(b, 3440, 537268330, 1778467077) in
  let _15 = gc_put64le(b, 3448, 787745, 2151746315) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c27 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c27(b:int) -> int =
  let _0 = gc_put64le(b, 3456, 84935904, 82346049) in
  let _1 = gc_put64le(b, 3464, 104923936, 2151746064) in
  let _2 = gc_put64le(b, 3472, 2151744736, 2151744736) in
  let _3 = gc_put64le(b, 3480, 118490344, 82870337) in
  let _4 = gc_put64le(b, 3488, 21037600, 2151747088) in
  let _5 = gc_put64le(b, 3496, 21038320, 2151746576) in
  let _6 = gc_put64le(b, 3504, 2151744736, 2151744736) in
  let _7 = gc_put64le(b, 3512, 118490352, 81821761) in
  let _8 = gc_put64le(b, 3520, 185599041, 3225485344) in
  let _9 = gc_put64le(b, 3528, 2151770631, 71369952) in
  let _10 = gc_put64le(b, 3536, 2701856016, 2130772225) in
  let _11 = gc_put64le(b, 3544, 81821761, 268992577) in
  let _12 = gc_put64le(b, 3552, 553664769, 54526467) in
  let _13 = gc_put64le(b, 3560, 1090723904, 17649411) in
  let _14 = gc_put64le(b, 3568, 82346049, 52429344) in
  let _15 = gc_put64le(b, 3576, 1812119617, 269107562) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c28 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c28(b:int) -> int =
  let _0 = gc_put64le(b, 3584, 3900719374, 269107460) in
  let _1 = gc_put64le(b, 3592, 3900719372, 1090785284) in
  let _2 = gc_put64le(b, 3600, 537194624, 1090723841) in
  let _3 = gc_put64le(b, 3608, 1785463680, 235932737) in
  let _4 = gc_put64le(b, 3616, 81821761, 82870337) in
  let _5 = gc_put64le(b, 3624, 82346049, 52430352) in
  let _6 = gc_put64le(b, 3632, 560595265, 184552451) in
  let _7 = gc_put64le(b, 3640, 3766501643, 1090850820) in
  let _8 = gc_put64le(b, 3648, 537192576, 130040066) in
  let _9 = gc_put64le(b, 3656, 268714346, 3900719374) in
  let _10 = gc_put64le(b, 3664, 268714244, 3900719372) in
  let _11 = gc_put64le(b, 3672, 3900719364, 3766501636) in
  let _12 = gc_put64le(b, 3680, 1091047428, 1090840704) in
  let _13 = gc_put64le(b, 3688, 537595905, 3900719360) in
  let _14 = gc_put64le(b, 3696, 268517636, 63245069) in
  let _15 = gc_put64le(b, 3704, 545194497, 15089921) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c29 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c29(b:int) -> int =
  let _0 = gc_put64le(b, 3712, 1094714441, 537595690) in
  let _1 = gc_put64le(b, 3720, 141312, 2510735169) in
  let _2 = gc_put64le(b, 3728, 71762850, 254558528) in
  let _3 = gc_put64le(b, 3736, 1090527243, 2976260) in
  let _4 = gc_put64le(b, 3744, 1191321600, 759250948) in
  let _5 = gc_put64le(b, 3752, 2099983, 761922881) in
  let _6 = gc_put64le(b, 3760, 541130752, 1094714439) in
  let _7 = gc_put64le(b, 3768, 537595691, 1778794752) in
  let _8 = gc_put64le(b, 3776, 2151747344, 2151744697) in
  let _9 = gc_put64le(b, 3784, 2688615590, 1090523145) in
  let _10 = gc_put64le(b, 3792, 1090837376, 2793423136) in
  let _11 = gc_put64le(b, 3800, 161497348, 1090619457) in
  let _12 = gc_put64le(b, 3808, 1090719750, 1090831008) in
  let _13 = gc_put64le(b, 3816, 1090837376, 1090523168) in
  let _14 = gc_put64le(b, 3824, 537182912, 1780891904) in
  let _15 = gc_put64le(b, 3832, 1056833, 76841025) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c30 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c30(b:int) -> int =
  let _0 = gc_put64le(b, 3840, 3326148640, 541157888) in
  let _1 = gc_put64le(b, 3848, 2688614416, 2151744660) in
  let _2 = gc_put64le(b, 3856, 541131995, 2151743504) in
  let _3 = gc_put64le(b, 3864, 3225486554, 2491433216) in
  let _4 = gc_put64le(b, 3872, 12599556, 1090570305) in
  let _5 = gc_put64le(b, 3880, 1090719750, 1090836608) in
  let _6 = gc_put64le(b, 3888, 1090837120, 1090523168) in
  let _7 = gc_put64le(b, 3896, 1090831488, 537175680) in
  let _8 = gc_put64le(b, 3904, 12992768, 3667935594) in
  let _9 = gc_put64le(b, 3912, 537923588, 1191198979) in
  let _10 = gc_put64le(b, 3920, 2151759876, 2151744708) in
  let _11 = gc_put64le(b, 3928, 2950340, 1929462016) in
  let _12 = gc_put64le(b, 3936, 184549434, 81379393) in
  let _13 = gc_put64le(b, 3944, 78676033, 79986753) in
  let _14 = gc_put64le(b, 3952, 2151747856, 3225486484) in
  let _15 = gc_put64le(b, 3960, 541131993, 2688614416) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c31 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c31(b:int) -> int =
  let _0 = gc_put64le(b, 3968, 2688615572, 541131970) in
  let _1 = gc_put64le(b, 3976, 2151743504, 3225486554) in
  let _2 = gc_put64le(b, 3984, 2491433216, 12599556) in
  let _3 = gc_put64le(b, 3992, 1090570305, 1090719750) in
  let _4 = gc_put64le(b, 4000, 1090819200, 1090831040) in
  let _5 = gc_put64le(b, 4008, 1090523168, 1090819232) in
  let _6 = gc_put64le(b, 4016, 1090831488, 1050816) in
  let _7 = gc_put64le(b, 4024, 81363009, 2151751745) in
  let _8 = gc_put64le(b, 4032, 3762357396, 25706760) in
  let _9 = gc_put64le(b, 4040, 51388225, 80642113) in
  let _10 = gc_put64le(b, 4048, 79265857, 81379393) in
  let _11 = gc_put64le(b, 4056, 81436737, 4263952) in
  let _12 = gc_put64le(b, 4064, 4261153, 1073874465) in
  let _13 = gc_put64le(b, 4072, 102776835, 1325973569) in
  let _14 = gc_put64le(b, 4080, 85983501, 79986753) in
  let _15 = gc_put64le(b, 4088, 761923104, 2151743488) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c32 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c32(b:int) -> int =
  let _0 = gc_put64le(b, 4096, 102761678, 11626) in
  let _1 = gc_put64le(b, 4104, 86078067, 21038624) in
  let _2 = gc_put64le(b, 4112, 201728362, 537594624) in
  let _3 = gc_put64le(b, 4120, 1174421765, 69222404) in
  let _4 = gc_put64le(b, 4128, 81428545, 1056833) in
  let _5 = gc_put64le(b, 4136, 84869185, 2151744544) in
  let _6 = gc_put64le(b, 4144, 541131993, 692125712) in
  let _7 = gc_put64le(b, 4152, 4262671, 177670923) in
  let _8 = gc_put64le(b, 4160, 2151743493, 3221947520) in
  let _9 = gc_put64le(b, 4168, 257, 0) in
  let _10 = gc_put64le(b, 4176, 8421888, 0) in
  let _11 = gc_put64le(b, 4184, 8423936, 0) in
  let _12 = gc_put64le(b, 4192, 8388736, 128) in
  let _13 = gc_put64le(b, 4200, 8424320, 0) in
  let _14 = gc_put64le(b, 4208, 256, 128) in
  let _15 = gc_put64le(b, 4216, 8421632, 128) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c33 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c33(b:int) -> int =
  let _0 = gc_put64le(b, 4224, 8391040, 0) in
  let _1 = gc_put64le(b, 4232, 35456, 0) in
  let _2 = gc_put64le(b, 4240, 34816, 0) in
  let _3 = gc_put64le(b, 4248, 8390912, 128) in
  let _4 = gc_put64le(b, 4256, 2560, 128) in
  let _5 = gc_put64le(b, 4264, 8424192, 128) in
  let _6 = gc_put64le(b, 4272, 35584, 0) in
  let _7 = gc_put64le(b, 4280, 8423808, 0) in
  let _8 = gc_put64le(b, 4288, 8389504, 0) in
  let _9 = gc_put64le(b, 4296, 8389248, 0) in
  let _10 = gc_put64le(b, 4304, 32896, 0) in
  let _11 = gc_put64le(b, 4312, 8391296, 0) in
  let _12 = gc_put64le(b, 4320, 2560, 128) in
  let _13 = gc_put64le(b, 4328, 8421760, 128) in
  let _14 = gc_put64le(b, 4336, 8421504, 0) in
  let _15 = gc_put64le(b, 4344, 384, 128) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c34 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c34(b:int) -> int =
  let _0 = gc_put64le(b, 4352, 8390656, 128) in
  let _1 = gc_put64le(b, 4360, 3225485440, 403375233) in
  let _2 = gc_put64le(b, 4368, 168166145, 605820175) in
  let _3 = gc_put64le(b, 4376, 235026221, 137898267) in
  let _4 = gc_put64le(b, 4384, 306064153, 739523879) in
  let _5 = gc_put64le(b, 4392, 2178957568, 169347844) in
  let _6 = gc_put64le(b, 4400, 303106823, 135267587) in
  let _7 = gc_put64le(b, 4408, 251926549, 202183447) in
  let _8 = gc_put64le(b, 4416, 370021378, 67081) in
  let _9 = gc_put64le(b, 4424, 75661377, 17072139) in
  let _10 = gc_put64le(b, 4432, 3238002688, 335544326) in
  let _11 = gc_put64le(b, 4440, 3640655882, 1375731724) in
  let _12 = gc_put64le(b, 4448, 1979711498, 1761607682) in
  let _13 = gc_put64le(b, 4456, 1342177287, 637534211) in
  let _14 = gc_put64le(b, 4464, 2130706436, 3238002695) in
  let _15 = gc_put64le(b, 4472, 486539264, 3791650819) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c35 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c35(b:int) -> int =
  let _0 = gc_put64le(b, 4480, 3154116618, 956301324) in
  let _1 = gc_put64le(b, 4488, 3523215362, 671088646) in
  let _2 = gc_put64le(b, 4496, 2399141889, 989855753) in
  let _3 = gc_put64le(b, 4504, 3288334341, 3858759685) in
  let _4 = gc_put64le(b, 4512, 939524107, 3221225472) in
  let _5 = gc_put64le(b, 4520, 889192456, 2449473541) in
  let _6 = gc_put64le(b, 4528, 771751941, 385875976) in
  let _7 = gc_put64le(b, 4536, 1107296258, 1493172235) in
  let _8 = gc_put64le(b, 4544, 1056964617, 3053453323) in
  let _9 = gc_put64le(b, 4552, 889192455, 553648131) in
  let _10 = gc_put64le(b, 4560, 1258291201, 3036676097) in
  let _11 = gc_put64le(b, 4568, 3690987532, 2902458374) in
  let _12 = gc_put64le(b, 4576, 4, 3841982473) in
  let _13 = gc_put64le(b, 4584, 117440520, 2315255816) in
  let _14 = gc_put64le(b, 4592, 3103784962, 3506438151) in
  let _15 = gc_put64le(b, 4600, 2013265929, 822083586) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c36 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c36(b:int) -> int =
  let _0 = gc_put64le(b, 4608, 553648139, 671088640) in
  let _1 = gc_put64le(b, 4616, 2063597573, 251658247) in
  let _2 = gc_put64le(b, 4624, 2600468489, 654311429) in
  let _3 = gc_put64le(b, 4632, 3288334339, 2650800129) in
  let _4 = gc_put64le(b, 4640, 872415237, 4261412875) in
  let _5 = gc_put64le(b, 4648, 1644167173, 1459617801) in
  let _6 = gc_put64le(b, 4656, 956301322, 3372220426) in
  let _7 = gc_put64le(b, 4664, 2281701381, 2852126722) in
  let _8 = gc_put64le(b, 4672, 637534217, 3405774860) in
  let _9 = gc_put64le(b, 4680, 2382364676, 285212675) in
  let _10 = gc_put64le(b, 4688, 3372220416, 1191182346) in
  let _11 = gc_put64le(b, 4696, 1493172226, 1694498826) in
  let _12 = gc_put64le(b, 4704, 3539992582, 4026531842) in
  let _13 = gc_put64le(b, 4712, 1275068424, 2164260868) in
  let _14 = gc_put64le(b, 4720, 1711276037, 3506438154) in
  let _15 = gc_put64le(b, 4728, 3909091340, 4093640704) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c37 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c37(b:int) -> int =
  let _0 = gc_put64le(b, 4736, 1811939330, 3338665992) in
  let _1 = gc_put64le(b, 4744, 3925868555, 2801795083) in
  let _2 = gc_put64le(b, 4752, 1929379846, 3841982470) in
  let _3 = gc_put64le(b, 4760, 4244635658, 922746886) in
  let _4 = gc_put64le(b, 4768, 3087007751, 3036676099) in
  let _5 = gc_put64le(b, 4776, 2130706437, 2868903946) in
  let _6 = gc_put64le(b, 4784, 67108867, 2231369737) in
  let _7 = gc_put64le(b, 4792, 1409286153, 3707764745) in
  let _8 = gc_put64le(b, 4800, 553648130, 201326601) in
  let _9 = gc_put64le(b, 4808, 2164260865, 805306370) in
  let _10 = gc_put64le(b, 4816, 4194304006, 4110417928) in
  let _11 = gc_put64le(b, 4824, 2483027975, 1996488716) in
  let _12 = gc_put64le(b, 4832, 4110417921, 704643081) in
  let _13 = gc_put64le(b, 4840, 1828716552, 654311430) in
  let _14 = gc_put64le(b, 4848, 1056964612, 3573547009) in
  let _15 = gc_put64le(b, 4856, 4110417930, 855638018) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c38 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c38(b:int) -> int =
  let _0 = gc_put64le(b, 4864, 822083592, 2717908994) in
  let _1 = gc_put64le(b, 4872, 570425353, 4093640714) in
  let _2 = gc_put64le(b, 4880, 1140850698, 2466250756) in
  let _3 = gc_put64le(b, 4888, 33554433, 1996488708) in
  let _4 = gc_put64le(b, 4896, 1711276036, 3607101448) in
  let _5 = gc_put64le(b, 4904, 1979711498, 3120562179) in
  let _6 = gc_put64le(b, 4912, 3154116614, 1375731716) in
  let _7 = gc_put64le(b, 4920, 83886087, 1040187396) in
  let _8 = gc_put64le(b, 4928, 1996488712, 1962934283) in
  let _9 = gc_put64le(b, 4936, 1778384899, 8) in
  let _10 = gc_put64le(b, 4944, 75923521, 285507595) in
  let _11 = gc_put64le(b, 4952, 4026531840, 3372220428) in
  let _12 = gc_put64le(b, 4960, 939524106, 1191182338) in
  let _13 = gc_put64le(b, 4968, 3120562178, 1493172234) in
  let _14 = gc_put64le(b, 4976, 2818572298, 1694498818) in
  let _15 = gc_put64le(b, 4984, 2617245702, 3539992582) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c39 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c39(b:int) -> int =
  let _0 = gc_put64le(b, 4992, 771751938, 4026531850) in
  let _1 = gc_put64le(b, 5000, 285212680, 1275068420) in
  let _2 = gc_put64le(b, 5008, 3036676100, 2164260872) in
  let _3 = gc_put64le(b, 5016, 2147483653, 1711276039) in
  let _4 = gc_put64le(b, 5024, 2600468490, 3506438146) in
  let _5 = gc_put64le(b, 5032, 805306380, 3909091328) in
  let _6 = gc_put64le(b, 5040, 402653184, 4093640716) in
  let _7 = gc_put64le(b, 5048, 218103810, 1811939338) in
  let _8 = gc_put64le(b, 5056, 2499805192, 3338665988) in
  let _9 = gc_put64le(b, 5064, 973078539, 3925868545) in
  let _10 = gc_put64le(b, 5072, 385875979, 2801795073) in
  let _11 = gc_put64le(b, 5080, 1509949446, 1929379846) in
  let _12 = gc_put64le(b, 5088, 2382364678, 3841982470) in
  let _13 = gc_put64le(b, 5096, 469762058, 4244635650) in
  let _14 = gc_put64le(b, 5104, 67108870, 922746886) in
  let _15 = gc_put64le(b, 5112, 3388997639, 3087007749) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c40 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c40(b:int) -> int =
  let _0 = gc_put64le(b, 5120, 1224736771, 3036676105) in
  let _1 = gc_put64le(b, 5128, 1275068421, 2130706439) in
  let _2 = gc_put64le(b, 5136, 2181038090, 2868903938) in
  let _3 = gc_put64le(b, 5144, 1442840579, 67108873) in
  let _4 = gc_put64le(b, 5152, 4244635657, 2231369731) in
  let _5 = gc_put64le(b, 5160, 2080374793, 1409286147) in
  let _6 = gc_put64le(b, 5168, 2902458377, 3707764739) in
  let _7 = gc_put64le(b, 5176, 603979778, 553648138) in
  let _8 = gc_put64le(b, 5184, 3758096393, 201326595) in
  let _9 = gc_put64le(b, 5192, 4110417921, 2164260875) in
  let _10 = gc_put64le(b, 5200, 2147483650, 805306378) in
  let _11 = gc_put64le(b, 5208, 3506438150, 4194304006) in
  let _12 = gc_put64le(b, 5216, 117440520, 4110417924) in
  let _13 = gc_put64le(b, 5224, 201326599, 2483027973) in
  let _14 = gc_put64le(b, 5232, 1828716556, 1996488704) in
  let _15 = gc_put64le(b, 5240, 2315255809, 4110417931) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c41 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c41(b:int) -> int =
  let _0 = gc_put64le(b, 5248, 201326601, 704643075) in
  let _1 = gc_put64le(b, 5256, 3607101448, 1828716548) in
  let _2 = gc_put64le(b, 5264, 2483027974, 654311430) in
  let _3 = gc_put64le(b, 5272, 3657433092, 1056964616) in
  let _4 = gc_put64le(b, 5280, 3254779905, 3573547019) in
  let _5 = gc_put64le(b, 5288, 738197514, 4110417922) in
  let _6 = gc_put64le(b, 5296, 201326594, 855638026) in
  let _7 = gc_put64le(b, 5304, 3456106504, 822083588) in
  let _8 = gc_put64le(b, 5312, 3489660930, 2717909002) in
  let _9 = gc_put64le(b, 5320, 1593835529, 570425347) in
  let _10 = gc_put64le(b, 5328, 3741319178, 4093640706) in
  let _11 = gc_put64le(b, 5336, 218103818, 1140850690) in
  let _12 = gc_put64le(b, 5344, 3170893828, 2466250760) in
  let _13 = gc_put64le(b, 5352, 1845493761, 33554443) in
  let _14 = gc_put64le(b, 5360, 4278190084, 1996488712) in
  let _15 = gc_put64le(b, 5368, 2315255812, 1711276040) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_mlkem768_emit: mlk768 gc w32 c42 [effect(mmap)] (b) -> int =.
effect(mmap) fn mlk768_gc_w32_c42(b:int) -> int =
  let _0 = gc_put64le(b, 5376, 2600468488, 3607101444) in
  let _1 = gc_put64le(b, 5384, 704643082, 1979711490) in
  let _2 = gc_put64le(b, 5392, 2332033027, 3120562185) in
  let _3 = gc_put64le(b, 5400, 1191182342, 3154116614) in
  let _4 = gc_put64le(b, 5408, 1157627908, 1375731720) in
  let _5 = gc_put64le(b, 5416, 2936012807, 83886085) in
  let _6 = gc_put64le(b, 5424, 4227858436, 1040187400) in
  let _7 = gc_put64le(b, 5432, 3271557128, 1996488708) in
  let _8 = gc_put64le(b, 5440, 2315255819, 1962934273) in
  let _9 = gc_put64le(b, 5448, 2348810243, 1778384905) in
  let _10 = gc_put64le(b, 5456, 2533359624, 4) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0;

/// gs_multiarch_mlkem768_emit: mmlk gc build w32 [effect(mmap)] (b) -> int =.
effect(mmap) fn mmlk_gc_build_w32(b:int) -> int =
  let _0 = mmlk_gc_w32_c0(b) in
  let _1 = mmlk_gc_w32_c1(b) in
  let _2 = mmlk_gc_w32_c2(b) in
  let _3 = mmlk_gc_w32_c3(b) in
  let _4 = mmlk_gc_w32_c4(b) in
  let _5 = mmlk_gc_w32_c5(b) in
  let _6 = mmlk_gc_w32_c6(b) in
  let _7 = mmlk_gc_w32_c7(b) in
  let _8 = mmlk_gc_w32_c8(b) in
  let _9 = mmlk_gc_w32_c9(b) in
  let _10 = mmlk_gc_w32_c10(b) in
  let _11 = mmlk_gc_w32_c11(b) in
  let _12 = mmlk_gc_w32_c12(b) in
  let _13 = mmlk_gc_w32_c13(b) in
  let _14 = mmlk_gc_w32_c14(b) in
  let _15 = mmlk_gc_w32_c15(b) in
  let _16 = mmlk_gc_w32_c16(b) in
  let _17 = mmlk_gc_w32_c17(b) in
  let _18 = mmlk_gc_w32_c18(b) in
  let _19 = mmlk_gc_w32_c19(b) in
  let _20 = mmlk_gc_w32_c20(b) in
  let _21 = mmlk_gc_w32_c21(b) in
  let _22 = mmlk_gc_w32_c22(b) in
  let _23 = mlk768_gc_w32_c23(b) in
  let _24 = mlk768_gc_w32_c24(b) in
  let _25 = mlk768_gc_w32_c25(b) in
  let _26 = mlk768_gc_w32_c26(b) in
  let _27 = mlk768_gc_w32_c27(b) in
  let _28 = mlk768_gc_w32_c28(b) in
  let _29 = mlk768_gc_w32_c29(b) in
  let _30 = mlk768_gc_w32_c30(b) in
  let _31 = mlk768_gc_w32_c31(b) in
  let _32 = mlk768_gc_w32_c32(b) in
  let _33 = mlk768_gc_w32_c33(b) in
  let _34 = mlk768_gc_w32_c34(b) in
  let _35 = mlk768_gc_w32_c35(b) in
  let _36 = mlk768_gc_w32_c36(b) in
  let _37 = mlk768_gc_w32_c37(b) in
  let _38 = mlk768_gc_w32_c38(b) in
  let _39 = mlk768_gc_w32_c39(b) in
  let _40 = mlk768_gc_w32_c40(b) in
  let _41 = mlk768_gc_w32_c41(b) in
  let _42 = mlk768_gc_w32_c42(b) in
  5463 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35 + _36 + _37 + _38 + _39 + _40 + _41 + _42) & 0);

/// gs_multiarch_mlkem768_emit: gc pfx base [effect(mmap)] (p) -> int =.
effect(mmap) fn gc_pfx_base(p:int) -> int =
  let _b15_u0 = gc_sb_pack8(p, 0, 6877954509372224559, 8) in
  let _b15 = gc_sb_pack8(p, 8, 4050485857858841709, 8) in
  p + ((_b15_u0 + _b15) & 0);

/// gs_multiarch_mlkem768_emit: mmlk gc path [effect(mmap)] (p, arch, m) -> int =.
effect(mmap) fn mmlk_gc_path(p:int, arch:int, m:int) -> int =
  let _0 = gc_pfx_base(p) in
  (arch == 2) ? (
    let _e0 = gc_sb(p, 16, 95) in let _e1 = gc_sb(p, 17, 119) in
    let _e2 = gc_sb(p, 18, 51) in let _e3 = gc_sb(p, 19, 50) in
    let _e4 = gc_sb(p, 20, 46) in let _e5 = gc_sb(p, 21, 119) in
    let _e6 = gc_sb(p, 22, 97) in let _e7 = gc_sb(p, 23, 115) in
    let _e8 = gc_sb(p, 24, 109) in let _e9 = gc_sb(p, 25, 0) in
    p + ((_0 + _e0 + _e1 + _e2 + _e3 + _e4 + _e5 + _e6 + _e7 + _e8 + _e9) & 0)
  ) : (
    let _e0 = gc_sb(p, 16, 95) in
    let _e1 = gc_sb(p, 17, (arch == 0) ? 120 : 97) in
    let _e5 = gc_sb_pack8(p, 18, 1834955830, 4) in
    let _e6 = gc_sb(p, 22, 48 + m) in
    let _e11 = gc_sb_pack8(p, 23, 1718379822, 5) in
    p + ((_0 + _e0 + _e1 + _e5 + _e6 + _e11) & 0)
  );

/// gs_multiarch_mlkem768_emit: mmlk gc ok msg [effect(mmap)] (p) -> int =.
effect(mmap) fn mmlk_gc_ok_msg(p:int) -> int =
  let _b19_u0 = gc_sb_pack8(p, 0, 5425796722368795463, 8) in
  let _b19_u1 = gc_sb_pack8(p, 8, 4706328922239225157, 8) in
  let _b19 = gc_sb_pack8(p, 16, 676691, 4) in
  p + ((_b19_u0 + _b19_u1 + _b19) & 0);



/// gs_multiarch_mlkem768_emit: mmlk gc emit arch modes [effect(mmap,openat,write,fsync,close)] (buf, pbuf, arch, m) -> int =.
effect(mmap,openat,write,fsync,close) fn mmlk_gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? mmlk_gc_build_x64(buf, m) : mmlk_gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 6926 : 6006 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(mmlk_gc_path(pbuf, arch, m), buf, len);

/// gs_multiarch_mlkem768_emit: mmlk gc print ok [effect(mmap,write)] (p) -> int = gc_print_ok_len(mmlk_gc_ok_msg(p), 19);.
effect(mmap,write) fn mmlk_gc_print_ok(p:int) -> int = gc_print_ok_len(mmlk_gc_ok_msg(p), 19);

/// gs_multiarch_mlkem768_emit: main [effect(mmap,openat,write,fsync,close)] (argc) -> int =.
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 0, 0) in
  let _x1 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 0, 1) in
  let _x2 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 0, 2) in
  let _x3 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 0, 3) in
  let _x4 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 0, 4) in
  let _x5 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 0, 5) in
  let _a0 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 1, 0) in
  let _a1 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 1, 1) in
  let _a2 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 1, 2) in
  let _a3 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 1, 3) in
  let _a4 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 1, 4) in
  let _a5 = mmlk_gc_emit_arch_modes(mem, mem + 16384, 1, 5) in
  let lw = mmlk_gc_build_w32(mem + 8192) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 5463 || gc_u8(mem + 8192, 0) != 0 || gc_u8(mem + 8192, 1) != 97 ||
   gc_u8(mem + 8192, 2) != 115 || gc_u8(mem + 8192, 3) != 109 || gc_get32le(mem + 8192, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(mmlk_gc_path(mem + 16384, 2, 0), mem + 8192, lw) in
  (_ww != 0) ? sys_exit(65) :
  (mmlk_gc_print_ok(mem + 24576) == 0) ? 0 : sys_exit(66);
