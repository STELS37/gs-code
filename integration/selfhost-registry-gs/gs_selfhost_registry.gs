// Pure-GS zero-libc replacement for src/selfhost/modules.mjs & describe.mjs
// Reads std/manifest.tsv (or --manifest <path>) directly via Linux syscalls.
// Zero libc, zero node, zero python, zero .c.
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
  (buf_set_byte(b, 793600, 115) + buf_set_byte(b, 793601, 116) + buf_set_byte(b, 793602, 100) + buf_set_byte(b, 793603, 47) + buf_set_byte(b, 793604, 109) + buf_set_byte(b, 793605, 97) + buf_set_byte(b, 793606, 110) + buf_set_byte(b, 793607, 105) + buf_set_byte(b, 793608, 102) + buf_set_byte(b, 793609, 101) + buf_set_byte(b, 793610, 115) + buf_set_byte(b, 793611, 116) + buf_set_byte(b, 793612, 46) + buf_set_byte(b, 793613, 116) + buf_set_byte(b, 793614, 115) + buf_set_byte(b, 793615, 118) + buf_set_byte(b, 793616, 0) + buf_set_byte(b, 793624, 45) + buf_set_byte(b, 793625, 45) + buf_set_byte(b, 793626, 109) + buf_set_byte(b, 793627, 97) + buf_set_byte(b, 793628, 110) + buf_set_byte(b, 793629, 105) + buf_set_byte(b, 793630, 102) + buf_set_byte(b, 793631, 101) + buf_set_byte(b, 793632, 115) + buf_set_byte(b, 793633, 116) + buf_set_byte(b, 793634, 0) + buf_set_byte(b, 793640, 99) + buf_set_byte(b, 793641, 111) + buf_set_byte(b, 793642, 117) + buf_set_byte(b, 793643, 110) + buf_set_byte(b, 793644, 116) + buf_set_byte(b, 793645, 0) + buf_set_byte(b, 793648, 108) + buf_set_byte(b, 793649, 105) + buf_set_byte(b, 793650, 115) + buf_set_byte(b, 793651, 116) + buf_set_byte(b, 793652, 0) + buf_set_byte(b, 793656, 108) + buf_set_byte(b, 793657, 111) + buf_set_byte(b, 793658, 111) + buf_set_byte(b, 793659, 107) + buf_set_byte(b, 793660, 117) + buf_set_byte(b, 793661, 112) + buf_set_byte(b, 793662, 0) + buf_set_byte(b, 793664, 100) + buf_set_byte(b, 793665, 101) + buf_set_byte(b, 793666, 112) + buf_set_byte(b, 793667, 115) + buf_set_byte(b, 793668, 0) + buf_set_byte(b, 793672, 100) + buf_set_byte(b, 793673, 101) + buf_set_byte(b, 793674, 115) + buf_set_byte(b, 793675, 99) + buf_set_byte(b, 793676, 114) + buf_set_byte(b, 793677, 105) + buf_set_byte(b, 793678, 98) + buf_set_byte(b, 793679, 101) + buf_set_byte(b, 793680, 0) + buf_set_byte(b, 793688, 115) + buf_set_byte(b, 793689, 117) + buf_set_byte(b, 793690, 109) + buf_set_byte(b, 793691, 109) + buf_set_byte(b, 793692, 97) + buf_set_byte(b, 793693, 114) + buf_set_byte(b, 793694, 121) + buf_set_byte(b, 793695, 0) + buf_set_byte(b, 793696, 115) + buf_set_byte(b, 793697, 105) + buf_set_byte(b, 793698, 103) + buf_set_byte(b, 793699, 110) + buf_set_byte(b, 793700, 97) + buf_set_byte(b, 793701, 116) + buf_set_byte(b, 793702, 117) + buf_set_byte(b, 793703, 114) + buf_set_byte(b, 793704, 101) + buf_set_byte(b, 793705, 115) + buf_set_byte(b, 793706, 0) + buf_set_byte(b, 793712, 123) + buf_set_byte(b, 793713, 34) + buf_set_byte(b, 793714, 101) + buf_set_byte(b, 793715, 114) + buf_set_byte(b, 793716, 114) + buf_set_byte(b, 793717, 111) + buf_set_byte(b, 793718, 114) + buf_set_byte(b, 793719, 34) + buf_set_byte(b, 793720, 58) + buf_set_byte(b, 793721, 34) + buf_set_byte(b, 793722, 85) + buf_set_byte(b, 793723, 115) + buf_set_byte(b, 793724, 97) + buf_set_byte(b, 793725, 103) + buf_set_byte(b, 793726, 101) + buf_set_byte(b, 793727, 58) + buf_set_byte(b, 793728, 32) + buf_set_byte(b, 793729, 103) + buf_set_byte(b, 793730, 115) + buf_set_byte(b, 793731, 95) + buf_set_byte(b, 793732, 115) + buf_set_byte(b, 793733, 101) + buf_set_byte(b, 793734, 108) + buf_set_byte(b, 793735, 102) + buf_set_byte(b, 793736, 104) + buf_set_byte(b, 793737, 111) + buf_set_byte(b, 793738, 115) + buf_set_byte(b, 793739, 116) + buf_set_byte(b, 793740, 95) + buf_set_byte(b, 793741, 114) + buf_set_byte(b, 793742, 101) + buf_set_byte(b, 793743, 103) + buf_set_byte(b, 793744, 105) + buf_set_byte(b, 793745, 115) + buf_set_byte(b, 793746, 116) + buf_set_byte(b, 793747, 114) + buf_set_byte(b, 793748, 121) + buf_set_byte(b, 793749, 46) + buf_set_byte(b, 793750, 101) + buf_set_byte(b, 793751, 108) + buf_set_byte(b, 793752, 102)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  (buf_set_byte(b, 793753, 32) + buf_set_byte(b, 793754, 91) + buf_set_byte(b, 793755, 45) + buf_set_byte(b, 793756, 45) + buf_set_byte(b, 793757, 109) + buf_set_byte(b, 793758, 97) + buf_set_byte(b, 793759, 110) + buf_set_byte(b, 793760, 105) + buf_set_byte(b, 793761, 102) + buf_set_byte(b, 793762, 101) + buf_set_byte(b, 793763, 115) + buf_set_byte(b, 793764, 116) + buf_set_byte(b, 793765, 32) + buf_set_byte(b, 793766, 60) + buf_set_byte(b, 793767, 112) + buf_set_byte(b, 793768, 97) + buf_set_byte(b, 793769, 116) + buf_set_byte(b, 793770, 104) + buf_set_byte(b, 793771, 62) + buf_set_byte(b, 793772, 93) + buf_set_byte(b, 793773, 32) + buf_set_byte(b, 793774, 99) + buf_set_byte(b, 793775, 111) + buf_set_byte(b, 793776, 117) + buf_set_byte(b, 793777, 110) + buf_set_byte(b, 793778, 116) + buf_set_byte(b, 793779, 124) + buf_set_byte(b, 793780, 108) + buf_set_byte(b, 793781, 105) + buf_set_byte(b, 793782, 115) + buf_set_byte(b, 793783, 116) + buf_set_byte(b, 793784, 124) + buf_set_byte(b, 793785, 108) + buf_set_byte(b, 793786, 111) + buf_set_byte(b, 793787, 111) + buf_set_byte(b, 793788, 107) + buf_set_byte(b, 793789, 117) + buf_set_byte(b, 793790, 112) + buf_set_byte(b, 793791, 32) + buf_set_byte(b, 793792, 60) + buf_set_byte(b, 793793, 105) + buf_set_byte(b, 793794, 100) + buf_set_byte(b, 793795, 62) + buf_set_byte(b, 793796, 124) + buf_set_byte(b, 793797, 100) + buf_set_byte(b, 793798, 101) + buf_set_byte(b, 793799, 112) + buf_set_byte(b, 793800, 115) + buf_set_byte(b, 793801, 32) + buf_set_byte(b, 793802, 60) + buf_set_byte(b, 793803, 105) + buf_set_byte(b, 793804, 100) + buf_set_byte(b, 793805, 62) + buf_set_byte(b, 793806, 124) + buf_set_byte(b, 793807, 100) + buf_set_byte(b, 793808, 101) + buf_set_byte(b, 793809, 115) + buf_set_byte(b, 793810, 99) + buf_set_byte(b, 793811, 114) + buf_set_byte(b, 793812, 105) + buf_set_byte(b, 793813, 98) + buf_set_byte(b, 793814, 101) + buf_set_byte(b, 793815, 32) + buf_set_byte(b, 793816, 60) + buf_set_byte(b, 793817, 105) + buf_set_byte(b, 793818, 100) + buf_set_byte(b, 793819, 62) + buf_set_byte(b, 793820, 32) + buf_set_byte(b, 793821, 91) + buf_set_byte(b, 793822, 115) + buf_set_byte(b, 793823, 117) + buf_set_byte(b, 793824, 109) + buf_set_byte(b, 793825, 109) + buf_set_byte(b, 793826, 97) + buf_set_byte(b, 793827, 114) + buf_set_byte(b, 793828, 121) + buf_set_byte(b, 793829, 124) + buf_set_byte(b, 793830, 115) + buf_set_byte(b, 793831, 105) + buf_set_byte(b, 793832, 103) + buf_set_byte(b, 793833, 110) + buf_set_byte(b, 793834, 97) + buf_set_byte(b, 793835, 116) + buf_set_byte(b, 793836, 117) + buf_set_byte(b, 793837, 114) + buf_set_byte(b, 793838, 101) + buf_set_byte(b, 793839, 115) + buf_set_byte(b, 793840, 93) + buf_set_byte(b, 793841, 34) + buf_set_byte(b, 793842, 125) + buf_set_byte(b, 793843, 10) + buf_set_byte(b, 793844, 0) + buf_set_byte(b, 793848, 123) + buf_set_byte(b, 793849, 34) + buf_set_byte(b, 793850, 101) + buf_set_byte(b, 793851, 114) + buf_set_byte(b, 793852, 114) + buf_set_byte(b, 793853, 111) + buf_set_byte(b, 793854, 114) + buf_set_byte(b, 793855, 34) + buf_set_byte(b, 793856, 58) + buf_set_byte(b, 793857, 34) + buf_set_byte(b, 793858, 70) + buf_set_byte(b, 793859, 97) + buf_set_byte(b, 793860, 105) + buf_set_byte(b, 793861, 108) + buf_set_byte(b, 793862, 101) + buf_set_byte(b, 793863, 100) + buf_set_byte(b, 793864, 32) + buf_set_byte(b, 793865, 116) + buf_set_byte(b, 793866, 111) + buf_set_byte(b, 793867, 32) + buf_set_byte(b, 793868, 111) + buf_set_byte(b, 793869, 112) + buf_set_byte(b, 793870, 101) + buf_set_byte(b, 793871, 110) + buf_set_byte(b, 793872, 32) + buf_set_byte(b, 793873, 109) + buf_set_byte(b, 793874, 97) + buf_set_byte(b, 793875, 110)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  (buf_set_byte(b, 793876, 105) + buf_set_byte(b, 793877, 102) + buf_set_byte(b, 793878, 101) + buf_set_byte(b, 793879, 115) + buf_set_byte(b, 793880, 116) + buf_set_byte(b, 793881, 34) + buf_set_byte(b, 793882, 125) + buf_set_byte(b, 793883, 10) + buf_set_byte(b, 793884, 0) + buf_set_byte(b, 793888, 123) + buf_set_byte(b, 793889, 34) + buf_set_byte(b, 793890, 101) + buf_set_byte(b, 793891, 114) + buf_set_byte(b, 793892, 114) + buf_set_byte(b, 793893, 111) + buf_set_byte(b, 793894, 114) + buf_set_byte(b, 793895, 34) + buf_set_byte(b, 793896, 58) + buf_set_byte(b, 793897, 34) + buf_set_byte(b, 793898, 85) + buf_set_byte(b, 793899, 110) + buf_set_byte(b, 793900, 107) + buf_set_byte(b, 793901, 110) + buf_set_byte(b, 793902, 111) + buf_set_byte(b, 793903, 119) + buf_set_byte(b, 793904, 110) + buf_set_byte(b, 793905, 32) + buf_set_byte(b, 793906, 109) + buf_set_byte(b, 793907, 111) + buf_set_byte(b, 793908, 100) + buf_set_byte(b, 793909, 117) + buf_set_byte(b, 793910, 108) + buf_set_byte(b, 793911, 101) + buf_set_byte(b, 793912, 34) + buf_set_byte(b, 793913, 44) + buf_set_byte(b, 793914, 34) + buf_set_byte(b, 793915, 105) + buf_set_byte(b, 793916, 100) + buf_set_byte(b, 793917, 34) + buf_set_byte(b, 793918, 58) + buf_set_byte(b, 793919, 0) + buf_set_byte(b, 793920, 123) + buf_set_byte(b, 793921, 34) + buf_set_byte(b, 793922, 101) + buf_set_byte(b, 793923, 114) + buf_set_byte(b, 793924, 114) + buf_set_byte(b, 793925, 111) + buf_set_byte(b, 793926, 114) + buf_set_byte(b, 793927, 34) + buf_set_byte(b, 793928, 58) + buf_set_byte(b, 793929, 34) + buf_set_byte(b, 793930, 85) + buf_set_byte(b, 793931, 110) + buf_set_byte(b, 793932, 107) + buf_set_byte(b, 793933, 110) + buf_set_byte(b, 793934, 111) + buf_set_byte(b, 793935, 119) + buf_set_byte(b, 793936, 110) + buf_set_byte(b, 793937, 32) + buf_set_byte(b, 793938, 100) + buf_set_byte(b, 793939, 101) + buf_set_byte(b, 793940, 112) + buf_set_byte(b, 793941, 101) + buf_set_byte(b, 793942, 110) + buf_set_byte(b, 793943, 100) + buf_set_byte(b, 793944, 101) + buf_set_byte(b, 793945, 110) + buf_set_byte(b, 793946, 99) + buf_set_byte(b, 793947, 121) + buf_set_byte(b, 793948, 34) + buf_set_byte(b, 793949, 125) + buf_set_byte(b, 793950, 10) + buf_set_byte(b, 793951, 0) + buf_set_byte(b, 793952, 123) + buf_set_byte(b, 793953, 34) + buf_set_byte(b, 793954, 101) + buf_set_byte(b, 793955, 114) + buf_set_byte(b, 793956, 114) + buf_set_byte(b, 793957, 111) + buf_set_byte(b, 793958, 114) + buf_set_byte(b, 793959, 34) + buf_set_byte(b, 793960, 58) + buf_set_byte(b, 793961, 34) + buf_set_byte(b, 793962, 67) + buf_set_byte(b, 793963, 121) + buf_set_byte(b, 793964, 99) + buf_set_byte(b, 793965, 108) + buf_set_byte(b, 793966, 105) + buf_set_byte(b, 793967, 99) + buf_set_byte(b, 793968, 32) + buf_set_byte(b, 793969, 100) + buf_set_byte(b, 793970, 101) + buf_set_byte(b, 793971, 112) + buf_set_byte(b, 793972, 101) + buf_set_byte(b, 793973, 110) + buf_set_byte(b, 793974, 100) + buf_set_byte(b, 793975, 101) + buf_set_byte(b, 793976, 110) + buf_set_byte(b, 793977, 99) + buf_set_byte(b, 793978, 121) + buf_set_byte(b, 793979, 34) + buf_set_byte(b, 793980, 125) + buf_set_byte(b, 793981, 10) + buf_set_byte(b, 793982, 0) + buf_set_byte(b, 793984, 123) + buf_set_byte(b, 793985, 34) + buf_set_byte(b, 793986, 101) + buf_set_byte(b, 793987, 114) + buf_set_byte(b, 793988, 114) + buf_set_byte(b, 793989, 111) + buf_set_byte(b, 793990, 114) + buf_set_byte(b, 793991, 34) + buf_set_byte(b, 793992, 58) + buf_set_byte(b, 793993, 34) + buf_set_byte(b, 793994, 70) + buf_set_byte(b, 793995, 97) + buf_set_byte(b, 793996, 105) + buf_set_byte(b, 793997, 108) + buf_set_byte(b, 793998, 101) + buf_set_byte(b, 793999, 100)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_3(b:int) -> int =
  (buf_set_byte(b, 794000, 32) + buf_set_byte(b, 794001, 116) + buf_set_byte(b, 794002, 111) + buf_set_byte(b, 794003, 32) + buf_set_byte(b, 794004, 111) + buf_set_byte(b, 794005, 112) + buf_set_byte(b, 794006, 101) + buf_set_byte(b, 794007, 110) + buf_set_byte(b, 794008, 32) + buf_set_byte(b, 794009, 115) + buf_set_byte(b, 794010, 111) + buf_set_byte(b, 794011, 117) + buf_set_byte(b, 794012, 114) + buf_set_byte(b, 794013, 99) + buf_set_byte(b, 794014, 101) + buf_set_byte(b, 794015, 34) + buf_set_byte(b, 794016, 125) + buf_set_byte(b, 794017, 10) + buf_set_byte(b, 794018, 0) + buf_set_byte(b, 794024, 34) + buf_set_byte(b, 794025, 105) + buf_set_byte(b, 794026, 100) + buf_set_byte(b, 794027, 34) + buf_set_byte(b, 794028, 58) + buf_set_byte(b, 794029, 0) + buf_set_byte(b, 794032, 44) + buf_set_byte(b, 794033, 34) + buf_set_byte(b, 794034, 115) + buf_set_byte(b, 794035, 111) + buf_set_byte(b, 794036, 117) + buf_set_byte(b, 794037, 114) + buf_set_byte(b, 794038, 99) + buf_set_byte(b, 794039, 101) + buf_set_byte(b, 794040, 34) + buf_set_byte(b, 794041, 58) + buf_set_byte(b, 794042, 0) + buf_set_byte(b, 794048, 44) + buf_set_byte(b, 794049, 34) + buf_set_byte(b, 794050, 99) + buf_set_byte(b, 794051, 97) + buf_set_byte(b, 794052, 116) + buf_set_byte(b, 794053, 101) + buf_set_byte(b, 794054, 103) + buf_set_byte(b, 794055, 111) + buf_set_byte(b, 794056, 114) + buf_set_byte(b, 794057, 121) + buf_set_byte(b, 794058, 34) + buf_set_byte(b, 794059, 58) + buf_set_byte(b, 794060, 0) + buf_set_byte(b, 794064, 44) + buf_set_byte(b, 794065, 34) + buf_set_byte(b, 794066, 97) + buf_set_byte(b, 794067, 98) + buf_set_byte(b, 794068, 105) + buf_set_byte(b, 794069, 86) + buf_set_byte(b, 794070, 101) + buf_set_byte(b, 794071, 114) + buf_set_byte(b, 794072, 115) + buf_set_byte(b, 794073, 105) + buf_set_byte(b, 794074, 111) + buf_set_byte(b, 794075, 110) + buf_set_byte(b, 794076, 34) + buf_set_byte(b, 794077, 58) + buf_set_byte(b, 794078, 0) + buf_set_byte(b, 794080, 44) + buf_set_byte(b, 794081, 34) + buf_set_byte(b, 794082, 100) + buf_set_byte(b, 794083, 101) + buf_set_byte(b, 794084, 112) + buf_set_byte(b, 794085, 115) + buf_set_byte(b, 794086, 34) + buf_set_byte(b, 794087, 58) + buf_set_byte(b, 794088, 91) + buf_set_byte(b, 794089, 0) + buf_set_byte(b, 794096, 93) + buf_set_byte(b, 794097, 44) + buf_set_byte(b, 794098, 34) + buf_set_byte(b, 794099, 100) + buf_set_byte(b, 794100, 101) + buf_set_byte(b, 794101, 115) + buf_set_byte(b, 794102, 99) + buf_set_byte(b, 794103, 114) + buf_set_byte(b, 794104, 105) + buf_set_byte(b, 794105, 112) + buf_set_byte(b, 794106, 116) + buf_set_byte(b, 794107, 105) + buf_set_byte(b, 794108, 111) + buf_set_byte(b, 794109, 110) + buf_set_byte(b, 794110, 34) + buf_set_byte(b, 794111, 58) + buf_set_byte(b, 794112, 0) + buf_set_byte(b, 794120, 123) + buf_set_byte(b, 794121, 34) + buf_set_byte(b, 794122, 115) + buf_set_byte(b, 794123, 99) + buf_set_byte(b, 794124, 104) + buf_set_byte(b, 794125, 101) + buf_set_byte(b, 794126, 109) + buf_set_byte(b, 794127, 97) + buf_set_byte(b, 794128, 34) + buf_set_byte(b, 794129, 58) + buf_set_byte(b, 794130, 34) + buf_set_byte(b, 794131, 103) + buf_set_byte(b, 794132, 115) + buf_set_byte(b, 794133, 45) + buf_set_byte(b, 794134, 99) + buf_set_byte(b, 794135, 111) + buf_set_byte(b, 794136, 100) + buf_set_byte(b, 794137, 101) + buf_set_byte(b, 794138, 47) + buf_set_byte(b, 794139, 115) + buf_set_byte(b, 794140, 101) + buf_set_byte(b, 794141, 108) + buf_set_byte(b, 794142, 102) + buf_set_byte(b, 794143, 104) + buf_set_byte(b, 794144, 111) + buf_set_byte(b, 794145, 115) + buf_set_byte(b, 794146, 116) + buf_set_byte(b, 794147, 45) + buf_set_byte(b, 794148, 99)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_4(b:int) -> int =
  (buf_set_byte(b, 794149, 111) + buf_set_byte(b, 794150, 110) + buf_set_byte(b, 794151, 116) + buf_set_byte(b, 794152, 101) + buf_set_byte(b, 794153, 120) + buf_set_byte(b, 794154, 116) + buf_set_byte(b, 794155, 45) + buf_set_byte(b, 794156, 118) + buf_set_byte(b, 794157, 49) + buf_set_byte(b, 794158, 34) + buf_set_byte(b, 794159, 44) + buf_set_byte(b, 794160, 34) + buf_set_byte(b, 794161, 100) + buf_set_byte(b, 794162, 101) + buf_set_byte(b, 794163, 116) + buf_set_byte(b, 794164, 97) + buf_set_byte(b, 794165, 105) + buf_set_byte(b, 794166, 108) + buf_set_byte(b, 794167, 34) + buf_set_byte(b, 794168, 58) + buf_set_byte(b, 794169, 0) + buf_set_byte(b, 794176, 44) + buf_set_byte(b, 794177, 34) + buf_set_byte(b, 794178, 109) + buf_set_byte(b, 794179, 111) + buf_set_byte(b, 794180, 100) + buf_set_byte(b, 794181, 117) + buf_set_byte(b, 794182, 108) + buf_set_byte(b, 794183, 101) + buf_set_byte(b, 794184, 115) + buf_set_byte(b, 794185, 34) + buf_set_byte(b, 794186, 58) + buf_set_byte(b, 794187, 91) + buf_set_byte(b, 794188, 0) + buf_set_byte(b, 794192, 44) + buf_set_byte(b, 794193, 34) + buf_set_byte(b, 794194, 102) + buf_set_byte(b, 794195, 117) + buf_set_byte(b, 794196, 110) + buf_set_byte(b, 794197, 99) + buf_set_byte(b, 794198, 116) + buf_set_byte(b, 794199, 105) + buf_set_byte(b, 794200, 111) + buf_set_byte(b, 794201, 110) + buf_set_byte(b, 794202, 67) + buf_set_byte(b, 794203, 111) + buf_set_byte(b, 794204, 117) + buf_set_byte(b, 794205, 110) + buf_set_byte(b, 794206, 116) + buf_set_byte(b, 794207, 34) + buf_set_byte(b, 794208, 58) + buf_set_byte(b, 794209, 0) + buf_set_byte(b, 794216, 44) + buf_set_byte(b, 794217, 34) + buf_set_byte(b, 794218, 112) + buf_set_byte(b, 794219, 114) + buf_set_byte(b, 794220, 101) + buf_set_byte(b, 794221, 99) + buf_set_byte(b, 794222, 111) + buf_set_byte(b, 794223, 110) + buf_set_byte(b, 794224, 100) + buf_set_byte(b, 794225, 105) + buf_set_byte(b, 794226, 116) + buf_set_byte(b, 794227, 105) + buf_set_byte(b, 794228, 111) + buf_set_byte(b, 794229, 110) + buf_set_byte(b, 794230, 115) + buf_set_byte(b, 794231, 34) + buf_set_byte(b, 794232, 58) + buf_set_byte(b, 794233, 0) + buf_set_byte(b, 794240, 44) + buf_set_byte(b, 794241, 34) + buf_set_byte(b, 794242, 112) + buf_set_byte(b, 794243, 111) + buf_set_byte(b, 794244, 115) + buf_set_byte(b, 794245, 116) + buf_set_byte(b, 794246, 99) + buf_set_byte(b, 794247, 111) + buf_set_byte(b, 794248, 110) + buf_set_byte(b, 794249, 100) + buf_set_byte(b, 794250, 105) + buf_set_byte(b, 794251, 116) + buf_set_byte(b, 794252, 105) + buf_set_byte(b, 794253, 111) + buf_set_byte(b, 794254, 110) + buf_set_byte(b, 794255, 115) + buf_set_byte(b, 794256, 34) + buf_set_byte(b, 794257, 58) + buf_set_byte(b, 794258, 0) + buf_set_byte(b, 794264, 44) + buf_set_byte(b, 794265, 34) + buf_set_byte(b, 794266, 116) + buf_set_byte(b, 794267, 97) + buf_set_byte(b, 794268, 114) + buf_set_byte(b, 794269, 103) + buf_set_byte(b, 794270, 101) + buf_set_byte(b, 794271, 116) + buf_set_byte(b, 794272, 115) + buf_set_byte(b, 794273, 34) + buf_set_byte(b, 794274, 58) + buf_set_byte(b, 794275, 91) + buf_set_byte(b, 794276, 93) + buf_set_byte(b, 794277, 44) + buf_set_byte(b, 794278, 34) + buf_set_byte(b, 794279, 118) + buf_set_byte(b, 794280, 101) + buf_set_byte(b, 794281, 114) + buf_set_byte(b, 794282, 105) + buf_set_byte(b, 794283, 102) + buf_set_byte(b, 794284, 105) + buf_set_byte(b, 794285, 99) + buf_set_byte(b, 794286, 97) + buf_set_byte(b, 794287, 116) + buf_set_byte(b, 794288, 105) + buf_set_byte(b, 794289, 111) + buf_set_byte(b, 794290, 110) + buf_set_byte(b, 794291, 34) + buf_set_byte(b, 794292, 58) + buf_set_byte(b, 794293, 123) + buf_set_byte(b, 794294, 34)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_5(b:int) -> int =
  (buf_set_byte(b, 794295, 115) + buf_set_byte(b, 794296, 116) + buf_set_byte(b, 794297, 97) + buf_set_byte(b, 794298, 116) + buf_set_byte(b, 794299, 117) + buf_set_byte(b, 794300, 115) + buf_set_byte(b, 794301, 34) + buf_set_byte(b, 794302, 58) + buf_set_byte(b, 794303, 34) + buf_set_byte(b, 794304, 110) + buf_set_byte(b, 794305, 111) + buf_set_byte(b, 794306, 116) + buf_set_byte(b, 794307, 45) + buf_set_byte(b, 794308, 114) + buf_set_byte(b, 794309, 101) + buf_set_byte(b, 794310, 113) + buf_set_byte(b, 794311, 117) + buf_set_byte(b, 794312, 101) + buf_set_byte(b, 794313, 115) + buf_set_byte(b, 794314, 116) + buf_set_byte(b, 794315, 101) + buf_set_byte(b, 794316, 100) + buf_set_byte(b, 794317, 34) + buf_set_byte(b, 794318, 125) + buf_set_byte(b, 794319, 0) + buf_set_byte(b, 794320, 44) + buf_set_byte(b, 794321, 34) + buf_set_byte(b, 794322, 102) + buf_set_byte(b, 794323, 117) + buf_set_byte(b, 794324, 110) + buf_set_byte(b, 794325, 99) + buf_set_byte(b, 794326, 116) + buf_set_byte(b, 794327, 105) + buf_set_byte(b, 794328, 111) + buf_set_byte(b, 794329, 110) + buf_set_byte(b, 794330, 115) + buf_set_byte(b, 794331, 34) + buf_set_byte(b, 794332, 58) + buf_set_byte(b, 794333, 91) + buf_set_byte(b, 794334, 0) + buf_set_byte(b, 794336, 123) + buf_set_byte(b, 794337, 34) + buf_set_byte(b, 794338, 110) + buf_set_byte(b, 794339, 97) + buf_set_byte(b, 794340, 109) + buf_set_byte(b, 794341, 101) + buf_set_byte(b, 794342, 34) + buf_set_byte(b, 794343, 58) + buf_set_byte(b, 794344, 0) + buf_set_byte(b, 794352, 93) + buf_set_byte(b, 794353, 44) + buf_set_byte(b, 794354, 34) + buf_set_byte(b, 794355, 109) + buf_set_byte(b, 794356, 111) + buf_set_byte(b, 794357, 100) + buf_set_byte(b, 794358, 117) + buf_set_byte(b, 794359, 108) + buf_set_byte(b, 794360, 101) + buf_set_byte(b, 794361, 67) + buf_set_byte(b, 794362, 111) + buf_set_byte(b, 794363, 117) + buf_set_byte(b, 794364, 110) + buf_set_byte(b, 794365, 116) + buf_set_byte(b, 794366, 34) + buf_set_byte(b, 794367, 58) + buf_set_byte(b, 794368, 0) + buf_set_byte(b, 794376, 44) + buf_set_byte(b, 794377, 34) + buf_set_byte(b, 794378, 102) + buf_set_byte(b, 794379, 117) + buf_set_byte(b, 794380, 110) + buf_set_byte(b, 794381, 99) + buf_set_byte(b, 794382, 116) + buf_set_byte(b, 794383, 105) + buf_set_byte(b, 794384, 111) + buf_set_byte(b, 794385, 110) + buf_set_byte(b, 794386, 115) + buf_set_byte(b, 794387, 34) + buf_set_byte(b, 794388, 58) + buf_set_byte(b, 794389, 123) + buf_set_byte(b, 794390, 34) + buf_set_byte(b, 794391, 116) + buf_set_byte(b, 794392, 111) + buf_set_byte(b, 794393, 116) + buf_set_byte(b, 794394, 97) + buf_set_byte(b, 794395, 108) + buf_set_byte(b, 794396, 34) + buf_set_byte(b, 794397, 58) + buf_set_byte(b, 794398, 0) + buf_set_byte(b, 794400, 44) + buf_set_byte(b, 794401, 34) + buf_set_byte(b, 794402, 111) + buf_set_byte(b, 794403, 102) + buf_set_byte(b, 794404, 102) + buf_set_byte(b, 794405, 115) + buf_set_byte(b, 794406, 101) + buf_set_byte(b, 794407, 116) + buf_set_byte(b, 794408, 34) + buf_set_byte(b, 794409, 58) + buf_set_byte(b, 794410, 48) + buf_set_byte(b, 794411, 44) + buf_set_byte(b, 794412, 34) + buf_set_byte(b, 794413, 114) + buf_set_byte(b, 794414, 101) + buf_set_byte(b, 794415, 116) + buf_set_byte(b, 794416, 117) + buf_set_byte(b, 794417, 114) + buf_set_byte(b, 794418, 110) + buf_set_byte(b, 794419, 101) + buf_set_byte(b, 794420, 100) + buf_set_byte(b, 794421, 34) + buf_set_byte(b, 794422, 58) + buf_set_byte(b, 794423, 0) + buf_set_byte(b, 794424, 44) + buf_set_byte(b, 794425, 34) + buf_set_byte(b, 794426, 114) + buf_set_byte(b, 794427, 101) + buf_set_byte(b, 794428, 109) + buf_set_byte(b, 794429, 97) + buf_set_byte(b, 794430, 105)) != 999999999 ? b : b;

effect(mmap)
fn init_pool_6(b:int) -> int =
  (buf_set_byte(b, 794431, 110) + buf_set_byte(b, 794432, 105) + buf_set_byte(b, 794433, 110) + buf_set_byte(b, 794434, 103) + buf_set_byte(b, 794435, 34) + buf_set_byte(b, 794436, 58) + buf_set_byte(b, 794437, 48) + buf_set_byte(b, 794438, 125) + buf_set_byte(b, 794439, 0)) != 999999999 ? b : b;

// Emit a single byte to OUT_OFF
effect(mmap)
fn out_ch(b:int, ch:int) -> int =
  let pos = rd64(b, 802832) in
  pos >= 262140 ? b : (
    let z = buf_set_byte(b, 524288 + pos, ch & 255) in
    z != 999999999 ? wr64(b, 802832, pos + 1) : b
  );

effect(mmap)
fn step_out_bytes(b:int, i:int) -> int =
  let off = rd64(b, 802864) in
  let ln = rd64(b, 802856) in
  i >= ln ? b : out_ch(b, buf_byte(b, off + i));

effect(mmap)
fn out_bytes(b:int, off:int, ln:int) -> int =
  let z0 = wr64(b, 802864, off) in
  let z1 = wr64(z0, 802856, ln) in
  iterate(step_out_bytes, ln, z1);

effect(mmap)
fn step_out_jbytes(b:int, i:int) -> int =
  let off = rd64(b, 802864) in
  let ln = rd64(b, 802856) in
  i >= ln ? b : (
    let c = buf_byte(b, off + i) in
    c == 34 ? out_ch(out_ch(b, 92), 34) :
    c == 92 ? out_ch(out_ch(b, 92), 92) :
    c == 10 ? out_ch(out_ch(b, 92), 110) :
    c == 13 ? out_ch(out_ch(b, 92), 114) :
    c == 9 ? out_ch(out_ch(b, 92), 116) :
    c < 32 ? out_ch(b, 32) :
    out_ch(b, c)
  );

effect(mmap)
fn out_jstr(b:int, off:int, ln:int) -> int =
  let z0 = out_ch(b, 34) in
  let z1 = wr64(z0, 802864, off) in
  let z2 = wr64(z1, 802856, ln) in
  let z3 = iterate(step_out_jbytes, ln, z2) in
  out_ch(z3, 34);

effect(mmap)
fn step_out_u64_rev(b:int, i:int) -> int =
  let v = rd64(b, 802880) in
  let d = rd64(b, 802888) in
  (i > 0 && v == 0) ? b : (
    let rem = v % 10 in
    let z = buf_set_byte(b, 791552 + d, 48 + rem) in
    let z1 = wr64(z != 999999999 ? b : b, 802880, v / 10) in
    wr64(z1, 802888, d + 1)
  );

effect(mmap)
fn step_out_u64_fwd(b:int, i:int) -> int =
  let d = rd64(b, 802888) in
  i >= d ? b : out_ch(b, buf_byte(b, 791552 + (d - 1 - i)));

effect(mmap)
fn out_u64_pos(b:int, val:int) -> int =
  let z0 = wr64(b, 802880, val) in
  let z1 = wr64(z0, 802888, 0) in
  let z2 = iterate(step_out_u64_rev, 20, z1) in
  iterate(step_out_u64_fwd, 20, z2);

effect(mmap)
fn out_u64(b:int, val:int) -> int =
  val < 0 ? out_u64_pos(out_ch(b, 45), 0 - val) : out_u64_pos(b, val);

effect(mmap, write)
fn flush_out(b:int, fd:int) -> int =
  let ln = rd64(b, 802832) in
  ln <= 0 ? 0 : fx_write(fd, b + 524288, ln);

effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 803096), i) in
    let z = buf_set_byte(b, rd64(b, 802872) + i, c) in
    c == 0 ? wr64(z != 999999999 ? b : b, 802840, 1) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn load_argv(b:int, idx:int, dst:int) -> int =
  let z0 = wr64(b, 803096, idx) in
  let z1 = wr64(z0, 802872, dst) in
  let z2 = wr64(z1, 802840, 0) in
  let z3 = iterate(step_load_argv, 1020, z2) in
  let z4 = buf_set_byte(z3, dst + 1020, 0) in
  z4 != 999999999 ? b : b;

effect(mmap)
fn step_cstr_len(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    buf_byte(b, rd64(b, 802864) + i) == 0 ? wr64(b, 802840, 1) : wr64(b, 802856, i + 1)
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
fn step_copy_slice_cstr(b:int, i:int) -> int =
  let ln = rd64(b, 802856) in
  i >= ln ? b : (
    let c = buf_byte(b, rd64(b, 802864) + i) in
    let z = buf_set_byte(b, rd64(b, 802872) + i, c) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn copy_slice_cstr(b:int, dst:int, src:int, ln:int) -> int =
  let z0 = wr64(b, 802864, src) in
  let z1 = wr64(z0, 802872, dst) in
  let z2 = wr64(z1, 802856, ln) in
  let z3 = iterate(step_copy_slice_cstr, ln, z2) in
  let z4 = buf_set_byte(z3, dst + ln, 0) in
  z4 != 999999999 ? b : b;

effect(mmap)
fn step_slice_eq(b:int, i:int) -> int =
  rd64(b, 803144) != 0 ? b : (
    let ln = rd64(b, 802856) in
    i >= ln ? wr64(b, 803144, 1) : (
      buf_byte(b, rd64(b, 802880) + i) != buf_byte(b, rd64(b, 802888) + i)
        ? wr64(wr64(b, 802896, 0), 803144, 1)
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
    let z4 = wr64(z3, 803144, 0) in
    let z5 = iterate(step_slice_eq, alen, z4) in
    rd64(z5, 802896)
  );

// Read entire file into buf_off up to cap bytes (loop up to 8 chunks of 32768)
effect(mmap, openat, read, close)
fn step_read_fd(b:int, i:int) -> int =
  rd64(b, 802840) != 0 ? b : (
    let fd = rd64(b, 802880) in
    let dst = rd64(b, 802888) in
    let cur = rd64(b, 802896) in
    let cap = rd64(b, 802904) in
    let rem = cap - cur in
    rem <= 0 ? wr64(b, 802840, 1) : (
      let chunk = rem > 32768 ? 32768 : rem in
      let n = fx_read(fd, b + dst + cur, chunk) in
      n <= 0 ? wr64(b, 802840, 1) : wr64(b, 802896, cur + n)
    )
  );

effect(mmap, openat, read, close)
fn read_file_all(b:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = fx_open_ro(b + path_off) in
  fd < 0 ? (0 - 1) : (
    let z0 = wr64(b, 802880, fd) in
    let z1 = wr64(z0, 802888, dst_off) in
    let z2 = wr64(z1, 802896, 0) in
    let z3 = wr64(z2, 802904, cap) in
    let z4 = wr64(z3, 802840, 0) in
    let z5 = iterate(step_read_fd, 16, z4) in
    let _cl = fx_close(fd) in
    let n = rd64(z5, 802896) in
    let _zt = buf_set_byte(b, dst_off + n, 0) in
    (_cl + _zt) != 999999999 ? n : n
  );

// Index manifest lines into ROW_OFF_TBL / ROW_LEN_TBL
effect(mmap)
fn step_index_manifest(b:int, i:int) -> int =
  let mlen = rd64(b, 802816) in
  let cur = rd64(b, 802848) in
  cur >= mlen ? b : (
    let c = buf_byte(b, 0 + cur) in
    let z = (
      i == mlen ? b : b
    ) in
    let z2 = wr64(b, 802848, cur + 1) in
    c == 10 ? (
      let start = rd64(z2, 802880) in
      let raw_len = cur - start in
      let ln = (raw_len > 0 && buf_byte(z2, 0 + start + raw_len - 1) == 13) ? (raw_len - 1) : raw_len in
      let z3 = wr64(z2, 802880, cur + 1) in
      (ln <= 0 || buf_byte(z3, 0 + start) == 35) ? z3 : (
        let nr = rd64(z3, 802824) in
        nr >= 1024 ? z3 : (
          let z4 = wr64(z3, 819200 + nr * 8, 0 + start) in
          let z5 = wr64(z4, 827392 + nr * 8, ln) in
          wr64(z5, 802824, nr + 1)
        )
      )
    ) : z2
  );

effect(mmap)
fn index_manifest(b:int, mlen:int) -> int =
  let z0 = wr64(b, 802816, mlen) in
  let z1 = wr64(z0, 802824, 0) in
  let z2 = wr64(z1, 802848, 0) in
  let z3 = wr64(z2, 802880, 0) in
  let z4 = iterate(step_index_manifest, mlen, z3) in
  // Handle trailing line without newline
  let start = rd64(z4, 802880) in
  start >= mlen ? rd64(z4, 802824) : (
    let raw_len = mlen - start in
    let ln = (raw_len > 0 && buf_byte(z4, 0 + start + raw_len - 1) == 13) ? (raw_len - 1) : raw_len in
    (ln <= 0 || buf_byte(z4, 0 + start) == 35) ? rd64(z4, 802824) : (
      let nr = rd64(z4, 802824) in
      nr >= 1024 ? nr : (
        let z5 = wr64(z4, 819200 + nr * 8, 0 + start) in
        let z6 = wr64(z5, 827392 + nr * 8, ln) in
        let z7 = wr64(z6, 802824, nr + 1) in
        rd64(z7, 802824)
      )
    )
  );

// Extract column col_idx (0..5) of row r into S_FIELD_OFF / S_FIELD_LEN
effect(mmap)
fn step_find_col(b:int, i:int) -> int =
  rd64(b, 803128) != 0 ? b : (
    let rlen = rd64(b, 802888) in
    let roff = rd64(b, 802880) in
    let target = rd64(b, 802936) in
    let cur_col = rd64(b, 802896) in
    i >= rlen ? (
      cur_col == target ? (
        let foff = rd64(b, 802944) in
        wr64(wr64(b, 802952, roff + rlen - foff), 803128, 1)
      ) : wr64(wr64(b, 802952, 0), 803128, 1)
    ) : (
      buf_byte(b, roff + i) == 9 ? (
        cur_col == target ? (
          let foff = rd64(b, 802944) in
          wr64(wr64(b, 802952, roff + i - foff), 803128, 1)
        ) : (
          let z0 = wr64(b, 802896, cur_col + 1) in
          (cur_col + 1) == target ? wr64(z0, 802944, roff + i + 1) : z0
        )
      ) : b
    )
  );

effect(mmap)
fn get_col(b:int, r:int, col:int) -> int =
  let roff = rd64(b, 819200 + r * 8) in
  let rlen = rd64(b, 827392 + r * 8) in
  let z0 = wr64(b, 802880, roff) in
  let z1 = wr64(z0, 802888, rlen) in
  let z2 = wr64(z1, 802936, col) in
  let z3 = wr64(z2, 802896, 0) in
  let z4 = wr64(z3, 802944, roff) in
  let z5 = wr64(z4, 802952, 0) in
  let z6 = wr64(z5, 803128, 0) in
  iterate(step_find_col, rlen + 1, z6);

// Find row index by exact module_id slice (qoff, qlen); returns -1 if not found
effect(mmap)
fn step_find_row(b:int, r:int) -> int =
  rd64(b, 803136) != 0 ? b : (
    let nr = rd64(b, 802824) in
    r >= nr ? wr64(b, 803136, 1) : (
      let qoff = rd64(b, 802904) in
      let qlen = rd64(b, 802912) in
      let z0 = get_col(b, r, 0) in
      let foff = rd64(z0, 802944) in
      let flen = rd64(z0, 802952) in
      slice_eq(z0, foff, flen, qoff, qlen) != 0
        ? wr64(wr64(z0, 802928, r), 803136, 1)
        : z0
    )
  );

effect(mmap)
fn find_row(b:int, qoff:int, qlen:int) -> int =
  let z0 = wr64(b, 802904, qoff) in
  let z1 = wr64(z0, 802912, qlen) in
  let z2 = wr64(z1, 802928, 0 - 1) in
  let z3 = wr64(z2, 803136, 0) in
  let z4 = iterate(step_find_row, rd64(b, 802824), z3) in
  rd64(z4, 802928);

// Emit JSON array items for comma-separated deps slice (doff, dlen), '-' means empty
effect(mmap)
fn step_emit_deps(b:int, i:int) -> int =
  let doff = rd64(b, 802960) in
  let dlen = rd64(b, 802968) in
  let start = rd64(b, 802848) in
  (i < dlen && buf_byte(b, doff + i) != 44) ? b : (
    let tlen = i - start in
    let z0 = tlen <= 0 ? b : (
      let em = rd64(b, 802920) in
      let z1 = em > 0 ? out_ch(b, 44) : b in
      let z2 = out_jstr(z1, doff + start, tlen) in
      wr64(z2, 802920, em + 1)
    ) in
    wr64(z0, 802848, i + 1)
  );

effect(mmap)
fn emit_deps(b:int, doff:int, dlen:int) -> int =
  (dlen == 0 || (dlen == 1 && buf_byte(b, doff) == 45)) ? b : (
    let z0 = wr64(b, 802960, doff) in
    let z1 = wr64(z0, 802968, dlen) in
    let z2 = wr64(z1, 802848, 0) in
    let z3 = wr64(z2, 802920, 0) in
    iterate(step_emit_deps, dlen + 1, z3)
  );

// Emit one manifest row as JSON object
effect(mmap)
fn emit_row_json(b:int, r:int) -> int =
  let z0 = out_ch(b, 123) in
  let z1 = out_bytes(z0, 794024, 5) in
  let z2 = get_col(z1, r, 0) in
  let z3 = out_jstr(z2, rd64(z2, 802944), rd64(z2, 802952)) in
  let z4 = out_bytes(z3, 794032, 10) in
  let z5 = get_col(z4, r, 1) in
  let z6 = out_jstr(z5, rd64(z5, 802944), rd64(z5, 802952)) in
  let z7 = out_bytes(z6, 794048, 12) in
  let z8 = get_col(z7, r, 2) in
  let z9 = out_jstr(z8, rd64(z8, 802944), rd64(z8, 802952)) in
  let z10 = out_bytes(z9, 794064, 14) in
  let z11 = get_col(z10, r, 3) in
  let z12 = out_jstr(z11, rd64(z11, 802944), rd64(z11, 802952)) in
  let z13 = out_bytes(z12, 794080, 9) in
  let z14 = get_col(z13, r, 4) in
  let z15 = emit_deps(z14, rd64(z14, 802944), rd64(z14, 802952)) in
  let z16 = out_bytes(z15, 794096, 16) in
  let z17 = get_col(z16, r, 5) in
  let z18 = out_jstr(z17, rd64(z17, 802944), rd64(z17, 802952)) in
  out_ch(z18, 125);

effect(mmap)
fn step_list_rows(b:int, r:int) -> int =
  let z0 = r > 0 ? out_ch(b, 44) : b in
  emit_row_json(z0, r);

// Get k-th comma-separated dep token from row r's col 4 into S_TOK_OFF / S_TOK_LEN
// Returns S_TOK_LEN (0 if no k-th dep)
effect(mmap)
fn step_nth_dep(b:int, i:int) -> int =
  rd64(b, 803152) != 0 ? b : (
    let doff = rd64(b, 802960) in
    let dlen = rd64(b, 802968) in
    let want = rd64(b, 802976) in
    let cur_idx = rd64(b, 802896) in
    let start = rd64(b, 802848) in
    i >= dlen ? (
      cur_idx == want ? wr64(wr64(wr64(b, 803112, doff + start), 803120, dlen - start), 803152, 1)
                      : wr64(wr64(b, 803120, 0), 803152, 1)
    ) : (
      buf_byte(b, doff + i) == 44 ? (
        cur_idx == want ? wr64(wr64(wr64(b, 803112, doff + start), 803120, i - start), 803152, 1)
                        : wr64(wr64(b, 802896, cur_idx + 1), 802848, i + 1)
      ) : b
    )
  );

effect(mmap)
fn get_nth_dep(b:int, r:int, k:int) -> int =
  let z0 = get_col(b, r, 4) in
  let doff = rd64(z0, 802944) in
  let dlen = rd64(z0, 802952) in
  (dlen == 0 || (dlen == 1 && buf_byte(z0, doff) == 45)) ? wr64(z0, 803120, 0) : (
    let z1 = wr64(z0, 802960, doff) in
    let z2 = wr64(z1, 802968, dlen) in
    let z3 = wr64(z2, 802976, k) in
    let z4 = wr64(z3, 802896, 0) in
    let z5 = wr64(z4, 802848, 0) in
    let z6 = wr64(z5, 803120, 0) in
    let z7 = wr64(z6, 803152, 0) in
    iterate(step_nth_dep, dlen + 1, z7)
  );

// Clear SEEN_TBL
effect(mmap)
fn step_clear_seen(b:int, i:int) -> int =
  wr64(b, 851968 + i * 8, 0);

// Iterative post-order DFS for topological deps (exact match to selfhostSourcePaths)
effect(mmap)
fn step_dfs(b:int, _iter:int) -> int =
  (rd64(b, 803104) != 0 || rd64(b, 802984) <= 0) ? b : (
    let sp = rd64(b, 802984) in
    let top_row = rd64(b, 868352 + (sp - 1) * 8) in
    let top_dep = rd64(b, 876544 + (sp - 1) * 8) in
    let z0 = get_nth_dep(b, top_row, top_dep) in
    let tlen = rd64(z0, 803120) in
    tlen <= 0 ? (
      // Done with all deps of top_row: mark DONE, append to ORDER, pop
      let z1 = wr64(z0, 851968 + top_row * 8, 2) in
      let olen = rd64(z1, 802992) in
      let z2 = wr64(z1, 860160 + olen * 8, top_row) in
      let z3 = wr64(z2, 802992, olen + 1) in
      wr64(z3, 802984, sp - 1)
    ) : (
      let z1 = wr64(z0, 876544 + (sp - 1) * 8, top_dep + 1) in
      let toff = rd64(z1, 803112) in
      let dep_r = find_row(z1, toff, tlen) in
      dep_r < 0 ? wr64(z1, 803104, 3) : (
        let st = rd64(z1, 851968 + dep_r * 8) in
        st == 2 ? z1 : (
          st == 1 ? wr64(z1, 803104, 2) : (
            sp >= 1020 ? wr64(z1, 803104, 2) : (
              let z2 = wr64(z1, 851968 + dep_r * 8, 1) in
              let z3 = wr64(z2, 868352 + sp * 8, dep_r) in
              let z4 = wr64(z3, 876544 + sp * 8, 0) in
              wr64(z4, 802984, sp + 1)
            )
          )
        )
      )
    )
  );

effect(mmap)
fn step_emit_order(b:int, i:int) -> int =
  let olen = rd64(b, 802992) in
  i >= olen ? b : (
    let r = rd64(b, 860160 + i * 8) in
    let z0 = i > 0 ? out_ch(b, 44) : b in
    let z1 = get_col(z0, r, 0) in
    out_jstr(z1, rd64(z1, 802944), rd64(z1, 802952))
  );

// Source scanner helpers for describe
effect(mmap)
fn is_ident(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
fn is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

effect(mmap)
fn match_word(b:int, off:int, ln:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  off + ln > rd64(b, 803000) ? 0 : (
    (off > 0 && is_ident(buf_byte(b, 262144 + off - 1)) != 0) ? 0 : (
      (off + ln < rd64(b, 803000) && is_ident(buf_byte(b, 262144 + off + ln)) != 0) ? 0 : (
        let m0 = (ln < 1 || buf_byte(b, 262144 + off) == c0) ? 1 : 0 in
        let m1 = (ln < 2 || buf_byte(b, 262144 + off + 1) == c1) ? 1 : 0 in
        let m2 = (ln < 3 || buf_byte(b, 262144 + off + 2) == c2) ? 1 : 0 in
        let m3 = (ln < 4 || buf_byte(b, 262144 + off + 3) == c3) ? 1 : 0 in
        let m4 = (ln < 5 || buf_byte(b, 262144 + off + 4) == c4) ? 1 : 0 in
        let m5 = (ln < 6 || buf_byte(b, 262144 + off + 5) == c5) ? 1 : 0 in
        let m6 = (ln < 7 || buf_byte(b, 262144 + off + 6) == c6) ? 1 : 0 in
        let m7 = (ln < 8 || buf_byte(b, 262144 + off + 7) == c7) ? 1 : 0 in
        (m0 & m1 & m2 & m3 & m4 & m5 & m6 & m7)
      )
    )
  );

effect(mmap)
fn step_skip_ws(b:int, _i:int) -> int =
  let p = rd64(b, 802880) in
  p < rd64(b, 803000) && is_space(buf_byte(b, 262144 + p)) != 0
    ? wr64(b, 802880, p + 1) : b;

effect(mmap)
fn step_read_ident(b:int, _i:int) -> int =
  let p = rd64(b, 802888) in
  p < rd64(b, 803000) && is_ident(buf_byte(b, 262144 + p)) != 0
    ? wr64(b, 802888, p + 1) : b;

effect(mmap)
fn flush_pending_fn(b:int) -> int =
  rd64(b, 803040) == 0 ? b : (
    let sigs = rd64(b, 803080) in
    let z0 = sigs == 0 ? b : (
      let fc = rd64(b, 803008) in
      let z1 = fc > 1 ? out_ch(b, 44) : b in
      let z2 = out_bytes(z1, 794336, 8) in
      let z3 = out_jstr(z2, 262144 + rd64(z2, 803064), rd64(z2, 803072)) in
      let z4 = out_bytes(z3, 794216, 17) in
      let z5 = out_u64(z4, rd64(z4, 803048)) in
      let z6 = out_bytes(z5, 794240, 18) in
      let z7 = out_u64(z6, rd64(z6, 803056)) in
      out_ch(z7, 125)
    ) in
    wr64(z0, 803040, 0)
  );

// Scan source buffer line-by-line / token-by-token (skips // comments)
effect(mmap)
fn step_scan_src(b:int, i:int) -> int =
  let slen = rd64(b, 803000) in
  i >= slen ? b : (
    let c = buf_byte(b, 262144 + i) in
    let in_c = rd64(b, 803032) in
    in_c != 0 ? (c == 10 ? wr64(b, 803032, 0) : b) : (
      (c == 47 && i + 1 < slen && buf_byte(b, 262144 + i + 1) == 47)
        ? wr64(b, 803032, 1)
        : (
          // Check "fn " at start of line
          ((i == 0 || buf_byte(b, 262144 + i - 1) == 10) && match_word(b, i, 2, 102, 110, 0, 0, 0, 0, 0, 0) != 0) ? (
            let z0 = wr64(b, 802880, i + 2) in
            let z1 = iterate(step_skip_ws, 64, z0) in
            let ns = rd64(z1, 802880) in
            let z2 = wr64(z1, 802888, ns) in
            let z3 = iterate(step_read_ident, 128, z2) in
            let ne = rd64(z3, 802888) in
            ne <= ns ? z3 : (
              let z4 = flush_pending_fn(z3) in
              let z5 = wr64(z4, 803008, rd64(z4, 803008) + 1) in
              let z6 = wr64(z5, 803064, ns) in
              let z7 = wr64(z6, 803072, ne - ns) in
              let z8 = wr64(z7, 803048, 0) in
              let z9 = wr64(z8, 803056, 0) in
              wr64(z9, 803040, 1)
            )
          ) : (
            // Check "requires" (8)
            match_word(b, i, 8, 114, 101, 113, 117, 105, 114, 101, 115) != 0 ? (
              let z0 = wr64(b, 803016, rd64(b, 803016) + 1) in
              wr64(z0, 803048, rd64(z0, 803048) + 1)
            ) : (
              // Check "ensures" (7)
              match_word(b, i, 7, 101, 110, 115, 117, 114, 101, 115, 0) != 0 ? (
                let z0 = wr64(b, 803024, rd64(b, 803024) + 1) in
                wr64(z0, 803056, rd64(z0, 803056) + 1)
              ) : b
            )
          )
        )
    )
  );

// Subcommand handlers
effect(mmap, write)
fn cmd_count(b:int) -> int =
  let z0 = out_u64(b, rd64(b, 802824)) in
  let z1 = out_ch(z0, 10) in
  let _w = flush_out(z1, 1) in
  _w != 999999999 ? 0 : 0;

effect(mmap, write)
fn cmd_list(b:int) -> int =
  let z0 = out_ch(b, 91) in
  let z1 = iterate(step_list_rows, rd64(b, 802824), z0) in
  let z2 = out_ch(z1, 93) in
  let z3 = out_ch(z2, 10) in
  let _w = flush_out(z3, 1) in
  _w != 999999999 ? 0 : 0;

effect(mmap, write)
fn cmd_lookup(b:int, qoff:int) -> int =
  let qlen = cstr_len(b, qoff) in
  let r = find_row(b, qoff, qlen) in
  r < 0 ? (
    let z0 = out_bytes(b, 793888, 31) in
    let z1 = out_jstr(z0, qoff, qlen) in
    let z2 = out_ch(out_ch(z1, 125), 10) in
    let _w = flush_out(z2, 1) in
    _w != 999999999 ? 1 : 1
  ) : (
    let z0 = emit_row_json(b, r) in
    let z1 = out_ch(z0, 10) in
    let _w = flush_out(z1, 1) in
    _w != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_deps(b:int, qoff:int) -> int =
  let qlen = cstr_len(b, qoff) in
  let r = find_row(b, qoff, qlen) in
  r < 0 ? (
    let z0 = out_bytes(b, 793888, 31) in
    let z1 = out_jstr(z0, qoff, qlen) in
    let z2 = out_ch(out_ch(z1, 125), 10) in
    let _w = flush_out(z2, 1) in
    _w != 999999999 ? 1 : 1
  ) : (
    let z0 = iterate(step_clear_seen, rd64(b, 802824), b) in
    let z1 = wr64(z0, 851968 + r * 8, 1) in
    let z2 = wr64(z1, 868352, r) in
    let z3 = wr64(z2, 876544, 0) in
    let z4 = wr64(z3, 802984, 1) in
    let z5 = wr64(z4, 802992, 0) in
    let z6 = wr64(z5, 803104, 0) in
    let z7 = iterate(step_dfs, 8192, z6) in
    let err = rd64(z7, 803104) in
    err == 2 ? (
      let _w = fx_write(1, b + 793952, 30) in _w != 999999999 ? 2 : 2
    ) : err == 3 ? (
      let _w = fx_write(1, b + 793920, 31) in _w != 999999999 ? 3 : 3
    ) : (
      let z8 = out_ch(z7, 91) in
      let z9 = iterate(step_emit_order, rd64(z8, 802992), z8) in
      let z10 = out_ch(out_ch(z9, 93), 10) in
      let _w = flush_out(z10, 1) in
      _w != 999999999 ? 0 : 0
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_describe(b:int, qoff:int, sigs:int) -> int =
  let qlen = cstr_len(b, qoff) in
  let r = find_row(b, qoff, qlen) in
  r < 0 ? (
    let z0 = out_bytes(b, 793888, 31) in
    let z1 = out_jstr(z0, qoff, qlen) in
    let z2 = out_ch(out_ch(z1, 125), 10) in
    let _w = flush_out(z2, 1) in
    _w != 999999999 ? 1 : 1
  ) : (
    let z0 = get_col(b, r, 1) in
    let soff = rd64(z0, 802944) in
    let slen = rd64(z0, 802952) in
    let z1 = copy_slice_cstr(z0, 791552, soff, slen) in
    let nread = read_file_all(z1, 791552, 262144, 262140) in
    nread < 0 ? (
      let _w = fx_write(1, b + 793984, 34) in _w != 999999999 ? 4 : 4
    ) : (
      let z2 = wr64(z1, 803000, nread) in
      let z3 = wr64(z2, 803008, 0) in
      let z4 = wr64(z3, 803016, 0) in
      let z5 = wr64(z4, 803024, 0) in
      let z6 = wr64(z5, 803032, 0) in
      let z7 = wr64(z6, 803040, 0) in
      let z8 = wr64(z7, 803080, sigs) in
      let z9 = out_bytes(z8, 794120, 49) in
      let z10 = sigs != 0
        ? out_jstr(z9, 793696, 10)
        : out_jstr(z9, 793688, 7) in
      let z11 = out_bytes(z10, 794176, 12) in
      let z12 = out_ch(z11, 123) in
      let z13 = out_bytes(z12, 794024, 5) in
      let z14 = out_jstr(z13, qoff, qlen) in
      let z15 = out_bytes(z14, 794032, 10) in
      let z16 = out_jstr(z15, soff, slen) in
      // Scan counts (and if sigs!=0, we do a 2-pass: first pass counts, second pass prints functions)
      let z17 = sigs != 0 ? (
        // For summary header counts first, run count-only pass
        let zc0 = wr64(z16, 803080, 0) in
        let zc1 = iterate(step_scan_src, nread, zc0) in
        let zc2 = flush_pending_fn(zc1) in
        let tot_fn = rd64(zc2, 803008) in
        let tot_pre = rd64(zc2, 803016) in
        let tot_post = rd64(zc2, 803024) in
        let zc3 = out_bytes(zc2, 794192, 17) in
        let zc4 = out_u64(zc3, tot_fn) in
        let zc5 = out_bytes(zc4, 794216, 17) in
        let zc6 = out_u64(zc5, tot_pre) in
        let zc7 = out_bytes(zc6, 794240, 18) in
        let zc8 = out_u64(zc7, tot_post) in
        let zc9 = out_bytes(zc8, 794264, 55) in
        let zc10 = out_bytes(zc9, 794320, 14) in
        let zc11 = wr64(zc10, 803008, 0) in
        let zc12 = wr64(zc11, 803016, 0) in
        let zc13 = wr64(zc12, 803024, 0) in
        let zc14 = wr64(zc13, 803032, 0) in
        let zc15 = wr64(zc14, 803040, 0) in
        let zc16 = wr64(zc15, 803080, 1) in
        let zc17 = iterate(step_scan_src, nread, zc16) in
        let zc18 = flush_pending_fn(zc17) in
        let zc19 = out_ch(zc18, 93) in
        let zc20 = out_ch(zc19, 125) in
        let zc21 = out_bytes(zc20, 794352, 16) in
        let zc22 = out_u64(zc21, 1) in
        let zc23 = out_bytes(zc22, 794376, 22) in
        let zc24 = out_u64(zc23, tot_fn) in
        let zc25 = out_bytes(zc24, 794400, 23) in
        let zc26 = out_u64(zc25, tot_fn) in
        let zc27 = out_bytes(zc26, 794424, 15) in
        out_ch(out_ch(zc27, 125), 10)
      ) : (
        let zs0 = iterate(step_scan_src, nread, z16) in
        let zs1 = flush_pending_fn(zs0) in
        let tot_fn = rd64(zs1, 803008) in
        let tot_pre = rd64(zs1, 803016) in
        let tot_post = rd64(zs1, 803024) in
        let zs2 = out_bytes(zs1, 794192, 17) in
        let zs3 = out_u64(zs2, tot_fn) in
        let zs4 = out_bytes(zs3, 794216, 17) in
        let zs5 = out_u64(zs4, tot_pre) in
        let zs6 = out_bytes(zs5, 794240, 18) in
        let zs7 = out_u64(zs6, tot_post) in
        let zs8 = out_bytes(zs7, 794264, 55) in
        let zs9 = out_ch(zs8, 125) in
        let zs10 = out_bytes(zs9, 794352, 16) in
        let zs11 = out_u64(zs10, 1) in
        let zs12 = out_bytes(zs11, 794192, 17) in
        let zs13 = out_u64(zs12, tot_fn) in
        out_ch(out_ch(zs13, 125), 10)
      ) in
      let _w = flush_out(z17, 1) in
      _w != 999999999 ? 0 : 0
    )
  );

effect(mmap, openat, read, write, close)
fn run_main(b:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (
    let _w = fx_write(1, b + 793712, 132) in _w != 999999999 ? 2 : 2
  ) : (
    let z0 = copy_cstr(b, 790528, 793600) in
    let z1 = load_argv(z0, 1, 786432) in
    let has_flag = (argc >= 4 && cstr_eq(z1, 786432, 793624) != 0) ? 1 : 0 in
    let base = has_flag != 0 ? 3 : 1 in
    let z2 = has_flag != 0 ? load_argv(load_argv(z1, 2, 790528), base, 786432) : z1 in
    let z3 = wr64(z2, 802832, 0) in
    let mlen = read_file_all(z3, 790528, 0, 262140) in
    mlen < 0 ? (
      let _w = fx_write(1, b + 793848, 36) in _w != 999999999 ? 4 : 4
    ) : (
      let _nr = index_manifest(z3, mlen) in
      _nr < 0 ? 4 : cstr_eq(z3, 786432, 793640) != 0 ? cmd_count(z3) :
      cstr_eq(z3, 786432, 793648) != 0 ? cmd_list(z3) :
      cstr_eq(z3, 786432, 793656) != 0 ? (
        argc <= base + 1 ? (let _w = fx_write(1, b + 793712, 132) in _w != 999999999 ? 2 : 2) : (
          let z4 = load_argv(z3, base + 1, 792576) in
          cmd_lookup(z4, 792576)
        )
      ) :
      cstr_eq(z3, 786432, 793664) != 0 ? (
        argc <= base + 1 ? (let _w = fx_write(1, b + 793712, 132) in _w != 999999999 ? 2 : 2) : (
          let z4 = load_argv(z3, base + 1, 792576) in
          cmd_deps(z4, 792576)
        )
      ) :
      cstr_eq(z3, 786432, 793672) != 0 ? (
        argc <= base + 1 ? (let _w = fx_write(1, b + 793712, 132) in _w != 999999999 ? 2 : 2) : (
          let z4 = load_argv(z3, base + 1, 792576) in
          let sigs = argc > base + 2 ? (
            let z5 = load_argv(z4, base + 2, 788480) in
            cstr_eq(z5, 788480, 793696) != 0 ? 1 : 0
          ) : 0 in
          cmd_describe(z4, 792576, sigs)
        )
      ) : (
        let _w = fx_write(1, b + 793712, 132) in _w != 999999999 ? 2 : 2
      )
    )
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
    let rc = run_main(_p6) in
    fx_exit(rc)
  );
