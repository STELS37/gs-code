fn ci_eq_n(b:int, a_off:int, a_len:int, b_off:int, b_len:int) -> int =
  a_len != b_len ? 0 : (
    let z = wr64(b, 88, a_off) + wr64(b, 96, b_off) + wr64(b, 104, 1) in
    let b1 = z != 999999999 ? iterate(ci_eq_step, a_len, b) : b in
    rd64(b1, 104)
  );

// --- Token search (case-insensitive comma/WS separated) ---
effect(mmap)
fn skip_sep_step(b:int, _i:int) -> int =
  let i = rd64(b, 208) in
  let vlen = rd64(b, 176) in
  i >= vlen ? b : (
    let c = buf_byte(b, rd64(b, 168) + i) in
    (c == 32 || c == 9 || c == 44) ? (wr64(b, 208, i + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn scan_tok_step(b:int, _i:int) -> int =
  let i = rd64(b, 208) in
  let vlen = rd64(b, 176) in
  i >= vlen ? b : (
    let c = buf_byte(b, rd64(b, 168) + i) in
    (c != 44 && c != 32 && c != 9) ? (wr64(b, 208, i + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn skip_comma_step(b:int, _i:int) -> int =
  let i = rd64(b, 208) in
  let vlen = rd64(b, 176) in
  i >= vlen ? b : (
    buf_byte(b, rd64(b, 168) + i) != 44 ? (wr64(b, 208, i + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn ci_tok_outer_step(b:int, _i:int) -> int =
  (rd64(b, 200) != 0 || rd64(b, 208) >= rd64(b, 176)) ? b : (
    let vlen = rd64(b, 176) in
    let b1 = iterate(skip_sep_step, vlen, b) in
    let st = rd64(b1, 208) in
    let b2 = iterate(scan_tok_step, vlen, b1) in
    let en = rd64(b2, 208) in
    let tlen = rd64(b2, 192) in
    let eq = (en - st == tlen) ? ci_eq_n(b2, rd64(b2, 168) + st, en - st, rd64(b2, 184), tlen) : 0 in
    eq != 0 ? (wr64(b2, 200, 1) != 999999999 ? b2 : b2) : iterate(skip_comma_step, vlen, b2)
  );

effect(mmap)
fn ci_contains_token(b:int, val:int, vlen:int, tok:int, tlen:int) -> int =
  let z = wr64(b, 168, val) + wr64(b, 176, vlen) + wr64(b, 184, tok) + wr64(b, 192, tlen) + wr64(b, 200, 0) + wr64(b, 208, 0) in
  let b1 = z != 999999999 ? iterate(ci_tok_outer_step, vlen + 1, b) : b in
  rd64(b1, 200);

// --- Output & body arena ---
effect(mmap)
fn out_u8(b:int, c:int) -> int =
  let p = rd64(b, 32) in
  p >= 2097152 ? (wr64(b, 40, 1) != 999999999 ? b : b) : (
    let z = buf_set_byte(b, 2113536 + p, c & 255) + wr64(b, 32, p + 1) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn out_bytes(b:int, src:int, n:int) -> int =
  let p = rd64(b, 32) in
  p + n > 2097152 ? (wr64(b, 40, 1) != 999999999 ? b : b) : (
    let b1 = mem_copy(b, 2113536 + p, src, n) in
    wr64(b1, 32, p + n) != 999999999 ? b1 : b1
  );

effect(mmap)
fn out_u64_rev_step(b:int, _i:int) -> int =
  let v = rd64(b, 552) in
  v == 0 ? b : (
    let cnt = rd64(b, 560) in
    let q = v / 10 in
    let d = v - q * 10 in
    let z = buf_set_byte(b, 2048 + cnt, 48 + d) + wr64(b, 560, cnt + 1) + wr64(b, 552, q) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn out_u64_emit_step(b:int, _i:int) -> int =
  let cnt = rd64(b, 560) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let b1 = out_u8(b, buf_byte(b, 2048 + idx)) in
    wr64(b1, 560, idx) != 999999999 ? b1 : b1
  );

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  v == 0 ? out_u8(b, 48) : (
    let z = wr64(b, 552, v) + wr64(b, 560, 0) in
    let b1 = z != 999999999 ? iterate(out_u64_rev_step, 24, b) : b in
    iterate(out_u64_emit_step, 24, b1)
  );

effect(mmap)
fn body_append_bytes(b:int, src:int, n:int) -> int =
  let p = rd64(b, 48) in
  p + n > 1048576 ? (wr64(b, 56, 1) != 999999999 ? b : b) : (
    let b1 = mem_copy(b, 1064960 + p, src, n) in
    wr64(b1, 48, p + n) != 999999999 ? b1 : b1
  );

// --- Syscall write/read loops ---
effect(mmap, write)
fn flush_out_step(b:int, _i:int) -> int =
  let p = rd64(b, 568) in
  let n = rd64(b, 576) in
  (rd64(b, 584) != 0 || p >= n) ? b : (
    let r = sys_write(1, b + 2113536 + p, n - p) in
    r == -4 ? b : (
      r <= 0 ? (wr64(b, 584, 1) != 999999999 ? b : b) : (wr64(b, 568, p + r) != 999999999 ? b : b)
    )
  );

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 32) in
  let z = wr64(b, 568, 0) + wr64(b, 576, n) + wr64(b, 584, 0) in
  let b1 = z != 999999999 ? iterate(flush_out_step, 1024, b) : b in
  rd64(b1, 584) != 0 ? -1 : 0;

effect(mmap, read)
fn read_stdin_step(b:int, _i:int) -> int =
  (rd64(b, 16) != 0 || rd64(b, 24) != 0) ? b : (
    let tot = rd64(b, 8) in
    tot == 1048576 ? (
      let r = sys_read(0, b + 632, 1) in
      r == 0 ? (wr64(b, 16, 1) != 999999999 ? b : b) :
      r == -4 ? b :
      (wr64(b, 24, 1) != 999999999 ? b : b)
    ) : (
      let r = sys_read(0, b + 16384 + tot, 1048576 - tot) in
      r == -4 ? b :
      r < 0 ? (wr64(b, 24, 2) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 16, 1) != 999999999 ? b : b) :
      (wr64(b, 8, tot + r) != 999999999 ? b : b)
    )
  );

effect(mmap, read)
fn read_all_stdin(b:int) -> int =
  let z = wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let b1 = z != 999999999 ? iterate(read_stdin_step, 4096, b) : b in
  rd64(b1, 24) != 0 ? -1 : rd64(b1, 8);

// --- emit_error ---
effect(mmap, write)
fn emit_error(b:int, code:int, r_off:int, r_len:int) -> int =
  let z = wr64(b, 32, 0) + wr64(b, 40, 0) in
  let b1 = z != 999999999 ? out_bytes(b, 4368, 25) : b in
  let b2 = out_u64(b1, code) in
  let b3 = out_bytes(b2, 4400, 11) in
  let b4 = out_bytes(b3, r_off, r_len) in
  let b5 = out_bytes(b4, 4416, 3) in
  let _w = flush_out(b5) in
  _w != 999999999 ? code : code;

// --- base64url encode ---
effect(mmap)
fn b64_enc_step(b:int, _i:int) -> int =
  let i = rd64(b, 520) in
  let n = rd64(b, 512) in
  (rd64(b, 40) != 0 || i + 3 > n) ? b : (
    let src = rd64(b, 504) in
    let v = (buf_byte(b, src + i) << 16) | (buf_byte(b, src + i + 1) << 8) | buf_byte(b, src + i + 2) in
    let b1 = out_u8(b, buf_byte(b, 4096 + ((v >> 18) & 63))) in
    let b2 = out_u8(b1, buf_byte(b1, 4096 + ((v >> 12) & 63))) in
    let b3 = out_u8(b2, buf_byte(b2, 4096 + ((v >> 6) & 63))) in
    let b4 = out_u8(b3, buf_byte(b3, 4096 + (v & 63))) in
    wr64(b4, 520, i + 3) != 999999999 ? b4 : b4
  );

effect(mmap)
fn b64url_encode_into(b:int, src:int, n:int) -> int =
  let z = wr64(b, 504, src) + wr64(b, 512, n) + wr64(b, 520, 0) in
  let b1 = z != 999999999 ? iterate(b64_enc_step, n / 3 + 1, b) : b in
  let i = rd64(b1, 520) in
  let rem = n - i in
  let b2 = rem == 1 ? (
    let v = buf_byte(b1, src + i) << 16 in
    let c1 = out_u8(b1, buf_byte(b1, 4096 + ((v >> 18) & 63))) in
    out_u8(c1, buf_byte(c1, 4096 + ((v >> 12) & 63)))
  ) : rem == 2 ? (
    let v = (buf_byte(b1, src + i) << 16) | (buf_byte(b1, src + i + 1) << 8) in
    let c1 = out_u8(b1, buf_byte(b1, 4096 + ((v >> 18) & 63))) in
    let c2 = out_u8(c1, buf_byte(c1, 4096 + ((v >> 12) & 63))) in
    out_u8(c2, buf_byte(c2, 4096 + ((v >> 6) & 63)))
  ) : b1 in
  rd64(b2, 40) != 0 ? -1 : 0;

// --- JSON escape ---
effect(mmap)
fn json_esc_step(b:int, i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 536) + i) in
    (c == 34 || c == 92) ? (
      let b1 = out_u8(b, 92) in
      out_u8(b1, c)
    ) : (c < 32 || c == 127) ? (
      let b1 = out_u8(b, 92) in
      let b2 = out_u8(b1, 117) in
      let b3 = out_u8(b2, 48) in
      let b4 = out_u8(b3, 48) in
      let b5 = out_u8(b4, buf_byte(b4, 4168 + ((c >> 4) & 15))) in
      out_u8(b5, buf_byte(b5, 4168 + (c & 15)))
    ) : out_u8(b, c)
  );

effect(mmap)
fn json_append_escaped(b:int, src:int, n:int) -> int =
  n <= 0 ? b : (
    let z = wr64(b, 536, src) + wr64(b, 544, n) in
    z != 999999999 ? iterate(json_esc_step, n, b) : b
  );

// --- cmd_b64url_encode ---
effect(mmap, read, write)
fn cmd_b64url_encode(b:int) -> int =
  let n = read_all_stdin(b) in
  n < 0 ? 3 : (
    let z = wr64(b, 32, 0) + wr64(b, 40, 0) in
    let rc = z != 999999999 ? b64url_encode_into(b, 16384, n) : -1 in
    rc < 0 ? 4 : (flush_out(b) < 0 ? 5 : 0)
  );

// --- cmd_b64url_decode ---
effect(mmap)
fn b64_dec_step(b:int, _i:int) -> int =
  let i = rd64(b, 520) in
  let n = rd64(b, 512) in
  (rd64(b, 528) != 0 || i + 4 > n) ? b : (
    let a = b64url_val(buf_byte(b, 16384 + i)) in
    let c1 = b64url_val(buf_byte(b, 16384 + i + 1)) in
    let c2 = b64url_val(buf_byte(b, 16384 + i + 2)) in
    let d = b64url_val(buf_byte(b, 16384 + i + 3)) in
    (a < 0 || c1 < 0 || c2 < 0 || d < 0) ? (wr64(b, 528, 20) != 999999999 ? b : b) : (
      let v = (a << 18) | (c1 << 12) | (c2 << 6) | d in
      let b1 = out_u8(b, (v >> 16) & 255) in
      let b2 = out_u8(b1, (v >> 8) & 255) in
      let b3 = out_u8(b2, v & 255) in
      rd64(b3, 40) != 0 ? (wr64(b3, 528, 4) != 999999999 ? b3 : b3) : (wr64(b3, 520, i + 4) != 999999999 ? b3 : b3)
    )
  );

effect(mmap, read, write)
fn cmd_b64url_decode(b:int) -> int =
  let n = read_all_stdin(b) in
  n < 0 ? 3 : (
    (n & 3) == 1 ? 20 : (
      let z = wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 512, n) + wr64(b, 520, 0) + wr64(b, 528, 0) in
      let b1 = z != 999999999 ? iterate(b64_dec_step, n / 4 + 1, b) : b in
      let err = rd64(b1, 528) in
      err != 0 ? err : (
        let i = rd64(b1, 520) in
        let rem = n - i in
        rem == 2 ? (
          let a = b64url_val(buf_byte(b1, 16384 + i)) in
          let c1 = b64url_val(buf_byte(b1, 16384 + i + 1)) in
          (a < 0 || c1 < 0 || (c1 & 15) != 0) ? 20 : (
            let v = (a << 18) | (c1 << 12) in
            let b2 = out_u8(b1, (v >> 16) & 255) in
            rd64(b2, 40) != 0 ? 4 : (flush_out(b2) < 0 ? 5 : 0)
          )
        ) : rem == 3 ? (
          let a = b64url_val(buf_byte(b1, 16384 + i)) in
          let c1 = b64url_val(buf_byte(b1, 16384 + i + 1)) in
          let c2 = b64url_val(buf_byte(b1, 16384 + i + 2)) in
          (a < 0 || c1 < 0 || c2 < 0 || (c2 & 3) != 0) ? 20 : (
            let v = (a << 18) | (c1 << 12) | (c2 << 6) in
            let b2 = out_u8(b1, (v >> 16) & 255) in
            let b3 = out_u8(b2, (v >> 8) & 255) in
            rd64(b3, 40) != 0 ? 4 : (flush_out(b3) < 0 ? 5 : 0)
          )
        ) : (flush_out(b1) < 0 ? 5 : 0)
      )
    )
  );

// --- find_crlf ---
effect(mmap)
fn find_crlf_step(b:int, _i:int) -> int =
  let done = rd64(b, 152) in
  let i = rd64(b, 160) in
  let n = rd64(b, 128) in
  (done != 0 || i >= n) ? b : (
    let st = rd64(b, 120) in
    let c = buf_byte(b, 16384 + i) in
    c == 10 ? (
      (i == st || buf_byte(b, 16384 + i - 1) != 13) ? (
        (wr64(b, 144, -1) + wr64(b, 152, 1)) != 999999999 ? b : b
      ) : (
        (wr64(b, 136, i - 1) + wr64(b, 144, 1) + wr64(b, 152, 1)) != 999999999 ? b : b
      )
    ) : c == 13 ? (
      i + 1 >= n ? (
        (wr64(b, 144, 0) + wr64(b, 152, 1)) != 999999999 ? b : b
      ) : buf_byte(b, 16384 + i + 1) != 10 ? (
        (wr64(b, 144, -1) + wr64(b, 152, 1)) != 999999999 ? b : b
      ) : (
        (wr64(b, 136, i) + wr64(b, 144, 1) + wr64(b, 152, 1)) != 999999999 ? b : b
      )
    ) : (wr64(b, 160, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn find_crlf(b:int, start:int, n:int) -> int =
  let z = wr64(b, 120, start) + wr64(b, 128, n) + wr64(b, 160, start) + wr64(b, 144, 0) + wr64(b, 152, 0) in
  let b1 = z != 999999999 ? iterate(find_crlf_step, n - start + 1, b) : b in
  rd64(b1, 144);

// --- parse_u64_strict ---
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 240) == 0 ? b : (
    let c = buf_byte(b, rd64(b, 216) + i) in
    (c < 48 || c > 57) ? (wr64(b, 240, 0) != 999999999 ? b : b) : (
      let d = c - 48 in
      let v = rd64(b, 232) in
      v > 922337203685477580 ? (wr64(b, 240, 0) != 999999999 ? b : b) : (
        let nv = v * 10 + d in
        nv < 0 ? (wr64(b, 240, 0) != 999999999 ? b : b) : (wr64(b, 232, nv) != 999999999 ? b : b)
      )
    )
  );

effect(mmap)
fn parse_u64_strict(b:int, off:int, n:int) -> int =
  n == 0 ? 0 : (
    let z = wr64(b, 216, off) + wr64(b, 224, n) + wr64(b, 232, 0) + wr64(b, 240, 1) in
    let b1 = z != 999999999 ? iterate(parse_u64_step, n, b) : b in
    rd64(b1, 240)
  );

// --- Request line scanners ---
effect(mmap)
fn scan_method_step(b:int, _i:int) -> int =
  let p = rd64(b, 272) in
  let le = rd64(b, 280) in
  (rd64(b, 392) != 0 || p >= le) ? b : (
    let c = buf_byte(b, 16384 + p) in
    c == 32 ? b : (
      is_tchar(c) == 0 ? (wr64(b, 392, 1) != 999999999 ? b : b) : (wr64(b, 272, p + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn scan_target_step(b:int, _i:int) -> int =
  let p = rd64(b, 272) in
  let le = rd64(b, 280) in
  (rd64(b, 392) != 0 || p >= le) ? b : (
    let c = buf_byte(b, 16384 + p) in
    c == 32 ? b : (
      (c < 33 || c == 127) ? (wr64(b, 392, 1) != 999999999 ? b : b) : (wr64(b, 272, p + 1) != 999999999 ? b : b)
    )
  );

// --- Header scanners ---
effect(mmap)
fn scan_colon_step(b:int, _i:int) -> int =
  let k = rd64(b, 400) in
  let le = rd64(b, 280) in
  (rd64(b, 392) != 0 || k >= le) ? b : (
    let c = buf_byte(b, 16384 + k) in
    c == 58 ? b : (
      is_tchar(c) == 0 ? (wr64(b, 392, 1) != 999999999 ? b : b) : (wr64(b, 400, k + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn trim_l_step(b:int, _i:int) -> int =
  let vs = rd64(b, 408) in
  vs >= rd64(b, 280) ? b : (
    let c = buf_byte(b, 16384 + vs) in
    (c == 32 || c == 9) ? (wr64(b, 408, vs + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn trim_r_step(b:int, _i:int) -> int =
  let ve = rd64(b, 416) in
  ve <= rd64(b, 408) ? b : (
    let c = buf_byte(b, 16384 + ve - 1) in
    (c == 32 || c == 9) ? (wr64(b, 416, ve - 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn chk_hval_step(b:int, _i:int) -> int =
  let k = rd64(b, 400) in
  (rd64(b, 392) != 0 || k >= rd64(b, 416)) ? b : (
    let c = buf_byte(b, 16384 + k) in
    ((c < 32 && c != 9) || c == 127) ? (wr64(b, 392, 1) != 999999999 ? b : b) : (wr64(b, 400, k + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn hdr_fail(b:int, code:int, off:int, ln:int) -> int =
  let z = wr64(b, 248, code) + wr64(b, 256, off) + wr64(b, 264, ln) + wr64(b, 392, 1) + wr64(b, 384, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn hdr_loop_step(b:int, _i:int) -> int =
  (rd64(b, 384) != 0 || rd64(b, 392) != 0) ? b : (
    let pos = rd64(b, 272) in
    let n = rd64(b, 8) in
    let rc = find_crlf(b, pos, n) in
    rc == 0 ? hdr_fail(b, 2, 4824, 18) :
    rc < 0 ? hdr_fail(b, 13, 4848, 24) : (
      let le = rd64(b, 136) in
      le == pos ? (
        (wr64(b, 272, pos + 2) + wr64(b, 384, 1)) != 999999999 ? b : b
      ) : (
        let z0 = wr64(b, 280, le) + wr64(b, 400, pos) + wr64(b, 392, 0) in
        let b1 = z0 != 999999999 ? iterate(scan_colon_step, le - pos + 1, b) : b in
        rd64(b1, 392) != 0 ? hdr_fail(b1, 13, 4880, 19) : (
          let colon = rd64(b1, 400) in
          (colon == pos || colon >= le) ? hdr_fail(b1, 13, 4904, 19) : (
            let hname = 16384 + pos in
            let hname_len = colon - pos in
            let b2 = wr64(b1, 408, colon + 1) != 999999999 ? iterate(trim_l_step, le - colon, b1) : b1 in
            let vs = rd64(b2, 408) in
            let b3 = wr64(b2, 416, le) != 999999999 ? iterate(trim_r_step, le - vs + 1, b2) : b2 in
            let ve = rd64(b3, 416) in
            let z1 = wr64(b3, 400, vs) + wr64(b3, 392, 0) in
            let b4 = z1 != 999999999 ? iterate(chk_hval_step, ve - vs + 1, b3) : b3 in
            rd64(b4, 392) != 0 ? hdr_fail(b4, 13, 4928, 20) : (
              let hval = 16384 + vs in
              let hval_len = ve - vs in
              let is_host = ci_eq_n(b4, hname, hname_len, 4272, 4) in
              let is_cl = is_host == 0 ? ci_eq_n(b4, hname, hname_len, 4280, 14) : 0 in
              let is_te = (is_host == 0 && is_cl == 0) ? ci_eq_n(b4, hname, hname_len, 4296, 17) : 0 in
              let is_cn = (is_host == 0 && is_cl == 0 && is_te == 0) ? ci_eq_n(b4, hname, hname_len, 4320, 10) : 0 in
              let b5 = is_host != 0 ? (
                (rd64(b4, 336) != 0 || hval_len == 0) ? hdr_fail(b4, 13, 4952, 19) :
                (wr64(b4, 336, 1) != 999999999 ? b4 : b4)
              ) : is_cl != 0 ? (
                parse_u64_strict(b4, hval, hval_len) == 0 ? hdr_fail(b4, 13, 4976, 22) : (
                  let clv = rd64(b4, 232) in
                  (rd64(b4, 344) != 0 && clv != rd64(b4, 352)) ? hdr_fail(b4, 10, 5000, 26) :
                  ((wr64(b4, 344, 1) + wr64(b4, 352, clv)) != 999999999 ? b4 : b4)
                )
              ) : is_te != 0 ? (
                let t0 = wr64(b4, 360, 1) in
                let ch = t0 != 999999999 ? ci_contains_token(b4, hval, hval_len, 4336, 7) : 0 in
                ch != 0 ? (wr64(b4, 368, 1) != 999999999 ? b4 : b4) : b4
              ) : is_cn != 0 ? (
                ci_contains_token(b4, hval, hval_len, 4344, 5) != 0 ? (wr64(b4, 376, 1) != 999999999 ? b4 : b4) :
                ci_contains_token(b4, hval, hval_len, 4352, 10) != 0 ? (wr64(b4, 376, 0) != 999999999 ? b4 : b4) : b4
              ) : b4 in
              rd64(b5, 392) == 0 ? (wr64(b5, 272, le + 2) != 999999999 ? b5 : b5) : b5
            )
          )
        )
      )
    )
  );

// --- Chunked decoder ---
effect(mmap)
fn chunk_fail(b:int, code:int, off:int, ln:int) -> int =
  let z = wr64(b, 248, code) + wr64(b, 256, off) + wr64(b, 264, ln) + wr64(b, 432, 1) + wr64(b, 424, 1) in
  z != 999999999 ? b : b;

effect(mmap)
fn scan_chunk_hex_step(b:int, _i:int) -> int =
  let k = rd64(b, 456) in
  (rd64(b, 432) != 0 || k >= rd64(b, 464)) ? b : (
    let c = buf_byte(b, 16384 + k) in
    c == 59 ? b : (
      let hv = hex_val(c) in
      hv < 0 ? chunk_fail(b, 12, 5160, 18) : (
        let cs = rd64(b, 440) in
        cs > 576460752303423487 ? chunk_fail(b, 12, 5184, 19) : (
          (wr64(b, 440, (cs << 4) | hv) + wr64(b, 448, rd64(b, 448) + 1) + wr64(b, 456, k + 1)) != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn trailer_loop_step(b:int, _i:int) -> int =
  (rd64(b, 472) != 0 || rd64(b, 480) != 0) ? b : (
    let pos = rd64(b, 272) in
    let n = rd64(b, 8) in
    let rc = find_crlf(b, pos, n) in
    rc == 0 ? (
      let b1 = wr64(b, 480, 1) != 999999999 ? b : b in
      chunk_fail(b1, 2, 5232, 19)
    ) : rc < 0 ? (
      let b1 = wr64(b, 480, 1) != 999999999 ? b : b in
      chunk_fail(b1, 12, 5256, 20)
    ) : (
      let le = rd64(b, 136) in
      le == pos ? (
        (wr64(b, 272, pos + 2) + wr64(b, 472, 1)) != 999999999 ? b : b
      ) : (
        (wr64(b, 488, 1) + wr64(b, 272, le + 2)) != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn chunk_loop_step(b:int, _i:int) -> int =
  (rd64(b, 424) != 0 || rd64(b, 432) != 0) ? b : (
    let pos = rd64(b, 272) in
    let n = rd64(b, 8) in
    let rc = find_crlf(b, pos, n) in
    rc == 0 ? chunk_fail(b, 2, 5112, 21) :
    rc < 0 ? chunk_fail(b, 12, 5136, 18) : (
      let le = rd64(b, 136) in
      let z0 = wr64(b, 440, 0) + wr64(b, 448, 0) + wr64(b, 456, pos) + wr64(b, 464, le) in
      let b1 = z0 != 999999999 ? iterate(scan_chunk_hex_step, le - pos + 1, b) : b in
      rd64(b1, 432) != 0 ? b1 : (
        rd64(b1, 448) == 0 ? chunk_fail(b1, 12, 5208, 16) : (
          let csize = rd64(b1, 440) in
          let np = le + 2 in
          let b2 = wr64(b1, 272, np) != 999999999 ? b1 : b1 in
          csize == 0 ? (
            let z1 = wr64(b2, 472, 0) + wr64(b2, 480, 0) in
            let b3 = z1 != 999999999 ? iterate(trailer_loop_step, 1024, b2) : b2 in
            rd64(b3, 480) != 0 ? b3 : (
              (wr64(b3, 496, rd64(b3, 272)) + wr64(b3, 424, 1)) != 999999999 ? b3 : b3
            )
          ) : (
            (csize > 1048576 || np + csize + 2 > n) ? chunk_fail(b2, 2, 5280, 21) : (
              let b3 = body_append_bytes(b2, 16384 + np, csize) in
              rd64(b3, 56) != 0 ? chunk_fail(b3, 3, 5304, 14) : (
                let after = np + csize in
                (buf_byte(b3, 16384 + after) != 13 || buf_byte(b3, 16384 + after + 1) != 10) ?
                  chunk_fail(b3, 12, 5320, 24) :
                  (wr64(b3, 272, after + 2) != 999999999 ? b3 : b3)
              )
            )
          )
        )
      )
    )
  );

// --- Emit OK JSON ---
effect(mmap, write)
fn emit_ok_http1(b:int) -> int =
  let z = wr64(b, 32, 0) + wr64(b, 40, 0) in
  let b1 = z != 999999999 ? out_bytes(b, 4424, 25) : b in
  let b2 = json_append_escaped(b1, rd64(b1, 288), rd64(b1, 296)) in
  let b3 = out_bytes(b2, 4456, 12) in
  let b4 = json_append_escaped(b3, rd64(b3, 304), rd64(b3, 312)) in
  let b5 = out_bytes(b4, 4472, 10) in
  let b6 = out_u64(b5, rd64(b5, 376)) in
  let b7 = out_bytes(b6, 4488, 11) in
  let b8 = out_u64(b7, rd64(b7, 368)) in
  let b9 = out_bytes(b8, 4504, 12) in
  let b10 = out_u64(b9, rd64(b9, 488)) in
  let b11 = out_bytes(b10, 4520, 12) in
  let b12 = out_u64(b11, rd64(b11, 496)) in
  let b13 = out_bytes(b12, 4536, 14) in
  let b14 = out_u64(b13, rd64(b13, 48)) in
  let b15 = out_bytes(b14, 4552, 16) in
  let rc = b64url_encode_into(b15, 1064960, rd64(b15, 48)) in
  rc < 0 ? emit_error(b15, 4, 5368, 12) : (
    let b16 = out_bytes(b15, 4416, 3) in
    flush_out(b16) < 0 ? 5 : 0
  );

effect(mmap, write)
fn parse_http1_after_headers(b:int) -> int =
  (rd64(b, 344) != 0 && rd64(b, 360) != 0) ? emit_error(b, 10, 5032, 19) :
  (rd64(b, 360) != 0 && rd64(b, 368) == 0) ? emit_error(b, 12, 5056, 29) :
  (rd64(b, 320) != 0 && rd64(b, 336) == 0) ? emit_error(b, 11, 5088, 19) : (
    let z = wr64(b, 48, 0) + wr64(b, 56, 0) + wr64(b, 488, 0) + wr64(b, 496, 0) in
    let b0 = z != 999999999 ? b : b in
    rd64(b0, 368) != 0 ? (
      let zc = wr64(b0, 424, 0) + wr64(b0, 432, 0) in
      let b1 = zc != 999999999 ? iterate(chunk_loop_step, 4096, b0) : b0 in
      rd64(b1, 432) != 0 ? emit_error(b1, rd64(b1, 248), rd64(b1, 256), rd64(b1, 264)) : emit_ok_http1(b1)
    ) : rd64(b0, 344) != 0 ? (
      let cl = rd64(b0, 352) in
      let pos = rd64(b0, 272) in
      let n = rd64(b0, 8) in
      cl > 1048576 ? emit_error(b0, 3, 5304, 14) :
      pos + cl > n ? emit_error(b0, 2, 5352, 15) : (
        let b1 = body_append_bytes(b0, 16384 + pos, cl) in
        rd64(b1, 56) != 0 ? emit_error(b1, 3, 5304, 14) : (
          let u0 = wr64(b1, 496, pos + cl) in
          u0 != 999999999 ? emit_ok_http1(b1) : 5
        )
      )
    ) : (
      let u0 = wr64(b0, 496, rd64(b0, 272)) in
      u0 != 999999999 ? emit_ok_http1(b0) : 5
    )
  );

effect(mmap, read, write)
fn cmd_parse_http1(b:int) -> int =
  let n = read_all_stdin(b) in
  n < 0 ? emit_error(b, 3, 4648, 15) :
  n == 0 ? emit_error(b, 2, 4664, 10) : (
    let rc = find_crlf(b, 0, n) in
    rc == 0 ? emit_error(b, 2, 4680, 23) :
    rc < 0 ? emit_error(b, 13, 4704, 29) : (
      let le = rd64(b, 136) in
      let z0 = wr64(b, 280, le) + wr64(b, 272, 0) + wr64(b, 392, 0) in
      let b1 = z0 != 999999999 ? iterate(scan_method_step, le + 1, b) : b in
      rd64(b1, 392) != 0 ? emit_error(b1, 13, 4736, 14) : (
        let mp = rd64(b1, 272) in
        (mp == 0 || mp >= le) ? emit_error(b1, 13, 4752, 20) : (
          let tstart = mp + 1 in
          let z1 = wr64(b1, 288, 16384) + wr64(b1, 296, mp) + wr64(b1, 272, tstart) + wr64(b1, 392, 0) in
          let b2 = z1 != 999999999 ? iterate(scan_target_step, le - tstart + 1, b1) : b1 in
          rd64(b2, 392) != 0 ? emit_error(b2, 13, 4776, 14) : (
            let tp = rd64(b2, 272) in
            (tp == tstart || tp >= le) ? emit_error(b2, 13, 4752, 20) : (
              let z2 = wr64(b2, 304, 16384 + tstart) + wr64(b2, 312, tp - tstart) in
              let vstart = tp + 1 in
              let vlen = le - vstart in
              let is11 = z2 != 999999999 ? mem_eq_n(b2, 16384 + vstart, vlen, 4240, 8) : 0 in
              let is10 = is11 == 0 ? mem_eq_n(b2, 16384 + vstart, vlen, 4256, 8) : 0 in
              (is11 == 0 && is10 == 0) ? emit_error(b2, 13, 4792, 24) : (
                let z3 = wr64(b2, 320, is11) + wr64(b2, 328, is10) + wr64(b2, 272, le + 2)
                       + wr64(b2, 336, 0) + wr64(b2, 344, 0) + wr64(b2, 352, 0)
                       + wr64(b2, 360, 0) + wr64(b2, 368, 0) + wr64(b2, 376, is10 != 0 ? 1 : 0)
                       + wr64(b2, 384, 0) + wr64(b2, 392, 0) in
                let b3 = z3 != 999999999 ? iterate(hdr_loop_step, 1024, b2) : b2 in
                rd64(b3, 392) != 0 ? emit_error(b3, rd64(b3, 248), rd64(b3, 256), rd64(b3, 264)) : parse_http1_after_headers(b3)
              )
            )
          )
        )
      )
    )
  );

// --- Argv copy ---
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 592) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 608), i) in
    c <= 0 ? (
      let z = buf_set_byte(b, rd64(b, 616) + i, 0) + wr64(b, 600, i) + wr64(b, 592, 1) in
      z != 999999999 ? b : b
    ) : (
      buf_set_byte(b, rd64(b, 616) + i, c) != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 592, 0) + wr64(b, 600, maxn) + wr64(b, 608, idx) + wr64(b, 616, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap, read, write, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(8388608) in
  let b = init_all_lits(b0) in
  let argc = cli_argc() in
  argc < 2 ? sys_exit(emit_error(b, 1, 4576, 45)) : (
    let b1 = copy_argv_z(b, 1, 2560, 64) in
    let al = rd64(b1, 600) in
    (al == 11 && mem_eq_n(b1, 2560, al, 4192, 11) == 1) ?
      sys_exit(cmd_parse_http1(b1)) :
    (al == 13 && mem_eq_n(b1, 2560, al, 4208, 13) == 1) ?
      sys_exit(cmd_b64url_encode(b1)) :
    (al == 13 && mem_eq_n(b1, 2560, al, 4224, 13) == 1) ?
      sys_exit(cmd_b64url_decode(b1)) :
    sys_exit(emit_error(b1, 1, 4624, 18))
  );
