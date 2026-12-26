// Half-Life / GoldSrc WAD3 archive header parser & security verifier (Pure-GS zero-libc)
// Strict single-use linear s:ints, zero recursion, zero nested iterate, no bit-31 signed shifts.
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// State layout: s[0..2559] raw bytes; s[4096]=ok, s[4097]=err, s[4098]=cnt, s[4099]=dir_off, s[4100]=blen
// Error codes: 0=OK 1=TRUNC 2=MAGIC 3=NUM_LUMPS 4=DIR_BOUNDS 5=LUMP_BOUNDS 6=TYPE 7=COMP 8=NAME

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);
fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;
fn hi16(s:ints, off:int) -> int = r(s, off + 2) + r(s, off + 3);
fn fail(s:ints, code:int) -> ints = w(w(s, 4096, 0), 4097, code);

fn b_bad(b:int) -> int = (b == 0 || (b >= 32 && b <= 126)) ? 0 : 1;
fn p_bad(a:int, b:int) -> int = (a == 0 && b != 0) ? 1 : 0;
fn nb_a(s:ints, o:int) -> int = (r(s, o) == 0 || b_bad(r(s, o)) == 1 || b_bad(r(s, o + 1)) == 1 || b_bad(r(s, o + 2)) == 1 || b_bad(r(s, o + 3)) == 1 || b_bad(r(s, o + 4)) == 1 || b_bad(r(s, o + 5)) == 1 || b_bad(r(s, o + 6)) == 1 || b_bad(r(s, o + 7)) == 1) ? 1 : 0;
fn nb_b(s:ints, o:int) -> int = (b_bad(r(s, o + 8)) == 1 || b_bad(r(s, o + 9)) == 1 || b_bad(r(s, o + 10)) == 1 || b_bad(r(s, o + 11)) == 1 || b_bad(r(s, o + 12)) == 1 || b_bad(r(s, o + 13)) == 1 || b_bad(r(s, o + 14)) == 1 || b_bad(r(s, o + 15)) == 1) ? 1 : 0;
fn np_a(s:ints, o:int) -> int = (p_bad(r(s, o), r(s, o + 1)) == 1 || p_bad(r(s, o + 1), r(s, o + 2)) == 1 || p_bad(r(s, o + 2), r(s, o + 3)) == 1 || p_bad(r(s, o + 3), r(s, o + 4)) == 1 || p_bad(r(s, o + 4), r(s, o + 5)) == 1 || p_bad(r(s, o + 5), r(s, o + 6)) == 1 || p_bad(r(s, o + 6), r(s, o + 7)) == 1 || p_bad(r(s, o + 7), r(s, o + 8)) == 1) ? 1 : 0;
fn np_b(s:ints, o:int) -> int = (p_bad(r(s, o + 8), r(s, o + 9)) == 1 || p_bad(r(s, o + 9), r(s, o + 10)) == 1 || p_bad(r(s, o + 10), r(s, o + 11)) == 1 || p_bad(r(s, o + 11), r(s, o + 12)) == 1 || p_bad(r(s, o + 12), r(s, o + 13)) == 1 || p_bad(r(s, o + 13), r(s, o + 14)) == 1 || p_bad(r(s, o + 14), r(s, o + 15)) == 1) ? 1 : 0;
fn name_bad(s:ints, o:int) -> int = (nb_a(s, o) == 1 || nb_b(s, o) == 1 || np_a(s, o) == 1 || np_b(s, o) == 1) ? 1 : 0;

fn chk_type_ok(t:int) -> int = (t == 64 || t == 66 || t == 67 || t == 70) ? 1 : 0;
fn chk_lump_name(s:ints, o:int) -> ints = (name_bad(s, o + 16) == 1) ? fail(s, 8) : s;
fn chk_lump_comp(s:ints, o:int) -> ints = (r(s, o + 13) != 0 && r(s, o + 13) != 1) ? fail(s, 7) : chk_lump_name(s, o);
fn chk_lump_type(s:ints, o:int) -> ints = (chk_type_ok(r(s, o + 12)) == 0) ? fail(s, 6) : chk_lump_comp(s, o);
fn chk_lump_b(s:ints, o:int, blen:int) -> ints = (hi16(s, o) != 0 || hi16(s, o + 4) != 0 || hi16(s, o + 8) != 0 || u16le(s, o) < 12 || u16le(s, o) + u16le(s, o + 4) > blen) ? fail(s, 5) : chk_lump_type(s, o);
fn step_lump(s:ints, i:int) -> ints = (r(s, 4096) == 0 || i >= r(s, 4098)) ? s : chk_lump_b(s, r(s, 4099) + i * 32, r(s, 4100));

fn walk_dir(s:ints, cnt:int, doff:int, blen:int) -> ints = iterate(step_lump, 64, w(w(w(w(w(s, 4096, 1), 4097, 0), 4098, cnt), 4099, doff), 4100, blen));
fn chk_dir(s:ints, cnt:int, blen:int) -> ints = (hi16(s, 8) != 0 || u16le(s, 8) < 12 || u16le(s, 8) + cnt * 32 > blen) ? fail(s, 4) : walk_dir(s, cnt, u16le(s, 8), blen);
fn chk_cnt(s:ints, blen:int) -> ints = (r(s, 5) != 0 || r(s, 6) != 0 || r(s, 7) != 0 || r(s, 4) < 1 || r(s, 4) > 64) ? fail(s, 3) : chk_dir(s, r(s, 4), blen);
fn chk_magic(s:ints, blen:int) -> ints = (r(s, 0) == 87 && r(s, 1) == 65 && r(s, 2) == 68 && r(s, 3) == 51) ? chk_cnt(s, blen) : fail(s, 2);
fn parse_wad3(s:ints, blen:int) -> ints = (blen < 12) ? fail(s, 1) : chk_magic(s, blen);

// Test 1: pos_single_miptex (len=44)
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 2: pos_type_0x40_decal (len=60)
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 60), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 28), 28, 12), 32, 16), 36, 16), 40, 64), 44, 68), 45, 69), 46, 67), 47, 65), 48, 76), 49, 49), 60));
// Test 3: pos_type_0x42_qpic (len=52)
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 52), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 20), 20, 12), 24, 8), 28, 8), 32, 66), 36, 67), 37, 79), 38, 78), 39, 66), 40, 65), 41, 67), 42, 75), 52));
// Test 4: pos_type_0x46_font (len=48)
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 48), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 16), 16, 12), 20, 4), 24, 4), 28, 70), 32, 70), 33, 79), 34, 78), 35, 84), 36, 48), 48));
// Test 5: pos_comp_1_ok (len=48)
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 48), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 16), 16, 12), 20, 4), 24, 12), 28, 67), 29, 1), 32, 67), 33, 77), 34, 80), 35, 95), 36, 84), 37, 69), 38, 88), 48));
// Test 6: pos_name_16_chars (len=44)
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 65), 29, 66), 30, 67), 31, 68), 32, 69), 33, 70), 34, 71), 35, 72), 36, 73), 37, 74), 38, 75), 39, 76), 40, 77), 41, 78), 42, 79), 43, 80), 44));
// Test 7: pos_two_lumps (len=88)
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 88), 0, 87), 1, 65), 2, 68), 3, 51), 4, 2), 8, 24), 24, 12), 28, 4), 32, 4), 36, 67), 40, 84), 41, 49), 56, 16), 60, 8), 64, 8), 68, 66), 72, 84), 73, 50), 88));
// Test 8: pos_max_64_lumps (len=2060)
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 2060), 0, 87), 1, 65), 2, 68), 3, 51), 4, 64), 8, 12), 12, 12), 24, 67), 28, 76), 29, 48), 30, 48), 44, 12), 56, 67), 60, 76), 61, 48), 62, 49), 76, 12), 88, 67), 92, 76), 93, 48), 94, 50), 108, 12), 120, 67), 124, 76), 125, 48), 126, 51), 140, 12), 152, 67), 156, 76), 157, 48), 158, 52), 172, 12), 184, 67), 188, 76), 189, 48), 190, 53), 204, 12), 216, 67), 220, 76), 221, 48), 222, 54), 236, 12), 248, 67), 252, 76), 253, 48), 254, 55), 268, 12), 280, 67), 284, 76), 285, 48), 286, 56), 300, 12), 312, 67), 316, 76), 317, 48), 318, 57), 332, 12), 344, 67), 348, 76), 349, 49), 350, 48), 364, 12), 376, 67), 380, 76), 381, 49), 382, 49), 396, 12), 408, 67), 412, 76), 413, 49), 414, 50), 428, 12), 440, 67), 444, 76), 445, 49), 446, 51), 460, 12), 472, 67), 476, 76), 477, 49), 478, 52), 492, 12), 504, 67), 508, 76), 509, 49), 510, 53), 524, 12), 536, 67), 540, 76), 541, 49), 542, 54), 556, 12), 568, 67), 572, 76), 573, 49), 574, 55), 588, 12), 600, 67), 604, 76), 605, 49), 606, 56), 620, 12), 632, 67), 636, 76), 637, 49), 638, 57), 652, 12), 664, 67), 668, 76), 669, 50), 670, 48), 684, 12), 696, 67), 700, 76), 701, 50), 702, 49), 716, 12), 728, 67), 732, 76), 733, 50), 734, 50), 748, 12), 760, 67), 764, 76), 765, 50), 766, 51), 780, 12), 792, 67), 796, 76), 797, 50), 798, 52), 812, 12), 824, 67), 828, 76), 829, 50), 830, 53), 844, 12), 856, 67), 860, 76), 861, 50), 862, 54), 876, 12), 888, 67), 892, 76), 893, 50), 894, 55), 908, 12), 920, 67), 924, 76), 925, 50), 926, 56), 940, 12), 952, 67), 956, 76), 957, 50), 958, 57), 972, 12), 984, 67), 988, 76), 989, 51), 990, 48), 1004, 12), 1016, 67), 1020, 76), 1021, 51), 1022, 49), 1036, 12), 1048, 67), 1052, 76), 1053, 51), 1054, 50), 1068, 12), 1080, 67), 1084, 76), 1085, 51), 1086, 51), 1100, 12), 1112, 67), 1116, 76), 1117, 51), 1118, 52), 1132, 12), 1144, 67), 1148, 76), 1149, 51), 1150, 53), 1164, 12), 1176, 67), 1180, 76), 1181, 51), 1182, 54), 1196, 12), 1208, 67), 1212, 76), 1213, 51), 1214, 55), 1228, 12), 1240, 67), 1244, 76), 1245, 51), 1246, 56), 1260, 12), 1272, 67), 1276, 76), 1277, 51), 1278, 57), 1292, 12), 1304, 67), 1308, 76), 1309, 52), 1310, 48), 1324, 12), 1336, 67), 1340, 76), 1341, 52), 1342, 49), 1356, 12), 1368, 67), 1372, 76), 1373, 52), 1374, 50), 1388, 12), 1400, 67), 1404, 76), 1405, 52), 1406, 51), 1420, 12), 1432, 67), 1436, 76), 1437, 52), 1438, 52), 1452, 12), 1464, 67), 1468, 76), 1469, 52), 1470, 53), 1484, 12), 1496, 67), 1500, 76), 1501, 52), 1502, 54), 1516, 12), 1528, 67), 1532, 76), 1533, 52), 1534, 55), 1548, 12), 1560, 67), 1564, 76), 1565, 52), 1566, 56), 1580, 12), 1592, 67), 1596, 76), 1597, 52), 1598, 57), 1612, 12), 1624, 67), 1628, 76), 1629, 53), 1630, 48), 1644, 12), 1656, 67), 1660, 76), 1661, 53), 1662, 49), 1676, 12), 1688, 67), 1692, 76), 1693, 53), 1694, 50), 1708, 12), 1720, 67), 1724, 76), 1725, 53), 1726, 51), 1740, 12), 1752, 67), 1756, 76), 1757, 53), 1758, 52), 1772, 12), 1784, 67), 1788, 76), 1789, 53), 1790, 53), 1804, 12), 1816, 67), 1820, 76), 1821, 53), 1822, 54), 1836, 12), 1848, 67), 1852, 76), 1853, 53), 1854, 55), 1868, 12), 1880, 67), 1884, 76), 1885, 53), 1886, 56), 1900, 12), 1912, 67), 1916, 76), 1917, 53), 1918, 57), 1932, 12), 1944, 67), 1948, 76), 1949, 54), 1950, 48), 1964, 12), 1976, 67), 1980, 76), 1981, 54), 1982, 49), 1996, 12), 2008, 67), 2012, 76), 2013, 54), 2014, 50), 2028, 12), 2040, 67), 2044, 76), 2045, 54), 2046, 51), 2060));
// Test 9: pos_lump_at_dir (len=44)
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 16, 32), 20, 32), 24, 67), 28, 83), 29, 69), 30, 76), 31, 70), 44));
// Test 10: pos_disksize_eq_buf (len=44)
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 16, 32), 20, 32), 24, 67), 28, 70), 29, 85), 30, 76), 31, 76), 44));
// Test 11: pos_underscore_name (len=44)
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 123), 29, 76), 30, 65), 31, 68), 32, 68), 33, 69), 34, 82), 35, 95), 36, 49), 44));
// Test 12: pos_plus_name (len=44)
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 4096) == 1 && r(s, 4097) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 43), 29, 48), 30, 126), 31, 66), 32, 85), 33, 84), 34, 84), 35, 79), 36, 78), 44));
// Test 13: neg_trunc_0 (len=0)
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 4096) == 0 && r(s, 4097) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_wad3(clr_range(s, 1), 0));
// Test 14: neg_trunc_11 (len=11)
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 4096) == 0 && r(s, 4097) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_wad3(w(w(w(w(w(w(clr_range(s, 11), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 11));
// Test 15: neg_magic_wad2 (len=44)
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 4096) == 0 && r(s, 4097) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 50), 4, 1), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 16: neg_magic_bad0 (len=44)
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 4096) == 0 && r(s, 4097) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 88), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 17: neg_magic_zeros (len=44)
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 4096) == 0 && r(s, 4097) == 2) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_wad3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 4, 1), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 18: neg_cnt_0 (len=12)
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_wad3(w(w(w(w(w(clr_range(s, 12), 0, 87), 1, 65), 2, 68), 3, 51), 8, 12), 12));
// Test 19: neg_cnt_65 (len=44)
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 65), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 20: neg_cnt_hibyte (len=44)
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 6, 1), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 21: neg_cnt_bit31 (len=44)
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 4096) == 0 && r(s, 4097) == 3) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 7, 128), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 22: neg_dir_lt_12 (len=44)
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 11), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 23: neg_dir_0 (len=44)
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 24: neg_dir_oob_1 (len=44)
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 13), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 25: neg_dir_bit31 (len=44)
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 11, 128), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 26: neg_dir_trunc_entry (len=43)
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 4096) == 0 && r(s, 4097) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 43), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 43));
// Test 27: neg_filepos_lt_12 (len=44)
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 11), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 28: neg_filepos_0 (len=44)
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 29: neg_filepos_bit31 (len=44)
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 15, 128), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 30: neg_disksize_oob (len=44)
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 16, 33), 20, 33), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 31: neg_disksize_bit31 (len=44)
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 19, 128), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 32: neg_size_bit31 (len=44)
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 23, 128), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 33: neg_size_hibyte (len=44)
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 4096) == 0 && r(s, 4097) == 5) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 22, 1), 24, 67), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 34: neg_type_0x41 (len=44)
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 65), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 35: neg_type_0x44 (len=44)
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 68), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 36: neg_type_0x00 (len=44)
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 37: neg_comp_2 (len=44)
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 4096) == 0 && r(s, 4097) == 7) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 25, 2), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 38: neg_comp_255 (len=44)
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 4096) == 0 && r(s, 4097) == 7) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 25, 255), 28, 87), 29, 65), 30, 76), 31, 76), 32, 48), 33, 49), 44));
// Test 39: neg_name_empty (len=44)
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_wad3(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 44));
// Test 40: neg_name_ctrl (len=44)
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 65), 29, 1), 30, 66), 44));
// Test 41: neg_name_hi (len=44)
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 65), 29, 128), 30, 66), 44));
// Test 42: neg_name_after_nul (len=44)
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_wad3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 44), 0, 87), 1, 65), 2, 68), 3, 51), 4, 1), 8, 12), 12, 12), 24, 67), 28, 65), 30, 66), 44));
// Test 43: neg_entry2_bad_type (len=76)
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 4096) == 0 && r(s, 4097) == 6) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 76), 0, 87), 1, 65), 2, 68), 3, 51), 4, 2), 8, 12), 12, 12), 24, 67), 28, 79), 29, 75), 44, 12), 56, 69), 60, 66), 61, 65), 62, 68), 76));
// Test 44: neg_entry2_name_ctrl (len=76)
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 4096) == 0 && r(s, 4097) == 8) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_wad3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 76), 0, 87), 1, 65), 2, 68), 3, 51), 4, 2), 8, 12), 12, 12), 24, 67), 28, 79), 29, 75), 44, 12), 56, 67), 60, 66), 61, 127), 62, 68), 76));

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, 1), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1463895091);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
