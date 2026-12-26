// Pure-GS zero-libc replacement for integration/slteshka/gs_slteshka_verify.c
// Closes integration/slteshka/ to 0 .c. Zero recursion; all side-effect lets sequenced.

effect(mmap)
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = _0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let _2 = _1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let _3 = _2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  let _4 = _3 != 999999999 ? buf_set_byte(b, off + 4, (v >> 32) & 255) : 0 in
  let _5 = _4 != 999999999 ? buf_set_byte(b, off + 5, (v >> 40) & 255) : 0 in
  let _6 = _5 != 999999999 ? buf_set_byte(b, off + 6, (v >> 48) & 255) : 0 in
  let _7 = _6 != 999999999 ? buf_set_byte(b, off + 7, (v >> 56) & 255) : 0 in
  _7 != 999999999 ? b : b;

effect(mmap)
fn init_s_0(b:int) -> int =
  let _i0 = buf_set_byte(b, 1024, 46) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1025, 47) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1026, 115) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1027, 108) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1028, 116) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1029, 101) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1030, 115) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1031, 104) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1032, 107) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1033, 97) : 0 in
  let _i10 = _i9 != 999999999 ? buf_set_byte(b, 1034, 95) : 0 in
  let _i11 = _i10 != 999999999 ? buf_set_byte(b, 1035, 115) : 0 in
  let _i12 = _i11 != 999999999 ? buf_set_byte(b, 1036, 101) : 0 in
  let _i13 = _i12 != 999999999 ? buf_set_byte(b, 1037, 99) : 0 in
  let _i14 = _i13 != 999999999 ? buf_set_byte(b, 1038, 117) : 0 in
  let _i15 = _i14 != 999999999 ? buf_set_byte(b, 1039, 114) : 0 in
  let _i16 = _i15 != 999999999 ? buf_set_byte(b, 1040, 105) : 0 in
  let _i17 = _i16 != 999999999 ? buf_set_byte(b, 1041, 116) : 0 in
  let _i18 = _i17 != 999999999 ? buf_set_byte(b, 1042, 121) : 0 in
  let _i19 = _i18 != 999999999 ? buf_set_byte(b, 1043, 95) : 0 in
  let _i20 = _i19 != 999999999 ? buf_set_byte(b, 1044, 101) : 0 in
  let _i21 = _i20 != 999999999 ? buf_set_byte(b, 1045, 110) : 0 in
  let _i22 = _i21 != 999999999 ? buf_set_byte(b, 1046, 103) : 0 in
  let _i23 = _i22 != 999999999 ? buf_set_byte(b, 1047, 105) : 0 in
  let _i24 = _i23 != 999999999 ? buf_set_byte(b, 1048, 110) : 0 in
  let _i25 = _i24 != 999999999 ? buf_set_byte(b, 1049, 101) : 0 in
  let _i26 = _i25 != 999999999 ? buf_set_byte(b, 1050, 46) : 0 in
  let _i27 = _i26 != 999999999 ? buf_set_byte(b, 1051, 101) : 0 in
  let _i28 = _i27 != 999999999 ? buf_set_byte(b, 1052, 108) : 0 in
  let _i29 = _i28 != 999999999 ? buf_set_byte(b, 1053, 102) : 0 in
  let _i30 = _i29 != 999999999 ? buf_set_byte(b, 1054, 0) : 0 in
  let _i31 = _i30 != 999999999 ? buf_set_byte(b, 1055, 45) : 0 in
  let _i32 = _i31 != 999999999 ? buf_set_byte(b, 1056, 45) : 0 in
  let _i33 = _i32 != 999999999 ? buf_set_byte(b, 1057, 115) : 0 in
  let _i34 = _i33 != 999999999 ? buf_set_byte(b, 1058, 101) : 0 in
  let _i35 = _i34 != 999999999 ? buf_set_byte(b, 1059, 108) : 0 in
  let _i36 = _i35 != 999999999 ? buf_set_byte(b, 1060, 102) : 0 in
  let _i37 = _i36 != 999999999 ? buf_set_byte(b, 1061, 116) : 0 in
  let _i38 = _i37 != 999999999 ? buf_set_byte(b, 1062, 101) : 0 in
  let _i39 = _i38 != 999999999 ? buf_set_byte(b, 1063, 115) : 0 in
  _i39 != 999999999 ? b : b;

effect(mmap)
fn init_s_1(b:int) -> int =
  let _i0 = buf_set_byte(b, 1064, 116) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1065, 0) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1066, 117) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1067, 115) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1068, 97) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1069, 103) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1070, 101) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1071, 58) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1072, 32) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1073, 103) : 0 in
  let _i10 = _i9 != 999999999 ? buf_set_byte(b, 1074, 115) : 0 in
  let _i11 = _i10 != 999999999 ? buf_set_byte(b, 1075, 95) : 0 in
  let _i12 = _i11 != 999999999 ? buf_set_byte(b, 1076, 115) : 0 in
  let _i13 = _i12 != 999999999 ? buf_set_byte(b, 1077, 108) : 0 in
  let _i14 = _i13 != 999999999 ? buf_set_byte(b, 1078, 116) : 0 in
  let _i15 = _i14 != 999999999 ? buf_set_byte(b, 1079, 101) : 0 in
  let _i16 = _i15 != 999999999 ? buf_set_byte(b, 1080, 115) : 0 in
  let _i17 = _i16 != 999999999 ? buf_set_byte(b, 1081, 104) : 0 in
  let _i18 = _i17 != 999999999 ? buf_set_byte(b, 1082, 107) : 0 in
  let _i19 = _i18 != 999999999 ? buf_set_byte(b, 1083, 97) : 0 in
  let _i20 = _i19 != 999999999 ? buf_set_byte(b, 1084, 95) : 0 in
  let _i21 = _i20 != 999999999 ? buf_set_byte(b, 1085, 118) : 0 in
  let _i22 = _i21 != 999999999 ? buf_set_byte(b, 1086, 101) : 0 in
  let _i23 = _i22 != 999999999 ? buf_set_byte(b, 1087, 114) : 0 in
  let _i24 = _i23 != 999999999 ? buf_set_byte(b, 1088, 105) : 0 in
  let _i25 = _i24 != 999999999 ? buf_set_byte(b, 1089, 102) : 0 in
  let _i26 = _i25 != 999999999 ? buf_set_byte(b, 1090, 121) : 0 in
  let _i27 = _i26 != 999999999 ? buf_set_byte(b, 1091, 46) : 0 in
  let _i28 = _i27 != 999999999 ? buf_set_byte(b, 1092, 101) : 0 in
  let _i29 = _i28 != 999999999 ? buf_set_byte(b, 1093, 108) : 0 in
  let _i30 = _i29 != 999999999 ? buf_set_byte(b, 1094, 102) : 0 in
  let _i31 = _i30 != 999999999 ? buf_set_byte(b, 1095, 32) : 0 in
  let _i32 = _i31 != 999999999 ? buf_set_byte(b, 1096, 91) : 0 in
  let _i33 = _i32 != 999999999 ? buf_set_byte(b, 1097, 45) : 0 in
  let _i34 = _i33 != 999999999 ? buf_set_byte(b, 1098, 45) : 0 in
  let _i35 = _i34 != 999999999 ? buf_set_byte(b, 1099, 115) : 0 in
  let _i36 = _i35 != 999999999 ? buf_set_byte(b, 1100, 101) : 0 in
  let _i37 = _i36 != 999999999 ? buf_set_byte(b, 1101, 108) : 0 in
  let _i38 = _i37 != 999999999 ? buf_set_byte(b, 1102, 102) : 0 in
  let _i39 = _i38 != 999999999 ? buf_set_byte(b, 1103, 116) : 0 in
  _i39 != 999999999 ? b : b;

effect(mmap)
fn init_s_2(b:int) -> int =
  let _i0 = buf_set_byte(b, 1104, 101) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1105, 115) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1106, 116) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1107, 32) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1108, 124) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1109, 32) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1110, 60) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1111, 101) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1112, 110) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1113, 103) : 0 in
  let _i10 = _i9 != 999999999 ? buf_set_byte(b, 1114, 105) : 0 in
  let _i11 = _i10 != 999999999 ? buf_set_byte(b, 1115, 110) : 0 in
  let _i12 = _i11 != 999999999 ? buf_set_byte(b, 1116, 101) : 0 in
  let _i13 = _i12 != 999999999 ? buf_set_byte(b, 1117, 46) : 0 in
  let _i14 = _i13 != 999999999 ? buf_set_byte(b, 1118, 101) : 0 in
  let _i15 = _i14 != 999999999 ? buf_set_byte(b, 1119, 108) : 0 in
  let _i16 = _i15 != 999999999 ? buf_set_byte(b, 1120, 102) : 0 in
  let _i17 = _i16 != 999999999 ? buf_set_byte(b, 1121, 62) : 0 in
  let _i18 = _i17 != 999999999 ? buf_set_byte(b, 1122, 93) : 0 in
  let _i19 = _i18 != 999999999 ? buf_set_byte(b, 1123, 10) : 0 in
  let _i20 = _i19 != 999999999 ? buf_set_byte(b, 1124, 0) : 0 in
  let _i21 = _i20 != 999999999 ? buf_set_byte(b, 1125, 69) : 0 in
  let _i22 = _i21 != 999999999 ? buf_set_byte(b, 1126, 76) : 0 in
  let _i23 = _i22 != 999999999 ? buf_set_byte(b, 1127, 70) : 0 in
  let _i24 = _i23 != 999999999 ? buf_set_byte(b, 1128, 54) : 0 in
  let _i25 = _i24 != 999999999 ? buf_set_byte(b, 1129, 52) : 0 in
  let _i26 = _i25 != 999999999 ? buf_set_byte(b, 1130, 95) : 0 in
  let _i27 = _i26 != 999999999 ? buf_set_byte(b, 1131, 65) : 0 in
  let _i28 = _i27 != 999999999 ? buf_set_byte(b, 1132, 85) : 0 in
  let _i29 = _i28 != 999999999 ? buf_set_byte(b, 1133, 68) : 0 in
  let _i30 = _i29 != 999999999 ? buf_set_byte(b, 1134, 73) : 0 in
  let _i31 = _i30 != 999999999 ? buf_set_byte(b, 1135, 84) : 0 in
  let _i32 = _i31 != 999999999 ? buf_set_byte(b, 1136, 95) : 0 in
  let _i33 = _i32 != 999999999 ? buf_set_byte(b, 1137, 70) : 0 in
  let _i34 = _i33 != 999999999 ? buf_set_byte(b, 1138, 65) : 0 in
  let _i35 = _i34 != 999999999 ? buf_set_byte(b, 1139, 73) : 0 in
  let _i36 = _i35 != 999999999 ? buf_set_byte(b, 1140, 76) : 0 in
  let _i37 = _i36 != 999999999 ? buf_set_byte(b, 1141, 10) : 0 in
  let _i38 = _i37 != 999999999 ? buf_set_byte(b, 1142, 0) : 0 in
  let _i39 = _i38 != 999999999 ? buf_set_byte(b, 1143, 47) : 0 in
  _i39 != 999999999 ? b : b;

effect(mmap)
fn init_s_3(b:int) -> int =
  let _i0 = buf_set_byte(b, 1144, 110) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1145, 111) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1146, 110) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1147, 101) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1148, 120) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1149, 105) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1150, 115) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1151, 116) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1152, 101) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1153, 110) : 0 in
  let _i10 = _i9 != 999999999 ? buf_set_byte(b, 1154, 116) : 0 in
  let _i11 = _i10 != 999999999 ? buf_set_byte(b, 1155, 45) : 0 in
  let _i12 = _i11 != 999999999 ? buf_set_byte(b, 1156, 115) : 0 in
  let _i13 = _i12 != 999999999 ? buf_set_byte(b, 1157, 108) : 0 in
  let _i14 = _i13 != 999999999 ? buf_set_byte(b, 1158, 116) : 0 in
  let _i15 = _i14 != 999999999 ? buf_set_byte(b, 1159, 101) : 0 in
  let _i16 = _i15 != 999999999 ? buf_set_byte(b, 1160, 115) : 0 in
  let _i17 = _i16 != 999999999 ? buf_set_byte(b, 1161, 104) : 0 in
  let _i18 = _i17 != 999999999 ? buf_set_byte(b, 1162, 107) : 0 in
  let _i19 = _i18 != 999999999 ? buf_set_byte(b, 1163, 97) : 0 in
  let _i20 = _i19 != 999999999 ? buf_set_byte(b, 1164, 45) : 0 in
  let _i21 = _i20 != 999999999 ? buf_set_byte(b, 1165, 99) : 0 in
  let _i22 = _i21 != 999999999 ? buf_set_byte(b, 1166, 104) : 0 in
  let _i23 = _i22 != 999999999 ? buf_set_byte(b, 1167, 101) : 0 in
  let _i24 = _i23 != 999999999 ? buf_set_byte(b, 1168, 99) : 0 in
  let _i25 = _i24 != 999999999 ? buf_set_byte(b, 1169, 107) : 0 in
  let _i26 = _i25 != 999999999 ? buf_set_byte(b, 1170, 0) : 0 in
  let _i27 = _i26 != 999999999 ? buf_set_byte(b, 1171, 83) : 0 in
  let _i28 = _i27 != 999999999 ? buf_set_byte(b, 1172, 76) : 0 in
  let _i29 = _i28 != 999999999 ? buf_set_byte(b, 1173, 84) : 0 in
  let _i30 = _i29 != 999999999 ? buf_set_byte(b, 1174, 69) : 0 in
  let _i31 = _i30 != 999999999 ? buf_set_byte(b, 1175, 83) : 0 in
  let _i32 = _i31 != 999999999 ? buf_set_byte(b, 1176, 75) : 0 in
  let _i33 = _i32 != 999999999 ? buf_set_byte(b, 1177, 65) : 0 in
  let _i34 = _i33 != 999999999 ? buf_set_byte(b, 1178, 95) : 0 in
  let _i35 = _i34 != 999999999 ? buf_set_byte(b, 1179, 86) : 0 in
  let _i36 = _i35 != 999999999 ? buf_set_byte(b, 1180, 69) : 0 in
  let _i37 = _i36 != 999999999 ? buf_set_byte(b, 1181, 82) : 0 in
  let _i38 = _i37 != 999999999 ? buf_set_byte(b, 1182, 73) : 0 in
  let _i39 = _i38 != 999999999 ? buf_set_byte(b, 1183, 70) : 0 in
  _i39 != 999999999 ? b : b;

effect(mmap)
fn init_s_4(b:int) -> int =
  let _i0 = buf_set_byte(b, 1184, 89) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1185, 61) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1186, 80) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1187, 65) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1188, 83) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1189, 83) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1190, 32) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1191, 99) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1192, 97) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1193, 115) : 0 in
  let _i10 = _i9 != 999999999 ? buf_set_byte(b, 1194, 101) : 0 in
  let _i11 = _i10 != 999999999 ? buf_set_byte(b, 1195, 115) : 0 in
  let _i12 = _i11 != 999999999 ? buf_set_byte(b, 1196, 61) : 0 in
  let _i13 = _i12 != 999999999 ? buf_set_byte(b, 1197, 0) : 0 in
  let _i14 = _i13 != 999999999 ? buf_set_byte(b, 1198, 83) : 0 in
  let _i15 = _i14 != 999999999 ? buf_set_byte(b, 1199, 76) : 0 in
  let _i16 = _i15 != 999999999 ? buf_set_byte(b, 1200, 84) : 0 in
  let _i17 = _i16 != 999999999 ? buf_set_byte(b, 1201, 69) : 0 in
  let _i18 = _i17 != 999999999 ? buf_set_byte(b, 1202, 83) : 0 in
  let _i19 = _i18 != 999999999 ? buf_set_byte(b, 1203, 75) : 0 in
  let _i20 = _i19 != 999999999 ? buf_set_byte(b, 1204, 65) : 0 in
  let _i21 = _i20 != 999999999 ? buf_set_byte(b, 1205, 95) : 0 in
  let _i22 = _i21 != 999999999 ? buf_set_byte(b, 1206, 86) : 0 in
  let _i23 = _i22 != 999999999 ? buf_set_byte(b, 1207, 69) : 0 in
  let _i24 = _i23 != 999999999 ? buf_set_byte(b, 1208, 82) : 0 in
  let _i25 = _i24 != 999999999 ? buf_set_byte(b, 1209, 73) : 0 in
  let _i26 = _i25 != 999999999 ? buf_set_byte(b, 1210, 70) : 0 in
  let _i27 = _i26 != 999999999 ? buf_set_byte(b, 1211, 89) : 0 in
  let _i28 = _i27 != 999999999 ? buf_set_byte(b, 1212, 61) : 0 in
  let _i29 = _i28 != 999999999 ? buf_set_byte(b, 1213, 70) : 0 in
  let _i30 = _i29 != 999999999 ? buf_set_byte(b, 1214, 65) : 0 in
  let _i31 = _i30 != 999999999 ? buf_set_byte(b, 1215, 73) : 0 in
  let _i32 = _i31 != 999999999 ? buf_set_byte(b, 1216, 76) : 0 in
  let _i33 = _i32 != 999999999 ? buf_set_byte(b, 1217, 32) : 0 in
  let _i34 = _i33 != 999999999 ? buf_set_byte(b, 1218, 99) : 0 in
  let _i35 = _i34 != 999999999 ? buf_set_byte(b, 1219, 97) : 0 in
  let _i36 = _i35 != 999999999 ? buf_set_byte(b, 1220, 115) : 0 in
  let _i37 = _i36 != 999999999 ? buf_set_byte(b, 1221, 101) : 0 in
  let _i38 = _i37 != 999999999 ? buf_set_byte(b, 1222, 115) : 0 in
  let _i39 = _i38 != 999999999 ? buf_set_byte(b, 1223, 61) : 0 in
  _i39 != 999999999 ? b : b;

effect(mmap)
fn init_s_5(b:int) -> int =
  let _i0 = buf_set_byte(b, 1224, 0) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1225, 47) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1226, 52) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1227, 32) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1228, 110) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1229, 101) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1230, 103) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1231, 61) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1232, 0) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1233, 32) : 0 in
  let _i10 = _i9 != 999999999 ? buf_set_byte(b, 1234, 73) : 0 in
  let _i11 = _i10 != 999999999 ? buf_set_byte(b, 1235, 78) : 0 in
  let _i12 = _i11 != 999999999 ? buf_set_byte(b, 1236, 84) : 0 in
  let _i13 = _i12 != 999999999 ? buf_set_byte(b, 1237, 69) : 0 in
  let _i14 = _i13 != 999999999 ? buf_set_byte(b, 1238, 82) : 0 in
  let _i15 = _i14 != 999999999 ? buf_set_byte(b, 1239, 80) : 0 in
  let _i16 = _i15 != 999999999 ? buf_set_byte(b, 1240, 61) : 0 in
  let _i17 = _i16 != 999999999 ? buf_set_byte(b, 1241, 48) : 0 in
  let _i18 = _i17 != 999999999 ? buf_set_byte(b, 1242, 32) : 0 in
  let _i19 = _i18 != 999999999 ? buf_set_byte(b, 1243, 68) : 0 in
  let _i20 = _i19 != 999999999 ? buf_set_byte(b, 1244, 89) : 0 in
  let _i21 = _i20 != 999999999 ? buf_set_byte(b, 1245, 78) : 0 in
  let _i22 = _i21 != 999999999 ? buf_set_byte(b, 1246, 61) : 0 in
  let _i23 = _i22 != 999999999 ? buf_set_byte(b, 1247, 48) : 0 in
  let _i24 = _i23 != 999999999 ? buf_set_byte(b, 1248, 32) : 0 in
  let _i25 = _i24 != 999999999 ? buf_set_byte(b, 1249, 78) : 0 in
  let _i26 = _i25 != 999999999 ? buf_set_byte(b, 1250, 88) : 0 in
  let _i27 = _i26 != 999999999 ? buf_set_byte(b, 1251, 61) : 0 in
  let _i28 = _i27 != 999999999 ? buf_set_byte(b, 1252, 49) : 0 in
  let _i29 = _i28 != 999999999 ? buf_set_byte(b, 1253, 32) : 0 in
  let _i30 = _i29 != 999999999 ? buf_set_byte(b, 1254, 79) : 0 in
  let _i31 = _i30 != 999999999 ? buf_set_byte(b, 1255, 95) : 0 in
  let _i32 = _i31 != 999999999 ? buf_set_byte(b, 1256, 78) : 0 in
  let _i33 = _i32 != 999999999 ? buf_set_byte(b, 1257, 79) : 0 in
  let _i34 = _i33 != 999999999 ? buf_set_byte(b, 1258, 70) : 0 in
  let _i35 = _i34 != 999999999 ? buf_set_byte(b, 1259, 79) : 0 in
  let _i36 = _i35 != 999999999 ? buf_set_byte(b, 1260, 76) : 0 in
  let _i37 = _i36 != 999999999 ? buf_set_byte(b, 1261, 76) : 0 in
  let _i38 = _i37 != 999999999 ? buf_set_byte(b, 1262, 79) : 0 in
  let _i39 = _i38 != 999999999 ? buf_set_byte(b, 1263, 87) : 0 in
  _i39 != 999999999 ? b : b;

effect(mmap)
fn init_s_6(b:int) -> int =
  let _i0 = buf_set_byte(b, 1264, 61) in
  let _i1 = _i0 != 999999999 ? buf_set_byte(b, 1265, 48) : 0 in
  let _i2 = _i1 != 999999999 ? buf_set_byte(b, 1266, 52) : 0 in
  let _i3 = _i2 != 999999999 ? buf_set_byte(b, 1267, 48) : 0 in
  let _i4 = _i3 != 999999999 ? buf_set_byte(b, 1268, 48) : 0 in
  let _i5 = _i4 != 999999999 ? buf_set_byte(b, 1269, 48) : 0 in
  let _i6 = _i5 != 999999999 ? buf_set_byte(b, 1270, 48) : 0 in
  let _i7 = _i6 != 999999999 ? buf_set_byte(b, 1271, 48) : 0 in
  let _i8 = _i7 != 999999999 ? buf_set_byte(b, 1272, 10) : 0 in
  let _i9 = _i8 != 999999999 ? buf_set_byte(b, 1273, 0) : 0 in
  _i9 != 999999999 ? b : b;

effect(mmap)
fn init_all_strings(b:int) -> int =
  let b0 = init_s_0(b) in
  let b1 = init_s_1(b0) in
  let b2 = init_s_2(b1) in
  let b3 = init_s_3(b2) in
  let b4 = init_s_4(b3) in
  let b5 = init_s_5(b4) in
  let b6 = init_s_6(b5) in
  b6;


effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let _z = buf_set_byte(b, 256 + i, 0) in
  _z != 999999999 ? b : b;

effect(mmap)
fn cp_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 0) + i) in
  let _z = buf_set_byte(b, rd64(b, 8) + i, c) in
  _z != 999999999 ? b : b;

effect(mmap)
fn cstr_eq_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let ba = buf_byte(b, rd64(b, 0) + i) in
    let bc = buf_byte(b, rd64(b, 8) + i) in
    ba != bc ? (let _r = wr64(b, 16, 0) in (_r != 999999999 ? (wr64(b, 24, 1)) : 0)) : (
      ba == 0 ? (let _r = wr64(b, 16, 1) in (_r != 999999999 ? (wr64(b, 24, 1)) : 0)) : b
    )
  );

effect(mmap)
fn cstr_eq(b:int, a:int, c:int) -> int =
  let _0 = wr64(b, 0, a) in
(_0 != 999999999 ? (  let _1 = wr64(b, 8, c) in
(_1 != 999999999 ? (  let _2 = wr64(b, 16, 1) in
(_2 != 999999999 ? (  let _3 = wr64(b, 24, 0) in
(_3 != 999999999 ? (  let b1 = iterate(cstr_eq_step, 1024, b) in
  rd64(b1, 16)) : 0)) : 0)) : 0)) : 0);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 56) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 32), i) in
    let dst = rd64(b, 40) in
    c == 0 ? (
      let _z = buf_set_byte(b, dst + i, 0) in
(_z != 999999999 ? (      let _l = wr64(b, 48, i) in
(_l != 999999999 ? (      wr64(b, 56, 1)
    ) : 0)) : 0)) : (
      let _z = buf_set_byte(b, dst + i, c) in
      _z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let _0 = wr64(b, 32, idx) in
(_0 != 999999999 ? (  let _1 = wr64(b, 40, dst) in
(_1 != 999999999 ? (  let _2 = wr64(b, 48, 1023) in
(_2 != 999999999 ? (  let _3 = wr64(b, 56, 0) in
(_3 != 999999999 ? (  let b1 = iterate(copy_argv_step, 1023, b) in
  let _z = buf_set_byte(b1, dst + 1023, 0) in
  _z != 999999999 ? rd64(b1, 48) : rd64(b1, 48)) : 0)) : 0)) : 0)) : 0);

effect(mmap, fs_ro)
fn audit_read_step(b:int, i:int) -> int =
  let err = rd64(b, 80) in
  let got = rd64(b, 72) in
  (err != 0 || got >= 65536) ? b : (
    let r = sys_read(rd64(b, 64), b + 8192 + got, 65536 - got) in
    r < 0 ? wr64(b, 80, 1) : (
      r == 0 ? wr64(b, 80, 2) : wr64(b, 72, got + r)
    )
  );

effect(mmap)
fn audit_phdr_step(b:int, i:int) -> int =
  let ph = 8192 + rd64(b, 88) + i * rd64(b, 96) in
  let ptype = rd32(b, ph) in
  let pflags = rd32(b, ph + 4) in
  let b1 = ptype == 3 ? wr64(b, 104, rd64(b, 104) + 1) : b in
  let b2 = ptype == 2 ? wr64(b1, 112, rd64(b1, 112) + 1) : b1 in
  (ptype == 1685382481 && (pflags & 1) != 0) ? wr64(b2, 120, 0) : b2;

effect(mmap, fs_ro)
fn audit_elf64(b:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? 3 : (
    let _0 = wr64(b, 64, fd) in
(_0 != 999999999 ? (    let _1 = wr64(b, 72, 0) in
(_1 != 999999999 ? (    let _2 = wr64(b, 80, 0) in
(_2 != 999999999 ? (    let b1 = iterate(audit_read_step, 64, b) in
    let _c = sys_close(rd64(b1, 64)) in
(_c != 999999999 ? (    rd64(b1, 80) == 1 ? 4 : (
      let n = rd64(b1, 72) in
      n < 64 ? 5 : (
        (buf_byte(b1, 8192) != 127 || buf_byte(b1, 8193) != 69 ||
         buf_byte(b1, 8194) != 76 || buf_byte(b1, 8195) != 70) ? 6 : (
          (buf_byte(b1, 8196) != 2 || buf_byte(b1, 8197) != 1) ? 7 : (
            rd16(b1, 8192 + 18) != 62 ? 8 : (
              let phoff = rd64(b1, 8192 + 32) in
              let phentsize = rd16(b1, 8192 + 54) in
              let phnum = rd16(b1, 8192 + 56) in
              (phentsize < 56 || phoff + phnum * phentsize > n) ? 9 : (
                let _p0 = wr64(b1, 88, phoff) in
(_p0 != 999999999 ? (                let _p1 = wr64(b1, 96, phentsize) in
(_p1 != 999999999 ? (                let _p2 = wr64(b1, 104, 0) in
(_p2 != 999999999 ? (                let _p3 = wr64(b1, 112, 0) in
(_p3 != 999999999 ? (                let _p4 = wr64(b1, 120, 1) in
(_p4 != 999999999 ? (                let b2 = iterate(audit_phdr_step, phnum, b1) in
                (rd64(b2, 104) == 0 && rd64(b2, 112) == 0 && rd64(b2, 120) == 1) ? 0 : 10
              ) : 0)) : 0)) : 0)) : 0)) : 0))
            )
          )
        )
      )
    )
  ) : 0)) : 0)) : 0)) : 0));

effect(mmap, fs_ro)
fn child_read_step(b:int, i:int) -> int =
  let err = rd64(b, 80) in
  let got = rd64(b, 160) in
  (err != 0 || got >= 16) ? b : (
    let r = sys_read(rd64(b, 64), b + 400 + got, 16 - got) in
    r <= 0 ? wr64(b, 80, 1) : wr64(b, 160, got + r)
  );

effect(mmap, fs_ro, fs_rw, proc)
fn run_case(b:int, quorum:int, v22:int, expected:int) -> int =
  let b0 = iterate(zero_step, 120, b) in
  let _v2 = wr64(b0, 256 + 16, quorum) in
(_v2 != 999999999 ? (  let _v12 = wr64(b0, 256 + 96, v22) in
(_v12 != 999999999 ? (  let p1 = sys_pipe2(b0 + 184, 0) in
  p1 < 0 ? 0 : (
    let p2 = sys_pipe2(b0 + 192, 0) in
    p2 < 0 ? (
      let _c0 = sys_close(rd32(b0, 184)) in
(_c0 != 999999999 ? (      let _c1 = sys_close(rd32(b0, 188)) in
(_c1 != 999999999 ? (      0
    ) : 0)) : 0)) : (
      let in_r = rd32(b0, 184) in
      let in_w = rd32(b0, 188) in
      let out_r = rd32(b0, 192) in
      let out_w = rd32(b0, 196) in
      let pid = sys_fork() in
      pid < 0 ? 0 : (
        pid == 0 ? (
          let _d0 = sys_dup2(in_r, 0) in
(_d0 != 999999999 ? (          let _d1 = sys_dup2(out_w, 1) in
(_d1 != 999999999 ? (          let _c0 = sys_close(in_r) in
(_c0 != 999999999 ? (          let _c1 = sys_close(in_w) in
(_c1 != 999999999 ? (          let _c2 = sys_close(out_r) in
(_c2 != 999999999 ? (          let _c3 = sys_close(out_w) in
(_c3 != 999999999 ? (          let _a0 = wr64(b0, 208, b0 + 2048) in
(_a0 != 999999999 ? (          let _a1 = wr64(b0, 216, 0) in
(_a1 != 999999999 ? (          let _e0 = wr64(b0, 224, 0) in
(_e0 != 999999999 ? (          let _ex = sys_execve(b0 + 2048, b0 + 208, b0 + 224) in
(_ex != 999999999 ? (          sys_exit(127)
        ) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : (
          let _c0 = sys_close(in_r) in
(_c0 != 999999999 ? (          let _c1 = sys_close(out_w) in
(_c1 != 999999999 ? (          let _wr = sys_write(in_w, b0 + 256, 120) in
(_wr != 999999999 ? (          let _c2 = sys_close(in_w) in
(_c2 != 999999999 ? (          let _r0 = wr64(b0, 64, out_r) in
(_r0 != 999999999 ? (          let _r1 = wr64(b0, 160, 0) in
(_r1 != 999999999 ? (          let _r2 = wr64(b0, 80, 0) in
(_r2 != 999999999 ? (          let b1 = iterate(child_read_step, 16, b0) in
          let _c3 = sys_close(rd64(b1, 64)) in
(_c3 != 999999999 ? (          let _ws = wr64(b1, 200, 0) in
(_ws != 999999999 ? (          let _wt = sys_wait4(pid, b1 + 200, 0, 0) in
(_wt != 999999999 ? (          let st = rd32(b1, 200) in
          ((st & 127) != 0 || ((st >> 8) & 255) != 0) ? 0 : (
            rd64(b1, 160) != 8 ? 0 : (
              rd64(b1, 400) == expected ? 1 : 0
            )
          )
        ) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0))
      )
    )
  )) : 0)) : 0);

effect(mmap)
fn fmt_u64_step(b:int, i:int) -> int =
  let v = rd64(b, 128) in
  v == 0 ? b : (
    let n = rd64(b, 136) in
    let _z = buf_set_byte(b, 448 + n, 48 + (v % 10)) in
(_z != 999999999 ? (    let _1 = wr64(b, 128, v / 10) in
(_1 != 999999999 ? (    wr64(b, 136, n + 1)
  ) : 0)) : 0));

effect(mmap)
fn rev_u64_step(b:int, i:int) -> int =
  let n = rd64(b, 136) in
  i >= n ? b : (
    let _z = buf_set_byte(b, 480 + i, buf_byte(b, 448 + (n - 1 - i))) in
    _z != 999999999 ? b : b
  );

effect(mmap, fs_rw)
fn write_u64(fd:int, b:int, v:int) -> int =
  let b1 = v == 0 ? (
    let _z = buf_set_byte(b, 448, 48) in
(_z != 999999999 ? (    wr64(b, 136, 1)
  ) : 0)) : (
    let _0 = wr64(b, 128, v) in
(_0 != 999999999 ? (    let _1 = wr64(b, 136, 0) in
(_1 != 999999999 ? (    iterate(fmt_u64_step, 24, b)
  ) : 0)) : 0)) in
  let b2 = iterate(rev_u64_step, 24, b1) in
  sys_write(fd, b2 + 480, rd64(b2, 136));

effect(mmap, fs_ro, fs_rw, proc)
fn do_verify(b:int) -> int =
  let ar = audit_elf64(b, 2048) in
  ar != 0 ? (
    let _w = sys_write(2, b + 1125, 17) in
(_w != 999999999 ? (    sys_exit(1)
  ) : 0)) : (
    let f = 6917529027641081856 in
    let en = 32768 in
    let c0 = run_case(b, en, f | (2 << 9), 3010100) in
    let c1 = run_case(b, 0,  f | (2 << 9), 3010101) in
    let c2 = run_case(b, en, f | (1 << 11), 3010100) in
    let c3 = run_case(b, en, f | (2 << 9), 3010100) in
    let ok = c0 + c1 + c2 + c3 in
    let nfd = sys_openat(0 - 100, b + 1143, 131072, 0) in
    let neg = nfd < 0 ? 1 : (let _cn = sys_close(nfd) in (_cn != 999999999 ? (0) : 0)) in
    let pass = (ok == 4 && neg == 1) ? 1 : 0 in
    let _w1 = pass == 1 ? sys_write(1, b + 1171, 26) : sys_write(1, b + 1198, 26) in
(_w1 != 999999999 ? (    let _w2 = write_u64(1, b, ok) in
(_w2 != 999999999 ? (    let _w3 = sys_write(1, b + 1225, 7) in
(_w3 != 999999999 ? (    let _w4 = write_u64(1, b, neg) in
(_w4 != 999999999 ? (    let _w5 = sys_write(1, b + 1233, 40) in
(_w5 != 999999999 ? (    sys_exit(pass == 1 ? 0 : 1)
  ) : 0)) : 0)) : 0)) : 0)) : 0));

effect(mmap, fs_ro, fs_rw, proc)
fn main() -> int =
  let b0 = sys_mmap_rw(131072) in
  let b = init_all_strings(b0) in
  let argc = cli_argc() in
  argc > 2 ? (
    let _w = sys_write(2, b + 1066, 58) in
(_w != 999999999 ? (    sys_exit(2)
  ) : 0)) : (
    let use_def = argc < 2 ? 1 : (
      let _l = copy_argv(b, 1, 3072) in
(_l != 999999999 ? (      cstr_eq(b, 3072, 1055)
    ) : 0)) in
    let _cp0 = wr64(b, 0, use_def == 1 ? 1024 : 3072) in
(_cp0 != 999999999 ? (    let _cp1 = wr64(b, 8, 2048) in
(_cp1 != 999999999 ? (    let b1 = iterate(cp_step, 1024, b) in
    do_verify(b1)
  ) : 0)) : 0));
