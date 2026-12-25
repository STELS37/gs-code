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

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn is_norm(ai:int) -> int =
  ((eq_u56(ai, 0, 27423411004124461, 7) == 1) && (eq_u56(ai, 7, 28549014391253356, 7) == 1) && (eq_u56(ai, 14, 1685022836, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn is_fa(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 31632350171457069, 7) == 1) && (eq_u56(ai, 14, 31358571542031721, 7) == 1) && (eq_u56(ai, 21, 100, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn is_kw(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 113740959148845, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 19506845157971016, 7) in
  let w1 = put_u56(1, 20357866956212308, 7) in
  let w2 = put_u56(1, 21468322612990017, 7) in
  let w3 = put_u56(1, 22585430520452166, 7) in
  let w4 = put_u56(1, 9064585291322177, 7) in
  let w5 = put_u56(1, 2867776713212230, 7) in
  w0 + w1 + w2 + w3 + w4 + w5;
effect(write)
fn put_err_m(d:int) -> int =
  let w0 = put_u56(2, 26815230094099789, 7) in
  let w1 = put_u56(2, 19220890278841929, 7) in
  let w2 = put_u56(2, 667965, 3) in
  w0 + w1 + w2;
effect(write)
fn put_err_fa(d:int) -> int =
  let w0 = put_u56(2, 20635914817716550, 7) in
  let w1 = put_u56(2, 19227470486392159, 7) in
  let w2 = put_u56(2, 20631516804434271, 7) in
  let w3 = put_u56(2, 170999108, 4) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_c0(d:int) -> int =
  let w0 = put_u56(1, 23720092110769987, 7) in
  let w1 = put_u56(1, 170933573, 4) in
  w0 + w1;
effect(write)
fn put_c1(d:int) -> int =
  let w0 = put_u56(1, 23720092110769987, 7) in
  let w1 = put_u56(1, 170999109, 4) in
  w0 + w1;
fn to_up(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn m_ci_0(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 71) && (to_up(cli_argv_byte(ai, 1)) == 69) && (to_up(cli_argv_byte(ai, 2)) == 84) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn m_lo_0(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 103) && (cli_argv_byte(ai, 1) == 101) && (cli_argv_byte(ai, 2) == 116) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
effect(write)
fn put_m_0(d:int) -> int =
  put_u56(1, 173294919, 4);
fn m_ci_1(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 72) && (to_up(cli_argv_byte(ai, 1)) == 69) && (to_up(cli_argv_byte(ai, 2)) == 65) && (to_up(cli_argv_byte(ai, 3)) == 68) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn m_lo_1(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 104) && (cli_argv_byte(ai, 1) == 101) && (cli_argv_byte(ai, 2) == 97) && (cli_argv_byte(ai, 3) == 100) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
effect(write)
fn put_m_1(d:int) -> int =
  put_u56(1, 44094801224, 5);
fn m_ci_2(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 80) && (to_up(cli_argv_byte(ai, 1)) == 79) && (to_up(cli_argv_byte(ai, 2)) == 83) && (to_up(cli_argv_byte(ai, 3)) == 84) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn m_lo_2(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 112) && (cli_argv_byte(ai, 1) == 111) && (cli_argv_byte(ai, 2) == 115) && (cli_argv_byte(ai, 3) == 116) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
effect(write)
fn put_m_2(d:int) -> int =
  put_u56(1, 44364418896, 5);
fn m_ci_3(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 80) && (to_up(cli_argv_byte(ai, 1)) == 85) && (to_up(cli_argv_byte(ai, 2)) == 84) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn m_lo_3(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 112) && (cli_argv_byte(ai, 1) == 117) && (cli_argv_byte(ai, 2) == 116) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
effect(write)
fn put_m_3(d:int) -> int =
  put_u56(1, 173299024, 4);
fn m_ci_4(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 80) && (to_up(cli_argv_byte(ai, 1)) == 65) && (to_up(cli_argv_byte(ai, 2)) == 84) && (to_up(cli_argv_byte(ai, 3)) == 67) && (to_up(cli_argv_byte(ai, 4)) == 72) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn m_lo_4(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 112) && (cli_argv_byte(ai, 1) == 97) && (cli_argv_byte(ai, 2) == 116) && (cli_argv_byte(ai, 3) == 99) && (cli_argv_byte(ai, 4) == 104) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
effect(write)
fn put_m_4(d:int) -> int =
  put_u56(1, 11305483518288, 6);
fn m_ci_5(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 68) && (to_up(cli_argv_byte(ai, 1)) == 69) && (to_up(cli_argv_byte(ai, 2)) == 76) && (to_up(cli_argv_byte(ai, 3)) == 69) && (to_up(cli_argv_byte(ai, 4)) == 84) && (to_up(cli_argv_byte(ai, 5)) == 69) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn m_lo_5(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 100) && (cli_argv_byte(ai, 1) == 101) && (cli_argv_byte(ai, 2) == 108) && (cli_argv_byte(ai, 3) == 101) && (cli_argv_byte(ai, 4) == 116) && (cli_argv_byte(ai, 5) == 101) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_m_5(d:int) -> int =
  put_u56(1, 2890978009302340, 7);
fn m_ci_6(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 79) && (to_up(cli_argv_byte(ai, 1)) == 80) && (to_up(cli_argv_byte(ai, 2)) == 84) && (to_up(cli_argv_byte(ai, 3)) == 73) && (to_up(cli_argv_byte(ai, 4)) == 79) && (to_up(cli_argv_byte(ai, 5)) == 78) && (to_up(cli_argv_byte(ai, 6)) == 83) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn m_lo_6(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 111) && (cli_argv_byte(ai, 1) == 112) && (cli_argv_byte(ai, 2) == 116) && (cli_argv_byte(ai, 3) == 105) && (cli_argv_byte(ai, 4) == 111) && (cli_argv_byte(ai, 5) == 110) && (cli_argv_byte(ai, 6) == 115) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_m_6(d:int) -> int =
  let w0 = put_u56(1, 23448525506629711, 7) in
  let w1 = put_u56(1, 10, 1) in
  w0 + w1;
fn m_ci_7(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 84) && (to_up(cli_argv_byte(ai, 1)) == 82) && (to_up(cli_argv_byte(ai, 2)) == 65) && (to_up(cli_argv_byte(ai, 3)) == 67) && (to_up(cli_argv_byte(ai, 4)) == 69) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn m_lo_7(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 116) && (cli_argv_byte(ai, 1) == 114) && (cli_argv_byte(ai, 2) == 97) && (cli_argv_byte(ai, 3) == 99) && (cli_argv_byte(ai, 4) == 101) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
effect(write)
fn put_m_7(d:int) -> int =
  put_u56(1, 11292597375572, 6);
fn m_ci_8(ai:int) -> int =
  ((to_up(cli_argv_byte(ai, 0)) == 67) && (to_up(cli_argv_byte(ai, 1)) == 79) && (to_up(cli_argv_byte(ai, 2)) == 78) && (to_up(cli_argv_byte(ai, 3)) == 78) && (to_up(cli_argv_byte(ai, 4)) == 69) && (to_up(cli_argv_byte(ai, 5)) == 67) && (to_up(cli_argv_byte(ai, 6)) == 84) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn m_lo_8(ai:int) -> int =
  ((cli_argv_byte(ai, 0) == 99) && (cli_argv_byte(ai, 1) == 111) && (cli_argv_byte(ai, 2) == 110) && (cli_argv_byte(ai, 3) == 110) && (cli_argv_byte(ai, 4) == 101) && (cli_argv_byte(ai, 5) == 99) && (cli_argv_byte(ai, 6) == 116) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_m_8(d:int) -> int =
  let w0 = put_u56(1, 23717862989254467, 7) in
  let w1 = put_u56(1, 10, 1) in
  w0 + w1;
fn kw_bad_0(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 30510779525324645, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn kw_bad_1(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 32496484589199205, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn kw_bad_2(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 30510779525324645, 7) == 1) && (eq_u56(ai, 14, 28276606056163679, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn kw_bad_3(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 30510779525324645, 7) == 1) && (eq_u56(ai, 14, 28276606056818015, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn kw_bad_4(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 30510779525324645, 7) == 1) && (eq_u56(ai, 14, 28276606056818015, 7) == 1) && (eq_u56(ai, 21, 32762643747266405, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
fn kw_bad_5(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 30510779525324645, 7) == 1) && (eq_u56(ai, 14, 28276606056818015, 7) == 1) && (eq_u56(ai, 21, 33039664690782053, 7) == 1) && (eq_u56(ai, 28, 7566444, 3) == 1) && (cli_argv_byte(ai, 31) == 0)) ? 1 : 0;
fn kw_bad_6(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047228761458, 7) == 1) && (eq_u56(ai, 7, 30510779525324645, 7) == 1) && (eq_u56(ai, 14, 28276606056818015, 7) == 1) && (eq_u56(ai, 21, 111524990312293, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
effect(write, exit_group)
fn do_norm(d:int) -> int =
  m_ci_0(2) == 1 ? (let w = put_m_0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_1(2) == 1 ? (let w = put_m_1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_2(2) == 1 ? (let w = put_m_2(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_3(2) == 1 ? (let w = put_m_3(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_4(2) == 1 ? (let w = put_m_4(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_5(2) == 1 ? (let w = put_m_5(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_6(2) == 1 ? (let w = put_m_6(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_7(2) == 1 ? (let w = put_m_7(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_ci_8(2) == 1 ? (let w = put_m_8(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_m(0) in sys_exit(w < (0 - 1000000) ? 99 : 201))))))))));

effect(write, exit_group)
fn do_fa(d:int) -> int =
  m_lo_0(2) == 1 ? (let w = put_m_0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_1(2) == 1 ? (let w = put_m_1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_2(2) == 1 ? (let w = put_m_2(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_3(2) == 1 ? (let w = put_m_3(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_4(2) == 1 ? (let w = put_m_4(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_5(2) == 1 ? (let w = put_m_5(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_6(2) == 1 ? (let w = put_m_6(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_7(2) == 1 ? (let w = put_m_7(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (m_lo_8(2) == 1 ? (let w = put_m_8(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_fa(0) in sys_exit(w < (0 - 1000000) ? 99 : 201))))))))));

effect(write, exit_group)
fn do_kw(d:int) -> int =
  (cli_argv_byte(2, 0) == 0 || kw_bad_0(2) == 1 || kw_bad_1(2) == 1 || kw_bad_2(2) == 1 || kw_bad_3(2) == 1 || kw_bad_4(2) == 1 || kw_bad_5(2) == 1 || kw_bad_6(2) == 1) ?
    (let w = put_c0(0) in sys_exit(w < (0 - 1000000) ? 99 : 201)) :
    (let w = put_c1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  (ac == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((ac == 3 && is_norm(1) == 1) ? do_norm(0) :
   ((ac == 3 && is_fa(1) == 1) ? do_fa(0) :
    ((ac == 3 && is_kw(1) == 1) ? do_kw(0) : sys_exit(2))));

