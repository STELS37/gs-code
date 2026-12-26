// Pure-GS zero-libc Unified Multi-Target Capability Router (ARCH-2)
// Connects single typed IR frontend to pluggable backends (x86_64-elf, aarch64-elf, wasm32)
// with an explicit 7-bit capability mask and fail-closed pre-codegen validation.
//
// Capability bits:
//   1  = compute
//   2  = clock
//   4  = fs_ro
//   8  = net_tcp
//   16 = frame_budget_ms
//   32 = audio
//   64 = storage_cas
//
// Targets:
//   1 = x86_64-linux  (backend=x86_64-elf,  format=ELF64,  caps=127)
//   2 = aarch64-linux (backend=aarch64-elf, format=ELF64,  caps=17)
//   3 = wasm32        (backend=wasm32,      format=WASM32, caps=19)
//
// Exit codes:
//   0 = OK
//   1 = usage / selftest failure
//   2 = unknown target or unknown capability
//   3 = CAP_UNSUPPORTED_ON_TARGET (fail-closed)

/// [target cap router] tcr ub. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn tcr_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// [target cap router] tcr wr b. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn tcr_wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? (off + 1) : (off + 1);

/// [target cap router] target caps. Params: (tid). Returns: int (negative/non-zero signals contract error).
fn target_caps(tid:int) -> int =
  (tid == 1) ? 127 :
  (tid == 2) ? 17 :
  (tid == 3) ? 19 : 0;

/// [target cap router] target supports. Params: (tid, req_mask). Returns: int (negative/non-zero signals contract error).
fn target_supports(tid:int, req_mask:int) -> int =
  let c = target_caps(tid) in
  ((c > 0) && ((req_mask & c) == req_mask)) ? 1 : 0;

/// [target cap router] target missing mask. Params: (tid, req_mask). Returns: int (negative/non-zero signals contract error).
fn target_missing_mask(tid:int, req_mask:int) -> int =
  let c = target_caps(tid) in
  req_mask & (req_mask ^ c);

/// [target cap router] cstrlen step. Params: (acc, i, p). Returns: int (negative/non-zero signals contract error).
fn cstrlen_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (tcr_ub(p, i) == 0 ? (0 - i - 1) : (i + 1));

/// [target cap router] cstrlen. Params: (p). Returns: int (negative/non-zero signals contract error).
fn cstrlen(p:int) -> int =
  let r = iterate(cstrlen_step, 256, 0, p) in
  r < 0 ? (0 - r - 1) : r;

// Copy C-string at ptr stored in buf[2048..2055] via iterate
/// [target cap router] put cstr step. Params: (pos, i, b). Returns: int (negative/non-zero signals contract error).
fn put_cstr_step(pos:int, i:int, b:int) -> int =
  let p = buf_byte(b, 2048) | (buf_byte(b, 2049) << 8) | (buf_byte(b, 2050) << 16) | (buf_byte(b, 2051) << 24) |
          (buf_byte(b, 2052) << 32) | (buf_byte(b, 2053) << 40) | (buf_byte(b, 2054) << 48) | (buf_byte(b, 2055) << 56) in
  let c = tcr_ub(p, i) in
  (pos < 0) ? pos :
  (c == 0) ? (0 - pos - 1) : tcr_wr_b(b, pos, c);

/// [target cap router] save ptr. Params: (b, off, p). Returns: int (negative/non-zero signals contract error).
fn save_ptr(b:int, off:int, p:int) -> int =
  let o1 = tcr_wr_b(b, off, p) in
  let o2 = tcr_wr_b(b, o1, p >> 8) in
  let o3 = tcr_wr_b(b, o2, p >> 16) in
  let o4 = tcr_wr_b(b, o3, p >> 24) in
  let o5 = tcr_wr_b(b, o4, p >> 32) in
  let o6 = tcr_wr_b(b, o5, p >> 40) in
  let o7 = tcr_wr_b(b, o6, p >> 48) in
  tcr_wr_b(b, o7, p >> 56);

/// [target cap router] put cstr. Params: (b, pos, p). Returns: int (negative/non-zero signals contract error).
fn put_cstr(b:int, pos:int, p:int) -> int =
  let s = save_ptr(b, 2048, p) in
  let r = iterate(put_cstr_step, 128, pos + (s & 0), b) in
  r < 0 ? (0 - r - 1) : r;

/// [target cap router] put uint. Params: (b, pos, v). Returns: int (negative/non-zero signals contract error).
fn put_uint(b:int, pos:int, v:int) -> int =
  (v < 10) ? tcr_wr_b(b, pos, 48 + v) :
  (v < 100) ?
    let q = v / 10 in
    let p1 = tcr_wr_b(b, pos, 48 + q) in
    tcr_wr_b(b, p1, 48 + (v - q * 10)) :
  let q = v / 100 in
  let rem = v - q * 100 in
  let t = rem / 10 in
  let p1 = tcr_wr_b(b, pos, 48 + q) in
  let p2 = tcr_wr_b(b, p1, 48 + t) in
  tcr_wr_b(b, p2, 48 + (rem - t * 10));

/// [target cap router] put ch2. Params: (b, p, c0, c1). Returns: int (negative/non-zero signals contract error).
fn put_ch2(b:int, p:int, c0:int, c1:int) -> int =
  tcr_wr_b(b, tcr_wr_b(b, p, c0), c1);

/// [target cap router] put ch4. Params: (b, p, c0, c1, c2, c3). Returns: int (negative/non-zero signals contract error).
fn put_ch4(b:int, p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  put_ch2(b, put_ch2(b, p, c0, c1), c2, c3);

/// [target cap router] put str x86. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_str_x86(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 120, 56, 54, 95) in
  let p2 = put_ch4(b, p1, 54, 52, 45, 108) in
  put_ch4(b, p2, 105, 110, 117, 120);

/// [target cap router] put str aarch. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_str_aarch(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 97, 97, 114, 99) in
  let p2 = put_ch4(b, p1, 104, 54, 52, 45) in
  let p3 = put_ch4(b, p2, 108, 105, 110, 117) in
  tcr_wr_b(b, p3, 120);

/// [target cap router] put str wasm. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_str_wasm(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 119, 97, 115, 109) in
  put_ch2(b, p1, 51, 50);

/// [target cap router] put str elf64. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_str_elf64(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 69, 76, 70, 54) in
  tcr_wr_b(b, p1, 52);

/// [target cap router] put str wasm32 fmt. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_str_wasm32_fmt(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 87, 65, 83, 77) in
  put_ch2(b, p1, 51, 50);

/// [target cap router] put str target. Params: (b, p, tid). Returns: int (negative/non-zero signals contract error).
fn put_str_target(b:int, p:int, tid:int) -> int =
  (tid == 1) ? put_str_x86(b, p) :
  (tid == 2) ? put_str_aarch(b, p) :
  (tid == 3) ? put_str_wasm(b, p) : p;

/// [target cap router] put backend name. Params: (b, p, tid). Returns: int (negative/non-zero signals contract error).
fn put_backend_name(b:int, p:int, tid:int) -> int =
  (tid == 1) ?
    let p1 = put_ch4(b, p, 120, 56, 54, 95) in
    let p2 = put_ch4(b, p1, 54, 52, 45, 101) in
    put_ch2(b, p2, 108, 102) :
  (tid == 2) ?
    let p1 = put_ch4(b, p, 97, 97, 114, 99) in
    let p2 = put_ch4(b, p1, 104, 54, 52, 45) in
    let p3 = put_ch2(b, p2, 101, 108) in
    tcr_wr_b(b, p3, 102) :
  (tid == 3) ? put_str_wasm(b, p) : p;

/// [target cap router] match x86 64 linux. Params: (p). Returns: int (negative/non-zero signals contract error).
fn match_x86_64_linux(p:int) -> int =
  (cstrlen(p) == 12) &&
  (tcr_ub(p, 0) == 120) && (tcr_ub(p, 1) == 56) && (tcr_ub(p, 2) == 54) && (tcr_ub(p, 3) == 95) &&
  (tcr_ub(p, 4) == 54) && (tcr_ub(p, 5) == 52) && (tcr_ub(p, 6) == 45) && (tcr_ub(p, 7) == 108) &&
  (tcr_ub(p, 8) == 105) && (tcr_ub(p, 9) == 110) && (tcr_ub(p, 10) == 117) && (tcr_ub(p, 11) == 120) ? 1 : 0;

/// [target cap router] match aarch64 linux. Params: (p). Returns: int (negative/non-zero signals contract error).
fn match_aarch64_linux(p:int) -> int =
  (cstrlen(p) == 13) &&
  (tcr_ub(p, 0) == 97) && (tcr_ub(p, 1) == 97) && (tcr_ub(p, 2) == 114) && (tcr_ub(p, 3) == 99) &&
  (tcr_ub(p, 4) == 104) && (tcr_ub(p, 5) == 54) && (tcr_ub(p, 6) == 52) && (tcr_ub(p, 7) == 45) &&
  (tcr_ub(p, 8) == 108) && (tcr_ub(p, 9) == 105) && (tcr_ub(p, 10) == 110) && (tcr_ub(p, 11) == 117) &&
  (tcr_ub(p, 12) == 120) ? 1 : 0;

/// [target cap router] match wasm32. Params: (p). Returns: int (negative/non-zero signals contract error).
fn match_wasm32(p:int) -> int =
  (cstrlen(p) == 6) &&
  (tcr_ub(p, 0) == 119) && (tcr_ub(p, 1) == 97) && (tcr_ub(p, 2) == 115) &&
  (tcr_ub(p, 3) == 109) && (tcr_ub(p, 4) == 51) && (tcr_ub(p, 5) == 50) ? 1 : 0;

/// [target cap router] parse target id. Params: (p). Returns: int (negative/non-zero signals contract error).
fn parse_target_id(p:int) -> int =
  (match_x86_64_linux(p) == 1) ? 1 :
  (match_aarch64_linux(p) == 1) ? 2 :
  (match_wasm32(p) == 1) ? 3 : 0;

/// [target cap router] match selftest. Params: (p). Returns: int (negative/non-zero signals contract error).
fn match_selftest(p:int) -> int =
  (cstrlen(p) == 10) &&
  (tcr_ub(p, 0) == 45) && (tcr_ub(p, 1) == 45) && (tcr_ub(p, 2) == 115) && (tcr_ub(p, 3) == 101) &&
  (tcr_ub(p, 4) == 108) && (tcr_ub(p, 5) == 102) && (tcr_ub(p, 6) == 116) && (tcr_ub(p, 7) == 101) &&
  (tcr_ub(p, 8) == 115) && (tcr_ub(p, 9) == 116) ? 1 : 0;

/// [target cap router] match matrix. Params: (p). Returns: int (negative/non-zero signals contract error).
fn match_matrix(p:int) -> int =
  (cstrlen(p) == 6) &&
  (tcr_ub(p, 0) == 109) && (tcr_ub(p, 1) == 97) && (tcr_ub(p, 2) == 116) &&
  (tcr_ub(p, 3) == 114) && (tcr_ub(p, 4) == 105) && (tcr_ub(p, 5) == 120) ? 1 : 0;

/// [target cap router] match route. Params: (p). Returns: int (negative/non-zero signals contract error).
fn match_route(p:int) -> int =
  (cstrlen(p) == 5) &&
  (tcr_ub(p, 0) == 114) && (tcr_ub(p, 1) == 111) && (tcr_ub(p, 2) == 117) &&
  (tcr_ub(p, 3) == 116) && (tcr_ub(p, 4) == 101) ? 1 : 0;

/// [target cap router] match tok compute. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_compute(p:int, s:int, n:int) -> int =
  (n == 7) && (tcr_ub(p, s) == 99) && (tcr_ub(p, s + 1) == 111) && (tcr_ub(p, s + 2) == 109) &&
  (tcr_ub(p, s + 3) == 112) && (tcr_ub(p, s + 4) == 117) && (tcr_ub(p, s + 5) == 116) && (tcr_ub(p, s + 6) == 101) ? 1 : 0;

/// [target cap router] match tok clock. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_clock(p:int, s:int, n:int) -> int =
  (n == 5) && (tcr_ub(p, s) == 99) && (tcr_ub(p, s + 1) == 108) && (tcr_ub(p, s + 2) == 111) &&
  (tcr_ub(p, s + 3) == 99) && (tcr_ub(p, s + 4) == 107) ? 1 : 0;

/// [target cap router] match tok fs ro. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_fs_ro(p:int, s:int, n:int) -> int =
  (n == 5) && (tcr_ub(p, s) == 102) && (tcr_ub(p, s + 1) == 115) && (tcr_ub(p, s + 2) == 95) &&
  (tcr_ub(p, s + 3) == 114) && (tcr_ub(p, s + 4) == 111) ? 1 : 0;

/// [target cap router] match tok net tcp. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_net_tcp(p:int, s:int, n:int) -> int =
  (n == 7) && (tcr_ub(p, s) == 110) && (tcr_ub(p, s + 1) == 101) && (tcr_ub(p, s + 2) == 116) &&
  (tcr_ub(p, s + 3) == 95) && (tcr_ub(p, s + 4) == 116) && (tcr_ub(p, s + 5) == 99) && (tcr_ub(p, s + 6) == 112) ? 1 : 0;

/// [target cap router] match tok frame. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_frame(p:int, s:int, n:int) -> int =
  (n == 15) && (tcr_ub(p, s) == 102) && (tcr_ub(p, s + 1) == 114) && (tcr_ub(p, s + 2) == 97) &&
  (tcr_ub(p, s + 3) == 109) && (tcr_ub(p, s + 4) == 101) && (tcr_ub(p, s + 5) == 95) &&
  (tcr_ub(p, s + 6) == 98) && (tcr_ub(p, s + 7) == 117) && (tcr_ub(p, s + 8) == 100) &&
  (tcr_ub(p, s + 9) == 103) && (tcr_ub(p, s + 10) == 101) && (tcr_ub(p, s + 11) == 116) &&
  (tcr_ub(p, s + 12) == 95) && (tcr_ub(p, s + 13) == 109) && (tcr_ub(p, s + 14) == 115) ? 1 : 0;

/// [target cap router] match tok audio. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_audio(p:int, s:int, n:int) -> int =
  (n == 5) && (tcr_ub(p, s) == 97) && (tcr_ub(p, s + 1) == 117) && (tcr_ub(p, s + 2) == 100) &&
  (tcr_ub(p, s + 3) == 105) && (tcr_ub(p, s + 4) == 111) ? 1 : 0;

/// [target cap router] match tok storage. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn match_tok_storage(p:int, s:int, n:int) -> int =
  (n == 11) && (tcr_ub(p, s) == 115) && (tcr_ub(p, s + 1) == 116) && (tcr_ub(p, s + 2) == 111) &&
  (tcr_ub(p, s + 3) == 114) && (tcr_ub(p, s + 4) == 97) && (tcr_ub(p, s + 5) == 103) &&
  (tcr_ub(p, s + 6) == 101) && (tcr_ub(p, s + 7) == 95) && (tcr_ub(p, s + 8) == 99) &&
  (tcr_ub(p, s + 9) == 97) && (tcr_ub(p, s + 10) == 115) ? 1 : 0;

/// [target cap router] parse cap bit. Params: (p, s, n). Returns: int (negative/non-zero signals contract error).
fn parse_cap_bit(p:int, s:int, n:int) -> int =
  (match_tok_compute(p, s, n) == 1) ? 1 :
  (match_tok_clock(p, s, n) == 1) ? 2 :
  (match_tok_fs_ro(p, s, n) == 1) ? 4 :
  (match_tok_net_tcp(p, s, n) == 1) ? 8 :
  (match_tok_frame(p, s, n) == 1) ? 16 :
  (match_tok_audio(p, s, n) == 1) ? 32 :
  (match_tok_storage(p, s, n) == 1) ? 64 : 0;

// Packed state in acc for iterate: (start_idx << 8) | cap_mask; negative = error
/// [target cap router] parse caps step. Params: (acc, i, p). Returns: int (negative/non-zero signals contract error).
fn parse_caps_step(acc:int, i:int, p:int) -> int =
  (acc < 0) ? acc :
  let c = tcr_ub(p, i) in
  ((c == 44) || (c == 0)) ?
    let start = acc >> 8 in
    let mask = acc & 255 in
    let len = i - start in
    (len <= 0) ? (0 - 1) :
    let bit = parse_cap_bit(p, start, len) in
    (bit == 0) ? (0 - 1) : (((i + 1) << 8) | (mask | bit)) :
  acc;

/// [target cap router] parse caps mask. Params: (p). Returns: int (negative/non-zero signals contract error).
fn parse_caps_mask(p:int) -> int =
  let n = cstrlen(p) in
  (n == 0) ? (0 - 1) :
  let r = iterate(parse_caps_step, n + 1, 0, p) in
  (r < 0) ? (0 - 1) : (r & 255);

/// [target cap router] run selftest. Params: (none). Returns: int (negative/non-zero signals contract error).
fn run_selftest() -> int =
  let t1 = (target_caps(1) == 127) ? 1 : 0 in
  let t2 = (target_caps(2) == 17) ? 1 : 0 in
  let t3 = (target_caps(3) == 19) ? 1 : 0 in
  let t4 = (target_caps(0) == 0) ? 1 : 0 in
  let t5 = (target_supports(1, 127) == 1) ? 1 : 0 in
  let t6 = (target_supports(2, 17) == 1) ? 1 : 0 in
  let t7 = (target_supports(3, 19) == 1) ? 1 : 0 in
  let t8 = (target_supports(2, 8) == 0) ? 1 : 0 in
  let t9 = (target_supports(2, 2) == 0) ? 1 : 0 in
  let t10 = (target_supports(2, 64) == 0) ? 1 : 0 in
  let t11 = (target_supports(3, 8) == 0) ? 1 : 0 in
  let t12 = (target_supports(3, 32) == 0) ? 1 : 0 in
  let t13 = (target_supports(3, 4) == 0) ? 1 : 0 in
  let t14 = (target_missing_mask(2, 1 | 8) == 8) ? 1 : 0 in
  let t15 = (target_missing_mask(3, 1 | 2 | 4 | 32) == 36) ? 1 : 0 in
  let t16 = (target_supports(99, 1) == 0) ? 1 : 0 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16;

/// [target cap router] put cap name. Params: (b, p, bit). Returns: int (negative/non-zero signals contract error).
fn put_cap_name(b:int, p:int, bit:int) -> int =
  (bit == 1) ?
    let p1 = put_ch4(b, p, 99, 111, 109, 112) in
    let p2 = put_ch2(b, p1, 117, 116) in
    tcr_wr_b(b, p2, 101) :
  (bit == 2) ? tcr_wr_b(b, put_ch4(b, p, 99, 108, 111, 99), 107) :
  (bit == 4) ? tcr_wr_b(b, put_ch4(b, p, 102, 115, 95, 114), 111) :
  (bit == 8) ?
    let p1 = put_ch4(b, p, 110, 101, 116, 95) in
    let p2 = put_ch2(b, p1, 116, 99) in
    tcr_wr_b(b, p2, 112) :
  (bit == 16) ?
    let p1 = put_ch4(b, p, 102, 114, 97, 109) in
    let p2 = put_ch4(b, p1, 101, 95, 98, 117) in
    let p3 = put_ch4(b, p2, 100, 103, 101, 116) in
    let p4 = put_ch2(b, p3, 95, 109) in
    tcr_wr_b(b, p4, 115) :
  (bit == 32) ? tcr_wr_b(b, put_ch4(b, p, 97, 117, 100, 105), 111) :
  (bit == 64) ?
    let p1 = put_ch4(b, p, 115, 116, 111, 114) in
    let p2 = put_ch4(b, p1, 97, 103, 101, 95) in
    let p3 = put_ch2(b, p2, 99, 97) in
    tcr_wr_b(b, p3, 115) : p;

/// [target cap router] first missing bit. Params: (m). Returns: int (negative/non-zero signals contract error).
fn first_missing_bit(m:int) -> int =
  ((m & 1) != 0) ? 1 :
  ((m & 2) != 0) ? 2 :
  ((m & 4) != 0) ? 4 :
  ((m & 8) != 0) ? 8 :
  ((m & 16) != 0) ? 16 :
  ((m & 32) != 0) ? 32 :
  ((m & 64) != 0) ? 64 : 0;

/// [target cap router] put kv target. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_kv_target(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 32, 116, 97, 114) in
  put_ch4(b, p1, 103, 101, 116, 61);

/// [target cap router] put kv backend. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_kv_backend(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 32, 98, 97, 99) in
  let p2 = put_ch4(b, p1, 107, 101, 110, 100) in
  tcr_wr_b(b, p2, 61);

/// [target cap router] put kv format. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_kv_format(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 32, 102, 111, 114) in
  put_ch4(b, p1, 109, 97, 116, 61);

/// [target cap router] put kv caps. Params: (b, p). Returns: int (negative/non-zero signals contract error).
fn put_kv_caps(b:int, p:int) -> int =
  let p1 = put_ch4(b, p, 32, 99, 97, 112) in
  put_ch2(b, p1, 115, 61);

/// [target cap router] emit matrix row. Params: (b, p, tid). Returns: int (negative/non-zero signals contract error).
fn emit_matrix_row(b:int, p:int, tid:int) -> int =
  let p1 = put_str_target(b, p, tid) in
  let p2 = put_backend_name(b, put_kv_backend(b, p1), tid) in
  let p3 = put_kv_format(b, p2) in
  let p4 = (tid == 3) ? put_str_wasm32_fmt(b, p3) : put_str_elf64(b, p3) in
  let p5 = put_uint(b, put_kv_caps(b, p4), target_caps(tid)) in
  tcr_wr_b(b, p5, 10);

/// [target cap router] emit selftest ok. Params: (b, passed). Returns: int (negative/non-zero signals contract error).
fn emit_selftest_ok(b:int, passed:int) -> int =
  let p1 = put_ch4(b, 0, 84, 65, 82, 71) in
  let p2 = put_ch4(b, p1, 69, 84, 95, 67) in
  let p3 = put_ch4(b, p2, 65, 80, 95, 82) in
  let p4 = put_ch4(b, p3, 79, 85, 84, 69) in
  let p5 = put_ch4(b, p4, 82, 95, 83, 69) in
  let p6 = put_ch4(b, p5, 76, 70, 84, 69) in
  let p7 = put_ch4(b, p6, 83, 84, 95, 79) in
  let p8 = put_ch4(b, p7, 75, 32, 116, 101) in
  let p9 = put_ch4(b, p8, 115, 116, 115, 61) in
  let p10 = put_uint(b, p9, passed) in
  put_ch4(b, p10, 47, 49, 54, 10);

/// [target cap router] emit route ok. Params: (b, tid, req). Returns: int (negative/non-zero signals contract error).
fn emit_route_ok(b:int, tid:int, req:int) -> int =
  let p1 = put_ch4(b, 0, 82, 79, 85, 84) in
  let p2 = put_ch4(b, p1, 69, 95, 79, 75) in
  let p3 = put_str_target(b, put_kv_target(b, p2), tid) in
  let p4 = put_backend_name(b, put_kv_backend(b, p3), tid) in
  let p5 = put_kv_format(b, p4) in
  let p6 = (tid == 3) ? put_str_wasm32_fmt(b, p5) : put_str_elf64(b, p5) in
  let p7 = put_ch4(b, p6, 32, 114, 101, 113) in
  let p8 = put_uint(b, tcr_wr_b(b, p7, 61), req) in
  let p9 = put_uint(b, put_kv_caps(b, p8), target_caps(tid)) in
  tcr_wr_b(b, p9, 10);

/// [target cap router] emit err prefix. Params: (b). Returns: int (negative/non-zero signals contract error).
fn emit_err_prefix(b:int) -> int =
  let p1 = put_ch4(b, 0, 67, 65, 80, 95) in
  let p2 = put_ch4(b, p1, 82, 79, 85, 84) in
  let p3 = put_ch4(b, p2, 69, 82, 95, 69) in
  let p4 = put_ch4(b, p3, 82, 82, 32, 99) in
  put_ch4(b, p4, 111, 100, 101, 61);

/// [target cap router] emit err cap unsupported. Params: (b, tid, missing_mask). Returns: int (negative/non-zero signals contract error).
fn emit_err_cap_unsupported(b:int, tid:int, missing_mask:int) -> int =
  let p0 = emit_err_prefix(b) in
  let p1 = put_ch4(b, p0, 67, 65, 80, 95) in
  let p2 = put_ch4(b, p1, 85, 78, 83, 85) in
  let p3 = put_ch4(b, p2, 80, 80, 79, 82) in
  let p4 = put_ch4(b, p3, 84, 69, 68, 95) in
  let p5 = put_ch4(b, p4, 79, 78, 95, 84) in
  let p6 = put_ch4(b, p5, 65, 82, 71, 69) in
  let p7 = put_ch4(b, p6, 84, 32, 109, 105) in
  let p8 = put_ch4(b, p7, 115, 115, 105, 110) in
  let p9 = put_ch2(b, p8, 103, 61) in
  let p10 = put_cap_name(b, p9, first_missing_bit(missing_mask)) in
  let p11 = put_str_target(b, put_kv_target(b, p10), tid) in
  let p12 = put_ch4(b, p11, 32, 109, 105, 115) in
  let p13 = put_ch4(b, p12, 115, 105, 110, 103) in
  let p14 = put_ch4(b, p13, 95, 109, 97, 115) in
  let p15 = put_ch2(b, p14, 107, 61) in
  let p16 = put_uint(b, p15, missing_mask) in
  tcr_wr_b(b, p16, 10);

/// [target cap router] emit err target unknown. Params: (b, tptr). Returns: int (negative/non-zero signals contract error).
fn emit_err_target_unknown(b:int, tptr:int) -> int =
  let p0 = emit_err_prefix(b) in
  let p1 = put_ch4(b, p0, 84, 65, 82, 71) in
  let p2 = put_ch4(b, p1, 69, 84, 95, 85) in
  let p3 = put_ch4(b, p2, 78, 75, 78, 79) in
  let p4 = put_ch2(b, p3, 87, 78) in
  let p5 = put_cstr(b, put_kv_target(b, p4), tptr) in
  tcr_wr_b(b, p5, 10);

/// [target cap router] emit err cap unknown. Params: (b, cptr, tptr). Returns: int (negative/non-zero signals contract error).
fn emit_err_cap_unknown(b:int, cptr:int, tptr:int) -> int =
  let p0 = emit_err_prefix(b) in
  let p1 = put_ch4(b, p0, 67, 65, 80, 95) in
  let p2 = put_ch4(b, p1, 85, 78, 75, 78) in
  let p3 = put_ch4(b, p2, 79, 87, 78, 32) in
  let p4 = put_ch4(b, p3, 99, 97, 112, 61) in
  let p5 = put_cstr(b, p4, cptr) in
  let p6 = put_cstr(b, put_kv_target(b, p5), tptr) in
  tcr_wr_b(b, p6, 10);

/// [target cap router] emit usage. Params: (b). Returns: int (negative/non-zero signals contract error).
fn emit_usage(b:int) -> int =
  let p1 = put_ch4(b, 0, 117, 115, 97, 103) in
  let p2 = put_ch4(b, p1, 101, 58, 32, 45) in
  let p3 = put_ch4(b, p2, 45, 115, 101, 108) in
  let p4 = put_ch4(b, p3, 102, 116, 101, 115) in
  let p5 = put_ch4(b, p4, 116, 32, 124, 32) in
  let p6 = put_ch4(b, p5, 109, 97, 116, 114) in
  let p7 = put_ch4(b, p6, 105, 120, 32, 124) in
  let p8 = put_ch4(b, p7, 32, 114, 111, 117) in
  let p9 = put_ch4(b, p8, 116, 101, 32, 60) in
  let p10 = put_ch4(b, p9, 116, 97, 114, 103) in
  let p11 = put_ch4(b, p10, 101, 116, 62, 32) in
  let p12 = put_ch4(b, p11, 60, 99, 97, 112) in
  let p13 = put_ch2(b, p12, 115, 62) in
  tcr_wr_b(b, p13, 10);

effect(write, exit_group)
/// [target cap router] finish. Params: (fd, b, n, rc). Returns: int (negative/non-zero signals contract error).
fn finish(fd:int, b:int, n:int, rc:int) -> int =
  let w = sys_write(fd, b, n) in
  sys_exit(rc + (w & 0));

effect(write, exit_group)
/// [target cap router] handle route. Params: (b, tptr, cptr). Returns: int (negative/non-zero signals contract error).
fn handle_route(b:int, tptr:int, cptr:int) -> int =
  let tid = parse_target_id(tptr) in
  (tid == 0) ? finish(2, b, emit_err_target_unknown(b, tptr), 2) :
  let req = parse_caps_mask(cptr) in
  (req < 0) ? finish(2, b, emit_err_cap_unknown(b, cptr, tptr), 2) :
  let ok = target_supports(tid, req) in
  (ok == 1) ? finish(1, b, emit_route_ok(b, tid, req), 0) :
  finish(2, b, emit_err_cap_unsupported(b, tid, target_missing_mask(tid, req)), 3);

effect(mmap, write, exit_group)
/// [target cap router] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
fn main(argc_dummy:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let argc = cli_argc() in
  (argc < 2) ? finish(2, buf, emit_usage(buf), 1) :
  let a1 = cli_argv_ptr(1) in
  (match_selftest(a1) == 1) ?
    let p = run_selftest() in
    (p == 16) ? finish(1, buf, emit_selftest_ok(buf, p), 0) : sys_exit(1) :
  (match_matrix(a1) == 1) ?
    let n1 = emit_matrix_row(buf, 0, 1) in
    let n2 = emit_matrix_row(buf, n1, 2) in
    let n3 = emit_matrix_row(buf, n2, 3) in
    finish(1, buf, n3, 0) :
  ((match_route(a1) == 1) && (argc >= 4)) ?
    handle_route(buf, cli_argv_ptr(2), cli_argv_ptr(3)) :
  finish(2, buf, emit_usage(buf), 1);
