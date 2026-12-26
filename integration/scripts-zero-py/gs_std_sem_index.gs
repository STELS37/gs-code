// Pure-GS zero-libc replacement for integration/scripts-zero-py/gs_std_sem_index.c

effect(mmap)
fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  buf_set_byte(b, off + i, (v >> (i << 3)) & 255) + (acc & 0);

fn wr64(b:int, off:int, v:int) -> int =
  b + (iterate(wr64_step, 8, 0, b, off, v) & 0);

effect(mmap)
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn wr32be(b:int, off:int, v:int) -> int =
  let x = v & 4294967295 in
  let _0 = buf_set_byte(b, off, (x >> 24) & 255) in
  let _1 = buf_set_byte(b, off + 1, (x >> 16) & 255) + (_0 & 0) in
  let _2 = buf_set_byte(b, off + 2, (x >> 8) & 255) + (_1 & 0) in
  let _3 = buf_set_byte(b, off + 3, x & 255) + (_2 & 0) in
  b + (_3 & 0);

effect(mmap)
fn rd32be(b:int, off:int) -> int =
  ((buf_byte(b, off) << 24) |
   (buf_byte(b, off + 1) << 16) |
   (buf_byte(b, off + 2) << 8) |
   buf_byte(b, off + 3)) & 4294967295;

effect(mmap)
fn init_k_0(b:int) -> int =
  let _i0 = buf_set_byte(b, 1024, 35) in
  let _i1 = (buf_set_byte(b, 1025, 32)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1026, 99)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1027, 97)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1028, 110)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1029, 111)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1030, 110)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1031, 105)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1032, 99)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1033, 97)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1034, 108)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1035, 95)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1036, 115)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1037, 104)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1038, 97)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1039, 50)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1040, 53)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1041, 54)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1042, 95)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1043, 49)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1044, 54)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1045, 9)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1046, 109)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1047, 111)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1048, 100)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1049, 117)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1050, 108)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1051, 101)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1052, 9)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1053, 102)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1054, 117)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1055, 110)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1056, 99)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1057, 116)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1058, 105)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1059, 111)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1060, 110)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1061, 9)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1062, 114)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1063, 101)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1064, 116)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1065, 117)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1066, 114)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1067, 110)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1068, 95)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1069, 116)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1070, 121)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1071, 112)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_1(b:int) -> int =
  let _i0 = buf_set_byte(b, 1072, 101) in
  let _i1 = (buf_set_byte(b, 1073, 9)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1074, 100)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1075, 117)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1076, 112)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1077, 95)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1078, 111)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1079, 102)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1080, 9)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1081, 102)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1082, 105)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1083, 108)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1084, 101)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1085, 10)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1086, 0)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1087, 9)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1088, 115)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1089, 116)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1090, 100)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1091, 47)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1092, 0)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1093, 9)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1094, 0)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1095, 10)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1096, 0)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1097, 45)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1098, 0)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1099, 69)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1100, 82)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1101, 82)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1102, 95)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1103, 68)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1104, 79)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1105, 84)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1106, 68)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1107, 79)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1108, 84)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1109, 95)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1110, 80)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1111, 65)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1112, 84)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1113, 72)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1114, 10)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1115, 0)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1116, 69)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1117, 82)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1118, 82)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1119, 95)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_2(b:int) -> int =
  let _i0 = buf_set_byte(b, 1120, 79) in
  let _i1 = (buf_set_byte(b, 1121, 80)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1122, 69)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1123, 78)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1124, 95)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1125, 83)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1126, 84)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1127, 68)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1128, 95)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1129, 68)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1130, 73)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1131, 82)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1132, 10)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1133, 0)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1134, 69)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1135, 82)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1136, 82)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1137, 95)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1138, 79)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1139, 80)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1140, 69)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1141, 78)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1142, 95)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1143, 79)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1144, 85)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1145, 84)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1146, 10)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1147, 0)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1148, 69)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1149, 82)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1150, 82)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1151, 95)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1152, 87)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1153, 82)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1154, 73)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1155, 84)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1156, 69)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1157, 95)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1158, 79)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1159, 85)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1160, 84)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1161, 10)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1162, 0)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1163, 71)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1164, 83)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1165, 95)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1166, 83)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1167, 84)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_3(b:int) -> int =
  let _i0 = buf_set_byte(b, 1168, 68) in
  let _i1 = (buf_set_byte(b, 1169, 95)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1170, 83)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1171, 69)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1172, 77)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1173, 65)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1174, 78)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1175, 84)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1176, 73)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1177, 67)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1178, 95)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1179, 68)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1180, 69)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1181, 68)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1182, 85)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1183, 80)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1184, 61)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1185, 80)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1186, 65)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1187, 83)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1188, 83)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1189, 32)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1190, 40)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1191, 105)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1192, 110)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1193, 100)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1194, 101)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1195, 120)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1196, 101)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1197, 100)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1198, 61)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1199, 0)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1200, 32)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1201, 117)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1202, 110)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1203, 105)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1204, 113)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1205, 117)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1206, 101)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1207, 61)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1208, 0)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1209, 32)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1210, 100)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1211, 117)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1212, 112)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1213, 108)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1214, 105)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1215, 99)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_4(b:int) -> int =
  let _i0 = buf_set_byte(b, 1216, 97) in
  let _i1 = (buf_set_byte(b, 1217, 116)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1218, 101)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1219, 115)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1220, 61)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1221, 0)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1222, 32)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1223, 105)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1224, 110)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1225, 100)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1226, 101)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1227, 120)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1228, 61)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1229, 0)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1230, 41)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1231, 10)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1232, 0)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1233, 45)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1234, 45)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1235, 115)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1236, 101)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1237, 108)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1238, 102)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1239, 116)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1240, 101)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1241, 115)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1242, 116)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1243, 0)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1244, 115)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1245, 116)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1246, 100)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1247, 47)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1248, 46)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1249, 46)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1250, 47)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1251, 101)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1252, 116)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1253, 99)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1254, 0)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1255, 47)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1256, 116)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1257, 109)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1258, 112)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1259, 47)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1260, 103)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1261, 115)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1262, 95)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1263, 115)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_5(b:int) -> int =
  let _i0 = buf_set_byte(b, 1264, 101) in
  let _i1 = (buf_set_byte(b, 1265, 109)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1266, 95)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1267, 105)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1268, 100)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1269, 120)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1270, 95)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1271, 110)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1272, 101)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1273, 118)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1274, 101)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1275, 114)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1276, 46)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1277, 116)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1278, 115)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1279, 118)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1280, 0)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1281, 47)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1282, 110)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1283, 111)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1284, 110)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1285, 101)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1286, 120)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1287, 105)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1288, 115)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1289, 116)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1290, 101)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1291, 110)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1292, 116)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1293, 95)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1294, 103)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1295, 115)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1296, 95)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1297, 115)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1298, 116)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1299, 100)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1300, 95)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1301, 120)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1302, 121)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1303, 122)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1304, 0)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1305, 102)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1306, 110)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1307, 32)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1308, 97)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1309, 40)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1310, 41)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1311, 32)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_6(b:int) -> int =
  let _i0 = buf_set_byte(b, 1312, 45) in
  let _i1 = (buf_set_byte(b, 1313, 62)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1314, 32)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1315, 105)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1316, 110)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1317, 116)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1318, 32)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1319, 61)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1320, 32)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1321, 49)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1322, 59)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1323, 32)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1324, 47)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1325, 47)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1326, 32)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1327, 99)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1328, 111)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1329, 109)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1330, 109)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1331, 101)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1332, 110)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1333, 116)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1334, 10)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1335, 0)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1336, 102)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1337, 110)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1338, 32)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1339, 97)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1340, 40)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1341, 41)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1342, 32)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1343, 45)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1344, 62)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1345, 32)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1346, 105)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1347, 110)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1348, 116)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1349, 32)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1350, 61)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1351, 32)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1352, 49)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1353, 59)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1354, 32)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1355, 10)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1356, 0)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1357, 70)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1358, 65)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1359, 73)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_7(b:int) -> int =
  let _i0 = buf_set_byte(b, 1360, 76) in
  let _i1 = (buf_set_byte(b, 1361, 32)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1362, 115)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1363, 101)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1364, 108)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1365, 102)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1366, 116)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1367, 101)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1368, 115)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1369, 116)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1370, 95)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1371, 110)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1372, 101)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1373, 103)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1374, 10)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1375, 0)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1376, 115)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1377, 116)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1378, 100)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1379, 0)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1380, 101)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1381, 118)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1382, 111)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1383, 108)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1384, 117)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1385, 116)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1386, 105)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1387, 111)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1388, 110)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1389, 47)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1390, 115)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1391, 116)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1392, 100)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1393, 45)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1394, 115)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1395, 101)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1396, 109)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1397, 97)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1398, 110)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1399, 116)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1400, 105)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1401, 99)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1402, 45)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1403, 105)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1404, 110)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1405, 100)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1406, 101)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1407, 120)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_8(b:int) -> int =
  let _i0 = buf_set_byte(b, 1408, 46) in
  let _i1 = (buf_set_byte(b, 1409, 116)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1410, 115)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1411, 118)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1412, 0)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1413, 71)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1414, 83)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1415, 95)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1416, 83)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1417, 84)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1418, 68)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1419, 95)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1420, 83)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1421, 69)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1422, 77)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1423, 95)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1424, 73)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1425, 78)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1426, 68)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1427, 69)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1428, 88)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1429, 95)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1430, 83)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1431, 69)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 1432, 76)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 1433, 70)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 1434, 84)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 1435, 69)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 1436, 83)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 1437, 84)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 1438, 95)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 1439, 79)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 1440, 75)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 1441, 32)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 1442, 110)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 1443, 101)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 1444, 103)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 1445, 61)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 1446, 51)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 1447, 47)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 1448, 51)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 1449, 32)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 1450, 111)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 1451, 95)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 1452, 110)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 1453, 111)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 1454, 102)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 1455, 111)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_9(b:int) -> int =
  let _i0 = buf_set_byte(b, 1456, 108) in
  let _i1 = (buf_set_byte(b, 1457, 108)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 1458, 111)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 1459, 119)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 1460, 61)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 1461, 48)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 1462, 52)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 1463, 48)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 1464, 48)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 1465, 48)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 1466, 48)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 1467, 48)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 1468, 32)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 1469, 101)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 1470, 110)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 1471, 118)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 1472, 61)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 1473, 101)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 1474, 109)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 1475, 112)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 1476, 116)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 1477, 121)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 1478, 10)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 1479, 0)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 8192, 66)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 8193, 138)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 8194, 47)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 8195, 152)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 8196, 113)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 8197, 55)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 8198, 68)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 8199, 145)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 8200, 181)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 8201, 192)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 8202, 251)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 8203, 207)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 8204, 233)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 8205, 181)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 8206, 219)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 8207, 165)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 8208, 57)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 8209, 86)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 8210, 194)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 8211, 91)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 8212, 89)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 8213, 241)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 8214, 17)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 8215, 241)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_10(b:int) -> int =
  let _i0 = buf_set_byte(b, 8216, 146) in
  let _i1 = (buf_set_byte(b, 8217, 63)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 8218, 130)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 8219, 164)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 8220, 171)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 8221, 28)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 8222, 94)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 8223, 213)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 8224, 216)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 8225, 7)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 8226, 170)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 8227, 152)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 8228, 18)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 8229, 131)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 8230, 91)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 8231, 1)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 8232, 36)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 8233, 49)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 8234, 133)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 8235, 190)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 8236, 85)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 8237, 12)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 8238, 125)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 8239, 195)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 8240, 114)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 8241, 190)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 8242, 93)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 8243, 116)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 8244, 128)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 8245, 222)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 8246, 177)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 8247, 254)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 8248, 155)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 8249, 220)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 8250, 6)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 8251, 167)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 8252, 193)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 8253, 155)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 8254, 241)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 8255, 116)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 8256, 228)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 8257, 155)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 8258, 105)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 8259, 193)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 8260, 239)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 8261, 190)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 8262, 71)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 8263, 134)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_11(b:int) -> int =
  let _i0 = buf_set_byte(b, 8264, 15) in
  let _i1 = (buf_set_byte(b, 8265, 193)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 8266, 157)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 8267, 198)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 8268, 36)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 8269, 12)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 8270, 161)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 8271, 204)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 8272, 45)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 8273, 233)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 8274, 44)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 8275, 111)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 8276, 74)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 8277, 116)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 8278, 132)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 8279, 170)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 8280, 92)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 8281, 176)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 8282, 169)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 8283, 220)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 8284, 118)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 8285, 249)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 8286, 136)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 8287, 218)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 8288, 152)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 8289, 62)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 8290, 81)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 8291, 82)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 8292, 168)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 8293, 49)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 8294, 198)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 8295, 109)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 8296, 176)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 8297, 3)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 8298, 39)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 8299, 200)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 8300, 191)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 8301, 89)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 8302, 127)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 8303, 199)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 8304, 198)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 8305, 224)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 8306, 11)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 8307, 243)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 8308, 213)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 8309, 167)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 8310, 145)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 8311, 71)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_12(b:int) -> int =
  let _i0 = buf_set_byte(b, 8312, 6) in
  let _i1 = (buf_set_byte(b, 8313, 202)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 8314, 99)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 8315, 81)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 8316, 20)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 8317, 41)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 8318, 41)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 8319, 103)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 8320, 39)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 8321, 183)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 8322, 10)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 8323, 133)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 8324, 46)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 8325, 27)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 8326, 33)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 8327, 56)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 8328, 77)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 8329, 44)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 8330, 109)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 8331, 252)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 8332, 83)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 8333, 56)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 8334, 13)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 8335, 19)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 8336, 101)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 8337, 10)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 8338, 115)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 8339, 84)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 8340, 118)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 8341, 106)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 8342, 10)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 8343, 187)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 8344, 129)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 8345, 194)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 8346, 201)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 8347, 46)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 8348, 146)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 8349, 114)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 8350, 44)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 8351, 133)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 8352, 162)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 8353, 191)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 8354, 232)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 8355, 161)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 8356, 168)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 8357, 26)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 8358, 102)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 8359, 75)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_13(b:int) -> int =
  let _i0 = buf_set_byte(b, 8360, 194) in
  let _i1 = (buf_set_byte(b, 8361, 75)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 8362, 139)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 8363, 112)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 8364, 199)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 8365, 108)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 8366, 81)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 8367, 163)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 8368, 209)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 8369, 146)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 8370, 232)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 8371, 25)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 8372, 214)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 8373, 153)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 8374, 6)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 8375, 36)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 8376, 244)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 8377, 14)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 8378, 53)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 8379, 133)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 8380, 16)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 8381, 106)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 8382, 160)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 8383, 112)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 8384, 25)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 8385, 164)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 8386, 193)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 8387, 22)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 8388, 30)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 8389, 55)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 8390, 108)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 8391, 8)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 8392, 39)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 8393, 72)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 8394, 119)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 8395, 76)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 8396, 52)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 8397, 176)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 8398, 188)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 8399, 181)) + (_i38 & 0) in
  let _i40 = (buf_set_byte(b, 8400, 57)) + (_i39 & 0) in
  let _i41 = (buf_set_byte(b, 8401, 28)) + (_i40 & 0) in
  let _i42 = (buf_set_byte(b, 8402, 12)) + (_i41 & 0) in
  let _i43 = (buf_set_byte(b, 8403, 179)) + (_i42 & 0) in
  let _i44 = (buf_set_byte(b, 8404, 78)) + (_i43 & 0) in
  let _i45 = (buf_set_byte(b, 8405, 216)) + (_i44 & 0) in
  let _i46 = (buf_set_byte(b, 8406, 170)) + (_i45 & 0) in
  let _i47 = (buf_set_byte(b, 8407, 74)) + (_i46 & 0) in
  b + (_i47 & 0);

effect(mmap)
fn init_k_14(b:int) -> int =
  let _i0 = buf_set_byte(b, 8408, 91) in
  let _i1 = (buf_set_byte(b, 8409, 156)) + (_i0 & 0) in
  let _i2 = (buf_set_byte(b, 8410, 202)) + (_i1 & 0) in
  let _i3 = (buf_set_byte(b, 8411, 79)) + (_i2 & 0) in
  let _i4 = (buf_set_byte(b, 8412, 104)) + (_i3 & 0) in
  let _i5 = (buf_set_byte(b, 8413, 46)) + (_i4 & 0) in
  let _i6 = (buf_set_byte(b, 8414, 111)) + (_i5 & 0) in
  let _i7 = (buf_set_byte(b, 8415, 243)) + (_i6 & 0) in
  let _i8 = (buf_set_byte(b, 8416, 116)) + (_i7 & 0) in
  let _i9 = (buf_set_byte(b, 8417, 143)) + (_i8 & 0) in
  let _i10 = (buf_set_byte(b, 8418, 130)) + (_i9 & 0) in
  let _i11 = (buf_set_byte(b, 8419, 238)) + (_i10 & 0) in
  let _i12 = (buf_set_byte(b, 8420, 120)) + (_i11 & 0) in
  let _i13 = (buf_set_byte(b, 8421, 165)) + (_i12 & 0) in
  let _i14 = (buf_set_byte(b, 8422, 99)) + (_i13 & 0) in
  let _i15 = (buf_set_byte(b, 8423, 111)) + (_i14 & 0) in
  let _i16 = (buf_set_byte(b, 8424, 132)) + (_i15 & 0) in
  let _i17 = (buf_set_byte(b, 8425, 200)) + (_i16 & 0) in
  let _i18 = (buf_set_byte(b, 8426, 120)) + (_i17 & 0) in
  let _i19 = (buf_set_byte(b, 8427, 20)) + (_i18 & 0) in
  let _i20 = (buf_set_byte(b, 8428, 140)) + (_i19 & 0) in
  let _i21 = (buf_set_byte(b, 8429, 199)) + (_i20 & 0) in
  let _i22 = (buf_set_byte(b, 8430, 2)) + (_i21 & 0) in
  let _i23 = (buf_set_byte(b, 8431, 8)) + (_i22 & 0) in
  let _i24 = (buf_set_byte(b, 8432, 144)) + (_i23 & 0) in
  let _i25 = (buf_set_byte(b, 8433, 190)) + (_i24 & 0) in
  let _i26 = (buf_set_byte(b, 8434, 255)) + (_i25 & 0) in
  let _i27 = (buf_set_byte(b, 8435, 250)) + (_i26 & 0) in
  let _i28 = (buf_set_byte(b, 8436, 164)) + (_i27 & 0) in
  let _i29 = (buf_set_byte(b, 8437, 80)) + (_i28 & 0) in
  let _i30 = (buf_set_byte(b, 8438, 108)) + (_i29 & 0) in
  let _i31 = (buf_set_byte(b, 8439, 235)) + (_i30 & 0) in
  let _i32 = (buf_set_byte(b, 8440, 190)) + (_i31 & 0) in
  let _i33 = (buf_set_byte(b, 8441, 249)) + (_i32 & 0) in
  let _i34 = (buf_set_byte(b, 8442, 163)) + (_i33 & 0) in
  let _i35 = (buf_set_byte(b, 8443, 247)) + (_i34 & 0) in
  let _i36 = (buf_set_byte(b, 8444, 198)) + (_i35 & 0) in
  let _i37 = (buf_set_byte(b, 8445, 113)) + (_i36 & 0) in
  let _i38 = (buf_set_byte(b, 8446, 120)) + (_i37 & 0) in
  let _i39 = (buf_set_byte(b, 8447, 242)) + (_i38 & 0) in
  b + (_i39 & 0);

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
  b14;

// --- Output helpers ---
effect(mmap, write)
fn w_lit(b:int, fd:int, off:int, ln:int) -> int =
  let _w = sys_write(fd, b + off, ln) in
  b + (_w & 0);

effect(mmap)
fn cstr_len_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    buf_byte(b, rd64(b, 288) + i) == 0 ? (
      let b1 = wr64(b, 272, i) in wr64(b1, 280, 1)
    ) : b
  );

effect(mmap)
fn cstr_len_chunk(b:int, _i:int) -> int =
  rd64(b, 280) != 0 ? b : iterate(cstr_len_step, 32, b);

effect(mmap)
fn cstr_len(b:int, off:int, maxn:int) -> int =
  let b1 = wr64(b, 288, off) in
  let b2 = wr64(b1, 272, maxn) in
  let b3 = wr64(b2, 280, 0) in
  let chunks = (maxn + 31) / 32 in
  let b4 = iterate(cstr_len_chunk, chunks, b3) in
  rd64(b4, 272);

effect(mmap, write)
fn w_cstr(b:int, fd:int, off:int) -> int =
  let ln = cstr_len(b, off, 512) in
  let _w = ln > 0 ? sys_write(fd, b + off, ln) : 0 in
  b + (_w & 0);

effect(mmap)
fn w_u64_rev(b:int, _i:int) -> int =
  let v = rd64(b, 272) in
  v == 0 ? b : (
    let cnt = rd64(b, 256) in
    let d = v - (v / 10) * 10 in
    let _s0 = buf_set_byte(b, 5242880 + cnt, 48 + d) in
    let _s1 = _s0 != 999999999 ? wr64(b, 256, cnt + 1) : b in
    wr64(_s1, 272, v / 10)
  );

effect(mmap, write)
fn w_u64_emit(b:int, _i:int) -> int =
  let cnt = rd64(b, 256) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let _w = sys_write(rd64(b, 264), b + 5242880 + idx, 1) in
    _w != 999999999 ? wr64(b, 256, idx) : b
  );

effect(mmap, write)
fn w_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let _z = buf_set_byte(b, 5242880, 48) in
    let _w = sys_write(fd, b + 5242880, 1) + (_z & 0) in
    b + (_w & 0)
  ) : (
    let b1 = wr64(b, 272, v) in
    let b2 = wr64(b1, 256, 0) in
    let b3 = wr64(b2, 264, fd) in
    let b4 = iterate(w_u64_rev, 24, b3) in
    iterate(w_u64_emit, 24, b4)
  );

// --- String & argv helpers ---
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 200) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 216), i) in
    c <= 0 ? (
      let _s0 = buf_set_byte(b, rd64(b, 224) + i, 0) in
      let _s1 = _s0 != 999999999 ? wr64(b, 208, i) : b in
      wr64(_s1, 200, 1)
    ) : (buf_set_byte(b, rd64(b, 224) + i, c) != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let b1 = wr64(b, 200, 0) in
  let b2 = wr64(b1, 208, maxn) in
  let b3 = wr64(b2, 216, idx) in
  let b4 = wr64(b3, 224, dst) in
  let _z = buf_set_byte(b4, dst + maxn, 0) in
  _z != 999999999 ? iterate(copy_argv_step, maxn, b4) : b4;

effect(mmap)
fn cstr_copy_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 296) + i) in
    let _s = buf_set_byte(b, rd64(b, 288) + i, c) in
    let b1 = b + (_s & 0) in
    c == 0 ? wr64(b1, 280, 1) : b1
  );

effect(mmap)
fn cstr_copy(b:int, dst:int, src:int, cap:int) -> int =
  let b1 = wr64(b, 288, dst) in
  let b2 = wr64(b1, 296, src) in
  let b3 = wr64(b2, 280, 0) in
  let b4 = iterate(cstr_copy_step, cap - 1, b3) in
  let _z = buf_set_byte(b4, dst + cap - 1, 0) in
  b4 + (_z & 0);

effect(mmap)
fn cstr_cmp_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let ca = buf_byte(b, rd64(b, 288) + i) in
    let cb = buf_byte(b, rd64(b, 296) + i) in
    ca != cb ? (
      let b1 = wr64(b, 152, ca < cb ? (0 - 1) : 1) in
      wr64(b1, 280, 1)
    ) : ca == 0 ? (
      let b1 = wr64(b, 152, 0) in
      wr64(b1, 280, 1)
    ) : b
  );

effect(mmap)
fn cstr_cmp(b:int, a:int, c:int) -> int =
  let b1 = wr64(b, 288, a) in
  let b2 = wr64(b1, 296, c) in
  let b3 = wr64(b2, 152, 0) in
  let b4 = wr64(b3, 280, 0) in
  let b5 = iterate(cstr_cmp_step, 128, b4) in
  rd64(b5, 152);

effect(mmap)
fn c_streq(b:int, a:int, c:int) -> int =
  cstr_cmp(b, a, c) == 0 ? 1 : 0;

effect(mmap)
fn streq16(b:int, a:int, c:int) -> int =
  (rd64(b, a) == rd64(b, c) && rd64(b, a + 8) == rd64(b, c + 8)) ? 1 : 0;

// --- Char classification ---
fn is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10 || c == 12 || c == 11) ? 1 : 0;

fn is_ident_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_ident_char(c:int) -> int =
  (is_ident_start(c) != 0 || (c >= 48 && c <= 57)) ? 1 : 0;

effect(mmap)
fn ends_with_gs(b:int, off:int) -> int =
  let n = cstr_len(b, off, 128) in
  (n > 3 && buf_byte(b, off + n - 3) == 46 && buf_byte(b, off + n - 2) == 103 && buf_byte(b, off + n - 1) == 115) ? 1 : 0;

// --- has_dotdot ---
effect(mmap)
fn dotdot_step(b:int, i:int) -> int =
  (rd64(b, 280) != 0) ? b : (
    let p = rd64(b, 288) in
    let c = buf_byte(b, p + i) in
    c == 0 ? wr64(b, 280, 1) : (
      (c == 46 && buf_byte(b, p + i + 1) == 46 &&
       (i == 0 || buf_byte(b, p + i - 1) == 47) &&
       (buf_byte(b, p + i + 2) == 0 || buf_byte(b, p + i + 2) == 47)) ? (
        let b1 = wr64(b, 144, 1) in wr64(b1, 280, 1)
      ) : b
    )
  );

effect(mmap)
fn has_dotdot(b:int, off:int) -> int =
  let b1 = wr64(b, 288, off) in
  let b2 = wr64(b1, 144, 0) in
  let b3 = wr64(b2, 280, 0) in
  let b4 = iterate(dotdot_step, 512, b3) in
  rd64(b4, 144);

// --- g_out append helpers ---
effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = rd64(b, 72) in
  p + 1 >= 1048576 ? b : (
    let _s = buf_set_byte(b, 4194304 + p, c) in
    _s != 999999999 ? wr64(b, 72, p + 1) : b
  );

effect(mmap)
fn out_str_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 296) + i) in
    c == 0 ? wr64(b, 280, 1) : out_ch(b, c)
  );

effect(mmap)
fn out_str_chunk(b:int, _i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let base = rd64(b, 296) in
    let b1 = wr64(b, 296, base) in
    let b2 = iterate(out_str_step, 64, b1) in
    b2
  );

effect(mmap)
fn out_cstr(b:int, src:int) -> int =
  let ln = cstr_len(b, src, 256) in
  let p = rd64(b, 72) in
  let maxn = (p + ln + 1 < 1048576) ? ln : (1048575 - p) in
  maxn <= 0 ? b : (
    let b1 = wr64(b, 296, src) in
    let b2 = wr64(b1, 280, 0) in
    let b3 = iterate(out_str_step, maxn, b2) in
    b3
  );

effect(mmap)
fn out_buf_copy_step(b:int, i:int) -> int =
  let _s = buf_set_byte(b, rd64(b, 288) + i, buf_byte(b, rd64(b, 296) + i)) in
  b + (_s & 0);

effect(mmap)
fn out_lit(b:int, loff:int, llen:int) -> int =
  let p = rd64(b, 72) in
  p + llen + 1 >= 1048576 ? b : (
    let b1 = wr64(b, 288, 4194304 + p) in
    let b2 = wr64(b1, 296, loff) in
    let b3 = iterate(out_buf_copy_step, llen, b2) in
    wr64(b3, 72, p + llen)
  );

// --- SHA-256 (FIPS 180-4) ---
fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn sha_w_init(b:int, i:int) -> int =
  wr32be(b, 8448 + i * 4, rd32be(b, 8704 + i * 4));

effect(mmap)
fn sha_w_ext(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = rd32be(b, 8448 + (i - 15) * 4) in
  let w2  = rd32be(b, 8448 + (i - 2) * 4) in
  let w16 = rd32be(b, 8448 + (i - 16) * 4) in
  let w7  = rd32be(b, 8448 + (i - 7) * 4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  wr32be(b, 8448 + i * 4, (w16 + s0 + w7 + s1) & 4294967295);

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 416) in let bb = rd64(b, 424) in let c = rd64(b, 432) in let d = rd64(b, 440) in
  let e = rd64(b, 448) in let f = rd64(b, 456) in let g = rd64(b, 464) in let h = rd64(b, 472) in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let k = rd32be(b, 8192 + i * 4) in
  let w = rd32be(b, 8448 + i * 4) in
  let t1 = (h + s1 + ch + k + w) & 4294967295 in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & bb) ^ (a & c) ^ (bb & c) in
  let t2 = (s0 + maj) & 4294967295 in
  let b1 = wr64(b, 472, g) in
  let b2 = wr64(b1, 464, f) in
  let b3 = wr64(b2, 456, e) in
  let b4 = wr64(b3, 448, (d + t1) & 4294967295) in
  let b5 = wr64(b4, 440, c) in
  let b6 = wr64(b5, 432, bb) in
  let b7 = wr64(b6, 424, a) in
  wr64(b7, 416, (t1 + t2) & 4294967295);

effect(mmap)
fn sha_compress(b:int) -> int =
  let b1 = iterate(sha_w_init, 16, b) in
  let b2 = iterate(sha_w_ext, 48, b1) in
  let b3 = wr64(b2, 416, rd64(b2, 352)) in
  let b4 = wr64(b3, 424, rd64(b3, 360)) in
  let b5 = wr64(b4, 432, rd64(b4, 368)) in
  let b6 = wr64(b5, 440, rd64(b5, 376)) in
  let b7 = wr64(b6, 448, rd64(b6, 384)) in
  let b8 = wr64(b7, 456, rd64(b7, 392)) in
  let b9 = wr64(b8, 464, rd64(b8, 400)) in
  let b10 = wr64(b9, 472, rd64(b9, 408)) in
  let b11 = iterate(sha_round, 64, b10) in
  let c0 = wr64(b11, 352, (rd64(b11, 352) + rd64(b11, 416)) & 4294967295) in
  let c1 = wr64(c0, 360, (rd64(c0, 360) + rd64(c0, 424)) & 4294967295) in
  let c2 = wr64(c1, 368, (rd64(c1, 368) + rd64(c1, 432)) & 4294967295) in
  let c3 = wr64(c2, 376, (rd64(c2, 376) + rd64(c2, 440)) & 4294967295) in
  let c4 = wr64(c3, 384, (rd64(c3, 384) + rd64(c3, 448)) & 4294967295) in
  let c5 = wr64(c4, 392, (rd64(c4, 392) + rd64(c4, 456)) & 4294967295) in
  let c6 = wr64(c5, 400, (rd64(c5, 400) + rd64(c5, 464)) & 4294967295) in
  wr64(c6, 408, (rd64(c6, 408) + rd64(c6, 472)) & 4294967295);

effect(mmap)
fn sha_zero_blk(b:int, i:int) -> int =
  let _s = buf_set_byte(b, 8704 + i, 0) in b + (_s & 0);

effect(mmap)
fn sha_copy_blk(b:int, i:int) -> int =
  let _s = buf_set_byte(b, 8704 + i, buf_byte(b, rd64(b, 336) + i)) in b + (_s & 0);

effect(mmap)
fn sha_full_step(b:int, _i:int) -> int =
  let pos = rd64(b, 336) in
  let rem = rd64(b, 328) in
  rem < 64 ? b : (
    let b1 = iterate(sha_copy_blk, 64, b) in
    let b2 = sha_compress(b1) in
    let b3 = wr64(b2, 336, pos + 64) in
    wr64(b3, 328, rem - 64)
  );

effect(mmap)
fn sha_full_chunk(b:int, _i:int) -> int =
  rd64(b, 328) < 64 ? b : iterate(sha_full_step, 16, b);

effect(mmap)
fn sha_rem_copy(b:int, i:int) -> int =
  i >= rd64(b, 328) ? b : (
    let _s = buf_set_byte(b, 8704 + i, buf_byte(b, rd64(b, 336) + i)) in b + (_s & 0)
  );

effect(mmap)
fn sha_write_len(b:int, bits:int) -> int =
  let _0 = buf_set_byte(b, 8704 + 56, (bits >> 56) & 255) in
  let _1 = buf_set_byte(b, 8704 + 57, (bits >> 48) & 255) + (_0 & 0) in
  let _2 = buf_set_byte(b, 8704 + 58, (bits >> 40) & 255) + (_1 & 0) in
  let _3 = buf_set_byte(b, 8704 + 59, (bits >> 32) & 255) + (_2 & 0) in
  let _4 = buf_set_byte(b, 8704 + 60, (bits >> 24) & 255) + (_3 & 0) in
  let _5 = buf_set_byte(b, 8704 + 61, (bits >> 16) & 255) + (_4 & 0) in
  let _6 = buf_set_byte(b, 8704 + 62, (bits >> 8) & 255) + (_5 & 0) in
  let _7 = buf_set_byte(b, 8704 + 63, bits & 255) + (_6 & 0) in
  b + (_7 & 0);

fn hex_nib(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha256_hex16(b:int, data_off:int, data_len:int) -> int =
  let b0 = wr64(b, 352, 1779033703) in
  let b1 = wr64(b0, 360, 3144134277) in
  let b2 = wr64(b1, 368, 1013904242) in
  let b3 = wr64(b2, 376, 2773480762) in
  let b4 = wr64(b3, 384, 1359893119) in
  let b5 = wr64(b4, 392, 2600822924) in
  let b6 = wr64(b5, 400, 528734635) in
  let b7 = wr64(b6, 408, 1541459225) in
  let b8 = wr64(b7, 336, data_off) in
  let b9 = wr64(b8, 328, data_len) in
  let ba = data_len >= 64 ? iterate(sha_full_chunk, 64, b9) : b9 in
  let rem = rd64(ba, 328) in
  let bb = iterate(sha_zero_blk, 64, ba) in
  let bc = rem > 0 ? iterate(sha_rem_copy, 64, bb) : bb in
  let _p = buf_set_byte(bc, 8704 + rem, 128) in
  let bd = bc + (_p & 0) in
  let be = rem >= 56 ? (
    let t0 = sha_compress(bd) in
    iterate(sha_zero_blk, 64, t0)
  ) : bd in
  let bf = sha_write_len(be, data_len * 8) in
  let bg = sha_compress(bf) in
  let bh = wr32be(bg, 8768, rd64(bg, 352)) in
  let bi = wr32be(bh, 8772, rd64(bh, 360)) in
  let _h0 = buf_set_byte(bi, 8800, hex_nib((buf_byte(bi, 8768) >> 4) & 15)) in
  let _h1 = buf_set_byte(bi, 8801, hex_nib(buf_byte(bi, 8768) & 15)) + (_h0 & 0) in
  let _h2 = buf_set_byte(bi, 8802, hex_nib((buf_byte(bi, 8769) >> 4) & 15)) + (_h1 & 0) in
  let _h3 = buf_set_byte(bi, 8803, hex_nib(buf_byte(bi, 8769) & 15)) + (_h2 & 0) in
  let _h4 = buf_set_byte(bi, 8804, hex_nib((buf_byte(bi, 8770) >> 4) & 15)) + (_h3 & 0) in
  let _h5 = buf_set_byte(bi, 8805, hex_nib(buf_byte(bi, 8770) & 15)) + (_h4 & 0) in
  let _h6 = buf_set_byte(bi, 8806, hex_nib((buf_byte(bi, 8771) >> 4) & 15)) + (_h5 & 0) in
  let _h7 = buf_set_byte(bi, 8807, hex_nib(buf_byte(bi, 8771) & 15)) + (_h6 & 0) in
  let _h8 = buf_set_byte(bi, 8808, hex_nib((buf_byte(bi, 8772) >> 4) & 15)) + (_h7 & 0) in
  let _h9 = buf_set_byte(bi, 8809, hex_nib(buf_byte(bi, 8772) & 15)) + (_h8 & 0) in
  let _ha = buf_set_byte(bi, 8810, hex_nib((buf_byte(bi, 8773) >> 4) & 15)) + (_h9 & 0) in
  let _hb = buf_set_byte(bi, 8811, hex_nib(buf_byte(bi, 8773) & 15)) + (_ha & 0) in
  let _hc = buf_set_byte(bi, 8812, hex_nib((buf_byte(bi, 8774) >> 4) & 15)) + (_hb & 0) in
  let _hd = buf_set_byte(bi, 8813, hex_nib(buf_byte(bi, 8774) & 15)) + (_hc & 0) in
  let _he = buf_set_byte(bi, 8814, hex_nib((buf_byte(bi, 8775) >> 4) & 15)) + (_hd & 0) in
  let _hf = buf_set_byte(bi, 8815, hex_nib(buf_byte(bi, 8775) & 15)) + (_he & 0) in
  let _hz = buf_set_byte(bi, 8816, 0) + (_hf & 0) in
  bi + (_hz & 0);

// --- strip_comments: src at rd64(b,296), len at rd64(b,176), dst at rd64(b,288) ---
// Uses 112=i, 104=o, 152=in_comment
effect(mmap)
fn strip_step(b:int, _i:int) -> int =
  let i = rd64(b, 112) in
  let ln = rd64(b, 176) in
  i >= ln ? b : (
    let src = rd64(b, 296) in
    let c = buf_byte(b, src + i) in
    rd64(b, 152) != 0 ? (
      c == 10 ? (
        let b1 = wr64(b, 152, 0) in
        let o = rd64(b1, 104) in
        let _s = buf_set_byte(b1, rd64(b1, 288) + o, 10) in
        let b2 = _s != 999999999 ? wr64(b1, 104, o + 1) : b1 in
        wr64(b2, 112, i + 1)
      ) : wr64(b, 112, i + 1)
    ) : (
      (c == 47 && i + 1 < ln && buf_byte(b, src + i + 1) == 47) ? (
        let b1 = wr64(b, 152, 1) in wr64(b1, 112, i + 2)
      ) : (
        let o = rd64(b, 104) in
        let _s = buf_set_byte(b, rd64(b, 288) + o, c) in
        let b1 = _s != 999999999 ? wr64(b, 104, o + 1) : b in
        wr64(b1, 112, i + 1)
      )
    )
  );

effect(mmap)
fn strip_chunk(b:int, _i:int) -> int =
  rd64(b, 112) >= rd64(b, 176) ? b : iterate(strip_step, 128, b);

effect(mmap)
fn strip_comments(b:int, src:int, ln:int, dst:int) -> int =
  let b1 = wr64(b, 296, src) in
  let b2 = wr64(b1, 176, ln) in
  let b3 = wr64(b2, 288, dst) in
  let b4 = wr64(b3, 112, 0) in
  let b5 = wr64(b4, 104, 0) in
  let b6 = wr64(b5, 152, 0) in
  let b7 = ln > 0 ? iterate(strip_chunk, 8192, b6) : b6 in
  let o = rd64(b7, 104) in
  let _z = buf_set_byte(b7, dst + o, 0) in
  b7 + (_z & 0);

// --- Directory scan (getdents64) ---
effect(mmap)
fn dent_step(b:int, _i:int) -> int =
  (rd64(b, 48) != 0 || rd64(b, 56) >= rd64(b, 64)) ? b : (
    let off = rd64(b, 56) in
    let nread = rd64(b, 64) in
    let reclen = rd16le(b, 81920 + off + 16) in
    (reclen < 20 || off + reclen > nread) ? wr64(b, 48, 2) : (
      let noff = 81920 + off + 19 in
      let b1 = (ends_with_gs(b, noff) != 0 && rd64(b, 40) < 512) ? (
        let nf = rd64(b, 40) in
        let b0 = cstr_copy(b, 16384 + nf * 128, noff, 128) in
        wr64(b0, 40, nf + 1)
      ) : b in
      wr64(b1, 56, off + reclen)
    )
  );

effect(mmap, getdents64)
fn getdents_loop(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 48) != 0) ? b : (
    let nr = sys_getdents64(rd64(b, 8), b + 81920, 65536) in
    nr == -4 ? b : nr <= 0 ? wr64(b, 24, 1) : (
      let b1 = wr64(b, 56, 0) in
      let b2 = wr64(b1, 64, nr) in
      iterate(dent_step, 2048, b2)
    )
  );

// --- Insertion sort g_files[0..nfiles-1] ---
effect(mmap)
fn sort_inner_step(b:int, _i:int) -> int =
  let j = rd64(b, 312) in
  j < 0 ? b : (
    cstr_cmp(b, 16384 + j * 128, 149120) > 0 ? (
      let b1 = cstr_copy(b, 16384 + (j + 1) * 128, 16384 + j * 128, 128) in
      wr64(b1, 312, j - 1)
    ) : wr64(b, 312, 0 - 2)
  );

effect(mmap)
fn sort_inner_real(b:int, _i:int) -> int =
  let j = rd64(b, 312) in
  (j < 0 || rd64(b, 672) != 0) ? b : (
    cstr_cmp(b, 16384 + j * 128, 149120) > 0 ? (
      let b1 = cstr_copy(b, 16384 + (j + 1) * 128, 16384 + j * 128, 128) in
      let b2 = wr64(b1, 312, j - 1) in
      wr64(b2, 160, j)
    ) : wr64(b, 672, 1)
  );

effect(mmap)
fn sort_outer_step(b:int, _i:int) -> int =
  let i = rd64(b, 304) in
  i >= rd64(b, 40) ? b : (
    let b1 = cstr_copy(b, 149120, 16384 + i * 128, 128) in
    let b2 = wr64(b1, 312, i - 1) in
    let b3 = wr64(b2, 160, i) in
    let b4 = wr64(b3, 672, 0) in
    let b5 = iterate(sort_inner_real, 512, b4) in
    let pos = rd64(b5, 160) in
    let b6 = cstr_copy(b5, 16384 + pos * 128, 149120, 128) in
    wr64(b6, 304, i + 1)
  );

// --- File reading ---
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 16) >= 1048575) ? b : (
    let tot = rd64(b, 16) in
    let r = sys_read(rd64(b, 8), b + 2097152 + tot, 1048575 - tot) in
    r == -4 ? b : r <= 0 ? wr64(b, 24, 1) : wr64(b, 16, tot + r)
  );

// --- Scanner helpers on g_clean (base 3145728, len in 104) ---
effect(mmap)
fn q_skip_ws_step(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && is_space(buf_byte(b, 3145728 + q)) != 0) ? wr64(b, 536, q + 1) : b;

effect(mmap)
fn q_skip_ws(b:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && is_space(buf_byte(b, 3145728 + q)) != 0) ? iterate(q_skip_ws_step, 128, b) : b;

effect(mmap)
fn q_skip_hws_step(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  let c = p < rd64(b, 104) ? buf_byte(b, 3145728 + p) : 0 in
  (p < rd64(b, 104) && is_space(c) != 0 && c != 10) ? wr64(b, 112, p + 1) : b;

effect(mmap)
fn q_skip_ident_step(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && is_ident_char(buf_byte(b, 3145728 + q)) != 0) ? wr64(b, 536, q + 1) : b;

effect(mmap)
fn q_find_char_step(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && buf_byte(b, 3145728 + q) != rd64(b, 184)) ? wr64(b, 536, q + 1) : b;

effect(mmap)
fn q_find_char_chunk(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && buf_byte(b, 3145728 + q) != rd64(b, 184)) ? iterate(q_find_char_step, 64, b) : b;

effect(mmap)
fn q_find_char(b:int, target:int) -> int =
  let b1 = wr64(b, 184, target) in
  iterate(q_find_char_chunk, 1024, b1);

effect(mmap)
fn p_skip_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  (p < rd64(b, 104) && buf_byte(b, 3145728 + p) != 10) ? wr64(b, 112, p + 1) : b;

effect(mmap)
fn p_skip_nl_chunk(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  (p < rd64(b, 104) && buf_byte(b, 3145728 + p) != 10) ? iterate(p_skip_nl_step, 64, b) : b;

// --- Build canonical signature into g_sig (163840) ---
effect(mmap)
fn sig_ch(b:int, c:int) -> int =
  let s = rd64(b, 120) in
  s + 1 >= 65536 ? b : (
    let _w = buf_set_byte(b, 163840 + s, c) in
    _w != 999999999 ? wr64(b, 120, s + 1) : b
  );

effect(mmap)
fn sig_params_step(b:int, i:int) -> int =
  let k = rd64(b, 560) + i in
  k >= rd64(b, 568) ? b : (
    let c = buf_byte(b, 3145728 + k) in
    is_space(c) != 0 ? b : sig_ch(b, c)
  );

effect(mmap)
fn sig_rtype_step(b:int, i:int) -> int =
  let k = rd64(b, 576) + i in
  k >= rd64(b, 584) ? b : sig_ch(b, buf_byte(b, 3145728 + k));

effect(mmap)
fn sig_body_step(b:int, i:int) -> int =
  let k = rd64(b, 592) + i in
  k >= rd64(b, 600) ? b : (
    let c = buf_byte(b, 3145728 + k) in
    is_space(c) != 0 ? (
      rd64(b, 128) == 0 ? (
        let b1 = sig_ch(b, 32) in wr64(b1, 128, 1)
      ) : b
    ) : (
      let b1 = sig_ch(b, c) in wr64(b1, 128, 0)
    )
  );

effect(mmap)
fn sig_trim_step(b:int, _i:int) -> int =
  let s = rd64(b, 120) in
  (s > 0 && buf_byte(b, 163840 + s - 1) == 32) ? wr64(b, 120, s - 1) : b;

effect(mmap)
fn slice_copy_step(b:int, i:int) -> int =
  let _s = buf_set_byte(b, rd64(b, 288) + i, buf_byte(b, 3145728 + rd64(b, 296) + i)) in
  b + (_s & 0);

effect(mmap)
fn seen_scan_step(b:int, i:int) -> int =
  rd64(b, 136) >= 0 ? b : (
    streq16(b, 262144 + i * 224, 8800) != 0 ? wr64(b, 136, i) : b
  );

effect(mmap)
fn emit_fn_record(b:int) -> int =
  let b0 = wr64(b, 120, 0) in
  let b1 = sig_ch(b0, 40) in
  let plen = rd64(b1, 568) - rd64(b1, 560) in
  let b2 = plen > 0 ? iterate(sig_params_step, plen, b1) : b1 in
  let b3 = sig_ch(b2, 41) in
  let b4 = sig_ch(b3, 45) in
  let b5 = sig_ch(b4, 62) in
  let rlen = rd64(b5, 584) - rd64(b5, 576) in
  let b6 = rlen > 0 ? iterate(sig_rtype_step, rlen, b5) : b5 in
  let b7 = sig_ch(b6, 61) in
  let b8 = wr64(b7, 128, 1) in
  let blen = rd64(b8, 600) - rd64(b8, 592) in
  let b9 = blen > 0 ? iterate(sig_body_step, blen, b8) : b8 in
  let ba = iterate(sig_trim_step, 16, b9) in
  let bb = sha256_hex16(ba, 163840, rd64(ba, 120)) in
  // Copy name (capped 127)
  let nl_raw = rd64(bb, 552) - rd64(bb, 544) in
  let nl = nl_raw > 127 ? 127 : nl_raw in
  let bc = wr64(wr64(bb, 288, 149248), 296, rd64(bb, 544)) in
  let bd = nl > 0 ? iterate(slice_copy_step, nl, bc) : bc in
  let _nz = buf_set_byte(bd, 149248 + nl, 0) in
  let be = bd + (_nz & 0) in
  // Copy rtype (capped 63)
  let rl_raw = rd64(be, 584) - rd64(be, 576) in
  let rl = rl_raw > 63 ? 63 : rl_raw in
  let bf = wr64(wr64(be, 288, 149376), 296, rd64(be, 576)) in
  let bg = rl > 0 ? iterate(slice_copy_step, rl, bf) : bf in
  let _rz = buf_set_byte(bg, 149376 + rl, 0) in
  let bh = bg + (_rz & 0) in
  // Lookup in g_seen[0..unique-1]
  let uniq = rd64(bh, 88) in
  let bi = wr64(bh, 136, 0 - 1) in
  let bj = uniq > 0 ? iterate(seen_scan_step, uniq, bi) : bi in
  let found = rd64(bj, 136) in
  let bk = found >= 0 ? (
    let t0 = wr64(bj, 96, rd64(bj, 96) + 1) in
    wr64(t0, 640, 262144 + found * 224 + 32)
  ) : (
    let t0 = uniq < 4096 ? (
      let ent = 262144 + uniq * 224 in
      let u0 = cstr_copy(bj, ent, 8800, 17) in
      let fn_off = rd64(u0, 512) in
      let fn_len = cstr_len(u0, fn_off, 128) in
      let u1 = cstr_copy(u0, ent + 32, fn_off, 128) in
      let _co = buf_set_byte(u1, ent + 32 + fn_len, 58) in
      let u2 = _co != 999999999 ? cstr_copy(u1, ent + 32 + fn_len + 1, 149248, 191 - fn_len) : u1 in
      wr64(u2, 88, uniq + 1)
    ) : bj in
    wr64(t0, 640, 1097)
  ) in
  // Emit TSV row
  let o0 = out_cstr(bk, 8800) in
  let o1 = out_lit(o0, 1087, 5) in
  let o2 = out_cstr(o1, 147968) in
  let o3 = out_ch(o2, 9) in
  let o4 = out_cstr(o3, 149248) in
  let o5 = out_ch(o4, 9) in
  let o6 = out_cstr(o5, 149376) in
  let o7 = out_ch(o6, 9) in
  let o8 = out_cstr(o7, rd64(o7, 640)) in
  let o9 = out_ch(o8, 9) in
  let oa = out_cstr(o9, rd64(o9, 512)) in
  let ob = out_ch(oa, 10) in
  let oc = wr64(ob, 80, rd64(ob, 80) + 1) in
  wr64(oc, 112, rd64(oc, 536) + 1);

effect(mmap)
fn scan_try_fn(b:int) -> int =
  let clen = rd64(b, 104) in
  let b1 = wr64(b, 536, rd64(b, 112) + 2) in
  let b2 = q_skip_ws(b1) in
  let q0 = rd64(b2, 536) in
  (q0 >= clen || is_ident_start(buf_byte(b2, 3145728 + q0)) == 0) ? b2 : (
    let b3 = wr64(b2, 544, q0) in
    let b4 = iterate(q_skip_ident_step, 128, b3) in
    let b5 = wr64(b4, 552, rd64(b4, 536)) in
    let b6 = q_skip_ws(b5) in
    let q1 = rd64(b6, 536) in
    (q1 >= clen || buf_byte(b6, 3145728 + q1) != 40) ? b6 : (
      let b7 = wr64(b6, 536, q1 + 1) in
      let b8 = wr64(b7, 560, q1 + 1) in
      let b9 = q_find_char(b8, 41) in
      let q2 = rd64(b9, 536) in
      (q2 >= clen || buf_byte(b9, 3145728 + q2) != 41) ? b9 : (
        let ba = wr64(b9, 568, q2) in
        let bb = wr64(ba, 536, q2 + 1) in
        let bc = q_skip_ws(bb) in
        let q3 = rd64(bc, 536) in
        (q3 + 1 >= clen || buf_byte(bc, 3145728 + q3) != 45 || buf_byte(bc, 3145728 + q3 + 1) != 62) ? bc : (
          let bd = wr64(bc, 536, q3 + 2) in
          let be = q_skip_ws(bd) in
          let q4 = rd64(be, 536) in
          let bf = wr64(be, 576, q4) in
          let bg = iterate(q_skip_ident_step, 64, bf) in
          let re_end = rd64(bg, 536) in
          let bh = wr64(bg, 584, re_end) in
          let bi = q_skip_ws(bh) in
          let q5 = rd64(bi, 536) in
          (re_end <= q4 || q5 >= clen || buf_byte(bi, 3145728 + q5) != 61) ? bi : (
            let bj = wr64(bi, 536, q5 + 1) in
            let bk = wr64(bj, 592, q5 + 1) in
            let bl = q_find_char(bk, 59) in
            let q6 = rd64(bl, 536) in
            (q6 >= clen || buf_byte(bl, 3145728 + q6) != 59) ? bl : (
              let bm = wr64(bl, 600, q6) in
              let bn = emit_fn_record(bm) in
              wr64(bn, 680, 1)
            )
          )
        )
      )
    )
  );

effect(mmap)
fn scan_line_step(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  let clen = rd64(b, 104) in
  p >= clen ? b : (
    let b1 = wr64(b, 528, p) in
    let b2 = wr64(b1, 680, 0) in
    let b3 = iterate(q_skip_hws_step, 128, b2) in
    let p1 = rd64(b3, 112) in
    let b4 = (p1 + 3 < clen && buf_byte(b3, 3145728 + p1) == 102 &&
              buf_byte(b3, 3145728 + p1 + 1) == 110 &&
              is_space(buf_byte(b3, 3145728 + p1 + 2)) != 0) ? scan_try_fn(b3) : b3 in
    rd64(b4, 680) != 0 ? b4 : (
      let b5 = wr64(b4, 112, rd64(b4, 528)) in
      let b6 = iterate(p_skip_nl_chunk, 256, b5) in
      let p2 = rd64(b6, 112) in
      (p2 < clen && buf_byte(b6, 3145728 + p2) == 10) ? wr64(b6, 112, p2 + 1) : b6
    )
  );

effect(mmap)
fn scan_line_chunk(b:int, _i:int) -> int =
  rd64(b, 112) >= rd64(b, 104) ? b : iterate(scan_line_step, 64, b);

// --- Build fpath = std_dir + "/" + fname ---
effect(mmap)
fn build_fpath(b:int, fname_off:int) -> int =
  let dlen = cstr_len(b, 148096, 256) in
  let b1 = cstr_copy(b, 147456, 148096, 256) in
  let need_slash = (dlen > 0 && buf_byte(b1, 147456 + dlen - 1) != 47) ? 1 : 0 in
  let pos = dlen + need_slash in
  let _sl = need_slash != 0 ? buf_set_byte(b1, 147456 + dlen, 47) : 0 in
  let b2 = b1 + (_sl & 0) in
  cstr_copy(b2, 147456 + pos, fname_off, 255);

effect(mmap, read, close)
fn process_opened_file(b:int, fd:int, fi:int, fname_off:int) -> int =
  let b1 = wr64(b, 8, fd) in
  let b2 = wr64(b1, 16, 0) in
  let b3 = wr64(b2, 24, 0) in
  let b4 = iterate(read_all_step, 1024, b3) in
  let _cl = sys_close(fd) in
  let flen = rd64(b4, 16) in
  let _z = buf_set_byte(b4, 2097152 + flen, 0) + (_cl & 0) in
  let b5 = b4 + (_z & 0) in
  let b6 = strip_comments(b5, 2097152, flen, 3145728) in
  let fl = cstr_len(b6, fname_off, 128) in
  let sl = fl > 3 ? (fl - 3) : fl in
  let b7 = cstr_copy(b6, 147968, fname_off, sl + 1) in
  let b8 = wr64(b7, 112, 0) in
  let b9 = iterate(scan_line_chunk, 256, b8) in
  wr64(b9, 488, fi + 1);

effect(mmap, openat, read, close)
fn process_one_file(b:int, _i:int) -> int =
  let fi = rd64(b, 488) in
  fi >= rd64(b, 40) ? b : (
    let fname_off = 16384 + fi * 128 in
    let b1 = wr64(b, 512, fname_off) in
    let b2 = build_fpath(b1, fname_off) in
    let fd = sys_openat(0 - 100, b2 + 147456, 131072, 0) in
    fd < 0 ? wr64(b2, 488, fi + 1) : process_opened_file(b2, fd, fi, fname_off)
  );

// --- Find basename offset of out_path (148608) ---
effect(mmap)
fn basename_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let c = buf_byte(b, 148608 + i) in
    c == 0 ? wr64(b, 280, 1) : (
      c == 47 ? wr64(b, 168, 148608 + i + 1) : b
    )
  );

effect(mmap, openat, write, close)
fn write_output_file(b:int) -> int =
  let ofd = sys_openat(0 - 100, b + 148608, 131649, 420) in
  ofd < 0 ? (
    let _w = w_lit(b, 2, 1134, 13) in
    4 + (_w & 0)
  ) : (
    let wr = sys_write(ofd, b + 4194304, rd64(b, 72)) in
    let _cl = sys_close(ofd) in
    (wr < 0 || _cl == 999999999) ? (
      let _w = w_lit(b, 2, 1148, 14) in
      5 + (_w & 0)
    ) : 0
  );

effect(mmap, openat, getdents64, read, write, close)
fn build_index_opened(b:int, dfd:int, write_out:int) -> int =
  let b1 = wr64(b, 8, dfd) in
  let b2 = wr64(b1, 24, 0) in
  let b3 = wr64(b2, 40, 0) in
  let b4 = wr64(b3, 48, 0) in
  let b5 = iterate(getdents_loop, 64, b4) in
  let _cl = sys_close(dfd) in
  let b6 = b5 + (_cl & 0) in
  // Sort g_files
  let b7 = wr64(b6, 304, 1) in
  let b8 = rd64(b7, 40) > 1 ? iterate(sort_outer_step, 512, b7) : b7 in
  // Header
  let b9 = wr64(b8, 72, 0) in
  let ba = out_lit(b9, 1024, 62) in
  let bb = wr64(ba, 80, 0) in
  let bc = wr64(bb, 88, 0) in
  let bd = wr64(bc, 96, 0) in
  let be = wr64(bd, 488, 0) in
  let bf = iterate(process_one_file, 512, be) in
  let werr = write_out != 0 ? write_output_file(bf) : 0 in
  werr != 0 ? werr : (
    let o0 = wr64(bf, 168, 148608) in
    let o1 = wr64(o0, 280, 0) in
    let o2 = iterate(basename_step, 512, o1) in
    let base_off = rd64(o2, 168) in
    let p0 = w_lit(o2, 1, 1163, 36) in
    let p1 = w_u64(p0, 1, rd64(p0, 80)) in
    let p2 = w_lit(p1, 1, 1200, 8) in
    let p3 = w_u64(p2, 1, rd64(p2, 88)) in
    let p4 = w_lit(p3, 1, 1209, 12) in
    let p5 = w_u64(p4, 1, rd64(p4, 96)) in
    let p6 = w_lit(p5, 1, 1222, 7) in
    let p7 = w_cstr(p6, 1, base_off) in
    let _p8 = w_lit(p7, 1, 1230, 2) in
    0 + (_p8 & 0)
  );

effect(mmap, openat, getdents64, read, write, close)
fn build_index(b:int, dir_off:int, out_off:int, write_out:int) -> int =
  let b1 = cstr_copy(b, 148096, dir_off, 512) in
  let b2 = cstr_copy(b1, 148608, out_off, 512) in
  (has_dotdot(b2, 148096) != 0 || has_dotdot(b2, 148608) != 0) ? (
    let _w = w_lit(b2, 2, 1099, 16) in
    2 + (_w & 0)
  ) : (
    let dfd = sys_openat(0 - 100, b2 + 148096, 196608, 0) in
    dfd < 0 ? (
      let _w = w_lit(b2, 2, 1116, 17) in
      3 + (_w & 0)
    ) : build_index_opened(b2, dfd, write_out)
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn run_selftest(b:int) -> int =
  let r1 = build_index(b, 1244, 1255, 0) in
  let neg1 = r1 != 0 ? 1 : 0 in
  let r2 = build_index(b, 1281, 1255, 0) in
  let neg2 = neg1 + (r2 != 0 ? 1 : 0) in
  let bs = strip_comments(b, 1305, 30, 149440) in
  let n = rd64(bs, 104) in
  let neg3 = neg2 + ((n == 20 && c_streq(bs, 149440, 1336) != 0) ? 1 : 0) in
  neg3 != 3 ? (
    let _w = w_lit(bs, 2, 1357, 18) in
    sys_exit(1 + (_w & 0))
  ) : (
    let rc = build_index(bs, 1376, 1380, 0) in
    rc != 0 ? sys_exit(rc) : (
      let _w = w_lit(bs, 1, 1413, 66) in
      sys_exit(0 + (_w & 0))
    )
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn run_main(b:int) -> int =
  let argc = cli_argc() in
  let b1 = argc >= 2 ? copy_argv_z(b, 1, 149504, 511) : b in
  (argc >= 2 && c_streq(b1, 149504, 1233) != 0) ? run_selftest(b1) : (
    let dir_off = argc >= 2 ? 149504 : 1376 in
    let b2 = argc >= 3 ? copy_argv_z(b1, 2, 150016, 511) : b1 in
    let out_off = argc >= 3 ? 150016 : 1380 in
    sys_exit(build_index(b2, dir_off, out_off, 1))
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn main() -> int =
  let b = sys_mmap_rw(16777216) in
  b <= 0 ? sys_exit(1) : (
    let b1 = init_arena(b) in
    run_main(b1)
  );
