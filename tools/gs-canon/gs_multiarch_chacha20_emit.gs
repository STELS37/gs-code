import "gc_emit_common.gs"
// tools/gs-canon/gs_multiarch_chacha20_emit.gs — Pure-GS zero-libc 3-way ChaCha20 (RFC 8439 §2.3.2) emitter.
// Spec vector: key=00..1f, counter=1, nonce=000000090000004a00000000 -> 10f1e7e4d13b5915500fdd1fa32071c4...
// Verifies GSE4 framed packet (82 B: "GSE4" + seq + len=12 + nonce(12) + block(64)).
// Emits x86_64 ELF64 (1024 B, m=0..5), aarch64 ELF64 (1692 B, m=0..5), and wasm32-mvp (1430 B):
//   <tmp>/gs_chacha_x64_m{0..5}.elf, <tmp>/gs_chacha_a64_m{0..5}.elf, <tmp>/gs_chacha_w32.wasm
// Modes: 0=valid (rc=0, 64B keystream), 1=1-bit flip (rc=41), 2=truncated (rc=42),
//        3=len overflow (rc=43), 4=bad magic (rc=44), 5=bad seq/replay (rc=45).








/// gs_multiarch_chacha20_emit: mc20 gc patch mode [effect(mmap)] (b, foff, loff, m) -> int =.
effect(mmap) fn mc20_gc_patch_mode(b:int, foff:int, loff:int, m:int) -> int =
  (m == 1) ? gc_sb(b, foff + 10, gc_u8(b, foff + 10) ^ 1) :
  (m == 2) ? gc_put32le(b, loff, 70) :
  (m == 3) ? gc_sb(b, foff + 5, 250) :
  (m == 4) ? gc_sb(b, foff + 0, 88) :
  (m == 5) ? gc_sb(b, foff + 4, 1) : 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c0(b:int) -> int =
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
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 96, 1024, 0) in
  let _1 = gc_put64le(b, 104, 1024, 0) in
  let _2 = gc_put64le(b, 112, 4096, 0) in
  let _3 = gc_put64le(b, 120, 15499592, 1207959553) in
  let _4 = gc_put64le(b, 128, 52567437, 998309888) in
  let _5 = gc_put64le(b, 136, 876958535, 47416591) in
  let _6 = gc_put64le(b, 144, 2071986176, 2232352772) in
  let _7 = gc_put64le(b, 152, 720, 201685888) in
  let _8 = gc_put64le(b, 160, 45647119, 92995584) in
  let _9 = gc_put64le(b, 168, 848, 257095811) in
  let _10 = gc_put64le(b, 176, 172674, 898451456) in
  let _11 = gc_put64le(b, 184, 700, 3118958920) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 192, 4, 2370348531) in
  let _1 = gc_put64le(b, 200, 178997, 571648) in
  let _2 = gc_put64le(b, 208, 2784165888, 807683271) in
  let _3 = gc_put64le(b, 216, 1, 108236104) in
  let _4 = gc_put64le(b, 224, 612142408, 244020) in
  let _5 = gc_put64le(b, 232, 2784165888, 1223067976) in
  let _6 = gc_put64le(b, 240, 1076133005, 4281) in
  let _7 = gc_put64le(b, 248, 1285944064, 1076128909) in
  let _8 = gc_put64le(b, 256, 703553, 2336292864) in
  let _9 = gc_put64le(b, 264, 2336292933, 2336297037) in
  let _10 = gc_put64le(b, 272, 2336301141, 3355521141) in
  let _11 = gc_put64le(b, 280, 3334587953, 837943568) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 288, 214024657, 3325151233) in
  let _1 = gc_put64le(b, 296, 17352385, 3251712498) in
  let _2 = gc_put64le(b, 304, 2302740417, 2302738501) in
  let _3 = gc_put64le(b, 312, 2302742605, 2302746709) in
  let _4 = gc_put64le(b, 320, 2336305269, 2336293957) in
  let _5 = gc_put64le(b, 328, 2336298061, 2336302165) in
  let _6 = gc_put64le(b, 336, 3355522165, 3334587953) in
  let _7 = gc_put64le(b, 344, 837943568, 214024657) in
  let _8 = gc_put64le(b, 352, 3325151233, 17352385) in
  let _9 = gc_put64le(b, 360, 3251712498, 2302740417) in
  let _10 = gc_put64le(b, 368, 2302739525, 2302743629) in
  let _11 = gc_put64le(b, 376, 2302747733, 2336306293) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 384, 2336294981, 2336299085) in
  let _1 = gc_put64le(b, 392, 2336303189, 3355523189) in
  let _2 = gc_put64le(b, 400, 3334587953, 837943568) in
  let _3 = gc_put64le(b, 408, 214024657, 3325151233) in
  let _4 = gc_put64le(b, 416, 17352385, 3251712498) in
  let _5 = gc_put64le(b, 424, 2302740417, 2302740549) in
  let _6 = gc_put64le(b, 432, 2302744653, 2302748757) in
  let _7 = gc_put64le(b, 440, 2336307317, 2336296005) in
  let _8 = gc_put64le(b, 448, 2336300109, 2336304213) in
  let _9 = gc_put64le(b, 456, 3355524213, 3334587953) in
  let _10 = gc_put64le(b, 464, 837943568, 214024657) in
  let _11 = gc_put64le(b, 472, 3325151233, 17352385) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 480, 3251712498, 2302740417) in
  let _1 = gc_put64le(b, 488, 2302741573, 2302745677) in
  let _2 = gc_put64le(b, 496, 2302749781, 2336308341) in
  let _3 = gc_put64le(b, 504, 2336292933, 2336298061) in
  let _4 = gc_put64le(b, 512, 2336303189, 3355524213) in
  let _5 = gc_put64le(b, 520, 3334587953, 837943568) in
  let _6 = gc_put64le(b, 528, 214024657, 3325151233) in
  let _7 = gc_put64le(b, 536, 17352385, 3251712498) in
  let _8 = gc_put64le(b, 544, 2302740417, 2302738501) in
  let _9 = gc_put64le(b, 552, 2302743629, 2302748757) in
  let _10 = gc_put64le(b, 560, 2336308341, 2336293957) in
  let _11 = gc_put64le(b, 568, 2336299085, 2336304213) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 576, 3355521141, 3334587953) in
  let _1 = gc_put64le(b, 584, 837943568, 214024657) in
  let _2 = gc_put64le(b, 592, 3325151233, 17352385) in
  let _3 = gc_put64le(b, 600, 3251712498, 2302740417) in
  let _4 = gc_put64le(b, 608, 2302739525, 2302744653) in
  let _5 = gc_put64le(b, 616, 2302749781, 2336305269) in
  let _6 = gc_put64le(b, 624, 2336294981, 2336300109) in
  let _7 = gc_put64le(b, 632, 2336301141, 3355522165) in
  let _8 = gc_put64le(b, 640, 3334587953, 837943568) in
  let _9 = gc_put64le(b, 648, 214024657, 3325151233) in
  let _10 = gc_put64le(b, 656, 17352385, 3251712498) in
  let _11 = gc_put64le(b, 664, 2302740417, 2302740549) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 672, 2302745677, 2302746709) in
  let _1 = gc_put64le(b, 680, 2336306293, 2336296005) in
  let _2 = gc_put64le(b, 688, 2336297037, 2336302165) in
  let _3 = gc_put64le(b, 696, 3355523189, 3334587953) in
  let _4 = gc_put64le(b, 704, 837943568, 214024657) in
  let _5 = gc_put64le(b, 712, 3325151233, 17352385) in
  let _6 = gc_put64le(b, 720, 3251712498, 2302740417) in
  let _7 = gc_put64le(b, 728, 2302741573, 2302742605) in
  let _8 = gc_put64le(b, 736, 2302747733, 4282464373) in
  let _9 = gc_put64le(b, 744, 394596300, 3120562174) in
  let _10 = gc_put64le(b, 752, 16, 1119891781) in
  let _11 = gc_put64le(b, 760, 1132725387, 8733699) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 768, 2223278402, 128) in
  let _1 = gc_put64le(b, 776, 4290838337, 1172862409) in
  let _2 = gc_put64le(b, 784, 826657073, 2223719104) in
  let _3 = gc_put64le(b, 792, 32900, 1144209920) in
  let _4 = gc_put64le(b, 800, 155259523, 3237953985) in
  let _5 = gc_put64le(b, 808, 284721985, 2235950965) in
  let _6 = gc_put64le(b, 816, 3088938441, 1) in
  let _7 = gc_put64le(b, 824, 447, 3029157888) in
  let _8 = gc_put64le(b, 832, 32804, 4241920) in
  let _9 = gc_put64le(b, 840, 84869120, 569114417) in
  let _10 = gc_put64le(b, 848, 10687, 3206212352) in
  let _11 = gc_put64le(b, 856, 42, 733942763) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 864, 3942645760, 2932492) in
  let _1 = gc_put64le(b, 872, 99287040, 11711) in
  let _2 = gc_put64le(b, 880, 15185920, 84869120) in
  let _3 = gc_put64le(b, 888, 1634760805, 857760878) in
  let _4 = gc_put64le(b, 896, 2036477234, 1797285236) in
  let _5 = gc_put64le(b, 904, 50462976, 117835012) in
  let _6 = gc_put64le(b, 912, 185207048, 252579084) in
  let _7 = gc_put64le(b, 920, 319951120, 387323156) in
  let _8 = gc_put64le(b, 928, 454695192, 522067228) in
  let _9 = gc_put64le(b, 936, 876958535, 3072) in
  let _10 = gc_put64le(b, 944, 2304, 18944) in
  let _11 = gc_put64le(b, 952, 4044357632, 1003611367) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc x64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_x64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 960, 256906585, 547561437) in
  let _1 = gc_put64le(b, 968, 3519530097, 3224618996) in
  let _2 = gc_put64le(b, 976, 570688360, 3569588906) in
  let _3 = gc_put64le(b, 984, 2194820716, 2668054116) in
  let _4 = gc_put64le(b, 992, 3256093098, 2346255831) in
  let _5 = gc_put64le(b, 1000, 313893378, 383701404) in
  let _6 = gc_put64le(b, 1008, 3503012174, 1352853635) in
  let _7 = gc_put64le(b, 1016, 2425376316, 82) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc build x64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mc20_gc_build_x64(b:int, m:int) -> int =
  let _c0 = mc20_gc_x64_c0(b) in
  let _c1 = mc20_gc_x64_c1(b) in
  let _c2 = mc20_gc_x64_c2(b) in
  let _c3 = mc20_gc_x64_c3(b) in
  let _c4 = mc20_gc_x64_c4(b) in
  let _c5 = mc20_gc_x64_c5(b) in
  let _c6 = mc20_gc_x64_c6(b) in
  let _c7 = mc20_gc_x64_c7(b) in
  let _c8 = mc20_gc_x64_c8(b) in
  let _c9 = mc20_gc_x64_c9(b) in
  let _c10 = mc20_gc_x64_c10(b) in
  let _pm = mc20_gc_patch_mode(b, 936, 1020, m) in
  1024 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _pm) & 0);

/// gs_multiarch_chacha20_emit: mc20 gc a64 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c0(b:int) -> int =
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
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c1(b:int) -> int =
  let _0 = gc_put64le(b, 96, 1692, 0) in
  let _1 = gc_put64le(b, 104, 1692, 0) in
  let _2 = gc_put64le(b, 112, 4096, 0) in
  let _3 = gc_put64le(b, 120, 3506701311, 268447315) in
  let _4 = gc_put64le(b, 128, 3107979872, 1384802529) in
  let _5 = gc_put64le(b, 136, 1923516577, 1795227679) in
  let _6 = gc_put64le(b, 144, 1409297281, 960500320) in
  let _7 = gc_put64le(b, 152, 889203584, 960501344) in
  let _8 = gc_put64le(b, 160, 1895837727, 1409297057) in
  let _9 = gc_put64le(b, 168, 268447618, 3107979328) in
  let _10 = gc_put64le(b, 176, 1895909407, 1409296867) in
  let _11 = gc_put64le(b, 184, 2432697332, 2432762869) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c2(b:int) -> int =
  let _0 = gc_put64le(b, 192, 2432828406, 268446338) in
  let _1 = gc_put64le(b, 200, 3107979328, 3103785600) in
  let _2 = gc_put64le(b, 208, 3107980352, 3103786624) in
  let _3 = gc_put64le(b, 216, 3107981376, 3103787648) in
  let _4 = gc_put64le(b, 224, 3107982400, 3103788672) in
  let _5 = gc_put64le(b, 232, 268446178, 3107979328) in
  let _6 = gc_put64le(b, 240, 3103789696, 3107980352) in
  let _7 = gc_put64le(b, 248, 3103790720, 3107981376) in
  let _8 = gc_put64le(b, 256, 3103791744, 3107982400) in
  let _9 = gc_put64le(b, 264, 3103792768, 3107983424) in
  let _10 = gc_put64le(b, 272, 3103793792, 3107984448) in
  let _11 = gc_put64le(b, 280, 3103794816, 3107985472) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c3(b:int) -> int =
  let _0 = gc_put64le(b, 288, 3103795840, 3107986496) in
  let _1 = gc_put64le(b, 296, 3103796864, 1384120352) in
  let _2 = gc_put64le(b, 304, 3103797888, 960502368) in
  let _3 = gc_put64le(b, 312, 960503393, 704716800) in
  let _4 = gc_put64le(b, 320, 960504417, 704724992) in
  let _5 = gc_put64le(b, 328, 960505441, 704733184) in
  let _6 = gc_put64le(b, 336, 3103798912, 960506464) in
  let _7 = gc_put64le(b, 344, 960507489, 704716800) in
  let _8 = gc_put64le(b, 352, 960508513, 704724992) in
  let _9 = gc_put64le(b, 360, 960509537, 704733184) in
  let _10 = gc_put64le(b, 368, 3103799936, 960510560) in
  let _11 = gc_put64le(b, 376, 960511585, 704716800) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c4(b:int) -> int =
  let _0 = gc_put64le(b, 384, 960512609, 704724992) in
  let _1 = gc_put64le(b, 392, 960513633, 704733184) in
  let _2 = gc_put64le(b, 400, 3103800960, 3107979904) in
  let _3 = gc_put64le(b, 408, 3103785632, 3107980928) in
  let _4 = gc_put64le(b, 416, 3103786656, 3107981952) in
  let _5 = gc_put64le(b, 424, 3103787680, 3107982976) in
  let _6 = gc_put64le(b, 432, 3103788704, 3107984000) in
  let _7 = gc_put64le(b, 440, 3103789728, 3107985024) in
  let _8 = gc_put64le(b, 448, 3103790752, 3107986048) in
  let _9 = gc_put64le(b, 456, 3103791776, 3107987072) in
  let _10 = gc_put64le(b, 464, 3103792800, 3107988096) in
  let _11 = gc_put64le(b, 472, 3103793824, 3107989120) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c5(b:int) -> int =
  let _0 = gc_put64le(b, 480, 3103794848, 3107990144) in
  let _1 = gc_put64le(b, 488, 3103795872, 3107991168) in
  let _2 = gc_put64le(b, 496, 3103796896, 3107992192) in
  let _3 = gc_put64le(b, 504, 3103797920, 3107993216) in
  let _4 = gc_put64le(b, 512, 3103798944, 3107994240) in
  let _5 = gc_put64le(b, 520, 3103799968, 3107995264) in
  let _6 = gc_put64le(b, 528, 3103800992, 1384120663) in
  let _7 = gc_put64le(b, 536, 3107979936, 3107984033) in
  let _8 = gc_put64le(b, 544, 3107988130, 3107992227) in
  let _9 = gc_put64le(b, 552, 184614912, 1241514083) in
  let _10 = gc_put64le(b, 560, 327368803, 184746050) in
  let _11 = gc_put64le(b, 568, 1241645089, 327241761) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c6(b:int) -> int =
  let _0 = gc_put64le(b, 576, 184614912, 1241514083) in
  let _1 = gc_put64le(b, 584, 327376995, 184746050) in
  let _2 = gc_put64le(b, 592, 1241645089, 327246881) in
  let _3 = gc_put64le(b, 600, 3103785632, 3103789729) in
  let _4 = gc_put64le(b, 608, 3103793826, 3103797923) in
  let _5 = gc_put64le(b, 616, 3107980960, 3107985057) in
  let _6 = gc_put64le(b, 624, 3107989154, 3107993251) in
  let _7 = gc_put64le(b, 632, 184614912, 1241514083) in
  let _8 = gc_put64le(b, 640, 327368803, 184746050) in
  let _9 = gc_put64le(b, 648, 1241645089, 327241761) in
  let _10 = gc_put64le(b, 656, 184614912, 1241514083) in
  let _11 = gc_put64le(b, 664, 327376995, 184746050) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c7(b:int) -> int =
  let _0 = gc_put64le(b, 672, 1241645089, 327246881) in
  let _1 = gc_put64le(b, 680, 3103786656, 3103790753) in
  let _2 = gc_put64le(b, 688, 3103794850, 3103798947) in
  let _3 = gc_put64le(b, 696, 3107981984, 3107986081) in
  let _4 = gc_put64le(b, 704, 3107990178, 3107994275) in
  let _5 = gc_put64le(b, 712, 184614912, 1241514083) in
  let _6 = gc_put64le(b, 720, 327368803, 184746050) in
  let _7 = gc_put64le(b, 728, 1241645089, 327241761) in
  let _8 = gc_put64le(b, 736, 184614912, 1241514083) in
  let _9 = gc_put64le(b, 744, 327376995, 184746050) in
  let _10 = gc_put64le(b, 752, 1241645089, 327246881) in
  let _11 = gc_put64le(b, 760, 3103787680, 3103791777) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c8(b:int) -> int =
  let _0 = gc_put64le(b, 768, 3103795874, 3103799971) in
  let _1 = gc_put64le(b, 776, 3107983008, 3107987105) in
  let _2 = gc_put64le(b, 784, 3107991202, 3107995299) in
  let _3 = gc_put64le(b, 792, 184614912, 1241514083) in
  let _4 = gc_put64le(b, 800, 327368803, 184746050) in
  let _5 = gc_put64le(b, 808, 1241645089, 327241761) in
  let _6 = gc_put64le(b, 816, 184614912, 1241514083) in
  let _7 = gc_put64le(b, 824, 327376995, 184746050) in
  let _8 = gc_put64le(b, 832, 1241645089, 327246881) in
  let _9 = gc_put64le(b, 840, 3103788704, 3103792801) in
  let _10 = gc_put64le(b, 848, 3103796898, 3103800995) in
  let _11 = gc_put64le(b, 856, 3107979936, 3107985057) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c9(b:int) -> int =
  let _0 = gc_put64le(b, 864, 3107990178, 3107995299) in
  let _1 = gc_put64le(b, 872, 184614912, 1241514083) in
  let _2 = gc_put64le(b, 880, 327368803, 184746050) in
  let _3 = gc_put64le(b, 888, 1241645089, 327241761) in
  let _4 = gc_put64le(b, 896, 184614912, 1241514083) in
  let _5 = gc_put64le(b, 904, 327376995, 184746050) in
  let _6 = gc_put64le(b, 912, 1241645089, 327246881) in
  let _7 = gc_put64le(b, 920, 3103785632, 3103790753) in
  let _8 = gc_put64le(b, 928, 3103795874, 3103800995) in
  let _9 = gc_put64le(b, 936, 3107980960, 3107986081) in
  let _10 = gc_put64le(b, 944, 3107991202, 3107992227) in
  let _11 = gc_put64le(b, 952, 184614912, 1241514083) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c10(b:int) -> int =
  let _0 = gc_put64le(b, 960, 327368803, 184746050) in
  let _1 = gc_put64le(b, 968, 1241645089, 327241761) in
  let _2 = gc_put64le(b, 976, 184614912, 1241514083) in
  let _3 = gc_put64le(b, 984, 327376995, 184746050) in
  let _4 = gc_put64le(b, 992, 1241645089, 327246881) in
  let _5 = gc_put64le(b, 1000, 3103786656, 3103791777) in
  let _6 = gc_put64le(b, 1008, 3103796898, 3103797923) in
  let _7 = gc_put64le(b, 1016, 3107981984, 3107987105) in
  let _8 = gc_put64le(b, 1024, 3107988130, 3107993251) in
  let _9 = gc_put64le(b, 1032, 184614912, 1241514083) in
  let _10 = gc_put64le(b, 1040, 327368803, 184746050) in
  let _11 = gc_put64le(b, 1048, 1241645089, 327241761) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1056, 184614912, 1241514083) in
  let _1 = gc_put64le(b, 1064, 327376995, 184746050) in
  let _2 = gc_put64le(b, 1072, 1241645089, 327246881) in
  let _3 = gc_put64le(b, 1080, 3103787680, 3103792801) in
  let _4 = gc_put64le(b, 1088, 3103793826, 3103798947) in
  let _5 = gc_put64le(b, 1096, 3107983008, 3107984033) in
  let _6 = gc_put64le(b, 1104, 3107989154, 3107994275) in
  let _7 = gc_put64le(b, 1112, 184614912, 1241514083) in
  let _8 = gc_put64le(b, 1120, 327368803, 184746050) in
  let _9 = gc_put64le(b, 1128, 1241645089, 327241761) in
  let _10 = gc_put64le(b, 1136, 184614912, 1241514083) in
  let _11 = gc_put64le(b, 1144, 327376995, 184746050) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 1241645089, 327246881) in
  let _1 = gc_put64le(b, 1160, 3103788704, 3103789729) in
  let _2 = gc_put64le(b, 1168, 3103794850, 3103799971) in
  let _3 = gc_put64le(b, 1176, 1358956279, 905964535) in
  let _4 = gc_put64le(b, 1184, 3107979904, 3107979937) in
  let _5 = gc_put64le(b, 1192, 184614912, 3103785664) in
  let _6 = gc_put64le(b, 1200, 3107980928, 3107980961) in
  let _7 = gc_put64le(b, 1208, 184614912, 3103786688) in
  let _8 = gc_put64le(b, 1216, 3107981952, 3107981985) in
  let _9 = gc_put64le(b, 1224, 184614912, 3103787712) in
  let _10 = gc_put64le(b, 1232, 3107982976, 3107983009) in
  let _11 = gc_put64le(b, 1240, 184614912, 3103788736) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1248, 3107984000, 3107984033) in
  let _1 = gc_put64le(b, 1256, 184614912, 3103789760) in
  let _2 = gc_put64le(b, 1264, 3107985024, 3107985057) in
  let _3 = gc_put64le(b, 1272, 184614912, 3103790784) in
  let _4 = gc_put64le(b, 1280, 3107986048, 3107986081) in
  let _5 = gc_put64le(b, 1288, 184614912, 3103791808) in
  let _6 = gc_put64le(b, 1296, 3107987072, 3107987105) in
  let _7 = gc_put64le(b, 1304, 184614912, 3103792832) in
  let _8 = gc_put64le(b, 1312, 3107988096, 3107988129) in
  let _9 = gc_put64le(b, 1320, 184614912, 3103793856) in
  let _10 = gc_put64le(b, 1328, 3107989120, 3107989153) in
  let _11 = gc_put64le(b, 1336, 184614912, 3103794880) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1344, 3107990144, 3107990177) in
  let _1 = gc_put64le(b, 1352, 184614912, 3103795904) in
  let _2 = gc_put64le(b, 1360, 3107991168, 3107991201) in
  let _3 = gc_put64le(b, 1368, 184614912, 3103796928) in
  let _4 = gc_put64le(b, 1376, 3107992192, 3107992225) in
  let _5 = gc_put64le(b, 1384, 184614912, 3103797952) in
  let _6 = gc_put64le(b, 1392, 3107993216, 3107993249) in
  let _7 = gc_put64le(b, 1400, 184614912, 3103798976) in
  let _8 = gc_put64le(b, 1408, 3107994240, 3107994273) in
  let _9 = gc_put64le(b, 1416, 184614912, 3103800000) in
  let _10 = gc_put64le(b, 1424, 3107995264, 3107995297) in
  let _11 = gc_put64le(b, 1432, 184614912, 3103801024) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c15 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c15(b:int) -> int =
  let _0 = gc_put64le(b, 1440, 1384120324, 3531603973) in
  let _1 = gc_put64le(b, 1448, 2432715366, 946170560) in
  let _2 = gc_put64le(b, 1456, 946170049, 1241579520) in
  let _3 = gc_put64le(b, 1464, 704643204, 2432697509) in
  let _4 = gc_put64le(b, 1472, 4043374783, 1426063169) in
  let _5 = gc_put64le(b, 1480, 889192708, 1384122376) in
  let _6 = gc_put64le(b, 1488, 1384120352, 2432697025) in
  let _7 = gc_put64le(b, 1496, 1384122370, 3556769793) in
  let _8 = gc_put64le(b, 1504, 1384120320, 335544330) in
  let _9 = gc_put64le(b, 1512, 1384121632, 335544328) in
  let _10 = gc_put64le(b, 1520, 1384121664, 335544326) in
  let _11 = gc_put64le(b, 1528, 1384121696, 335544324) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c16 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c16(b:int) -> int =
  let _0 = gc_put64le(b, 1536, 1384121728, 335544322) in
  let _1 = gc_put64le(b, 1544, 1384121760, 1384123336) in
  let _2 = gc_put64le(b, 1552, 3556769793, 1634760805) in
  let _3 = gc_put64le(b, 1560, 857760878, 2036477234) in
  let _4 = gc_put64le(b, 1568, 1797285236, 50462976) in
  let _5 = gc_put64le(b, 1576, 117835012, 185207048) in
  let _6 = gc_put64le(b, 1584, 252579084, 319951120) in
  let _7 = gc_put64le(b, 1592, 387323156, 454695192) in
  let _8 = gc_put64le(b, 1600, 522067228, 876958535) in
  let _9 = gc_put64le(b, 1608, 3072, 2304) in
  let _10 = gc_put64le(b, 1616, 18944, 4044357632) in
  let _11 = gc_put64le(b, 1624, 1003611367, 256906585) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc a64 c17 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_a64_c17(b:int) -> int =
  let _0 = gc_put64le(b, 1632, 547561437, 3519530097) in
  let _1 = gc_put64le(b, 1640, 3224618996, 570688360) in
  let _2 = gc_put64le(b, 1648, 3569588906, 2194820716) in
  let _3 = gc_put64le(b, 1656, 2668054116, 3256093098) in
  let _4 = gc_put64le(b, 1664, 2346255831, 313893378) in
  let _5 = gc_put64le(b, 1672, 383701404, 3503012174) in
  let _6 = gc_put64le(b, 1680, 1352853635, 20028) in
  let _7 = gc_put32le(b, 1688, 82) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc build a64 [effect(mmap)] (b, m) -> int =.
effect(mmap) fn mc20_gc_build_a64(b:int, m:int) -> int =
  let _c0 = mc20_gc_a64_c0(b) in
  let _c1 = mc20_gc_a64_c1(b) in
  let _c2 = mc20_gc_a64_c2(b) in
  let _c3 = mc20_gc_a64_c3(b) in
  let _c4 = mc20_gc_a64_c4(b) in
  let _c5 = mc20_gc_a64_c5(b) in
  let _c6 = mc20_gc_a64_c6(b) in
  let _c7 = mc20_gc_a64_c7(b) in
  let _c8 = mc20_gc_a64_c8(b) in
  let _c9 = mc20_gc_a64_c9(b) in
  let _c10 = mc20_gc_a64_c10(b) in
  let _c11 = mc20_gc_a64_c11(b) in
  let _c12 = mc20_gc_a64_c12(b) in
  let _c13 = mc20_gc_a64_c13(b) in
  let _c14 = mc20_gc_a64_c14(b) in
  let _c15 = mc20_gc_a64_c15(b) in
  let _c16 = mc20_gc_a64_c16(b) in
  let _c17 = mc20_gc_a64_c17(b) in
  let _pm = mc20_gc_patch_mode(b, 1604, 1688, m) in
  1692 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _pm) & 0);

/// gs_multiarch_chacha20_emit: mc20 gc w32 c0 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c0(b:int) -> int =
  let _0 = gc_put64le(b, 0, 1836278016, 1) in
  let _1 = gc_put64le(b, 8, 1610748417, 2139062020) in
  let _2 = gc_put64le(b, 16, 106954879, 2139062143) in
  let _3 = gc_put64le(b, 24, 2130804607, 131843) in
  let _4 = gc_put64le(b, 32, 16975105, 856097024) in
  let _5 = gc_put64le(b, 40, 1701643779, 2037542765) in
  let _6 = gc_put64le(b, 48, 1661861890, 1751343464) in
  let _7 = gc_put64le(b, 56, 1596994145, 1668246626) in
  let _8 = gc_put64le(b, 64, 352321643, 1667328099) in
  let _9 = gc_put64le(b, 72, 808608104, 1634887263) in
  let _10 = gc_put64le(b, 80, 1985963373, 1718186597) in
  let _11 = gc_put64le(b, 88, 167837817, 2382498488) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c1 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c1(b:int) -> int =
  let _0 = gc_put64le(b, 96, 2132869385, 3253790017) in
  let _1 = gc_put64le(b, 104, 69338763, 3997242401) in
  let _2 = gc_put64le(b, 112, 60391880, 354485538) in
  let _3 = gc_put64le(b, 120, 2296033857, 102893515) in
  let _4 = gc_put64le(b, 128, 4097906209, 114917834) in
  let _5 = gc_put64le(b, 136, 388040482, 2949152) in
  let _6 = gc_put64le(b, 144, 754982912, 138477824) in
  let _7 = gc_put64le(b, 152, 2126452, 1090650157) in
  let _8 = gc_put64le(b, 160, 544371728, 50343168) in
  let _9 = gc_put64le(b, 168, 1920211009, 404817954) in
  let _10 = gc_put64le(b, 176, 2949152, 754982916) in
  let _11 = gc_put64le(b, 184, 138478848, 2126452) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c2 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c2(b:int) -> int =
  let _0 = gc_put64le(b, 192, 1090912301, 544371728) in
  let _1 = gc_put64le(b, 200, 117452032, 1920211009) in
  let _2 = gc_put64le(b, 208, 421595426, 2949152) in
  let _3 = gc_put64le(b, 216, 754982920, 138479872) in
  let _4 = gc_put64le(b, 224, 2126452, 1091174445) in
  let _5 = gc_put64le(b, 232, 544371728, 184560896) in
  let _6 = gc_put64le(b, 240, 1920211009, 438372898) in
  let _7 = gc_put64le(b, 248, 2949152, 754982924) in
  let _8 = gc_put64le(b, 256, 138480896, 2126452) in
  let _9 = gc_put64le(b, 264, 1091436589, 544371728) in
  let _10 = gc_put64le(b, 272, 251669760, 1920211009) in
  let _11 = gc_put64le(b, 280, 455150370, 2949152) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c3 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c3(b:int) -> int =
  let _0 = gc_put64le(b, 288, 754982928, 138481920) in
  let _1 = gc_put64le(b, 296, 2126452, 1091698733) in
  let _2 = gc_put64le(b, 304, 544371728, 318778624) in
  let _3 = gc_put64le(b, 312, 1920211009, 471927842) in
  let _4 = gc_put64le(b, 320, 2949152, 754982932) in
  let _5 = gc_put64le(b, 328, 138482944, 2126452) in
  let _6 = gc_put64le(b, 336, 1091960877, 544371728) in
  let _7 = gc_put64le(b, 344, 385887488, 1920211009) in
  let _8 = gc_put64le(b, 352, 488705314, 2949152) in
  let _9 = gc_put64le(b, 360, 754982936, 138483968) in
  let _10 = gc_put64le(b, 368, 2126452, 1092223021) in
  let _11 = gc_put64le(b, 376, 544371728, 452996352) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c4 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c4(b:int) -> int =
  let _0 = gc_put64le(b, 384, 1920211009, 505482786) in
  let _1 = gc_put64le(b, 392, 2949152, 754982940) in
  let _2 = gc_put64le(b, 400, 138484992, 2126452) in
  let _3 = gc_put64le(b, 408, 1092485165, 544371728) in
  let _4 = gc_put64le(b, 416, 520105216, 1920211009) in
  let _5 = gc_put64le(b, 424, 522260258, 270663968) in
  let _6 = gc_put64le(b, 432, 35659809, 536870957) in
  let _7 = gc_put64le(b, 440, 16788738, 1920206913) in
  let _8 = gc_put64le(b, 448, 2949664, 1947222274) in
  let _9 = gc_put64le(b, 456, 755114098, 406913792) in
  let _10 = gc_put64le(b, 464, 287470196, 35660065) in
  let _11 = gc_put64le(b, 472, 537133101, 83897602) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c5 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c5(b:int) -> int =
  let _0 = gc_put64le(b, 480, 1920206913, 2949664) in
  let _1 = gc_put64le(b, 488, 1947222278, 755114098) in
  let _2 = gc_put64le(b, 496, 406914816, 304247412) in
  let _3 = gc_put64le(b, 504, 35660321, 537395245) in
  let _4 = gc_put64le(b, 512, 151006466, 1920206913) in
  let _5 = gc_put64le(b, 520, 2949664, 1947222282) in
  let _6 = gc_put64le(b, 528, 755114098, 406915840) in
  let _7 = gc_put64le(b, 536, 321024628, 172040993) in
  let _8 = gc_put64le(b, 544, 1073947681, 404755488) in
  let _9 = gc_put64le(b, 552, 538190186, 1930698784) in
  let _10 = gc_put64le(b, 560, 561451073, 538714144) in
  let _11 = gc_put64le(b, 568, 471951904, 471865376) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c6 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c6(b:int) -> int =
  let _0 = gc_put64le(b, 576, 1997291891, 337647649) in
  let _1 = gc_put64le(b, 584, 560601120, 538976276) in
  let _2 = gc_put64le(b, 592, 138507028, 538976631) in
  let _3 = gc_put64le(b, 600, 1780490268, 404757537) in
  let _4 = gc_put64le(b, 608, 1098062880, 404846343) in
  let _5 = gc_put64le(b, 616, 421532960, 538255722) in
  let _6 = gc_put64le(b, 624, 1930764321, 561451073) in
  let _7 = gc_put64le(b, 632, 538779681, 488729121) in
  let _8 = gc_put64le(b, 640, 488642848, 1997291891) in
  let _9 = gc_put64le(b, 648, 354425121, 560601376) in
  let _10 = gc_put64le(b, 656, 539041813, 138507029) in
  let _11 = gc_put64le(b, 664, 539042167, 1780555805) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c7 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c7(b:int) -> int =
  let _0 = gc_put64le(b, 672, 421535009, 1098063136) in
  let _1 = gc_put64le(b, 680, 421623559, 438310432) in
  let _2 = gc_put64le(b, 688, 538321258, 1930829858) in
  let _3 = gc_put64le(b, 696, 561451073, 538845218) in
  let _4 = gc_put64le(b, 704, 505506338, 505420320) in
  let _5 = gc_put64le(b, 712, 1997291891, 371202593) in
  let _6 = gc_put64le(b, 720, 560601632, 539107350) in
  let _7 = gc_put64le(b, 728, 138507030, 539107703) in
  let _8 = gc_put64le(b, 736, 1780621342, 438312481) in
  let _9 = gc_put64le(b, 744, 1098063392, 438400775) in
  let _10 = gc_put64le(b, 752, 455087904, 538386794) in
  let _11 = gc_put64le(b, 760, 1930895395, 561451073) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c8 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c8(b:int) -> int =
  let _0 = gc_put64le(b, 768, 538910755, 522283555) in
  let _1 = gc_put64le(b, 776, 522197792, 1997291891) in
  let _2 = gc_put64le(b, 784, 387980065, 560601888) in
  let _3 = gc_put64le(b, 792, 539172887, 138507031) in
  let _4 = gc_put64le(b, 800, 539173239, 1780686879) in
  let _5 = gc_put64le(b, 808, 455089953, 1098063648) in
  let _6 = gc_put64le(b, 816, 455177991, 421532704) in
  let _7 = gc_put64le(b, 824, 538190186, 1930698787) in
  let _8 = gc_put64le(b, 832, 561451073, 538845219) in
  let _9 = gc_put64le(b, 840, 505506339, 505420064) in
  let _10 = gc_put64le(b, 848, 1997291891, 337647905) in
  let _11 = gc_put64le(b, 856, 560601376, 539172884) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c9 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c9(b:int) -> int =
  let _0 = gc_put64le(b, 864, 138507028, 539173239) in
  let _1 = gc_put64le(b, 872, 1780686878, 421535265) in
  let _2 = gc_put64le(b, 880, 1098063392, 421623559) in
  let _3 = gc_put64le(b, 888, 438310176, 538255722) in
  let _4 = gc_put64le(b, 896, 1930764320, 561451073) in
  let _5 = gc_put64le(b, 904, 538910752, 522283552) in
  let _6 = gc_put64le(b, 912, 522197536, 1997291891) in
  let _7 = gc_put64le(b, 920, 354425377, 560601632) in
  let _8 = gc_put64le(b, 928, 538976277, 138507029) in
  let _9 = gc_put64le(b, 936, 538976631, 1780490271) in
  let _10 = gc_put64le(b, 944, 438312737, 1098063648) in
  let _11 = gc_put64le(b, 952, 438400775, 455087648) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c10 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c10(b:int) -> int =
  let _0 = gc_put64le(b, 960, 538321258, 1930829857) in
  let _1 = gc_put64le(b, 968, 561451073, 538714145) in
  let _2 = gc_put64le(b, 976, 471951905, 471866144) in
  let _3 = gc_put64le(b, 984, 1997291891, 371202849) in
  let _4 = gc_put64le(b, 992, 560601888, 539041814) in
  let _5 = gc_put64le(b, 1000, 138507030, 539042167) in
  let _6 = gc_put64le(b, 1008, 1780555804, 455089185) in
  let _7 = gc_put64le(b, 1016, 1098062880, 455177991) in
  let _8 = gc_put64le(b, 1024, 404756256, 538386794) in
  let _9 = gc_put64le(b, 1032, 1930895394, 561451073) in
  let _10 = gc_put64le(b, 1040, 538779682, 488729122) in
  let _11 = gc_put64le(b, 1048, 488642592, 1997291891) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c11 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c11(b:int) -> int =
  let _0 = gc_put64le(b, 1056, 387979297, 560601120) in
  let _1 = gc_put64le(b, 1064, 539107351, 138507031) in
  let _2 = gc_put64le(b, 1072, 539107703, 1780621341) in
  let _3 = gc_put64le(b, 1080, 404757793, 1098063136) in
  let _4 = gc_put64le(b, 1088, 404846343, 21046304) in
  let _5 = gc_put64le(b, 1096, 220471915, 52431616) in
  let _6 = gc_put64le(b, 1104, 69211168, 13930) in
  let _7 = gc_put64le(b, 1112, 354419488, 912917792) in
  let _8 = gc_put64le(b, 1120, 52429824, 102766112) in
  let _9 = gc_put64le(b, 1128, 134231658, 387973920) in
  let _10 = gc_put64le(b, 1136, 912918304, 52431872) in
  let _11 = gc_put64le(b, 1144, 136321056, 268449386) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c12 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c12(b:int) -> int =
  let _0 = gc_put64le(b, 1152, 421528352, 912918816) in
  let _1 = gc_put64le(b, 1160, 52433920, 169876000) in
  let _2 = gc_put64le(b, 1168, 402667114, 455082784) in
  let _3 = gc_put64le(b, 1176, 912919328, 52435968) in
  let _4 = gc_put64le(b, 1184, 203430944, 536884842) in
  let _5 = gc_put64le(b, 1192, 488637216, 912919840) in
  let _6 = gc_put64le(b, 1200, 52438016, 236985888) in
  let _7 = gc_put64le(b, 1208, 671102570, 522191648) in
  let _8 = gc_put64le(b, 1216, 912920352, 52440064) in
  let _9 = gc_put64le(b, 1224, 270540832, 805320298) in
  let _10 = gc_put64le(b, 1232, 555746080, 912920864) in
  let _11 = gc_put64le(b, 1240, 52442112, 304095776) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c13 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c13(b:int) -> int =
  let _0 = gc_put64le(b, 1248, 939538026, 589300512) in
  let _1 = gc_put64le(b, 1256, 912921376, 2768976896) in
  let _2 = gc_put64le(b, 1264, 2130837761, 2949152) in
  let _3 = gc_put64le(b, 1272, 754982912, 138477824) in
  let _4 = gc_put64le(b, 1280, 2126452, 1090650157) in
  let _5 = gc_put64le(b, 1288, 544371728, 50343168) in
  let _6 = gc_put64le(b, 1296, 1920211009, 2510735169) in
  let _7 = gc_put64le(b, 1304, 71762850, 254558528) in
  let _8 = gc_put64le(b, 1312, 754982923, 69207040) in
  let _9 = gc_put64le(b, 1320, 1094714439, 537595693) in
  let _10 = gc_put64le(b, 1328, 83897600, 71765057) in
  let _11 = gc_put64le(b, 1336, 254492992, 1090592779) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc w32 c14 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_w32_c14(b:int) -> int =
  let _0 = gc_put64le(b, 1344, 71893202, 254427456) in
  let _1 = gc_put64le(b, 1352, 537010187, 1090527235) in
  let _2 = gc_put64le(b, 1360, 86010374, 4259856) in
  let _3 = gc_put64le(b, 1368, 4261409, 1073874721) in
  let _4 = gc_put64le(b, 1376, 119554051, 1325449281) in
  let _5 = gc_put64le(b, 1384, 102760717, 119538976) in
  let _6 = gc_put64le(b, 1392, 11626, 119537696) in
  let _7 = gc_put64le(b, 1400, 302001514, 102855283) in
  let _8 = gc_put64le(b, 1408, 21038880, 201793898) in
  let _9 = gc_put64le(b, 1416, 537594624, 1098843142) in
  let _10 = gc_put32le(b, 1424, 4261161) in
  let _12 = gc_sb_pack8(b, 1428, 2827, 2) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _12) & 0;

/// gs_multiarch_chacha20_emit: mc20 gc build w32 [effect(mmap)] (b) -> int =.
effect(mmap) fn mc20_gc_build_w32(b:int) -> int =
  let _c0 = mc20_gc_w32_c0(b) in
  let _c1 = mc20_gc_w32_c1(b) in
  let _c2 = mc20_gc_w32_c2(b) in
  let _c3 = mc20_gc_w32_c3(b) in
  let _c4 = mc20_gc_w32_c4(b) in
  let _c5 = mc20_gc_w32_c5(b) in
  let _c6 = mc20_gc_w32_c6(b) in
  let _c7 = mc20_gc_w32_c7(b) in
  let _c8 = mc20_gc_w32_c8(b) in
  let _c9 = mc20_gc_w32_c9(b) in
  let _c10 = mc20_gc_w32_c10(b) in
  let _c11 = mc20_gc_w32_c11(b) in
  let _c12 = mc20_gc_w32_c12(b) in
  let _c13 = mc20_gc_w32_c13(b) in
  let _c14 = mc20_gc_w32_c14(b) in
  1430 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14) & 0);

/// gs_multiarch_chacha20_emit: mc20 gc path [effect(mmap)] (p, arch, m) -> int =.
effect(mmap) fn mc20_gc_path(p:int, arch:int, m:int) -> int =
  let _14_u0 = gc_sb_pack8(p, 0, 6877954509372224559, 8) in
  let _14 = gc_sb_pack8(p, 8, 26847223759333475, 7) in
  (arch == 2) ? (
    let _w8_u0 = gc_sb_pack8(p, 15, 7886754536959914871, 8) in
    let _w8 = gc_sb_pack8(p, 23, 0, 1) in
    p + ((_14_u0 + _14 + _w8_u0 + _w8) & 0)
  ) : (
    let _e0 = gc_sb(p, 15, (arch == 0) ? 120 : 97) in
    let _e4 = gc_sb_pack8(p, 16, 1834955830, 4) in
    let _e5 = gc_sb(p, 20, 48 + m) in
    let _e10 = gc_sb_pack8(p, 21, 1718379822, 5) in
    p + ((_14_u0 + _14 + _e0 + _e4 + _e5 + _e10) & 0)
  );

/// gs_multiarch_chacha20_emit: mc20 gc ok msg [effect(mmap)] (p) -> int =.
effect(mmap) fn mc20_gc_ok_msg(p:int) -> int =
  let _z_u0 = gc_sb_pack8(p, 0, 4704083886966395719, 8) in
  let _z_u1 = gc_sb_pack8(p, 8, 4706328887813032003, 8) in
  let _z = gc_sb_pack8(p, 16, 676691, 4) in
  p + ((_z_u0 + _z_u1 + _z) & 0);



/// gs_multiarch_chacha20_emit: mc20 gc emit arch modes [effect(mmap,openat,write,fsync,close)] (buf, pbuf, arch, m) -> int =.
effect(mmap,openat,write,fsync,close) fn mc20_gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? mc20_gc_build_x64(buf, m) : mc20_gc_build_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 1024 : 1692 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(mc20_gc_path(pbuf, arch, m), buf, len);

/// gs_multiarch_chacha20_emit: mc20 gc print ok [effect(mmap,write)] (p) -> int = gc_print_ok_len(mc20_gc_ok_msg(p), 19);.
effect(mmap,write) fn mc20_gc_print_ok(p:int) -> int = gc_print_ok_len(mc20_gc_ok_msg(p), 19);

/// gs_multiarch_chacha20_emit: main [effect(mmap,openat,write,fsync,close)] (argc) -> int =.
effect(mmap,openat,write,fsync,close) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = mc20_gc_emit_arch_modes(mem, mem + 16384, 0, 0) in
  let _x1 = mc20_gc_emit_arch_modes(mem, mem + 16384, 0, 1) in
  let _x2 = mc20_gc_emit_arch_modes(mem, mem + 16384, 0, 2) in
  let _x3 = mc20_gc_emit_arch_modes(mem, mem + 16384, 0, 3) in
  let _x4 = mc20_gc_emit_arch_modes(mem, mem + 16384, 0, 4) in
  let _x5 = mc20_gc_emit_arch_modes(mem, mem + 16384, 0, 5) in
  let _a0 = mc20_gc_emit_arch_modes(mem, mem + 16384, 1, 0) in
  let _a1 = mc20_gc_emit_arch_modes(mem, mem + 16384, 1, 1) in
  let _a2 = mc20_gc_emit_arch_modes(mem, mem + 16384, 1, 2) in
  let _a3 = mc20_gc_emit_arch_modes(mem, mem + 16384, 1, 3) in
  let _a4 = mc20_gc_emit_arch_modes(mem, mem + 16384, 1, 4) in
  let _a5 = mc20_gc_emit_arch_modes(mem, mem + 16384, 1, 5) in
  let lw = mc20_gc_build_w32(mem + 8192) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 1430 || gc_u8(mem + 8192, 0) != 0 || gc_u8(mem + 8192, 1) != 97 ||
   gc_u8(mem + 8192, 2) != 115 || gc_u8(mem + 8192, 3) != 109 || gc_get32le(mem + 8192, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(mc20_gc_path(mem + 16384, 2, 0), mem + 8192, lw) in
  (_ww != 0) ? sys_exit(65) :
  (mc20_gc_print_ok(mem + 24576) == 0) ? 0 : sys_exit(66);
