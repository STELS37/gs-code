import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_chacha20_poly1305_emit.gs — Pure-GS zero-libc 3-way ChaCha20-Poly1305 AEAD (RFC 8439 §2.8.2) emitter.
// Spec vector: key=80..9f, nonce=070000004041424344454647, aad=50515253c0..c7, pt=114B -> tag=1ae10b594f09e26a7e902ecbd0600691
// Verifies GSE4 framed packet (160 B: "GSE4" + seq + ct_len=114 + nonce(12) + aad(12) + ct(114) + tag(16)).
// Emits x86_64 ELF64 (2072 B, m=0..5), aarch64 ELF64 (2832 B, m=0..5), and wasm32-mvp (2941 B):
//   <tmp>/gs_aead_x64_m{0..5}.elf, <tmp>/gs_aead_a64_m{0..5}.elf, <tmp>/gs_aead_w32.wasm
// Modes: 0=valid (rc=0, 16B tag), 1=1-bit flip (rc=41), 2=truncated (rc=42),
//        3=len overflow (rc=43), 4=bad magic (rc=44), 5=bad seq/replay (rc=45).








/// gs_multiarch_chacha20_poly1305_emit: mc20p gc patch mode [effect(mmap)] (b, foff, loff, m) -> int =.
effect(mmap) fn mc20p_gc_patch_mode(b:int, foff:int, loff:int, m:int) -> int =
  (m == 1) ? gc_sb(b, foff + 30, gc_u8(b, foff + 30) ^ 1) :
  (m == 2) ? gc_put32le(b, loff, 140) :
  (m == 3) ? gc_sb(b, foff + 5, 250) :
  (m == 4) ? gc_sb(b, foff + 0, 88) :
  (m == 5) ? gc_sb(b, foff + 4, 1) : 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c0(b:int) -> int =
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
  let _12 = gc_put64le(b, 96, 2072, 0) in
  let _13 = gc_put64le(b, 104, 2584, 0) in
  let _14 = gc_put64le(b, 112, 4096, 0) in
  let _15 = gc_put64le(b, 120, 4181036360, 2332033030) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 445197, 788103936) in
  let _1 = gc_put64le(b, 136, 108560911, 109772800) in
  let _2 = gc_put64le(b, 144, 1163085629, 2038763316) in
  let _3 = gc_put64le(b, 152, 251658246, 2231649974) in
  let _4 = gc_put64le(b, 160, 1954877376, 251658246) in
  let _5 = gc_put64le(b, 168, 2164610742, 33018) in
  let _6 = gc_put64le(b, 176, 1451691776, 1728053254) in
  let _7 = gc_put64le(b, 184, 959333005, 1132597185) in
  let _8 = gc_put64le(b, 192, 251658246, 410757) in
  let _9 = gc_put64le(b, 200, 1032669184, 1864) in
  let _10 = gc_put64le(b, 208, 2019887047, 1204248944) in
  let _11 = gc_put64le(b, 216, 543452676, 138921779) in
  let _12 = gc_put64le(b, 224, 2036477234, 1946961863) in
  let _13 = gc_put64le(b, 232, 1282089061, 107349389) in
  let _14 = gc_put64le(b, 240, 146341888, 1090519040) in
  let _15 = gc_put64le(b, 248, 1200160907, 3229829392) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 3347269636, 1976172292) in
  let _1 = gc_put64le(b, 264, 1032669422, 1800) in
  let _2 = gc_put64le(b, 272, 3164103, 1275068416) in
  let _3 = gc_put64le(b, 280, 1090930317, 1200160907) in
  let _4 = gc_put64le(b, 288, 1082868020, 944212228) in
  let _5 = gc_put64le(b, 296, 138447681, 1279018889) in
  let _6 = gc_put64le(b, 304, 119672205, 280559616) in
  let _7 = gc_put64le(b, 312, 2332033024, 25772295) in
  let _8 = gc_put64le(b, 320, 80184136, 79790921) in
  let _9 = gc_put64le(b, 328, 4017474047, 87919944) in
  let _10 = gc_put64le(b, 336, 1090519047, 2748) in
  let _11 = gc_put64le(b, 344, 764234752, 1488) in
  let _12 = gc_put64le(b, 352, 572993, 255918080) in
  let _13 = gc_put64le(b, 360, 1090536886, 22918671) in
  let _14 = gc_put64le(b, 368, 1303777089, 3054452994) in
  let _15 = gc_put64le(b, 376, 2336490325, 21274372) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 2336524036, 826574596) in
  let _1 = gc_put64le(b, 392, 79795972, 2336493719) in
  let _2 = gc_put64le(b, 400, 21272324, 2336526084) in
  let _3 = gc_put64le(b, 408, 826576644, 79798020) in
  let _4 = gc_put64le(b, 416, 2336492703, 21274372) in
  let _5 = gc_put64le(b, 424, 2336524036, 826574596) in
  let _6 = gc_put64le(b, 432, 79795972, 2336491671) in
  let _7 = gc_put64le(b, 440, 21272324, 2336526084) in
  let _8 = gc_put64le(b, 448, 826576644, 79798020) in
  let _9 = gc_put64le(b, 456, 2202601375, 4282451141) in
  let _10 = gc_put64le(b, 464, 1100182990, 2171981055) in
  let _11 = gc_put64le(b, 472, 959810888, 1207959558) in
  let _12 = gc_put64le(b, 480, 108150157, 2370568192) in
  let _13 = gc_put64le(b, 488, 436997, 571648) in
  let _14 = gc_put64le(b, 496, 109772800, 2302740227) in
  let _15 = gc_put64le(b, 504, 3330492416, 3347269636) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 3229829380, 1976172292) in
  let _1 = gc_put64le(b, 520, 1032669417, 1832) in
  let _2 = gc_put64le(b, 528, 448380977, 4076863488) in
  let _3 = gc_put64le(b, 536, 2370349896, 354613) in
  let _4 = gc_put64le(b, 544, 1032669184, 1808) in
  let _5 = gc_put64le(b, 552, 3257, 1218769664) in
  let _6 = gc_put64le(b, 560, 90191245, 2370306048) in
  let _7 = gc_put64le(b, 568, 461629, 230035200) in
  let _8 = gc_put64le(b, 576, 1337, 4090464577) in
  let _9 = gc_put64le(b, 584, 2370135972, 2202079095) in
  let _10 = gc_put64le(b, 592, 1097330918, 1209032333) in
  let _11 = gc_put64le(b, 600, 114965901, 3343384576) in
  let _12 = gc_put64le(b, 608, 794372, 2302935040) in
  let _13 = gc_put64le(b, 616, 1149847800, 3280144415) in
  let _14 = gc_put64le(b, 624, 3709700368, 1207959556) in
  let _15 = gc_put64le(b, 632, 102380941, 1719664640) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 1719668483, 1719668487) in
  let _1 = gc_put64le(b, 648, 1719668491, 1719668495) in
  let _2 = gc_put64le(b, 656, 1719729156, 1719729160) in
  let _3 = gc_put64le(b, 664, 2370370572, 403261) in
  let _4 = gc_put64le(b, 672, 621185792, 67108863) in
  let _5 = gc_put64le(b, 680, 2332526920, 3904963398) in
  let _6 = gc_put64le(b, 688, 4294911234, 2303198207) in
  let _7 = gc_put64le(b, 696, 1183516743, 82362630) in
  let _8 = gc_put64le(b, 704, 4294967077, 1200179203) in
  let _9 = gc_put64le(b, 712, 155618064, 621209793) in
  let _10 = gc_put64le(b, 720, 67108863, 407341384) in
  let _11 = gc_put64le(b, 728, 3238807179, 4280617192) in
  let _12 = gc_put64le(b, 736, 1208221695, 1277183881) in
  let _13 = gc_put64le(b, 744, 100795789, 2336751616) in
  let _14 = gc_put64le(b, 752, 2370308167, 2303295492) in
  let _15 = gc_put64le(b, 760, 1200310272, 76367888) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 1082739072, 1200310280) in
  let _1 = gc_put64le(b, 776, 76367896, 1082739072) in
  let _2 = gc_put64le(b, 784, 1200310288, 76367904) in
  let _3 = gc_put64le(b, 792, 1082739072, 3224456472) in
  let _4 = gc_put64le(b, 800, 1305030989, 827183665) in
  let _5 = gc_put64le(b, 808, 3828436443, 87395656) in
  let _6 = gc_put64le(b, 816, 1140850694, 68828555) in
  let _7 = gc_put64le(b, 824, 21561344, 4265168119) in
  let _8 = gc_put64le(b, 832, 33456911, 109772800) in
  let _9 = gc_put64le(b, 840, 4294967077, 3221309699) in
  let _10 = gc_put64le(b, 848, 3238217355, 4280615656) in
  let _11 = gc_put64le(b, 856, 1224998911, 1183564033) in
  let _12 = gc_put64le(b, 864, 82362630, 4294967077) in
  let _13 = gc_put64le(b, 872, 3254864131, 3238610571) in
  let _14 = gc_put64le(b, 880, 4280616680, 1224998911) in
  let _15 = gc_put64le(b, 888, 1183564545, 149471500) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 13, 3288418561) in
  let _1 = gc_put64le(b, 904, 2166197576, 1275068421) in
  let _2 = gc_put64le(b, 912, 2303460233, 2303461451) in
  let _3 = gc_put64le(b, 920, 2303463507, 2303465563) in
  let _4 = gc_put64le(b, 928, 2370314339, 335677) in
  let _5 = gc_put64le(b, 936, 227362816, 1344) in
  let _6 = gc_put64le(b, 944, 1208191816, 1225240335) in
  let _7 = gc_put64le(b, 952, 2336800905, 256378947) in
  let _8 = gc_put64le(b, 960, 1226326447, 2336800769) in
  let _9 = gc_put64le(b, 968, 256380995, 1225802159) in
  let _10 = gc_put64le(b, 976, 2336800769, 256383043) in
  let _11 = gc_put64le(b, 984, 1225277871, 2336800769) in
  let _12 = gc_put64le(b, 992, 256385091, 21561775) in
  let _13 = gc_put64le(b, 1000, 59459776, 1202655048) in
  let _14 = gc_put64le(b, 1008, 3246999816, 138644296) in
  let _15 = gc_put64le(b, 1016, 128913224, 1220608329) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 1209025419, 406957839) in
  let _1 = gc_put64le(b, 1032, 1220608329, 1209549707) in
  let _2 = gc_put64le(b, 1040, 272740111, 1220608329) in
  let _3 = gc_put64le(b, 1048, 1210073995, 138522383) in
  let _4 = gc_put64le(b, 1056, 1220608329, 256377739) in
  let _5 = gc_put64le(b, 1064, 1225803695, 2336801417) in
  let _6 = gc_put64le(b, 1072, 256378947, 1225279407) in
  let _7 = gc_put64le(b, 1080, 2336801281, 256380995) in
  let _8 = gc_put64le(b, 1088, 21563311, 1133201602) in
  let _9 = gc_put64le(b, 1096, 2937014296, 21567553) in
  let _10 = gc_put64le(b, 1104, 1133201602, 2937014304) in
  let _11 = gc_put64le(b, 1112, 21565505, 59459778) in
  let _12 = gc_put64le(b, 1120, 1202655048, 3280554264) in
  let _13 = gc_put64le(b, 1128, 138644296, 1202655048) in
  let _14 = gc_put64le(b, 1136, 3271641360, 272862024) in
  let _15 = gc_put64le(b, 1144, 1202655048, 3271641352) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 407079752, 128913224) in
  let _1 = gc_put64le(b, 1160, 1220739401, 1210073995) in
  let _2 = gc_put64le(b, 1168, 406957839, 1220739401) in
  let _3 = gc_put64le(b, 1176, 256377739, 1226852271) in
  let _4 = gc_put64le(b, 1184, 2336801929, 256378947) in
  let _5 = gc_put64le(b, 1192, 1226327983, 2336801793) in
  let _6 = gc_put64le(b, 1200, 256380995, 1225803695) in
  let _7 = gc_put64le(b, 1208, 2336801793, 256383043) in
  let _8 = gc_put64le(b, 1216, 1225279407, 2336801793) in
  let _9 = gc_put64le(b, 1224, 256385091, 21563311) in
  let _10 = gc_put64le(b, 1232, 3230223556, 451461448) in
  let _11 = gc_put64le(b, 1240, 4292903241, 1224998911) in
  let _12 = gc_put64le(b, 1248, 2303508737, 3904981192) in
  let _13 = gc_put64le(b, 1256, 3783346458, 67108863) in
  let _14 = gc_put64le(b, 1264, 1287782729, 3242774665) in
  let _15 = gc_put64le(b, 1272, 2169051880, 4294967266) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 3271641347, 1222150476) in
  let _1 = gc_put64le(b, 1288, 1226500289, 4294960001) in
  let _2 = gc_put64le(b, 1296, 21562367, 3767094468) in
  let _3 = gc_put64le(b, 1304, 451461448, 4293165385) in
  let _4 = gc_put64le(b, 1312, 1208221695, 1233126541) in
  let _5 = gc_put64le(b, 1320, 2303508481, 3904981184) in
  let _6 = gc_put64le(b, 1328, 3766569242, 67108863) in
  let _7 = gc_put64le(b, 1336, 1220608329, 3910190723) in
  let _8 = gc_put64le(b, 1344, 4294966777, 1221101900) in
  let _9 = gc_put64le(b, 1352, 1226500289, 4294959489) in
  let _10 = gc_put64le(b, 1360, 21562367, 3498659010) in
  let _11 = gc_put64le(b, 1368, 451461448, 4293034313) in
  let _12 = gc_put64le(b, 1376, 1224998911, 2303509249) in
  let _13 = gc_put64le(b, 1384, 3904981208, 3816900890) in
  let _14 = gc_put64le(b, 1392, 67108863, 1287913801) in
  let _15 = gc_put64le(b, 1400, 3242778761, 2169051880) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 4294967268, 76367875) in
  let _1 = gc_put64le(b, 1416, 3221309824, 1220577612) in
  let _2 = gc_put64le(b, 1424, 1226500289, 4294959233) in
  let _3 = gc_put64le(b, 1432, 21562367, 1083001281) in
  let _4 = gc_put64le(b, 1440, 3246999557, 451526984) in
  let _5 = gc_put64le(b, 1448, 4294911304, 2370372607) in
  let _6 = gc_put64le(b, 1456, 2303199516, 3921758425) in
  let _7 = gc_put64le(b, 1464, 3816900634, 67108863) in
  let _8 = gc_put64le(b, 1472, 169119049, 1221691720) in
  let _9 = gc_put64le(b, 1480, 1209723329, 4294959745) in
  let _10 = gc_put64le(b, 1488, 2370372607, 2303200052) in
  let _11 = gc_put64le(b, 1496, 3921758449, 3867232282) in
  let _12 = gc_put64le(b, 1504, 67108863, 205294921) in
  let _13 = gc_put64le(b, 1512, 15696200, 1208221696) in
  let _14 = gc_put64le(b, 1520, 3242785161, 4282925033) in
  let _15 = gc_put64le(b, 1528, 3224456393, 1237852488) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 827113521, 3407956171) in
  let _1 = gc_put64le(b, 1544, 1289302345, 558420529) in
  let _2 = gc_put64le(b, 1552, 3526445514, 1222521164) in
  let _3 = gc_put64le(b, 1560, 826920481, 3878767859) in
  let _4 = gc_put64le(b, 1568, 1238311240, 2303523889) in
  let _5 = gc_put64le(b, 1576, 3770763464, 3221834778) in
  let _6 = gc_put64le(b, 1584, 1288014145, 3242772617) in
  let _7 = gc_put64le(b, 1592, 2303461096, 3821095123) in
  let _8 = gc_put64le(b, 1600, 3624486932, 1288079681) in
  let _9 = gc_put64le(b, 1608, 3242774665, 2303462632) in
  let _10 = gc_put64le(b, 1616, 3821095131, 3624486926) in
  let _11 = gc_put64le(b, 1624, 1288145217, 3242776713) in
  let _12 = gc_put64le(b, 1632, 2303464168, 3821095139) in
  let _13 = gc_put64le(b, 1640, 3624486920, 2370355593) in
  let _14 = gc_put64le(b, 1648, 144181, 1032669184) in
  let _15 = gc_put64le(b, 1656, 572, 21563019) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 797525189, 552452425) in
  let _1 = gc_put64le(b, 1672, 1292125835, 21622273) in
  let _2 = gc_put64le(b, 1680, 2005484742, 4005644548) in
  let _3 = gc_put64le(b, 1688, 138840864, 1240924493) in
  let _4 = gc_put64le(b, 1696, 2302985985, 3242788991) in
  let _5 = gc_put64le(b, 1704, 1183523055, 4177611788) in
  let _6 = gc_put64le(b, 1712, 2311127368, 2370309199) in
  let _7 = gc_put64le(b, 1720, 55605, 95817472) in
  let _8 = gc_put64le(b, 1728, 185, 835060040) in
  let _9 = gc_put64le(b, 1736, 1096146, 3054436352) in
  let _10 = gc_put64le(b, 1744, 151400967, 3355396290) in
  let _11 = gc_put64le(b, 1752, 4291231560, 2247062985) in
  let _12 = gc_put64le(b, 1760, 3088872914, 1) in
  let _13 = gc_put64le(b, 1768, 447, 898451456) in
  let _14 = gc_put64le(b, 1776, 452, 4282) in
  let _15 = gc_put64le(b, 1784, 822415104, 3206802431) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 41, 717167851) in
  let _1 = gc_put64le(b, 1800, 3942645760, 2866965) in
  let _2 = gc_put64le(b, 1808, 250281984, 11455) in
  let _3 = gc_put64le(b, 1816, 3204967168, 45) in
  let _4 = gc_put64le(b, 1824, 1018691819, 251658240) in
  let _5 = gc_put64le(b, 1832, 2149519109, 0) in
  let _6 = gc_put64le(b, 1840, 201851904, 218694913) in
  let _7 = gc_put64le(b, 1848, 235537922, 252380931) in
  let _8 = gc_put64le(b, 1856, 252314880, 202049025) in
  let _9 = gc_put64le(b, 1864, 218629890, 235471875) in
  let _10 = gc_put64le(b, 1872, 160, 0) in
  let _11 = gc_put64le(b, 1880, 2206368128, 2273740164) in
  let _12 = gc_put64le(b, 1888, 2341112200, 2408484236) in
  let _13 = gc_put64le(b, 1896, 2475856272, 2543228308) in
  let _14 = gc_put64le(b, 1904, 2610600344, 2677972380) in
  let _15 = gc_put64le(b, 1912, 876958535, 487936) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 1094713344, 1162101570) in
  let _1 = gc_put64le(b, 1928, 1364215622, 3250606930) in
  let _2 = gc_put64le(b, 1936, 3318006722, 450086854) in
  let _3 = gc_put64le(b, 1944, 2388931725, 2256264032) in
  let _4 = gc_put64le(b, 1952, 4015242415, 2913256062) in
  let _5 = gc_put64le(b, 1960, 1848201709, 3802791432) in
  let _6 = gc_put64le(b, 1968, 3996559285, 3191723618) in
  let _7 = gc_put64le(b, 1976, 2844548772, 4202828391) in
  let _8 = gc_put64le(b, 1984, 2463787515, 1897565042) in
  let _9 = gc_put64le(b, 1992, 111020766, 3590662411) in
  let _10 = gc_put64le(b, 2000, 3447633573, 3717346875) in
  let _11 = gc_put64le(b, 2008, 1999470525, 60329099) in
  let _12 = gc_put64le(b, 2016, 153674670, 3019528219) in
  let _13 = gc_put64le(b, 2024, 3606766628, 2236978293) in
  let _14 = gc_put64le(b, 2032, 826837888, 4097817815) in
  let _15 = gc_put64le(b, 2040, 1267658974, 1994759546) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc x64 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_x64_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 3464914386, 375475142) in
  let _1 = gc_put64le(b, 2056, 1493950746, 1793198415) in
  let _2 = gc_put64le(b, 2064, 3408826494, 2433114320) in
  (_0 + _1 + _2) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc build x64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mc20p_gc_build_x64(b:int, m:int) -> int =
  let _c0 = mc20p_gc_x64_c0(b) in
  let _c1 = mc20p_gc_x64_c1(b) in
  let _c2 = mc20p_gc_x64_c2(b) in
  let _c3 = mc20p_gc_x64_c3(b) in
  let _c4 = mc20p_gc_x64_c4(b) in
  let _c5 = mc20p_gc_x64_c5(b) in
  let _c6 = mc20p_gc_x64_c6(b) in
  let _c7 = mc20p_gc_x64_c7(b) in
  let _c8 = mc20p_gc_x64_c8(b) in
  let _c9 = mc20p_gc_x64_c9(b) in
  let _c10 = mc20p_gc_x64_c10(b) in
  let _c11 = mc20p_gc_x64_c11(b) in
  let _c12 = mc20p_gc_x64_c12(b) in
  let _c13 = mc20p_gc_x64_c13(b) in
  let _c14 = mc20p_gc_x64_c14(b) in
  let _c15 = mc20p_gc_x64_c15(b) in
  let _c16 = mc20p_gc_x64_c16(b) in
  let _pm = mc20p_gc_patch_mode(b, 1912, 1872, m) in
  2072 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _pm) & 0);

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c0(b:int) -> int =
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
  let _12 = gc_put64le(b, 96, 2832, 0) in
  let _13 = gc_put64le(b, 104, 3344, 0) in
  let _14 = gc_put64le(b, 112, 4096, 0) in
  let _15 = gc_put64le(b, 120, 268455859, 268457140) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 268455488, 3107979265) in
  let _1 = gc_put64le(b, 136, 1895872575, 1409305507) in
  let _2 = gc_put64le(b, 144, 3107979874, 1384802531) in
  let _3 = gc_put64le(b, 152, 1923516579, 1795358815) in
  let _4 = gc_put64le(b, 160, 1409305473, 960500322) in
  let _5 = gc_put64le(b, 168, 1895825503, 1409305441) in
  let _6 = gc_put64le(b, 176, 960501365, 1895957183) in
  let _7 = gc_put64le(b, 184, 1409305224, 285260450) in
  let _8 = gc_put64le(b, 192, 1795293247, 1409305059) in
  let _9 = gc_put64le(b, 200, 1409305089, 1385106592) in
  let _10 = gc_put64le(b, 208, 1923886592, 3103785600) in
  let _11 = gc_put64le(b, 216, 1384943040, 1923507200) in
  let _12 = gc_put64le(b, 224, 3103786624, 1384490560) in
  let _13 = gc_put64le(b, 232, 1924082752, 3103787648) in
  let _14 = gc_put64le(b, 240, 1384951424, 1923965952) in
  let _15 = gc_put64le(b, 248, 3103788672, 268454529) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 3107979296, 3103789696) in
  let _1 = gc_put64le(b, 264, 3107980320, 3103790720) in
  let _2 = gc_put64le(b, 272, 3107981344, 3103791744) in
  let _3 = gc_put64le(b, 280, 3107982368, 3103792768) in
  let _4 = gc_put64le(b, 288, 3107983392, 3103793792) in
  let _5 = gc_put64le(b, 296, 3107984416, 3103794816) in
  let _6 = gc_put64le(b, 304, 3107985440, 3103795840) in
  let _7 = gc_put64le(b, 312, 3107986464, 3103796864) in
  let _8 = gc_put64le(b, 320, 3103797919, 3091227232) in
  let _9 = gc_put64le(b, 328, 3103798912, 3091243616) in
  let _10 = gc_put64le(b, 336, 3103799936, 3091260000) in
  let _11 = gc_put64le(b, 344, 3103800960, 3107979904) in
  let _12 = gc_put64le(b, 352, 3103801984, 3107980928) in
  let _13 = gc_put64le(b, 360, 3103803008, 3107981952) in
  let _14 = gc_put64le(b, 368, 3103804032, 3107982976) in
  let _15 = gc_put64le(b, 376, 3103805056, 3107984000) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 3103806080, 3107985024) in
  let _1 = gc_put64le(b, 392, 3103807104, 3107986048) in
  let _2 = gc_put64le(b, 400, 3103808128, 3107987072) in
  let _3 = gc_put64le(b, 408, 3103809152, 3107988096) in
  let _4 = gc_put64le(b, 416, 3103810176, 3107989120) in
  let _5 = gc_put64le(b, 424, 3103811200, 3107990144) in
  let _6 = gc_put64le(b, 432, 3103812224, 3107991168) in
  let _7 = gc_put64le(b, 440, 3103813248, 3107992192) in
  let _8 = gc_put64le(b, 448, 3103814272, 3107993216) in
  let _9 = gc_put64le(b, 456, 3103815296, 3107994240) in
  let _10 = gc_put64le(b, 464, 3103816320, 3107995264) in
  let _11 = gc_put64le(b, 472, 3103817344, 2432762497) in
  let _12 = gc_put64le(b, 480, 1384120650, 268452386) in
  let _13 = gc_put64le(b, 488, 1384120587, 960495683) in
  let _14 = gc_put64le(b, 496, 2332232675, 960496708) in
  let _15 = gc_put64le(b, 504, 2332298212, 960497733) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 2332363749, 960498758) in
  let _1 = gc_put64le(b, 520, 2332429286, 3093522471) in
  let _2 = gc_put64le(b, 528, 3093588008, 185073895) in
  let _3 = gc_put64le(b, 536, 3089328167, 3093719080) in
  let _4 = gc_put64le(b, 544, 1241973000, 327696648) in
  let _5 = gc_put64le(b, 552, 3089524776, 3093653543) in
  let _6 = gc_put64le(b, 560, 185073895, 3089459239) in
  let _7 = gc_put64le(b, 568, 3093588008, 1241973000) in
  let _8 = gc_put64le(b, 576, 327700744, 3089393704) in
  let _9 = gc_put64le(b, 584, 3093522471, 185073895) in
  let _10 = gc_put64le(b, 592, 3089328167, 3093719080) in
  let _11 = gc_put64le(b, 600, 1241973000, 327704840) in
  let _12 = gc_put64le(b, 608, 3089524776, 3093653543) in
  let _13 = gc_put64le(b, 616, 185073895, 3089459239) in
  let _14 = gc_put64le(b, 624, 3093588008, 1241973000) in
  let _15 = gc_put64le(b, 632, 327705864, 3089393704) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 2432700482, 1895826795) in
  let _1 = gc_put64le(b, 648, 1426062113, 1895826762) in
  let _2 = gc_put64le(b, 656, 1426061985, 3107979904) in
  let _3 = gc_put64le(b, 664, 3107996289, 184614912) in
  let _4 = gc_put64le(b, 672, 3103818368, 3107980928) in
  let _5 = gc_put64le(b, 680, 3107997313, 184614912) in
  let _6 = gc_put64le(b, 688, 3103819392, 3107981952) in
  let _7 = gc_put64le(b, 696, 3107998337, 184614912) in
  let _8 = gc_put64le(b, 704, 3103820416, 3107982976) in
  let _9 = gc_put64le(b, 712, 3107999361, 184614912) in
  let _10 = gc_put64le(b, 720, 3103821440, 3107984000) in
  let _11 = gc_put64le(b, 728, 3108000385, 184614912) in
  let _12 = gc_put64le(b, 736, 3103822464, 3107985024) in
  let _13 = gc_put64le(b, 744, 3108001409, 184614912) in
  let _14 = gc_put64le(b, 752, 3103823488, 3107986048) in
  let _15 = gc_put64le(b, 760, 3108002433, 184614912) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 3103824512, 3107987072) in
  let _1 = gc_put64le(b, 776, 3108003457, 184614912) in
  let _2 = gc_put64le(b, 784, 3103825536, 2432991873) in
  let _3 = gc_put64le(b, 792, 4177526847, 4177527871) in
  let _4 = gc_put64le(b, 800, 4177528895, 4177529919) in
  let _5 = gc_put64le(b, 808, 4177530943, 4177531967) in
  let _6 = gc_put64le(b, 816, 4177532991, 4177534015) in
  let _7 = gc_put64le(b, 824, 4177535039, 4177536063) in
  let _8 = gc_put64le(b, 832, 4177537087, 4177538111) in
  let _9 = gc_put64le(b, 840, 4177539135, 4177540159) in
  let _10 = gc_put64le(b, 848, 4177541183, 4177542207) in
  let _11 = gc_put64le(b, 856, 4177543231, 4177544255) in
  let _12 = gc_put64le(b, 864, 4177545279, 4177546303) in
  let _13 = gc_put64le(b, 872, 4177547327, 4177548351) in
  let _14 = gc_put64le(b, 880, 4177549375, 4177550399) in
  let _15 = gc_put64le(b, 888, 4177551423, 4177552447) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 960514656, 956301344) in
  let _1 = gc_put64le(b, 904, 960515680, 956302368) in
  let _2 = gc_put64le(b, 912, 960516704, 956303392) in
  let _3 = gc_put64le(b, 920, 960517728, 956304416) in
  let _4 = gc_put64le(b, 928, 960518752, 956305440) in
  let _5 = gc_put64le(b, 936, 960519776, 956306464) in
  let _6 = gc_put64le(b, 944, 960520800, 956307488) in
  let _7 = gc_put64le(b, 952, 960521824, 956308512) in
  let _8 = gc_put64le(b, 960, 960522848, 956309536) in
  let _9 = gc_put64le(b, 968, 960523872, 956310560) in
  let _10 = gc_put64le(b, 976, 960524896, 956311584) in
  let _11 = gc_put64le(b, 984, 960525920, 956312608) in
  let _12 = gc_put64le(b, 992, 3531603970, 3944022111) in
  let _13 = gc_put64le(b, 1000, 1409286370, 2432727651) in
  let _14 = gc_put64le(b, 1008, 945973344, 2432712739) in
  let _15 = gc_put64le(b, 1016, 941779040, 2432697410) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 402653177, 285228706) in
  let _1 = gc_put64le(b, 1032, 1392802882, 2332169186) in
  let _2 = gc_put64le(b, 1040, 2432712770, 3531604352) in
  let _3 = gc_put64le(b, 1048, 4163004448, 2432704579) in
  let _4 = gc_put64le(b, 1056, 4163070005, 2432712790) in
  let _5 = gc_put64le(b, 1064, 2432828033, 1384120803) in
  let _6 = gc_put64le(b, 1072, 960498720, 167968768) in
  let _7 = gc_put64le(b, 1080, 956304416, 960502816) in
  let _8 = gc_put64le(b, 1088, 167968768, 956308512) in
  let _9 = gc_put64le(b, 1096, 960506912, 167968768) in
  let _10 = gc_put64le(b, 1104, 956312608, 960511008) in
  let _11 = gc_put64le(b, 1112, 167968768, 956316704) in
  let _12 = gc_put64le(b, 1120, 1384128387, 960499744) in
  let _13 = gc_put64le(b, 1128, 167968768, 956305440) in
  let _14 = gc_put64le(b, 1136, 960503840, 167968768) in
  let _15 = gc_put64le(b, 1144, 956309536, 960507936) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 167968768, 956313632) in
  let _1 = gc_put64le(b, 1160, 2432877186, 3091202080) in
  let _2 = gc_put64le(b, 1168, 3544212480, 4177526848) in
  let _3 = gc_put64le(b, 1176, 3091214368, 1392671744) in
  let _4 = gc_put64le(b, 1184, 3544212480, 4177527872) in
  let _5 = gc_put64le(b, 1192, 3091226656, 1392802816) in
  let _6 = gc_put64le(b, 1200, 3544212480, 4177528896) in
  let _7 = gc_put64le(b, 1208, 3091238944, 1392933888) in
  let _8 = gc_put64le(b, 1216, 3544212480, 4177529920) in
  let _9 = gc_put64le(b, 1224, 3091251232, 1393064960) in
  let _10 = gc_put64le(b, 1232, 3544212480, 4177530944) in
  let _11 = gc_put64le(b, 1240, 2432918147, 4181722176) in
  let _12 = gc_put64le(b, 1248, 2332035072, 4177526880) in
  let _13 = gc_put64le(b, 1256, 4181723200, 2332035072) in
  let _14 = gc_put64le(b, 1264, 4177527904, 4181724224) in
  let _15 = gc_put64le(b, 1272, 2332035072, 4177528928) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 4181725248, 2332035072) in
  let _1 = gc_put64le(b, 1288, 4177529952, 3531603976) in
  let _2 = gc_put64le(b, 1296, 3531603977, 3531603978) in
  let _3 = gc_put64le(b, 1304, 3531603979, 3531603980) in
  let _4 = gc_put64le(b, 1312, 2432991873, 2333474871) in
  let _5 = gc_put64le(b, 1320, 2432877208, 2432918169) in
  let _6 = gc_put64le(b, 1328, 2432950938, 1384120347) in
  let _7 = gc_put64le(b, 1336, 1923096603, 3944153151) in
  let _8 = gc_put64le(b, 1344, 1409290818, 3091202080) in
  let _9 = gc_put64le(b, 1352, 3544212480, 2332033288) in
  let _10 = gc_put64le(b, 1360, 3091214368, 1392671744) in
  let _11 = gc_put64le(b, 1368, 3544212480, 2332033321) in
  let _12 = gc_put64le(b, 1376, 3091226656, 1392802816) in
  let _13 = gc_put64le(b, 1384, 3544212480, 2332033354) in
  let _14 = gc_put64le(b, 1392, 3091238944, 1392933888) in
  let _15 = gc_put64le(b, 1400, 3544212480, 2332033387) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 3091251232, 1393064960) in
  let _1 = gc_put64le(b, 1416, 2853896192, 2332033420) in
  let _2 = gc_put64le(b, 1424, 4177527624, 4177528649) in
  let _3 = gc_put64le(b, 1432, 4177529674, 4177530699) in
  let _4 = gc_put64le(b, 1440, 4177531724, 4181721920) in
  let _5 = gc_put64le(b, 1448, 4181721858, 2600631296) in
  let _6 = gc_put64le(b, 1456, 2332034024, 4181722944) in
  let _7 = gc_put64le(b, 1464, 4181724962, 2600631296) in
  let _8 = gc_put64le(b, 1472, 2332033288, 4181723968) in
  let _9 = gc_put64le(b, 1480, 4181723938, 2600631296) in
  let _10 = gc_put64le(b, 1488, 2332033288, 4181724992) in
  let _11 = gc_put64le(b, 1496, 4181722914, 2600631296) in
  let _12 = gc_put64le(b, 1504, 2332033288, 4181726016) in
  let _13 = gc_put64le(b, 1512, 4181721890, 2600631296) in
  let _14 = gc_put64le(b, 1520, 2332033288, 4181721920) in
  let _15 = gc_put64le(b, 1528, 4181722882, 2600631296) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 2332034025, 4181722944) in
  let _1 = gc_put64le(b, 1544, 4181721858, 2600631296) in
  let _2 = gc_put64le(b, 1552, 2332033321, 4181723968) in
  let _3 = gc_put64le(b, 1560, 4181724962, 2600631296) in
  let _4 = gc_put64le(b, 1568, 2332033321, 4181724992) in
  let _5 = gc_put64le(b, 1576, 4181723938, 2600631296) in
  let _6 = gc_put64le(b, 1584, 2332033321, 4181726016) in
  let _7 = gc_put64le(b, 1592, 4181722914, 2600631296) in
  let _8 = gc_put64le(b, 1600, 2332033321, 4181721920) in
  let _9 = gc_put64le(b, 1608, 4181723906, 2600631296) in
  let _10 = gc_put64le(b, 1616, 2332034026, 4181722944) in
  let _11 = gc_put64le(b, 1624, 4181722882, 2600631296) in
  let _12 = gc_put64le(b, 1632, 2332033354, 4181723968) in
  let _13 = gc_put64le(b, 1640, 4181721858, 2600631296) in
  let _14 = gc_put64le(b, 1648, 2332033354, 4181724992) in
  let _15 = gc_put64le(b, 1656, 4181724962, 2600631296) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 2332033354, 4181726016) in
  let _1 = gc_put64le(b, 1672, 4181723938, 2600631296) in
  let _2 = gc_put64le(b, 1680, 2332033354, 4181721920) in
  let _3 = gc_put64le(b, 1688, 4181724930, 2600631296) in
  let _4 = gc_put64le(b, 1696, 2332034027, 4181722944) in
  let _5 = gc_put64le(b, 1704, 4181723906, 2600631296) in
  let _6 = gc_put64le(b, 1712, 2332033387, 4181723968) in
  let _7 = gc_put64le(b, 1720, 4181722882, 2600631296) in
  let _8 = gc_put64le(b, 1728, 2332033387, 4181724992) in
  let _9 = gc_put64le(b, 1736, 4181721858, 2600631296) in
  let _10 = gc_put64le(b, 1744, 2332033387, 4181726016) in
  let _11 = gc_put64le(b, 1752, 4181724962, 2600631296) in
  let _12 = gc_put64le(b, 1760, 2332033387, 4181721920) in
  let _13 = gc_put64le(b, 1768, 4181725954, 2600631296) in
  let _14 = gc_put64le(b, 1776, 2332034028, 4181722944) in
  let _15 = gc_put64le(b, 1784, 4181724930, 2600631296) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 2332033420, 4181723968) in
  let _1 = gc_put64le(b, 1800, 4181723906, 2600631296) in
  let _2 = gc_put64le(b, 1808, 2332033420, 4181724992) in
  let _3 = gc_put64le(b, 1816, 4181722882, 2600631296) in
  let _4 = gc_put64le(b, 1824, 2332033420, 4181726016) in
  let _5 = gc_put64le(b, 1832, 4181721858, 2600631296) in
  let _6 = gc_put64le(b, 1840, 2332033420, 3545955584) in
  let _7 = gc_put64le(b, 1848, 3544212744, 2332033321) in
  let _8 = gc_put64le(b, 1856, 3545955616, 3544212777) in
  let _9 = gc_put64le(b, 1864, 2332033354, 3545955648) in
  let _10 = gc_put64le(b, 1872, 3544212810, 2332033387) in
  let _11 = gc_put64le(b, 1880, 3545955680, 3544212843) in
  let _12 = gc_put64le(b, 1888, 2332033420, 3545955712) in
  let _13 = gc_put64le(b, 1896, 3544212876, 2332035072) in
  let _14 = gc_put64le(b, 1904, 2332033288, 3545955584) in
  let _15 = gc_put64le(b, 1912, 3544212744, 2332033321) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 2432712737, 402653038) in
  let _1 = gc_put64le(b, 1928, 3545955616, 3544212777) in
  let _2 = gc_put64le(b, 1936, 2332033354, 3545955648) in
  let _3 = gc_put64le(b, 1944, 3544212810, 2332033387) in
  let _4 = gc_put64le(b, 1952, 3545955680, 3544212843) in
  let _5 = gc_put64le(b, 1960, 2332033420, 3545955712) in
  let _6 = gc_put64le(b, 1968, 3544212876, 2332035072) in
  let _7 = gc_put64le(b, 1976, 2332033288, 3545955584) in
  let _8 = gc_put64le(b, 1984, 3544212744, 2332033321) in
  let _9 = gc_put64le(b, 1992, 2432701709, 3545955744) in
  let _10 = gc_put64le(b, 2000, 3544212909, 2332033326) in
  let _11 = gc_put64le(b, 2008, 3545955776, 3544212942) in
  let _12 = gc_put64le(b, 2016, 2332033359, 3545955808) in
  let _13 = gc_put64le(b, 2024, 3544212975, 2332033392) in
  let _14 = gc_put64le(b, 2032, 3545955840, 3544213008) in
  let _15 = gc_put64le(b, 2040, 2332033425, 3533733888) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 3405775409, 3548380704) in
  let _1 = gc_put64le(b, 2056, 3531604002, 3405905920) in
  let _2 = gc_put64le(b, 2064, 3389522349, 2315256237) in
  let _3 = gc_put64le(b, 2072, 3389849864, 3389587918) in
  let _4 = gc_put64le(b, 2080, 2315256270, 3389915433) in
  let _5 = gc_put64le(b, 2088, 3389653487, 2315256303) in
  let _6 = gc_put64le(b, 2096, 3389981002, 3389719056) in
  let _7 = gc_put64le(b, 2104, 2315256336, 3390046571) in
  let _8 = gc_put64le(b, 2112, 3389784625, 2315256369) in
  let _9 = gc_put64le(b, 2120, 3390112140, 2852743437) in
  let _10 = gc_put64le(b, 2128, 3544219053, 3544644896) in
  let _11 = gc_put64le(b, 2136, 2852802574, 3544219086) in
  let _12 = gc_put64le(b, 2144, 3545038144, 2852861967) in
  let _13 = gc_put64le(b, 2152, 3544219119, 3545431392) in
  let _14 = gc_put64le(b, 2160, 2852921360, 3544219152) in
  let _15 = gc_put64le(b, 2168, 2432844417, 2432860802) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 3107979296, 2332033453) in
  let _1 = gc_put64le(b, 2184, 3103785037, 3546348973) in
  let _2 = gc_put64le(b, 2192, 3107980320, 2332885454) in
  let _3 = gc_put64le(b, 2200, 2332033486, 3103786062) in
  let _4 = gc_put64le(b, 2208, 3546349006, 3107981344) in
  let _5 = gc_put64le(b, 2216, 2332951023, 2332033519) in
  let _6 = gc_put64le(b, 2224, 3103787087, 3546349039) in
  let _7 = gc_put64le(b, 2232, 3107982368, 2333016592) in
  let _8 = gc_put64le(b, 2240, 2332033552, 3103788112) in
  let _9 = gc_put64le(b, 2248, 2432727649, 2333409313) in
  let _10 = gc_put64le(b, 2256, 1384120323, 960495684) in
  let _11 = gc_put64le(b, 2264, 960495653, 1241841796) in
  let _12 = gc_put64le(b, 2272, 704905315, 960496708) in
  let _13 = gc_put64le(b, 2280, 960496677, 1241841796) in
  let _14 = gc_put64le(b, 2288, 704905315, 960497732) in
  let _15 = gc_put64le(b, 2296, 960497701, 1241841796) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 704905315, 960498756) in
  let _1 = gc_put64le(b, 2312, 960498725, 1241841796) in
  let _2 = gc_put64le(b, 2320, 704905315, 960499780) in
  let _3 = gc_put64le(b, 2328, 960499749, 1241841796) in
  let _4 = gc_put64le(b, 2336, 704905315, 960500804) in
  let _5 = gc_put64le(b, 2344, 960500773, 1241841796) in
  let _6 = gc_put64le(b, 2352, 704905315, 960501828) in
  let _7 = gc_put64le(b, 2360, 960501797, 1241841796) in
  let _8 = gc_put64le(b, 2368, 704905315, 960502852) in
  let _9 = gc_put64le(b, 2376, 960502821, 1241841796) in
  let _10 = gc_put64le(b, 2384, 704905315, 960503876) in
  let _11 = gc_put64le(b, 2392, 960503845, 1241841796) in
  let _12 = gc_put64le(b, 2400, 704905315, 960504900) in
  let _13 = gc_put64le(b, 2408, 960504869, 1241841796) in
  let _14 = gc_put64le(b, 2416, 704905315, 960505924) in
  let _15 = gc_put64le(b, 2424, 960505893, 1241841796) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 704905315, 960506948) in
  let _1 = gc_put64le(b, 2440, 960506917, 1241841796) in
  let _2 = gc_put64le(b, 2448, 704905315, 960507972) in
  let _3 = gc_put64le(b, 2456, 960507941, 1241841796) in
  let _4 = gc_put64le(b, 2464, 704905315, 960508996) in
  let _5 = gc_put64le(b, 2472, 960508965, 1241841796) in
  let _6 = gc_put64le(b, 2480, 704905315, 960510020) in
  let _7 = gc_put64le(b, 2488, 960509989, 1241841796) in
  let _8 = gc_put64le(b, 2496, 704905315, 960511044) in
  let _9 = gc_put64le(b, 2504, 960511013, 1241841796) in
  let _10 = gc_put64le(b, 2512, 704905315, 1895825535) in
  let _11 = gc_put64le(b, 2520, 1409286401, 3531606024) in
  let _12 = gc_put64le(b, 2528, 3531604000, 2432860801) in
  let _13 = gc_put64le(b, 2536, 3531604482, 3556769793) in
  let _14 = gc_put64le(b, 2544, 3531603968, 335544331) in
  let _15 = gc_put64le(b, 2552, 3531605280, 335544329) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 3531605312, 335544327) in
  let _1 = gc_put64le(b, 2568, 3531605344, 335544325) in
  let _2 = gc_put64le(b, 2576, 3531605376, 335544323) in
  let _3 = gc_put64le(b, 2584, 3531605408, 335544321) in
  let _4 = gc_put64le(b, 2592, 3531606952, 3556769793) in
  let _5 = gc_put64le(b, 2600, 201851904, 218694913) in
  let _6 = gc_put64le(b, 2608, 235537922, 252380931) in
  let _7 = gc_put64le(b, 2616, 252314880, 202049025) in
  let _8 = gc_put64le(b, 2624, 218629890, 235471875) in
  let _9 = gc_put64le(b, 2632, 160, 2206368128) in
  let _10 = gc_put64le(b, 2640, 2273740164, 2341112200) in
  let _11 = gc_put64le(b, 2648, 2408484236, 2475856272) in
  let _12 = gc_put64le(b, 2656, 2543228308, 2610600344) in
  let _13 = gc_put64le(b, 2664, 2677972380, 876958535) in
  let _14 = gc_put64le(b, 2672, 487936, 1094713344) in
  let _15 = gc_put64le(b, 2680, 1162101570, 1364215622) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 3250606930, 3318006722) in
  let _1 = gc_put64le(b, 2696, 450086854, 2388931725) in
  let _2 = gc_put64le(b, 2704, 2256264032, 4015242415) in
  let _3 = gc_put64le(b, 2712, 2913256062, 1848201709) in
  let _4 = gc_put64le(b, 2720, 3802791432, 3996559285) in
  let _5 = gc_put64le(b, 2728, 3191723618, 2844548772) in
  let _6 = gc_put64le(b, 2736, 4202828391, 2463787515) in
  let _7 = gc_put64le(b, 2744, 1897565042, 111020766) in
  let _8 = gc_put64le(b, 2752, 3590662411, 3447633573) in
  let _9 = gc_put64le(b, 2760, 3717346875, 1999470525) in
  let _10 = gc_put64le(b, 2768, 60329099, 153674670) in
  let _11 = gc_put64le(b, 2776, 3019528219, 3606766628) in
  let _12 = gc_put64le(b, 2784, 2236978293, 826837888) in
  let _13 = gc_put64le(b, 2792, 4097817815, 1267658974) in
  let _14 = gc_put64le(b, 2800, 1994759546, 3464914386) in
  let _15 = gc_put64le(b, 2808, 375475142, 1493950746) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc a64 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_a64_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 1793198415, 3408826494) in
  let _1 = gc_put64le(b, 2824, 2433114320, 0) in
  (_0 + _1) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc build a64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mc20p_gc_build_a64(b:int, m:int) -> int =
  let _c0 = mc20p_gc_a64_c0(b) in
  let _c1 = mc20p_gc_a64_c1(b) in
  let _c2 = mc20p_gc_a64_c2(b) in
  let _c3 = mc20p_gc_a64_c3(b) in
  let _c4 = mc20p_gc_a64_c4(b) in
  let _c5 = mc20p_gc_a64_c5(b) in
  let _c6 = mc20p_gc_a64_c6(b) in
  let _c7 = mc20p_gc_a64_c7(b) in
  let _c8 = mc20p_gc_a64_c8(b) in
  let _c9 = mc20p_gc_a64_c9(b) in
  let _c10 = mc20p_gc_a64_c10(b) in
  let _c11 = mc20p_gc_a64_c11(b) in
  let _c12 = mc20p_gc_a64_c12(b) in
  let _c13 = mc20p_gc_a64_c13(b) in
  let _c14 = mc20p_gc_a64_c14(b) in
  let _c15 = mc20p_gc_a64_c15(b) in
  let _c16 = mc20p_gc_a64_c16(b) in
  let _c17 = mc20p_gc_a64_c17(b) in
  let _c18 = mc20p_gc_a64_c18(b) in
  let _c19 = mc20p_gc_a64_c19(b) in
  let _c20 = mc20p_gc_a64_c20(b) in
  let _c21 = mc20p_gc_a64_c21(b) in
  let _c22 = mc20p_gc_a64_c22(b) in
  let _pm = mc20p_gc_patch_mode(b, 2668, 2632, m) in
  2832 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _c18 + _c19 + _c20 + _c21 + _c22 + _pm) & 0);

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1836278016, 1) in
  let _1 = gc_put64le(b, 8, 1610748417, 2139062021) in
  let _2 = gc_put64le(b, 16, 2130804607, 2139030880) in
  let _3 = gc_put64le(b, 24, 8355711, 131843) in
  let _4 = gc_put64le(b, 32, 16975105, 621216000) in
  let _5 = gc_put64le(b, 40, 1701643778, 2037542765) in
  let _6 = gc_put64le(b, 48, 1662517250, 1751343464) in
  let _7 = gc_put64le(b, 56, 1596994145, 2037149552) in
  let _8 = gc_put64le(b, 64, 892351281, 1919252063) in
  let _9 = gc_put64le(b, 72, 7956073, 380439040) in
  let _10 = gc_put64le(b, 80, 34926594, 2115862277) in
  let _11 = gc_put64le(b, 88, 776012064, 1094714441) in
  let _12 = gc_put64le(b, 96, 537595690, 141312) in
  let _13 = gc_put64le(b, 104, 2510735169, 71762850) in
  let _14 = gc_put64le(b, 112, 254558528, 754982923) in
  let _15 = gc_put64le(b, 120, 52429824, 1094714439) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c1(b:int) -> int =
  let _0 = gc_put64le(b, 128, 537595693, 83897600) in
  let _1 = gc_put64le(b, 136, 2151744802, 1074023169) in
  let _2 = gc_put64le(b, 144, 185543489, 85983520) in
  let _3 = gc_put64le(b, 152, 1231695425, 708919300) in
  let _4 = gc_put64le(b, 160, 18877199, 776013088) in
  let _5 = gc_put64le(b, 168, 1074022250, 185543489) in
  let _6 = gc_put64le(b, 176, 1091600449, 2344743141) in
  let _7 = gc_put64le(b, 184, 144902, 1091601473) in
  let _8 = gc_put64le(b, 192, 2575419630, 144899) in
  let _9 = gc_put64le(b, 200, 1091602497, 3414743730) in
  let _10 = gc_put64le(b, 208, 144903, 1091603521) in
  let _11 = gc_put64le(b, 216, 3649161972, 144902) in
  let _12 = gc_put64le(b, 224, 537956417, 141314) in
  let _13 = gc_put64le(b, 232, 1090519606, 35655828) in
  let _14 = gc_put64le(b, 240, 906232360, 2554396674) in
  let _15 = gc_put64le(b, 248, 671227920, 37095426) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c2(b:int) -> int =
  let _0 = gc_put64le(b, 256, 278675712, 36176416) in
  let _1 = gc_put64le(b, 264, 144908, 537960513) in
  let _2 = gc_put64le(b, 272, 268576770, 1090519606) in
  let _3 = gc_put64le(b, 280, 35655844, 907280936) in
  let _4 = gc_put64le(b, 288, 2822832130, 671227920) in
  let _5 = gc_put64le(b, 296, 37099522, 279724288) in
  let _6 = gc_put64le(b, 304, 36176416, 144924) in
  let _7 = gc_put64le(b, 312, 1091612737, 144896) in
  let _8 = gc_put64le(b, 320, 537965633, 100804608) in
  let _9 = gc_put64le(b, 328, 1090519606, 2101432) in
  let _10 = gc_put64le(b, 336, 906625576, 3158376450) in
  let _11 = gc_put64le(b, 344, 671096848, 37096962) in
  let _12 = gc_put64le(b, 352, 281035008, 672170049) in
  let _13 = gc_put64le(b, 360, 37093378, 281297152) in
  let _14 = gc_put64le(b, 368, 672171073, 37093378) in
  let _15 = gc_put64le(b, 376, 281559296, 672172097) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c3(b:int) -> int =
  let _0 = gc_put64le(b, 384, 37093378, 281821440) in
  let _1 = gc_put64le(b, 392, 672173121, 37093378) in
  let _2 = gc_put64le(b, 400, 282083584, 672174145) in
  let _3 = gc_put64le(b, 408, 37093378, 282345728) in
  let _4 = gc_put64le(b, 416, 672175169, 37093378) in
  let _5 = gc_put64le(b, 424, 282607872, 672176193) in
  let _6 = gc_put64le(b, 432, 37093378, 282870016) in
  let _7 = gc_put64le(b, 440, 672177217, 37093378) in
  let _8 = gc_put64le(b, 448, 283132160, 672178241) in
  let _9 = gc_put64le(b, 456, 37093378, 283394304) in
  let _10 = gc_put64le(b, 464, 672179265, 37093378) in
  let _11 = gc_put64le(b, 472, 283656448, 672180289) in
  let _12 = gc_put64le(b, 480, 37093378, 283918592) in
  let _13 = gc_put64le(b, 488, 672181313, 37093378) in
  let _14 = gc_put64le(b, 496, 284180736, 672182337) in
  let _15 = gc_put64le(b, 504, 37093378, 284442880) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c4(b:int) -> int =
  let _0 = gc_put64le(b, 512, 672183361, 37093378) in
  let _1 = gc_put64le(b, 520, 284705024, 672184385) in
  let _2 = gc_put64le(b, 528, 37093378, 284967168) in
  let _3 = gc_put64le(b, 536, 672185409, 37093378) in
  let _4 = gc_put64le(b, 544, 553664768, 54526470) in
  let _5 = gc_put64le(b, 552, 281035072, 71368769) in
  let _6 = gc_put64le(b, 560, 205588545, 3225485584) in
  let _7 = gc_put64le(b, 568, 1090601232, 1091125509) in
  let _8 = gc_put64le(b, 576, 1090588685, 37818560) in
  let _9 = gc_put64le(b, 584, 172033601, 17829441) in
  let _10 = gc_put64le(b, 592, 1091616833, 1090994435) in
  let _11 = gc_put64le(b, 600, 269435147, 281035009) in
  let _12 = gc_put64le(b, 608, 88145985, 255920705) in
  let _13 = gc_put64le(b, 616, 3225485584, 1090601232) in
  let _14 = gc_put64le(b, 624, 1091256582, 1090588684) in
  let _15 = gc_put64le(b, 632, 37818560, 138479425) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c5(b:int) -> int =
  let _0 = gc_put64le(b, 640, 17829185, 1091616833) in
  let _1 = gc_put64le(b, 648, 1090797827, 269369609) in
  let _2 = gc_put64le(b, 656, 1090920449, 102918657) in
  let _3 = gc_put64le(b, 664, 222890561, 1091242752) in
  let _4 = gc_put64le(b, 672, 2151747968, 141328) in
  let _5 = gc_put64le(b, 680, 672186433, 912916482) in
  let _6 = gc_put64le(b, 688, 2218852354, 277102865) in
  let _7 = gc_put64le(b, 696, 1090519592, 36180164) in
  let _8 = gc_put64le(b, 704, 37120512, 294142208) in
  let _9 = gc_put64le(b, 712, 672172097, 3359703042) in
  let _10 = gc_put64le(b, 720, 141328, 145002) in
  let _11 = gc_put64le(b, 728, 1091669057, 36180108) in
  let _12 = gc_put64le(b, 736, 281821440, 1778385448) in
  let _13 = gc_put64le(b, 744, 1090519606, 2420183440) in
  let _14 = gc_put64le(b, 752, 141328, 672190529) in
  let _15 = gc_put64le(b, 760, 912916482, 2487287810) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c6(b:int) -> int =
  let _0 = gc_put64le(b, 768, 278151441, 1090519592) in
  let _1 = gc_put64le(b, 776, 36180180, 37120512) in
  let _2 = gc_put64le(b, 784, 295190784, 672176193) in
  let _3 = gc_put64le(b, 792, 3628138498, 141328) in
  let _4 = gc_put64le(b, 800, 145002, 1091673153) in
  let _5 = gc_put64le(b, 808, 36180124, 282870016) in
  let _6 = gc_put64le(b, 816, 1778385448, 1090519606) in
  let _7 = gc_put64le(b, 824, 4329888, 1090519863) in
  let _8 = gc_put64le(b, 832, 4329896, 1090519863) in
  let _9 = gc_put64le(b, 840, 4329904, 1090519863) in
  let _10 = gc_put64le(b, 848, 4329912, 1090519863) in
  let _11 = gc_put64le(b, 856, 4329920, 1090519863) in
  let _12 = gc_put64le(b, 864, 4329928, 1090519863) in
  let _13 = gc_put64le(b, 872, 4329936, 1090519863) in
  let _14 = gc_put64le(b, 880, 4329944, 1090519863) in
  let _15 = gc_put64le(b, 888, 4329952, 1090519863) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c7(b:int) -> int =
  let _0 = gc_put64le(b, 896, 4329960, 1090519863) in
  let _1 = gc_put64le(b, 904, 4329968, 1090519863) in
  let _2 = gc_put64le(b, 912, 4329976, 1090519863) in
  let _3 = gc_put64le(b, 920, 4330112, 1090519863) in
  let _4 = gc_put64le(b, 928, 4330120, 1090519863) in
  let _5 = gc_put64le(b, 936, 4330128, 1090519863) in
  let _6 = gc_put64le(b, 944, 4330136, 1090519863) in
  let _7 = gc_put64le(b, 952, 4330144, 1090519863) in
  let _8 = gc_put64le(b, 960, 4330152, 1090519863) in
  let _9 = gc_put64le(b, 968, 4330160, 1090519863) in
  let _10 = gc_put64le(b, 976, 4330168, 1090519863) in
  let _11 = gc_put64le(b, 984, 4330176, 1090519863) in
  let _12 = gc_put64le(b, 992, 4330184, 1090519863) in
  let _13 = gc_put64le(b, 1000, 4330192, 1090519863) in
  let _14 = gc_put64le(b, 1008, 4330200, 1090519863) in
  let _15 = gc_put64le(b, 1016, 4330208, 1090519863) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c8(b:int) -> int =
  let _0 = gc_put64le(b, 1024, 4330216, 1090519863) in
  let _1 = gc_put64le(b, 1032, 2101664, 974258221) in
  let _2 = gc_put64le(b, 1040, 2705391616, 754982929) in
  let _3 = gc_put64le(b, 1048, 3805952, 295846144) in
  let _4 = gc_put64le(b, 1056, 2949152, 14868) in
  let _5 = gc_put64le(b, 1064, 538026817, 352333056) in
  let _6 = gc_put64le(b, 1072, 1090519098, 2101668) in
  let _7 = gc_put64le(b, 1080, 974520365, 2772500480) in
  let _8 = gc_put64le(b, 1088, 754982929, 3806976) in
  let _9 = gc_put64le(b, 1096, 296108288, 2949152) in
  let _10 = gc_put64le(b, 1104, 14872, 538027841) in
  let _11 = gc_put64le(b, 1112, 419441920, 1090519098) in
  let _12 = gc_put64le(b, 1120, 2101672, 974782509) in
  let _13 = gc_put64le(b, 1128, 2839609344, 754982929) in
  let _14 = gc_put64le(b, 1136, 3808000, 296370432) in
  let _15 = gc_put64le(b, 1144, 2949152, 14876) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c9(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 538028865, 486550784) in
  let _1 = gc_put64le(b, 1160, 1090519098, 33956096) in
  let _2 = gc_put64le(b, 1168, 541066048, 1325735942) in
  let _3 = gc_put64le(b, 1176, 2957050125, 1778786321) in
  let _4 = gc_put64le(b, 1184, 507576352, 1778786410) in
  let _5 = gc_put64le(b, 1192, 973078573, 102760448) in
  let _6 = gc_put64le(b, 1200, 560595265, 184552454) in
  let _7 = gc_put64le(b, 1208, 1090854923, 1883335183) in
  let _8 = gc_put64le(b, 1216, 1779450225, 2688616737) in
  let _9 = gc_put64le(b, 1224, 1778982929, 53939266) in
  let _10 = gc_put64le(b, 1232, 296239360, 543820064) in
  let _11 = gc_put64le(b, 1240, 53980421, 1091117056) in
  let _12 = gc_put64le(b, 1248, 119630352, 1091666753) in
  let _13 = gc_put64le(b, 1256, 2953603, 1896825088) in
  let _14 = gc_put64le(b, 1264, 1090519098, 2269188487) in
  let _15 = gc_put64le(b, 1272, 11537, 980488001) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c10(b:int) -> int =
  let _0 = gc_put64le(b, 1280, 2336292864, 294338833) in
  let _1 = gc_put64le(b, 1288, 1090519085, 3830031) in
  let _2 = gc_put64le(b, 1296, 294600960, 756125505) in
  let _3 = gc_put64le(b, 1304, 255918080, 14961) in
  let _4 = gc_put64le(b, 1312, 1091667009, 2953604) in
  let _5 = gc_put64le(b, 1320, 33308928, 14961) in
  let _6 = gc_put64le(b, 1328, 1091668033, 2953608) in
  let _7 = gc_put64le(b, 1336, 33308928, 14961) in
  let _8 = gc_put64le(b, 1344, 1091669057, 2953612) in
  let _9 = gc_put64le(b, 1352, 33308928, 14961) in
  let _10 = gc_put64le(b, 1360, 672235585, 4282449922) in
  let _11 = gc_put64le(b, 1368, 1897922559, 1091183021) in
  let _12 = gc_put64le(b, 1376, 36180355, 1979859200) in
  let _13 = gc_put64le(b, 1384, 4294967105, 565014815) in
  let _14 = gc_put64le(b, 1392, 294011147, 1090519592) in
  let _15 = gc_put64le(b, 1400, 4282480132, 1897922559) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1408, 1091314093, 36180361) in
  let _1 = gc_put64le(b, 1416, 1980121344, 4294967105) in
  let _2 = gc_put64le(b, 1424, 565014815, 294404365) in
  let _3 = gc_put64le(b, 1432, 1090519592, 4282480136) in
  let _4 = gc_put64le(b, 1440, 1897922559, 537797037) in
  let _5 = gc_put64le(b, 1448, 2114273803, 203427617) in
  let _6 = gc_put64le(b, 1456, 561907010, 1108156432) in
  let _7 = gc_put64le(b, 1464, 287407621, 88215072) in
  let _8 = gc_put64le(b, 1472, 1108484478, 1108549888) in
  let _9 = gc_put64le(b, 1480, 1108615424, 1108680960) in
  let _10 = gc_put64le(b, 1488, 1108746496, 1092034816) in
  let _11 = gc_put64le(b, 1496, 33956096, 541066048) in
  let _12 = gc_put64le(b, 1504, 1325867014, 320864525) in
  let _13 = gc_put64le(b, 1512, 538026049, 36203014) in
  let _14 = gc_put64le(b, 1520, 4294918400, 2909872127) in
  let _15 = gc_put64le(b, 1528, 538124668, 295911700) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 678037024, 37814274) in
  let _1 = gc_put64le(b, 1544, 4294918518, 2909872127) in
  let _2 = gc_put64le(b, 1552, 538190204, 296108309) in
  let _3 = gc_put64le(b, 1560, 678037024, 71368706) in
  let _4 = gc_put64le(b, 1568, 4294918518, 2909872127) in
  let _5 = gc_put64le(b, 1576, 538255740, 296304918) in
  let _6 = gc_put64le(b, 1584, 678037024, 104923138) in
  let _7 = gc_put64le(b, 1592, 4294918518, 2909872127) in
  let _8 = gc_put64le(b, 1600, 538321276, 296501527) in
  let _9 = gc_put64le(b, 1608, 678037024, 138477570) in
  let _10 = gc_put64le(b, 1616, 2155889014, 2909931648) in
  let _11 = gc_put64le(b, 1624, 538386812, 2114592787) in
  let _12 = gc_put64le(b, 1632, 304092192, 354450558) in
  let _13 = gc_put64le(b, 1640, 2088636704, 270538272) in
  let _14 = gc_put64le(b, 1648, 388004990, 2088636192) in
  let _15 = gc_put64le(b, 1656, 320870433, 545131296) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1664, 2114592788, 538255484) in
  let _1 = gc_put64le(b, 1672, 545029650, 2115051542) in
  let _2 = gc_put64le(b, 1680, 538386556, 561806864) in
  let _3 = gc_put64le(b, 1688, 538124313, 337673740) in
  let _4 = gc_put64le(b, 1696, 2088635168, 169874720) in
  let _5 = gc_put64le(b, 1704, 371227774, 2088636960) in
  let _6 = gc_put64le(b, 1712, 287315744, 438402174) in
  let _7 = gc_put64le(b, 1720, 220205856, 538189950) in
  let _8 = gc_put64le(b, 1728, 545029644, 2114658325) in
  let _9 = gc_put64le(b, 1736, 538321020, 545029642) in
  let _10 = gc_put64le(b, 1744, 2115117079, 538648956) in
  let _11 = gc_put64le(b, 1752, 2114854931, 220206112) in
  let _12 = gc_put64le(b, 1760, 354450558, 2088635424) in
  let _13 = gc_put64le(b, 1768, 186652192, 388004990) in
  let _14 = gc_put64le(b, 1776, 2088634912, 404757537) in
  let _15 = gc_put64le(b, 1784, 4294967106, 320963359) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1792, 404756768, 2089294402) in
  let _1 = gc_put64le(b, 1800, 421533985, 4294967106) in
  let _2 = gc_put64le(b, 1808, 337740575, 421534240) in
  let _3 = gc_put64le(b, 1816, 2089294402, 438311457) in
  let _4 = gc_put64le(b, 1824, 4294967106, 354517791) in
  let _5 = gc_put64le(b, 1832, 438311712, 2089294402) in
  let _6 = gc_put64le(b, 1840, 455088929, 4294967106) in
  let _7 = gc_put64le(b, 1848, 371295007, 455089184) in
  let _8 = gc_put64le(b, 1856, 2089294402, 471866401) in
  let _9 = gc_put64le(b, 1864, 4294967106, 388072223) in
  let _10 = gc_put64le(b, 1872, 471864096, 1116215874) in
  let _11 = gc_put64le(b, 1880, 578584069, 2283422227) in
  let _12 = gc_put64le(b, 1888, 561779744, 1108549652) in
  let _13 = gc_put64le(b, 1896, 536870911, 538124675) in
  let _14 = gc_put64le(b, 1904, 1779450118, 788001) in
  let _15 = gc_put64le(b, 1912, 337644299, 545790530) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1920, 354515989, 4282520608) in
  let _1 = gc_put64le(b, 1928, 2199912447, 354423841) in
  let _2 = gc_put64le(b, 1936, 545790530, 371293206) in
  let _3 = gc_put64le(b, 1944, 4282520864, 2199912447) in
  let _4 = gc_put64le(b, 1952, 371201313, 545790530) in
  let _5 = gc_put64le(b, 1960, 388070423, 4282521120) in
  let _6 = gc_put64le(b, 1968, 2199912447, 320869921) in
  let _7 = gc_put64le(b, 1976, 440538912, 2114273928) in
  let _8 = gc_put64le(b, 1984, 538124668, 4294918679) in
  let _9 = gc_put64le(b, 1992, 562241535, 538189847) in
  let _10 = gc_put64le(b, 2000, 2283422227, 538190204) in
  let _11 = gc_put64le(b, 2008, 4294918675, 562241535) in
  let _12 = gc_put64le(b, 2016, 1108549651, 488733701) in
  let _13 = gc_put64le(b, 2024, 488641568, 2089294402) in
  let _14 = gc_put64le(b, 2032, 488644129, 4294967106) in
  let _15 = gc_put64le(b, 2040, 488735519, 505419040) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c16(b:int) -> int =
  let _0 = gc_put64le(b, 2048, 2089294402, 505421601) in
  let _1 = gc_put64le(b, 2056, 4294967106, 505512735) in
  let _2 = gc_put64le(b, 2064, 522196512, 2089294402) in
  let _3 = gc_put64le(b, 2072, 522199073, 4294967106) in
  let _4 = gc_put64le(b, 2080, 522289951, 538973984) in
  let _5 = gc_put64le(b, 2088, 2089294402, 538976545) in
  let _6 = gc_put64le(b, 2096, 4294967106, 539067167) in
  let _7 = gc_put64le(b, 2104, 2151817504, 2099282048) in
  let _8 = gc_put64le(b, 2112, 555753761, 1116225346) in
  let _9 = gc_put64le(b, 2120, 572620033, 320869152) in
  let _10 = gc_put64le(b, 2128, 545594656, 562397986) in
  let _11 = gc_put64le(b, 2136, 538189843, 2233344020) in
  let _12 = gc_put64le(b, 2144, 2239963680, 354423841) in
  let _13 = gc_put64le(b, 2152, 522196256, 2200051845) in
  let _14 = gc_put64le(b, 2160, 538255749, 538320918) in
  let _15 = gc_put64le(b, 2168, 572556576, 371295619) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c17(b:int) -> int =
  let _0 = gc_put64le(b, 2176, 387979040, 545595680) in
  let _1 = gc_put64le(b, 2184, 562397986, 538124311) in
  let _2 = gc_put64le(b, 2192, 2249867796, 4294918788) in
  let _3 = gc_put64le(b, 2200, 2198863871, 337650465) in
  let _4 = gc_put64le(b, 2208, 545785410, 2249474581) in
  let _5 = gc_put64le(b, 2216, 4294918788, 2198863871) in
  let _6 = gc_put64le(b, 2224, 354427937, 545786946) in
  let _7 = gc_put64le(b, 2232, 2249081366, 4294918788) in
  let _8 = gc_put64le(b, 2240, 2198863871, 371205409) in
  let _9 = gc_put64le(b, 2248, 545788482, 2248688151) in
  let _10 = gc_put64le(b, 2256, 4294918788, 2198863871) in
  let _11 = gc_put64le(b, 2264, 589309473, 672239681) in
  let _12 = gc_put64le(b, 2272, 2091712514, 69215009) in
  let _13 = gc_put64le(b, 2280, 543817793, 37136163) in
  let _14 = gc_put64le(b, 2288, 539238400, 2283815459) in
  let _15 = gc_put64le(b, 2296, 539238780, 294928676) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c18 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c18(b:int) -> int =
  let _0 = gc_put64le(b, 2304, 2902458920, 539238780) in
  let _1 = gc_put64le(b, 2312, 1778663684, 916923424) in
  let _2 = gc_put64le(b, 2320, 622854146, 541205536) in
  let _3 = gc_put64le(b, 2328, 622951560, 2554406176) in
  let _4 = gc_put64le(b, 2336, 141329, 622951597) in
  let _5 = gc_put64le(b, 2344, 138478624, 2804228202) in
  let _6 = gc_put64le(b, 2352, 536871478, 1109729318) in
  let _7 = gc_put64le(b, 2360, 561809440, 1093017638) in
  let _8 = gc_put64le(b, 2368, 36180380, 561818880) in
  let _9 = gc_put64le(b, 2376, 1090789414, 639658508) in
  let _10 = gc_put64le(b, 2384, 145063, 136380481) in
  let _11 = gc_put64le(b, 2392, 69208096, 536870957) in
  let _12 = gc_put64le(b, 2400, 1780367616, 761922848) in
  let _13 = gc_put64le(b, 2408, 1920139264, 136316961) in
  let _14 = gc_put64le(b, 2416, 2950176, 1090527233) in
  let _15 = gc_put64le(b, 2424, 86010399, 11626) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c19 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c19(b:int) -> int =
  let _0 = gc_put64le(b, 2432, 136409715, 69208096) in
  let _1 = gc_put64le(b, 2440, 537002029, 1780498688) in
  let _2 = gc_put64le(b, 2448, 761922848, 1920139264) in
  let _3 = gc_put64le(b, 2456, 136316961, 2950176) in
  let _4 = gc_put64le(b, 2464, 1090527235, 86010401) in
  let _5 = gc_put64le(b, 2472, 11626, 136409715) in
  let _6 = gc_put64le(b, 2480, 69208096, 537133101) in
  let _7 = gc_put64le(b, 2488, 1780629760, 761922848) in
  let _8 = gc_put64le(b, 2496, 1920139264, 136316961) in
  let _9 = gc_put64le(b, 2504, 2950176, 1090527237) in
  let _10 = gc_put64le(b, 2512, 86010403, 11626) in
  let _11 = gc_put64le(b, 2520, 136409715, 69208096) in
  let _12 = gc_put64le(b, 2528, 537264173, 1780760832) in
  let _13 = gc_put64le(b, 2536, 761922848, 1920139264) in
  let _14 = gc_put64le(b, 2544, 136316961, 2950176) in
  let _15 = gc_put64le(b, 2552, 1090527239, 86010405) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c20 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c20(b:int) -> int =
  let _0 = gc_put64le(b, 2560, 11626, 136409715) in
  let _1 = gc_put64le(b, 2568, 69208096, 537395245) in
  let _2 = gc_put64le(b, 2576, 1780891904, 761922848) in
  let _3 = gc_put64le(b, 2584, 1920139264, 136316961) in
  let _4 = gc_put64le(b, 2592, 2950176, 1090527241) in
  let _5 = gc_put64le(b, 2600, 86010407, 11626) in
  let _6 = gc_put64le(b, 2608, 136409715, 69208096) in
  let _7 = gc_put64le(b, 2616, 537526317, 1781022976) in
  let _8 = gc_put64le(b, 2624, 761922848, 1920139264) in
  let _9 = gc_put64le(b, 2632, 136316961, 2950176) in
  let _10 = gc_put64le(b, 2640, 1090527243, 86010409) in
  let _11 = gc_put64le(b, 2648, 11626, 136409715) in
  let _12 = gc_put64le(b, 2656, 69208096, 537657389) in
  let _13 = gc_put64le(b, 2664, 1781154048, 761922848) in
  let _14 = gc_put64le(b, 2672, 1920139264, 136316961) in
  let _15 = gc_put64le(b, 2680, 2950176, 1090527245) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c21 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c21(b:int) -> int =
  let _0 = gc_put64le(b, 2688, 86010411, 11626) in
  let _1 = gc_put64le(b, 2696, 136409715, 69208096) in
  let _2 = gc_put64le(b, 2704, 537788461, 1781285120) in
  let _3 = gc_put64le(b, 2712, 761922848, 1920139264) in
  let _4 = gc_put64le(b, 2720, 136316961, 2950176) in
  let _5 = gc_put64le(b, 2728, 1090527247, 86010413) in
  let _6 = gc_put64le(b, 2736, 11626, 136409715) in
  let _7 = gc_put64le(b, 2744, 1074006048, 185542977) in
  let _8 = gc_put64le(b, 2752, 3087728705, 2130968833) in
  let _9 = gc_put64le(b, 2760, 18874400, 1785987649) in
  let _10 = gc_put64le(b, 2768, 2098465, 37814816) in
  let _11 = gc_put64le(b, 2776, 102853236, 52428832) in
  let _12 = gc_put64le(b, 2784, 1785987649, 2098977) in
  let _13 = gc_put64le(b, 2792, 37815328, 136407668) in
  let _14 = gc_put64le(b, 2800, 85984544, 536871464) in
  let _15 = gc_put64le(b, 2808, 141318, 145002) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc w32 c22 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_w32_c22(b:int) -> int =
  let _0 = gc_put64le(b, 2816, 136316960, 536871464) in
  let _1 = gc_put64le(b, 2824, 141317, 1997554035) in
  let _2 = gc_put64le(b, 2832, 536871478, 671555591) in
  let _3 = gc_put64le(b, 2840, 136314882, 1778385448) in
  let _4 = gc_put64le(b, 2848, 536871478, 671490054) in
  let _5 = gc_put64le(b, 2856, 119537666, 1929380392) in
  let _6 = gc_put64le(b, 2864, 913771585, 85983234) in
  let _7 = gc_put64le(b, 2872, 36177184, 671490048) in
  let _8 = gc_put64le(b, 2880, 912916482, 136314882) in
  let _9 = gc_put64le(b, 2888, 36177952, 671424512) in
  let _10 = gc_put64le(b, 2896, 1098055682, 37123848) in
  let _11 = gc_put64le(b, 2904, 537337856, 141319) in
  let _12 = gc_put64le(b, 2912, 36177952, 37120512) in
  let _13 = gc_put64le(b, 2920, 537272320, 141318) in
  let _14 = gc_put64le(b, 2928, 36177696, 121729792) in
  let _15 = gc_put64le(b, 2936, 145015, 11) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0;

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc build w32 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20p_gc_build_w32(b:int) -> int =
  let _c0 = mc20p_gc_w32_c0(b) in
  let _c1 = mc20p_gc_w32_c1(b) in
  let _c2 = mc20p_gc_w32_c2(b) in
  let _c3 = mc20p_gc_w32_c3(b) in
  let _c4 = mc20p_gc_w32_c4(b) in
  let _c5 = mc20p_gc_w32_c5(b) in
  let _c6 = mc20p_gc_w32_c6(b) in
  let _c7 = mc20p_gc_w32_c7(b) in
  let _c8 = mc20p_gc_w32_c8(b) in
  let _c9 = mc20p_gc_w32_c9(b) in
  let _c10 = mc20p_gc_w32_c10(b) in
  let _c11 = mc20p_gc_w32_c11(b) in
  let _c12 = mc20p_gc_w32_c12(b) in
  let _c13 = mc20p_gc_w32_c13(b) in
  let _c14 = mc20p_gc_w32_c14(b) in
  let _c15 = mc20p_gc_w32_c15(b) in
  let _c16 = mc20p_gc_w32_c16(b) in
  let _c17 = mc20p_gc_w32_c17(b) in
  let _c18 = mc20p_gc_w32_c18(b) in
  let _c19 = mc20p_gc_w32_c19(b) in
  let _c20 = mc20p_gc_w32_c20(b) in
  let _c21 = mc20p_gc_w32_c21(b) in
  let _c22 = mc20p_gc_w32_c22(b) in
  2941 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _c18 + _c19 + _c20 + _c21 + _c22) & 0);

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc path [effect(mmap)] (p, arch, m) -> int =.
effect(mmap) fn mc20p_gc_path(p:int, arch:int, m:int) -> int =
  let _p12_u0 = gc_sb_pack8(p, 0, 6877954509372224559, 8) in
  let _p12 = gc_sb_pack8(p, 8, 409705997665, 5) in
  (arch == 2) ? (
    let _w8_u0 = gc_sb_pack8(p, 13, 7886754536959914871, 8) in
    let _w8 = gc_sb_pack8(p, 21, 0, 1) in
    p + ((_p12_u0 + _p12 + _w8_u0 + _w8) & 0)
  ) : (
    let _e0 = gc_sb(p, 13, (arch == 0) ? 120 : 97) in
    let _e1 = gc_sb(p, 14, (arch == 0) ? 54 : 54) in
    let _e4 = gc_sb_pack8(p, 15, 7167796, 3) in
    let _e5 = gc_sb(p, 18, 48 + m) in
    let _e10 = gc_sb_pack8(p, 19, 1718379822, 5) in
    p + ((_p12_u0 + _p12 + _e0 + _e1 + _e4 + _e5 + _e10) & 0)
  );

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc ok msg [effect(mmap)] (p) -> int =.
effect(mmap) fn mc20p_gc_ok_msg(p:int) -> int =
  let _b28_u0 = gc_sb_pack8(p, 0, 4704083886966395719, 8) in
  let _b28_u1 = gc_sb_pack8(p, 8, 5715172587739367491, 8) in
  let _b28_u2 = gc_sb_pack8(p, 16, 5781835977747159372, 8) in
  let _b28 = gc_sb_pack8(p, 24, 173232961, 5) in
  p + ((_b28_u0 + _b28_u1 + _b28_u2 + _b28) & 0);


/// gs_multiarch_chacha20_poly1305_emit: mc20p gc print ok [effect(mmap,write)] (p) -> int =.
effect(mmap,write) fn mc20p_gc_print_ok(p:int) -> int =
  let msg = mc20p_gc_ok_msg(p) in
  let nw = sys_write(1, msg, 28) in
  (nw == 28) ? 0 : (0 - 1);

/// gs_multiarch_chacha20_poly1305_emit: mc20p gc emit arch modes [effect(mmap,openat,write,fsync,close)] (buf, pbuf, arch, m) -> int =.
effect(mmap,openat,write,fsync,close) fn mc20p_gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? mc20p_gc_build_x64(buf, m) : mc20p_gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 2072 : 2832 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(mc20p_gc_path(pbuf, arch, m), buf, len);

/// gs_multiarch_chacha20_poly1305_emit: main [effect(mmap,openat,write,fsync,close)] (argc) -> int =.
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 0, 0) in
  let _x1 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 0, 1) in
  let _x2 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 0, 2) in
  let _x3 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 0, 3) in
  let _x4 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 0, 4) in
  let _x5 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 0, 5) in
  let _a0 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 1, 0) in
  let _a1 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 1, 1) in
  let _a2 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 1, 2) in
  let _a3 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 1, 3) in
  let _a4 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 1, 4) in
  let _a5 = mc20p_gc_emit_arch_modes(mem, mem + 16384, 1, 5) in
  let lw = mc20p_gc_build_w32(mem + 8192) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 2941 || gc_u8(mem + 8192, 0) != 0 || gc_u8(mem + 8192, 1) != 97 ||
   gc_u8(mem + 8192, 2) != 115 || gc_u8(mem + 8192, 3) != 109 || gc_get32le(mem + 8192, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(mc20p_gc_path(mem + 16384, 2, 0), mem + 8192, lw) in
  (_ww != 0) ? sys_exit(65) :
  (mc20p_gc_print_ok(mem + 24576) == 0) ? 0 : sys_exit(66);
