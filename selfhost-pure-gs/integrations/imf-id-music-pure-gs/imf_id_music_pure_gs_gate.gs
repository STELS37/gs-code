// Pure-GS zero-libc strict parser & security verifier for id Software AdLib IMF / WL6 music stream (type-1)
// Strict linear s:ints, no recursion, no nested iterate, no signed bit-31 shifts.
//
// Summary layout (s[0..7]):
//   s[0] = total tests (42)
//   s[1] = pass count
//   s[2] = fail count
//   s[3] = 0
//   s[4] = 1 (gate marker)
//   s[5] = 4 (command record size in bytes)
//   s[6] = 1 if (total >= 40 && pass == total && fail == 0) else 0
//   s[7] = 1 (done)
//
// Per-test result slots (starting at 10, stride 3):
//   s[10 + i*3] = 1 (PASS) / 0 (FAIL)
//   s[11 + i*3] = expected error code
//   s[12 + i*3] = actual error code
//
// Scratch slots (500..503):
//   500 = err_code (0=OK, 1..6=reject codes)
//   501 = buf_len
//   502 = cmd_count
//   503 = reg_err
//
// Buffer workspace: s[1000..1599] (up to 600 bytes, 1 byte per slot)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn zero_buf_step(s: ints, i: int, p: int) -> ints =
    w(s, 1000 + i, 0);

fn fill_valid_cmd_step(s: ints, i: int, p: int) -> ints =
    let off = 1002 + i * 4 in
    let s1 = w(s, off, 32) in      // reg = 0x20
    let s2 = w(s1, off + 1, 1) in  // val = 0x01
    let s3 = w(s2, off + 2, 0) in  // delay_lo = 0
    w(s3, off + 3, 0);             // delay_hi = 0

fn set_data_len(s: ints, dlen: int) -> ints =
    let hi = dlen / 256 in
    let lo = dlen - hi * 256 in
    w(w(s, 1000, lo), 1001, hi);

fn write_cmd(s: ints, idx: int, reg: int, val: int, dlo: int, dhi: int) -> ints =
    let off = 1002 + idx * 4 in
    w(w(w(w(s, off, reg), off + 1, val), off + 2, dlo), off + 3, dhi);

fn write_valid_n(s: ints, count: int) -> ints =
    let s0 = iterate(zero_buf_step, 520, s, 0) in
    let s1 = w(w(w(w(s0, 500, 0), 501, 2 + count * 4), 502, 0), 503, 0) in
    let s2 = set_data_len(s1, count * 4) in
    iterate(fill_valid_cmd_step, count, s2, 0);

fn write_valid_base(s: ints) -> ints =
    write_valid_n(s, 1);

fn reg_check_step(s: ints, i: int, p: int) -> ints =
    let reg = r(s, 1002 + i * 4) in
    let prev = r(s, 503) in
    let bad = (reg < 1 || reg > 245) ? 1 : 0 in
    let nxt = (prev != 0 || bad != 0) ? 1 : 0 in
    w(s, 503, nxt);

fn validate_imf(s: ints) -> ints =
    let blen = r(s, 501) in
    let dlen = r(s, 1000) + r(s, 1001) * 256 in
    let rem = dlen - (dlen / 4) * 4 in
    let cnt = dlen / 4 in
    let e =
        blen < 6 ? 1 :
        dlen < 4 ? 2 :
        rem != 0 ? 3 :
        (2 + dlen > blen) ? 4 :
        cnt > 64 ? 5 : 0
    in
    let walk_n = e == 0 ? cnt : 0 in
    let s1 = w(w(s, 502, cnt), 503, 0) in
    let s2 = iterate(reg_check_step, walk_n, s1, 0) in
    let rerr = r(s2, 503) in
    let fe = (e == 0 && rerr != 0) ? 6 : e in
    w(s2, 500, fe);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_imf(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn __l_0_13(s: ints) -> ints =
    // 0: minimal valid (reg=0x01)
    let s0 = record_case(write_cmd(write_valid_base(s), 0, 1, 32, 0, 0), 0, 0) in
    // 1: max valid reg 0xF5 (245)
    let s1 = record_case(write_cmd(write_valid_base(s0), 0, 245, 0, 0, 0), 1, 0) in
    // 2: 4 common OPL2 regs (0x20, 0x40, 0xA0, 0xB0)
    let b2 = write_valid_n(s1, 4) in
    let b2a = write_cmd(write_cmd(write_cmd(write_cmd(b2, 0, 32, 1, 0, 0), 1, 64, 16, 1, 0), 2, 160, 128, 2, 0), 3, 176, 48, 4, 0) in
    let s2 = record_case(b2a, 2, 0) in
    // 3: non-zero delay (0x1234)
    let s3 = record_case(write_cmd(write_valid_base(s2), 0, 64, 10, 52, 18), 3, 0) in
    // 4: max delay (0xFFFF)
    let s4 = record_case(write_cmd(write_valid_base(s3), 0, 64, 10, 255, 255), 4, 0) in
    // 5: val=0x00
    let s5 = record_case(write_cmd(write_valid_base(s4), 0, 32, 0, 0, 0), 5, 0) in
    // 6: val=0xFF
    let s6 = record_case(write_cmd(write_valid_base(s5), 0, 32, 255, 0, 0), 6, 0) in
    // 7: trailing metadata tag within bounds
    let s7 = record_case(w(write_valid_base(s6), 501, 16), 7, 0) in
    // 8: cmd_count=64 exact max
    let s8 = record_case(write_valid_n(s7, 64), 8, 0) in
    // 9: reg=0xBD (189)
    let s9 = record_case(write_cmd(write_valid_base(s8), 0, 189, 32, 0, 0), 9, 0) in
    // 10: reg=0xC0 (192)
    let s10 = record_case(write_cmd(write_valid_base(s9), 0, 192, 6, 0, 0), 10, 0) in
    // 11: reg=0xE0 (224)
    let s11 = record_case(write_cmd(write_valid_base(s10), 0, 224, 1, 0, 0), 11, 0) in
    // 12: cmd_count=2 both valid
    let s12 = record_case(write_valid_n(s11, 2), 12, 0) in
    // 13: cmd_count=4 reg=0x08 (8)
    record_case(write_cmd(write_valid_n(s12, 4), 2, 8, 64, 0, 0), 13, 0);

fn __l_14_26(s: ints) -> ints =
    // 14..17: truncated buf_len < 6
    let s14 = record_case(w(write_valid_base(s), 501, 0), 14, 1) in
    let s15 = record_case(w(write_valid_base(s14), 501, 1), 15, 1) in
    let s16 = record_case(w(write_valid_base(s15), 501, 2), 16, 1) in
    let s17 = record_case(w(write_valid_base(s16), 501, 5), 17, 1) in
    // 18..21: data_len < 4
    let s18 = record_case(set_data_len(write_valid_base(s17), 0), 18, 2) in
    let s19 = record_case(set_data_len(write_valid_base(s18), 1), 19, 2) in
    let s20 = record_case(set_data_len(write_valid_base(s19), 2), 20, 2) in
    let s21 = record_case(set_data_len(write_valid_base(s20), 3), 21, 2) in
    // 22..26: unaligned data_len
    let s22 = record_case(w(set_data_len(write_valid_base(s21), 5), 501, 16), 22, 3) in
    let s23 = record_case(w(set_data_len(write_valid_base(s22), 6), 501, 16), 23, 3) in
    let s24 = record_case(w(set_data_len(write_valid_base(s23), 7), 501, 16), 24, 3) in
    let s25 = record_case(w(set_data_len(write_valid_base(s24), 10), 501, 16), 25, 3) in
    record_case(w(set_data_len(write_valid_base(s25), 255), 501, 300), 26, 3);

fn __l_27_41(s: ints) -> ints =
    // 27..30: overflow / truncation
    let s27 = record_case(w(set_data_len(write_valid_base(s), 8), 501, 6), 27, 4) in
    let s28 = record_case(w(set_data_len(write_valid_base(s27), 8), 501, 9), 28, 4) in
    let s29 = record_case(w(set_data_len(write_valid_n(s28, 64), 256), 501, 257), 29, 4) in
    let s30 = record_case(w(set_data_len(write_valid_n(s29, 64), 65532), 501, 258), 30, 4) in
    // 31..33: anti-bomb cmd_count > 64
    let s31 = record_case(write_valid_n(s30, 65), 31, 5) in
    let s32 = record_case(write_valid_n(s31, 66), 32, 5) in
    let s33 = record_case(w(set_data_len(write_valid_base(s32), 512), 501, 514), 33, 5) in
    // 34..41: invalid OPL2 registers
    let s34 = record_case(write_cmd(write_valid_base(s33), 0, 0, 1, 0, 0), 34, 6) in
    let s35 = record_case(write_cmd(write_valid_base(s34), 0, 246, 1, 0, 0), 35, 6) in
    let s36 = record_case(write_cmd(write_valid_base(s35), 0, 247, 1, 0, 0), 36, 6) in
    let s37 = record_case(write_cmd(write_valid_base(s36), 0, 254, 1, 0, 0), 37, 6) in
    let s38 = record_case(write_cmd(write_valid_base(s37), 0, 255, 1, 0, 0), 38, 6) in
    let s39 = record_case(write_cmd(write_valid_n(s38, 2), 1, 0, 1, 0, 0), 39, 6) in
    let s40 = record_case(write_cmd(write_valid_n(s39, 64), 63, 246, 1, 0, 0), 40, 6) in
    record_case(write_cmd(write_valid_n(s40, 20), 10, 255, 1, 0, 0), 41, 6);

fn tally_step(s: ints, i: int, total: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = w(s, 1, np) in
    w(s1, 2, nf);

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(w(s, 1, 0), 2, 0) in
    let s1 = iterate(tally_step, total, s0, total) in
    let p = r(s1, 1) in
    let f = r(s1, 2) in
    let all_ok = (total >= 40 && p == total && f == 0) ? 1 : 0 in
    let s2 = w(s1, 0, total) in
    let s3 = w(s2, 3, 0) in
    let s4 = w(s3, 4, 1) in
    let s5 = w(s4, 5, 4) in
    let s6 = w(s5, 6, all_ok) in
    w(s6, 7, 1);

fn run_main(s: ints) -> ints =
    let s1 = __l_0_13(s) in
    let s2 = __l_14_26(s1) in
    let s3 = __l_27_41(s2) in
    finalize_summary(s3, 42);

fn main(s: ints) -> ints = run_main(s);
