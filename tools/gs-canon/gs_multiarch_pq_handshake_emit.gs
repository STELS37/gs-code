// tools/gs-canon/gs_multiarch_pq_handshake_emit.gs - Pure-GS zero-libc 3-way PQC-Only Handshake E2E emitter.
// Pipeline: ML-KEM-768 ss + ML-DSA-65 ctilde32 + SHAKE256 KDF + ChaCha20-Poly1305 AEAD (strict PQC-Only).
// NO X25519 / Ed25519 / ECDH / ECDSA / RSA / DH.
// Emits x86_64 ELF64 (4714 B, m=0..5), aarch64 ELF64 (4340 B, m=0..5), and wasm32-mvp (3202 B):
//   /tmp/gs_pqhs_x64_m{0..5}.elf, /tmp/gs_pqhs_a64_m{0..5}.elf, /tmp/gs_pqhs_w32.wasm
// Modes: 0=valid (rc=0, 48B AEAD_CT||TAG), 1=ML-KEM ct flip -> implicit rejection (rc=41, 48B rej CT||TAG),
//        2=ML-DSA sig flip (rc=42), 3=truncated len=40 (rc=43), 4=bad magic (rc=44), 5=bad seq (rc=45).

effect(mmap) fn gc_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn gc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn gc_put16le(b:int, o:int, v:int) -> int =
  let _0 = gc_sb(b, o, v & 255) in
  let _1 = gc_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_put32le(b:int, o:int, v:int) -> int =
  let _0 = gc_put16le(b, o, v & 65535) in
  let _1 = gc_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_put64le(b:int, o:int, lo:int, hi:int) -> int =
  let _0 = gc_put32le(b, o, lo) in
  let _1 = gc_put32le(b, o + 4, hi) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_get16le(b:int, o:int) -> int =
  gc_u8(b, o) | (gc_u8(b, o + 1) << 8);

effect(mmap)
fn gc_get32le(b:int, o:int) -> int =
  gc_u8(b, o) | (gc_u8(b, o + 1) << 8) | (gc_u8(b, o + 2) << 16) | (gc_u8(b, o + 3) << 24);

effect(mmap)
fn gc_verify_elf64(b:int, exp_mach:int, exp_sz:int) -> int =
  (exp_sz < 64) ? 0 :
  (gc_u8(b, 0) != 127 || gc_u8(b, 1) != 69 || gc_u8(b, 2) != 76 || gc_u8(b, 3) != 70) ? 0 :
  (gc_u8(b, 4) != 2 || gc_u8(b, 5) != 1 || gc_u8(b, 6) != 1) ? 0 :
  (gc_get16le(b, 16) != 2 || gc_get16le(b, 18) != exp_mach) ? 0 : 1;

effect(mmap)
fn x64_c0(b:int) -> int =
  let _q0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _q1 = gc_put64le(b, 16, 4063234, 1) in
  let _q2 = gc_put64le(b, 24, 4194424, 0) in
  let _q3 = gc_put64le(b, 32, 64, 0) in
  let _q4 = gc_put64le(b, 48, 0, 3670080) in
  let _q5 = gc_put64le(b, 56, 1, 0) in
  let _q6 = gc_put64le(b, 64, 1, 5) in
  let _q7 = gc_put64le(b, 80, 4194304, 0) in
  let _q8 = gc_put64le(b, 88, 4194304, 0) in
  let _q9 = gc_put64le(b, 96, 4714, 0) in
  let _q10 = gc_put64le(b, 104, 4714, 0) in
  let _q11 = gc_put64le(b, 112, 4096, 0) in
  let _q12 = gc_put64le(b, 120, 2488, 3204395264) in
  let _q13 = gc_put64le(b, 128, 65536, 954) in
  let _q14 = gc_put64le(b, 136, 582631680, 1224736768) in
  let _q15 = gc_put64le(b, 144, 4294967224, 4294967295) in
  let _q16 = gc_put64le(b, 152, 3375449599, 2303198479) in
  let _q17 = gc_put64le(b, 160, 630017221, 4098) in
  let _q18 = gc_put64le(b, 168, 12422472, 1224736768) in
  let _q19 = gc_put64le(b, 176, 1344582797, 3103784961) in
  let _q20 = gc_put64le(b, 184, 102, 3191973107) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20) & 0;

effect(mmap)
fn x64_c1(b:int) -> int =
  let _q0 = gc_put64le(b, 192, 102, 48961) in
  let _q1 = gc_put64le(b, 200, 2202075136, 2232354047) in
  let _q2 = gc_put64le(b, 208, 7, 34246) in
  let _q3 = gc_put64le(b, 216, 1096286208, 252051331) in
  let _q4 = gc_put64le(b, 224, 1925, 75875840) in
  let _q5 = gc_put64le(b, 232, 16777216, 1727955777) in
  let _q6 = gc_put64le(b, 240, 688911, 733937664) in
  let _q7 = gc_put64le(b, 248, 3909091328, 544) in
  let _q8 = gc_put64le(b, 256, 34187, 1195180032) in
  let _q9 = gc_put64le(b, 264, 255083859, 2692) in
  let _q10 = gc_put64le(b, 272, 2932480, 99155968) in
  let _q11 = gc_put64le(b, 280, 251658242, 296374) in
  let _q12 = gc_put64le(b, 288, 3229941760, 689167) in
  let _q13 = gc_put64le(b, 296, 767492096, 3909091328) in
  let _q14 = gc_put64le(b, 304, 492, 92648975) in
  let _q15 = gc_put64le(b, 312, 1006632960, 176426848) in
  let _q16 = gc_put64le(b, 320, 3204448256, 43) in
  let _q17 = gc_put64le(b, 328, 119785, 4286791936) in
  let _q18 = gc_put64le(b, 336, 126160642, 2147483648) in
  let _q19 = gc_put64le(b, 344, 9909, 3526426880) in
  let _q20 = gc_put64le(b, 352, 4186163505, 479006496) in
  let _q21 = gc_put64le(b, 360, 251658240, 638420150) in
  let _q22 = gc_put64le(b, 368, 1090519040, 211596815) in
  let _q23 = gc_put64le(b, 376, 304, 3255425073) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c2(b:int) -> int =
  let _q0 = gc_put64le(b, 384, 3689529855, 2248146943) in
  let _q1 = gc_put64le(b, 392, 176426962, 3204448256) in
  let _q2 = gc_put64le(b, 400, 42, 100329) in
  let _q3 = gc_put64le(b, 408, 3180152832, 896) in
  let _q4 = gc_put64le(b, 416, 615812425, 256) in
  let _q5 = gc_put64le(b, 424, 2745, 1101329152) in
  let _q6 = gc_put64le(b, 432, 251789187, 8581) in
  let _q7 = gc_put64le(b, 440, 3180152832, 906) in
  let _q8 = gc_put64le(b, 448, 615812425, 272) in
  let _q9 = gc_put64le(b, 456, 8377, 1101329152) in
  let _q10 = gc_put64le(b, 464, 10685, 1829120) in
  let _q11 = gc_put64le(b, 472, 2370306048, 232125) in
  let _q12 = gc_put64le(b, 480, 3045935104, 6) in
  let _q13 = gc_put64le(b, 488, 8377, 1101329152) in
  let _q14 = gc_put64le(b, 496, 189, 3180152832) in
  let _q15 = gc_put64le(b, 504, 938, 649432392) in
  let _q16 = gc_put64le(b, 512, 3103784960, 64) in
  let _q17 = gc_put64le(b, 520, 2370348275, 65725) in
  let _q18 = gc_put64le(b, 528, 3116380416, 200) in
  let _q19 = gc_put64le(b, 536, 2370349811, 65725) in
  let _q20 = gc_put64le(b, 544, 3045935104, 896) in
  let _q21 = gc_put64le(b, 552, 27321, 3332698880) in
  let _q22 = gc_put64le(b, 560, 92805, 2244353792) in
  let _q23 = gc_put64le(b, 568, 391, 15067264) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c3(b:int) -> int =
  let _q0 = gc_put64le(b, 576, 2370306048, 262333) in
  let _q1 = gc_put64le(b, 584, 3045935104, 256) in
  let _q2 = gc_put64le(b, 592, 11449, 3215258368) in
  let _q3 = gc_put64le(b, 600, 0, 3233123656) in
  let _q4 = gc_put64le(b, 608, 3892314116, 605) in
  let _q5 = gc_put64le(b, 616, 447, 3045935104) in
  let _q6 = gc_put64le(b, 624, 1280, 150760) in
  let _q7 = gc_put64le(b, 632, 2211000576, 2366578937) in
  let _q8 = gc_put64le(b, 640, 29, 226801167) in
  let _q9 = gc_put64le(b, 648, 70, 885810) in
  let _q10 = gc_put64le(b, 656, 2281701381, 94375300) in
  let _q11 = gc_put64le(b, 664, 3254714368, 4294957801) in
  let _q12 = gc_put64le(b, 672, 1082509311, 1191182341) in
  let _q13 = gc_put64le(b, 680, 1211385171, 88391053) in
  let _q14 = gc_put64le(b, 688, 2370306048, 9909) in
  let _q15 = gc_put64le(b, 696, 1095936, 2767388672) in
  let _q16 = gc_put64le(b, 704, 1418053448, 5) in
  let _q17 = gc_put64le(b, 712, 3338665984, 351365) in
  let _q18 = gc_put64le(b, 720, 0, 3180152832) in
  let _q19 = gc_put64le(b, 728, 1376, 2696252744) in
  let _q20 = gc_put64le(b, 736, 3103784965, 32) in
  let _q21 = gc_put64le(b, 744, 3343426803, 360581) in
  let _q22 = gc_put64le(b, 752, 5120, 2244429824) in
  let _q23 = gc_put64le(b, 760, 1416, 32) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c4(b:int) -> int =
  let _q0 = gc_put64le(b, 768, 427752, 112640) in
  let _q1 = gc_put64le(b, 776, 29294592, 1207959552) in
  let _q2 = gc_put64le(b, 784, 94418317, 817496064) in
  let _q3 = gc_put64le(b, 792, 251658240, 4018752517) in
  let _q4 = gc_put64le(b, 800, 15544, 1090850560) in
  let _q5 = gc_put64le(b, 808, 3979429205, 419267393) in
  let _q6 = gc_put64le(b, 816, 25988367, 3375431680) in
  let _q7 = gc_put64le(b, 824, 252049795, 14221) in
  let _q8 = gc_put64le(b, 832, 2223720448, 65741) in
  let _q9 = gc_put64le(b, 840, 2217953280, 75981) in
  let _q10 = gc_put64le(b, 848, 2217953280, 86221) in
  let _q11 = gc_put64le(b, 856, 2217953280, 96461) in
  let _q12 = gc_put64le(b, 864, 2217953280, 106701) in
  let _q13 = gc_put64le(b, 872, 2223589376, 131277) in
  let _q14 = gc_put64le(b, 880, 3921805056, 4294967232) in
  let _q15 = gc_put64le(b, 888, 4186163505, 1116540677) in
  let _q16 = gc_put64le(b, 896, 2365587456, 4169335873) in
  let _q17 = gc_put64le(b, 904, 58855173, 2197815296) in
  let _q18 = gc_put64le(b, 912, 2336753128, 33605012) in
  let _q19 = gc_put64le(b, 920, 1099759616, 100172545) in
  let _q20 = gc_put64le(b, 928, 164367, 3224436736) in
  let _q21 = gc_put64le(b, 936, 3313797960, 512) in
  let _q22 = gc_put64le(b, 944, 1220596040, 2303250481) in
  let _q23 = gc_put64le(b, 952, 37801348, 3254714368) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c5(b:int) -> int =
  let _q0 = gc_put64le(b, 960, 4294948329, 2213949951) in
  let _q1 = gc_put64le(b, 968, 2366572030, 46) in
  let _q2 = gc_put64le(b, 976, 4186163505, 479006469) in
  let _q3 = gc_put64le(b, 984, 1795162112, 3472950782) in
  let _q4 = gc_put64le(b, 992, 3448015688, 576) in
  let _q5 = gc_put64le(b, 1000, 4253299016, 256) in
  let _q6 = gc_put64le(b, 1008, 3689529855, 4294967295) in
  let _q7 = gc_put64le(b, 1016, 4291422662, 4130471935) in
  let _q8 = gc_put64le(b, 1024, 253361795, 11405) in
  let _q9 = gc_put64le(b, 1032, 2223720448, 65781) in
  let _q10 = gc_put64le(b, 1040, 3054452992, 12596364) in
  let _q11 = gc_put64le(b, 1048, 3544711168, 3054453184) in
  let _q12 = gc_put64le(b, 1056, 14693564, 2303197184) in
  let _q13 = gc_put64le(b, 1064, 42007940, 3338600448) in
  let _q14 = gc_put64le(b, 1072, 4294953961, 2213949951) in
  let _q15 = gc_put64le(b, 1080, 2366572030, 107) in
  let _q16 = gc_put64le(b, 1088, 822468203, 100238281) in
  let _q17 = gc_put64le(b, 1096, 5672207, 2370043904) in
  let _q18 = gc_put64le(b, 1104, 2202075457, 2182022648) in
  let _q19 = gc_put64le(b, 1112, 3, 1153446213) in
  let _q20 = gc_put64le(b, 1120, 1090668941, 252049795) in
  let _q21 = gc_put64le(b, 1128, 1154, 3917693184) in
  let _q22 = gc_put64le(b, 1136, 3623960837, 1255735617) in
  let _q23 = gc_put64le(b, 1144, 2160428171, 1207959554) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c6(b:int) -> int =
  let _q0 = gc_put64le(b, 1152, 592105719, 41995652) in
  let _q1 = gc_put64le(b, 1160, 1015873536, 2217953291) in
  let _q2 = gc_put64le(b, 1168, 164093, 2223589376) in
  let _q3 = gc_put64le(b, 1176, 65789, 3921805056) in
  let _q4 = gc_put64le(b, 1184, 4294967201, 2364131071) in
  let _q5 = gc_put64le(b, 1192, 1275068415, 15500427) in
  let _q6 = gc_put64le(b, 1200, 1207959552, 16811313) in
  let _q7 = gc_put64le(b, 1208, 4282449920, 4268419525) in
  let _q8 = gc_put64le(b, 1216, 1564606463, 3344324547) in
  let _q9 = gc_put64le(b, 1224, 278661, 1886938368) in
  let _q10 = gc_put64le(b, 1232, 1149618017, 1845493764) in
  let _q11 = gc_put64le(b, 1240, 3342016612, 280709) in
  let _q12 = gc_put64le(b, 1248, 1647129088, 1283835769) in
  let _q13 = gc_put64le(b, 1256, 1946157060, 1214980197) in
  let _q14 = gc_put64le(b, 1264, 72400269, 2370306048) in
  let _q15 = gc_put64le(b, 1272, 262325, 2144512) in
  let _q16 = gc_put64le(b, 1280, 2767388672, 2304139102) in
  let _q17 = gc_put64le(b, 1288, 291005, 3180152832) in
  let _q18 = gc_put64le(b, 1296, 1140, 548769096) in
  let _q19 = gc_put64le(b, 1304, 3103784964, 12) in
  let _q20 = gc_put64le(b, 1312, 2370348275, 295101) in
  let _q21 = gc_put64le(b, 1320, 3045935104, 1088) in
  let _q22 = gc_put64le(b, 1328, 16569, 1101329152) in
  let _q23 = gc_put64le(b, 1336, 2744, 2156235520) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c7(b:int) -> int =
  let _q0 = gc_put64le(b, 1344, 50331652, 299141) in
  let _q1 = gc_put64le(b, 1352, 2156235008, 855638020) in
  let _q2 = gc_put64le(b, 1360, 307333, 281067776) in
  let _q3 = gc_put64le(b, 1368, 78677385, 2240479232) in
  let _q4 = gc_put64le(b, 1376, 1184, 78677251) in
  let _q5 = gc_put64le(b, 1384, 2240348160, 1184) in
  let _q6 = gc_put64le(b, 1392, 76580147, 3233873920) in
  let _q7 = gc_put64le(b, 1400, 2424670476, 2332033028) in
  let _q8 = gc_put64le(b, 1408, 295045, 2424636160) in
  let _q9 = gc_put64le(b, 1416, 2298478596, 295045) in
  let _q10 = gc_put64le(b, 1424, 2961519360, 3238002692) in
  let _q11 = gc_put64le(b, 1432, 2240350400, 1200) in
  let _q12 = gc_put64le(b, 1440, 77628811, 2231566336) in
  let _q13 = gc_put64le(b, 1448, 1200, 77628809) in
  let _q14 = gc_put64le(b, 1456, 2234712064, 1168) in
  let _q15 = gc_put64le(b, 1464, 2298986689, 299141) in
  let _q16 = gc_put64le(b, 1472, 2223344384, 50331652) in
  let _q17 = gc_put64le(b, 1480, 300165, 2223343872) in
  let _q18 = gc_put64le(b, 1488, 855638020, 308357) in
  let _q19 = gc_put64le(b, 1496, 281067776, 78939529) in
  let _q20 = gc_put64le(b, 1504, 2240479232, 1188) in
  let _q21 = gc_put64le(b, 1512, 78939395, 2240348160) in
  let _q22 = gc_put64le(b, 1520, 1188, 76842291) in
  let _q23 = gc_put64le(b, 1528, 3233873920, 2491779340) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c8(b:int) -> int =
  let _q0 = gc_put64le(b, 1536, 2332033028, 296069) in
  let _q1 = gc_put64le(b, 1544, 2491745024, 2298478596) in
  let _q2 = gc_put64le(b, 1552, 296069, 3028628224) in
  let _q3 = gc_put64le(b, 1560, 3238002692, 2240350400) in
  let _q4 = gc_put64le(b, 1568, 1204, 77890955) in
  let _q5 = gc_put64le(b, 1576, 2231566336, 1204) in
  let _q6 = gc_put64le(b, 1584, 77890953, 2234712064) in
  let _q7 = gc_put64le(b, 1592, 1172, 2298986689) in
  let _q8 = gc_put64le(b, 1600, 300165, 2290453248) in
  let _q9 = gc_put64le(b, 1608, 50331652, 301189) in
  let _q10 = gc_put64le(b, 1616, 2290452736, 855638020) in
  let _q11 = gc_put64le(b, 1624, 309381, 281067776) in
  let _q12 = gc_put64le(b, 1632, 79201673, 2240479232) in
  let _q13 = gc_put64le(b, 1640, 1192, 79201539) in
  let _q14 = gc_put64le(b, 1648, 2240348160, 1192) in
  let _q15 = gc_put64le(b, 1656, 77104435, 3233873920) in
  let _q16 = gc_put64le(b, 1664, 2558888204, 2332033028) in
  let _q17 = gc_put64le(b, 1672, 297093, 2558853888) in
  let _q18 = gc_put64le(b, 1680, 2298478596, 297093) in
  let _q19 = gc_put64le(b, 1688, 3095737088, 3238002692) in
  let _q20 = gc_put64le(b, 1696, 2240350400, 1208) in
  let _q21 = gc_put64le(b, 1704, 78153099, 2231566336) in
  let _q22 = gc_put64le(b, 1712, 1208, 78153097) in
  let _q23 = gc_put64le(b, 1720, 2234712064, 1176) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c9(b:int) -> int =
  let _q0 = gc_put64le(b, 1728, 2298986689, 301189) in
  let _q1 = gc_put64le(b, 1736, 2357562112, 50331652) in
  let _q2 = gc_put64le(b, 1744, 302213, 2357561600) in
  let _q3 = gc_put64le(b, 1752, 855638020, 310405) in
  let _q4 = gc_put64le(b, 1760, 281067776, 79463817) in
  let _q5 = gc_put64le(b, 1768, 2240479232, 1196) in
  let _q6 = gc_put64le(b, 1776, 79463683, 2240348160) in
  let _q7 = gc_put64le(b, 1784, 1196, 77366579) in
  let _q8 = gc_put64le(b, 1792, 3233873920, 2625997068) in
  let _q9 = gc_put64le(b, 1800, 2332033028, 298117) in
  let _q10 = gc_put64le(b, 1808, 2625962752, 2298478596) in
  let _q11 = gc_put64le(b, 1816, 298117, 3162845952) in
  let _q12 = gc_put64le(b, 1824, 3238002692, 2240350400) in
  let _q13 = gc_put64le(b, 1832, 1212, 78415243) in
  let _q14 = gc_put64le(b, 1840, 2231566336, 1212) in
  let _q15 = gc_put64le(b, 1848, 78415241, 2234712064) in
  let _q16 = gc_put64le(b, 1856, 1180, 2298986689) in
  let _q17 = gc_put64le(b, 1864, 302213, 2156235520) in
  let _q18 = gc_put64le(b, 1872, 50331652, 300165) in
  let _q19 = gc_put64le(b, 1880, 2156235008, 855638020) in
  let _q20 = gc_put64le(b, 1888, 310405, 281067776) in
  let _q21 = gc_put64le(b, 1896, 79463817, 2240479232) in
  let _q22 = gc_put64le(b, 1904, 1192, 79463683) in
  let _q23 = gc_put64le(b, 1912, 2240348160, 1192) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c10(b:int) -> int =
  let _q0 = gc_put64le(b, 1920, 76842291, 3233873920) in
  let _q1 = gc_put64le(b, 1928, 2491779340, 2332033028) in
  let _q2 = gc_put64le(b, 1936, 295045, 2491745024) in
  let _q3 = gc_put64le(b, 1944, 2298478596, 295045) in
  let _q4 = gc_put64le(b, 1952, 3162845952, 3238002692) in
  let _q5 = gc_put64le(b, 1960, 2240350400, 1212) in
  let _q6 = gc_put64le(b, 1968, 78153099, 2231566336) in
  let _q7 = gc_put64le(b, 1976, 1212, 78153097) in
  let _q8 = gc_put64le(b, 1984, 2234712064, 1172) in
  let _q9 = gc_put64le(b, 1992, 2298986689, 300165) in
  let _q10 = gc_put64le(b, 2000, 2223344384, 50331652) in
  let _q11 = gc_put64le(b, 2008, 301189, 2223343872) in
  let _q12 = gc_put64le(b, 2016, 855638020, 307333) in
  let _q13 = gc_put64le(b, 2024, 281067776, 78677385) in
  let _q14 = gc_put64le(b, 2032, 2240479232, 1196) in
  let _q15 = gc_put64le(b, 2040, 78677251, 2240348160) in
  let _q16 = gc_put64le(b, 2048, 1196, 77104435) in
  let _q17 = gc_put64le(b, 2056, 3233873920, 2558888204) in
  let _q18 = gc_put64le(b, 2064, 2332033028, 296069) in
  let _q19 = gc_put64le(b, 2072, 2558853888, 2298478596) in
  let _q20 = gc_put64le(b, 2080, 296069, 2961519360) in
  let _q21 = gc_put64le(b, 2088, 3238002692, 2240350400) in
  let _q22 = gc_put64le(b, 2096, 1200, 78415243) in
  let _q23 = gc_put64le(b, 2104, 2231566336, 1200) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c11(b:int) -> int =
  let _q0 = gc_put64le(b, 2112, 78415241, 2234712064) in
  let _q1 = gc_put64le(b, 2120, 1176, 2298986689) in
  let _q2 = gc_put64le(b, 2128, 301189, 2290453248) in
  let _q3 = gc_put64le(b, 2136, 50331652, 302213) in
  let _q4 = gc_put64le(b, 2144, 2290452736, 855638020) in
  let _q5 = gc_put64le(b, 2152, 308357, 281067776) in
  let _q6 = gc_put64le(b, 2160, 78939529, 2240479232) in
  let _q7 = gc_put64le(b, 2168, 1184, 78939395) in
  let _q8 = gc_put64le(b, 2176, 2240348160, 1184) in
  let _q9 = gc_put64le(b, 2184, 77366579, 3233873920) in
  let _q10 = gc_put64le(b, 2192, 2625997068, 2332033028) in
  let _q11 = gc_put64le(b, 2200, 297093, 2625962752) in
  let _q12 = gc_put64le(b, 2208, 2298478596, 297093) in
  let _q13 = gc_put64le(b, 2216, 3028628224, 3238002692) in
  let _q14 = gc_put64le(b, 2224, 2240350400, 1204) in
  let _q15 = gc_put64le(b, 2232, 77628811, 2231566336) in
  let _q16 = gc_put64le(b, 2240, 1204, 77628809) in
  let _q17 = gc_put64le(b, 2248, 2234712064, 1180) in
  let _q18 = gc_put64le(b, 2256, 2298986689, 302213) in
  let _q19 = gc_put64le(b, 2264, 2357562112, 50331652) in
  let _q20 = gc_put64le(b, 2272, 299141, 2357561600) in
  let _q21 = gc_put64le(b, 2280, 855638020, 309381) in
  let _q22 = gc_put64le(b, 2288, 281067776, 79201673) in
  let _q23 = gc_put64le(b, 2296, 2240479232, 1188) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c12(b:int) -> int =
  let _q0 = gc_put64le(b, 2304, 79201539, 2240348160) in
  let _q1 = gc_put64le(b, 2312, 1188, 76580147) in
  let _q2 = gc_put64le(b, 2320, 3233873920, 2424670476) in
  let _q3 = gc_put64le(b, 2328, 2332033028, 298117) in
  let _q4 = gc_put64le(b, 2336, 2424636160, 2298478596) in
  let _q5 = gc_put64le(b, 2344, 298117, 3095737088) in
  let _q6 = gc_put64le(b, 2352, 3238002692, 2240350400) in
  let _q7 = gc_put64le(b, 2360, 1208, 77890955) in
  let _q8 = gc_put64le(b, 2368, 2231566336, 1208) in
  let _q9 = gc_put64le(b, 2376, 77890953, 2234712064) in
  let _q10 = gc_put64le(b, 2384, 1168, 2298986689) in
  let _q11 = gc_put64le(b, 2392, 299141, 3372171520) in
  let _q12 = gc_put64le(b, 2400, 4225205519, 828309503) in
  let _q13 = gc_put64le(b, 2408, 284787657, 1608975) in
  let _q14 = gc_put64le(b, 2416, 2223702016, 295053) in
  let _q15 = gc_put64le(b, 2424, 2374238976, 1088) in
  let _q16 = gc_put64le(b, 2432, 4287497353, 4292864449) in
  let _q17 = gc_put64le(b, 2440, 1103364095, 4290462037) in
  let _q18 = gc_put64le(b, 2448, 2332295167, 311429) in
  let _q19 = gc_put64le(b, 2456, 4294911232, 2643136511) in
  let _q20 = gc_put64le(b, 2464, 1220, 4294763393) in
  let _q21 = gc_put64le(b, 2472, 2374701055, 1224) in
  let _q22 = gc_put64le(b, 2480, 4294762881, 2508918783) in
  let _q23 = gc_put64le(b, 2488, 1228, 4294763137) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c13(b:int) -> int =
  let _q0 = gc_put64le(b, 2496, 2303266815, 3626061248) in
  let _q1 = gc_put64le(b, 2504, 8751436, 1224736774) in
  let _q2 = gc_put64le(b, 2512, 3242836105, 2303269608) in
  let _q3 = gc_put64le(b, 2520, 3787540953, 3356052742) in
  let _q4 = gc_put64le(b, 2528, 1289232717, 101221769) in
  let _q5 = gc_put64le(b, 2536, 2303262720, 3904981464) in
  let _q6 = gc_put64le(b, 2544, 3381217556, 216121673) in
  let _q7 = gc_put64le(b, 2552, 1304955213, 2303514657) in
  let _q8 = gc_put64le(b, 2560, 397445, 3364440320) in
  let _q9 = gc_put64le(b, 2568, 250134857, 1238468937) in
  let _q10 = gc_put64le(b, 2576, 1293083073, 558745609) in
  let _q11 = gc_put64le(b, 2584, 2240367832, 1560) in
  let _q12 = gc_put64le(b, 2592, 1238403401, 1292429505) in
  let _q13 = gc_put64le(b, 2600, 2303514657, 401541) in
  let _q14 = gc_put64le(b, 2608, 2240497664, 1544) in
  let _q15 = gc_put64le(b, 2616, 96496456, 1082493256) in
  let _q16 = gc_put64le(b, 2624, 1207959558, 101746059) in
  let _q17 = gc_put64le(b, 2632, 1799880704, 2303198656) in
  let _q18 = gc_put64le(b, 2640, 411781, 2240497664) in
  let _q19 = gc_put64le(b, 2648, 1560, 96496456) in
  let _q20 = gc_put64le(b, 2656, 1350928712, 1207959558) in
  let _q21 = gc_put64le(b, 2664, 102794635, 1799880704) in
  let _q22 = gc_put64le(b, 2672, 2303198656, 415877) in
  let _q23 = gc_put64le(b, 2680, 2244429824, 1664) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c14(b:int) -> int =
  let _q0 = gc_put64le(b, 2688, 0, 2290468680) in
  let _q1 = gc_put64le(b, 2696, 6, 1207959552) in
  let _q2 = gc_put64le(b, 2704, 110134727, 0) in
  let _q3 = gc_put64le(b, 2712, 3343384576, 432261) in
  let _q4 = gc_put64le(b, 2720, 0, 2244429824) in
  let _q5 = gc_put64le(b, 2728, 1696, 0) in
  let _q6 = gc_put64le(b, 2736, 1106063685, 256966019) in
  let _q7 = gc_put64le(b, 2744, 216205, 2223719936) in
  let _q8 = gc_put64le(b, 2752, 344109, 2357937664) in
  let _q9 = gc_put64le(b, 2760, 345133, 2492155392) in
  let _q10 = gc_put64le(b, 2768, 346157, 2626372096) in
  let _q11 = gc_put64le(b, 2776, 347181, 3230223360) in
  let _q12 = gc_put64le(b, 2784, 1222123852, 109085953) in
  let _q13 = gc_put64le(b, 2792, 2303459328, 3904981184) in
  let _q14 = gc_put64le(b, 2800, 3381218330, 115458376) in
  let _q15 = gc_put64le(b, 2808, 1288177992, 21551137) in
  let _q16 = gc_put64le(b, 2816, 428165, 3364441088) in
  let _q17 = gc_put64le(b, 2824, 350798152, 1221691724) in
  let _q18 = gc_put64le(b, 2832, 1208803777, 558680073) in
  let _q19 = gc_put64le(b, 2840, 2231453912, 1680) in
  let _q20 = gc_put64le(b, 2848, 1221626188, 1208936641) in
  let _q21 = gc_put64le(b, 2856, 3242776969, 155718369) in
  let _q22 = gc_put64le(b, 2864, 3626061000, 2558853448) in
  let _q23 = gc_put64le(b, 2872, 1207959558, 3242776713) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c15(b:int) -> int =
  let _q0 = gc_put64le(b, 2880, 854248, 1208025088) in
  let _q1 = gc_put64le(b, 2888, 111183105, 826605568) in
  let _q2 = gc_put64le(b, 2896, 2240497856, 1664) in
  let _q3 = gc_put64le(b, 2904, 2242842440, 1536) in
  let _q4 = gc_put64le(b, 2912, 1220542793, 109610379) in
  let _q5 = gc_put64le(b, 2920, 256376832, 106464687) in
  let _q6 = gc_put64le(b, 2928, 21561344, 2240497856) in
  let _q7 = gc_put64le(b, 2936, 1680, 2242842440) in
  let _q8 = gc_put64le(b, 2944, 1616, 1220542793) in
  let _q9 = gc_put64le(b, 2952, 110658955, 256376832) in
  let _q10 = gc_put64le(b, 2960, 105416111, 21561344) in
  let _q11 = gc_put64le(b, 2968, 2240497856, 1696) in
  let _q12 = gc_put64le(b, 2976, 2242842440, 1600) in
  let _q13 = gc_put64le(b, 2984, 1287651657, 113280393) in
  let _q14 = gc_put64le(b, 2992, 826605568, 2240497856) in
  let _q15 = gc_put64le(b, 3000, 1664, 2242842440) in
  let _q16 = gc_put64le(b, 3008, 1544, 1220542793) in
  let _q17 = gc_put64le(b, 3016, 109610379, 256376832) in
  let _q18 = gc_put64le(b, 3024, 100697519, 21561344) in
  let _q19 = gc_put64le(b, 3032, 2240497856, 1680) in
  let _q20 = gc_put64le(b, 3040, 2242842440, 1624) in
  let _q21 = gc_put64le(b, 3048, 1220542793, 110658955) in
  let _q22 = gc_put64le(b, 3056, 256376832, 105940399) in
  let _q23 = gc_put64le(b, 3064, 21561344, 2240497856) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c16(b:int) -> int =
  let _q0 = gc_put64le(b, 3072, 1696, 2242842440) in
  let _q1 = gc_put64le(b, 3080, 1608, 1287651657) in
  let _q2 = gc_put64le(b, 3088, 113804681, 826605568) in
  let _q3 = gc_put64le(b, 3096, 2240497856, 1664) in
  let _q4 = gc_put64le(b, 3104, 2242842440, 1552) in
  let _q5 = gc_put64le(b, 3112, 1220542793, 109610379) in
  let _q6 = gc_put64le(b, 3120, 256376832, 101221807) in
  let _q7 = gc_put64le(b, 3128, 21561344, 2240497856) in
  let _q8 = gc_put64le(b, 3136, 1680, 2242842440) in
  let _q9 = gc_put64le(b, 3144, 1536, 1220542793) in
  let _q10 = gc_put64le(b, 3152, 110658955, 256376832) in
  let _q11 = gc_put64le(b, 3160, 106464687, 21561344) in
  let _q12 = gc_put64le(b, 3168, 2240497856, 1696) in
  let _q13 = gc_put64le(b, 3176, 2242842440, 1616) in
  let _q14 = gc_put64le(b, 3184, 1287651657, 114328969) in
  let _q15 = gc_put64le(b, 3192, 826605568, 2240497856) in
  let _q16 = gc_put64le(b, 3200, 1664, 2242842440) in
  let _q17 = gc_put64le(b, 3208, 1560, 1220542793) in
  let _q18 = gc_put64le(b, 3216, 109610379, 256376832) in
  let _q19 = gc_put64le(b, 3224, 101746095, 21561344) in
  let _q20 = gc_put64le(b, 3232, 2240497856, 1680) in
  let _q21 = gc_put64le(b, 3240, 2242842440, 1544) in
  let _q22 = gc_put64le(b, 3248, 1220542793, 110658955) in
  let _q23 = gc_put64le(b, 3256, 256376832, 100697519) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c17(b:int) -> int =
  let _q0 = gc_put64le(b, 3264, 21561344, 2240497856) in
  let _q1 = gc_put64le(b, 3272, 1696, 2242842440) in
  let _q2 = gc_put64le(b, 3280, 1624, 1287651657) in
  let _q3 = gc_put64le(b, 3288, 114853257, 826605568) in
  let _q4 = gc_put64le(b, 3296, 2240497856, 1664) in
  let _q5 = gc_put64le(b, 3304, 2242842440, 1568) in
  let _q6 = gc_put64le(b, 3312, 1220542793, 109610379) in
  let _q7 = gc_put64le(b, 3320, 256376832, 102270383) in
  let _q8 = gc_put64le(b, 3328, 21561344, 2240497856) in
  let _q9 = gc_put64le(b, 3336, 1680, 2242842440) in
  let _q10 = gc_put64le(b, 3344, 1552, 1220542793) in
  let _q11 = gc_put64le(b, 3352, 110658955, 256376832) in
  let _q12 = gc_put64le(b, 3360, 101221807, 21561344) in
  let _q13 = gc_put64le(b, 3368, 2240497856, 1696) in
  let _q14 = gc_put64le(b, 3376, 2242842440, 1536) in
  let _q15 = gc_put64le(b, 3384, 1287651657, 115377545) in
  let _q16 = gc_put64le(b, 3392, 2336751616, 442501) in
  let _q17 = gc_put64le(b, 3400, 3246999552, 451526984) in
  let _q18 = gc_put64le(b, 3408, 1222123852, 109086089) in
  let _q19 = gc_put64le(b, 3416, 21495808, 444557) in
  let _q20 = gc_put64le(b, 3424, 2240497664, 1736) in
  let _q21 = gc_put64le(b, 3432, 1220643144, 1276832193) in
  let _q22 = gc_put64le(b, 3440, 2303252513, 428165) in
  let _q23 = gc_put64le(b, 3448, 2365671424, 1744) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c18(b:int) -> int =
  let _q0 = gc_put64le(b, 3456, 3498412872, 1207959558) in
  let _q1 = gc_put64le(b, 3464, 3242770825, 558635753) in
  let _q2 = gc_put64le(b, 3472, 2240366808, 1680) in
  let _q3 = gc_put64le(b, 3480, 3633119560, 1207959558) in
  let _q4 = gc_put64le(b, 3488, 114853259, 2303197184) in
  let _q5 = gc_put64le(b, 3496, 3921758401, 3626060826) in
  let _q6 = gc_put64le(b, 3504, 2558888264, 1207959558) in
  let _q7 = gc_put64le(b, 3512, 115379457, 2336751616) in
  let _q8 = gc_put64le(b, 3520, 450693, 3246999552) in
  let _q9 = gc_put64le(b, 3528, 451526984, 1222123852) in
  let _q10 = gc_put64le(b, 3536, 111183241, 1799880704) in
  let _q11 = gc_put64le(b, 3544, 21497289, 426125) in
  let _q12 = gc_put64le(b, 3552, 2240497664, 1664) in
  let _q13 = gc_put64le(b, 3560, 1220643144, 1276832193) in
  let _q14 = gc_put64le(b, 3568, 2303252513, 426117) in
  let _q15 = gc_put64le(b, 3576, 2365671424, 1672) in
  let _q16 = gc_put64le(b, 3584, 281379649, 4294748905) in
  let _q17 = gc_put64le(b, 3592, 2240497919, 1672) in
  let _q18 = gc_put64le(b, 3600, 1220643144, 1276832193) in
  let _q19 = gc_put64le(b, 3608, 2303252513, 428165) in
  let _q20 = gc_put64le(b, 3616, 2365671424, 1680) in
  let _q21 = gc_put64le(b, 3624, 2424671048, 1207959558) in
  let _q22 = gc_put64le(b, 3632, 3242770825, 558635753) in
  let _q23 = gc_put64le(b, 3640, 2240366808, 1680) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c19(b:int) -> int =
  let _q0 = gc_put64le(b, 3648, 2559377736, 1207959558) in
  let _q1 = gc_put64le(b, 3656, 110658955, 2303197184) in
  let _q2 = gc_put64le(b, 3664, 3921758401, 3626060826) in
  let _q3 = gc_put64le(b, 3672, 2558888264, 1207959558) in
  let _q4 = gc_put64le(b, 3680, 111185153, 2336751616) in
  let _q5 = gc_put64le(b, 3688, 434309, 3246999552) in
  let _q6 = gc_put64le(b, 3696, 451526984, 1222123852) in
  let _q7 = gc_put64le(b, 3704, 111183241, 1799880704) in
  let _q8 = gc_put64le(b, 3712, 21497289, 426125) in
  let _q9 = gc_put64le(b, 3720, 2240497664, 1664) in
  let _q10 = gc_put64le(b, 3728, 1220643144, 1276832193) in
  let _q11 = gc_put64le(b, 3736, 2303252513, 426117) in
  let _q12 = gc_put64le(b, 3744, 2365671424, 1672) in
  let _q13 = gc_put64le(b, 3752, 2156235592, 1207959558) in
  let _q14 = gc_put64le(b, 3760, 1208336515, 3242770825) in
  let _q15 = gc_put64le(b, 3768, 558635753, 2240366808) in
  let _q16 = gc_put64le(b, 3776, 1792, 2290453320) in
  let _q17 = gc_put64le(b, 3784, 1207959558, 2303248385) in
  let _q18 = gc_put64le(b, 3792, 3921758401, 3626060826) in
  let _q19 = gc_put64le(b, 3800, 142969160, 1207959559) in
  let _q20 = gc_put64le(b, 3808, 110134667, 21495808) in
  let _q21 = gc_put64le(b, 3816, 3246999752, 451526984) in
  let _q22 = gc_put64le(b, 3824, 1222123852, 118523273) in
  let _q23 = gc_put64le(b, 3832, 2336751616, 432261) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c20(b:int) -> int =
  let _q0 = gc_put64le(b, 3840, 3355527168, 1220643144) in
  let _q1 = gc_put64le(b, 3848, 1276832193, 2303252513) in
  let _q2 = gc_put64le(b, 3856, 465029, 2240497664) in
  let _q3 = gc_put64le(b, 3864, 1696, 1221067080) in
  let _q4 = gc_put64le(b, 3872, 45, 2240366596) in
  let _q5 = gc_put64le(b, 3880, 1824, 1072218440) in
  let _q6 = gc_put64le(b, 3888, 32015176, 1220708680) in
  let _q7 = gc_put64le(b, 3896, 109086091, 2336751616) in
  let _q8 = gc_put64le(b, 3904, 458893, 3241232384) in
  let _q9 = gc_put64le(b, 3912, 1221665096, 2303248433) in
  let _q10 = gc_put64le(b, 3920, 426117, 2240497664) in
  let _q11 = gc_put64le(b, 3928, 1672, 143493960) in
  let _q12 = gc_put64le(b, 3936, 1207959559, 558416177) in
  let _q13 = gc_put64le(b, 3944, 3358673105, 2290452808) in
  let _q14 = gc_put64le(b, 3952, 1207959558, 110134667) in
  let _q15 = gc_put64le(b, 3960, 2336751616, 462989) in
  let _q16 = gc_put64le(b, 3968, 3241232384, 1221665096) in
  let _q17 = gc_put64le(b, 3976, 2303248433, 430213) in
  let _q18 = gc_put64le(b, 3984, 2240497664, 1688) in
  let _q19 = gc_put64le(b, 3992, 411929416, 1207959559) in
  let _q20 = gc_put64le(b, 4000, 558416177, 3358673105) in
  let _q21 = gc_put64le(b, 4008, 2558888264, 1207959558) in
  let _q22 = gc_put64le(b, 4016, 111183243, 2336751616) in
  let _q23 = gc_put64le(b, 4024, 467085, 3241232384) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c21(b:int) -> int =
  let _q0 = gc_put64le(b, 4032, 1221665096, 2303248433) in
  let _q1 = gc_put64le(b, 4040, 434309, 2240498688) in
  let _q2 = gc_put64le(b, 4048, 1664, 2290977612) in
  let _q3 = gc_put64le(b, 4056, 1275068422, 110138763) in
  let _q4 = gc_put64le(b, 4064, 2336751616, 432285) in
  let _q5 = gc_put64le(b, 4072, 3045804032, 1696) in
  let _q6 = gc_put64le(b, 4080, 1221101900, 1276829889) in
  let _q7 = gc_put64le(b, 4088, 3230253065, 1288145224) in
  let _q8 = gc_put64le(b, 4096, 3242772617, 2303461096) in
  let _q9 = gc_put64le(b, 4104, 3787540689, 3356051476) in
  let _q10 = gc_put64le(b, 4112, 2303312009, 3498659008) in
  let _q11 = gc_put64le(b, 4120, 216580424, 1222216008) in
  let _q12 = gc_put64le(b, 4128, 1208934849, 3230255113) in
  let _q13 = gc_put64le(b, 4136, 1220643145, 3242776713) in
  let _q14 = gc_put64le(b, 4144, 2303202024, 3787540721) in
  let _q15 = gc_put64le(b, 4152, 3356051464, 2303312009) in
  let _q16 = gc_put64le(b, 4160, 2345218498, 315525) in
  let _q17 = gc_put64le(b, 4168, 4160833536, 2311586120) in
  let _q18 = gc_put64le(b, 4176, 376965, 3246999552) in
  let _q19 = gc_put64le(b, 4184, 552190280, 81036683) in
  let _q20 = gc_put64le(b, 4192, 21757952, 3355527360) in
  let _q21 = gc_put64le(b, 4200, 96765321, 2303197184) in
  let _q22 = gc_put64le(b, 4208, 3921758401, 3632630560) in
  let _q23 = gc_put64le(b, 4216, 1275068420, 21547009) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c22(b:int) -> int =
  let _q0 = gc_put64le(b, 4224, 3364194760, 1207959557) in
  let _q1 = gc_put64le(b, 4232, 3242770825, 2240487657) in
  let _q2 = gc_put64le(b, 4240, 1244, 1221591372) in
  let _q3 = gc_put64le(b, 4248, 2240399361, 1484) in
  let _q4 = gc_put64le(b, 4256, 1220643144, 1092676033) in
  let _q5 = gc_put64le(b, 4264, 115549, 0) in
  let _q6 = gc_put64le(b, 4272, 2156003328, 0) in
  let _q7 = gc_put64le(b, 4280, 2156527616, 0) in
  let _q8 = gc_put64le(b, 4288, 2147516416, 32768) in
  let _q9 = gc_put64le(b, 4296, 2156625920, 0) in
  let _q10 = gc_put64le(b, 4304, 65536, 32768) in
  let _q11 = gc_put64le(b, 4312, 2155937792, 32768) in
  let _q12 = gc_put64le(b, 4320, 2148106240, 0) in
  let _q13 = gc_put64le(b, 4328, 9076736, 0) in
  let _q14 = gc_put64le(b, 4336, 8912896, 0) in
  let _q15 = gc_put64le(b, 4344, 2148073472, 32768) in
  let _q16 = gc_put64le(b, 4352, 655360, 32768) in
  let _q17 = gc_put64le(b, 4360, 2156593152, 32768) in
  let _q18 = gc_put64le(b, 4368, 9109504, 0) in
  let _q19 = gc_put64le(b, 4376, 2156494848, 0) in
  let _q20 = gc_put64le(b, 4384, 2147713024, 0) in
  let _q21 = gc_put64le(b, 4392, 2147647488, 0) in
  let _q22 = gc_put64le(b, 4400, 8421376, 0) in
  let _q23 = gc_put64le(b, 4408, 2148171776, 0) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c23(b:int) -> int =
  let _q0 = gc_put64le(b, 4416, 655360, 32768) in
  let _q1 = gc_put64le(b, 4424, 2155970560, 32768) in
  let _q2 = gc_put64le(b, 4432, 2155905024, 0) in
  let _q3 = gc_put64le(b, 4440, 98304, 32768) in
  let _q4 = gc_put64le(b, 4448, 2148007936, 32768) in
  let _q5 = gc_put64le(b, 4456, 16809984, 605756478) in
  let _q6 = gc_put64le(b, 4464, 339150380, 422251011) in
  let _q7 = gc_put64le(b, 4472, 254617895, 34736149) in
  let _q8 = gc_put64le(b, 4480, 931901, 0) in
  let _q9 = gc_put64le(b, 4488, 167772160, 269419796) in
  let _q10 = gc_put64le(b, 4496, 102042369, 201462023) in
  let _q11 = gc_put64le(b, 4504, 302520086, 403574019) in
  let _q12 = gc_put64le(b, 4512, 267017, 0) in
  let _q13 = gc_put64le(b, 4520, 1397161984, 1210929488) in
  let _q14 = gc_put64le(b, 4528, 827731283, 0) in
  let _q15 = gc_put64le(b, 4536, 1214906368, 3847790936) in
  let _q16 = gc_put64le(b, 4544, 2618709515, 1061411385) in
  let _q17 = gc_put64le(b, 4552, 2994572650, 757686294) in
  let _q18 = gc_put64le(b, 4560, 704708554, 1939191822) in
  let _q19 = gc_put64le(b, 4568, 1436748010, 3823257151) in
  let _q20 = gc_put64le(b, 4576, 3138611543, 2573475444) in
  let _q21 = gc_put64le(b, 4584, 2369208524, 1228579629) in
  let _q22 = gc_put64le(b, 4592, 1412168534, 4252687111) in
  let _q23 = gc_put64le(b, 4600, 1397176178, 1610626117) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn x64_c24(b:int) -> int =
  let _q0 = gc_put64le(b, 4608, 782378358, 3514825929) in
  let _q1 = gc_put64le(b, 4616, 3012301716, 1040262023) in
  let _q2 = gc_put64le(b, 4624, 4156412853, 1177386048) in
  let _q3 = gc_put64le(b, 4632, 4293481372, 4070225279) in
  let _q4 = gc_put64le(b, 4640, 1178555811, 1767367650) in
  let _q5 = gc_put64le(b, 4648, 510966547, 1087150436) in
  let _q6 = gc_put64le(b, 4656, 2737671479, 4216736058) in
  let _q7 = gc_put64le(b, 4664, 3674690603, 930282874) in
  let _q8 = gc_put64le(b, 4672, 2575064898, 233886646) in
  let _q9 = gc_put64le(b, 4680, 2170832682, 4124621726) in
  let _q10 = gc_put64le(b, 4688, 1766600466, 3720389510) in
  let _q11 = gc_put64le(b, 4696, 1362368506, 3316157294) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11) & 0;

effect(mmap)
fn gc_build_x64(b:int) -> int =
  let _c0 = x64_c0(b) in
  let _c1 = x64_c1(b) in
  let _c2 = x64_c2(b) in
  let _c3 = x64_c3(b) in
  let _c4 = x64_c4(b) in
  let _c5 = x64_c5(b) in
  let _c6 = x64_c6(b) in
  let _c7 = x64_c7(b) in
  let _c8 = x64_c8(b) in
  let _c9 = x64_c9(b) in
  let _c10 = x64_c10(b) in
  let _c11 = x64_c11(b) in
  let _c12 = x64_c12(b) in
  let _c13 = x64_c13(b) in
  let _c14 = x64_c14(b) in
  let _c15 = x64_c15(b) in
  let _c16 = x64_c16(b) in
  let _c17 = x64_c17(b) in
  let _c18 = x64_c18(b) in
  let _c19 = x64_c19(b) in
  let _c20 = x64_c20(b) in
  let _c21 = x64_c21(b) in
  let _c22 = x64_c22(b) in
  let _c23 = x64_c23(b) in
  let _c24 = x64_c24(b) in
  4714 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _c18 + _c19 + _c20 + _c21 + _c22 + _c23 + _c24) & 0);

effect(mmap)
fn a64_c0(b:int) -> int =
  let _q0 = gc_put64le(b, 0, 1179403647, 65794) in
  let _q1 = gc_put64le(b, 16, 11993090, 1) in
  let _q2 = gc_put64le(b, 24, 4194424, 0) in
  let _q3 = gc_put64le(b, 32, 64, 0) in
  let _q4 = gc_put64le(b, 48, 0, 3670080) in
  let _q5 = gc_put64le(b, 56, 1, 0) in
  let _q6 = gc_put64le(b, 64, 1, 5) in
  let _q7 = gc_put64le(b, 80, 4194304, 0) in
  let _q8 = gc_put64le(b, 88, 4194304, 0) in
  let _q9 = gc_put64le(b, 96, 4340, 0) in
  let _q10 = gc_put64le(b, 104, 4340, 0) in
  let _q11 = gc_put64le(b, 112, 65536, 0) in
  let _q12 = gc_put64le(b, 120, 3531603968, 3533701153) in
  let _q13 = gc_put64le(b, 128, 3531604066, 3531605059) in
  let _q14 = gc_put64le(b, 136, 2457862148, 3531603973) in
  let _q15 = gc_put64le(b, 144, 3531611080, 3556769793) in
  let _q16 = gc_put64le(b, 152, 2852127731, 268465364) in
  let _q17 = gc_put64le(b, 160, 2432696928, 2433041025) in
  let _q18 = gc_put64le(b, 168, 3531607234, 2483028106) in
  let _q19 = gc_put64le(b, 176, 1384123605, 1384120342) in
  let _q20 = gc_put64le(b, 184, 1895830239, 1409286241) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20) & 0;

effect(mmap)
fn a64_c1(b:int) -> int =
  let _q0 = gc_put64le(b, 192, 1384123136, 956301920) in
  let _q1 = gc_put64le(b, 200, 1895831263, 1409286241) in
  let _q2 = gc_put64le(b, 208, 1384120352, 956306016) in
  let _q3 = gc_put64le(b, 216, 1895930559, 1409286242) in
  let _q4 = gc_put64le(b, 224, 3531605344, 335544442) in
  let _q5 = gc_put64le(b, 232, 3107979872, 1384802529) in
  let _q6 = gc_put64le(b, 240, 1923516577, 1795227679) in
  let _q7 = gc_put64le(b, 248, 1409286240, 3531605376) in
  let _q8 = gc_put64le(b, 256, 335544435, 960500320) in
  let _q9 = gc_put64le(b, 264, 1895825439, 1409286240) in
  let _q10 = gc_put64le(b, 272, 3531605408, 335544430) in
  let _q11 = gc_put64le(b, 280, 960501344, 1895923743) in
  let _q12 = gc_put64le(b, 288, 1409286240, 3531605344) in
  let _q13 = gc_put64le(b, 296, 335544425, 1895828191) in
  let _q14 = gc_put64le(b, 304, 1409286305, 960535136) in
  let _q15 = gc_put64le(b, 312, 1384120353, 1241579520) in
  let _q16 = gc_put64le(b, 320, 956340832, 1384120324) in
  let _q17 = gc_put64le(b, 328, 3531603971, 2432735845) in
  let _q18 = gc_put64le(b, 336, 2433008262, 4043341951) in
  let _q19 = gc_put64le(b, 344, 1409286370, 946038944) in
  let _q20 = gc_put64le(b, 352, 946038977, 1241579520) in
  let _q21 = gc_put64le(b, 360, 704643204, 2432697443) in
  let _q22 = gc_put64le(b, 368, 402653177, 1895825567) in
  let _q23 = gc_put64le(b, 376, 1409286240, 3531605312) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c2(b:int) -> int =
  let _q0 = gc_put64le(b, 384, 335544403, 2433614432) in
  let _q1 = gc_put64le(b, 392, 2432959105, 3531604290) in
  let _q2 = gc_put64le(b, 400, 2483028049, 1895827167) in
  let _q3 = gc_put64le(b, 408, 1409286369, 2433624672) in
  let _q4 = gc_put64le(b, 416, 2432975489, 3531604994) in
  let _q5 = gc_put64le(b, 424, 2483028043, 3531605303) in
  let _q6 = gc_put64le(b, 432, 335544326, 2433624672) in
  let _q7 = gc_put64le(b, 440, 2432703073, 3531604994) in
  let _q8 = gc_put64le(b, 448, 2483028037, 3531603991) in
  let _q9 = gc_put64le(b, 456, 2433657440, 2432735841) in
  let _q10 = gc_put64le(b, 464, 3531606018, 2483028032) in
  let _q11 = gc_put64le(b, 472, 2432959072, 3531603969) in
  let _q12 = gc_put64le(b, 480, 3531610370, 2483028036) in
  let _q13 = gc_put64le(b, 488, 2432959072, 2433614433) in
  let _q14 = gc_put64le(b, 496, 3531607362, 2483028024) in
  let _q15 = gc_put64le(b, 504, 1384121312, 956672608) in
  let _q16 = gc_put64le(b, 512, 1384124416, 956702304) in
  let _q17 = gc_put64le(b, 520, 2483028034, 2433745504) in
  let _q18 = gc_put64le(b, 528, 2432959073, 3531605378) in
  let _q19 = gc_put64le(b, 536, 2483028015, 1384120320) in
  let _q20 = gc_put64le(b, 544, 2433942113, 2483028139) in
  let _q21 = gc_put64le(b, 552, 1384120352, 2434007649) in
  let _q22 = gc_put64le(b, 560, 2483028136, 3531603971) in
  let _q23 = gc_put64le(b, 568, 2432768612, 2434007653) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c3(b:int) -> int =
  let _q0 = gc_put64le(b, 576, 2434171494, 4043341951) in
  let _q1 = gc_put64le(b, 584, 1409286370, 946038912) in
  let _q2 = gc_put64le(b, 592, 946038945, 1241579520) in
  let _q3 = gc_put64le(b, 600, 941844672, 2432697443) in
  let _q4 = gc_put64le(b, 608, 402653177, 1384802528) in
  let _q5 = gc_put64le(b, 616, 1923516576, 3104129632) in
  let _q6 = gc_put64le(b, 624, 2434077280, 2432735841) in
  let _q7 = gc_put64le(b, 632, 3531604482, 2483027990) in
  let _q8 = gc_put64le(b, 640, 3531603968, 3104134752) in
  let _q9 = gc_put64le(b, 648, 3104135776, 3104136800) in
  let _q10 = gc_put64le(b, 656, 2434105952, 2434171489) in
  let _q11 = gc_put64le(b, 664, 3531604994, 2483027982) in
  let _q12 = gc_put64le(b, 672, 3531604608, 4177707616) in
  let _q13 = gc_put64le(b, 680, 3531604992, 4177708640) in
  let _q14 = gc_put64le(b, 688, 2483028407, 3531604000) in
  let _q15 = gc_put64le(b, 696, 2434171489, 3531605506) in
  let _q16 = gc_put64le(b, 704, 3531606024, 3556769793) in
  let _q17 = gc_put64le(b, 712, 2853635040, 3531606952) in
  let _q18 = gc_put64le(b, 720, 3556769793, 3531603971) in
  let _q19 = gc_put64le(b, 728, 3942776959, 1409286306) in
  let _q20 = gc_put64le(b, 736, 946038820, 941844484) in
  let _q21 = gc_put64le(b, 744, 2432697443, 402653179) in
  let _q22 = gc_put64le(b, 752, 3596551104, 3531603971) in
  let _q23 = gc_put64le(b, 760, 3942776959, 1409286274) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c4(b:int) -> int =
  let _q0 = gc_put64le(b, 768, 941844481, 2432697443) in
  let _q1 = gc_put64le(b, 776, 402653180, 3596551104) in
  let _q2 = gc_put64le(b, 784, 2847898621, 2432959081) in
  let _q3 = gc_put64le(b, 792, 2433221226, 2433286763) in
  let _q4 = gc_put64le(b, 800, 2433352300, 2432696973) in
  let _q5 = gc_put64le(b, 808, 2432893582, 2432926351) in
  let _q6 = gc_put64le(b, 816, 3531603984, 4043334175) in
  let _q7 = gc_put64le(b, 824, 1409289346, 3531603969) in
  let _q8 = gc_put64le(b, 832, 4043314239, 1409286690) in
  let _q9 = gc_put64le(b, 840, 4167137568, 2432701475) in
  let _q10 = gc_put64le(b, 848, 4167268644, 3389259776) in
  let _q11 = gc_put64le(b, 856, 2432706595, 4167268644) in
  let _q12 = gc_put64le(b, 864, 3389259776, 2432711715) in
  let _q13 = gc_put64le(b, 872, 4167268644, 3389259776) in
  let _q14 = gc_put64le(b, 880, 2432716835, 4167268644) in
  let _q15 = gc_put64le(b, 888, 3389259776, 4162943296) in
  let _q16 = gc_put64le(b, 896, 2432697377, 402653167) in
  let _q17 = gc_put64le(b, 904, 3531603969, 4043314239) in
  let _q18 = gc_put64le(b, 912, 1409286658, 2432700451) in
  let _q19 = gc_put64le(b, 920, 4043314303, 1409286211) in
  let _q20 = gc_put64le(b, 928, 3506443363, 4167268676) in
  let _q21 = gc_put64le(b, 936, 2432697379, 4043314303) in
  let _q22 = gc_put64le(b, 944, 1409286211, 3531603971) in
  let _q23 = gc_put64le(b, 952, 4167268677, 2479226021) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c5(b:int) -> int =
  let _q0 = gc_put64le(b, 960, 3389325444, 4162943332) in
  let _q1 = gc_put64le(b, 968, 2432697377, 402653168) in
  let _q2 = gc_put64le(b, 976, 3531603970, 4043314271) in
  let _q3 = gc_put64le(b, 984, 1409286594, 2332166215) in
  let _q4 = gc_put64le(b, 992, 3531603969, 4043314239) in
  let _q5 = gc_put64le(b, 1000, 1409286402, 2332098787) in
  let _q6 = gc_put64le(b, 1008, 4167268644, 4167137637) in
  let _q7 = gc_put64le(b, 1016, 3389325444, 4163074340) in
  let _q8 = gc_put64le(b, 1024, 2432697377, 402653176) in
  let _q9 = gc_put64le(b, 1032, 2432697410, 402653170) in
  let _q10 = gc_put64le(b, 1040, 3531603971, 4043334783) in
  let _q11 = gc_put64le(b, 1048, 1409286466, 4167268644) in
  let _q12 = gc_put64le(b, 1056, 946039237, 3531606022) in
  let _q13 = gc_put64le(b, 1064, 3406102725, 2596613252) in
  let _q14 = gc_put64le(b, 1072, 946039270, 4163271044) in
  let _q15 = gc_put64le(b, 1080, 2432697443, 402653174) in
  let _q16 = gc_put64le(b, 1088, 3531603970, 4043314271) in
  let _q17 = gc_put64le(b, 1096, 1409286978, 2332166215) in
  let _q18 = gc_put64le(b, 1104, 3531603969, 4043314239) in
  let _q19 = gc_put64le(b, 1112, 1409286786, 2432697379) in
  let _q20 = gc_put64le(b, 1120, 4043314303, 1409286211) in
  let _q21 = gc_put64le(b, 1128, 3531603971, 2432698404) in
  let _q22 = gc_put64le(b, 1136, 4043314335, 1409286211) in
  let _q23 = gc_put64le(b, 1144, 3506443396, 2332229859) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c6(b:int) -> int =
  let _q0 = gc_put64le(b, 1152, 2332295396, 2332098789) in
  let _q1 = gc_put64le(b, 1160, 4167268742, 4167334280) in
  let _q2 = gc_put64le(b, 1168, 2317746438, 4167399816) in
  let _q3 = gc_put64le(b, 1176, 3389522118, 4163205414) in
  let _q4 = gc_put64le(b, 1184, 2432697377, 402653164) in
  let _q5 = gc_put64le(b, 1192, 2432697410, 402653158) in
  let _q6 = gc_put64le(b, 1200, 4181721380, 4168120741) in
  let _q7 = gc_put64le(b, 1208, 3389325444, 4177527076) in
  let _q8 = gc_put64le(b, 1216, 2432697872, 402653084) in
  let _q9 = gc_put64le(b, 1224, 2831252477, 3596551104) in
  let _q10 = gc_put64le(b, 1232, 2847898621, 2847893496) in
  let _q11 = gc_put64le(b, 1240, 704644088, 2852193273) in
  let _q12 = gc_put64le(b, 1248, 1385106592, 1923886592) in
  let _q13 = gc_put64le(b, 1256, 3104064096, 1384943040) in
  let _q14 = gc_put64le(b, 1264, 1923507200, 3104065120) in
  let _q15 = gc_put64le(b, 1272, 1384490560, 1924082752) in
  let _q16 = gc_put64le(b, 1280, 3104066144, 1384951424) in
  let _q17 = gc_put64le(b, 1288, 1923965952, 3104067168) in
  let _q18 = gc_put64le(b, 1296, 2433827424, 2433745505) in
  let _q19 = gc_put64le(b, 1304, 3531604994, 2550136686) in
  let _q20 = gc_put64le(b, 1312, 3104076408, 2433864288) in
  let _q21 = gc_put64le(b, 1320, 2433778273, 3531604354) in
  let _q22 = gc_put64le(b, 1328, 2550136681, 2433876576) in
  let _q23 = gc_put64le(b, 1336, 2433811041, 3531606018) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c7(b:int) -> int =
  let _q0 = gc_put64le(b, 1344, 2550136677, 2433876585) in
  let _q1 = gc_put64le(b, 1352, 3531604298, 3107979552) in
  let _q2 = gc_put64le(b, 1360, 3107983649, 184614912) in
  let _q3 = gc_put64le(b, 1368, 3103785248, 3107991841) in
  let _q4 = gc_put64le(b, 1376, 1241514017, 327237665) in
  let _q5 = gc_put64le(b, 1384, 3103797537, 3107987744) in
  let _q6 = gc_put64le(b, 1392, 3107991841, 184614912) in
  let _q7 = gc_put64le(b, 1400, 3103793440, 3107983649) in
  let _q8 = gc_put64le(b, 1408, 1241514017, 327241761) in
  let _q9 = gc_put64le(b, 1416, 3103789345, 3107979552) in
  let _q10 = gc_put64le(b, 1424, 3107983649, 184614912) in
  let _q11 = gc_put64le(b, 1432, 3103785248, 3107991841) in
  let _q12 = gc_put64le(b, 1440, 1241514017, 327245857) in
  let _q13 = gc_put64le(b, 1448, 3103797537, 3107987744) in
  let _q14 = gc_put64le(b, 1456, 3107991841, 184614912) in
  let _q15 = gc_put64le(b, 1464, 3103793440, 3107983649) in
  let _q16 = gc_put64le(b, 1472, 1241514017, 327246881) in
  let _q17 = gc_put64le(b, 1480, 3103789345, 3107980576) in
  let _q18 = gc_put64le(b, 1488, 3107984673, 184614912) in
  let _q19 = gc_put64le(b, 1496, 3103786272, 3107992865) in
  let _q20 = gc_put64le(b, 1504, 1241514017, 327237665) in
  let _q21 = gc_put64le(b, 1512, 3103798561, 3107988768) in
  let _q22 = gc_put64le(b, 1520, 3107992865, 184614912) in
  let _q23 = gc_put64le(b, 1528, 3103794464, 3107984673) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c8(b:int) -> int =
  let _q0 = gc_put64le(b, 1536, 1241514017, 327241761) in
  let _q1 = gc_put64le(b, 1544, 3103790369, 3107980576) in
  let _q2 = gc_put64le(b, 1552, 3107984673, 184614912) in
  let _q3 = gc_put64le(b, 1560, 3103786272, 3107992865) in
  let _q4 = gc_put64le(b, 1568, 1241514017, 327245857) in
  let _q5 = gc_put64le(b, 1576, 3103798561, 3107988768) in
  let _q6 = gc_put64le(b, 1584, 3107992865, 184614912) in
  let _q7 = gc_put64le(b, 1592, 3103794464, 3107984673) in
  let _q8 = gc_put64le(b, 1600, 1241514017, 327246881) in
  let _q9 = gc_put64le(b, 1608, 3103790369, 3107981600) in
  let _q10 = gc_put64le(b, 1616, 3107985697, 184614912) in
  let _q11 = gc_put64le(b, 1624, 3103787296, 3107993889) in
  let _q12 = gc_put64le(b, 1632, 1241514017, 327237665) in
  let _q13 = gc_put64le(b, 1640, 3103799585, 3107989792) in
  let _q14 = gc_put64le(b, 1648, 3107993889, 184614912) in
  let _q15 = gc_put64le(b, 1656, 3103795488, 3107985697) in
  let _q16 = gc_put64le(b, 1664, 1241514017, 327241761) in
  let _q17 = gc_put64le(b, 1672, 3103791393, 3107981600) in
  let _q18 = gc_put64le(b, 1680, 3107985697, 184614912) in
  let _q19 = gc_put64le(b, 1688, 3103787296, 3107993889) in
  let _q20 = gc_put64le(b, 1696, 1241514017, 327245857) in
  let _q21 = gc_put64le(b, 1704, 3103799585, 3107989792) in
  let _q22 = gc_put64le(b, 1712, 3107993889, 184614912) in
  let _q23 = gc_put64le(b, 1720, 3103795488, 3107985697) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c9(b:int) -> int =
  let _q0 = gc_put64le(b, 1728, 1241514017, 327246881) in
  let _q1 = gc_put64le(b, 1736, 3103791393, 3107982624) in
  let _q2 = gc_put64le(b, 1744, 3107986721, 184614912) in
  let _q3 = gc_put64le(b, 1752, 3103788320, 3107994913) in
  let _q4 = gc_put64le(b, 1760, 1241514017, 327237665) in
  let _q5 = gc_put64le(b, 1768, 3103800609, 3107990816) in
  let _q6 = gc_put64le(b, 1776, 3107994913, 184614912) in
  let _q7 = gc_put64le(b, 1784, 3103796512, 3107986721) in
  let _q8 = gc_put64le(b, 1792, 1241514017, 327241761) in
  let _q9 = gc_put64le(b, 1800, 3103792417, 3107982624) in
  let _q10 = gc_put64le(b, 1808, 3107986721, 184614912) in
  let _q11 = gc_put64le(b, 1816, 3103788320, 3107994913) in
  let _q12 = gc_put64le(b, 1824, 1241514017, 327245857) in
  let _q13 = gc_put64le(b, 1832, 3103800609, 3107990816) in
  let _q14 = gc_put64le(b, 1840, 3107994913, 184614912) in
  let _q15 = gc_put64le(b, 1848, 3103796512, 3107986721) in
  let _q16 = gc_put64le(b, 1856, 1241514017, 327246881) in
  let _q17 = gc_put64le(b, 1864, 3103792417, 3107979552) in
  let _q18 = gc_put64le(b, 1872, 3107984673, 184614912) in
  let _q19 = gc_put64le(b, 1880, 3103785248, 3107994913) in
  let _q20 = gc_put64le(b, 1888, 1241514017, 327237665) in
  let _q21 = gc_put64le(b, 1896, 3103800609, 3107989792) in
  let _q22 = gc_put64le(b, 1904, 3107994913, 184614912) in
  let _q23 = gc_put64le(b, 1912, 3103795488, 3107984673) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c10(b:int) -> int =
  let _q0 = gc_put64le(b, 1920, 1241514017, 327241761) in
  let _q1 = gc_put64le(b, 1928, 3103790369, 3107979552) in
  let _q2 = gc_put64le(b, 1936, 3107984673, 184614912) in
  let _q3 = gc_put64le(b, 1944, 3103785248, 3107994913) in
  let _q4 = gc_put64le(b, 1952, 1241514017, 327245857) in
  let _q5 = gc_put64le(b, 1960, 3103800609, 3107989792) in
  let _q6 = gc_put64le(b, 1968, 3107994913, 184614912) in
  let _q7 = gc_put64le(b, 1976, 3103795488, 3107984673) in
  let _q8 = gc_put64le(b, 1984, 1241514017, 327246881) in
  let _q9 = gc_put64le(b, 1992, 3103790369, 3107980576) in
  let _q10 = gc_put64le(b, 2000, 3107985697, 184614912) in
  let _q11 = gc_put64le(b, 2008, 3103786272, 3107991841) in
  let _q12 = gc_put64le(b, 2016, 1241514017, 327237665) in
  let _q13 = gc_put64le(b, 2024, 3103797537, 3107990816) in
  let _q14 = gc_put64le(b, 2032, 3107991841, 184614912) in
  let _q15 = gc_put64le(b, 2040, 3103796512, 3107985697) in
  let _q16 = gc_put64le(b, 2048, 1241514017, 327241761) in
  let _q17 = gc_put64le(b, 2056, 3103791393, 3107980576) in
  let _q18 = gc_put64le(b, 2064, 3107985697, 184614912) in
  let _q19 = gc_put64le(b, 2072, 3103786272, 3107991841) in
  let _q20 = gc_put64le(b, 2080, 1241514017, 327245857) in
  let _q21 = gc_put64le(b, 2088, 3103797537, 3107990816) in
  let _q22 = gc_put64le(b, 2096, 3107991841, 184614912) in
  let _q23 = gc_put64le(b, 2104, 3103796512, 3107985697) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c11(b:int) -> int =
  let _q0 = gc_put64le(b, 2112, 1241514017, 327246881) in
  let _q1 = gc_put64le(b, 2120, 3103791393, 3107981600) in
  let _q2 = gc_put64le(b, 2128, 3107986721, 184614912) in
  let _q3 = gc_put64le(b, 2136, 3103787296, 3107992865) in
  let _q4 = gc_put64le(b, 2144, 1241514017, 327237665) in
  let _q5 = gc_put64le(b, 2152, 3103798561, 3107987744) in
  let _q6 = gc_put64le(b, 2160, 3107992865, 184614912) in
  let _q7 = gc_put64le(b, 2168, 3103793440, 3107986721) in
  let _q8 = gc_put64le(b, 2176, 1241514017, 327241761) in
  let _q9 = gc_put64le(b, 2184, 3103792417, 3107981600) in
  let _q10 = gc_put64le(b, 2192, 3107986721, 184614912) in
  let _q11 = gc_put64le(b, 2200, 3103787296, 3107992865) in
  let _q12 = gc_put64le(b, 2208, 1241514017, 327245857) in
  let _q13 = gc_put64le(b, 2216, 3103798561, 3107987744) in
  let _q14 = gc_put64le(b, 2224, 3107992865, 184614912) in
  let _q15 = gc_put64le(b, 2232, 3103793440, 3107986721) in
  let _q16 = gc_put64le(b, 2240, 1241514017, 327246881) in
  let _q17 = gc_put64le(b, 2248, 3103792417, 3107982624) in
  let _q18 = gc_put64le(b, 2256, 3107983649, 184614912) in
  let _q19 = gc_put64le(b, 2264, 3103788320, 3107993889) in
  let _q20 = gc_put64le(b, 2272, 1241514017, 327237665) in
  let _q21 = gc_put64le(b, 2280, 3103799585, 3107988768) in
  let _q22 = gc_put64le(b, 2288, 3107993889, 184614912) in
  let _q23 = gc_put64le(b, 2296, 3103794464, 3107983649) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c12(b:int) -> int =
  let _q0 = gc_put64le(b, 2304, 1241514017, 327241761) in
  let _q1 = gc_put64le(b, 2312, 3103789345, 3107982624) in
  let _q2 = gc_put64le(b, 2320, 3107983649, 184614912) in
  let _q3 = gc_put64le(b, 2328, 3103788320, 3107993889) in
  let _q4 = gc_put64le(b, 2336, 1241514017, 327245857) in
  let _q5 = gc_put64le(b, 2344, 3103799585, 3107988768) in
  let _q6 = gc_put64le(b, 2352, 3107993889, 184614912) in
  let _q7 = gc_put64le(b, 2360, 3103794464, 3107983649) in
  let _q8 = gc_put64le(b, 2368, 1241514017, 327246881) in
  let _q9 = gc_put64le(b, 2376, 3103789345, 3506439498) in
  let _q10 = gc_put64le(b, 2384, 4043309407, 1426055105) in
  let _q11 = gc_put64le(b, 2392, 2433811051, 3531603971) in
  let _q12 = gc_put64le(b, 2400, 4043325567, 1409286370) in
  let _q13 = gc_put64le(b, 2408, 3093526816, 3093526881) in
  let _q14 = gc_put64le(b, 2416, 184614912, 3089333024) in
  let _q15 = gc_put64le(b, 2424, 2432697443, 402653177) in
  let _q16 = gc_put64le(b, 2432, 2831247352, 2831252477) in
  let _q17 = gc_put64le(b, 2440, 3596551104, 2847898621) in
  let _q18 = gc_put64le(b, 2448, 3533701105, 4070604785) in
  let _q19 = gc_put64le(b, 2456, 3108291168, 1386217444) in
  let _q20 = gc_put64le(b, 2464, 1923219428, 168034304) in
  let _q21 = gc_put64le(b, 2472, 3108292193, 1386217348) in
  let _q22 = gc_put64le(b, 2480, 1923219428, 168034337) in
  let _q23 = gc_put64le(b, 2488, 3108293218, 168034370) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c13(b:int) -> int =
  let _q0 = gc_put64le(b, 2496, 3108294243, 168034403) in
  let _q1 = gc_put64le(b, 2504, 2316369924, 4177724004) in
  let _q2 = gc_put64le(b, 2512, 3545955332, 3548046373) in
  let _q3 = gc_put64le(b, 2520, 2852454532, 2316370052) in
  let _q4 = gc_put64le(b, 2528, 4177725028, 3545562148) in
  let _q5 = gc_put64le(b, 2536, 3547647045, 2852454532) in
  let _q6 = gc_put64le(b, 2544, 2316370052, 4177726052) in
  let _q7 = gc_put64le(b, 2552, 3545168964, 3547247717) in
  let _q8 = gc_put64le(b, 2560, 2852454532, 2316370052) in
  let _q9 = gc_put64le(b, 2568, 4177727076, 3544775780) in
  let _q10 = gc_put64le(b, 2576, 2316370052, 4177728100) in
  let _q11 = gc_put64le(b, 2584, 3531604134, 4181919332) in
  let _q12 = gc_put64le(b, 2592, 2600893572, 4177732196) in
  let _q13 = gc_put64le(b, 2600, 4181920356, 2600893572) in
  let _q14 = gc_put64le(b, 2608, 4177733220, 4181921380) in
  let _q15 = gc_put64le(b, 2616, 2600893572, 4177734244) in
  let _q16 = gc_put64le(b, 2624, 4181922404, 2600893572) in
  let _q17 = gc_put64le(b, 2632, 4177735268, 3531603972) in
  let _q18 = gc_put64le(b, 2640, 4177740388, 4177741412) in
  let _q19 = gc_put64le(b, 2648, 4177742436, 4177743460) in
  let _q20 = gc_put64le(b, 2656, 4177744484, 3531603984) in
  let _q21 = gc_put64le(b, 2664, 4043391519, 1409291522) in
  let _q22 = gc_put64le(b, 2672, 2434073193, 2333081897) in
  let _q23 = gc_put64le(b, 2680, 3107979552, 3107980577) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c14(b:int) -> int =
  let _q0 = gc_put64le(b, 2688, 3107981602, 3107982627) in
  let _q1 = gc_put64le(b, 2696, 4181934692, 2316369925) in
  let _q2 = gc_put64le(b, 2704, 2332360836, 4177740388) in
  let _q3 = gc_put64le(b, 2712, 4181935716, 3545955333) in
  let _q4 = gc_put64le(b, 2720, 3548046375, 2852585637) in
  let _q5 = gc_put64le(b, 2728, 2316370085, 2332360836) in
  let _q6 = gc_put64le(b, 2736, 4177741412, 4181936740) in
  let _q7 = gc_put64le(b, 2744, 3545562149, 3547647047) in
  let _q8 = gc_put64le(b, 2752, 2852585637, 2316370085) in
  let _q9 = gc_put64le(b, 2760, 2332360836, 4177742436) in
  let _q10 = gc_put64le(b, 2768, 4181937764, 3545168965) in
  let _q11 = gc_put64le(b, 2776, 3547247719, 2852585637) in
  let _q12 = gc_put64le(b, 2784, 2316370085, 2332360836) in
  let _q13 = gc_put64le(b, 2792, 4177743460, 4181938788) in
  let _q14 = gc_put64le(b, 2800, 3544775781, 3533709319) in
  let _q15 = gc_put64le(b, 2808, 2852585637, 2332360836) in
  let _q16 = gc_put64le(b, 2816, 4177744484, 3531603976) in
  let _q17 = gc_put64le(b, 2824, 4181934692, 4181918309) in
  let _q18 = gc_put64le(b, 2832, 2600804488, 4181935716) in
  let _q19 = gc_put64le(b, 2840, 4181929573, 2600804488) in
  let _q20 = gc_put64le(b, 2848, 4181936740, 4181928549) in
  let _q21 = gc_put64le(b, 2856, 2600804488, 4181937764) in
  let _q22 = gc_put64le(b, 2864, 4181927525, 2600804488) in
  let _q23 = gc_put64le(b, 2872, 4181938788, 4181926501) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c15(b:int) -> int =
  let _q0 = gc_put64le(b, 2880, 2600804488, 4177748584) in
  let _q1 = gc_put64le(b, 2888, 3531603976, 4181934692) in
  let _q2 = gc_put64le(b, 2896, 4181919333, 2600804488) in
  let _q3 = gc_put64le(b, 2904, 4181935716, 4181918309) in
  let _q4 = gc_put64le(b, 2912, 2600804488, 4181936740) in
  let _q5 = gc_put64le(b, 2920, 4181929573, 2600804488) in
  let _q6 = gc_put64le(b, 2928, 4181937764, 4181928549) in
  let _q7 = gc_put64le(b, 2936, 2600804488, 4181938788) in
  let _q8 = gc_put64le(b, 2944, 4181927525, 2600804488) in
  let _q9 = gc_put64le(b, 2952, 4177749608, 3531603976) in
  let _q10 = gc_put64le(b, 2960, 4181934692, 4181920357) in
  let _q11 = gc_put64le(b, 2968, 2600804488, 4181935716) in
  let _q12 = gc_put64le(b, 2976, 4181919333, 2600804488) in
  let _q13 = gc_put64le(b, 2984, 4181936740, 4181918309) in
  let _q14 = gc_put64le(b, 2992, 2600804488, 4181937764) in
  let _q15 = gc_put64le(b, 3000, 4181929573, 2600804488) in
  let _q16 = gc_put64le(b, 3008, 4181938788, 4181928549) in
  let _q17 = gc_put64le(b, 3016, 2600804488, 4177750632) in
  let _q18 = gc_put64le(b, 3024, 3531603976, 4181934692) in
  let _q19 = gc_put64le(b, 3032, 4181921381, 2600804488) in
  let _q20 = gc_put64le(b, 3040, 4181935716, 4181920357) in
  let _q21 = gc_put64le(b, 3048, 2600804488, 4181936740) in
  let _q22 = gc_put64le(b, 3056, 4181919333, 2600804488) in
  let _q23 = gc_put64le(b, 3064, 4181937764, 4181918309) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c16(b:int) -> int =
  let _q0 = gc_put64le(b, 3072, 2600804488, 4181938788) in
  let _q1 = gc_put64le(b, 3080, 4181929573, 2600804488) in
  let _q2 = gc_put64le(b, 3088, 4177751656, 3531603976) in
  let _q3 = gc_put64le(b, 3096, 4181934692, 4181922405) in
  let _q4 = gc_put64le(b, 3104, 2600804488, 4181935716) in
  let _q5 = gc_put64le(b, 3112, 4181921381, 2600804488) in
  let _q6 = gc_put64le(b, 3120, 4181936740, 4181920357) in
  let _q7 = gc_put64le(b, 3128, 2600804488, 4181937764) in
  let _q8 = gc_put64le(b, 3136, 4181919333, 2600804488) in
  let _q9 = gc_put64le(b, 3144, 4181938788, 4181918309) in
  let _q10 = gc_put64le(b, 3152, 2600804488, 4177752680) in
  let _q11 = gc_put64le(b, 3160, 4181942884, 3545955461) in
  let _q12 = gc_put64le(b, 3168, 2316370052, 4177740388) in
  let _q13 = gc_put64le(b, 3176, 4181943911, 2332360935) in
  let _q14 = gc_put64le(b, 3184, 4177749607, 4181943908) in
  let _q15 = gc_put64le(b, 3192, 3545955461, 2316370052) in
  let _q16 = gc_put64le(b, 3200, 4177741412, 4181944935) in
  let _q17 = gc_put64le(b, 3208, 2332360935, 4177750631) in
  let _q18 = gc_put64le(b, 3216, 4181944932, 3545955461) in
  let _q19 = gc_put64le(b, 3224, 2316370052, 4177742436) in
  let _q20 = gc_put64le(b, 3232, 4181945959, 2332360935) in
  let _q21 = gc_put64le(b, 3240, 4177751655, 4181945956) in
  let _q22 = gc_put64le(b, 3248, 3545955461, 2316370052) in
  let _q23 = gc_put64le(b, 3256, 4177743460, 4181946983) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c17(b:int) -> int =
  let _q0 = gc_put64le(b, 3264, 2332360935, 4177752679) in
  let _q1 = gc_put64le(b, 3272, 4181946980, 3545955461) in
  let _q2 = gc_put64le(b, 3280, 2316370052, 4177744484) in
  let _q3 = gc_put64le(b, 3288, 2600893605, 4181934695) in
  let _q4 = gc_put64le(b, 3296, 2332360935, 4177740391) in
  let _q5 = gc_put64le(b, 3304, 4181934692, 3545955461) in
  let _q6 = gc_put64le(b, 3312, 2316370052, 4177740388) in
  let _q7 = gc_put64le(b, 3320, 4181935719, 2332360935) in
  let _q8 = gc_put64le(b, 3328, 4177741415, 2432713232) in
  let _q9 = gc_put64le(b, 3336, 402653016, 4181935716) in
  let _q10 = gc_put64le(b, 3344, 3545955461, 2316370052) in
  let _q11 = gc_put64le(b, 3352, 4177741412, 4181936743) in
  let _q12 = gc_put64le(b, 3360, 2332360935, 4177742439) in
  let _q13 = gc_put64le(b, 3368, 4181936740, 3545955461) in
  let _q14 = gc_put64le(b, 3376, 2316370052, 4177742436) in
  let _q15 = gc_put64le(b, 3384, 4181937767, 2332360935) in
  let _q16 = gc_put64le(b, 3392, 4177743463, 4181937764) in
  let _q17 = gc_put64le(b, 3400, 3545955461, 2316370052) in
  let _q18 = gc_put64le(b, 3408, 4177743460, 4181938791) in
  let _q19 = gc_put64le(b, 3416, 2332360935, 4177744487) in
  let _q20 = gc_put64le(b, 3424, 4181938788, 3545955461) in
  let _q21 = gc_put64le(b, 3432, 2316370052, 4177744484) in
  let _q22 = gc_put64le(b, 3440, 2600893605, 4181934695) in
  let _q23 = gc_put64le(b, 3448, 2332360935, 4177740391) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c18(b:int) -> int =
  let _q0 = gc_put64le(b, 3456, 4181934692, 3545955461) in
  let _q1 = gc_put64le(b, 3464, 2316370052, 4177740388) in
  let _q2 = gc_put64le(b, 3472, 4181935719, 2332360935) in
  let _q3 = gc_put64le(b, 3480, 4177741415, 4181934692) in
  let _q4 = gc_put64le(b, 3488, 2432701572, 3545955461) in
  let _q5 = gc_put64le(b, 3496, 2316370052, 4177756772) in
  let _q6 = gc_put64le(b, 3504, 4181935716, 2332360836) in
  let _q7 = gc_put64le(b, 3512, 3545955461, 2316370052) in
  let _q8 = gc_put64le(b, 3520, 4177757796, 4181936740) in
  let _q9 = gc_put64le(b, 3528, 2332360836, 3545955461) in
  let _q10 = gc_put64le(b, 3536, 2316370052, 4177758820) in
  let _q11 = gc_put64le(b, 3544, 4181937764, 2332360836) in
  let _q12 = gc_put64le(b, 3552, 3545955461, 2316370052) in
  let _q13 = gc_put64le(b, 3560, 4177759844, 4181938788) in
  let _q14 = gc_put64le(b, 3568, 2332360836, 3533733895) in
  let _q15 = gc_put64le(b, 3576, 3406233732, 4177760868) in
  let _q16 = gc_put64le(b, 3584, 3548380296, 3506439432) in
  let _q17 = gc_put64le(b, 3592, 4181934692, 4181951077) in
  let _q18 = gc_put64le(b, 3600, 3389259941, 2315780261) in
  let _q19 = gc_put64le(b, 3608, 3389325444, 4177740388) in
  let _q20 = gc_put64le(b, 3616, 4181935716, 4181952101) in
  let _q21 = gc_put64le(b, 3624, 3389259941, 2315780261) in
  let _q22 = gc_put64le(b, 3632, 3389325444, 4177741412) in
  let _q23 = gc_put64le(b, 3640, 4181936740, 4181953125) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c19(b:int) -> int =
  let _q0 = gc_put64le(b, 3648, 3389259941, 2315780261) in
  let _q1 = gc_put64le(b, 3656, 3389325444, 4177742436) in
  let _q2 = gc_put64le(b, 3664, 4181937764, 4181954149) in
  let _q3 = gc_put64le(b, 3672, 3389259941, 2315780261) in
  let _q4 = gc_put64le(b, 3680, 3389325444, 4177743460) in
  let _q5 = gc_put64le(b, 3688, 4181938788, 4181955173) in
  let _q6 = gc_put64le(b, 3696, 3389259941, 2315780261) in
  let _q7 = gc_put64le(b, 3704, 3389325444, 4177744484) in
  let _q8 = gc_put64le(b, 3712, 4181934688, 4181935713) in
  let _q9 = gc_put64le(b, 3720, 4181936738, 4181937763) in
  let _q10 = gc_put64le(b, 3728, 4181938788, 3533701103) in
  let _q11 = gc_put64le(b, 3736, 4072669167, 3546715173) in
  let _q12 = gc_put64le(b, 3744, 2852454409, 2316239145) in
  let _q13 = gc_put64le(b, 3752, 3544644645, 3547114567) in
  let _q14 = gc_put64le(b, 3760, 2852585642, 2316239178) in
  let _q15 = gc_put64le(b, 3768, 3545037893, 3547513959) in
  let _q16 = gc_put64le(b, 3776, 2852585643, 2316239211) in
  let _q17 = gc_put64le(b, 3784, 3545431141, 3547913351) in
  let _q18 = gc_put64le(b, 3792, 2852585644, 2316239244) in
  let _q19 = gc_put64le(b, 3800, 3531603973, 3108295270) in
  let _q20 = gc_put64le(b, 3808, 2332426405, 2332623013) in
  let _q21 = gc_put64le(b, 3816, 3104162405, 3546348709) in
  let _q22 = gc_put64le(b, 3824, 3108296294, 2332426405) in
  let _q23 = gc_put64le(b, 3832, 2332688549, 3104163429) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c20(b:int) -> int =
  let _q0 = gc_put64le(b, 3840, 3546348709, 3108297318) in
  let _q1 = gc_put64le(b, 3848, 2332426405, 2332754085) in
  let _q2 = gc_put64le(b, 3856, 3104164453, 3546348709) in
  let _q3 = gc_put64le(b, 3864, 3108298342, 2332426405) in
  let _q4 = gc_put64le(b, 3872, 2332819621, 3104165477) in
  let _q5 = gc_put64le(b, 3880, 3546348709, 2831252477) in
  let _q6 = gc_put64le(b, 3888, 3596551104, 1) in
  let _q7 = gc_put64le(b, 3896, 0, 32898) in
  let _q8 = gc_put64le(b, 3904, 0, 32906) in
  let _q9 = gc_put64le(b, 3912, 2147483648, 2147516416) in
  let _q10 = gc_put64le(b, 3920, 2147483648, 32907) in
  let _q11 = gc_put64le(b, 3928, 0, 2147483649) in
  let _q12 = gc_put64le(b, 3936, 0, 2147516545) in
  let _q13 = gc_put64le(b, 3944, 2147483648, 32777) in
  let _q14 = gc_put64le(b, 3952, 2147483648, 138) in
  let _q15 = gc_put64le(b, 3960, 0, 136) in
  let _q16 = gc_put64le(b, 3968, 0, 2147516425) in
  let _q17 = gc_put64le(b, 3976, 0, 2147483658) in
  let _q18 = gc_put64le(b, 3984, 0, 2147516555) in
  let _q19 = gc_put64le(b, 3992, 0, 139) in
  let _q20 = gc_put64le(b, 4000, 2147483648, 32905) in
  let _q21 = gc_put64le(b, 4008, 2147483648, 32771) in
  let _q22 = gc_put64le(b, 4016, 2147483648, 32770) in
  let _q23 = gc_put64le(b, 4024, 2147483648, 128) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c21(b:int) -> int =
  let _q0 = gc_put64le(b, 4032, 2147483648, 32778) in
  let _q1 = gc_put64le(b, 4040, 0, 2147483658) in
  let _q2 = gc_put64le(b, 4048, 2147483648, 2147516545) in
  let _q3 = gc_put64le(b, 4056, 2147483648, 32896) in
  let _q4 = gc_put64le(b, 4064, 2147483648, 2147483649) in
  let _q5 = gc_put64le(b, 4072, 0, 2147516424) in
  let _q6 = gc_put64le(b, 4080, 2147483648, 473825536) in
  let _q7 = gc_put64le(b, 4088, 103556123, 167973943) in
  let _q8 = gc_put64le(b, 4096, 690428203, 135597869) in
  let _q9 = gc_put64le(b, 4104, 943522322, 14) in
  let _q10 = gc_put64le(b, 4112, 0, 85199360) in
  let _q11 = gc_put64le(b, 4120, 184619023, 285672981) in
  let _q12 = gc_put64le(b, 4128, 387320834, 218305032) in
  let _q13 = gc_put64le(b, 4136, 319363086, 4) in
  let _q14 = gc_put64le(b, 4144, 0, 1364218695) in
  let _q15 = gc_put64le(b, 4152, 760432685, 12630) in
  let _q16 = gc_put64le(b, 4160, 0, 2706917482) in
  let _q17 = gc_put64le(b, 4168, 1443620184, 3661208598) in
  let _q18 = gc_put64le(b, 4176, 2372550467, 1612100221) in
  let _q19 = gc_put64le(b, 4184, 4291439913, 3087936000) in
  let _q20 = gc_put64le(b, 4192, 149582741, 1178555811) in
  let _q21 = gc_put64le(b, 4200, 1767367650, 510966547) in
  let _q22 = gc_put64le(b, 4208, 1087150436, 2737671479) in
  let _q23 = gc_put64le(b, 4216, 4216736058, 3674690603) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn a64_c22(b:int) -> int =
  let _q0 = gc_put64le(b, 4224, 930282874, 876958535) in
  let _q1 = gc_put64le(b, 4232, 628514816, 4241043106) in
  let _q2 = gc_put64le(b, 4240, 328520063, 596095884) in
  let _q3 = gc_put64le(b, 4248, 3551870465, 2084632509) in
  let _q4 = gc_put64le(b, 4256, 1402750509, 3045064681) in
  let _q5 = gc_put64le(b, 4264, 1436807834, 3823257151) in
  let _q6 = gc_put64le(b, 4272, 3138611543, 2573475444) in
  let _q7 = gc_put64le(b, 4280, 2369208524, 1228579629) in
  let _q8 = gc_put64le(b, 4288, 1412168534, 4252687111) in
  let _q9 = gc_put64le(b, 4296, 1598175090, 3551959420) in
  let _q10 = gc_put64le(b, 4304, 1193938416, 3147727204) in
  let _q11 = gc_put64le(b, 4312, 789771736, 2743494988) in
  let _q12 = gc_put64le(b, 4320, 402316736, 2339262772) in
  let _q13 = gc_put64le(b, 4328, 50600, 0) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13) & 0;

effect(mmap)
fn gc_build_a64(b:int) -> int =
  let _c0 = a64_c0(b) in
  let _c1 = a64_c1(b) in
  let _c2 = a64_c2(b) in
  let _c3 = a64_c3(b) in
  let _c4 = a64_c4(b) in
  let _c5 = a64_c5(b) in
  let _c6 = a64_c6(b) in
  let _c7 = a64_c7(b) in
  let _c8 = a64_c8(b) in
  let _c9 = a64_c9(b) in
  let _c10 = a64_c10(b) in
  let _c11 = a64_c11(b) in
  let _c12 = a64_c12(b) in
  let _c13 = a64_c13(b) in
  let _c14 = a64_c14(b) in
  let _c15 = a64_c15(b) in
  let _c16 = a64_c16(b) in
  let _c17 = a64_c17(b) in
  let _c18 = a64_c18(b) in
  let _c19 = a64_c19(b) in
  let _c20 = a64_c20(b) in
  let _c21 = a64_c21(b) in
  let _c22 = a64_c22(b) in
  4340 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16 + _c17 + _c18 + _c19 + _c20 + _c21 + _c22) & 0);

effect(mmap)
fn w32_c0(b:int) -> int =
  let _q0 = gc_put64le(b, 0, 1836278016, 1) in
  let _q1 = gc_put64le(b, 8, 1610948353, 56623104) in
  let _q2 = gc_put64le(b, 16, 8355711, 2139030880) in
  let _q3 = gc_put64le(b, 24, 8355711, 2139030112) in
  let _q4 = gc_put64le(b, 32, 2130993152, 25132927) in
  let _q5 = gc_put64le(b, 40, 101122943, 50462721) in
  let _q6 = gc_put64le(b, 48, 50660352, 117506049) in
  let _q7 = gc_put64le(b, 56, 1829110302, 1919905125) in
  let _q8 = gc_put64le(b, 64, 285213305, 1936224624) in
  let _q9 = gc_put64le(b, 72, 1634887263, 1985963373) in
  let _q10 = gc_put64le(b, 80, 1718186597, 168099961) in
  let _q11 = gc_put64le(b, 88, 772150723, 1098842369) in
  let _q12 = gc_put64le(b, 96, 33759488, 541066048) in
  let _q13 = gc_put64le(b, 104, 1308762115, 2097421) in
  let _q14 = gc_put64le(b, 112, 543818528, 1778589697) in
  let _q15 = gc_put64le(b, 120, 973078573, 52428800) in
  let _q16 = gc_put64le(b, 128, 560595265, 184552451) in
  let _q17 = gc_put64le(b, 136, 78842635, 1098843905) in
  let _q18 = gc_put64le(b, 144, 33562880, 541066048) in
  let _q19 = gc_put64le(b, 152, 1310212352, 4260109) in
  let _q20 = gc_put64le(b, 160, 1073873185, 18890755) in
  let _q21 = gc_put64le(b, 168, 223216961, 1090592769) in
  let _q22 = gc_put64le(b, 176, 2151773187, 18901538) in
  let _q23 = gc_put64le(b, 184, 695468865, 539000835) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c1(b:int) -> int =
  let _q0 = gc_put64le(b, 192, 1778729217, 695468865) in
  let _q1 = gc_put64le(b, 200, 2233499651, 172032288) in
  let _q2 = gc_put64le(b, 208, 1946370410, 545260329) in
  let _q3 = gc_put64le(b, 216, 1090592901, 54618639) in
  let _q4 = gc_put64le(b, 224, 2147690868, 18908448) in
  let _q5 = gc_put64le(b, 232, 1097471041, 53048323) in
  let _q6 = gc_put64le(b, 240, 931471488, 18874371) in
  let _q7 = gc_put64le(b, 248, 560595265, 184552449) in
  let _q8 = gc_put64le(b, 256, 553664779, 54526465) in
  let _q9 = gc_put64le(b, 264, 1090592832, 17649157) in
  let _q10 = gc_put64le(b, 272, 71368992, 537141610) in
  let _q11 = gc_put64le(b, 280, 1308967172, 69222404) in
  let _q12 = gc_put64le(b, 288, 560661825, 18877188) in
  let _q13 = gc_put64le(b, 296, 560595265, 1090854917) in
  let _q14 = gc_put64le(b, 304, 1074023941, 86048833) in
  let _q15 = gc_put64le(b, 312, 1090592779, 3225515011) in
  let _q16 = gc_put64le(b, 320, 69233186, 695468865) in
  let _q17 = gc_put64le(b, 328, 539131907, 1946370309) in
  let _q18 = gc_put64le(b, 336, 578814761, 2240348482) in
  let _q19 = gc_put64le(b, 344, 536871735, 1778467073) in
  let _q20 = gc_put64le(b, 352, 786721, 4262667) in
  let _q21 = gc_put64le(b, 360, 1073873441, 35667971) in
  let _q22 = gc_put64le(b, 368, 223216961, 553664769) in
  let _q23 = gc_put64le(b, 376, 54526465, 1090592832) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c2(b:int) -> int =
  let _q0 = gc_put64le(b, 384, 17649157, 88146464) in
  let _q1 = gc_put64le(b, 392, 1778458732, 52429601) in
  let _q2 = gc_put64le(b, 400, 1098122049, 543826048) in
  let _q3 = gc_put64le(b, 408, 1946370307, 545260329) in
  let _q4 = gc_put64le(b, 416, 54591776, 3221432692) in
  let _q5 = gc_put64le(b, 424, 53970210, 1090592768) in
  let _q6 = gc_put64le(b, 432, 18967041, 185270284) in
  let _q7 = gc_put64le(b, 440, 21037600, 201466218) in
  let _q8 = gc_put64le(b, 448, 1091242752, 33759488) in
  let _q9 = gc_put64le(b, 456, 541066048, 1310277891) in
  let _q10 = gc_put64le(b, 464, 52429069, 664797229) in
  let _q11 = gc_put64le(b, 472, 1098122049, 543826816) in
  let _q12 = gc_put64le(b, 480, 1946370307, 545260329) in
  let _q13 = gc_put64le(b, 488, 2949920, 2309826432) in
  let _q14 = gc_put64le(b, 496, 536871735, 1778467075) in
  let _q15 = gc_put64le(b, 504, 787233, 4262667) in
  let _q16 = gc_put64le(b, 512, 1073873441, 35667971) in
  let _q17 = gc_put64le(b, 520, 223216961, 1090658305) in
  let _q18 = gc_put64le(b, 528, 102853637, 18939969) in
  let _q19 = gc_put64le(b, 536, 1073954818, 88146208) in
  let _q20 = gc_put64le(b, 544, 536939854, 1778467073) in
  let _q21 = gc_put64le(b, 552, 69207073, 72222017) in
  let _q22 = gc_put64le(b, 560, 1090789440, 69298949) in
  let _q23 = gc_put64le(b, 568, 1090592779, 86075906) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c3(b:int) -> int =
  let _q0 = gc_put64le(b, 576, 88147232, 541066318) in
  let _q1 = gc_put64le(b, 584, 1795506437, 537593121) in
  let _q2 = gc_put64le(b, 592, 1778458630, 1098122049) in
  let _q3 = gc_put64le(b, 600, 543826048, 1778458630) in
  let _q4 = gc_put64le(b, 608, 695468865, 539197443) in
  let _q5 = gc_put64le(b, 616, 1778655238, 695468865) in
  let _q6 = gc_put64le(b, 624, 1109622787, 102794623) in
  let _q7 = gc_put64le(b, 632, 1097467168, 53048323) in
  let _q8 = gc_put64le(b, 640, 2239964032, 536871735) in
  let _q9 = gc_put64le(b, 648, 1778467073, 786721) in
  let _q10 = gc_put64le(b, 656, 35654411, 560595265) in
  let _q11 = gc_put64le(b, 664, 184552450, 545276171) in
  let _q12 = gc_put64le(b, 672, 689995841, 2097155) in
  let _q13 = gc_put64le(b, 680, 695468865, 2233827331) in
  let _q14 = gc_put64le(b, 688, 536871735, 1778467072) in
  let _q15 = gc_put64le(b, 696, 786465, 2651523851) in
  let _q16 = gc_put64le(b, 704, 2097154, 37814560) in
  let _q17 = gc_put64le(b, 712, 2124404, 37814560) in
  let _q18 = gc_put64le(b, 720, 36203124, 536879104) in
  let _q19 = gc_put64le(b, 728, 1946304770, 141418) in
  let _q20 = gc_put64le(b, 736, 145002, 69206048) in
  let _q21 = gc_put64le(b, 744, 1785987649, 69206048) in
  let _q22 = gc_put64le(b, 752, 1785987649, 536871464) in
  let _q23 = gc_put64le(b, 760, 1090592768, 678065154) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c4(b:int) -> int =
  let _q0 = gc_put64le(b, 768, 1098055682, 37123856) in
  let _q1 = gc_put64le(b, 776, 536879104, 1946304771) in
  let _q2 = gc_put64le(b, 784, 536879210, 1946304771) in
  let _q3 = gc_put64le(b, 792, 141418, 69206048) in
  let _q4 = gc_put64le(b, 800, 1785987649, 1778385448) in
  let _q5 = gc_put64le(b, 808, 536871478, 1090658304) in
  let _q6 = gc_put64le(b, 816, 543847426, 1090658304) in
  let _q7 = gc_put64le(b, 824, 678065154, 2097154) in
  let _q8 = gc_put64le(b, 832, 37815072, 36203124) in
  let _q9 = gc_put64le(b, 840, 205615872, 145015) in
  let _q10 = gc_put64le(b, 848, 18874400, 1785987649) in
  let _q11 = gc_put64le(b, 856, 18874400, 1785987649) in
  let _q12 = gc_put64le(b, 864, 536871464, 1090658304) in
  let _q13 = gc_put64le(b, 872, 678065154, 912916482) in
  let _q14 = gc_put64le(b, 880, 2097154, 37815328) in
  let _q15 = gc_put64le(b, 888, 2124404, 37815328) in
  let _q16 = gc_put64le(b, 896, 36203124, 536879104) in
  let _q17 = gc_put64le(b, 904, 1946304769, 141418) in
  let _q18 = gc_put64le(b, 912, 1997029747, 536871478) in
  let _q19 = gc_put64le(b, 920, 1090723840, 543847426) in
  let _q20 = gc_put64le(b, 928, 1090723840, 678065154) in
  let _q21 = gc_put64le(b, 936, 2097154, 37815328) in
  let _q22 = gc_put64le(b, 944, 36203124, 37120512) in
  let _q23 = gc_put64le(b, 952, 536879104, 1946304770) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c5(b:int) -> int =
  let _q0 = gc_put64le(b, 960, 536879210, 1946304770) in
  let _q1 = gc_put64le(b, 968, 141418, 52428832) in
  let _q2 = gc_put64le(b, 976, 1785987649, 1929380392) in
  let _q3 = gc_put64le(b, 984, 913770305, 2500526082) in
  let _q4 = gc_put64le(b, 992, 2130772226, 1093320769) in
  let _q5 = gc_put64le(b, 1000, 2344743141, 144902) in
  let _q6 = gc_put64le(b, 1008, 1093320769, 2575419630) in
  let _q7 = gc_put64le(b, 1016, 67253763, 1093320769) in
  let _q8 = gc_put64le(b, 1024, 3414743730, 134362631) in
  let _q9 = gc_put64le(b, 1032, 1093320769, 3649161972) in
  let _q10 = gc_put64le(b, 1040, 201471494, 1093324865) in
  let _q11 = gc_put64le(b, 1048, 541141632, 4030791696) in
  let _q12 = gc_put64le(b, 1056, 905977898, 4097900546) in
  let _q13 = gc_put64le(b, 1064, 715145514, 1051713) in
  let _q14 = gc_put64le(b, 1072, 1093369921, 3225496256) in
  let _q15 = gc_put64le(b, 1080, 1090523136, 33693952) in
  let _q16 = gc_put64le(b, 1088, 541066048, 1309294850) in
  let _q17 = gc_put64le(b, 1096, 2151743757, 1090535723) in
  let _q18 = gc_put64le(b, 1104, 1091059972, 1090654220) in
  let _q19 = gc_put64le(b, 1112, 21048192, 155256129) in
  let _q20 = gc_put64le(b, 1120, 34606401, 1093369921) in
  let _q21 = gc_put64le(b, 1128, 1090928898, 269369610) in
  let _q22 = gc_put64le(b, 1136, 729825538, 121701185) in
  let _q23 = gc_put64le(b, 1144, 255920961, 2151744016) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c6(b:int) -> int =
  let _q0 = gc_put64le(b, 1152, 1090535723, 1091191045) in
  let _q1 = gc_put64le(b, 1160, 1090654223, 21048192) in
  let _q2 = gc_put64le(b, 1168, 188810817, 34606145) in
  let _q3 = gc_put64le(b, 1176, 1093369921, 1090994434) in
  let _q4 = gc_put64le(b, 1184, 269304072, 729825538) in
  let _q5 = gc_put64le(b, 1192, 71369537, 239143233) in
  let _q6 = gc_put64le(b, 1200, 35652112, 560595265) in
  let _q7 = gc_put64le(b, 1208, 184552450, 553664779) in
  let _q8 = gc_put64le(b, 1216, 54526466, 1090658368) in
  let _q9 = gc_put64le(b, 1224, 17649168, 35651872) in
  let _q10 = gc_put64le(b, 1232, 1785987649, 37814816) in
  let _q11 = gc_put64le(b, 1240, 2147625076, 1090658347) in
  let _q12 = gc_put64le(b, 1248, 36205570, 912927424) in
  let _q13 = gc_put64le(b, 1256, 35651586, 560595265) in
  let _q14 = gc_put64le(b, 1264, 184552450, 149687051) in
  let _q15 = gc_put64le(b, 1272, 25041410, 4294918783) in
  let _q16 = gc_put64le(b, 1280, 421601279, 673955905) in
  let _q17 = gc_put64le(b, 1288, 4282449922, 16777215) in
  let _q18 = gc_put64le(b, 1296, 354528625, 673955905) in
  let _q19 = gc_put64le(b, 1304, 4232119298, 16777215) in
  let _q20 = gc_put64le(b, 1312, 371305841, 673955905) in
  let _q21 = gc_put64le(b, 1320, 4232120322, 16777215) in
  let _q22 = gc_put64le(b, 1328, 388083057, 673955905) in
  let _q23 = gc_put64le(b, 1336, 4232121346, 16777215) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c7(b:int) -> int =
  let _q0 = gc_put64le(b, 1344, 404860273, 421532960) in
  let _q1 = gc_put64le(b, 1352, 536879491, 2283422229) in
  let _q2 = gc_put64le(b, 1360, 104994336, 421561478) in
  let _q3 = gc_put64le(b, 1368, 536945027, 2283029014) in
  let _q4 = gc_put64le(b, 1376, 205657888, 421561478) in
  let _q5 = gc_put64le(b, 1384, 537010563, 2282635799) in
  let _q6 = gc_put64le(b, 1392, 306321440, 421561478) in
  let _q7 = gc_put64le(b, 1400, 537076099, 2282242584) in
  let _q8 = gc_put64le(b, 1408, 562239776, 1107369988) in
  let _q9 = gc_put64le(b, 1416, 86081029, 88212000) in
  let _q10 = gc_put64le(b, 1424, 537272702, 2114273795) in
  let _q11 = gc_put64le(b, 1432, 69207841, 561907010) in
  let _q12 = gc_put64le(b, 1440, 553665032, 553665033) in
  let _q13 = gc_put64le(b, 1448, 553665034, 553665035) in
  let _q14 = gc_put64le(b, 1456, 553665036, 553664781) in
  let _q15 = gc_put64le(b, 1464, 54526490, 1092231232) in
  let _q16 = gc_put64le(b, 1472, 223215824, 750797057) in
  let _q17 = gc_put64le(b, 1480, 678042144, 564985858) in
  let _q18 = gc_put64le(b, 1488, 750797077, 678042144) in
  let _q19 = gc_put64le(b, 1496, 564986882, 750797078) in
  let _q20 = gc_put64le(b, 1504, 678042144, 564987906) in
  let _q21 = gc_put64le(b, 1512, 750797079, 678042144) in
  let _q22 = gc_put64le(b, 1520, 564988930, 537468952) in
  let _q23 = gc_put64le(b, 1528, 2199461909, 537469308) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c8(b:int) -> int =
  let _q0 = gc_put64le(b, 1536, 1108680714, 371230746) in
  let _q1 = gc_put64le(b, 1544, 2223375938, 2088966432) in
  let _q2 = gc_put64le(b, 1552, 186649121, 339875360) in
  let _q3 = gc_put64le(b, 1560, 1108811912, 545555980) in
  let _q4 = gc_put64le(b, 1568, 561808153, 537665547) in
  let _q5 = gc_put64le(b, 1576, 2282635799, 306321440) in
  let _q6 = gc_put64le(b, 1584, 421561478, 203521155) in
  let _q7 = gc_put64le(b, 1592, 404753696, 1116211266) in
  let _q8 = gc_put64le(b, 1600, 142639232, 220298372) in
  let _q9 = gc_put64le(b, 1608, 2099488, 537534590) in
  let _q10 = gc_put64le(b, 1616, 545029640, 2114396171) in
  let _q11 = gc_put64le(b, 1624, 537665660, 545029638) in
  let _q12 = gc_put64le(b, 1632, 2114265101, 537796988) in
  let _q13 = gc_put64le(b, 1640, 2114002953, 2099744) in
  let _q14 = gc_put64le(b, 1648, 186678398, 2088634400) in
  let _q15 = gc_put64le(b, 1656, 119540768, 220232830) in
  let _q16 = gc_put64le(b, 1664, 2088633888, 153095969) in
  let _q17 = gc_put64le(b, 1672, 545128992, 2114002954) in
  let _q18 = gc_put64le(b, 1680, 537600124, 545029632) in
  let _q19 = gc_put64le(b, 1688, 2114461708, 537731196) in
  let _q20 = gc_put64le(b, 1696, 561806855, 537468944) in
  let _q21 = gc_put64le(b, 1704, 169901571, 2088632864) in
  let _q22 = gc_put64le(b, 1712, 18877216, 203455614) in
  let _q23 = gc_put64le(b, 1720, 2088632352, 136318240) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c9(b:int) -> int =
  let _q0 = gc_put64le(b, 1728, 287407230, 69208352) in
  let _q1 = gc_put64le(b, 1736, 537534590, 545029635) in
  let _q2 = gc_put64le(b, 1744, 2114068491, 537665660) in
  let _q3 = gc_put64le(b, 1752, 545029633, 2113937421) in
  let _q4 = gc_put64le(b, 1760, 538059132, 2283422222) in
  let _q5 = gc_put64le(b, 1768, 236983073, 562239776) in
  let _q6 = gc_put64le(b, 1776, 537862153, 253852691) in
  let _q7 = gc_put64le(b, 1784, 440536864, 538124680) in
  let _q8 = gc_put64le(b, 1792, 2199461903, 270535201) in
  let _q9 = gc_put64le(b, 1800, 561779488, 1108353040) in
  let _q10 = gc_put64le(b, 1808, 320964634, 421531680) in
  let _q11 = gc_put64le(b, 1816, 537600387, 2081628177) in
  let _q12 = gc_put64le(b, 1824, 287314209, 562567746) in
  let _q13 = gc_put64le(b, 1832, 537993235, 203522841) in
  let _q14 = gc_put64le(b, 1840, 320868896, 538059132) in
  let _q15 = gc_put64le(b, 1848, 2283422226, 304091937) in
  let _q16 = gc_put64le(b, 1856, 562239776, 537468941) in
  let _q17 = gc_put64le(b, 1864, 2114273811, 537469308) in
  let _q18 = gc_put64le(b, 1872, 2283422217, 153096993) in
  let _q19 = gc_put64le(b, 1880, 562239776, 537534473) in
  let _q20 = gc_put64le(b, 1888, 169966611, 272701984) in
  let _q21 = gc_put64le(b, 1896, 203039082, 537594624) in
  let _q22 = gc_put64le(b, 1904, 2283422218, 169874209) in
  let _q23 = gc_put64le(b, 1912, 562239776, 537600010) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c10(b:int) -> int =
  let _q0 = gc_put64le(b, 1920, 186743827, 440535840) in
  let _q1 = gc_put64le(b, 1928, 538124680, 2199461899) in
  let _q2 = gc_put64le(b, 1936, 203426593, 561779488) in
  let _q3 = gc_put64le(b, 1944, 1108090892, 320964634) in
  let _q4 = gc_put64le(b, 1952, 421530656, 537665923) in
  let _q5 = gc_put64le(b, 1960, 2081628173, 220204321) in
  let _q6 = gc_put64le(b, 1968, 562567746, 537731091) in
  let _q7 = gc_put64le(b, 1976, 220300057, 320866592) in
  let _q8 = gc_put64le(b, 1984, 2088633666, 153094433) in
  let _q9 = gc_put64le(b, 1992, 562567746, 537468947) in
  let _q10 = gc_put64le(b, 2000, 153191193, 320866848) in
  let _q11 = gc_put64le(b, 2008, 537534844, 2080719369) in
  let _q12 = gc_put64le(b, 2016, 236981793, 562567746) in
  let _q13 = gc_put64le(b, 2024, 537796627, 237077273) in
  let _q14 = gc_put64le(b, 2032, 320866848, 537862524) in
  let _q15 = gc_put64le(b, 2040, 2283422223, 253760289) in
  let _q16 = gc_put64le(b, 2048, 562239776, 537600015) in
  let _q17 = gc_put64le(b, 2056, 270629907, 440537120) in
  let _q18 = gc_put64le(b, 2064, 538124680, 2199461904) in
  let _q19 = gc_put64le(b, 2072, 203427873, 561779488) in
  let _q20 = gc_put64le(b, 2080, 1108418577, 320964634) in
  let _q21 = gc_put64le(b, 2088, 421531936, 537993603) in
  let _q22 = gc_put64le(b, 2096, 2081628173, 2155905090) in
  let _q23 = gc_put64le(b, 2104, 304184608, 1061294624) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c11(b:int) -> int =
  let _q0 = gc_put64le(b, 2112, 2097234568, 153097249) in
  let _q1 = gc_put64le(b, 2120, 2135036960, 237011845) in
  let _q2 = gc_put64le(b, 2128, 2223182880, 169871649) in
  let _q3 = gc_put64le(b, 2136, 2135036960, 253789061) in
  let _q4 = gc_put64le(b, 2144, 2223182880, 186649121) in
  let _q5 = gc_put64le(b, 2152, 2135036960, 270566277) in
  let _q6 = gc_put64le(b, 2160, 2223182880, 203426593) in
  let _q7 = gc_put64le(b, 2168, 2135036960, 287343493) in
  let _q8 = gc_put64le(b, 2176, 2223182880, 220204065) in
  let _q9 = gc_put64le(b, 2184, 2135036960, 304120709) in
  let _q10 = gc_put64le(b, 2192, 2223182880, 153095457) in
  let _q11 = gc_put64le(b, 2200, 440535584, 4282549382) in
  let _q12 = gc_put64le(b, 2208, 268435455, 537796995) in
  let _q13 = gc_put64le(b, 2216, 2282111498, 339872544) in
  let _q14 = gc_put64le(b, 2224, 4282549382, 268435455) in
  let _q15 = gc_put64le(b, 2232, 537862531, 2282504715) in
  let _q16 = gc_put64le(b, 2240, 239209504, 4282549382) in
  let _q17 = gc_put64le(b, 2248, 268435455, 537928067) in
  let _q18 = gc_put64le(b, 2256, 2282897932, 138546464) in
  let _q19 = gc_put64le(b, 2264, 4282549382, 268435455) in
  let _q20 = gc_put64le(b, 2272, 1108418947, 538124544) in
  let _q21 = gc_put64le(b, 2280, 735068430, 2902458920) in
  let _q22 = gc_put64le(b, 2288, 2081628284, 3225490209) in
  let _q23 = gc_put64le(b, 2296, 2803048493, 536871478) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c12(b:int) -> int =
  let _q0 = gc_put64le(b, 2304, 2283815443, 253760289) in
  let _q1 = gc_put64le(b, 2312, 673961025, 2091712514) in
  let _q2 = gc_put64le(b, 2320, 561779488, 767836435) in
  let _q3 = gc_put64le(b, 2328, 916919072, 320864258) in
  let _q4 = gc_put64le(b, 2336, 562569282, 1091575827) in
  let _q5 = gc_put64le(b, 2344, 36187096, 545041664) in
  let _q6 = gc_put64le(b, 2352, 320961555, 539871297) in
  let _q7 = gc_put64le(b, 2360, 37136147, 1108549632) in
  let _q8 = gc_put64le(b, 2368, 320964640, 3695251744) in
  let _q9 = gc_put64le(b, 2376, 141355, 320896173) in
  let _q10 = gc_put64le(b, 2384, 1091772796, 320875980) in
  let _q11 = gc_put64le(b, 2392, 145063, 541201184) in
  let _q12 = gc_put64le(b, 2400, 185803144, 50398135) in
  let _q13 = gc_put64le(b, 2408, 754983039, 538574848) in
  let _q14 = gc_put64le(b, 2416, 15089921, 1094714441) in
  let _q15 = gc_put64le(b, 2424, 537595691, 141312) in
  let _q16 = gc_put64le(b, 2432, 2510735169, 71762850) in
  let _q17 = gc_put64le(b, 2440, 254558528, 754982923) in
  let _q18 = gc_put64le(b, 2448, 4260864, 1094714439) in
  let _q19 = gc_put64le(b, 2456, 537595693, 83897600) in
  let _q20 = gc_put64le(b, 2464, 1191239745, 725696516) in
  let _q21 = gc_put64le(b, 2472, 4262671, 4261153) in
  let _q22 = gc_put64le(b, 2480, 1073873953, 69222403) in
  let _q23 = gc_put64le(b, 2488, 223223873, 536879105) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c13(b:int) -> int =
  let _q0 = gc_put64le(b, 2496, 2976260, 1090658342) in
  let _q1 = gc_put64le(b, 2504, 69223938, 2130997573) in
  let _q2 = gc_put64le(b, 2512, 1090847041, 544410368) in
  let _q3 = gc_put64le(b, 2520, 3221236996, 86012712) in
  let _q4 = gc_put64le(b, 2528, 537207154, 1778467076) in
  let _q5 = gc_put64le(b, 2536, 787489, 85986059) in
  let _q6 = gc_put64le(b, 2544, 71761985, 254427456) in
  let _q7 = gc_put64le(b, 2552, 696271115, 1093173313) in
  let _q8 = gc_put64le(b, 2560, 536875018, 1174487298) in
  let _q9 = gc_put64le(b, 2568, 2319532036, 681591081) in
  let _q10 = gc_put64le(b, 2576, 1056833, 102836545) in
  let _q11 = gc_put64le(b, 2584, 696926469, 104923168) in
  let _q12 = gc_put64le(b, 2592, 270549354, 553664768) in
  let _q13 = gc_put64le(b, 2600, 2856389382, 1090527273) in
  let _q14 = gc_put64le(b, 2608, 3225512486, 1090523136) in
  let _q15 = gc_put64le(b, 2616, 33825024, 541066048) in
  let _q16 = gc_put64le(b, 2624, 29901060, 536939854) in
  let _q17 = gc_put64le(b, 2632, 545276164, 973095274) in
  let _q18 = gc_put64le(b, 2640, 69206016, 560595265) in
  let _q19 = gc_put64le(b, 2648, 184552452, 545276171) in
  let _q20 = gc_put64le(b, 2656, 1093238849, 1048810) in
  let _q21 = gc_put64le(b, 2664, 1092676161, 14879) in
  let _q22 = gc_put64le(b, 2672, 1092716353, 3801472) in
  let _q23 = gc_put64le(b, 2680, 1090588672, 2151754368) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c14(b:int) -> int =
  let _q0 = gc_put64le(b, 2688, 271335712, 1090535680) in
  let _q1 = gc_put64le(b, 2696, 51391424, 2151743809) in
  let _q2 = gc_put64le(b, 2704, 1090719788, 33825024) in
  let _q3 = gc_put64le(b, 2712, 541066048, 1310736644) in
  let _q4 = gc_put64le(b, 2720, 69206285, 1781375041) in
  let _q5 = gc_put64le(b, 2728, 69206048, 1174416746) in
  let _q6 = gc_put64le(b, 2736, 2950176, 980626560) in
  let _q7 = gc_put64le(b, 2744, 69206016, 560595265) in
  let _q8 = gc_put64le(b, 2752, 184552452, 750797067) in
  let _q9 = gc_put64le(b, 2760, 2510735169, 37094306) in
  let _q10 = gc_put64le(b, 2768, 751059200, 641794080) in
  let _q11 = gc_put64le(b, 2776, 269500778, 752107776) in
  let _q12 = gc_put64le(b, 2784, 37093441, 752369920) in
  let _q13 = gc_put64le(b, 2792, 37093441, 752632064) in
  let _q14 = gc_put64le(b, 2800, 37093441, 752894208) in
  let _q15 = gc_put64le(b, 2808, 1093509185, 1090523168) in
  let _q16 = gc_put64le(b, 2816, 339881344, 1090519863) in
  let _q17 = gc_put64le(b, 2824, 541207944, 268436279) in
  let _q18 = gc_put64le(b, 2832, 1090723844, 809577888) in
  let _q19 = gc_put64le(b, 2840, 102760464, 48368395) in
  let _q20 = gc_put64le(b, 2848, 2151743494, 29362981) in
  let _q21 = gc_put64le(b, 2856, 1, 0) in
  let _q22 = gc_put64le(b, 2864, 32898, 0) in
  let _q23 = gc_put64le(b, 2872, 32906, 2147483648) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c15(b:int) -> int =
  let _q0 = gc_put64le(b, 2880, 2147516416, 2147483648) in
  let _q1 = gc_put64le(b, 2888, 32907, 0) in
  let _q2 = gc_put64le(b, 2896, 2147483649, 0) in
  let _q3 = gc_put64le(b, 2904, 2147516545, 2147483648) in
  let _q4 = gc_put64le(b, 2912, 32777, 2147483648) in
  let _q5 = gc_put64le(b, 2920, 138, 0) in
  let _q6 = gc_put64le(b, 2928, 136, 0) in
  let _q7 = gc_put64le(b, 2936, 2147516425, 0) in
  let _q8 = gc_put64le(b, 2944, 2147483658, 0) in
  let _q9 = gc_put64le(b, 2952, 2147516555, 0) in
  let _q10 = gc_put64le(b, 2960, 139, 2147483648) in
  let _q11 = gc_put64le(b, 2968, 32905, 2147483648) in
  let _q12 = gc_put64le(b, 2976, 32771, 2147483648) in
  let _q13 = gc_put64le(b, 2984, 32770, 2147483648) in
  let _q14 = gc_put64le(b, 2992, 128, 2147483648) in
  let _q15 = gc_put64le(b, 3000, 32778, 0) in
  let _q16 = gc_put64le(b, 3008, 2147483658, 2147483648) in
  let _q17 = gc_put64le(b, 3016, 2147516545, 2147483648) in
  let _q18 = gc_put64le(b, 3024, 32896, 2147483648) in
  let _q19 = gc_put64le(b, 3032, 2147483649, 0) in
  let _q20 = gc_put64le(b, 3040, 2147516424, 2147483648) in
  let _q21 = gc_put64le(b, 3048, 662716672, 16783627) in
  let _q22 = gc_put64le(b, 3056, 605756478, 339150380) in
  let _q23 = gc_put64le(b, 3064, 422251011, 254617895) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16 + _q17 + _q18 + _q19 + _q20 + _q21 + _q22 + _q23) & 0;

effect(mmap)
fn w32_c16(b:int) -> int =
  let _q0 = gc_put64le(b, 3072, 34736149, 931901) in
  let _q1 = gc_put64le(b, 3080, 187146305, 336199705) in
  let _q2 = gc_put64le(b, 3088, 17829637, 117839115) in
  let _q3 = gc_put64le(b, 3096, 369885713, 51513367) in
  let _q4 = gc_put64le(b, 3104, 152571405, 1090520083) in
  let _q5 = gc_put64le(b, 3112, 168503424, 1364218695) in
  let _q6 = gc_put64le(b, 3120, 760432685, 1090531670) in
  let _q7 = gc_put64le(b, 3128, 537602208, 2706917482) in
  let _q8 = gc_put64le(b, 3136, 1443620184, 3661208598) in
  let _q9 = gc_put64le(b, 3144, 2372550467, 1612100221) in
  let _q10 = gc_put64le(b, 3152, 4291439913, 3087936000) in
  let _q11 = gc_put64le(b, 3160, 149582741, 683688192) in
  let _q12 = gc_put64le(b, 3168, 1436753931, 3823257151) in
  let _q13 = gc_put64le(b, 3176, 3138611543, 2573475444) in
  let _q14 = gc_put64le(b, 3184, 2369208524, 1228579629) in
  let _q15 = gc_put64le(b, 3192, 1412168534, 4252687111) in
  let _q16 = gc_put64le(b, 3200, 14194, 0) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _q9 + _q10 + _q11 + _q12 + _q13 + _q14 + _q15 + _q16) & 0;

effect(mmap)
fn gc_build_w32(b:int) -> int =
  let _c0 = w32_c0(b) in
  let _c1 = w32_c1(b) in
  let _c2 = w32_c2(b) in
  let _c3 = w32_c3(b) in
  let _c4 = w32_c4(b) in
  let _c5 = w32_c5(b) in
  let _c6 = w32_c6(b) in
  let _c7 = w32_c7(b) in
  let _c8 = w32_c8(b) in
  let _c9 = w32_c9(b) in
  let _c10 = w32_c10(b) in
  let _c11 = w32_c11(b) in
  let _c12 = w32_c12(b) in
  let _c13 = w32_c13(b) in
  let _c14 = w32_c14(b) in
  let _c15 = w32_c15(b) in
  let _c16 = w32_c16(b) in
  3202 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10 + _c11 + _c12 + _c13 + _c14 + _c15 + _c16) & 0);

effect(mmap)
fn gc_patch_x64(b:int, m:int) -> int =
  let fl = (m == 3) ? 40 : 102 in
  let _0 = gc_put32le(b, 192, fl) in
  let _1 = gc_put32le(b, 198, m) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_patch_a64(b:int, m:int) -> int =
  let fl = (m == 3) ? 40 : 102 in
  let _0 = gc_put32le(b, 176, 1384120341 | (fl << 5)) in
  let _1 = gc_put32le(b, 180, 1384120342 | (m << 5)) in
  (_0 + _1) & 0;

effect(mmap)
fn gc_path_x64_raw(p:int) -> int =
  let _b0 = gc_sb(p, 0, 47) in
  let _b1 = gc_sb(p, 1, 116) in
  let _b2 = gc_sb(p, 2, 109) in
  let _b3 = gc_sb(p, 3, 112) in
  let _b4 = gc_sb(p, 4, 47) in
  let _b5 = gc_sb(p, 5, 103) in
  let _b6 = gc_sb(p, 6, 115) in
  let _b7 = gc_sb(p, 7, 95) in
  let _b8 = gc_sb(p, 8, 112) in
  let _b9 = gc_sb(p, 9, 113) in
  let _b10 = gc_sb(p, 10, 104) in
  let _b11 = gc_sb(p, 11, 115) in
  let _b12 = gc_sb(p, 12, 95) in
  let _b13 = gc_sb(p, 13, 120) in
  let _b14 = gc_sb(p, 14, 54) in
  let _b15 = gc_sb(p, 15, 52) in
  let _b16 = gc_sb(p, 16, 95) in
  let _b17 = gc_sb(p, 17, 109) in
  let _b18 = gc_sb(p, 18, 48) in
  let _b19 = gc_sb(p, 19, 46) in
  let _b20 = gc_sb(p, 20, 101) in
  let _b21 = gc_sb(p, 21, 108) in
  let _b22 = gc_sb(p, 22, 102) in
  let _b23 = gc_sb(p, 23, 0) in
  p + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23) & 0);

effect(mmap)
fn gc_path_a64_raw(p:int) -> int =
  let _b0 = gc_sb(p, 0, 47) in
  let _b1 = gc_sb(p, 1, 116) in
  let _b2 = gc_sb(p, 2, 109) in
  let _b3 = gc_sb(p, 3, 112) in
  let _b4 = gc_sb(p, 4, 47) in
  let _b5 = gc_sb(p, 5, 103) in
  let _b6 = gc_sb(p, 6, 115) in
  let _b7 = gc_sb(p, 7, 95) in
  let _b8 = gc_sb(p, 8, 112) in
  let _b9 = gc_sb(p, 9, 113) in
  let _b10 = gc_sb(p, 10, 104) in
  let _b11 = gc_sb(p, 11, 115) in
  let _b12 = gc_sb(p, 12, 95) in
  let _b13 = gc_sb(p, 13, 97) in
  let _b14 = gc_sb(p, 14, 54) in
  let _b15 = gc_sb(p, 15, 52) in
  let _b16 = gc_sb(p, 16, 95) in
  let _b17 = gc_sb(p, 17, 109) in
  let _b18 = gc_sb(p, 18, 48) in
  let _b19 = gc_sb(p, 19, 46) in
  let _b20 = gc_sb(p, 20, 101) in
  let _b21 = gc_sb(p, 21, 108) in
  let _b22 = gc_sb(p, 22, 102) in
  let _b23 = gc_sb(p, 23, 0) in
  p + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23) & 0);

effect(mmap)
fn gc_path_w32_raw(p:int) -> int =
  let _b0 = gc_sb(p, 0, 47) in
  let _b1 = gc_sb(p, 1, 116) in
  let _b2 = gc_sb(p, 2, 109) in
  let _b3 = gc_sb(p, 3, 112) in
  let _b4 = gc_sb(p, 4, 47) in
  let _b5 = gc_sb(p, 5, 103) in
  let _b6 = gc_sb(p, 6, 115) in
  let _b7 = gc_sb(p, 7, 95) in
  let _b8 = gc_sb(p, 8, 112) in
  let _b9 = gc_sb(p, 9, 113) in
  let _b10 = gc_sb(p, 10, 104) in
  let _b11 = gc_sb(p, 11, 115) in
  let _b12 = gc_sb(p, 12, 95) in
  let _b13 = gc_sb(p, 13, 119) in
  let _b14 = gc_sb(p, 14, 51) in
  let _b15 = gc_sb(p, 15, 50) in
  let _b16 = gc_sb(p, 16, 46) in
  let _b17 = gc_sb(p, 17, 119) in
  let _b18 = gc_sb(p, 18, 97) in
  let _b19 = gc_sb(p, 19, 115) in
  let _b20 = gc_sb(p, 20, 109) in
  let _b21 = gc_sb(p, 21, 0) in
  p + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21) & 0);

effect(mmap)
fn gc_path(p:int, arch:int, m:int) -> int =
  (arch == 2) ? gc_path_w32_raw(p) :
  let q = (arch == 0) ? gc_path_x64_raw(p) : gc_path_a64_raw(p) in
  let _d = gc_sb(q, 18, 48 + m) in
  q + (_d & 0);

effect(mmap)
fn gc_ok_msg(p:int) -> int =
  let _b0 = gc_sb(p, 0, 71) in
  let _b1 = gc_sb(p, 1, 83) in
  let _b2 = gc_sb(p, 2, 69) in
  let _b3 = gc_sb(p, 3, 52) in
  let _b4 = gc_sb(p, 4, 95) in
  let _b5 = gc_sb(p, 5, 80) in
  let _b6 = gc_sb(p, 6, 81) in
  let _b7 = gc_sb(p, 7, 72) in
  let _b8 = gc_sb(p, 8, 83) in
  let _b9 = gc_sb(p, 9, 61) in
  let _b10 = gc_sb(p, 10, 80) in
  let _b11 = gc_sb(p, 11, 65) in
  let _b12 = gc_sb(p, 12, 83) in
  let _b13 = gc_sb(p, 13, 83) in
  let _b14 = gc_sb(p, 14, 10) in
  let _b15 = gc_sb(p, 15, 0) in
  p + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15) & 0);

effect(openat,write,fsync,close)
fn gc_write_file(path:int, buf:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 493) in
  (fd < 0) ? (0 - 1) :
  let nw = sys_write(fd, buf, len) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (nw == len) ? 0 : (0 - 2);

effect(mmap,write)
fn gc_print_ok(p:int) -> int =
  let msg = gc_ok_msg(p) in
  let nw = sys_write(1, msg, 15) in
  (nw == 15) ? 0 : (0 - 1);

effect(mmap,openat,write,fsync,close)
fn gc_emit_arch_modes(buf:int, pbuf:int, arch:int, m:int) -> int =
  let len = (arch == 0) ? gc_build_x64(buf) : gc_build_a64(buf) in
  let _pt = (arch == 0) ? gc_patch_x64(buf, m) : gc_patch_a64(buf, m) in
  let exp_m = (arch == 0) ? 62 : 183 in
  let exp_sz = (arch == 0) ? 4714 : 4340 in
  (len != exp_sz || gc_verify_elf64(buf, exp_m, exp_sz) != 1) ? (0 - 1) :
  gc_write_file(gc_path(pbuf, arch, m), buf, len + (_pt & 0));

effect(mmap,openat,write,fsync,close)
fn main(argc:int) -> int =
  let mem = sys_mmap_rw(262144) in
  (mem < 0) ? sys_exit(10) :
  let _x0 = gc_emit_arch_modes(mem + 0,      mem + 229376, 0, 0) in
  let _x1 = gc_emit_arch_modes(mem + 16384,  mem + 229376, 0, 1) in
  let _x2 = gc_emit_arch_modes(mem + 32768,  mem + 229376, 0, 2) in
  let _x3 = gc_emit_arch_modes(mem + 49152,  mem + 229376, 0, 3) in
  let _x4 = gc_emit_arch_modes(mem + 65536,  mem + 229376, 0, 4) in
  let _x5 = gc_emit_arch_modes(mem + 81920,  mem + 229376, 0, 5) in
  let _a0 = gc_emit_arch_modes(mem + 98304,  mem + 229376, 1, 0) in
  let _a1 = gc_emit_arch_modes(mem + 114688, mem + 229376, 1, 1) in
  let _a2 = gc_emit_arch_modes(mem + 131072, mem + 229376, 1, 2) in
  let _a3 = gc_emit_arch_modes(mem + 147456, mem + 229376, 1, 3) in
  let _a4 = gc_emit_arch_modes(mem + 163840, mem + 229376, 1, 4) in
  let _a5 = gc_emit_arch_modes(mem + 180224, mem + 229376, 1, 5) in
  let lw = gc_build_w32(mem + 196608) in
  ((_x0 | _x1 | _x2 | _x3 | _x4 | _x5 | _a0 | _a1 | _a2 | _a3 | _a4 | _a5) != 0) ? sys_exit(62) :
  (lw != 3202 || gc_u8(mem + 196608, 0) != 0 || gc_u8(mem + 196608, 1) != 97 ||
   gc_u8(mem + 196608, 2) != 115 || gc_u8(mem + 196608, 3) != 109 || gc_get32le(mem + 196608, 4) != 1) ? sys_exit(64) :
  let _ww = gc_write_file(gc_path(mem + 229376, 2, 0), mem + 196608, lw) in
  (_ww != 0) ? sys_exit(65) :
  (gc_print_ok(mem + 245760) == 0) ? 0 : sys_exit(66);
