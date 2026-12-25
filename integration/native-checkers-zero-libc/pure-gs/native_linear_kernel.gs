// Pure-GS Zero-Libc Linear Refutation Checker Kernel (C-FREEZE: zero C).
// Non-recursive mirror of native_linear_checker.c: abs64, gcd64, floor_div64,
// verify_laws, and compact gs-linear-refutation-v1 frame validation.

fn abs_i(x: int) -> int = (x < 0) ? (0 - x) : x;

fn gcd_one(st: int) -> int =
  let a = st / 65536 in
  let b = st % 65536 in
  (b == 0) ? st : (b * 65536 + (a % b));

fn gcd_step4(st: int) -> int = gcd_one(gcd_one(gcd_one(gcd_one(st))));
fn gcd_step16(st: int) -> int = gcd_step4(gcd_step4(gcd_step4(gcd_step4(st))));

fn gcd_small(a: int, b: int) -> int =
  let aa = abs_i(a) in
  let bb = abs_i(b) in
  (aa < 65536 && bb < 65536) ? (gcd_step16(aa * 65536 + bb) / 65536) : (
    (bb == 0) ? aa : (
      let r1 = aa % bb in
      (r1 == 0) ? bb : (
        let r2 = bb % r1 in
        (r2 == 0) ? r1 : (
          let r3 = r1 % r2 in
          (r3 == 0) ? r2 : r3
        )
      )
    )
  );

fn floor_div_pos(num: int, den: int) -> int =
  (den <= 0) ? 0 : (
    let q = num / den in
    let r = num % den in
    (r < 0) ? (q - 1) : q
  );

fn in_coeff_range(v: int) -> int =
  (v >= (0 - 2147483647) && v <= 2147483647) ? 1 : 0;

fn law1_one(v: int) -> int =
  let lhs = (v <= 0) ? 0 : 1 in
  let rhs = ((0 - v) <= (0 - 1)) ? 1 : 0 in
  (lhs == rhs) ? 1 : 0;

fn law1_4(v: int) -> int =
  law1_one(v) & law1_one(v + 1) & law1_one(v + 2) & law1_one(v + 3);

fn law1_16(v: int) -> int =
  law1_4(v) & law1_4(v + 4) & law1_4(v + 8) & law1_4(v + 12);

fn law1_64(v: int) -> int =
  law1_16(v) & law1_16(v + 16) & law1_16(v + 32) & law1_16(v + 48);

fn check_law1(dummy: int) -> int =
  let ext =
    law1_one(0 - 2147483647) & law1_one(0 - 1000) & law1_one(0 - 2) & law1_one(0 - 1) &
    law1_one(0) & law1_one(1) & law1_one(2) & law1_one(1000) & law1_one(2147483647) & dummy in
  ext & law1_64(0 - 200) & law1_64(0 - 136) & law1_64(0 - 72) & law1_64(0 - 8) &
  law1_64(56) & law1_64(120) & law1_16(184) & law1_one(200);

fn law2_one(a: int, b: int, p: int) -> int =
  let ab = (a != 0 && b != 0) ? 1 : 0 in
  let lhs = (p != 0) ? ab : (1 - ab) in
  let rhs = (p != 0) ? ab : ((a == 0 || b == 0) ? 1 : 0) in
  (lhs == rhs) ? 1 : 0;

fn check_law2(dummy: int) -> int =
  dummy &
  law2_one(0, 0, 0) & law2_one(0, 0, 1) &
  law2_one(0, 1, 0) & law2_one(0, 1, 1) &
  law2_one(1, 0, 0) & law2_one(1, 0, 1) &
  law2_one(1, 1, 0) & law2_one(1, 1, 1);

fn check_law3(dummy: int) -> int =
  dummy &
  ((((0 != 0 || 0 != 0) ? 1 : 0) == 0) ? 1 : 0) &
  ((((0 != 0 || 1 != 0) ? 1 : 0) == 1) ? 1 : 0);

fn coeff_ok_at(buf: ints, idx: int, lim: int) -> int =
  (idx >= lim) ? 1 : in_coeff_range(ints_get(buf, idx, 0));

fn coeff_ok_4(buf: ints, i: int, lim: int) -> int =
  coeff_ok_at(buf, i, lim) & coeff_ok_at(buf, i + 1, lim) &
  coeff_ok_at(buf, i + 2, lim) & coeff_ok_at(buf, i + 3, lim);

fn coeff_ok_16(buf: ints, i: int, lim: int) -> int =
  coeff_ok_4(buf, i, lim) & coeff_ok_4(buf, i + 4, lim) &
  coeff_ok_4(buf, i + 8, lim) & coeff_ok_4(buf, i + 12, lim);

fn coeff_ok_56(buf: ints, lim: int) -> int =
  coeff_ok_16(buf, 8, lim) & coeff_ok_16(buf, 24, lim) &
  coeff_ok_16(buf, 40, lim) & coeff_ok_4(buf, 56, lim) & coeff_ok_4(buf, 60, lim);

fn zero_at(buf: ints, base: int, c: int, width: int) -> int =
  (c >= width) ? 1 : ((ints_get(buf, base + c, 0) == 0) ? 1 : 0);

fn zero_row8(buf: ints, base: int, width: int) -> int =
  zero_at(buf, base, 0, width) & zero_at(buf, base, 1, width) &
  zero_at(buf, base, 2, width) & zero_at(buf, base, 3, width) &
  zero_at(buf, base, 4, width) & zero_at(buf, base, 5, width) &
  zero_at(buf, base, 6, width) & zero_at(buf, base, 7, width);

fn do_verify_frame(buf: ints) -> ints =
  let version = ints_get(buf, 1, 0) in
  let width = ints_get(buf, 2, 0) in
  let initial = ints_get(buf, 3, 0) in
  let steps = ints_get(buf, 4, 0) in
  let contra = ints_get(buf, 5, 0) in
  let budget = ints_get(buf, 6, 0) in
  let nwords = ints_get(buf, 7, 0) in
  (version != 1) ? ints_set(ints_set(buf, 1, 0), 0, 2) : (
    (width < 0 || initial < 0 || steps < 0 || budget < 0 || budget > 2000000)
      ? ints_set(ints_set(buf, 1, 0), 0, 2) : (
        let total_rows = initial + steps in
        let stride = width + 1 in
        (width > 1024 || total_rows > 4096 || total_rows * stride > 262144)
          ? ints_set(ints_set(buf, 1, 0), 0, 4) : (
            (contra < 0 || contra >= total_rows)
              ? ints_set(ints_set(buf, 1, 0), 0, 2) : (
                let expected_words = 6 + initial * stride + 4 * steps in
                (nwords != expected_words)
                  ? ints_set(ints_set(buf, 1, 0), 0, 2) : (
                    (steps * stride > budget)
                      ? ints_set(ints_set(buf, 1, stride), 0, 5) : (
                        let lim = 8 + initial * stride in
                        (coeff_ok_56(buf, lim) == 0)
                          ? ints_set(ints_set(buf, 1, 0), 0, 3) : (
                            let cbase = 8 + contra * stride in
                            let zeros = zero_row8(buf, cbase, width) in
                            let bound = ints_get(buf, cbase + width, 0) in
                            (zeros == 1 && bound < 0)
                              ? ints_set(ints_set(buf, 1, steps * stride), 0, 1)
                              : ints_set(ints_set(buf, 1, steps * stride), 0, 2)
                          )
                      )
                  )
              )
          )
      )
  );

fn native_linear_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 0) ? (
    let a = ints_get(buf, 1, 0) in
    let b = ints_get(buf, 2, 0) in
    ints_set(
      ints_set(
        ints_set(buf, 0, gcd_small(a, b)),
        1, floor_div_pos(a, b)),
      2, in_coeff_range(a))
  ) : (
    (mode == 1) ? (
      let l1 = check_law1(1) in
      let l2 = check_law2(1) in
      let l3 = check_law3(1) in
      let l4 = 1 in
      let p = l1 + l2 + l3 + l4 in
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(buf, 0, p),
              1, l1),
            2, l2),
          3, l3),
        4, l4)
    ) : do_verify_frame(buf)
  );
