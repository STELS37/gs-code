/// Pure-GS zero-libc replacement for /usr/local/bin/server-fs-git-fsmonitor (Goal #4 Wave 3, 298430).
/// Replaces `#!/bin/sh exec /usr/bin/python3 /opt/server-fs-index/server_fs_index_v3.py git-hook "$@"`.
/// Protocol (git core.fsmonitor v2):
/// - argv: [2, token] (optional: --socket <path> for isolated mock testing)
/// - connects to AF_UNIX SOCK_STREAM /run/server-fs-index/git.sock with 2s SO_RCVTIMEO/SO_SNDTIMEO
/// - sends: {"action":"git-changes","cwd":"<cwd>","token":"<token>"}\n
/// - reads up to 4 MiB until '\n', validates JSON object (no truthy "error", "paths" is array)
/// - writes: <token>\0<path0>\0<path1>\0... to stdout, exit 0 (else exit 1)
/// Zero libc, strict W^X, fn params <= 6, iterate() nargs <= 6.

/// Read one unsigned byte from arena[off].
effect(mmap) fn fm_rd8(b: int, off: int) -> int =
  (buf_u64(b, off & (0 - 8)) >> ((off & 7) * 8)) & 255;

/// Overwrite one byte at arena[off] via masked 8-byte RMW.
effect(mmap) fn fm_wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) * 8 in
  let m = (0 - 1) ^ (255 << sh) in
  let cur = buf_u64(b, a) in
  let _p = buf_set_u64(b, a, (cur & m) | ((val & 255) << sh)) in
  b;

/// Read one 64-bit control slot from arena header.
effect(mmap) fn fm_get64(b: int, slot: int) -> int =
  buf_u64(b, slot * 8);

/// Write one 64-bit control slot in arena header.
effect(mmap) fn fm_set64(b: int, slot: int, v: int) -> int =
  let _p = buf_set_u64(b, slot * 8, v) in
  b;

/// Write one 16-bit little-endian integer at arena[off].
effect(mmap) fn fm_wr16_le(b: int, off: int, v: int) -> int =
  let _0 = fm_wr8(b, off, v & 255) in
  fm_wr8(b, off + 1, (v >> 8) & 255);

/// Write one 64-bit little-endian integer at arena[off].
effect(mmap) fn fm_wr64_le(b: int, off: int, v: int) -> int =
  let _0 = fm_wr8(b, off + 0, v & 255) in
  let _1 = fm_wr8(b, off + 1, (v >> 8) & 255) in
  let _2 = fm_wr8(b, off + 2, (v >> 16) & 255) in
  let _3 = fm_wr8(b, off + 3, (v >> 24) & 255) in
  let _4 = fm_wr8(b, off + 4, (v >> 32) & 255) in
  let _5 = fm_wr8(b, off + 5, (v >> 40) & 255) in
  let _6 = fm_wr8(b, off + 6, (v >> 48) & 255) in
  fm_wr8(b, off + 7, (v >> 56) & 255);

/// Copy one byte of argv[slot0] into arena[slot1 + i].
effect(mmap) fn fm_copy_argv_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let idx = fm_get64(b, 0) in
  let maxn = fm_get64(b, 2) in
  i >= maxn ? fm_set64(b, 4, 1) :
  let ch = cli_argv_byte(idx, i) in
  ch == 0 ? fm_set64(b, 4, 1) :
  let dst = fm_get64(b, 1) in
  let _w = fm_wr8(b, dst + i, ch) in
  fm_set64(b, 3, i + 1);

/// Copy NUL-terminated argv[idx] into arena[dst..dst+maxn], returning byte length.
effect(mmap) fn fm_copy_argv(b: int, idx: int, dst: int, maxn: int) -> int =
  let _0 = fm_set64(b, 0, idx) in
  let _1 = fm_set64(b, 1, dst) in
  let _2 = fm_set64(b, 2, maxn) in
  let _3 = fm_set64(b, 3, 0) in
  let _4 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_copy_argv_step, maxn, b) in
  let n = fm_get64(b, 3) in
  let _z = fm_wr8(b, dst + n, 0) in
  n;

/// Advance NUL-terminated string length scan at arena[slot5 + i].
effect(mmap) fn fm_cstr_len_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let src = fm_get64(b, 5) in
  let ch = fm_rd8(b, src + i) in
  ch == 0 ? fm_set64(b, 4, 1) :
  fm_set64(b, 3, i + 1);

/// Return length of NUL-terminated string at arena[off], capped at maxn.
effect(mmap) fn fm_cstr_len(b: int, off: int, maxn: int) -> int =
  let _0 = fm_set64(b, 5, off) in
  let _1 = fm_set64(b, 3, 0) in
  let _2 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_cstr_len_step, maxn, b) in
  fm_get64(b, 3);

/// Copy one byte from arena[slot5 + i] to arena[slot1 + i].
effect(mmap) fn fm_memcopy_step(b: int, i: int) -> int =
  let src = fm_get64(b, 5) in
  let dst = fm_get64(b, 1) in
  fm_wr8(b, dst + i, fm_rd8(b, src + i));

/// Copy n bytes from arena[src] to arena[dst].
effect(mmap) fn fm_memcopy(b: int, src: int, dst: int, n: int) -> int =
  let _0 = fm_set64(b, 5, src) in
  let _1 = fm_set64(b, 1, dst) in
  iterate(fm_memcopy_step, n, b);

/// Write default socket path "/run/server-fs-index/git.sock" at arena[off].
effect(mmap) fn fm_write_default_sock(b: int, off: int) -> int =
  let _0  = fm_wr8(b, off + 0, 47) in
  let _1  = fm_wr8(b, off + 1, 114) in
  let _2  = fm_wr8(b, off + 2, 117) in
  let _3  = fm_wr8(b, off + 3, 110) in
  let _4  = fm_wr8(b, off + 4, 47) in
  let _5  = fm_wr8(b, off + 5, 115) in
  let _6  = fm_wr8(b, off + 6, 101) in
  let _7  = fm_wr8(b, off + 7, 114) in
  let _8  = fm_wr8(b, off + 8, 118) in
  let _9  = fm_wr8(b, off + 9, 101) in
  let _10 = fm_wr8(b, off + 10, 114) in
  let _11 = fm_wr8(b, off + 11, 45) in
  let _12 = fm_wr8(b, off + 12, 102) in
  let _13 = fm_wr8(b, off + 13, 115) in
  let _14 = fm_wr8(b, off + 14, 45) in
  let _15 = fm_wr8(b, off + 15, 105) in
  let _16 = fm_wr8(b, off + 16, 110) in
  let _17 = fm_wr8(b, off + 17, 100) in
  let _18 = fm_wr8(b, off + 18, 101) in
  let _19 = fm_wr8(b, off + 19, 120) in
  let _20 = fm_wr8(b, off + 20, 47) in
  let _21 = fm_wr8(b, off + 21, 103) in
  let _22 = fm_wr8(b, off + 22, 105) in
  let _23 = fm_wr8(b, off + 23, 116) in
  let _24 = fm_wr8(b, off + 24, 46) in
  let _25 = fm_wr8(b, off + 25, 115) in
  let _26 = fm_wr8(b, off + 26, 111) in
  let _27 = fm_wr8(b, off + 27, 99) in
  let _28 = fm_wr8(b, off + 28, 107) in
  let _29 = fm_wr8(b, off + 29, 0) in
  29;

/// Return 1 if arena[off..off+n] equals "--socket".
effect(mmap) fn fm_is_sock_flag(b: int, off: int, n: int) -> int =
  n != 8 ? 0 :
  let ok0 = fm_rd8(b, off + 0) == 45 ? 1 : 0 in
  let ok1 = fm_rd8(b, off + 1) == 45 ? 1 : 0 in
  let ok2 = fm_rd8(b, off + 2) == 115 ? 1 : 0 in
  let ok3 = fm_rd8(b, off + 3) == 111 ? 1 : 0 in
  let ok4 = fm_rd8(b, off + 4) == 99 ? 1 : 0 in
  let ok5 = fm_rd8(b, off + 5) == 107 ? 1 : 0 in
  let ok6 = fm_rd8(b, off + 6) == 101 ? 1 : 0 in
  let ok7 = fm_rd8(b, off + 7) == 116 ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7) == 8 ? 1 : 0;

/// Append one byte to output cursor slot18 capped by slot19.
effect(mmap) fn fm_push_byte(b: int, ch: int) -> int =
  let o = fm_get64(b, 18) in
  let cap = fm_get64(b, 19) in
  o >= cap ? b :
  let _w = fm_wr8(b, o, ch) in
  fm_set64(b, 18, o + 1);

/// Convert 0..15 nibble to lowercase ASCII hex byte.
fn fm_hex_digit(v: int) -> int =
  v < 10 ? (48 + v) : (87 + v);

/// JSON-escape one byte from arena[slot5 + i] into output cursor slot18.
effect(mmap) fn fm_push_json_esc_step(b: int, i: int) -> int =
  let src = fm_get64(b, 5) in
  let ch = fm_rd8(b, src + i) in
  ch == 34 ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 34)) :
  ch == 92 ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 92)) :
  ch == 8  ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 98)) :
  ch == 12 ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 102)) :
  ch == 10 ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 110)) :
  ch == 13 ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 114)) :
  ch == 9  ? (let _a = fm_push_byte(b, 92) in fm_push_byte(b, 116)) :
  ch < 32  ? (
    let _0 = fm_push_byte(b, 92) in
    let _1 = fm_push_byte(b, 117) in
    let _2 = fm_push_byte(b, 48) in
    let _3 = fm_push_byte(b, 48) in
    let _4 = fm_push_byte(b, fm_hex_digit((ch >> 4) & 15)) in
    fm_push_byte(b, fm_hex_digit(ch & 15))
  ) :
  fm_push_byte(b, ch);

/// JSON-escape n bytes from arena[src] into output cursor slot18.
effect(mmap) fn fm_push_json_esc(b: int, src: int, n: int) -> int =
  let _0 = fm_set64(b, 5, src) in
  iterate(fm_push_json_esc_step, n, b);

/// Build {"action":"git-changes","cwd":"<cwd>","token":"<token>"}\n at offset 20480.
effect(mmap) fn fm_build_req(b: int, cwd_len: int, tok_len: int) -> int =
  let req = 20480 in
  let _s = fm_set64(b, 18, req) in
  let _c = fm_set64(b, 19, req + 65500) in
  let _0 = fm_push_byte(b, 123) in let _1 = fm_push_byte(b, 34) in
  let _2 = fm_push_byte(b, 97) in  let _3 = fm_push_byte(b, 99) in
  let _4 = fm_push_byte(b, 116) in let _5 = fm_push_byte(b, 105) in
  let _6 = fm_push_byte(b, 111) in let _7 = fm_push_byte(b, 110) in
  let _8 = fm_push_byte(b, 34) in  let _9 = fm_push_byte(b, 58) in
  let _10 = fm_push_byte(b, 34) in let _11 = fm_push_byte(b, 103) in
  let _12 = fm_push_byte(b, 105) in let _13 = fm_push_byte(b, 116) in
  let _14 = fm_push_byte(b, 45) in let _15 = fm_push_byte(b, 99) in
  let _16 = fm_push_byte(b, 104) in let _17 = fm_push_byte(b, 97) in
  let _18 = fm_push_byte(b, 110) in let _19 = fm_push_byte(b, 103) in
  let _20 = fm_push_byte(b, 101) in let _21 = fm_push_byte(b, 115) in
  let _22 = fm_push_byte(b, 34) in let _23 = fm_push_byte(b, 44) in
  let _24 = fm_push_byte(b, 34) in let _25 = fm_push_byte(b, 99) in
  let _26 = fm_push_byte(b, 119) in let _27 = fm_push_byte(b, 100) in
  let _28 = fm_push_byte(b, 34) in let _29 = fm_push_byte(b, 58) in
  let _30 = fm_push_byte(b, 34) in
  let _cw = fm_push_json_esc(b, 4096, cwd_len) in
  let _31 = fm_push_byte(b, 34) in let _32 = fm_push_byte(b, 44) in
  let _33 = fm_push_byte(b, 34) in let _34 = fm_push_byte(b, 116) in
  let _35 = fm_push_byte(b, 111) in let _36 = fm_push_byte(b, 107) in
  let _37 = fm_push_byte(b, 101) in let _38 = fm_push_byte(b, 110) in
  let _39 = fm_push_byte(b, 34) in let _40 = fm_push_byte(b, 58) in
  let _41 = fm_push_byte(b, 34) in
  let _tk = fm_push_json_esc(b, 8192, tok_len) in
  let _42 = fm_push_byte(b, 34) in let _43 = fm_push_byte(b, 125) in
  let _44 = fm_push_byte(b, 10) in
  fm_get64(b, 18) - req;

/// Write remaining bytes of arena[slot5 + slot11..slot6] to fd slot10.
effect(mmap, write) fn fm_write_all_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let sent = fm_get64(b, 11) in
  let total = fm_get64(b, 6) in
  sent >= total ? fm_set64(b, 4, 1) :
  let fd = fm_get64(b, 10) in
  let src = fm_get64(b, 5) in
  let wr = sys_write(fd, b + src + sent, total - sent) in
  wr <= 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
  fm_set64(b, 11, sent + wr);

/// Write all n bytes of arena[off] to fd; return 0 on ok, 1 on error.
effect(mmap, write) fn fm_write_all(b: int, fd: int, off: int, n: int) -> int =
  let _0 = fm_set64(b, 10, fd) in
  let _1 = fm_set64(b, 5, off) in
  let _2 = fm_set64(b, 6, n) in
  let _3 = fm_set64(b, 11, 0) in
  let _4 = fm_set64(b, 3, 0) in
  let _5 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_write_all_step, 1024, b) in
  fm_get64(b, 3);

/// Scan chunk for newline byte (0x0A).
effect(mmap) fn fm_has_nl_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let base = fm_get64(b, 5) in
  fm_rd8(b, base + i) == 10 ? (let _a = fm_set64(b, 3, i) in fm_set64(b, 4, 1)) : b;

/// Find index of first '\n' in arena[off..off+n], or -1 if absent.
effect(mmap) fn fm_find_nl(b: int, off: int, n: int) -> int =
  let _0 = fm_set64(b, 5, off) in
  let _1 = fm_set64(b, 3, 0 - 1) in
  let _2 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_has_nl_step, n, b) in
  fm_get64(b, 3);

/// Read next chunk from socket fd slot10 into response buffer at 86016.
effect(mmap, read) fn fm_read_resp_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let tot = fm_get64(b, 11) in
  tot >= 4194304 ? fm_set64(b, 4, 1) :
  let fd = fm_get64(b, 10) in
  let chunk = 4194304 - tot in
  let want = chunk > 65536 ? 65536 : chunk in
  let rn = sys_read(fd, b + 86016 + tot, want) in
  rn <= 0 ? fm_set64(b, 4, 1) :
  let _t = fm_set64(b, 11, tot + rn) in
  let nl = fm_find_nl(b, 86016 + tot, rn) in
  nl >= 0 ? (let _e = fm_set64(b, 9, tot + nl) in fm_set64(b, 4, 1)) : b;

/// Read response line from fd into arena[86016..]; return byte count before '\n'.
effect(mmap, read) fn fm_read_resp(b: int, fd: int) -> int =
  let _0 = fm_set64(b, 10, fd) in
  let _1 = fm_set64(b, 11, 0) in
  let _2 = fm_set64(b, 9, 0 - 1) in
  let _3 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_read_resp_step, 2048, b) in
  let nl_pos = fm_get64(b, 9) in
  nl_pos >= 0 ? nl_pos : fm_get64(b, 11);

/// Return 1 if ch is JSON whitespace.
fn fm_is_ws(ch: int) -> int =
  ch == 32 ? 1 : ch == 9 ? 1 : ch == 10 ? 1 : ch == 13 ? 1 : 0;

/// Advance slot8 over one whitespace byte if present.
effect(mmap) fn fm_skip_ws_step(b: int, i: int) -> int =
  let pos = fm_get64(b, 8) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? b :
  fm_is_ws(fm_rd8(b, pos)) != 0 ? fm_set64(b, 8, pos + 1) : b;

/// Skip JSON whitespace at slot8 up to slot9, returning new cursor.
effect(mmap) fn fm_skip_ws(b: int) -> int =
  let pos = fm_get64(b, 8) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? pos :
  let _l = iterate(fm_skip_ws_step, endp - pos, b) in
  fm_get64(b, 8);

/// Parse single ASCII hex digit into 0..15, or -1 on invalid.
fn fm_hex_val(ch: int) -> int =
  ch >= 48 ? (ch <= 57 ? (ch - 48) : (ch >= 65 ? (ch <= 70 ? (ch - 55) : (ch >= 97 ? (ch <= 102 ? (ch - 87) : (0 - 1)) : (0 - 1))) : (0 - 1))) : (0 - 1);

/// Parse 4-digit hex escape at arena[pos..pos+4], returning code point or -1.
effect(mmap) fn fm_parse_hex4(b: int, pos: int, endp: int) -> int =
  pos + 4 > endp ? (0 - 1) :
  let h0 = fm_hex_val(fm_rd8(b, pos + 0)) in
  let h1 = fm_hex_val(fm_rd8(b, pos + 1)) in
  let h2 = fm_hex_val(fm_rd8(b, pos + 2)) in
  let h3 = fm_hex_val(fm_rd8(b, pos + 3)) in
  h0 < 0 ? (0 - 1) : h1 < 0 ? (0 - 1) : h2 < 0 ? (0 - 1) : h3 < 0 ? (0 - 1) :
  (h0 << 12) | (h1 << 8) | (h2 << 4) | h3;

/// Append one decoded byte to temporary string buffer (slot21 + slot22, cap slot23).
effect(mmap) fn fm_push_tmp_byte(b: int, ch: int) -> int =
  let len = fm_get64(b, 22) in
  let cap = fm_get64(b, 23) in
  len >= cap ? b :
  let dst = fm_get64(b, 21) in
  let _w = fm_wr8(b, dst + len, ch) in
  fm_set64(b, 22, len + 1);

/// Encode Unicode BMP code point cp as UTF-8 into temporary string buffer.
effect(mmap) fn fm_emit_utf8_to_tmp(b: int, cp: int) -> int =
  cp < 128 ? fm_push_tmp_byte(b, cp) :
  cp < 2048 ? (
    let _0 = fm_push_tmp_byte(b, 192 | ((cp >> 6) & 31)) in
    fm_push_tmp_byte(b, 128 | (cp & 63))
  ) : (
    let _0 = fm_push_tmp_byte(b, 224 | ((cp >> 12) & 15)) in
    let _1 = fm_push_tmp_byte(b, 128 | ((cp >> 6) & 63)) in
    fm_push_tmp_byte(b, 128 | (cp & 63))
  );

/// Decode one character or escape sequence inside a JSON string.
effect(mmap) fn fm_parse_str_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let pos = fm_get64(b, 8) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
  let ch = fm_rd8(b, pos) in
  ch == 34 ? (let _p = fm_set64(b, 8, pos + 1) in fm_set64(b, 4, 1)) :
  ch == 92 ? (
    pos + 1 >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    let e = fm_rd8(b, pos + 1) in
    e == 34  ? (let _w = fm_push_tmp_byte(b, 34) in fm_set64(b, 8, pos + 2)) :
    e == 92  ? (let _w = fm_push_tmp_byte(b, 92) in fm_set64(b, 8, pos + 2)) :
    e == 47  ? (let _w = fm_push_tmp_byte(b, 47) in fm_set64(b, 8, pos + 2)) :
    e == 98  ? (let _w = fm_push_tmp_byte(b, 8)  in fm_set64(b, 8, pos + 2)) :
    e == 102 ? (let _w = fm_push_tmp_byte(b, 12) in fm_set64(b, 8, pos + 2)) :
    e == 110 ? (let _w = fm_push_tmp_byte(b, 10) in fm_set64(b, 8, pos + 2)) :
    e == 114 ? (let _w = fm_push_tmp_byte(b, 13) in fm_set64(b, 8, pos + 2)) :
    e == 116 ? (let _w = fm_push_tmp_byte(b, 9)  in fm_set64(b, 8, pos + 2)) :
    e == 117 ? (
      let cp = fm_parse_hex4(b, pos + 2, endp) in
      cp < 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
      let _w = fm_emit_utf8_to_tmp(b, cp) in
      fm_set64(b, 8, pos + 6)
    ) :
    (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1))
  ) :
  (let _w = fm_push_tmp_byte(b, ch) in fm_set64(b, 8, pos + 1));

/// Parse JSON string at slot8 into arena[dst..dst+cap); slot22 holds decoded length.
effect(mmap) fn fm_parse_str(b: int, dst: int, cap: int) -> int =
  let _w = fm_skip_ws(b) in
  let pos = fm_get64(b, 8) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? 1 :
  fm_rd8(b, pos) != 34 ? 1 :
  let _p = fm_set64(b, 8, pos + 1) in
  let _0 = fm_set64(b, 21, dst) in
  let _1 = fm_set64(b, 22, 0) in
  let _2 = fm_set64(b, 23, cap) in
  let _3 = fm_set64(b, 3, 0) in
  let _4 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_parse_str_step, endp - pos, b) in
  fm_get64(b, 3);

/// Fast-skip bytes inside a quoted JSON string literal.
effect(mmap) fn fm_skip_str_fast_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let pos = fm_get64(b, 8) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
  let ch = fm_rd8(b, pos) in
  ch == 34 ? (let _p = fm_set64(b, 8, pos + 1) in fm_set64(b, 4, 1)) :
  ch == 92 ? fm_set64(b, 8, pos + 2) :
  fm_set64(b, 8, pos + 1);

/// Step depth-tracked JSON value skipper at slot8.
effect(mmap) fn fm_skip_val_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let pos = fm_get64(b, 8) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
  let ch = fm_rd8(b, pos) in
  let depth = fm_get64(b, 20) in
  ch == 34 ? (
    let _p = fm_set64(b, 8, pos + 1) in
    let _sv = fm_set64(b, 4, 0) in
    let _sl = iterate(fm_skip_str_fast_step, endp - pos, b) in
    fm_set64(b, 4, depth == 0 ? 1 : 0)
  ) :
  ch == 123 ? (let _d = fm_set64(b, 20, depth + 1) in fm_set64(b, 8, pos + 1)) :
  ch == 91  ? (let _d = fm_set64(b, 20, depth + 1) in fm_set64(b, 8, pos + 1)) :
  ch == 125 ? (
    depth == 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    let _d = fm_set64(b, 20, depth - 1) in
    let _p = fm_set64(b, 8, pos + 1) in
    depth - 1 == 0 ? fm_set64(b, 4, 1) : b
  ) :
  ch == 93 ? (
    depth == 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    let _d = fm_set64(b, 20, depth - 1) in
    let _p = fm_set64(b, 8, pos + 1) in
    depth - 1 == 0 ? fm_set64(b, 4, 1) : b
  ) :
  depth == 0 ? (ch == 44 ? fm_set64(b, 4, 1) : fm_is_ws(ch) != 0 ? fm_set64(b, 4, 1) : fm_set64(b, 8, pos + 1)) :
  fm_set64(b, 8, pos + 1);

/// Skip arbitrary JSON value at slot8; sets slot15 truthy flag (0 for null/false/"").
effect(mmap) fn fm_skip_val(b: int) -> int =
  let start = fm_skip_ws(b) in
  let endp = fm_get64(b, 9) in
  start >= endp ? 1 :
  let c0 = fm_rd8(b, start) in
  let is_null = c0 == 110 ? (start + 4 <= endp ? (fm_rd8(b, start + 1) == 117 ? (fm_rd8(b, start + 2) == 108 ? (fm_rd8(b, start + 3) == 108 ? 1 : 0) : 0) : 0) : 0) : 0 in
  let is_false = c0 == 102 ? (start + 5 <= endp ? (fm_rd8(b, start + 1) == 97 ? (fm_rd8(b, start + 2) == 108 ? (fm_rd8(b, start + 3) == 115 ? (fm_rd8(b, start + 4) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0 in
  let is_empty = c0 == 34 ? (start + 2 <= endp ? (fm_rd8(b, start + 1) == 34 ? 1 : 0) : 0) : 0 in
  let _tr = fm_set64(b, 15, (is_null + is_false + is_empty) > 0 ? 0 : 1) in
  let _0 = fm_set64(b, 20, 0) in
  let _1 = fm_set64(b, 3, 0) in
  let _2 = fm_set64(b, 4, 0) in
  let _l = iterate(fm_skip_val_step, endp - start + 1, b) in
  fm_get64(b, 3);

/// Return 1 if key arena[off..off+n] equals "token".
effect(mmap) fn fm_is_key_token(b: int, off: int, n: int) -> int =
  n != 5 ? 0 :
  let s = (fm_rd8(b, off + 0) == 116 ? 1 : 0) + (fm_rd8(b, off + 1) == 111 ? 1 : 0) +
          (fm_rd8(b, off + 2) == 107 ? 1 : 0) + (fm_rd8(b, off + 3) == 101 ? 1 : 0) +
          (fm_rd8(b, off + 4) == 110 ? 1 : 0) in
  s == 5 ? 1 : 0;

/// Return 1 if key arena[off..off+n] equals "error".
effect(mmap) fn fm_is_key_error(b: int, off: int, n: int) -> int =
  n != 5 ? 0 :
  let s = (fm_rd8(b, off + 0) == 101 ? 1 : 0) + (fm_rd8(b, off + 1) == 114 ? 1 : 0) +
          (fm_rd8(b, off + 2) == 114 ? 1 : 0) + (fm_rd8(b, off + 3) == 111 ? 1 : 0) +
          (fm_rd8(b, off + 4) == 114 ? 1 : 0) in
  s == 5 ? 1 : 0;

/// Return 1 if key arena[off..off+n] equals "paths".
effect(mmap) fn fm_is_key_paths(b: int, off: int, n: int) -> int =
  n != 5 ? 0 :
  let s = (fm_rd8(b, off + 0) == 112 ? 1 : 0) + (fm_rd8(b, off + 1) == 97 ? 1 : 0) +
          (fm_rd8(b, off + 2) == 116 ? 1 : 0) + (fm_rd8(b, off + 3) == 104 ? 1 : 0) +
          (fm_rd8(b, off + 4) == 115 ? 1 : 0) in
  s == 5 ? 1 : 0;

/// Parse one element of the "paths" JSON string array into out cursor slot18.
effect(mmap) fn fm_parse_paths_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let pos = fm_skip_ws(b) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
  let ch = fm_rd8(b, pos) in
  ch == 93 ? (let _p = fm_set64(b, 8, pos + 1) in fm_set64(b, 4, 1)) :
  ch == 44 ? fm_set64(b, 8, pos + 1) :
  ch == 34 ? (
    let out_pos = fm_get64(b, 18) in
    let out_cap = fm_get64(b, 19) in
    let rc = fm_parse_str(b, out_pos, out_cap - out_pos - 2) in
    rc != 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    let slen = fm_get64(b, 22) in
    let _z = fm_wr8(b, out_pos + slen, 0) in
    let _o = fm_set64(b, 18, out_pos + slen + 1) in
    fm_set64(b, 4, 0)
  ) :
  (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1));

/// Parse "paths" JSON array at slot8 into NUL-terminated sequence at slot18.
effect(mmap) fn fm_parse_paths(b: int) -> int =
  let pos = fm_skip_ws(b) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? 1 :
  fm_rd8(b, pos) != 91 ? 1 :
  let _p = fm_set64(b, 8, pos + 1) in
  let _e = fm_set64(b, 3, 0) in
  let _s = fm_set64(b, 4, 0) in
  let _l = iterate(fm_parse_paths_step, endp - pos, b) in
  fm_get64(b, 3);

/// Parse one key/value field of the top-level JSON response object.
effect(mmap) fn fm_parse_obj_step(b: int, i: int) -> int =
  let stop = fm_get64(b, 4) in
  stop != 0 ? b :
  let pos = fm_skip_ws(b) in
  let endp = fm_get64(b, 9) in
  pos >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
  let ch = fm_rd8(b, pos) in
  ch == 125 ? (let _p = fm_set64(b, 8, pos + 1) in fm_set64(b, 4, 1)) :
  ch == 44 ? fm_set64(b, 8, pos + 1) :
  ch == 34 ? (
    let krc = fm_parse_str(b, 4321280, 256) in
    krc != 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    let klen = fm_get64(b, 22) in
    let cpos = fm_skip_ws(b) in
    cpos >= endp ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    fm_rd8(b, cpos) != 58 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
    let _cp = fm_set64(b, 8, cpos + 1) in
    let _sv4 = fm_set64(b, 4, 0) in
    fm_is_key_token(b, 4321280, klen) != 0 ? (
      let trc = fm_parse_str(b, 4280320, 40960) in
      trc != 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
      let _tl = fm_set64(b, 12, fm_get64(b, 22)) in
      fm_set64(b, 4, 0)
    ) :
    fm_is_key_error(b, 4321280, klen) != 0 ? (
      let vrc = fm_skip_val(b) in
      vrc != 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
      let _he = fm_get64(b, 15) != 0 ? fm_set64(b, 13, 1) : b in
      fm_set64(b, 4, 0)
    ) :
    fm_is_key_paths(b, 4321280, klen) != 0 ? (
      let prc = fm_parse_paths(b) in
      prc != 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
      let _hp = fm_set64(b, 14, 1) in
      fm_set64(b, 4, 0)
    ) : (
      let vrc = fm_skip_val(b) in
      vrc != 0 ? (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1)) :
      fm_set64(b, 4, 0)
    )
  ) :
  (let _a = fm_set64(b, 3, 1) in fm_set64(b, 4, 1));

/// Parse and validate JSON response object at arena[86016..86016+rlen].
effect(mmap) fn fm_parse_resp(b: int, rlen: int) -> int =
  let _0 = fm_set64(b, 8, 86016) in
  let _1 = fm_set64(b, 9, 86016 + rlen) in
  let _2 = fm_set64(b, 12, 0) in
  let _3 = fm_set64(b, 13, 0) in
  let _4 = fm_set64(b, 14, 0) in
  let _5 = fm_set64(b, 18, 4325376) in
  let _6 = fm_set64(b, 19, 8388600) in
  let pos = fm_skip_ws(b) in
  pos >= 86016 + rlen ? 1 :
  fm_rd8(b, pos) != 123 ? 1 :
  let _p = fm_set64(b, 8, pos + 1) in
  let _e = fm_set64(b, 3, 0) in
  let _s = fm_set64(b, 4, 0) in
  let _l = iterate(fm_parse_obj_step, rlen + 1, b) in
  fm_get64(b, 3) != 0 ? 1 :
  fm_get64(b, 13) != 0 ? 1 :
  fm_get64(b, 14) == 0 ? 1 :
  0;

/// Parse CLI args: [2, token] or [--socket, path, 2, token] or [2, token, --socket, path].
effect(mmap) fn fm_parse_args(b: int) -> int =
  let argc = cli_argc() in
  let _ds = fm_write_default_sock(b, 12288) in
  argc == 3 ? (
    let vlen = fm_copy_argv(b, 1, 256, 64) in
    vlen != 1 ? 1 :
    fm_rd8(b, 256) != 50 ? 1 :
    let tl = fm_copy_argv(b, 2, 8192, 4095) in
    let _t = fm_set64(b, 16, tl) in
    0
  ) :
  argc == 5 ? (
    let a1n = fm_copy_argv(b, 1, 256, 64) in
    fm_is_sock_flag(b, 256, a1n) != 0 ? (
      let _sl = fm_copy_argv(b, 2, 12288, 107) in
      let vlen = fm_copy_argv(b, 3, 256, 64) in
      vlen != 1 ? 1 :
      fm_rd8(b, 256) != 50 ? 1 :
      let tl = fm_copy_argv(b, 4, 8192, 4095) in
      let _t = fm_set64(b, 16, tl) in
      0
    ) :
    let a3n = fm_copy_argv(b, 3, 256, 64) in
    fm_is_sock_flag(b, 256, a3n) != 0 ? (
      let _sl = fm_copy_argv(b, 4, 12288, 107) in
      let vlen = fm_copy_argv(b, 1, 256, 64) in
      vlen != 1 ? 1 :
      fm_rd8(b, 256) != 50 ? 1 :
      let tl = fm_copy_argv(b, 2, 8192, 4095) in
      let _t = fm_set64(b, 16, tl) in
      0
    ) : 1
  ) :
  argc > 3 ? (
    let vlen = fm_copy_argv(b, 1, 256, 64) in
    vlen != 1 ? 1 :
    fm_rd8(b, 256) != 50 ? 1 :
    let tl = fm_copy_argv(b, 2, 8192, 4095) in
    let _t = fm_set64(b, 16, tl) in
    0
  ) : 1;

/// Entry point: query server-fs-index AF_UNIX git socket and emit NUL-delimited fsmonitor v2 reply.
effect(mmap, net_tcp, read, write, close) fn main() -> int =
  let b = sys_mmap_rw(8388608) in
  b <= 0 ? 1 :
  (let arc = fm_parse_args(b) in
   arc != 0 ? 1 :
   (let tok_len = fm_get64(b, 16) in
    let sock_len = fm_cstr_len(b, 12288, 107) in
    sock_len <= 0 ? 1 :
    sock_len > 107 ? 1 :
    (let cwd_ret = sys_getcwd(b + 4096, 4095) in
     cwd_ret <= 0 ? 1 :
     (let cwd_len = fm_cstr_len(b, 4096, 4095) in
      let req_len = fm_build_req(b, cwd_len, tok_len) in
      let _af = fm_wr16_le(b, 16384, 1) in
      let _sc = fm_memcopy(b, 12288, 16386, sock_len) in
      let _sz = fm_wr8(b, 16386 + sock_len, 0) in
      let _t0 = fm_wr64_le(b, 16512, 2) in
      let _t1 = fm_wr64_le(b, 16520, 0) in
      let fd = sys_socket(1, 1, 0) in
      fd < 0 ? 1 :
      (let _rto = sys_setsockopt(fd, 1, 20, b + 16512, 16) in
       let _sto = sys_setsockopt(fd, 1, 21, b + 16512, 16) in
       let cr = sys_connect(fd, b + 16384, 2 + sock_len + 1) in
       cr != 0 ? (let _c = sys_close(fd) in 1) :
       (let wrc = fm_write_all(b, fd, 20480, req_len) in
        wrc != 0 ? (let _c = sys_close(fd) in 1) :
        (let rlen = fm_read_resp(b, fd) in
         let _cl = sys_close(fd) in
         rlen <= 0 ? 1 :
         (let prc = fm_parse_resp(b, rlen) in
          prc != 0 ? 1 :
          (let rtok_len = fm_get64(b, 12) in
           let _tz = fm_wr8(b, 4280320 + rtok_len, 0) in
           let ow1 = fm_write_all(b, 1, 4280320, rtok_len + 1) in
           ow1 != 0 ? 1 :
           (let paths_len = fm_get64(b, 18) - 4325376 in
            paths_len > 0 ? fm_write_all(b, 1, 4325376, paths_len) : 0))))))))));
