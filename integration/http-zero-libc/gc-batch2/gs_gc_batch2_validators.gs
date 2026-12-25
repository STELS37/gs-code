// Pure-GS zero-libc replacement for gc-batch2/gs_gc_batch2_validators.c
// Commands: issuance-mode, legacy-chain, call-id, client-op-id

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

fn hex_ch(n:int) -> int = let d = n & 15 in d < 10 ? 48 + d : 87 + d;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

// ECMA whitespace check
fn is_ecma_ws(cp:int) -> int =
  (cp == 9 || cp == 10 || cp == 11 || cp == 12 || cp == 13 || cp == 32 ||
   cp == 160 || cp == 5760 || cp == 8232 || cp == 8233 || cp == 8239 ||
   cp == 8287 || cp == 12288 || cp == 65279 ||
   (cp >= 8192 && cp <= 8202)) ? 1 : 0;

// String length via iterate up to 4096
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let z = done != 0 ? 0 :
    (cli_argv_byte(rd64(b, 8), i) == 0 ? wr64(b, 0, 1) + wr64(b, 16, i) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn slen(b:int, ai:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, ai) + wr64(b, 16, 4096) in
  let b1 = z >= 0 ? iterate(slen_step, 4096, b) : b in
  rd64(b1, 16);

// JSON-escaped string writer
effect(write)
fn write_json_char(c:int) -> int =
  c == 34 ? put_u56(1, 23644, 2) :
  (c == 92 ? put_u56(1, 23644, 2) :
  (c == 10 ? put_u56(1, 28252, 2) :
  (c == 13 ? put_u56(1, 29276, 2) :
  (c == 9 ? put_u56(1, 29788, 2) :
  (c < 32 ? put_u56(1, 317240924, 4) + sys_write_byte(1, hex_ch(c >> 4)) + sys_write_byte(1, hex_ch(c)) :
   sys_write_byte(1, c))))));

effect(write)
fn write_json_byte(c:int) -> int =
  c == 34 ? sys_write_byte(1, 92) + sys_write_byte(1, 34) :
  (c == 92 ? sys_write_byte(1, 92) + sys_write_byte(1, 92) :
  (c == 10 ? sys_write_byte(1, 92) + sys_write_byte(1, 110) :
  (c == 13 ? sys_write_byte(1, 92) + sys_write_byte(1, 114) :
  (c == 9 ? sys_write_byte(1, 92) + sys_write_byte(1, 116) :
  (c < 32 ? sys_write_byte(1, 92) + sys_write_byte(1, 117) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, hex_ch(c >> 4)) + sys_write_byte(1, hex_ch(c)) :
   sys_write_byte(1, c))))));

effect(mmap, write)
fn jesc_step(b:int, i:int) -> int =
  let len = rd64(b, 16) in
  let z = i >= len ? 0 : write_json_byte(cli_argv_byte(rd64(b, 8), i)) in
  z >= 0 ? b : b;
effect(mmap, write)
fn write_json_str(b:int, ai:int) -> int =
  let len = slen(b, ai) in
  let z = wr64(b, 8, ai) + wr64(b, 16, len) in
  let w0 = sys_write_byte(1, 34) in
  let b1 = z >= 0 ? iterate(jesc_step, 4096, b) : b in
  let w1 = sys_write_byte(1, 34) in
  w0 + w1 + (b1 >= 0 ? 0 : 0);

// UTF-8 scanner over argv[ai]: computes all_ws (b[40]), first_cp (b[48]), last_cp (b[56]), utf16_len (b[64])
effect(mmap)
fn u8_step(b:int, k:int) -> int =
  let pos = rd64(b, 24) in
  let len = rd64(b, 16) in
  let z = pos >= len ? 0 :
    let ai = rd64(b, 8) in
    let b0 = cli_argv_byte(ai, pos) & 255 in
    let rem = len - pos in
    let step =
      b0 < 128 ? 1 :
      (((b0 & 224) == 192 && rem >= 2) ? 2 :
      (((b0 & 240) == 224 && rem >= 3) ? 3 :
      (((b0 & 248) == 240 && rem >= 4) ? 4 : 1))) in
    let cp =
      step == 1 ? b0 :
      (step == 2 ? (((b0 & 31) << 6) | (cli_argv_byte(ai, pos + 1) & 63)) :
      (step == 3 ? (((b0 & 15) << 12) | ((cli_argv_byte(ai, pos + 1) & 63) << 6) | (cli_argv_byte(ai, pos + 2) & 63)) :
       (((b0 & 7) << 18) | ((cli_argv_byte(ai, pos + 1) & 63) << 12) | ((cli_argv_byte(ai, pos + 2) & 63) << 6) | (cli_argv_byte(ai, pos + 3) & 63)))) in
    let fset = rd64(b, 32) in
    let u = cp > 65535 ? 2 : 1 in
    (fset == 0 ? wr64(b, 32, 1) + wr64(b, 48, cp) : 0) +
    wr64(b, 56, cp) +
    wr64(b, 64, rd64(b, 64) + u) +
    (is_ecma_ws(cp) == 0 ? wr64(b, 40, 0) : 0) +
    wr64(b, 24, pos + step) in
  z >= 0 ? b : b;
effect(mmap)
fn scan_utf8(b:int, ai:int) -> int =
  let len = slen(b, ai) in
  let z = wr64(b, 8, ai) + wr64(b, 16, len) + wr64(b, 24, 0) + wr64(b, 32, 0) +
          wr64(b, 40, 1) + wr64(b, 48, 0) + wr64(b, 56, 0) + wr64(b, 64, 0) in
  let b1 = z >= 0 ? iterate(u8_step, 4096, b) : b in
  b1;

// Strict signed i64 parser (no leading + allowed in gc-batch2)
effect(mmap)
fn pi_step(b:int, i:int) -> int =
  let st = rd64(b, 24) in
  let z = st != 0 ? 0 :
    let ai = rd64(b, 8) in
    let neg = rd64(b, 48) in
    let c = cli_argv_byte(ai, rd64(b, 56) + i) in
    c == 0 ? (i == 0 ? wr64(b, 24, 2) : wr64(b, 24, 1)) :
    (is_dig(c) == 0 ? wr64(b, 24, 2) :
      let d = c - 48 in
      let acc = rd64(b, 40) in
      let ov = (acc > 922337203685477580 || (acc == 922337203685477580 && d > (neg == 1 ? 8 : 7))) ? 1 : 0 in
      ov == 1 ? wr64(b, 24, 2) :
      (acc == 922337203685477580 && d == 8 && neg == 1 ?
        wr64(b, 40, 0) + wr64(b, 64, 1) :
        wr64(b, 40, acc * 10 + d))) in
  z >= 0 ? b : b;
effect(mmap)
fn parse_pos_safe(b:int, ai:int) -> int =
  // Returns parsed value >= 1 and <= 9007199254740991, or 0 on error/out-of-range
  let c0 = cli_argv_byte(ai, 0) in
  (c0 == 0 || c0 == 45) ? 0 :
  let z = wr64(b, 8, ai) + wr64(b, 24, 0) + wr64(b, 40, 0) + wr64(b, 48, 0) + wr64(b, 56, 0) + wr64(b, 64, 0) in
  let b1 = z >= 0 ? iterate(pi_step, 128, b) : b in
  rd64(b1, 24) != 1 ? 0 :
  let v = rd64(b1, 40) in
  (v < 1 || v > 9007199254740991) ? 0 : v;

effect(write, exit_group)
fn emit_err_bad_args() -> int =
  let w = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,101)+sys_write_byte(1,114)+sys_write_byte(1,114)+sys_write_byte(1,111)+sys_write_byte(1,114)+sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+sys_write_byte(1,98)+sys_write_byte(1,97)+sys_write_byte(1,100)+sys_write_byte(1,95)+sys_write_byte(1,97)+sys_write_byte(1,114)+sys_write_byte(1,103)+sys_write_byte(1,115)+sys_write_byte(1,34)+sys_write_byte(1,125)+sys_write_byte(1,10) in
  sys_exit(w < (0 - 1000000) ? 99 : 2);

// Helper to write literal strings via put_u56 (little-endian packed bytes)
effect(write, exit_group)
fn cmd_issuance_mode(argc:int) -> int =
  argc != 4 ? emit_err_bad_args() :
  let is_gcn = eq_u56(2, 0, 5129031, 4) in
  let is_gusd = eq_u56(2, 0, 1146312007, 5) in
  let is_gfiat = eq_u56(3, 0, 499850503783, 6) in
  let mode = is_gcn == 1 ? 1 : ((is_gusd == 1 || (cli_argv_byte(2, 0) == 71 && is_gfiat == 1)) ? 2 : 0) in
  let w = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 109) + sys_write_byte(1, 111) +
          sys_write_byte(1, 100) + sys_write_byte(1, 101) + sys_write_byte(1, 34) + sys_write_byte(1, 58) +
          sys_write_byte(1, 34) +
          (mode == 1 ?
            (sys_write_byte(1, 102) + sys_write_byte(1, 105) + sys_write_byte(1, 120) + sys_write_byte(1, 101) + sys_write_byte(1, 100)) :
          (mode == 2 ?
            (sys_write_byte(1, 101) + sys_write_byte(1, 120) + sys_write_byte(1, 112) + sys_write_byte(1, 97) +
             sys_write_byte(1, 110) + sys_write_byte(1, 100) + sys_write_byte(1, 97) + sys_write_byte(1, 98) +
             sys_write_byte(1, 108) + sys_write_byte(1, 101)) :
            (sys_write_byte(1, 101) + sys_write_byte(1, 120) + sys_write_byte(1, 116) + sys_write_byte(1, 101) +
             sys_write_byte(1, 114) + sys_write_byte(1, 110) + sys_write_byte(1, 97) + sys_write_byte(1, 108)))) +
          sys_write_byte(1, 34) + sys_write_byte(1, 125) + sys_write_byte(1, 10) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(mmap, write, exit_group)
fn cmd_legacy_chain(b:int, argc:int) -> int =
  argc != 4 ? emit_err_bad_args() :
  let is_gusd = eq_u56(2, 0, 1146312007, 5) in
  let b1 = scan_utf8(b, 3) in
  let all_ws = rd64(b1, 40) in
  let keep = ((is_gusd == 0 && cli_argv_byte(3, 0) != 0 && all_ws == 0) ? 1 : 0) in
  let w0 = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 99) + sys_write_byte(1, 104) +
           sys_write_byte(1, 97) + sys_write_byte(1, 105) + sys_write_byte(1, 110) + sys_write_byte(1, 34) + sys_write_byte(1, 58) in
  let w1 = keep == 1 ? write_json_str(b1, 3) :
           (sys_write_byte(1, 110) + sys_write_byte(1, 117) + sys_write_byte(1, 108) + sys_write_byte(1, 108)) in
  let w2 = sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 105) + sys_write_byte(1, 110) +
           sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 110) +
           sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 95) + sys_write_byte(1, 103) +
           sys_write_byte(1, 117) + sys_write_byte(1, 115) + sys_write_byte(1, 100) + sys_write_byte(1, 34) +
           sys_write_byte(1, 58) + sys_write_byte(1, 48 + is_gusd) + sys_write_byte(1, 125) + sys_write_byte(1, 10) in
  let w = w0 + w1 + w2 in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(mmap, read)
fn read_stdin_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let got = rd64(b, 8) in
  let z = (done != 0 || got >= 32) ? 0 :
    (let n = sys_read(0, b + 1024 + got, 32 - got) in
     n < 0 ? wr64(b, 0, 2) :
     (n == 0 ? wr64(b, 0, 1) : wr64(b, 8, got + n))) in
  z >= 0 ? b : b;

effect(mmap, write)
fn emit_call_id_hex(b:int, i:int) -> int =
  let v = buf_byte(b, 1024 + i) & 255 in
  let w = sys_write_byte(1, hex_ch(v >> 4)) + sys_write_byte(1, hex_ch(v)) in
  w >= 0 ? b : b;

effect(mmap, read, write, exit_group)
fn cmd_call_id(b:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, 0) in
  let b1 = z >= 0 ? iterate(read_stdin_step, 33, b) : b in
  rd64(b1, 0) == 2 ? sys_exit(3) :
  rd64(b1, 8) != 16 ?
    (let w = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,101)+sys_write_byte(1,114)+sys_write_byte(1,114)+
             sys_write_byte(1,111)+sys_write_byte(1,114)+sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+
             sys_write_byte(1,114)+sys_write_byte(1,97)+sys_write_byte(1,110)+sys_write_byte(1,103)+sys_write_byte(1,101)+
             sys_write_byte(1,95)+sys_write_byte(1,101)+sys_write_byte(1,114)+sys_write_byte(1,114)+sys_write_byte(1,111)+
             sys_write_byte(1,114)+sys_write_byte(1,34)+sys_write_byte(1,44)+sys_write_byte(1,34)+sys_write_byte(1,114)+
             sys_write_byte(1,101)+sys_write_byte(1,97)+sys_write_byte(1,115)+sys_write_byte(1,111)+sys_write_byte(1,110)+
             sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+sys_write_byte(1,99)+sys_write_byte(1,97)+
             sys_write_byte(1,108)+sys_write_byte(1,108)+sys_write_byte(1,32)+sys_write_byte(1,105)+sys_write_byte(1,100)+
             sys_write_byte(1,32)+sys_write_byte(1,101)+sys_write_byte(1,110)+sys_write_byte(1,116)+sys_write_byte(1,114)+
             sys_write_byte(1,111)+sys_write_byte(1,112)+sys_write_byte(1,121)+sys_write_byte(1,32)+sys_write_byte(1,109)+
             sys_write_byte(1,117)+sys_write_byte(1,115)+sys_write_byte(1,116)+sys_write_byte(1,32)+sys_write_byte(1,98)+
             sys_write_byte(1,101)+sys_write_byte(1,32)+sys_write_byte(1,101)+sys_write_byte(1,120)+sys_write_byte(1,97)+
             sys_write_byte(1,99)+sys_write_byte(1,116)+sys_write_byte(1,108)+sys_write_byte(1,121)+sys_write_byte(1,32)+
             sys_write_byte(1,49)+sys_write_byte(1,54)+sys_write_byte(1,32)+sys_write_byte(1,98)+sys_write_byte(1,121)+
             sys_write_byte(1,116)+sys_write_byte(1,101)+sys_write_byte(1,115)+sys_write_byte(1,34)+sys_write_byte(1,125)+
             sys_write_byte(1,10) in
     sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let w0 = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,105)+sys_write_byte(1,100)+
            sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+sys_write_byte(1,99) in
   let b2 = iterate(emit_call_id_hex, 16, b1) in
   let w1 = sys_write_byte(1,34)+sys_write_byte(1,125)+sys_write_byte(1,10) in
   sys_exit((w0 + w1 + (b2 >= 0 ? 0 : 0)) < (0 - 1000000) ? 99 : 0));

effect(mmap, write, exit_group)
fn cmd_client_op_id(b:int, argc:int) -> int =
  argc != 5 ? emit_err_bad_args() :
  let max_len = parse_pos_safe(b, 3) in
  let min_len = parse_pos_safe(b, 4) in
  ((max_len == 0 || min_len == 0 || max_len < min_len) ?
    (let w = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,101)+sys_write_byte(1,114)+sys_write_byte(1,114)+
             sys_write_byte(1,111)+sys_write_byte(1,114)+sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+
             sys_write_byte(1,105)+sys_write_byte(1,110)+sys_write_byte(1,118)+sys_write_byte(1,97)+sys_write_byte(1,108)+
             sys_write_byte(1,105)+sys_write_byte(1,100)+sys_write_byte(1,95)+sys_write_byte(1,98)+sys_write_byte(1,111)+
             sys_write_byte(1,117)+sys_write_byte(1,110)+sys_write_byte(1,100)+sys_write_byte(1,115)+sys_write_byte(1,34)+
             sys_write_byte(1,125)+sys_write_byte(1,10) in
     sys_exit(w < (0 - 1000000) ? 99 : 2)) :
    let b1 = scan_utf8(b, 2) in
    let raw_len = rd64(b1, 16) in
    let bad_ws = raw_len == 0 ? 0 :
      ((is_ecma_ws(rd64(b1, 48)) == 1 || is_ecma_ws(rd64(b1, 56)) == 1) ? 1 : 0) in
    let u16_len = rd64(b1, 64) in
    let ok = ((bad_ws == 0 && u16_len >= min_len && u16_len <= max_len) ? 1 : 0) in
    let w0 = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,111)+sys_write_byte(1,107)+
             sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,48+ok)+
             sys_write_byte(1,44)+sys_write_byte(1,34)+sys_write_byte(1,118)+sys_write_byte(1,97)+
             sys_write_byte(1,108)+sys_write_byte(1,117)+sys_write_byte(1,101)+sys_write_byte(1,34)+sys_write_byte(1,58) in
    let w1 = ok == 1 ? write_json_str(b1, 2) :
             (sys_write_byte(1,110)+sys_write_byte(1,117)+sys_write_byte(1,108)+sys_write_byte(1,108)) in
    let w2 = sys_write_byte(1,125)+sys_write_byte(1,10) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ?
    (let w = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,101)+sys_write_byte(1,114)+sys_write_byte(1,114)+
             sys_write_byte(1,111)+sys_write_byte(1,114)+sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+
             sys_write_byte(1,109)+sys_write_byte(1,105)+sys_write_byte(1,115)+sys_write_byte(1,115)+sys_write_byte(1,105)+
             sys_write_byte(1,110)+sys_write_byte(1,103)+sys_write_byte(1,95)+sys_write_byte(1,99)+sys_write_byte(1,111)+
             sys_write_byte(1,109)+sys_write_byte(1,109)+sys_write_byte(1,97)+sys_write_byte(1,110)+sys_write_byte(1,100)+
             sys_write_byte(1,34)+sys_write_byte(1,125)+sys_write_byte(1,10) in
     sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  let b = sys_mmap_rw(4096) in
  let is_im = ((eq_u56(1, 0, 27987387555738473, 7) == 1 && eq_u56(1, 7, 111482040560997, 7) == 1) ? 1 : 0) in
  let is_lc = ((eq_u56(1, 0, 12799841694868844, 7) == 1 && eq_u56(1, 7, 474214393955, 6) == 1) ? 1 : 0) in
  let is_ci = ((eq_u56(1, 0, 28263141484552547, 7) == 1 && cli_argv_byte(1, 7) == 0) ? 1 : 0) in
  let is_co = ((eq_u56(1, 0, 12794391448611939, 7) == 1 && eq_u56(1, 7, 431261315183, 6) == 1) ? 1 : 0) in
  is_im == 1 ? cmd_issuance_mode(argc) :
  is_lc == 1 ? cmd_legacy_chain(b, argc) :
  is_ci == 1 ? cmd_call_id(b) :
  is_co == 1 ? cmd_client_op_id(b, argc) :
  (let w = sys_write_byte(1,123)+sys_write_byte(1,34)+sys_write_byte(1,101)+sys_write_byte(1,114)+sys_write_byte(1,114)+
           sys_write_byte(1,111)+sys_write_byte(1,114)+sys_write_byte(1,34)+sys_write_byte(1,58)+sys_write_byte(1,34)+
           sys_write_byte(1,117)+sys_write_byte(1,110)+sys_write_byte(1,107)+sys_write_byte(1,110)+sys_write_byte(1,111)+
           sys_write_byte(1,119)+sys_write_byte(1,110)+sys_write_byte(1,95)+sys_write_byte(1,99)+sys_write_byte(1,111)+
           sys_write_byte(1,109)+sys_write_byte(1,109)+sys_write_byte(1,97)+sys_write_byte(1,110)+sys_write_byte(1,100)+
           sys_write_byte(1,34)+sys_write_byte(1,125)+sys_write_byte(1,10) in
   sys_exit(w < (0 - 1000000) ? 99 : 2));
