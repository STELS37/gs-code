// Pure-GS zero-libc equivalent for src/selfhost/bootstrap-targets.mjs
// Reads integration/selfhost-registry-gs/bootstrap-targets.tsv (or --targets <path>)
// directly via Linux syscalls. Zero libc, zero node, zero python, zero .c.
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 0, 0);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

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
  let z =
    buf_set_byte(b, off, v & 255) +
    buf_set_byte(b, off + 1, (v >> 8) & 255) +
    buf_set_byte(b, off + 2, (v >> 16) & 255) +
    buf_set_byte(b, off + 3, (v >> 24) & 255) +
    buf_set_byte(b, off + 4, (v >> 32) & 255) +
    buf_set_byte(b, off + 5, (v >> 40) & 255) +
    buf_set_byte(b, off + 6, (v >> 48) & 255) +
    buf_set_byte(b, off + 7, (v >> 56) & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_pool_0(b:int) -> int =
  (buf_set_byte(b, 793600, 105) + buf_set_byte(b, 793601, 110) + buf_set_byte(b, 793602, 116) + buf_set_byte(b, 793603, 101) + buf_set_byte(b, 793604, 103) + buf_set_byte(b, 793605, 114) + buf_set_byte(b, 793606, 97) + buf_set_byte(b, 793607, 116) + buf_set_byte(b, 793608, 105) + buf_set_byte(b, 793609, 111) + buf_set_byte(b, 793610, 110) + buf_set_byte(b, 793611, 47) + buf_set_byte(b, 793612, 115) + buf_set_byte(b, 793613, 101) + buf_set_byte(b, 793614, 108) + buf_set_byte(b, 793615, 102) + buf_set_byte(b, 793616, 104) + buf_set_byte(b, 793617, 111) + buf_set_byte(b, 793618, 115) + buf_set_byte(b, 793619, 116) + buf_set_byte(b, 793620, 45) + buf_set_byte(b, 793621, 114) + buf_set_byte(b, 793622, 101) + buf_set_byte(b, 793623, 103) + buf_set_byte(b, 793624, 105) + buf_set_byte(b, 793625, 115) + buf_set_byte(b, 793626, 116) + buf_set_byte(b, 793627, 114) + buf_set_byte(b, 793628, 121) + buf_set_byte(b, 793629, 45) + buf_set_byte(b, 793630, 103) + buf_set_byte(b, 793631, 115) + buf_set_byte(b, 793632, 47) + buf_set_byte(b, 793633, 98) + buf_set_byte(b, 793634, 111) + buf_set_byte(b, 793635, 111) + buf_set_byte(b, 793636, 116) + buf_set_byte(b, 793637, 115) + buf_set_byte(b, 793638, 116) + buf_set_byte(b, 793639, 114) + buf_set_byte(b, 793640, 97) + buf_set_byte(b, 793641, 112) + buf_set_byte(b, 793642, 45) + buf_set_byte(b, 793643, 116) + buf_set_byte(b, 793644, 97) + buf_set_byte(b, 793645, 114) + buf_set_byte(b, 793646, 103) + buf_set_byte(b, 793647, 101) + buf_set_byte(b, 793648, 116) + buf_set_byte(b, 793649, 115) + buf_set_byte(b, 793650, 46) + buf_set_byte(b, 793651, 116) + buf_set_byte(b, 793652, 115) + buf_set_byte(b, 793653, 118) + buf_set_byte(b, 793654, 0) + buf_set_byte(b, 793656, 45) + buf_set_byte(b, 793657, 45) + buf_set_byte(b, 793658, 116) + buf_set_byte(b, 793659, 97) + buf_set_byte(b, 793660, 114) + buf_set_byte(b, 793661, 103) + buf_set_byte(b, 793662, 101) + buf_set_byte(b, 793663, 116) + buf_set_byte(b, 793664, 115) + buf_set_byte(b, 793665, 0) + buf_set_byte(b, 793672, 99) + buf_set_byte(b, 793673, 111) + buf_set_byte(b, 793674, 117) + buf_set_byte(b, 793675, 110) + buf_set_byte(b, 793676, 116) + buf_set_byte(b, 793677, 0) + buf_set_byte(b, 793680, 108) + buf_set_byte(b, 793681, 105) + buf_set_byte(b, 793682, 115) + buf_set_byte(b, 793683, 116) + buf_set_byte(b, 793684, 0) + buf_set_byte(b, 793688, 108) + buf_set_byte(b, 793689, 111) + buf_set_byte(b, 793690, 111) + buf_set_byte(b, 793691, 107)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  (buf_set_byte(b, 793692, 117) + buf_set_byte(b, 793693, 112) + buf_set_byte(b, 793694, 0) + buf_set_byte(b, 793696, 102) + buf_set_byte(b, 793697, 105) + buf_set_byte(b, 793698, 108) + buf_set_byte(b, 793699, 116) + buf_set_byte(b, 793700, 101) + buf_set_byte(b, 793701, 114) + buf_set_byte(b, 793702, 45) + buf_set_byte(b, 793703, 116) + buf_set_byte(b, 793704, 97) + buf_set_byte(b, 793705, 114) + buf_set_byte(b, 793706, 103) + buf_set_byte(b, 793707, 101) + buf_set_byte(b, 793708, 116) + buf_set_byte(b, 793709, 0) + buf_set_byte(b, 793712, 114) + buf_set_byte(b, 793713, 101) + buf_set_byte(b, 793714, 99) + buf_set_byte(b, 793715, 111) + buf_set_byte(b, 793716, 114) + buf_set_byte(b, 793717, 100) + buf_set_byte(b, 793718, 45) + buf_set_byte(b, 793719, 119) + buf_set_byte(b, 793720, 105) + buf_set_byte(b, 793721, 100) + buf_set_byte(b, 793722, 116) + buf_set_byte(b, 793723, 104) + buf_set_byte(b, 793724, 0) + buf_set_byte(b, 793728, 118) + buf_set_byte(b, 793729, 97) + buf_set_byte(b, 793730, 108) + buf_set_byte(b, 793731, 105) + buf_set_byte(b, 793732, 100) + buf_set_byte(b, 793733, 97) + buf_set_byte(b, 793734, 116) + buf_set_byte(b, 793735, 101) + buf_set_byte(b, 793736, 45) + buf_set_byte(b, 793737, 115) + buf_set_byte(b, 793738, 116) + buf_set_byte(b, 793739, 111) + buf_set_byte(b, 793740, 114) + buf_set_byte(b, 793741, 97) + buf_set_byte(b, 793742, 103) + buf_set_byte(b, 793743, 101) + buf_set_byte(b, 793744, 45) + buf_set_byte(b, 793745, 119) + buf_set_byte(b, 793746, 105) + buf_set_byte(b, 793747, 100) + buf_set_byte(b, 793748, 116) + buf_set_byte(b, 793749, 104) + buf_set_byte(b, 793750, 0) + buf_set_byte(b, 793752, 115) + buf_set_byte(b, 793753, 116) + buf_set_byte(b, 793754, 97) + buf_set_byte(b, 793755, 116) + buf_set_byte(b, 793756, 115) + buf_set_byte(b, 793757, 0) + buf_set_byte(b, 793760, 106) + buf_set_byte(b, 793761, 97) + buf_set_byte(b, 793762, 118) + buf_set_byte(b, 793763, 97) + buf_set_byte(b, 793764, 115) + buf_set_byte(b, 793765, 99) + buf_set_byte(b, 793766, 114) + buf_set_byte(b, 793767, 105) + buf_set_byte(b, 793768, 112) + buf_set_byte(b, 793769, 116) + buf_set_byte(b, 793770, 0) + buf_set_byte(b, 793776, 114) + buf_set_byte(b, 793777, 101) + buf_set_byte(b, 793778, 99) + buf_set_byte(b, 793779, 111) + buf_set_byte(b, 793780, 114) + buf_set_byte(b, 793781, 100) + buf_set_byte(b, 793782, 45) + buf_set_byte(b, 793783, 98) + buf_set_byte(b, 793784, 117) + buf_set_byte(b, 793785, 102)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  (buf_set_byte(b, 793786, 102) + buf_set_byte(b, 793787, 101) + buf_set_byte(b, 793788, 114) + buf_set_byte(b, 793789, 0) + buf_set_byte(b, 793792, 108) + buf_set_byte(b, 793793, 105) + buf_set_byte(b, 793794, 110) + buf_set_byte(b, 793795, 117) + buf_set_byte(b, 793796, 120) + buf_set_byte(b, 793797, 45) + buf_set_byte(b, 793798, 105) + buf_set_byte(b, 793799, 109) + buf_set_byte(b, 793800, 97) + buf_set_byte(b, 793801, 103) + buf_set_byte(b, 793802, 101) + buf_set_byte(b, 793803, 0) + buf_set_byte(b, 793808, 108) + buf_set_byte(b, 793809, 105) + buf_set_byte(b, 793810, 110) + buf_set_byte(b, 793811, 117) + buf_set_byte(b, 793812, 120) + buf_set_byte(b, 793813, 45) + buf_set_byte(b, 793814, 114) + buf_set_byte(b, 793815, 101) + buf_set_byte(b, 793816, 99) + buf_set_byte(b, 793817, 101) + buf_set_byte(b, 793818, 105) + buf_set_byte(b, 793819, 112) + buf_set_byte(b, 793820, 116) + buf_set_byte(b, 793821, 0) + buf_set_byte(b, 793824, 102) + buf_set_byte(b, 793825, 114) + buf_set_byte(b, 793826, 111) + buf_set_byte(b, 793827, 110) + buf_set_byte(b, 793828, 116) + buf_set_byte(b, 793829, 101) + buf_set_byte(b, 793830, 110) + buf_set_byte(b, 793831, 100) + buf_set_byte(b, 793832, 45) + buf_set_byte(b, 793833, 105) + buf_set_byte(b, 793834, 109) + buf_set_byte(b, 793835, 97) + buf_set_byte(b, 793836, 103) + buf_set_byte(b, 793837, 101) + buf_set_byte(b, 793838, 0) + buf_set_byte(b, 793840, 102) + buf_set_byte(b, 793841, 114) + buf_set_byte(b, 793842, 111) + buf_set_byte(b, 793843, 110) + buf_set_byte(b, 793844, 116) + buf_set_byte(b, 793845, 101) + buf_set_byte(b, 793846, 110) + buf_set_byte(b, 793847, 100) + buf_set_byte(b, 793848, 45) + buf_set_byte(b, 793849, 114) + buf_set_byte(b, 793850, 101) + buf_set_byte(b, 793851, 99) + buf_set_byte(b, 793852, 101) + buf_set_byte(b, 793853, 105) + buf_set_byte(b, 793854, 112) + buf_set_byte(b, 793855, 116) + buf_set_byte(b, 793856, 0) + buf_set_byte(b, 793864, 119) + buf_set_byte(b, 793865, 111) + buf_set_byte(b, 793866, 114) + buf_set_byte(b, 793867, 100) + buf_set_byte(b, 793868, 45) + buf_set_byte(b, 793869, 116) + buf_set_byte(b, 793870, 97) + buf_set_byte(b, 793871, 98) + buf_set_byte(b, 793872, 108) + buf_set_byte(b, 793873, 101) + buf_set_byte(b, 793874, 0) + buf_set_byte(b, 793880, 112) + buf_set_byte(b, 793881, 121) + buf_set_byte(b, 793882, 116) + buf_set_byte(b, 793883, 104) + buf_set_byte(b, 793884, 111) + buf_set_byte(b, 793885, 110) + buf_set_byte(b, 793886, 0)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_3(b:int) -> int =
  (buf_set_byte(b, 793888, 117) + buf_set_byte(b, 793889, 56) + buf_set_byte(b, 793890, 0) + buf_set_byte(b, 793896, 117) + buf_set_byte(b, 793897, 49) + buf_set_byte(b, 793898, 54) + buf_set_byte(b, 793899, 0) + buf_set_byte(b, 793904, 115) + buf_set_byte(b, 793905, 51) + buf_set_byte(b, 793906, 50) + buf_set_byte(b, 793907, 0) + buf_set_byte(b, 793912, 117) + buf_set_byte(b, 793913, 51) + buf_set_byte(b, 793914, 50) + buf_set_byte(b, 793915, 0) + buf_set_byte(b, 793920, 115) + buf_set_byte(b, 793921, 97) + buf_set_byte(b, 793922, 102) + buf_set_byte(b, 793923, 101) + buf_set_byte(b, 793924, 54) + buf_set_byte(b, 793925, 52) + buf_set_byte(b, 793926, 0) + buf_set_byte(b, 793928, 52) + buf_set_byte(b, 793929, 0) + buf_set_byte(b, 793936, 56) + buf_set_byte(b, 793937, 0) + buf_set_byte(b, 793944, 123) + buf_set_byte(b, 793945, 34) + buf_set_byte(b, 793946, 101) + buf_set_byte(b, 793947, 114) + buf_set_byte(b, 793948, 114) + buf_set_byte(b, 793949, 111) + buf_set_byte(b, 793950, 114) + buf_set_byte(b, 793951, 34) + buf_set_byte(b, 793952, 58) + buf_set_byte(b, 793953, 34) + buf_set_byte(b, 793954, 85) + buf_set_byte(b, 793955, 115) + buf_set_byte(b, 793956, 97) + buf_set_byte(b, 793957, 103) + buf_set_byte(b, 793958, 101) + buf_set_byte(b, 793959, 58) + buf_set_byte(b, 793960, 32) + buf_set_byte(b, 793961, 103) + buf_set_byte(b, 793962, 115) + buf_set_byte(b, 793963, 95) + buf_set_byte(b, 793964, 98) + buf_set_byte(b, 793965, 111) + buf_set_byte(b, 793966, 111) + buf_set_byte(b, 793967, 116) + buf_set_byte(b, 793968, 115) + buf_set_byte(b, 793969, 116) + buf_set_byte(b, 793970, 114) + buf_set_byte(b, 793971, 97) + buf_set_byte(b, 793972, 112) + buf_set_byte(b, 793973, 95) + buf_set_byte(b, 793974, 116) + buf_set_byte(b, 793975, 97) + buf_set_byte(b, 793976, 114) + buf_set_byte(b, 793977, 103) + buf_set_byte(b, 793978, 101) + buf_set_byte(b, 793979, 116) + buf_set_byte(b, 793980, 115) + buf_set_byte(b, 793981, 46) + buf_set_byte(b, 793982, 101) + buf_set_byte(b, 793983, 108) + buf_set_byte(b, 793984, 102) + buf_set_byte(b, 793985, 32) + buf_set_byte(b, 793986, 91) + buf_set_byte(b, 793987, 45) + buf_set_byte(b, 793988, 45) + buf_set_byte(b, 793989, 116) + buf_set_byte(b, 793990, 97) + buf_set_byte(b, 793991, 114) + buf_set_byte(b, 793992, 103) + buf_set_byte(b, 793993, 101) + buf_set_byte(b, 793994, 116) + buf_set_byte(b, 793995, 115) + buf_set_byte(b, 793996, 32) + buf_set_byte(b, 793997, 60)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_4(b:int) -> int =
  (buf_set_byte(b, 793998, 112) + buf_set_byte(b, 793999, 97) + buf_set_byte(b, 794000, 116) + buf_set_byte(b, 794001, 104) + buf_set_byte(b, 794002, 62) + buf_set_byte(b, 794003, 93) + buf_set_byte(b, 794004, 32) + buf_set_byte(b, 794005, 99) + buf_set_byte(b, 794006, 111) + buf_set_byte(b, 794007, 117) + buf_set_byte(b, 794008, 110) + buf_set_byte(b, 794009, 116) + buf_set_byte(b, 794010, 124) + buf_set_byte(b, 794011, 108) + buf_set_byte(b, 794012, 105) + buf_set_byte(b, 794013, 115) + buf_set_byte(b, 794014, 116) + buf_set_byte(b, 794015, 124) + buf_set_byte(b, 794016, 108) + buf_set_byte(b, 794017, 111) + buf_set_byte(b, 794018, 111) + buf_set_byte(b, 794019, 107) + buf_set_byte(b, 794020, 117) + buf_set_byte(b, 794021, 112) + buf_set_byte(b, 794022, 32) + buf_set_byte(b, 794023, 60) + buf_set_byte(b, 794024, 113) + buf_set_byte(b, 794025, 62) + buf_set_byte(b, 794026, 124) + buf_set_byte(b, 794027, 102) + buf_set_byte(b, 794028, 105) + buf_set_byte(b, 794029, 108) + buf_set_byte(b, 794030, 116) + buf_set_byte(b, 794031, 101) + buf_set_byte(b, 794032, 114) + buf_set_byte(b, 794033, 45) + buf_set_byte(b, 794034, 116) + buf_set_byte(b, 794035, 97) + buf_set_byte(b, 794036, 114) + buf_set_byte(b, 794037, 103) + buf_set_byte(b, 794038, 101) + buf_set_byte(b, 794039, 116) + buf_set_byte(b, 794040, 32) + buf_set_byte(b, 794041, 60) + buf_set_byte(b, 794042, 116) + buf_set_byte(b, 794043, 62) + buf_set_byte(b, 794044, 124) + buf_set_byte(b, 794045, 114) + buf_set_byte(b, 794046, 101) + buf_set_byte(b, 794047, 99) + buf_set_byte(b, 794048, 111) + buf_set_byte(b, 794049, 114) + buf_set_byte(b, 794050, 100) + buf_set_byte(b, 794051, 45) + buf_set_byte(b, 794052, 119) + buf_set_byte(b, 794053, 105) + buf_set_byte(b, 794054, 100) + buf_set_byte(b, 794055, 116) + buf_set_byte(b, 794056, 104) + buf_set_byte(b, 794057, 32) + buf_set_byte(b, 794058, 60) + buf_set_byte(b, 794059, 107) + buf_set_byte(b, 794060, 62) + buf_set_byte(b, 794061, 124) + buf_set_byte(b, 794062, 118) + buf_set_byte(b, 794063, 97) + buf_set_byte(b, 794064, 108) + buf_set_byte(b, 794065, 105) + buf_set_byte(b, 794066, 100) + buf_set_byte(b, 794067, 97) + buf_set_byte(b, 794068, 116) + buf_set_byte(b, 794069, 101) + buf_set_byte(b, 794070, 45) + buf_set_byte(b, 794071, 115) + buf_set_byte(b, 794072, 116) + buf_set_byte(b, 794073, 111) + buf_set_byte(b, 794074, 114) + buf_set_byte(b, 794075, 97) + buf_set_byte(b, 794076, 103) + buf_set_byte(b, 794077, 101)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_5(b:int) -> int =
  (buf_set_byte(b, 794078, 45) + buf_set_byte(b, 794079, 119) + buf_set_byte(b, 794080, 105) + buf_set_byte(b, 794081, 100) + buf_set_byte(b, 794082, 116) + buf_set_byte(b, 794083, 104) + buf_set_byte(b, 794084, 32) + buf_set_byte(b, 794085, 60) + buf_set_byte(b, 794086, 52) + buf_set_byte(b, 794087, 124) + buf_set_byte(b, 794088, 56) + buf_set_byte(b, 794089, 62) + buf_set_byte(b, 794090, 124) + buf_set_byte(b, 794091, 115) + buf_set_byte(b, 794092, 116) + buf_set_byte(b, 794093, 97) + buf_set_byte(b, 794094, 116) + buf_set_byte(b, 794095, 115) + buf_set_byte(b, 794096, 34) + buf_set_byte(b, 794097, 125) + buf_set_byte(b, 794098, 10) + buf_set_byte(b, 794099, 0) + buf_set_byte(b, 794104, 123) + buf_set_byte(b, 794105, 34) + buf_set_byte(b, 794106, 101) + buf_set_byte(b, 794107, 114) + buf_set_byte(b, 794108, 114) + buf_set_byte(b, 794109, 111) + buf_set_byte(b, 794110, 114) + buf_set_byte(b, 794111, 34) + buf_set_byte(b, 794112, 58) + buf_set_byte(b, 794113, 34) + buf_set_byte(b, 794114, 70) + buf_set_byte(b, 794115, 97) + buf_set_byte(b, 794116, 105) + buf_set_byte(b, 794117, 108) + buf_set_byte(b, 794118, 101) + buf_set_byte(b, 794119, 100) + buf_set_byte(b, 794120, 32) + buf_set_byte(b, 794121, 116) + buf_set_byte(b, 794122, 111) + buf_set_byte(b, 794123, 32) + buf_set_byte(b, 794124, 111) + buf_set_byte(b, 794125, 112) + buf_set_byte(b, 794126, 101) + buf_set_byte(b, 794127, 110) + buf_set_byte(b, 794128, 32) + buf_set_byte(b, 794129, 116) + buf_set_byte(b, 794130, 97) + buf_set_byte(b, 794131, 114) + buf_set_byte(b, 794132, 103) + buf_set_byte(b, 794133, 101) + buf_set_byte(b, 794134, 116) + buf_set_byte(b, 794135, 115) + buf_set_byte(b, 794136, 32) + buf_set_byte(b, 794137, 84) + buf_set_byte(b, 794138, 83) + buf_set_byte(b, 794139, 86) + buf_set_byte(b, 794140, 34) + buf_set_byte(b, 794141, 125) + buf_set_byte(b, 794142, 10) + buf_set_byte(b, 794143, 0) + buf_set_byte(b, 794144, 123) + buf_set_byte(b, 794145, 34) + buf_set_byte(b, 794146, 101) + buf_set_byte(b, 794147, 114) + buf_set_byte(b, 794148, 114) + buf_set_byte(b, 794149, 111) + buf_set_byte(b, 794150, 114) + buf_set_byte(b, 794151, 34) + buf_set_byte(b, 794152, 58) + buf_set_byte(b, 794153, 34) + buf_set_byte(b, 794154, 84) + buf_set_byte(b, 794155, 97) + buf_set_byte(b, 794156, 114) + buf_set_byte(b, 794157, 103) + buf_set_byte(b, 794158, 101) + buf_set_byte(b, 794159, 116) + buf_set_byte(b, 794160, 32) + buf_set_byte(b, 794161, 110)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_6(b:int) -> int =
  (buf_set_byte(b, 794162, 111) + buf_set_byte(b, 794163, 116) + buf_set_byte(b, 794164, 32) + buf_set_byte(b, 794165, 102) + buf_set_byte(b, 794166, 111) + buf_set_byte(b, 794167, 117) + buf_set_byte(b, 794168, 110) + buf_set_byte(b, 794169, 100) + buf_set_byte(b, 794170, 34) + buf_set_byte(b, 794171, 125) + buf_set_byte(b, 794172, 10) + buf_set_byte(b, 794173, 0) + buf_set_byte(b, 794176, 123) + buf_set_byte(b, 794177, 34) + buf_set_byte(b, 794178, 101) + buf_set_byte(b, 794179, 114) + buf_set_byte(b, 794180, 114) + buf_set_byte(b, 794181, 111) + buf_set_byte(b, 794182, 114) + buf_set_byte(b, 794183, 34) + buf_set_byte(b, 794184, 58) + buf_set_byte(b, 794185, 34) + buf_set_byte(b, 794186, 76) + buf_set_byte(b, 794187, 101) + buf_set_byte(b, 794188, 103) + buf_set_byte(b, 794189, 97) + buf_set_byte(b, 794190, 99) + buf_set_byte(b, 794191, 121) + buf_set_byte(b, 794192, 32) + buf_set_byte(b, 794193, 80) + buf_set_byte(b, 794194, 121) + buf_set_byte(b, 794195, 116) + buf_set_byte(b, 794196, 104) + buf_set_byte(b, 794197, 111) + buf_set_byte(b, 794198, 110) + buf_set_byte(b, 794199, 32) + buf_set_byte(b, 794200, 116) + buf_set_byte(b, 794201, 97) + buf_set_byte(b, 794202, 114) + buf_set_byte(b, 794203, 103) + buf_set_byte(b, 794204, 101) + buf_set_byte(b, 794205, 116) + buf_set_byte(b, 794206, 32) + buf_set_byte(b, 794207, 114) + buf_set_byte(b, 794208, 101) + buf_set_byte(b, 794209, 116) + buf_set_byte(b, 794210, 105) + buf_set_byte(b, 794211, 114) + buf_set_byte(b, 794212, 101) + buf_set_byte(b, 794213, 100) + buf_set_byte(b, 794214, 59) + buf_set_byte(b, 794215, 32) + buf_set_byte(b, 794216, 117) + buf_set_byte(b, 794217, 115) + buf_set_byte(b, 794218, 101) + buf_set_byte(b, 794219, 32) + buf_set_byte(b, 794220, 112) + buf_set_byte(b, 794221, 117) + buf_set_byte(b, 794222, 114) + buf_set_byte(b, 794223, 101) + buf_set_byte(b, 794224, 45) + buf_set_byte(b, 794225, 71) + buf_set_byte(b, 794226, 83) + buf_set_byte(b, 794227, 32) + buf_set_byte(b, 794228, 115) + buf_set_byte(b, 794229, 101) + buf_set_byte(b, 794230, 108) + buf_set_byte(b, 794231, 102) + buf_set_byte(b, 794232, 104) + buf_set_byte(b, 794233, 111) + buf_set_byte(b, 794234, 115) + buf_set_byte(b, 794235, 116) + buf_set_byte(b, 794236, 45) + buf_set_byte(b, 794237, 112) + buf_set_byte(b, 794238, 117) + buf_set_byte(b, 794239, 114) + buf_set_byte(b, 794240, 101) + buf_set_byte(b, 794241, 45) + buf_set_byte(b, 794242, 103) + buf_set_byte(b, 794243, 115)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_7(b:int) -> int =
  (buf_set_byte(b, 794244, 47) + buf_set_byte(b, 794245, 115) + buf_set_byte(b, 794246, 117) + buf_set_byte(b, 794247, 98) + buf_set_byte(b, 794248, 115) + buf_set_byte(b, 794249, 121) + buf_set_byte(b, 794250, 115) + buf_set_byte(b, 794251, 116) + buf_set_byte(b, 794252, 101) + buf_set_byte(b, 794253, 109) + buf_set_byte(b, 794254, 115) + buf_set_byte(b, 794255, 32) + buf_set_byte(b, 794256, 69) + buf_set_byte(b, 794257, 76) + buf_set_byte(b, 794258, 70) + buf_set_byte(b, 794259, 54) + buf_set_byte(b, 794260, 52) + buf_set_byte(b, 794261, 32) + buf_set_byte(b, 794262, 98) + buf_set_byte(b, 794263, 105) + buf_set_byte(b, 794264, 110) + buf_set_byte(b, 794265, 97) + buf_set_byte(b, 794266, 114) + buf_set_byte(b, 794267, 105) + buf_set_byte(b, 794268, 101) + buf_set_byte(b, 794269, 115) + buf_set_byte(b, 794270, 34) + buf_set_byte(b, 794271, 125) + buf_set_byte(b, 794272, 10) + buf_set_byte(b, 794273, 0) + buf_set_byte(b, 794280, 123) + buf_set_byte(b, 794281, 34) + buf_set_byte(b, 794282, 101) + buf_set_byte(b, 794283, 114) + buf_set_byte(b, 794284, 114) + buf_set_byte(b, 794285, 111) + buf_set_byte(b, 794286, 114) + buf_set_byte(b, 794287, 34) + buf_set_byte(b, 794288, 58) + buf_set_byte(b, 794289, 34) + buf_set_byte(b, 794290, 85) + buf_set_byte(b, 794291, 110) + buf_set_byte(b, 794292, 107) + buf_set_byte(b, 794293, 110) + buf_set_byte(b, 794294, 111) + buf_set_byte(b, 794295, 119) + buf_set_byte(b, 794296, 110) + buf_set_byte(b, 794297, 32) + buf_set_byte(b, 794298, 98) + buf_set_byte(b, 794299, 111) + buf_set_byte(b, 794300, 111) + buf_set_byte(b, 794301, 116) + buf_set_byte(b, 794302, 115) + buf_set_byte(b, 794303, 116) + buf_set_byte(b, 794304, 114) + buf_set_byte(b, 794305, 97) + buf_set_byte(b, 794306, 112) + buf_set_byte(b, 794307, 32) + buf_set_byte(b, 794308, 116) + buf_set_byte(b, 794309, 97) + buf_set_byte(b, 794310, 114) + buf_set_byte(b, 794311, 103) + buf_set_byte(b, 794312, 101) + buf_set_byte(b, 794313, 116) + buf_set_byte(b, 794314, 32) + buf_set_byte(b, 794315, 107) + buf_set_byte(b, 794316, 105) + buf_set_byte(b, 794317, 110) + buf_set_byte(b, 794318, 100) + buf_set_byte(b, 794319, 34) + buf_set_byte(b, 794320, 125) + buf_set_byte(b, 794321, 10) + buf_set_byte(b, 794322, 0) + buf_set_byte(b, 794328, 123) + buf_set_byte(b, 794329, 34) + buf_set_byte(b, 794330, 101) + buf_set_byte(b, 794331, 114) + buf_set_byte(b, 794332, 114) + buf_set_byte(b, 794333, 111) + buf_set_byte(b, 794334, 114)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_8(b:int) -> int =
  (buf_set_byte(b, 794335, 34) + buf_set_byte(b, 794336, 58) + buf_set_byte(b, 794337, 34) + buf_set_byte(b, 794338, 85) + buf_set_byte(b, 794339, 110) + buf_set_byte(b, 794340, 107) + buf_set_byte(b, 794341, 110) + buf_set_byte(b, 794342, 111) + buf_set_byte(b, 794343, 119) + buf_set_byte(b, 794344, 110) + buf_set_byte(b, 794345, 32) + buf_set_byte(b, 794346, 98) + buf_set_byte(b, 794347, 111) + buf_set_byte(b, 794348, 111) + buf_set_byte(b, 794349, 116) + buf_set_byte(b, 794350, 115) + buf_set_byte(b, 794351, 116) + buf_set_byte(b, 794352, 114) + buf_set_byte(b, 794353, 97) + buf_set_byte(b, 794354, 112) + buf_set_byte(b, 794355, 32) + buf_set_byte(b, 794356, 114) + buf_set_byte(b, 794357, 101) + buf_set_byte(b, 794358, 99) + buf_set_byte(b, 794359, 111) + buf_set_byte(b, 794360, 114) + buf_set_byte(b, 794361, 100) + buf_set_byte(b, 794362, 32) + buf_set_byte(b, 794363, 114) + buf_set_byte(b, 794364, 101) + buf_set_byte(b, 794365, 112) + buf_set_byte(b, 794366, 114) + buf_set_byte(b, 794367, 101) + buf_set_byte(b, 794368, 115) + buf_set_byte(b, 794369, 101) + buf_set_byte(b, 794370, 110) + buf_set_byte(b, 794371, 116) + buf_set_byte(b, 794372, 97) + buf_set_byte(b, 794373, 116) + buf_set_byte(b, 794374, 105) + buf_set_byte(b, 794375, 111) + buf_set_byte(b, 794376, 110) + buf_set_byte(b, 794377, 34) + buf_set_byte(b, 794378, 125) + buf_set_byte(b, 794379, 10) + buf_set_byte(b, 794380, 0) + buf_set_byte(b, 794384, 123) + buf_set_byte(b, 794385, 34) + buf_set_byte(b, 794386, 101) + buf_set_byte(b, 794387, 114) + buf_set_byte(b, 794388, 114) + buf_set_byte(b, 794389, 111) + buf_set_byte(b, 794390, 114) + buf_set_byte(b, 794391, 34) + buf_set_byte(b, 794392, 58) + buf_set_byte(b, 794393, 34) + buf_set_byte(b, 794394, 85) + buf_set_byte(b, 794395, 110) + buf_set_byte(b, 794396, 107) + buf_set_byte(b, 794397, 110) + buf_set_byte(b, 794398, 111) + buf_set_byte(b, 794399, 119) + buf_set_byte(b, 794400, 110) + buf_set_byte(b, 794401, 32) + buf_set_byte(b, 794402, 115) + buf_set_byte(b, 794403, 116) + buf_set_byte(b, 794404, 111) + buf_set_byte(b, 794405, 114) + buf_set_byte(b, 794406, 97) + buf_set_byte(b, 794407, 103) + buf_set_byte(b, 794408, 101) + buf_set_byte(b, 794409, 32) + buf_set_byte(b, 794410, 114) + buf_set_byte(b, 794411, 101) + buf_set_byte(b, 794412, 99) + buf_set_byte(b, 794413, 111) + buf_set_byte(b, 794414, 114) + buf_set_byte(b, 794415, 100) + buf_set_byte(b, 794416, 32) + buf_set_byte(b, 794417, 119)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_9(b:int) -> int =
  (buf_set_byte(b, 794418, 105) + buf_set_byte(b, 794419, 100) + buf_set_byte(b, 794420, 116) + buf_set_byte(b, 794421, 104) + buf_set_byte(b, 794422, 59) + buf_set_byte(b, 794423, 32) + buf_set_byte(b, 794424, 101) + buf_set_byte(b, 794425, 120) + buf_set_byte(b, 794426, 112) + buf_set_byte(b, 794427, 101) + buf_set_byte(b, 794428, 99) + buf_set_byte(b, 794429, 116) + buf_set_byte(b, 794430, 101) + buf_set_byte(b, 794431, 100) + buf_set_byte(b, 794432, 32) + buf_set_byte(b, 794433, 52) + buf_set_byte(b, 794434, 32) + buf_set_byte(b, 794435, 111) + buf_set_byte(b, 794436, 114) + buf_set_byte(b, 794437, 32) + buf_set_byte(b, 794438, 56) + buf_set_byte(b, 794439, 34) + buf_set_byte(b, 794440, 125) + buf_set_byte(b, 794441, 10) + buf_set_byte(b, 794442, 0) + buf_set_byte(b, 794448, 123) + buf_set_byte(b, 794449, 34) + buf_set_byte(b, 794450, 119) + buf_set_byte(b, 794451, 105) + buf_set_byte(b, 794452, 100) + buf_set_byte(b, 794453, 116) + buf_set_byte(b, 794454, 104) + buf_set_byte(b, 794455, 34) + buf_set_byte(b, 794456, 58) + buf_set_byte(b, 794457, 52) + buf_set_byte(b, 794458, 44) + buf_set_byte(b, 794459, 34) + buf_set_byte(b, 794460, 107) + buf_set_byte(b, 794461, 105) + buf_set_byte(b, 794462, 110) + buf_set_byte(b, 794463, 100) + buf_set_byte(b, 794464, 34) + buf_set_byte(b, 794465, 58) + buf_set_byte(b, 794466, 34) + buf_set_byte(b, 794467, 117) + buf_set_byte(b, 794468, 51) + buf_set_byte(b, 794469, 50) + buf_set_byte(b, 794470, 34) + buf_set_byte(b, 794471, 125) + buf_set_byte(b, 794472, 10) + buf_set_byte(b, 794473, 0) + buf_set_byte(b, 794480, 123) + buf_set_byte(b, 794481, 34) + buf_set_byte(b, 794482, 119) + buf_set_byte(b, 794483, 105) + buf_set_byte(b, 794484, 100) + buf_set_byte(b, 794485, 116) + buf_set_byte(b, 794486, 104) + buf_set_byte(b, 794487, 34) + buf_set_byte(b, 794488, 58) + buf_set_byte(b, 794489, 56) + buf_set_byte(b, 794490, 44) + buf_set_byte(b, 794491, 34) + buf_set_byte(b, 794492, 107) + buf_set_byte(b, 794493, 105) + buf_set_byte(b, 794494, 110) + buf_set_byte(b, 794495, 100) + buf_set_byte(b, 794496, 34) + buf_set_byte(b, 794497, 58) + buf_set_byte(b, 794498, 34) + buf_set_byte(b, 794499, 101) + buf_set_byte(b, 794500, 120) + buf_set_byte(b, 794501, 97) + buf_set_byte(b, 794502, 99) + buf_set_byte(b, 794503, 116) + buf_set_byte(b, 794504, 54) + buf_set_byte(b, 794505, 52) + buf_set_byte(b, 794506, 34) + buf_set_byte(b, 794507, 125) + buf_set_byte(b, 794508, 10)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_10(b:int) -> int =
  (buf_set_byte(b, 794509, 0) + buf_set_byte(b, 794512, 49) + buf_set_byte(b, 794513, 10) + buf_set_byte(b, 794514, 0) + buf_set_byte(b, 794520, 50) + buf_set_byte(b, 794521, 10) + buf_set_byte(b, 794522, 0) + buf_set_byte(b, 794528, 52) + buf_set_byte(b, 794529, 10) + buf_set_byte(b, 794530, 0) + buf_set_byte(b, 794536, 56) + buf_set_byte(b, 794537, 10) + buf_set_byte(b, 794538, 0) + buf_set_byte(b, 794544, 123) + buf_set_byte(b, 794545, 34) + buf_set_byte(b, 794546, 116) + buf_set_byte(b, 794547, 111) + buf_set_byte(b, 794548, 116) + buf_set_byte(b, 794549, 97) + buf_set_byte(b, 794550, 108) + buf_set_byte(b, 794551, 34) + buf_set_byte(b, 794552, 58) + buf_set_byte(b, 794553, 0) + buf_set_byte(b, 794560, 44) + buf_set_byte(b, 794561, 34) + buf_set_byte(b, 794562, 106) + buf_set_byte(b, 794563, 97) + buf_set_byte(b, 794564, 118) + buf_set_byte(b, 794565, 97) + buf_set_byte(b, 794566, 115) + buf_set_byte(b, 794567, 99) + buf_set_byte(b, 794568, 114) + buf_set_byte(b, 794569, 105) + buf_set_byte(b, 794570, 112) + buf_set_byte(b, 794571, 116) + buf_set_byte(b, 794572, 34) + buf_set_byte(b, 794573, 58) + buf_set_byte(b, 794574, 0) + buf_set_byte(b, 794576, 44) + buf_set_byte(b, 794577, 34) + buf_set_byte(b, 794578, 114) + buf_set_byte(b, 794579, 101) + buf_set_byte(b, 794580, 99) + buf_set_byte(b, 794581, 111) + buf_set_byte(b, 794582, 114) + buf_set_byte(b, 794583, 100) + buf_set_byte(b, 794584, 45) + buf_set_byte(b, 794585, 98) + buf_set_byte(b, 794586, 117) + buf_set_byte(b, 794587, 102) + buf_set_byte(b, 794588, 102) + buf_set_byte(b, 794589, 101) + buf_set_byte(b, 794590, 114) + buf_set_byte(b, 794591, 34) + buf_set_byte(b, 794592, 58) + buf_set_byte(b, 794593, 0) + buf_set_byte(b, 794600, 44) + buf_set_byte(b, 794601, 34) + buf_set_byte(b, 794602, 108) + buf_set_byte(b, 794603, 105) + buf_set_byte(b, 794604, 110) + buf_set_byte(b, 794605, 117) + buf_set_byte(b, 794606, 120) + buf_set_byte(b, 794607, 45) + buf_set_byte(b, 794608, 105) + buf_set_byte(b, 794609, 109) + buf_set_byte(b, 794610, 97) + buf_set_byte(b, 794611, 103) + buf_set_byte(b, 794612, 101) + buf_set_byte(b, 794613, 34) + buf_set_byte(b, 794614, 58) + buf_set_byte(b, 794615, 0) + buf_set_byte(b, 794616, 44) + buf_set_byte(b, 794617, 34) + buf_set_byte(b, 794618, 108) + buf_set_byte(b, 794619, 105) + buf_set_byte(b, 794620, 110) + buf_set_byte(b, 794621, 117) + buf_set_byte(b, 794622, 120) + buf_set_byte(b, 794623, 45)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_11(b:int) -> int =
  (buf_set_byte(b, 794624, 114) + buf_set_byte(b, 794625, 101) + buf_set_byte(b, 794626, 99) + buf_set_byte(b, 794627, 101) + buf_set_byte(b, 794628, 105) + buf_set_byte(b, 794629, 112) + buf_set_byte(b, 794630, 116) + buf_set_byte(b, 794631, 34) + buf_set_byte(b, 794632, 58) + buf_set_byte(b, 794633, 0) + buf_set_byte(b, 794640, 44) + buf_set_byte(b, 794641, 34) + buf_set_byte(b, 794642, 102) + buf_set_byte(b, 794643, 114) + buf_set_byte(b, 794644, 111) + buf_set_byte(b, 794645, 110) + buf_set_byte(b, 794646, 116) + buf_set_byte(b, 794647, 101) + buf_set_byte(b, 794648, 110) + buf_set_byte(b, 794649, 100) + buf_set_byte(b, 794650, 45) + buf_set_byte(b, 794651, 105) + buf_set_byte(b, 794652, 109) + buf_set_byte(b, 794653, 97) + buf_set_byte(b, 794654, 103) + buf_set_byte(b, 794655, 101) + buf_set_byte(b, 794656, 34) + buf_set_byte(b, 794657, 58) + buf_set_byte(b, 794658, 0) + buf_set_byte(b, 794664, 44) + buf_set_byte(b, 794665, 34) + buf_set_byte(b, 794666, 102) + buf_set_byte(b, 794667, 114) + buf_set_byte(b, 794668, 111) + buf_set_byte(b, 794669, 110) + buf_set_byte(b, 794670, 116) + buf_set_byte(b, 794671, 101) + buf_set_byte(b, 794672, 110) + buf_set_byte(b, 794673, 100) + buf_set_byte(b, 794674, 45) + buf_set_byte(b, 794675, 114) + buf_set_byte(b, 794676, 101) + buf_set_byte(b, 794677, 99) + buf_set_byte(b, 794678, 101) + buf_set_byte(b, 794679, 105) + buf_set_byte(b, 794680, 112) + buf_set_byte(b, 794681, 116) + buf_set_byte(b, 794682, 34) + buf_set_byte(b, 794683, 58) + buf_set_byte(b, 794684, 0) + buf_set_byte(b, 794688, 44) + buf_set_byte(b, 794689, 34) + buf_set_byte(b, 794690, 119) + buf_set_byte(b, 794691, 111) + buf_set_byte(b, 794692, 114) + buf_set_byte(b, 794693, 100) + buf_set_byte(b, 794694, 45) + buf_set_byte(b, 794695, 116) + buf_set_byte(b, 794696, 97) + buf_set_byte(b, 794697, 98) + buf_set_byte(b, 794698, 108) + buf_set_byte(b, 794699, 101) + buf_set_byte(b, 794700, 34) + buf_set_byte(b, 794701, 58) + buf_set_byte(b, 794702, 0) + buf_set_byte(b, 794704, 125) + buf_set_byte(b, 794705, 10) + buf_set_byte(b, 794706, 0)) != 999999999 ? b : b;


// Scalar slots starting at 802816:
// 802816: n_rows
// 802824: out_pos
// 802832: mlen (file length)
// 802840: done flag
// 802856: tmp_len
// 802864: tmp_a
// 802872: tmp_b
// 802880: cmp_a
// 802888: cmp_b
// 802896: cmp_res
// 802904: read_cap / fd
// 802912: parse_pos
// 802920: found_count
// 802928: stat_js
// 802936: stat_rb
// 802944: stat_li
// 802952: stat_lr
// 802960: stat_fi
// 802968: stat_fr
// 802976: stat_wt
// 802984: row_base helper
// 802992: done2 flag

effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 802864), i) in
    let z = buf_set_byte(b, rd64(b, 802872) + i, c) in
    c == 0 ? wr64(z != 999999999 ? b : b, 802840, 1) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn load_argv(b:int, idx:int, dst:int) -> int =
  let z0 = wr64(b, 802864, idx) in
  let z1 = wr64(z0, 802872, dst) in
  let z2 = wr64(z1, 802840, 0) in
  let z3 = iterate(step_load_argv, 1020, z2) in
  let z4 = buf_set_byte(z3, dst + 1020, 0) in
  z4 != 999999999 ? b : b;

effect(mmap)
fn step_cstr_len(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    buf_byte(b, rd64(b, 802864) + i) == 0 ? wr64(wr64(b, 802856, i), 802840, 1) : b
  );

effect(mmap)
fn cstr_len(b:int, off:int) -> int =
  let z0 = wr64(b, 802864, off) in
  let z1 = wr64(z0, 802840, 0) in
  let z2 = wr64(z1, 802856, 0) in
  let z3 = iterate(step_cstr_len, 1020, z2) in
  rd64(z3, 802856);

effect(mmap)
fn step_cstr_eq(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let c1 = buf_byte(b, rd64(b, 802880) + i) in
    let c2 = buf_byte(b, rd64(b, 802888) + i) in
    c1 != c2 ? wr64(wr64(b, 802896, 0), 802840, 1) : (
      c1 == 0 ? wr64(b, 802840, 1) : b
    )
  );

effect(mmap)
fn cstr_eq(b:int, a:int, c:int) -> int =
  let z0 = wr64(b, 802880, a) in
  let z1 = wr64(z0, 802888, c) in
  let z2 = wr64(z1, 802896, 1) in
  let z3 = wr64(z2, 802840, 0) in
  let z4 = iterate(step_cstr_eq, 1020, z3) in
  rd64(z4, 802896);

effect(mmap)
fn step_copy_cstr(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 802864) + i) in
    let z = buf_set_byte(b, rd64(b, 802872) + i, c) in
    c == 0 ? wr64(z != 999999999 ? b : b, 802840, 1) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int) -> int =
  let z0 = wr64(b, 802864, src) in
  let z1 = wr64(z0, 802872, dst) in
  let z2 = wr64(z1, 802840, 0) in
  let z3 = iterate(step_copy_cstr, 1020, z2) in
  let z4 = buf_set_byte(z3, dst + 1020, 0) in
  z4 != 999999999 ? b : b;

effect(mmap)
fn step_slice_eq(b:int, i:int) -> int =
  rd64(b, 802992) != 0 ? b : (
    let ln = rd64(b, 802856) in
    i >= ln ? wr64(b, 802992, 1) : (
      buf_byte(b, rd64(b, 802880) + i) != buf_byte(b, rd64(b, 802888) + i)
        ? wr64(wr64(b, 802896, 0), 802992, 1)
        : b
    )
  );

effect(mmap)
fn slice_eq(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 : (
    let z0 = wr64(b, 802880, a) in
    let z1 = wr64(z0, 802888, c) in
    let z2 = wr64(z1, 802856, alen) in
    let z3 = wr64(z2, 802896, 1) in
    let z4 = wr64(z3, 802992, 0) in
    let z5 = iterate(step_slice_eq, alen, z4) in
    rd64(z5, 802896)
  );

effect(mmap)
fn step_out_copy(b:int, i:int) -> int =
  let op = rd64(b, 802824) in
  let ln = rd64(b, 802856) in
  i >= ln || op + i >= 262140 ? b : (
    let c = buf_byte(b, rd64(b, 802864) + i) in
    let z = buf_set_byte(b, 524288 + op + i, c) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn out_append_slice(b:int, src:int, ln:int) -> int =
  ln <= 0 ? b : (
    let op = rd64(b, 802824) in
    let z0 = wr64(b, 802864, src) in
    let z1 = wr64(z0, 802856, ln) in
    let z2 = iterate(step_out_copy, ln, z1) in
    let nlen = op + ln > 262140 ? 262140 : op + ln in
    wr64(z2, 802824, nlen)
  );

effect(mmap)
fn out_append_cstr(b:int, src:int) -> int =
  let ln = cstr_len(b, src) in
  out_append_slice(b, src, ln);

effect(mmap)
fn out_byte(b:int, c:int) -> int =
  let op = rd64(b, 802824) in
  op >= 262140 ? b : (
    let z = buf_set_byte(b, 524288 + op, c) in
    wr64(z != 999999999 ? b : b, 802824, op + 1)
  );

effect(mmap)
fn step_digits(b:int, i:int) -> int =
  let v = rd64(b, 802864) in
  v == 0 ? b : (
    let d = v % 10 in
    let z = buf_set_byte(b, 792500 + rd64(b, 802856), 48 + d) in
    let z1 = wr64(z != 999999999 ? b : b, 802864, v / 10) in
    wr64(z1, 802856, rd64(z1, 802856) + 1)
  );

effect(mmap)
fn step_emit_rev(b:int, i:int) -> int =
  let cnt = rd64(b, 802856) in
  i >= cnt ? b : out_byte(b, buf_byte(b, 792500 + (cnt - 1 - i)));

effect(mmap)
fn out_int(b:int, v:int) -> int =
  v == 0 ? out_byte(b, 48) : (
    let z0 = wr64(b, 802864, v) in
    let z1 = wr64(z0, 802856, 0) in
    let z2 = iterate(step_digits, 20, z1) in
    let cnt = rd64(z2, 802856) in
    iterate(step_emit_rev, cnt, z2)
  );

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 802824) in
  n <= 0 ? 0 : (let w = fx_write(1, b + 524288, n) in w < 0 ? 4 : 0);

// Read file into offset 0 up to 262140 bytes
effect(mmap, openat, read, close)
fn step_read_fd(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let fd = rd64(b, 802880) in
    let cur = rd64(b, 802896) in
    let rem = 262140 - cur in
    rem <= 0 ? wr64(b, 802840, 1) : (
      let chunk = rem > 32768 ? 32768 : rem in
      let n = fx_read(fd, b + cur, chunk) in
      n <= 0 ? wr64(b, 802840, 1) : wr64(b, 802896, cur + n)
    )
  );

effect(mmap, openat, read, close)
fn read_file_all(b:int, path_off:int) -> int =
  let fd = fx_open_ro(b + path_off) in
  fd < 0 ? (0 - 1) : (
    let z0 = wr64(b, 802880, fd) in
    let z1 = wr64(z0, 802896, 0) in
    let z2 = wr64(z1, 802840, 0) in
    let z3 = iterate(step_read_fd, 16, z2) in
    let _c = fx_close(fd) in
    let n = rd64(z3, 802896) in
    let _z = buf_set_byte(z3, n, 0) in
    _z != 999999999 ? n : n
  );

// Row layout at 262144 + idx * 96:
// +0:  line_start
// +8:  line_len (without trailing LF)
// +16: src_off
// +24: src_len
// +32: tgt_off
// +40: tgt_len
// +48: out_off
// +56: out_len
// +64: kind_off
// +72: kind_len
// +80: binary_val
// +88: ent_off (not needed beyond raw line)

effect(mmap)
fn step_find_nl(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let p = rd64(b, 802912) + i in
    let mlen = rd64(b, 802832) in
    p >= mlen ? wr64(wr64(b, 802856, mlen), 802840, 1) : (
      buf_byte(b, p) == 10 ? wr64(wr64(b, 802856, p), 802840, 1) : b
    )
  );

effect(mmap)
fn step_find_tab(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let p = rd64(b, 802864) + i in
    let endp = rd64(b, 802872) in
    p >= endp ? wr64(wr64(b, 802856, endp), 802840, 1) : (
      buf_byte(b, p) == 9 ? wr64(wr64(b, 802856, p), 802840, 1) : b
    )
  );

effect(mmap)
fn find_tab(b:int, start:int, endp:int) -> int =
  let z0 = wr64(b, 802864, start) in
  let z1 = wr64(z0, 802872, endp) in
  let z2 = wr64(z1, 802856, endp) in
  let z3 = wr64(z2, 802840, 0) in
  let z4 = iterate(step_find_tab, 1020, z3) in
  rd64(z4, 802856);

effect(mmap)
fn step_index_byte(b:int, _i:int) -> int =
  let mlen = rd64(b, 802832) in
  let cur = rd64(b, 802912) in
  cur >= mlen ? b : (
    let c = buf_byte(b, cur) in
    let z1 = wr64(b, 802912, cur + 1) in
    c != 10 ? z1 : (
      let start = rd64(z1, 802880) in
      let llen = cur - start in
      let z2 = wr64(z1, 802880, cur + 1) in
      llen <= 0 || buf_byte(z2, start) == 35 ? z2 : (
        let nr = rd64(z2, 802816) in
        nr >= 512 ? z2 : (
          let t1 = find_tab(z2, start, cur) in
          let t2 = find_tab(z2, t1 + 1, cur) in
          let t3 = find_tab(z2, t2 + 1, cur) in
          let t4 = find_tab(z2, t3 + 1, cur) in
          let rb = 262144 + nr * 96 in
          let r0 = wr64(z2, rb + 0, start) in
          let r1 = wr64(r0, rb + 8, llen) in
          let r2 = wr64(r1, rb + 16, start) in
          let r3 = wr64(r2, rb + 24, t1 - start) in
          let r4 = wr64(r3, rb + 32, t1 + 1) in
          let r5 = wr64(r4, rb + 40, t2 > t1 ? t2 - (t1 + 1) : 0) in
          let r6 = wr64(r5, rb + 48, t2 + 1) in
          let r7 = wr64(r6, rb + 56, t3 > t2 ? t3 - (t2 + 1) : 0) in
          let r8 = wr64(r7, rb + 64, t3 + 1) in
          let r9 = wr64(r8, rb + 72, t4 > t3 ? t4 - (t3 + 1) : 0) in
          wr64(r9, 802816, nr + 1)
        )
      )
    )
  );

effect(mmap)
fn index_targets(b:int, mlen:int) -> int =
  let z0 = wr64(b, 802832, mlen) in
  let z1 = wr64(z0, 802912, 0) in
  let z2 = wr64(z1, 802880, 0) in
  let z3 = wr64(z2, 802816, 0) in
  let z4 = iterate(step_index_byte, mlen, z3) in
  rd64(z4, 802816);

effect(mmap, write)
fn cmd_count(b:int) -> int =
  let z0 = wr64(b, 802824, 0) in
  let z1 = out_int(z0, rd64(z0, 802816)) in
  let z2 = out_byte(z1, 10) in
  flush_out(z2);

effect(mmap)
fn step_list(b:int, i:int) -> int =
  let nr = rd64(b, 802816) in
  i >= nr ? b : (
    let rb = 262144 + i * 96 in
    out_byte(out_append_slice(b, rd64(b, rb + 0), rd64(b, rb + 8)), 10)
  );

effect(mmap, write)
fn cmd_list(b:int) -> int =
  let z0 = wr64(b, 802824, 0) in
  let z1 = iterate(step_list, rd64(z0, 802816), z0) in
  flush_out(z1);

effect(mmap)
fn step_lookup(b:int, i:int) -> int =
  let nr = rd64(b, 802816) in
  i >= nr ? b : (
    let rb = 262144 + i * 96 in
    let qoff = rd64(b, 802984) in
    let qlen = cstr_len(b, qoff) in
    let m_src = slice_eq(b, rd64(b, rb + 16), rd64(b, rb + 24), qoff, qlen) in
    let m_out = slice_eq(b, rd64(b, rb + 48), rd64(b, rb + 56), qoff, qlen) in
    m_src != 0 || m_out != 0 ? (
      let z0 = wr64(b, 802920, rd64(b, 802920) + 1) in
      out_byte(out_append_slice(z0, rd64(z0, rb + 0), rd64(z0, rb + 8)), 10)
    ) : b
  );

effect(mmap, write)
fn cmd_lookup(b:int, qoff:int) -> int =
  let z0 = wr64(b, 802824, 0) in
  let z1 = wr64(z0, 802920, 0) in
  let z2 = wr64(z1, 802984, qoff) in
  let z3 = iterate(step_lookup, rd64(z2, 802816), z2) in
  rd64(z3, 802920) == 0 ? (
    let _w = fx_write(1, b + 794144, 29) in _w != 999999999 ? 1 : 1
  ) : flush_out(z3);

effect(mmap)
fn is_valid_target_kind(b:int, qoff:int) -> int =
  cstr_eq(b, qoff, 793760) != 0 ||
  cstr_eq(b, qoff, 793776) != 0 ||
  cstr_eq(b, qoff, 793792) != 0 ||
  cstr_eq(b, qoff, 793808) != 0 ||
  cstr_eq(b, qoff, 793824) != 0 ||
  cstr_eq(b, qoff, 793840) != 0 ||
  cstr_eq(b, qoff, 793864) != 0 ? 1 : 0;

effect(mmap)
fn step_filter(b:int, i:int) -> int =
  let nr = rd64(b, 802816) in
  i >= nr ? b : (
    let rb = 262144 + i * 96 in
    let qoff = rd64(b, 802984) in
    let qlen = cstr_len(b, qoff) in
    slice_eq(b, rd64(b, rb + 32), rd64(b, rb + 40), qoff, qlen) != 0 ? (
      let z0 = wr64(b, 802920, rd64(b, 802920) + 1) in
      out_byte(out_append_slice(z0, rd64(z0, rb + 0), rd64(z0, rb + 8)), 10)
    ) : b
  );

effect(mmap, write)
fn cmd_filter(b:int, qoff:int) -> int =
  cstr_eq(b, qoff, 793880) != 0 ? (
    let _w = fx_write(1, b + 794176, 97) in _w != 999999999 ? 2 : 2
  ) : (
    is_valid_target_kind(b, qoff) == 0 ? (
      let _w = fx_write(1, b + 794280, 42) in _w != 999999999 ? 2 : 2
    ) : (
      let z0 = wr64(b, 802824, 0) in
      let z1 = wr64(z0, 802920, 0) in
      let z2 = wr64(z1, 802984, qoff) in
      let z3 = iterate(step_filter, rd64(z2, 802816), z2) in
      flush_out(z3)
    )
  );

effect(mmap, write)
fn cmd_rwidth(b:int, qoff:int) -> int =
  cstr_eq(b, qoff, 793888) != 0 ? (let _w = fx_write(1, b + 794512, 2) in _w != 999999999 ? 0 : 0) :
  cstr_eq(b, qoff, 793896) != 0 ? (let _w = fx_write(1, b + 794520, 2) in _w != 999999999 ? 0 : 0) :
  cstr_eq(b, qoff, 793904) != 0 ? (let _w = fx_write(1, b + 794528, 2) in _w != 999999999 ? 0 : 0) :
  cstr_eq(b, qoff, 793912) != 0 ? (let _w = fx_write(1, b + 794528, 2) in _w != 999999999 ? 0 : 0) :
  cstr_eq(b, qoff, 793920) != 0 ? (let _w = fx_write(1, b + 794536, 2) in _w != 999999999 ? 0 : 0) :
  (let _w = fx_write(1, b + 794328, 52) in _w != 999999999 ? 2 : 2);

effect(mmap, write)
fn cmd_swidth(b:int, qoff:int) -> int =
  cstr_eq(b, qoff, 793928) != 0 ? (let _w = fx_write(1, b + 794448, 25) in _w != 999999999 ? 0 : 0) :
  cstr_eq(b, qoff, 793936) != 0 ? (let _w = fx_write(1, b + 794480, 29) in _w != 999999999 ? 0 : 0) :
  (let _w = fx_write(1, b + 794384, 58) in _w != 999999999 ? 2 : 2);

effect(mmap)
fn step_stats(b:int, i:int) -> int =
  let nr = rd64(b, 802816) in
  i >= nr ? b : (
    let rb = 262144 + i * 96 in
    let toff = rd64(b, rb + 32) in
    let tlen = rd64(b, rb + 40) in
    slice_eq(b, toff, tlen, 793760, 10) != 0 ? wr64(b, 802928, rd64(b, 802928) + 1) :
    slice_eq(b, toff, tlen, 793776, 13) != 0 ? wr64(b, 802936, rd64(b, 802936) + 1) :
    slice_eq(b, toff, tlen, 793792, 11) != 0 ? wr64(b, 802944, rd64(b, 802944) + 1) :
    slice_eq(b, toff, tlen, 793808, 13) != 0 ? wr64(b, 802952, rd64(b, 802952) + 1) :
    slice_eq(b, toff, tlen, 793824, 14) != 0 ? wr64(b, 802960, rd64(b, 802960) + 1) :
    slice_eq(b, toff, tlen, 793840, 16) != 0 ? wr64(b, 802968, rd64(b, 802968) + 1) :
    slice_eq(b, toff, tlen, 793864, 10) != 0 ? wr64(b, 802976, rd64(b, 802976) + 1) : b
  );

effect(mmap, write)
fn cmd_stats(b:int) -> int =
  let z0 = wr64(b, 802928, 0) in
  let z1 = wr64(z0, 802936, 0) in
  let z2 = wr64(z1, 802944, 0) in
  let z3 = wr64(z2, 802952, 0) in
  let z4 = wr64(z3, 802960, 0) in
  let z5 = wr64(z4, 802968, 0) in
  let z6 = wr64(z5, 802976, 0) in
  let z7 = wr64(z6, 802824, 0) in
  let z8 = iterate(step_stats, rd64(z7, 802816), z7) in
  let o0 = out_int(out_append_cstr(z8, 794544), rd64(z8, 802816)) in
  let o1 = out_int(out_append_cstr(o0, 794560), rd64(o0, 802928)) in
  let o2 = out_int(out_append_cstr(o1, 794576), rd64(o1, 802936)) in
  let o3 = out_int(out_append_cstr(o2, 794600), rd64(o2, 802944)) in
  let o4 = out_int(out_append_cstr(o3, 794616), rd64(o3, 802952)) in
  let o5 = out_int(out_append_cstr(o4, 794640), rd64(o4, 802960)) in
  let o6 = out_int(out_append_cstr(o5, 794664), rd64(o5, 802968)) in
  let o7 = out_int(out_append_cstr(o6, 794688), rd64(o6, 802976)) in
  let o8 = out_append_cstr(o7, 794704) in
  flush_out(o8);

effect(mmap, openat, read, write, close)
fn run_dispatch_file(b:int, argc:int, base:int) -> int =
  let mlen = read_file_all(b, 790528) in
  mlen < 0 ? (
    let _w = fx_write(1, b + 794104, 39) in _w != 999999999 ? 4 : 4
  ) : (
    let _nr = index_targets(b, mlen) in
    _nr < 0 ? 4 :
    cstr_eq(b, 786432, 793672) != 0 ? cmd_count(b) :
    cstr_eq(b, 786432, 793680) != 0 ? cmd_list(b) :
    cstr_eq(b, 786432, 793752) != 0 ? cmd_stats(b) :
    cstr_eq(b, 786432, 793688) != 0 ? (
      argc <= base + 1 ? (let _w = fx_write(1, b + 793944, 155) in _w != 999999999 ? 2 : 2) : (
        let z4 = load_argv(b, base + 1, 792576) in
        cmd_lookup(z4, 792576)
      )
    ) :
    cstr_eq(b, 786432, 793696) != 0 ? (
      argc <= base + 1 ? (let _w = fx_write(1, b + 793944, 155) in _w != 999999999 ? 2 : 2) : (
        let z4 = load_argv(b, base + 1, 792576) in
        cmd_filter(z4, 792576)
      )
    ) : (
      let _w = fx_write(1, b + 793944, 155) in _w != 999999999 ? 2 : 2
    )
  );

effect(mmap, openat, read, write, close)
fn run_main(b:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (
    let _w = fx_write(1, b + 793944, 155) in _w != 999999999 ? 2 : 2
  ) : (
    let z0 = copy_cstr(b, 790528, 793600) in
    let z1 = load_argv(z0, 1, 786432) in
    let has_flag = (argc >= 4 && cstr_eq(z1, 786432, 793656) != 0) ? 1 : 0 in
    let base = has_flag != 0 ? 3 : 1 in
    let z2 = has_flag != 0 ? load_argv(load_argv(z1, 2, 790528), base, 786432) : z1 in
    cstr_eq(z2, 786432, 793712) != 0 ? (
      argc <= base + 1 ? (let _w = fx_write(1, b + 793944, 155) in _w != 999999999 ? 2 : 2) : (
        let z4 = load_argv(z2, base + 1, 792576) in
        cmd_rwidth(z4, 792576)
      )
    ) :
    cstr_eq(z2, 786432, 793728) != 0 ? (
      argc <= base + 1 ? (let _w = fx_write(1, b + 793944, 155) in _w != 999999999 ? 2 : 2) : (
        let z4 = load_argv(z2, base + 1, 792576) in
        cmd_swidth(z4, 792576)
      )
    ) : run_dispatch_file(z2, argc, base)
  );

effect(mmap, openat, read, write, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? fx_exit(127) : (
    let _p0 = init_pool_0(b) in
    let _p1 = init_pool_1(_p0) in
    let _p2 = init_pool_2(_p1) in
    let _p3 = init_pool_3(_p2) in
    let _p4 = init_pool_4(_p3) in
    let _p5 = init_pool_5(_p4) in
    let _p6 = init_pool_6(_p5) in
    let _p7 = init_pool_7(_p6) in
    let _p8 = init_pool_8(_p7) in
    let _p9 = init_pool_9(_p8) in
    let _p10 = init_pool_10(_p9) in
    let _p11 = init_pool_11(_p10) in
    let rc = run_main(_p11) in
    fx_exit(rc)
  );
