// Pure-GS Universal Service Scaffold & NO-PER-PROJECT-KERNELS Governance Kernel
// Compiled by GS S1-S5 self-hosting compiler -> zero-libc static x86-64 ELF64.
// Region layout (256 ints = 256 byte slots):
//   buf[0..63]   = service name bytes (length = name_len)
//   buf[64..255] = target path bytes  (length = path_len)
// Modes:
//   mode == 0: Validate service name & target path (enforces NO-PER-PROJECT-KERNELS)
//              Returns: 0=PASS, 101=NAME_LEN, 102=NAME_CHAR, 103=TRAVERSAL,
//                       104=FORBIDDEN_APPS_PURE_GS, 105=PATH_LEN
//   mode == 1: Classify canonical GS platform layer from path
//              Returns: 104=FORBIDDEN, 1=COMPILER, 2=SUBSYSTEM, 3=STDLIB, 4=THIN_SERVICE
//   mode == 2: Built-in 12-vector deterministic self-test (returns 12 on 12/12 PASS)

fn gb(b:ints, i:int) -> int = ints_get(b, i, 0);

fn ss_is_name_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

fn ss_check_name_step(acc:int, i:int, buf:ints, nlen:int) -> int =
  acc != 0 ? acc :
  (i >= nlen ? 0 :
   (ss_is_name_char(gb(buf, i)) == 1 ? 0 : 102));

fn ss_check_dotdot_step(acc:int, i:int, buf:ints, plen:int) -> int =
  acc != 0 ? acc :
  (i + 1 >= plen ? 0 :
   ((gb(buf, 64 + i) == 46 && gb(buf, 64 + i + 1) == 46) ? 103 : 0));

fn ss_eq4(buf:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (gb(buf, p) == a && gb(buf, p + 1) == b &&
   gb(buf, p + 2) == c && gb(buf, p + 3) == d) ? 1 : 0;

fn ss_match_apps_pure_gs_at(buf:ints, p:int) -> int =
  (ss_eq4(buf, p, 97, 112, 112, 115) == 1 &&
   ss_eq4(buf, p + 4, 47, 112, 117, 114) == 1 &&
   ss_eq4(buf, p + 8, 101, 45, 103, 115) == 1) ? 1 : 0;

fn ss_check_apps_pure_gs_step(acc:int, i:int, buf:ints, plen:int) -> int =
  acc != 0 ? acc :
  (i + 12 > plen ? 0 :
   (ss_match_apps_pure_gs_at(buf, 64 + i) == 1 ? 104 : 0));

fn ss_match_subsystems_at(buf:ints, p:int) -> int =
  (ss_eq4(buf, p, 115, 117, 98, 115) == 1 &&
   ss_eq4(buf, p + 4, 121, 115, 116, 101) == 1 &&
   gb(buf, p + 8) == 109 && gb(buf, p + 9) == 115) ? 1 : 0;

fn ss_has_subsystems_step(acc:int, i:int, buf:ints, plen:int) -> int =
  acc != 0 ? acc :
  (i + 10 > plen ? 0 :
   (ss_match_subsystems_at(buf, 64 + i) == 1 ? 1 : 0));

fn ss_match_std_at(buf:ints, p:int, rem:int) -> int =
  (rem >= 4 && ss_eq4(buf, p, 115, 116, 100, 47) == 1) ? 1 :
  ((rem >= 6 && ss_eq4(buf, p, 115, 116, 100, 108) == 1 &&
    gb(buf, p + 4) == 105 && gb(buf, p + 5) == 98) ? 1 : 0);

fn ss_has_std_step(acc:int, i:int, buf:ints, plen:int) -> int =
  acc != 0 ? acc :
  (i >= plen ? 0 :
   (ss_match_std_at(buf, 64 + i, plen - i) == 1 ? 1 : 0));

fn ss_match_selfhost_at(buf:ints, p:int) -> int =
  (ss_eq4(buf, p, 115, 101, 108, 102) == 1 &&
   ss_eq4(buf, p + 4, 104, 111, 115, 116) == 1) ? 1 : 0;

fn ss_has_selfhost_step(acc:int, i:int, buf:ints, plen:int) -> int =
  acc != 0 ? acc :
  (i + 8 > plen ? 0 :
   (ss_match_selfhost_at(buf, 64 + i) == 1 ? 1 : 0));

fn ss_validate_path(buf:ints, plen:int) -> int =
  let dr = iterate(ss_check_dotdot_step, 192, 0, buf, plen) in
  dr != 0 ? dr : iterate(ss_check_apps_pure_gs_step, 192, 0, buf, plen);

fn ss_validate(buf:ints, nlen:int, plen:int) -> int =
  let nr = iterate(ss_check_name_step, 64, 0, buf, nlen) in
  (nlen < 1 || nlen > 64) ? 101 :
  (gb(buf, 0) == 45 ? 102 :
   (nr != 0 ? nr :
    ((plen < 1 || plen > 192) ? 105 : ss_validate_path(buf, plen))));

fn ss_classify(buf:ints, plen:int) -> int =
  (plen < 1 || plen > 192) ? 105 :
  (iterate(ss_check_apps_pure_gs_step, 192, 0, buf, plen) != 0 ? 104 :
   (iterate(ss_has_subsystems_step, 192, 0, buf, plen) != 0 ? 2 :
    (iterate(ss_has_std_step, 192, 0, buf, plen) != 0 ? 3 :
     (iterate(ss_has_selfhost_step, 192, 0, buf, plen) != 0 ? 1 : 4))));

fn ss_set4(b:ints, p:int, a:int, x:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(b, p, a), p + 1, x), p + 2, c), p + 3, d);

fn ss_fill_valid_name(b:ints) -> ints =
  ints_set(ints_set(ss_set4(b, 0, 115, 109, 115, 45), 4, 118), 5, 50);

fn ss_fill_tmp_path(b:ints) -> ints =
  ss_set4(ss_set4(b, 64, 47, 116, 109, 112), 68, 47, 115, 118, 99);

fn ss_fill_apps_pure_gs_path(b:ints) -> ints =
  let b1 = ss_set4(ss_set4(b, 64, 47, 115, 114, 118), 68, 47, 97, 112, 112) in
  let b2 = ss_set4(ss_set4(b1, 72, 115, 47, 112, 117), 76, 114, 101, 45, 103) in
  ints_set(b2, 80, 115);

fn ss_fill_dotdot_path(b:ints) -> ints =
  ints_set(ints_set(ints_set(ss_set4(b, 64, 47, 116, 47, 46), 68, 46), 69, 47), 70, 120);

fn ss_fill_subsystems_path(b:ints) -> ints =
  ints_set(ints_set(ss_set4(ss_set4(b, 64, 115, 117, 98, 115), 68, 121, 115, 116, 101), 72, 109), 73, 115);

fn ss_fill_selfhost_path(b:ints) -> ints =
  ss_set4(ss_set4(b, 64, 115, 101, 108, 102), 68, 104, 111, 115, 116);

fn ss_selftest(buf:ints) -> ints =
  let b1 = ss_fill_tmp_path(ss_fill_valid_name(buf)) in
  let t1 = ss_validate(b1, 6, 8) == 0 ? 1 : 0 in
  let t2 = ss_validate(b1, 0, 8) == 101 ? 1 : 0 in
  let t3 = ss_validate(b1, 65, 8) == 101 ? 1 : 0 in
  let t4 = ss_validate(b1, 6, 0) == 105 ? 1 : 0 in
  let t5 = ss_validate(b1, 6, 193) == 105 ? 1 : 0 in
  let b2 = ints_set(b1, 0, 45) in
  let t6 = ss_validate(b2, 6, 8) == 102 ? 1 : 0 in
  let b3 = ints_set(b2, 0, 65) in
  let t7 = ss_validate(b3, 6, 8) == 102 ? 1 : 0 in
  let b4 = ss_fill_dotdot_path(ss_fill_valid_name(b3)) in
  let t8 = ss_validate(b4, 6, 7) == 103 ? 1 : 0 in
  let b5 = ss_fill_apps_pure_gs_path(b4) in
  let t9 = ss_validate(b5, 6, 17) == 104 ? 1 : 0 in
  let t10 = ss_classify(b5, 17) == 104 ? 1 : 0 in
  let b6 = ss_fill_subsystems_path(b5) in
  let t11 = ss_classify(b6, 10) == 2 ? 1 : 0 in
  let b7 = ss_fill_selfhost_path(b6) in
  let t12 = (ss_classify(b7, 8) == 1 && ss_is_name_char(95) == 1) ? 1 : 0 in
  ints_set(b7, 255, t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12);

fn gs_service_scaffold(buf:ints, mode:int, name_len:int, path_len:int) -> ints =
  mode == 0 ? ints_set(buf, 255, ss_validate(buf, name_len, path_len)) :
  (mode == 1 ? ints_set(buf, 255, ss_classify(buf, path_len)) :
   (mode == 2 ? ss_selftest(buf) : ints_set(buf, 255, 999)));
