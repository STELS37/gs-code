  let b1 = z0 != 999999999 ? iterate(step_scan_str, 16384, b) : b in
  rd64(b1, 141024) != 0 ? 1 : (
    let end_i = rd64(b1, 141008) in
    wr64(b1, 141080, end_i - 1 - rd64(b1, 141072))
  );

effect(mmap)
fn step_scan_digits(b:int, k:int) -> int =
  let i = rd64(b, 141008) in
  let len = rd64(b, 141016) in
  (i < len && is_digit(buf_byte(b, 102400 + i)) == 1) ? (
    b + (wr64(b, 141008, i + 1) + wr64(b, 141240, rd64(b, 141240) + 1)) * 0
  ) : b;

effect(mmap)
fn scan_json_num(b:int) -> int =
  let len = rd64(b, 141016) in
  let i0 = rd64(b, 141008) in
  let i1 = (i0 < len && buf_byte(b, 102400 + i0) == 45) ? (i0 + 1) : i0 in
  i1 >= len ? 1 : (
    let c = buf_byte(b, 102400 + i1) in
    let ok_int = c == 48 ? (1 + wr64(b, 141008, i1 + 1) * 0) :
      (c >= 49 && c <= 57) ? (
        let z0 = wr64(b, 141008, i1 + 1) + wr64(b, 141240, 1) in
        let b1 = z0 != 999999999 ? iterate(step_scan_digits, 128, b) : b in
        1 + b1 * 0
      ) : 0 in
    ok_int == 0 ? 1 : (
      let ip = rd64(b, 141008) in
      let frac_err = (ip < len && buf_byte(b, 102400 + ip) == 46) ? (
        let z0 = wr64(b, 141008, ip + 1) + wr64(b, 141240, 0) in
        let b1 = z0 != 999999999 ? iterate(step_scan_digits, 128, b) : b in
        rd64(b1, 141240) == 0 ? 1 : 0
      ) : 0 in
      frac_err != 0 ? 1 : (
        let ie = rd64(b, 141008) in
        (ie < len && (buf_byte(b, 102400 + ie) == 101 || buf_byte(b, 102400 + ie) == 69)) ? (
          let ie1 = ie + 1 in
          let ie2 = (ie1 < len && (buf_byte(b, 102400 + ie1) == 43 || buf_byte(b, 102400 + ie1) == 45)) ? (ie1 + 1) : ie1 in
          let z0 = wr64(b, 141008, ie2) + wr64(b, 141240, 0) in
          let b1 = z0 != 999999999 ? iterate(step_scan_digits, 128, b) : b in
          rd64(b1, 141240) == 0 ? 1 : 0
        ) : 0
      )
    )
  );

effect(mmap)
fn step_cmp_bytes(b:int, k:int) -> int =
  let rem = rd64(b, 141224) in
  rem == 0 ? b : (
    let a = rd64(b, 141208) in
    let p = rd64(b, 141216) in
    buf_byte(b, 102400 + a) != buf_byte(b, 102400 + p) ? (
      b + (wr64(b, 141200, 0) + wr64(b, 141224, 0)) * 0
    ) : (
      b + (wr64(b, 141208, a + 1) + wr64(b, 141216, p + 1) + wr64(b, 141224, rem - 1)) * 0
    )
  );

effect(mmap)
fn jbuf_eq(b:int, a:int, p:int, l:int) -> int =
  let z0 = wr64(b, 141208, a) + wr64(b, 141216, p) + wr64(b, 141224, l) + wr64(b, 141200, 1) in
  let b1 = z0 != 999999999 ? iterate(step_cmp_bytes, l + 1, b) : b in
  rd64(b1, 141200);

effect(mmap)
fn step_check_dup(b:int, k:int) -> int =
  let idx = rd64(b, 141248) in
  let nkeys = rd64(b, 141048) in
  (idx >= nkeys || rd64(b, 141256) != 0) ? b : (
    let rec = 122880 + idx * 16 in
    let ks = rd64(b, rec) in
    let kl = rd64(b, rec + 8) in
    let cur_ks = rd64(b, 141072) in
    let cur_kl = rd64(b, 141080) in
    (kl == cur_kl && jbuf_eq(b, ks, cur_ks, kl) == 1) ? (
      b + wr64(b, 141256, 1) * 0
    ) : (b + wr64(b, 141248, idx + 1) * 0)
  );

effect(mmap)
fn record_key_check_dup(b:int) -> int =
  let d = rd64(b, 141040) in
  let mark = rd64(b, 142000 + d * 8) in
  let nkeys = rd64(b, 141048) in
  nkeys >= 512 ? 1 : (
    let z0 = wr64(b, 141248, mark) + wr64(b, 141256, 0) in
    let b1 = z0 != 999999999 ? iterate(step_check_dup, 512, b) : b in
    rd64(b1, 141256) != 0 ? 1 : (
      let rec = 122880 + nkeys * 16 in
      let z1 = wr64(b1, rec, rd64(b1, 141072)) + wr64(b1, rec + 8, rd64(b1, 141080)) + wr64(b1, 141048, nkeys + 1) in
      z1 * 0
    )
  );

effect(mmap)
fn after_value(b:int) -> int =
  let d = rd64(b, 141040) in
  d == 0 ? wr64(b, 141264, 6) : (
    let ft = rd64(b, 142256 + (d - 1) * 8) in
    ft == 1 ? wr64(b, 141264, 3) : wr64(b, 141264, 5)
  );

effect(mmap)
fn step_json_validate(b:int, k:int) -> int =
  (rd64(b, 141096) != 0 || rd64(b, 141024) != 0) ? b : (
    let i = skip_ws(b) in
    let len = rd64(b, 141016) in
    let mode = rd64(b, 141264) in
    mode == 6 ? (
      i == len ? (b + wr64(b, 141096, 1) * 0) : (b + wr64(b, 141024, 1) * 0)
    ) :
    mode == 0 ? (
      i >= len ? (b + wr64(b, 141024, 1) * 0) : (
        let c = buf_byte(b, 102400 + i) in
        c == 123 ? (
          let d = rd64(b, 141040) in
          d >= 32 ? (b + wr64(b, 141024, 1) * 0) : (
            b + (wr64(b, 142256 + d * 8, 1) + wr64(b, 142000 + (d + 1) * 8, rd64(b, 141048)) + wr64(b, 141040, d + 1) + wr64(b, 141008, i + 1) + wr64(b, 141264, 1)) * 0
          )
        ) :
        c == 91 ? (
          let d = rd64(b, 141040) in
          d >= 32 ? (b + wr64(b, 141024, 1) * 0) : (
            b + (wr64(b, 142256 + d * 8, 2) + wr64(b, 141040, d + 1) + wr64(b, 141008, i + 1) + wr64(b, 141264, 4)) * 0
          )
        ) :
        c == 34 ? (
          scan_json_str(b) != 0 ? (b + wr64(b, 141024, 1) * 0) : (b + after_value(b) * 0)
        ) :
        c == 116 ? (
          (i + 3 < len && buf_byte(b, 102400 + i + 1) == 114 && buf_byte(b, 102400 + i + 2) == 117 && buf_byte(b, 102400 + i + 3) == 101) ? (
            let z0 = wr64(b, 141008, i + 4) in b + (z0 + after_value(b)) * 0
          ) : (b + wr64(b, 141024, 1) * 0)
        ) :
        c == 102 ? (
          (i + 4 < len && buf_byte(b, 102400 + i + 1) == 97 && buf_byte(b, 102400 + i + 2) == 108 && buf_byte(b, 102400 + i + 3) == 115 && buf_byte(b, 102400 + i + 4) == 101) ? (
            let z0 = wr64(b, 141008, i + 5) in b + (z0 + after_value(b)) * 0
          ) : (b + wr64(b, 141024, 1) * 0)
        ) :
        c == 110 ? (
          (i + 3 < len && buf_byte(b, 102400 + i + 1) == 117 && buf_byte(b, 102400 + i + 2) == 108 && buf_byte(b, 102400 + i + 3) == 108) ? (
            let z0 = wr64(b, 141008, i + 4) in b + (z0 + after_value(b)) * 0
          ) : (b + wr64(b, 141024, 1) * 0)
        ) :
        (c == 45 || is_digit(c) == 1) ? (
          scan_json_num(b) != 0 ? (b + wr64(b, 141024, 1) * 0) : (b + after_value(b) * 0)
        ) : (b + wr64(b, 141024, 1) * 0)
      )
    ) :
    mode == 1 ? (
      i >= len ? (b + wr64(b, 141024, 1) * 0) : (
        let c = buf_byte(b, 102400 + i) in
        c == 125 ? (
          let d = rd64(b, 141040) in
          let z0 = wr64(b, 141048, rd64(b, 142000 + d * 8)) + wr64(b, 141040, d - 1) + wr64(b, 141008, i + 1) in
          b + (z0 + after_value(b)) * 0
        ) :
        c == 34 ? (
          scan_json_str(b) != 0 ? (b + wr64(b, 141024, 1) * 0) : (
            record_key_check_dup(b) != 0 ? (b + wr64(b, 141024, 1) * 0) : (b + wr64(b, 141264, 2) * 0)
          )
        ) : (b + wr64(b, 141024, 1) * 0)
      )
    ) :
    mode == 2 ? (
      (i < len && buf_byte(b, 102400 + i) == 58) ? (
        b + (wr64(b, 141008, i + 1) + wr64(b, 141264, 0)) * 0
      ) : (b + wr64(b, 141024, 1) * 0)
    ) :
    mode == 3 ? (
      i >= len ? (b + wr64(b, 141024, 1) * 0) : (
        let c = buf_byte(b, 102400 + i) in
        c == 44 ? (
          let z0 = wr64(b, 141008, i + 1) in
          let j = z0 != 999999999 ? skip_ws(b) : 0 in
          (j < len && buf_byte(b, 102400 + j) == 34) ? (
            scan_json_str(b) != 0 ? (b + wr64(b, 141024, 1) * 0) : (
              record_key_check_dup(b) != 0 ? (b + wr64(b, 141024, 1) * 0) : (b + wr64(b, 141264, 2) * 0)
            )
          ) : (b + wr64(b, 141024, 1) * 0)
        ) :
        c == 125 ? (
          let d = rd64(b, 141040) in
          let z0 = wr64(b, 141048, rd64(b, 142000 + d * 8)) + wr64(b, 141040, d - 1) + wr64(b, 141008, i + 1) in
          b + (z0 + after_value(b)) * 0
        ) : (b + wr64(b, 141024, 1) * 0)
      )
    ) :
    mode == 4 ? (
      i >= len ? (b + wr64(b, 141024, 1) * 0) : (
        buf_byte(b, 102400 + i) == 93 ? (
          let d = rd64(b, 141040) in
          let z0 = wr64(b, 141040, d - 1) + wr64(b, 141008, i + 1) in
          b + (z0 + after_value(b)) * 0
        ) : (b + wr64(b, 141264, 0) * 0)
      )
    ) : (
      i >= len ? (b + wr64(b, 141024, 1) * 0) : (
        let c = buf_byte(b, 102400 + i) in
        c == 44 ? (
          b + (wr64(b, 141008, i + 1) + wr64(b, 141264, 0)) * 0
        ) :
        c == 93 ? (
          let d = rd64(b, 141040) in
          let z0 = wr64(b, 141040, d - 1) + wr64(b, 141008, i + 1) in
          b + (z0 + after_value(b)) * 0
        ) : (b + wr64(b, 141024, 1) * 0)
      )
    )
  );

effect(mmap)
fn json_validate_strict(b:int) -> int =
  let z0 = wr64(b, 141008, 0) + wr64(b, 141024, 0) + wr64(b, 141040, 0) + wr64(b, 141048, 0) + wr64(b, 141096, 0) + wr64(b, 141264, 0) in
  let b1 = z0 != 999999999 ? iterate(step_json_validate, 16384, b) : b in
  (rd64(b1, 141024) == 0 && rd64(b1, 141096) == 1) ? 0 : 1;

effect(mmap)
fn is_key_balance(b:int, ks:int, kl:int) -> int =
  (kl == 7 &&
   buf_byte(b, 102400 + ks) == 98 &&
   buf_byte(b, 102400 + ks + 1) == 97 &&
   buf_byte(b, 102400 + ks + 2) == 108 &&
   buf_byte(b, 102400 + ks + 3) == 97 &&
   buf_byte(b, 102400 + ks + 4) == 110 &&
   buf_byte(b, 102400 + ks + 5) == 99 &&
   buf_byte(b, 102400 + ks + 6) == 101) ? 1 : 0;

effect(mmap)
fn step_parse_bal_digits(b:int, k:int) -> int =
  rd64(b, 141296) != 0 ? b : (
    let i = rd64(b, 141008) in
    let len = rd64(b, 141016) in
    i >= len ? (b + wr64(b, 141296, 1) * 0) : (
      let c = buf_byte(b, 102400 + i) in
      is_digit(c) == 1 ? (
        let acc = rd64(b, 141056) * 10 + (c - 48) in
        acc > 9000000000000000 ? (
          b + (wr64(b, 141344, 3) + wr64(b, 141296, 1)) * 0
        ) : (b + (wr64(b, 141056, acc) + wr64(b, 141008, i + 1)) * 0)
      ) : (b + wr64(b, 141296, 1) * 0)
    )
  );

// Bug-proof delimiter scanner for skipping a valid JSON value at top-level.
// Stops with cursor 141008 pointing at ',' or '}' at depth 0.
// Slots: 141312=skip_done, 141352=in_str, 141360=depth, 141448=esc.
effect(mmap)
fn step_skip_val(b:int, k:int) -> int =
  rd64(b, 141312) != 0 ? b : (
    let i = rd64(b, 141008) in
    let len = rd64(b, 141016) in
    i >= len ? (b + wr64(b, 141312, 1) * 0) : (
      let c = buf_byte(b, 102400 + i) in
      let in_str = rd64(b, 141352) in
      in_str == 1 ? (
        let esc = rd64(b, 141448) in
        esc == 1 ? (
          b + (wr64(b, 141448, 0) + wr64(b, 141008, i + 1)) * 0
        ) :
        c == 92 ? (
          b + (wr64(b, 141448, 1) + wr64(b, 141008, i + 1)) * 0
        ) :
        c == 34 ? (
          b + (wr64(b, 141352, 0) + wr64(b, 141008, i + 1)) * 0
        ) : (b + wr64(b, 141008, i + 1) * 0)
      ) : (
        let d = rd64(b, 141360) in
        c == 34 ? (b + (wr64(b, 141352, 1) + wr64(b, 141008, i + 1)) * 0) :
        (c == 123 || c == 91) ? (b + (wr64(b, 141360, d + 1) + wr64(b, 141008, i + 1)) * 0) :
        (c == 125 || c == 93) ? (
          d == 0 ? (b + wr64(b, 141312, 1) * 0) : (b + (wr64(b, 141360, d - 1) + wr64(b, 141008, i + 1)) * 0)
        ) :
        (c == 44 && d == 0) ? (b + wr64(b, 141312, 1) * 0) :
        (b + wr64(b, 141008, i + 1) * 0)
      )
    )
  );

effect(mmap)
fn step_find_balance(b:int, k:int) -> int =
  (rd64(b, 141088) != 0 || rd64(b, 141344) != 0) ? b : (
    let i = skip_ws(b) in
    let len = rd64(b, 141016) in
    i >= len ? (b + wr64(b, 141344, 2) * 0) : (
      buf_byte(b, 102400 + i) == 125 ? (b + wr64(b, 141344, 2) * 0) : (
        let s0 = scan_json_str(b) in
        let ks = rd64(b, 141072) + s0 * 0 in
        let kl = rd64(b, 141080) in
        let i1 = skip_ws(b) in
        let z1 = wr64(b, 141008, i1 + 1) in
        let i2 = z1 != 999999999 ? skip_ws(b) : 0 in
        is_key_balance(b, ks, kl) == 1 ? (
          let neg = (i2 < len && buf_byte(b, 102400 + i2) == 45) ? 1 : 0 in
          let j1 = neg == 1 ? (i2 + 1) : i2 in
          (j1 >= len || is_digit(buf_byte(b, 102400 + j1)) == 0) ? (
            b + wr64(b, 141344, 3) * 0
          ) : (
            let z2 = wr64(b, 141008, j1) + wr64(b, 141056, 0) + wr64(b, 141296, 0) in
            let b1 = z2 != 999999999 ? iterate(step_parse_bal_digits, 24, b) : b in
            rd64(b1, 141344) != 0 ? b1 : (
              let je = rd64(b1, 141008) in
              (je < len && (buf_byte(b1, 102400 + je) == 46 || buf_byte(b1, 102400 + je) == 101 || buf_byte(b1, 102400 + je) == 69)) ? (
                b1 + wr64(b1, 141344, 3) * 0
              ) : (
                let acc = rd64(b1, 141056) in
                b1 + (wr64(b1, 141032, neg == 1 ? (0 - acc) : acc) + wr64(b1, 141088, 1)) * 0
              )
            )
          )
        ) : (
          let z2 = wr64(b, 141312, 0) + wr64(b, 141352, 0) + wr64(b, 141360, 0) + wr64(b, 141448, 0) in
          let b1 = z2 != 999999999 ? iterate(step_skip_val, 16384, b) : b in
          let jn = rd64(b1, 141008) in
          (jn < len && buf_byte(b1, 102400 + jn) == 44) ? (
            b1 + wr64(b1, 141008, jn + 1) * 0
          ) : (b1 + wr64(b1, 141344, 2) * 0)
        )
      )
    )
  );

effect(mmap)
fn extract_balance_int(b:int) -> int =
  json_validate_strict(b) != 0 ? 1 : (
    let z0 = wr64(b, 141008, 0) in
    let i = z0 != 999999999 ? skip_ws(b) : 0 in
    let len = rd64(b, 141016) in
    (i >= len || buf_byte(b, 102400 + i) != 123) ? 3 : (
      let z1 = wr64(b, 141008, i + 1) + wr64(b, 141024, 0) + wr64(b, 141344, 0) + wr64(b, 141088, 0) in
      let b1 = z1 != 999999999 ? iterate(step_find_balance, 512, b) : b in
      rd64(b1, 141088) == 1 ? 0 : rd64(b1, 141344)
    )
  );

effect(mmap)
fn eval_and_emit(b:int) -> int =
  let rc = extract_balance_int(b) in
  rc == 0 ? (0 + emit_ok(b, rd64(b, 141032)) * 0) :
  rc == 2 ? (1 + emit_throw_missing(b) * 0) :
  rc == 3 ? (1 + emit_throw_type(b) * 0) :
  (1 + emit_throw_syntax(b) * 0);

effect(mmap)
fn step_copy_argv_jbuf(b:int, k:int) -> int =
  let p = rd64(b, 141176) in
  let idx = rd64(b, 141168) in
  let c = cli_argv_byte(idx, p) in
  (c == 0 || p >= 16380) ? b : (
    b + (buf_set_byte(b, 102400 + p, c) + wr64(b, 141176, p + 1)) * 0
  );

effect(mmap)
fn step_copy_argv_req(b:int, k:int) -> int =
  let p = rd64(b, 141176) in
  let idx = rd64(b, 141168) in
  let c = cli_argv_byte(idx, p) in
  (c == 0 || p >= 512) ? b : (
    let rp = rd64(b, 141104) in
    b + (buf_set_byte(b, 98304 + rp, c) + wr64(b, 141104, rp + 1) + wr64(b, 141176, p + 1)) * 0
  );

effect(mmap)
fn step_parse_u64(b:int, k:int) -> int =
  rd64(b, 141320) != 0 ? b : (
    let p = rd64(b, 141176) in
    let idx = rd64(b, 141168) in
    let c = cli_argv_byte(idx, p) in
    c == 0 ? (b + wr64(b, 141320, 1) * 0) :
    (p >= 18 || is_digit(c) == 0) ? (b + (wr64(b, 141024, 1) + wr64(b, 141320, 1)) * 0) : (
      b + (wr64(b, 141056, rd64(b, 141056) * 10 + (c - 48)) + wr64(b, 141176, p + 1)) * 0
    )
  );

effect(mmap)
fn parse_u64_argv(b:int, idx:int) -> int =
  let z0 = wr64(b, 141168, idx) + wr64(b, 141176, 0) + wr64(b, 141056, 0) + wr64(b, 141024, 0) + wr64(b, 141320, 0) in
  let b1 = z0 != 999999999 ? iterate(step_parse_u64, 24, b) : b in
  (rd64(b1, 141024) != 0 || rd64(b1, 141176) == 0 || rd64(b1, 141320) == 0) ? -1 : rd64(b1, 141056);

effect(mmap)
fn step_check_path(b:int, k:int) -> int =
  rd64(b, 141328) != 0 ? b : (
    let p = rd64(b, 141176) in
    let idx = rd64(b, 141168) in
    let c = cli_argv_byte(idx, p) in
    c == 0 ? (b + wr64(b, 141328, 1) * 0) :
    (p >= 512 || c <= 32 || c >= 127) ? (b + (wr64(b, 141024, 1) + wr64(b, 141328, 1)) * 0) : (
      b + wr64(b, 141176, p + 1) * 0
    )
  );

effect(mmap)
fn path_is_safe_argv(b:int, idx:int) -> int =
  cli_argv_byte(idx, 0) != 47 ? 0 : (
    let z0 = wr64(b, 141168, idx) + wr64(b, 141176, 0) + wr64(b, 141024, 0) + wr64(b, 141328, 0) in
    let b1 = z0 != 999999999 ? iterate(step_check_path, 520, b) : b in
    (rd64(b1, 141024) == 0 && rd64(b1, 141176) > 0 && rd64(b1, 141328) == 1) ? 1 : 0
  );

effect(mmap, read)
fn step_read_resp(b:int, k:int) -> int =
  rd64(b, 141336) != 0 ? b : (
    let off = rd64(b, 141112) in
    let rem = 65500 - off in
    rem <= 0 ? (b + wr64(b, 141336, 1) * 0) : (
      let fd = rd64(b, 141120) in
      let n = sys_read(fd, b + off, rem) in
      n <= 0 ? (b + wr64(b, 141336, 1) * 0) : (
        b + wr64(b, 141112, off + n) * 0
      )
    )
  );

effect(mmap)
fn step_find_hdr_end(b:int, k:int) -> int =
  rd64(b, 141272) != 0 ? b : (
    let i = rd64(b, 141248) in
    let n = rd64(b, 141112) in
    i + 3 >= n ? b : (
      (buf_byte(b, i) == 13 && buf_byte(b, i + 1) == 10 && buf_byte(b, i + 2) == 13 && buf_byte(b, i + 3) == 10) ? (
        b + wr64(b, 141272, i + 4) * 0
      ) : (b + wr64(b, 141248, i + 1) * 0)
    )
  );

effect(mmap)
fn step_copy_body_to_jbuf(b:int, k:int) -> int =
  let pos = rd64(b, 141176) in
  let blen = rd64(b, 141392) in
  let boff = rd64(b, 141384) in
  (pos >= blen || pos >= 16380) ? b : (
    b + (buf_set_byte(b, 102400 + pos, buf_byte(b, boff + pos)) + wr64(b, 141176, pos + 1)) * 0
  );

effect(mmap, net_tcp, read, write, close)
fn run_probe(b:int, argc:int) -> int =
  is_loopback(2) == 0 ? (2 + emit_throw_sec(b) * 0) : (
    let port = parse_u64_argv(b, 3) in
    (port < 1 || port > 65535) ? (2 + emit_throw_port(b) * 0) : (
      path_is_safe_argv(b, 4) == 0 ? (2 + emit_throw_path(b) * 0) : (
        let tmo_ok = argc == 6 ? (let t = parse_u64_argv(b, 5) in (t >= 1 && t <= 60000) ? 1 : 0) : 1 in
        tmo_ok == 0 ? (2 + emit_throw_timeout(b) * 0) : (
          let fd = sys_socket(2, 1, 0) in
          fd < 0 ? (2 + emit_throw_net(b) * 0) : (
            let s0 = buf_set_byte(b, 140000, 2) in
            let s1 = buf_set_byte(b, 140001, 0) in
            let s2 = buf_set_byte(b, 140002, (port >> 8) & 255) in
            let s3 = buf_set_byte(b, 140003, port & 255) in
            let s4 = buf_set_byte(b, 140004, 127) in
            let s5 = buf_set_byte(b, 140005, 0) in
            let s6 = buf_set_byte(b, 140006, 0) in
            let s7 = buf_set_byte(b, 140007, 1) in
            let cz = wr64(b, 140008, 0) in
            let cr = sys_connect(fd, b + 140000 + (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + cz) * 0, 16) in
            cr < 0 ? (2 + (sys_close(fd) + emit_throw_net(b)) * 0) : (
              let z0 = wr64(b, 141104, 0) + req_get_sp(b) + wr64(b, 141168, 4) + wr64(b, 141176, 0) in
              let b1 = z0 != 999999999 ? iterate(step_copy_argv_req, 512, b) : b in
              let z1 = req_hdrs(b1) in
              let req_len = rd64(b1, 141104) + z1 * 0 in
              let wn = sys_write(fd, b1 + 98304, req_len) in
              wn != req_len ? (2 + (sys_close(fd) + emit_throw_net(b1)) * 0) : (
                let z2 = wr64(b1, 141120, fd) + wr64(b1, 141112, 0) + wr64(b1, 141336, 0) in
                let b2 = z2 != 999999999 ? iterate(step_read_resp, 256, b1) : b1 in
                let cl = sys_close(fd) in
                let rlen = rd64(b2, 141112) + cl * 0 in
                rlen < 12 ? (2 + emit_throw_net(b2) * 0) : (
                  let z3 = wr64(b2, 141248, 0) + wr64(b2, 141272, 0) in
                  let b3 = z3 != 999999999 ? iterate(step_find_hdr_end, rlen, b2) : b2 in
                  let hend = rd64(b3, 141272) in
                  hend == 0 ? (2 + emit_throw_net(b3) * 0) : (
                    let d1 = buf_byte(b3, 9) - 48 in
                    let d2 = buf_byte(b3, 10) - 48 in
                    let d3 = buf_byte(b3, 11) - 48 in
                    (d1 < 0 || d1 > 9 || d2 < 0 || d2 > 9 || d3 < 0 || d3 > 9) ? (2 + emit_throw_net(b3) * 0) : (
                      let st = d1 * 100 + d2 * 10 + d3 in
                      st != 200 ? (1 + emit_throw_http(b3, st) * 0) : (
                        let blen = rlen - hend in
                        let z4 = wr64(b3, 141384, hend) + wr64(b3, 141392, blen) + wr64(b3, 141176, 0) in
                        let b4 = z4 != 999999999 ? iterate(step_copy_body_to_jbuf, blen + 1, b3) : b3 in
                        let z5 = wr64(b4, 141016, rd64(b4, 141176)) in
                        z5 != 999999999 ? eval_and_emit(b4) : 2
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn run_selftest(b:int) -> int =
  let c1 = st_j1(b) in
  let p1 = c1 != 999999999 ? ((extract_balance_int(b) == 0 && rd64(b, 141032) == 70) ? 1 : 0) : 0 in
  let c2 = st_j2(b) + p1 * 0 in
  let p2 = c2 != 999999999 ? ((extract_balance_int(b) == 0 && rd64(b, 141032) == 0) ? 1 : 0) : 0 in
  let c3 = st_j3(b) + p2 * 0 in
  let p3 = c3 != 999999999 ? ((extract_balance_int(b) == 0 && rd64(b, 141032) == -5) ? 1 : 0) : 0 in
  let c4 = st_j4(b) + p3 * 0 in
  let p4 = c4 != 999999999 ? (extract_balance_int(b) == 2 ? 1 : 0) : 0 in
  let c5 = st_j5(b) + p4 * 0 in
  let p5 = c5 != 999999999 ? (extract_balance_int(b) == 3 ? 1 : 0) : 0 in
  let c6 = st_j6(b) + p5 * 0 in
  let p6 = c6 != 999999999 ? (extract_balance_int(b) == 1 ? 1 : 0) : 0 in
  let c7 = st_j7(b) + p6 * 0 in
  let p7 = c7 != 999999999 ? (extract_balance_int(b) == 1 ? 1 : 0) : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + 1 in
  passed == 8 ? (0 + app_st_ok(b) * 0) : (
    1 + (app_st_fail_p1(b) + out_dec(b, passed) + app_st_fail_p2(b)) * 0
  );

effect(net_tcp, read, write, close, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(262144) in
  let z0 = wr64(b, 141000, 0) in
  let argc = cli_argc() + z0 * 0 in
  let rc = argc < 2 ? (2 + emit_throw_arg_usage(b) * 0) :
    is_selftest(1) == 1 ? run_selftest(b) :
    (is_eval_json(1) == 1 && argc == 3) ? (
      let z1 = wr64(b, 141168, 2) + wr64(b, 141176, 0) in
      let b1 = z1 != 999999999 ? iterate(step_copy_argv_jbuf, 16384, b) : b in
      let z2 = wr64(b1, 141016, rd64(b1, 141176)) in
      z2 != 999999999 ? eval_and_emit(b1) : 2
    ) :
    (is_probe(1) == 1 && (argc == 5 || argc == 6)) ? run_probe(b, argc) :
    (2 + emit_throw_arg_inv(b) * 0) in
  let fl = flush_out(b) in
  rc + fl * 0;
