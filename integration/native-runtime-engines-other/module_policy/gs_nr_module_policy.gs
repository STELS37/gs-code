// Pure-GS Zero-Libc Native Runtime Engine: module_policy (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_module_policy.c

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

fn m32(v:int) -> int = v & 4294967295;

// Parse unsigned u32 in range [pos..end), returns -1 on error else u32 value
fn u32_1(ai:int, pos:int, lim:int, acc:int) -> int =
  acc < 0 || pos >= lim ? acc :
  (let c = cli_argv_byte(ai, pos) in
   (c >= 48 && c <= 57) ? m32(acc * 10 + (c - 48)) : (0 - 1));

fn u32_5(ai:int, pos:int, lim:int, acc:int) -> int =
  acc < 0 || pos >= lim ? acc :
  (let a0 = u32_1(ai, pos, lim, acc) in
   let a1 = u32_1(ai, pos + 1, lim, a0) in
   let a2 = u32_1(ai, pos + 2, lim, a1) in
   let a3 = u32_1(ai, pos + 3, lim, a2) in
   u32_1(ai, pos + 4, lim, a3));

fn parse_u32_range(ai:int, pos:int, lim:int) -> int =
  (lim <= pos || lim - pos > 15) ? (0 - 1) :
  (let a0 = u32_5(ai, pos, lim, 0) in
   let a1 = u32_5(ai, pos + 5, lim, a0) in
   u32_5(ai, pos + 10, lim, a1));

// Find first occurrence of target byte (0 for NUL, 46 for '.', 44 for ',') starting at pos, up to +16
fn find_ch1(ai:int, pos:int, ch:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == ch ? pos : (c == 0 ? (0 - 1) : (0 - 2));

fn find_ch4(ai:int, pos:int, ch:int) -> int =
  let r0 = find_ch1(ai, pos, ch) in r0 != (0 - 2) ? r0 :
  (let r1 = find_ch1(ai, pos + 1, ch) in r1 != (0 - 2) ? r1 :
   (let r2 = find_ch1(ai, pos + 2, ch) in r2 != (0 - 2) ? r2 :
    find_ch1(ai, pos + 3, ch)));

fn find_ch16(ai:int, pos:int, ch:int) -> int =
  let r0 = find_ch4(ai, pos, ch) in r0 != (0 - 2) ? r0 :
  (let r1 = find_ch4(ai, pos + 4, ch) in r1 != (0 - 2) ? r1 :
   (let r2 = find_ch4(ai, pos + 8, ch) in r2 != (0 - 2) ? r2 :
    find_ch4(ai, pos + 12, ch)));

// Parse full argv[ai] as u32 (up to 15 digits)
fn parse_u32_full(ai:int) -> int =
  let e = find_ch16(ai, 0, 0) in
  e <= 0 ? (0 - 1) : parse_u32_range(ai, 0, e);

// Semver helpers: M.m.p where each component <= 15 chars
fn sv_dot1(ai:int) -> int = find_ch16(ai, 0, 46);
fn sv_dot2(ai:int, d1:int) -> int = d1 <= 0 ? (0 - 1) : find_ch16(ai, d1 + 1, 46);
fn sv_end(ai:int, d2:int) -> int = d2 <= 0 ? (0 - 1) : find_ch16(ai, d2 + 1, 0);

fn sv_ok(ai:int) -> int =
  let d1 = sv_dot1(ai) in
  let d2 = sv_dot2(ai, d1) in
  let e = sv_end(ai, d2) in
  (d1 <= 0 || d2 <= d1 + 1 || e <= d2 + 1) ? 0 :
  (parse_u32_range(ai, 0, d1) >= 0 &&
   parse_u32_range(ai, d1 + 1, d2) >= 0 &&
   parse_u32_range(ai, d2 + 1, e) >= 0 ? 1 : 0);

fn sv_maj(ai:int) -> int = parse_u32_range(ai, 0, sv_dot1(ai));
fn sv_min(ai:int) -> int = let d1 = sv_dot1(ai) in parse_u32_range(ai, d1 + 1, sv_dot2(ai, d1));
fn sv_pat(ai:int) -> int = let d2 = sv_dot2(ai, sv_dot1(ai)) in parse_u32_range(ai, d2 + 1, sv_end(ai, d2));

// path-topo token classifier at [pos..end): 1=move, 2=line, 3=cubic, 4=close, 0=invalid
fn tok_kind(ai:int, pos:int, end:int) -> int =
  let ln = end - pos in
  (ln == 4 && cli_argv_byte(ai, pos) == 109 && cli_argv_byte(ai, pos + 1) == 111 &&
   cli_argv_byte(ai, pos + 2) == 118 && cli_argv_byte(ai, pos + 3) == 101) ? 1 :
  (ln == 4 && cli_argv_byte(ai, pos) == 108 && cli_argv_byte(ai, pos + 1) == 105 &&
   cli_argv_byte(ai, pos + 2) == 110 && cli_argv_byte(ai, pos + 3) == 101) ? 2 :
  (ln == 5 && cli_argv_byte(ai, pos) == 99 && cli_argv_byte(ai, pos + 1) == 117 &&
   cli_argv_byte(ai, pos + 2) == 98 && cli_argv_byte(ai, pos + 3) == 105 &&
   cli_argv_byte(ai, pos + 4) == 99) ? 3 :
  (ln == 5 && cli_argv_byte(ai, pos) == 99 && cli_argv_byte(ai, pos + 1) == 108 &&
   cli_argv_byte(ai, pos + 2) == 111 && cli_argv_byte(ai, pos + 3) == 115 &&
   cli_argv_byte(ai, pos + 4) == 101) ? 4 : 0;

// Find ',' or NUL starting at pos within 15 chars; returns index or -1 if >=15 chars
fn find_sep1(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  (c == 0 || c == 44) ? pos : (0 - 2);

fn find_sep4(ai:int, pos:int) -> int =
  let r0 = find_sep1(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = find_sep1(ai, pos + 1) in r1 != (0 - 2) ? r1 :
   (let r2 = find_sep1(ai, pos + 2) in r2 != (0 - 2) ? r2 :
    find_sep1(ai, pos + 3)));

fn find_sep15(ai:int, pos:int) -> int =
  let r0 = find_sep4(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = find_sep4(ai, pos + 4) in r1 != (0 - 2) ? r1 :
   (let r2 = find_sep4(ai, pos + 8) in r2 != (0 - 2) ? r2 :
    (let r3 = find_sep1(ai, pos + 12) in r3 != (0 - 2) ? r3 :
     (let r4 = find_sep1(ai, pos + 13) in r4 != (0 - 2) ? r4 :
      (let r5 = find_sep1(ai, pos + 14) in r5 != (0 - 2) ? r5 : (0 - 1))))));

// Pack path-topo state: pos[0:10] | offset[10:24] | steps[24:36] | open[36] | drawing[37] | err[38:42]
fn pt_pack(pos:int, off:int, steps:int, op:int, dr:int, err:int) -> int =
  (pos & 1023) | ((off & 16383) << 10) | ((steps & 4095) << 24) |
  ((op & 1) << 36) | ((dr & 1) << 37) | ((err & 15) << 38);

fn pt_err(st:int) -> int = (st >> 38) & 15;
fn pt_open(st:int) -> int = (st >> 36) & 1;
fn pt_steps(st:int) -> int = (st >> 24) & 4095;
fn pt_off(st:int) -> int = (st >> 10) & 16383;

fn pt_step1(ai:int, st:int) -> int =
  pt_err(st) != 0 ? st :
  (let pos = st & 1023 in
   let off = pt_off(st) in
   let steps = pt_steps(st) in
   let op = pt_open(st) in
   let dr = (st >> 37) & 1 in
   cli_argv_byte(ai, pos) == 0 ? pt_pack(pos, off, steps, op, dr, 1) :
   (let end = find_sep15(ai, pos) in
    end < 0 ? pt_pack(pos, off, steps, op, dr, 7) :
    (let sep = cli_argv_byte(ai, end) in
     let npos = sep == 44 ? end + 1 : end in
     (sep == 44 && cli_argv_byte(ai, npos) == 0) ? pt_pack(npos, off, steps, op, dr, 2) :
     (let k = tok_kind(ai, pos, end) in
      k == 0 ? pt_pack(npos, off, steps, op, dr, 3) :
      k == 1 ? (op == 1 ? pt_pack(npos, off, steps, op, dr, 4) : pt_pack(npos, off + 2, steps + 1, 1, 0, 0)) :
      k == 4 ? ((op == 0 || dr == 0) ? pt_pack(npos, off, steps, op, dr, 5) : pt_pack(npos, off, steps + 1, 0, dr, 0)) :
      (op == 0 ? pt_pack(npos, off, steps, op, dr, 6) :
       pt_pack(npos, off + (k == 3 ? 6 : 2), steps + 1, op, 1, 0))))));

fn pt_step4(ai:int, st:int) -> int =
  pt_step1(ai, pt_step1(ai, pt_step1(ai, pt_step1(ai, st))));

fn pt_step16(ai:int, st:int) -> int =
  pt_step4(ai, pt_step4(ai, pt_step4(ai, pt_step4(ai, st))));

fn pt_run(ai:int) -> int =
  pt_step16(ai, pt_step16(ai, pt_step16(ai, pt_step16(ai, 0))));

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 31560914884129637, 7) in
  let w3 = put_u56(2, 31647742160303201, 7) in
  let w4 = put_u56(2, 12439081150783599, 7) in
  let w5 = put_u56(2, 12998616285660499, 7) in
  let w6 = put_u56(2, 30792317602111534, 7) in
  let w7 = put_u56(2, 30803244216378742, 7) in
  let w8 = put_u56(2, 22875692147695984, 7) in
  let w9 = put_u56(2, 9143677550020384, 7) in
  let w10 = put_u56(2, 23961057377477729, 7) in
  let w11 = put_u56(2, 22875692144543059, 7) in
  let w12 = put_u56(2, 2907423573101600, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 24000480411603534, 7) in
  let w1 = put_u56(1, 20631576834426188, 7) in
  let w2 = put_u56(1, 19787109004958019, 7) in
  let w3 = put_u56(1, 21197894108530004, 7) in
  let w4 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_err_path_empty(d:int) -> int =
  let w0 = put_u56(2, 23715711496114757, 7) in
  let w1 = put_u56(2, 25143976797757256, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_path_trail(d:int) -> int =
  let w0 = put_u56(2, 23715711496114757, 7) in
  let w1 = put_u56(2, 21472643132972872, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_path_kind(d:int) -> int =
  let w0 = put_u56(2, 23715711496114757, 7) in
  let w1 = put_u56(2, 2889852794920776, 7) in
  w0 + w1;

effect(write)
fn put_err_open_move(d:int) -> int =
  let w0 = put_u56(2, 19510075224904261, 7) in
  let w1 = put_u56(2, 23168111318556494, 7) in
  let w2 = put_u56(2, 2890986767081285, 7) in
  w0 + w1 + w2;

effect(write)
fn put_err_close(d:int) -> int =
  let w0 = put_u56(2, 22320375405892165, 7) in
  let w1 = put_u56(2, 673107, 3) in
  w0 + w1;

effect(write)
fn put_err_no_move(d:int) -> int =
  let w0 = put_u56(2, 26827320812786245, 7) in
  let w1 = put_u56(2, 44112957261, 5) in
  w0 + w1;

effect(write)
fn put_err_unclosed(d:int) -> int =
  let w0 = put_u56(2, 18944952018031173, 7) in
  let w1 = put_u56(2, 11288337141580, 6) in
  w0 + w1;

effect(write)
fn put_path_ok(d:int) -> int =
  let w0 = put_u56(1, 21197893907267920, 7) in
  let w1 = put_u56(1, 17296900155011872, 7) in
  w0 + w1;

effect(write)
fn put_coords_eq(d:int) -> int =
  let w0 = put_u56(1, 32480064980345632, 7) in
  let w1 = put_u56(1, 61, 1) in
  w0 + w1;

effect(write)
fn put_err_semver(d:int) -> int =
  let w0 = put_u56(2, 21749797590553157, 7) in
  let w1 = put_u56(2, 173163862, 4) in
  w0 + w1;

effect(write)
fn put_compat_true(d:int) -> int =
  let w0 = put_u56(1, 17262613076201283, 7) in
  let w1 = put_u56(1, 44651868788, 5) in
  w0 + w1;

effect(write)
fn put_compat_false(d:int) -> int =
  let w0 = put_u56(1, 17262613076201283, 7) in
  let w1 = put_u56(1, 11430844457318, 6) in
  w0 + w1;

effect(write)
fn put_err_admit_args(d:int) -> int =
  let w0 = put_u56(2, 21748620769514053, 7) in
  let w1 = put_u56(2, 23440841676641353, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_admit_allow(d:int) -> int =
  let w0 = put_u56(1, 27370504957281345, 7) in
  let w1 = put_u56(1, 28554456416087148, 7) in
  let w2 = put_u56(1, 29113321704218989, 7) in
  let w3 = put_u56(1, 61, 1) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_admit_deny(d:int) -> int =
  let w0 = put_u56(1, 28214929887413313, 7) in
  let w1 = put_u56(1, 175730277, 4) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_path_topo(ai:int) -> int =
  ((eq_u56(ai, 0, 31371460789690736, 7) == 1) && (eq_u56(ai, 7, 28528, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn is_semver_compat(ai:int) -> int =
  ((eq_u56(ai, 0, 12792154056123763, 7) == 1) && (eq_u56(ai, 7, 127961846869859, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

fn is_admit(ai:int) -> int =
  ((eq_u56(ai, 0, 499984983137, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

effect(write, exit_group)
fn cmd_path_topo(ac:int) -> int =
  (ac != 3 || cli_argv_byte(2, 0) == 0) ?
    (let w = put_err_path_empty(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let st = pt_run(2) in
   let e = pt_err(st) in
   e == 2 ? (let w = put_err_path_trail(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   e == 3 ? (let w = put_err_path_kind(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   e == 4 ? (let w = put_err_open_move(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   e == 5 ? (let w = put_err_close(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   e == 6 ? (let w = put_err_no_move(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   e == 7 ? sys_exit(3) :
   pt_open(st) == 1 ? (let w = put_err_unclosed(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let w0 = put_path_ok(0) in
    let w1 = sys_write_i64(1, pt_steps(st)) in
    let w2 = put_coords_eq(0) in
    let w3 = sys_write_i64(1, pt_off(st)) in
    let w4 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_semver_compat(ac:int) -> int =
  (ac != 4 || sv_ok(2) == 0 || sv_ok(3) == 0) ?
    (let w = put_err_semver(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let rM = sv_maj(2) in
   let rm = sv_min(2) in
   let rp = sv_pat(2) in
   let gM = sv_maj(3) in
   let gm = sv_min(3) in
   let gp = sv_pat(3) in
   let ok = (gM == rM) && (gm > rm || (gm == rm && gp >= rp)) ? 1 : 0 in
   ok == 1 ?
     (let w = put_compat_true(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_compat_false(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_admit(ac:int) -> int =
  ac != 5 ? (let w = put_err_admit_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let used = parse_u32_full(2) in
   let req = parse_u32_full(3) in
   let lim = parse_u32_full(4) in
   (used < 0 || req < 0 || lim < 0) ?
     (let w = put_err_admit_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (used <= lim && req <= (lim - used)) ?
     (let w0 = put_admit_allow(0) in
      let w1 = sys_write_i64(1, lim - used - req) in
      let w2 = sys_write_byte(1, 10) in
      sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)) :
     (let w = put_admit_deny(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn gs_nr_module_policy_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_path_topo(1) == 1 ? cmd_path_topo(ac) :
  is_semver_compat(1) == 1 ? cmd_semver_compat(ac) :
  is_admit(1) == 1 ? cmd_admit(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
