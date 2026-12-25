// Pure-GS Zero-Libc Native Runtime Engine: app_runtime (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_app_runtime.c

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

// Byte-exact argv[a] == argv[b] comparison (0=mismatch, 1=equal+NUL, 2=equal+continue)
fn eq1(a:int, b:int, pos:int) -> int =
  let ca = cli_argv_byte(a, pos) in
  let cb = cli_argv_byte(b, pos) in
  ca != cb ? 0 : (ca == 0 ? 1 : 2);

fn eq4(a:int, b:int, pos:int) -> int =
  let r0 = eq1(a, b, pos) in r0 != 2 ? r0 :
  (let r1 = eq1(a, b, pos + 1) in r1 != 2 ? r1 :
   (let r2 = eq1(a, b, pos + 2) in r2 != 2 ? r2 :
    eq1(a, b, pos + 3)));

fn eq16(a:int, b:int, pos:int) -> int =
  let r0 = eq4(a, b, pos) in r0 != 2 ? r0 :
  (let r1 = eq4(a, b, pos + 4) in r1 != 2 ? r1 :
   (let r2 = eq4(a, b, pos + 8) in r2 != 2 ? r2 :
    eq4(a, b, pos + 12)));

fn eq64(a:int, b:int, pos:int) -> int =
  let r0 = eq16(a, b, pos) in r0 != 2 ? r0 :
  (let r1 = eq16(a, b, pos + 16) in r1 != 2 ? r1 :
   (let r2 = eq16(a, b, pos + 32) in r2 != 2 ? r2 :
    eq16(a, b, pos + 48)));

fn argv_eq(a:int, b:int) -> int =
  let r0 = eq64(a, b, 0) in r0 != 2 ? r0 :
  (let r1 = eq64(a, b, 64) in r1 != 2 ? r1 :
   (let r2 = eq64(a, b, 128) in r2 != 2 ? r2 :
    (let r3 = eq64(a, b, 192) in r3 == 1 ? 1 : 0)));

// Parse signed decimal i64 (0=bad, 1=done(NUL), 2=digit)
fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d1_ok(ai, pos + 1) in r1 != 2 ? r1 :
   (let r2 = d1_ok(ai, pos + 2) in r2 != 2 ? r2 :
    (let r3 = d1_ok(ai, pos + 3) in r3 != 2 ? r3 :
     d1_ok(ai, pos + 4))));

fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos + 5) in r1 != 2 ? r1 :
   (let r2 = d5_ok(ai, pos + 10) in r2 != 2 ? r2 :
    (let r3 = d5_ok(ai, pos + 15) in r3 == 1 ? 1 :
     (r3 == 2 && cli_argv_byte(ai, pos + 20) == 0 ? 1 : 0))));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));

fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc :
  (let a0 = acc * 10 + (c0 - 48) in
   let c1 = cli_argv_byte(ai, pos + 1) in c1 == 0 ? a0 :
   (let a1 = a0 * 10 + (c1 - 48) in
    let c2 = cli_argv_byte(ai, pos + 2) in c2 == 0 ? a1 :
    (let a2 = a1 * 10 + (c2 - 48) in
     let c3 = cli_argv_byte(ai, pos + 3) in c3 == 0 ? a2 :
     (let a3 = a2 * 10 + (c3 - 48) in
      let c4 = cli_argv_byte(ai, pos + 4) in c4 == 0 ? a3 :
      a3 * 10 + (c4 - 48)))));

fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in
  d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos + 5, a0) in
   d5_ok(ai, pos + 5) == 1 ? a1 :
   (let a2 = d5_acc(ai, pos + 10, a1) in
    d5_ok(ai, pos + 10) == 1 ? a2 :
    d5_acc(ai, pos + 15, a2)));

fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 33531239721104229, 7) in
  let w3 = put_u56(2, 32419613314936425, 7) in
  let w4 = put_u56(2, 9095530095671913, 7) in
  let w5 = put_u56(2, 22589771877733189, 7) in
  let w6 = put_u56(2, 27423354979908640, 7) in
  let w7 = put_u56(2, 31641111632897134, 7) in
  let w8 = put_u56(2, 9099911514837792, 7) in
  let w9 = put_u56(2, 21427644693565251, 7) in
  let w10 = put_u56(2, 29382388750503493, 7) in
  let w11 = put_u56(2, 33325588314547045, 7) in
  let w12 = put_u56(2, 19512342716368160, 7) in
  let w13 = put_u56(2, 20370997006114902, 7) in
  let w14 = put_u56(2, 23731064946578241, 7) in
  let w15 = put_u56(2, 22314727372051039, 7) in
  let w16 = put_u56(2, 2894272181854036, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 26828428411884110, 7) in
  let w1 = put_u56(1, 19506750735406418, 7) in
  let w2 = put_u56(1, 19514434297090911, 7) in
  let w3 = put_u56(1, 11318570472531, 6) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_window_args(d:int) -> int =
  let w0 = put_u56(2, 22035687793644101, 7) in
  let w1 = put_u56(2, 20075164072365892, 7) in
  let w2 = put_u56(2, 2643, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_window_bounds(d:int) -> int =
  let w0 = put_u56(2, 22035687793644101, 7) in
  let w1 = put_u56(2, 24012519506399044, 7) in
  let w2 = put_u56(2, 173229134, 4) in
  w0 + w1 + w2;

effect(write)
fn put_err_clip_args(d:int) -> int =
  let w0 = put_u56(2, 20631525545628229, 7) in
  let w1 = put_u56(2, 2906315554905936, 7) in
  w0 + w1;

effect(write)
fn put_err_clip_neg(d:int) -> int =
  let w0 = put_u56(2, 20631525545628229, 7) in
  let w1 = put_u56(2, 11301221719888, 6) in
  w0 + w1;

effect(write)
fn put_err_rev_args(d:int) -> int =
  let w0 = put_u56(2, 24283068085981765, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_rev_mismatch(d:int) -> int =
  let w0 = put_u56(2, 24283068085981765, 7) in
  let w1 = put_u56(2, 21778363149013833, 7) in
  let w2 = put_u56(2, 20340227475067721, 7) in
  let w3 = put_u56(2, 10, 1) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_rev_ok(d:int) -> int =
  let w0 = put_u56(1, 22042224532604243, 7) in
  let w1 = put_u56(1, 21197894141170271, 7) in
  let w2 = put_u56(1, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_start_eq(d:int) -> int =
  put_u56(1, 67570344490099, 6);

effect(write)
fn put_count_eq(d:int) -> int =
  put_u56(1, 17297991344808736, 7);

effect(write)
fn put_count_zero(d:int) -> int =
  let w0 = put_u56(1, 17297991344808736, 7) in
  let w1 = put_u56(1, 2608, 2) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_window_size(ai:int) -> int =
  ((eq_u56(ai, 0, 12797694262012279, 7) == 1) && (eq_u56(ai, 7, 1702521203, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_demand_clip(ai:int) -> int =
  ((eq_u56(ai, 0, 12776799195719012, 7) == 1) && (eq_u56(ai, 7, 1885957219, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_check_rev(ai:int) -> int =
  ((eq_u56(ai, 0, 32138086597355619, 7) == 1) && (eq_u56(ai, 7, 30309, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

effect(write, exit_group)
fn cmd_window_size(ac:int) -> int =
  (ac != 5 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ?
    (let w = put_err_window_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let vp = parse_i64_val(2) in
   let est = parse_i64_val(3) in
   let gap = parse_i64_val(4) in
   let stride = est + gap in
   (vp < 0 || stride <= 0) ?
     (let w = put_err_window_bounds(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let raw_sz = vp == 0 ? 1 : ((vp + stride - 1) / stride) in
    let sz = raw_sz < 1 ? 1 : raw_sz in
    let w0 = sys_write_i64(1, sz) in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_demand_clip(ac:int) -> int =
  (ac != 5 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ?
    (let w = put_err_clip_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let start = parse_i64_val(2) in
   let count = parse_i64_val(3) in
   let len = parse_i64_val(4) in
   (start < 0 || count < 0 || len < 0) ?
     (let w = put_err_clip_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (start >= len || count == 0) ?
     (let w0 = put_start_eq(0) in
      let w1 = sys_write_i64(1, start < len ? start : len) in
      let w2 = put_count_zero(0) in
      sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)) :
   (let end0 = start + count in
    let end = end0 > len ? len : end0 in
    let w0 = put_start_eq(0) in
    let w1 = sys_write_i64(1, start) in
    let w2 = put_count_eq(0) in
    let w3 = sys_write_i64(1, end - start) in
    let w4 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_check_rev(ac:int) -> int =
  ac != 6 ?
    (let w = put_err_rev_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (argv_eq(2, 4) == 0 || argv_eq(3, 5) == 0) ?
    (let w = put_err_rev_mismatch(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let w = put_rev_ok(0) in
   sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn gs_nr_app_runtime_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_window_size(1) == 1 ? cmd_window_size(ac) :
  is_demand_clip(1) == 1 ? cmd_demand_clip(ac) :
  is_check_rev(1) == 1 ? cmd_check_rev(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
