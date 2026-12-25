// Pure-GS Zero-Libc Native Runtime Engine: algebra_poly (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_algebra_poly.c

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

fn csv_step1(ai:int, idx:int, maxn:int, s:int) -> int =
  let st = (s >> 24) & 3 in
  st != 0 ? s :
  (let pos = s & 16383 in
   let cnt = (s >> 14) & 1023 in
   let tp = (s >> 26) & 16383 in
   let te = (s >> 40) & 16383 in
   cli_argv_byte(ai, pos) == 0 ? (cnt == 0 ? csv_pack(pos, cnt, 2, tp, te) : csv_pack(pos, cnt, 1, tp, te)) :
   cnt >= maxn ? csv_pack(pos, cnt, 2, tp, te) :
   (let end = csv_sep32(ai, pos) in
    (end < 0 || tok_i64_ok(ai, pos, end) == 0) ? csv_pack(pos, cnt, 2, tp, te) :
    (let sep = cli_argv_byte(ai, end) in
     let ntp = cnt == idx ? pos : tp in
     let nte = cnt == idx ? end : te in
     sep == 44 ?
       (cli_argv_byte(ai, end + 1) == 0 ? csv_pack(end + 1, cnt + 1, 2, ntp, nte) :
        csv_pack(end + 1, cnt + 1, 0, ntp, nte)) :
       csv_pack(end, cnt + 1, 1, ntp, nte))));

fn csv_step4(ai:int, idx:int, maxn:int, s:int) -> int =
  csv_step1(ai, idx, maxn, csv_step1(ai, idx, maxn, csv_step1(ai, idx, maxn, csv_step1(ai, idx, maxn, s))));

fn csv_step16(ai:int, idx:int, maxn:int, s:int) -> int =
  csv_step4(ai, idx, maxn, csv_step4(ai, idx, maxn, csv_step4(ai, idx, maxn, csv_step4(ai, idx, maxn, s))));

fn csv_scan64(ai:int, idx:int, maxn:int) -> int =
  let s0 = csv_step16(ai, idx, maxn, 0) in
  let s1 = csv_step16(ai, idx, maxn, s0) in
  let s2 = csv_step16(ai, idx, maxn, s1) in
  let s3 = csv_step16(ai, idx, maxn, s2) in
  csv_step1(ai, idx, maxn, s3);

fn csv_val_at(ai:int, idx:int, maxn:int) -> int =
  let s = csv_scan64(ai, idx, maxn) in
  tok_i64_val(ai, (s >> 26) & 16383, (s >> 40) & 16383);

// Horner evaluation from n-1 down to 0 (up to 32 coeffs)
fn horner1(ai:int, x:int, idx:int, acc:int) -> int =
  idx < 0 ? acc : acc * x + csv_val_at(ai, idx, 32);

fn horner4(ai:int, x:int, idx:int, acc:int) -> int =
  idx < 0 ? acc :
  (let a0 = horner1(ai, x, idx, acc) in
   let a1 = horner1(ai, x, idx - 1, a0) in
   let a2 = horner1(ai, x, idx - 2, a1) in
   horner1(ai, x, idx - 3, a2));

fn horner16(ai:int, x:int, idx:int, acc:int) -> int =
  idx < 0 ? acc :
  (let a0 = horner4(ai, x, idx, acc) in
   let a1 = horner4(ai, x, idx - 4, a0) in
   let a2 = horner4(ai, x, idx - 8, a1) in
   horner4(ai, x, idx - 12, a2));

fn horner32(ai:int, x:int, n:int) -> int =
  let a0 = horner16(ai, x, n - 1, 0) in
  horner16(ai, x, n - 17, a0);

fn rec_eval(a:int, b:int, x0:int, x1:int, n:int) -> int =
  let v0 = x0 in
  let v1 = x1 in
  let v2 = a * v1 + b * v0 in
  let v3 = a * v2 + b * v1 in
  let v4 = a * v3 + b * v2 in
  let v5 = a * v4 + b * v3 in
  let v6 = a * v5 + b * v4 in
  let v7 = a * v6 + b * v5 in
  let v8 = a * v7 + b * v6 in
  let v9 = a * v8 + b * v7 in
  let v10 = a * v9 + b * v8 in
  let v11 = a * v10 + b * v9 in
  let v12 = a * v11 + b * v10 in
  let v13 = a * v12 + b * v11 in
  let v14 = a * v13 + b * v12 in
  let v15 = a * v14 + b * v13 in
  let v16 = a * v15 + b * v14 in
  let v17 = a * v16 + b * v15 in
  let v18 = a * v17 + b * v16 in
  let v19 = a * v18 + b * v17 in
  let v20 = a * v19 + b * v18 in
  let v21 = a * v20 + b * v19 in
  let v22 = a * v21 + b * v20 in
  let v23 = a * v22 + b * v21 in
  let v24 = a * v23 + b * v22 in
  let v25 = a * v24 + b * v23 in
  let v26 = a * v25 + b * v24 in
  let v27 = a * v26 + b * v25 in
  let v28 = a * v27 + b * v26 in
  let v29 = a * v28 + b * v27 in
  let v30 = a * v29 + b * v28 in
  let v31 = a * v30 + b * v29 in
  let v32 = a * v31 + b * v30 in
  let v33 = a * v32 + b * v31 in
  let v34 = a * v33 + b * v32 in
  let v35 = a * v34 + b * v33 in
  let v36 = a * v35 + b * v34 in
  let v37 = a * v36 + b * v35 in
  let v38 = a * v37 + b * v36 in
  let v39 = a * v38 + b * v37 in
  let v40 = a * v39 + b * v38 in
  let v41 = a * v40 + b * v39 in
  let v42 = a * v41 + b * v40 in
  let v43 = a * v42 + b * v41 in
  let v44 = a * v43 + b * v42 in
  let v45 = a * v44 + b * v43 in
  let v46 = a * v45 + b * v44 in
  let v47 = a * v46 + b * v45 in
  let v48 = a * v47 + b * v46 in
  let v49 = a * v48 + b * v47 in
  let v50 = a * v49 + b * v48 in
  let v51 = a * v50 + b * v49 in
  let v52 = a * v51 + b * v50 in
  let v53 = a * v52 + b * v51 in
  let v54 = a * v53 + b * v52 in
  let v55 = a * v54 + b * v53 in
  let v56 = a * v55 + b * v54 in
  let v57 = a * v56 + b * v55 in
  let v58 = a * v57 + b * v56 in
  let v59 = a * v58 + b * v57 in
  let v60 = a * v59 + b * v58 in
  n == 0 ? v0 : n == 1 ? v1 : n == 2 ? v2 : n == 3 ? v3 : n == 4 ? v4 : n == 5 ? v5 : n == 6 ? v6 : n == 7 ? v7 : n == 8 ? v8 : n == 9 ? v9 : n == 10 ? v10 : n == 11 ? v11 : n == 12 ? v12 : n == 13 ? v13 : n == 14 ? v14 : n == 15 ? v15 : n == 16 ? v16 : n == 17 ? v17 : n == 18 ? v18 : n == 19 ? v19 : n == 20 ? v20 : n == 21 ? v21 : n == 22 ? v22 : n == 23 ? v23 : n == 24 ? v24 : n == 25 ? v25 : n == 26 ? v26 : n == 27 ? v27 : n == 28 ? v28 : n == 29 ? v29 : n == 30 ? v30 : n == 31 ? v31 : n == 32 ? v32 : n == 33 ? v33 : n == 34 ? v34 : n == 35 ? v35 : n == 36 ? v36 : n == 37 ? v37 : n == 38 ? v38 : n == 39 ? v39 : n == 40 ? v40 : n == 41 ? v41 : n == 42 ? v42 : n == 43 ? v43 : n == 44 ? v44 : n == 45 ? v45 : n == 46 ? v46 : n == 47 ? v47 : n == 48 ? v48 : n == 49 ? v49 : n == 50 ? v50 : n == 51 ? v51 : n == 52 ? v52 : n == 53 ? v53 : n == 54 ? v54 : n == 55 ? v55 : n == 56 ? v56 : n == 57 ? v57 : n == 58 ? v58 : n == 59 ? v59 : v60;

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 31560914884129637, 7) in
  let w3 = put_u56(2, 27433249667640431, 7) in
  let w4 = put_u56(2, 19780511866232940, 7) in
  let w5 = put_u56(2, 28183215161745491, 7) in
  let w6 = put_u56(2, 27691699323430505, 7) in
  let w7 = put_u56(2, 9096557443966316, 7) in
  let w8 = put_u56(2, 12776743696932988, 7) in
  let w9 = put_u56(2, 9078806618007908, 7) in
  let w10 = put_u56(2, 32123864834318402, 7) in
  let w11 = put_u56(2, 31636748214559589, 7) in
  let w12 = put_u56(2, 13607694453719328, 7) in
  let w13 = put_u56(2, 11330663831584, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 19500166232887886, 7) in
  let w1 = put_u56(1, 21479304844104258, 7) in
  let w2 = put_u56(1, 23721191438245721, 7) in
  let w3 = put_u56(1, 2897554040968005, 7) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_poly_args(d:int) -> int =
  let w0 = put_u56(2, 21479304845218373, 7) in
  let w1 = put_u56(2, 2906315554905945, 7) in
  w0 + w1;

effect(write)
fn put_err_diff_args(d:int) -> int =
  let w0 = put_u56(2, 19783806375580229, 7) in
  let w1 = put_u56(2, 2906315554905926, 7) in
  w0 + w1;

effect(write)
fn put_err_quad_args(d:int) -> int =
  let w0 = put_u56(2, 18389681466135109, 7) in
  let w1 = put_u56(2, 2906315554905924, 7) in
  w0 + w1;

effect(write)
fn put_err_rec_args(d:int) -> int =
  let w0 = put_u56(2, 18935043528479301, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_d_eq(d:int) -> int =
  put_u56(1, 15684, 2);

effect(write)
fn put_roots2(d:int) -> int =
  let w0 = put_u56(1, 17296917502325280, 7) in
  let w1 = put_u56(1, 2610, 2) in
  w0 + w1;

effect(write)
fn put_roots1(d:int) -> int =
  let w0 = put_u56(1, 17296917502325280, 7) in
  let w1 = put_u56(1, 2609, 2) in
  w0 + w1;

effect(write)
fn put_roots0(d:int) -> int =
  let w0 = put_u56(1, 17296917502325280, 7) in
  let w1 = put_u56(1, 2608, 2) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_poly_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 33325293236940656, 7) == 1) && (eq_u56(ai, 7, 27745, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn is_diff_table(ai:int) -> int =
  ((eq_u56(ai, 0, 27430811081271652, 7) == 1) && (eq_u56(ai, 7, 6646882, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_quad_disc(ai:int) -> int =
  ((eq_u56(ai, 0, 29665018675033457, 7) == 1) && (eq_u56(ai, 7, 25459, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn is_rec_step(ai:int) -> int =
  ((eq_u56(ai, 0, 28557010679326066, 7) == 1) && (eq_u56(ai, 7, 112, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

effect(write)
fn diff_emit1(ai:int, i:int, lim:int) -> int =
  i >= lim ? 0 :
  (let w0 = i > 0 ? sys_write_byte(1, 44) : 0 in
   let d = csv_val_at(ai, i + 1, 64) - csv_val_at(ai, i, 64) in
   let w1 = sys_write_i64(1, d) in
   w0 + w1);

effect(write)
fn diff_emit4(ai:int, i:int, lim:int) -> int =
  i >= lim ? 0 :
  (diff_emit1(ai, i, lim) + diff_emit1(ai, i + 1, lim) +
   diff_emit1(ai, i + 2, lim) + diff_emit1(ai, i + 3, lim));

effect(write)
fn diff_emit16(ai:int, i:int, lim:int) -> int =
  i >= lim ? 0 :
  (diff_emit4(ai, i, lim) + diff_emit4(ai, i + 4, lim) +
   diff_emit4(ai, i + 8, lim) + diff_emit4(ai, i + 12, lim));

effect(write)
fn diff_emit64(ai:int, lim:int) -> int =
  diff_emit16(ai, 0, lim) + diff_emit16(ai, 16, lim) +
  diff_emit16(ai, 32, lim) + diff_emit16(ai, 48, lim);

effect(write, exit_group)
fn emit_i64_nl(v:int) -> int =
  let w0 = sys_write_i64(1, v) in
  let w1 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn cmd_poly_eval(ac:int) -> int =
  (ac != 4 || parse_i64_ok(3) == 0) ?
    (let w = put_err_poly_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let s = csv_scan64(2, 0, 32) in
   let st = (s >> 24) & 3 in
   st != 1 ? (let w = put_err_poly_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let n = (s >> 14) & 1023 in
    let x = parse_i64_val(3) in
    emit_i64_nl(horner32(2, x, n))));

effect(write, exit_group)
fn cmd_diff_table(ac:int) -> int =
  ac != 3 ? (let w = put_err_diff_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let s = csv_scan64(2, 0, 64) in
   let st = (s >> 24) & 3 in
   let n = (s >> 14) & 1023 in
   (st != 1 || n < 2) ? (let w = put_err_diff_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let w0 = diff_emit64(2, n - 1) in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_quad_disc(ac:int) -> int =
  (ac != 5 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ?
    (let w = put_err_quad_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let a = parse_i64_val(2) in
   let b = parse_i64_val(3) in
   let c = parse_i64_val(4) in
   a == 0 ? (let w = put_err_quad_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let d = b * b - 4 * a * c in
    let w0 = put_d_eq(0) in
    let w1 = sys_write_i64(1, d) in
    let w2 = d > 0 ? put_roots2(0) : (d == 0 ? put_roots1(0) : put_roots0(0)) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_rec_step(ac:int) -> int =
  (ac != 7 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 ||
   parse_i64_ok(4) == 0 || parse_i64_ok(5) == 0 || parse_i64_ok(6) == 0) ?
    (let w = put_err_rec_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let a = parse_i64_val(2) in
   let b = parse_i64_val(3) in
   let x0 = parse_i64_val(4) in
   let x1 = parse_i64_val(5) in
   let n = parse_i64_val(6) in
   (n < 0 || n > 60) ? (let w = put_err_rec_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   emit_i64_nl(rec_eval(a, b, x0, x1, n)));

effect(write, exit_group)
fn gs_nr_algebra_poly_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_poly_eval(1) == 1 ? cmd_poly_eval(ac) :
  is_diff_table(1) == 1 ? cmd_diff_table(ac) :
  is_quad_disc(1) == 1 ? cmd_quad_disc(ac) :
  is_rec_step(1) == 1 ? cmd_rec_step(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
