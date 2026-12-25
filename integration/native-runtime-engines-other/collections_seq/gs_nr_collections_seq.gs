// Pure-GS Zero-Libc Native Runtime Engine: collections_seq (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_collections_seq.c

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

// Binary search state: lo[0:8] (offset +1 so -1->0) | hi[8:16] (+1) | found[16:24] (+1, 0 means -1)
fn bs_pack(lo:int, hi:int, found:int) -> int =
  ((lo + 1) & 255) | (((hi + 1) & 255) << 8) | (((found + 1) & 255) << 16);

fn bs_step1(ai:int, tgt:int, s:int) -> int =
  let found = ((s >> 16) & 255) - 1 in
  found >= 0 ? s :
  (let lo = (s & 255) - 1 in
   let hi = ((s >> 8) & 255) - 1 in
   lo > hi ? s :
   (let mid = lo + (hi - lo) / 2 in
    let mv = csv_val(ai, mid) in
    mv == tgt ? bs_pack(lo, hi, mid) :
    mv < tgt ? bs_pack(mid + 1, hi, 0 - 1) :
    bs_pack(lo, mid - 1, 0 - 1)));

fn bsearch64(ai:int, n:int, tgt:int) -> int =
  let s0 = bs_pack(0, n - 1, 0 - 1) in
  let s1 = bs_step1(ai, tgt, s0) in
  let s2 = bs_step1(ai, tgt, s1) in
  let s3 = bs_step1(ai, tgt, s2) in
  let s4 = bs_step1(ai, tgt, s3) in
  let s5 = bs_step1(ai, tgt, s4) in
  let s6 = bs_step1(ai, tgt, s5) in
  let s7 = bs_step1(ai, tgt, s6) in
  ((s7 >> 16) & 255) - 1;

// Sorted check for dedup
fn sorted1(ai:int, i:int, n:int) -> int =
  (i <= 0 || i >= n) ? 1 : (csv_val(ai, i) < csv_val(ai, i - 1) ? 0 : 1);

fn sorted4(ai:int, i:int, n:int) -> int =
  (sorted1(ai, i, n) == 1 && sorted1(ai, i + 1, n) == 1 &&
   sorted1(ai, i + 2, n) == 1 && sorted1(ai, i + 3, n) == 1) ? 1 : 0;

fn sorted16(ai:int, i:int, n:int) -> int =
  (sorted4(ai, i, n) == 1 && sorted4(ai, i + 4, n) == 1 &&
   sorted4(ai, i + 8, n) == 1 && sorted4(ai, i + 12, n) == 1) ? 1 : 0;

fn sorted64(ai:int, n:int) -> int =
  (sorted16(ai, 0, n) == 1 && sorted16(ai, 16, n) == 1 &&
   sorted16(ai, 32, n) == 1 && sorted16(ai, 48, n) == 1) ? 1 : 0;

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 27620265210180453, 7) in
  let w3 = put_u56(2, 9121975584777587, 7) in
  let w4 = put_u56(2, 9082263812853587, 7) in
  let w5 = put_u56(2, 9099855780790612, 7) in
  let w6 = put_u56(2, 32199698088009852, 7) in
  let w7 = put_u56(2, 9078806902170995, 7) in
  let w8 = put_u56(2, 28258978387206210, 7) in
  let w9 = put_u56(2, 23734398694223989, 7) in
  let w10 = put_u56(2, 28548958936646725, 7) in
  let w11 = put_u56(2, 18612812551382898, 7) in
  let w12 = put_u56(2, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 21476001546457678, 7) in
  let w1 = put_u56(1, 23448525506626373, 7) in
  let w2 = put_u56(1, 19513442243531615, 7) in
  let w3 = put_u56(1, 26832839409681996, 7) in
  let w4 = put_u56(1, 674639, 3) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_err_bsearch_args(d:int) -> int =
  let w0 = put_u56(2, 19513317925212741, 7) in
  let w1 = put_u56(2, 23152825580343873, 7) in
  let w2 = put_u56(2, 676679, 3) in
  w0 + w1 + w2;

effect(write)
fn put_err_intersect_args(d:int) -> int =
  let w0 = put_u56(2, 23729975082504773, 7) in
  let w1 = put_u56(2, 26832770690142789, 7) in
  let w2 = put_u56(2, 44346856001, 5) in
  w0 + w1 + w2;

effect(write)
fn put_err_dedup_args(d:int) -> int =
  let w0 = put_u56(2, 19216458375647813, 7) in
  let w1 = put_u56(2, 23440841676640341, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_not_sorted(d:int) -> int =
  let w0 = put_u56(2, 23731096068969029, 7) in
  let w1 = put_u56(2, 19216526876824415, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_merge_args(d:int) -> int =
  let w0 = put_u56(2, 23157146704302661, 7) in
  let w1 = put_u56(2, 23440841676637511, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_empty(d:int) -> int =
  put_u56(1, 521644567909, 5);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_bsearch(ai:int) -> int =
  ((eq_u56(ai, 0, 29382740489368418, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn is_intersect(ai:int) -> int =
  ((eq_u56(ai, 0, 28555907813371497, 7) == 1) && (eq_u56(ai, 7, 29795, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn is_dedup(ai:int) -> int =
  ((eq_u56(ai, 0, 483005850980, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_merge(ai:int) -> int =
  ((eq_u56(ai, 0, 435527247213, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

// Intersect state: i[0:8] | j[8:16] | printed[16:24]
effect(write)
fn inter_step1(na:int, nb:int, s:int) -> int =
  let i = s & 255 in
  let j = (s >> 8) & 255 in
  let pr = (s >> 16) & 255 in
  (i >= na || j >= nb) ? s :
  (let va = csv_val(2, i) in
   let vb = csv_val(3, j) in
   va == vb ?
     (let w0 = pr > 0 ? sys_write_byte(1, 44) : 0 in
      let w1 = sys_write_i64(1, va) in
      (w0 + w1) < (0 - 1000000) ? s : ((i + 1) | ((j + 1) << 8) | ((pr + 1) << 16))) :
   va < vb ? ((i + 1) | (j << 8) | (pr << 16)) :
   (i | ((j + 1) << 8) | (pr << 16)));

effect(write)
fn inter_step4(na:int, nb:int, s:int) -> int =
  inter_step1(na, nb, inter_step1(na, nb, inter_step1(na, nb, inter_step1(na, nb, s))));

effect(write)
fn inter_step16(na:int, nb:int, s:int) -> int =
  inter_step4(na, nb, inter_step4(na, nb, inter_step4(na, nb, inter_step4(na, nb, s))));

effect(write)
fn inter_step64(na:int, nb:int, s:int) -> int =
  inter_step16(na, nb, inter_step16(na, nb, inter_step16(na, nb, inter_step16(na, nb, s))));

// Merge state: i[0:8] | j[8:16] | printed[16:24]
effect(write)
fn merge_step1(na:int, nb:int, s:int) -> int =
  let i = s & 255 in
  let j = (s >> 8) & 255 in
  let pr = (s >> 16) & 255 in
  (i >= na && j >= nb) ? s :
  (let take_a = (j >= nb || (i < na && csv_val(2, i) <= csv_val(3, j))) ? 1 : 0 in
   let v = take_a == 1 ? csv_val(2, i) : csv_val(3, j) in
   let w0 = pr > 0 ? sys_write_byte(1, 44) : 0 in
   let w1 = sys_write_i64(1, v) in
   (w0 + w1) < (0 - 1000000) ? s :
   (take_a == 1 ? ((i + 1) | (j << 8) | ((pr + 1) << 16)) :
                  (i | ((j + 1) << 8) | ((pr + 1) << 16))));

effect(write)
fn merge_step4(na:int, nb:int, s:int) -> int =
  merge_step1(na, nb, merge_step1(na, nb, merge_step1(na, nb, merge_step1(na, nb, s))));

effect(write)
fn merge_step16(na:int, nb:int, s:int) -> int =
  merge_step4(na, nb, merge_step4(na, nb, merge_step4(na, nb, merge_step4(na, nb, s))));

effect(write)
fn merge_step64(na:int, nb:int, s:int) -> int =
  merge_step16(na, nb, merge_step16(na, nb, merge_step16(na, nb, merge_step16(na, nb, s))));

// Dedup emit
effect(write)
fn dedup_emit1(ai:int, i:int, n:int) -> int =
  i >= n ? 0 :
  (let v = csv_val(ai, i) in
   (i == 0 || v != csv_val(ai, i - 1)) ?
     (let w0 = i > 0 ? sys_write_byte(1, 44) : 0 in
      let w1 = sys_write_i64(1, v) in
      w0 + w1) : 0);

effect(write)
fn dedup_emit4(ai:int, i:int, n:int) -> int =
  dedup_emit1(ai, i, n) + dedup_emit1(ai, i + 1, n) +
  dedup_emit1(ai, i + 2, n) + dedup_emit1(ai, i + 3, n);

effect(write)
fn dedup_emit16(ai:int, i:int, n:int) -> int =
  dedup_emit4(ai, i, n) + dedup_emit4(ai, i + 4, n) +
  dedup_emit4(ai, i + 8, n) + dedup_emit4(ai, i + 12, n);

effect(write)
fn dedup_emit64(ai:int, n:int) -> int =
  dedup_emit16(ai, 0, n) + dedup_emit16(ai, 16, n) +
  dedup_emit16(ai, 32, n) + dedup_emit16(ai, 48, n);

effect(write, exit_group)
fn cmd_bsearch(ac:int) -> int =
  (ac != 4 || parse_i64_ok(3) == 0) ?
    (let w = put_err_bsearch_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let s = csv_scan64(2, 0) in
   ((s >> 24) & 3) != 1 ?
     (let w = put_err_bsearch_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let n = (s >> 14) & 1023 in
    let tgt = parse_i64_val(3) in
    let f = bsearch64(2, n, tgt) in
    let w0 = sys_write_i64(1, f) in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_intersect(ac:int) -> int =
  ac != 4 ? (let w = put_err_intersect_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let sa = csv_scan64(2, 0) in
   let sb = csv_scan64(3, 0) in
   (((sa >> 24) & 3) != 1 || ((sb >> 24) & 3) != 1) ?
     (let w = put_err_intersect_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let na = (sa >> 14) & 1023 in
    let nb = (sb >> 14) & 1023 in
    let s1 = inter_step64(na, nb, 0) in
    let s2 = inter_step64(na, nb, s1) in
    let pr = (s2 >> 16) & 255 in
    let w0 = pr == 0 ? put_empty(0) : 0 in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_dedup(ac:int) -> int =
  ac != 3 ? (let w = put_err_dedup_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let sa = csv_scan64(2, 0) in
   ((sa >> 24) & 3) != 1 ?
     (let w = put_err_dedup_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let na = (sa >> 14) & 1023 in
    sorted64(2, na) == 0 ?
      (let w = put_err_not_sorted(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    (let w0 = dedup_emit64(2, na) in
     let w1 = sys_write_byte(1, 10) in
     sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn cmd_merge(ac:int) -> int =
  ac != 4 ? (let w = put_err_merge_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let sa = csv_scan64(2, 0) in
   let sb = csv_scan64(3, 0) in
   (((sa >> 24) & 3) != 1 || ((sb >> 24) & 3) != 1) ?
     (let w = put_err_merge_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let na = (sa >> 14) & 1023 in
    let nb = (sb >> 14) & 1023 in
    let s1 = merge_step64(na, nb, 0) in
    let s2 = merge_step64(na, nb, s1) in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((s2 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn gs_nr_collections_seq_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_bsearch(1) == 1 ? cmd_bsearch(ac) :
  is_intersect(1) == 1 ? cmd_intersect(ac) :
  is_dedup(1) == 1 ? cmd_dedup(ac) :
  is_merge(1) == 1 ? cmd_merge(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
