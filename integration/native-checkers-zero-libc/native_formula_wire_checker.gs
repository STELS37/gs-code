// Pure-GS replacement for native_formula_wire_checker.c (C-FREEZE: zero C).
// Validates the exact 12-word gs-formula-wire-v1 header & computed frame length.
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0]=version, buf[1]=width, buf[2]=n, buf[3]=e, buf[4]=b, buf[5]=root,
//   buf[6]=k, buf[7]=c, buf[8]=t, buf[9]=max_rows, buf[10]=budget, buf[11]=reserved,
//   buf[12]=total_byte_len (must be 4-byte aligned and match header formula)
//   Output: out[0]=0 OK / 1 err (code in out[1]: 1=align, 2=header, 3=length), out[2]=expected_words

fn fw_res(buf: ints, rc: int, code: int, words: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  let b1 = ints_set(b0, 1, code) in
  ints_set(b1, 2, words);

fn fw_b(v: int, lo: int, hi: int) -> int =
  (v >= lo && v <= hi) ? 1 : 0;

fn native_formula_wire_checker(buf: ints) -> ints =
  let ver = ints_get(buf, 0, 0) in
  let w = ints_get(buf, 1, 0) in
  let n = ints_get(buf, 2, 0) in
  let e = ints_get(buf, 3, 0) in
  let b = ints_get(buf, 4, 0) in
  let root = ints_get(buf, 5, 0) in
  let k = ints_get(buf, 6, 0) in
  let c = ints_get(buf, 7, 0) in
  let t = ints_get(buf, 8, 0) in
  let mr = ints_get(buf, 9, 0) in
  let bud = ints_get(buf, 10, 0) in
  let rsv = ints_get(buf, 11, -1) in
  let blen = ints_get(buf, 12, -1) in
  (blen < 0 || (blen & 3) != 0) ? fw_res(buf, 1, 1, 0) :
  (let h_ok = (ver == 1 && rsv == 0 &&
               fw_b(n, 1, 4096) == 1 && fw_b(w, 0, 1024) == 1 &&
               fw_b(e, 0, 32768) == 1 && fw_b(b, 0, n) == 1 &&
               fw_b(k, 0, n) == 1 && fw_b(c, 0, 65536) == 1 &&
               fw_b(t, 0, 65536) == 1 && fw_b(mr, 0, 65536) == 1 &&
               fw_b(bud, 0, 2000000) == 1 && root == (n - 1) &&
               k * (w + 1) <= 262144 && mr * (w + 1) <= 262144) ? 1 : 0 in
   h_ok != 1 ? fw_res(buf, 1, 2, 0) :
   (let exp_words = 12 + 4 * n + e + k * (w + 1) + 4 * c + 4 * t in
    (blen / 4) != exp_words ? fw_res(buf, 1, 3, exp_words) :
    fw_res(buf, 0, 0, exp_words)));
