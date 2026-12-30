/// gs_atomic_selfhost_lineage.gs — Pure zero-libc atomic self-host lineage verifier (GS-ATOMIC-SELFHOST-LINEAGE, 298510).
/// Verifies a GSLIN1 line-oriented lineage manifest covering src/selfhost/, bootstrap/stages/,
/// bootstrap/gs-seed.x86_64.elf*, and selfhost-pure-gs/runtime/gs_launcher_p2.gs.
/// Usage: gs_atomic_selfhost_lineage --verify <manifest> [--root=<dir>]
/// Exit codes: 0=PASS, 1=FAIL (missing/size/hash/bad manifest), 2=usage error.
/// Arena layout (524288 B mmap):
///   0..255        : u64 state slots
///                   0:out_len, 8:man_len, 16:man_pos, 24:files, 32:total_bytes,
///                   40:fd, 48:file_bytes, 56:hash, 64:exp_size, 72:exp_hash,
///                   80:rel_len, 88:fail_code, 96:done, 104:root_len, 112:tmp_len, 120:chunk_n
///   512..1023     : root path (NUL-terminated)
///   1024..1535    : manifest path (NUL-terminated)
///   1536..2047    : current relative path (NUL-terminated)
///   2048..3071    : joined full path (<root>/<relpath>, NUL-terminated)
///   4096..8191    : output message buffer (4 KiB)
///   8192..73727   : streaming file read buffer (64 KiB)
///   73728..204799 : manifest content buffer (128 KiB)

/// Read one unsigned byte from arena[off] using aligned 8-byte load.
effect(mmap) fn ln_rd8(b: int, off: int) -> int =
  (buf_u64(b, off & (0 - 8)) >> ((off & 7) * 8)) & 255;

/// Overwrite one byte at arena[off] via masked 8-byte read-modify-write.
effect(mmap) fn ln_wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) * 8 in
  let m = (0 - 1) ^ (255 << sh) in
  let _s = buf_set_u64(b, a, (buf_u64(b, a) & m) | ((val & 255) << sh)) in
  b;

/// Read a 64-bit integer from aligned arena[off].
effect(mmap) fn ln_l64(b: int, off: int) -> int = buf_u64(b, off);

/// Write a 64-bit integer to aligned arena[off].
effect(mmap) fn ln_s64(b: int, off: int, val: int) -> int =
  let _s = buf_set_u64(b, off, val) in
  b;

/// Append one byte to output buffer (cursor at slot 0).
effect(mmap) fn ln_out_ch(b: int, ch: int) -> int =
  let n = ln_l64(b, 0) in
  n >= 4090 ? b :
    (let _w = ln_wr8(b, 4096 + n, ch) in
     ln_s64(b, 0, n + 1));

/// Return ASCII hex digit value (0..15) or -1 if invalid.
fn ln_hex_val(c: int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
  ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

/// Return lowercase ASCII hex character for nibble 0..15.
fn ln_hex_ch(n: int) -> int = n < 10 ? (48 + n) : (87 + n);

/// Append decimal representation of one digit recursion step into output buffer.
effect(mmap) fn ln_dec_step(b: int, i: int) -> int =
  let started = ln_l64(b, 128) in
  let div = ln_l64(b, 136) in
  let rem = ln_l64(b, 144) in
  div == 0 ? b :
    (let d = rem / div in
     let nr = rem - d * div in
     let _nr = ln_s64(b, 144, nr) in
     let _nd = ln_s64(b, 136, div / 10) in
     (d != 0 || started != 0 || div == 1) ?
       (let _st = ln_s64(b, 128, 1) in ln_out_ch(b, 48 + d)) : b);

/// Append non-negative decimal integer val to output buffer.
effect(mmap) fn ln_out_dec(b: int, val: int) -> int =
  let _st = ln_s64(b, 128, 0) in
  let _dv = ln_s64(b, 136, 1000000000000000) in
  let _rm = ln_s64(b, 144, val) in
  iterate(ln_dec_step, 16, b);

/// Append one nibble of 64-bit hex value to output buffer.
effect(mmap) fn ln_hex_step(b: int, i: int) -> int =
  let v = ln_l64(b, 152) in
  let sh = (15 - i) * 4 in
  ln_out_ch(b, ln_hex_ch((v >> sh) & 15));

/// Append 16-char lowercase hex representation of 64-bit integer to output buffer.
effect(mmap) fn ln_out_hex64(b: int, val: int) -> int =
  let _v = ln_s64(b, 152, val) in
  iterate(ln_hex_step, 16, b);

/// Append NUL-terminated relative path from arena[1536] to output buffer.
effect(mmap) fn ln_out_rel_step(b: int, i: int) -> int =
  let rl = ln_l64(b, 80) in
  i >= rl ? b : ln_out_ch(b, ln_rd8(b, 1536 + i));

/// Append pass prefix to output buffer.
effect(mmap) fn ln_out_pass_prefix(b: int) -> int =
  let _0 = ln_out_ch(b, 76) in
  let _1 = ln_out_ch(b, 73) in
  let _2 = ln_out_ch(b, 78) in
  let _3 = ln_out_ch(b, 69) in
  let _4 = ln_out_ch(b, 65) in
  let _5 = ln_out_ch(b, 71) in
  let _6 = ln_out_ch(b, 69) in
  let _7 = ln_out_ch(b, 95) in
  let _8 = ln_out_ch(b, 86) in
  let _9 = ln_out_ch(b, 69) in
  let _10 = ln_out_ch(b, 82) in
  let _11 = ln_out_ch(b, 73) in
  let _12 = ln_out_ch(b, 70) in
  let _13 = ln_out_ch(b, 89) in
  let _14 = ln_out_ch(b, 61) in
  let _15 = ln_out_ch(b, 80) in
  let _16 = ln_out_ch(b, 65) in
  let _17 = ln_out_ch(b, 83) in
  let _18 = ln_out_ch(b, 83) in
  let _19 = ln_out_ch(b, 32) in
  let _20 = ln_out_ch(b, 102) in
  let _21 = ln_out_ch(b, 105) in
  let _22 = ln_out_ch(b, 108) in
  let _23 = ln_out_ch(b, 101) in
  let _24 = ln_out_ch(b, 115) in
  ln_out_ch(b, 61);

/// Append bytes keyword to output buffer.
effect(mmap) fn ln_out_bytes_kw(b: int) -> int =
  let _0 = ln_out_ch(b, 32) in
  let _1 = ln_out_ch(b, 98) in
  let _2 = ln_out_ch(b, 121) in
  let _3 = ln_out_ch(b, 116) in
  let _4 = ln_out_ch(b, 101) in
  let _5 = ln_out_ch(b, 115) in
  ln_out_ch(b, 61);

/// Append OPEN_FAIL prefix.
effect(mmap) fn ln_out_fail_open(b: int) -> int =
  let _0 = ln_out_ch(b, 76) in
  let _1 = ln_out_ch(b, 73) in
  let _2 = ln_out_ch(b, 78) in
  let _3 = ln_out_ch(b, 69) in
  let _4 = ln_out_ch(b, 65) in
  let _5 = ln_out_ch(b, 71) in
  let _6 = ln_out_ch(b, 69) in
  let _7 = ln_out_ch(b, 95) in
  let _8 = ln_out_ch(b, 86) in
  let _9 = ln_out_ch(b, 69) in
  let _10 = ln_out_ch(b, 82) in
  let _11 = ln_out_ch(b, 73) in
  let _12 = ln_out_ch(b, 70) in
  let _13 = ln_out_ch(b, 89) in
  let _14 = ln_out_ch(b, 61) in
  let _15 = ln_out_ch(b, 70) in
  let _16 = ln_out_ch(b, 65) in
  let _17 = ln_out_ch(b, 73) in
  let _18 = ln_out_ch(b, 76) in
  let _19 = ln_out_ch(b, 32) in
  let _20 = ln_out_ch(b, 114) in
  let _21 = ln_out_ch(b, 101) in
  let _22 = ln_out_ch(b, 97) in
  let _23 = ln_out_ch(b, 115) in
  let _24 = ln_out_ch(b, 111) in
  let _25 = ln_out_ch(b, 110) in
  let _26 = ln_out_ch(b, 61) in
  let _27 = ln_out_ch(b, 79) in
  let _28 = ln_out_ch(b, 80) in
  let _29 = ln_out_ch(b, 69) in
  let _30 = ln_out_ch(b, 78) in
  let _31 = ln_out_ch(b, 95) in
  let _32 = ln_out_ch(b, 70) in
  let _33 = ln_out_ch(b, 65) in
  let _34 = ln_out_ch(b, 73) in
  let _35 = ln_out_ch(b, 76) in
  let _36 = ln_out_ch(b, 32) in
  let _37 = ln_out_ch(b, 112) in
  let _38 = ln_out_ch(b, 97) in
  let _39 = ln_out_ch(b, 116) in
  let _40 = ln_out_ch(b, 104) in
  ln_out_ch(b, 61);

/// Append SIZE_DRIFT prefix.
effect(mmap) fn ln_out_fail_size(b: int) -> int =
  let _0 = ln_out_ch(b, 76) in
  let _1 = ln_out_ch(b, 73) in
  let _2 = ln_out_ch(b, 78) in
  let _3 = ln_out_ch(b, 69) in
  let _4 = ln_out_ch(b, 65) in
  let _5 = ln_out_ch(b, 71) in
  let _6 = ln_out_ch(b, 69) in
  let _7 = ln_out_ch(b, 95) in
  let _8 = ln_out_ch(b, 86) in
  let _9 = ln_out_ch(b, 69) in
  let _10 = ln_out_ch(b, 82) in
  let _11 = ln_out_ch(b, 73) in
  let _12 = ln_out_ch(b, 70) in
  let _13 = ln_out_ch(b, 89) in
  let _14 = ln_out_ch(b, 61) in
  let _15 = ln_out_ch(b, 70) in
  let _16 = ln_out_ch(b, 65) in
  let _17 = ln_out_ch(b, 73) in
  let _18 = ln_out_ch(b, 76) in
  let _19 = ln_out_ch(b, 32) in
  let _20 = ln_out_ch(b, 114) in
  let _21 = ln_out_ch(b, 101) in
  let _22 = ln_out_ch(b, 97) in
  let _23 = ln_out_ch(b, 115) in
  let _24 = ln_out_ch(b, 111) in
  let _25 = ln_out_ch(b, 110) in
  let _26 = ln_out_ch(b, 61) in
  let _27 = ln_out_ch(b, 83) in
  let _28 = ln_out_ch(b, 73) in
  let _29 = ln_out_ch(b, 90) in
  let _30 = ln_out_ch(b, 69) in
  let _31 = ln_out_ch(b, 95) in
  let _32 = ln_out_ch(b, 68) in
  let _33 = ln_out_ch(b, 82) in
  let _34 = ln_out_ch(b, 73) in
  let _35 = ln_out_ch(b, 70) in
  let _36 = ln_out_ch(b, 84) in
  let _37 = ln_out_ch(b, 32) in
  let _38 = ln_out_ch(b, 112) in
  let _39 = ln_out_ch(b, 97) in
  let _40 = ln_out_ch(b, 116) in
  let _41 = ln_out_ch(b, 104) in
  ln_out_ch(b, 61);

/// Append HASH_DRIFT prefix.
effect(mmap) fn ln_out_fail_hash(b: int) -> int =
  let _0 = ln_out_ch(b, 76) in
  let _1 = ln_out_ch(b, 73) in
  let _2 = ln_out_ch(b, 78) in
  let _3 = ln_out_ch(b, 69) in
  let _4 = ln_out_ch(b, 65) in
  let _5 = ln_out_ch(b, 71) in
  let _6 = ln_out_ch(b, 69) in
  let _7 = ln_out_ch(b, 95) in
  let _8 = ln_out_ch(b, 86) in
  let _9 = ln_out_ch(b, 69) in
  let _10 = ln_out_ch(b, 82) in
  let _11 = ln_out_ch(b, 73) in
  let _12 = ln_out_ch(b, 70) in
  let _13 = ln_out_ch(b, 89) in
  let _14 = ln_out_ch(b, 61) in
  let _15 = ln_out_ch(b, 70) in
  let _16 = ln_out_ch(b, 65) in
  let _17 = ln_out_ch(b, 73) in
  let _18 = ln_out_ch(b, 76) in
  let _19 = ln_out_ch(b, 32) in
  let _20 = ln_out_ch(b, 114) in
  let _21 = ln_out_ch(b, 101) in
  let _22 = ln_out_ch(b, 97) in
  let _23 = ln_out_ch(b, 115) in
  let _24 = ln_out_ch(b, 111) in
  let _25 = ln_out_ch(b, 110) in
  let _26 = ln_out_ch(b, 61) in
  let _27 = ln_out_ch(b, 72) in
  let _28 = ln_out_ch(b, 65) in
  let _29 = ln_out_ch(b, 83) in
  let _30 = ln_out_ch(b, 72) in
  let _31 = ln_out_ch(b, 95) in
  let _32 = ln_out_ch(b, 68) in
  let _33 = ln_out_ch(b, 82) in
  let _34 = ln_out_ch(b, 73) in
  let _35 = ln_out_ch(b, 70) in
  let _36 = ln_out_ch(b, 84) in
  let _37 = ln_out_ch(b, 32) in
  let _38 = ln_out_ch(b, 112) in
  let _39 = ln_out_ch(b, 97) in
  let _40 = ln_out_ch(b, 116) in
  let _41 = ln_out_ch(b, 104) in
  ln_out_ch(b, 61);

/// Append actionable recovery hint.
effect(mmap) fn ln_out_hint_regen(b: int) -> int =
  let _0 = ln_out_ch(b, 32) in
  let _1 = ln_out_ch(b, 104) in
  let _2 = ln_out_ch(b, 105) in
  let _3 = ln_out_ch(b, 110) in
  let _4 = ln_out_ch(b, 116) in
  let _5 = ln_out_ch(b, 61) in
  let _6 = ln_out_ch(b, 114) in
  let _7 = ln_out_ch(b, 101) in
  let _8 = ln_out_ch(b, 115) in
  let _9 = ln_out_ch(b, 116) in
  let _10 = ln_out_ch(b, 111) in
  let _11 = ln_out_ch(b, 114) in
  let _12 = ln_out_ch(b, 101) in
  let _13 = ln_out_ch(b, 95) in
  let _14 = ln_out_ch(b, 102) in
  let _15 = ln_out_ch(b, 105) in
  let _16 = ln_out_ch(b, 108) in
  let _17 = ln_out_ch(b, 101) in
  let _18 = ln_out_ch(b, 95) in
  let _19 = ln_out_ch(b, 111) in
  let _20 = ln_out_ch(b, 114) in
  let _21 = ln_out_ch(b, 95) in
  let _22 = ln_out_ch(b, 114) in
  let _23 = ln_out_ch(b, 101) in
  let _24 = ln_out_ch(b, 103) in
  let _25 = ln_out_ch(b, 101) in
  let _26 = ln_out_ch(b, 110) in
  let _27 = ln_out_ch(b, 101) in
  let _28 = ln_out_ch(b, 114) in
  let _29 = ln_out_ch(b, 97) in
  let _30 = ln_out_ch(b, 116) in
  let _31 = ln_out_ch(b, 101) in
  let _32 = ln_out_ch(b, 95) in
  let _33 = ln_out_ch(b, 108) in
  let _34 = ln_out_ch(b, 105) in
  let _35 = ln_out_ch(b, 110) in
  let _36 = ln_out_ch(b, 101) in
  let _37 = ln_out_ch(b, 97) in
  let _38 = ln_out_ch(b, 103) in
  let _39 = ln_out_ch(b, 101) in
  let _40 = ln_out_ch(b, 95) in
  let _41 = ln_out_ch(b, 109) in
  let _42 = ln_out_ch(b, 97) in
  let _43 = ln_out_ch(b, 110) in
  let _44 = ln_out_ch(b, 105) in
  let _45 = ln_out_ch(b, 102) in
  let _46 = ln_out_ch(b, 101) in
  let _47 = ln_out_ch(b, 115) in
  let _48 = ln_out_ch(b, 116) in
  ln_out_ch(b, 10);

/// Append BAD_MANIFEST diagnostic.
effect(mmap) fn ln_out_bad_man(b: int) -> int =
  let _0 = ln_out_ch(b, 76) in
  let _1 = ln_out_ch(b, 73) in
  let _2 = ln_out_ch(b, 78) in
  let _3 = ln_out_ch(b, 69) in
  let _4 = ln_out_ch(b, 65) in
  let _5 = ln_out_ch(b, 71) in
  let _6 = ln_out_ch(b, 69) in
  let _7 = ln_out_ch(b, 95) in
  let _8 = ln_out_ch(b, 86) in
  let _9 = ln_out_ch(b, 69) in
  let _10 = ln_out_ch(b, 82) in
  let _11 = ln_out_ch(b, 73) in
  let _12 = ln_out_ch(b, 70) in
  let _13 = ln_out_ch(b, 89) in
  let _14 = ln_out_ch(b, 61) in
  let _15 = ln_out_ch(b, 70) in
  let _16 = ln_out_ch(b, 65) in
  let _17 = ln_out_ch(b, 73) in
  let _18 = ln_out_ch(b, 76) in
  let _19 = ln_out_ch(b, 32) in
  let _20 = ln_out_ch(b, 114) in
  let _21 = ln_out_ch(b, 101) in
  let _22 = ln_out_ch(b, 97) in
  let _23 = ln_out_ch(b, 115) in
  let _24 = ln_out_ch(b, 111) in
  let _25 = ln_out_ch(b, 110) in
  let _26 = ln_out_ch(b, 61) in
  let _27 = ln_out_ch(b, 66) in
  let _28 = ln_out_ch(b, 65) in
  let _29 = ln_out_ch(b, 68) in
  let _30 = ln_out_ch(b, 95) in
  let _31 = ln_out_ch(b, 77) in
  let _32 = ln_out_ch(b, 65) in
  let _33 = ln_out_ch(b, 78) in
  let _34 = ln_out_ch(b, 73) in
  let _35 = ln_out_ch(b, 70) in
  let _36 = ln_out_ch(b, 69) in
  let _37 = ln_out_ch(b, 83) in
  let _38 = ln_out_ch(b, 84) in
  let _39 = ln_out_ch(b, 32) in
  let _40 = ln_out_ch(b, 104) in
  let _41 = ln_out_ch(b, 105) in
  let _42 = ln_out_ch(b, 110) in
  let _43 = ln_out_ch(b, 116) in
  let _44 = ln_out_ch(b, 61) in
  let _45 = ln_out_ch(b, 101) in
  let _46 = ln_out_ch(b, 120) in
  let _47 = ln_out_ch(b, 112) in
  let _48 = ln_out_ch(b, 101) in
  let _49 = ln_out_ch(b, 99) in
  let _50 = ln_out_ch(b, 116) in
  let _51 = ln_out_ch(b, 101) in
  let _52 = ln_out_ch(b, 100) in
  let _53 = ln_out_ch(b, 95) in
  let _54 = ln_out_ch(b, 71) in
  let _55 = ln_out_ch(b, 83) in
  let _56 = ln_out_ch(b, 76) in
  let _57 = ln_out_ch(b, 73) in
  let _58 = ln_out_ch(b, 78) in
  let _59 = ln_out_ch(b, 49) in
  let _60 = ln_out_ch(b, 95) in
  let _61 = ln_out_ch(b, 104) in
  let _62 = ln_out_ch(b, 101) in
  let _63 = ln_out_ch(b, 97) in
  let _64 = ln_out_ch(b, 100) in
  let _65 = ln_out_ch(b, 101) in
  let _66 = ln_out_ch(b, 114) in
  let _67 = ln_out_ch(b, 95) in
  let _68 = ln_out_ch(b, 97) in
  let _69 = ln_out_ch(b, 110) in
  let _70 = ln_out_ch(b, 100) in
  let _71 = ln_out_ch(b, 95) in
  let _72 = ln_out_ch(b, 118) in
  let _73 = ln_out_ch(b, 97) in
  let _74 = ln_out_ch(b, 108) in
  let _75 = ln_out_ch(b, 105) in
  let _76 = ln_out_ch(b, 100) in
  let _77 = ln_out_ch(b, 95) in
  let _78 = ln_out_ch(b, 101) in
  let _79 = ln_out_ch(b, 110) in
  let _80 = ln_out_ch(b, 116) in
  let _81 = ln_out_ch(b, 114) in
  let _82 = ln_out_ch(b, 105) in
  let _83 = ln_out_ch(b, 101) in
  let _84 = ln_out_ch(b, 115) in
  ln_out_ch(b, 10);

/// Append CLI usage line.
effect(mmap) fn ln_out_usage(b: int) -> int =
  let _0 = ln_out_ch(b, 85) in
  let _1 = ln_out_ch(b, 83) in
  let _2 = ln_out_ch(b, 65) in
  let _3 = ln_out_ch(b, 71) in
  let _4 = ln_out_ch(b, 69) in
  let _5 = ln_out_ch(b, 58) in
  let _6 = ln_out_ch(b, 32) in
  let _7 = ln_out_ch(b, 103) in
  let _8 = ln_out_ch(b, 115) in
  let _9 = ln_out_ch(b, 95) in
  let _10 = ln_out_ch(b, 97) in
  let _11 = ln_out_ch(b, 116) in
  let _12 = ln_out_ch(b, 111) in
  let _13 = ln_out_ch(b, 109) in
  let _14 = ln_out_ch(b, 105) in
  let _15 = ln_out_ch(b, 99) in
  let _16 = ln_out_ch(b, 95) in
  let _17 = ln_out_ch(b, 115) in
  let _18 = ln_out_ch(b, 101) in
  let _19 = ln_out_ch(b, 108) in
  let _20 = ln_out_ch(b, 102) in
  let _21 = ln_out_ch(b, 104) in
  let _22 = ln_out_ch(b, 111) in
  let _23 = ln_out_ch(b, 115) in
  let _24 = ln_out_ch(b, 116) in
  let _25 = ln_out_ch(b, 95) in
  let _26 = ln_out_ch(b, 108) in
  let _27 = ln_out_ch(b, 105) in
  let _28 = ln_out_ch(b, 110) in
  let _29 = ln_out_ch(b, 101) in
  let _30 = ln_out_ch(b, 97) in
  let _31 = ln_out_ch(b, 103) in
  let _32 = ln_out_ch(b, 101) in
  let _33 = ln_out_ch(b, 32) in
  let _34 = ln_out_ch(b, 45) in
  let _35 = ln_out_ch(b, 45) in
  let _36 = ln_out_ch(b, 118) in
  let _37 = ln_out_ch(b, 101) in
  let _38 = ln_out_ch(b, 114) in
  let _39 = ln_out_ch(b, 105) in
  let _40 = ln_out_ch(b, 102) in
  let _41 = ln_out_ch(b, 121) in
  let _42 = ln_out_ch(b, 32) in
  let _43 = ln_out_ch(b, 60) in
  let _44 = ln_out_ch(b, 109) in
  let _45 = ln_out_ch(b, 97) in
  let _46 = ln_out_ch(b, 110) in
  let _47 = ln_out_ch(b, 105) in
  let _48 = ln_out_ch(b, 102) in
  let _49 = ln_out_ch(b, 101) in
  let _50 = ln_out_ch(b, 115) in
  let _51 = ln_out_ch(b, 116) in
  let _52 = ln_out_ch(b, 62) in
  let _53 = ln_out_ch(b, 32) in
  let _54 = ln_out_ch(b, 91) in
  let _55 = ln_out_ch(b, 45) in
  let _56 = ln_out_ch(b, 45) in
  let _57 = ln_out_ch(b, 114) in
  let _58 = ln_out_ch(b, 111) in
  let _59 = ln_out_ch(b, 111) in
  let _60 = ln_out_ch(b, 116) in
  let _61 = ln_out_ch(b, 61) in
  let _62 = ln_out_ch(b, 60) in
  let _63 = ln_out_ch(b, 100) in
  let _64 = ln_out_ch(b, 105) in
  let _65 = ln_out_ch(b, 114) in
  let _66 = ln_out_ch(b, 62) in
  let _67 = ln_out_ch(b, 93) in
  ln_out_ch(b, 10);

/// Update FNV-1a-64 hash over one byte at chunk buffer[i].
effect(mmap) fn ln_hash_byte_step(b: int, i: int) -> int =
  let n = ln_l64(b, 120) in
  i >= n ? b :
    (let h = ln_l64(b, 56) in
     let c = ln_rd8(b, 8192 + i) in
     let nh = (h ^ c) * 1099511628211 in
     ln_s64(b, 56, nh));

/// Stream-read up to 64 KiB chunk from fd (slot 40) and update size + FNV-1a-64 hash.
effect(mmap, fs, read) fn ln_stream_step(b: int, i: int) -> int =
  ln_l64(b, 96) != 0 ? b :
    (let fd = ln_l64(b, 40) in
     let n = sys_read(fd, b + 8192, 65536) in
     n <= 0 ?
       ln_s64(b, 96, 1) :
       (let _sz = ln_s64(b, 48, ln_l64(b, 48) + n) in
        let _cn = ln_s64(b, 120, n) in
        iterate(ln_hash_byte_step, n, b)));

/// Copy root prefix into full path buffer at arena[2048].
effect(mmap) fn ln_join_root_step(b: int, i: int) -> int =
  let rl = ln_l64(b, 104) in
  i >= rl ? b : ln_wr8(b, 2048 + i, ln_rd8(b, 512 + i));

/// Copy relative path after slash into full path buffer at arena[2048].
effect(mmap) fn ln_join_rel_step(b: int, i: int) -> int =
  let base = ln_l64(b, 104) + 1 in
  let pl = ln_l64(b, 80) in
  i >= pl ? b : ln_wr8(b, 2048 + base + i, ln_rd8(b, 1536 + i));

/// Join root (slot 512, len 104) and relpath (slot 1536, len 80) into arena[2048].
effect(mmap) fn ln_join_path(b: int) -> int =
  let rl = ln_l64(b, 104) in
  let pl = ln_l64(b, 80) in
  let _r = iterate(ln_join_root_step, rl, b) in
  let _sl = ln_wr8(b, 2048 + rl, 47) in
  let _p = iterate(ln_join_rel_step, pl, b) in
  ln_wr8(b, 2048 + rl + 1 + pl, 0);

/// Verify one manifest entry: open file, stream FNV-1a-64 hash, compare size & hash.
effect(mmap, fs, read) fn ln_verify_one(b: int) -> int =
  let _jp = ln_join_path(b) in
  let fd = sys_openat(0 - 100, b + 2048, 131072, 0) in
  fd < 0 ?
    ln_s64(b, 88, 1) :
    (let _fd = ln_s64(b, 40, fd) in
     let _fb = ln_s64(b, 48, 0) in
     let _h0 = ln_s64(b, 56, 0 - 3750763034362895579) in
     let _dn = ln_s64(b, 96, 0) in
     let _st = iterate(ln_stream_step, 1024, b) in
     let _cl = sys_close(fd) in
     let got_sz = ln_l64(b, 48) in
     let exp_sz = ln_l64(b, 64) in
     got_sz != exp_sz ?
       ln_s64(b, 88, 2) :
       (let got_h = ln_l64(b, 56) in
        let exp_h = ln_l64(b, 72) in
        got_h != exp_h ?
          ln_s64(b, 88, 3) :
          (let _fc = ln_s64(b, 24, ln_l64(b, 24) + 1) in
           ln_s64(b, 32, ln_l64(b, 32) + got_sz))));

/// Parse decimal size field starting at man_pos (slot 16) up to space.
effect(mmap) fn ln_parse_size_step(b: int, i: int) -> int =
  ln_l64(b, 96) != 0 ? b :
    (let pos = ln_l64(b, 16) in
     let mlen = ln_l64(b, 8) in
     pos >= mlen ? ln_s64(b, 88, 4) :
       (let c = ln_rd8(b, 73728 + pos) in
        c == 32 ?
          (let _np = ln_s64(b, 16, pos + 1) in ln_s64(b, 96, 1)) :
          ((c >= 48 && c <= 57) ?
            (let _sz = ln_s64(b, 64, ln_l64(b, 64) * 10 + (c - 48)) in
             ln_s64(b, 16, pos + 1)) :
            ln_s64(b, 88, 4))));

/// Parse 16-char hex digest field starting at man_pos (slot 16).
effect(mmap) fn ln_parse_hex_step(b: int, i: int) -> int =
  ln_l64(b, 88) != 0 ? b :
    (let pos = ln_l64(b, 16) in
     let mlen = ln_l64(b, 8) in
     pos >= mlen ? ln_s64(b, 88, 4) :
       (let hv = ln_hex_val(ln_rd8(b, 73728 + pos)) in
        hv < 0 ? ln_s64(b, 88, 4) :
          (let _nh = ln_s64(b, 72, (ln_l64(b, 72) << 4) | hv) in
           ln_s64(b, 16, pos + 1))));

/// Parse relative path starting at man_pos (slot 16) up to newline or NUL.
effect(mmap) fn ln_parse_rel_step(b: int, i: int) -> int =
  ln_l64(b, 96) != 0 ? b :
    (let pos = ln_l64(b, 16) in
     let mlen = ln_l64(b, 8) in
     pos >= mlen ? ln_s64(b, 96, 1) :
       (let c = ln_rd8(b, 73728 + pos) in
        c == 10 ?
          (let _np = ln_s64(b, 16, pos + 1) in ln_s64(b, 96, 1)) :
          (let rl = ln_l64(b, 80) in
           let _w = ln_wr8(b, 1536 + rl, c) in
           let _nr = ln_s64(b, 80, rl + 1) in
           ln_s64(b, 16, pos + 1))));

/// Process one line entry from manifest buffer if no failure and bytes remain.
effect(mmap, fs, read) fn ln_entry_step(b: int, i: int) -> int =
  (ln_l64(b, 88) != 0 || ln_l64(b, 16) >= ln_l64(b, 8)) ? b :
    (let _sz0 = ln_s64(b, 64, 0) in
     let _dn0 = ln_s64(b, 96, 0) in
     let _ps = iterate(ln_parse_size_step, 24, b) in
     ln_l64(b, 88) != 0 ? b :
       (let _h0 = ln_s64(b, 72, 0) in
        let _ph = iterate(ln_parse_hex_step, 16, b) in
        ln_l64(b, 88) != 0 ? b :
          (let pos = ln_l64(b, 16) in
           ln_rd8(b, 73728 + pos) != 32 ?
             ln_s64(b, 88, 4) :
             (let _sp = ln_s64(b, 16, pos + 1) in
              let _rl0 = ln_s64(b, 80, 0) in
              let _dn1 = ln_s64(b, 96, 0) in
              let _pr = iterate(ln_parse_rel_step, 500, b) in
              ln_l64(b, 80) == 0 ?
                ln_s64(b, 88, 4) :
                (let _z = ln_wr8(b, 1536 + ln_l64(b, 80), 0) in
                 ln_verify_one(b))))));

/// Read up to 131071 bytes of manifest file into arena[73728].
effect(mmap, fs, read) fn ln_read_man_step(b: int, i: int) -> int =
  let fd = ln_l64(b, 40) in
  let pos = ln_l64(b, 8) in
  let rem = 131071 - pos in
  rem <= 0 ? b :
    (let n = sys_read(fd, b + 73728 + pos, rem) in
     n > 0 ? ln_s64(b, 8, pos + n) : b);

/// Copy one byte of cli_argv(slot 160) into destination offset (slot 168), stopping at NUL.
effect(mmap) fn ln_copy_argv_step(b: int, i: int) -> int =
  ln_l64(b, 96) != 0 ? b :
    (let idx = ln_l64(b, 160) in
     let dst = ln_l64(b, 168) in
     let c = cli_argv_byte(idx, i) in
     let _w = ln_wr8(b, dst + i, c) in
     c == 0 ?
       (let _d = ln_s64(b, 96, 1) in ln_s64(b, 112, i)) : b);

/// Copy cli_argv(idx) into arena[dst] and return copied length.
effect(mmap) fn ln_copy_argv(b: int, idx: int, dst: int, cap: int) -> int =
  let _ix = ln_s64(b, 160, idx) in
  let _ds = ln_s64(b, 168, dst) in
  let _dn = ln_s64(b, 96, 0) in
  let _ln = ln_s64(b, 112, 0) in
  let _it = iterate(ln_copy_argv_step, cap, b) in
  ln_l64(b, 112);

/// Copy "--root=<dir>" value from cli_argv(3) offset 7 into arena[512].
effect(mmap) fn ln_copy_root_step(b: int, i: int) -> int =
  ln_l64(b, 96) != 0 ? b :
    (let c = cli_argv_byte(3, i + 7) in
     let _w = ln_wr8(b, 512 + i, c) in
     c == 0 ?
       (let _d = ln_s64(b, 96, 1) in ln_s64(b, 104, i)) : b);

/// Check whether manifest starts with "GSLIN1\n".
effect(mmap) fn ln_check_hdr(b: int) -> int =
  ln_l64(b, 8) >= 7 &&
  ln_rd8(b, 73728) == 71 && ln_rd8(b, 73729) == 83 &&
  ln_rd8(b, 73730) == 76 && ln_rd8(b, 73731) == 73 &&
  ln_rd8(b, 73732) == 78 && ln_rd8(b, 73733) == 49 &&
  ln_rd8(b, 73734) == 10 ? 1 : 0;

/// Check whether cli_argv(1) equals "--verify".
fn ln_is_verify() -> int =
  cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 &&
  cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 3) == 101 &&
  cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 105 &&
  cli_argv_byte(1, 6) == 102 && cli_argv_byte(1, 7) == 121 &&
  cli_argv_byte(1, 8) == 0 ? 1 : 0;

/// Check whether cli_argv(3) starts with "--root=".
fn ln_has_root_arg() -> int =
  cli_argv_byte(3, 0) == 45 && cli_argv_byte(3, 1) == 45 &&
  cli_argv_byte(3, 2) == 114 && cli_argv_byte(3, 3) == 111 &&
  cli_argv_byte(3, 4) == 111 && cli_argv_byte(3, 5) == 116 &&
  cli_argv_byte(3, 6) == 61 ? 1 : 0;

/// Flush output buffer to fd (1=stdout, 2=stderr) and exit with rc.
effect(mmap, write, exit_group) fn ln_emit_exit(b: int, fd: int, rc: int) -> int =
  let _w = sys_write(fd, b + 4096, ln_l64(b, 0)) in
  sys_exit(rc);

/// Emit failure diagnostic corresponding to fail_code (1..4) and exit 1.
effect(mmap, write, exit_group) fn ln_emit_fail(b: int, code: int) -> int =
  let _c0 = ln_s64(b, 0, 0) in
  code == 4 ?
    (let _m = ln_out_bad_man(b) in ln_emit_exit(b, 2, 1)) :
    (let _p = code == 1 ? ln_out_fail_open(b) : (code == 2 ? ln_out_fail_size(b) : ln_out_fail_hash(b)) in
     let _r = iterate(ln_out_rel_step, ln_l64(b, 80), b) in
     let _h = ln_out_hint_regen(b) in
     ln_emit_exit(b, 2, 1));

/// Entrypoint: validate CLI args, load manifest, verify all entries atomically, exit 0/1/2.
effect(proc, mmap, fs, read, write, exit_group) fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let argc = cli_argc() in
  (argc < 3 || ln_is_verify() == 0) ?
    (let _u = ln_out_usage(b) in ln_emit_exit(b, 2, 2)) :
    (let _ml = ln_copy_argv(b, 2, 1024, 500) in
     let _rt = (argc >= 4 && ln_has_root_arg() == 1) ?
       (let _d0 = ln_s64(b, 96, 0) in
        let _dl = ln_s64(b, 104, 0) in
        iterate(ln_copy_root_step, 500, b)) :
       (let _dt = ln_wr8(b, 512, 46) in
        let _dz = ln_wr8(b, 513, 0) in
        ln_s64(b, 104, 1)) in
     let mfd = sys_openat(0 - 100, b + 1024, 131072, 0) in
     mfd < 0 ?
       (let _m = ln_out_bad_man(b) in ln_emit_exit(b, 2, 1)) :
       (let _mfd = ln_s64(b, 40, mfd) in
        let _rm = iterate(ln_read_man_step, 16, b) in
        let _mc = sys_close(mfd) in
        ln_check_hdr(b) == 0 ?
          (let _m = ln_out_bad_man(b) in ln_emit_exit(b, 2, 1)) :
          (let _mp = ln_s64(b, 16, 7) in
           let _es = iterate(ln_entry_step, 512, b) in
           let fc = ln_l64(b, 88) in
           fc != 0 ?
             ln_emit_fail(b, fc) :
             (let _p0 = ln_out_pass_prefix(b) in
              let _p1 = ln_out_dec(b, ln_l64(b, 24)) in
              let _p2 = ln_out_bytes_kw(b) in
              let _p3 = ln_out_dec(b, ln_l64(b, 32)) in
              let _nl = ln_out_ch(b, 10) in
              ln_emit_exit(b, 1, 0)))));
