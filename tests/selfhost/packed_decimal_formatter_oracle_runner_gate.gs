// tests/selfhost/packed_decimal_formatter_oracle_runner_gate.gs
// Pure-GS zero-libc consolidated oracle runner for GS-QA-PACKED-DECIMAL-FORMATTER-LOCAL-ORACLE-RUNNER-V1.
// Reads tests/vectors/game_exam_decimal_packed_cases.tsv from stdin and verifies all 1246 cases
// (exact octal decode, signed i64 parse, dec|hex16 projection, exact edge counts) without
// spawning per-case shell utilities.

/// Returns unsigned byte at offset o in buffer b.
effect(mmap) fn pdo_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Writes low 8 bits of v to offset o in buffer b and returns 0.
effect(mmap) fn pdo_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Writes little-endian 64-bit integer v into buffer b at offset o.
effect(mmap) fn pdo_wr64(b:int, o:int, v:int) -> int =
  (pdo_sb(b, o, v & 255) + pdo_sb(b, o + 1, (v >> 8) & 255) +
   pdo_sb(b, o + 2, (v >> 16) & 255) + pdo_sb(b, o + 3, (v >> 24) & 255) +
   pdo_sb(b, o + 4, (v >> 32) & 255) + pdo_sb(b, o + 5, (v >> 40) & 255) +
   pdo_sb(b, o + 6, (v >> 48) & 255) + pdo_sb(b, o + 7, (v >> 56) & 255)) & 0;

/// Returns lowercase ASCII hex digit for low 4 bits of n.
fn pdo_hex_ch(n:int) -> int =
  let d = n & 15 in d < 10 ? (48 + d) : (87 + d);

/// Returns nonzero if byte c is an ASCII decimal digit.
fn pdo_is_dig(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;

/// Returns nonzero if byte c is an ASCII octal digit.
fn pdo_is_oct(c:int) -> int = c >= 48 && c <= 55 ? 1 : 0;

/// One bounded read step from stdin into buf starting at off up to max_len.
effect(mmap, read) fn pdo_read_step(off:int, i:int, buf:int, max_len:int) -> int =
  let rem = max_len - off in
  rem <= 0 ? off : (
    let n = sys_read(0, buf + off, rem) in
    n <= 0 ? off : off + n
  );

/// Reads all bytes from stdin into buf starting at 0 up to max_len.
effect(mmap, read) fn pdo_read_all(buf:int, max_len:int) -> int =
  iterate(pdo_read_step, 64, 0, buf, max_len);

/// One step scanning for target byte in buf[s..end].
effect(mmap) fn pdo_find_step(found:int, i:int, buf:int, s:int, target:int) -> int =
  found >= 0 ? found : (pdo_ub(buf, s + i) == target ? (s + i) : -1);

/// Finds first byte matching target in buf[pos..end], or returns end.
effect(mmap) fn pdo_find_byte(buf:int, pos:int, end:int, target:int) -> int =
  let n = end - pos in
  n <= 0 ? end : (
    let r = iterate(pdo_find_step, n, -1, buf, pos, target) in
    r >= 0 ? r : end
  );

/// Checks if buf[pos..end] equals exact TSV header line.
effect(mmap) fn pdo_check_hdr(buf:int, pos:int, end:int) -> int =
  end - pos == 35 &&
  pdo_ub(buf, pos) == 105 && pdo_ub(buf, pos + 1) == 100 && pdo_ub(buf, pos + 2) == 9 &&
  pdo_ub(buf, pos + 3) == 118 && pdo_ub(buf, pos + 4) == 97 && pdo_ub(buf, pos + 5) == 108 &&
  pdo_ub(buf, pos + 6) == 117 && pdo_ub(buf, pos + 7) == 101 && pdo_ub(buf, pos + 8) == 9 &&
  pdo_ub(buf, pos + 9) == 105 && pdo_ub(buf, pos + 10) == 110 && pdo_ub(buf, pos + 11) == 112 &&
  pdo_ub(buf, pos + 12) == 117 && pdo_ub(buf, pos + 13) == 116 && pdo_ub(buf, pos + 14) == 95 &&
  pdo_ub(buf, pos + 15) == 111 && pdo_ub(buf, pos + 16) == 99 && pdo_ub(buf, pos + 17) == 116 &&
  pdo_ub(buf, pos + 18) == 97 && pdo_ub(buf, pos + 19) == 108 && pdo_ub(buf, pos + 20) == 9 &&
  pdo_ub(buf, pos + 21) == 101 && pdo_ub(buf, pos + 22) == 120 && pdo_ub(buf, pos + 23) == 112 &&
  pdo_ub(buf, pos + 24) == 101 && pdo_ub(buf, pos + 25) == 99 && pdo_ub(buf, pos + 26) == 116 &&
  pdo_ub(buf, pos + 27) == 101 && pdo_ub(buf, pos + 28) == 100 && pdo_ub(buf, pos + 29) == 9 &&
  pdo_ub(buf, pos + 30) == 103 && pdo_ub(buf, pos + 31) == 114 && pdo_ub(buf, pos + 32) == 111 &&
  pdo_ub(buf, pos + 33) == 117 && pdo_ub(buf, pos + 34) == 112 ? 0 : 1;

/// Validates id field matches v followed by 4 digits.
effect(mmap) fn pdo_check_id(buf:int, s:int, e:int) -> int =
  e - s == 5 && pdo_ub(buf, s) == 118 &&
  pdo_is_dig(pdo_ub(buf, s + 1)) == 1 && pdo_is_dig(pdo_ub(buf, s + 2)) == 1 &&
  pdo_is_dig(pdo_ub(buf, s + 3)) == 1 && pdo_is_dig(pdo_ub(buf, s + 4)) == 1 ? 1 : 0;

/// One negative-domain decimal accumulation step storing ok flag at ok_ptr.
effect(mmap) fn pdo_pneg_step(acc:int, i:int, buf:int, ds:int, ok_ptr:int) -> int =
  let ok = pdo_ub(ok_ptr, 0) in
  ok != 1 ? acc : (
    let c = pdo_ub(buf, ds + i) in
    let d = c - 48 in
    let last = pdo_ub(ok_ptr, 1) in
    pdo_is_dig(c) == 0 || acc < -922337203685477580 || (acc == -922337203685477580 && d > last) ?
      (let u = pdo_sb(ok_ptr, 0, 0) in acc + (u & 0)) :
      acc * 10 - d
  );

/// Parses exact signed i64 decimal span buf[s..e], writing status 1/0 into ok_ptr.
effect(mmap) fn pdo_parse_i64(buf:int, s:int, e:int, ok_ptr:int) -> int =
  let len = e - s in
  len <= 0 || len > 20 ? (pdo_sb(ok_ptr, 0, 0) & 0) : (
    let neg = pdo_ub(buf, s) == 45 ? 1 : 0 in
    let ds = s + neg in
    let dlen = e - ds in
    dlen <= 0 || dlen > 19 ? (pdo_sb(ok_ptr, 0, 0) & 0) : (
      let first = pdo_ub(buf, ds) in
      (neg == 1 && dlen == 1 && first == 48) || (dlen > 1 && first == 48) ? (pdo_sb(ok_ptr, 0, 0) & 0) : (
        let u0 = pdo_sb(ok_ptr, 0, 1) + pdo_sb(ok_ptr, 1, neg == 1 ? 8 : 7) in
        let nacc = iterate(pdo_pneg_step, dlen, 0 + (u0 & 0), buf, ds, ok_ptr) in
        neg == 1 ? nacc : (0 - nacc)
      )
    )
  );

/// Parses one \0XXX octal escape at buf[p..p+5] into byte 0..255 or -1.
effect(mmap) fn pdo_parse_oct_byte(buf:int, p:int) -> int =
  pdo_ub(buf, p) != 92 || pdo_ub(buf, p + 1) != 48 ? -1 : (
    let a = pdo_ub(buf, p + 2) in
    let b = pdo_ub(buf, p + 3) in
    let c = pdo_ub(buf, p + 4) in
    a < 48 || a > 51 || pdo_is_oct(b) == 0 || pdo_is_oct(c) == 0 ? -1 :
    ((a - 48) << 6) | ((b - 48) << 3) | (c - 48)
  );

/// Decodes 8 little-endian octal escapes at buf[s..e] into a 64-bit value.
effect(mmap) fn pdo_decode_oct8(acc:int, i:int, buf:int, s:int, ok_ptr:int) -> int =
  let b = pdo_parse_oct_byte(buf, s + i * 5) in
  b < 0 ? (let u = pdo_sb(ok_ptr, 0, 0) in acc + (u & 0)) :
  acc | (b << (i * 8));

/// Checks if decimal ASCII at buf[s..e] equals exact unsigned decimal of v.
effect(mmap) fn pdo_check_dec(buf:int, s:int, e:int, v:int, ok_ptr:int) -> int =
  let len = e - s in
  len <= 0 || len > 19 ? 0 : (
    let first = pdo_ub(buf, s) in
    len > 1 && first == 48 ? 0 : (
      v == 0 ? (len == 1 && first == 48 ? 1 : 0) : (
        let u0 = pdo_sb(ok_ptr, 0, 1) + pdo_sb(ok_ptr, 1, 7) in
        let parsed = iterate(pdo_pneg_step, len, 0 + (u0 & 0), buf, s, ok_ptr) in
        pdo_ub(ok_ptr, 0) == 1 && (0 - parsed) == v ? 1 : 0
      )
    )
  );

/// Checks one hex nibble byte against expected value v at index i.
effect(mmap) fn pdo_check_hex_step(ok:int, i:int, buf:int, s:int, v:int) -> int =
  ok != 1 ? 0 : (pdo_ub(buf, s + i) == pdo_hex_ch(v >> ((15 - i) * 4)) ? 1 : 0);

/// Checks expected field buf[s..e] equals exact dec|hex16 projection of value v.
effect(mmap) fn pdo_check_expected(buf:int, s:int, e:int, v:int, ok_ptr:int) -> int =
  let pipe = pdo_find_byte(buf, s, e, 124) in
  pipe >= e || e - (pipe + 1) != 16 ? 0 : (
    let dec = v < 0 ? 0 : v in
    pdo_check_dec(buf, s, pipe, dec, ok_ptr) == 1 &&
    iterate(pdo_check_hex_step, 16, 1, buf, pipe + 1, v) == 1 ? 1 : 0
  );

/// Processes one TSV row buf[ls..le], accumulating packed counters in state buffer st.
effect(mmap) fn pdo_check_row(buf:int, ls:int, le:int, st:int) -> int =
  let t1 = pdo_find_byte(buf, ls, le, 9) in
  let t2 = pdo_find_byte(buf, t1 + 1, le, 9) in
  let t3 = pdo_find_byte(buf, t2 + 1, le, 9) in
  let t4 = pdo_find_byte(buf, t3 + 1, le, 9) in
  t1 >= le || t2 >= le || t3 >= le || t4 >= le ? 1 : (
    pdo_check_id(buf, ls, t1) != 1 ? 2 : (
      let okp = st + 64 in
      let v = pdo_parse_i64(buf, t1 + 1, t2, okp) in
      pdo_ub(okp, 0) != 1 ? 3 : (
        t3 - (t2 + 1) != 40 ? 4 : (
          let u1 = pdo_sb(okp, 0, 1) in
          let raw = iterate(pdo_decode_oct8, 8, 0 + (u1 & 0), buf, t2 + 1, okp) in
          pdo_ub(okp, 0) != 1 || raw != v ? 5 : (
            pdo_check_expected(buf, t3 + 1, t4, v, okp) != 1 ? 6 : (
              let n = buf_u64(st, 0) in
              let wide = buf_u64(st, 8) in
              let leg = buf_u64(st, 16) in
              let neg = buf_u64(st, 24) in
              let d19 = buf_u64(st, 32) in
              let is_neg = v < 0 ? 1 : 0 in
              let is_wide = is_neg == 0 && v > 72057594037927935 ? 1 : 0 in
              let is_d19 = is_neg == 0 && (t2 - (t1 + 1)) == 19 ? 1 : 0 in
              let w0 = pdo_wr64(st, 0, n + 1) in
              let w1 = pdo_wr64(st, 8, wide + is_wide) in
              let w2 = pdo_wr64(st, 16, leg + (is_wide == 0 ? 1 : 0)) in
              let w3 = pdo_wr64(st, 24, neg + is_neg) in
              let w4 = pdo_wr64(st, 32, d19 + is_d19) in
              (w0 + w1 + w2 + w3 + w4) & 0
            )
          )
        )
      )
    )
  );

/// One iteration step scanning and validating the next TSV row in buf.
effect(mmap) fn pdo_walk_step(pos:int, i:int, buf:int, total:int, st:int) -> int =
  let rc0 = buf_u64(st, 40) in
  rc0 != 0 || pos >= total ? pos : (
    let nl = pdo_find_byte(buf, pos, total, 10) in
    let rc = pdo_check_row(buf, pos, nl, st) in
    let w = pdo_wr64(st, 40, rc) in
    nl + 1 + (w & 0)
  );

/// Writes exact pass receipt string to stdout.
effect(mmap, write) fn pdo_emit_ok(st:int) -> int =
  let u0 = pdo_sb(st, 128, 71) + pdo_sb(st, 129, 83) + pdo_sb(st, 130, 95) + pdo_sb(st, 131, 80) in
  let u1 = pdo_sb(st, 132, 65) + pdo_sb(st, 133, 67) + pdo_sb(st, 134, 75) + pdo_sb(st, 135, 69) in
  let u2 = pdo_sb(st, 136, 68) + pdo_sb(st, 137, 95) + pdo_sb(st, 138, 68) + pdo_sb(st, 139, 69) in
  let u3 = pdo_sb(st, 140, 67) + pdo_sb(st, 141, 95) + pdo_sb(st, 142, 79) + pdo_sb(st, 143, 82) in
  let u4 = pdo_sb(st, 144, 65) + pdo_sb(st, 145, 67) + pdo_sb(st, 146, 76) + pdo_sb(st, 147, 69) in
  let u5 = pdo_sb(st, 148, 61) + pdo_sb(st, 149, 80) + pdo_sb(st, 150, 65) + pdo_sb(st, 151, 83) in
  let u6 = pdo_sb(st, 152, 83) + pdo_sb(st, 153, 32) + pdo_sb(st, 154, 49) + pdo_sb(st, 155, 50) in
  let u7 = pdo_sb(st, 156, 52) + pdo_sb(st, 157, 54) + pdo_sb(st, 158, 10) in
  sys_write(1, st + 128 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0), 31);

/// Runs the consolidated packed decimal formatter oracle check over stdin TSV.
effect(mmap, read, write, exit) fn main() -> int =
  let mem = sys_mmap_rw(524288) in
  mem <= 0 ? sys_exit(99) : (
    let buf = mem + 4096 in
    let total = pdo_read_all(buf, 262144) in
    total <= 0 ? sys_exit(90) : (
      let hnl = pdo_find_byte(buf, 0, total, 10) in
      pdo_check_hdr(buf, 0, hnl) != 0 ? sys_exit(91) : (
        let z0 = pdo_wr64(mem, 0, 0) + pdo_wr64(mem, 8, 0) + pdo_wr64(mem, 16, 0) in
        let z1 = pdo_wr64(mem, 24, 0) + pdo_wr64(mem, 32, 0) + pdo_wr64(mem, 40, 0) in
        let endp = iterate(pdo_walk_step, 1300, hnl + 1 + ((z0 + z1) & 0), buf, total, mem) in
        let rc = buf_u64(mem + (endp & 0), 40) in
        rc != 0 ? sys_exit(10 + rc) : (
          buf_u64(mem, 0) != 1246 || buf_u64(mem, 8) != 293 ||
          buf_u64(mem, 16) != 953 || buf_u64(mem, 24) != 280 ||
          buf_u64(mem, 32) != 237 ? sys_exit(92) : (
            let w = pdo_emit_ok(mem) in
            sys_exit(w == 31 ? 0 : 93)
          )
        )
      )
    )
  );
