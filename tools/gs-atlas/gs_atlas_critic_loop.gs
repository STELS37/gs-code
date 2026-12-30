// tools/gs-atlas/gs_atlas_critic_loop.gs
// Standalone pure-GS zero-libc Atlas critic & verification loop orchestrator.
// Wires independent critic gating across promoted live pure-GS helpers:
//   1. <root>/local/bin/gs-fn-lease        (mutual-exclusion lease acquire + guaranteed release)
//   2. <root>/local/bin/gs-critic-gate     (patch hygiene, DOC_COV=100%, DEBT_TAGS=0, FWD_LIFO_REV, binary W^X)
//   3. <root>/local/bin/gs-decoupled-bench (phase1 zero-libc/W^X/FD_DELTA + phase2 ROI/quiet-load gate)
//   4. <root>/local/bin/gs-live-pin        (atomic live trunk pointer verification + optional CAS SHA check)
//
// Safety: strict pre-mmap ru1 hard-fence (rc=28), zero libc, zero floats, zero imports.
// Usage:
//   gs_atlas_critic_loop --selftest
//   gs_atlas_critic_loop --verify --repo-root DIR --patch PATH --owner ID --scope NAME
//     [--base-ref REF] [--binary PATH] [--pin-path PATH] [--expected-pin-sha SHA]
//     [--lease-dir PATH] [--bench-lock PATH] [--phase2-strict] [--skip-phase2]

// ---- Memory & Buffer Helpers ----

/// Read a 64-bit unsigned integer from arena offset.
effect(mmap) fn acl_g64(mem:int, off:int) -> int = buf_u64(mem, off);

/// Write a 64-bit unsigned integer to arena offset and return zero.
effect(mmap) fn acl_s64(mem:int, off:int, val:int) -> int = buf_set_u64(mem, off, val) & 0;

/// Read a single unsigned byte from arena offset.
effect(mmap) fn acl_g8(mem:int, off:int) -> int = buf_byte(mem, off) & 255;

/// Write a single unsigned byte to arena offset and return zero.
effect(mmap) fn acl_s8(mem:int, off:int, val:int) -> int = buf_set_byte(mem, off, val & 255) & 0;

/// Read a little-endian 32-bit unsigned integer from arena offset.
effect(mmap) fn acl_g32(mem:int, off:int) -> int =
  acl_g8(mem, off) |
  (acl_g8(mem, off + 1) << 8) |
  (acl_g8(mem, off + 2) << 16) |
  (acl_g8(mem, off + 3) << 24);

/// One step comparing byte i of C strings p1 and p2 (0=cont, 1=eq, 2=neq).
effect(mmap) fn acl_streq_step(st:int, i:int, p1:int, p2:int) -> int =
  st != 0 ? st : (
    let c1 = buf_byte(p1, i) & 255 in
    let c2 = buf_byte(p2, i) & 255 in
    c1 != c2 ? 2 : (c1 == 0 ? 1 : 0)
  );

/// Compare two NUL-terminated C string pointers iteratively.
effect(mmap) fn acl_streq_loop(p1:int, p2:int, i:int, lim:int) -> int =
  iterate(acl_streq_step, lim, 0, p1, p2) == 1 ? 1 : 0;

/// Return 1 if two NUL-terminated C strings are equal, else 0.
effect(mmap) fn acl_streq(p1:int, p2:int) -> int =
  (p1 == 0 || p2 == 0) ? 0 : acl_streq_loop(p1, p2, 0, 1024);

/// One step copying byte i of src C string into mem+dst_off.
effect(mmap) fn acl_copy_cstr_step(acc:int, i:int, mem:int, dst_off:int, src:int) -> int =
  acc >= 0 ? acc : (
    let c = buf_byte(src, i) & 255 in
    c == 0 ? (let _z = acl_s8(mem, dst_off + i, 0) in i) : (
      let _w = acl_s8(mem, dst_off + i, c) in -1
    )
  );

/// Copy NUL-terminated C string from src pointer into mem+dst_off (max cap-1 bytes).
effect(mmap) fn acl_copy_cstr_loop(mem:int, dst_off:int, src:int, i:int, cap:int) -> int =
  cap <= 1 ? (let _z = acl_s8(mem, dst_off, 0) in 0) : (
    let r = iterate(acl_copy_cstr_step, cap - 1, -1, mem, dst_off, src) in
    r >= 0 ? r : (let _z = acl_s8(mem, dst_off + cap - 1, 0) in cap - 1)
  );

/// Copy src C string into arena buffer at dst_off and return length.
effect(mmap) fn acl_copy_cstr(mem:int, dst_off:int, src:int, cap:int) -> int =
  acl_copy_cstr_loop(mem, dst_off, src, 0, cap);

/// One step formatting one decimal digit of v backwards into mem+base.
effect(mmap) fn acl_fmt_u64_step(state:int, i:int, mem:int, base:int) -> int =
  let v = state >> 6 in
  let pos = state & 63 in
  v == 0 ? state : (
    let _w = acl_s8(mem, base + pos, 48 + (v % 10)) in
    ((v / 10) << 6) | ((pos - 1) & 63)
  );

/// Format unsigned decimal integer backwards into mem+base and return index before start.
effect(mmap) fn acl_fmt_u64_loop(mem:int, base:int, v:int, pos:int) -> int =
  iterate(acl_fmt_u64_step, 20, (v << 6) | (pos & 63), mem, base) & 63;

/// Emit unsigned integer v to fd using arena scratch at mem+9216.
effect(mmap, write) fn acl_write_u64(mem:int, fd:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) : (
    let start = acl_fmt_u64_loop(mem, 9216, v, 31) + 1 in
    sys_write(fd, mem + 9216 + start, 32 - start)
  );

/// Extract child exit code from wait4 status word (or 128+signal).
fn acl_wait_rc(ws:int) -> int =
  let sig = ws & 127 in
  sig == 0 ? ((ws >> 8) & 255) : (128 + sig);

// ---- Pre-mmap ru1 Hard-Fence ----

/// Return 1 if C string equals "ru1".
effect(mmap) fn acl_eq_ru1(p:int) -> int =
  p == 0 ? 0 : ((buf_byte(p, 0) & 255) == 114 && (buf_byte(p, 1) & 255) == 117 && (buf_byte(p, 2) & 255) == 49 && (buf_byte(p, 3) & 255) == 0 ? 1 : 0);

/// Return 1 if C string equals "--target=ru1".
effect(mmap) fn acl_eq_tgt_ru1(p:int) -> int =
  p == 0 ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 116 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 103 && (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 116 && (buf_byte(p, 8) & 255) == 61 && (buf_byte(p, 9) & 255) == 114 && (buf_byte(p, 10) & 255) == 117 && (buf_byte(p, 11) & 255) == 49 && (buf_byte(p, 12) & 255) == 0 ? 1 : 0);

/// Return 1 if C string equals "--host=ru1".
effect(mmap) fn acl_eq_host_ru1(p:int) -> int =
  p == 0 ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 104 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 115 && (buf_byte(p, 5) & 255) == 116 && (buf_byte(p, 6) & 255) == 61 && (buf_byte(p, 7) & 255) == 114 && (buf_byte(p, 8) & 255) == 117 && (buf_byte(p, 9) & 255) == 49 && (buf_byte(p, 10) & 255) == 0 ? 1 : 0);

/// Return 1 if C string equals "--target".
effect(mmap) fn acl_eq_tgt(p:int) -> int =
  p == 0 ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 116 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 103 && (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 116 && (buf_byte(p, 8) & 255) == 0 ? 1 : 0);

/// Return 1 if C string equals "--host".
effect(mmap) fn acl_eq_host(p:int) -> int =
  p == 0 ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 104 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 115 && (buf_byte(p, 5) & 255) == 116 && (buf_byte(p, 6) & 255) == 0 ? 1 : 0);


/// Check one CLI argument for exact ru1 targeting flags.
effect(mmap) fn acl_is_ru1_arg(p:int) -> int =
  p == 0 ? 0 : (
    acl_eq_ru1(p) == 1 ? 1 : (
    acl_eq_tgt_ru1(p) == 1 ? 1 : (
    acl_eq_host_ru1(p) == 1 ? 1 : 0))
  );

/// Check argv pair (i, i+1) for --target ru1 or --host ru1.
effect(mmap) fn acl_is_ru1_pair(argc:int, i:int) -> int =
  i + 1 >= argc ? 0 : (
    let p = cli_argv_ptr(i) in
    let n = cli_argv_ptr(i + 1) in
    ((acl_eq_tgt(p) == 1 || acl_eq_host(p) == 1) && acl_eq_ru1(n) == 1) ? 1 : 0
  );

/// One step checking CLI argument index i+1 for ru1 target violation.
effect(mmap) fn acl_ru1_scan_step(found:int, i:int, argc:int) -> int =
  found == 1 ? 1 : (
    let idx = i + 1 in
    (acl_is_ru1_arg(cli_argv_ptr(idx)) == 1 || acl_is_ru1_pair(argc, idx) == 1) ? 1 : 0
  );

/// Scan all CLI arguments iteratively for ru1 target violation.
effect(mmap) fn acl_ru1_scan(argc:int, i:int) -> int =
  argc <= 1 ? 0 : iterate(acl_ru1_scan_step, argc - 1, 0, argc);

/// Return 1 if ru1 target is requested in CLI arguments, else 0.
effect(mmap) fn acl_check_ru1_fence(argc:int) -> int = acl_ru1_scan(argc, 1);

/// Write static literal #0 into arena.
effect(mmap) fn acl_put_s0(mem:int) -> int =
  acl_s8(mem, 32768, 45) + acl_s8(mem, 32769, 45) + acl_s8(mem, 32770, 115) + acl_s8(mem, 32771, 101) + acl_s8(mem, 32772, 108) + acl_s8(mem, 32773, 102) + acl_s8(mem, 32774, 116) + acl_s8(mem, 32775, 101) + acl_s8(mem, 32776, 115) + acl_s8(mem, 32777, 116) + acl_s8(mem, 32778, 0);

/// Write static literal #1 into arena.
effect(mmap) fn acl_put_s1(mem:int) -> int =
  acl_s8(mem, 32784, 45) + acl_s8(mem, 32785, 45) + acl_s8(mem, 32786, 118) + acl_s8(mem, 32787, 101) + acl_s8(mem, 32788, 114) + acl_s8(mem, 32789, 105) + acl_s8(mem, 32790, 102) + acl_s8(mem, 32791, 121) + acl_s8(mem, 32792, 0);

/// Write static literal #2 into arena.
effect(mmap) fn acl_put_s2(mem:int) -> int =
  acl_s8(mem, 32800, 45) + acl_s8(mem, 32801, 45) + acl_s8(mem, 32802, 115) + acl_s8(mem, 32803, 107) + acl_s8(mem, 32804, 105) + acl_s8(mem, 32805, 112) + acl_s8(mem, 32806, 45) + acl_s8(mem, 32807, 112) + acl_s8(mem, 32808, 104) + acl_s8(mem, 32809, 97) + acl_s8(mem, 32810, 115) + acl_s8(mem, 32811, 101) + acl_s8(mem, 32812, 50) + acl_s8(mem, 32813, 0);

/// Write static literal #3 into arena.
effect(mmap) fn acl_put_s3(mem:int) -> int =
  acl_s8(mem, 32816, 45) + acl_s8(mem, 32817, 45) + acl_s8(mem, 32818, 112) + acl_s8(mem, 32819, 104) + acl_s8(mem, 32820, 97) + acl_s8(mem, 32821, 115) + acl_s8(mem, 32822, 101) + acl_s8(mem, 32823, 50) + acl_s8(mem, 32824, 45) + acl_s8(mem, 32825, 115) + acl_s8(mem, 32826, 116) + acl_s8(mem, 32827, 114) + acl_s8(mem, 32828, 105) + acl_s8(mem, 32829, 99) + acl_s8(mem, 32830, 116) + acl_s8(mem, 32831, 0);

/// Write static literal #4 into arena.
effect(mmap) fn acl_put_s4(mem:int) -> int =
  acl_s8(mem, 32832, 45) + acl_s8(mem, 32833, 45) + acl_s8(mem, 32834, 114) + acl_s8(mem, 32835, 101) + acl_s8(mem, 32836, 112) + acl_s8(mem, 32837, 111) + acl_s8(mem, 32838, 45) + acl_s8(mem, 32839, 114) + acl_s8(mem, 32840, 111) + acl_s8(mem, 32841, 111) + acl_s8(mem, 32842, 116) + acl_s8(mem, 32843, 0);

/// Write static literal #5 into arena.
effect(mmap) fn acl_put_s5(mem:int) -> int =
  acl_s8(mem, 32848, 45) + acl_s8(mem, 32849, 45) + acl_s8(mem, 32850, 98) + acl_s8(mem, 32851, 97) + acl_s8(mem, 32852, 115) + acl_s8(mem, 32853, 101) + acl_s8(mem, 32854, 45) + acl_s8(mem, 32855, 114) + acl_s8(mem, 32856, 101) + acl_s8(mem, 32857, 102) + acl_s8(mem, 32858, 0);

/// Write static literal #6 into arena.
effect(mmap) fn acl_put_s6(mem:int) -> int =
  acl_s8(mem, 32864, 45) + acl_s8(mem, 32865, 45) + acl_s8(mem, 32866, 112) + acl_s8(mem, 32867, 97) + acl_s8(mem, 32868, 116) + acl_s8(mem, 32869, 99) + acl_s8(mem, 32870, 104) + acl_s8(mem, 32871, 0);

/// Write static literal #7 into arena.
effect(mmap) fn acl_put_s7(mem:int) -> int =
  acl_s8(mem, 32872, 45) + acl_s8(mem, 32873, 45) + acl_s8(mem, 32874, 98) + acl_s8(mem, 32875, 105) + acl_s8(mem, 32876, 110) + acl_s8(mem, 32877, 97) + acl_s8(mem, 32878, 114) + acl_s8(mem, 32879, 121) + acl_s8(mem, 32880, 0);

/// Write static literal #8 into arena.
effect(mmap) fn acl_put_s8(mem:int) -> int =
  acl_s8(mem, 32888, 45) + acl_s8(mem, 32889, 45) + acl_s8(mem, 32890, 112) + acl_s8(mem, 32891, 105) + acl_s8(mem, 32892, 110) + acl_s8(mem, 32893, 45) + acl_s8(mem, 32894, 112) + acl_s8(mem, 32895, 97) + acl_s8(mem, 32896, 116) + acl_s8(mem, 32897, 104) + acl_s8(mem, 32898, 0);

/// Write static literal #9 into arena.
effect(mmap) fn acl_put_s9(mem:int) -> int =
  acl_s8(mem, 32904, 45) + acl_s8(mem, 32905, 45) + acl_s8(mem, 32906, 101) + acl_s8(mem, 32907, 120) + acl_s8(mem, 32908, 112) + acl_s8(mem, 32909, 101) + acl_s8(mem, 32910, 99) + acl_s8(mem, 32911, 116) + acl_s8(mem, 32912, 101) + acl_s8(mem, 32913, 100) + acl_s8(mem, 32914, 45) + acl_s8(mem, 32915, 112) + acl_s8(mem, 32916, 105) + acl_s8(mem, 32917, 110) + acl_s8(mem, 32918, 45) + acl_s8(mem, 32919, 115) + acl_s8(mem, 32920, 104) + acl_s8(mem, 32921, 97) + acl_s8(mem, 32922, 0);

/// Write static literal #10 into arena.
effect(mmap) fn acl_put_s10(mem:int) -> int =
  acl_s8(mem, 32928, 45) + acl_s8(mem, 32929, 45) + acl_s8(mem, 32930, 108) + acl_s8(mem, 32931, 101) + acl_s8(mem, 32932, 97) + acl_s8(mem, 32933, 115) + acl_s8(mem, 32934, 101) + acl_s8(mem, 32935, 45) + acl_s8(mem, 32936, 100) + acl_s8(mem, 32937, 105) + acl_s8(mem, 32938, 114) + acl_s8(mem, 32939, 0);

/// Write static literal #11 into arena.
effect(mmap) fn acl_put_s11(mem:int) -> int =
  acl_s8(mem, 32944, 45) + acl_s8(mem, 32945, 45) + acl_s8(mem, 32946, 111) + acl_s8(mem, 32947, 119) + acl_s8(mem, 32948, 110) + acl_s8(mem, 32949, 101) + acl_s8(mem, 32950, 114) + acl_s8(mem, 32951, 0);

/// Write static literal #12 into arena.
effect(mmap) fn acl_put_s12(mem:int) -> int =
  acl_s8(mem, 32952, 45) + acl_s8(mem, 32953, 45) + acl_s8(mem, 32954, 115) + acl_s8(mem, 32955, 99) + acl_s8(mem, 32956, 111) + acl_s8(mem, 32957, 112) + acl_s8(mem, 32958, 101) + acl_s8(mem, 32959, 0);

/// Write static literal #13 into arena.
effect(mmap) fn acl_put_s13(mem:int) -> int =
  acl_s8(mem, 32960, 45) + acl_s8(mem, 32961, 45) + acl_s8(mem, 32962, 98) + acl_s8(mem, 32963, 101) + acl_s8(mem, 32964, 110) + acl_s8(mem, 32965, 99) + acl_s8(mem, 32966, 104) + acl_s8(mem, 32967, 45) + acl_s8(mem, 32968, 108) + acl_s8(mem, 32969, 111) + acl_s8(mem, 32970, 99) + acl_s8(mem, 32971, 107) + acl_s8(mem, 32972, 0);

/// Write static literal #14 into arena.
effect(mmap) fn acl_put_s14(mem:int) -> int =
  acl_s8(mem, 32976, 97) + acl_s8(mem, 32977, 98) + acl_s8(mem, 32978, 99) + acl_s8(mem, 32979, 49) + acl_s8(mem, 32980, 50) + acl_s8(mem, 32981, 51) + acl_s8(mem, 32982, 0);

/// Write static literal #15 into arena.
effect(mmap) fn acl_put_s15(mem:int) -> int =
  acl_s8(mem, 32984, 114) + acl_s8(mem, 32985, 117) + acl_s8(mem, 32986, 49) + acl_s8(mem, 32987, 0);

/// Write static literal #16 into arena.
effect(mmap) fn acl_put_s16(mem:int) -> int =
  acl_s8(mem, 32992, 100) + acl_s8(mem, 32993, 101) + acl_s8(mem, 32994, 51) + acl_s8(mem, 32995, 0);

/// Write static literal #17 into arena.
effect(mmap) fn acl_put_s17(mem:int) -> int =
  acl_s8(mem, 33000, 72) + acl_s8(mem, 33001, 69) + acl_s8(mem, 33002, 65) + acl_s8(mem, 33003, 68) + acl_s8(mem, 33004, 0);

/// Write static literal #18 into arena.
effect(mmap) fn acl_put_s18(mem:int) -> int =
  acl_s8(mem, 33008, 47) + acl_s8(mem, 33009, 118) + acl_s8(mem, 33010, 97) + acl_s8(mem, 33011, 114) + acl_s8(mem, 33012, 47) + acl_s8(mem, 33013, 108) + acl_s8(mem, 33014, 105) + acl_s8(mem, 33015, 98) + acl_s8(mem, 33016, 47) + acl_s8(mem, 33017, 103) + acl_s8(mem, 33018, 115) + acl_s8(mem, 33019, 100) + acl_s8(mem, 33020, 47) + acl_s8(mem, 33021, 108) + acl_s8(mem, 33022, 105) + acl_s8(mem, 33023, 118) + acl_s8(mem, 33024, 101) + acl_s8(mem, 33025, 45) + acl_s8(mem, 33026, 112) + acl_s8(mem, 33027, 105) + acl_s8(mem, 33028, 110) + acl_s8(mem, 33029, 46) + acl_s8(mem, 33030, 106) + acl_s8(mem, 33031, 115) + acl_s8(mem, 33032, 111) + acl_s8(mem, 33033, 110) + acl_s8(mem, 33034, 0);

/// Write static literal #19 into arena.
effect(mmap) fn acl_put_s19(mem:int) -> int =
  acl_s8(mem, 33040, 47) + acl_s8(mem, 33041, 114) + acl_s8(mem, 33042, 117) + acl_s8(mem, 33043, 110) + acl_s8(mem, 33044, 47) + acl_s8(mem, 33045, 103) + acl_s8(mem, 33046, 115) + acl_s8(mem, 33047, 100) + acl_s8(mem, 33048, 47) + acl_s8(mem, 33049, 102) + acl_s8(mem, 33050, 110) + acl_s8(mem, 33051, 45) + acl_s8(mem, 33052, 108) + acl_s8(mem, 33053, 101) + acl_s8(mem, 33054, 97) + acl_s8(mem, 33055, 115) + acl_s8(mem, 33056, 101) + acl_s8(mem, 33057, 115) + acl_s8(mem, 33058, 0);

/// Write static literal #20 into arena.
effect(mmap) fn acl_put_s20(mem:int) -> int =
  acl_s8(mem, 33064, 80) + acl_s8(mem, 33065, 65) + acl_s8(mem, 33066, 84) + acl_s8(mem, 33067, 72) + acl_s8(mem, 33068, 61) + acl_s8(mem, 33069, 47) + acl_s8(mem, 33070, 117) + acl_s8(mem, 33071, 115) + acl_s8(mem, 33072, 114) + acl_s8(mem, 33073, 47) + acl_s8(mem, 33074, 108) + acl_s8(mem, 33075, 111) + acl_s8(mem, 33076, 99) + acl_s8(mem, 33077, 97) + acl_s8(mem, 33078, 108) + acl_s8(mem, 33079, 47) + acl_s8(mem, 33080, 98) + acl_s8(mem, 33081, 105) + acl_s8(mem, 33082, 110) + acl_s8(mem, 33083, 58) + acl_s8(mem, 33084, 47) + acl_s8(mem, 33085, 117) + acl_s8(mem, 33086, 115) + acl_s8(mem, 33087, 114) + acl_s8(mem, 33088, 47) + acl_s8(mem, 33089, 98) + acl_s8(mem, 33090, 105) + acl_s8(mem, 33091, 110) + acl_s8(mem, 33092, 58) + acl_s8(mem, 33093, 47) + acl_s8(mem, 33094, 98) + acl_s8(mem, 33095, 105) + acl_s8(mem, 33096, 110) + acl_s8(mem, 33097, 0);

/// Write static literal #21 into arena.
effect(mmap) fn acl_put_s21(mem:int) -> int =
  acl_s8(mem, 33104, 97) + acl_s8(mem, 33105, 98) + acl_s8(mem, 33106, 99) + acl_s8(mem, 33107, 49) + acl_s8(mem, 33108, 50) + acl_s8(mem, 33109, 51) + acl_s8(mem, 33110, 10) + acl_s8(mem, 33111, 13) + acl_s8(mem, 33112, 32) + acl_s8(mem, 33113, 0);

/// Write static literal #22 into arena.
effect(mmap) fn acl_put_s22(mem:int) -> int =
  acl_s8(mem, 33120, 47) + acl_s8(mem, 33121, 117) + acl_s8(mem, 33122, 115) + acl_s8(mem, 33123, 114) + acl_s8(mem, 33124, 47) + acl_s8(mem, 33125, 108) + acl_s8(mem, 33126, 111) + acl_s8(mem, 33127, 99) + acl_s8(mem, 33128, 97) + acl_s8(mem, 33129, 108) + acl_s8(mem, 33130, 47) + acl_s8(mem, 33131, 98) + acl_s8(mem, 33132, 105) + acl_s8(mem, 33133, 110) + acl_s8(mem, 33134, 47) + acl_s8(mem, 33135, 103) + acl_s8(mem, 33136, 115) + acl_s8(mem, 33137, 45) + acl_s8(mem, 33138, 102) + acl_s8(mem, 33139, 110) + acl_s8(mem, 33140, 45) + acl_s8(mem, 33141, 108) + acl_s8(mem, 33142, 101) + acl_s8(mem, 33143, 97) + acl_s8(mem, 33144, 115) + acl_s8(mem, 33145, 101) + acl_s8(mem, 33146, 0);

/// Write static literal #23 into arena.
effect(mmap) fn acl_put_s23(mem:int) -> int =
  acl_s8(mem, 33152, 45) + acl_s8(mem, 33153, 45) + acl_s8(mem, 33154, 100) + acl_s8(mem, 33155, 105) + acl_s8(mem, 33156, 114) + acl_s8(mem, 33157, 0);

/// Write static literal #24 into arena.
effect(mmap) fn acl_put_s24(mem:int) -> int =
  acl_s8(mem, 33160, 97) + acl_s8(mem, 33161, 99) + acl_s8(mem, 33162, 113) + acl_s8(mem, 33163, 117) + acl_s8(mem, 33164, 105) + acl_s8(mem, 33165, 114) + acl_s8(mem, 33166, 101) + acl_s8(mem, 33167, 0);

/// Write static literal #25 into arena.
effect(mmap) fn acl_put_s25(mem:int) -> int =
  acl_s8(mem, 33168, 45) + acl_s8(mem, 33169, 45) + acl_s8(mem, 33170, 116) + acl_s8(mem, 33171, 116) + acl_s8(mem, 33172, 108) + acl_s8(mem, 33173, 0);

/// Write static literal #26 into arena.
effect(mmap) fn acl_put_s26(mem:int) -> int =
  acl_s8(mem, 33176, 51) + acl_s8(mem, 33177, 48) + acl_s8(mem, 33178, 48) + acl_s8(mem, 33179, 0);

/// Write static literal #27 into arena.
effect(mmap) fn acl_put_s27(mem:int) -> int =
  acl_s8(mem, 33184, 114) + acl_s8(mem, 33185, 101) + acl_s8(mem, 33186, 108) + acl_s8(mem, 33187, 101) + acl_s8(mem, 33188, 97) + acl_s8(mem, 33189, 115) + acl_s8(mem, 33190, 101) + acl_s8(mem, 33191, 0);

/// Write static literal #28 into arena.
effect(mmap) fn acl_put_s28(mem:int) -> int =
  acl_s8(mem, 33192, 47) + acl_s8(mem, 33193, 117) + acl_s8(mem, 33194, 115) + acl_s8(mem, 33195, 114) + acl_s8(mem, 33196, 47) + acl_s8(mem, 33197, 108) + acl_s8(mem, 33198, 111) + acl_s8(mem, 33199, 99) + acl_s8(mem, 33200, 97) + acl_s8(mem, 33201, 108) + acl_s8(mem, 33202, 47) + acl_s8(mem, 33203, 98) + acl_s8(mem, 33204, 105) + acl_s8(mem, 33205, 110) + acl_s8(mem, 33206, 47) + acl_s8(mem, 33207, 103) + acl_s8(mem, 33208, 115) + acl_s8(mem, 33209, 45) + acl_s8(mem, 33210, 99) + acl_s8(mem, 33211, 114) + acl_s8(mem, 33212, 105) + acl_s8(mem, 33213, 116) + acl_s8(mem, 33214, 105) + acl_s8(mem, 33215, 99) + acl_s8(mem, 33216, 45) + acl_s8(mem, 33217, 103) + acl_s8(mem, 33218, 97) + acl_s8(mem, 33219, 116) + acl_s8(mem, 33220, 101) + acl_s8(mem, 33221, 0);

/// Write static literal #29 into arena.
effect(mmap) fn acl_put_s29(mem:int) -> int =
  acl_s8(mem, 33224, 47) + acl_s8(mem, 33225, 117) + acl_s8(mem, 33226, 115) + acl_s8(mem, 33227, 114) + acl_s8(mem, 33228, 47) + acl_s8(mem, 33229, 108) + acl_s8(mem, 33230, 111) + acl_s8(mem, 33231, 99) + acl_s8(mem, 33232, 97) + acl_s8(mem, 33233, 108) + acl_s8(mem, 33234, 47) + acl_s8(mem, 33235, 98) + acl_s8(mem, 33236, 105) + acl_s8(mem, 33237, 110) + acl_s8(mem, 33238, 47) + acl_s8(mem, 33239, 103) + acl_s8(mem, 33240, 115) + acl_s8(mem, 33241, 45) + acl_s8(mem, 33242, 100) + acl_s8(mem, 33243, 101) + acl_s8(mem, 33244, 99) + acl_s8(mem, 33245, 111) + acl_s8(mem, 33246, 117) + acl_s8(mem, 33247, 112) + acl_s8(mem, 33248, 108) + acl_s8(mem, 33249, 101) + acl_s8(mem, 33250, 100) + acl_s8(mem, 33251, 45) + acl_s8(mem, 33252, 98) + acl_s8(mem, 33253, 101) + acl_s8(mem, 33254, 110) + acl_s8(mem, 33255, 99) + acl_s8(mem, 33256, 104) + acl_s8(mem, 33257, 0);

/// Write static literal #30 into arena.
effect(mmap) fn acl_put_s30(mem:int) -> int =
  acl_s8(mem, 33264, 112) + acl_s8(mem, 33265, 104) + acl_s8(mem, 33266, 97) + acl_s8(mem, 33267, 115) + acl_s8(mem, 33268, 101) + acl_s8(mem, 33269, 49) + acl_s8(mem, 33270, 0);

/// Write static literal #31 into arena.
effect(mmap) fn acl_put_s31(mem:int) -> int =
  acl_s8(mem, 33272, 45) + acl_s8(mem, 33273, 45) + acl_s8(mem, 33274, 98) + acl_s8(mem, 33275, 105) + acl_s8(mem, 33276, 110) + acl_s8(mem, 33277, 0);

/// Write static literal #32 into arena.
effect(mmap) fn acl_put_s32(mem:int) -> int =
  acl_s8(mem, 33280, 45) + acl_s8(mem, 33281, 45) + acl_s8(mem, 33282, 115) + acl_s8(mem, 33283, 116) + acl_s8(mem, 33284, 114) + acl_s8(mem, 33285, 105) + acl_s8(mem, 33286, 99) + acl_s8(mem, 33287, 116) + acl_s8(mem, 33288, 0);

/// Write static literal #33 into arena.
effect(mmap) fn acl_put_s33(mem:int) -> int =
  acl_s8(mem, 33296, 47) + acl_s8(mem, 33297, 117) + acl_s8(mem, 33298, 115) + acl_s8(mem, 33299, 114) + acl_s8(mem, 33300, 47) + acl_s8(mem, 33301, 108) + acl_s8(mem, 33302, 111) + acl_s8(mem, 33303, 99) + acl_s8(mem, 33304, 97) + acl_s8(mem, 33305, 108) + acl_s8(mem, 33306, 47) + acl_s8(mem, 33307, 98) + acl_s8(mem, 33308, 105) + acl_s8(mem, 33309, 110) + acl_s8(mem, 33310, 47) + acl_s8(mem, 33311, 103) + acl_s8(mem, 33312, 115) + acl_s8(mem, 33313, 45) + acl_s8(mem, 33314, 108) + acl_s8(mem, 33315, 105) + acl_s8(mem, 33316, 118) + acl_s8(mem, 33317, 101) + acl_s8(mem, 33318, 45) + acl_s8(mem, 33319, 112) + acl_s8(mem, 33320, 105) + acl_s8(mem, 33321, 110) + acl_s8(mem, 33322, 0);

/// Write static literal #34 into arena.
effect(mmap) fn acl_put_s34(mem:int) -> int =
  acl_s8(mem, 33328, 45) + acl_s8(mem, 33329, 45) + acl_s8(mem, 33330, 112) + acl_s8(mem, 33331, 97) + acl_s8(mem, 33332, 116) + acl_s8(mem, 33333, 104) + acl_s8(mem, 33334, 0);

/// Write static literal #35 into arena.
effect(mmap) fn acl_put_s35(mem:int) -> int =
  acl_s8(mem, 33336, 118) + acl_s8(mem, 33337, 101) + acl_s8(mem, 33338, 114) + acl_s8(mem, 33339, 105) + acl_s8(mem, 33340, 102) + acl_s8(mem, 33341, 121) + acl_s8(mem, 33342, 0);

/// Write static literal #36 into arena.
effect(mmap) fn acl_put_s36(mem:int) -> int =
  acl_s8(mem, 33344, 103) + acl_s8(mem, 33345, 101) + acl_s8(mem, 33346, 116) + acl_s8(mem, 33347, 0);

/// Write static literal #37 into arena.
effect(mmap) fn acl_put_s37(mem:int) -> int =
  acl_s8(mem, 33352, 45) + acl_s8(mem, 33353, 45) + acl_s8(mem, 33354, 102) + acl_s8(mem, 33355, 111) + acl_s8(mem, 33356, 114) + acl_s8(mem, 33357, 109) + acl_s8(mem, 33358, 97) + acl_s8(mem, 33359, 116) + acl_s8(mem, 33360, 0);

/// Write static literal #38 into arena.
effect(mmap) fn acl_put_s38(mem:int) -> int =
  acl_s8(mem, 33368, 115) + acl_s8(mem, 33369, 104) + acl_s8(mem, 33370, 97) + acl_s8(mem, 33371, 0);

/// Write static literal #39 into arena.
effect(mmap) fn acl_put_s39(mem:int) -> int =
  acl_s8(mem, 33376, 112) + acl_s8(mem, 33377, 104) + acl_s8(mem, 33378, 97) + acl_s8(mem, 33379, 115) + acl_s8(mem, 33380, 101) + acl_s8(mem, 33381, 50) + acl_s8(mem, 33382, 0);

/// Write static literal #40 into arena.
effect(mmap) fn acl_put_s40(mem:int) -> int =
  acl_s8(mem, 33384, 45) + acl_s8(mem, 33385, 45) + acl_s8(mem, 33386, 99) + acl_s8(mem, 33387, 104) + acl_s8(mem, 33388, 101) + acl_s8(mem, 33389, 99) + acl_s8(mem, 33390, 107) + acl_s8(mem, 33391, 45) + acl_s8(mem, 33392, 111) + acl_s8(mem, 33393, 110) + acl_s8(mem, 33394, 108) + acl_s8(mem, 33395, 121) + acl_s8(mem, 33396, 0);

/// Write static literal #41 into arena.
effect(mmap) fn acl_put_s41(mem:int) -> int =
  acl_s8(mem, 33400, 45) + acl_s8(mem, 33401, 45) + acl_s8(mem, 33402, 108) + acl_s8(mem, 33403, 111) + acl_s8(mem, 33404, 99) + acl_s8(mem, 33405, 107) + acl_s8(mem, 33406, 45) + acl_s8(mem, 33407, 102) + acl_s8(mem, 33408, 105) + acl_s8(mem, 33409, 108) + acl_s8(mem, 33410, 101) + acl_s8(mem, 33411, 0);

/// Write static literal #42 into arena.
effect(mmap) fn acl_put_s42(mem:int) -> int =
  acl_s8(mem, 33416, 108) + acl_s8(mem, 33417, 101) + acl_s8(mem, 33418, 97) + acl_s8(mem, 33419, 115) + acl_s8(mem, 33420, 101) + acl_s8(mem, 33421, 95) + acl_s8(mem, 33422, 97) + acl_s8(mem, 33423, 99) + acl_s8(mem, 33424, 113) + acl_s8(mem, 33425, 117) + acl_s8(mem, 33426, 105) + acl_s8(mem, 33427, 114) + acl_s8(mem, 33428, 101) + acl_s8(mem, 33429, 0);

/// Write static literal #43 into arena.
effect(mmap) fn acl_put_s43(mem:int) -> int =
  acl_s8(mem, 33432, 99) + acl_s8(mem, 33433, 114) + acl_s8(mem, 33434, 105) + acl_s8(mem, 33435, 116) + acl_s8(mem, 33436, 105) + acl_s8(mem, 33437, 99) + acl_s8(mem, 33438, 95) + acl_s8(mem, 33439, 112) + acl_s8(mem, 33440, 97) + acl_s8(mem, 33441, 116) + acl_s8(mem, 33442, 99) + acl_s8(mem, 33443, 104) + acl_s8(mem, 33444, 0);

/// Write static literal #44 into arena.
effect(mmap) fn acl_put_s44(mem:int) -> int =
  acl_s8(mem, 33448, 99) + acl_s8(mem, 33449, 114) + acl_s8(mem, 33450, 105) + acl_s8(mem, 33451, 116) + acl_s8(mem, 33452, 105) + acl_s8(mem, 33453, 99) + acl_s8(mem, 33454, 95) + acl_s8(mem, 33455, 98) + acl_s8(mem, 33456, 105) + acl_s8(mem, 33457, 110) + acl_s8(mem, 33458, 0);

/// Write static literal #45 into arena.
effect(mmap) fn acl_put_s45(mem:int) -> int =
  acl_s8(mem, 33464, 98) + acl_s8(mem, 33465, 101) + acl_s8(mem, 33466, 110) + acl_s8(mem, 33467, 99) + acl_s8(mem, 33468, 104) + acl_s8(mem, 33469, 95) + acl_s8(mem, 33470, 112) + acl_s8(mem, 33471, 104) + acl_s8(mem, 33472, 97) + acl_s8(mem, 33473, 115) + acl_s8(mem, 33474, 101) + acl_s8(mem, 33475, 49) + acl_s8(mem, 33476, 0);

/// Write static literal #46 into arena.
effect(mmap) fn acl_put_s46(mem:int) -> int =
  acl_s8(mem, 33480, 108) + acl_s8(mem, 33481, 105) + acl_s8(mem, 33482, 118) + acl_s8(mem, 33483, 101) + acl_s8(mem, 33484, 95) + acl_s8(mem, 33485, 112) + acl_s8(mem, 33486, 105) + acl_s8(mem, 33487, 110) + acl_s8(mem, 33488, 95) + acl_s8(mem, 33489, 118) + acl_s8(mem, 33490, 101) + acl_s8(mem, 33491, 114) + acl_s8(mem, 33492, 105) + acl_s8(mem, 33493, 102) + acl_s8(mem, 33494, 121) + acl_s8(mem, 33495, 0);

/// Write static literal #47 into arena.
effect(mmap) fn acl_put_s47(mem:int) -> int =
  acl_s8(mem, 33496, 108) + acl_s8(mem, 33497, 105) + acl_s8(mem, 33498, 118) + acl_s8(mem, 33499, 101) + acl_s8(mem, 33500, 95) + acl_s8(mem, 33501, 112) + acl_s8(mem, 33502, 105) + acl_s8(mem, 33503, 110) + acl_s8(mem, 33504, 95) + acl_s8(mem, 33505, 99) + acl_s8(mem, 33506, 97) + acl_s8(mem, 33507, 115) + acl_s8(mem, 33508, 0);

/// Write static literal #48 into arena.
effect(mmap) fn acl_put_s48(mem:int) -> int =
  acl_s8(mem, 33512, 98) + acl_s8(mem, 33513, 101) + acl_s8(mem, 33514, 110) + acl_s8(mem, 33515, 99) + acl_s8(mem, 33516, 104) + acl_s8(mem, 33517, 95) + acl_s8(mem, 33518, 112) + acl_s8(mem, 33519, 104) + acl_s8(mem, 33520, 97) + acl_s8(mem, 33521, 115) + acl_s8(mem, 33522, 101) + acl_s8(mem, 33523, 50) + acl_s8(mem, 33524, 0);

/// Write static literal #49 into arena.
effect(mmap) fn acl_put_s49(mem:int) -> int =
  acl_s8(mem, 33528, 108) + acl_s8(mem, 33529, 101) + acl_s8(mem, 33530, 97) + acl_s8(mem, 33531, 115) + acl_s8(mem, 33532, 101) + acl_s8(mem, 33533, 95) + acl_s8(mem, 33534, 114) + acl_s8(mem, 33535, 101) + acl_s8(mem, 33536, 108) + acl_s8(mem, 33537, 101) + acl_s8(mem, 33538, 97) + acl_s8(mem, 33539, 115) + acl_s8(mem, 33540, 101) + acl_s8(mem, 33541, 0);

/// Populate static command/flag strings into arena at mem+32768.
effect(mmap) fn acl_init_strs(mem:int) -> int =
  acl_put_s0(mem) + acl_put_s1(mem) + acl_put_s2(mem) + acl_put_s3(mem) + acl_put_s4(mem) + acl_put_s5(mem) + acl_put_s6(mem) + acl_put_s7(mem) + acl_put_s8(mem) + acl_put_s9(mem) + acl_put_s10(mem) + acl_put_s11(mem) + acl_put_s12(mem) + acl_put_s13(mem) + acl_put_s14(mem) + acl_put_s15(mem) + acl_put_s16(mem) + acl_put_s17(mem) + acl_put_s18(mem) + acl_put_s19(mem) + acl_put_s20(mem) + acl_put_s21(mem) + acl_put_s22(mem) + acl_put_s23(mem) + acl_put_s24(mem) + acl_put_s25(mem) + acl_put_s26(mem) + acl_put_s27(mem) + acl_put_s28(mem) + acl_put_s29(mem) + acl_put_s30(mem) + acl_put_s31(mem) + acl_put_s32(mem) + acl_put_s33(mem) + acl_put_s34(mem) + acl_put_s35(mem) + acl_put_s36(mem) + acl_put_s37(mem) + acl_put_s38(mem) + acl_put_s39(mem) + acl_put_s40(mem) + acl_put_s41(mem) + acl_put_s42(mem) + acl_put_s43(mem) + acl_put_s44(mem) + acl_put_s45(mem) + acl_put_s46(mem) + acl_put_s47(mem) + acl_put_s48(mem) + acl_put_s49(mem);

// ---- Arena Offsets ----

/// Return arena byte size (256 KiB).
fn acl_arena_sz() -> int = 262144;

/// Return arena offset for repo_root string.
fn acl_off_repo() -> int = 1024;

/// Return arena offset for base_ref string.
fn acl_off_base() -> int = 2048;

/// Return arena offset for patch_path string.
fn acl_off_patch() -> int = 2560;

/// Return arena offset for binary_path string.
fn acl_off_bin() -> int = 3584;

/// Return arena offset for pin_path string.
fn acl_off_pin() -> int = 4608;

/// Return arena offset for expected_sha string.
fn acl_off_sha() -> int = 5632;

/// Return arena offset for lease_dir string.
fn acl_off_ldir() -> int = 5888;

/// Return arena offset for owner string.
fn acl_off_owner() -> int = 6912;

/// Return arena offset for scope string.
fn acl_off_scope() -> int = 7168;

/// Return arena offset for bench_lock string.
fn acl_off_block() -> int = 7424;

/// Return arena offset for pipe capture buffer.
fn acl_off_pipebuf() -> int = 8448;

/// Return arena offset for argv pointer array.
fn acl_off_argv() -> int = 256;

/// Return arena offset for envp pointer array.
fn acl_off_envp() -> int = 512;

/// Return arena offset for PATH environment string.
fn acl_off_env_path() -> int = 640;

// ---- Process Execution Helpers ----

/// Initialize minimal sanitized envp with PATH=<root>/local/bin:/usr/bin:/bin.
effect(mmap) fn acl_init_envp(mem:int) -> int =
  let _c = acl_copy_cstr(mem, acl_off_env_path(), mem + 33064, 64) in
  let _e0 = acl_s64(mem, acl_off_envp(), mem + acl_off_env_path()) in
  let _e1 = acl_s64(mem, acl_off_envp() + 8, 0) in
  0;

/// Write one argv slot pointer at index idx.
effect(mmap) fn acl_set_arg(mem:int, idx:int, ptr:int) -> int =
  acl_s64(mem, acl_off_argv() + (idx * 8), ptr);

/// Spawn binary with pre-populated argv array and return child exit code.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_spawn(mem:int, exe:int) -> int =
  let _z = acl_s64(mem, 152, 0) in
  let pid = sys_fork() in
  pid < 0 ? 127 : (
    pid == 0 ? (
      let _ex = sys_execve(exe, mem + acl_off_argv(), mem + acl_off_envp()) in
      sys_exit(127)
    ) : (
      let _wr = sys_wait4(pid, mem + 152, 0, 0) in
      _wr < 0 ? 127 : acl_wait_rc(acl_g32(mem, 152))
    )
  );

/// One step reading remaining bytes from fd into mem+buf_off.
effect(mmap, read) fn acl_read_all_step(state:int, i:int, mem:int, buf_off:int, fd_cap:int) -> int =
  let done = state >> 32 in
  let got = state & 4294967295 in
  let fd = fd_cap >> 32 in
  let cap = fd_cap & 4294967295 in
  (done != 0 || got >= cap) ? state : (
    let n = sys_read(fd, mem + buf_off + got, cap - got) in
    n <= 0 ? ((1 << 32) | got) : (got + n)
  );

/// Read all bytes from fd into mem+buf_off until EOF or cap.
effect(mmap, read) fn acl_read_all_loop(mem:int, fd:int, buf_off:int, got:int, cap:int) -> int =
  iterate(acl_read_all_step, 512, got, mem, buf_off, (fd << 32) | (cap & 4294967295)) & 4294967295;

/// Spawn binary, capture stdout into mem+acl_off_pipebuf(), return (rc<<32)|len.
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn acl_spawn_capture(mem:int, exe:int) -> int =
  let _z = acl_s64(mem, 144, 0) + acl_s64(mem, 152, 0) in
  let prc = sys_pipe2(mem + 144, 0) in
  prc < 0 ? (127 << 32) : (
    let rfd = acl_g32(mem, 144) in
    let wfd = acl_g32(mem, 148) in
    let pid = sys_fork() in
    pid < 0 ? (
      let _c = sys_close(rfd) + sys_close(wfd) in
      (127 << 32)
    ) : (
      pid == 0 ? (
        let _cr = sys_close(rfd) in
        let _d1 = sys_dup2(wfd, 1) in
        let _cw = sys_close(wfd) in
        let _ex = sys_execve(exe, mem + acl_off_argv(), mem + acl_off_envp()) in
        sys_exit(127)
      ) : (
        let _cw = sys_close(wfd) in
        let n = acl_read_all_loop(mem, rfd, acl_off_pipebuf(), 0, 500) in
        let _t = acl_s8(mem, acl_off_pipebuf() + n, 0) in
        let _cr = sys_close(rfd) in
        let _wr = sys_wait4(pid, mem + 152, 0, 0) in
        let rc = _wr < 0 ? 127 : acl_wait_rc(acl_g32(mem, 152)) in
        (rc << 32) | n
      )
    )
  );

/// One step stripping a trailing CR/LF/space/tab byte at off+rem-1.
effect(mmap) fn acl_trim_nl_step(state:int, i:int, mem:int, off:int) -> int =
  let done = state >> 32 in
  let rem = state & 4294967295 in
  (done != 0 || rem <= 0) ? state : (
    let c = acl_g8(mem, off + rem - 1) in
    (c == 10 || c == 13 || c == 32 || c == 9) ? (
      let _z = acl_s8(mem, off + rem - 1, 0) in rem - 1
    ) : ((1 << 32) | rem)
  );

/// Strip trailing CR/LF/space/tab bytes from captured buffer at off.
effect(mmap) fn acl_trim_nl_loop(mem:int, off:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(acl_trim_nl_step, n, n, mem, off) & 4294967295);

// ---- CLI Argument Parsing ----

/// Copy argv[i+1] into mem+dst_off and mark flag slot; return 0.
effect(mmap) fn acl_take_flag(mem:int, argc:int, i:int, dst_off:int, cap:int, flag_off:int) -> int =
  i + 1 >= argc ? acl_s64(mem, 16, 1) : (
    let _c = acl_copy_cstr(mem, dst_off, cli_argv_ptr(i + 1), cap) in
    acl_s64(mem, flag_off, 1) + acl_s64(mem, 24, 1)
  );

/// Parse a single CLI argument at index idx+1.
effect(mmap) fn acl_parse_step(mem:int, idx:int) -> int =
  let i = idx + 1 in
  acl_g64(mem, 16) != 0 ? mem : (
    acl_g64(mem, 24) == 1 ? (let _u = acl_s64(mem, 24, 0) in mem) : (
      let argc = acl_g64(mem, 0) in
      let p = cli_argv_ptr(i) in
      let _d =
        acl_streq(p, mem + 32768) == 1 ? acl_s64(mem, 8, 1) : (
        acl_streq(p, mem + 32784) == 1 ? acl_s64(mem, 8, 2) : (
        acl_streq(p, mem + 32800) == 1 ? acl_s64(mem, 32, 1) : (
        acl_streq(p, mem + 32816) == 1 ? acl_s64(mem, 40, 1) : (
        acl_streq(p, mem + 32832) == 1 ? acl_take_flag(mem, argc, i, acl_off_repo(), 1024, 48) : (
        acl_streq(p, mem + 32848) == 1 ? acl_take_flag(mem, argc, i, acl_off_base(), 512, 56) : (
        acl_streq(p, mem + 32864) == 1 ? acl_take_flag(mem, argc, i, acl_off_patch(), 1024, 64) : (
        acl_streq(p, mem + 32872) == 1 ? acl_take_flag(mem, argc, i, acl_off_bin(), 1024, 72) : (
        acl_streq(p, mem + 32888) == 1 ? acl_take_flag(mem, argc, i, acl_off_pin(), 1024, 80) : (
        acl_streq(p, mem + 32904) == 1 ? acl_take_flag(mem, argc, i, acl_off_sha(), 256, 88) : (
        acl_streq(p, mem + 32928) == 1 ? acl_take_flag(mem, argc, i, acl_off_ldir(), 1024, 96) : (
        acl_streq(p, mem + 32944) == 1 ? acl_take_flag(mem, argc, i, acl_off_owner(), 256, 104) : (
        acl_streq(p, mem + 32952) == 1 ? acl_take_flag(mem, argc, i, acl_off_scope(), 256, 112) : (
        acl_streq(p, mem + 32960) == 1 ? acl_take_flag(mem, argc, i, acl_off_block(), 1024, 120) : (
          acl_s64(mem, 16, 1)
        )))))))))))))) in
      mem + (_d & 0)
    )
  );

/// Populate default base_ref, pin_path, and lease_dir when omitted.
effect(mmap) fn acl_apply_defaults(mem:int) -> int =
  let _b = acl_g64(mem, 56) == 0 ? acl_copy_cstr(mem, acl_off_base(), mem + 33000, 512) : 0 in
  let _p = acl_g64(mem, 80) == 0 ? acl_copy_cstr(mem, acl_off_pin(), mem + 33008, 1024) : 0 in
  let _l = acl_g64(mem, 96) == 0 ? acl_copy_cstr(mem, acl_off_ldir(), mem + 33040, 1024) : 0 in
  0;

// ---- Stage Wrappers ----

/// Stage 1: acquire mutual-exclusion lease via live gs-fn-lease binary.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_lease_acquire(mem:int) -> int =
  let _a =
    acl_set_arg(mem, 0, mem + 33120) +
    acl_set_arg(mem, 1, mem + 33152) +
    acl_set_arg(mem, 2, mem + acl_off_ldir()) +
    acl_set_arg(mem, 3, mem + 33160) +
    acl_set_arg(mem, 4, mem + 32944) +
    acl_set_arg(mem, 5, mem + acl_off_owner()) +
    acl_set_arg(mem, 6, mem + 32952) +
    acl_set_arg(mem, 7, mem + acl_off_scope()) +
    acl_set_arg(mem, 8, mem + 33168) +
    acl_set_arg(mem, 9, mem + 33176) +
    acl_set_arg(mem, 10, 0) in
  let rc = acl_spawn(mem, mem + 33120) in
  let _h = rc == 0 ? acl_s64(mem, 128, 1) : 0 in
  rc + ((_a + _h) & 0);

/// Stage 6 (finally): release lease via live gs-fn-lease binary if held.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_lease_release(mem:int) -> int =
  acl_g64(mem, 128) == 0 ? 0 : (
    let _a =
      acl_set_arg(mem, 0, mem + 33120) +
      acl_set_arg(mem, 1, mem + 33152) +
      acl_set_arg(mem, 2, mem + acl_off_ldir()) +
      acl_set_arg(mem, 3, mem + 33184) +
      acl_set_arg(mem, 4, mem + 32944) +
      acl_set_arg(mem, 5, mem + acl_off_owner()) +
      acl_set_arg(mem, 6, mem + 32952) +
      acl_set_arg(mem, 7, mem + acl_off_scope()) +
      acl_set_arg(mem, 8, 0) in
    let rc = acl_spawn(mem, mem + 33120) in
    let _h = acl_s64(mem, 128, 0) in
    rc + ((_a + _h) & 0)
  );

/// Stage 2: run gs-critic-gate patch hygiene, doc coverage, debt, and FWD_LIFO_REV.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_critic_patch(mem:int) -> int =
  let _a =
    acl_set_arg(mem, 0, mem + 33192) +
    acl_set_arg(mem, 1, mem + 32832) +
    acl_set_arg(mem, 2, mem + acl_off_repo()) +
    acl_set_arg(mem, 3, mem + 32848) +
    acl_set_arg(mem, 4, mem + acl_off_base()) +
    acl_set_arg(mem, 5, mem + 32864) +
    acl_set_arg(mem, 6, mem + acl_off_patch()) +
    acl_set_arg(mem, 7, 0) in
  acl_spawn(mem, mem + 33192) + (_a & 0);

/// Stage 3a: run gs-critic-gate binary W^X and zero-libc verification.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_critic_bin(mem:int) -> int =
  let _a =
    acl_set_arg(mem, 0, mem + 33192) +
    acl_set_arg(mem, 1, mem + 32872) +
    acl_set_arg(mem, 2, mem + acl_off_bin()) +
    acl_set_arg(mem, 3, 0) in
  acl_spawn(mem, mem + 33192) + (_a & 0);

/// Stage 3b: run gs-decoupled-bench phase1 --strict on candidate binary.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_bench_p1(mem:int) -> int =
  let _a =
    acl_set_arg(mem, 0, mem + 33224) +
    acl_set_arg(mem, 1, mem + 33264) +
    acl_set_arg(mem, 2, mem + 33272) +
    acl_set_arg(mem, 3, mem + acl_off_bin()) +
    acl_set_arg(mem, 4, mem + 33280) +
    acl_set_arg(mem, 5, 0) in
  acl_spawn(mem, mem + 33224) + (_a & 0);

/// Stage 4a: verify live trunk pin integrity via gs-live-pin verify.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_pin_verify(mem:int) -> int =
  let _a =
    acl_set_arg(mem, 0, mem + 33296) +
    acl_set_arg(mem, 1, mem + 33328) +
    acl_set_arg(mem, 2, mem + acl_off_pin()) +
    acl_set_arg(mem, 3, mem + 33336) +
    acl_set_arg(mem, 4, 0) in
  acl_spawn(mem, mem + 33296) + (_a & 0);

/// Stage 4b: compare live pin commit SHA against expected CAS SHA.
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn acl_stage_pin_cas(mem:int) -> int =
  let _a =
    acl_set_arg(mem, 0, mem + 33296) +
    acl_set_arg(mem, 1, mem + 33328) +
    acl_set_arg(mem, 2, mem + acl_off_pin()) +
    acl_set_arg(mem, 3, mem + 33344) +
    acl_set_arg(mem, 4, mem + 33352) +
    acl_set_arg(mem, 5, mem + 33368) +
    acl_set_arg(mem, 6, 0) in
  let res = acl_spawn_capture(mem, mem + 33296) in
  let rc = res >> 32 in
  let n = acl_trim_nl_loop(mem, acl_off_pipebuf(), res & 4294967295) in
  rc != 0 ? rc : (
    (n > 0 && acl_streq(mem + acl_off_pipebuf(), mem + acl_off_sha()) == 1) ? 0 : 5
  ) + (_a & 0);

/// Stage 5: run gs-decoupled-bench phase2 --check-only with optional lock/strict flags.
effect(proc, mmap, fork, execve, wait4, exit_group) fn acl_stage_bench_p2(mem:int) -> int =
  let _a0 =
    acl_set_arg(mem, 0, mem + 33224) +
    acl_set_arg(mem, 1, mem + 33376) +
    acl_set_arg(mem, 2, mem + 33384) in
  let has_lk = acl_g64(mem, 120) in
  let has_st = acl_g64(mem, 40) in
  let n1 = has_lk == 1 ? (
    let _k = acl_set_arg(mem, 3, mem + 33400) + acl_set_arg(mem, 4, mem + acl_off_block()) in 5 + (_k & 0)
  ) : 3 in
  let n2 = has_st == 1 ? (
    let _s = acl_set_arg(mem, n1, mem + 33280) in n1 + 1 + (_s & 0)
  ) : n1 in
  let _z = acl_set_arg(mem, n2, 0) in
  acl_spawn(mem, mem + 33224) + ((_a0 + _z) & 0);

/// Print fail-closed rejection message, release lease if held, and return rc.
effect(proc, mmap, write, fork, execve, wait4, exit_group) fn acl_fail_stage(mem:int, stage:int, slen:int, rc:int) -> int =
  let rel_rc = acl_stage_lease_release(mem) in
  let _w =
    sys_write(2, "FAIL: CRITIC_LOOP=FAIL stage=", 29) +
    sys_write(2, stage, slen) +
    (let s_rc = " rc=" in sys_write(2, s_rc, 4)) +
    acl_write_u64(mem, 2, rc) +
    (let s_lr = " lease_rel=" in sys_write(2, s_lr, 11)) +
    acl_write_u64(mem, 2, rel_rc) +
    (let s_nl = "\n" in sys_write(2, s_nl, 1)) in
  (rc == 0 ? 1 : rc) + (_w & 0);

// ---- Full End-to-End Verify Pipeline ----

/// Run stages 1..6 sequentially with guaranteed lease release on exit.
effect(proc, mmap, write, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn acl_run_verify(mem:int) -> int =
  let _env = acl_init_envp(mem) in
  (acl_g64(mem, 48) == 0 || acl_g64(mem, 64) == 0 || acl_g64(mem, 104) == 0 || acl_g64(mem, 112) == 0) ? (
    let _w = sys_write(2, "ERR_CRITIC_LOOP_ARGS required: --repo-root --patch --owner --scope\n", 67) in
    2 + (_w & 0)
  ) : (
    let rc1 = acl_stage_lease_acquire(mem) in
    rc1 != 0 ? acl_fail_stage(mem, mem + 33416, 13, rc1) : (
      let rc2 = acl_stage_critic_patch(mem) in
      rc2 != 0 ? acl_fail_stage(mem, mem + 33432, 12, rc2) : (
        let has_bin = acl_g64(mem, 72) in
        let rc3a = has_bin == 1 ? acl_stage_critic_bin(mem) : 0 in
        rc3a != 0 ? acl_fail_stage(mem, mem + 33448, 10, rc3a) : (
          let rc3b = has_bin == 1 ? acl_stage_bench_p1(mem) : 0 in
          rc3b != 0 ? acl_fail_stage(mem, mem + 33464, 12, rc3b) : (
            let rc4a = acl_stage_pin_verify(mem) in
            rc4a != 0 ? acl_fail_stage(mem, mem + 33480, 15, rc4a) : (
              let rc4b = acl_g64(mem, 88) == 1 ? acl_stage_pin_cas(mem) : 0 in
              rc4b != 0 ? acl_fail_stage(mem, mem + 33496, 12, rc4b) : (
                let rc5 = acl_g64(mem, 32) == 1 ? 0 : acl_stage_bench_p2(mem) in
                rc5 != 0 ? acl_fail_stage(mem, mem + 33512, 12, rc5) : (
                  let rc6 = acl_stage_lease_release(mem) in
                  rc6 != 0 ? acl_fail_stage(mem, mem + 33528, 13, rc6) : (
                    let stages = 4 + (has_bin == 1 ? 2 : 0) + (acl_g64(mem, 88) == 1 ? 1 : 0) + (acl_g64(mem, 32) == 1 ? 0 : 1) in
                    let _w =
                      sys_write(1, "CRITIC_LOOP=PASS stages=", 24) +
                      acl_write_u64(mem, 1, stages) +
                      sys_write(1, " lease_released=1\n", 18) in
                    0 + ((_env + _w) & 0)
                  )
                )
              )
            )
          )
        )
      )
    )
  );

// ---- Self-Test (in-memory only, zero FDs opened) ----

/// Run deterministic in-memory unit self-tests for critic loop primitives.
effect(mmap, write) fn acl_run_selftest(mem:int) -> int =
  let _c1 = acl_copy_cstr(mem, 16384, mem + 33104, 64) in
  let n1 = acl_trim_nl_loop(mem, 16384, _c1) in
  let t1 = (n1 == 6 && acl_streq(mem + 16384, mem + 32976) == 1) ? 1 : 0 in
  let t2 = (acl_eq_ru1(mem + 32984) == 1 && acl_eq_ru1(mem + 32992) == 0) ? 1 : 0 in
  let t3 = (acl_wait_rc(0) == 0 && acl_wait_rc(5 << 8) == 5 && acl_wait_rc(9) == 137) ? 1 : 0 in
  let _e = acl_init_envp(mem) in
  let t4 = (acl_g64(mem, acl_off_envp()) == mem + acl_off_env_path() && acl_g64(mem, acl_off_envp() + 8) == 0) ? 1 : 0 in
  let _d = acl_apply_defaults(mem) in
  let t5 = acl_streq(mem + acl_off_base(), mem + 33000) == 1 ? 1 : 0 in
  let t6 = acl_streq(mem + acl_off_pin(), mem + 33008) == 1 ? 1 : 0 in
  let t7 = acl_streq(mem + acl_off_ldir(), mem + 33040) == 1 ? 1 : 0 in
  let pass = t1 + t2 + t3 + t4 + t5 + t6 + t7 in
  let ok = pass == 7 ? 1 : 0 in
  let _w =
    sys_write(1, "GS_ATLAS_CRITIC_LOOP_SELFTEST=", 30) +
    (ok == 1 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
    sys_write(1, " pass=", 6) +
    acl_write_u64(mem, 1, pass) +
    sys_write(1, "/7 ru1_fence=1 fail_closed=1\n", 29) in
  (ok == 1 ? 0 : 1) + ((_e + _d + _w) & 0);

// ---- Entry Point ----

/// Entry point with pre-mmap ru1 hard-fence (rc=28) and CLI dispatch.
effect(proc, mmap, write, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn main() -> int =
  let ac = cli_argc() in
  acl_check_ru1_fence(ac) == 1 ? (
    let _w = sys_write(2, "ERR_RU1_FENCED\n", 15) in
    sys_exit(28 + (_w & 0))
  ) : (
    let mem = sys_mmap_rw(acl_arena_sz()) in
    mem <= 0 ? sys_exit(1) : (
      let _si = acl_init_strs(mem) in
      let _s = acl_s64(mem, 0, ac + (_si & 0)) in
      let _m = ac > 1 ? iterate(acl_parse_step, ac - 1, mem) : mem in
      let _d = acl_apply_defaults(mem) in
      let mode = acl_g64(mem, 8) in
      let perr = acl_g64(mem, 16) in
      (perr != 0 || mode == 0) ? (
        let _u = sys_write(2, "Usage: gs_atlas_critic_loop [--selftest | --verify --repo-root DIR --patch PATH --owner ID --scope NAME ...]\n", 109) in
        sys_exit(2 + ((_s + _d + _u) & 0))
      ) : (
        mode == 1 ? sys_exit(acl_run_selftest(mem)) : sys_exit(acl_run_verify(mem))
      )
    )
  );
