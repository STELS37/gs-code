// Pure-GS zero-libc replacement for integration/docs-parity-gate/gs_docs_parity_gate.c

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
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn init_k_0(b:int) -> int =
  let _i0 = buf_set_byte(b, 1024, 105) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1025, 110)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1026, 116)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1027, 101)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1028, 103)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1029, 114)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1030, 97)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1031, 116)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1032, 105)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1033, 111)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1034, 110)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1035, 47)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1036, 0)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1037, 115)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1038, 99)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1039, 114)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1040, 105)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1041, 112)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1042, 116)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1043, 115)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1044, 47)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1045, 0)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1046, 115)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1047, 114)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1048, 99)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1049, 47)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1050, 0)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1051, 101)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1052, 120)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1053, 97)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1054, 109)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1055, 112)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1056, 108)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1057, 101)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1058, 115)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1059, 47)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1060, 0)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1061, 100)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1062, 111)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1063, 99)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1064, 115)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1065, 47)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1066, 0)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1067, 101)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1068, 118)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1069, 111)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1070, 108)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1071, 117)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_1(b:int) -> int =
  let _i0 = buf_set_byte(b, 1072, 116) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1073, 105)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1074, 111)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1075, 110)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1076, 47)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1077, 0)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1078, 112)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1079, 97)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1080, 99)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1081, 107)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1082, 97)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1083, 103)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1084, 101)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1085, 46)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1086, 106)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1087, 115)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1088, 111)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1089, 110)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1090, 0)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1091, 82)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1092, 69)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1093, 65)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1094, 68)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1095, 77)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1096, 69)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1097, 46)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1098, 109)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1099, 100)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1100, 0)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1101, 65)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1102, 71)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1103, 69)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1104, 78)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1105, 84)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1106, 83)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1107, 46)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1108, 109)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1109, 100)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1110, 0)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1111, 67)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1112, 73)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1113, 84)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1114, 65)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1115, 84)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1116, 73)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1117, 79)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1118, 78)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1119, 46)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_2(b:int) -> int =
  let _i0 = buf_set_byte(b, 1120, 99) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1121, 102)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1122, 102)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1123, 0)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1124, 67)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1125, 79)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1126, 78)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1127, 84)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1128, 82)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1129, 73)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1130, 66)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1131, 85)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1132, 84)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1133, 73)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1134, 78)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1135, 71)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1136, 46)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1137, 109)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1138, 100)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1139, 0)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1140, 76)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1141, 73)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1142, 67)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1143, 69)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1144, 78)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1145, 83)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1146, 69)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1147, 0)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1148, 103)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1149, 115)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1150, 45)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1151, 97)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1152, 103)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1153, 101)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1154, 110)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1155, 116)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1156, 46)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1157, 106)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1158, 115)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1159, 111)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1160, 110)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1161, 0)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1162, 115)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1163, 99)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1164, 114)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1165, 105)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1166, 112)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1167, 116)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_3(b:int) -> int =
  let _i0 = buf_set_byte(b, 1168, 115) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1169, 0)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1170, 115)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1171, 114)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1172, 99)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1173, 0)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1174, 101)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1175, 120)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1176, 97)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1177, 109)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1178, 112)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1179, 108)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1180, 101)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1181, 115)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1182, 0)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1183, 100)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1184, 111)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1185, 99)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1186, 115)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1187, 0)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1188, 105)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1189, 110)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1190, 116)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1191, 101)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1192, 103)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1193, 114)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1194, 97)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1195, 116)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1196, 105)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1197, 111)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1198, 110)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1199, 0)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1200, 46)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1201, 47)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1202, 0)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1203, 104)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1204, 116)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1205, 116)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1206, 112)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1207, 58)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1208, 47)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1209, 47)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1210, 0)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1211, 104)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1212, 116)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1213, 116)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1214, 112)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1215, 115)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_4(b:int) -> int =
  let _i0 = buf_set_byte(b, 1216, 58) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1217, 47)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1218, 47)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1219, 0)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1220, 109)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1221, 97)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1222, 105)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1223, 108)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1224, 116)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1225, 111)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1226, 58)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1227, 0)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1228, 100)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1229, 97)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1230, 116)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1231, 97)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1232, 58)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1233, 0)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1234, 46)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1235, 109)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1236, 100)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1237, 0)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1238, 100)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1239, 111)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1240, 99)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1241, 115)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1242, 47)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1243, 90)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1244, 69)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1245, 82)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1246, 79)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1247, 95)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1248, 78)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1249, 79)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1250, 68)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1251, 69)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1252, 95)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1253, 83)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1254, 84)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1255, 65)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1256, 84)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1257, 85)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1258, 83)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1259, 46)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1260, 109)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1261, 100)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1262, 0)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1263, 46)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_5(b:int) -> int =
  let _i0 = buf_set_byte(b, 1264, 0) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1265, 45)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1266, 45)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1267, 115)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1268, 101)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1269, 108)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1270, 102)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1271, 116)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1272, 101)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1273, 115)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1274, 116)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1275, 0)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1276, 45)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1277, 45)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1278, 100)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1279, 111)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1280, 99)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1281, 0)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1282, 117)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1283, 115)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1284, 97)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1285, 103)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1286, 101)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1287, 58)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1288, 32)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1289, 103)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1290, 115)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1291, 95)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1292, 100)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1293, 111)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1294, 99)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1295, 115)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1296, 95)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1297, 112)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1298, 97)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1299, 114)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1300, 105)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1301, 116)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1302, 121)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1303, 95)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1304, 103)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1305, 97)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1306, 116)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1307, 101)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1308, 46)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1309, 101)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1310, 108)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1311, 102)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_6(b:int) -> int =
  let _i0 = buf_set_byte(b, 1312, 32) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1313, 91)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1314, 45)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1315, 45)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1316, 115)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1317, 101)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1318, 108)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1319, 102)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1320, 116)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1321, 101)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1322, 115)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1323, 116)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1324, 93)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1325, 32)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1326, 91)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1327, 45)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1328, 45)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1329, 100)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1330, 111)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1331, 99)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1332, 32)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1333, 60)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1334, 112)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1335, 97)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1336, 116)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1337, 104)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1338, 62)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1339, 93)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1340, 32)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1341, 91)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1342, 60)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1343, 114)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1344, 111)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1345, 111)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1346, 116)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1347, 95)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1348, 100)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1349, 105)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1350, 114)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1351, 62)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1352, 93)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1353, 10)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1354, 0)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1355, 71)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1356, 83)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1357, 95)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1358, 68)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1359, 79)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_7(b:int) -> int =
  let _i0 = buf_set_byte(b, 1360, 67) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1361, 83)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1362, 95)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1363, 80)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1364, 65)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1365, 82)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1366, 73)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1367, 84)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1368, 89)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1369, 95)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1370, 71)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1371, 65)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1372, 84)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1373, 69)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1374, 61)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1375, 70)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1376, 65)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1377, 73)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1378, 76)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1379, 32)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1380, 114)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1381, 101)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1382, 97)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1383, 115)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1384, 111)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1385, 110)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1386, 61)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1387, 100)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1388, 111)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1389, 99)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1390, 95)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1391, 111)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1392, 112)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1393, 101)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1394, 110)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1395, 95)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1396, 102)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1397, 97)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1398, 105)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1399, 108)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1400, 101)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1401, 100)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1402, 32)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1403, 112)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1404, 97)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1405, 116)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1406, 104)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1407, 61)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_8(b:int) -> int =
  let _i0 = buf_set_byte(b, 1408, 0) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1409, 32)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1410, 101)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1411, 114)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1412, 114)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1413, 61)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1414, 69)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1415, 76)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1416, 79)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1417, 79)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1418, 80)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1419, 95)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1420, 78)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1421, 79)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1422, 70)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1423, 79)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1424, 76)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1425, 76)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1426, 79)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1427, 87)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1428, 0)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1429, 10)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1430, 0)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1431, 83)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1432, 89)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1433, 77)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1434, 76)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1435, 73)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1436, 78)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1437, 75)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1438, 95)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1439, 66)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1440, 76)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1441, 79)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1442, 67)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1443, 75)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1444, 69)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1445, 68)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1446, 32)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1447, 0)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1448, 77)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1449, 73)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1450, 83)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1451, 83)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1452, 73)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1453, 78)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1454, 71)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1455, 32)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_9(b:int) -> int =
  let _i0 = buf_set_byte(b, 1456, 0) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1457, 32)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1458, 45)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1459, 62)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1460, 32)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1461, 0)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1462, 71)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1463, 83)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1464, 95)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1465, 68)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1466, 79)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1467, 67)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1468, 83)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1469, 95)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1470, 80)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1471, 65)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1472, 82)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1473, 73)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1474, 84)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1475, 89)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1476, 95)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1477, 71)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1478, 65)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1479, 84)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1480, 69)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1481, 61)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1482, 70)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1483, 65)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1484, 73)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1485, 76)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1486, 32)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1487, 99)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1488, 104)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1489, 101)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1490, 99)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1491, 107)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1492, 101)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1493, 100)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1494, 61)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1495, 0)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1496, 32)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1497, 109)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1498, 105)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1499, 115)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1500, 115)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1501, 105)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1502, 110)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1503, 103)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_10(b:int) -> int =
  let _i0 = buf_set_byte(b, 1504, 61) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1505, 0)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1506, 32)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1507, 115)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1508, 121)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1509, 109)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1510, 108)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1511, 105)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1512, 110)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1513, 107)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1514, 95)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1515, 98)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1516, 108)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1517, 111)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1518, 99)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1519, 107)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1520, 101)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1521, 100)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1522, 61)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1523, 0)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1524, 32)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1525, 116)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1526, 114)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1527, 97)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1528, 118)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1529, 101)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1530, 114)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1531, 115)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1532, 97)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1533, 108)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1534, 95)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1535, 98)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1536, 108)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1537, 111)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1538, 99)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1539, 107)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1540, 101)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1541, 100)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1542, 61)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1543, 0)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1544, 32)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1545, 100)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1546, 111)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1547, 99)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1548, 61)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1549, 0)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1550, 71)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1551, 83)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_11(b:int) -> int =
  let _i0 = buf_set_byte(b, 1552, 95) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1553, 68)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1554, 79)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1555, 67)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1556, 83)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1557, 95)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1558, 80)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1559, 65)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1560, 82)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1561, 73)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1562, 84)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1563, 89)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1564, 95)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1565, 71)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1566, 65)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1567, 84)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1568, 69)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1569, 61)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1570, 80)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1571, 65)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1572, 83)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1573, 83)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1574, 32)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1575, 99)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1576, 104)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1577, 101)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1578, 99)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1579, 107)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1580, 101)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1581, 100)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1582, 61)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1583, 0)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1584, 32)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1585, 109)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1586, 105)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1587, 115)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1588, 115)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1589, 105)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1590, 110)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1591, 103)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1592, 61)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1593, 48)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1594, 32)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1595, 115)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1596, 121)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1597, 109)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1598, 108)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1599, 105)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_12(b:int) -> int =
  let _i0 = buf_set_byte(b, 1600, 110) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1601, 107)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1602, 95)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1603, 98)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1604, 108)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1605, 111)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1606, 99)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1607, 107)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1608, 101)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1609, 100)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1610, 61)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1611, 48)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1612, 32)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1613, 116)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1614, 114)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1615, 97)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1616, 118)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1617, 101)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1618, 114)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1619, 115)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1620, 97)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1621, 108)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1622, 95)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1623, 98)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1624, 108)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1625, 111)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1626, 99)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1627, 107)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1628, 101)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1629, 100)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1630, 61)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1631, 48)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1632, 32)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1633, 100)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1634, 111)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1635, 99)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1636, 61)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1637, 0)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1638, 32)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1639, 111)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1640, 95)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1641, 110)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1642, 111)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1643, 102)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1644, 111)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1645, 108)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1646, 108)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1647, 111)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_13(b:int) -> int =
  let _i0 = buf_set_byte(b, 1648, 119) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1649, 61)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1650, 48)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1651, 52)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1652, 48)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1653, 48)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1654, 48)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1655, 48)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1656, 48)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1657, 32)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1658, 101)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1659, 110)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1660, 118)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1661, 61)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1662, 101)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1663, 109)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1664, 112)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1665, 116)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1666, 121)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1667, 10)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1668, 0)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1669, 71)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1670, 83)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1671, 95)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1672, 68)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1673, 79)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1674, 67)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1675, 83)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1676, 95)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1677, 80)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1678, 65)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1679, 82)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1680, 73)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1681, 84)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1682, 89)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1683, 95)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1684, 71)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1685, 65)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1686, 84)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1687, 69)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1688, 61)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1689, 70)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1690, 65)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1691, 73)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1692, 76)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1693, 32)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1694, 114)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1695, 101)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_14(b:int) -> int =
  let _i0 = buf_set_byte(b, 1696, 97) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1697, 115)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1698, 111)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1699, 110)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1700, 61)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1701, 100)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1702, 111)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1703, 99)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1704, 115)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1705, 95)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1706, 119)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1707, 97)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1708, 108)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1709, 107)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1710, 95)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1711, 102)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1712, 97)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1713, 105)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1714, 108)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1715, 101)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1716, 100)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1717, 10)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1718, 0)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1719, 71)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1720, 83)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1721, 95)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1722, 68)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1723, 79)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1724, 67)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1725, 83)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1726, 95)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1727, 80)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1728, 65)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1729, 82)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1730, 73)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1731, 84)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1732, 89)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1733, 95)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1734, 71)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1735, 65)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1736, 84)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1737, 69)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1738, 61)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1739, 70)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1740, 65)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1741, 73)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1742, 76)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1743, 32)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_15(b:int) -> int =
  let _i0 = buf_set_byte(b, 1744, 114) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1745, 101)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1746, 97)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1747, 115)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1748, 111)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1749, 110)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1750, 61)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1751, 105)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1752, 110)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1753, 116)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1754, 101)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1755, 103)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1756, 114)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1757, 97)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1758, 116)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1759, 105)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1760, 111)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1761, 110)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1762, 95)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1763, 119)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1764, 97)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1765, 108)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1766, 107)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1767, 95)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1768, 102)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1769, 97)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1770, 105)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1771, 108)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1772, 101)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1773, 100)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1774, 10)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1775, 0)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1776, 71)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1777, 83)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1778, 95)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1779, 68)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1780, 79)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1781, 67)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1782, 83)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1783, 95)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1784, 80)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1785, 65)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1786, 82)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1787, 73)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1788, 84)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1789, 89)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1790, 95)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1791, 65)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_16(b:int) -> int =
  let _i0 = buf_set_byte(b, 1792, 76) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1793, 76)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1794, 61)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1795, 70)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1796, 65)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1797, 73)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1798, 76)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1799, 32)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1800, 100)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1801, 111)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1802, 99)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1803, 115)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1804, 61)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1805, 0)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1806, 32)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1807, 102)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1808, 97)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1809, 105)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1810, 108)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1811, 101)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1812, 100)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1813, 95)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1814, 100)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1815, 111)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1816, 99)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1817, 115)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1818, 61)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1819, 0)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1820, 71)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1821, 83)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1822, 95)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1823, 68)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1824, 79)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1825, 67)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1826, 83)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1827, 95)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1828, 80)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1829, 65)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1830, 82)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1831, 73)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1832, 84)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1833, 89)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1834, 95)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1835, 65)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1836, 76)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1837, 76)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1838, 61)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1839, 80)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_17(b:int) -> int =
  let _i0 = buf_set_byte(b, 1840, 65) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1841, 83)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1842, 83)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1843, 32)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1844, 100)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1845, 111)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1846, 99)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1847, 115)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1848, 61)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1849, 0)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1850, 32)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1851, 116)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1852, 111)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1853, 116)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1854, 97)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1855, 108)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1856, 95)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1857, 99)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1858, 104)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1859, 101)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1860, 99)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1861, 107)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1862, 101)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1863, 100)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1864, 61)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1865, 0)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1866, 32)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1867, 109)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1868, 105)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1869, 115)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1870, 115)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1871, 105)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1872, 110)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1873, 103)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1874, 61)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1875, 48)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1876, 32)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1877, 115)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1878, 121)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1879, 109)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1880, 108)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1881, 105)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1882, 110)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1883, 107)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1884, 95)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1885, 98)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1886, 108)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1887, 111)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_18(b:int) -> int =
  let _i0 = buf_set_byte(b, 1888, 99) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1889, 107)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1890, 101)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1891, 100)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1892, 61)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1893, 48)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1894, 32)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1895, 116)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1896, 114)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1897, 97)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1898, 118)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1899, 101)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1900, 114)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1901, 115)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1902, 97)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1903, 108)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1904, 95)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1905, 98)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1906, 108)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1907, 111)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1908, 99)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1909, 107)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1910, 101)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1911, 100)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1912, 61)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1913, 48)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1914, 32)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1915, 111)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1916, 95)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1917, 110)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1918, 111)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1919, 102)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1920, 111)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1921, 108)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1922, 108)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1923, 111)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1924, 119)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1925, 61)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1926, 48)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1927, 52)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1928, 48)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1929, 48)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1930, 48)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1931, 48)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1932, 48)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1933, 32)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1934, 101)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1935, 110)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_19(b:int) -> int =
  let _i0 = buf_set_byte(b, 1936, 118) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1937, 61)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1938, 101)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1939, 109)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1940, 112)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1941, 116)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1942, 121)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1943, 10)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1944, 0)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1945, 71)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1946, 83)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1947, 95)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1948, 68)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1949, 79)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1950, 67)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1951, 83)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 1952, 95)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 1953, 80)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 1954, 65)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 1955, 82)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 1956, 73)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 1957, 84)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 1958, 89)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 1959, 95)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 1960, 71)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 1961, 65)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 1962, 84)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 1963, 69)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 1964, 95)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 1965, 83)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 1966, 69)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 1967, 76)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 1968, 70)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 1969, 84)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 1970, 69)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 1971, 83)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 1972, 84)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 1973, 61)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 1974, 70)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 1975, 65)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 1976, 73)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 1977, 76)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 1978, 10)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 1979, 0)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 1980, 71)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 1981, 83)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 1982, 95)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 1983, 68)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_20(b:int) -> int =
  let _i0 = buf_set_byte(b, 1984, 79) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 1985, 67)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 1986, 83)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 1987, 95)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 1988, 80)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 1989, 65)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 1990, 82)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 1991, 73)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 1992, 84)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 1993, 89)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 1994, 95)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 1995, 71)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 1996, 65)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 1997, 84)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 1998, 69)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 1999, 95)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2000, 83)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2001, 69)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2002, 76)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2003, 70)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2004, 84)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2005, 69)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2006, 83)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2007, 84)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2008, 61)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2009, 80)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2010, 65)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2011, 83)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2012, 83)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2013, 32)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2014, 112)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2015, 97)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2016, 114)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2017, 115)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2018, 101)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2019, 114)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2020, 61)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2021, 51)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2022, 32)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2023, 116)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2024, 114)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2025, 97)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2026, 118)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2027, 101)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2028, 114)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2029, 115)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2030, 97)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2031, 108)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_21(b:int) -> int =
  let _i0 = buf_set_byte(b, 2032, 95) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2033, 114)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2034, 101)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2035, 106)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2036, 101)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2037, 99)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2038, 116)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2039, 61)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2040, 49)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2041, 32)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2042, 100)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2043, 111)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2044, 99)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2045, 115)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2046, 61)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2047, 0)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2048, 32)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2049, 116)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2050, 111)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2051, 116)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2052, 97)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2053, 108)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2054, 95)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2055, 99)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2056, 104)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2057, 101)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2058, 99)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2059, 107)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2060, 101)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2061, 100)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2062, 61)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2063, 0)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2064, 32)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2065, 122)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2066, 101)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2067, 114)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2068, 111)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2069, 95)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2070, 108)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2071, 105)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2072, 98)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2073, 99)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2074, 61)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2075, 49)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2076, 10)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2077, 0)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2078, 82)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2079, 101)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_22(b:int) -> int =
  let _i0 = buf_set_byte(b, 2080, 102) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2081, 32)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2082, 96)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2083, 105)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2084, 110)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2085, 116)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2086, 101)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2087, 103)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2088, 114)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2089, 97)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2090, 116)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2091, 105)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2092, 111)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2093, 110)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2094, 47)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2095, 122)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2096, 101)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2097, 114)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2098, 111)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2099, 45)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2100, 110)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2101, 111)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2102, 100)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2103, 101)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2104, 45)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2105, 100)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2106, 111)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2107, 99)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2108, 116)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2109, 111)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2110, 114)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2111, 45)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2112, 103)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2113, 115)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2114, 47)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2115, 103)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2116, 115)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2117, 95)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2118, 122)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2119, 101)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2120, 114)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2121, 111)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2122, 95)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2123, 110)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2124, 111)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2125, 100)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2126, 101)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2127, 95)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_23(b:int) -> int =
  let _i0 = buf_set_byte(b, 2128, 100) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2129, 111)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2130, 99)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2131, 116)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2132, 111)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2133, 114)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2134, 46)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2135, 101)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2136, 108)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2137, 102)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2138, 96)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2139, 32)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2140, 97)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2141, 110)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2142, 100)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2143, 32)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2144, 91)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2145, 97)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2146, 114)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2147, 99)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2148, 104)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2149, 93)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2150, 40)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2151, 100)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2152, 111)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2153, 99)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2154, 115)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2155, 47)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2156, 65)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2157, 82)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2158, 67)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2159, 72)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2160, 73)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2161, 84)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2162, 69)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2163, 67)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2164, 84)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2165, 85)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2166, 82)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2167, 69)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2168, 46)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2169, 109)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2170, 100)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2171, 35)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2172, 97)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2173, 98)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2174, 105)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2175, 41)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_24(b:int) -> int =
  let _i0 = buf_set_byte(b, 2176, 46) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2177, 10)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2178, 66)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2179, 97)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2180, 100)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2181, 32)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2182, 91)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2183, 101)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2184, 115)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2185, 99)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2186, 93)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2187, 40)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2188, 46)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2189, 46)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2190, 47)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2191, 46)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2192, 46)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2193, 47)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2194, 101)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2195, 116)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2196, 99)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2197, 47)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2198, 112)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2199, 97)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2200, 115)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2201, 115)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2202, 119)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2203, 100)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2204, 41)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2205, 32)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2206, 116)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2207, 114)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2208, 97)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2209, 118)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2210, 101)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2211, 114)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2212, 115)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2213, 97)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2214, 108)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2215, 32)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2216, 97)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2217, 110)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2218, 100)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2219, 32)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2220, 91)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2221, 101)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2222, 120)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2223, 116)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_25(b:int) -> int =
  let _i0 = buf_set_byte(b, 2224, 93) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2225, 40)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2226, 104)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2227, 116)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2228, 116)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2229, 112)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2230, 115)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2231, 58)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2232, 47)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2233, 47)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2234, 101)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2235, 120)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2236, 97)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2237, 109)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2238, 112)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2239, 108)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2240, 101)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2241, 46)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2242, 99)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2243, 111)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2244, 109)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2245, 41)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2246, 46)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2247, 10)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2248, 96)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2249, 96)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2250, 96)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2251, 115)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2252, 104)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2253, 10)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2254, 101)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2255, 110)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2256, 118)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2257, 32)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2258, 45)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2259, 105)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2260, 32)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2261, 80)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2262, 65)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2263, 84)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2264, 72)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2265, 61)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2266, 34)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2267, 34)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2268, 32)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2269, 46)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2270, 47)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2271, 105)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_26(b:int) -> int =
  let _i0 = buf_set_byte(b, 2272, 110) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2273, 116)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2274, 101)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2275, 103)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2276, 114)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2277, 97)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2278, 116)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2279, 105)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2280, 111)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2281, 110)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2282, 47)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2283, 97)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2284, 108)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2285, 108)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2286, 45)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2287, 116)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2288, 114)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2289, 101)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2290, 101)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2291, 115)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2292, 45)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2293, 109)) : 0 in
  let _i22 = _i21 != 999999999 ? (buf_set_byte(b, 2294, 97)) : 0 in
  let _i23 = _i22 != 999999999 ? (buf_set_byte(b, 2295, 115)) : 0 in
  let _i24 = _i23 != 999999999 ? (buf_set_byte(b, 2296, 116)) : 0 in
  let _i25 = _i24 != 999999999 ? (buf_set_byte(b, 2297, 101)) : 0 in
  let _i26 = _i25 != 999999999 ? (buf_set_byte(b, 2298, 114)) : 0 in
  let _i27 = _i26 != 999999999 ? (buf_set_byte(b, 2299, 45)) : 0 in
  let _i28 = _i27 != 999999999 ? (buf_set_byte(b, 2300, 103)) : 0 in
  let _i29 = _i28 != 999999999 ? (buf_set_byte(b, 2301, 97)) : 0 in
  let _i30 = _i29 != 999999999 ? (buf_set_byte(b, 2302, 116)) : 0 in
  let _i31 = _i30 != 999999999 ? (buf_set_byte(b, 2303, 101)) : 0 in
  let _i32 = _i31 != 999999999 ? (buf_set_byte(b, 2304, 47)) : 0 in
  let _i33 = _i32 != 999999999 ? (buf_set_byte(b, 2305, 103)) : 0 in
  let _i34 = _i33 != 999999999 ? (buf_set_byte(b, 2306, 115)) : 0 in
  let _i35 = _i34 != 999999999 ? (buf_set_byte(b, 2307, 95)) : 0 in
  let _i36 = _i35 != 999999999 ? (buf_set_byte(b, 2308, 97)) : 0 in
  let _i37 = _i36 != 999999999 ? (buf_set_byte(b, 2309, 108)) : 0 in
  let _i38 = _i37 != 999999999 ? (buf_set_byte(b, 2310, 108)) : 0 in
  let _i39 = _i38 != 999999999 ? (buf_set_byte(b, 2311, 95)) : 0 in
  let _i40 = _i39 != 999999999 ? (buf_set_byte(b, 2312, 116)) : 0 in
  let _i41 = _i40 != 999999999 ? (buf_set_byte(b, 2313, 114)) : 0 in
  let _i42 = _i41 != 999999999 ? (buf_set_byte(b, 2314, 101)) : 0 in
  let _i43 = _i42 != 999999999 ? (buf_set_byte(b, 2315, 101)) : 0 in
  let _i44 = _i43 != 999999999 ? (buf_set_byte(b, 2316, 115)) : 0 in
  let _i45 = _i44 != 999999999 ? (buf_set_byte(b, 2317, 95)) : 0 in
  let _i46 = _i45 != 999999999 ? (buf_set_byte(b, 2318, 99)) : 0 in
  let _i47 = _i46 != 999999999 ? (buf_set_byte(b, 2319, 105)) : 0 in
  _i47 != 999999999 ? b : b;

effect(mmap)
fn init_k_27(b:int) -> int =
  let _i0 = buf_set_byte(b, 2320, 95) in
  let _i1 = _i0 != 999999999 ? (buf_set_byte(b, 2321, 103)) : 0 in
  let _i2 = _i1 != 999999999 ? (buf_set_byte(b, 2322, 97)) : 0 in
  let _i3 = _i2 != 999999999 ? (buf_set_byte(b, 2323, 116)) : 0 in
  let _i4 = _i3 != 999999999 ? (buf_set_byte(b, 2324, 101)) : 0 in
  let _i5 = _i4 != 999999999 ? (buf_set_byte(b, 2325, 46)) : 0 in
  let _i6 = _i5 != 999999999 ? (buf_set_byte(b, 2326, 101)) : 0 in
  let _i7 = _i6 != 999999999 ? (buf_set_byte(b, 2327, 108)) : 0 in
  let _i8 = _i7 != 999999999 ? (buf_set_byte(b, 2328, 102)) : 0 in
  let _i9 = _i8 != 999999999 ? (buf_set_byte(b, 2329, 32)) : 0 in
  let _i10 = _i9 != 999999999 ? (buf_set_byte(b, 2330, 46)) : 0 in
  let _i11 = _i10 != 999999999 ? (buf_set_byte(b, 2331, 10)) : 0 in
  let _i12 = _i11 != 999999999 ? (buf_set_byte(b, 2332, 96)) : 0 in
  let _i13 = _i12 != 999999999 ? (buf_set_byte(b, 2333, 96)) : 0 in
  let _i14 = _i13 != 999999999 ? (buf_set_byte(b, 2334, 96)) : 0 in
  let _i15 = _i14 != 999999999 ? (buf_set_byte(b, 2335, 10)) : 0 in
  let _i16 = _i15 != 999999999 ? (buf_set_byte(b, 2336, 0)) : 0 in
  let _i17 = _i16 != 999999999 ? (buf_set_byte(b, 2337, 100)) : 0 in
  let _i18 = _i17 != 999999999 ? (buf_set_byte(b, 2338, 111)) : 0 in
  let _i19 = _i18 != 999999999 ? (buf_set_byte(b, 2339, 99)) : 0 in
  let _i20 = _i19 != 999999999 ? (buf_set_byte(b, 2340, 115)) : 0 in
  let _i21 = _i20 != 999999999 ? (buf_set_byte(b, 2341, 0)) : 0 in
  _i21 != 999999999 ? b : b;

effect(mmap)
fn init_arena(b:int) -> int =
  let b0 = init_k_0(b) in
  let b1 = init_k_1(b0) in
  let b2 = init_k_2(b1) in
  let b3 = init_k_3(b2) in
  let b4 = init_k_4(b3) in
  let b5 = init_k_5(b4) in
  let b6 = init_k_6(b5) in
  let b7 = init_k_7(b6) in
  let b8 = init_k_8(b7) in
  let b9 = init_k_9(b8) in
  let b10 = init_k_10(b9) in
  let b11 = init_k_11(b10) in
  let b12 = init_k_12(b11) in
  let b13 = init_k_13(b12) in
  let b14 = init_k_14(b13) in
  let b15 = init_k_15(b14) in
  let b16 = init_k_16(b15) in
  let b17 = init_k_17(b16) in
  let b18 = init_k_18(b17) in
  let b19 = init_k_19(b18) in
  let b20 = init_k_20(b19) in
  let b21 = init_k_21(b20) in
  let b22 = init_k_22(b21) in
  let b23 = init_k_23(b22) in
  let b24 = init_k_24(b23) in
  let b25 = init_k_25(b24) in
  let b26 = init_k_26(b25) in
  let b27 = init_k_27(b26) in
  b27;

// --- String helpers ---
effect(mmap)
fn cstr_len_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let pos = rd64(b, 48) + i in
    buf_byte(b, rd64(b, 32) + pos) == 0 ? (
      let b1 = wr64(b, 48, pos) in wr64(b1, 24, 1)
    ) : b
  );

effect(mmap)
fn cstr_len_chunk(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let b1 = iterate(cstr_len_step, 32, b) in
    rd64(b1, 24) != 0 ? b1 : wr64(b1, 48, rd64(b1, 48) + 32)
  );

effect(mmap)
fn s_len(b:int, off:int) -> int =
  let b1 = wr64(b, 32, off) in
  let b2 = wr64(b1, 48, 0) in
  let b3 = wr64(b2, 24, 0) in
  let b4 = iterate(cstr_len_chunk, 16, b3) in
  rd64(b4, 48);

effect(mmap)
fn s_cmp_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let off = rd64(b, 728) + i in
    let ca = buf_byte(b, rd64(b, 32) + off) in
    let cb = buf_byte(b, rd64(b, 40) + off) in
    ca != cb ? (
      let b1 = wr64(b, 48, ca - cb) in wr64(b1, 24, 1)
    ) : ca == 0 ? (
      let b1 = wr64(b, 48, 0) in wr64(b1, 24, 1)
    ) : b
  );

effect(mmap)
fn s_cmp_chunk(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let b1 = iterate(s_cmp_step, 32, b) in
    rd64(b1, 24) != 0 ? b1 : wr64(b1, 728, rd64(b1, 728) + 32)
  );

effect(mmap)
fn s_cmp(b:int, a:int, c:int) -> int =
  let b1 = wr64(b, 32, a) in
  let b2 = wr64(b1, 40, c) in
  let b3 = wr64(b2, 48, 0) in
  let b4 = wr64(b3, 24, 0) in
  let b4b = wr64(b4, 728, 0) in
  let b5 = iterate(s_cmp_chunk, 16, b4b) in
  rd64(b5, 48);

effect(mmap)
fn s_eq(b:int, a:int, c:int) -> int =
  s_cmp(b, a, c) == 0 ? 1 : 0;

effect(mmap)
fn sw_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let cp = buf_byte(b, rd64(b, 40) + i) in
    cp == 0 ? wr64(b, 24, 1) : (
      buf_byte(b, rd64(b, 32) + i) != cp ? (
        let b1 = wr64(b, 48, 0) in wr64(b1, 24, 1)
      ) : b
    )
  );

effect(mmap)
fn s_starts_with(b:int, s:int, pfx:int) -> int =
  let b1 = wr64(b, 32, s) in
  let b2 = wr64(b1, 40, pfx) in
  let b3 = wr64(b2, 48, 1) in
  let b4 = wr64(b3, 24, 0) in
  let b5 = iterate(sw_step, 32, b4) in
  rd64(b5, 48);

effect(mmap)
fn s_ends_with_md(b:int, s:int) -> int =
  let n = s_len(b, s) in
  (n >= 3 && buf_byte(b, s + n - 3) == 46 && buf_byte(b, s + n - 2) == 109 && buf_byte(b, s + n - 1) == 100) ? 1 : 0;

effect(mmap)
fn s_copy_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 40) + i) in
    let _s = buf_set_byte(b, rd64(b, 32) + i, c) in
    let b1 = _s != 999999999 ? b : b in
    c == 0 ? wr64(b1, 24, 1) : b1
  );

effect(mmap)
fn s_copy(b:int, dst:int, cap:int, src:int) -> int =
  let b1 = wr64(b, 32, dst) in
  let b2 = wr64(b1, 40, src) in
  let b3 = wr64(b2, 24, 0) in
  let b4 = iterate(s_copy_step, cap - 1, b3) in
  let _z = buf_set_byte(b4, dst + cap - 1, 0) in
  _z != 999999999 ? b4 : b4;

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 64) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 80), i) in
    c <= 0 ? (
      let _s0 = buf_set_byte(b, rd64(b, 88) + i, 0) in
      let _s1 = _s0 != 999999999 ? wr64(b, 72, i) : b in
      wr64(_s1, 64, 1)
    ) : (buf_set_byte(b, rd64(b, 88) + i, c) != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let b1 = wr64(b, 64, 0) in
  let b2 = wr64(b1, 72, maxn) in
  let b3 = wr64(b2, 80, idx) in
  let b4 = wr64(b3, 88, dst) in
  let _z = buf_set_byte(b4, dst + maxn, 0) in
  _z != 999999999 ? iterate(copy_argv_step, maxn, b4) : b4;

// --- Output helpers ---
effect(mmap, write)
fn w_lit(b:int, fd:int, off:int, ln:int) -> int =
  let _w = sys_write(fd, b + off, ln) in
  _w != 999999999 ? b : b;

effect(mmap, write)
fn w_cstr(b:int, fd:int, off:int) -> int =
  let ln = s_len(b, off) in
  let _w = ln > 0 ? sys_write(fd, b + off, ln) : 0 in
  _w != 999999999 ? b : b;

effect(mmap)
fn w_u64_rev(b:int, _i:int) -> int =
  let v = rd64(b, 112) in
  v == 0 ? b : (
    let cnt = rd64(b, 96) in
    let d = v - (v / 10) * 10 in
    let _s0 = buf_set_byte(b, 704512 + cnt, 48 + d) in
    let _s1 = _s0 != 999999999 ? wr64(b, 96, cnt + 1) : b in
    wr64(_s1, 112, v / 10)
  );

effect(mmap, write)
fn w_u64_emit(b:int, _i:int) -> int =
  let cnt = rd64(b, 96) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let _w = sys_write(rd64(b, 104), b + 704512 + idx, 1) in
    _w != 999999999 ? wr64(b, 96, idx) : b
  );

effect(mmap, write)
fn w_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let _z = buf_set_byte(b, 704512, 48) in
    let _w = _z != 999999999 ? sys_write(fd, b + 704512, 1) : 0 in
    _w != 999999999 ? b : b
  ) : (
    let b1 = wr64(b, 112, v) in
    let b2 = wr64(b1, 96, 0) in
    let b3 = wr64(b2, 104, fd) in
    let b4 = iterate(w_u64_rev, 24, b3) in
    iterate(w_u64_emit, 24, b4)
  );

// --- Path helpers ---
effect(mmap)
fn join_copy_step(b:int, i:int) -> int =
  let pos = rd64(b, 584) in
  (rd64(b, 24) != 0 || pos + 1 >= rd64(b, 56)) ? b : (
    let c = buf_byte(b, rd64(b, 40) + i) in
    c == 0 ? wr64(b, 24, 1) : (
      let _s = buf_set_byte(b, rd64(b, 32) + pos, c) in
      _s != 999999999 ? wr64(b, 584, pos + 1) : b
    )
  );

effect(mmap)
fn join_path(b:int, out:int, cap:int, a:int, c:int) -> int =
  let b1 = wr64(wr64(wr64(wr64(wr64(b, 32, out), 56, cap), 40, a), 584, 0), 24, 0) in
  let b2 = iterate(join_copy_step, cap, b1) in
  let p1 = rd64(b2, 584) in
  let b3 = (p1 > 0 && buf_byte(b2, out + p1 - 1) != 47 && p1 + 1 < cap) ? (
    let _sl = buf_set_byte(b2, out + p1, 47) in
    _sl != 999999999 ? wr64(b2, 584, p1 + 1) : b2
  ) : b2 in
  let b4 = wr64(wr64(b3, 40, c), 24, 0) in
  let b5 = iterate(join_copy_step, cap, b4) in
  let _z = buf_set_byte(b5, out + rd64(b5, 584), 0) in
  _z != 999999999 ? b5 : b5;

effect(mmap)
fn dirname_scan_step(b:int, _i:int) -> int =
  let l = rd64(b, 48) in
  (l > 0 && buf_byte(b, 10240 + l - 1) != 47) ? wr64(b, 48, l - 1) : b;

effect(mmap)
fn dirname_rel(b:int, out:int, cap:int, rel:int) -> int =
  let b1 = s_copy(b, out, cap, rel) in
  let ln = s_len(b1, out) in
  let b2 = wr64(wr64(b1, 48, ln), 24, 0) in
  let b3 = iterate(dirname_scan_step, ln > 0 ? ln : 1, b2) in
  let l = rd64(b3, 48) in
  let _z = l > 0 ? buf_set_byte(b3, out + l - 1, 0) : buf_set_byte(b3, out, 0) in
  _z != 999999999 ? b3 : b3;

// --- normalize_rel_join ---
effect(mmap)
fn norm_skip_slash(b:int, _i:int) -> int =
  let i = rd64(b, 120) in
  buf_byte(b, 11776 + i) == 47 ? wr64(b, 120, i + 1) : b;

effect(mmap)
fn norm_scan_seg(b:int, _i:int) -> int =
  let i = rd64(b, 120) in
  let c = buf_byte(b, 11776 + i) in
  (c != 0 && c != 47) ? wr64(b, 120, i + 1) : b;

effect(mmap)
fn norm_parse_step(b:int, _i:int) -> int =
  (rd64(b, 136) != 0 || rd64(b, 712) != 0) ? b : (
    let b1 = iterate(norm_skip_slash, 64, b) in
    let i0 = rd64(b1, 120) in
    buf_byte(b1, 11776 + i0) == 0 ? wr64(b1, 712, 1) : (
      let b2 = wr64(b1, 568, i0) in
      let b3 = iterate(norm_scan_seg, 256, b2) in
      let n = rd64(b3, 120) - i0 in
      (n == 1 && buf_byte(b3, 11776 + i0) == 46) ? b3 : (
        (n == 2 && buf_byte(b3, 11776 + i0) == 46 && buf_byte(b3, 11776 + i0 + 1) == 46) ? (
          let d = rd64(b3, 128) in
          d == 0 ? wr64(b3, 136, 1) : wr64(b3, 128, d - 1)
        ) : (
          let d = rd64(b3, 128) in
          d >= 32 ? wr64(b3, 136, 1) : (
            let t0 = wr64(b3, 696320 + d * 16, 11776 + i0) in
            let t1 = wr64(t0, 696320 + d * 16 + 8, n) in
            wr64(t1, 128, d + 1)
          )
        )
      )
    )
  );

effect(mmap)
fn norm_emit_char(b:int, k:int) -> int =
  let pos = rd64(b, 144) in
  (rd64(b, 136) != 0 || k >= rd64(b, 704)) ? b : (
    pos + 1 >= rd64(b, 152) ? wr64(b, 136, 1) : (
      let _s = buf_set_byte(b, rd64(b, 32) + pos, buf_byte(b, rd64(b, 696) + k)) in
      _s != 999999999 ? wr64(b, 144, pos + 1) : b
    )
  );

effect(mmap)
fn norm_emit_seg(b:int, d:int) -> int =
  (rd64(b, 136) != 0 || d >= rd64(b, 128)) ? b : (
    let pos0 = rd64(b, 144) in
    let b1 = d > 0 ? (
      pos0 + 1 >= rd64(b, 152) ? wr64(b, 136, 1) : (
        let _sl = buf_set_byte(b, rd64(b, 32) + pos0, 47) in
        _sl != 999999999 ? wr64(b, 144, pos0 + 1) : b
      )
    ) : b in
    let b2 = wr64(b1, 696, rd64(b1, 696320 + d * 16)) in
    let b3 = wr64(b2, 704, rd64(b2, 696320 + d * 16 + 8)) in
    iterate(norm_emit_char, rd64(b3, 704), b3)
  );

effect(mmap)
fn normalize_rel_join(b:int, out:int, cap:int, base_dir:int, rel:int) -> int =
  let b1 = (base_dir != 0 && buf_byte(b, base_dir) != 0) ?
    join_path(b, 11776, 256, base_dir, rel) : s_copy(b, 11776, 256, rel) in
  buf_byte(b1, 11776) == 47 ? wr64(b1, 136, 1) : (
    let b2 = wr64(wr64(wr64(wr64(b1, 120, 0), 128, 0), 136, 0), 712, 0) in
    let b3 = iterate(norm_parse_step, 64, b2) in
    rd64(b3, 136) != 0 ? b3 : (
      let b4 = wr64(wr64(wr64(b3, 32, out), 152, cap), 144, 0) in
      let b5 = iterate(norm_emit_seg, 32, b4) in
      let _z = buf_set_byte(b5, out + rd64(b5, 144), 0) in
      _z != 999999999 ? b5 : b5
    )
  );

// --- Path classification ---
effect(mmap)
fn is_repo_path_prefix(b:int, p:int) -> int =
  (s_starts_with(b, p, 1024) != 0 ||
   s_starts_with(b, p, 1037) != 0 ||
   s_starts_with(b, p, 1046) != 0 ||
   s_starts_with(b, p, 1051) != 0 ||
   s_starts_with(b, p, 1061) != 0 ||
   s_starts_with(b, p, 1067) != 0 ||
   s_eq(b, p, 1078) != 0 ||
   s_eq(b, p, 1091) != 0 ||
   s_eq(b, p, 1101) != 0 ||
   s_eq(b, p, 1111) != 0 ||
   s_eq(b, p, 1124) != 0 ||
   s_eq(b, p, 1140) != 0 ||
   s_eq(b, p, 1148) != 0 ||
   s_eq(b, p, 1162) != 0 ||
   s_eq(b, p, 1170) != 0 ||
   s_eq(b, p, 1174) != 0 ||
   s_eq(b, p, 1183) != 0) ? 1 : 0;

fn is_disallowed_ch(c:int) -> int =
  (c == 42 || c == 61 || c == 32 || c == 9 || c == 10 || c == 13 ||
   c == 34 || c == 39 || c == 41 || c == 40 || c == 44 || c == 59 ||
   c == 58 || c == 63 || c == 35 || c == 60 || c == 62 || c == 36) ? 1 : 0;

effect(mmap)
fn disallow_step(b:int, i:int) -> int =
  (rd64(b, 24) != 0) ? b : (
    let c = buf_byte(b, rd64(b, 32) + i) in
    c == 0 ? wr64(b, 24, 1) : (
      is_disallowed_ch(c) != 0 ? (let b1 = wr64(b, 552, 1) in wr64(b1, 24, 1)) : b
    )
  );

effect(mmap)
fn has_disallowed_char(b:int, p:int) -> int =
  let b1 = wr64(wr64(wr64(b, 32, p), 552, 0), 24, 0) in
  let b2 = iterate(disallow_step, 256, b1) in
  rd64(b2, 552);

effect(mmap)
fn uniq_scan_step(b:int, i:int) -> int =
  rd64(b, 544) != 0 ? b : (
    s_eq(b, 16384 + i * 256, rd64(b, 720)) != 0 ? wr64(b, 544, 1) : b
  );

effect(mmap)
fn add_unique_path(b:int, p:int) -> int =
  let plen = s_len(b, p) in
  (plen == 0 || plen >= 256) ? b : (
    let cnt = rd64(b, 8) in
    let b1 = wr64(wr64(b, 720, p), 544, 0) in
    let b2 = cnt > 0 ? iterate(uniq_scan_step, cnt, b1) : b1 in
    (rd64(b2, 544) != 0 || cnt >= 512) ? b2 : (
      let b3 = s_copy(b2, 16384 + cnt * 256, 256, p) in
      wr64(b3, 8, cnt + 1)
    )
  );

effect(mmap)
fn trim_slash_step(b:int, _i:int) -> int =
  let plen = rd64(b, 184) in
  let p = rd64(b, 176) in
  (plen > 1 && buf_byte(b, p + plen - 1) == 47) ? (
    let _z = buf_set_byte(b, p + plen - 1, 0) in
    _z != 999999999 ? wr64(b, 184, plen - 1) : b
  ) : b;

effect(mmap)
fn cand_copy_step(b:int, i:int) -> int =
  let _s = buf_set_byte(b, 10752 + i, buf_byte(b, rd64(b, 40) + i)) in
  _s != 999999999 ? b : b;

effect(mmap)
fn add_candidate(b:int, raw_off:int, ln:int, base_dir:int, is_md:int) -> int =
  (ln == 0 || ln >= 256) ? wr64(b, 208, 0) : (
    let b1 = wr64(b, 40, raw_off) in
    let b2 = iterate(cand_copy_step, ln, b1) in
    let _z = buf_set_byte(b2, 10752 + ln, 0) in
    let b3 = _z != 999999999 ? b2 : b2 in
    let start = s_starts_with(b3, 10752, 1200) != 0 ? 10754 : 10752 in
    let plen0 = s_len(b3, start) in
    let b4 = wr64(wr64(b3, 176, start), 184, plen0) in
    let b5 = iterate(trim_slash_step, 32, b4) in
    let plen = rd64(b5, 184) in
    (plen == 0 || has_disallowed_char(b5, start) != 0) ? wr64(b5, 208, 0) : (
      is_md != 0 ? (
        let b6 = normalize_rel_join(b5, 11264, 256, base_dir, start) in
        rd64(b6, 136) != 0 ? wr64(b6, 208, 0 - 1) : (
          let b7 = add_unique_path(b6, 11264) in wr64(b7, 208, 0)
        )
      ) : (
        is_repo_path_prefix(b5, start) == 0 ? wr64(b5, 208, 0) : (
          let b6 = normalize_rel_join(b5, 11264, 256, 0, start) in
          rd64(b6, 136) != 0 ? wr64(b6, 208, 0 - 1) : (
            let b7 = add_unique_path(b6, 11264) in wr64(b7, 208, 0)
          )
        )
      )
    )
  );

effect(mmap)
fn md_find_hash_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    buf_byte(b, rd64(b, 40) + i) == 35 ? (
      let b1 = wr64(b, 672, i) in wr64(b1, 24, 1)
    ) : b
  );

effect(mmap)
fn add_md_link(b:int, raw_off:int, ln:int, base_dir:int) -> int =
  (ln == 0 || ln >= 256) ? wr64(b, 208, 0) : (
    (ln >= 7 && s_starts_with(b, raw_off, 1203) != 0) ? wr64(b, 208, 0) :
    (ln >= 8 && s_starts_with(b, raw_off, 1211) != 0) ? wr64(b, 208, 0) :
    (ln >= 7 && s_starts_with(b, raw_off, 1220) != 0) ? wr64(b, 208, 0) :
    (ln >= 5 && s_starts_with(b, raw_off, 1228) != 0) ? wr64(b, 208, 0) :
    buf_byte(b, raw_off) == 35 ? wr64(b, 208, 0) : (
      let b1 = wr64(wr64(wr64(b, 40, raw_off), 672, ln), 24, 0) in
      let b2 = iterate(md_find_hash_step, ln, b1) in
      let cut = rd64(b2, 672) in
      cut == 0 ? wr64(b2, 208, 0) : add_candidate(b2, raw_off, cut, base_dir, 1)
    )
  );

// --- extract_paths_from_md ---
effect(mmap)
fn md_skip_eol_step(b:int, _i:int) -> int =
  let i = rd64(b, 232) in
  (i < rd64(b, 216) && buf_byte(b, rd64(b, 288) + i) != 10) ? wr64(b, 232, i + 1) : b;

effect(mmap)
fn md_skip_eol_chunk(b:int, _i:int) -> int =
  let i = rd64(b, 232) in
  (i < rd64(b, 216) && buf_byte(b, rd64(b, 288) + i) != 10) ? iterate(md_skip_eol_step, 64, b) : b;

effect(mmap)
fn md_fence_ws(b:int, _i:int) -> int =
  let j = rd64(b, 256) in
  let le = rd64(b, 248) in
  let c = j < le ? buf_byte(b, rd64(b, 288) + j) : 0 in
  (j < le && (c == 32 || c == 9)) ? wr64(b, 256, j + 1) : b;

effect(mmap)
fn md_fence_tok(b:int, _i:int) -> int =
  let j = rd64(b, 256) in
  let le = rd64(b, 248) in
  let c = j < le ? buf_byte(b, rd64(b, 288) + j) : 32 in
  (j < le && c != 32 && c != 9) ? wr64(b, 256, j + 1) : b;

effect(mmap)
fn md_fence_step(b:int, _i:int) -> int =
  let b1 = iterate(md_fence_ws, 64, b) in
  let j = rd64(b1, 256) in
  let le = rd64(b1, 248) in
  (j >= le || buf_byte(b1, rd64(b1, 288) + j) == 35) ? wr64(b1, 256, le) : (
    let b2 = iterate(md_fence_tok, 256, b1) in
    let j2 = rd64(b2, 256) in
    let b3 = add_candidate(b2, rd64(b2, 288) + j, j2 - j, 0, 0) in
    rd64(b3, 208) < 0 ? wr64(b3, 264, rd64(b3, 264) + 1) : b3
  );

effect(mmap)
fn md_find_bt(b:int, _i:int) -> int =
  let e = rd64(b, 296) in
  (e < rd64(b, 248) && buf_byte(b, rd64(b, 288) + e) != 96) ? wr64(b, 296, e + 1) : b;

effect(mmap)
fn md_find_rp(b:int, _i:int) -> int =
  let e = rd64(b, 296) in
  (e < rd64(b, 248) && buf_byte(b, rd64(b, 288) + e) != 41) ? wr64(b, 296, e + 1) : b;

effect(mmap)
fn md_normal_step(b:int, _i:int) -> int =
  let j = rd64(b, 256) in
  let le = rd64(b, 248) in
  j >= le ? b : (
    let base = rd64(b, 288) in
    let c = buf_byte(b, base + j) in
    (c == 96 && rd64(b, 272) != 0) ? (
      let b1 = wr64(b, 296, j + 1) in
      let b2 = iterate(md_find_bt, 256, b1) in
      let e = rd64(b2, 296) in
      e < le ? (
        let b3 = add_candidate(b2, base + j + 1, e - (j + 1), 0, 0) in
        let b4 = rd64(b3, 208) < 0 ? wr64(b3, 264, rd64(b3, 264) + 1) : b3 in
        wr64(b4, 256, e + 1)
      ) : wr64(b2, 256, j + 1)
    ) : (c == 93 && j + 1 < le && buf_byte(b, base + j + 1) == 40) ? (
      let b1 = wr64(b, 296, j + 2) in
      let b2 = iterate(md_find_rp, 256, b1) in
      let e = rd64(b2, 296) in
      e < le ? (
        let b3 = add_md_link(b2, base + j + 2, e - (j + 2), rd64(b2, 280)) in
        let b4 = rd64(b3, 208) < 0 ? wr64(b3, 264, rd64(b3, 264) + 1) : b3 in
        wr64(b4, 256, e + 1)
      ) : wr64(b2, 256, j + 1)
    ) : wr64(b, 256, j + 1)
  );

effect(mmap)
fn md_normal_chunk(b:int, _i:int) -> int =
  rd64(b, 256) >= rd64(b, 248) ? b : iterate(md_normal_step, 64, b);

effect(mmap)
fn md_line_step(b:int, _i:int) -> int =
  let i = rd64(b, 232) in
  let ln = rd64(b, 216) in
  i >= ln ? b : (
    let base = rd64(b, 288) in
    let b1 = wr64(b, 240, i) in
    let b2 = iterate(md_skip_eol_chunk, 64, b1) in
    let le = rd64(b2, 232) in
    let b3 = wr64(b2, 248, le) in
    let b4 = (le < ln && buf_byte(b3, base + le) == 10) ? wr64(b3, 232, le + 1) : b3 in
    let ll = le - i in
    let is_f = (ll >= 3 && (
      (buf_byte(b4, base + i) == 96 && buf_byte(b4, base + i + 1) == 96 && buf_byte(b4, base + i + 2) == 96) ||
      (buf_byte(b4, base + i) == 126 && buf_byte(b4, base + i + 1) == 126 && buf_byte(b4, base + i + 2) == 126)
    )) ? 1 : 0 in
    is_f != 0 ? wr64(b4, 224, rd64(b4, 224) == 0 ? 1 : 0) : (
      let b5 = wr64(b4, 256, i) in
      rd64(b5, 224) != 0 ? (
        rd64(b5, 272) == 0 ? b5 : iterate(md_fence_step, 32, b5)
      ) : iterate(md_normal_chunk, 32, b5)
    )
  );

effect(mmap)
fn md_line_chunk(b:int, _i:int) -> int =
  rd64(b, 232) >= rd64(b, 216) ? b : iterate(md_line_step, 64, b);

effect(mmap)
fn extract_paths_from_md(b:int, buf_off:int, ln:int, base_dir:int, inc_fenced:int) -> int =
  let b1 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(b, 288, buf_off), 216, ln), 280, base_dir), 272, inc_fenced), 224, 0), 232, 0), 264, 0) in
  ln > 0 ? iterate(md_line_chunk, 64, b1) : b1;

// --- File reading ---
effect(mmap, read)
fn read_step(b:int, _i:int) -> int =
  (rd64(b, 328) != 0 || rd64(b, 336) != 0) ? b : (
    let tot = rd64(b, 320) in
    let cap = rd64(b, 592) in
    tot + 1 >= cap ? wr64(b, 328, 1) : (
      let r = sys_read(rd64(b, 312), b + rd64(b, 600) + tot, cap - 1 - tot) in
      r == -4 ? b : r < 0 ? wr64(b, 336, r) :
      r == 0 ? wr64(b, 328, 1) : wr64(b, 320, tot + r)
    )
  );

effect(mmap, read, close)
fn read_opened(b:int, fd:int, dst:int, cap:int) -> int =
  let b1 = wr64(wr64(wr64(wr64(wr64(wr64(b, 312, fd), 600, dst), 592, cap), 320, 0), 328, 0), 336, 0) in
  let b2 = iterate(read_step, 1024, b1) in
  let _cl = sys_close(fd) in
  let err = rd64(b2, 336) in
  let tot = rd64(b2, 320) in
  let _z = _cl != 999999999 ? buf_set_byte(b2, dst + tot, 0) : 0 in
  let b3 = _z != 999999999 ? b2 : b2 in
  wr64(b3, 664, err < 0 ? err : tot);

effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? wr64(b, 664, fd) : read_opened(b, fd, dst, cap);

// --- check_doc ---
effect(mmap, openat, write, close)
fn chk_one_path(b:int, _i:int) -> int =
  let i = rd64(b, 368) in
  i >= rd64(b, 8) ? b : (
    let po = 16384 + i * 256 in
    let b1 = join_path(b, 9728, 512, 8192, po) in
    let fd = sys_openat(0 - 100, b1 + 9728, 131072, 0) in
    let b2 = fd < 0 ? (
      let t0 = fd == -40 ? (
        let u0 = wr64(b1, 352, rd64(b1, 352) + 1) in
        w_lit(u0, 2, 1431, 16)
      ) : (
        let u0 = wr64(b1, 344, rd64(b1, 344) + 1) in
        w_lit(u0, 2, 1448, 8)
      ) in
      let t1 = w_cstr(t0, 2, rd64(t0, 640)) in
      let t2 = w_lit(t1, 2, 1457, 4) in
      let t3 = w_cstr(t2, 2, po) in
      w_lit(t3, 2, 1429, 1)
    ) : (
      let _cl = sys_close(fd) in
      _cl != 999999999 ? b1 : b1
    ) in
    wr64(b2, 368, i + 1)
  );

effect(mmap, openat, read, write, close)
fn check_doc(b:int, doc_rel_off:int, base_off:int, inc_fenced:int, allow_zero:int, verbose_pass:int) -> int =
  let b1 = wr64(wr64(wr64(wr64(wr64(b, 640, doc_rel_off), 648, base_off), 632, inc_fenced), 616, allow_zero), 624, verbose_pass) in
  let b2 = buf_byte(b1, doc_rel_off) == 47 ?
    s_copy(b1, 9216, 512, doc_rel_off) :
    join_path(b1, 9216, 512, 8192, doc_rel_off) in
  let b3 = read_file_nofollow(b2, 9216, 262144, 262144) in
  let n = rd64(b3, 664) in
  n < 0 ? (
    let e0 = w_lit(b3, 2, 1355, 53) in
    let e1 = w_cstr(e0, 2, 9216) in
    let e2 = n == -40 ? w_lit(e1, 2, 1409, 19) : e1 in
    let e3 = w_lit(e2, 2, 1429, 1) in
    wr64(e3, 656, 1)
  ) : (
    let b4 = wr64(b3, 8, 0) in
    let b5 = extract_paths_from_md(b4, 262144, n, base_off, inc_fenced) in
    let b6 = wr64(wr64(wr64(wr64(b5, 360, rd64(b5, 264)), 344, 0), 352, 0), 368, 0) in
    let cnt = rd64(b6, 8) in
    let b7 = cnt > 0 ? iterate(chk_one_path, cnt, b6) : b6 in
    let miss = rd64(b7, 344) in
    let sym = rd64(b7, 352) in
    let trav = rd64(b7, 360) in
    (miss > 0 || sym > 0 || trav > 0 || (allow_zero == 0 && cnt == 0)) ? (
      let o0 = w_lit(b7, 1, 1462, 33) in
      let o1 = w_u64(o0, 1, cnt) in
      let o2 = w_lit(o1, 1, 1496, 9) in
      let o3 = w_u64(o2, 1, miss) in
      let o4 = w_lit(o3, 1, 1506, 17) in
      let o5 = w_u64(o4, 1, sym) in
      let o6 = w_lit(o5, 1, 1524, 19) in
      let o7 = w_u64(o6, 1, trav) in
      let o8 = w_lit(o7, 1, 1544, 5) in
      let o9 = w_cstr(o8, 1, doc_rel_off) in
      let oa = w_lit(o9, 1, 1429, 1) in
      wr64(oa, 656, 1)
    ) : (
      let o_end = verbose_pass != 0 ? (
        let o0 = w_lit(b7, 1, 1550, 33) in
        let o1 = w_u64(o0, 1, cnt) in
        let o2 = w_lit(o1, 1, 1584, 53) in
        let o3 = w_cstr(o2, 1, doc_rel_off) in
        w_lit(o3, 1, 1638, 30)
      ) : b7 in
      wr64(o_end, 656, 0)
    )
  );

// --- Iterative DFS directory walk ---
effect(mmap)
fn add_doc_rel(b:int, rel_off:int) -> int =
  let cnt = rd64(b, 16) in
  cnt >= 256 ? b : (
    let b1 = s_copy(b, 147456 + cnt * 256, 256, rel_off) in
    wr64(b1, 16, cnt + 1)
  );

effect(mmap)
fn walk_push(b:int, rel_off:int, depth:int) -> int =
  let sp = rd64(b, 400) in
  (sp >= 512 || depth > 4) ? b : (
    let ent = 557056 + sp * 264 in
    let b1 = s_copy(b, ent, 256, rel_off) in
    let b2 = wr64(b1, ent + 256, depth) in
    wr64(b2, 400, sp + 1)
  );

effect(mmap)
fn walk_dent_step(b:int, _i:int) -> int =
  let pos = rd64(b, 432) in
  let nread = rd64(b, 440) in
  pos >= nread ? b : (
    let reclen = rd16le(b, 524288 + pos + 16) in
    let dtype = buf_byte(b, 524288 + pos + 18) in
    let noff = 524288 + pos + 19 in
    let b1 = wr64(b, 432, pos + reclen) in
    (reclen < 20 || pos + reclen > nread) ? wr64(b1, 432, nread) :
    (buf_byte(b1, noff) == 46 || dtype == 10) ? b1 : (
      let b2 = join_path(b1, 14336, 256, 13312, noff) in
      dtype == 4 ? walk_push(b2, 14336, rd64(b2, 448) + 1) :
      dtype == 8 ? (
        rd64(b2, 408) == 0 ? (
          s_ends_with_md(b2, noff) != 0 ? add_doc_rel(b2, 14336) : b2
        ) : (
          s_eq(b2, noff, 1091) != 0 ? add_doc_rel(b2, 14336) : b2
        )
      ) : b2
    )
  );

effect(mmap, getdents64)
fn walk_getdents_loop(b:int, _i:int) -> int =
  (rd64(b, 424) != 0 || rd64(b, 416) != 0) ? b : (
    let nr = sys_getdents64(rd64(b, 312), b + 524288, 32768) in
    nr == -4 ? b : nr < 0 ? wr64(b, 416, 1) :
    nr == 0 ? wr64(b, 424, 1) : (
      let b1 = wr64(wr64(b, 432, 0), 440, nr) in
      iterate(walk_dent_step, 1024, b1)
    )
  );

effect(mmap, getdents64, close)
fn walk_one_opened(b:int, dfd:int) -> int =
  let b1 = wr64(wr64(wr64(b, 312, dfd), 424, 0), 416, 0) in
  let b2 = iterate(walk_getdents_loop, 64, b1) in
  let _cl = sys_close(dfd) in
  _cl != 999999999 ? b2 : b2;

effect(mmap, openat, getdents64, close)
fn walk_stack_step(b:int, _i:int) -> int =
  let sp = rd64(b, 400) in
  (sp <= 0 || rd64(b, 416) != 0) ? b : (
    let nsp = sp - 1 in
    let ent = 557056 + nsp * 264 in
    let b1 = s_copy(b, 13312, 256, ent) in
    let b2 = wr64(wr64(b1, 448, rd64(b1, ent + 256)), 400, nsp) in
    let b3 = join_path(b2, 13824, 512, 8192, 13312) in
    let dfd = sys_openat(0 - 100, b3 + 13824, 196608, 0) in
    dfd < 0 ? (
      rd64(b3, 448) == 0 ? wr64(b3, 416, 1) : b3
    ) : walk_one_opened(b3, dfd)
  );

effect(mmap, openat, getdents64, close)
fn walk_docs_dir(b:int, rel_dir_off:int, readme_only:int) -> int =
  let b1 = wr64(wr64(wr64(b, 400, 0), 408, readme_only), 416, 0) in
  let b2 = walk_push(b1, rel_dir_off, 0) in
  iterate(walk_stack_step, 1024, b2);

// --- Insertion sort g_doc_rels[0..g_doc_count-1] ---
effect(mmap)
fn sort_inner_step(b:int, _i:int) -> int =
  let j = rd64(b, 464) in
  (j < 0 || rd64(b, 472) != 0) ? b : (
    s_cmp(b, 147456 + j * 256, 12288) > 0 ? (
      let b1 = s_copy(b, 147456 + (j + 1) * 256, 256, 147456 + j * 256) in
      wr64(wr64(b1, 464, j - 1), 480, j)
    ) : wr64(b, 472, 1)
  );

effect(mmap)
fn sort_outer_step(b:int, _i:int) -> int =
  let i = rd64(b, 456) in
  i >= rd64(b, 16) ? b : (
    let b1 = s_copy(b, 12288, 256, 147456 + i * 256) in
    let b2 = wr64(wr64(wr64(b1, 464, i - 1), 480, i), 472, 0) in
    let b3 = iterate(sort_inner_step, 256, b2) in
    let b4 = s_copy(b3, 147456 + rd64(b3, 480) * 256, 256, 12288) in
    wr64(b4, 456, i + 1)
  );

effect(mmap, openat, read, write, close)
fn chk_doc_iter(b:int, _i:int) -> int =
  let i = rd64(b, 392) in
  i >= rd64(b, 16) ? b : (
    let rel = 147456 + i * 256 in
    let b1 = dirname_rel(b, 10240, 256, rel) in
    let is_st = s_eq(b1, rel, 1238) in
    let is_rm = s_eq(b1, rel, 1091) in
    let verb = (is_st != 0 || is_rm != 0) ? 1 : 0 in
    let az = is_st != 0 ? 0 : 1 in
    let b2 = check_doc(b1, rel, 10240, is_st, az, verb) in
    let b3 = rd64(b2, 656) != 0 ? wr64(b2, 384, rd64(b2, 384) + 1) : b2 in
    let b4 = wr64(b3, 376, rd64(b3, 376) + rd64(b3, 8)) in
    wr64(b4, 392, i + 1)
  );

effect(mmap, openat, getdents64, read, write, close)
fn check_all_docs(b:int) -> int =
  let b1 = wr64(b, 16, 0) in
  let b2 = add_doc_rel(b1, 1091) in
  let b3 = walk_docs_dir(b2, 1183, 0) in
  rd64(b3, 416) != 0 ? (
    let e0 = w_lit(b3, 2, 1669, 49) in
    wr64(e0, 656, 1)
  ) : (
    let b4 = walk_docs_dir(b3, 1162 + 0, 1) in
    let b4_fix = walk_docs_dir(b3, 1024 + 0, 1) in
    rd64(b4_fix, 416) != 0 ? (
      let e0 = w_lit(b4_fix, 2, 1719, 56) in
      wr64(e0, 656, 1)
    ) : (
      let b5 = wr64(b4_fix, 456, 1) in
      let b6 = rd64(b5, 16) > 1 ? iterate(sort_outer_step, 256, b5) : b5 in
      let b7 = wr64(wr64(wr64(b6, 376, 0), 384, 0), 392, 0) in
      let cnt = rd64(b7, 16) in
      let b8 = cnt > 0 ? iterate(chk_doc_iter, cnt, b7) : b7 in
      let fail = rd64(b8, 384) in
      let tot = rd64(b8, 376) in
      fail > 0 ? (
        let o0 = w_lit(b8, 1, 1776, 29) in
        let o1 = w_u64(o0, 1, cnt) in
        let o2 = w_lit(o1, 1, 1806, 13) in
        let o3 = w_u64(o2, 1, fail) in
        let o4 = w_lit(o3, 1, 1429, 1) in
        wr64(o4, 656, 1)
      ) : (
        let o0 = w_lit(b8, 1, 1820, 29) in
        let o1 = w_u64(o0, 1, cnt) in
        let o2 = w_lit(o1, 1, 1850, 15) in
        let o3 = w_u64(o2, 1, tot) in
        let o4 = w_lit(o3, 1, 1866, 78) in
        wr64(o4, 656, 0)
      )
    )
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn run_selftest(b:int) -> int =
  let b1 = wr64(b, 8, 0) in
  let b2 = extract_paths_from_md(b1, 2078, 258, 2337, 1) in
  (rd64(b2, 8) != 3 || rd64(b2, 264) != 1) ? (
    let _w = w_lit(b2, 2, 1945, 34) in
    sys_exit(_w != 999999999 ? 1 : 1)
  ) : (
    let b3 = s_copy(b2, 8192, 512, 1263) in
    let b4 = check_all_docs(b3) in
    rd64(b4, 656) != 0 ? sys_exit(1) : (
      let o0 = w_lit(b4, 1, 1980, 67) in
      let o1 = w_u64(o0, 1, rd64(o0, 16)) in
      let o2 = w_lit(o1, 1, 2048, 15) in
      let o3 = w_u64(o2, 1, rd64(o2, 376)) in
      let _o4 = w_lit(o3, 1, 2064, 13) in
      sys_exit(_o4 != 999999999 ? 0 : 0)
    )
  );

effect(mmap)
fn parse_args_step(b:int, _i:int) -> int =
  let i = rd64(b, 488) in
  (i >= rd64(b, 536) || rd64(b, 504) != 0 || rd64(b, 512) != 0) ? b : (
    let b1 = copy_argv_z(b, i, 12800, 511) in
    s_eq(b1, 12800, 1265) != 0 ? wr64(b1, 512, 1) :
    (s_eq(b1, 12800, 1276) != 0 && i + 1 < rd64(b1, 536)) ? (
      let b2 = copy_argv_z(b1, i + 1, 8704, 511) in
      wr64(wr64(b2, 496, 1), 488, i + 2)
    ) : buf_byte(b1, 12800) != 45 ? (
      let b2 = s_copy(b1, 8192, 512, 12800) in
      wr64(b2, 488, i + 1)
    ) : wr64(b1, 504, 1)
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn run_main(b:int) -> int =
  let b0 = s_copy(b, 8192, 512, 1263) in
  let b1 = wr64(wr64(wr64(wr64(wr64(b0, 488, 1), 536, cli_argc()), 496, 0), 504, 0), 512, 0) in
  let b2 = iterate(parse_args_step, 16, b1) in
  rd64(b2, 512) != 0 ? run_selftest(b2) :
  rd64(b2, 504) != 0 ? (
    let _w = w_lit(b2, 2, 1282, 72) in
    sys_exit(_w != 999999999 ? 2 : 2)
  ) : rd64(b2, 496) != 0 ? (
    let b3 = check_doc(b2, 8704, 0, 1, 0, 1) in
    sys_exit(rd64(b3, 656))
  ) : (
    let b3 = check_all_docs(b2) in
    sys_exit(rd64(b3, 656))
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn main() -> int =
  let b = sys_mmap_rw(4194304) in
  b <= 0 ? sys_exit(1) : (
    let b1 = init_arena(b) in
    run_main(b1)
  );
