// tools/gs-logistics-guard/de3_logistics_lineage_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS (salt=134841)
// Pure-GS zero-libc O_NOFOLLOW fast-path guard for logistics-release-lineage-guard.timer (30s).
// Modes:
//   --selftest
//   (no args)                                 -> canonical de3 lineage files
//   <lineage.json> <chain.json> <lock.json>   -> explicit file paths (testing/tamper)
// Exit: 0=VALID/PASS, 1=DRIFT/FAIL, 2=IO_ERR/SYMLINK/ARGS.

/// Reads an unsigned byte from raw memory at address a.
effect(mmap) fn lg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at address a.
effect(mmap) fn lg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit unsigned integer from raw memory at address a.
effect(mmap) fn lg_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit unsigned integer v to raw memory at address a.
effect(mmap) fn lg_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Returns 1 if byte b is a lowercase ASCII hexadecimal digit.
fn lg_is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Compares one byte position between two buffers at index i.
effect(mmap) fn lg_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : (lg_ub(lg_r64(st, 0), lg_r64(st, 8) + i) == lg_ub(lg_r64(st, 16), lg_r64(st, 24) + i) ? 1 : 0);
/// Returns 1 if memory slice matches a target literal at offset.
effect(mmap) fn lg_eq_at(st:int, b1:int, o1:int, b2:int, o2:int, n:int) -> int =
  let _0 = lg_w64(st, 0, b1) in let _1 = lg_w64(st, 8, o1) in
  let _2 = lg_w64(st, 16, b2) in let _3 = lg_w64(st, 24, o2) in
  iterate(lg_eq_step, n, 1 + ((_0 + _1 + _2 + _3) & 0), st);

/// Checks one byte position in a 40-character hex digest.
effect(mmap) fn lg_hex_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : lg_is_hex(lg_ub(lg_r64(st, 0), lg_r64(st, 8) + i));
/// Validates that a slice holds a 40-character lowercase hex SHA-1.
effect(mmap) fn lg_check_hex40(st:int, buf:int, off:int) -> int =
  let _0 = lg_w64(st, 0, buf) in let _1 = lg_w64(st, 8, off) in
  iterate(lg_hex_step, 40, 1 + ((_0 + _1) & 0), st);

/// Copies one byte from source buffer to destination buffer.
effect(mmap) fn lg_copy_step(i:int, _k:int, st:int) -> int =
  let _w = lg_sb(lg_r64(st, 16), lg_r64(st, 24) + i, lg_ub(lg_r64(st, 0), lg_r64(st, 8) + i)) in
  (i + 1) + (_w & 0);
/// Copies n bytes from source memory into destination memory.
effect(mmap) fn lg_copy(st:int, dst:int, doff:int, src:int, soff:int, n:int) -> int =
  let _0 = lg_w64(st, 0, src) in let _1 = lg_w64(st, 8, soff) in
  let _2 = lg_w64(st, 16, dst) in let _3 = lg_w64(st, 24, doff) in
  iterate(lg_copy_step, n, 0 + ((_0 + _1 + _2 + _3) & 0), st);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn lg_is_selftest(p:int) -> int =
  (lg_ub(p, 0) == 45 && lg_ub(p, 1) == 45 && lg_ub(p, 2) == 115 &&
   lg_ub(p, 3) == 101 && lg_ub(p, 4) == 108 && lg_ub(p, 5) == 102 &&
   lg_ub(p, 6) == 116 && lg_ub(p, 7) == 101 && lg_ub(p, 8) == 115 &&
   lg_ub(p, 9) == 116 && lg_ub(p, 10) == 0) ? 1 : 0;

/// Reads file content in a loop until EOF or buffer capacity.
effect(read, mmap) fn lg_read_loop(done:int, _k:int, st:int) -> int =
  done >= lg_r64(st, 88) ? done : (
    let fd = lg_r64(st, 64) in let buf = lg_r64(st, 72) in let cap = lg_r64(st, 80) in
    let rem = cap - done in rem <= 0 ? done : (
      let chunk = rem > 4096 ? 4096 : rem in
      let nr = sys_read(fd, buf + done, chunk) in
      nr <= 0 ? done : (done + nr)
    )
  );
/// Reads an entire open file descriptor into a caller-provided buffer.
effect(mmap, fs_ro, openat, read, close) fn lg_read_fd(st:int, fd:int, dst:int, cap:int) -> int =
  fd < 0 ? (0 - 1) : (
    let _0 = lg_w64(st, 64, fd) in let _1 = lg_w64(st, 72, dst) in
    let _2 = lg_w64(st, 80, cap) in let _3 = lg_w64(st, 88, cap) in
    let n = iterate(lg_read_loop, 16, 0 + ((_0 + _1 + _2 + _3) & 0), st) in
    let _cl = sys_close(fd) in n + (_cl & 0)
  );

/// Matches the lineage_active key literal at buffer offset.
effect(mmap) fn lg_m_lac(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 108 && lg_ub(b, o + 2) == 97 && lg_ub(b, o + 3) == 115 && lg_ub(b, o + 4) == 116 && lg_ub(b, o + 5) == 95 && lg_ub(b, o + 6) == 97 && lg_ub(b, o + 7) == 99 && lg_ub(b, o + 8) == 99 && lg_ub(b, o + 9) == 101 && lg_ub(b, o + 10) == 112 && lg_ub(b, o + 11) == 116 && lg_ub(b, o + 12) == 101 && lg_ub(b, o + 13) == 100 && lg_ub(b, o + 14) == 95 && lg_ub(b, o + 15) == 99 && lg_ub(b, o + 16) == 111 && lg_ub(b, o + 17) == 109 && lg_ub(b, o + 18) == 109 && lg_ub(b, o + 19) == 105 && lg_ub(b, o + 20) == 116 && lg_ub(b, o + 21) == 34 && lg_ub(b, o + 22) == 58 && lg_ub(b, o + 23) == 32 && lg_ub(b, o + 24) == 34) ? 1 : 0;
/// Advances the search offset looking for the lineage_active key.
effect(mmap) fn lg_fs_lac(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 25 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_lac(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the lineage_active key value in the JSON buffer.
effect(mmap) fn lg_find_lac(st:int, hay:int, hlen:int) -> int =
  hlen < 25 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_lac, hlen - 24, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the lineage_guard key literal at buffer offset.
effect(mmap) fn lg_m_lgr(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 108 && lg_ub(b, o + 2) == 97 && lg_ub(b, o + 3) == 115 && lg_ub(b, o + 4) == 116 && lg_ub(b, o + 5) == 95 && lg_ub(b, o + 6) == 103 && lg_ub(b, o + 7) == 111 && lg_ub(b, o + 8) == 111 && lg_ub(b, o + 9) == 100 && lg_ub(b, o + 10) == 95 && lg_ub(b, o + 11) == 114 && lg_ub(b, o + 12) == 101 && lg_ub(b, o + 13) == 108 && lg_ub(b, o + 14) == 101 && lg_ub(b, o + 15) == 97 && lg_ub(b, o + 16) == 115 && lg_ub(b, o + 17) == 101 && lg_ub(b, o + 18) == 34 && lg_ub(b, o + 19) == 58 && lg_ub(b, o + 20) == 32 && lg_ub(b, o + 21) == 34 && lg_ub(b, o + 22) == 47 && lg_ub(b, o + 23) == 111 && lg_ub(b, o + 24) == 112 && lg_ub(b, o + 25) == 116 && lg_ub(b, o + 26) == 47 && lg_ub(b, o + 27) == 108 && lg_ub(b, o + 28) == 111 && lg_ub(b, o + 29) == 103 && lg_ub(b, o + 30) == 105 && lg_ub(b, o + 31) == 115 && lg_ub(b, o + 32) == 116 && lg_ub(b, o + 33) == 105 && lg_ub(b, o + 34) == 99 && lg_ub(b, o + 35) == 115 && lg_ub(b, o + 36) == 45 && lg_ub(b, o + 37) == 109 && lg_ub(b, o + 38) == 97 && lg_ub(b, o + 39) == 110 && lg_ub(b, o + 40) == 97 && lg_ub(b, o + 41) == 103 && lg_ub(b, o + 42) == 101 && lg_ub(b, o + 43) == 114 && lg_ub(b, o + 44) == 45 && lg_ub(b, o + 45) == 116 && lg_ub(b, o + 46) == 111 && lg_ub(b, o + 47) == 112 && lg_ub(b, o + 48) == 111 && lg_ub(b, o + 49) == 108 && lg_ub(b, o + 50) == 111 && lg_ub(b, o + 51) == 103 && lg_ub(b, o + 52) == 121 && lg_ub(b, o + 53) == 47 && lg_ub(b, o + 54) == 114 && lg_ub(b, o + 55) == 101 && lg_ub(b, o + 56) == 108 && lg_ub(b, o + 57) == 101 && lg_ub(b, o + 58) == 97 && lg_ub(b, o + 59) == 115 && lg_ub(b, o + 60) == 101 && lg_ub(b, o + 61) == 115 && lg_ub(b, o + 62) == 47) ? 1 : 0;
/// Advances the search offset looking for the lineage_guard key.
effect(mmap) fn lg_fs_lgr(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 63 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_lgr(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the lineage_guard key value in the JSON buffer.
effect(mmap) fn lg_find_lgr(st:int, hay:int, hlen:int) -> int =
  hlen < 63 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_lgr, hlen - 62, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the version key literal at buffer offset.
effect(mmap) fn lg_m_ver(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 118 && lg_ub(b, o + 2) == 101 && lg_ub(b, o + 3) == 114 && lg_ub(b, o + 4) == 115 && lg_ub(b, o + 5) == 105 && lg_ub(b, o + 6) == 111 && lg_ub(b, o + 7) == 110 && lg_ub(b, o + 8) == 34 && lg_ub(b, o + 9) == 58 && lg_ub(b, o + 10) == 32 && lg_ub(b, o + 11) == 49) ? 1 : 0;
/// Advances the search offset looking for the version key.
effect(mmap) fn lg_fs_ver(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 12 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_ver(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the version key value in the JSON buffer.
effect(mmap) fn lg_find_ver(st:int, hay:int, hlen:int) -> int =
  hlen < 12 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_ver, hlen - 11, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the scope key literal at buffer offset.
effect(mmap) fn lg_m_sc(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 115 && lg_ub(b, o + 2) == 111 && lg_ub(b, o + 3) == 117 && lg_ub(b, o + 4) == 114 && lg_ub(b, o + 5) == 99 && lg_ub(b, o + 6) == 101 && lg_ub(b, o + 7) == 95 && lg_ub(b, o + 8) == 99 && lg_ub(b, o + 9) == 111 && lg_ub(b, o + 10) == 109 && lg_ub(b, o + 11) == 109 && lg_ub(b, o + 12) == 105 && lg_ub(b, o + 13) == 116 && lg_ub(b, o + 14) == 34 && lg_ub(b, o + 15) == 58 && lg_ub(b, o + 16) == 32 && lg_ub(b, o + 17) == 34) ? 1 : 0;
/// Advances the search offset looking for the scope key.
effect(mmap) fn lg_fs_sc(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 18 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_sc(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the scope key value in the JSON buffer.
effect(mmap) fn lg_find_sc(st:int, hay:int, hlen:int) -> int =
  hlen < 18 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_sc, hlen - 17, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the trace key literal at buffer offset.
effect(mmap) fn lg_m_trc(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 116 && lg_ub(b, o + 2) == 111 && lg_ub(b, o + 3) == 112 && lg_ub(b, o + 4) == 111 && lg_ub(b, o + 5) == 108 && lg_ub(b, o + 6) == 111 && lg_ub(b, o + 7) == 103 && lg_ub(b, o + 8) == 121 && lg_ub(b, o + 9) == 95 && lg_ub(b, o + 10) == 114 && lg_ub(b, o + 11) == 101 && lg_ub(b, o + 12) == 108 && lg_ub(b, o + 13) == 101 && lg_ub(b, o + 14) == 97 && lg_ub(b, o + 15) == 115 && lg_ub(b, o + 16) == 101 && lg_ub(b, o + 17) == 95 && lg_ub(b, o + 18) == 99 && lg_ub(b, o + 19) == 111 && lg_ub(b, o + 20) == 109 && lg_ub(b, o + 21) == 109 && lg_ub(b, o + 22) == 105 && lg_ub(b, o + 23) == 116 && lg_ub(b, o + 24) == 34 && lg_ub(b, o + 25) == 58 && lg_ub(b, o + 26) == 32 && lg_ub(b, o + 27) == 34) ? 1 : 0;
/// Advances the search offset looking for the trace key.
effect(mmap) fn lg_fs_trc(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 28 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_trc(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the trace key value in the JSON buffer.
effect(mmap) fn lg_find_trc(st:int, hay:int, hlen:int) -> int =
  hlen < 28 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_trc, hlen - 27, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the active key literal at buffer offset.
effect(mmap) fn lg_m_act(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 97 && lg_ub(b, o + 2) == 99 && lg_ub(b, o + 3) == 116 && lg_ub(b, o + 4) == 105 && lg_ub(b, o + 5) == 118 && lg_ub(b, o + 6) == 97 && lg_ub(b, o + 7) == 116 && lg_ub(b, o + 8) == 105 && lg_ub(b, o + 9) == 111 && lg_ub(b, o + 10) == 110 && lg_ub(b, o + 11) == 95 && lg_ub(b, o + 12) == 115 && lg_ub(b, o + 13) == 116 && lg_ub(b, o + 14) == 97 && lg_ub(b, o + 15) == 116 && lg_ub(b, o + 16) == 101 && lg_ub(b, o + 17) == 34 && lg_ub(b, o + 18) == 58 && lg_ub(b, o + 19) == 32 && lg_ub(b, o + 20) == 34 && lg_ub(b, o + 21) == 80 && lg_ub(b, o + 22) == 82 && lg_ub(b, o + 23) == 73 && lg_ub(b, o + 24) == 77 && lg_ub(b, o + 25) == 65 && lg_ub(b, o + 26) == 82 && lg_ub(b, o + 27) == 89 && lg_ub(b, o + 28) == 95 && lg_ub(b, o + 29) == 67 && lg_ub(b, o + 30) == 65 && lg_ub(b, o + 31) == 78 && lg_ub(b, o + 32) == 79 && lg_ub(b, o + 33) == 78 && lg_ub(b, o + 34) == 73 && lg_ub(b, o + 35) == 67 && lg_ub(b, o + 36) == 65 && lg_ub(b, o + 37) == 76 && lg_ub(b, o + 38) == 34) ? 1 : 0;
/// Advances the search offset looking for the active key.
effect(mmap) fn lg_fs_act(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 39 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_act(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the active key value in the JSON buffer.
effect(mmap) fn lg_find_act(st:int, hay:int, hlen:int) -> int =
  hlen < 39 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_act, hlen - 38, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the migration key literal at buffer offset.
effect(mmap) fn lg_m_mig(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 109 && lg_ub(b, o + 2) == 105 && lg_ub(b, o + 3) == 103 && lg_ub(b, o + 4) == 114 && lg_ub(b, o + 5) == 97 && lg_ub(b, o + 6) == 116 && lg_ub(b, o + 7) == 105 && lg_ub(b, o + 8) == 111 && lg_ub(b, o + 9) == 110 && lg_ub(b, o + 10) == 95 && lg_ub(b, o + 11) == 115 && lg_ub(b, o + 12) == 116 && lg_ub(b, o + 13) == 97 && lg_ub(b, o + 14) == 116 && lg_ub(b, o + 15) == 101 && lg_ub(b, o + 16) == 34 && lg_ub(b, o + 17) == 58 && lg_ub(b, o + 18) == 32 && lg_ub(b, o + 19) == 34 && lg_ub(b, o + 20) == 67 && lg_ub(b, o + 21) == 76 && lg_ub(b, o + 22) == 79 && lg_ub(b, o + 23) == 83 && lg_ub(b, o + 24) == 69 && lg_ub(b, o + 25) == 68 && lg_ub(b, o + 26) == 34) ? 1 : 0;
/// Advances the search offset looking for the migration key.
effect(mmap) fn lg_fs_mig(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 27 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_mig(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the migration key value in the JSON buffer.
effect(mmap) fn lg_find_mig(st:int, hay:int, hlen:int) -> int =
  hlen < 27 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_mig, hlen - 26, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the state key literal at buffer offset.
effect(mmap) fn lg_m_st(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 115 && lg_ub(b, o + 2) == 116 && lg_ub(b, o + 3) == 97 && lg_ub(b, o + 4) == 116 && lg_ub(b, o + 5) == 101 && lg_ub(b, o + 6) == 34 && lg_ub(b, o + 7) == 58 && lg_ub(b, o + 8) == 32 && lg_ub(b, o + 9) == 34 && lg_ub(b, o + 10) == 67 && lg_ub(b, o + 11) == 65 && lg_ub(b, o + 12) == 78 && lg_ub(b, o + 13) == 79 && lg_ub(b, o + 14) == 78 && lg_ub(b, o + 15) == 73 && lg_ub(b, o + 16) == 67 && lg_ub(b, o + 17) == 65 && lg_ub(b, o + 18) == 76 && lg_ub(b, o + 19) == 95 && lg_ub(b, o + 20) == 68 && lg_ub(b, o + 21) == 69 && lg_ub(b, o + 22) == 51 && lg_ub(b, o + 23) == 34) ? 1 : 0;
/// Advances the search offset looking for the state key.
effect(mmap) fn lg_fs_st(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 24 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_st(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the state key value in the JSON buffer.
effect(mmap) fn lg_find_st(st:int, hay:int, hlen:int) -> int =
  hlen < 24 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_st, hlen - 23, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the owner key literal at buffer offset.
effect(mmap) fn lg_m_own(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 111 && lg_ub(b, o + 2) == 119 && lg_ub(b, o + 3) == 110 && lg_ub(b, o + 4) == 101 && lg_ub(b, o + 5) == 114 && lg_ub(b, o + 6) == 95 && lg_ub(b, o + 7) == 97 && lg_ub(b, o + 8) == 117 && lg_ub(b, o + 9) == 116 && lg_ub(b, o + 10) == 104 && lg_ub(b, o + 11) == 111 && lg_ub(b, o + 12) == 114 && lg_ub(b, o + 13) == 105 && lg_ub(b, o + 14) == 116 && lg_ub(b, o + 15) == 121 && lg_ub(b, o + 16) == 34 && lg_ub(b, o + 17) == 58 && lg_ub(b, o + 18) == 32 && lg_ub(b, o + 19) == 34 && lg_ub(b, o + 20) == 68 && lg_ub(b, o + 21) == 69 && lg_ub(b, o + 22) == 51 && lg_ub(b, o + 23) == 95 && lg_ub(b, o + 24) == 79 && lg_ub(b, o + 25) == 78 && lg_ub(b, o + 26) == 76 && lg_ub(b, o + 27) == 89 && lg_ub(b, o + 28) == 34) ? 1 : 0;
/// Advances the search offset looking for the owner key.
effect(mmap) fn lg_fs_own(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 29 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_own(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the owner key value in the JSON buffer.
effect(mmap) fn lg_find_own(st:int, hay:int, hlen:int) -> int =
  hlen < 29 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_own, hlen - 28, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the authority key literal at buffer offset.
effect(mmap) fn lg_m_auth(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 97 && lg_ub(b, o + 2) == 117 && lg_ub(b, o + 3) == 116 && lg_ub(b, o + 4) == 104 && lg_ub(b, o + 5) == 111 && lg_ub(b, o + 6) == 114 && lg_ub(b, o + 7) == 105 && lg_ub(b, o + 8) == 116 && lg_ub(b, o + 9) == 121 && lg_ub(b, o + 10) == 34 && lg_ub(b, o + 11) == 58 && lg_ub(b, o + 12) == 32 && lg_ub(b, o + 13) == 34 && lg_ub(b, o + 14) == 78 && lg_ub(b, o + 15) == 65 && lg_ub(b, o + 16) == 84 && lg_ub(b, o + 17) == 73 && lg_ub(b, o + 18) == 86 && lg_ub(b, o + 19) == 69 && lg_ub(b, o + 20) == 95 && lg_ub(b, o + 21) == 79 && lg_ub(b, o + 22) == 78 && lg_ub(b, o + 23) == 76 && lg_ub(b, o + 24) == 89 && lg_ub(b, o + 25) == 34) ? 1 : 0;
/// Advances the search offset looking for the authority key.
effect(mmap) fn lg_fs_auth(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 26 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_auth(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the authority key value in the JSON buffer.
effect(mmap) fn lg_find_auth(st:int, hay:int, hlen:int) -> int =
  hlen < 26 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_auth, hlen - 25, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the boot_tag key literal at buffer offset.
effect(mmap) fn lg_m_bt(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 98 && lg_ub(b, o + 2) == 114 && lg_ub(b, o + 3) == 111 && lg_ub(b, o + 4) == 119 && lg_ub(b, o + 5) == 115 && lg_ub(b, o + 6) == 101 && lg_ub(b, o + 7) == 114 && lg_ub(b, o + 8) == 95 && lg_ub(b, o + 9) == 116 && lg_ub(b, o + 10) == 114 && lg_ub(b, o + 11) == 97 && lg_ub(b, o + 12) == 110 && lg_ub(b, o + 13) == 115 && lg_ub(b, o + 14) == 112 && lg_ub(b, o + 15) == 111 && lg_ub(b, o + 16) == 114 && lg_ub(b, o + 17) == 116 && lg_ub(b, o + 18) == 34 && lg_ub(b, o + 19) == 58 && lg_ub(b, o + 20) == 32 && lg_ub(b, o + 21) == 102 && lg_ub(b, o + 22) == 97 && lg_ub(b, o + 23) == 108 && lg_ub(b, o + 24) == 115 && lg_ub(b, o + 25) == 101) ? 1 : 0;
/// Advances the search offset looking for the boot_tag key.
effect(mmap) fn lg_fs_bt(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 26 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_bt(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the boot_tag key value in the JSON buffer.
effect(mmap) fn lg_find_bt(st:int, hay:int, hlen:int) -> int =
  hlen < 26 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_bt, hlen - 25, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the fallback key literal at buffer offset.
effect(mmap) fn lg_m_fb(b:int, o:int) -> int = (lg_ub(b, o + 0) == 34 && lg_ub(b, o + 1) == 102 && lg_ub(b, o + 2) == 97 && lg_ub(b, o + 3) == 108 && lg_ub(b, o + 4) == 108 && lg_ub(b, o + 5) == 98 && lg_ub(b, o + 6) == 97 && lg_ub(b, o + 7) == 99 && lg_ub(b, o + 8) == 107 && lg_ub(b, o + 9) == 95 && lg_ub(b, o + 10) == 116 && lg_ub(b, o + 11) == 111 && lg_ub(b, o + 12) == 95 && lg_ub(b, o + 13) == 98 && lg_ub(b, o + 14) == 114 && lg_ub(b, o + 15) == 111 && lg_ub(b, o + 16) == 119 && lg_ub(b, o + 17) == 115 && lg_ub(b, o + 18) == 101 && lg_ub(b, o + 19) == 114 && lg_ub(b, o + 20) == 34 && lg_ub(b, o + 21) == 58 && lg_ub(b, o + 22) == 32 && lg_ub(b, o + 23) == 102 && lg_ub(b, o + 24) == 97 && lg_ub(b, o + 25) == 108 && lg_ub(b, o + 26) == 115 && lg_ub(b, o + 27) == 101) ? 1 : 0;
/// Advances the search offset looking for the fallback key.
effect(mmap) fn lg_fs_fb(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 28 > lg_r64(st, 40)) ? (0 - 1) : (lg_m_fb(lg_r64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the fallback key value in the JSON buffer.
effect(mmap) fn lg_find_fb(st:int, hay:int, hlen:int) -> int =
  hlen < 28 ? (0 - 1) : (let _0 = lg_w64(st, 32, hay) in let _1 = lg_w64(st, 40, hlen) in iterate(lg_fs_fb, hlen - 27, (0 - 1) + ((_0 + _1) & 0), st));

/// Appends stage 1 of the lineage guard report output buffer.
effect(mmap) fn lg_wb_s1(dst:int) -> int =
  let _w0 = lg_sb(dst, 0, 123) in
  let _w1 = lg_sb(dst, 1, 34) in
  let _w2 = lg_sb(dst, 2, 108) in
  let _w3 = lg_sb(dst, 3, 97) in
  let _w4 = lg_sb(dst, 4, 115) in
  let _w5 = lg_sb(dst, 5, 116) in
  let _w6 = lg_sb(dst, 6, 95) in
  let _w7 = lg_sb(dst, 7, 97) in
  let _w8 = lg_sb(dst, 8, 99) in
  let _w9 = lg_sb(dst, 9, 99) in
  let _w10 = lg_sb(dst, 10, 101) in
  let _w11 = lg_sb(dst, 11, 112) in
  let _w12 = lg_sb(dst, 12, 116) in
  let _w13 = lg_sb(dst, 13, 101) in
  let _w14 = lg_sb(dst, 14, 100) in
  let _w15 = lg_sb(dst, 15, 95) in
  let _w16 = lg_sb(dst, 16, 99) in
  let _w17 = lg_sb(dst, 17, 111) in
  let _w18 = lg_sb(dst, 18, 109) in
  let _w19 = lg_sb(dst, 19, 109) in
  let _w20 = lg_sb(dst, 20, 105) in
  let _w21 = lg_sb(dst, 21, 116) in
  let _w22 = lg_sb(dst, 22, 34) in
  let _w23 = lg_sb(dst, 23, 58) in
  let _w24 = lg_sb(dst, 24, 32) in
  let _w25 = lg_sb(dst, 25, 34) in
  let _w26 = lg_sb(dst, 26, 49) in
  let _w27 = lg_sb(dst, 27, 57) in
  let _w28 = lg_sb(dst, 28, 48) in
  let _w29 = lg_sb(dst, 29, 52) in
  let _w30 = lg_sb(dst, 30, 102) in
  let _w31 = lg_sb(dst, 31, 56) in
  let _w32 = lg_sb(dst, 32, 102) in
  let _w33 = lg_sb(dst, 33, 98) in
  let _w34 = lg_sb(dst, 34, 97) in
  let _w35 = lg_sb(dst, 35, 97) in
  let _w36 = lg_sb(dst, 36, 51) in
  let _w37 = lg_sb(dst, 37, 98) in
  let _w38 = lg_sb(dst, 38, 55) in
  let _w39 = lg_sb(dst, 39, 102) in
  let _w40 = lg_sb(dst, 40, 56) in
  let _w41 = lg_sb(dst, 41, 52) in
  let _w42 = lg_sb(dst, 42, 52) in
  let _w43 = lg_sb(dst, 43, 48) in
  let _w44 = lg_sb(dst, 44, 56) in
  let _w45 = lg_sb(dst, 45, 50) in
  let _w46 = lg_sb(dst, 46, 57) in
  let _w47 = lg_sb(dst, 47, 55) in
  let _w48 = lg_sb(dst, 48, 50) in
  let _w49 = lg_sb(dst, 49, 101) in
  let _w50 = lg_sb(dst, 50, 53) in
  let _w51 = lg_sb(dst, 51, 48) in
  let _w52 = lg_sb(dst, 52, 99) in
  let _w53 = lg_sb(dst, 53, 98) in
  let _w54 = lg_sb(dst, 54, 54) in
  let _w55 = lg_sb(dst, 55, 53) in
  let _w56 = lg_sb(dst, 56, 50) in
  let _w57 = lg_sb(dst, 57, 54) in
  let _w58 = lg_sb(dst, 58, 100) in
  let _w59 = lg_sb(dst, 59, 52) in
  let _w60 = lg_sb(dst, 60, 100) in
  let _w61 = lg_sb(dst, 61, 97) in
  let _w62 = lg_sb(dst, 62, 50) in
  let _w63 = lg_sb(dst, 63, 49) in
  let _w64 = lg_sb(dst, 64, 50) in
  let _w65 = lg_sb(dst, 65, 51) in
  let _w66 = lg_sb(dst, 66, 34) in
  let _w67 = lg_sb(dst, 67, 44) in
  let _w68 = lg_sb(dst, 68, 34) in
  let _w69 = lg_sb(dst, 69, 108) in
  let _w70 = lg_sb(dst, 70, 97) in
  let _w71 = lg_sb(dst, 71, 115) in
  let _w72 = lg_sb(dst, 72, 116) in
  let _w73 = lg_sb(dst, 73, 95) in
  let _w74 = lg_sb(dst, 74, 103) in
  let _w75 = lg_sb(dst, 75, 111) in
  let _w76 = lg_sb(dst, 76, 111) in
  let _w77 = lg_sb(dst, 77, 100) in
  let _w78 = lg_sb(dst, 78, 95) in
  let _w79 = lg_sb(dst, 79, 114) in
  let _w80 = lg_sb(dst, 80, 101) in
  let _w81 = lg_sb(dst, 81, 108) in
  let _w82 = lg_sb(dst, 82, 101) in
  let _w83 = lg_sb(dst, 83, 97) in
  let _w84 = lg_sb(dst, 84, 115) in
  let _w85 = lg_sb(dst, 85, 101) in
  let _w86 = lg_sb(dst, 86, 34) in
  let _w87 = lg_sb(dst, 87, 58) in
  let _w88 = lg_sb(dst, 88, 32) in
  let _w89 = lg_sb(dst, 89, 34) in
  let _w90 = lg_sb(dst, 90, 47) in
  let _w91 = lg_sb(dst, 91, 111) in
  let _w92 = lg_sb(dst, 92, 112) in
  let _w93 = lg_sb(dst, 93, 116) in
  let _w94 = lg_sb(dst, 94, 47) in
  let _w95 = lg_sb(dst, 95, 108) in
  let _w96 = lg_sb(dst, 96, 111) in
  let _w97 = lg_sb(dst, 97, 103) in
  let _w98 = lg_sb(dst, 98, 105) in
  let _w99 = lg_sb(dst, 99, 115) in
  let _w100 = lg_sb(dst, 100, 116) in
  let _w101 = lg_sb(dst, 101, 105) in
  let _w102 = lg_sb(dst, 102, 99) in
  let _w103 = lg_sb(dst, 103, 115) in
  let _w104 = lg_sb(dst, 104, 45) in
  let _w105 = lg_sb(dst, 105, 109) in
  let _w106 = lg_sb(dst, 106, 97) in
  let _w107 = lg_sb(dst, 107, 110) in
  let _w108 = lg_sb(dst, 108, 97) in
  let _w109 = lg_sb(dst, 109, 103) in
  let _w110 = lg_sb(dst, 110, 101) in
  let _w111 = lg_sb(dst, 111, 114) in
  let _w112 = lg_sb(dst, 112, 45) in
  let _w113 = lg_sb(dst, 113, 116) in
  let _w114 = lg_sb(dst, 114, 111) in
  let _w115 = lg_sb(dst, 115, 112) in
  let _w116 = lg_sb(dst, 116, 111) in
  let _w117 = lg_sb(dst, 117, 108) in
  let _w118 = lg_sb(dst, 118, 111) in
  let _w119 = lg_sb(dst, 119, 103) in
  let _w120 = lg_sb(dst, 120, 121) in
  let _w121 = lg_sb(dst, 121, 47) in
  let _w122 = lg_sb(dst, 122, 114) in
  let _w123 = lg_sb(dst, 123, 101) in
  let _w124 = lg_sb(dst, 124, 108) in
  let _w125 = lg_sb(dst, 125, 101) in
  let _w126 = lg_sb(dst, 126, 97) in
  let _w127 = lg_sb(dst, 127, 115) in
  let _w128 = lg_sb(dst, 128, 101) in
  let _w129 = lg_sb(dst, 129, 115) in
  let _w130 = lg_sb(dst, 130, 47) in
  let _w131 = lg_sb(dst, 131, 49) in
  let _w132 = lg_sb(dst, 132, 57) in
  let _w133 = lg_sb(dst, 133, 48) in
  let _w134 = lg_sb(dst, 134, 52) in
  let _w135 = lg_sb(dst, 135, 102) in
  let _w136 = lg_sb(dst, 136, 56) in
  let _w137 = lg_sb(dst, 137, 102) in
  let _w138 = lg_sb(dst, 138, 98) in
  let _w139 = lg_sb(dst, 139, 97) in
  let _w140 = lg_sb(dst, 140, 97) in
  let _w141 = lg_sb(dst, 141, 51) in
  let _w142 = lg_sb(dst, 142, 98) in
  let _w143 = lg_sb(dst, 143, 55) in
  let _w144 = lg_sb(dst, 144, 102) in
  let _w145 = lg_sb(dst, 145, 56) in
  let _w146 = lg_sb(dst, 146, 52) in
  let _w147 = lg_sb(dst, 147, 52) in
  let _w148 = lg_sb(dst, 148, 48) in
  let _w149 = lg_sb(dst, 149, 56) in
  let _w150 = lg_sb(dst, 150, 50) in
  let _w151 = lg_sb(dst, 151, 57) in
  let _w152 = lg_sb(dst, 152, 55) in
  let _w153 = lg_sb(dst, 153, 50) in
  let _w154 = lg_sb(dst, 154, 101) in
  let _w155 = lg_sb(dst, 155, 53) in
  let _w156 = lg_sb(dst, 156, 48) in
  let _w157 = lg_sb(dst, 157, 99) in
  let _w158 = lg_sb(dst, 158, 98) in
  let _w159 = lg_sb(dst, 159, 54) in
  let _w160 = lg_sb(dst, 160, 53) in
  let _w161 = lg_sb(dst, 161, 50) in
  let _w162 = lg_sb(dst, 162, 54) in
  let _w163 = lg_sb(dst, 163, 100) in
  let _w164 = lg_sb(dst, 164, 52) in
  let _w165 = lg_sb(dst, 165, 100) in
  let _w166 = lg_sb(dst, 166, 97) in
  let _w167 = lg_sb(dst, 167, 50) in
  let _w168 = lg_sb(dst, 168, 49) in
  let _w169 = lg_sb(dst, 169, 50) in
  let _w170 = lg_sb(dst, 170, 51) in
  let _w171 = lg_sb(dst, 171, 34) in
  let _w172 = lg_sb(dst, 172, 44) in
  let _w173 = lg_sb(dst, 173, 34) in
  let _w174 = lg_sb(dst, 174, 118) in
  let _w175 = lg_sb(dst, 175, 101) in
  let _w176 = lg_sb(dst, 176, 114) in
  let _w177 = lg_sb(dst, 177, 115) in
  let _w178 = lg_sb(dst, 178, 105) in
  let _w179 = lg_sb(dst, 179, 111) in
  let _w180 = lg_sb(dst, 180, 110) in
  let _w181 = lg_sb(dst, 181, 34) in
  let _w182 = lg_sb(dst, 182, 58) in
  let _w183 = lg_sb(dst, 183, 32) in
  let _w184 = lg_sb(dst, 184, 49) in
  let _w185 = lg_sb(dst, 185, 125) in
  (186) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53 + _w54 + _w55 + _w56 + _w57 + _w58 + _w59 + _w60 + _w61 + _w62 + _w63 + _w64 + _w65 + _w66 + _w67 + _w68 + _w69 + _w70 + _w71 + _w72 + _w73 + _w74 + _w75 + _w76 + _w77 + _w78 + _w79 + _w80 + _w81 + _w82 + _w83 + _w84 + _w85 + _w86 + _w87 + _w88 + _w89 + _w90 + _w91 + _w92 + _w93 + _w94 + _w95 + _w96 + _w97 + _w98 + _w99 + _w100 + _w101 + _w102 + _w103 + _w104 + _w105 + _w106 + _w107 + _w108 + _w109 + _w110 + _w111 + _w112 + _w113 + _w114 + _w115 + _w116 + _w117 + _w118 + _w119 + _w120 + _w121 + _w122 + _w123 + _w124 + _w125 + _w126 + _w127 + _w128 + _w129 + _w130 + _w131 + _w132 + _w133 + _w134 + _w135 + _w136 + _w137 + _w138 + _w139 + _w140 + _w141 + _w142 + _w143 + _w144 + _w145 + _w146 + _w147 + _w148 + _w149 + _w150 + _w151 + _w152 + _w153 + _w154 + _w155 + _w156 + _w157 + _w158 + _w159 + _w160 + _w161 + _w162 + _w163 + _w164 + _w165 + _w166 + _w167 + _w168 + _w169 + _w170 + _w171 + _w172 + _w173 + _w174 + _w175 + _w176 + _w177 + _w178 + _w179 + _w180 + _w181 + _w182 + _w183 + _w184 + _w185) & 0);
/// Appends stage 2 of the lineage guard report output buffer.
effect(mmap) fn lg_wb_s2(dst:int) -> int =
  let _w0 = lg_sb(dst, 0, 123) in
  let _w1 = lg_sb(dst, 1, 34) in
  let _w2 = lg_sb(dst, 2, 97) in
  let _w3 = lg_sb(dst, 3, 99) in
  let _w4 = lg_sb(dst, 4, 116) in
  let _w5 = lg_sb(dst, 5, 105) in
  let _w6 = lg_sb(dst, 6, 118) in
  let _w7 = lg_sb(dst, 7, 97) in
  let _w8 = lg_sb(dst, 8, 116) in
  let _w9 = lg_sb(dst, 9, 105) in
  let _w10 = lg_sb(dst, 10, 111) in
  let _w11 = lg_sb(dst, 11, 110) in
  let _w12 = lg_sb(dst, 12, 95) in
  let _w13 = lg_sb(dst, 13, 115) in
  let _w14 = lg_sb(dst, 14, 116) in
  let _w15 = lg_sb(dst, 15, 97) in
  let _w16 = lg_sb(dst, 16, 116) in
  let _w17 = lg_sb(dst, 17, 101) in
  let _w18 = lg_sb(dst, 18, 34) in
  let _w19 = lg_sb(dst, 19, 58) in
  let _w20 = lg_sb(dst, 20, 32) in
  let _w21 = lg_sb(dst, 21, 34) in
  let _w22 = lg_sb(dst, 22, 80) in
  let _w23 = lg_sb(dst, 23, 82) in
  let _w24 = lg_sb(dst, 24, 73) in
  let _w25 = lg_sb(dst, 25, 77) in
  let _w26 = lg_sb(dst, 26, 65) in
  let _w27 = lg_sb(dst, 27, 82) in
  let _w28 = lg_sb(dst, 28, 89) in
  let _w29 = lg_sb(dst, 29, 95) in
  let _w30 = lg_sb(dst, 30, 67) in
  let _w31 = lg_sb(dst, 31, 65) in
  let _w32 = lg_sb(dst, 32, 78) in
  let _w33 = lg_sb(dst, 33, 79) in
  let _w34 = lg_sb(dst, 34, 78) in
  let _w35 = lg_sb(dst, 35, 73) in
  let _w36 = lg_sb(dst, 36, 67) in
  let _w37 = lg_sb(dst, 37, 65) in
  let _w38 = lg_sb(dst, 38, 76) in
  let _w39 = lg_sb(dst, 39, 34) in
  let _w40 = lg_sb(dst, 40, 44) in
  let _w41 = lg_sb(dst, 41, 34) in
  let _w42 = lg_sb(dst, 42, 109) in
  let _w43 = lg_sb(dst, 43, 105) in
  let _w44 = lg_sb(dst, 44, 103) in
  let _w45 = lg_sb(dst, 45, 114) in
  let _w46 = lg_sb(dst, 46, 97) in
  let _w47 = lg_sb(dst, 47, 116) in
  let _w48 = lg_sb(dst, 48, 105) in
  let _w49 = lg_sb(dst, 49, 111) in
  let _w50 = lg_sb(dst, 50, 110) in
  let _w51 = lg_sb(dst, 51, 95) in
  let _w52 = lg_sb(dst, 52, 115) in
  let _w53 = lg_sb(dst, 53, 116) in
  let _w54 = lg_sb(dst, 54, 97) in
  let _w55 = lg_sb(dst, 55, 116) in
  let _w56 = lg_sb(dst, 56, 101) in
  let _w57 = lg_sb(dst, 57, 34) in
  let _w58 = lg_sb(dst, 58, 58) in
  let _w59 = lg_sb(dst, 59, 32) in
  let _w60 = lg_sb(dst, 60, 34) in
  let _w61 = lg_sb(dst, 61, 67) in
  let _w62 = lg_sb(dst, 62, 76) in
  let _w63 = lg_sb(dst, 63, 79) in
  let _w64 = lg_sb(dst, 64, 83) in
  let _w65 = lg_sb(dst, 65, 69) in
  let _w66 = lg_sb(dst, 66, 68) in
  let _w67 = lg_sb(dst, 67, 34) in
  let _w68 = lg_sb(dst, 68, 44) in
  let _w69 = lg_sb(dst, 69, 34) in
  let _w70 = lg_sb(dst, 70, 115) in
  let _w71 = lg_sb(dst, 71, 116) in
  let _w72 = lg_sb(dst, 72, 97) in
  let _w73 = lg_sb(dst, 73, 116) in
  let _w74 = lg_sb(dst, 74, 101) in
  let _w75 = lg_sb(dst, 75, 34) in
  let _w76 = lg_sb(dst, 76, 58) in
  let _w77 = lg_sb(dst, 77, 32) in
  let _w78 = lg_sb(dst, 78, 34) in
  let _w79 = lg_sb(dst, 79, 67) in
  let _w80 = lg_sb(dst, 80, 65) in
  let _w81 = lg_sb(dst, 81, 78) in
  let _w82 = lg_sb(dst, 82, 79) in
  let _w83 = lg_sb(dst, 83, 78) in
  let _w84 = lg_sb(dst, 84, 73) in
  let _w85 = lg_sb(dst, 85, 67) in
  let _w86 = lg_sb(dst, 86, 65) in
  let _w87 = lg_sb(dst, 87, 76) in
  let _w88 = lg_sb(dst, 88, 95) in
  let _w89 = lg_sb(dst, 89, 68) in
  let _w90 = lg_sb(dst, 90, 69) in
  let _w91 = lg_sb(dst, 91, 51) in
  let _w92 = lg_sb(dst, 92, 34) in
  let _w93 = lg_sb(dst, 93, 44) in
  let _w94 = lg_sb(dst, 94, 34) in
  let _w95 = lg_sb(dst, 95, 111) in
  let _w96 = lg_sb(dst, 96, 119) in
  let _w97 = lg_sb(dst, 97, 110) in
  let _w98 = lg_sb(dst, 98, 101) in
  let _w99 = lg_sb(dst, 99, 114) in
  let _w100 = lg_sb(dst, 100, 95) in
  let _w101 = lg_sb(dst, 101, 97) in
  let _w102 = lg_sb(dst, 102, 117) in
  let _w103 = lg_sb(dst, 103, 116) in
  let _w104 = lg_sb(dst, 104, 104) in
  let _w105 = lg_sb(dst, 105, 111) in
  let _w106 = lg_sb(dst, 106, 114) in
  let _w107 = lg_sb(dst, 107, 105) in
  let _w108 = lg_sb(dst, 108, 116) in
  let _w109 = lg_sb(dst, 109, 121) in
  let _w110 = lg_sb(dst, 110, 34) in
  let _w111 = lg_sb(dst, 111, 58) in
  let _w112 = lg_sb(dst, 112, 32) in
  let _w113 = lg_sb(dst, 113, 34) in
  let _w114 = lg_sb(dst, 114, 68) in
  let _w115 = lg_sb(dst, 115, 69) in
  let _w116 = lg_sb(dst, 116, 51) in
  let _w117 = lg_sb(dst, 117, 95) in
  let _w118 = lg_sb(dst, 118, 79) in
  let _w119 = lg_sb(dst, 119, 78) in
  let _w120 = lg_sb(dst, 120, 76) in
  let _w121 = lg_sb(dst, 121, 89) in
  let _w122 = lg_sb(dst, 122, 34) in
  let _w123 = lg_sb(dst, 123, 44) in
  let _w124 = lg_sb(dst, 124, 34) in
  let _w125 = lg_sb(dst, 125, 115) in
  let _w126 = lg_sb(dst, 126, 111) in
  let _w127 = lg_sb(dst, 127, 117) in
  let _w128 = lg_sb(dst, 128, 114) in
  let _w129 = lg_sb(dst, 129, 99) in
  let _w130 = lg_sb(dst, 130, 101) in
  let _w131 = lg_sb(dst, 131, 95) in
  let _w132 = lg_sb(dst, 132, 99) in
  let _w133 = lg_sb(dst, 133, 111) in
  let _w134 = lg_sb(dst, 134, 109) in
  let _w135 = lg_sb(dst, 135, 109) in
  let _w136 = lg_sb(dst, 136, 105) in
  let _w137 = lg_sb(dst, 137, 116) in
  let _w138 = lg_sb(dst, 138, 34) in
  let _w139 = lg_sb(dst, 139, 58) in
  let _w140 = lg_sb(dst, 140, 32) in
  let _w141 = lg_sb(dst, 141, 34) in
  let _w142 = lg_sb(dst, 142, 49) in
  let _w143 = lg_sb(dst, 143, 57) in
  let _w144 = lg_sb(dst, 144, 48) in
  let _w145 = lg_sb(dst, 145, 52) in
  let _w146 = lg_sb(dst, 146, 102) in
  let _w147 = lg_sb(dst, 147, 56) in
  let _w148 = lg_sb(dst, 148, 102) in
  let _w149 = lg_sb(dst, 149, 98) in
  let _w150 = lg_sb(dst, 150, 97) in
  let _w151 = lg_sb(dst, 151, 97) in
  let _w152 = lg_sb(dst, 152, 51) in
  let _w153 = lg_sb(dst, 153, 98) in
  let _w154 = lg_sb(dst, 154, 55) in
  let _w155 = lg_sb(dst, 155, 102) in
  let _w156 = lg_sb(dst, 156, 56) in
  let _w157 = lg_sb(dst, 157, 52) in
  let _w158 = lg_sb(dst, 158, 52) in
  let _w159 = lg_sb(dst, 159, 48) in
  let _w160 = lg_sb(dst, 160, 56) in
  let _w161 = lg_sb(dst, 161, 50) in
  let _w162 = lg_sb(dst, 162, 57) in
  let _w163 = lg_sb(dst, 163, 55) in
  let _w164 = lg_sb(dst, 164, 50) in
  let _w165 = lg_sb(dst, 165, 101) in
  let _w166 = lg_sb(dst, 166, 53) in
  let _w167 = lg_sb(dst, 167, 48) in
  let _w168 = lg_sb(dst, 168, 99) in
  let _w169 = lg_sb(dst, 169, 98) in
  let _w170 = lg_sb(dst, 170, 54) in
  let _w171 = lg_sb(dst, 171, 53) in
  let _w172 = lg_sb(dst, 172, 50) in
  let _w173 = lg_sb(dst, 173, 54) in
  let _w174 = lg_sb(dst, 174, 100) in
  let _w175 = lg_sb(dst, 175, 52) in
  let _w176 = lg_sb(dst, 176, 100) in
  let _w177 = lg_sb(dst, 177, 97) in
  let _w178 = lg_sb(dst, 178, 50) in
  let _w179 = lg_sb(dst, 179, 49) in
  let _w180 = lg_sb(dst, 180, 50) in
  let _w181 = lg_sb(dst, 181, 51) in
  let _w182 = lg_sb(dst, 182, 34) in
  let _w183 = lg_sb(dst, 183, 44) in
  let _w184 = lg_sb(dst, 184, 34) in
  let _w185 = lg_sb(dst, 185, 116) in
  let _w186 = lg_sb(dst, 186, 111) in
  let _w187 = lg_sb(dst, 187, 112) in
  let _w188 = lg_sb(dst, 188, 111) in
  let _w189 = lg_sb(dst, 189, 108) in
  let _w190 = lg_sb(dst, 190, 111) in
  let _w191 = lg_sb(dst, 191, 103) in
  let _w192 = lg_sb(dst, 192, 121) in
  let _w193 = lg_sb(dst, 193, 95) in
  let _w194 = lg_sb(dst, 194, 114) in
  let _w195 = lg_sb(dst, 195, 101) in
  let _w196 = lg_sb(dst, 196, 108) in
  let _w197 = lg_sb(dst, 197, 101) in
  let _w198 = lg_sb(dst, 198, 97) in
  let _w199 = lg_sb(dst, 199, 115) in
  let _w200 = lg_sb(dst, 200, 101) in
  let _w201 = lg_sb(dst, 201, 95) in
  let _w202 = lg_sb(dst, 202, 99) in
  let _w203 = lg_sb(dst, 203, 111) in
  let _w204 = lg_sb(dst, 204, 109) in
  let _w205 = lg_sb(dst, 205, 109) in
  let _w206 = lg_sb(dst, 206, 105) in
  let _w207 = lg_sb(dst, 207, 116) in
  let _w208 = lg_sb(dst, 208, 34) in
  let _w209 = lg_sb(dst, 209, 58) in
  let _w210 = lg_sb(dst, 210, 32) in
  let _w211 = lg_sb(dst, 211, 34) in
  let _w212 = lg_sb(dst, 212, 49) in
  let _w213 = lg_sb(dst, 213, 57) in
  let _w214 = lg_sb(dst, 214, 48) in
  let _w215 = lg_sb(dst, 215, 52) in
  let _w216 = lg_sb(dst, 216, 102) in
  let _w217 = lg_sb(dst, 217, 56) in
  let _w218 = lg_sb(dst, 218, 102) in
  let _w219 = lg_sb(dst, 219, 98) in
  let _w220 = lg_sb(dst, 220, 97) in
  let _w221 = lg_sb(dst, 221, 97) in
  let _w222 = lg_sb(dst, 222, 51) in
  let _w223 = lg_sb(dst, 223, 98) in
  let _w224 = lg_sb(dst, 224, 55) in
  let _w225 = lg_sb(dst, 225, 102) in
  let _w226 = lg_sb(dst, 226, 56) in
  let _w227 = lg_sb(dst, 227, 52) in
  let _w228 = lg_sb(dst, 228, 52) in
  let _w229 = lg_sb(dst, 229, 48) in
  let _w230 = lg_sb(dst, 230, 56) in
  let _w231 = lg_sb(dst, 231, 50) in
  let _w232 = lg_sb(dst, 232, 57) in
  let _w233 = lg_sb(dst, 233, 55) in
  let _w234 = lg_sb(dst, 234, 50) in
  let _w235 = lg_sb(dst, 235, 101) in
  let _w236 = lg_sb(dst, 236, 53) in
  let _w237 = lg_sb(dst, 237, 48) in
  let _w238 = lg_sb(dst, 238, 99) in
  let _w239 = lg_sb(dst, 239, 98) in
  let _w240 = lg_sb(dst, 240, 54) in
  let _w241 = lg_sb(dst, 241, 53) in
  let _w242 = lg_sb(dst, 242, 50) in
  let _w243 = lg_sb(dst, 243, 54) in
  let _w244 = lg_sb(dst, 244, 100) in
  let _w245 = lg_sb(dst, 245, 52) in
  let _w246 = lg_sb(dst, 246, 100) in
  let _w247 = lg_sb(dst, 247, 97) in
  let _w248 = lg_sb(dst, 248, 50) in
  let _w249 = lg_sb(dst, 249, 49) in
  let _w250 = lg_sb(dst, 250, 50) in
  let _w251 = lg_sb(dst, 251, 51) in
  let _w252 = lg_sb(dst, 252, 34) in
  let _w253 = lg_sb(dst, 253, 125) in
  (254) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53 + _w54 + _w55 + _w56 + _w57 + _w58 + _w59 + _w60 + _w61 + _w62 + _w63 + _w64 + _w65 + _w66 + _w67 + _w68 + _w69 + _w70 + _w71 + _w72 + _w73 + _w74 + _w75 + _w76 + _w77 + _w78 + _w79 + _w80 + _w81 + _w82 + _w83 + _w84 + _w85 + _w86 + _w87 + _w88 + _w89 + _w90 + _w91 + _w92 + _w93 + _w94 + _w95 + _w96 + _w97 + _w98 + _w99 + _w100 + _w101 + _w102 + _w103 + _w104 + _w105 + _w106 + _w107 + _w108 + _w109 + _w110 + _w111 + _w112 + _w113 + _w114 + _w115 + _w116 + _w117 + _w118 + _w119 + _w120 + _w121 + _w122 + _w123 + _w124 + _w125 + _w126 + _w127 + _w128 + _w129 + _w130 + _w131 + _w132 + _w133 + _w134 + _w135 + _w136 + _w137 + _w138 + _w139 + _w140 + _w141 + _w142 + _w143 + _w144 + _w145 + _w146 + _w147 + _w148 + _w149 + _w150 + _w151 + _w152 + _w153 + _w154 + _w155 + _w156 + _w157 + _w158 + _w159 + _w160 + _w161 + _w162 + _w163 + _w164 + _w165 + _w166 + _w167 + _w168 + _w169 + _w170 + _w171 + _w172 + _w173 + _w174 + _w175 + _w176 + _w177 + _w178 + _w179 + _w180 + _w181 + _w182 + _w183 + _w184 + _w185 + _w186 + _w187 + _w188 + _w189 + _w190 + _w191 + _w192 + _w193 + _w194 + _w195 + _w196 + _w197 + _w198 + _w199 + _w200 + _w201 + _w202 + _w203 + _w204 + _w205 + _w206 + _w207 + _w208 + _w209 + _w210 + _w211 + _w212 + _w213 + _w214 + _w215 + _w216 + _w217 + _w218 + _w219 + _w220 + _w221 + _w222 + _w223 + _w224 + _w225 + _w226 + _w227 + _w228 + _w229 + _w230 + _w231 + _w232 + _w233 + _w234 + _w235 + _w236 + _w237 + _w238 + _w239 + _w240 + _w241 + _w242 + _w243 + _w244 + _w245 + _w246 + _w247 + _w248 + _w249 + _w250 + _w251 + _w252 + _w253) & 0);
/// Appends stage 3 of the lineage guard report output buffer.
effect(mmap) fn lg_wb_s3(dst:int) -> int =
  let _w0 = lg_sb(dst, 0, 123) in
  let _w1 = lg_sb(dst, 1, 34) in
  let _w2 = lg_sb(dst, 2, 97) in
  let _w3 = lg_sb(dst, 3, 117) in
  let _w4 = lg_sb(dst, 4, 116) in
  let _w5 = lg_sb(dst, 5, 104) in
  let _w6 = lg_sb(dst, 6, 111) in
  let _w7 = lg_sb(dst, 7, 114) in
  let _w8 = lg_sb(dst, 8, 105) in
  let _w9 = lg_sb(dst, 9, 116) in
  let _w10 = lg_sb(dst, 10, 121) in
  let _w11 = lg_sb(dst, 11, 34) in
  let _w12 = lg_sb(dst, 12, 58) in
  let _w13 = lg_sb(dst, 13, 32) in
  let _w14 = lg_sb(dst, 14, 34) in
  let _w15 = lg_sb(dst, 15, 78) in
  let _w16 = lg_sb(dst, 16, 65) in
  let _w17 = lg_sb(dst, 17, 84) in
  let _w18 = lg_sb(dst, 18, 73) in
  let _w19 = lg_sb(dst, 19, 86) in
  let _w20 = lg_sb(dst, 20, 69) in
  let _w21 = lg_sb(dst, 21, 95) in
  let _w22 = lg_sb(dst, 22, 79) in
  let _w23 = lg_sb(dst, 23, 78) in
  let _w24 = lg_sb(dst, 24, 76) in
  let _w25 = lg_sb(dst, 25, 89) in
  let _w26 = lg_sb(dst, 26, 34) in
  let _w27 = lg_sb(dst, 27, 44) in
  let _w28 = lg_sb(dst, 28, 34) in
  let _w29 = lg_sb(dst, 29, 98) in
  let _w30 = lg_sb(dst, 30, 114) in
  let _w31 = lg_sb(dst, 31, 111) in
  let _w32 = lg_sb(dst, 32, 119) in
  let _w33 = lg_sb(dst, 33, 115) in
  let _w34 = lg_sb(dst, 34, 101) in
  let _w35 = lg_sb(dst, 35, 114) in
  let _w36 = lg_sb(dst, 36, 95) in
  let _w37 = lg_sb(dst, 37, 116) in
  let _w38 = lg_sb(dst, 38, 114) in
  let _w39 = lg_sb(dst, 39, 97) in
  let _w40 = lg_sb(dst, 40, 110) in
  let _w41 = lg_sb(dst, 41, 115) in
  let _w42 = lg_sb(dst, 42, 112) in
  let _w43 = lg_sb(dst, 43, 111) in
  let _w44 = lg_sb(dst, 44, 114) in
  let _w45 = lg_sb(dst, 45, 116) in
  let _w46 = lg_sb(dst, 46, 34) in
  let _w47 = lg_sb(dst, 47, 58) in
  let _w48 = lg_sb(dst, 48, 32) in
  let _w49 = lg_sb(dst, 49, 102) in
  let _w50 = lg_sb(dst, 50, 97) in
  let _w51 = lg_sb(dst, 51, 108) in
  let _w52 = lg_sb(dst, 52, 115) in
  let _w53 = lg_sb(dst, 53, 101) in
  let _w54 = lg_sb(dst, 54, 44) in
  let _w55 = lg_sb(dst, 55, 34) in
  let _w56 = lg_sb(dst, 56, 102) in
  let _w57 = lg_sb(dst, 57, 97) in
  let _w58 = lg_sb(dst, 58, 108) in
  let _w59 = lg_sb(dst, 59, 108) in
  let _w60 = lg_sb(dst, 60, 98) in
  let _w61 = lg_sb(dst, 61, 97) in
  let _w62 = lg_sb(dst, 62, 99) in
  let _w63 = lg_sb(dst, 63, 107) in
  let _w64 = lg_sb(dst, 64, 95) in
  let _w65 = lg_sb(dst, 65, 116) in
  let _w66 = lg_sb(dst, 66, 111) in
  let _w67 = lg_sb(dst, 67, 95) in
  let _w68 = lg_sb(dst, 68, 98) in
  let _w69 = lg_sb(dst, 69, 114) in
  let _w70 = lg_sb(dst, 70, 111) in
  let _w71 = lg_sb(dst, 71, 119) in
  let _w72 = lg_sb(dst, 72, 115) in
  let _w73 = lg_sb(dst, 73, 101) in
  let _w74 = lg_sb(dst, 74, 114) in
  let _w75 = lg_sb(dst, 75, 34) in
  let _w76 = lg_sb(dst, 76, 58) in
  let _w77 = lg_sb(dst, 77, 32) in
  let _w78 = lg_sb(dst, 78, 102) in
  let _w79 = lg_sb(dst, 79, 97) in
  let _w80 = lg_sb(dst, 80, 108) in
  let _w81 = lg_sb(dst, 81, 115) in
  let _w82 = lg_sb(dst, 82, 101) in
  let _w83 = lg_sb(dst, 83, 44) in
  let _w84 = lg_sb(dst, 84, 34) in
  let _w85 = lg_sb(dst, 85, 118) in
  let _w86 = lg_sb(dst, 86, 101) in
  let _w87 = lg_sb(dst, 87, 114) in
  let _w88 = lg_sb(dst, 88, 115) in
  let _w89 = lg_sb(dst, 89, 105) in
  let _w90 = lg_sb(dst, 90, 111) in
  let _w91 = lg_sb(dst, 91, 110) in
  let _w92 = lg_sb(dst, 92, 34) in
  let _w93 = lg_sb(dst, 93, 58) in
  let _w94 = lg_sb(dst, 94, 32) in
  let _w95 = lg_sb(dst, 95, 49) in
  let _w96 = lg_sb(dst, 96, 125) in
  (97) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53 + _w54 + _w55 + _w56 + _w57 + _w58 + _w59 + _w60 + _w61 + _w62 + _w63 + _w64 + _w65 + _w66 + _w67 + _w68 + _w69 + _w70 + _w71 + _w72 + _w73 + _w74 + _w75 + _w76 + _w77 + _w78 + _w79 + _w80 + _w81 + _w82 + _w83 + _w84 + _w85 + _w86 + _w87 + _w88 + _w89 + _w90 + _w91 + _w92 + _w93 + _w94 + _w95 + _w96) & 0);

/// Validates logistics lineage metadata fields and emits status.
effect(mmap) fn lg_validate(st:int, lb:int, cb:int, kb:int, out_commit:int) -> int =
  let ln = lg_r64(st, 128) in
  let cn = lg_r64(st, 136) in
  let kn = lg_r64(st, 144) in
  let p_lac = lg_find_lac(st, lb, ln) in
  let c_off = p_lac + 25 in
  let ok_lac = (p_lac >= 0 && c_off + 40 <= ln && lg_check_hex40(st, lb, c_off) == 1) ? 1 : 0 in
  let _cp = ok_lac == 1 ? lg_copy(st, out_commit, 0, lb, c_off, 40) : 0 in
  let p_lgr = lg_find_lgr(st, lb, ln) in
  let ok_lgr = (ok_lac == 1 && p_lgr >= 0 && p_lgr + 63 + 40 <= ln && lg_eq_at(st, lb, p_lgr + 63, out_commit, 0, 40) == 1) ? 1 : 0 in
  let ok_lver = lg_find_ver(st, lb, ln) >= 0 ? 1 : 0 in
  let p_sc = lg_find_sc(st, cb, cn) in
  let ok_sc = (ok_lac == 1 && p_sc >= 0 && p_sc + 18 + 40 <= cn && lg_eq_at(st, cb, p_sc + 18, out_commit, 0, 40) == 1) ? 1 : 0 in
  let p_trc = lg_find_trc(st, cb, cn) in
  let ok_trc = (ok_lac == 1 && p_trc >= 0 && p_trc + 28 + 40 <= cn && lg_eq_at(st, cb, p_trc + 28, out_commit, 0, 40) == 1) ? 1 : 0 in
  let ok_act = lg_find_act(st, cb, cn) >= 0 ? 1 : 0 in
  let ok_mig = lg_find_mig(st, cb, cn) >= 0 ? 1 : 0 in
  let ok_st = lg_find_st(st, cb, cn) >= 0 ? 1 : 0 in
  let ok_own = lg_find_own(st, cb, cn) >= 0 ? 1 : 0 in
  let ok_auth = lg_find_auth(st, kb, kn) >= 0 ? 1 : 0 in
  let ok_bt = lg_find_bt(st, kb, kn) >= 0 ? 1 : 0 in
  let ok_fb = lg_find_fb(st, kb, kn) >= 0 ? 1 : 0 in
  let ok_kver = lg_find_ver(st, kb, kn) >= 0 ? 1 : 0 in
  let good = ok_lac + ok_lgr + ok_lver + ok_sc + ok_trc + ok_act + ok_mig + ok_st + ok_own + ok_auth + ok_bt + ok_fb + ok_kver in
  (13 - good) + (_cp & 0);

/// Runs the built-in logistics lineage validation self-tests.
effect(mmap, write, exit_group) fn lg_selftest(st:int, b1:int, b2:int, b3:int, out_commit:int) -> int =
  let l1 = lg_wb_s1(b1) in
  let l2 = lg_wb_s2(b2) in
  let l3 = lg_wb_s3(b3) in
  let _l1 = lg_w64(st, 128, l1) in
  let _l2 = lg_w64(st, 136, l2) in
  let _l3 = lg_w64(st, 144, l3) in
  let r_ok = lg_validate(st, b1, b2, b3, out_commit) in
  let _m1 = lg_sb(b2, 142, 48) in
  let r_bad_sha = lg_validate(st, b1, b2, b3, out_commit) in
  let _m2 = lg_sb(b2, 142, 49) in
  let _m3 = lg_sb(b3, 15, 88) in
  let r_bad_lock = lg_validate(st, b1, b2, b3, out_commit) in
  let _sum = _l1 + _l2 + _l3 + _m1 + _m2 + _m3 in
  (r_ok == 0 && r_bad_sha > 0 && r_bad_lock > 0) ? (
    let w = sys_write(1, "DE3_LOGISTICS_LINEAGE_GUARD_SELFTEST=PASS salt=134841\n", 54) in
    sys_exit(0 + ((w + _sum) & 0))
  ) : (
    let w = sys_write(1, "DE3_LOGISTICS_LINEAGE_GUARD_SELFTEST=FAIL salt=134841\n", 54) in
    sys_exit(1 + ((w + _sum) & 0))
  );

/// Loads and validates lineage manifest files from CLI paths.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn lg_run_files(st:int, b1:int, b2:int, b3:int, out_commit:int) -> int =
  let n1 = lg_r64(st, 128) in
  let n2 = lg_r64(st, 136) in
  let n3 = lg_r64(st, 144) in
  (n1 <= 0 || n2 <= 0 || n3 <= 0) ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_lineage_guard\",\"salt\":134841,\"state\":\"IO_ERR\"}\n", 82) in
    sys_exit(2 + (w & 0))
  ) : (
    let bad = lg_validate(st, b1, b2, b3, out_commit) in
    bad == 0 ? (
      let _1 = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_lineage_guard\",\"salt\":134841,\"state\":\"VALID\",\"commit\":\"", 89) in
      let _2 = sys_write(1, out_commit, 40) in
      let _3 = sys_write(1, "\"}\n", 3) in
      sys_exit(0 + ((_1 + _2 + _3) & 0))
    ) : (
      let _1 = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_lineage_guard\",\"salt\":134841,\"state\":\"DRIFT\"}\n", 81) in
      sys_exit(1 + (_1 & 0))
    )
  );

/// Entry point for de3_logistics_lineage_guard CLI.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let b1 = mem + 4096 in
  let b2 = mem + 20480 in
  let b3 = mem + 36864 in
  let out_commit = mem + 53248 in
  let argc = cli_argc() in
  (argc == 2 && lg_is_selftest(cli_argv_ptr(1)) == 1) ? lg_selftest(st, b1, b2, b3, out_commit) :
  argc == 1 ? (
    let fd1 = sys_openat(0 - 100, "/var/lib/logistics-manager-topology/release-lineage.json", 131072, 0) in
    let n1 = lg_read_fd(st, fd1, b1, 16384) in
    let fd2 = sys_openat(0 - 100, "/srv/office-manager-migration/RELEASE_CHAIN.json", 131072, 0) in
    let n2 = lg_read_fd(st, fd2, b2, 16384) in
    let fd3 = sys_openat(0 - 100, "/var/lib/logistics-manager-topology/native-messenger-only.lock", 131072, 0) in
    let n3 = lg_read_fd(st, fd3, b3, 16384) in
    let _1 = lg_w64(st, 128, n1) in
    let _2 = lg_w64(st, 136, n2) in
    let _3 = lg_w64(st, 144, n3) in
    lg_run_files(st, b1, b2, b3, out_commit) + ((_1 + _2 + _3) & 0)
  ) :
  argc == 4 ? (
    let fd1 = sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) in
    let n1 = lg_read_fd(st, fd1, b1, 16384) in
    let fd2 = sys_openat(0 - 100, cli_argv_ptr(2), 131072, 0) in
    let n2 = lg_read_fd(st, fd2, b2, 16384) in
    let fd3 = sys_openat(0 - 100, cli_argv_ptr(3), 131072, 0) in
    let n3 = lg_read_fd(st, fd3, b3, 16384) in
    let _1 = lg_w64(st, 128, n1) in
    let _2 = lg_w64(st, 136, n2) in
    let _3 = lg_w64(st, 144, n3) in
    lg_run_files(st, b1, b2, b3, out_commit) + ((_1 + _2 + _3) & 0)
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_lineage_guard\",\"salt\":134841,\"state\":\"ARGS_ERR\"}\n", 84) in
    sys_exit(2 + (w & 0))
  );
