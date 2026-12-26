// ls-lint-yaml-cfg-hdr-pure-gs: standalone pure-GS zero-libc .ls-lint.yml validator
// Single flat iterate() FSM per case, strictly linear s:ints, zero nested iterate().

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ctrl(c:int) -> int = (((c >= 0) && (c < 32) && (c != 9) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;
fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;

fn m_top_ls(s:ints, len:int) -> int = ((len == 2) && (rd(s, 700) == 108) && (rd(s, 701) == 115)) ? 1 : 0;
fn m_top_ignore(s:ints, len:int) -> int = ((len == 6) && (rd(s, 700) == 105) && (rd(s, 701) == 103) && (rd(s, 702) == 110) && (rd(s, 703) == 111) && (rd(s, 704) == 114) && (rd(s, 705) == 101)) ? 1 : 0;
fn m_tok_lower(s:ints, len:int) -> int = ((len == 9) && (rd(s, 800) == 108) && (rd(s, 801) == 111) && (rd(s, 802) == 119) && (rd(s, 803) == 101) && (rd(s, 804) == 114) && (rd(s, 805) == 99) && (rd(s, 806) == 97) && (rd(s, 807) == 115) && (rd(s, 808) == 101)) ? 1 : 0;
fn m_tok_kebab(s:ints, len:int) -> int = ((len == 10) && (rd(s, 800) == 107) && (rd(s, 801) == 101) && (rd(s, 802) == 98) && (rd(s, 803) == 97) && (rd(s, 804) == 98) && (rd(s, 805) == 45) && (rd(s, 806) == 99) && (rd(s, 807) == 97) && (rd(s, 808) == 115) && (rd(s, 809) == 101)) ? 1 : 0;
fn m_tok_snake(s:ints, len:int) -> int = ((len == 10) && (rd(s, 800) == 115) && (rd(s, 801) == 110) && (rd(s, 802) == 97) && (rd(s, 803) == 107) && (rd(s, 804) == 101) && (rd(s, 805) == 95) && (rd(s, 806) == 99) && (rd(s, 807) == 97) && (rd(s, 808) == 115) && (rd(s, 809) == 101)) ? 1 : 0;
fn m_tok_camel(s:ints, len:int) -> int = ((len == 9) && (rd(s, 800) == 99) && (rd(s, 801) == 97) && (rd(s, 802) == 109) && (rd(s, 803) == 101) && (rd(s, 804) == 108) && (rd(s, 805) == 67) && (rd(s, 806) == 97) && (rd(s, 807) == 115) && (rd(s, 808) == 101)) ? 1 : 0;
fn m_tok_pascal(s:ints, len:int) -> int = ((len == 10) && (rd(s, 800) == 80) && (rd(s, 801) == 97) && (rd(s, 802) == 115) && (rd(s, 803) == 99) && (rd(s, 804) == 97) && (rd(s, 805) == 108) && (rd(s, 806) == 67) && (rd(s, 807) == 97) && (rd(s, 808) == 115) && (rd(s, 809) == 101)) ? 1 : 0;
fn m_tok_screaming(s:ints, len:int) -> int = ((len == 20) && (rd(s, 800) == 83) && (rd(s, 801) == 67) && (rd(s, 802) == 82) && (rd(s, 803) == 69) && (rd(s, 804) == 65) && (rd(s, 805) == 77) && (rd(s, 806) == 73) && (rd(s, 807) == 78) && (rd(s, 808) == 71) && (rd(s, 809) == 95) && (rd(s, 810) == 83) && (rd(s, 811) == 78) && (rd(s, 812) == 65) && (rd(s, 813) == 75) && (rd(s, 814) == 69) && (rd(s, 815) == 95) && (rd(s, 816) == 67) && (rd(s, 817) == 65) && (rd(s, 818) == 83) && (rd(s, 819) == 69)) ? 1 : 0;
fn m_tok_pointcase(s:ints, len:int) -> int = ((len == 9) && (rd(s, 800) == 112) && (rd(s, 801) == 111) && (rd(s, 802) == 105) && (rd(s, 803) == 110) && (rd(s, 804) == 116) && (rd(s, 805) == 99) && (rd(s, 806) == 97) && (rd(s, 807) == 115) && (rd(s, 808) == 101)) ? 1 : 0;
fn m_tok_regex(s:ints, len:int) -> int =
  ((len > 6) && (rd(s, 800) == 114) && (rd(s, 801) == 101) && (rd(s, 802) == 103) && (rd(s, 803) == 101) && (rd(s, 804) == 120) && (rd(s, 805) == 58)) ? 1 : 0;
fn is_valid_tok(s:ints, len:int) -> int =
  ((len > 0) && ((m_tok_lower(s, len) == 1) || (m_tok_kebab(s, len) == 1) || (m_tok_snake(s, len) == 1) || (m_tok_camel(s, len) == 1) || (m_tok_pascal(s, len) == 1) || (m_tok_screaming(s, len) == 1) || (m_tok_pointcase(s, len) == 1) || (m_tok_regex(s, len) == 1))) ? 1 : 0;

fn is_dup_hash(s:ints, h:int) -> int = ((rd(s, 600) == h) || (rd(s, 601) == h) || (rd(s, 602) == h) || (rd(s, 603) == h) || (rd(s, 604) == h) || (rd(s, 605) == h) || (rd(s, 606) == h) || (rd(s, 607) == h) || (rd(s, 608) == h) || (rd(s, 609) == h) || (rd(s, 610) == h) || (rd(s, 611) == h) || (rd(s, 612) == h) || (rd(s, 613) == h) || (rd(s, 614) == h) || (rd(s, 615) == h)) ? 1 : 0;

fn rec_key_hash(s:ints, active:int) -> ints =
  let v1 = rd(s, 524) in
  let v2 = (v1 == 0) ? 1 : v1 in
  let v3 = (active == 1) ? is_dup_hash(s, v2) : 0 in
  let v4 = rd(s, 513) in
  let s5 = wr(s, 513, (((active == 1) && (v3 == 1)) && (v4 == 0)) ? 4 : v4) in
  let v6 = rd(s5, 530) in
  let v7 = ((active == 1) && (v3 == 0) && (v6 < 16)) ? 1 : 0 in
  let v8 = (v6 < 16) ? (600 + v6) : 615 in
  let v9 = rd(s5, v8) in
  let s10 = wr(s5, v8, (v7 == 1) ? v2 : v9) in
  let s11 = wr(s10, 530, (v7 == 1) ? (v6 + 1) : v6) in
  s11;

fn do_top_col(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 546) in
  let v3 = rd(s, 541) in
  let v4 = rd(s, 523) in
  let v5 = ((v1 == 1) && (v2 == 1) && (v3 == 58)) ? 1 : 0 in
  let v6 = ((v5 == 1) && (m_top_ls(s, v4) == 1)) ? 1 : 0 in
  let v7 = ((v5 == 1) && (m_top_ignore(s, v4) == 1)) ? 1 : 0 in
  let v8 = rd(s, 513) in
  let s9 = wr(s, 513, (((v5 == 1) && (v6 == 0) && (v7 == 0)) && (v8 == 0)) ? 2 : v8) in
  let v10 = rd(s9, 515) in
  let v11 = rd(s9, 513) in
  let s12 = wr(s9, 513, (((v6 == 1) && (v10 == 1)) && (v11 == 0)) ? 3 : v11) in
  let v13 = rd(s12, 516) in
  let v14 = rd(s12, 513) in
  let s15 = wr(s12, 513, (((v7 == 1) && (v13 == 1)) && (v14 == 0)) ? 3 : v14) in
  let s16 = wr(s15, 515, (v6 == 1) ? 1 : v10) in
  let s17 = wr(s16, 516, (v7 == 1) ? 1 : v13) in
  let v18 = rd(s17, 514) in
  let s19 = wr(s17, 514, (v6 == 1) ? 1 : ((v7 == 1) ? 2 : v18)) in
  s19;

fn do_key_a(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 541) in
  let v3 = rd(s, 544) in
  let v4 = rd(s, 546) in
  let v5 = rd(s, 523) in
  let v6 = rd(s, 513) in
  let s7 = wr(s, 513, (((v1 == 1) && (v4 == 1) && (v3 == 1)) && (v6 == 0)) ? 2 : v6) in
  let s8 = do_top_col(s7) in
  let v9 = rd(s8, 513) in
  let s10 = wr(s8, 513, (((v1 == 1) && (v4 == 4) && (v3 == 1)) && (v9 == 0)) ? 7 : v9) in
  let v11 = rd(s10, 513) in
  let s12 = wr(s10, 513, (((v1 == 1) && (v4 == 4) && (v2 == 58) && (v5 == 0)) && (v11 == 0)) ? 7 : v11) in
  let s13 = rec_key_hash(s12, ((v1 == 1) && (v4 == 4) && (v2 == 58) && (v5 > 0)) ? 1 : 0) in
  s13;

fn do_key_b(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 541) in
  let v3 = rd(s, 544) in
  let v4 = rd(s, 545) in
  let v5 = rd(s, 546) in
  let v6 = rd(s, 547) in
  let v7 = rd(s, 548) in
  let v8 = rd(s, 523) in
  let v9 = ((v1 == 1) && (v5 == 0) && (v2 != 32) && (v2 != 9) && (v3 == 0) && (v4 == 0)) ? 1 : 0 in
  let v10 = ((v1 == 1) && (v5 == 1) && (v2 != 58) && (v3 == 0) && (v4 == 0) && (is_ws(v2) == 0)) ? 1 : 0 in
  let v11 = ((v1 == 1) && (v5 == 4) && (v2 != 58) && (v3 == 0) && (v4 == 0)) ? 1 : 0 in
  let v12 = (((v10 == 1) || (v11 == 1)) && (v8 < 63)) ? 1 : 0 in
  let v13 = ((v9 == 1) && ((v6 == 0) || ((v6 > 0) && (v7 == 1)))) ? 1 : 0 in
  let s14 = wr(s, 550, v9) in
  let s15 = wr(s14, 551, v11) in
  let s16 = wr(s15, 552, v12) in
  let s17 = wr(s16, 553, v13) in
  let v18 = (v8 < 63) ? (700 + v8) : 763 in
  let v19 = rd(s17, v18) in
  let s20 = wr(s17, v18, (v12 == 1) ? v2 : v19) in
  let v21 = rd(s20, 700) in
  let s22 = wr(s20, 700, (v13 == 1) ? v2 : v21) in
  s22;

fn do_key_c(s:ints) -> ints =
  let v1 = rd(s, 541) in
  let v2 = rd(s, 547) in
  let v3 = rd(s, 548) in
  let v4 = rd(s, 550) in
  let v5 = rd(s, 551) in
  let v6 = rd(s, 552) in
  let v7 = rd(s, 553) in
  let v8 = rd(s, 523) in
  let v9 = rd(s, 524) in
  let v10 = ((v4 == 1) && (v2 > 0) && (v3 == 1)) ? 1 : 0 in
  let s11 = wr(s, 523, (v7 == 1) ? 1 : ((v6 == 1) ? (v8 + 1) : v8)) in
  let v12 = (((v2 * 97 + 5381) * 131 + v1 + 17) % 1000000007) in
  let v13 = ((v9 * 131 + v1 + 17) % 1000000007) in
  let s14 = wr(s11, 524, (v10 == 1) ? v12 : ((v5 == 1) ? v13 : v9)) in
  s14;

fn do_tok_a(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 541) in
  let v3 = rd(s, 544) in
  let v4 = rd(s, 545) in
  let v5 = rd(s, 546) in
  let v6 = rd(s, 526) in
  let v7 = ((v1 == 1) && (v5 == 5) && (v2 == 124)) ? 1 : 0 in
  let v8 = ((v1 == 1) && (v5 == 6) && (v2 == 124)) ? 1 : 0 in
  let v9 = ((v1 == 1) && (v5 == 6) && ((v3 == 1) || (v4 == 1))) ? 1 : 0 in
  let v10 = ((v1 == 1) && (v5 == 7) && ((v3 == 1) || (v4 == 1) || (v2 == 124))) ? 1 : 0 in
  let v11 = is_valid_tok(s, v6) in
  let v12 = rd(s, 513) in
  let s13 = wr(s, 513, (((v7 == 1) || (v10 == 1)) && (v12 == 0)) ? 8 : v12) in
  let v14 = rd(s13, 513) in
  let s15 = wr(s13, 513, ((((v8 == 1) || (v9 == 1)) && (v11 == 0)) && (v14 == 0)) ? 8 : v14) in
  let v16 = rd(s15, 517) in
  let s17 = wr(s15, 517, ((v9 == 1) && (v11 == 1)) ? (v16 + 1) : v16) in
  s17;

fn do_tok_b(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 541) in
  let v3 = rd(s, 544) in
  let v4 = rd(s, 545) in
  let v5 = rd(s, 546) in
  let v6 = rd(s, 525) in
  let v7 = rd(s, 526) in
  let v8 = ((v1 == 1) && ((v5 == 5) || (v5 == 7)) && (is_ws(v2) == 0) && (v3 == 0) && (v4 == 0) && (v2 != 124)) ? 1 : 0 in
  let v9 = ((v1 == 1) && (v5 == 6) && (v2 == 124)) ? 1 : 0 in
  let v10 = ((v1 == 1) && (v5 == 6) && (v2 != 124) && (v3 == 0) && (v4 == 0)) ? 1 : 0 in
  let v11 = (v8 == 1) ? 0 : v6 in
  let v12 = ((v8 == 1) || (v10 == 1)) ? 1 : 0 in
  let v13 = (v11 < 63) ? (800 + v11) : 863 in
  let v14 = rd(s, v13) in
  let s15 = wr(s, v13, ((v12 == 1) && (v11 < 63)) ? v2 : v14) in
  let s16 = wr(s15, 525, (v9 == 1) ? 0 : ((v12 == 1) ? (v11 + 1) : v6)) in
  let s17 = wr(s16, 526, (v9 == 1) ? 0 : ((v8 == 1) ? 1 : (((v10 == 1) && (is_ws(v2) == 0)) ? (v11 + 1) : v7))) in
  s17;

fn do_phase_step(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 541) in
  let v3 = rd(s, 542) in
  let v4 = rd(s, 543) in
  let v5 = rd(s, 544) in
  let v6 = rd(s, 545) in
  let v7 = rd(s, 546) in
  let v8 = rd(s, 547) in
  let v9 = rd(s, 548) in
  let v10 = ((v1 == 1) && (v7 == 0) && (v2 == 32)) ? 1 : 0 in
  let v11 = ((v1 == 1) && (v7 == 0) && (v2 != 32) && (v2 != 9) && (v5 == 0) && (v6 == 0)) ? 1 : 0 in
  let v12 = ((v1 == 1) && (v7 == 1) && (v2 == 58)) ? 1 : 0 in
  let v13 = ((v1 == 1) && (v7 == 31) && (is_ws(v2) == 0) && (v5 == 0) && (v6 == 0)) ? 1 : 0 in
  let v14 = ((v1 == 1) && (v7 == 4) && (v2 == 58)) ? 1 : 0 in
  let v15 = ((v1 == 1) && (v7 == 5) && (is_ws(v2) == 0) && (v5 == 0) && (v6 == 0) && (v2 != 124)) ? 1 : 0 in
  let v16 = ((v1 == 1) && (v7 == 6) && (v2 == 124)) ? 1 : 0 in
  let v17 = ((v1 == 1) && (v7 == 7) && (is_ws(v2) == 0) && (v5 == 0) && (v6 == 0) && (v2 != 124)) ? 1 : 0 in
  let v18 = (v3 == 1) ? 0 : ((v4 == 1) ? 10 : ((v6 == 1) ? 9 : (((v11 == 1) && (v8 == 0)) ? 1 : (((v11 == 1) && (v8 > 0) && (v9 == 1)) ? 4 : (((v11 == 1) && (v8 > 0) && (v9 == 2)) ? 3 : ((v12 == 1) ? 2 : (((v1 == 1) && (v7 == 3)) ? 31 : ((v13 == 1) ? 32 : ((v14 == 1) ? 5 : ((v15 == 1) ? 6 : ((v16 == 1) ? 7 : ((v17 == 1) ? 6 : v7)))))))))))) in
  let s19 = wr(s, 520, v18) in
  let s20 = wr(s19, 521, (v3 == 1) ? 0 : ((v10 == 1) ? (v8 + 1) : v8)) in
  let s21 = wr(s20, 522, (v3 == 1) ? 10 : v2) in
  s21;

fn step_checks_a(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 549) in
  let v3 = rd(s, 541) in
  let v4 = rd(s, 544) in
  let v5 = rd(s, 545) in
  let v6 = rd(s, 546) in
  let v7 = rd(s, 547) in
  let v8 = rd(s, 548) in
  let v9 = rd(s, 513) in
  let s10 = wr(s, 513, (((v2 == 1) && (is_ctrl(v3) == 1)) && (v9 == 0)) ? 1 : v9) in
  let v11 = rd(s10, 513) in
  let s12 = wr(s10, 513, (((v1 == 1) && (v6 == 0) && (v3 == 9)) && (v11 == 0)) ? 1 : v11) in
  let v13 = ((v1 == 1) && (v6 == 0) && (v3 != 32) && (v3 != 9) && (v4 == 0) && (v5 == 0)) ? 1 : 0 in
  let v14 = rd(s12, 513) in
  let s15 = wr(s12, 513, (((v13 == 1) && (v7 > 0) && (v8 == 0)) && (v14 == 0)) ? 5 : v14) in
  let v16 = ((v13 == 1) && (v7 > 0) && (v8 == 2)) ? 1 : 0 in
  let v17 = rd(s15, 519) in
  let v18 = rd(s15, 513) in
  let s19 = wr(s15, 513, (((v16 == 1) && (v17 != -1) && (v7 != v17)) && (v18 == 0)) ? 5 : v18) in
  let s20 = wr(s19, 519, ((v16 == 1) && (v17 == -1)) ? v7 : v17) in
  let v21 = rd(s20, 513) in
  let s22 = wr(s20, 513, (((v16 == 1) && (v3 != 45)) && (v21 == 0)) ? 6 : v21) in
  s22;

fn step_checks_b(s:ints) -> ints =
  let v1 = rd(s, 540) in
  let v2 = rd(s, 541) in
  let v3 = rd(s, 544) in
  let v4 = rd(s, 545) in
  let v5 = rd(s, 546) in
  let v6 = rd(s, 513) in
  let s7 = wr(s, 513, (((v1 == 1) && (v5 == 2) && (is_ws(v2) == 0) && (v3 == 0) && (v4 == 0)) && (v6 == 0)) ? 2 : v6) in
  let v8 = rd(s7, 513) in
  let s9 = wr(s7, 513, (((v1 == 1) && (v5 == 3) && (v2 != 32)) && (v8 == 0)) ? 6 : v8) in
  let v10 = rd(s9, 513) in
  let s11 = wr(s9, 513, (((v1 == 1) && (v5 == 31) && ((v3 == 1) || (v4 == 1))) && (v10 == 0)) ? 6 : v10) in
  let v12 = rd(s11, 518) in
  let s13 = wr(s11, 518, ((v1 == 1) && (v5 == 31) && (is_ws(v2) == 0) && (v3 == 0) && (v4 == 0)) ? (v12 + 1) : v12) in
  s13;

fn step_load(s:ints, i:int) -> ints =
  let v1 = rd(s, 512) in
  let v2 = (i < v1) ? 1 : 0 in
  let v3 = ((i < v1) || (i == v1)) ? 1 : 0 in
  let v4 = rd(s, i) in
  let v5 = (v2 == 1) ? v4 : 10 in
  let v6 = ((v3 == 1) && (v5 == 10)) ? 1 : 0 in
  let v7 = ((v2 == 1) && (v5 == 13)) ? 1 : 0 in
  let v8 = ((v6 == 1) || (v7 == 1)) ? 1 : 0 in
  let v9 = rd(s, 520) in
  let v10 = rd(s, 521) in
  let v11 = rd(s, 514) in
  let v12 = rd(s, 522) in
  let v13 = ((v2 == 1) && (v5 == 35) && ((v9 == 0) || (v9 == 2) || (v9 == 5) || (v9 == 7) || (is_ws(v12) == 1))) ? 1 : 0 in
  let s14 = wr(s, 540, v3) in
  let s15 = wr(s14, 541, v5) in
  let s16 = wr(s15, 542, v6) in
  let s17 = wr(s16, 543, v7) in
  let s18 = wr(s17, 544, v8) in
  let s19 = wr(s18, 545, v13) in
  let s20 = wr(s19, 546, v9) in
  let s21 = wr(s20, 547, v10) in
  let s22 = wr(s21, 548, v11) in
  let s23 = wr(s22, 549, v2) in
  s23;

fn step_char(s:ints, i:int, d:int) -> ints =
  do_phase_step(do_tok_b(do_tok_a(do_key_c(do_key_b(do_key_a(step_checks_b(step_checks_a(step_load(s, i)))))))));

fn run_validate(s:ints) -> ints =
  let s1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 513, 0), 514, 0), 515, 0), 516, 0), 517, 0), 518, 0), 519, -1), 520, 0), 521, 0), 522, 10) in
  let s2 = wr(wr(wr(wr(wr(wr(wr(s1, 523, 0), 524, 0), 525, 0), 526, 0), 530, 0), 600, 0), 601, 0) in
  let s3 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s2, 602, 0), 603, 0), 604, 0), 605, 0), 606, 0), 607, 0), 608, 0), 609, 0), 610, 0), 611, 0), 612, 0), 613, 0), 614, 0), 615, 0) in
  let s4 = iterate(step_char, 129, s3, 0) in
  let sl = rd(s4, 515) in
  let rc = rd(s4, 517) in
  let ce = rd(s4, 513) in
  wr(s4, 513, (((sl == 0) || (rc == 0)) && (ce == 0)) ? 9 : ce);

fn record_test(s:ints, idx:int, exp_inv:int) -> ints =
  let err = rd(s, 513) in
  let ok = (exp_inv == 0) ? ((err == 0) ? 1 : 0) : ((err != 0) ? 1 : 0) in
  wr(wr(s, 3000 + idx, ok), 4700 + idx, err);

// Case 0: valid_basic (expect VALID, len=22)
fn load_t00(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 22), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10);
// Case 1: valid_two_rules (expect VALID, len=39)
fn load_t01(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 39), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10), 22, 32), 23, 32), 24, 46), 25, 116), 26, 115), 27, 58), 28, 32), 29, 99), 30, 97), 31, 109), 32, 101), 33, 108), 34, 67), 35, 97), 36, 115), 37, 101), 38, 10);
// Case 2: valid_all_enums_1 (expect VALID, len=70)
fn load_t02(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 70), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 97), 8, 58), 9, 32), 10, 108), 11, 111), 12, 119), 13, 101), 14, 114), 15, 99), 16, 97), 17, 115), 18, 101), 19, 10), 20, 32), 21, 32), 22, 46), 23, 98), 24, 58), 25, 32), 26, 107), 27, 101), 28, 98), 29, 97), 30, 98), 31, 45), 32, 99), 33, 97), 34, 115), 35, 101), 36, 10), 37, 32), 38, 32), 39, 46), 40, 99), 41, 58), 42, 32), 43, 115), 44, 110), 45, 97), 46, 107), 47, 101), 48, 95), 49, 99), 50, 97), 51, 115), 52, 101), 53, 10), 54, 32), 55, 32), 56, 46), 57, 100), 58, 58), 59, 32), 60, 99), 61, 97), 62, 109), 63, 101), 64, 108), 65, 67), 66, 97), 67, 115), 68, 101), 69, 10);
// Case 3: valid_all_enums_2 (expect VALID, len=64)
fn load_t03(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 64), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 101), 8, 58), 9, 32), 10, 80), 11, 97), 12, 115), 13, 99), 14, 97), 15, 108), 16, 67), 17, 97), 18, 115), 19, 101), 20, 10), 21, 32), 22, 32), 23, 46), 24, 102), 25, 58), 26, 32), 27, 83), 28, 67), 29, 82), 30, 69), 31, 65), 32, 77), 33, 73), 34, 78), 35, 71), 36, 95), 37, 83), 38, 78), 39, 65), 40, 75), 41, 69), 42, 95), 43, 67), 44, 65), 45, 83), 46, 69), 47, 10), 48, 32), 49, 32), 50, 46), 51, 103), 52, 58), 53, 32), 54, 112), 55, 111), 56, 105), 57, 110), 58, 116), 59, 99), 60, 97), 61, 115), 62, 101), 63, 10);
// Case 4: valid_regex (expect VALID, len=30)
fn load_t04(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 30), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 114), 12, 101), 13, 103), 14, 101), 15, 120), 16, 58), 17, 94), 18, 91), 19, 97), 20, 45), 21, 122), 22, 48), 23, 45), 24, 57), 25, 45), 26, 93), 27, 43), 28, 36), 29, 10);
// Case 5: valid_pipe_rules (expect VALID, len=35)
fn load_t05(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 35), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 116), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 32), 22, 124), 23, 32), 24, 80), 25, 97), 26, 115), 27, 99), 28, 97), 29, 108), 30, 67), 31, 97), 32, 115), 33, 101), 34, 10);
// Case 6: valid_pipe_three (expect VALID, len=44)
fn load_t06(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 44), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 116), 8, 115), 9, 120), 10, 58), 11, 32), 12, 99), 13, 97), 14, 109), 15, 101), 16, 108), 17, 67), 18, 97), 19, 115), 20, 101), 21, 124), 22, 80), 23, 97), 24, 115), 25, 99), 26, 97), 27, 108), 28, 67), 29, 97), 30, 115), 31, 101), 32, 124), 33, 115), 34, 110), 35, 97), 36, 107), 37, 101), 38, 95), 39, 99), 40, 97), 41, 115), 42, 101), 43, 10);
// Case 7: valid_nested_dir (expect VALID, len=51)
fn load_t07(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 51), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 115), 7, 114), 8, 99), 9, 58), 10, 10), 11, 32), 12, 32), 13, 32), 14, 32), 15, 46), 16, 106), 17, 115), 18, 58), 19, 32), 20, 107), 21, 101), 22, 98), 23, 97), 24, 98), 25, 45), 26, 99), 27, 97), 28, 115), 29, 101), 30, 10), 31, 32), 32, 32), 33, 32), 34, 32), 35, 46), 36, 116), 37, 115), 38, 58), 39, 32), 40, 80), 41, 97), 42, 115), 43, 99), 44, 97), 45, 108), 46, 67), 47, 97), 48, 115), 49, 101), 50, 10);
// Case 8: valid_nested_deep (expect VALID, len=66)
fn load_t08(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 66), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 115), 7, 114), 8, 99), 9, 58), 10, 10), 11, 32), 12, 32), 13, 32), 14, 32), 15, 97), 16, 112), 17, 112), 18, 58), 19, 10), 20, 32), 21, 32), 22, 32), 23, 32), 24, 32), 25, 32), 26, 46), 27, 100), 28, 105), 29, 114), 30, 58), 31, 32), 32, 107), 33, 101), 34, 98), 35, 97), 36, 98), 37, 45), 38, 99), 39, 97), 40, 115), 41, 101), 42, 10), 43, 32), 44, 32), 45, 32), 46, 32), 47, 32), 48, 32), 49, 46), 50, 116), 51, 115), 52, 120), 53, 58), 54, 32), 55, 80), 56, 97), 57, 115), 58, 99), 59, 97), 60, 108), 61, 67), 62, 97), 63, 115), 64, 101), 65, 10);
// Case 9: valid_comments (expect VALID, len=61)
fn load_t09(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 61), 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 32), 9, 99), 10, 111), 11, 109), 12, 109), 13, 101), 14, 110), 15, 116), 16, 10), 17, 108), 18, 115), 19, 58), 20, 10), 21, 32), 22, 32), 23, 35), 24, 32), 25, 106), 26, 115), 27, 32), 28, 102), 29, 105), 30, 108), 31, 101), 32, 115), 33, 10), 34, 32), 35, 32), 36, 46), 37, 106), 38, 115), 39, 58), 40, 32), 41, 115), 42, 110), 43, 97), 44, 107), 45, 101), 46, 95), 47, 99), 48, 97), 49, 115), 50, 101), 51, 32), 52, 35), 53, 32), 54, 105), 55, 110), 56, 108), 57, 105), 58, 110), 59, 101), 60, 10);
// Case 10: valid_crlf (expect VALID, len=42)
fn load_t10(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 42), 0, 108), 1, 115), 2, 58), 3, 13), 4, 10), 5, 32), 6, 32), 7, 46), 8, 106), 9, 115), 10, 58), 11, 32), 12, 107), 13, 101), 14, 98), 15, 97), 16, 98), 17, 45), 18, 99), 19, 97), 20, 115), 21, 101), 22, 13), 23, 10), 24, 32), 25, 32), 26, 46), 27, 116), 28, 115), 29, 58), 30, 32), 31, 99), 32, 97), 33, 109), 34, 101), 35, 108), 36, 67), 37, 97), 38, 115), 39, 101), 40, 13), 41, 10);
// Case 11: valid_ignore_first (expect VALID, len=56)
fn load_t11(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 56), 0, 105), 1, 103), 2, 110), 3, 111), 4, 114), 5, 101), 6, 58), 7, 10), 8, 32), 9, 32), 10, 45), 11, 32), 12, 110), 13, 111), 14, 100), 15, 101), 16, 95), 17, 109), 18, 111), 19, 100), 20, 117), 21, 108), 22, 101), 23, 115), 24, 10), 25, 32), 26, 32), 27, 45), 28, 32), 29, 100), 30, 105), 31, 115), 32, 116), 33, 10), 34, 108), 35, 115), 36, 58), 37, 10), 38, 32), 39, 32), 40, 46), 41, 106), 42, 115), 43, 58), 44, 32), 45, 107), 46, 101), 47, 98), 48, 97), 49, 98), 50, 45), 51, 99), 52, 97), 53, 115), 54, 101), 55, 10);
// Case 12: valid_ignore_after (expect VALID, len=48)
fn load_t12(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 48), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 108), 12, 111), 13, 119), 14, 101), 15, 114), 16, 99), 17, 97), 18, 115), 19, 101), 20, 10), 21, 105), 22, 103), 23, 110), 24, 111), 25, 114), 26, 101), 27, 58), 28, 10), 29, 32), 30, 32), 31, 45), 32, 32), 33, 46), 34, 103), 35, 105), 36, 116), 37, 10), 38, 32), 39, 32), 40, 45), 41, 32), 42, 98), 43, 117), 44, 105), 45, 108), 46, 100), 47, 10);
// Case 13: valid_dir_rule (expect VALID, len=51)
fn load_t13(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 51), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 100), 8, 105), 9, 114), 10, 58), 11, 32), 12, 107), 13, 101), 14, 98), 15, 97), 16, 98), 17, 45), 18, 99), 19, 97), 20, 115), 21, 101), 22, 10), 23, 32), 24, 32), 25, 46), 26, 109), 27, 100), 28, 58), 29, 32), 30, 83), 31, 67), 32, 82), 33, 69), 34, 65), 35, 77), 36, 73), 37, 78), 38, 71), 39, 95), 40, 83), 41, 78), 42, 65), 43, 75), 44, 69), 45, 95), 46, 67), 47, 65), 48, 83), 49, 69), 50, 10);
// Case 14: valid_multi_ext (expect VALID, len=50)
fn load_t14(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 50), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 116), 8, 101), 9, 115), 10, 116), 11, 46), 12, 116), 13, 115), 14, 58), 15, 32), 16, 107), 17, 101), 18, 98), 19, 97), 20, 98), 21, 45), 22, 99), 23, 97), 24, 115), 25, 101), 26, 10), 27, 32), 28, 32), 29, 46), 30, 115), 31, 112), 32, 101), 33, 99), 34, 46), 35, 106), 36, 115), 37, 58), 38, 32), 39, 115), 40, 110), 41, 97), 42, 107), 43, 101), 44, 95), 45, 99), 46, 97), 47, 115), 48, 101), 49, 10);
// Case 15: valid_no_trailing_nl (expect VALID, len=21)
fn load_t15(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 21), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101);
// Case 16: valid_pipe_regex (expect VALID, len=40)
fn load_t16(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 40), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 32), 22, 124), 23, 32), 24, 114), 25, 101), 26, 103), 27, 101), 28, 120), 29, 58), 30, 94), 31, 95), 32, 91), 33, 97), 34, 45), 35, 122), 36, 93), 37, 43), 38, 36), 39, 10);
// Case 17: valid_ignore_single (expect VALID, len=41)
fn load_t17(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 41), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 103), 8, 111), 9, 58), 10, 32), 11, 115), 12, 110), 13, 97), 14, 107), 15, 101), 16, 95), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10), 22, 105), 23, 103), 24, 110), 25, 111), 26, 114), 27, 101), 28, 58), 29, 10), 30, 32), 31, 32), 32, 45), 33, 32), 34, 118), 35, 101), 36, 110), 37, 100), 38, 111), 39, 114), 40, 10);
// Case 18: valid_blank_lines (expect VALID, len=47)
fn load_t18(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 47), 0, 10), 1, 35), 2, 32), 3, 99), 4, 49), 5, 10), 6, 10), 7, 108), 8, 115), 9, 58), 10, 10), 11, 10), 12, 32), 13, 32), 14, 46), 15, 106), 16, 115), 17, 58), 18, 32), 19, 107), 20, 101), 21, 98), 22, 97), 23, 98), 24, 45), 25, 99), 26, 97), 27, 115), 28, 101), 29, 10), 30, 10), 31, 105), 32, 103), 33, 110), 34, 111), 35, 114), 36, 101), 37, 58), 38, 10), 39, 32), 40, 32), 41, 45), 42, 32), 43, 116), 44, 109), 45, 112), 46, 10);
// Case 19: valid_quoted_key (expect VALID, len=42)
fn load_t19(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 42), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 100), 8, 46), 9, 116), 10, 115), 11, 58), 12, 32), 13, 99), 14, 97), 15, 109), 16, 101), 17, 108), 18, 67), 19, 97), 20, 115), 21, 101), 22, 10), 23, 32), 24, 32), 25, 46), 26, 106), 27, 115), 28, 111), 29, 110), 30, 58), 31, 32), 32, 112), 33, 111), 34, 105), 35, 110), 36, 116), 37, 99), 38, 97), 39, 115), 40, 101), 41, 10);
// Case 20: valid_four_space_indent (expect VALID, len=44)
fn load_t20(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 44), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 32), 7, 32), 8, 46), 9, 106), 10, 115), 11, 58), 12, 32), 13, 107), 14, 101), 15, 98), 16, 97), 17, 98), 18, 45), 19, 99), 20, 97), 21, 115), 22, 101), 23, 10), 24, 32), 25, 32), 26, 32), 27, 32), 28, 46), 29, 116), 30, 115), 31, 58), 32, 32), 33, 115), 34, 110), 35, 97), 36, 107), 37, 101), 38, 95), 39, 99), 40, 97), 41, 115), 42, 101), 43, 10);
// Case 21: valid_comment_only_indented (expect VALID, len=43)
fn load_t21(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 43), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 35), 7, 32), 8, 105), 9, 110), 10, 100), 11, 101), 12, 110), 13, 116), 14, 101), 15, 100), 16, 32), 17, 99), 18, 111), 19, 109), 20, 109), 21, 101), 22, 110), 23, 116), 24, 10), 25, 32), 26, 32), 27, 46), 28, 112), 29, 121), 30, 58), 31, 32), 32, 115), 33, 110), 34, 97), 35, 107), 36, 101), 37, 95), 38, 99), 39, 97), 40, 115), 41, 101), 42, 10);
// Case 22: inv_empty (expect INVALID, len=0)
fn load_t22(s:ints) -> ints = wr(s, 512, 0);
// Case 23: inv_comment_only (expect INVALID, len=17)
fn load_t23(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 17), 0, 35), 1, 32), 2, 106), 3, 117), 4, 115), 5, 116), 6, 32), 7, 97), 8, 32), 9, 99), 10, 111), 11, 109), 12, 109), 13, 101), 14, 110), 15, 116), 16, 10);
// Case 24: inv_ignore_only (expect INVALID, len=25)
fn load_t24(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 25), 0, 105), 1, 103), 2, 110), 3, 111), 4, 114), 5, 101), 6, 58), 7, 10), 8, 32), 9, 32), 10, 45), 11, 32), 12, 110), 13, 111), 14, 100), 15, 101), 16, 95), 17, 109), 18, 111), 19, 100), 20, 117), 21, 108), 22, 101), 23, 115), 24, 10);
// Case 25: inv_ls_empty (expect INVALID, len=4)
fn load_t25(s:ints) -> ints = wr(wr(wr(wr(wr(s, 512, 4), 0, 108), 1, 115), 2, 58), 3, 10);
// Case 26: inv_unknown_top (expect INVALID, len=25)
fn load_t26(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 25), 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 10), 7, 32), 8, 32), 9, 46), 10, 106), 11, 115), 12, 58), 13, 32), 14, 107), 15, 101), 16, 98), 17, 97), 18, 98), 19, 45), 20, 99), 21, 97), 22, 115), 23, 101), 24, 10);
// Case 27: inv_dup_ls (expect INVALID, len=43)
fn load_t27(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 43), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10), 22, 108), 23, 115), 24, 58), 25, 10), 26, 32), 27, 32), 28, 46), 29, 116), 30, 115), 31, 58), 32, 32), 33, 99), 34, 97), 35, 109), 36, 101), 37, 108), 38, 67), 39, 97), 40, 115), 41, 101), 42, 10);
// Case 28: inv_dup_ignore (expect INVALID, len=49)
fn load_t28(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 49), 0, 105), 1, 103), 2, 110), 3, 111), 4, 114), 5, 101), 6, 58), 7, 10), 8, 32), 9, 32), 10, 45), 11, 32), 12, 97), 13, 10), 14, 105), 15, 103), 16, 110), 17, 111), 18, 114), 19, 101), 20, 58), 21, 10), 22, 32), 23, 32), 24, 45), 25, 32), 26, 98), 27, 10), 28, 108), 29, 115), 30, 58), 31, 10), 32, 32), 33, 32), 34, 46), 35, 106), 36, 115), 37, 58), 38, 32), 39, 108), 40, 111), 41, 119), 42, 101), 43, 114), 44, 99), 45, 97), 46, 115), 47, 101), 48, 10);
// Case 29: inv_dup_rule_key (expect INVALID, len=40)
fn load_t29(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 40), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10), 22, 32), 23, 32), 24, 46), 25, 106), 26, 115), 27, 58), 28, 32), 29, 115), 30, 110), 31, 97), 32, 107), 33, 101), 34, 95), 35, 99), 36, 97), 37, 115), 38, 101), 39, 10);
// Case 30: inv_bad_enum (expect INVALID, len=24)
fn load_t30(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 24), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 105), 12, 110), 13, 118), 14, 97), 15, 108), 16, 105), 17, 100), 18, 45), 19, 99), 20, 97), 21, 115), 22, 101), 23, 10);
// Case 31: inv_bad_case_enum (expect INVALID, len=22)
fn load_t31(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 22), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 112), 12, 97), 13, 115), 14, 99), 15, 97), 16, 108), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10);
// Case 32: inv_empty_regex (expect INVALID, len=18)
fn load_t32(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 18), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 114), 12, 101), 13, 103), 14, 101), 15, 120), 16, 58), 17, 10);
// Case 33: inv_bad_pipe_second (expect INVALID, len=29)
fn load_t33(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 29), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 32), 22, 124), 23, 32), 24, 110), 25, 111), 26, 112), 27, 101), 28, 10);
// Case 34: inv_trailing_pipe (expect INVALID, len=24)
fn load_t34(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 24), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 32), 22, 124), 23, 10);
// Case 35: inv_leading_pipe (expect INVALID, len=24)
fn load_t35(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 24), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 124), 12, 32), 13, 107), 14, 101), 15, 98), 16, 97), 17, 98), 18, 45), 19, 99), 20, 97), 21, 115), 22, 101), 23, 10);
// Case 36: inv_tab_indent (expect INVALID, len=21)
fn load_t36(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 21), 0, 108), 1, 115), 2, 58), 3, 10), 4, 9), 5, 46), 6, 106), 7, 115), 8, 58), 9, 32), 10, 107), 11, 101), 12, 98), 13, 97), 14, 98), 15, 45), 16, 99), 17, 97), 18, 115), 19, 101), 20, 10);
// Case 37: inv_ctrl_byte (expect INVALID, len=22)
fn load_t37(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 22), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 7), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10);
// Case 38: inv_del_byte (expect INVALID, len=22)
fn load_t38(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 22), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 127), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10);
// Case 39: inv_bad_ignore_item (expect INVALID, len=35)
fn load_t39(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 35), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10), 22, 105), 23, 103), 24, 110), 25, 111), 26, 114), 27, 101), 28, 58), 29, 10), 30, 32), 31, 32), 32, 45), 33, 32), 34, 10);
// Case 40: inv_ignore_no_dash (expect INVALID, len=45)
fn load_t40(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 45), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 58), 10, 32), 11, 107), 12, 101), 13, 98), 14, 97), 15, 98), 16, 45), 17, 99), 18, 97), 19, 115), 20, 101), 21, 10), 22, 105), 23, 103), 24, 110), 25, 111), 26, 114), 27, 101), 28, 58), 29, 10), 30, 32), 31, 32), 32, 110), 33, 111), 34, 100), 35, 101), 36, 95), 37, 109), 38, 111), 39, 100), 40, 117), 41, 108), 42, 101), 43, 115), 44, 10);
// Case 41: inv_missing_colon (expect INVALID, len=21)
fn load_t41(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 21), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 46), 7, 106), 8, 115), 9, 32), 10, 107), 11, 101), 12, 98), 13, 97), 14, 98), 15, 45), 16, 99), 17, 97), 18, 115), 19, 101), 20, 10);
// Case 42: inv_empty_key (expect INVALID, len=19)
fn load_t42(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 19), 0, 108), 1, 115), 2, 58), 3, 10), 4, 32), 5, 32), 6, 58), 7, 32), 8, 107), 9, 101), 10, 98), 11, 97), 12, 98), 13, 45), 14, 99), 15, 97), 16, 115), 17, 101), 18, 10);
// Case 43: inv_ls_with_value (expect INVALID, len=26)
fn load_t43(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 512, 26), 0, 108), 1, 115), 2, 58), 3, 32), 4, 98), 5, 97), 6, 100), 7, 10), 8, 32), 9, 32), 10, 46), 11, 106), 12, 115), 13, 58), 14, 32), 15, 107), 16, 101), 17, 98), 18, 97), 19, 98), 20, 45), 21, 99), 22, 97), 23, 115), 24, 101), 25, 10);

fn run_all_tests(s:ints) -> ints = record_test(run_validate(load_t43(record_test(run_validate(load_t42(record_test(run_validate(load_t41(record_test(run_validate(load_t40(record_test(run_validate(load_t39(record_test(run_validate(load_t38(record_test(run_validate(load_t37(record_test(run_validate(load_t36(record_test(run_validate(load_t35(record_test(run_validate(load_t34(record_test(run_validate(load_t33(record_test(run_validate(load_t32(record_test(run_validate(load_t31(record_test(run_validate(load_t30(record_test(run_validate(load_t29(record_test(run_validate(load_t28(record_test(run_validate(load_t27(record_test(run_validate(load_t26(record_test(run_validate(load_t25(record_test(run_validate(load_t24(record_test(run_validate(load_t23(record_test(run_validate(load_t22(record_test(run_validate(load_t21(record_test(run_validate(load_t20(record_test(run_validate(load_t19(record_test(run_validate(load_t18(record_test(run_validate(load_t17(record_test(run_validate(load_t16(record_test(run_validate(load_t15(record_test(run_validate(load_t14(record_test(run_validate(load_t13(record_test(run_validate(load_t12(record_test(run_validate(load_t11(record_test(run_validate(load_t10(record_test(run_validate(load_t09(record_test(run_validate(load_t08(record_test(run_validate(load_t07(record_test(run_validate(load_t06(record_test(run_validate(load_t05(record_test(run_validate(load_t04(record_test(run_validate(load_t03(record_test(run_validate(load_t02(record_test(run_validate(load_t01(record_test(run_validate(load_t00(s)), 0, 0))), 1, 0))), 2, 0))), 3, 0))), 4, 0))), 5, 0))), 6, 0))), 7, 0))), 8, 0))), 9, 0))), 10, 0))), 11, 0))), 12, 0))), 13, 0))), 14, 0))), 15, 0))), 16, 0))), 17, 0))), 18, 0))), 19, 0))), 20, 0))), 21, 0))), 22, 1))), 23, 1))), 24, 1))), 25, 1))), 26, 1))), 27, 1))), 28, 1))), 29, 1))), 30, 1))), 31, 1))), 32, 1))), 33, 1))), 34, 1))), 35, 1))), 36, 1))), 37, 1))), 38, 1))), 39, 1))), 40, 1))), 41, 1))), 42, 1))), 43, 1);

fn sum_passes(s:ints, i:int, d:int) -> ints =
  let p = rd(s, 4002) in
  let ok = rd(s, 3000 + i) in
  wr(s, 4002, p + ok);

fn write_summary(s:ints) -> ints =
  let p = rd(s, 4002) in
  let tot = 44 in
  let fail = tot - p in
  let all_ok = (p == tot) ? 1 : 0 in
  wr(wr(wr(wr(wr(wr(wr(s, 4000, all_ok), 4001, tot), 4003, fail), 4004, 1), 4005, 1), 4006, 1), 4007, 1280527438);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
