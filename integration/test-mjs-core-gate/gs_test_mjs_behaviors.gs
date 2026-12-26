// gs_test_mjs_behaviors entry — split into <60KB modules
// Compile: --dep gs_test_mjs_behaviors_p0.gs --dep gs_test_mjs_behaviors_p1.gs --dep gs_test_mjs_behaviors_p2.gs

fn match_month(b:int, off:int) -> int =
  mem_eq(b, off, 20000, 3) != 0 ? 1 : (mem_eq(b, off, 20004, 3) != 0 ? 2 : (mem_eq(b, off, 20008, 3) != 0 ? 3 : (mem_eq(b, off, 20012, 3) != 0 ? 4 : (mem_eq(b, off, 20016, 3) != 0 ? 5 : (mem_eq(b, off, 20020, 3) != 0 ? 6 : (mem_eq(b, off, 20024, 3) != 0 ? 7 : (mem_eq(b, off, 20028, 3) != 0 ? 8 : (mem_eq(b, off, 20032, 3) != 0 ? 9 : (mem_eq(b, off, 20036, 3) != 0 ? 10 : (mem_eq(b, off, 20040, 3) != 0 ? 11 : (mem_eq(b, off, 20044, 3) != 0 ? 12 : (0 - 1))))))))))));
fn match_wkday3(b:int, off:int) -> int =
  mem_eq(b, off, 20048, 3) != 0 ? 0 : (mem_eq(b, off, 20052, 3) != 0 ? 1 : (mem_eq(b, off, 20056, 3) != 0 ? 2 : (mem_eq(b, off, 20060, 3) != 0 ? 3 : (mem_eq(b, off, 20064, 3) != 0 ? 4 : (mem_eq(b, off, 20068, 3) != 0 ? 5 : (mem_eq(b, off, 20072, 3) != 0 ? 6 : (0 - 1)))))));
effect(mmap)
fn match_wklong(b:int, off:int) -> int =
  mem_eq(b, off, 20076, 6) != 0 ? (let z = wr64(b, 1840, 6) in z != 999999999 ? 0 : 0) : (mem_eq(b, off, 20083, 6) != 0 ? (let z = wr64(b, 1840, 6) in z != 999999999 ? 1 : 1) : (mem_eq(b, off, 20090, 7) != 0 ? (let z = wr64(b, 1840, 7) in z != 999999999 ? 2 : 2) : (mem_eq(b, off, 20098, 9) != 0 ? (let z = wr64(b, 1840, 9) in z != 999999999 ? 3 : 3) : (mem_eq(b, off, 20108, 8) != 0 ? (let z = wr64(b, 1840, 8) in z != 999999999 ? 4 : 4) : (mem_eq(b, off, 20117, 6) != 0 ? (let z = wr64(b, 1840, 6) in z != 999999999 ? 5 : 5) : (mem_eq(b, off, 20124, 8) != 0 ? (let z = wr64(b, 1840, 8) in z != 999999999 ? 6 : 6) : (0 - 1)))))));

effect(mmap)
fn validate_date(b:int, wk:int, year:int, mon:int, day:int, hh:int, mm:int, ss:int) -> int =
  (year < 1900 || year > 9999) ? 2 : (
    let dim = days_in_month(year, mon) in
    (day < 1 || day > dim) ? 2 : (
      (hh > 23 || mm > 59) ? 2 : (
        ss == 60 ? 5 : (
          ss > 59 ? 2 : (
            let days = days_from_civil(year, mon, day) in
            weekday_from_days(days) != wk ? 2 : (
              let sec = days * 86400 + hh * 3600 + mm * 60 + ss in
              let z = wr64(b, 1936, sec * 1000) in
              z != 999999999 ? 1 : 1
            )
          )
        )
      )
    )
  );

effect(mmap)
fn parse_rfc850(b:int, off:int, ln:int, now_ms:int) -> int =
  let wk = match_wklong(b, off) in
  wk < 0 ? 2 : (
    let wl = rd64(b, 1840) in
    ln != wl + 24 ? 2 : (
      let p = off + wl in
      (buf_byte(b, p) != 44 || buf_byte(b, p + 1) != 32 || buf_byte(b, p + 4) != 45 ||
       buf_byte(b, p + 8) != 45 || buf_byte(b, p + 11) != 32 || buf_byte(b, p + 14) != 58 ||
       buf_byte(b, p + 17) != 58 || mem_eq(b, p + 20, 20133, 4) == 0) ? 2 : (
        let day = parse_fixed_u32(b, p + 2, 2) in
        let mon = match_month(b, p + 5) in
        let yy = parse_fixed_u32(b, p + 9, 2) in
        let hh = parse_fixed_u32(b, p + 12, 2) in
        let mm = parse_fixed_u32(b, p + 15, 2) in
        let ss = parse_fixed_u32(b, p + 18, 2) in
        (day < 0 || mon < 0 || yy < 0 || hh < 0 || mm < 0 || ss < 0) ? 2 : (
          let ndays = now_ms >= 0 ? (now_ms / 86400000) : ((now_ms - 86399999) / 86400000) in
          let tod = now_ms - ndays * 86400000 in
          let z = ndays + 719468 in
          let era = (z >= 0 ? z : (z - 146096)) / 146097 in
          let doe = z - era * 146097 in
          let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
          let ny0 = yoe + era * 400 in
          let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
          let mp = (5 * doy + 2) / 153 in
          let nd = doy - (153 * mp + 2) / 5 + 1 in
          let nm = mp < 10 ? (mp + 3) : (mp - 9) in
          let ny = ny0 + (nm <= 2 ? 1 : 0) in
          let base = (ny / 100) * 100 in
          let y1 = base + yy in
          let y2 = y1 > ny + 50 ? (y1 - 100) : (
            y1 + 50 < ny ? (y1 + 100) : (
              y1 + 50 == ny ? (
                let pdim = days_in_month(ny - 50, nm) in
                let pd = nd > pdim ? pdim : nd in
                let lim_lo = days_from_civil(ny - 50, nm, pd) * 86400000 + tod in
                let cand = (days_from_civil(y1, mon, day) * 86400 + hh * 3600 + mm * 60 + ss) * 1000 in
                cand <= lim_lo ? (y1 + 100) : y1
              ) : y1
            )
          ) in
          let y3 = (y2 >= 1900 && y2 <= 9999 && mon >= 1 && mon <= 12 &&
                    day >= 1 && day <= days_in_month(y2, mon) && hh <= 23 && mm <= 59 && ss <= 59) ? (
            let fdim = days_in_month(ny + 50, nm) in
            let fd = nd > fdim ? fdim : nd in
            let lim_hi = days_from_civil(ny + 50, nm, fd) * 86400000 + tod in
            let cand = (days_from_civil(y2, mon, day) * 86400 + hh * 3600 + mm * 60 + ss) * 1000 in
            cand > lim_hi ? (y2 - 100) : y2
          ) : y2 in
          validate_date(b, wk, y3, mon, day, hh, mm, ss)
        )
      )
    )
  );

effect(mmap)
fn parse_http_date_strict(b:int, off:int, ln:int, now_ms:int) -> int =
  (ln == 29 && buf_byte(b, off + 3) == 44 && buf_byte(b, off + 4) == 32 &&
   buf_byte(b, off + 7) == 32 && buf_byte(b, off + 11) == 32 &&
   buf_byte(b, off + 16) == 32 && buf_byte(b, off + 19) == 58 &&
   buf_byte(b, off + 22) == 58 && mem_eq(b, off + 25, 20133, 4) != 0) ? (
    let wk = match_wkday3(b, off) in
    let day = parse_fixed_u32(b, off + 5, 2) in
    let mon = match_month(b, off + 8) in
    let year = parse_fixed_u32(b, off + 12, 4) in
    let hh = parse_fixed_u32(b, off + 17, 2) in
    let mm = parse_fixed_u32(b, off + 20, 2) in
    let ss = parse_fixed_u32(b, off + 23, 2) in
    (wk < 0 || day < 0 || mon < 0 || year < 0 || hh < 0 || mm < 0 || ss < 0) ? 2 :
      validate_date(b, wk, year, mon, day, hh, mm, ss)
  ) : (
    (ln == 24 && buf_byte(b, off + 3) == 32 && buf_byte(b, off + 7) == 32 &&
     buf_byte(b, off + 10) == 32 && buf_byte(b, off + 13) == 58 &&
     buf_byte(b, off + 16) == 58 && buf_byte(b, off + 19) == 32) ? (
      let wk = match_wkday3(b, off) in
      let mon = match_month(b, off + 4) in
      let day = buf_byte(b, off + 8) == 32 ? (
        is_digit(buf_byte(b, off + 9)) != 0 ? (buf_byte(b, off + 9) - 48) : (0 - 1)
      ) : parse_fixed_u32(b, off + 8, 2) in
      let hh = parse_fixed_u32(b, off + 11, 2) in
      let mm = parse_fixed_u32(b, off + 14, 2) in
      let ss = parse_fixed_u32(b, off + 17, 2) in
      let year = parse_fixed_u32(b, off + 20, 4) in
      (wk < 0 || mon < 0 || day < 0 || hh < 0 || mm < 0 || ss < 0 || year < 0) ? 2 :
        validate_date(b, wk, year, mon, day, hh, mm, ss)
    ) : parse_rfc850(b, off, ln, now_ms)
  );

effect(mmap)
fn all_digits_step(b:int, i:int) -> int =
  rd64(b, 1944) == 0 ? b : (
    is_digit(buf_byte(b, rd64(b, 1908) + i)) == 0 ? (let z = wr64(b, 1944, 0) in b) : b
  );

effect(mmap)
fn sat_digits_step(b:int, i:int) -> int =
  rd64(b, 1952) != 0 ? b : (
    let d = buf_byte(b, rd64(b, 1908) + i) - 48 in
    let sec = rd64(b, 1960) in
    let max_sec = rd64(b, 1968) in
    sec > (max_sec - d) / 10 ? (let z = wr64(b, 1952, 1) in b) : (
      let z = wr64(b, 1960, sec * 10 + d) in b
    )
  );

effect(mmap)
fn parse_retry_after(b:int, off:int, ln:int, now_ms:int, max_ms:int) -> int =
  max_ms < 0 ? (let z = wr64(b, 1976, 0) in z != 999999999 ? 3 : 3) : (
    ln == 0 ? (let z = wr64(b, 1976, 0) in z != 999999999 ? 2 : 2) : (
      let za = wr64(b, 1908, off) + wr64(b, 1944, 1) in
      let ba = iterate(all_digits_step, ln, b) in
      rd64(ba, 1944) != 0 ? (
        let max_sec = (max_ms + 999) / 1000 in
        let zs = wr64(ba, 1952, 0) + wr64(ba, 1960, 0) + wr64(ba, 1968, max_sec) in
        let bs = iterate(sat_digits_step, ln, ba) in
        let sat = rd64(bs, 1952) in
        let sec = rd64(bs, 1960) in
        (sat != 0 || sec * 1000 >= max_ms) ? (
          let zw = wr64(bs, 1976, max_ms) in zw != 999999999 ? 1 : 1
        ) : (
          let zw = wr64(bs, 1976, sec * 1000) in zw != 999999999 ? 1 : 1
        )
      ) : (
        let st = parse_http_date_strict(ba, off, ln, now_ms) in
        st != 1 ? (let zw = wr64(ba, 1976, 0) in st) : (
          let diff0 = rd64(ba, 1936) - now_ms in
          let diff1 = diff0 < 0 ? 0 : diff0 in
          let diff2 = diff1 > max_ms ? max_ms : diff1 in
          let zw = wr64(ba, 1976, diff2) in zw != 999999999 ? 1 : 1
        )
      )
    )
  );

effect(mmap)
fn check_inv(b:int, off:int, ln:int) -> int =
  let st = parse_http_date_strict(b, off, ln, 1797770096789) in
  st == 1 ? (0 - 1) : 0;

effect(mmap)
fn check_rc(b:int, off:int, ln:int, max_ms:int, want_st:int, want_w:int) -> int =
  let st = parse_retry_after(b, off, ln, 1797770096789, max_ms) in
  (st == want_st && rd64(b, 1976) == want_w) ? 0 : (0 - 1);

effect(mmap)
fn check_yb(b:int, off:int, ln:int, nv:int, want:int) -> int =
  let st = parse_http_date_strict(b, off, ln, nv) in
  (st == 1 && rd64(b, 1936) == want) ? 0 : (0 - 1);

effect(mmap)
fn test_inv_all(b:int) -> int =
  let r0 = check_inv(b, 20138, 0) in
  let r1 = r0 == 0 ? check_inv(b, 20139, 1) : 0 in
  let r2 = r1 == 0 ? check_inv(b, 20141, 29) : 0 in
  let r3 = r2 == 0 ? check_inv(b, 20171, 29) : 0 in
  let r4 = r3 == 0 ? check_inv(b, 20201, 29) : 0 in
  let r5 = r4 == 0 ? check_inv(b, 20231, 28) : 0 in
  let r6 = r5 == 0 ? check_inv(b, 20260, 30) : 0 in
  let r7 = r6 == 0 ? check_inv(b, 20291, 29) : 0 in
  let r8 = r7 == 0 ? check_inv(b, 20321, 29) : 0 in
  let r9 = r8 == 0 ? check_inv(b, 20351, 29) : 0 in
  let r10 = r9 == 0 ? check_inv(b, 20381, 29) : 0 in
  let r11 = r10 == 0 ? check_inv(b, 20411, 29) : 0 in
  let r12 = r11 == 0 ? check_inv(b, 20441, 30) : 0 in
  let r13 = r12 == 0 ? check_inv(b, 20472, 31) : 0 in
  let r14 = r13 == 0 ? check_inv(b, 20504, 25) : 0 in
  let r15 = r14 == 0 ? check_inv(b, 20530, 25) : 0 in
  let r16 = r15 == 0 ? check_inv(b, 20556, 24) : 0 in
  let r17 = r16 == 0 ? check_inv(b, 20581, 30) : 0 in
  let r18 = r17 == 0 ? check_inv(b, 20612, 29) : 0 in
  let r19 = r18 == 0 ? check_inv(b, 20642, 29) : 0 in
  r19 == 0 ? 20 : (0 - 1);

effect(mmap)
fn test_rc_all(b:int) -> int =
  let r0 = check_rc(b, 20672, 1, 60000, 1, 0) in
  let r1 = r0 == 0 ? check_rc(b, 20674, 1, 60000, 1, 1000) : 0 in
  let r2 = r1 == 0 ? check_rc(b, 20676, 8, 60000, 1, 42000) : 0 in
  let r3 = r2 == 0 ? check_rc(b, 20685, 2, 60000, 1, 60000) : 0 in
  let r4 = r3 == 0 ? check_rc(b, 20674, 1, 1, 1, 1) : 0 in
  let r5 = r4 == 0 ? check_rc(b, 20672, 1, 0, 1, 0) : 0 in
  let r6 = r5 == 0 ? check_rc(b, 20674, 1, 0, 1, 0) : 0 in
  let r7 = r6 == 0 ? check_rc(b, 20688, 7, 2147483647, 1, 2147483000) : 0 in
  let r8 = r7 == 0 ? check_rc(b, 20696, 7, 2147483647, 1, 2147483647) : 0 in
  let r9 = r8 == 0 ? check_rc(b, 20704, 2, 0, 2, 0) : 0 in
  let r10 = r9 == 0 ? check_rc(b, 20707, 3, 60000, 2, 0) : 0 in
  let r11 = r10 == 0 ? check_rc(b, 20711, 4, 60000, 2, 0) : 0 in
  let r12 = r11 == 0 ? check_rc(b, 20716, 2, 60000, 2, 0) : 0 in
  let r13 = r12 == 0 ? check_rc(b, 20138, 0, 60000, 2, 0) : 0 in
  let r14 = r13 == 0 ? check_rc(b, 20719, 1, (0 - 1), 3, 0) : 0 in
  let r15 = r14 == 0 ? check_rc(b, 20721, 29, 60000, 1, 4211) : 0 in
  let r16 = r15 == 0 ? check_rc(b, 20751, 30, 60000, 1, 4211) : 0 in
  let r17 = r16 == 0 ? check_rc(b, 20782, 24, 60000, 1, 4211) : 0 in
  let r18 = r17 == 0 ? check_rc(b, 20807, 29, 60000, 1, 0) : 0 in
  let r19 = r18 == 0 ? check_rc(b, 20837, 30, 60000, 1, 0) : 0 in
  let r20 = r19 == 0 ? check_rc(b, 20868, 24, 60000, 1, 0) : 0 in
  let r21 = r20 == 0 ? check_rc(b, 20893, 29, 60000, 1, 60000) : 0 in
  let r22 = r21 == 0 ? check_rc(b, 20923, 29, 60000, 5, 0) : 0 in
  r22 == 0 ? 23 : (0 - 1);

effect(mmap)
fn test_yb_all(b:int) -> int =
  let r0 = check_yb(b, 20953, 30, 1797770096789, 3375693296000) in
  let r1 = r0 == 0 ? check_yb(b, 20984, 30, 1797770096789, 219933297000) : 0 in
  let r2 = r1 == 0 ? check_yb(b, 21015, 31, 1797770096789, 219974400000) : 0 in
  let r3 = r2 == 0 ? check_yb(b, 21047, 30, 1798761600000, 3376684800000) : 0 in
  let r4 = r3 == 0 ? check_yb(b, 21078, 32, 2524608000000, 4070908800000) : 0 in
  let r5 = r4 == 0 ? check_yb(b, 21111, 32, 2524521600000, 946684800000) : 0 in
  let r6 = r5 == 0 ? check_yb(b, 21144, 30, 2524608000000, 4102444800000) : 0 in
  r6 == 0 ? 7 : (0 - 1);

effect(mmap)
fn fill_9_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 55000 + i, 57) in
  (b) + (z & 0);

effect(mmap)
fn test_d1000(b:int) -> int =
  let b1 = iterate(fill_9_step, 1000, b) in
  let z0 = buf_set_byte(b1, 56000, 0) in
  let s1 = z0 != 999999999 ? parse_retry_after(b1, 55000, 1000, 1797770096789, 60000) : 0 in
  (s1 != 1 || rd64(b1, 1976) != 60000) ? (0 - 1) : (
    let z1 = buf_set_byte(b1, 56000, 120) in
    let z2 = buf_set_byte(b1, 56001, 0) + (z1 & 0) in
    let s2 = z2 != 999999999 ? parse_retry_after(b1, 55000, 1001, 1797770096789, 60000) : 0 in
    (s2 != 2 || rd64(b1, 1976) != 0) ? (0 - 1) : 2
  );

effect(mmap)
fn test_http_date_fixture(b:int) -> int =
  let n1 = test_inv_all(b) in
  let n2 = n1 >= 0 ? test_d1000(b) : (0 - 1) in
  let n3 = n2 >= 0 ? test_rc_all(b) : (0 - 1) in
  let n4 = n3 >= 0 ? test_yb_all(b) : (0 - 1) in
  n4 >= 0 ? (n1 + n2 + n3 + n4) : (0 - 1);

fn tp_tgt_eq(b:int, a:int, c:int) -> int =
  cstr_eq(b, rd64(b, a), rd64(b, c)) == 0 ? 0 : (
    let an = rd64(b, a + 8) in
    let cn = rd64(b, c + 8) in
    (an == 0) != (cn == 0) ? 0 : (
      (an != 0 && cstr_eq(b, an, cn) == 0) ? 0 : (
        rd64(b, a + 16) == rd64(b, c + 16) ? 1 : 0
      )
    )
  );

effect(mmap)
fn tp_val_tgt_inner(b:int, bi:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let base = rd64(b, 3008) in
    let ai = rd64(b, 3016) in
    bi <= ai ? b : (
      tp_tgt_eq(b, base + ai * 24, base + bi * 24) != 0 ? (
        let z = wr64(b, 3000, 1) in b
      ) : b
    )
  );

effect(mmap)
fn tp_val_tgt_step(b:int, ai:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let base = rd64(b, 3008) in
    let nt = rd64(b, 3024) in
    let t = base + ai * 24 in
    let tf = rd64(b, t) in
    (tf == 0 || buf_byte(b, tf) == 0) ? (let z = wr64(b, 3000, 1) in b) : (
      (rd64(b, t + 8) == 0 && rd64(b, t + 16) != 0) ? (let z = wr64(b, 3000, 1) in b) : (
        let z = wr64(b, 3016, ai) in
        iterate(tp_val_tgt_inner, nt, b)
      )
    )
  );

effect(mmap)
fn tp_val_cat_inner(b:int, ji:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let cat = rd64(b, 3032) in
    let ii = rd64(b, 3040) in
    ji <= ii ? b : (
      cstr_eq(b, rd64(b, cat + ii * 24), rd64(b, cat + ji * 24)) != 0 ? (
        let z = wr64(b, 3000, 1) in b
      ) : b
    )
  );

effect(mmap)
fn tp_val_cat_step(b:int, ii:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let cat = rd64(b, 3032) in
    let ncat = rd64(b, 3048) in
    let id = rd64(b, cat + ii * 24) in
    (id == 0 || buf_byte(b, id) == 0) ? (let z = wr64(b, 3000, 1) in b) : (
      let z = wr64(b, 3040, ii) in
      let b1 = iterate(tp_val_cat_inner, ncat, b) in
      rd64(b1, 3000) != 0 ? b1 : (
        let nt = rd64(b1, cat + ii * 24 + 16) in
        let tbase = rd64(b1, cat + ii * 24 + 8) in
        let z2 = wr64(b1, 3008, tbase) + wr64(b1, 3024, nt) in
        iterate(tp_val_tgt_step, nt, b1)
      )
    )
  );

effect(mmap)
fn tp_validate_catalog(b:int, cat:int, ncat:int) -> int =
  let z = wr64(b, 3000, 0) + wr64(b, 3032, cat) + wr64(b, 3048, ncat) in
  let b1 = iterate(tp_val_cat_step, ncat, b) in
  rd64(b1, 3000) != 0 ? (0 - 1) : 0;

fn tp_in_2(b:int, s:int, a0:int, a1:int) -> int =
  ((a0 != 0 && cstr_eq(b, s, a0) != 0) || (a1 != 0 && cstr_eq(b, s, a1) != 0)) ? 1 : 0;


effect(mmap)
fn tp_find_in_cur_step(b:int, j:int) -> int =
  rd64(b, 3128) != 0 ? b : (
    let cur = rd64(b, 3112) in
    let oid = rd64(b, 3136) in
    cstr_eq(b, rd64(b, cur + j * 24), oid) != 0 ? (let z = wr64(b, 3128, 1) in b) : b
  );

effect(mmap)
fn tp_rem_step(b:int, i:int) -> int =
  let old = rd64(b, 3104) in
  let ncur = rd64(b, 3120) in
  let oid = rd64(b, old + i * 24) in
  let z = wr64(b, 3128, 0) + wr64(b, 3136, oid) in
  let b1 = iterate(tp_find_in_cur_step, ncur, b) in
  rd64(b1, 3128) == 0 ? (let w = wr64(b1, 3144, rd64(b1, 3144) + 1) in b1) : b1;

effect(mmap)
fn tp_find_old_step(b:int, j:int) -> int =
  rd64(b, 3152) >= 0 ? b : (
    let old = rd64(b, 3104) in
    let tid = rd64(b, 3160) in
    cstr_eq(b, rd64(b, old + j * 24), tid) != 0 ? (let z = wr64(b, 3152, j) in b) : b
  );

effect(mmap)
fn tp_scan_nodes_step(b:int, n:int) -> int =
  let nbase = rd64(b, 3200) in
  let tgf = rd64(b, 3208) in
  let tgn = rd64(b, 3216) in
  let tgo = rd64(b, 3224) in
  let nd = nbase + n * 32 in
  (cstr_eq(b, rd64(b, nd + 8), tgf) != 0 &&
   cstr_eq(b, rd64(b, nd + 16), tgn) != 0 &&
   (tgo == 0 || rd64(b, nd + 24) == tgo)) ? (
    let cnt = rd64(b, 3232) in
    let nid = rd64(b, nd) in
    let hit = tp_in_2(b, nid, rd64(b, 3240), rd64(b, 3248)) in
    let z = wr64(b, 3232, tgo == 0 ? (cnt + 1) : 1) in
    let zh = (z != 999999999 && hit != 0) ? wr64(b, 3256, 1) : 0 in
    b
  ) : b;

effect(mmap)
fn tp_file_known_step(b:int, n:int) -> int =
  rd64(b, 3264) != 0 ? b : (
    let nbase = rd64(b, 3200) in
    let tgf = rd64(b, 3208) in
    cstr_eq(b, rd64(b, nbase + n * 32 + 8), tgf) != 0 ? (let z = wr64(b, 3264, 1) in b) : b
  );

effect(mmap)
fn tp_item_tgt_step(b:int, k:int) -> int =
  let tbase = rd64(b, 3168) in
  let tg = tbase + k * 24 in
  let tgf = rd64(b, tg) in
  let tgn = rd64(b, tg + 8) in
  let tgo = rd64(b, tg + 16) in
  let prio = rd64(b, 3176) in
  let rsn = rd64(b, 3184) in
  tgn != 0 ? (
    let za = wr64(b, 3200, 41000) + wr64(b, 3208, tgf) + wr64(b, 3216, tgn) + wr64(b, 3224, tgo) +
             wr64(b, 3232, 0) + wr64(b, 3240, rd64(b, 3300)) + wr64(b, 3248, 0) + wr64(b, 3256, 0) in
    let ba = iterate(tp_scan_nodes_step, 5, b) in
    let ma = rd64(ba, 3232) in
    let ha = rd64(ba, 3256) in
    let zb = (ma + ha) != 999999999 ? (wr64(ba, 3200, 40000) + wr64(ba, 3208, tgf) + wr64(ba, 3216, tgn) + wr64(ba, 3224, tgo) +
             wr64(ba, 3232, 0) + wr64(ba, 3240, rd64(ba, 3308)) + wr64(ba, 3248, rd64(ba, 3316)) + wr64(ba, 3256, 0)) : 0 in
    let bb = iterate(tp_scan_nodes_step, 6, ba) in
    let mb = rd64(bb, 3232) in
    let hb = rd64(bb, 3256) in
    (ma > 1 || mb > 1 || (ma == 0 && mb == 0)) ? (
      let w = wr64(bb, 3176, prio > 1 ? 1 : prio) + wr64(bb, 3184, rsn | 1) in
      bb
    ) : (
      (ha != 0 || hb != 0) ? (
        let np = prio > 0 ? 0 : prio in
        let nr = (mb == 1 && ma == 0) ? (rsn | 1) : rsn in
        let w = wr64(bb, 3176, np) + wr64(bb, 3184, nr) in
        bb
      ) : (
        (tp_in_2(bb, tgf, rd64(bb, 3324), rd64(bb, 3332)) != 0 || tp_in_2(bb, tgf, rd64(bb, 3340), 0) != 0) ? (
          let w = wr64(bb, 3176, prio > 2 ? 2 : prio) in
          bb
        ) : bb
      )
    )
  ) : (
    let z1 = wr64(b, 3264, 0) + wr64(b, 3200, 41000) + wr64(b, 3208, tgf) in
    let b1 = iterate(tp_file_known_step, 5, b) in
    let z2 = wr64(b1, 3200, 40000) in
    let b2 = iterate(tp_file_known_step, 6, b1) in
    rd64(b2, 3264) == 0 ? (
      let w = wr64(b2, 3176, prio > 1 ? 1 : prio) + wr64(b2, 3184, rsn | 1) in
      b2
    ) : (
      (tp_in_2(b2, tgf, rd64(b2, 3324), rd64(b2, 3332)) != 0 || tp_in_2(b2, tgf, rd64(b2, 3340), 0) != 0) ? (
        let w = wr64(b2, 3176, prio > 2 ? 2 : prio) in
        b2
      ) : b2
    )
  );

effect(mmap)
fn tp_diff_tgt_step(b:int, k:int) -> int =
  rd64(b, 3192) != 0 ? b : (
    tp_tgt_eq(b, rd64(b, 3168) + k * 24, rd64(b, 3272) + k * 24) == 0 ? (
      let z = wr64(b, 3192, 1) in b
    ) : b
  );

effect(mmap)
fn tp_cur_step(b:int, i:int) -> int =
  let cur = rd64(b, 3112) in
  let old = rd64(b, 3104) in
  let nold = rd64(b, 3352) in
  let tid = rd64(b, cur + i * 24) in
  let tbase = rd64(b, cur + i * 24 + 8) in
  let nt = rd64(b, cur + i * 24 + 16) in
  let z0 = wr64(b, 3176, 3) + wr64(b, 3184, 0) + wr64(b, 3160, tid) + wr64(b, 3168, tbase) in
  let b1 = z0 != 999999999 ? (
    old != 0 ? (
      let zf = wr64(b, 3152, 0 - 1) in
      let bf = iterate(tp_find_old_step, nold, b) in
      let pi = rd64(bf, 3152) in
      pi < 0 ? (
        let w = wr64(bf, 3176, 0) + wr64(bf, 3184, 2) in
        bf
      ) : (
        let pnt = rd64(bf, old + pi * 24 + 16) in
        let ptb = rd64(bf, old + pi * 24 + 8) in
        pnt != nt ? (
          let w = wr64(bf, 3176, 0) + wr64(bf, 3184, 4) in
          bf
        ) : (
          let zd = wr64(bf, 3192, 0) + wr64(bf, 3272, ptb) in
          let bd = iterate(tp_diff_tgt_step, nt, bf) in
          rd64(bd, 3192) != 0 ? (
            let w = wr64(bd, 3176, 0) + wr64(bd, 3184, 4) in
            bd
          ) : bd
        )
      )
    ) : b
  ) : b in
  let bu = (nt == 0 && rd64(b1, 3176) > 1) ? (
    let w = wr64(b1, 3176, 1) + wr64(b1, 3184, rd64(b1, 3184) | 1) in
    b1
  ) : b1 in
  let bt = iterate(tp_item_tgt_step, nt, bu) in
  let pr = rd64(bt, 3176) in
  let rs = rd64(bt, 3184) in
  let out = 47000 + i * 24 in
  let zw = wr64(bt, out, tid) + wr64(bt, out + 8, pr) + wr64(bt, out + 16, rs) +
           wr64(bt, 48000 + pr * 8, rd64(bt, 48000 + pr * 8) + 1) in
  (bt) + (zw & 0);

effect(mmap)
fn tp_sort_inner(b:int, j:int) -> int =
  let i = rd64(b, 3280) in
  j <= i ? b : (
    let ai = 47000 + i * 24 in
    let aj = 47000 + j * 24 in
    let pi = rd64(b, ai + 8) in
    let pj = rd64(b, aj + 8) in
    let do_sw = (pj < pi || (pj == pi && cstr_cmp(b, rd64(b, aj), rd64(b, ai)) < 0)) ? 1 : 0 in
    do_sw != 0 ? (
      let tid = rd64(b, ai) in let tpr = rd64(b, ai + 8) in let trs = rd64(b, ai + 16) in
      let jid = rd64(b, aj) in let jpr = rd64(b, aj + 8) in let jrs = rd64(b, aj + 16) in
      let z1 = (tid + tpr + trs + jid + jpr + jrs) != 999999999 ? (wr64(b, ai, jid) + wr64(b, ai + 8, jpr) + wr64(b, ai + 16, jrs)) : 0 in
      let z2 = z1 != 999999999 ? (wr64(b, aj, tid) + wr64(b, aj + 8, tpr) + wr64(b, aj + 16, trs)) : 0 in
      b
    ) : b
  );

effect(mmap)
fn tp_sort_step(b:int, i:int) -> int =
  let z = wr64(b, 3280, i) in
  iterate(tp_sort_inner, rd64(b, 3120), b);

effect(mmap)
fn tp_prioritize(b:int, bh:int, ah:int, db:int, da:int, ff0:int, cur:int, ncur:int, old:int, nold:int) -> int =
  (cstr_eq(b, bh, db) == 0 || cstr_eq(b, ah, da) == 0) ? (0 - 1) : (
    tp_validate_catalog(b, cur, ncur) < 0 ? (0 - 1) : (
      (old != 0 && tp_validate_catalog(b, old, nold) < 0) ? (0 - 1) : (
        let z0 = wr64(b, 48000, 0) + wr64(b, 48008, 0) + wr64(b, 48016, 0) + wr64(b, 48024, 0) +
                 wr64(b, 3144, 0) + wr64(b, 3104, old) + wr64(b, 3352, nold) +
                 wr64(b, 3112, cur) + wr64(b, 3120, ncur) +
                 wr64(b, 3300, 21303) + wr64(b, 3308, 21303) + wr64(b, 3316, 21309) +
                 wr64(b, 3324, 21315) + wr64(b, 3332, 21331) + wr64(b, 3340, ff0) in
        let b1 = (z0 != 999999999 && old != 0) ? iterate(tp_rem_step, nold, b) : b in
        let b2 = iterate(tp_cur_step, ncur, b1) in
        let b3 = iterate(tp_sort_step, ncur, b2) in
        b3 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap)
fn tp_check_r1(b:int) -> int =
  let c0 = cstr_eq(b, rd64(b, 47000 + 0*24), 21352) in
  let c1 = cstr_eq(b, rd64(b, 47000 + 1*24), 21419) in
  let c2 = cstr_eq(b, rd64(b, 47000 + 2*24), 21427) in
  let c3 = cstr_eq(b, rd64(b, 47000 + 3*24), 21445) in
  let c4 = cstr_eq(b, rd64(b, 47000 + 4*24), 21437) in
  let c5 = cstr_eq(b, rd64(b, 47000 + 5*24), 21414) in
  let c6 = cstr_eq(b, rd64(b, 47000 + 6*24), 21360) in
  let c7 = cstr_eq(b, rd64(b, 47000 + 7*24), 21408) in
  let sum_id = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 in
  sum_id != 8 ? (0 - 1) : (
    let ok_cnt = (rd64(b, 48000) == 2 && rd64(b, 48008) == 3 && rd64(b, 48016) == 2 && rd64(b, 48024) == 1 && rd64(b, 3144) == 0) ? 1 : 0 in
    let ok_rsn = (rd64(b, 47000 + 1*24 + 16) & 1) != 0 ? 1 : 0 in
    (ok_cnt == 1 && ok_rsn == 1) ? 0 : (0 - 1)
  );

effect(mmap)
fn tp_check_r2(b:int) -> int =
  let c0 = cstr_eq(b, rd64(b, 47000 + 0*24), 21473) in
  let c1 = cstr_eq(b, rd64(b, 47000 + 1*24), 21461) in
  let c2 = cstr_eq(b, rd64(b, 47000 + 2*24), 21467) in
  (c0 + c1 + c2 != 3 || rd64(b, 3144) != 1) ? (0 - 1) : (
    (rd64(b, 47000 + 0*24 + 8) != 0 || (rd64(b, 47000 + 0*24 + 16) & 2) == 0) ? (0 - 1) : (
      (rd64(b, 47000 + 1*24 + 8) != 0 || (rd64(b, 47000 + 1*24 + 16) & 4) == 0) ? (0 - 1) : (
        rd64(b, 47000 + 2*24 + 8) != 2 ? (0 - 1) : 0
      )
    )
  );

effect(mmap)
fn test_priority_contracts(b:int) -> int =
  let s1 = init_tp_before(b) + init_tp_after(b) + init_tp_cur1(b) + init_tp_old2(b) + init_tp_cur2(b) +
           init_tp_dup_id(b) + init_tp_bad_ord(b) + init_tp_dup_tgt(b) + init_tp_empty_id(b) in
  let r1 = s1 != 999999999 ? tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 42000, 8, 0, 0) : (0 - 1) in
  (r1 != 0 || tp_check_r1(b) != 0) ? (0 - 1) : (
    let r2 = tp_prioritize(b, 21380, 21394, 21380, 21394, 21322, 43000, 3, 42500, 3) in
    (r2 != 0 || tp_check_r2(b) != 0) ? (0 - 1) : (
      let f1 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43200, 2, 0, 0) in
      let f2 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43300, 1, 0, 0) in
      let f3 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43400, 1, 0, 0) in
      let f4 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43500, 1, 0, 0) in
      let f5 = tp_prioritize(b, 21380, 21394, 21380, 21398, 0, 42000, 0, 0, 0) in
      (f1 == 0 || f2 == 0 || f3 == 0 || f4 == 0 || f5 == 0) ? (0 - 1) : 7
    )
  );

fn ts_remaining(cap:int, exp:int) -> int = cap <= exp ? 0 : (cap - exp);
fn ts_threshold_bump(x:int) -> int = x == 123456789 ? (x + 1) : x;
fn test_zero_dep_ts_smoke() -> int =
  (ts_remaining(100, 40) != 60 || ts_remaining(40, 100) != 0 || ts_remaining(0, 0) != 0 ||
   ts_threshold_bump(123456789) != 123456790 || ts_threshold_bump(123456788) != 123456788 || ts_threshold_bump(0) != 0 ||
   ts_threshold_bump(123456789) == 123456789) ? (0 - 1) : 4;

effect(mmap)
fn bv_zero_step(b:int, i:int) -> int =
  rd64(b, 3400) == 0 ? b : (
    buf_byte(b, rd64(b, 3408) + i) != 48 ? (let z = wr64(b, 3400, 0) in b) : b
  );

effect(mmap)
fn bv_is_zero_hash(b:int, h:int) -> int =
  let z = wr64(b, 3400, 1) + wr64(b, 3408, h) in
  let b1 = iterate(bv_zero_step, 64, b) in
  (rd64(b1, 3400) != 0 && buf_byte(b1, h + 64) == 0) ? 1 : 0;

effect(mmap)
fn bv_find_step(b:int, j:int) -> int =
  rd64(b, 3424) >= 0 ? b : (
    let base = rd64(b, 3416) in
    let oid = rd64(b, 3432) in
    cstr_eq(b, rd64(b, base + j * 24), oid) != 0 ? (let z = wr64(b, 3424, j) in b) : b
  );

effect(mmap)
fn bv_check_step(b:int, i:int) -> int =
  let ob = rd64(b, 3440) + i * 24 in
  let oid = rd64(b, ob) in
  let obv = rd64(b, ob + 8) in
  let oav = rd64(b, ob + 16) in
  let zb = wr64(b, 3416, rd64(b, 3448)) + wr64(b, 3424, 0 - 1) + wr64(b, 3432, oid) in
  let bb = iterate(bv_find_step, rd64(b, 3456), b) in
  let bi = rd64(bb, 3424) in
  let za = wr64(bb, 3416, rd64(bb, 3464)) + wr64(bb, 3424, 0 - 1) + wr64(bb, 3432, oid) in
  let ba = iterate(bv_find_step, rd64(bb, 3472), bb) in
  let ai = rd64(ba, 3424) in
  let rbv = bi >= 0 ? rd64(ba, rd64(ba, 3448) + bi * 24 + 8) : 0 in
  let rav = ai >= 0 ? rd64(ba, rd64(ba, 3464) + ai * 24 + 16) : 0 in
  (bi < 0 || ai < 0 || cstr_eq(ba, rbv, obv) == 0 || cstr_eq(ba, rav, oav) == 0) ? (
    let z = wr64(ba, 3480, 1) + wr64(ba, 3488, rd64(ba, 3488) | (1 << i)) in
    let z2 = (z != 999999999 && ai >= 0) ? (wr64(ba, 3496, oav) + wr64(ba, 3504, rav)) : 0 in
    ba
  ) : ba;

effect(mmap)
fn verify_behavior(b:int, gb:int, ga:int, rb:int, ra:int, orcl:int, rbase:int, nrb:int, abase:int, nra:int) -> int =
  (bv_is_zero_hash(b, gb) != 0 || bv_is_zero_hash(b, ga) != 0) ? (0 - 2) : (
    (cstr_eq(b, gb, rb) == 0 || cstr_eq(b, ga, ra) == 0) ? (0 - 1) : (
      (nrb == 0 || nra == 0) ? 2 : (
        let z = wr64(b, 3440, orcl) + wr64(b, 3448, rbase) + wr64(b, 3456, nrb) +
                wr64(b, 3464, abase) + wr64(b, 3472, nra) +
                wr64(b, 3480, 0) + wr64(b, 3488, 0) + wr64(b, 3496, 0) + wr64(b, 3504, 0) in
        let b1 = iterate(bv_check_step, 2, b) in
        rd64(b1, 3480) != 0 ? 1 : 0
      )
    )
  );

effect(mmap)
fn test_behavior_contracts(b:int) -> int =
  let si = init_bv_oracle(b) + init_bv_rec_a(b) + init_bv_rec_b(b) + init_bv_rec_miss(b) + init_bv_or_chg(b) + init_bv_or_bad(b) in
  let ha = 21488 in let hb = 21553 in let h0 = 21618 in
  si == 999999999 ? (0 - 1) : (
    verify_behavior(b, ha, ha, ha, ha, 50000, 50200, 2, 50200, 2) != 0 ? (0 - 1) : (
      let v2 = verify_behavior(b, ha, hb, ha, hb, 50000, 50200, 2, 50400, 2) in
      (v2 != 1 || rd64(b, 3488) != 3 || cstr_eq(b, rd64(b, 3496), 21724) == 0 || cstr_eq(b, rd64(b, 3504), 21727) == 0) ? (0 - 1) : (
        verify_behavior(b, ha, hb, ha, hb, 50000, 50200, 2, 50600, 1) != 1 ? (0 - 1) : (
          verify_behavior(b, ha, ha, ha, ha, 50000, 50200, 2, 0, 0) != 2 ? (0 - 1) : (
            verify_behavior(b, ha, hb, ha, ha, 50000, 50200, 2, 50200, 2) != (0 - 1) ? (0 - 1) : (
              verify_behavior(b, h0, hb, h0, hb, 50000, 50200, 2, 50400, 2) != (0 - 2) ? (0 - 1) : (
                verify_behavior(b, ha, hb, ha, hb, 50800, 50200, 2, 50400, 2) != 0 ? (0 - 1) : (
                  verify_behavior(b, ha, ha, ha, ha, 51000, 50200, 2, 50200, 2) != 1 ? (0 - 1) : 8
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn copy_b_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1824) + i, buf_byte(b, rd64(b, 1816) + i)) in
  (b) + (z & 0);

effect(mmap, openat, fstat, close)
fn check_one_mjs(b:int, rel_off:int, rel_ln:int) -> int =
  let rl = rd64(b, 3600) in
  (rl + 1 + rel_ln + 1 > 1024) ? (0 - 1) : (
    let need_sl = (rl > 0 && buf_byte(b, 512 + rl - 1) != 47) ? 1 : 0 in
    let p = 512 + rl in
    let zs = need_sl != 0 ? buf_set_byte(b, p, 47) : 0 in
    let dst = p + need_sl in
    let zc = zs != 999999999 ? (wr64(b, 1816, rel_off) + wr64(b, 1824, dst)) : 0 in
    let b1 = iterate(copy_b_step, rel_ln, b) in
    let zn = buf_set_byte(b1, dst + rel_ln, 0) in
    let fd = zn != 999999999 ? sys_openat(0 - 100, b1 + 512, 655360, 0) : (0 - 1) in
    fd < 0 ? (0 - 1) : (
      let sr = sys_fstat(fd, b1 + 3700) in
      let cl = sys_close(fd) in
      (sr < 0 || cl < 0) ? (0 - 1) : (
        let mode = rd32(b1, 3700 + 24) in
        let sz = rd64(b1, 3700 + 48) in
        ((mode & 61440) != 32768 || sz == 0) ? (0 - 1) : 0
      )
    )
  );

effect(mmap, openat, fstat, close)
fn verify_tracked_mjs_files(b:int) -> int =
  let rl = copy_argv_z(b, 2, 512, 500) in
  let zr = wr64(b, 3600, rl) in
  zr == 999999999 ? (0 - 1) : (
  let r0 = check_one_mjs(b, 21175, 34) in
  let r1 = r0 == 0 ? check_one_mjs(b, 21210, 27) : (0 - 1) in
  let r2 = r1 == 0 ? check_one_mjs(b, 21238, 41) : (0 - 1) in
  let r3 = r2 == 0 ? check_one_mjs(b, 21280, 22) : (0 - 1) in
  r3 == 0 ? 4 : (0 - 1)
  );

effect(mmap, clock_gettime)
fn now_ms(b:int) -> int =
  let z = wr64(b, 3900, 0) + wr64(b, 3908, 0) in
  let r = z != 999999999 ? sys_clock_gettime(1, b + 3900) : 0 in
  r != 999999999 ? (rd64(b, 3900) * 1000 + rd64(b, 3908) / 1000000) : 0;

effect(mmap, write)
fn err_lit_exit(b:int, l:int, code:int) -> int =
  let w = sys_write(2, b + 2100, l) in
  (code) + (w & 0);

effect(mmap, openat, fstat, close, clock_gettime, write)
fn dispatch(b:int, ac:int) -> int =
  let ip = init_pool(b) in
  let l1 = ip != 999999999 ? copy_argv_z(b, 1, 0, 255) : 0 in
  let lm1 = lit_m_phd(b, 2100) in
  (l1 == lm1 && mem_eq(b, 0, 2100, lm1) != 0) ? (
    ac < 4 ? err_lit_exit(b, lit_fail_args(b, 2100), 2) : (
      let l2 = copy_argv_z(b, 2, 1000, 1020) in
      let l3 = copy_argv_z(b, 3, 256, 63) in
      parse_i64_buf(b, 256, l3, 3920) < 0 ? err_lit_exit(b, lit_fail_now(b, 2100), 2) : (
        let st = parse_http_date_strict(b, 1000, l2, rd64(b, 3920)) in
        let z0 = wr64(b, 1900, 0) in
        st != 1 ? (
          let lp = z0 != 999999999 ? lit_err_st(b, 2100) : 0 in
          let o1 = out_slice(b, 2100, lp) in
          let o2 = o1 != 999999999 ? out_i64(b, st) : 0 in
          let o3 = o2 != 999999999 ? out_byte(b, 10) : 0 in
          let f = o3 != 999999999 ? out_flush(b) : 0 in
          st
        ) : (
          let o1 = z0 != 999999999 ? out_i64(b, rd64(b, 1936)) : 0 in
          let o2 = o1 != 999999999 ? out_byte(b, 10) : 0 in
          let f = o2 != 999999999 ? out_flush(b) : 0 in
          f != 999999999 ? 0 : 0
        )
      )
    )
  ) : (
    let lm2 = lit_m_ra(b, 2100) in
    (l1 == lm2 && mem_eq(b, 0, 2100, lm2) != 0) ? (
      ac < 5 ? err_lit_exit(b, lit_fail_args(b, 2100), 2) : (
        let l2 = copy_argv_z(b, 2, 1000, 1020) in
        let l3 = copy_argv_z(b, 3, 256, 63) in
        let l4 = copy_argv_z(b, 4, 320, 63) in
        (parse_i64_buf(b, 256, l3, 3920) < 0 || parse_i64_buf(b, 320, l4, 3928) < 0) ?
          err_lit_exit(b, lit_fail_num(b, 2100), 2) : (
            let st = parse_retry_after(b, 1000, l2, rd64(b, 3920), rd64(b, 3928)) in
            let z0 = wr64(b, 1900, 0) in
            let lp = z0 != 999999999 ? lit_status(b, 2100) : 0 in
            let o1 = out_slice(b, 2100, lp) in
            let o2 = o1 != 999999999 ? out_i64(b, st) : 0 in
            let lw = o2 != 999999999 ? lit_wait(b, 2100) : 0 in
            let o3 = out_slice(b, 2100, lw) in
            let o4 = o3 != 999999999 ? out_i64(b, rd64(b, 1976)) : 0 in
            let o5 = o4 != 999999999 ? out_byte(b, 10) : 0 in
            let f = o5 != 999999999 ? out_flush(b) : 0 in
            f != 999999999 ? 0 : 0
          )
      )
    ) : (
      let lm3 = lit_m_st(b, 2100) in
      (l1 == lm3 && mem_eq(b, 0, 2100, lm3) != 0) ? (
        let d = test_http_date_fixture(b) in
        d < 0 ? err_lit_exit(b, lit_fail_hd(b, 2100), 10) : (
          let p = test_priority_contracts(b) in
          p < 0 ? err_lit_exit(b, lit_fail_pr(b, 2100), 11) : (
            let t = test_zero_dep_ts_smoke() in
            t < 0 ? err_lit_exit(b, lit_fail_ts(b, 2100), 12) : (
              let bv = test_behavior_contracts(b) in
              bv < 0 ? err_lit_exit(b, lit_fail_bv(b, 2100), 13) : (
                let z0 = wr64(b, 1900, 0) in
                let o0 = z0 != 999999999 ? out_slice(b, 2100, lit_st_pfx(b, 2100)) : 0 in
                let o1 = o0 != 999999999 ? out_u64(b, d) : 0 in
                let o2 = o1 != 999999999 ? out_slice(b, 2100, lit_prio(b, 2100)) : 0 in
                let o3 = o2 != 999999999 ? out_u64(b, p) : 0 in
                let o4 = o3 != 999999999 ? out_slice(b, 2100, lit_tssm(b, 2100)) : 0 in
                let o5 = o4 != 999999999 ? out_u64(b, t) : 0 in
                let o6 = o5 != 999999999 ? out_slice(b, 2100, lit_beh(b, 2100)) : 0 in
                let o7 = o6 != 999999999 ? out_u64(b, bv) : 0 in
                let o8 = o7 != 999999999 ? out_slice(b, 2100, lit_st_end(b, 2100)) : 0 in
                let f = o8 != 999999999 ? out_flush(b) : 0 in
                f != 999999999 ? 0 : 0
              )
            )
          )
        )
      ) : (
        let lm4 = lit_m_va(b, 2100) in
        (l1 == lm4 && mem_eq(b, 0, 2100, lm4) != 0) ? (
          ac < 3 ? err_lit_exit(b, lit_fail_usage_va(b, 2100), 2) : (
            let t0 = now_ms(b) in
            let d = test_http_date_fixture(b) in
            d < 0 ? err_lit_exit(b, lit_fail_hd(b, 2100), 10) : (
              let p = test_priority_contracts(b) in
              p < 0 ? err_lit_exit(b, lit_fail_pr(b, 2100), 11) : (
                let t = test_zero_dep_ts_smoke() in
                t < 0 ? err_lit_exit(b, lit_fail_ts(b, 2100), 12) : (
                  let bv = test_behavior_contracts(b) in
                  bv < 0 ? err_lit_exit(b, lit_fail_bv(b, 2100), 13) : (
                    let mf = verify_tracked_mjs_files(b) in
                    mf < 0 ? err_lit_exit(b, lit_fail_mjs(b, 2100), 14) : (
                      let dt = now_ms(b) - t0 in
                      let z0 = wr64(b, 1900, 0) in
                      let o0 = z0 != 999999999 ? out_slice(b, 2100, lit_va_pfx(b, 2100)) : 0 in
                      let o1 = o0 != 999999999 ? out_u64(b, d) : 0 in
                      let o2 = o1 != 999999999 ? out_slice(b, 2100, lit_prio(b, 2100)) : 0 in
                      let o3 = o2 != 999999999 ? out_u64(b, p) : 0 in
                      let o4 = o3 != 999999999 ? out_slice(b, 2100, lit_tssm(b, 2100)) : 0 in
                      let o5 = o4 != 999999999 ? out_u64(b, t) : 0 in
                      let o6 = o5 != 999999999 ? out_slice(b, 2100, lit_beh(b, 2100)) : 0 in
                      let o7 = o6 != 999999999 ? out_u64(b, bv) : 0 in
                      let o8 = o7 != 999999999 ? out_slice(b, 2100, lit_files(b, 2100)) : 0 in
                      let o9 = o8 != 999999999 ? out_u64(b, mf) : 0 in
                      let oa = o9 != 999999999 ? out_slice(b, 2100, lit_elap(b, 2100)) : 0 in
                      let ob = oa != 999999999 ? out_u64(b, dt) : 0 in
                      let oc = ob != 999999999 ? out_slice(b, 2100, lit_va_end(b, 2100)) : 0 in
                      let f = oc != 999999999 ? out_flush(b) : 0 in
                      f != 999999999 ? 0 : 0
                    )
                  )
                )
              )
            )
          )
        ) : err_lit_exit(b, lit_fail_unk(b, 2100), 2)
      )
    )
  );

effect(mmap, openat, fstat, close, clock_gettime, write)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? err_lit_exit(b, lit_usage(b, 2100), 2) : dispatch(b, ac);
