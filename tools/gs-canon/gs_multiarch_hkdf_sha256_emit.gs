import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_hkdf_sha256_emit.gs — Pure-GS zero-libc 3-way SHA-256 + HMAC-SHA256 + HKDF-SHA256 (RFC 5869 A.1) emitter.
// Spec vector: OKM=3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865 (42 B)
// Verifies GSE4 framed packet (93 B: "GSE4" + seq + ikm_len=22 + ikm(22) + salt(13) + info(10) + exp_okm(42)).
// Emits x86_64 ELF64 (1664 B, m=0..5), aarch64 ELF64 (3136 B, m=0..5), and wasm32-mvp (6118 B):
//   <tmp>/gs_hkdf_x64_m{0..5}.elf, <tmp>/gs_hkdf_a64_m{0..5}.elf, <tmp>/gs_hkdf_w32.wasm
// Modes: 0=valid (rc=0, 42B OKM), 1=1-bit flip (rc=41), 2=truncated (rc=42),
//        3=len overflow (rc=43), 4=bad magic (rc=44), 5=bad seq/replay (rc=45).








/// gs_multiarch_hkdf_sha256_emit: mhkdf gc patch mode [effect(mmap)] (b, foff, loff, m) -> int =.
effect(mmap) fn mhkdf_gc_patch_mode(b:int, foff:int, loff:int, m:int) -> int =
  (m == 1) ? gc_sb(b, foff + 6, gc_u8(b, foff + 6) ^ 1) :
  (m == 2) ? gc_put32le(b, loff, 70) :
  (m == 3) ? gc_sb(b, foff + 5, 250) :
  (m == 4) ? gc_sb(b, foff + 0, 88) :
  (m == 5) ? gc_sb(b, foff + 4, 1) : 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c0(b:int) -> int =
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
  let _12 = gc_put64le(b, 96, 1664, 0) in
  let _13 = gc_put64le(b, 104, 2560, 0) in
  let _14 = gc_put64le(b, 112, 4096, 0) in
  let _15 = gc_put64le(b, 120, 2637532488, 2332033029) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 365325, 1576633088) in
  let _1 = gc_put64le(b, 136, 109786994, 1163085629) in
  let _2 = gc_put64le(b, 144, 2273644340, 251658241) in
  let _3 = gc_put64le(b, 152, 2231649974, 2189758400) in
  let _4 = gc_put64le(b, 160, 251658241, 2198161078) in
  let _5 = gc_put64le(b, 168, 2265913080, 359) in
  let _6 = gc_put64le(b, 176, 22708751, 4186112000) in
  let _7 = gc_put64le(b, 184, 1485246301, 3942645761) in
  let _8 = gc_put64le(b, 192, 117015348, 21398031) in
  let _9 = gc_put64le(b, 200, 109772800, 1163085629) in
  let _10 = gc_put64le(b, 208, 1199902516, 251658241) in
  let _11 = gc_put64le(b, 216, 2231649974, 1116016576) in
  let _12 = gc_put64le(b, 224, 251658241, 2198161078) in
  let _13 = gc_put64le(b, 232, 2265913080, 295) in
  let _14 = gc_put64le(b, 240, 72681, 1032669184) in
  let _15 = gc_put64le(b, 248, 1340, 3518) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 361580544, 1306) in
  let _1 = gc_put64le(b, 264, 5817, 93146112) in
  let _2 = gc_put64le(b, 272, 1388, 72424) in
  let _3 = gc_put64le(b, 280, 898451456, 1317) in
  let _4 = gc_put64le(b, 288, 3376254280, 3103784965) in
  let _5 = gc_put64le(b, 296, 10, 96904435) in
  let _6 = gc_put64le(b, 304, 1477, 1032669185) in
  let _7 = gc_put64le(b, 312, 1348, 8382) in
  let _8 = gc_put64le(b, 320, 361580544, 1448) in
  let _9 = gc_put64le(b, 328, 3001, 93146112) in
  let _10 = gc_put64le(b, 336, 1356, 56040) in
  let _11 = gc_put64le(b, 344, 898451456, 1344) in
  let _12 = gc_put64le(b, 352, 2302512456, 3103784965) in
  let _13 = gc_put64le(b, 360, 32, 2370348275) in
  let _14 = gc_put64le(b, 368, 315445, 1032669184) in
  let _15 = gc_put64le(b, 376, 1428, 2745) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 3332698880, 364549) in
  let _1 = gc_put64le(b, 392, 2370306560, 323389) in
  let _2 = gc_put64le(b, 400, 2145792, 2370306048) in
  let _3 = gc_put64le(b, 408, 348949, 2865408) in
  let _4 = gc_put64le(b, 416, 2370568192, 337669) in
  let _5 = gc_put64le(b, 424, 8775680, 2370306048) in
  let _6 = gc_put64le(b, 432, 334645, 1032669184) in
  let _7 = gc_put64le(b, 440, 1284, 2745) in
  let _8 = gc_put64le(b, 448, 1218769664, 81149325) in
  let _9 = gc_put64le(b, 456, 2370306048, 294453) in
  let _10 = gc_put64le(b, 464, 3117560064, 42) in
  let _11 = gc_put64le(b, 472, 839366159, 1220675846) in
  let _12 = gc_put64le(b, 480, 4282959871, 1976172486) in
  let _13 = gc_put64le(b, 488, 1976731119, 112668) in
  let _14 = gc_put64le(b, 496, 29294592, 1207959552) in
  let _15 = gc_put64le(b, 504, 77739405, 716832768) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 251658240, 3959369989) in
  let _1 = gc_put64le(b, 520, 2735907, 485163008) in
  let _2 = gc_put64le(b, 528, 10943, 3205884672) in
  let _3 = gc_put64le(b, 536, 43, 750718699) in
  let _4 = gc_put64le(b, 544, 3942645760, 2998023) in
  let _5 = gc_put64le(b, 552, 15400960, 15544) in
  let _6 = gc_put64le(b, 560, 1090850560, 1464947280) in
  let _7 = gc_put64le(b, 568, 1032669270, 1264) in
  let _8 = gc_put64le(b, 576, 146391089, 4076863488) in
  let _9 = gc_put64le(b, 584, 1582934856, 3711798600) in
  let _10 = gc_put64le(b, 592, 4076863492, 898451620) in
  let _11 = gc_put64le(b, 600, 1236, 759008584) in
  let _12 = gc_put64le(b, 608, 3103784965, 64) in
  let _13 = gc_put64le(b, 616, 2198255119, 126367472) in
  let _14 = gc_put64le(b, 624, 1221001032, 3388983295) in
  let _15 = gc_put64le(b, 632, 1582952053, 1032669265) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 1356, 2204017907) in
  let _1 = gc_put64le(b, 648, 2370322630, 327485) in
  let _2 = gc_put64le(b, 656, 361580544, 1240) in
  let _3 = gc_put64le(b, 664, 18920, 898451456) in
  let _4 = gc_put64le(b, 672, 1164, 3846016328) in
  let _5 = gc_put64le(b, 680, 3103784964, 64) in
  let _6 = gc_put64le(b, 688, 2198255119, 126377200) in
  let _7 = gc_put64le(b, 696, 1221001032, 3388983295) in
  let _8 = gc_put64le(b, 704, 2370367093, 304949) in
  let _9 = gc_put64le(b, 712, 1032669184, 1280) in
  let _10 = gc_put64le(b, 720, 8377, 1218769664) in
  let _11 = gc_put64le(b, 728, 78790029, 1623064576) in
  let _12 = gc_put64le(b, 736, 1509949440, 1448214763) in
  let _13 = gc_put64le(b, 744, 1032669271, 1312) in
  let _14 = gc_put64le(b, 752, 280608817, 4076863488) in
  let _15 = gc_put64le(b, 760, 2338237256, 2370315276) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 330557, 1587868416) in
  let _1 = gc_put64le(b, 776, 20811080, 3321888773) in
  let _2 = gc_put64le(b, 784, 2373990148, 4169337158) in
  let _3 = gc_put64le(b, 792, 3137828416, 128) in
  let _4 = gc_put64le(b, 800, 1085998571, 2298478592) in
  let _5 = gc_put64le(b, 808, 65061360, 1149880335) in
  let _6 = gc_put64le(b, 816, 2370370591, 114485) in
  let _7 = gc_put64le(b, 824, 1032669184, 1360) in
  let _8 = gc_put64le(b, 832, 2233, 1168503552) in
  let _9 = gc_put64le(b, 840, 960619569, 2323845084) in
  let _10 = gc_put64le(b, 848, 1392508929, 3040185672) in
  let _11 = gc_put64le(b, 856, 1275068420, 2370364929) in
  let _12 = gc_put64le(b, 864, 355133, 2345218304) in
  let _13 = gc_put64le(b, 872, 3356462596, 4287562889) in
  let _14 = gc_put64le(b, 880, 284787649, 1150022005) in
  let _15 = gc_put64le(b, 888, 2302788751, 3368108480) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 3246997767, 315212097) in
  let _1 = gc_put64le(b, 904, 1141106881, 826589233) in
  let _2 = gc_put64le(b, 912, 2404682696, 3498656248) in
  let _3 = gc_put64le(b, 920, 298369345, 1104251201) in
  let _4 = gc_put64le(b, 928, 3239299521, 826542826) in
  let _5 = gc_put64le(b, 936, 3392226498, 3230614531) in
  let _6 = gc_put64le(b, 944, 3834594307, 76140545) in
  let _7 = gc_put64le(b, 952, 2210529167, 3061137657) in
  let _8 = gc_put64le(b, 960, 3375729992, 1207959556) in
  let _9 = gc_put64le(b, 968, 81935757, 146341888) in
  let _10 = gc_put64le(b, 976, 4076863488, 764234917) in
  let _11 = gc_put64le(b, 984, 1236, 3979709772) in
  let _12 = gc_put64le(b, 992, 1275068420, 19807629) in
  let _13 = gc_put64le(b, 1000, 3375431680, 272993089) in
  let _14 = gc_put64le(b, 1008, 1103137089, 1090963649) in
  let _15 = gc_put64le(b, 1016, 3242312073, 3368094665) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 3224454169, 1103638852) in
  let _1 = gc_put64le(b, 1032, 1091589515, 591777929) in
  let _2 = gc_put64le(b, 1040, 3539407941, 408232769) in
  let _3 = gc_put64le(b, 1048, 1104163137, 1142703363) in
  let _4 = gc_put64le(b, 1056, 54640641, 54628100) in
  let _5 = gc_put64le(b, 1064, 2302774788, 1166754242) in
  let _6 = gc_put64le(b, 1072, 3230220544, 46711105) in
  let _7 = gc_put64le(b, 1080, 1103202625, 3238906305) in
  let _8 = gc_put64le(b, 1088, 826545864, 3358672064) in
  let _9 = gc_put64le(b, 1096, 5606209, 71666501) in
  let _10 = gc_put64le(b, 1104, 139299653, 1171491137) in
  let _11 = gc_put64le(b, 1112, 558154529, 3357623754) in
  let _12 = gc_put64le(b, 1120, 1171468609, 21087025) in
  let _13 = gc_put64le(b, 1128, 1166754243, 1166623000) in
  let _14 = gc_put64le(b, 1136, 1166754076, 1166622996) in
  let _15 = gc_put64le(b, 1144, 1166754072, 1166622992) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 1166754068, 3489743884) in
  let _1 = gc_put64le(b, 1160, 272992577, 138775361) in
  let _2 = gc_put64le(b, 1168, 205883713, 71666497) in
  let _3 = gc_put64le(b, 1176, 138774849, 4557633) in
  let _4 = gc_put64le(b, 1184, 71665985, 1171915077) in
  let _5 = gc_put64le(b, 1192, 4278211977, 1090094017) in
  let _6 = gc_put64le(b, 1200, 4281763087, 2370371583) in
  let _7 = gc_put64le(b, 1208, 250685, 898451456) in
  let _8 = gc_put64le(b, 1216, 1004, 76269873) in
  let _9 = gc_put64le(b, 1224, 2399404430, 4186161663) in
  let _10 = gc_put64le(b, 1232, 1542681864, 1086620481) in
  let _11 = gc_put64le(b, 1240, 4294864361, 2370330623) in
  let _12 = gc_put64le(b, 1248, 240437, 2345218304) in
  let _13 = gc_put64le(b, 1256, 3356462596, 4287562889) in
  let _14 = gc_put64le(b, 1264, 150569921, 2428760437) in
  let _15 = gc_put64le(b, 1272, 1779033703, 3144134277) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 1013904242, 2773480762) in
  let _1 = gc_put64le(b, 1288, 1359893119, 2600822924) in
  let _2 = gc_put64le(b, 1296, 528734635, 1541459225) in
  let _3 = gc_put64le(b, 1304, 1116352408, 1899447441) in
  let _4 = gc_put64le(b, 1312, 3049323471, 3921009573) in
  let _5 = gc_put64le(b, 1320, 961987163, 1508970993) in
  let _6 = gc_put64le(b, 1328, 2453635748, 2870763221) in
  let _7 = gc_put64le(b, 1336, 3624381080, 310598401) in
  let _8 = gc_put64le(b, 1344, 607225278, 1426881987) in
  let _9 = gc_put64le(b, 1352, 1925078388, 2162078206) in
  let _10 = gc_put64le(b, 1360, 2614888103, 3248222580) in
  let _11 = gc_put64le(b, 1368, 3835390401, 4022224774) in
  let _12 = gc_put64le(b, 1376, 264347078, 604807628) in
  let _13 = gc_put64le(b, 1384, 770255983, 1249150122) in
  let _14 = gc_put64le(b, 1392, 1555081692, 1996064986) in
  let _15 = gc_put64le(b, 1400, 2554220882, 2821834349) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 2952996808, 3210313671) in
  let _1 = gc_put64le(b, 1416, 3336571891, 3584528711) in
  let _2 = gc_put64le(b, 1424, 113926993, 338241895) in
  let _3 = gc_put64le(b, 1432, 666307205, 773529912) in
  let _4 = gc_put64le(b, 1440, 1294757372, 1396182291) in
  let _5 = gc_put64le(b, 1448, 1695183700, 1986661051) in
  let _6 = gc_put64le(b, 1456, 2177026350, 2456956037) in
  let _7 = gc_put64le(b, 1464, 2730485921, 2820302411) in
  let _8 = gc_put64le(b, 1472, 3259730800, 3345764771) in
  let _9 = gc_put64le(b, 1480, 3516065817, 3600352804) in
  let _10 = gc_put64le(b, 1488, 4094571909, 275423344) in
  let _11 = gc_put64le(b, 1496, 430227734, 506948616) in
  let _12 = gc_put64le(b, 1504, 659060556, 883997877) in
  let _13 = gc_put64le(b, 1512, 958139571, 1322822218) in
  let _14 = gc_put64le(b, 1520, 1537002063, 1747873779) in
  let _15 = gc_put64le(b, 1528, 1955562222, 2024104815) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc x64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_x64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 2227730452, 2361852424) in
  let _1 = gc_put64le(b, 1544, 2428436474, 2756734187) in
  let _2 = gc_put64le(b, 1552, 3204031479, 3329325298) in
  let _3 = gc_put64le(b, 1560, 93, 876958535) in
  let _4 = gc_put64le(b, 1568, 185275904, 185273099) in
  let _5 = gc_put64le(b, 1576, 185273099, 185273099) in
  let _6 = gc_put64le(b, 1584, 185273099, 185273099) in
  let _7 = gc_put64le(b, 1592, 50462976, 117835012) in
  let _8 = gc_put64le(b, 1600, 185207048, 4075941900) in
  let _9 = gc_put64le(b, 1608, 4143314163, 1023015159) in
  let _10 = gc_put64le(b, 1616, 4196753330, 2423969196) in
  let _11 = gc_put64le(b, 1624, 3496234819, 757739318) in
  let _12 = gc_put64le(b, 1632, 3482323501, 1565284890) in
  let _13 = gc_put64le(b, 1640, 3965070768, 884983236) in
  let _14 = gc_put64le(b, 1648, 3574100480, 1478002616) in
  let _15 = gc_put64le(b, 1656, 258379877, 17439) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc build x64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mhkdf_gc_build_x64(b:int, m:int) -> int =
  let _c0 = mhkdf_gc_x64_c0(b) in
  let _c1 = mhkdf_gc_x64_c1(b) in
  let _c2 = mhkdf_gc_x64_c2(b) in
  let _c3 = mhkdf_gc_x64_c3(b) in
  let _c4 = mhkdf_gc_x64_c4(b) in
  let _c5 = mhkdf_gc_x64_c5(b) in
  let _c6 = mhkdf_gc_x64_c6(b) in
  let _c7 = mhkdf_gc_x64_c7(b) in
  let _c8 = mhkdf_gc_x64_c8(b) in
  let _c9 = mhkdf_gc_x64_c9(b) in
  let _c10 = mhkdf_gc_x64_c10(b) in
  let _c11 = mhkdf_gc_x64_c11(b) in
  let _c12 = mhkdf_gc_x64_c12(b) in
  let _pm = mhkdf_gc_patch_mode(b, 1564, 1560, m) in
  1664 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _pm) & 0);

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c0(b:int) -> int =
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
  let _12 = gc_put64le(b, 96, 3136, 0) in
  let _13 = gc_put64le(b, 104, 4032, 0) in
  let _14 = gc_put64le(b, 112, 4096, 0) in
  let _15 = gc_put64le(b, 120, 268458803, 268459572) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 268458688, 3107979265) in
  let _1 = gc_put64le(b, 136, 1895920703, 1409286659) in
  let _2 = gc_put64le(b, 144, 3107979874, 1384802531) in
  let _3 = gc_put64le(b, 152, 1923516579, 1795358815) in
  let _4 = gc_put64le(b, 160, 1409297505, 960500322) in
  let _5 = gc_put64le(b, 168, 1895825503, 1409297473) in
  let _6 = gc_put64le(b, 176, 960501346, 1895848031) in
  let _7 = gc_put64le(b, 184, 1409297256, 1409297155) in
  let _8 = gc_put64le(b, 192, 1895920703, 1409297160) in
  let _9 = gc_put64le(b, 200, 335544335, 1895831615) in
  let _10 = gc_put64le(b, 208, 1409296995, 3107979874) in
  let _11 = gc_put64le(b, 216, 1384802531, 1923516579) in
  let _12 = gc_put64le(b, 224, 1795358815, 1409296961) in
  let _13 = gc_put64le(b, 232, 960500322, 1895825503) in
  let _14 = gc_put64le(b, 240, 1409296929, 960501346) in
  let _15 = gc_put64le(b, 248, 1895848031, 1409296712) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 335544647, 2432725600) in
  let _1 = gc_put64le(b, 264, 3531604385, 2432703074) in
  let _2 = gc_put64le(b, 272, 3531604675, 2432696964) in
  let _3 = gc_put64le(b, 280, 2483028299, 960538208) in
  let _4 = gc_put64le(b, 288, 956416640, 960539232) in
  let _5 = gc_put64le(b, 296, 956417664, 960540256) in
  let _6 = gc_put64le(b, 304, 956418688, 960541280) in
  let _7 = gc_put64le(b, 312, 956419712, 960542304) in
  let _8 = gc_put64le(b, 320, 956420736, 960543328) in
  let _9 = gc_put64le(b, 328, 956421760, 960544352) in
  let _10 = gc_put64le(b, 336, 956422784, 960545376) in
  let _11 = gc_put64le(b, 344, 956423808, 960546400) in
  let _12 = gc_put64le(b, 352, 956424832, 960547424) in
  let _13 = gc_put64le(b, 360, 956425856, 1384120352) in
  let _14 = gc_put64le(b, 368, 956426880, 2432696960) in
  let _15 = gc_put64le(b, 376, 3531604993, 2432811650) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 3531604323, 2432729732) in
  let _1 = gc_put64le(b, 392, 2483028271, 960529024) in
  let _2 = gc_put64le(b, 400, 956416640, 960530048) in
  let _3 = gc_put64le(b, 408, 956417664, 960531072) in
  let _4 = gc_put64le(b, 416, 956418688, 960532096) in
  let _5 = gc_put64le(b, 424, 956419712, 960533120) in
  let _6 = gc_put64le(b, 432, 956420736, 960534144) in
  let _7 = gc_put64le(b, 440, 956421760, 960535168) in
  let _8 = gc_put64le(b, 448, 956422784, 960536192) in
  let _9 = gc_put64le(b, 456, 956423808, 960537216) in
  let _10 = gc_put64le(b, 464, 956424832, 960538240) in
  let _11 = gc_put64le(b, 472, 956425856, 960539264) in
  let _12 = gc_put64le(b, 480, 956426880, 960540288) in
  let _13 = gc_put64le(b, 488, 956427904, 960541312) in
  let _14 = gc_put64le(b, 496, 956428928, 960542336) in
  let _15 = gc_put64le(b, 504, 956429952, 960543360) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 956430976, 960544384) in
  let _1 = gc_put64le(b, 520, 956432000, 960545408) in
  let _2 = gc_put64le(b, 528, 956433024, 960546432) in
  let _3 = gc_put64le(b, 536, 956434048, 960547456) in
  let _4 = gc_put64le(b, 544, 956435072, 960548480) in
  let _5 = gc_put64le(b, 552, 956436096, 960549504) in
  let _6 = gc_put64le(b, 560, 956437120, 960550528) in
  let _7 = gc_put64le(b, 568, 956438144, 960551552) in
  let _8 = gc_put64le(b, 576, 956439168, 960552576) in
  let _9 = gc_put64le(b, 584, 956440192, 960553600) in
  let _10 = gc_put64le(b, 592, 956441216, 960554624) in
  let _11 = gc_put64le(b, 600, 956442240, 960555648) in
  let _12 = gc_put64le(b, 608, 956443264, 960556672) in
  let _13 = gc_put64le(b, 616, 956444288, 960557696) in
  let _14 = gc_put64le(b, 624, 956445312, 960558720) in
  let _15 = gc_put64le(b, 632, 956446336, 960559744) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 956447360, 960560768) in
  let _1 = gc_put64le(b, 648, 956448384, 960538208) in
  let _2 = gc_put64le(b, 656, 956449408, 960539232) in
  let _3 = gc_put64le(b, 664, 956450432, 960540256) in
  let _4 = gc_put64le(b, 672, 956451456, 960541280) in
  let _5 = gc_put64le(b, 680, 956452480, 960542304) in
  let _6 = gc_put64le(b, 688, 956453504, 960543328) in
  let _7 = gc_put64le(b, 696, 956454528, 960544352) in
  let _8 = gc_put64le(b, 704, 956455552, 960545376) in
  let _9 = gc_put64le(b, 712, 956456576, 960546400) in
  let _10 = gc_put64le(b, 720, 956457600, 960547424) in
  let _11 = gc_put64le(b, 728, 956458624, 1384120384) in
  let _12 = gc_put64le(b, 736, 956459648, 2432696960) in
  let _13 = gc_put64le(b, 744, 3531604993, 2432811650) in
  let _14 = gc_put64le(b, 752, 3531605347, 2432778884) in
  let _15 = gc_put64le(b, 760, 2483028179, 960578176) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 956367488, 960579200) in
  let _1 = gc_put64le(b, 776, 956368512, 960580224) in
  let _2 = gc_put64le(b, 784, 956369536, 960581248) in
  let _3 = gc_put64le(b, 792, 956370560, 960582272) in
  let _4 = gc_put64le(b, 800, 956371584, 960583296) in
  let _5 = gc_put64le(b, 808, 956372608, 960584320) in
  let _6 = gc_put64le(b, 816, 956373632, 960585344) in
  let _7 = gc_put64le(b, 824, 956374656, 960586368) in
  let _8 = gc_put64le(b, 832, 956375680, 960587392) in
  let _9 = gc_put64le(b, 840, 956376704, 1384120323) in
  let _10 = gc_put64le(b, 848, 960529028, 960548453) in
  let _11 = gc_put64le(b, 856, 1241841796, 704905315) in
  let _12 = gc_put64le(b, 864, 960530052, 960549477) in
  let _13 = gc_put64le(b, 872, 1241841796, 704905315) in
  let _14 = gc_put64le(b, 880, 960531076, 960550501) in
  let _15 = gc_put64le(b, 888, 1241841796, 704905315) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 960532100, 960551525) in
  let _1 = gc_put64le(b, 904, 1241841796, 704905315) in
  let _2 = gc_put64le(b, 912, 960533124, 960552549) in
  let _3 = gc_put64le(b, 920, 1241841796, 704905315) in
  let _4 = gc_put64le(b, 928, 960534148, 960553573) in
  let _5 = gc_put64le(b, 936, 1241841796, 704905315) in
  let _6 = gc_put64le(b, 944, 960535172, 960554597) in
  let _7 = gc_put64le(b, 952, 1241841796, 704905315) in
  let _8 = gc_put64le(b, 960, 960536196, 960555621) in
  let _9 = gc_put64le(b, 968, 1241841796, 704905315) in
  let _10 = gc_put64le(b, 976, 960537220, 960556645) in
  let _11 = gc_put64le(b, 984, 1241841796, 704905315) in
  let _12 = gc_put64le(b, 992, 960538244, 960557669) in
  let _13 = gc_put64le(b, 1000, 1241841796, 704905315) in
  let _14 = gc_put64le(b, 1008, 960539268, 960558693) in
  let _15 = gc_put64le(b, 1016, 1241841796, 704905315) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 960540292, 960559717) in
  let _1 = gc_put64le(b, 1032, 1241841796, 704905315) in
  let _2 = gc_put64le(b, 1040, 960541316, 960560741) in
  let _3 = gc_put64le(b, 1048, 1241841796, 704905315) in
  let _4 = gc_put64le(b, 1056, 960542340, 960561765) in
  let _5 = gc_put64le(b, 1064, 1241841796, 704905315) in
  let _6 = gc_put64le(b, 1072, 960543364, 960562789) in
  let _7 = gc_put64le(b, 1080, 1241841796, 704905315) in
  let _8 = gc_put64le(b, 1088, 960544388, 960563813) in
  let _9 = gc_put64le(b, 1096, 1241841796, 704905315) in
  let _10 = gc_put64le(b, 1104, 960545412, 960564837) in
  let _11 = gc_put64le(b, 1112, 1241841796, 704905315) in
  let _12 = gc_put64le(b, 1120, 960546436, 960565861) in
  let _13 = gc_put64le(b, 1128, 1241841796, 704905315) in
  let _14 = gc_put64le(b, 1136, 960547460, 960566885) in
  let _15 = gc_put64le(b, 1144, 1241841796, 704905315) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 960548484, 960567909) in
  let _1 = gc_put64le(b, 1160, 1241841796, 704905315) in
  let _2 = gc_put64le(b, 1168, 960549508, 960568933) in
  let _3 = gc_put64le(b, 1176, 1241841796, 704905315) in
  let _4 = gc_put64le(b, 1184, 960550532, 960569957) in
  let _5 = gc_put64le(b, 1192, 1241841796, 704905315) in
  let _6 = gc_put64le(b, 1200, 960551556, 960570981) in
  let _7 = gc_put64le(b, 1208, 1241841796, 704905315) in
  let _8 = gc_put64le(b, 1216, 960552580, 960572005) in
  let _9 = gc_put64le(b, 1224, 1241841796, 704905315) in
  let _10 = gc_put64le(b, 1232, 960553604, 960573029) in
  let _11 = gc_put64le(b, 1240, 1241841796, 704905315) in
  let _12 = gc_put64le(b, 1248, 960554628, 960574053) in
  let _13 = gc_put64le(b, 1256, 1241841796, 704905315) in
  let _14 = gc_put64le(b, 1264, 960555652, 960575077) in
  let _15 = gc_put64le(b, 1272, 1241841796, 704905315) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 960556676, 960576101) in
  let _1 = gc_put64le(b, 1288, 1241841796, 704905315) in
  let _2 = gc_put64le(b, 1296, 960557700, 960577125) in
  let _3 = gc_put64le(b, 1304, 1241841796, 704905315) in
  let _4 = gc_put64le(b, 1312, 960558724, 960578149) in
  let _5 = gc_put64le(b, 1320, 1241841796, 704905315) in
  let _6 = gc_put64le(b, 1328, 960559748, 960579173) in
  let _7 = gc_put64le(b, 1336, 1241841796, 704905315) in
  let _8 = gc_put64le(b, 1344, 960560772, 960580197) in
  let _9 = gc_put64le(b, 1352, 1241841796, 704905315) in
  let _10 = gc_put64le(b, 1360, 960561796, 960581221) in
  let _11 = gc_put64le(b, 1368, 1241841796, 704905315) in
  let _12 = gc_put64le(b, 1376, 960562820, 960582245) in
  let _13 = gc_put64le(b, 1384, 1241841796, 704905315) in
  let _14 = gc_put64le(b, 1392, 960563844, 960583269) in
  let _15 = gc_put64le(b, 1400, 1241841796, 704905315) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 960564868, 960584293) in
  let _1 = gc_put64le(b, 1416, 1241841796, 704905315) in
  let _2 = gc_put64le(b, 1424, 960565892, 960585317) in
  let _3 = gc_put64le(b, 1432, 1241841796, 704905315) in
  let _4 = gc_put64le(b, 1440, 960566916, 960586341) in
  let _5 = gc_put64le(b, 1448, 1241841796, 704905315) in
  let _6 = gc_put64le(b, 1456, 960567940, 960587365) in
  let _7 = gc_put64le(b, 1464, 1241841796, 704905315) in
  let _8 = gc_put64le(b, 1472, 960568964, 960588389) in
  let _9 = gc_put64le(b, 1480, 1241841796, 704905315) in
  let _10 = gc_put64le(b, 1488, 960569988, 960589413) in
  let _11 = gc_put64le(b, 1496, 1241841796, 704905315) in
  let _12 = gc_put64le(b, 1504, 960571012, 960590437) in
  let _13 = gc_put64le(b, 1512, 1241841796, 704905315) in
  let _14 = gc_put64le(b, 1520, 1895825535, 1409286401) in
  let _15 = gc_put64le(b, 1528, 3531606024, 3531604000) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 2432729729, 3531605314) in
  let _1 = gc_put64le(b, 1544, 3556769793, 3531603968) in
  let _2 = gc_put64le(b, 1552, 335544331, 3531605280) in
  let _3 = gc_put64le(b, 1560, 335544329, 3531605312) in
  let _4 = gc_put64le(b, 1568, 335544327, 3531605344) in
  let _5 = gc_put64le(b, 1576, 335544325, 3531605376) in
  let _6 = gc_put64le(b, 1584, 335544323, 3531605408) in
  let _7 = gc_put64le(b, 1592, 335544321, 3531606952) in
  let _8 = gc_put64le(b, 1600, 3556769793, 2854093820) in
  let _9 = gc_put64le(b, 1608, 2852258809, 2852324346) in
  let _10 = gc_put64le(b, 1616, 2852389883, 2432877194) in
  let _11 = gc_put64le(b, 1624, 4164905311, 3531603973) in
  let _12 = gc_put64le(b, 1632, 4163201375, 2432704677) in
  let _13 = gc_put64le(b, 1640, 4043374783, 1426063267) in
  let _14 = gc_put64le(b, 1648, 3531603973, 4043309247) in
  let _15 = gc_put64le(b, 1656, 946169862, 941975878) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 2432697509, 1795227839) in
  let _1 = gc_put64le(b, 1672, 1426063203, 2432975499) in
  let _2 = gc_put64le(b, 1680, 3531603973, 1384122055) in
  let _3 = gc_put64le(b, 1688, 946170182, 1241972934) in
  let _4 = gc_put64le(b, 1696, 941975910, 2432697509) in
  let _5 = gc_put64le(b, 1704, 4043374783, 1426063203) in
  let _6 = gc_put64le(b, 1712, 3531603973, 946170662) in
  let _7 = gc_put64le(b, 1720, 2432762216, 941975814) in
  let _8 = gc_put64le(b, 1728, 2432697509, 1796866239) in
  let _9 = gc_put64le(b, 1736, 1426063203, 2852848608) in
  let _10 = gc_put64le(b, 1744, 2432762689, 2432942722) in
  let _11 = gc_put64le(b, 1752, 2483027993, 2432877194) in
  let _12 = gc_put64le(b, 1760, 2432975499, 3531603973) in
  let _13 = gc_put64le(b, 1768, 1384123271, 946170182) in
  let _14 = gc_put64le(b, 1776, 1241972934, 941975910) in
  let _15 = gc_put64le(b, 1784, 2432697509, 4043374783) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 1426063203, 2432942728) in
  let _1 = gc_put64le(b, 1800, 2432762217, 3531603973) in
  let _2 = gc_put64le(b, 1808, 946170118, 941975846) in
  let _3 = gc_put64le(b, 1816, 2432697509, 4043342015) in
  let _4 = gc_put64le(b, 1824, 1426063235, 2852848608) in
  let _5 = gc_put64le(b, 1832, 3531607041, 2853897186) in
  let _6 = gc_put64le(b, 1840, 2483027971, 2853962750) in
  let _7 = gc_put64le(b, 1848, 3596551104, 2854093816) in
  let _8 = gc_put64le(b, 1856, 2852258807, 2433106570) in
  let _9 = gc_put64le(b, 1864, 3531603973, 4163201375) in
  let _10 = gc_put64le(b, 1872, 2432704677, 4043440319) in
  let _11 = gc_put64le(b, 1880, 1426063267, 3531603973) in
  let _12 = gc_put64le(b, 1888, 946169862, 941975878) in
  let _13 = gc_put64le(b, 1896, 2432697509, 1795227839) in
  let _14 = gc_put64le(b, 1904, 1426063235, 1384124422) in
  let _15 = gc_put64le(b, 1912, 941713734, 285221925) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 1895891135, 1409286249) in
  let _1 = gc_put64le(b, 1928, 3531608086, 335544322) in
  let _2 = gc_put64le(b, 1936, 3531606038, 1394438182) in
  let _3 = gc_put64le(b, 1944, 1522534598, 2334065349) in
  let _4 = gc_put64le(b, 1952, 2432696485, 3531604103) in
  let _5 = gc_put64le(b, 1960, 3406233765, 3089459526) in
  let _6 = gc_put64le(b, 1968, 268441669, 2433237643) in
  let _7 = gc_put64le(b, 1976, 3107979430, 3103785318) in
  let _8 = gc_put64le(b, 1984, 3107980454, 3103786342) in
  let _9 = gc_put64le(b, 1992, 3107981478, 3103787366) in
  let _10 = gc_put64le(b, 2000, 3107982502, 3103788390) in
  let _11 = gc_put64le(b, 2008, 3107983526, 3103789414) in
  let _12 = gc_put64le(b, 2016, 3107984550, 3103790438) in
  let _13 = gc_put64le(b, 2024, 3107985574, 3103791462) in
  let _14 = gc_put64le(b, 2032, 3107986598, 3103792486) in
  let _15 = gc_put64le(b, 2040, 3531603989, 1796604607) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 1409290850, 2333409605) in
  let _1 = gc_put64le(b, 2056, 2433303180, 3531603974) in
  let _2 = gc_put64le(b, 2064, 3093719207, 1522534631) in
  let _3 = gc_put64le(b, 2072, 3089525127, 2432700614) in
  let _4 = gc_put64le(b, 2080, 4043374815, 1426063203) in
  let _5 = gc_put64le(b, 2088, 3531605896, 3406299336) in
  let _6 = gc_put64le(b, 2096, 3093850503, 327621865) in
  let _7 = gc_put64le(b, 2104, 327633133, 1392737511) in
  let _8 = gc_put64le(b, 2112, 1242104039, 1242366183) in
  let _9 = gc_put64le(b, 2120, 3531604232, 3406299336) in
  let _10 = gc_put64le(b, 2128, 3093850510, 328091081) in
  let _11 = gc_put64le(b, 2136, 328093133, 1393196494) in
  let _12 = gc_put64le(b, 2144, 1242104270, 1242366414) in
  let _13 = gc_put64le(b, 2152, 185467111, 3531606024) in
  let _14 = gc_put64le(b, 2160, 3406299336, 3093850505) in
  let _15 = gc_put64le(b, 2168, 185139431, 3531604872) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 3406299336, 3093850505) in
  let _1 = gc_put64le(b, 2184, 185139431, 3089525127) in
  let _2 = gc_put64le(b, 2192, 2432700614, 4043571423) in
  let _3 = gc_put64le(b, 2200, 1426062467, 2433270413) in
  let _4 = gc_put64le(b, 2208, 3107979622, 3103785382) in
  let _5 = gc_put64le(b, 2216, 3107980646, 3103786406) in
  let _6 = gc_put64le(b, 2224, 3107981670, 3103787430) in
  let _7 = gc_put64le(b, 2232, 3107982694, 3103788454) in
  let _8 = gc_put64le(b, 2240, 3107983718, 3103789478) in
  let _9 = gc_put64le(b, 2248, 3107984742, 3103790502) in
  let _10 = gc_put64le(b, 2256, 3107985766, 3103791526) in
  let _11 = gc_put64le(b, 2264, 3107986790, 3103792550) in
  let _12 = gc_put64le(b, 2272, 268439502, 3531603974) in
  let _13 = gc_put64le(b, 2280, 3107983783, 327620840) in
  let _14 = gc_put64le(b, 2288, 327625961, 327640295) in
  let _15 = gc_put64le(b, 2296, 1242038503, 1242104039) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 3107983784, 3107984809) in
  let _1 = gc_put64le(b, 2312, 168362249, 707265512) in
  let _2 = gc_put64le(b, 2320, 3107985839, 168755464) in
  let _3 = gc_put64le(b, 2328, 1242104072, 3107986857) in
  let _4 = gc_put64le(b, 2336, 185139431, 185073895) in
  let _5 = gc_put64le(b, 2344, 3093719497, 185139431) in
  let _6 = gc_put64le(b, 2352, 3093719433, 185139431) in
  let _7 = gc_put64le(b, 2360, 3107979688, 327682313) in
  let _8 = gc_put64le(b, 2368, 327693583, 327702792) in
  let _9 = gc_put64le(b, 2376, 1242104072, 1242497288) in
  let _10 = gc_put64le(b, 2384, 3107979689, 3107980719) in
  let _11 = gc_put64le(b, 2392, 3107981744, 168755505) in
  let _12 = gc_put64le(b, 2400, 168821033, 168821231) in
  let _13 = gc_put64le(b, 2408, 1242104369, 1242497585) in
  let _14 = gc_put64le(b, 2416, 185663752, 3107985833) in
  let _15 = gc_put64le(b, 2424, 3103792553, 3107984809) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 3103791529, 3107983785) in
  let _1 = gc_put64le(b, 2440, 3103790505, 3107982761) in
  let _2 = gc_put64le(b, 2448, 185008425, 3103789481) in
  let _3 = gc_put64le(b, 2456, 3107981737, 3103788457) in
  let _4 = gc_put64le(b, 2464, 3107980713, 3103787433) in
  let _5 = gc_put64le(b, 2472, 3107979689, 3103786409) in
  let _6 = gc_put64le(b, 2480, 185073895, 3103785383) in
  let _7 = gc_put64le(b, 2488, 2432700614, 4043571423) in
  let _8 = gc_put64le(b, 2496, 1426061635, 3107979622) in
  let _9 = gc_put64le(b, 2504, 3107979687, 185008326) in
  let _10 = gc_put64le(b, 2512, 3103785318, 3107980646) in
  let _11 = gc_put64le(b, 2520, 3107980711, 185008326) in
  let _12 = gc_put64le(b, 2528, 3103786342, 3107981670) in
  let _13 = gc_put64le(b, 2536, 3107981735, 185008326) in
  let _14 = gc_put64le(b, 2544, 3103787366, 3107982694) in
  let _15 = gc_put64le(b, 2552, 3107982759, 185008326) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 3103788390, 3107983718) in
  let _1 = gc_put64le(b, 2568, 3107983783, 185008326) in
  let _2 = gc_put64le(b, 2576, 3103789414, 3107984742) in
  let _3 = gc_put64le(b, 2584, 3107984807, 185008326) in
  let _4 = gc_put64le(b, 2592, 3103790438, 3107985766) in
  let _5 = gc_put64le(b, 2600, 3107985831, 185008326) in
  let _6 = gc_put64le(b, 2608, 3103791462, 3107986790) in
  let _7 = gc_put64le(b, 2616, 3107986855, 185008326) in
  let _8 = gc_put64le(b, 2624, 3103792486, 2432762549) in
  let _9 = gc_put64le(b, 2632, 402653037, 3107979622) in
  let _10 = gc_put64le(b, 2640, 1522534598, 3103785702) in
  let _11 = gc_put64le(b, 2648, 3107980646, 1522534598) in
  let _12 = gc_put64le(b, 2656, 3103786726, 3107981670) in
  let _13 = gc_put64le(b, 2664, 1522534598, 3103787750) in
  let _14 = gc_put64le(b, 2672, 3107982694, 1522534598) in
  let _15 = gc_put64le(b, 2680, 3103788774, 3107983718) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 1522534598, 3103789798) in
  let _1 = gc_put64le(b, 2696, 3107984742, 1522534598) in
  let _2 = gc_put64le(b, 2704, 3103790822, 3107985766) in
  let _3 = gc_put64le(b, 2712, 1522534598, 3103791846) in
  let _4 = gc_put64le(b, 2720, 3107986790, 1522534598) in
  let _5 = gc_put64le(b, 2728, 3103792870, 2853700606) in
  let _6 = gc_put64le(b, 2736, 3596551104, 0) in
  let _7 = gc_put64le(b, 2744, 1779033703, 3144134277) in
  let _8 = gc_put64le(b, 2752, 1013904242, 2773480762) in
  let _9 = gc_put64le(b, 2760, 1359893119, 2600822924) in
  let _10 = gc_put64le(b, 2768, 528734635, 1541459225) in
  let _11 = gc_put64le(b, 2776, 1116352408, 1899447441) in
  let _12 = gc_put64le(b, 2784, 3049323471, 3921009573) in
  let _13 = gc_put64le(b, 2792, 961987163, 1508970993) in
  let _14 = gc_put64le(b, 2800, 2453635748, 2870763221) in
  let _15 = gc_put64le(b, 2808, 3624381080, 310598401) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc a64 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_a64_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 607225278, 1426881987) in
  let _1 = gc_put64le(b, 2824, 1925078388, 2162078206) in
  let _2 = gc_put64le(b, 2832, 2614888103, 3248222580) in
  let _3 = gc_put64le(b, 2840, 3835390401, 4022224774) in
  let _4 = gc_put64le(b, 2848, 264347078, 604807628) in
  let _5 = gc_put64le(b, 2856, 770255983, 1249150122) in
  let _6 = gc_put64le(b, 2864, 1555081692, 1996064986) in
  let _7 = gc_put64le(b, 2872, 2554220882, 2821834349) in
  let _8 = gc_put64le(b, 2880, 2952996808, 3210313671) in
  let _9 = gc_put64le(b, 2888, 3336571891, 3584528711) in
  let _10 = gc_put64le(b, 2896, 113926993, 338241895) in
  let _11 = gc_put64le(b, 2904, 666307205, 773529912) in
  let _12 = gc_put64le(b, 2912, 1294757372, 1396182291) in
  let _13 = gc_put64le(b, 2920, 1695183700, 1986661051) in
  let _14 = gc_put64le(b, 2928, 2177026350, 2456956037) in
  let _15 = gc_put64le(b, 2936, 2730485921, 2820302411) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc a64 c23 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_a64_c23(b:int) -> int =
  let _0 = gc_put64le(b, 2944, 3259730800, 3345764771) in
  let _1 = gc_put64le(b, 2952, 3516065817, 3600352804) in
  let _2 = gc_put64le(b, 2960, 4094571909, 275423344) in
  let _3 = gc_put64le(b, 2968, 430227734, 506948616) in
  let _4 = gc_put64le(b, 2976, 659060556, 883997877) in
  let _5 = gc_put64le(b, 2984, 958139571, 1322822218) in
  let _6 = gc_put64le(b, 2992, 1537002063, 1747873779) in
  let _7 = gc_put64le(b, 3000, 1955562222, 2024104815) in
  let _8 = gc_put64le(b, 3008, 2227730452, 2361852424) in
  let _9 = gc_put64le(b, 3016, 2428436474, 2756734187) in
  let _10 = gc_put64le(b, 3024, 3204031479, 3329325298) in
  let _11 = gc_put64le(b, 3032, 93, 876958535) in
  let _12 = gc_put64le(b, 3040, 185275904, 185273099) in
  let _13 = gc_put64le(b, 3048, 185273099, 185273099) in
  let _14 = gc_put64le(b, 3056, 185273099, 185273099) in
  let _15 = gc_put64le(b, 3064, 50462976, 117835012) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc a64 c24 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_a64_c24(b:int) -> int =
  let _0 = gc_put64le(b, 3072, 185207048, 4075941900) in
  let _1 = gc_put64le(b, 3080, 4143314163, 1023015159) in
  let _2 = gc_put64le(b, 3088, 4196753330, 2423969196) in
  let _3 = gc_put64le(b, 3096, 3496234819, 757739318) in
  let _4 = gc_put64le(b, 3104, 3482323501, 1565284890) in
  let _5 = gc_put64le(b, 3112, 3965070768, 884983236) in
  let _6 = gc_put64le(b, 3120, 3574100480, 1478002616) in
  let _7 = gc_put64le(b, 3128, 101, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc build a64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mhkdf_gc_build_a64(b:int, m:int) -> int =
  let _c0 = mhkdf_gc_a64_c0(b) in
  let _c1 = mhkdf_gc_a64_c1(b) in
  let _c2 = mhkdf_gc_a64_c2(b) in
  let _c3 = mhkdf_gc_a64_c3(b) in
  let _c4 = mhkdf_gc_a64_c4(b) in
  let _c5 = mhkdf_gc_a64_c5(b) in
  let _c6 = mhkdf_gc_a64_c6(b) in
  let _c7 = mhkdf_gc_a64_c7(b) in
  let _c8 = mhkdf_gc_a64_c8(b) in
  let _c9 = mhkdf_gc_a64_c9(b) in
  let _c10 = mhkdf_gc_a64_c10(b) in
  let _c11 = mhkdf_gc_a64_c11(b) in
  let _c12 = mhkdf_gc_a64_c12(b) in
  let _c13 = mhkdf_gc_a64_c13(b) in
  let _c14 = mhkdf_gc_a64_c14(b) in
  let _c15 = mhkdf_gc_a64_c15(b) in
  let _c16 = mhkdf_gc_a64_c16(b) in
  let _c17 = mhkdf_gc_a64_c17(b) in
  let _c18 = mhkdf_gc_a64_c18(b) in
  let _c19 = mhkdf_gc_a64_c19(b) in
  let _c20 = mhkdf_gc_a64_c20(b) in
  let _c21 = mhkdf_gc_a64_c21(b) in
  let _c22 = mhkdf_gc_a64_c22(b) in
  let _c23 = hkdf256_gc_a64_c23(b) in
  let _c24 = hkdf256_gc_a64_c24(b) in
  let _pm = mhkdf_gc_patch_mode(b, 3036, 3032, m) in
  3136 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _c18 + _c19 + _c20 + _c21 + _c22 + _c23 + _c24 + _pm) & 0);

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1836278016, 1) in
  let _1 = gc_put64le(b, 8, 1610882049, 2139062020) in
  let _2 = gc_put64le(b, 16, 1618936191, 2139062021) in
  let _3 = gc_put64le(b, 24, 1610645375, 2139062019) in
  let _4 = gc_put64le(b, 32, 2130796544, 84115201) in
  let _5 = gc_put64le(b, 40, 33619972, 16975107) in
  let _6 = gc_put64le(b, 48, 503775488, 1701643778) in
  let _7 = gc_put64le(b, 56, 2037542765, 1745944578) in
  let _8 = gc_put64le(b, 64, 1600545899, 1835102822) in
  let _9 = gc_put64le(b, 72, 1702256485, 2036754802) in
  let _10 = gc_put64le(b, 80, 3859415040, 211289132) in
  let _11 = gc_put64le(b, 88, 545194497, 1225146625) in
  let _12 = gc_put64le(b, 96, 708919300, 2099983) in
  let _13 = gc_put64le(b, 104, 1090519592, 2727716551) in
  let _14 = gc_put64le(b, 112, 1074022147, 185543745) in
  let _15 = gc_put64le(b, 120, 2949152, 1191321604) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 759250948, 2099983) in
  let _1 = gc_put64le(b, 136, 570753069, 1259749636) in
  let _2 = gc_put64le(b, 144, 725696516, 69208847) in
  let _3 = gc_put64le(b, 152, 71898689, 254427456) in
  let _4 = gc_put64le(b, 160, 1090592779, 71893213) in
  let _5 = gc_put64le(b, 168, 254427456, 1090592779) in
  let _6 = gc_put64le(b, 176, 72024285, 254492992) in
  let _7 = gc_put64le(b, 184, 1090527243, 222390812) in
  let _8 = gc_put64le(b, 192, 104923168, 1091977578) in
  let _9 = gc_put64le(b, 200, 17830016, 537968705) in
  let _10 = gc_put64le(b, 208, 687877376, 1090519098) in
  let _11 = gc_put64le(b, 216, 2101441, 975831085) in
  let _12 = gc_put64le(b, 224, 3259039744, 754982928) in
  let _13 = gc_put64le(b, 232, 3812096, 281231616) in
  let _14 = gc_put64le(b, 240, 2949152, 14892) in
  let _15 = gc_put64le(b, 248, 537969729, 754986240) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 1090519098, 2101445) in
  let _1 = gc_put64le(b, 264, 976093229, 3326148608) in
  let _2 = gc_put64le(b, 272, 754982928, 3813120) in
  let _3 = gc_put64le(b, 280, 281493760, 2949152) in
  let _4 = gc_put64le(b, 288, 14896, 537970753) in
  let _5 = gc_put64le(b, 296, 822095104, 1090519098) in
  let _6 = gc_put64le(b, 304, 2101449, 976355373) in
  let _7 = gc_put64le(b, 312, 3393257472, 973160720) in
  let _8 = gc_put64le(b, 320, 2151743488, 1092632848) in
  let _9 = gc_put64le(b, 328, 188813504, 17826592) in
  let _10 = gc_put64le(b, 336, 537968705, 11523) in
  let _11 = gc_put64le(b, 344, 1090519098, 52433089) in
  let _12 = gc_put64le(b, 352, 973144109, 3259039744) in
  let _13 = gc_put64le(b, 360, 755179536, 3801600) in
  let _14 = gc_put64le(b, 368, 281231616, 2949920) in
  let _15 = gc_put64le(b, 376, 14851, 537969729) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 67120387, 1090519098) in
  let _1 = gc_put64le(b, 392, 52433093, 973406253) in
  let _2 = gc_put64le(b, 400, 3326148608, 755179536) in
  let _3 = gc_put64le(b, 408, 3802624, 281493760) in
  let _4 = gc_put64le(b, 416, 2949920, 14855) in
  let _5 = gc_put64le(b, 424, 537970753, 134229251) in
  let _6 = gc_put64le(b, 432, 1090519098, 52433097) in
  let _7 = gc_put64le(b, 440, 973668397, 3393257472) in
  let _8 = gc_put64le(b, 448, 755179536, 3803648) in
  let _9 = gc_put64le(b, 456, 281755904, 2949920) in
  let _10 = gc_put64le(b, 464, 14859, 537971777) in
  let _11 = gc_put64le(b, 472, 201338115, 1090519098) in
  let _12 = gc_put64le(b, 480, 52433101, 973930541) in
  let _13 = gc_put64le(b, 488, 3460366336, 755179536) in
  let _14 = gc_put64le(b, 496, 3804672, 282018048) in
  let _15 = gc_put64le(b, 504, 2949920, 14863) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 537972801, 268446979) in
  let _1 = gc_put64le(b, 520, 1090519098, 52433105) in
  let _2 = gc_put64le(b, 528, 974192685, 3527475200) in
  let _3 = gc_put64le(b, 536, 755179536, 3805696) in
  let _4 = gc_put64le(b, 544, 282280192, 2949920) in
  let _5 = gc_put64le(b, 552, 14867, 537973825) in
  let _6 = gc_put64le(b, 560, 335555843, 1090519098) in
  let _7 = gc_put64le(b, 568, 52433109, 974454829) in
  let _8 = gc_put64le(b, 576, 3594584064, 755179536) in
  let _9 = gc_put64le(b, 584, 3806720, 282542336) in
  let _10 = gc_put64le(b, 592, 2949920, 14871) in
  let _11 = gc_put64le(b, 600, 537974849, 402664707) in
  let _12 = gc_put64le(b, 608, 1090519098, 52433113) in
  let _13 = gc_put64le(b, 616, 974716973, 3661692928) in
  let _14 = gc_put64le(b, 624, 755179536, 3807744) in
  let _15 = gc_put64le(b, 632, 282804480, 2949920) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 14875, 537975873) in
  let _1 = gc_put64le(b, 648, 469773571, 1090519098) in
  let _2 = gc_put64le(b, 656, 52433117, 974979117) in
  let _3 = gc_put64le(b, 664, 3728801792, 755179536) in
  let _4 = gc_put64le(b, 672, 3808768, 283066624) in
  let _5 = gc_put64le(b, 680, 2949920, 14879) in
  let _6 = gc_put64le(b, 688, 537976897, 687877376) in
  let _7 = gc_put64le(b, 696, 1090519098, 2101473) in
  let _8 = gc_put64le(b, 704, 975831085, 3795910656) in
  let _9 = gc_put64le(b, 712, 754982928, 3812096) in
  let _10 = gc_put64le(b, 720, 283328768, 2949152) in
  let _11 = gc_put64le(b, 728, 14892, 537977921) in
  let _12 = gc_put64le(b, 736, 754986240, 1090519098) in
  let _13 = gc_put64le(b, 744, 2101477, 976093229) in
  let _14 = gc_put64le(b, 752, 3863019520, 754982928) in
  let _15 = gc_put64le(b, 760, 3813120, 283590912) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 2949152, 14896) in
  let _1 = gc_put64le(b, 776, 537978945, 822095104) in
  let _2 = gc_put64le(b, 784, 1090519098, 2101481) in
  let _3 = gc_put64le(b, 792, 976355373, 3930128384) in
  let _4 = gc_put64le(b, 800, 973226256, 2151743488) in
  let _5 = gc_put64le(b, 808, 1092632848, 725684416) in
  let _6 = gc_put64le(b, 816, 269525057, 1090723841) in
  let _7 = gc_put64le(b, 824, 2688641568, 11536) in
  let _8 = gc_put64le(b, 832, 536870970, 1780564227) in
  let _9 = gc_put64le(b, 840, 756064577, 3801088) in
  let _10 = gc_put64le(b, 848, 1090723840, 2722196002) in
  let _11 = gc_put64le(b, 856, 11536, 536870970) in
  let _12 = gc_put64le(b, 864, 1780695299, 756065089) in
  let _13 = gc_put64le(b, 872, 3801088, 1090723840) in
  let _14 = gc_put64le(b, 880, 2755750436, 11536) in
  let _15 = gc_put64le(b, 888, 536870970, 1780826371) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 756065601, 3801088) in
  let _1 = gc_put64le(b, 904, 1090723840, 2789304870) in
  let _2 = gc_put64le(b, 912, 11536, 536870970) in
  let _3 = gc_put64le(b, 920, 1780957443, 756066113) in
  let _4 = gc_put64le(b, 928, 3801088, 1090723840) in
  let _5 = gc_put64le(b, 936, 2822859304, 11536) in
  let _6 = gc_put64le(b, 944, 536870970, 1781088515) in
  let _7 = gc_put64le(b, 952, 756066625, 3801088) in
  let _8 = gc_put64le(b, 960, 553664768, 537206789) in
  let _9 = gc_put64le(b, 968, 11523, 2949152) in
  let _10 = gc_put64le(b, 976, 561148723, 537206789) in
  let _11 = gc_put64le(b, 984, 16788739, 2949152) in
  let _12 = gc_put64le(b, 992, 561148724, 537206789) in
  let _13 = gc_put64le(b, 1000, 33565955, 2949152) in
  let _14 = gc_put64le(b, 1008, 561148725, 537206789) in
  let _15 = gc_put64le(b, 1016, 50343171, 2949152) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 561148726, 537206789) in
  let _1 = gc_put64le(b, 1032, 67120387, 2949152) in
  let _2 = gc_put64le(b, 1040, 561148727, 537206789) in
  let _3 = gc_put64le(b, 1048, 83897603, 2949152) in
  let _4 = gc_put64le(b, 1056, 561148728, 537206789) in
  let _5 = gc_put64le(b, 1064, 100674819, 2949152) in
  let _6 = gc_put64le(b, 1072, 561148729, 537206789) in
  let _7 = gc_put64le(b, 1080, 117452035, 2949152) in
  let _8 = gc_put64le(b, 1088, 561148730, 537206789) in
  let _9 = gc_put64le(b, 1096, 134229251, 2949152) in
  let _10 = gc_put64le(b, 1104, 561148731, 537206789) in
  let _11 = gc_put64le(b, 1112, 151006467, 2949152) in
  let _12 = gc_put64le(b, 1120, 561148732, 537206789) in
  let _13 = gc_put64le(b, 1128, 167783683, 2949152) in
  let _14 = gc_put64le(b, 1136, 561148733, 537206789) in
  let _15 = gc_put64le(b, 1144, 184560899, 2949152) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 561148734, 537206789) in
  let _1 = gc_put64le(b, 1160, 201338115, 2949152) in
  let _2 = gc_put64le(b, 1168, 561148735, 537206789) in
  let _3 = gc_put64le(b, 1176, 218115331, 2949152) in
  let _4 = gc_put64le(b, 1184, 561148736, 537206789) in
  let _5 = gc_put64le(b, 1192, 234892547, 2949152) in
  let _6 = gc_put64le(b, 1200, 561148737, 537206789) in
  let _7 = gc_put64le(b, 1208, 251669763, 2949152) in
  let _8 = gc_put64le(b, 1216, 561148738, 537206789) in
  let _9 = gc_put64le(b, 1224, 268446979, 2949152) in
  let _10 = gc_put64le(b, 1232, 561148739, 537206789) in
  let _11 = gc_put64le(b, 1240, 285224195, 2949152) in
  let _12 = gc_put64le(b, 1248, 561148740, 537206789) in
  let _13 = gc_put64le(b, 1256, 302001411, 2949152) in
  let _14 = gc_put64le(b, 1264, 561148741, 537206789) in
  let _15 = gc_put64le(b, 1272, 318778627, 2949152) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 561148742, 537206789) in
  let _1 = gc_put64le(b, 1288, 335555843, 2949152) in
  let _2 = gc_put64le(b, 1296, 561148743, 537206789) in
  let _3 = gc_put64le(b, 1304, 352333059, 2949152) in
  let _4 = gc_put64le(b, 1312, 561148744, 537206789) in
  let _5 = gc_put64le(b, 1320, 369110275, 2949152) in
  let _6 = gc_put64le(b, 1328, 561148745, 537206789) in
  let _7 = gc_put64le(b, 1336, 385887491, 2949152) in
  let _8 = gc_put64le(b, 1344, 561148746, 537206789) in
  let _9 = gc_put64le(b, 1352, 402664707, 2949152) in
  let _10 = gc_put64le(b, 1360, 561148747, 537206789) in
  let _11 = gc_put64le(b, 1368, 419441923, 2949152) in
  let _12 = gc_put64le(b, 1376, 561148748, 537206789) in
  let _13 = gc_put64le(b, 1384, 436219139, 2949152) in
  let _14 = gc_put64le(b, 1392, 561148749, 537206789) in
  let _15 = gc_put64le(b, 1400, 452996355, 2949152) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 561148750, 537206789) in
  let _1 = gc_put64le(b, 1416, 469773571, 2949152) in
  let _2 = gc_put64le(b, 1424, 561148751, 537206789) in
  let _3 = gc_put64le(b, 1432, 486550787, 2949152) in
  let _4 = gc_put64le(b, 1440, 561148752, 537206789) in
  let _5 = gc_put64le(b, 1448, 503328003, 2949152) in
  let _6 = gc_put64le(b, 1456, 561148753, 537206789) in
  let _7 = gc_put64le(b, 1464, 520105219, 2949152) in
  let _8 = gc_put64le(b, 1472, 561148754, 537206789) in
  let _9 = gc_put64le(b, 1480, 536882435, 2949152) in
  let _10 = gc_put64le(b, 1488, 561148755, 537206789) in
  let _11 = gc_put64le(b, 1496, 553659651, 2949152) in
  let _12 = gc_put64le(b, 1504, 561148756, 537206789) in
  let _13 = gc_put64le(b, 1512, 570436867, 2949152) in
  let _14 = gc_put64le(b, 1520, 561148757, 537206789) in
  let _15 = gc_put64le(b, 1528, 587214083, 2949152) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 561148758, 537206789) in
  let _1 = gc_put64le(b, 1544, 603991299, 2949152) in
  let _2 = gc_put64le(b, 1552, 561148759, 537206789) in
  let _3 = gc_put64le(b, 1560, 620768515, 2949152) in
  let _4 = gc_put64le(b, 1568, 561148760, 537206789) in
  let _5 = gc_put64le(b, 1576, 637545731, 2949152) in
  let _6 = gc_put64le(b, 1584, 561148761, 537206789) in
  let _7 = gc_put64le(b, 1592, 654322947, 2949152) in
  let _8 = gc_put64le(b, 1600, 561148762, 537206789) in
  let _9 = gc_put64le(b, 1608, 671100163, 2949152) in
  let _10 = gc_put64le(b, 1616, 561148763, 537206789) in
  let _11 = gc_put64le(b, 1624, 687877379, 2949152) in
  let _12 = gc_put64le(b, 1632, 561148764, 67444741) in
  let _13 = gc_put64le(b, 1640, 254361920, 184566027) in
  let _14 = gc_put64le(b, 1648, 16848050, 293618047) in
  let _15 = gc_put64le(b, 1656, 37093441, 293880064) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 37093441, 294142208) in
  let _1 = gc_put64le(b, 1672, 37093441, 294404352) in
  let _2 = gc_put64le(b, 1680, 37093441, 294666496) in
  let _3 = gc_put64le(b, 1688, 37093441, 294928640) in
  let _4 = gc_put64le(b, 1696, 37093441, 295190784) in
  let _5 = gc_put64le(b, 1704, 37093441, 295452928) in
  let _6 = gc_put64le(b, 1712, 37093441, 295715072) in
  let _7 = gc_put64le(b, 1720, 37093441, 295977216) in
  let _8 = gc_put64le(b, 1728, 37093441, 296239360) in
  let _9 = gc_put64le(b, 1736, 37093441, 296501504) in
  let _10 = gc_put64le(b, 1744, 37093441, 296763648) in
  let _11 = gc_put64le(b, 1752, 37093441, 297025792) in
  let _12 = gc_put64le(b, 1760, 37093441, 297287936) in
  let _13 = gc_put64le(b, 1768, 37093441, 297550080) in
  let _14 = gc_put64le(b, 1776, 37093441, 553664768) in
  let _15 = gc_put64le(b, 1784, 54526469, 537206848) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 17649409, 538017857) in
  let _1 = gc_put64le(b, 1800, 2124293, 761922848) in
  let _2 = gc_put64le(b, 1808, 3801088, 1090854912) in
  let _3 = gc_put64le(b, 1816, 86075905, 185270284) in
  let _4 = gc_put64le(b, 1824, 1091690561, 2953600) in
  let _5 = gc_put64le(b, 1832, 1932935424, 1090519098) in
  let _6 = gc_put64le(b, 1840, 2168525281, 11537) in
  let _7 = gc_put64le(b, 1848, 980629057, 3795910656) in
  let _8 = gc_put64le(b, 1856, 293749009, 1090519085) in
  let _9 = gc_put64le(b, 1864, 3830582, 300105984) in
  let _10 = gc_put64le(b, 1872, 756122433, 910229504) in
  let _11 = gc_put64le(b, 1880, 14963, 1091691585) in
  let _12 = gc_put64le(b, 1888, 2953604, 1932935424) in
  let _13 = gc_put64le(b, 1896, 1090519098, 2235634149) in
  let _14 = gc_put64le(b, 1904, 11537, 980629057) in
  let _15 = gc_put64le(b, 1912, 3863019520, 294011153) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 1090519085, 3830582) in
  let _1 = gc_put64le(b, 1928, 300368128, 756123457) in
  let _2 = gc_put64le(b, 1936, 910229504, 14963) in
  let _3 = gc_put64le(b, 1944, 1091692609, 2953608) in
  let _4 = gc_put64le(b, 1952, 1932935424, 1090519098) in
  let _5 = gc_put64le(b, 1960, 2302743017, 11537) in
  let _6 = gc_put64le(b, 1968, 980629057, 3930128384) in
  let _7 = gc_put64le(b, 1976, 294273297, 1090519085) in
  let _8 = gc_put64le(b, 1984, 3830582, 300630272) in
  let _9 = gc_put64le(b, 1992, 756124481, 910229504) in
  let _10 = gc_put64le(b, 2000, 14963, 1091693633) in
  let _11 = gc_put64le(b, 2008, 2953612, 1932935424) in
  let _12 = gc_put64le(b, 2016, 1090519098, 2369851885) in
  let _13 = gc_put64le(b, 2024, 11537, 980629057) in
  let _14 = gc_put64le(b, 2032, 3997237248, 294535441) in
  let _15 = gc_put64le(b, 2040, 1090519085, 3830582) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 300892416, 756125505) in
  let _1 = gc_put64le(b, 2056, 910229504, 14963) in
  let _2 = gc_put64le(b, 2064, 1091694657, 2953616) in
  let _3 = gc_put64le(b, 2072, 1932935424, 1090519098) in
  let _4 = gc_put64le(b, 2080, 2436960753, 11537) in
  let _5 = gc_put64le(b, 2088, 980629057, 4064346112) in
  let _6 = gc_put64le(b, 2096, 294797585, 1090519085) in
  let _7 = gc_put64le(b, 2104, 3830582, 301154560) in
  let _8 = gc_put64le(b, 2112, 756126529, 910229504) in
  let _9 = gc_put64le(b, 2120, 14963, 1091695681) in
  let _10 = gc_put64le(b, 2128, 2953620, 1932935424) in
  let _11 = gc_put64le(b, 2136, 1090519098, 2504069621) in
  let _12 = gc_put64le(b, 2144, 11537, 980629057) in
  let _13 = gc_put64le(b, 2152, 4131454976, 295059729) in
  let _14 = gc_put64le(b, 2160, 1090519085, 3830582) in
  let _15 = gc_put64le(b, 2168, 301416704, 756127553) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 910229504, 14963) in
  let _1 = gc_put64le(b, 2184, 1091696705, 2953624) in
  let _2 = gc_put64le(b, 2192, 1932935424, 1090519098) in
  let _3 = gc_put64le(b, 2200, 2571178489, 11537) in
  let _4 = gc_put64le(b, 2208, 980629057, 4198563840) in
  let _5 = gc_put64le(b, 2216, 295321873, 1090519085) in
  let _6 = gc_put64le(b, 2224, 3830582, 301678848) in
  let _7 = gc_put64le(b, 2232, 756128577, 910229504) in
  let _8 = gc_put64le(b, 2240, 14963, 1091697729) in
  let _9 = gc_put64le(b, 2248, 2953628, 1932935424) in
  let _10 = gc_put64le(b, 2256, 1090519098, 2638287357) in
  let _11 = gc_put64le(b, 2264, 11537, 980629057) in
  let _12 = gc_put64le(b, 2272, 4265672704, 295584017) in
  let _13 = gc_put64le(b, 2280, 1090519085, 3830582) in
  let _14 = gc_put64le(b, 2288, 301940992, 756129601) in
  let _15 = gc_put64le(b, 2296, 910229504, 14963) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 1091731521, 2953632) in
  let _1 = gc_put64le(b, 2312, 1932935424, 1090519098) in
  let _2 = gc_put64le(b, 2320, 2705396353, 11537) in
  let _3 = gc_put64le(b, 2328, 980629057, 2185297920) in
  let _4 = gc_put64le(b, 2336, 295846162, 1090519085) in
  let _5 = gc_put64le(b, 2344, 3830582, 310591744) in
  let _6 = gc_put64le(b, 2352, 756130625, 910229504) in
  let _7 = gc_put64le(b, 2360, 14963, 1091732545) in
  let _8 = gc_put64le(b, 2368, 2953636, 1932935424) in
  let _9 = gc_put64le(b, 2376, 1090519098, 2772505221) in
  let _10 = gc_put64le(b, 2384, 11537, 980629057) in
  let _11 = gc_put64le(b, 2392, 2252406784, 296108306) in
  let _12 = gc_put64le(b, 2400, 1090519085, 3830582) in
  let _13 = gc_put64le(b, 2408, 310853888, 756131649) in
  let _14 = gc_put64le(b, 2416, 910229504, 14963) in
  let _15 = gc_put64le(b, 2424, 1091733569, 2953640) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 1932935424, 1090519098) in
  let _1 = gc_put64le(b, 2440, 2839614089, 11537) in
  let _2 = gc_put64le(b, 2448, 980629057, 2319515648) in
  let _3 = gc_put64le(b, 2456, 296370450, 1090519085) in
  let _4 = gc_put64le(b, 2464, 3830582, 311116032) in
  let _5 = gc_put64le(b, 2472, 756132673, 910229504) in
  let _6 = gc_put64le(b, 2480, 14963, 1091734593) in
  let _7 = gc_put64le(b, 2488, 2953644, 1932935424) in
  let _8 = gc_put64le(b, 2496, 1090519098, 2906722957) in
  let _9 = gc_put64le(b, 2504, 11537, 980629057) in
  let _10 = gc_put64le(b, 2512, 2386624512, 296632594) in
  let _11 = gc_put64le(b, 2520, 1090519085, 3830582) in
  let _12 = gc_put64le(b, 2528, 311378176, 756133697) in
  let _13 = gc_put64le(b, 2536, 910229504, 14963) in
  let _14 = gc_put64le(b, 2544, 1091735617, 2953648) in
  let _15 = gc_put64le(b, 2552, 1932935424, 1090519098) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 2973831825, 11537) in
  let _1 = gc_put64le(b, 2568, 980629057, 2453733376) in
  let _2 = gc_put64le(b, 2576, 296894738, 1090519085) in
  let _3 = gc_put64le(b, 2584, 3830582, 311640320) in
  let _4 = gc_put64le(b, 2592, 756134721, 910229504) in
  let _5 = gc_put64le(b, 2600, 14963, 1091736641) in
  let _6 = gc_put64le(b, 2608, 2953652, 1932935424) in
  let _7 = gc_put64le(b, 2616, 1090519098, 3040940693) in
  let _8 = gc_put64le(b, 2624, 11537, 980629057) in
  let _9 = gc_put64le(b, 2632, 2520842240, 297156882) in
  let _10 = gc_put64le(b, 2640, 1090519085, 3830582) in
  let _11 = gc_put64le(b, 2648, 311902464, 756135745) in
  let _12 = gc_put64le(b, 2656, 910229504, 14963) in
  let _13 = gc_put64le(b, 2664, 1091737665, 2953656) in
  let _14 = gc_put64le(b, 2672, 1932935424, 1090519098) in
  let _15 = gc_put64le(b, 2680, 3108049561, 11537) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 980629057, 2587951104) in
  let _1 = gc_put64le(b, 2696, 297419026, 1090519085) in
  let _2 = gc_put64le(b, 2704, 3830582, 312164608) in
  let _3 = gc_put64le(b, 2712, 756136769, 910229504) in
  let _4 = gc_put64le(b, 2720, 14963, 1091738689) in
  let _5 = gc_put64le(b, 2728, 2953660, 1932935424) in
  let _6 = gc_put64le(b, 2736, 1090519098, 3175158429) in
  let _7 = gc_put64le(b, 2744, 11537, 980629057) in
  let _8 = gc_put64le(b, 2752, 2655059968, 297681170) in
  let _9 = gc_put64le(b, 2760, 1090519085, 3830582) in
  let _10 = gc_put64le(b, 2768, 312426752, 756137793) in
  let _11 = gc_put64le(b, 2776, 910229504, 14963) in
  let _12 = gc_put64le(b, 2784, 86048833, 1073954818) in
  let _13 = gc_put64le(b, 2792, 52430112, 1090587983) in
  let _14 = gc_put64le(b, 2800, 85988000, 537010282) in
  let _15 = gc_put64le(b, 2808, 2976261, 14848) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc w32 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_w32_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 21038368, 201662826) in
  let _1 = gc_put64le(b, 2824, 1091242752, 52433376) in
  let _2 = gc_put64le(b, 2832, 1778434113, 269598785) in
  let _3 = gc_put64le(b, 2840, 299909378, 756121665) in
  let _4 = gc_put64le(b, 2848, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 2856, 299974912, 756121921) in
  let _6 = gc_put64le(b, 2864, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 2872, 300040448, 756122177) in
  let _8 = gc_put64le(b, 2880, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 2888, 300105984, 756122433) in
  let _10 = gc_put64le(b, 2896, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 2904, 300171520, 756122689) in
  let _12 = gc_put64le(b, 2912, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 2920, 300237056, 756122945) in
  let _14 = gc_put64le(b, 2928, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 2936, 300302592, 756123201) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c23 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c23(b:int) -> int =
  let _0 = gc_put64le(b, 2944, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 2952, 300368128, 756123457) in
  let _2 = gc_put64le(b, 2960, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 2968, 300433664, 756123713) in
  let _4 = gc_put64le(b, 2976, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 2984, 300499200, 756123969) in
  let _6 = gc_put64le(b, 2992, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3000, 300564736, 756124225) in
  let _8 = gc_put64le(b, 3008, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3016, 300630272, 756124481) in
  let _10 = gc_put64le(b, 3024, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3032, 300695808, 756124737) in
  let _12 = gc_put64le(b, 3040, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3048, 300761344, 756124993) in
  let _14 = gc_put64le(b, 3056, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3064, 300826880, 756125249) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c24 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c24(b:int) -> int =
  let _0 = gc_put64le(b, 3072, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3080, 300892416, 756125505) in
  let _2 = gc_put64le(b, 3088, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3096, 300957952, 756125761) in
  let _4 = gc_put64le(b, 3104, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 3112, 301023488, 756126017) in
  let _6 = gc_put64le(b, 3120, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3128, 301089024, 756126273) in
  let _8 = gc_put64le(b, 3136, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3144, 301154560, 756126529) in
  let _10 = gc_put64le(b, 3152, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3160, 301220096, 756126785) in
  let _12 = gc_put64le(b, 3168, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3176, 301285632, 756127041) in
  let _14 = gc_put64le(b, 3184, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3192, 301351168, 756127297) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c25 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c25(b:int) -> int =
  let _0 = gc_put64le(b, 3200, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3208, 301416704, 756127553) in
  let _2 = gc_put64le(b, 3216, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3224, 301482240, 756127809) in
  let _4 = gc_put64le(b, 3232, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 3240, 301547776, 756128065) in
  let _6 = gc_put64le(b, 3248, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3256, 301613312, 756128321) in
  let _8 = gc_put64le(b, 3264, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3272, 301678848, 756128577) in
  let _10 = gc_put64le(b, 3280, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3288, 301744384, 756128833) in
  let _12 = gc_put64le(b, 3296, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3304, 301809920, 756129089) in
  let _14 = gc_put64le(b, 3312, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3320, 301875456, 756129345) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c26 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c26(b:int) -> int =
  let _0 = gc_put64le(b, 3328, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3336, 301940992, 756129601) in
  let _2 = gc_put64le(b, 3344, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3352, 310395136, 756129857) in
  let _4 = gc_put64le(b, 3360, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 3368, 310460672, 756130113) in
  let _6 = gc_put64le(b, 3376, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3384, 310526208, 756130369) in
  let _8 = gc_put64le(b, 3392, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3400, 310591744, 756130625) in
  let _10 = gc_put64le(b, 3408, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3416, 310657280, 756130881) in
  let _12 = gc_put64le(b, 3424, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3432, 310722816, 756131137) in
  let _14 = gc_put64le(b, 3440, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3448, 310788352, 756131393) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c27 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c27(b:int) -> int =
  let _0 = gc_put64le(b, 3456, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3464, 310853888, 756131649) in
  let _2 = gc_put64le(b, 3472, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3480, 310919424, 756131905) in
  let _4 = gc_put64le(b, 3488, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 3496, 310984960, 756132161) in
  let _6 = gc_put64le(b, 3504, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3512, 311050496, 756132417) in
  let _8 = gc_put64le(b, 3520, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3528, 311116032, 756132673) in
  let _10 = gc_put64le(b, 3536, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3544, 311181568, 756132929) in
  let _12 = gc_put64le(b, 3552, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3560, 311247104, 756133185) in
  let _14 = gc_put64le(b, 3568, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3576, 311312640, 756133441) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c28 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c28(b:int) -> int =
  let _0 = gc_put64le(b, 3584, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3592, 311378176, 756133697) in
  let _2 = gc_put64le(b, 3600, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3608, 311443712, 756133953) in
  let _4 = gc_put64le(b, 3616, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 3624, 311509248, 756134209) in
  let _6 = gc_put64le(b, 3632, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3640, 311574784, 756134465) in
  let _8 = gc_put64le(b, 3648, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3656, 311640320, 756134721) in
  let _10 = gc_put64le(b, 3664, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3672, 311705856, 756134977) in
  let _12 = gc_put64le(b, 3680, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3688, 311771392, 756135233) in
  let _14 = gc_put64le(b, 3696, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3704, 311836928, 756135489) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c29 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c29(b:int) -> int =
  let _0 = gc_put64le(b, 3712, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3720, 311902464, 756135745) in
  let _2 = gc_put64le(b, 3728, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3736, 311968000, 756136001) in
  let _4 = gc_put64le(b, 3744, 3695247360, 3830528) in
  let _5 = gc_put64le(b, 3752, 312033536, 756136257) in
  let _6 = gc_put64le(b, 3760, 3695247360, 3830528) in
  let _7 = gc_put64le(b, 3768, 312099072, 756136513) in
  let _8 = gc_put64le(b, 3776, 3695247360, 3830528) in
  let _9 = gc_put64le(b, 3784, 312164608, 756136769) in
  let _10 = gc_put64le(b, 3792, 3695247360, 3830528) in
  let _11 = gc_put64le(b, 3800, 312230144, 756137025) in
  let _12 = gc_put64le(b, 3808, 3695247360, 3830528) in
  let _13 = gc_put64le(b, 3816, 312295680, 756137281) in
  let _14 = gc_put64le(b, 3824, 3695247360, 3830528) in
  let _15 = gc_put64le(b, 3832, 312361216, 756137537) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c30 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c30(b:int) -> int =
  let _0 = gc_put64le(b, 3840, 3695247360, 3830528) in
  let _1 = gc_put64le(b, 3848, 312426752, 756137793) in
  let _2 = gc_put64le(b, 3856, 3695247360, 3830528) in
  let _3 = gc_put64le(b, 3864, 312492288, 756138049) in
  let _4 = gc_put64le(b, 3872, 3801088, 312557824) in
  let _5 = gc_put64le(b, 3880, 756138305, 3801088) in
  let _6 = gc_put64le(b, 3888, 312623360, 756138561) in
  let _7 = gc_put64le(b, 3896, 3801088, 312688896) in
  let _8 = gc_put64le(b, 3904, 756138817, 3801088) in
  let _9 = gc_put64le(b, 3912, 312754432, 756139073) in
  let _10 = gc_put64le(b, 3920, 3801088, 312819968) in
  let _11 = gc_put64le(b, 3928, 756139329, 3801088) in
  let _12 = gc_put64le(b, 3936, 312885504, 756139585) in
  let _13 = gc_put64le(b, 3944, 3801088, 312951040) in
  let _14 = gc_put64le(b, 3952, 756139841, 3801088) in
  let _15 = gc_put64le(b, 3960, 313016576, 756140097) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c31 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c31(b:int) -> int =
  let _0 = gc_put64le(b, 3968, 3801088, 313082112) in
  let _1 = gc_put64le(b, 3976, 756140353, 3801088) in
  let _2 = gc_put64le(b, 3984, 313147648, 756140609) in
  let _3 = gc_put64le(b, 3992, 3801088, 313213184) in
  let _4 = gc_put64le(b, 4000, 756140865, 3801088) in
  let _5 = gc_put64le(b, 4008, 313278720, 756141121) in
  let _6 = gc_put64le(b, 4016, 3801088, 313344256) in
  let _7 = gc_put64le(b, 4024, 756141377, 3801088) in
  let _8 = gc_put64le(b, 4032, 313409792, 756141633) in
  let _9 = gc_put64le(b, 4040, 3801088, 313475328) in
  let _10 = gc_put64le(b, 4048, 756141889, 3801088) in
  let _11 = gc_put64le(b, 4056, 313540864, 756142145) in
  let _12 = gc_put64le(b, 4064, 3801088, 313606400) in
  let _13 = gc_put64le(b, 4072, 756142401, 3801088) in
  let _14 = gc_put64le(b, 4080, 313671936, 756142657) in
  let _15 = gc_put64le(b, 4088, 3801088, 313737472) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c32 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c32(b:int) -> int =
  let _0 = gc_put64le(b, 4096, 756142913, 3801088) in
  let _1 = gc_put64le(b, 4104, 313803008, 756143169) in
  let _2 = gc_put64le(b, 4112, 3801088, 313868544) in
  let _3 = gc_put64le(b, 4120, 756143425, 3801088) in
  let _4 = gc_put64le(b, 4128, 313934080, 756143681) in
  let _5 = gc_put64le(b, 4136, 3801088, 313999616) in
  let _6 = gc_put64le(b, 4144, 756143937, 3801088) in
  let _7 = gc_put64le(b, 4152, 314065152, 756144193) in
  let _8 = gc_put64le(b, 4160, 3801088, 314130688) in
  let _9 = gc_put64le(b, 4168, 756144449, 3801088) in
  let _10 = gc_put64le(b, 4176, 314196224, 756144705) in
  let _11 = gc_put64le(b, 4184, 3801088, 314261760) in
  let _12 = gc_put64le(b, 4192, 756144961, 3801088) in
  let _13 = gc_put64le(b, 4200, 314327296, 756145217) in
  let _14 = gc_put64le(b, 4208, 3801088, 314392832) in
  let _15 = gc_put64le(b, 4216, 756145473, 3801088) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c33 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c33(b:int) -> int =
  let _0 = gc_put64le(b, 4224, 314458368, 756145729) in
  let _1 = gc_put64le(b, 4232, 3801088, 314523904) in
  let _2 = gc_put64le(b, 4240, 756145985, 3801088) in
  let _3 = gc_put64le(b, 4248, 299909376, 536928321) in
  let _4 = gc_put64le(b, 4256, 184684548, 151063536) in
  let _5 = gc_put64le(b, 4264, 316686719, 37093441) in
  let _6 = gc_put64le(b, 4272, 316948736, 37093441) in
  let _7 = gc_put64le(b, 4280, 317210880, 37093441) in
  let _8 = gc_put64le(b, 4288, 317473024, 37093441) in
  let _9 = gc_put64le(b, 4296, 317735168, 37093441) in
  let _10 = gc_put64le(b, 4304, 317997312, 37093441) in
  let _11 = gc_put64le(b, 4312, 318259456, 37093441) in
  let _12 = gc_put64le(b, 4320, 318521600, 37093441) in
  let _13 = gc_put64le(b, 4328, 327172352, 37093441) in
  let _14 = gc_put64le(b, 4336, 327434496, 37093441) in
  let _15 = gc_put64le(b, 4344, 327696640, 37093441) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c34 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c34(b:int) -> int =
  let _0 = gc_put64le(b, 4352, 327958784, 37093441) in
  let _1 = gc_put64le(b, 4360, 328220928, 37093441) in
  let _2 = gc_put64le(b, 4368, 328483072, 37093441) in
  let _3 = gc_put64le(b, 4376, 328745216, 37093441) in
  let _4 = gc_put64le(b, 4384, 329007360, 37093441) in
  let _5 = gc_put64le(b, 4392, 329269504, 37093441) in
  let _6 = gc_put64le(b, 4400, 329531648, 37093441) in
  let _7 = gc_put64le(b, 4408, 329793792, 37093441) in
  let _8 = gc_put64le(b, 4416, 330055936, 37093441) in
  let _9 = gc_put64le(b, 4424, 330318080, 37093441) in
  let _10 = gc_put64le(b, 4432, 330580224, 37093441) in
  let _11 = gc_put64le(b, 4440, 330842368, 37093441) in
  let _12 = gc_put64le(b, 4448, 331104512, 37093441) in
  let _13 = gc_put64le(b, 4456, 331366656, 37093441) in
  let _14 = gc_put64le(b, 4464, 331628800, 37093441) in
  let _15 = gc_put64le(b, 4472, 331890944, 37093441) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c35 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c35(b:int) -> int =
  let _0 = gc_put64le(b, 4480, 332153088, 37093441) in
  let _1 = gc_put64le(b, 4488, 332415232, 37093441) in
  let _2 = gc_put64le(b, 4496, 332677376, 37093441) in
  let _3 = gc_put64le(b, 4504, 332939520, 37093441) in
  let _4 = gc_put64le(b, 4512, 333201664, 37093441) in
  let _5 = gc_put64le(b, 4520, 553664768, 54526467) in
  let _6 = gc_put64le(b, 4528, 537075776, 17649409) in
  let _7 = gc_put64le(b, 4536, 538107969, 2124291) in
  let _8 = gc_put64le(b, 4544, 761922336, 3801088) in
  let _9 = gc_put64le(b, 4552, 1090723840, 52521473) in
  let _10 = gc_put64le(b, 4560, 185270284, 538107969) in
  let _11 = gc_put64le(b, 4568, 2151770625, 14849) in
  let _12 = gc_put64le(b, 4576, 155255072, 12599658) in
  let _13 = gc_put64le(b, 4584, 1098843213, 1090846912) in
  let _14 = gc_put64le(b, 4592, 554369408, 316686596) in
  let _15 = gc_put64le(b, 4600, 1097466912, 18901764) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c36 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c36(b:int) -> int =
  let _0 = gc_put64le(b, 4608, 276038465, 144899) in
  let _1 = gc_put64le(b, 4616, 1091821633, 36178048) in
  let _2 = gc_put64le(b, 4624, 144896, 1091822657) in
  let _3 = gc_put64le(b, 4632, 36178052, 144896) in
  let _4 = gc_put64le(b, 4640, 1091823681, 36178056) in
  let _5 = gc_put64le(b, 4648, 144896, 1091824705) in
  let _6 = gc_put64le(b, 4656, 36178060, 144896) in
  let _7 = gc_put64le(b, 4664, 1091825729, 36178064) in
  let _8 = gc_put64le(b, 4672, 144896, 1091826753) in
  let _9 = gc_put64le(b, 4680, 36178068, 144896) in
  let _10 = gc_put64le(b, 4688, 1091827777, 36178072) in
  let _11 = gc_put64le(b, 4696, 144896, 1091828801) in
  let _12 = gc_put64le(b, 4704, 36178076, 144896) in
  let _13 = gc_put64le(b, 4712, 86048833, 1073954818) in
  let _14 = gc_put64le(b, 4720, 69207328, 1090587983) in
  let _15 = gc_put64le(b, 4728, 3762361504, 1778720786) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c37 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c37(b:int) -> int =
  let _0 = gc_put64le(b, 4736, 268436008, 144899) in
  let _1 = gc_put64le(b, 4744, 1091871809, 85988068) in
  let _2 = gc_put64le(b, 4752, 141418, 37094160) in
  let _3 = gc_put64le(b, 4760, 346571008, 538110017) in
  let _4 = gc_put64le(b, 4768, 36203013, 906170368) in
  let _5 = gc_put64le(b, 4776, 2889940994, 317473044) in
  let _6 = gc_put64le(b, 4784, 678036768, 51380226) in
  let _7 = gc_put64le(b, 4792, 1090519606, 4030796976) in
  let _8 = gc_put64le(b, 4800, 1778720786, 268436008) in
  let _9 = gc_put64le(b, 4808, 144899, 1091875905) in
  let _10 = gc_put64le(b, 4816, 85988084, 141418) in
  let _11 = gc_put64le(b, 4824, 37094160, 347619584) in
  let _12 = gc_put64le(b, 4832, 538114113, 36203013) in
  let _13 = gc_put64le(b, 4840, 906170368, 3158376450) in
  let _14 = gc_put64le(b, 4848, 318521620, 678036768) in
  let _15 = gc_put64le(b, 4856, 51380226, 1090519606) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c38 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c38(b:int) -> int =
  let _0 = gc_put64le(b, 4864, 2151748800, 1778720787) in
  let _1 = gc_put64le(b, 4872, 268436008, 144899) in
  let _2 = gc_put64le(b, 4880, 1091880001, 85988228) in
  let _3 = gc_put64le(b, 4888, 141418, 37094160) in
  let _4 = gc_put64le(b, 4896, 348668160, 538150977) in
  let _5 = gc_put64le(b, 4904, 36203013, 906170368) in
  let _6 = gc_put64le(b, 4912, 3426811906, 327958804) in
  let _7 = gc_put64le(b, 4920, 678036768, 51380226) in
  let _8 = gc_put64le(b, 4928, 1090519606, 2420184272) in
  let _9 = gc_put64le(b, 4936, 1778720787, 268436008) in
  let _10 = gc_put64le(b, 4944, 144899, 1091884097) in
  let _11 = gc_put64le(b, 4952, 85988244, 141418) in
  let _12 = gc_put64le(b, 4960, 37094160, 349716736) in
  let _13 = gc_put64le(b, 4968, 538155073, 36203013) in
  let _14 = gc_put64le(b, 4976, 906170368, 3695247362) in
  let _15 = gc_put64le(b, 4984, 329007380, 678036768) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c39 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c39(b:int) -> int =
  let _0 = gc_put64le(b, 4992, 51380226, 1090519606) in
  let _1 = gc_put64le(b, 5000, 52494528, 1073954818) in
  let _2 = gc_put64le(b, 5008, 2151744288, 17649410) in
  let _3 = gc_put64le(b, 5016, 538222657, 1010919939) in
  let _4 = gc_put64le(b, 5024, 141419, 121702434) in
  let _5 = gc_put64le(b, 5032, 1091051640, 544438290) in
  let _6 = gc_put64le(b, 5040, 1979924744, 1090920819) in
  let _7 = gc_put64le(b, 5048, 52434080, 1795703146) in
  let _8 = gc_put64le(b, 5056, 570425896, 2014396680) in
  let _9 = gc_put64le(b, 5064, 323029024, 136344440) in
  let _10 = gc_put64le(b, 5072, 1937115713, 2688616225) in
  let _11 = gc_put64le(b, 5080, 1778589716, 538222657) in
  let _12 = gc_put64le(b, 5088, 3225512451, 36203264) in
  let _13 = gc_put64le(b, 5096, 1778786304, 538222657) in
  let _14 = gc_put64le(b, 5104, 474049027, 141419) in
  let _15 = gc_put64le(b, 5112, 1778851946, 536871478) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c40 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c40(b:int) -> int =
  let _0 = gc_put64le(b, 5120, 1778663683, 787233) in
  let _1 = gc_put64le(b, 5128, 2151746315, 333463828) in
  let _2 = gc_put64le(b, 5136, 905970216, 2218852354) in
  let _3 = gc_put64le(b, 5144, 333725972, 905970216) in
  let _4 = gc_put64le(b, 5152, 2285961218, 333988116) in
  let _5 = gc_put64le(b, 5160, 905970216, 2353070082) in
  let _6 = gc_put64le(b, 5168, 334250260, 905970216) in
  let _7 = gc_put64le(b, 5176, 2420178946, 334512404) in
  let _8 = gc_put64le(b, 5184, 905970216, 2487287810) in
  let _9 = gc_put64le(b, 5192, 334774548, 905970216) in
  let _10 = gc_put64le(b, 5200, 2554396674, 335036692) in
  let _11 = gc_put64le(b, 5208, 905970216, 2621505538) in
  let _12 = gc_put64le(b, 5216, 335298836, 905970216) in
  let _13 = gc_put64le(b, 5224, 4259842, 1073873697) in
  let _14 = gc_put64le(b, 5232, 52445187, 1325563969) in
  let _15 = gc_put64le(b, 5240, 2420179213, 141332) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c41 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c41(b:int) -> int =
  let _0 = gc_put64le(b, 5248, 2151746081, 141332) in
  let _1 = gc_put64le(b, 5256, 2621508385, 141332) in
  let _2 = gc_put64le(b, 5264, 104925728, 1091182712) in
  let _3 = gc_put64le(b, 5272, 544438283, 2014920970) in
  let _4 = gc_put64le(b, 5280, 169896563, 672437313) in
  let _5 = gc_put64le(b, 5288, 544276482, 1937719562) in
  let _6 = gc_put64le(b, 5296, 672438337, 1936785410) in
  let _7 = gc_put64le(b, 5304, 144720234, 678036256) in
  let _8 = gc_put64le(b, 5312, 1097465858, 52434080) in
  let _9 = gc_put64le(b, 5320, 141418, 537403754) in
  let _10 = gc_put64le(b, 5328, 2013413643, 222366496) in
  let _11 = gc_put64le(b, 5336, 186676088, 1937249857) in
  let _12 = gc_put64le(b, 5344, 2218855200, 141332) in
  let _13 = gc_put64le(b, 5352, 1091248241, 36181128) in
  let _14 = gc_put64le(b, 5360, 1098084608, 36181124) in
  let _15 = gc_put64le(b, 5368, 344473856, 1895825960) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: hkdf256 gc w32 c42 [effect(mmap)] (b) -> int =.
effect(mmap) fn hkdf256_gc_w32_c42(b:int) -> int =
  let _0 = gc_put64le(b, 5376, 153184883, 1091869761) in
  let _1 = gc_put64le(b, 5384, 36181144, 144896) in
  let _2 = gc_put64le(b, 5392, 1091868737, 36181140) in
  let _3 = gc_put64le(b, 5400, 144896, 1091867713) in
  let _4 = gc_put64le(b, 5408, 36181136, 144896) in
  let _5 = gc_put64le(b, 5416, 1091866689, 36181132) in
  let _6 = gc_put64le(b, 5424, 1778917376, 1090519606) in
  let _7 = gc_put64le(b, 5432, 2285966476, 141332) in
  let _8 = gc_put64le(b, 5440, 1090519606, 2218857608) in
  let _9 = gc_put64le(b, 5448, 141332, 1090519606) in
  let _10 = gc_put64le(b, 5456, 2151748740, 141332) in
  let _11 = gc_put64le(b, 5464, 1090519606, 136320128) in
  let _12 = gc_put64le(b, 5472, 912918816, 52428802) in
  let _13 = gc_put64le(b, 5480, 560596033, 184552451) in
  let _14 = gc_put64le(b, 5488, 333463819, 672391233) in
  let _15 = gc_put64le(b, 5496, 2151743490, 141332) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: gc w32 c43 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_w32_c43(b:int) -> int =
  let _0 = gc_put64le(b, 5504, 145002, 1091822657) in
  let _1 = gc_put64le(b, 5512, 36180964, 344211712) in
  let _2 = gc_put64le(b, 5520, 1778385448, 1090519606) in
  let _3 = gc_put64le(b, 5528, 3896579048, 141331) in
  let _4 = gc_put64le(b, 5536, 672434241, 912916482) in
  let _5 = gc_put64le(b, 5544, 3963682818, 334250259) in
  let _6 = gc_put64le(b, 5552, 1090519592, 36181132) in
  let _7 = gc_put64le(b, 5560, 37120512, 334512384) in
  let _8 = gc_put64le(b, 5568, 672395329, 2420178946) in
  let _9 = gc_put64le(b, 5576, 141332, 145002) in
  let _10 = gc_put64le(b, 5584, 1091826753, 36180980) in
  let _11 = gc_put64le(b, 5592, 345260288, 1778385448) in
  let _12 = gc_put64le(b, 5600, 1090519606, 4165014520) in
  let _13 = gc_put64le(b, 5608, 141331, 672438337) in
  let _14 = gc_put64le(b, 5616, 912916482, 4232118274) in
  let _15 = gc_put64le(b, 5624, 335298835, 1090519592) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: gc w32 c44 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_w32_c44(b:int) -> int =
  let _0 = gc_put64le(b, 5632, 36181148, 37120512) in
  let _1 = gc_put64le(b, 5640, 1090854912, 560595136) in
  let _2 = gc_put64le(b, 5648, 184552453, 1090658315) in
  let _3 = gc_put64le(b, 5656, 3762383360, 141331) in
  let _4 = gc_put64le(b, 5664, 37094160, 1090658304) in
  let _5 = gc_put64le(b, 5672, 3829492228, 141331) in
  let _6 = gc_put64le(b, 5680, 37094160, 1090658304) in
  let _7 = gc_put64le(b, 5688, 3896601096, 141331) in
  let _8 = gc_put64le(b, 5696, 37094160, 1090658304) in
  let _9 = gc_put64le(b, 5704, 3963709964, 141331) in
  let _10 = gc_put64le(b, 5712, 37094160, 1090658304) in
  let _11 = gc_put64le(b, 5720, 4030818832, 141331) in
  let _12 = gc_put64le(b, 5728, 37094160, 1090658304) in
  let _13 = gc_put64le(b, 5736, 4097927700, 141331) in
  let _14 = gc_put64le(b, 5744, 37094160, 1090658304) in
  let _15 = gc_put64le(b, 5752, 4165036568, 141331) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: gc w32 c45 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_w32_c45(b:int) -> int =
  let _0 = gc_put64le(b, 5760, 37094160, 1090658304) in
  let _1 = gc_put64le(b, 5768, 4232145436, 141331) in
  let _2 = gc_put64le(b, 5776, 37094160, 2362112) in
  let _3 = gc_put64le(b, 5784, 406913056, 1090527350) in
  let _4 = gc_put64le(b, 5792, 2151773704, 1920009214) in
  let _5 = gc_put64le(b, 5800, 138477600, 2155889012) in
  let _6 = gc_put64le(b, 5808, 1920010236, 406913056) in
  let _7 = gc_put64le(b, 5816, 185299572, 66216) in
  let _8 = gc_put64le(b, 5824, 185106497, 3865510560) in
  let _9 = gc_put64le(b, 5832, 2927979017, 4084382567) in
  let _10 = gc_put64le(b, 5840, 4114234478, 1384097103) in
  let _11 = gc_put64le(b, 5848, 1754026254, 3651902213) in
  let _12 = gc_put64le(b, 5856, 3440975747, 798514144) in
  let _13 = gc_put64le(b, 5864, 1150370442, 4224676151) in
  let _14 = gc_put64le(b, 5872, 3685070272, 3260803509) in
  let _15 = gc_put64le(b, 5880, 301021526, 2191809009) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: gc w32 c46 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_w32_c46(b:int) -> int =
  let _0 = gc_put64le(b, 5888, 1591054911, 2862131996) in
  let _1 = gc_put64le(b, 5896, 1526847495, 2243826307) in
  let _2 = gc_put64le(b, 5904, 2109940785, 1567905036) in
  let _3 = gc_put64le(b, 5912, 2986242750, 111640798) in
  let _4 = gc_put64le(b, 5920, 4050951132, 1774305691) in
  let _5 = gc_put64le(b, 5928, 1200022683, 2647060414) in
  let _6 = gc_put64le(b, 5936, 2714505153, 745481228) in
  let _7 = gc_put64le(b, 5944, 2225745385, 2849786484) in
  let _8 = gc_put64le(b, 5952, 2296011952, 1364358905) in
  let _9 = gc_put64le(b, 5960, 3329071166, 667461681) in
  let _10 = gc_put64le(b, 5968, 2143793155, 200523609) in
  let _11 = gc_put64le(b, 5976, 2437400288, 1666307495) in
  let _12 = gc_put64le(b, 5984, 694617802, 176493609) in
  let _13 = gc_put64le(b, 5992, 557328311, 1845243419) in
  let _14 = gc_put64le(b, 6000, 219368748, 1934906168) in
  let _15 = gc_put64le(b, 6008, 180053258, 3375265386) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_hkdf_sha256_emit: gc w32 c47 [effect(mmap)] (b) -> int =.
effect(mmap) fn gc_w32_c47(b:int) -> int =
  let _0 = gc_put64le(b, 6016, 746947010, 3902902898) in
  let _1 = gc_put64le(b, 6024, 1716232895, 2339416090) in
  let _2 = gc_put64le(b, 6032, 1369686603, 3894003564) in
  let _3 = gc_put64le(b, 6040, 103076242, 897963673) in
  let _4 = gc_put64le(b, 6048, 2691757070, 3239448682) in
  let _5 = gc_put64le(b, 6056, 1812470180, 2001477175) in
  let _6 = gc_put64le(b, 6064, 3165988680, 213071024) in
  let _7 = gc_put64le(b, 6072, 2856991004, 3394195160) in
  let _8 = gc_put64le(b, 6080, 1878219676, 2196662318) in
  let _9 = gc_put64le(b, 6088, 1668248719, 2014607525) in
  let _10 = gc_put64le(b, 6096, 34112712, 4294610119) in
  let _11 = gc_put64le(b, 6104, 1827377342, 2750915664) in
  let _12 = gc_put64le(b, 6112, 2029174521, 50801) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12) & 0;

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc build w32 [effect(mmap)] (b) -> int =.
effect(mmap) fn mhkdf_gc_build_w32(b:int) -> int =
  let _c0 = mhkdf_gc_w32_c0(b) in
  let _c1 = mhkdf_gc_w32_c1(b) in
  let _c2 = mhkdf_gc_w32_c2(b) in
  let _c3 = mhkdf_gc_w32_c3(b) in
  let _c4 = mhkdf_gc_w32_c4(b) in
  let _c5 = mhkdf_gc_w32_c5(b) in
  let _c6 = mhkdf_gc_w32_c6(b) in
  let _c7 = mhkdf_gc_w32_c7(b) in
  let _c8 = mhkdf_gc_w32_c8(b) in
  let _c9 = mhkdf_gc_w32_c9(b) in
  let _c10 = mhkdf_gc_w32_c10(b) in
  let _c11 = mhkdf_gc_w32_c11(b) in
  let _c12 = mhkdf_gc_w32_c12(b) in
  let _c13 = mhkdf_gc_w32_c13(b) in
  let _c14 = mhkdf_gc_w32_c14(b) in
  let _c15 = mhkdf_gc_w32_c15(b) in
  let _c16 = mhkdf_gc_w32_c16(b) in
  let _c17 = mhkdf_gc_w32_c17(b) in
  let _c18 = mhkdf_gc_w32_c18(b) in
  let _c19 = mhkdf_gc_w32_c19(b) in
  let _c20 = mhkdf_gc_w32_c20(b) in
  let _c21 = mhkdf_gc_w32_c21(b) in
  let _c22 = mhkdf_gc_w32_c22(b) in
  let _c23 = hkdf256_gc_w32_c23(b) in
  let _c24 = hkdf256_gc_w32_c24(b) in
  let _c25 = hkdf256_gc_w32_c25(b) in
  let _c26 = hkdf256_gc_w32_c26(b) in
  let _c27 = hkdf256_gc_w32_c27(b) in
  let _c28 = hkdf256_gc_w32_c28(b) in
  let _c29 = hkdf256_gc_w32_c29(b) in
  let _c30 = hkdf256_gc_w32_c30(b) in
  let _c31 = hkdf256_gc_w32_c31(b) in
  let _c32 = hkdf256_gc_w32_c32(b) in
  let _c33 = hkdf256_gc_w32_c33(b) in
  let _c34 = hkdf256_gc_w32_c34(b) in
  let _c35 = hkdf256_gc_w32_c35(b) in
  let _c36 = hkdf256_gc_w32_c36(b) in
  let _c37 = hkdf256_gc_w32_c37(b) in
  let _c38 = hkdf256_gc_w32_c38(b) in
  let _c39 = hkdf256_gc_w32_c39(b) in
  let _c40 = hkdf256_gc_w32_c40(b) in
  let _c41 = hkdf256_gc_w32_c41(b) in
  let _c42 = hkdf256_gc_w32_c42(b) in
  let _c43 = gc_w32_c43(b) in
  let _c44 = gc_w32_c44(b) in
  let _c45 = gc_w32_c45(b) in
  let _c46 = gc_w32_c46(b) in
  let _c47 = gc_w32_c47(b) in
  6118 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _c18 + _c19 + _c20 + _c21 + _c22 + _c23 + _c24 + _c25 + _c26 + _c27 + _c28 + _c29 + _c30 + _c31 + _c32 + _c33 + _c34 + _c35 + _c36 + _c37 + _c38 + _c39 + _c40 + _c41 + _c42 + _c43 + _c44 + _c45 + _c46 + _c47) & 0);

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc path [effect(mmap)] (p, arch, m) -> int =.
effect(mmap) fn mhkdf_gc_path(p:int, arch:int, m:int) -> int =
  let _p12_u0 = gc_sb_pack8(p, 0, 6877954509372224559, 8) in
  let _p12 = gc_sb_pack8(p, 8, 409739750248, 5) in
  (arch == 2) ? (
    let _w8_u0 = gc_sb_pack8(p, 13, 7886754536959914871, 8) in
    let _w8 = gc_sb_pack8(p, 21, 0, 1) in
    p + ((_p12_u0 + _p12 + _w8_u0 + _w8) & 0)
  ) : (
    let _e0 = gc_sb(p, 13, (arch == 0) ? 120 : 97) in
    let _e4 = gc_sb_pack8(p, 14, 1834955830, 4) in
    let _e5 = gc_sb(p, 18, 48 + m) in
    let _e10 = gc_sb_pack8(p, 19, 1718379822, 5) in
    p + ((_p12_u0 + _p12 + _e0 + _e4 + _e5 + _e10) & 0)
  );

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc ok msg [effect(mmap)] (p) -> int =.
effect(mmap) fn mhkdf_gc_ok_msg(p:int) -> int =
  let _b22_u0 = gc_sb_pack8(p, 0, 4921106591568450375, 8) in
  let _b22_u1 = gc_sb_pack8(p, 8, 3906083507781459782, 8) in
  let _b22 = gc_sb_pack8(p, 16, 11352995352637, 7) in
  p + ((_b22_u0 + _b22_u1 + _b22) & 0);


/// gs_multiarch_hkdf_sha256_emit: mhkdf gc print ok [effect(mmap,write)] (p) -> int =.
effect(mmap,write) fn mhkdf_gc_print_ok(p:int) -> int =
  let msg = mhkdf_gc_ok_msg(p) in
  let nw = sys_write(1, msg, 22) in
  (nw == 22) ? 0 : (0 - 1);

/// gs_multiarch_hkdf_sha256_emit: mhkdf gc emit arch modes [effect(mmap,openat,write,fsync,close)] (buf, pbuf, arch, m) -> int =.
effect(mmap,openat,write,fsync,close) fn mhkdf_gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? mhkdf_gc_build_x64(buf, m) : mhkdf_gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 1664 : 3136 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(mhkdf_gc_path(pbuf, arch, m), buf, len);

/// gs_multiarch_hkdf_sha256_emit: main [effect(mmap,openat,write,fsync,close)] (argc) -> int =.
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 0, 0) in
  let _x1 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 0, 1) in
  let _x2 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 0, 2) in
  let _x3 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 0, 3) in
  let _x4 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 0, 4) in
  let _x5 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 0, 5) in
  let _a0 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 1, 0) in
  let _a1 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 1, 1) in
  let _a2 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 1, 2) in
  let _a3 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 1, 3) in
  let _a4 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 1, 4) in
  let _a5 = mhkdf_gc_emit_arch_modes(mem, mem + 16384, 1, 5) in
  let lw = mhkdf_gc_build_w32(mem + 8192) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 6118 || gc_u8(mem + 8192, 0) != 0 || gc_u8(mem + 8192, 1) != 97 ||
   gc_u8(mem + 8192, 2) != 115 || gc_u8(mem + 8192, 3) != 109 || gc_get32le(mem + 8192, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(mhkdf_gc_path(mem + 16384, 2, 0), mem + 8192, lw) in
  (_ww != 0) ? sys_exit(65) :
  (mhkdf_gc_print_ok(mem + 24576) == 0) ? 0 : sys_exit(66);
