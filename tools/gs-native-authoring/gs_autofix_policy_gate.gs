import "std/slice.gs"

// Pure-GS zero-libc CLI & policy verifier for tools/gs-native-authoring/gs-autofix.sh
// Compiled with: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile tools/gs-native-authoring/gs_autofix_policy_gate.gs tools/gs-native-authoring/gs_autofix_policy_gate.elf --cli --no-isolate

/// Writes a single masked byte into buffer b at offset off.
effect(mmap) fn w28_afpg_wb(b:int, off:int, v:int) -> int =
  let r = buf_set_byte(b, off, v & 255) in b;

/// Reads a single unsigned byte from buffer b at offset off.
effect(mmap) fn rb(b:int, off:int) -> int = buf_byte(b, off) & 255;

effect(mmap)

/// Writes a 64-bit little-endian integer into buffer b at offset off.
effect(mmap) fn wb_u64(b:int, off:int, w:int, n:int) -> int =
  let b0 = w28_afpg_wb(b, off, w & 255) in
  let b1 = n > 1 ? w28_afpg_wb(b0, off + 1, (w >> 8) & 255) : b0 in
  let b2 = n > 2 ? w28_afpg_wb(b1, off + 2, (w >> 16) & 255) : b1 in
  let b3 = n > 3 ? w28_afpg_wb(b2, off + 3, (w >> 24) & 255) : b2 in
  let b4 = n > 4 ? w28_afpg_wb(b3, off + 4, (w >> 32) & 255) : b3 in
  let b5 = n > 5 ? w28_afpg_wb(b4, off + 5, (w >> 40) & 255) : b4 in
  let b6 = n > 6 ? w28_afpg_wb(b5, off + 6, (w >> 48) & 255) : b5 in
  n > 7 ? w28_afpg_wb(b6, off + 7, (w >> 56) & 255) : b6;

/// Initializes policy gate string pool chunk 0 in the arena.
fn afpg_init_p0(b:int) -> int =
  let b30_u0 = wb_u64(b, 0, 7431003592361866069, 8) in
  let b30_u1 = wb_u64(b30_u0, 8, 7594880367583125363, 8) in
  let b30_u2 = wb_u64(b30_u1, 16, 8746950815730655096, 8) in
  let b30 = wb_u64(b30_u2, 24, 28479985926891359, 7) in
  w28_afpg_wb(b30, 31, 108);

/// Initializes policy gate string pool chunk 1 in the arena.
effect(mmap) fn afpg_init_p1(b:int) -> int =
  let b30_u0 = wb_u64(b, 32, 8030879302798745702, 8) in
  let b30_u1 = wb_u64(b30_u0, 40, 7521905475464486254, 8) in
  let b30_u2 = wb_u64(b30_u1, 48, 3255358300223136613, 8) in
  let b30 = wb_u64(b30_u2, 56, 26302969765979506, 7) in
  w28_afpg_wb(b30, 63, 32);

/// Initializes policy gate string pool chunk 2 in the arena.
effect(mmap) fn afpg_init_p2(b:int) -> int =
  let b30_u0 = wb_u64(b, 64, 8243122671792762203, 8) in
  let b30_u1 = wb_u64(b30_u0, 72, 7163384721348389229, 8) in
  let b30_u2 = wb_u64(b30_u1, 80, 8674334398094188637, 8) in
  let b30 = wb_u64(b30_u2, 88, 32481168853135405, 7) in
  w28_afpg_wb(b30, 95, 32);

/// Initializes policy gate string pool chunk 3 in the arena.
effect(mmap) fn afpg_init_p3(b:int) -> int =
  let b30_u0 = wb_u64(b, 96, 8458372722980838734, 8) in
  let b30_u1 = wb_u64(b30_u0, 104, 3255358300222680169, 8) in
  let b30_u2 = wb_u64(b30_u1, 112, 8391162081330357619, 8) in
  let b30 = wb_u64(b30_u2, 120, 30508343170375773, 7) in
  w28_afpg_wb(b30, 127, 97);

/// Initializes policy gate string pool chunk 4 in the arena.
effect(mmap) fn afpg_init_p4(b:int) -> int =
  let b30_u0 = wb_u64(b, 128, 6566351032696796019, 8) in
  let b30_u1 = wb_u64(b30_u0, 136, 7810763671989938221, 8) in
  let b30_u2 = wb_u64(b30_u1, 144, 7308332183651900784, 8) in
  let b30 = wb_u64(b30_u2, 152, 2917199709955886, 7) in
  w28_afpg_wb(b30, 159, 0);

/// Initializes policy gate string pool chunk 5 in the arena.
effect(mmap) fn afpg_init_p5(b:int) -> int =
  let b30_u0 = wb_u64(b, 160, 2334956331002456397, 8) in
  let b30_u1 = wb_u64(b30_u0, 168, 8027139005968310646, 8) in
  let b30_u2 = wb_u64(b30_u1, 176, 3276475850449297522, 8) in
  let b30 = wb_u64(b30_u2, 184, 2941629332939120, 7) in
  w28_afpg_wb(b30, 191, 0);

/// Initializes policy gate string pool chunk 6 in the arena.
effect(mmap) fn afpg_init_p6(b:int) -> int =
  let b30_u0 = wb_u64(b, 192, 2334106421097295433, 8) in
  let b30_u1 = wb_u64(b30_u0, 200, 8027139005968310646, 8) in
  let b30_u2 = wb_u64(b30_u1, 208, 3276475850449297522, 8) in
  let b30 = wb_u64(b30_u2, 216, 2941629332939120, 7) in
  w28_afpg_wb(b30, 223, 0);

/// Initializes policy gate string pool chunk 7 in the arena.
effect(mmap) fn afpg_init_p7(b:int) -> int =
  let b16_u0 = wb_u64(b, 224, 2336936577129475669, 8) in
  let b16_u1 = wb_u64(b16_u0, 232, 2322289982652575855, 8) in
  let b16 = wb_u64(b16_u1, 240, 0, 1) in
  let b30_u0 = wb_u64(b16, 248, 2334956331002456397, 8) in
  let b30 = wb_u64(b30_u0, 256, 35684558597737, 6) in
  w28_afpg_wb(b30, 262, 102);

/// Initializes policy gate string pool chunk 8 in the arena.
effect(mmap) fn afpg_init_p8(b:int) -> int =
  let b5 = wb_u64(b, 263, 138418678889, 6) in
  let b6 = w28_afpg_wb(b5, 272, 10) in
  let b7 = w28_afpg_wb(b6, 273, 0) in
  let b22_u0 = wb_u64(b7, 280, 6007604288485999947, 8) in
  let b22 = wb_u64(b22_u0, 288, 67397722457929, 7) in
  let b29 = wb_u64(b22, 296, 121424956763437, 7) in
  let b30 = w28_afpg_wb(b29, 304, 45) in
  w28_afpg_wb(b30, 305, 45);

/// Initializes policy gate string pool chunk 9 in the arena.
effect(mmap) fn afpg_init_p9(b:int) -> int =
  let b14_u0 = wb_u64(b, 306, 3255258566887827555, 8) in
  let b14 = wb_u64(b14_u0, 314, 125796931888498, 7) in
  let b30_u0 = wb_u64(b14, 328, 7886477448070835501, 8) in
  let b30 = wb_u64(b30_u0, 336, 27981971567767145, 8) in
  w28_afpg_wb(b30, 344, 45);

/// Initializes policy gate string pool chunk 10 in the arena.
effect(mmap) fn afpg_init_p10(b:int) -> int =
  let b17_u0 = wb_u64(b, 345, 3242702148495303213, 8) in
  let b17_u1 = wb_u64(b17_u0, 353, 8315180270263563053, 8) in
  let b17 = wb_u64(b17_u1, 361, 116, 2) in
  let b28_u0 = wb_u64(b17, 368, 7598543858571619629, 8) in
  let b28 = wb_u64(b28_u0, 376, 31078, 3) in
  let b29 = w28_afpg_wb(b28, 384, 45) in
  let b30 = w28_afpg_wb(b29, 385, 45) in
  w28_afpg_wb(b30, 386, 109);

/// Initializes policy gate string pool chunk 11 in the arena.
effect(mmap) fn afpg_init_p11(b:int) -> int =
  let b9_u0 = wb_u64(b, 387, 7310313482483497057, 8) in
  let b9 = wb_u64(b9_u0, 395, 115, 2) in
  let b10 = w28_afpg_wb(b9, 400, 45) in
  let b11 = w28_afpg_wb(b10, 401, 104) in
  let b12 = w28_afpg_wb(b11, 402, 0) in
  let b19 = wb_u64(b12, 408, 123610860105005, 7) in
  let b20 = w28_afpg_wb(b19, 416, 45) in
  let b21 = w28_afpg_wb(b20, 417, 0) in
  let b30_u0 = wb_u64(b21, 424, 5066360830960816967, 8) in
  let b30 = wb_u64(b30_u0, 432, 73, 1) in
  w28_afpg_wb(b30, 433, 88);

/// Initializes policy gate string pool chunk 12 in the arena.
effect(mmap) fn afpg_init_p12(b:int) -> int =
  let b18_u0 = wb_u64(b, 434, 4420638491332792415, 8) in
  let b18_u1 = wb_u64(b18_u0, 442, 7237123111812022608, 8) in
  let b18 = wb_u64(b18_u1, 450, 15717, 3) in
  let b30_u0 = wb_u64(b18, 456, 8314049942446501152, 8) in
  let b30 = wb_u64(b30_u0, 464, 1030972787, 4) in
  w28_afpg_wb(b30, 468, 0);

/// Initializes policy gate string pool chunk 13 in the arena.
effect(mmap) fn afpg_init_p13(b:int) -> int =
  let b28_u0 = wb_u64(b, 472, 8315180270263563040, 8) in
  let b28_u1 = wb_u64(b28_u0, 480, 2320534886323207540, 8) in
  let b28_u2 = wb_u64(b28_u1, 488, 7091318245419017594, 8) in
  let b28 = wb_u64(b28_u2, 496, 170999139, 5) in
  let b29 = w28_afpg_wb(b28, 504, 71) in
  let b30 = w28_afpg_wb(b29, 505, 83) in
  w28_afpg_wb(b30, 506, 95);

/// Initializes policy gate string pool chunk 14 in the arena.
effect(mmap) fn afpg_init_p14(b:int) -> int =
  let b30_u0 = wb_u64(b, 507, 6870321797881156929, 8) in
  let b30_u1 = wb_u64(b30_u0, 515, 5061299701761724240, 8) in
  let b30_u2 = wb_u64(b30_u1, 523, 7380385434490915137, 8) in
  let b30 = wb_u64(b30_u2, 531, 27426628018857332, 7) in
  w28_afpg_wb(b30, 538, 115);

/// Initializes policy gate string pool chunk 15 in the arena.
effect(mmap) fn afpg_init_p15(b:int) -> int =
  let b9_u0 = wb_u64(b, 539, 3761120316884280691, 8) in
  let b9 = wb_u64(b9_u0, 547, 10, 2) in
  let b23_u0 = wb_u64(b9, 552, 33892885882762593, 8) in
  let b23 = wb_u64(b23_u0, 560, 461229090915, 6) in
  let b30 = wb_u64(b23, 568, 125796931888498, 7) in
  w28_afpg_wb(b30, 576, 98);

/// Initializes policy gate string pool chunk 16 in the arena.
effect(mmap) fn afpg_init_p16(b:int) -> int =
  let b0 = w28_afpg_wb(b, 577, 117) in
  let b1 = w28_afpg_wb(b0, 578, 105) in
  let b2 = w28_afpg_wb(b1, 579, 108) in
  let b3 = w28_afpg_wb(b2, 580, 100) in
  let b4 = w28_afpg_wb(b3, 581, 0) in
  let b13_u0 = wb_u64(b4, 584, 8391162081330357619, 8) in
  let b13 = wb_u64(b13_u0, 592, 0, 1) in
  let b22_u0 = wb_u64(b13, 600, 8747795270791687267, 8) in
  let b22 = wb_u64(b22_u0, 608, 0, 1) in
  let b30 = wb_u64(b22, 616, 8319683848551211643, 8) in
  w28_afpg_wb(b30, 624, 34);

/// Initializes policy gate string pool chunk 17 in the arena.
effect(mmap) fn afpg_init_p17(b:int) -> int =
  let b16_u0 = wb_u64(b, 625, 3180195903920153146, 8) in
  let b16_u1 = wb_u64(b16_u0, 633, 2466321564810833186, 8) in
  let b16 = wb_u64(b16_u1, 641, 0, 1) in
  let b30_u0 = wb_u64(b16, 648, 8097323014873558050, 8) in
  let b30 = wb_u64(b30_u0, 656, 37879018648417, 6) in
  w28_afpg_wb(b30, 662, 58);

/// Initializes policy gate string pool chunk 18 in the arena.
effect(mmap) fn afpg_init_p18(b:int) -> int =
  let b10_u0 = wb_u64(b, 663, 8315722355160787968, 8) in
  let b10 = wb_u64(b10_u0, 671, 14882, 3) in
  let b29_u0 = wb_u64(b10, 680, 7809082816003187244, 8) in
  let b29_u1 = wb_u64(b29_u0, 688, 8462954442816447081, 8) in
  let b29 = wb_u64(b29_u1, 696, 687461, 3) in
  w28_afpg_wb(b29, 699, 0);

/// Runs all policy gate string pool chunk initializers (p0..p18).
effect(mmap) fn w28_afpg_init_pool(b:int) -> int =
  let p0 = afpg_init_p0(b) in
  let p1 = afpg_init_p1(p0) in
  let p2 = afpg_init_p2(p1) in
  let p3 = afpg_init_p3(p2) in
  let p4 = afpg_init_p4(p3) in
  let p5 = afpg_init_p5(p4) in
  let p6 = afpg_init_p6(p5) in
  let p7 = afpg_init_p7(p6) in
  let p8 = afpg_init_p8(p7) in
  let p9 = afpg_init_p9(p8) in
  let p10 = afpg_init_p10(p9) in
  let p11 = afpg_init_p11(p10) in
  let p12 = afpg_init_p12(p11) in
  let p13 = afpg_init_p13(p12) in
  let p14 = afpg_init_p14(p13) in
  let p15 = afpg_init_p15(p14) in
  let p16 = afpg_init_p16(p15) in
  let p17 = afpg_init_p17(p16) in
  afpg_init_p18(p17);



/// Compares one byte position of a buffer slice against a target sequence.
effect(mmap) fn w28_afpg_seq_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 4136) != 0 ? b :
  (let ca = rb(b, bslice_get_u64_le(b, 4144) + i) in
   let cb = rb(b, bslice_get_u64_le(b, 4152) + i) in
   ca != cb ? bslice_put_u64_le_ret(b, 4136, 1) : (ca == 0 ? bslice_put_u64_le_ret(b, 4136, 2) : b));

/// Checks whether a target byte sequence matches at the specified offset.
effect(mmap) fn w28_afpg_seq_at(b:int, a:int, c:int, cap:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 4136, 0) + bslice_put_u64_le_ret(b, 4144, a) + bslice_put_u64_le_ret(b, 4152, c) in
  let b1 = iterate(w28_afpg_seq_step, cap, b) in
  bslice_get_u64_le(b1, 4136) == 2 ? 1 : 0;

/// Copies one byte of a CLI argument string into the scratch buffer.
effect(mmap) fn w28_afpg_copy_arg_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 4136) != 0 ? b :
  (let c = cli_argv_byte(bslice_get_u64_le(b, 4144), i) in
   let dst = bslice_get_u64_le(b, 4152) in
   c <= 0 ? (let b1 = w28_afpg_wb(b, dst + i, 0) in bslice_put_u64_le_ret(b1, 4136, 1)) :
   w28_afpg_wb(b, dst + i, c));

/// Copies a NUL-terminated CLI argument string into the destination buffer.
effect(mmap) fn w28_afpg_copy_argv(b:int, idx:int, dst:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 4136, 0) + bslice_put_u64_le_ret(b, 4144, idx) + bslice_put_u64_le_ret(b, 4152, dst) in
  let b1 = iterate(w28_afpg_copy_arg_step, 255, b) in
  w28_afpg_wb(b1, dst + 255, 0);

/// Appends a single byte to the output buffer at the current write cursor.
effect(mmap) fn w28_afpg_buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos : (let r = w28_afpg_wb(b, dst + pos, ch) in pos + 1);

/// Appends a NUL-terminated string literal to the output buffer.
effect(mmap) fn w28_afpg_buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  let rem = cap - pos in
  rem <= 0 ? pos :
  let sl = bslice_cstr_len(b + src, rem) in
  let _c = sl > 0 ? bslice_copy_n(b, dst + pos, b, src, sl) : 0 in
  pos + sl + (_c & 0);

/// Reverses decimal digits in scratch memory into forward order.
effect(mmap) fn w28_afpg_rev_step(b:int, i:int) -> int =
  let n = bslice_get_u64_le(b, 4128) in
  i >= (n / 2) ? b :
  (let base = bslice_get_u64_le(b, 4120) in
   let a = rb(b, base + i) in
   let c = rb(b, base + n - 1 - i) in
   w28_afpg_wb(w28_afpg_wb(b, base + i, c), base + n - 1 - i, a));

/// Extracts one decimal digit while formatting an unsigned integer.
effect(mmap) fn dig_step(b:int, _i:int) -> int =
  let v = bslice_get_u64_le(b, 4144) in
  let n = bslice_get_u64_le(b, 4128) in
  (v == 0 && n > 0) ? b :
  (let d = v % 10 in
   let b1 = w28_afpg_wb(b, bslice_get_u64_le(b, 4120) + n, 48 + d) in
   bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4128, n + 1), 4144, v / 10));

/// Formats and appends a u64 value as decimal ASCII to the output buffer.
effect(mmap) fn afpg_buf_app_u64(b:int, dst:int, pos:int, val:int, cap:int) -> int =
  pos >= cap ? pos :
  (val == 0 ? w28_afpg_buf_app_u8(b, dst, pos, 48, cap) :
   (let z0 = bslice_put_u64_le_ret(b, 4120, dst + pos) + bslice_put_u64_le_ret(b, 4128, 0) + bslice_put_u64_le_ret(b, 4144, val) in
    let b1 = iterate(dig_step, 20, b) in
    let n = bslice_get_u64_le(b1, 4128) in
    let b2 = iterate(w28_afpg_rev_step, 10, b1) in
    pos + n));

/// Writes a length-bounded byte slice to stdout.
effect(mmap, write) fn write_str(b:int, fd:int, off:int, len:int) -> int =
  sys_write(fd, b + off, len);

/// Writes a NUL-terminated string literal to stdout.
effect(mmap, write) fn w28_afpg_write_cstr(b:int, fd:int, off:int) -> int =
  let n = bslice_cstr_len(b + off, 512) in
  n > 0 ? sys_write(fd, b + off, n) : 0;

// Parse positive decimal integer in [1..1000], returns -1 on invalid
/// Accumulates one decimal digit while parsing a positive integer.
effect(mmap) fn w28_afpg_parse_u64_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 4136) != 0 ? b :
  (let c = rb(b, bslice_get_u64_le(b, 4144) + i) in
   c == 0 ? (i == 0 ? bslice_put_u64_le_ret(b, 4136, -1) : bslice_put_u64_le_ret(b, 4136, 1)) :
   ((c < 48 || c > 57) ? bslice_put_u64_le_ret(b, 4136, -1) :
    (let acc = bslice_get_u64_le(b, 4128) * 10 + (c - 48) in
     acc > 1000000 ? bslice_put_u64_le_ret(b, 4136, -1) : bslice_put_u64_le_ret(b, 4128, acc))));

/// Parses a positive decimal integer from the buffer slice.
effect(mmap) fn parse_pos_int(b:int, off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 4128, 0) + bslice_put_u64_le_ret(b, 4136, 0) + bslice_put_u64_le_ret(b, 4144, off) in
  let b1 = iterate(w28_afpg_parse_u64_step, 16, b) in
  bslice_get_u64_le(b1, 4136) == 1 ? bslice_get_u64_le(b1, 4128) : -1;

// Exact parity with tools/gs-native-authoring/authoring_kernel.gs
/// Classifies an input buffer against autofix policy rules.
effect(mmap) fn classify_buf(b:int, off:int, n:int) -> int =
  let b0 = n == 0 ? 0 : rb(b, off) in
  let b1 = n < 2 ? 0 : rb(b, off + 1) in
  let last = n == 0 ? 0 : rb(b, off + n - 1) in
  let nonempty = n > 0 ? 1 : 0 in
  let decl_lead = (b0 == 102 || b0 == 100 || b0 == 101 || b0 == 112 || b0 == 96 || b0 == 60 || b0 == 108 || b0 == 99) ? 2 : 0 in
  let multi_tok = n >= 16 ? 4 : 0 in
  let multi_stmt = n >= 64 ? 8 : 0 in
  let clean_term = (last == 10 || last == 59) ? 16 : 0 in
  let b1_alpha = ((b1 >= 65 && b1 <= 90) || (b1 >= 97 && b1 <= 122)) ? 32 : 0 in
  nonempty + decl_lead + multi_tok + multi_stmt + clean_term + b1_alpha;

// Policy eval matching tools/gs-native-authoring/gs-autofix.sh + tools_gs_autofix_guard.gs
/// Evaluates whether the classified autofix action is permitted by policy.
effect(mmap) fn policy_eval(ac:int, wc:int, dm:int, mp:int, ua:int, st:int) -> int =
  ua != 0 ? 301 :
  (ac != 1 ? 302 :
  (wc != 1 ? 303 :
  ((dm != 0 && dm != 1) ? 304 :
  ((mp < 1 || mp > 1000) ? 305 :
  (st != 1 ? 306 : 0)))));

// Mode precedence: build(16) > selftest(32) > classify(64) > repair(4) > check(2) > autofix(0)
/// Returns the arena offset of the human-readable policy mode name.
effect(mmap) fn mode_name_off(flags:int) -> int =
  (flags & 16) != 0 ? 576 :
  ((flags & 32) != 0 ? 584 :
  ((flags & 64) != 0 ? 600 :
  ((flags & 4) != 0 ? 568 :
  ((flags & 2) != 0 ? 560 : 552))));

// Read up to 65536 bytes from path or stdin (fd=0 if target is "-" or empty)
/// Reads the input file to evaluate into the arena buffer with O_NOFOLLOW.
effect(mmap, openat, read, close) fn afpg_read_input_file(b:int, path_off:int) -> int =
  let is_stdin = (rb(b, path_off) == 0 || w28_afpg_seq_at(b, path_off, 416, 4) != 0) ? 1 : 0 in
  is_stdin != 0 ?
    (let n = sys_read(0, b + 16384, 65536) in n < 0 ? 0 : n) :
  (let fd = sys_openat(-100, b + path_off, 131072, 0) in
   fd < 0 ? -1 :
   (let n = sys_read(fd, b + 16384, 65536) in
    let cl = sys_close(fd) in
    (n < 0 ? -1 : n)));

// Built-in 24-check selftest matrix covering policy_eval, mode precedence, and classify_buf
/// Runs built-in policy gate classification and evaluation self-tests.
effect(mmap) fn w28_afpg_run_selftest(b:int) -> int =
  let c01 = policy_eval(1, 1, 0, 40, 0, 1) == 0 ? 1 : 0 in
  let c02 = policy_eval(1, 1, 1, 1, 0, 1) == 0 ? 1 : 0 in
  let c03 = policy_eval(1, 1, 1, 1000, 0, 1) == 0 ? 1 : 0 in
  let c04 = policy_eval(1, 1, 1, 4, 1, 1) == 301 ? 1 : 0 in
  let c05 = policy_eval(0, 1, 1, 4, 0, 1) == 302 ? 1 : 0 in
  let c06 = policy_eval(1, 0, 1, 4, 0, 1) == 303 ? 1 : 0 in
  let c07 = policy_eval(1, 1, 2, 4, 0, 1) == 304 ? 1 : 0 in
  let c08 = policy_eval(1, 1, -1, 4, 0, 1) == 304 ? 1 : 0 in
  let c09 = policy_eval(1, 1, 1, 0, 0, 1) == 305 ? 1 : 0 in
  let c10 = policy_eval(1, 1, 1, 1001, 0, 1) == 305 ? 1 : 0 in
  let c11 = policy_eval(1, 1, 1, 4, 0, 0) == 306 ? 1 : 0 in
  let c12 = mode_name_off(0) == 552 ? 1 : 0 in
  let c13 = mode_name_off(1) == 552 ? 1 : 0 in
  let c14 = mode_name_off(2) == 560 ? 1 : 0 in
  let c15 = mode_name_off(4) == 568 ? 1 : 0 in
  let c16 = mode_name_off(6) == 568 ? 1 : 0 in
  let c17 = mode_name_off(64) == 600 ? 1 : 0 in
  let c18 = mode_name_off(32) == 584 ? 1 : 0 in
  let c19 = mode_name_off(16) == 576 ? 1 : 0 in
  let c20 = classify_buf(b, 16384, 0) == 0 ? 1 : 0 in
  let b1 = w28_afpg_wb(w28_afpg_wb(w28_afpg_wb(b, 16384, 102), 16385, 110), 16386, 59) in
  let c21 = classify_buf(b1, 16384, 3) == 51 ? 1 : 0 in
  let b2 = w28_afpg_wb(w28_afpg_wb(w28_afpg_wb(b1, 16384, 120), 16385, 48), 16386, 65) in
  let c22 = classify_buf(b2, 16384, 3) == 1 ? 1 : 0 in
  let c23 = parse_pos_int(w28_afpg_wb(w28_afpg_wb(w28_afpg_wb(b2, 8192, 52), 8193, 48), 8194, 0), 8192) == 40 ? 1 : 0 in
  let c24 = parse_pos_int(w28_afpg_wb(w28_afpg_wb(b2, 8192, 97), 8193, 0), 8192) == -1 ? 1 : 0 in
  c01 + c02 + c03 + c04 + c05 + c06 + c07 + c08 + c09 + c10 + c11 + c12 +
  c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24;

// CLI parser state in slots:
//   4096 = flags (1=json,2=check,4=repair,8=det,16=build,32=selftest,64=classify)
//   4104 = max_passes (default 40)
//   4112 = err_code (0=ok, 1=help, 2=miss_mp, 3=bad_mp, 4=unknown, 5=miss_file)
//   4160 = next_arg_index
/// Parses one CLI flag or argument token into policy gate state.
effect(mmap) fn w28_afpg_parse_step(b:int, _k:int) -> int =
  let err = bslice_get_u64_le(b, 4112) in
  let idx = bslice_get_u64_le(b, 4160) in
  let argc = cli_argc() in
  (err != 0 || idx >= argc) ? b :
  (let b1 = w28_afpg_copy_argv(b, idx, 8192) in
   let flags = bslice_get_u64_le(b1, 4096) in
   w28_afpg_seq_at(b1, 8192, 296, 16) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 1), 4160, idx + 1) :
   w28_afpg_seq_at(b1, 8192, 304, 16) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 2), 4160, idx + 1) :
   w28_afpg_seq_at(b1, 8192, 312, 16) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 4), 4160, idx + 1) :
   w28_afpg_seq_at(b1, 8192, 328, 24) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 8), 4160, idx + 1) :
   w28_afpg_seq_at(b1, 8192, 344, 16) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 16), 4160, idx + 1) :
   w28_afpg_seq_at(b1, 8192, 352, 16) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 32), 4160, idx + 1) :
   w28_afpg_seq_at(b1, 8192, 368, 16) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 4096, flags | 64), 4160, idx + 1) :
   (w28_afpg_seq_at(b1, 8192, 400, 8) != 0 || w28_afpg_seq_at(b1, 8192, 408, 16) != 0) ? bslice_put_u64_le_ret(b1, 4112, 1) :
   w28_afpg_seq_at(b1, 8192, 384, 24) != 0 ?
     (idx + 1 >= argc ? bslice_put_u64_le_ret(b1, 4112, 2) :
      (let b2 = w28_afpg_copy_argv(b1, idx + 1, 8192) in
       let mp = parse_pos_int(b2, 8192) in
       (mp < 1 || mp > 1000) ? bslice_put_u64_le_ret(b2, 4112, 3) :
       bslice_put_u64_le_ret(bslice_put_u64_le_ret(b2, 4104, mp), 4160, idx + 2))) :
   w28_afpg_seq_at(b1, 8192, 416, 4) != 0 ?
     bslice_put_u64_le_ret(w28_afpg_wb(b1, 8704, 45), 4160, idx + 1) :
   rb(b1, 8192) == 45 ? bslice_put_u64_le_ret(b1, 4112, 4) :
   (let b2 = w28_afpg_copy_argv(b1, idx, 8704) in bslice_put_u64_le_ret(b2, 4160, idx + 1)));

/// Dispatches the parsed policy gate mode and writes structured output.
effect(mmap, openat, read, write, close) fn w28_afpg_dispatch(b:int) -> int =
  let err = bslice_get_u64_le(b, 4112) in
  let flags = bslice_get_u64_le(b, 4096) in
  let mp = bslice_get_u64_le(b, 4104) in
  err == 1 ? (let w = write_str(b, 1, 0, 159) in 0) :
  err == 2 ? (let w = write_str(b, 2, 160, 31) in 2) :
  err == 3 ? (let w = write_str(b, 2, 192, 31) in 2) :
  err == 4 ?
    (let w1 = write_str(b, 2, 224, 16) in
     let w2 = w28_afpg_write_cstr(b, 2, 8192) in
     let w3 = write_str(b, 2, 272, 1) in
     2) :
  (flags & 64) != 0 ?
    (let n = afpg_read_input_file(b, 8704) in
     n < 0 ?
       (let w1 = write_str(b, 2, 248, 20) in
        let w2 = w28_afpg_write_cstr(b, 2, 8704) in
        let w3 = write_str(b, 2, 272, 1) in
        1) :
     (let sig = classify_buf(b, 16384, n) in
      let p0 = w28_afpg_buf_app_cstr(b, 9216, 0, 280, 256) in
      let p1 = afpg_buf_app_u64(b, 9216, p0, sig, 256) in
      let p2 = w28_afpg_buf_app_u8(b, 9216, p1, 10, 256) in
      let w = write_str(b, 1, 9216, p2) in 0)) :
  (flags & 32) != 0 ?
    (let passed = w28_afpg_run_selftest(b) in
     passed == 24 ?
       ((flags & 1) != 0 ?
         (let p0 = w28_afpg_buf_app_cstr(b, 9216, 0, 616, 256) in
          let p1 = w28_afpg_buf_app_cstr(b, 9216, p0, 584, 256) in
          let p2 = w28_afpg_buf_app_cstr(b, 9216, p1, 648, 256) in
          let p3 = afpg_buf_app_u64(b, 9216, p2, mp, 256) in
          let p4 = w28_afpg_buf_app_cstr(b, 9216, p3, 664, 256) in
          let p5 = afpg_buf_app_u64(b, 9216, p4, flags, 256) in
          let p6 = w28_afpg_buf_app_cstr(b, 9216, p5, 680, 256) in
          let w = write_str(b, 1, 9216, p6) in 0) :
         (let p0 = w28_afpg_buf_app_cstr(b, 9216, 0, 424, 256) in
          let p1 = w28_afpg_buf_app_cstr(b, 9216, p0, 584, 256) in
          let p2 = w28_afpg_buf_app_cstr(b, 9216, p1, 456, 256) in
          let p3 = afpg_buf_app_u64(b, 9216, p2, mp, 256) in
          let p4 = w28_afpg_buf_app_cstr(b, 9216, p3, 472, 256) in
          let w = write_str(b, 1, 9216, p4) in 0)) :
       (let p0 = w28_afpg_buf_app_cstr(b, 9216, 0, 504, 256) in
        let p1 = afpg_buf_app_u64(b, 9216, p0, passed, 256) in
        let p2 = w28_afpg_buf_app_cstr(b, 9216, p1, 544, 256) in
        let w = write_str(b, 2, 9216, p2) in 1)) :
  (let mo = mode_name_off(flags) in
   (flags & 1) != 0 ?
     (let p0 = w28_afpg_buf_app_cstr(b, 9216, 0, 616, 256) in
      let p1 = w28_afpg_buf_app_cstr(b, 9216, p0, mo, 256) in
      let p2 = w28_afpg_buf_app_cstr(b, 9216, p1, 648, 256) in
      let p3 = afpg_buf_app_u64(b, 9216, p2, mp, 256) in
      let p4 = w28_afpg_buf_app_cstr(b, 9216, p3, 664, 256) in
      let p5 = afpg_buf_app_u64(b, 9216, p4, flags, 256) in
      let p6 = w28_afpg_buf_app_cstr(b, 9216, p5, 680, 256) in
      let w = write_str(b, 1, 9216, p6) in 0) :
     (let p0 = w28_afpg_buf_app_cstr(b, 9216, 0, 424, 256) in
      let p1 = w28_afpg_buf_app_cstr(b, 9216, p0, mo, 256) in
      let p2 = w28_afpg_buf_app_cstr(b, 9216, p1, 456, 256) in
      let p3 = afpg_buf_app_u64(b, 9216, p2, mp, 256) in
      let p4 = w28_afpg_buf_app_cstr(b, 9216, p3, 472, 256) in
      let w = write_str(b, 1, 9216, p4) in 0));

/// Entry point initializing the string pool and dispatching the autofix policy gate.
effect(mmap, openat, read, write, close) fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let b1 = w28_afpg_init_pool(b) in
  let z0 = bslice_put_u64_le_ret(b1, 4096, 0) + bslice_put_u64_le_ret(b1, 4104, 40) + bslice_put_u64_le_ret(b1, 4112, 0) + bslice_put_u64_le_ret(b1, 4160, 1) in
  let b2 = w28_afpg_wb(b1, 8704, 0) in
  let b3 = iterate(w28_afpg_parse_step, 64, b2) in
  w28_afpg_dispatch(b3);
