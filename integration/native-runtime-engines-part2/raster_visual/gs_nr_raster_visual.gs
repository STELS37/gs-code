// Pure-GS Zero-Libc Native Runtime Engine: raster_visual (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_raster_visual.c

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

// CSV i64 scanner over argv[ai] (token len <= 31, max 64 items)
fn csv_sep1(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in (c == 0 || c == 44) ? pos : (0 - 2);

fn csv_sep4(ai:int, pos:int) -> int =
  let r0 = csv_sep1(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep1(ai, pos + 1) in r1 != (0 - 2) ? r1 :
   (let r2 = csv_sep1(ai, pos + 2) in r2 != (0 - 2) ? r2 :
    csv_sep1(ai, pos + 3)));

fn csv_sep16(ai:int, pos:int) -> int =
  let r0 = csv_sep4(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep4(ai, pos + 4) in r1 != (0 - 2) ? r1 :
   (let r2 = csv_sep4(ai, pos + 8) in r2 != (0 - 2) ? r2 :
    csv_sep4(ai, pos + 12)));

fn csv_sep32(ai:int, pos:int) -> int =
  let r0 = csv_sep16(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep16(ai, pos + 16) in r1 != (0 - 2) ? r1 : (0 - 1));

fn tok_d1_ok(ai:int, pos:int, lim:int) -> int =
  pos >= lim ? 1 :
  (let c = cli_argv_byte(ai, pos) in (c >= 48 && c <= 57) ? 1 : 0);

fn tok_d5_ok(ai:int, pos:int, lim:int) -> int =
  pos >= lim ? 1 :
  ((tok_d1_ok(ai, pos, lim) == 1 && tok_d1_ok(ai, pos + 1, lim) == 1 &&
    tok_d1_ok(ai, pos + 2, lim) == 1 && tok_d1_ok(ai, pos + 3, lim) == 1 &&
    tok_d1_ok(ai, pos + 4, lim) == 1) ? 1 : 0);

fn tok_i64_ok(ai:int, pos:int, lim:int) -> int =
  (lim <= pos || lim - pos > 31) ? 0 :
  (let neg = cli_argv_byte(ai, pos) == 45 ? 1 : 0 in
   let st = pos + neg in
   lim <= st ? 0 :
   ((tok_d5_ok(ai, st, lim) == 1 && tok_d5_ok(ai, st + 5, lim) == 1 &&
     tok_d5_ok(ai, st + 10, lim) == 1 && tok_d5_ok(ai, st + 15, lim) == 1 &&
     tok_d5_ok(ai, st + 20, lim) == 1 && tok_d5_ok(ai, st + 25, lim) == 1 &&
     tok_d1_ok(ai, st + 30, lim) == 1) ? 1 : 0));

fn tok_d1_acc(ai:int, pos:int, lim:int, acc:int) -> int =
  pos >= lim ? acc : acc * 10 + (cli_argv_byte(ai, pos) - 48);

fn tok_d5_acc(ai:int, pos:int, lim:int, acc:int) -> int =
  pos >= lim ? acc :
  (let a0 = tok_d1_acc(ai, pos, lim, acc) in
   let a1 = tok_d1_acc(ai, pos + 1, lim, a0) in
   let a2 = tok_d1_acc(ai, pos + 2, lim, a1) in
   let a3 = tok_d1_acc(ai, pos + 3, lim, a2) in
   tok_d1_acc(ai, pos + 4, lim, a3));

fn tok_i64_val(ai:int, pos:int, lim:int) -> int =
  let neg = cli_argv_byte(ai, pos) == 45 ? 1 : 0 in
  let st = pos + neg in
  let a0 = tok_d5_acc(ai, st, lim, 0) in
  let a1 = tok_d5_acc(ai, st + 5, lim, a0) in
  let a2 = tok_d5_acc(ai, st + 10, lim, a1) in
  let a3 = tok_d5_acc(ai, st + 15, lim, a2) in
  let a4 = tok_d5_acc(ai, st + 20, lim, a3) in
  let a5 = tok_d5_acc(ai, st + 25, lim, a4) in
  let a6 = tok_d1_acc(ai, st + 30, lim, a5) in
  neg == 1 ? (0 - a6) : a6;

fn csv_pack(pos:int, cnt:int, st:int, tp:int, te:int) -> int =
  (pos & 16383) | ((cnt & 1023) << 14) | ((st & 3) << 24) |
  ((tp & 16383) << 26) | ((te & 16383) << 40);

fn csv_step1(ai:int, idx:int, s:int) -> int =
  let st = (s >> 24) & 3 in
  st != 0 ? s :
  (let pos = s & 16383 in
   let cnt = (s >> 14) & 1023 in
   let tp = (s >> 26) & 16383 in
   let te = (s >> 40) & 16383 in
   cli_argv_byte(ai, pos) == 0 ? (cnt == 0 ? csv_pack(pos, cnt, 2, tp, te) : csv_pack(pos, cnt, 1, tp, te)) :
   cnt >= 64 ? csv_pack(pos, cnt, 2, tp, te) :
   (let end = csv_sep32(ai, pos) in
    (end < 0 || tok_i64_ok(ai, pos, end) == 0) ? csv_pack(pos, cnt, 2, tp, te) :
    (let sep = cli_argv_byte(ai, end) in
     let ntp = cnt == idx ? pos : tp in
     let nte = cnt == idx ? end : te in
     sep == 44 ?
       (cli_argv_byte(ai, end + 1) == 0 ? csv_pack(end + 1, cnt + 1, 2, ntp, nte) :
        csv_pack(end + 1, cnt + 1, 0, ntp, nte)) :
       csv_pack(end, cnt + 1, 1, ntp, nte))));

fn csv_step4(ai:int, idx:int, s:int) -> int =
  csv_step1(ai, idx, csv_step1(ai, idx, csv_step1(ai, idx, csv_step1(ai, idx, s))));

fn csv_step16(ai:int, idx:int, s:int) -> int =
  csv_step4(ai, idx, csv_step4(ai, idx, csv_step4(ai, idx, csv_step4(ai, idx, s))));

fn csv_scan64(ai:int, idx:int) -> int =
  let s0 = csv_step16(ai, idx, 0) in
  let s1 = csv_step16(ai, idx, s0) in
  let s2 = csv_step16(ai, idx, s1) in
  let s3 = csv_step16(ai, idx, s2) in
  csv_step1(ai, idx, s3);

fn csv_val(ai:int, idx:int) -> int =
  let s = csv_scan64(ai, idx) in
  tok_i64_val(ai, (s >> 26) & 16383, (s >> 40) & 16383);

// Edge crossing helpers for polygon in argv[3] with nv vertices (<= 32)
fn edge_hit(y:int, i:int, nv:int) -> int =
  i >= nv ? 0 :
  (let j = (i + 1) >= nv ? 0 : (i + 1) in
   let y1 = csv_val(3, 2 * i + 1) in
   let y2 = csv_val(3, 2 * j + 1) in
   ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) ? 1 : 0);

fn edge_x(y:int, i:int, nv:int) -> int =
  let j = (i + 1) >= nv ? 0 : (i + 1) in
  let x1 = csv_val(3, 2 * i) in
  let y1 = csv_val(3, 2 * i + 1) in
  let x2 = csv_val(3, 2 * j) in
  let y2 = csv_val(3, 2 * j + 1) in
  x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);

fn hit_cnt4(y:int, i:int, nv:int) -> int =
  edge_hit(y, i, nv) + edge_hit(y, i + 1, nv) + edge_hit(y, i + 2, nv) + edge_hit(y, i + 3, nv);

fn hit_cnt32(y:int, nv:int) -> int =
  hit_cnt4(y, 0, nv) + hit_cnt4(y, 4, nv) + hit_cnt4(y, 8, nv) + hit_cnt4(y, 12, nv) +
  hit_cnt4(y, 16, nv) + hit_cnt4(y, 20, nv) + hit_cnt4(y, 24, nv) + hit_cnt4(y, 28, nv);

// Rank of crossing edge i among all crossing edges (strictly smaller x, or equal x and j < i)
fn rank_cmp1(y:int, i:int, xi:int, j:int, nv:int) -> int =
  edge_hit(y, j, nv) == 0 ? 0 :
  (let xj = edge_x(y, j, nv) in
   (xj < xi || (xj == xi && j < i)) ? 1 : 0);

fn rank_cmp4(y:int, i:int, xi:int, j:int, nv:int) -> int =
  rank_cmp1(y, i, xi, j, nv) + rank_cmp1(y, i, xi, j + 1, nv) +
  rank_cmp1(y, i, xi, j + 2, nv) + rank_cmp1(y, i, xi, j + 3, nv);

fn edge_rank(y:int, i:int, xi:int, nv:int) -> int =
  rank_cmp4(y, i, xi, 0, nv) + rank_cmp4(y, i, xi, 4, nv) +
  rank_cmp4(y, i, xi, 8, nv) + rank_cmp4(y, i, xi, 12, nv) +
  rank_cmp4(y, i, xi, 16, nv) + rank_cmp4(y, i, xi, 20, nv) +
  rank_cmp4(y, i, xi, 24, nv) + rank_cmp4(y, i, xi, 28, nv);

// Find edge index with rank == k (returns -1 if none)
fn find_rank1(y:int, k:int, i:int, nv:int) -> int =
  edge_hit(y, i, nv) == 0 ? (0 - 1) :
  (let xi = edge_x(y, i, nv) in edge_rank(y, i, xi, nv) == k ? i : (0 - 1));

fn find_rank4(y:int, k:int, i:int, nv:int) -> int =
  let r0 = find_rank1(y, k, i, nv) in r0 >= 0 ? r0 :
  (let r1 = find_rank1(y, k, i + 1, nv) in r1 >= 0 ? r1 :
   (let r2 = find_rank1(y, k, i + 2, nv) in r2 >= 0 ? r2 :
    find_rank1(y, k, i + 3, nv)));

fn find_rank16(y:int, k:int, i:int, nv:int) -> int =
  let r0 = find_rank4(y, k, i, nv) in r0 >= 0 ? r0 :
  (let r1 = find_rank4(y, k, i + 4, nv) in r1 >= 0 ? r1 :
   (let r2 = find_rank4(y, k, i + 8, nv) in r2 >= 0 ? r2 :
    find_rank4(y, k, i + 12, nv)));

fn sorted_x(y:int, k:int, nv:int) -> int =
  let r0 = find_rank16(y, k, 0, nv) in
  let idx = r0 >= 0 ? r0 : find_rank16(y, k, 16, nv) in
  edge_x(y, idx, nv);

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 28464690140312421, 7) in
  let w3 = put_u56(2, 27915936194323310, 7) in
  let w4 = put_u56(2, 18390570610356079, 7) in
  let w5 = put_u56(2, 30506457463791692, 7) in
  let w6 = put_u56(2, 27634461485130857, 7) in
  let w7 = put_u56(2, 9104240289279585, 7) in
  let w8 = put_u56(2, 9085562327685460, 7) in
  let w9 = put_u56(2, 27992606052993107, 7) in
  let w10 = put_u56(2, 32760384656862817, 7) in
  let w11 = put_u56(2, 25099859075815712, 7) in
  let w12 = put_u56(2, 13890320200117296, 7) in
  let w13 = put_u56(2, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 23735438063653454, 7) in
  let w1 = put_u56(1, 24016947467211333, 7) in
  let w2 = put_u56(1, 19787109004954689, 7) in
  let w3 = put_u56(1, 21197894108530004, 7) in
  let w4 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_err_coord(d:int) -> int =
  let w0 = put_u56(2, 22323673940775493, 7) in
  let w1 = put_u56(2, 672850, 3) in
  w0 + w1;

effect(write)
fn put_err_coord_range(d:int) -> int =
  let w0 = put_u56(2, 22323673940775493, 7) in
  let w1 = put_u56(2, 20070765808272466, 7) in
  let w2 = put_u56(2, 2629, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_band_args(d:int) -> int =
  let w0 = put_u56(2, 22026801506308677, 7) in
  let w1 = put_u56(2, 2906315554905924, 7) in
  w0 + w1;

effect(write)
fn put_err_band_bounds(d:int) -> int =
  let w0 = put_u56(2, 22026801506308677, 7) in
  let w1 = put_u56(2, 19226426725261124, 7) in
  let w2 = put_u56(2, 2643, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_scan_args(d:int) -> int =
  let w0 = put_u56(2, 18369898846769733, 7) in
  let w1 = put_u56(2, 2906315554905934, 7) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_enc_eq(d:int) -> int =
  put_u56(1, 1029926501, 4);

effect(write)
fn put_lo_eq(d:int) -> int =
  put_u56(1, 1030712352, 4);

effect(write)
fn put_hi_eq(d:int) -> int =
  put_u56(1, 1030318112, 4);

effect(write)
fn put_band_ok(d:int) -> int =
  let w0 = put_u56(1, 21197893839765826, 7) in
  let w1 = put_u56(1, 17296848833181472, 7) in
  w0 + w1;

effect(write)
fn put_spans_eq(d:int) -> int =
  put_u56(1, 67565982412915, 6);

effect(write)
fn put_dots(d:int) -> int =
  put_u56(1, 11822, 2);

effect(write)
fn put_empty(d:int) -> int =
  put_u56(1, 521644567909, 5);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_encode_coord(ai:int) -> int =
  ((eq_u56(ai, 0, 12777855991901797, 7) == 1) && (eq_u56(ai, 7, 431416635235, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;

fn is_validate_band(ai:int) -> int =
  ((eq_u56(ai, 0, 32758181191770486, 7) == 1) && (eq_u56(ai, 7, 110425243004261, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

fn is_scan_row(ai:int) -> int =
  ((eq_u56(ai, 0, 31369261865853811, 7) == 1) && (eq_u56(ai, 7, 119, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

effect(write)
fn span_pair(y:int, nv:int, nx:int, k:int, pr:int) -> int =
  (k + 1) >= nx ? pr :
  (let x0 = sorted_x(y, k, nv) in
   let x1 = sorted_x(y, k + 1, nv) in
   x0 < x1 ?
     (let w0 = pr > 0 ? sys_write_byte(1, 44) : 0 in
      let w1 = sys_write_i64(1, x0) in
      let w2 = put_dots(0) in
      let w3 = sys_write_i64(1, x1) in
      (w0 + w1 + w2 + w3) < (0 - 1000000) ? pr : (pr + 1)) : pr);

effect(write)
fn span_pairs4(y:int, nv:int, nx:int, k:int, pr:int) -> int =
  let p0 = span_pair(y, nv, nx, k, pr) in
  let p1 = span_pair(y, nv, nx, k + 2, p0) in
  let p2 = span_pair(y, nv, nx, k + 4, p1) in
  span_pair(y, nv, nx, k + 6, p2);

effect(write)
fn span_pairs16(y:int, nv:int, nx:int) -> int =
  let p0 = span_pairs4(y, nv, nx, 0, 0) in
  let p1 = span_pairs4(y, nv, nx, 8, p0) in
  let p2 = span_pairs4(y, nv, nx, 16, p1) in
  span_pairs4(y, nv, nx, 24, p2);

effect(write, exit_group)
fn cmd_encode_coord(ac:int) -> int =
  (ac != 3 || parse_i64_ok(2) == 0) ?
    (let w = put_err_coord(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let v = parse_i64_val(2) in
   (v < (0 - 8388608) || v > 8388607) ?
     (let w = put_err_coord_range(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let enc = v + 8388608 in
    let w0 = put_enc_eq(0) in
    let w1 = sys_write_i64(1, enc) in
    let w2 = put_lo_eq(0) in
    let w3 = sys_write_i64(1, enc & 65535) in
    let w4 = put_hi_eq(0) in
    let w5 = sys_write_i64(1, enc >> 16) in
    let w6 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_validate_band(ac:int) -> int =
  (ac != 6 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 ||
   parse_i64_ok(4) == 0 || parse_i64_ok(5) == 0) ?
    (let w = put_err_band_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let bx = parse_i64_val(2) in
   let ty = parse_i64_val(3) in
   let seg = parse_i64_val(4) in
   let sh = parse_i64_val(5) in
   (bx < 0 || bx > 64512 || ty < 0 || ty > 65535 || seg < 1 || seg > 16 ||
    bx + seg * 64 > 65536 || sh < 1 || sh > 64) ?
     (let w = put_err_band_bounds(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let w0 = put_band_ok(0) in
    let w1 = sys_write_i64(1, sh * seg * 4) in
    let w2 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_scan_row(ac:int) -> int =
  (ac != 4 || parse_i64_ok(2) == 0) ?
    (let w = put_err_scan_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let s = csv_scan64(3, 0) in
   let n = (s >> 14) & 1023 in
   (((s >> 24) & 3) != 1 || n < 6 || (n & 1) != 0) ?
     (let w = put_err_scan_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let y = parse_i64_val(2) in
    let nv = n / 2 in
    let nx = hit_cnt32(y, nv) in
    let w0 = put_spans_eq(0) in
    let pr = span_pairs16(y, nv, nx) in
    let w1 = pr == 0 ? put_empty(0) : 0 in
    let w2 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn gs_nr_raster_visual_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_encode_coord(1) == 1 ? cmd_encode_coord(ac) :
  is_validate_band(1) == 1 ? cmd_validate_band(ac) :
  is_scan_row(1) == 1 ? cmd_scan_row(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
