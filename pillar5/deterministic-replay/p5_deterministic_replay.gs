/// Packs replay comparison position, line, and match flag into one u64.
fn pack_res(pos:int, line:int, found:int) -> int =
  pos + line * 65536 + found * 4294967296;

/// Extracts the byte divergence offset from a packed replay result.
fn res_pos(st:int) -> int = st % 65536;
/// Extracts the 1-based line number from a packed replay result.
fn res_line(st:int) -> int = (st / 65536) % 65536;
/// Extracts the divergence-found flag from a packed replay result.
fn res_found(st:int) -> int = (st / 4294967296) % 2;

/// Compares a single byte between two replay buffers.
fn cmp1(ba:int, bb:int, lim:int, st:int) -> int =
  let found = res_found(st) in
  found == 1 ? st :
  let pos = res_pos(st) in
  pos >= lim ? st :
  let a = buf_byte(ba, pos) in
  let b = buf_byte(bb, pos) in
  let ln = res_line(st) in
  a != b ? pack_res(pos, ln, 1) :
  pack_res(pos + 1, a == 10 ? (ln + 1) : ln, 0);

/// Compares 4 bytes between two replay buffers recursively.
fn cmp4(ba:int, bb:int, lim:int, st:int) -> int =
  let s1 = cmp1(ba, bb, lim, st) in
  let s2 = cmp1(ba, bb, lim, s1) in
  let s3 = cmp1(ba, bb, lim, s2) in
  cmp1(ba, bb, lim, s3);

/// Compares 16 bytes between two replay buffers recursively.
fn cmp16(ba:int, bb:int, lim:int, st:int) -> int =
  let s1 = cmp4(ba, bb, lim, st) in
  let s2 = cmp4(ba, bb, lim, s1) in
  let s3 = cmp4(ba, bb, lim, s2) in
  cmp4(ba, bb, lim, s3);

/// Compares 64 bytes between two replay buffers recursively.
fn cmp64(ba:int, bb:int, lim:int, st:int) -> int =
  let s1 = cmp16(ba, bb, lim, st) in
  let s2 = cmp16(ba, bb, lim, s1) in
  let s3 = cmp16(ba, bb, lim, s2) in
  cmp16(ba, bb, lim, s3);

/// Compares 256 bytes between two replay buffers recursively.
fn cmp256(ba:int, bb:int, lim:int, st:int) -> int =
  let s1 = cmp64(ba, bb, lim, st) in
  let s2 = cmp64(ba, bb, lim, s1) in
  let s3 = cmp64(ba, bb, lim, s2) in
  cmp64(ba, bb, lim, s3);

/// Compares 1024 bytes between two replay buffers recursively.
fn cmp1024(ba:int, bb:int, lim:int, st:int) -> int =
  let s1 = cmp256(ba, bb, lim, st) in
  let s2 = cmp256(ba, bb, lim, s1) in
  let s3 = cmp256(ba, bb, lim, s2) in
  cmp256(ba, bb, lim, s3);

/// Compares 4096 bytes between two replay buffers recursively.
fn cmp4096(ba:int, bb:int, lim:int, st:int) -> int =
  let s1 = cmp1024(ba, bb, lim, st) in
  let s2 = cmp1024(ba, bb, lim, s1) in
  let s3 = cmp1024(ba, bb, lim, s2) in
  cmp1024(ba, bb, lim, s3);

/// Folds one byte into the running deterministic replay hash.
fn h1(ba:int, lim:int, pos:int, h:int) -> int =
  pos >= lim ? h :
  (((h * 33) + buf_byte(ba, pos) + 1) & 2147483647);

/// Folds 4 bytes into the running replay hash recursively.
fn w23_p5_deterministic_replay_91559e_h4(ba:int, lim:int, pos:int, h:int) -> int =
  let a = h1(ba, lim, pos, h) in
  let b = h1(ba, lim, pos + 1, a) in
  let c = h1(ba, lim, pos + 2, b) in
  h1(ba, lim, pos + 3, c);

/// Folds 16 bytes into the running replay hash recursively.
fn h16(ba:int, lim:int, pos:int, h:int) -> int =
  let a = w23_p5_deterministic_replay_91559e_h4(ba, lim, pos, h) in
  let b = w23_p5_deterministic_replay_91559e_h4(ba, lim, pos + 4, a) in
  let c = w23_p5_deterministic_replay_91559e_h4(ba, lim, pos + 8, b) in
  w23_p5_deterministic_replay_91559e_h4(ba, lim, pos + 12, c);

/// Folds 64 bytes into the running replay hash recursively.
fn h64(ba:int, lim:int, pos:int, h:int) -> int =
  let a = h16(ba, lim, pos, h) in
  let b = h16(ba, lim, pos + 16, a) in
  let c = h16(ba, lim, pos + 32, b) in
  h16(ba, lim, pos + 48, c);

/// Folds 256 bytes into the running replay hash recursively.
fn h256(ba:int, lim:int, pos:int, h:int) -> int =
  let a = h64(ba, lim, pos, h) in
  let b = h64(ba, lim, pos + 64, a) in
  let c = h64(ba, lim, pos + 128, b) in
  h64(ba, lim, pos + 192, c);

/// Folds 1024 bytes into the running replay hash recursively.
fn h1024(ba:int, lim:int, pos:int, h:int) -> int =
  let a = h256(ba, lim, pos, h) in
  let b = h256(ba, lim, pos + 256, a) in
  let c = h256(ba, lim, pos + 512, b) in
  h256(ba, lim, pos + 768, c);

/// Folds 4096 bytes into the running replay hash recursively.
fn h4096(ba:int, lim:int) -> int =
  let a = h1024(ba, lim, 0, 5381) in
  let b = h1024(ba, lim, 1024, a) in
  let c = h1024(ba, lim, 2048, b) in
  h1024(ba, lim, 3072, c);

effect(write)
/// Writes an error diagnostic message for replay failure.
fn w23_p5_deterministic_replay_91559e_emit_err(code:int, val:int) -> int =
  let w0 = sys_write(1, "P5_REPLAY=ERROR\nACTION=ROLLBACK\nCODE=", 37) in
  let w1 = sys_write_i64(1, val) in
  let nl = sys_write_byte(1, 10) in
  (w0 > 0 && w1 > 0 && nl > 0) ? code : 31;

effect(write)
/// Writes the deterministic replay PASS summary line.
fn emit_pass(na:int, hash:int) -> int =
  let w0 = sys_write(1, "P5_REPLAY=PASS\nACTION=COMMIT\nBYTES=", 35) in
  let w1 = sys_write_i64(1, na) in
  let w2 = sys_write(1, "\nHASH=", 6) in
  let w3 = sys_write_i64(1, hash) in
  let nl = sys_write_byte(1, 10) in
  (w0 > 0 && w1 > 0 && w2 > 0 && w3 > 0 && nl > 0) ? 0 : 30;

effect(write)
/// Writes the divergence offset and line report on mismatch.
fn emit_div(off:int, ln:int, eb:int, ab:int, na:int, nb:int) -> int =
  let w0 = sys_write(1, "P5_REPLAY=FAIL\nACTION=ROLLBACK\nFIRST_DIVERGENCE_OFFSET=", 55) in
  let w1 = sys_write_i64(1, off) in
  let w2 = sys_write(1, "\nFIRST_DIVERGENCE_LINE=", 23) in
  let w3 = sys_write_i64(1, ln) in
  let w4 = sys_write(1, "\nEXP_BYTE=", 10) in
  let w5 = sys_write_i64(1, eb) in
  let w6 = sys_write(1, "\nACT_BYTE=", 10) in
  let w7 = sys_write_i64(1, ab) in
  let w8 = sys_write(1, "\nEXP_BYTES=", 11) in
  let w9 = sys_write_i64(1, na) in
  let wa = sys_write(1, "\nACT_BYTES=", 11) in
  let wb = sys_write_i64(1, nb) in
  let nl = sys_write_byte(1, 10) in
  (w0 > 0 && w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0 && w7 > 0 && w8 > 0 && w9 > 0 && wa > 0 && wb > 0 && nl > 0) ? 13 : 30;

effect(write)
/// Compares two replay artifact buffers and locates the first diff.
fn compare_bufs(ba:int, bb:int, na:int, nb:int) -> int =
  let lim = na < nb ? na : nb in
  let st = cmp4096(ba, bb, lim, pack_res(0, 1, 0)) in
  let found = res_found(st) in
  let pos = res_pos(st) in
  let ln = res_line(st) in
  found == 1 ? emit_div(pos, ln, buf_byte(ba, pos), buf_byte(bb, pos), na, nb) :
  na != nb ? emit_div(lim, ln, lim < na ? buf_byte(ba, lim) : (0 - 1), lim < nb ? buf_byte(bb, lim) : (0 - 1), na, nb) :
  emit_pass(na, h4096(ba, na));

effect(openat, read, write, close)
/// Reads two replay artifact files into comparison buffers.
fn read_pair(ba:int, bb:int, fda:int, fdb:int) -> int =
  fda < 0 ? (fdb >= 0 ? (let c0 = sys_close(fdb) in w23_p5_deterministic_replay_91559e_emit_err(fda == 0 - 40 ? 40 : (fda == 0 - 2 ? 2 : 14), fda)) : w23_p5_deterministic_replay_91559e_emit_err(fda == 0 - 40 ? 40 : (fda == 0 - 2 ? 2 : 14), fda)) :
  fdb < 0 ? (let c1 = sys_close(fda) in w23_p5_deterministic_replay_91559e_emit_err(fdb == 0 - 40 ? 40 : (fdb == 0 - 2 ? 2 : 14), fdb)) :
  let na = sys_read(fda, ba, 4096) in
  let nb = sys_read(fdb, bb, 4096) in
  let ca = sys_close(fda) in
  let cb = sys_close(fdb) in
  (na < 0 || nb < 0 || ca != 0 || cb != 0) ? w23_p5_deterministic_replay_91559e_emit_err(14, na < 0 ? na : nb) :
  compare_bufs(ba, bb, na, nb);

effect(openat, read, write, close, mmap)
/// Executes hash verification and byte comparison on loaded buffers.
fn run_with_bufs(ba:int, bb:int) -> int =
  (ba <= 0 || bb <= 0) ? w23_p5_deterministic_replay_91559e_emit_err(3, 0 - 12) :
  read_pair(ba, bb, sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0), sys_openat(0 - 100, cli_argv_ptr(2), 131072, 0));

effect(openat, read, write, close, mmap, exit_group)
/// Entry point for the Pillar 5 deterministic replay verifier.
fn p5_replay_main(x:int) -> int =
  cli_argc() < 3 ? sys_exit(w23_p5_deterministic_replay_91559e_emit_err(22, 0 - 22)) :
  sys_exit(run_with_bufs(sys_mmap_rw(4096), sys_mmap_rw(4096)));
