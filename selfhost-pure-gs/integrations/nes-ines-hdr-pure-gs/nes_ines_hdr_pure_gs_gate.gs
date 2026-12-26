// Standalone Pure-GS zero-libc iNES / NES 2.0 16-byte ROM header guard gate
// Strict linear s:ints discipline; no recursion; no nested iterate; no 'record' keyword.
// Summary magic: 1229866323 (0x494E4553, "INES")

fn __parse_nes(s: ints) -> ints =
  let tlen = ints_get(s, 16, 0) in
  let b0 = ints_get(s, 0, 0) in
  let b1 = ints_get(s, 1, 0) in
  let b2 = ints_get(s, 2, 0) in
  let b3 = ints_get(s, 3, 0) in
  let b4 = ints_get(s, 4, 0) in
  let b5 = ints_get(s, 5, 0) in
  let f6 = ints_get(s, 6, 0) in
  let f7 = ints_get(s, 7, 0) in
  let b8 = ints_get(s, 8, 0) in
  let b9 = ints_get(s, 9, 0) in
  let b12 = ints_get(s, 12, 0) in
  let b13 = ints_get(s, 13, 0) in
  let b14 = ints_get(s, 14, 0) in
  let b15 = ints_get(s, 15, 0) in
  let mg_ok = (tlen >= 16) && (b0 == 78) && (b1 == 69) && (b2 == 83) && (b3 == 26) in
  let f7_fmt = f7 & 12 in
  let fmt = (f7_fmt == 0) ? 1 : ((f7_fmt == 8) ? 2 : 0) in
  let fmt_ok = (fmt == 1) || (fmt == 2) in
  let prg_msb = (fmt == 2) ? (b9 & 15) : 0 in
  let chr_msb = (fmt == 2) ? ((b9 >> 4) & 15) : 0 in
  let exp_bad = (fmt == 2) && ((prg_msb == 15) || (chr_msb == 15)) in
  let prg_16k = b4 + prg_msb * 256 in
  let chr_8k = b5 + chr_msb * 256 in
  let prg_ok = (!exp_bad) && (prg_16k > 0) && (prg_16k <= 64) in
  let chr_ok = (!exp_bad) && (chr_8k <= 64) in
  let trainer = ((f6 & 4) == 4) ? 1 : 0 in
  let tr_bytes = (trainer == 1) ? 512 : 0 in
  let exp_len = 16 + tr_bytes + prg_16k * 16384 + chr_8k * 8192 in
  let size_ok = prg_ok && chr_ok && (exp_len == tlen) in
  let pad_ok = (fmt == 2) || ((b12 == 0) && (b13 == 0) && (b14 == 0) && (b15 == 0)) in
  let map_lo = (f6 >> 4) & 15 in
  let map_hi = f7 & 240 in
  let map_ext = (fmt == 2) ? ((b8 & 15) * 256) : 0 in
  let mapper = map_ext + map_hi + map_lo in
  let four_scr = ((f6 & 8) == 8) ? 1 : 0 in
  let mir_v = ((f6 & 1) == 1) ? 1 : 0 in
  let mir_mode = (four_scr == 1) ? 2 : mir_v in
  let err = (!mg_ok || !fmt_ok) ? 1 : ((!size_ok) ? 2 : ((!pad_ok) ? 3 : 0)) in
  let s1 = ints_set(s, 1000, err) in
  let s2 = ints_set(s1, 1001, fmt) in
  let s3 = ints_set(s2, 1002, mapper) in
  let s4 = ints_set(s3, 1003, prg_16k) in
  let s5 = ints_set(s4, 1004, chr_8k) in
  let s6 = ints_set(s5, 1005, trainer) in
  let s7 = ints_set(s6, 1006, exp_len) in
  ints_set(s7, 1007, mir_mode);

fn __clear16(s: ints) -> ints =
  let s1 = ints_set(s, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  let s5 = ints_set(s4, 4, 0) in
  let s6 = ints_set(s5, 5, 0) in
  let s7 = ints_set(s6, 6, 0) in
  let s8 = ints_set(s7, 7, 0) in
  let s9 = ints_set(s8, 8, 0) in
  let s10 = ints_set(s9, 9, 0) in
  let s11 = ints_set(s10, 10, 0) in
  let s12 = ints_set(s11, 11, 0) in
  let s13 = ints_set(s12, 12, 0) in
  let s14 = ints_set(s13, 13, 0) in
  let s15 = ints_set(s14, 14, 0) in
  let s16 = ints_set(s15, 15, 0) in
  ints_set(s16, 16, 0);

fn __load_t00(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t00(s: ints) -> ints =
  let s1 = __load_t00(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7944, pass);

fn __load_t01(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 16400);
fn __run_t01(s: ints) -> ints =
  let s1 = __load_t01(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7945, pass);

fn __load_t02(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 4) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 41488);
fn __run_t02(s: ints) -> ints =
  let s1 = __load_t02(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7946, pass);

fn __load_t03(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 3) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t03(s: ints) -> ints =
  let s1 = __load_t03(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7947, pass);

fn __load_t04(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 8) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t04(s: ints) -> ints =
  let s1 = __load_t04(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7948, pass);

fn __load_t05(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 9) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t05(s: ints) -> ints =
  let s1 = __load_t05(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7949, pass);

fn __load_t06(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 8) in
  let h5 = ints_set(h4, 5, 16) in
  let h6 = ints_set(h5, 6, 64) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 262160);
fn __run_t06(s: ints) -> ints =
  let s1 = __load_t06(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 4) ? 1 : 0 in
  ints_set(s2, 7950, pass);

fn __load_t07(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 64) in
  let h5 = ints_set(h4, 5, 64) in
  let h6 = ints_set(h5, 6, 240) in
  let h7 = ints_set(h6, 7, 240) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 1572880);
fn __run_t07(s: ints) -> ints =
  let s1 = __load_t07(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 1 && mp == 255) ? 1 : 0 in
  ints_set(s2, 7951, pass);

fn __load_t08(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 4) in
  let h5 = ints_set(h4, 5, 2) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 81936);
fn __run_t08(s: ints) -> ints =
  let s1 = __load_t08(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 2 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7952, pass);

fn __load_t09(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 4) in
  let h5 = ints_set(h4, 5, 2) in
  let h6 = ints_set(h5, 6, 4) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 82448);
fn __run_t09(s: ints) -> ints =
  let s1 = __load_t09(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 2 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7953, pass);

fn __load_t10(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 176) in
  let h7 = ints_set(h6, 7, 168) in
  let h8 = ints_set(h7, 8, 1) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t10(s: ints) -> ints =
  let s1 = __load_t10(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 2 && mp == 427) ? 1 : 0 in
  ints_set(s2, 7954, pass);

fn __load_t11(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 16) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 48) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 1) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t11(s: ints) -> ints =
  let s1 = __load_t11(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 2 && mp == 1) ? 1 : 0 in
  ints_set(s2, 7955, pass);

fn __load_t12(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 1) in
  let h14 = ints_set(h13, 14, 2) in
  let h15 = ints_set(h14, 15, 3) in
  ints_set(h15, 16, 32784);
fn __run_t12(s: ints) -> ints =
  let s1 = __load_t12(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 2 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7956, pass);

fn __load_t13(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 9) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 2) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 24592);
fn __run_t13(s: ints) -> ints =
  let s1 = __load_t13(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err == 0 && fmt == 2 && mp == 0) ? 1 : 0 in
  ints_set(s2, 7957, pass);

fn __load_t14(s: ints) -> ints =
  let s0 = __clear16(s) in
  ints_set(s0, 16, 0);
fn __run_t14(s: ints) -> ints =
  let s1 = __load_t14(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7958, pass);

fn __load_t15(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 0) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  ints_set(h14, 16, 15);
fn __run_t15(s: ints) -> ints =
  let s1 = __load_t15(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7959, pass);

fn __load_t16(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  ints_set(h0, 16, 1);
fn __run_t16(s: ints) -> ints =
  let s1 = __load_t16(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7960, pass);

fn __load_t17(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 77) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t17(s: ints) -> ints =
  let s1 = __load_t17(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7961, pass);

fn __load_t18(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 88) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t18(s: ints) -> ints =
  let s1 = __load_t18(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7962, pass);

fn __load_t19(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 88) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t19(s: ints) -> ints =
  let s1 = __load_t19(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7963, pass);

fn __load_t20(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 0) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t20(s: ints) -> ints =
  let s1 = __load_t20(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7964, pass);

fn __load_t21(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 27) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t21(s: ints) -> ints =
  let s1 = __load_t21(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7965, pass);

fn __load_t22(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 4) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t22(s: ints) -> ints =
  let s1 = __load_t22(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7966, pass);

fn __load_t23(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 12) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t23(s: ints) -> ints =
  let s1 = __load_t23(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7967, pass);

fn __load_t24(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 0) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 8208);
fn __run_t24(s: ints) -> ints =
  let s1 = __load_t24(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7968, pass);

fn __load_t25(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 0) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 8208);
fn __run_t25(s: ints) -> ints =
  let s1 = __load_t25(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7969, pass);

fn __load_t26(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 65) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 1064976);
fn __run_t26(s: ints) -> ints =
  let s1 = __load_t26(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7970, pass);

fn __load_t27(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 255) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 4177936);
fn __run_t27(s: ints) -> ints =
  let s1 = __load_t27(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7971, pass);

fn __load_t28(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 65) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 548880);
fn __run_t28(s: ints) -> ints =
  let s1 = __load_t28(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7972, pass);

fn __load_t29(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 255) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 2105360);
fn __run_t29(s: ints) -> ints =
  let s1 = __load_t29(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7973, pass);

fn __load_t30(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 1) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 16400);
fn __run_t30(s: ints) -> ints =
  let s1 = __load_t30(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7974, pass);

fn __load_t31(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 16) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 16400);
fn __run_t31(s: ints) -> ints =
  let s1 = __load_t31(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7975, pass);

fn __load_t32(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 15) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 16400);
fn __run_t32(s: ints) -> ints =
  let s1 = __load_t32(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7976, pass);

fn __load_t33(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 8) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 240) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 16400);
fn __run_t33(s: ints) -> ints =
  let s1 = __load_t33(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7977, pass);

fn __load_t34(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40975);
fn __run_t34(s: ints) -> ints =
  let s1 = __load_t34(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7978, pass);

fn __load_t35(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40977);
fn __run_t35(s: ints) -> ints =
  let s1 = __load_t35(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7979, pass);

fn __load_t36(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 4) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t36(s: ints) -> ints =
  let s1 = __load_t36(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7980, pass);

fn __load_t37(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 41488);
fn __run_t37(s: ints) -> ints =
  let s1 = __load_t37(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7981, pass);

fn __load_t38(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 1) in
  let h5 = ints_set(h4, 5, 0) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 16);
fn __run_t38(s: ints) -> ints =
  let s1 = __load_t38(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7982, pass);

fn __load_t39(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 1) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t39(s: ints) -> ints =
  let s1 = __load_t39(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7983, pass);

fn __load_t40(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 2) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t40(s: ints) -> ints =
  let s1 = __load_t40(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7984, pass);

fn __load_t41(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 4) in
  let h15 = ints_set(h14, 15, 0) in
  ints_set(h15, 16, 40976);
fn __run_t41(s: ints) -> ints =
  let s1 = __load_t41(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7985, pass);

fn __load_t42(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 0) in
  let h13 = ints_set(h12, 13, 0) in
  let h14 = ints_set(h13, 14, 0) in
  let h15 = ints_set(h14, 15, 8) in
  ints_set(h15, 16, 40976);
fn __run_t42(s: ints) -> ints =
  let s1 = __load_t42(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7986, pass);

fn __load_t43(s: ints) -> ints =
  let s0 = __clear16(s) in
  let h0 = ints_set(s0, 0, 78) in
  let h1 = ints_set(h0, 1, 69) in
  let h2 = ints_set(h1, 2, 83) in
  let h3 = ints_set(h2, 3, 26) in
  let h4 = ints_set(h3, 4, 2) in
  let h5 = ints_set(h4, 5, 1) in
  let h6 = ints_set(h5, 6, 0) in
  let h7 = ints_set(h6, 7, 0) in
  let h8 = ints_set(h7, 8, 0) in
  let h9 = ints_set(h8, 9, 0) in
  let h10 = ints_set(h9, 10, 0) in
  let h11 = ints_set(h10, 11, 0) in
  let h12 = ints_set(h11, 12, 255) in
  let h13 = ints_set(h12, 13, 255) in
  let h14 = ints_set(h13, 14, 255) in
  let h15 = ints_set(h14, 15, 255) in
  ints_set(h15, 16, 40976);
fn __run_t43(s: ints) -> ints =
  let s1 = __load_t43(s) in
  let s2 = __parse_nes(s1) in
  let err = ints_get(s2, 1000, 0) in
  let fmt = ints_get(s2, 1001, 0) in
  let mp = ints_get(s2, 1002, 0) in
  let pass = (err != 0) ? 1 : 0 in
  ints_set(s2, 7987, pass);

fn __rg_0(s: ints) -> ints =
  let s1 = __run_t00(s) in
  let s2 = __run_t01(s1) in
  let s3 = __run_t02(s2) in
  let s4 = __run_t03(s3) in
  let s5 = __run_t04(s4) in
  let s6 = __run_t05(s5) in
  let s7 = __run_t06(s6) in
  __run_t07(s7);
fn __rg_1(s: ints) -> ints =
  let s1 = __run_t08(s) in
  let s2 = __run_t09(s1) in
  let s3 = __run_t10(s2) in
  let s4 = __run_t11(s3) in
  let s5 = __run_t12(s4) in
  let s6 = __run_t13(s5) in
  let s7 = __run_t14(s6) in
  __run_t15(s7);
fn __rg_2(s: ints) -> ints =
  let s1 = __run_t16(s) in
  let s2 = __run_t17(s1) in
  let s3 = __run_t18(s2) in
  let s4 = __run_t19(s3) in
  let s5 = __run_t20(s4) in
  let s6 = __run_t21(s5) in
  let s7 = __run_t22(s6) in
  __run_t23(s7);
fn __rg_3(s: ints) -> ints =
  let s1 = __run_t24(s) in
  let s2 = __run_t25(s1) in
  let s3 = __run_t26(s2) in
  let s4 = __run_t27(s3) in
  let s5 = __run_t28(s4) in
  let s6 = __run_t29(s5) in
  let s7 = __run_t30(s6) in
  __run_t31(s7);
fn __rg_4(s: ints) -> ints =
  let s1 = __run_t32(s) in
  let s2 = __run_t33(s1) in
  let s3 = __run_t34(s2) in
  let s4 = __run_t35(s3) in
  let s5 = __run_t36(s4) in
  let s6 = __run_t37(s5) in
  let s7 = __run_t38(s6) in
  __run_t39(s7);
fn __rg_5(s: ints) -> ints =
  let s1 = __run_t40(s) in
  let s2 = __run_t41(s1) in
  let s3 = __run_t42(s2) in
  __run_t43(s3);

fn __write_summary(s: ints) -> ints =
  let pc = ints_get(s, 7944, 0) + ints_get(s, 7945, 0) + ints_get(s, 7946, 0) + ints_get(s, 7947, 0) + ints_get(s, 7948, 0) + ints_get(s, 7949, 0) + ints_get(s, 7950, 0) + ints_get(s, 7951, 0) + ints_get(s, 7952, 0) + ints_get(s, 7953, 0) + ints_get(s, 7954, 0) + ints_get(s, 7955, 0) + ints_get(s, 7956, 0) + ints_get(s, 7957, 0) + ints_get(s, 7958, 0) + ints_get(s, 7959, 0) + ints_get(s, 7960, 0) + ints_get(s, 7961, 0) + ints_get(s, 7962, 0) + ints_get(s, 7963, 0) + ints_get(s, 7964, 0) + ints_get(s, 7965, 0) + ints_get(s, 7966, 0) + ints_get(s, 7967, 0) + ints_get(s, 7968, 0) + ints_get(s, 7969, 0) + ints_get(s, 7970, 0) + ints_get(s, 7971, 0) + ints_get(s, 7972, 0) + ints_get(s, 7973, 0) + ints_get(s, 7974, 0) + ints_get(s, 7975, 0) + ints_get(s, 7976, 0) + ints_get(s, 7977, 0) + ints_get(s, 7978, 0) + ints_get(s, 7979, 0) + ints_get(s, 7980, 0) + ints_get(s, 7981, 0) + ints_get(s, 7982, 0) + ints_get(s, 7983, 0) + ints_get(s, 7984, 0) + ints_get(s, 7985, 0) + ints_get(s, 7986, 0) + ints_get(s, 7987, 0) in
  let hc = ints_get(s, 7944, 0) + ints_get(s, 7945, 0) + ints_get(s, 7952, 0) + ints_get(s, 7958, 0) + ints_get(s, 7959, 0) + ints_get(s, 7960, 0) + ints_get(s, 7961, 0) + ints_get(s, 7962, 0) + ints_get(s, 7963, 0) + ints_get(s, 7964, 0) + ints_get(s, 7965, 0) + ints_get(s, 7966, 0) + ints_get(s, 7967, 0) in
  let gc = ints_get(s, 7946, 0) + ints_get(s, 7947, 0) + ints_get(s, 7948, 0) + ints_get(s, 7949, 0) + ints_get(s, 7953, 0) + ints_get(s, 7957, 0) + ints_get(s, 7968, 0) + ints_get(s, 7969, 0) + ints_get(s, 7970, 0) + ints_get(s, 7971, 0) + ints_get(s, 7972, 0) + ints_get(s, 7973, 0) + ints_get(s, 7974, 0) + ints_get(s, 7975, 0) + ints_get(s, 7976, 0) + ints_get(s, 7977, 0) + ints_get(s, 7978, 0) + ints_get(s, 7979, 0) + ints_get(s, 7980, 0) + ints_get(s, 7981, 0) + ints_get(s, 7982, 0) in
  let sc = ints_get(s, 7950, 0) + ints_get(s, 7951, 0) + ints_get(s, 7954, 0) + ints_get(s, 7955, 0) + ints_get(s, 7956, 0) + ints_get(s, 7983, 0) + ints_get(s, 7984, 0) + ints_get(s, 7985, 0) + ints_get(s, 7986, 0) + ints_get(s, 7987, 0) in
  let hdr_ok = (hc == 13) ? 1 : 0 in
  let geom_ok = (gc == 21) ? 1 : 0 in
  let sec_ok = (sc == 10) ? 1 : 0 in
  let ov = (pc == 44) ? 1 : 0 in
  let s1 = ints_set(s, 7936, 1229866323) in
  let s2 = ints_set(s1, 7937, ov) in
  let s3 = ints_set(s2, 7938, pc) in
  let s4 = ints_set(s3, 7939, 44) in
  let s5 = ints_set(s4, 7940, hdr_ok) in
  let s6 = ints_set(s5, 7941, geom_ok) in
  let s7 = ints_set(s6, 7942, sec_ok) in
  ints_set(s7, 7943, 1);

fn main(s: ints) -> ints =
  let s1 = __rg_0(s) in
  let s2 = __rg_1(s1) in
  let s3 = __rg_2(s2) in
  let s4 = __rg_3(s3) in
  let s5 = __rg_4(s4) in
  let s6 = __rg_5(s5) in
  __write_summary(s6);
