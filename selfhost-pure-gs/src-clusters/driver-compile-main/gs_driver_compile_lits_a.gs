// Pure-GS Unit 6 literal table (Part A of 3) — split from gs_driver_compile_main.gs
// Depends only on builtin buf_set_byte; zero libc, DET=true.

// ---- Literals ----
effect(mmap)
fn lit_version(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 118) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 55) + buf_set_byte(b, 15, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 40) + buf_set_byte(b, 17, 122) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 115)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 109) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 97) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 104) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 113) + buf_set_byte(b, 37, 117) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 47) + buf_set_byte(b, 42, 112) + buf_set_byte(b, 43, 97)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 116) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 104) + buf_set_byte(b, 47, 47)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 100) + buf_set_byte(b, 49, 101) + buf_set_byte(b, 50, 100) + buf_set_byte(b, 51, 117)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 32) + buf_set_byte(b, 54, 43) + buf_set_byte(b, 55, 32)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 97) + buf_set_byte(b, 58, 99) + buf_set_byte(b, 59, 104)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 100) + buf_set_byte(b, 62, 32) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 109) + buf_set_byte(b, 65, 112) + buf_set_byte(b, 66, 111) + buf_set_byte(b, 67, 114)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 116) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 115) + buf_set_byte(b, 71, 116)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 100) + buf_set_byte(b, 73, 32) + buf_set_byte(b, 74, 98) + buf_set_byte(b, 75, 117)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 108) + buf_set_byte(b, 78, 100) + buf_set_byte(b, 79, 47)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 114) + buf_set_byte(b, 81, 117) + buf_set_byte(b, 82, 110) + buf_set_byte(b, 83, 47)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 116) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 115) + buf_set_byte(b, 87, 116)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 41) + buf_set_byte(b, 89, 10) + buf_set_byte(b, 90, 0)) & 0 in
  90 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 91) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 45) + buf_set_byte(b, 27, 118)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 105) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 121) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 116)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 107) + buf_set_byte(b, 39, 124)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 45) + buf_set_byte(b, 41, 45) + buf_set_byte(b, 42, 102) + buf_set_byte(b, 43, 105)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 120) + buf_set_byte(b, 45, 101) + buf_set_byte(b, 46, 100) + buf_set_byte(b, 47, 45)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 112) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 105) + buf_set_byte(b, 51, 110)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 116) + buf_set_byte(b, 53, 93) + buf_set_byte(b, 54, 32) + buf_set_byte(b, 55, 91)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 45) + buf_set_byte(b, 57, 45) + buf_set_byte(b, 58, 106) + buf_set_byte(b, 59, 115)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 111) + buf_set_byte(b, 61, 110) + buf_set_byte(b, 62, 93) + buf_set_byte(b, 63, 10)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 32) + buf_set_byte(b, 65, 32) + buf_set_byte(b, 66, 32) + buf_set_byte(b, 67, 32)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 32) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 32) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 95) + buf_set_byte(b, 74, 100) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 118) + buf_set_byte(b, 78, 101) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 112) + buf_set_byte(b, 82, 51) + buf_set_byte(b, 83, 46)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 101) + buf_set_byte(b, 85, 108) + buf_set_byte(b, 86, 102) + buf_set_byte(b, 87, 32)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 45) + buf_set_byte(b, 89, 45) + buf_set_byte(b, 90, 100) + buf_set_byte(b, 91, 111)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 99) + buf_set_byte(b, 93, 116) + buf_set_byte(b, 94, 111) + buf_set_byte(b, 95, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 32) + buf_set_byte(b, 97, 91) + buf_set_byte(b, 98, 114) + buf_set_byte(b, 99, 111)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 111) + buf_set_byte(b, 101, 116) + buf_set_byte(b, 102, 93) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 32) + buf_set_byte(b, 105, 32) + buf_set_byte(b, 106, 32) + buf_set_byte(b, 107, 32)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 32) + buf_set_byte(b, 109, 32) + buf_set_byte(b, 110, 32) + buf_set_byte(b, 111, 103)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 115) + buf_set_byte(b, 113, 95) + buf_set_byte(b, 114, 100) + buf_set_byte(b, 115, 114)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 105) + buf_set_byte(b, 117, 118) + buf_set_byte(b, 118, 101) + buf_set_byte(b, 119, 114)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 95) + buf_set_byte(b, 121, 112) + buf_set_byte(b, 122, 51) + buf_set_byte(b, 123, 46)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 101) + buf_set_byte(b, 125, 108) + buf_set_byte(b, 126, 102) + buf_set_byte(b, 127, 32)) & 0 in
  let _k32 = (buf_set_byte(b, 128, 45) + buf_set_byte(b, 129, 45) + buf_set_byte(b, 130, 98) + buf_set_byte(b, 131, 111)) & 0 in
  let _k33 = (buf_set_byte(b, 132, 111) + buf_set_byte(b, 133, 116) + buf_set_byte(b, 134, 115) + buf_set_byte(b, 135, 116)) & 0 in
  let _k34 = (buf_set_byte(b, 136, 114) + buf_set_byte(b, 137, 97) + buf_set_byte(b, 138, 112) + buf_set_byte(b, 139, 32)) & 0 in
  let _k35 = (buf_set_byte(b, 140, 91) + buf_set_byte(b, 141, 115) + buf_set_byte(b, 142, 101) + buf_set_byte(b, 143, 101)) & 0 in
  let _k36 = (buf_set_byte(b, 144, 100) + buf_set_byte(b, 145, 95) + buf_set_byte(b, 146, 103) + buf_set_byte(b, 147, 101)) & 0 in
  let _k37 = (buf_set_byte(b, 148, 110) + buf_set_byte(b, 149, 95) + buf_set_byte(b, 150, 100) + buf_set_byte(b, 151, 105)) & 0 in
  let _k38 = (buf_set_byte(b, 152, 114) + buf_set_byte(b, 153, 93) + buf_set_byte(b, 154, 10) + buf_set_byte(b, 155, 32)) & 0 in
  let _k39 = (buf_set_byte(b, 156, 32) + buf_set_byte(b, 157, 32) + buf_set_byte(b, 158, 32) + buf_set_byte(b, 159, 32)) & 0 in
  let _k40 = (buf_set_byte(b, 160, 32) + buf_set_byte(b, 161, 32) + buf_set_byte(b, 162, 103) + buf_set_byte(b, 163, 115)) & 0 in
  let _k41 = (buf_set_byte(b, 164, 95) + buf_set_byte(b, 165, 100) + buf_set_byte(b, 166, 114) + buf_set_byte(b, 167, 105)) & 0 in
  let _k42 = (buf_set_byte(b, 168, 118) + buf_set_byte(b, 169, 101) + buf_set_byte(b, 170, 114) + buf_set_byte(b, 171, 95)) & 0 in
  let _k43 = (buf_set_byte(b, 172, 112) + buf_set_byte(b, 173, 51) + buf_set_byte(b, 174, 46) + buf_set_byte(b, 175, 101)) & 0 in
  let _k44 = (buf_set_byte(b, 176, 108) + buf_set_byte(b, 177, 102) + buf_set_byte(b, 178, 32) + buf_set_byte(b, 179, 45)) & 0 in
  let _k45 = (buf_set_byte(b, 180, 45) + buf_set_byte(b, 181, 108) + buf_set_byte(b, 182, 105) + buf_set_byte(b, 183, 115)) & 0 in
  let _k46 = (buf_set_byte(b, 184, 116) + buf_set_byte(b, 185, 45) + buf_set_byte(b, 186, 100) + buf_set_byte(b, 187, 101)) & 0 in
  let _k47 = (buf_set_byte(b, 188, 112) + buf_set_byte(b, 189, 115) + buf_set_byte(b, 190, 32) + buf_set_byte(b, 191, 60)) & 0 in
  let _k48 = (buf_set_byte(b, 192, 115) + buf_set_byte(b, 193, 114) + buf_set_byte(b, 194, 99) + buf_set_byte(b, 195, 46)) & 0 in
  let _k49 = (buf_set_byte(b, 196, 103) + buf_set_byte(b, 197, 115) + buf_set_byte(b, 198, 62) + buf_set_byte(b, 199, 10)) & 0 in
  let _k50 = (buf_set_byte(b, 200, 32) + buf_set_byte(b, 201, 32) + buf_set_byte(b, 202, 32) + buf_set_byte(b, 203, 32)) & 0 in
  let _k51 = (buf_set_byte(b, 204, 32) + buf_set_byte(b, 205, 32) + buf_set_byte(b, 206, 32) + buf_set_byte(b, 207, 103)) & 0 in
  let _k52 = (buf_set_byte(b, 208, 115) + buf_set_byte(b, 209, 95) + buf_set_byte(b, 210, 100) + buf_set_byte(b, 211, 114)) & 0 in
  let _k53 = (buf_set_byte(b, 212, 105) + buf_set_byte(b, 213, 118) + buf_set_byte(b, 214, 101) + buf_set_byte(b, 215, 114)) & 0 in
  let _k54 = (buf_set_byte(b, 216, 95) + buf_set_byte(b, 217, 112) + buf_set_byte(b, 218, 51) + buf_set_byte(b, 219, 46)) & 0 in
  let _k55 = (buf_set_byte(b, 220, 101) + buf_set_byte(b, 221, 108) + buf_set_byte(b, 222, 102) + buf_set_byte(b, 223, 32)) & 0 in
  let _k56 = (buf_set_byte(b, 224, 45) + buf_set_byte(b, 225, 45) + buf_set_byte(b, 226, 99) + buf_set_byte(b, 227, 111)) & 0 in
  let _k57 = (buf_set_byte(b, 228, 109) + buf_set_byte(b, 229, 112) + buf_set_byte(b, 230, 105) + buf_set_byte(b, 231, 108)) & 0 in
  let _k58 = (buf_set_byte(b, 232, 101) + buf_set_byte(b, 233, 32) + buf_set_byte(b, 234, 60) + buf_set_byte(b, 235, 115)) & 0 in
  let _k59 = (buf_set_byte(b, 236, 114) + buf_set_byte(b, 237, 99) + buf_set_byte(b, 238, 46) + buf_set_byte(b, 239, 103)) & 0 in
  let _k60 = (buf_set_byte(b, 240, 115) + buf_set_byte(b, 241, 62) + buf_set_byte(b, 242, 32) + buf_set_byte(b, 243, 60)) & 0 in
  let _k61 = (buf_set_byte(b, 244, 111) + buf_set_byte(b, 245, 117) + buf_set_byte(b, 246, 116) + buf_set_byte(b, 247, 46)) & 0 in
  let _k62 = (buf_set_byte(b, 248, 101) + buf_set_byte(b, 249, 108) + buf_set_byte(b, 250, 102) + buf_set_byte(b, 251, 62)) & 0 in
  let _k63 = (buf_set_byte(b, 252, 32) + buf_set_byte(b, 253, 91) + buf_set_byte(b, 254, 102) + buf_set_byte(b, 255, 108)) & 0 in
  let _k64 = (buf_set_byte(b, 256, 97) + buf_set_byte(b, 257, 103) + buf_set_byte(b, 258, 115) + buf_set_byte(b, 259, 46)) & 0 in
  let _k65 = (buf_set_byte(b, 260, 46) + buf_set_byte(b, 261, 46) + buf_set_byte(b, 262, 93) + buf_set_byte(b, 263, 10)) & 0 in
  let _k66 = (buf_set_byte(b, 264, 32) + buf_set_byte(b, 265, 32) + buf_set_byte(b, 266, 32) + buf_set_byte(b, 267, 32)) & 0 in
  let _k67 = (buf_set_byte(b, 268, 32) + buf_set_byte(b, 269, 32) + buf_set_byte(b, 270, 32) + buf_set_byte(b, 271, 103)) & 0 in
  let _k68 = (buf_set_byte(b, 272, 115) + buf_set_byte(b, 273, 95) + buf_set_byte(b, 274, 100) + buf_set_byte(b, 275, 114)) & 0 in
  let _k69 = (buf_set_byte(b, 276, 105) + buf_set_byte(b, 277, 118) + buf_set_byte(b, 278, 101) + buf_set_byte(b, 279, 114)) & 0 in
  let _k70 = (buf_set_byte(b, 280, 95) + buf_set_byte(b, 281, 112) + buf_set_byte(b, 282, 51) + buf_set_byte(b, 283, 46)) & 0 in
  let _k71 = (buf_set_byte(b, 284, 101) + buf_set_byte(b, 285, 108) + buf_set_byte(b, 286, 102) + buf_set_byte(b, 287, 32)) & 0 in
  let _k72 = (buf_set_byte(b, 288, 45) + buf_set_byte(b, 289, 45) + buf_set_byte(b, 290, 100) + buf_set_byte(b, 291, 101)) & 0 in
  let _k73 = (buf_set_byte(b, 292, 116) + buf_set_byte(b, 293, 45) + buf_set_byte(b, 294, 99) + buf_set_byte(b, 295, 111)) & 0 in
  let _k74 = (buf_set_byte(b, 296, 109) + buf_set_byte(b, 297, 112) + buf_set_byte(b, 298, 105) + buf_set_byte(b, 299, 108)) & 0 in
  let _k75 = (buf_set_byte(b, 300, 101) + buf_set_byte(b, 301, 32) + buf_set_byte(b, 302, 60) + buf_set_byte(b, 303, 115)) & 0 in
  let _k76 = (buf_set_byte(b, 304, 114) + buf_set_byte(b, 305, 99) + buf_set_byte(b, 306, 46) + buf_set_byte(b, 307, 103)) & 0 in
  let _k77 = (buf_set_byte(b, 308, 115) + buf_set_byte(b, 309, 62) + buf_set_byte(b, 310, 32) + buf_set_byte(b, 311, 60)) & 0 in
  let _k78 = (buf_set_byte(b, 312, 111) + buf_set_byte(b, 313, 117) + buf_set_byte(b, 314, 116) + buf_set_byte(b, 315, 46)) & 0 in
  let _k79 = (buf_set_byte(b, 316, 101) + buf_set_byte(b, 317, 108) + buf_set_byte(b, 318, 102) + buf_set_byte(b, 319, 62)) & 0 in
  let _k80 = (buf_set_byte(b, 320, 32) + buf_set_byte(b, 321, 91) + buf_set_byte(b, 322, 102) + buf_set_byte(b, 323, 108)) & 0 in
  let _k81 = (buf_set_byte(b, 324, 97) + buf_set_byte(b, 325, 103) + buf_set_byte(b, 326, 115) + buf_set_byte(b, 327, 46)) & 0 in
  let _k82 = (buf_set_byte(b, 328, 46) + buf_set_byte(b, 329, 46) + buf_set_byte(b, 330, 93) + buf_set_byte(b, 331, 10)) & 0 in
  let _k83 = (buf_set_byte(b, 332, 32) + buf_set_byte(b, 333, 32) + buf_set_byte(b, 334, 32) + buf_set_byte(b, 335, 32)) & 0 in
  let _k84 = (buf_set_byte(b, 336, 32) + buf_set_byte(b, 337, 32) + buf_set_byte(b, 338, 32) + buf_set_byte(b, 339, 103)) & 0 in
  let _k85 = (buf_set_byte(b, 340, 115) + buf_set_byte(b, 341, 95) + buf_set_byte(b, 342, 100) + buf_set_byte(b, 343, 114)) & 0 in
  let _k86 = (buf_set_byte(b, 344, 105) + buf_set_byte(b, 345, 118) + buf_set_byte(b, 346, 101) + buf_set_byte(b, 347, 114)) & 0 in
  let _k87 = (buf_set_byte(b, 348, 95) + buf_set_byte(b, 349, 112) + buf_set_byte(b, 350, 51) + buf_set_byte(b, 351, 46)) & 0 in
  let _k88 = (buf_set_byte(b, 352, 101) + buf_set_byte(b, 353, 108) + buf_set_byte(b, 354, 102) + buf_set_byte(b, 355, 32)) & 0 in
  let _k89 = (buf_set_byte(b, 356, 98) + buf_set_byte(b, 357, 117) + buf_set_byte(b, 358, 105) + buf_set_byte(b, 359, 108)) & 0 in
  let _k90 = (buf_set_byte(b, 360, 100) + buf_set_byte(b, 361, 32) + buf_set_byte(b, 362, 60) + buf_set_byte(b, 363, 115)) & 0 in
  let _k91 = (buf_set_byte(b, 364, 114) + buf_set_byte(b, 365, 99) + buf_set_byte(b, 366, 46) + buf_set_byte(b, 367, 103)) & 0 in
  let _k92 = (buf_set_byte(b, 368, 115) + buf_set_byte(b, 369, 62) + buf_set_byte(b, 370, 32) + buf_set_byte(b, 371, 60)) & 0 in
  let _k93 = (buf_set_byte(b, 372, 111) + buf_set_byte(b, 373, 117) + buf_set_byte(b, 374, 116) + buf_set_byte(b, 375, 46)) & 0 in
  let _k94 = (buf_set_byte(b, 376, 101) + buf_set_byte(b, 377, 108) + buf_set_byte(b, 378, 102) + buf_set_byte(b, 379, 62)) & 0 in
  let _k95 = (buf_set_byte(b, 380, 32) + buf_set_byte(b, 381, 91) + buf_set_byte(b, 382, 102) + buf_set_byte(b, 383, 108)) & 0 in
  let _k96 = (buf_set_byte(b, 384, 97) + buf_set_byte(b, 385, 103) + buf_set_byte(b, 386, 115) + buf_set_byte(b, 387, 46)) & 0 in
  let _k97 = (buf_set_byte(b, 388, 46) + buf_set_byte(b, 389, 46) + buf_set_byte(b, 390, 93) + buf_set_byte(b, 391, 10)) & 0 in
  let _k98 = (buf_set_byte(b, 392, 32) + buf_set_byte(b, 393, 32) + buf_set_byte(b, 394, 32) + buf_set_byte(b, 395, 32)) & 0 in
  let _k99 = (buf_set_byte(b, 396, 32) + buf_set_byte(b, 397, 32) + buf_set_byte(b, 398, 32) + buf_set_byte(b, 399, 103)) & 0 in
  let _k100 = (buf_set_byte(b, 400, 115) + buf_set_byte(b, 401, 95) + buf_set_byte(b, 402, 100) + buf_set_byte(b, 403, 114)) & 0 in
  let _k101 = (buf_set_byte(b, 404, 105) + buf_set_byte(b, 405, 118) + buf_set_byte(b, 406, 101) + buf_set_byte(b, 407, 114)) & 0 in
  let _k102 = (buf_set_byte(b, 408, 95) + buf_set_byte(b, 409, 112) + buf_set_byte(b, 410, 51) + buf_set_byte(b, 411, 46)) & 0 in
  let _k103 = (buf_set_byte(b, 412, 101) + buf_set_byte(b, 413, 108) + buf_set_byte(b, 414, 102) + buf_set_byte(b, 415, 32)) & 0 in
  let _k104 = (buf_set_byte(b, 416, 114) + buf_set_byte(b, 417, 117) + buf_set_byte(b, 418, 110) + buf_set_byte(b, 419, 32)) & 0 in
  let _k105 = (buf_set_byte(b, 420, 60) + buf_set_byte(b, 421, 115) + buf_set_byte(b, 422, 114) + buf_set_byte(b, 423, 99)) & 0 in
  let _k106 = (buf_set_byte(b, 424, 46) + buf_set_byte(b, 425, 103) + buf_set_byte(b, 426, 115) + buf_set_byte(b, 427, 62)) & 0 in
  let _k107 = (buf_set_byte(b, 428, 32) + buf_set_byte(b, 429, 91) + buf_set_byte(b, 430, 102) + buf_set_byte(b, 431, 108)) & 0 in
  let _k108 = (buf_set_byte(b, 432, 97) + buf_set_byte(b, 433, 103) + buf_set_byte(b, 434, 115) + buf_set_byte(b, 435, 46)) & 0 in
  let _k109 = (buf_set_byte(b, 436, 46) + buf_set_byte(b, 437, 46) + buf_set_byte(b, 438, 93) + buf_set_byte(b, 439, 10)) & 0 in
  let _k110 = (buf_set_byte(b, 440, 32) + buf_set_byte(b, 441, 32) + buf_set_byte(b, 442, 32) + buf_set_byte(b, 443, 32)) & 0 in
  let _k111 = (buf_set_byte(b, 444, 32) + buf_set_byte(b, 445, 32) + buf_set_byte(b, 446, 32) + buf_set_byte(b, 447, 103)) & 0 in
  let _k112 = (buf_set_byte(b, 448, 115) + buf_set_byte(b, 449, 95) + buf_set_byte(b, 450, 100) + buf_set_byte(b, 451, 114)) & 0 in
  let _k113 = (buf_set_byte(b, 452, 105) + buf_set_byte(b, 453, 118) + buf_set_byte(b, 454, 101) + buf_set_byte(b, 455, 114)) & 0 in
  let _k114 = (buf_set_byte(b, 456, 95) + buf_set_byte(b, 457, 112) + buf_set_byte(b, 458, 51) + buf_set_byte(b, 459, 46)) & 0 in
  let _k115 = (buf_set_byte(b, 460, 101) + buf_set_byte(b, 461, 108) + buf_set_byte(b, 462, 102) + buf_set_byte(b, 463, 32)) & 0 in
  let _k116 = (buf_set_byte(b, 464, 116) + buf_set_byte(b, 465, 101) + buf_set_byte(b, 466, 115) + buf_set_byte(b, 467, 116)) & 0 in
  let _k117 = (buf_set_byte(b, 468, 32) + buf_set_byte(b, 469, 60) + buf_set_byte(b, 470, 115) + buf_set_byte(b, 471, 114)) & 0 in
  let _k118 = (buf_set_byte(b, 472, 99) + buf_set_byte(b, 473, 46) + buf_set_byte(b, 474, 103) + buf_set_byte(b, 475, 115)) & 0 in
  let _k119 = (buf_set_byte(b, 476, 62) + buf_set_byte(b, 477, 32) + buf_set_byte(b, 478, 91) + buf_set_byte(b, 479, 102)) & 0 in
  let _k120 = (buf_set_byte(b, 480, 108) + buf_set_byte(b, 481, 97) + buf_set_byte(b, 482, 103) + buf_set_byte(b, 483, 115)) & 0 in
  let _k121 = (buf_set_byte(b, 484, 46) + buf_set_byte(b, 485, 46) + buf_set_byte(b, 486, 46) + buf_set_byte(b, 487, 93)) & 0 in
  let _k122 = (buf_set_byte(b, 488, 10) + buf_set_byte(b, 489, 32) + buf_set_byte(b, 490, 32) + buf_set_byte(b, 491, 32)) & 0 in
  let _k123 = (buf_set_byte(b, 492, 32) + buf_set_byte(b, 493, 32) + buf_set_byte(b, 494, 32) + buf_set_byte(b, 495, 32)) & 0 in
  let _k124 = (buf_set_byte(b, 496, 103) + buf_set_byte(b, 497, 115) + buf_set_byte(b, 498, 95) + buf_set_byte(b, 499, 100)) & 0 in
  let _k125 = (buf_set_byte(b, 500, 114) + buf_set_byte(b, 501, 105) + buf_set_byte(b, 502, 118) + buf_set_byte(b, 503, 101)) & 0 in
  let _k126 = (buf_set_byte(b, 504, 114) + buf_set_byte(b, 505, 95) + buf_set_byte(b, 506, 112) + buf_set_byte(b, 507, 51)) & 0 in
  let _k127 = (buf_set_byte(b, 508, 46) + buf_set_byte(b, 509, 101) + buf_set_byte(b, 510, 108) + buf_set_byte(b, 511, 102)) & 0 in
  let _k128 = (buf_set_byte(b, 512, 32) + buf_set_byte(b, 513, 113) + buf_set_byte(b, 514, 117) + buf_set_byte(b, 515, 101)) & 0 in
  let _k129 = (buf_set_byte(b, 516, 114) + buf_set_byte(b, 517, 121) + buf_set_byte(b, 518, 32) + buf_set_byte(b, 519, 60)) & 0 in
  let _k130 = (buf_set_byte(b, 520, 102) + buf_set_byte(b, 521, 105) + buf_set_byte(b, 522, 108) + buf_set_byte(b, 523, 101)) & 0 in
  let _k131 = (buf_set_byte(b, 524, 46) + buf_set_byte(b, 525, 103) + buf_set_byte(b, 526, 115) + buf_set_byte(b, 527, 62)) & 0 in
  let _k132 = (buf_set_byte(b, 528, 32) + buf_set_byte(b, 529, 60) + buf_set_byte(b, 530, 115) + buf_set_byte(b, 531, 121)) & 0 in
  let _k133 = (buf_set_byte(b, 532, 109) + buf_set_byte(b, 533, 98) + buf_set_byte(b, 534, 111) + buf_set_byte(b, 535, 108)) & 0 in
  let _k134 = (buf_set_byte(b, 536, 62) + buf_set_byte(b, 537, 10) + buf_set_byte(b, 538, 32) + buf_set_byte(b, 539, 32)) & 0 in
  let _k135 = (buf_set_byte(b, 540, 32) + buf_set_byte(b, 541, 32) + buf_set_byte(b, 542, 32) + buf_set_byte(b, 543, 32)) & 0 in
  let _k136 = (buf_set_byte(b, 544, 32) + buf_set_byte(b, 545, 103) + buf_set_byte(b, 546, 115) + buf_set_byte(b, 547, 95)) & 0 in
  let _k137 = (buf_set_byte(b, 548, 100) + buf_set_byte(b, 549, 114) + buf_set_byte(b, 550, 105) + buf_set_byte(b, 551, 118)) & 0 in
  let _k138 = (buf_set_byte(b, 552, 101) + buf_set_byte(b, 553, 114) + buf_set_byte(b, 554, 95) + buf_set_byte(b, 555, 112)) & 0 in
  let _k139 = (buf_set_byte(b, 556, 51) + buf_set_byte(b, 557, 46) + buf_set_byte(b, 558, 101) + buf_set_byte(b, 559, 108)) & 0 in
  let _k140 = (buf_set_byte(b, 560, 102) + buf_set_byte(b, 561, 32) + buf_set_byte(b, 562, 112) + buf_set_byte(b, 563, 97)) & 0 in
  let _k141 = (buf_set_byte(b, 564, 116) + buf_set_byte(b, 565, 99) + buf_set_byte(b, 566, 104) + buf_set_byte(b, 567, 32)) & 0 in
  let _k142 = (buf_set_byte(b, 568, 60) + buf_set_byte(b, 569, 102) + buf_set_byte(b, 570, 105) + buf_set_byte(b, 571, 108)) & 0 in
  let _k143 = (buf_set_byte(b, 572, 101) + buf_set_byte(b, 573, 46) + buf_set_byte(b, 574, 103) + buf_set_byte(b, 575, 115)) & 0 in
  let _k144 = (buf_set_byte(b, 576, 62) + buf_set_byte(b, 577, 32) + buf_set_byte(b, 578, 60) + buf_set_byte(b, 579, 115)) & 0 in
  let _k145 = (buf_set_byte(b, 580, 121) + buf_set_byte(b, 581, 109) + buf_set_byte(b, 582, 98) + buf_set_byte(b, 583, 111)) & 0 in
  let _k146 = (buf_set_byte(b, 584, 108) + buf_set_byte(b, 585, 62) + buf_set_byte(b, 586, 32) + buf_set_byte(b, 587, 60)) & 0 in
  let _k147 = (buf_set_byte(b, 588, 101) + buf_set_byte(b, 589, 120) + buf_set_byte(b, 590, 112) + buf_set_byte(b, 591, 101)) & 0 in
  let _k148 = (buf_set_byte(b, 592, 99) + buf_set_byte(b, 593, 116) + buf_set_byte(b, 594, 95) + buf_set_byte(b, 595, 115)) & 0 in
  let _k149 = (buf_set_byte(b, 596, 104) + buf_set_byte(b, 597, 97) + buf_set_byte(b, 598, 50) + buf_set_byte(b, 599, 53)) & 0 in
  let _k150 = (buf_set_byte(b, 600, 54) + buf_set_byte(b, 601, 62) + buf_set_byte(b, 602, 32) + buf_set_byte(b, 603, 60)) & 0 in
  let _k151 = (buf_set_byte(b, 604, 114) + buf_set_byte(b, 605, 101) + buf_set_byte(b, 606, 112) + buf_set_byte(b, 607, 108)) & 0 in
  let _k152 = (buf_set_byte(b, 608, 46) + buf_set_byte(b, 609, 103) + buf_set_byte(b, 610, 115) + buf_set_byte(b, 611, 62)) & 0 in
  let _k153 = (buf_set_byte(b, 612, 32) + buf_set_byte(b, 613, 91) + buf_set_byte(b, 614, 45) + buf_set_byte(b, 615, 45)) & 0 in
  let _k154 = (buf_set_byte(b, 616, 111) + buf_set_byte(b, 617, 117) + buf_set_byte(b, 618, 116) + buf_set_byte(b, 619, 32)) & 0 in
  let _k155 = (buf_set_byte(b, 620, 60) + buf_set_byte(b, 621, 111) + buf_set_byte(b, 622, 117) + buf_set_byte(b, 623, 116)) & 0 in
  let _k156 = (buf_set_byte(b, 624, 46) + buf_set_byte(b, 625, 101) + buf_set_byte(b, 626, 108) + buf_set_byte(b, 627, 102)) & 0 in
  let _k157 = (buf_set_byte(b, 628, 62) + buf_set_byte(b, 629, 93) + buf_set_byte(b, 630, 32) + buf_set_byte(b, 631, 91)) & 0 in
  let _k158 = (buf_set_byte(b, 632, 102) + buf_set_byte(b, 633, 108) + buf_set_byte(b, 634, 97) + buf_set_byte(b, 635, 103)) & 0 in
  let _k159 = (buf_set_byte(b, 636, 115) + buf_set_byte(b, 637, 46) + buf_set_byte(b, 638, 46) + buf_set_byte(b, 639, 46)) & 0 in
  let _k160 = (buf_set_byte(b, 640, 93) + buf_set_byte(b, 641, 10) + buf_set_byte(b, 642, 32) + buf_set_byte(b, 643, 32)) & 0 in
  let _k161 = (buf_set_byte(b, 644, 32) + buf_set_byte(b, 645, 32) + buf_set_byte(b, 646, 32) + buf_set_byte(b, 647, 32)) & 0 in
  let _k162 = (buf_set_byte(b, 648, 32) + buf_set_byte(b, 649, 103) + buf_set_byte(b, 650, 115) + buf_set_byte(b, 651, 95)) & 0 in
  let _k163 = (buf_set_byte(b, 652, 100) + buf_set_byte(b, 653, 114) + buf_set_byte(b, 654, 105) + buf_set_byte(b, 655, 118)) & 0 in
  let _k164 = (buf_set_byte(b, 656, 101) + buf_set_byte(b, 657, 114) + buf_set_byte(b, 658, 95) + buf_set_byte(b, 659, 112)) & 0 in
  let _k165 = (buf_set_byte(b, 660, 51) + buf_set_byte(b, 661, 46) + buf_set_byte(b, 662, 101) + buf_set_byte(b, 663, 108)) & 0 in
  let _k166 = (buf_set_byte(b, 664, 102) + buf_set_byte(b, 665, 32) + buf_set_byte(b, 666, 100) + buf_set_byte(b, 667, 101)) & 0 in
  let _k167 = (buf_set_byte(b, 668, 100) + buf_set_byte(b, 669, 117) + buf_set_byte(b, 670, 112) + buf_set_byte(b, 671, 32)) & 0 in
  let _k168 = (buf_set_byte(b, 672, 91) + buf_set_byte(b, 673, 97) + buf_set_byte(b, 674, 114) + buf_set_byte(b, 675, 103)) & 0 in
  let _k169 = (buf_set_byte(b, 676, 115) + buf_set_byte(b, 677, 46) + buf_set_byte(b, 678, 46) + buf_set_byte(b, 679, 46)) & 0 in
  let _k170 = (buf_set_byte(b, 680, 93) + buf_set_byte(b, 681, 10) + buf_set_byte(b, 682, 32) + buf_set_byte(b, 683, 32)) & 0 in
  let _k171 = (buf_set_byte(b, 684, 32) + buf_set_byte(b, 685, 32) + buf_set_byte(b, 686, 32) + buf_set_byte(b, 687, 32)) & 0 in
  let _k172 = (buf_set_byte(b, 688, 32) + buf_set_byte(b, 689, 103) + buf_set_byte(b, 690, 115) + buf_set_byte(b, 691, 95)) & 0 in
  let _k173 = (buf_set_byte(b, 692, 100) + buf_set_byte(b, 693, 114) + buf_set_byte(b, 694, 105) + buf_set_byte(b, 695, 118)) & 0 in
  let _k174 = (buf_set_byte(b, 696, 101) + buf_set_byte(b, 697, 114) + buf_set_byte(b, 698, 95) + buf_set_byte(b, 699, 112)) & 0 in
  let _k175 = (buf_set_byte(b, 700, 51) + buf_set_byte(b, 701, 46) + buf_set_byte(b, 702, 101) + buf_set_byte(b, 703, 108)) & 0 in
  let _k176 = (buf_set_byte(b, 704, 102) + buf_set_byte(b, 705, 32) + buf_set_byte(b, 706, 45) + buf_set_byte(b, 707, 45)) & 0 in
  let _k177 = (buf_set_byte(b, 708, 115) + buf_set_byte(b, 709, 104) + buf_set_byte(b, 710, 97) + buf_set_byte(b, 711, 50)) & 0 in
  let _k178 = (buf_set_byte(b, 712, 53) + buf_set_byte(b, 713, 54) + buf_set_byte(b, 714, 32) + buf_set_byte(b, 715, 60)) & 0 in
  let _k179 = (buf_set_byte(b, 716, 102) + buf_set_byte(b, 717, 105) + buf_set_byte(b, 718, 108) + buf_set_byte(b, 719, 101)) & 0 in
  let _k180 = (buf_set_byte(b, 720, 62) + buf_set_byte(b, 721, 10) + buf_set_byte(b, 722, 32) + buf_set_byte(b, 723, 32)) & 0 in
  let _k181 = (buf_set_byte(b, 724, 32) + buf_set_byte(b, 725, 32) + buf_set_byte(b, 726, 32) + buf_set_byte(b, 727, 32)) & 0 in
  let _k182 = (buf_set_byte(b, 728, 32) + buf_set_byte(b, 729, 103) + buf_set_byte(b, 730, 115) + buf_set_byte(b, 731, 95)) & 0 in
  let _k183 = (buf_set_byte(b, 732, 100) + buf_set_byte(b, 733, 114) + buf_set_byte(b, 734, 105) + buf_set_byte(b, 735, 118)) & 0 in
  let _k184 = (buf_set_byte(b, 736, 101) + buf_set_byte(b, 737, 114) + buf_set_byte(b, 738, 95) + buf_set_byte(b, 739, 112)) & 0 in
  let _k185 = (buf_set_byte(b, 740, 51) + buf_set_byte(b, 741, 46) + buf_set_byte(b, 742, 101) + buf_set_byte(b, 743, 108)) & 0 in
  let _k186 = (buf_set_byte(b, 744, 102) + buf_set_byte(b, 745, 32) + buf_set_byte(b, 746, 45) + buf_set_byte(b, 747, 45)) & 0 in
  let _k187 = (buf_set_byte(b, 748, 99) + buf_set_byte(b, 749, 104) + buf_set_byte(b, 750, 101) + buf_set_byte(b, 751, 99)) & 0 in
  let _k188 = (buf_set_byte(b, 752, 107) + buf_set_byte(b, 753, 45) + buf_set_byte(b, 754, 101) + buf_set_byte(b, 755, 108)) & 0 in
  let _k189 = (buf_set_byte(b, 756, 102) + buf_set_byte(b, 757, 54) + buf_set_byte(b, 758, 52) + buf_set_byte(b, 759, 32)) & 0 in
  let _k190 = (buf_set_byte(b, 760, 60) + buf_set_byte(b, 761, 102) + buf_set_byte(b, 762, 105) + buf_set_byte(b, 763, 108)) & 0 in
  let _k191 = (buf_set_byte(b, 764, 101) + buf_set_byte(b, 765, 62) + buf_set_byte(b, 766, 10) + buf_set_byte(b, 767, 32)) & 0 in
  let _k192 = (buf_set_byte(b, 768, 32) + buf_set_byte(b, 769, 32) + buf_set_byte(b, 770, 32) + buf_set_byte(b, 771, 32)) & 0 in
  let _k193 = (buf_set_byte(b, 772, 32) + buf_set_byte(b, 773, 32) + buf_set_byte(b, 774, 103) + buf_set_byte(b, 775, 115)) & 0 in
  let _k194 = (buf_set_byte(b, 776, 95) + buf_set_byte(b, 777, 100) + buf_set_byte(b, 778, 114) + buf_set_byte(b, 779, 105)) & 0 in
  let _k195 = (buf_set_byte(b, 780, 118) + buf_set_byte(b, 781, 101) + buf_set_byte(b, 782, 114) + buf_set_byte(b, 783, 95)) & 0 in
  let _k196 = (buf_set_byte(b, 784, 112) + buf_set_byte(b, 785, 51) + buf_set_byte(b, 786, 46) + buf_set_byte(b, 787, 101)) & 0 in
  let _k197 = (buf_set_byte(b, 788, 108) + buf_set_byte(b, 789, 102) + buf_set_byte(b, 790, 32) + buf_set_byte(b, 791, 45)) & 0 in
  let _k198 = (buf_set_byte(b, 792, 45) + buf_set_byte(b, 793, 118) + buf_set_byte(b, 794, 101) + buf_set_byte(b, 795, 114)) & 0 in
  let _k199 = (buf_set_byte(b, 796, 115) + buf_set_byte(b, 797, 105) + buf_set_byte(b, 798, 111) + buf_set_byte(b, 799, 110)) & 0 in
  let _k200 = (buf_set_byte(b, 800, 10) + buf_set_byte(b, 801, 0)) & 0 in
  801 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63 + _k64 + _k65 + _k66 + _k67 + _k68 + _k69 + _k70 + _k71 + _k72 + _k73 + _k74 + _k75 + _k76 + _k77 + _k78 + _k79 + _k80 + _k81 + _k82 + _k83 + _k84 + _k85 + _k86 + _k87 + _k88 + _k89 + _k90 + _k91 + _k92 + _k93 + _k94 + _k95 + _k96 + _k97 + _k98 + _k99 + _k100 + _k101 + _k102 + _k103 + _k104 + _k105 + _k106 + _k107 + _k108 + _k109 + _k110 + _k111 + _k112 + _k113 + _k114 + _k115 + _k116 + _k117 + _k118 + _k119 + _k120 + _k121 + _k122 + _k123 + _k124 + _k125 + _k126 + _k127 + _k128 + _k129 + _k130 + _k131 + _k132 + _k133 + _k134 + _k135 + _k136 + _k137 + _k138 + _k139 + _k140 + _k141 + _k142 + _k143 + _k144 + _k145 + _k146 + _k147 + _k148 + _k149 + _k150 + _k151 + _k152 + _k153 + _k154 + _k155 + _k156 + _k157 + _k158 + _k159 + _k160 + _k161 + _k162 + _k163 + _k164 + _k165 + _k166 + _k167 + _k168 + _k169 + _k170 + _k171 + _k172 + _k173 + _k174 + _k175 + _k176 + _k177 + _k178 + _k179 + _k180 + _k181 + _k182 + _k183 + _k184 + _k185 + _k186 + _k187 + _k188 + _k189 + _k190 + _k191 + _k192 + _k193 + _k194 + _k195 + _k196 + _k197 + _k198 + _k199 + _k200) & 0);

effect(mmap)
fn lit_unk_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 58)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_unk_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 41) + buf_set_byte(b, 13, 10) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_u_compile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 109) + buf_set_byte(b, 29, 112) + buf_set_byte(b, 30, 105) + buf_set_byte(b, 31, 108)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 32) + buf_set_byte(b, 34, 60) + buf_set_byte(b, 35, 115)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 46) + buf_set_byte(b, 39, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 115) + buf_set_byte(b, 41, 62) + buf_set_byte(b, 42, 32) + buf_set_byte(b, 43, 60)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 111) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 116) + buf_set_byte(b, 47, 46)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 102) + buf_set_byte(b, 51, 62)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 32) + buf_set_byte(b, 53, 91) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 108)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 97) + buf_set_byte(b, 57, 103) + buf_set_byte(b, 58, 115) + buf_set_byte(b, 59, 46)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 46) + buf_set_byte(b, 61, 46) + buf_set_byte(b, 62, 93) + buf_set_byte(b, 63, 10)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 0)) & 0 in
  64 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16) & 0);

effect(mmap)
fn lit_u_det(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 99) + buf_set_byte(b, 31, 111)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 109) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 105) + buf_set_byte(b, 35, 108)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 32) + buf_set_byte(b, 38, 60) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 46) + buf_set_byte(b, 43, 103)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 115) + buf_set_byte(b, 45, 62) + buf_set_byte(b, 46, 32) + buf_set_byte(b, 47, 60)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 111) + buf_set_byte(b, 49, 117) + buf_set_byte(b, 50, 116) + buf_set_byte(b, 51, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 62)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 32) + buf_set_byte(b, 57, 91) + buf_set_byte(b, 58, 102) + buf_set_byte(b, 59, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 97) + buf_set_byte(b, 61, 103) + buf_set_byte(b, 62, 115) + buf_set_byte(b, 63, 46)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 46) + buf_set_byte(b, 65, 46) + buf_set_byte(b, 66, 93) + buf_set_byte(b, 67, 10)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 0)) & 0 in
  68 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17) & 0);

effect(mmap)
fn lit_u_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 50) + buf_set_byte(b, 30, 53) + buf_set_byte(b, 31, 54)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 108) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 10)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 0)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_u_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 99) + buf_set_byte(b, 30, 107) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 54)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 52) + buf_set_byte(b, 37, 32) + buf_set_byte(b, 38, 60) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 62)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10) + buf_set_byte(b, 45, 0)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_proc_exe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 47) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 120) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_def_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 98)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 47) + buf_set_byte(b, 43, 103)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 115) + buf_set_byte(b, 45, 95) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 97)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 117) + buf_set_byte(b, 49, 110) + buf_set_byte(b, 50, 99) + buf_set_byte(b, 51, 104)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 95) + buf_set_byte(b, 55, 112)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 50) + buf_set_byte(b, 57, 46) + buf_set_byte(b, 58, 101) + buf_set_byte(b, 59, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 102) + buf_set_byte(b, 61, 0)) & 0 in
  61 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_def_gendir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 0)) & 0 in
  42 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_rel_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 50) + buf_set_byte(b, 14, 46) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_rel_bin_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 104) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 50) + buf_set_byte(b, 18, 46) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_rel_gen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_rel_probe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 118) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 108) + buf_set_byte(b, 33, 105) + buf_set_byte(b, 34, 110) + buf_set_byte(b, 35, 117)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 120) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 108)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 102) + buf_set_byte(b, 41, 0)) & 0 in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_rel_core(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 111) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 45) + buf_set_byte(b, 42, 99) + buf_set_byte(b, 43, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 105) + buf_set_byte(b, 45, 47) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 95) + buf_set_byte(b, 49, 100) + buf_set_byte(b, 50, 114) + buf_set_byte(b, 51, 105)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 118) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 95)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 111) + buf_set_byte(b, 58, 114) + buf_set_byte(b, 59, 101)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 95) + buf_set_byte(b, 61, 99) + buf_set_byte(b, 62, 108) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 46) + buf_set_byte(b, 65, 101) + buf_set_byte(b, 66, 108) + buf_set_byte(b, 67, 102)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 0)) & 0 in
  68 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17) & 0);

effect(mmap)
fn lit_rel_bundler(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 98) + buf_set_byte(b, 38, 117) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 100) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 47) + buf_set_byte(b, 45, 103) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 95)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 100) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 105) + buf_set_byte(b, 51, 118)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 95) + buf_set_byte(b, 55, 98)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 117) + buf_set_byte(b, 57, 110) + buf_set_byte(b, 58, 100) + buf_set_byte(b, 59, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 114) + buf_set_byte(b, 62, 46) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 108) + buf_set_byte(b, 65, 102) + buf_set_byte(b, 66, 0)) & 0 in
  66 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16) & 0);

effect(mmap)
fn lit_rel_sg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 109)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 97) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 105)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 99) + buf_set_byte(b, 45, 45) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 114)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 97) + buf_set_byte(b, 49, 112) + buf_set_byte(b, 50, 104) + buf_set_byte(b, 51, 45)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 99) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 47)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 103) + buf_set_byte(b, 57, 115) + buf_set_byte(b, 58, 95) + buf_set_byte(b, 59, 100)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 114) + buf_set_byte(b, 61, 105) + buf_set_byte(b, 62, 118) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 114) + buf_set_byte(b, 65, 95) + buf_set_byte(b, 66, 115) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 109) + buf_set_byte(b, 69, 97) + buf_set_byte(b, 70, 110) + buf_set_byte(b, 71, 116)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 105) + buf_set_byte(b, 73, 99) + buf_set_byte(b, 74, 95) + buf_set_byte(b, 75, 103)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 114) + buf_set_byte(b, 77, 97) + buf_set_byte(b, 78, 112) + buf_set_byte(b, 79, 104)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 99) + buf_set_byte(b, 82, 108) + buf_set_byte(b, 83, 105)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 46) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 108) + buf_set_byte(b, 87, 102)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 0)) & 0 in
  88 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

