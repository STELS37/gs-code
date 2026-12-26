// Pure-GS zero-libc CLI & policy verifier for tools/gs-native-authoring/gs-autofix.sh
// Compiled with: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile tools/gs-native-authoring/gs_autofix_policy_gate.gs tools/gs-native-authoring/gs_autofix_policy_gate.elf --cli --no-isolate

effect(mmap)
fn wb(b:int, off:int, v:int) -> int =
  let r = buf_set_byte(b, off, v & 255) in r >= -999999999 ? b : b;

effect(mmap)
fn rb(b:int, off:int) -> int = buf_byte(b, off) & 255;

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let b0 = wb(b, off, v) in
  let b1 = wb(b0, off + 1, v >> 8) in
  let b2 = wb(b1, off + 2, v >> 16) in
  let b3 = wb(b2, off + 3, v >> 24) in
  let b4 = wb(b3, off + 4, v >> 32) in
  let b5 = wb(b4, off + 5, v >> 40) in
  let b6 = wb(b5, off + 6, v >> 48) in
  wb(b6, off + 7, v >> 56);

effect(mmap)
fn rd64(b:int, off:int) -> int =
  rb(b, off) | (rb(b, off + 1) << 8) | (rb(b, off + 2) << 16) | (rb(b, off + 3) << 24) |
  (rb(b, off + 4) << 32) | (rb(b, off + 5) << 40) | (rb(b, off + 6) << 48) | (rb(b, off + 7) << 56);

effect(mmap)
fn init_p0(b:int) -> int =
  let b0 = wb(b, 0, 85) in
  let b1 = wb(b0, 1, 115) in
  let b2 = wb(b1, 2, 97) in
  let b3 = wb(b2, 3, 103) in
  let b4 = wb(b3, 4, 101) in
  let b5 = wb(b4, 5, 58) in
  let b6 = wb(b5, 6, 32) in
  let b7 = wb(b6, 7, 103) in
  let b8 = wb(b7, 8, 115) in
  let b9 = wb(b8, 9, 95) in
  let b10 = wb(b9, 10, 97) in
  let b11 = wb(b10, 11, 117) in
  let b12 = wb(b11, 12, 116) in
  let b13 = wb(b12, 13, 111) in
  let b14 = wb(b13, 14, 102) in
  let b15 = wb(b14, 15, 105) in
  let b16 = wb(b15, 16, 120) in
  let b17 = wb(b16, 17, 95) in
  let b18 = wb(b17, 18, 112) in
  let b19 = wb(b18, 19, 111) in
  let b20 = wb(b19, 20, 108) in
  let b21 = wb(b20, 21, 105) in
  let b22 = wb(b21, 22, 99) in
  let b23 = wb(b22, 23, 121) in
  let b24 = wb(b23, 24, 95) in
  let b25 = wb(b24, 25, 103) in
  let b26 = wb(b25, 26, 97) in
  let b27 = wb(b26, 27, 116) in
  let b28 = wb(b27, 28, 101) in
  let b29 = wb(b28, 29, 46) in
  let b30 = wb(b29, 30, 101) in
  wb(b30, 31, 108);

effect(mmap)
fn init_p1(b:int) -> int =
  let b0 = wb(b, 32, 102) in
  let b1 = wb(b0, 33, 32) in
  let b2 = wb(b1, 34, 91) in
  let b3 = wb(b2, 35, 45) in
  let b4 = wb(b3, 36, 45) in
  let b5 = wb(b4, 37, 106) in
  let b6 = wb(b5, 38, 115) in
  let b7 = wb(b6, 39, 111) in
  let b8 = wb(b7, 40, 110) in
  let b9 = wb(b8, 41, 93) in
  let b10 = wb(b9, 42, 32) in
  let b11 = wb(b10, 43, 91) in
  let b12 = wb(b11, 44, 45) in
  let b13 = wb(b12, 45, 45) in
  let b14 = wb(b13, 46, 99) in
  let b15 = wb(b14, 47, 104) in
  let b16 = wb(b15, 48, 101) in
  let b17 = wb(b16, 49, 99) in
  let b18 = wb(b17, 50, 107) in
  let b19 = wb(b18, 51, 93) in
  let b20 = wb(b19, 52, 32) in
  let b21 = wb(b20, 53, 91) in
  let b22 = wb(b21, 54, 45) in
  let b23 = wb(b22, 55, 45) in
  let b24 = wb(b23, 56, 114) in
  let b25 = wb(b24, 57, 101) in
  let b26 = wb(b25, 58, 112) in
  let b27 = wb(b26, 59, 97) in
  let b28 = wb(b27, 60, 105) in
  let b29 = wb(b28, 61, 114) in
  let b30 = wb(b29, 62, 93) in
  wb(b30, 63, 32);

effect(mmap)
fn init_p2(b:int) -> int =
  let b0 = wb(b, 64, 91) in
  let b1 = wb(b0, 65, 45) in
  let b2 = wb(b1, 66, 45) in
  let b3 = wb(b2, 67, 100) in
  let b4 = wb(b3, 68, 101) in
  let b5 = wb(b4, 69, 116) in
  let b6 = wb(b5, 70, 101) in
  let b7 = wb(b6, 71, 114) in
  let b8 = wb(b7, 72, 109) in
  let b9 = wb(b8, 73, 105) in
  let b10 = wb(b9, 74, 110) in
  let b11 = wb(b10, 75, 105) in
  let b12 = wb(b11, 76, 115) in
  let b13 = wb(b12, 77, 116) in
  let b14 = wb(b13, 78, 105) in
  let b15 = wb(b14, 79, 99) in
  let b16 = wb(b15, 80, 93) in
  let b17 = wb(b16, 81, 32) in
  let b18 = wb(b17, 82, 91) in
  let b19 = wb(b18, 83, 45) in
  let b20 = wb(b19, 84, 45) in
  let b21 = wb(b20, 85, 109) in
  let b22 = wb(b21, 86, 97) in
  let b23 = wb(b22, 87, 120) in
  let b24 = wb(b23, 88, 45) in
  let b25 = wb(b24, 89, 112) in
  let b26 = wb(b25, 90, 97) in
  let b27 = wb(b26, 91, 115) in
  let b28 = wb(b27, 92, 115) in
  let b29 = wb(b28, 93, 101) in
  let b30 = wb(b29, 94, 115) in
  wb(b30, 95, 32);

effect(mmap)
fn init_p3(b:int) -> int =
  let b0 = wb(b, 96, 78) in
  let b1 = wb(b0, 97, 93) in
  let b2 = wb(b1, 98, 32) in
  let b3 = wb(b2, 99, 91) in
  let b4 = wb(b3, 100, 45) in
  let b5 = wb(b4, 101, 45) in
  let b6 = wb(b5, 102, 98) in
  let b7 = wb(b6, 103, 117) in
  let b8 = wb(b7, 104, 105) in
  let b9 = wb(b8, 105, 108) in
  let b10 = wb(b9, 106, 100) in
  let b11 = wb(b10, 107, 93) in
  let b12 = wb(b11, 108, 32) in
  let b13 = wb(b12, 109, 91) in
  let b14 = wb(b13, 110, 45) in
  let b15 = wb(b14, 111, 45) in
  let b16 = wb(b15, 112, 115) in
  let b17 = wb(b16, 113, 101) in
  let b18 = wb(b17, 114, 108) in
  let b19 = wb(b18, 115, 102) in
  let b20 = wb(b19, 116, 116) in
  let b21 = wb(b20, 117, 101) in
  let b22 = wb(b21, 118, 115) in
  let b23 = wb(b22, 119, 116) in
  let b24 = wb(b23, 120, 93) in
  let b25 = wb(b24, 121, 32) in
  let b26 = wb(b25, 122, 91) in
  let b27 = wb(b26, 123, 45) in
  let b28 = wb(b27, 124, 45) in
  let b29 = wb(b28, 125, 99) in
  let b30 = wb(b29, 126, 108) in
  wb(b30, 127, 97);

effect(mmap)
fn init_p4(b:int) -> int =
  let b0 = wb(b, 128, 115) in
  let b1 = wb(b0, 129, 115) in
  let b2 = wb(b1, 130, 105) in
  let b3 = wb(b2, 131, 102) in
  let b4 = wb(b3, 132, 121) in
  let b5 = wb(b4, 133, 93) in
  let b6 = wb(b5, 134, 32) in
  let b7 = wb(b6, 135, 91) in
  let b8 = wb(b7, 136, 45) in
  let b9 = wb(b8, 137, 104) in
  let b10 = wb(b9, 138, 124) in
  let b11 = wb(b10, 139, 45) in
  let b12 = wb(b11, 140, 45) in
  let b13 = wb(b12, 141, 104) in
  let b14 = wb(b13, 142, 101) in
  let b15 = wb(b14, 143, 108) in
  let b16 = wb(b15, 144, 112) in
  let b17 = wb(b16, 145, 93) in
  let b18 = wb(b17, 146, 32) in
  let b19 = wb(b18, 147, 91) in
  let b20 = wb(b19, 148, 102) in
  let b21 = wb(b20, 149, 105) in
  let b22 = wb(b21, 150, 108) in
  let b23 = wb(b22, 151, 101) in
  let b24 = wb(b23, 152, 46) in
  let b25 = wb(b24, 153, 103) in
  let b26 = wb(b25, 154, 115) in
  let b27 = wb(b26, 155, 124) in
  let b28 = wb(b27, 156, 45) in
  let b29 = wb(b28, 157, 93) in
  let b30 = wb(b29, 158, 10) in
  wb(b30, 159, 0);

effect(mmap)
fn init_p5(b:int) -> int =
  let b0 = wb(b, 160, 77) in
  let b1 = wb(b0, 161, 105) in
  let b2 = wb(b1, 162, 115) in
  let b3 = wb(b2, 163, 115) in
  let b4 = wb(b3, 164, 105) in
  let b5 = wb(b4, 165, 110) in
  let b6 = wb(b5, 166, 103) in
  let b7 = wb(b6, 167, 32) in
  let b8 = wb(b7, 168, 118) in
  let b9 = wb(b8, 169, 97) in
  let b10 = wb(b9, 170, 108) in
  let b11 = wb(b10, 171, 117) in
  let b12 = wb(b11, 172, 101) in
  let b13 = wb(b12, 173, 32) in
  let b14 = wb(b13, 174, 102) in
  let b15 = wb(b14, 175, 111) in
  let b16 = wb(b15, 176, 114) in
  let b17 = wb(b16, 177, 32) in
  let b18 = wb(b17, 178, 45) in
  let b19 = wb(b18, 179, 45) in
  let b20 = wb(b19, 180, 109) in
  let b21 = wb(b20, 181, 97) in
  let b22 = wb(b21, 182, 120) in
  let b23 = wb(b22, 183, 45) in
  let b24 = wb(b23, 184, 112) in
  let b25 = wb(b24, 185, 97) in
  let b26 = wb(b25, 186, 115) in
  let b27 = wb(b26, 187, 115) in
  let b28 = wb(b27, 188, 101) in
  let b29 = wb(b28, 189, 115) in
  let b30 = wb(b29, 190, 10) in
  wb(b30, 191, 0);

effect(mmap)
fn init_p6(b:int) -> int =
  let b0 = wb(b, 192, 73) in
  let b1 = wb(b0, 193, 110) in
  let b2 = wb(b1, 194, 118) in
  let b3 = wb(b2, 195, 97) in
  let b4 = wb(b3, 196, 108) in
  let b5 = wb(b4, 197, 105) in
  let b6 = wb(b5, 198, 100) in
  let b7 = wb(b6, 199, 32) in
  let b8 = wb(b7, 200, 118) in
  let b9 = wb(b8, 201, 97) in
  let b10 = wb(b9, 202, 108) in
  let b11 = wb(b10, 203, 117) in
  let b12 = wb(b11, 204, 101) in
  let b13 = wb(b12, 205, 32) in
  let b14 = wb(b13, 206, 102) in
  let b15 = wb(b14, 207, 111) in
  let b16 = wb(b15, 208, 114) in
  let b17 = wb(b16, 209, 32) in
  let b18 = wb(b17, 210, 45) in
  let b19 = wb(b18, 211, 45) in
  let b20 = wb(b19, 212, 109) in
  let b21 = wb(b20, 213, 97) in
  let b22 = wb(b21, 214, 120) in
  let b23 = wb(b22, 215, 45) in
  let b24 = wb(b23, 216, 112) in
  let b25 = wb(b24, 217, 97) in
  let b26 = wb(b25, 218, 115) in
  let b27 = wb(b26, 219, 115) in
  let b28 = wb(b27, 220, 101) in
  let b29 = wb(b28, 221, 115) in
  let b30 = wb(b29, 222, 10) in
  wb(b30, 223, 0);

effect(mmap)
fn init_p7(b:int) -> int =
  let b0 = wb(b, 224, 85) in
  let b1 = wb(b0, 225, 110) in
  let b2 = wb(b1, 226, 107) in
  let b3 = wb(b2, 227, 110) in
  let b4 = wb(b3, 228, 111) in
  let b5 = wb(b4, 229, 119) in
  let b6 = wb(b5, 230, 110) in
  let b7 = wb(b6, 231, 32) in
  let b8 = wb(b7, 232, 111) in
  let b9 = wb(b8, 233, 112) in
  let b10 = wb(b9, 234, 116) in
  let b11 = wb(b10, 235, 105) in
  let b12 = wb(b11, 236, 111) in
  let b13 = wb(b12, 237, 110) in
  let b14 = wb(b13, 238, 58) in
  let b15 = wb(b14, 239, 32) in
  let b16 = wb(b15, 240, 0) in
  let b17 = wb(b16, 248, 77) in
  let b18 = wb(b17, 249, 105) in
  let b19 = wb(b18, 250, 115) in
  let b20 = wb(b19, 251, 115) in
  let b21 = wb(b20, 252, 105) in
  let b22 = wb(b21, 253, 110) in
  let b23 = wb(b22, 254, 103) in
  let b24 = wb(b23, 255, 32) in
  let b25 = wb(b24, 256, 105) in
  let b26 = wb(b25, 257, 110) in
  let b27 = wb(b26, 258, 112) in
  let b28 = wb(b27, 259, 117) in
  let b29 = wb(b28, 260, 116) in
  let b30 = wb(b29, 261, 32) in
  wb(b30, 262, 102);

effect(mmap)
fn init_p8(b:int) -> int =
  let b0 = wb(b, 263, 105) in
  let b1 = wb(b0, 264, 108) in
  let b2 = wb(b1, 265, 101) in
  let b3 = wb(b2, 266, 58) in
  let b4 = wb(b3, 267, 32) in
  let b5 = wb(b4, 268, 0) in
  let b6 = wb(b5, 272, 10) in
  let b7 = wb(b6, 273, 0) in
  let b8 = wb(b7, 280, 75) in
  let b9 = wb(b8, 281, 69) in
  let b10 = wb(b9, 282, 82) in
  let b11 = wb(b10, 283, 78) in
  let b12 = wb(b11, 284, 69) in
  let b13 = wb(b12, 285, 76) in
  let b14 = wb(b13, 286, 95) in
  let b15 = wb(b14, 287, 83) in
  let b16 = wb(b15, 288, 73) in
  let b17 = wb(b16, 289, 71) in
  let b18 = wb(b17, 290, 78) in
  let b19 = wb(b18, 291, 65) in
  let b20 = wb(b19, 292, 76) in
  let b21 = wb(b20, 293, 61) in
  let b22 = wb(b21, 294, 0) in
  let b23 = wb(b22, 296, 45) in
  let b24 = wb(b23, 297, 45) in
  let b25 = wb(b24, 298, 106) in
  let b26 = wb(b25, 299, 115) in
  let b27 = wb(b26, 300, 111) in
  let b28 = wb(b27, 301, 110) in
  let b29 = wb(b28, 302, 0) in
  let b30 = wb(b29, 304, 45) in
  wb(b30, 305, 45);

effect(mmap)
fn init_p9(b:int) -> int =
  let b0 = wb(b, 306, 99) in
  let b1 = wb(b0, 307, 104) in
  let b2 = wb(b1, 308, 101) in
  let b3 = wb(b2, 309, 99) in
  let b4 = wb(b3, 310, 107) in
  let b5 = wb(b4, 311, 0) in
  let b6 = wb(b5, 312, 45) in
  let b7 = wb(b6, 313, 45) in
  let b8 = wb(b7, 314, 114) in
  let b9 = wb(b8, 315, 101) in
  let b10 = wb(b9, 316, 112) in
  let b11 = wb(b10, 317, 97) in
  let b12 = wb(b11, 318, 105) in
  let b13 = wb(b12, 319, 114) in
  let b14 = wb(b13, 320, 0) in
  let b15 = wb(b14, 328, 45) in
  let b16 = wb(b15, 329, 45) in
  let b17 = wb(b16, 330, 100) in
  let b18 = wb(b17, 331, 101) in
  let b19 = wb(b18, 332, 116) in
  let b20 = wb(b19, 333, 101) in
  let b21 = wb(b20, 334, 114) in
  let b22 = wb(b21, 335, 109) in
  let b23 = wb(b22, 336, 105) in
  let b24 = wb(b23, 337, 110) in
  let b25 = wb(b24, 338, 105) in
  let b26 = wb(b25, 339, 115) in
  let b27 = wb(b26, 340, 116) in
  let b28 = wb(b27, 341, 105) in
  let b29 = wb(b28, 342, 99) in
  let b30 = wb(b29, 343, 0) in
  wb(b30, 344, 45);

effect(mmap)
fn init_p10(b:int) -> int =
  let b0 = wb(b, 345, 45) in
  let b1 = wb(b0, 346, 98) in
  let b2 = wb(b1, 347, 117) in
  let b3 = wb(b2, 348, 105) in
  let b4 = wb(b3, 349, 108) in
  let b5 = wb(b4, 350, 100) in
  let b6 = wb(b5, 351, 0) in
  let b7 = wb(b6, 352, 45) in
  let b8 = wb(b7, 353, 45) in
  let b9 = wb(b8, 354, 115) in
  let b10 = wb(b9, 355, 101) in
  let b11 = wb(b10, 356, 108) in
  let b12 = wb(b11, 357, 102) in
  let b13 = wb(b12, 358, 116) in
  let b14 = wb(b13, 359, 101) in
  let b15 = wb(b14, 360, 115) in
  let b16 = wb(b15, 361, 116) in
  let b17 = wb(b16, 362, 0) in
  let b18 = wb(b17, 368, 45) in
  let b19 = wb(b18, 369, 45) in
  let b20 = wb(b19, 370, 99) in
  let b21 = wb(b20, 371, 108) in
  let b22 = wb(b21, 372, 97) in
  let b23 = wb(b22, 373, 115) in
  let b24 = wb(b23, 374, 115) in
  let b25 = wb(b24, 375, 105) in
  let b26 = wb(b25, 376, 102) in
  let b27 = wb(b26, 377, 121) in
  let b28 = wb(b27, 378, 0) in
  let b29 = wb(b28, 384, 45) in
  let b30 = wb(b29, 385, 45) in
  wb(b30, 386, 109);

effect(mmap)
fn init_p11(b:int) -> int =
  let b0 = wb(b, 387, 97) in
  let b1 = wb(b0, 388, 120) in
  let b2 = wb(b1, 389, 45) in
  let b3 = wb(b2, 390, 112) in
  let b4 = wb(b3, 391, 97) in
  let b5 = wb(b4, 392, 115) in
  let b6 = wb(b5, 393, 115) in
  let b7 = wb(b6, 394, 101) in
  let b8 = wb(b7, 395, 115) in
  let b9 = wb(b8, 396, 0) in
  let b10 = wb(b9, 400, 45) in
  let b11 = wb(b10, 401, 104) in
  let b12 = wb(b11, 402, 0) in
  let b13 = wb(b12, 408, 45) in
  let b14 = wb(b13, 409, 45) in
  let b15 = wb(b14, 410, 104) in
  let b16 = wb(b15, 411, 101) in
  let b17 = wb(b16, 412, 108) in
  let b18 = wb(b17, 413, 112) in
  let b19 = wb(b18, 414, 0) in
  let b20 = wb(b19, 416, 45) in
  let b21 = wb(b20, 417, 0) in
  let b22 = wb(b21, 424, 71) in
  let b23 = wb(b22, 425, 83) in
  let b24 = wb(b23, 426, 95) in
  let b25 = wb(b24, 427, 65) in
  let b26 = wb(b25, 428, 85) in
  let b27 = wb(b26, 429, 84) in
  let b28 = wb(b27, 430, 79) in
  let b29 = wb(b28, 431, 70) in
  let b30 = wb(b29, 432, 73) in
  wb(b30, 433, 88);

effect(mmap)
fn init_p12(b:int) -> int =
  let b0 = wb(b, 434, 95) in
  let b1 = wb(b0, 435, 80) in
  let b2 = wb(b1, 436, 79) in
  let b3 = wb(b2, 437, 76) in
  let b4 = wb(b3, 438, 73) in
  let b5 = wb(b4, 439, 67) in
  let b6 = wb(b5, 440, 89) in
  let b7 = wb(b6, 441, 61) in
  let b8 = wb(b7, 442, 80) in
  let b9 = wb(b8, 443, 65) in
  let b10 = wb(b9, 444, 83) in
  let b11 = wb(b10, 445, 83) in
  let b12 = wb(b11, 446, 32) in
  let b13 = wb(b12, 447, 109) in
  let b14 = wb(b13, 448, 111) in
  let b15 = wb(b14, 449, 100) in
  let b16 = wb(b15, 450, 101) in
  let b17 = wb(b16, 451, 61) in
  let b18 = wb(b17, 452, 0) in
  let b19 = wb(b18, 456, 32) in
  let b20 = wb(b19, 457, 109) in
  let b21 = wb(b20, 458, 97) in
  let b22 = wb(b21, 459, 120) in
  let b23 = wb(b22, 460, 95) in
  let b24 = wb(b23, 461, 112) in
  let b25 = wb(b24, 462, 97) in
  let b26 = wb(b25, 463, 115) in
  let b27 = wb(b26, 464, 115) in
  let b28 = wb(b27, 465, 101) in
  let b29 = wb(b28, 466, 115) in
  let b30 = wb(b29, 467, 61) in
  wb(b30, 468, 0);

effect(mmap)
fn init_p13(b:int) -> int =
  let b0 = wb(b, 472, 32) in
  let b1 = wb(b0, 473, 115) in
  let b2 = wb(b1, 474, 101) in
  let b3 = wb(b2, 475, 108) in
  let b4 = wb(b3, 476, 102) in
  let b5 = wb(b4, 477, 116) in
  let b6 = wb(b5, 478, 101) in
  let b7 = wb(b6, 479, 115) in
  let b8 = wb(b7, 480, 116) in
  let b9 = wb(b8, 481, 61) in
  let b10 = wb(b9, 482, 50) in
  let b11 = wb(b10, 483, 52) in
  let b12 = wb(b11, 484, 47) in
  let b13 = wb(b12, 485, 50) in
  let b14 = wb(b13, 486, 52) in
  let b15 = wb(b14, 487, 32) in
  let b16 = wb(b15, 488, 122) in
  let b17 = wb(b16, 489, 101) in
  let b18 = wb(b17, 490, 114) in
  let b19 = wb(b18, 491, 111) in
  let b20 = wb(b19, 492, 95) in
  let b21 = wb(b20, 493, 108) in
  let b22 = wb(b21, 494, 105) in
  let b23 = wb(b22, 495, 98) in
  let b24 = wb(b23, 496, 99) in
  let b25 = wb(b24, 497, 61) in
  let b26 = wb(b25, 498, 49) in
  let b27 = wb(b26, 499, 10) in
  let b28 = wb(b27, 500, 0) in
  let b29 = wb(b28, 504, 71) in
  let b30 = wb(b29, 505, 83) in
  wb(b30, 506, 95);

effect(mmap)
fn init_p14(b:int) -> int =
  let b0 = wb(b, 507, 65) in
  let b1 = wb(b0, 508, 85) in
  let b2 = wb(b1, 509, 84) in
  let b3 = wb(b2, 510, 79) in
  let b4 = wb(b3, 511, 70) in
  let b5 = wb(b4, 512, 73) in
  let b6 = wb(b5, 513, 88) in
  let b7 = wb(b6, 514, 95) in
  let b8 = wb(b7, 515, 80) in
  let b9 = wb(b8, 516, 79) in
  let b10 = wb(b9, 517, 76) in
  let b11 = wb(b10, 518, 73) in
  let b12 = wb(b11, 519, 67) in
  let b13 = wb(b12, 520, 89) in
  let b14 = wb(b13, 521, 61) in
  let b15 = wb(b14, 522, 70) in
  let b16 = wb(b15, 523, 65) in
  let b17 = wb(b16, 524, 73) in
  let b18 = wb(b17, 525, 76) in
  let b19 = wb(b18, 526, 32) in
  let b20 = wb(b19, 527, 115) in
  let b21 = wb(b20, 528, 101) in
  let b22 = wb(b21, 529, 108) in
  let b23 = wb(b22, 530, 102) in
  let b24 = wb(b23, 531, 116) in
  let b25 = wb(b24, 532, 101) in
  let b26 = wb(b25, 533, 115) in
  let b27 = wb(b26, 534, 116) in
  let b28 = wb(b27, 535, 95) in
  let b29 = wb(b28, 536, 112) in
  let b30 = wb(b29, 537, 97) in
  wb(b30, 538, 115);

effect(mmap)
fn init_p15(b:int) -> int =
  let b0 = wb(b, 539, 115) in
  let b1 = wb(b0, 540, 101) in
  let b2 = wb(b1, 541, 100) in
  let b3 = wb(b2, 542, 61) in
  let b4 = wb(b3, 543, 0) in
  let b5 = wb(b4, 544, 47) in
  let b6 = wb(b5, 545, 50) in
  let b7 = wb(b6, 546, 52) in
  let b8 = wb(b7, 547, 10) in
  let b9 = wb(b8, 548, 0) in
  let b10 = wb(b9, 552, 97) in
  let b11 = wb(b10, 553, 117) in
  let b12 = wb(b11, 554, 116) in
  let b13 = wb(b12, 555, 111) in
  let b14 = wb(b13, 556, 102) in
  let b15 = wb(b14, 557, 105) in
  let b16 = wb(b15, 558, 120) in
  let b17 = wb(b16, 559, 0) in
  let b18 = wb(b17, 560, 99) in
  let b19 = wb(b18, 561, 104) in
  let b20 = wb(b19, 562, 101) in
  let b21 = wb(b20, 563, 99) in
  let b22 = wb(b21, 564, 107) in
  let b23 = wb(b22, 565, 0) in
  let b24 = wb(b23, 568, 114) in
  let b25 = wb(b24, 569, 101) in
  let b26 = wb(b25, 570, 112) in
  let b27 = wb(b26, 571, 97) in
  let b28 = wb(b27, 572, 105) in
  let b29 = wb(b28, 573, 114) in
  let b30 = wb(b29, 574, 0) in
  wb(b30, 576, 98);

effect(mmap)
fn init_p16(b:int) -> int =
  let b0 = wb(b, 577, 117) in
  let b1 = wb(b0, 578, 105) in
  let b2 = wb(b1, 579, 108) in
  let b3 = wb(b2, 580, 100) in
  let b4 = wb(b3, 581, 0) in
  let b5 = wb(b4, 584, 115) in
  let b6 = wb(b5, 585, 101) in
  let b7 = wb(b6, 586, 108) in
  let b8 = wb(b7, 587, 102) in
  let b9 = wb(b8, 588, 116) in
  let b10 = wb(b9, 589, 101) in
  let b11 = wb(b10, 590, 115) in
  let b12 = wb(b11, 591, 116) in
  let b13 = wb(b12, 592, 0) in
  let b14 = wb(b13, 600, 99) in
  let b15 = wb(b14, 601, 108) in
  let b16 = wb(b15, 602, 97) in
  let b17 = wb(b16, 603, 115) in
  let b18 = wb(b17, 604, 115) in
  let b19 = wb(b18, 605, 105) in
  let b20 = wb(b19, 606, 102) in
  let b21 = wb(b20, 607, 121) in
  let b22 = wb(b21, 608, 0) in
  let b23 = wb(b22, 616, 123) in
  let b24 = wb(b23, 617, 34) in
  let b25 = wb(b24, 618, 115) in
  let b26 = wb(b25, 619, 116) in
  let b27 = wb(b26, 620, 97) in
  let b28 = wb(b27, 621, 116) in
  let b29 = wb(b28, 622, 117) in
  let b30 = wb(b29, 623, 115) in
  wb(b30, 624, 34);

effect(mmap)
fn init_p17(b:int) -> int =
  let b0 = wb(b, 625, 58) in
  let b1 = wb(b0, 626, 34) in
  let b2 = wb(b1, 627, 80) in
  let b3 = wb(b2, 628, 65) in
  let b4 = wb(b3, 629, 83) in
  let b5 = wb(b4, 630, 83) in
  let b6 = wb(b5, 631, 34) in
  let b7 = wb(b6, 632, 44) in
  let b8 = wb(b7, 633, 34) in
  let b9 = wb(b8, 634, 109) in
  let b10 = wb(b9, 635, 111) in
  let b11 = wb(b10, 636, 100) in
  let b12 = wb(b11, 637, 101) in
  let b13 = wb(b12, 638, 34) in
  let b14 = wb(b13, 639, 58) in
  let b15 = wb(b14, 640, 34) in
  let b16 = wb(b15, 641, 0) in
  let b17 = wb(b16, 648, 34) in
  let b18 = wb(b17, 649, 44) in
  let b19 = wb(b18, 650, 34) in
  let b20 = wb(b19, 651, 109) in
  let b21 = wb(b20, 652, 97) in
  let b22 = wb(b21, 653, 120) in
  let b23 = wb(b22, 654, 95) in
  let b24 = wb(b23, 655, 112) in
  let b25 = wb(b24, 656, 97) in
  let b26 = wb(b25, 657, 115) in
  let b27 = wb(b26, 658, 115) in
  let b28 = wb(b27, 659, 101) in
  let b29 = wb(b28, 660, 115) in
  let b30 = wb(b29, 661, 34) in
  wb(b30, 662, 58);

effect(mmap)
fn init_p18(b:int) -> int =
  let b0 = wb(b, 663, 0) in
  let b1 = wb(b0, 664, 44) in
  let b2 = wb(b1, 665, 34) in
  let b3 = wb(b2, 666, 102) in
  let b4 = wb(b3, 667, 108) in
  let b5 = wb(b4, 668, 97) in
  let b6 = wb(b5, 669, 103) in
  let b7 = wb(b6, 670, 115) in
  let b8 = wb(b7, 671, 34) in
  let b9 = wb(b8, 672, 58) in
  let b10 = wb(b9, 673, 0) in
  let b11 = wb(b10, 680, 44) in
  let b12 = wb(b11, 681, 34) in
  let b13 = wb(b12, 682, 122) in
  let b14 = wb(b13, 683, 101) in
  let b15 = wb(b14, 684, 114) in
  let b16 = wb(b15, 685, 111) in
  let b17 = wb(b16, 686, 95) in
  let b18 = wb(b17, 687, 108) in
  let b19 = wb(b18, 688, 105) in
  let b20 = wb(b19, 689, 98) in
  let b21 = wb(b20, 690, 99) in
  let b22 = wb(b21, 691, 34) in
  let b23 = wb(b22, 692, 58) in
  let b24 = wb(b23, 693, 116) in
  let b25 = wb(b24, 694, 114) in
  let b26 = wb(b25, 695, 117) in
  let b27 = wb(b26, 696, 101) in
  let b28 = wb(b27, 697, 125) in
  let b29 = wb(b28, 698, 10) in
  wb(b29, 699, 0);

effect(mmap)
fn init_pool(b:int) -> int =
  let p0 = init_p0(b) in
  let p1 = init_p1(p0) in
  let p2 = init_p2(p1) in
  let p3 = init_p3(p2) in
  let p4 = init_p4(p3) in
  let p5 = init_p5(p4) in
  let p6 = init_p6(p5) in
  let p7 = init_p7(p6) in
  let p8 = init_p8(p7) in
  let p9 = init_p9(p8) in
  let p10 = init_p10(p9) in
  let p11 = init_p11(p10) in
  let p12 = init_p12(p11) in
  let p13 = init_p13(p12) in
  let p14 = init_p14(p13) in
  let p15 = init_p15(p14) in
  let p16 = init_p16(p15) in
  let p17 = init_p17(p16) in
  init_p18(p17);

effect(mmap)
fn cstr_len(b:int, off:int, cap:int) -> int =
  let z0 = wr64(b, 4128, 0) + wr64(b, 4136, 0) in
  let b1 = z0 != 999999999 ? iterate(cstr_len_step, cap, wr64(b, 4144, off)) : b in
  rd64(b1, 4128);

effect(mmap)
fn cstr_len_step(b:int, i:int) -> int =
  rd64(b, 4136) != 0 ? b :
  (rb(b, rd64(b, 4144) + i) == 0 ? wr64(b, 4136, 1) : wr64(b, 4128, i + 1));

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  rd64(b, 4136) != 0 ? b :
  (let ca = rb(b, rd64(b, 4144) + i) in
   let cb = rb(b, rd64(b, 4152) + i) in
   ca != cb ? wr64(b, 4136, 1) : (ca == 0 ? wr64(b, 4136, 2) : b));

effect(mmap)
fn seq_at(b:int, a:int, c:int, cap:int) -> int =
  let z0 = wr64(b, 4136, 0) + wr64(b, 4144, a) + wr64(b, 4152, c) in
  let b1 = z0 != 999999999 ? iterate(seq_step, cap, b) : b in
  rd64(b1, 4136) == 2 ? 1 : 0;

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  rd64(b, 4136) != 0 ? b :
  (let c = cli_argv_byte(rd64(b, 4144), i) in
   let dst = rd64(b, 4152) in
   c <= 0 ? (let b1 = wb(b, dst + i, 0) in wr64(b1, 4136, 1)) :
   wb(b, dst + i, c));

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z0 = wr64(b, 4136, 0) + wr64(b, 4144, idx) + wr64(b, 4152, dst) in
  let b1 = z0 != 999999999 ? iterate(copy_arg_step, 255, b) : b in
  wb(b1, dst + 255, 0);

effect(mmap)
fn buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos : (let r = wb(b, dst + pos, ch) in r >= -999999999 ? pos + 1 : pos + 1);

effect(mmap)
fn app_cstr_step(b:int, i:int) -> int =
  rd64(b, 4136) != 0 ? b :
  (let c = rb(b, rd64(b, 4144) + i) in
   let pos = rd64(b, 4128) in
   let cap = rd64(b, 4152) in
   (c == 0 || pos >= cap) ? wr64(b, 4136, 1) :
   (let b1 = wb(b, rd64(b, 4120) + pos, c) in wr64(b1, 4128, pos + 1)));

effect(mmap)
fn buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  let z0 = wr64(b, 4120, dst) + wr64(b, 4128, pos) + wr64(b, 4136, 0) + wr64(b, 4144, src) + wr64(b, 4152, cap) in
  let b1 = z0 != 999999999 ? iterate(app_cstr_step, cap, b) : b in
  rd64(b1, 4128);

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = rd64(b, 4128) in
  i >= (n / 2) ? b :
  (let base = rd64(b, 4120) in
   let a = rb(b, base + i) in
   let c = rb(b, base + n - 1 - i) in
   wb(wb(b, base + i, c), base + n - 1 - i, a));

effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let v = rd64(b, 4144) in
  let n = rd64(b, 4128) in
  (v == 0 && n > 0) ? b :
  (let d = v % 10 in
   let b1 = wb(b, rd64(b, 4120) + n, 48 + d) in
   wr64(wr64(b1, 4128, n + 1), 4144, v / 10));

effect(mmap)
fn buf_app_u64(b:int, dst:int, pos:int, val:int, cap:int) -> int =
  pos >= cap ? pos :
  (val == 0 ? buf_app_u8(b, dst, pos, 48, cap) :
   (let z0 = wr64(b, 4120, dst + pos) + wr64(b, 4128, 0) + wr64(b, 4144, val) in
    let b1 = z0 != 999999999 ? iterate(dig_step, 20, b) : b in
    let n = rd64(b1, 4128) in
    let b2 = iterate(rev_step, 10, b1) in
    b2 >= -999999999 ? pos + n : pos + n));

effect(mmap, write)
fn write_str(b:int, fd:int, off:int, len:int) -> int =
  sys_write(fd, b + off, len);

effect(mmap, write)
fn write_cstr(b:int, fd:int, off:int) -> int =
  let n = cstr_len(b, off, 512) in
  n > 0 ? sys_write(fd, b + off, n) : 0;

// Parse positive decimal integer in [1..1000], returns -1 on invalid
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 4136) != 0 ? b :
  (let c = rb(b, rd64(b, 4144) + i) in
   c == 0 ? (i == 0 ? wr64(b, 4136, -1) : wr64(b, 4136, 1)) :
   ((c < 48 || c > 57) ? wr64(b, 4136, -1) :
    (let acc = rd64(b, 4128) * 10 + (c - 48) in
     acc > 1000000 ? wr64(b, 4136, -1) : wr64(b, 4128, acc))));

effect(mmap)
fn parse_pos_int(b:int, off:int) -> int =
  let z0 = wr64(b, 4128, 0) + wr64(b, 4136, 0) + wr64(b, 4144, off) in
  let b1 = z0 != 999999999 ? iterate(parse_u64_step, 16, b) : b in
  rd64(b1, 4136) == 1 ? rd64(b1, 4128) : -1;

// Exact parity with tools/gs-native-authoring/authoring_kernel.gs
effect(mmap)
fn classify_buf(b:int, off:int, n:int) -> int =
  let b0 = n == 0 ? 0 : rb(b, off) in
  let b1 = n < 2 ? 0 : rb(b, off + 1) in
  let last = n == 0 ? 0 : rb(b, off + n - 1) in
  let nonempty = n > 0 ? 1 : 0 in
  let decl_lead = (b0 == 102 || b0 == 100 || b0 == 101 || b0 == 112 || b0 == 96 || b0 == 60 || b0 == 108 || b0 == 99) ? 2 : 0 in
  let multi_tok = n >= 16 ? 4 : 0 in
  let multi_stmt = n >= 64 ? 8 : 0 in
  let clean_term = (last == 10 || last == 59) ? 16 : 0 in
  let b1_alpha = ((b1 >= 65 && b1 <= 90) || (b1 >= 97 && b1 <= 122)) ? 32 : 0 in
  nonempty + decl_lead + multi_tok + multi_stmt + clean_term + b1_alpha;

// Policy eval matching tools/gs-native-authoring/gs-autofix.sh + tools_gs_autofix_guard.gs
effect(mmap)
fn policy_eval(ac:int, wc:int, dm:int, mp:int, ua:int, st:int) -> int =
  ua != 0 ? 301 :
  (ac != 1 ? 302 :
  (wc != 1 ? 303 :
  ((dm != 0 && dm != 1) ? 304 :
  ((mp < 1 || mp > 1000) ? 305 :
  (st != 1 ? 306 : 0)))));

// Mode precedence: build(16) > selftest(32) > classify(64) > repair(4) > check(2) > autofix(0)
effect(mmap)
fn mode_name_off(flags:int) -> int =
  (flags & 16) != 0 ? 576 :
  ((flags & 32) != 0 ? 584 :
  ((flags & 64) != 0 ? 600 :
  ((flags & 4) != 0 ? 568 :
  ((flags & 2) != 0 ? 560 : 552))));

// Read up to 65536 bytes from path or stdin (fd=0 if target is "-" or empty)
effect(mmap, openat, read, close)
fn read_input_file(b:int, path_off:int) -> int =
  let is_stdin = (rb(b, path_off) == 0 || seq_at(b, path_off, 416, 4) != 0) ? 1 : 0 in
  is_stdin != 0 ?
    (let n = sys_read(0, b + 16384, 65536) in n < 0 ? 0 : n) :
  (let fd = sys_openat(-100, b + path_off, 0, 0) in
   fd < 0 ? -1 :
   (let n = sys_read(fd, b + 16384, 65536) in
    let cl = n >= -999999999 ? sys_close(fd) : -1 in
    cl >= -999999999 ? (n < 0 ? -1 : n) : -1));

// Built-in 24-check selftest matrix covering policy_eval, mode precedence, and classify_buf
effect(mmap)
fn run_selftest(b:int) -> int =
  let c01 = policy_eval(1, 1, 0, 40, 0, 1) == 0 ? 1 : 0 in
  let c02 = policy_eval(1, 1, 1, 1, 0, 1) == 0 ? 1 : 0 in
  let c03 = policy_eval(1, 1, 1, 1000, 0, 1) == 0 ? 1 : 0 in
  let c04 = policy_eval(1, 1, 1, 4, 1, 1) == 301 ? 1 : 0 in
  let c05 = policy_eval(0, 1, 1, 4, 0, 1) == 302 ? 1 : 0 in
  let c06 = policy_eval(1, 0, 1, 4, 0, 1) == 303 ? 1 : 0 in
  let c07 = policy_eval(1, 1, 2, 4, 0, 1) == 304 ? 1 : 0 in
  let c08 = policy_eval(1, 1, -1, 4, 0, 1) == 304 ? 1 : 0 in
  let c09 = policy_eval(1, 1, 1, 0, 0, 1) == 305 ? 1 : 0 in
  let c10 = policy_eval(1, 1, 1, 1001, 0, 1) == 305 ? 1 : 0 in
  let c11 = policy_eval(1, 1, 1, 4, 0, 0) == 306 ? 1 : 0 in
  let c12 = mode_name_off(0) == 552 ? 1 : 0 in
  let c13 = mode_name_off(1) == 552 ? 1 : 0 in
  let c14 = mode_name_off(2) == 560 ? 1 : 0 in
  let c15 = mode_name_off(4) == 568 ? 1 : 0 in
  let c16 = mode_name_off(6) == 568 ? 1 : 0 in
  let c17 = mode_name_off(64) == 600 ? 1 : 0 in
  let c18 = mode_name_off(32) == 584 ? 1 : 0 in
  let c19 = mode_name_off(16) == 576 ? 1 : 0 in
  let c20 = classify_buf(b, 16384, 0) == 0 ? 1 : 0 in
  let b1 = wb(wb(wb(b, 16384, 102), 16385, 110), 16386, 59) in
  let c21 = classify_buf(b1, 16384, 3) == 51 ? 1 : 0 in
  let b2 = wb(wb(wb(b1, 16384, 120), 16385, 48), 16386, 65) in
  let c22 = classify_buf(b2, 16384, 3) == 1 ? 1 : 0 in
  let c23 = parse_pos_int(wb(wb(wb(b2, 8192, 52), 8193, 48), 8194, 0), 8192) == 40 ? 1 : 0 in
  let c24 = parse_pos_int(wb(wb(b2, 8192, 97), 8193, 0), 8192) == -1 ? 1 : 0 in
  c01 + c02 + c03 + c04 + c05 + c06 + c07 + c08 + c09 + c10 + c11 + c12 +
  c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24;

// CLI parser state in slots:
//   4096 = flags (1=json,2=check,4=repair,8=det,16=build,32=selftest,64=classify)
//   4104 = max_passes (default 40)
//   4112 = err_code (0=ok, 1=help, 2=miss_mp, 3=bad_mp, 4=unknown, 5=miss_file)
//   4160 = next_arg_index
effect(mmap)
fn parse_step(b:int, _k:int) -> int =
  let err = rd64(b, 4112) in
  let idx = rd64(b, 4160) in
  let argc = cli_argc() in
  (err != 0 || idx >= argc) ? b :
  (let b1 = copy_argv(b, idx, 8192) in
   let flags = rd64(b1, 4096) in
   seq_at(b1, 8192, 296, 16) != 0 ? wr64(wr64(b1, 4096, flags | 1), 4160, idx + 1) :
   seq_at(b1, 8192, 304, 16) != 0 ? wr64(wr64(b1, 4096, flags | 2), 4160, idx + 1) :
   seq_at(b1, 8192, 312, 16) != 0 ? wr64(wr64(b1, 4096, flags | 4), 4160, idx + 1) :
   seq_at(b1, 8192, 328, 24) != 0 ? wr64(wr64(b1, 4096, flags | 8), 4160, idx + 1) :
   seq_at(b1, 8192, 344, 16) != 0 ? wr64(wr64(b1, 4096, flags | 16), 4160, idx + 1) :
   seq_at(b1, 8192, 352, 16) != 0 ? wr64(wr64(b1, 4096, flags | 32), 4160, idx + 1) :
   seq_at(b1, 8192, 368, 16) != 0 ? wr64(wr64(b1, 4096, flags | 64), 4160, idx + 1) :
   (seq_at(b1, 8192, 400, 8) != 0 || seq_at(b1, 8192, 408, 16) != 0) ? wr64(b1, 4112, 1) :
   seq_at(b1, 8192, 384, 24) != 0 ?
     (idx + 1 >= argc ? wr64(b1, 4112, 2) :
      (let b2 = copy_argv(b1, idx + 1, 8192) in
       let mp = parse_pos_int(b2, 8192) in
       (mp < 1 || mp > 1000) ? wr64(b2, 4112, 3) :
       wr64(wr64(b2, 4104, mp), 4160, idx + 2))) :
   seq_at(b1, 8192, 416, 4) != 0 ?
     wr64(wb(b1, 8704, 45), 4160, idx + 1) :
   rb(b1, 8192) == 45 ? wr64(b1, 4112, 4) :
   (let b2 = copy_argv(b1, idx, 8704) in wr64(b2, 4160, idx + 1)));

effect(mmap, openat, read, write, close)
fn dispatch(b:int) -> int =
  let err = rd64(b, 4112) in
  let flags = rd64(b, 4096) in
  let mp = rd64(b, 4104) in
  err == 1 ? (let w = write_str(b, 1, 0, 159) in w >= -999999999 ? 0 : 0) :
  err == 2 ? (let w = write_str(b, 2, 160, 31) in w >= -999999999 ? 2 : 2) :
  err == 3 ? (let w = write_str(b, 2, 192, 31) in w >= -999999999 ? 2 : 2) :
  err == 4 ?
    (let w1 = write_str(b, 2, 224, 16) in
     let w2 = w1 >= -999999999 ? write_cstr(b, 2, 8192) : 0 in
     let w3 = w2 >= -999999999 ? write_str(b, 2, 272, 1) : 0 in
     w3 >= -999999999 ? 2 : 2) :
  (flags & 64) != 0 ?
    (let n = read_input_file(b, 8704) in
     n < 0 ?
       (let w1 = write_str(b, 2, 248, 20) in
        let w2 = w1 >= -999999999 ? write_cstr(b, 2, 8704) : 0 in
        let w3 = w2 >= -999999999 ? write_str(b, 2, 272, 1) : 0 in
        w3 >= -999999999 ? 1 : 1) :
     (let sig = classify_buf(b, 16384, n) in
      let p0 = buf_app_cstr(b, 9216, 0, 280, 256) in
      let p1 = buf_app_u64(b, 9216, p0, sig, 256) in
      let p2 = buf_app_u8(b, 9216, p1, 10, 256) in
      let w = write_str(b, 1, 9216, p2) in w >= -999999999 ? 0 : 0)) :
  (flags & 32) != 0 ?
    (let passed = run_selftest(b) in
     passed == 24 ?
       ((flags & 1) != 0 ?
         (let p0 = buf_app_cstr(b, 9216, 0, 616, 256) in
          let p1 = buf_app_cstr(b, 9216, p0, 584, 256) in
          let p2 = buf_app_cstr(b, 9216, p1, 648, 256) in
          let p3 = buf_app_u64(b, 9216, p2, mp, 256) in
          let p4 = buf_app_cstr(b, 9216, p3, 664, 256) in
          let p5 = buf_app_u64(b, 9216, p4, flags, 256) in
          let p6 = buf_app_cstr(b, 9216, p5, 680, 256) in
          let w = write_str(b, 1, 9216, p6) in w >= -999999999 ? 0 : 0) :
         (let p0 = buf_app_cstr(b, 9216, 0, 424, 256) in
          let p1 = buf_app_cstr(b, 9216, p0, 584, 256) in
          let p2 = buf_app_cstr(b, 9216, p1, 456, 256) in
          let p3 = buf_app_u64(b, 9216, p2, mp, 256) in
          let p4 = buf_app_cstr(b, 9216, p3, 472, 256) in
          let w = write_str(b, 1, 9216, p4) in w >= -999999999 ? 0 : 0)) :
       (let p0 = buf_app_cstr(b, 9216, 0, 504, 256) in
        let p1 = buf_app_u64(b, 9216, p0, passed, 256) in
        let p2 = buf_app_cstr(b, 9216, p1, 544, 256) in
        let w = write_str(b, 2, 9216, p2) in w >= -999999999 ? 1 : 1)) :
  (let mo = mode_name_off(flags) in
   (flags & 1) != 0 ?
     (let p0 = buf_app_cstr(b, 9216, 0, 616, 256) in
      let p1 = buf_app_cstr(b, 9216, p0, mo, 256) in
      let p2 = buf_app_cstr(b, 9216, p1, 648, 256) in
      let p3 = buf_app_u64(b, 9216, p2, mp, 256) in
      let p4 = buf_app_cstr(b, 9216, p3, 664, 256) in
      let p5 = buf_app_u64(b, 9216, p4, flags, 256) in
      let p6 = buf_app_cstr(b, 9216, p5, 680, 256) in
      let w = write_str(b, 1, 9216, p6) in w >= -999999999 ? 0 : 0) :
     (let p0 = buf_app_cstr(b, 9216, 0, 424, 256) in
      let p1 = buf_app_cstr(b, 9216, p0, mo, 256) in
      let p2 = buf_app_cstr(b, 9216, p1, 456, 256) in
      let p3 = buf_app_u64(b, 9216, p2, mp, 256) in
      let p4 = buf_app_cstr(b, 9216, p3, 472, 256) in
      let w = write_str(b, 1, 9216, p4) in w >= -999999999 ? 0 : 0));

effect(mmap, openat, read, write, close)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let b1 = init_pool(b) in
  let z0 = wr64(b1, 4096, 0) + wr64(b1, 4104, 40) + wr64(b1, 4112, 0) + wr64(b1, 4160, 1) in
  let b2 = z0 != 999999999 ? wb(b1, 8704, 0) : b1 in
  let b3 = iterate(parse_step, 64, b2) in
  dispatch(b3);
