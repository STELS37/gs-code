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

/// Returns 1 if byte b is a lowercase ASCII hexadecimal digit.
fn lg_is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Compares one byte position between two buffers at index i.
effect(mmap) fn lg_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : (lg_ub(buf_u64(st, 0), buf_u64(st, 8) + i) == lg_ub(buf_u64(st, 16), buf_u64(st, 24) + i) ? 1 : 0);
/// Returns 1 if memory slice matches a target literal at offset.
effect(mmap) fn lg_eq_at(st:int, b1:int, o1:int, b2:int, o2:int, n:int) -> int =
  let _0 = buf_set_u64(st, 0, b1) in let _1 = buf_set_u64(st, 8, o1) in
  let _2 = buf_set_u64(st, 16, b2) in let _3 = buf_set_u64(st, 24, o2) in
  iterate(lg_eq_step, n, 1 + ((_0 + _1 + _2 + _3) & 0), st);

/// Checks one byte position in a 40-character hex digest.
effect(mmap) fn lg_hex_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : lg_is_hex(lg_ub(buf_u64(st, 0), buf_u64(st, 8) + i));
/// Validates that a slice holds a 40-character lowercase hex SHA-1.
effect(mmap) fn lg_check_hex40(st:int, buf:int, off:int) -> int =
  let _0 = buf_set_u64(st, 0, buf) in let _1 = buf_set_u64(st, 8, off) in
  iterate(lg_hex_step, 40, 1 + ((_0 + _1) & 0), st);

/// Copies one byte from source buffer to destination buffer.
effect(mmap) fn lg_copy_step(i:int, _k:int, st:int) -> int =
  let _w = lg_sb(buf_u64(st, 16), buf_u64(st, 24) + i, lg_ub(buf_u64(st, 0), buf_u64(st, 8) + i)) in
  (i + 1) + (_w & 0);
/// Copies n bytes from source memory into destination memory.
effect(mmap) fn lg_copy(st:int, dst:int, doff:int, src:int, soff:int, n:int) -> int =
  let _0 = buf_set_u64(st, 0, src) in let _1 = buf_set_u64(st, 8, soff) in
  let _2 = buf_set_u64(st, 16, dst) in let _3 = buf_set_u64(st, 24, doff) in
  iterate(lg_copy_step, n, 0 + ((_0 + _1 + _2 + _3) & 0), st);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn lg_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && lg_ub(p, 8) == 115 && lg_ub(p, 9) == 116 && lg_ub(p, 10) == 0) ? 1 : 0;

/// Reads file content in a loop until EOF or buffer capacity.
effect(read, mmap) fn lg_read_loop(done:int, _k:int, st:int) -> int =
  done >= buf_u64(st, 88) ? done : (
    let fd = buf_u64(st, 64) in let buf = buf_u64(st, 72) in let cap = buf_u64(st, 80) in
    let rem = cap - done in rem <= 0 ? done : (
      let chunk = rem > 4096 ? 4096 : rem in
      let nr = sys_read(fd, buf + done, chunk) in
      nr <= 0 ? done : (done + nr)
    )
  );
/// Reads an entire open file descriptor into a caller-provided buffer.
effect(mmap, fs_ro, openat, read, close) fn lg_read_fd(st:int, fd:int, dst:int, cap:int) -> int =
  fd < 0 ? (0 - 1) : (
    let _0 = buf_set_u64(st, 64, fd) in let _1 = buf_set_u64(st, 72, dst) in
    let _2 = buf_set_u64(st, 80, cap) in let _3 = buf_set_u64(st, 88, cap) in
    let n = iterate(lg_read_loop, 16, 0 + ((_0 + _1 + _2 + _3) & 0), st) in
    let _cl = sys_close(fd) in n + (_cl & 0)
  );

/// Matches the lineage_active key literal at buffer offset.
effect(mmap) fn lg_m_lac(b:int, o:int) -> int = (buf_u64(b, o) == 7161109836252408866 && buf_u64(b, o + 8) == 7160552319450375523 && buf_u64(b, o + 16) == 2322206441243241839 && lg_ub(b, o + 24) == 34) ? 1 : 0;
/// Advances the search offset looking for the lineage_active key.
effect(mmap) fn lg_fs_lac(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 25 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_lac(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the lineage_active key value in the JSON buffer.
effect(mmap) fn lg_find_lac(st:int, hay:int, hlen:int) -> int =
  hlen < 25 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_lac, hlen - 24, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the lineage_guard key literal at buffer offset.
effect(mmap) fn lg_m_lgr(b:int, o:int) -> int = (buf_u64(b, o) == 8027489814567808034 && buf_u64(b, o + 8) == 7018134777293137007 && buf_u64(b, o + 16) == 8011659783925032307 && buf_u64(b, o + 24) == 8316291915170411632 && buf_u64(b, o + 32) == 7953758458889857396 && buf_u64(b, o + 40) == 8101821993204410209 && buf_u64(b, o + 48) == 7309957343648640111 && lg_ub(b, o + 56) == 108 && lg_ub(b, o + 57) == 101 && lg_ub(b, o + 58) == 97 && lg_ub(b, o + 59) == 115 && lg_ub(b, o + 60) == 101 && lg_ub(b, o + 61) == 115 && lg_ub(b, o + 62) == 47) ? 1 : 0;
/// Advances the search offset looking for the lineage_guard key.
effect(mmap) fn lg_fs_lgr(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 63 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_lgr(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the lineage_guard key value in the JSON buffer.
effect(mmap) fn lg_find_lgr(st:int, hay:int, hlen:int) -> int =
  hlen < 63 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_lgr, hlen - 62, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the version key literal at buffer offset.
effect(mmap) fn lg_m_ver(b:int, o:int) -> int = (buf_u64(b, o) == 7957695011148363298 && lg_ub(b, o + 8) == 34 && lg_ub(b, o + 9) == 58 && lg_ub(b, o + 10) == 32 && lg_ub(b, o + 11) == 49) ? 1 : 0;
/// Advances the search offset looking for the version key.
effect(mmap) fn lg_fs_ver(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 12 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_ver(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the version key value in the JSON buffer.
effect(mmap) fn lg_find_ver(st:int, hay:int, hlen:int) -> int =
  hlen < 12 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_ver, hlen - 11, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the scope key literal at buffer offset.
effect(mmap) fn lg_m_sc(b:int, o:int) -> int = (buf_u64(b, o) == 6874009749498589986 && buf_u64(b, o + 8) == 4189038599564259171 && lg_ub(b, o + 16) == 32 && lg_ub(b, o + 17) == 34) ? 1 : 0;
/// Advances the search offset looking for the scope key.
effect(mmap) fn lg_fs_sc(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 18 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_sc(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the scope key value in the JSON buffer.
effect(mmap) fn lg_find_sc(st:int, hay:int, hlen:int) -> int =
  hlen < 18 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_sc, hlen - 17, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the trace key literal at buffer offset.
effect(mmap) fn lg_m_trc(b:int, o:int) -> int = (buf_u64(b, o) == 7453295134204982306 && buf_u64(b, o + 8) == 8314037903335513977 && buf_u64(b, o + 16) == 8388356097741905765 && lg_ub(b, o + 24) == 34 && lg_ub(b, o + 25) == 58 && lg_ub(b, o + 26) == 32 && lg_ub(b, o + 27) == 34) ? 1 : 0;
/// Advances the search offset looking for the trace key.
effect(mmap) fn lg_fs_trc(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 28 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_trc(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the trace key value in the JSON buffer.
effect(mmap) fn lg_find_trc(st:int, hay:int, hlen:int) -> int =
  hlen < 28 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_trc, hlen - 27, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the active key literal at buffer offset.
effect(mmap) fn lg_m_act(b:int, o:int) -> int = (buf_u64(b, o) == 8386114176436887842 && buf_u64(b, o + 8) == 8386112020011708265 && buf_u64(b, o + 16) == 5283373420358804069 && buf_u64(b, o + 24) == 5638862285244088653 && lg_ub(b, o + 32) == 79 && lg_ub(b, o + 33) == 78 && lg_ub(b, o + 34) == 73 && lg_ub(b, o + 35) == 67 && lg_ub(b, o + 36) == 65 && lg_ub(b, o + 37) == 76 && lg_ub(b, o + 38) == 34) ? 1 : 0;
/// Advances the search offset looking for the active key.
effect(mmap) fn lg_fs_act(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 39 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_act(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the active key value in the JSON buffer.
effect(mmap) fn lg_find_act(st:int, hay:int, hlen:int) -> int =
  hlen < 39 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_act, hlen - 38, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the migration key literal at buffer offset.
effect(mmap) fn lg_m_mig(b:int, o:int) -> int = (buf_u64(b, o) == 7598805615269997858 && buf_u64(b, o + 8) == 7310575247908892271 && buf_u64(b, o + 16) == 6003100679527217698 && lg_ub(b, o + 24) == 69 && lg_ub(b, o + 25) == 68 && lg_ub(b, o + 26) == 34) ? 1 : 0;
/// Advances the search offset looking for the migration key.
effect(mmap) fn lg_fs_mig(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 27 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_mig(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the migration key value in the JSON buffer.
effect(mmap) fn lg_find_mig(st:int, hay:int, hlen:int) -> int =
  hlen < 27 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_mig, hlen - 26, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the state key literal at buffer offset.
effect(mmap) fn lg_m_st(b:int, o:int) -> int = (buf_u64(b, o) == 4189022153933615906 && buf_u64(b, o + 8) == 5282246610473132576 && buf_u64(b, o + 16) == 2464389581060718915) ? 1 : 0;
/// Advances the search offset looking for the state key.
effect(mmap) fn lg_fs_st(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 24 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_st(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the state key value in the JSON buffer.
effect(mmap) fn lg_find_st(st:int, hay:int, hlen:int) -> int =
  hlen < 24 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_st, hlen - 23, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the owner key literal at buffer offset.
effect(mmap) fn lg_m_own(b:int, o:int) -> int = (buf_u64(b, o) == 7016452524437106466 && buf_u64(b, o + 8) == 8751735916104021109 && buf_u64(b, o + 16) == 6859902816348027426 && lg_ub(b, o + 24) == 79 && lg_ub(b, o + 25) == 78 && lg_ub(b, o + 26) == 76 && lg_ub(b, o + 27) == 89 && lg_ub(b, o + 28) == 34) ? 1 : 0;
/// Advances the search offset looking for the owner key.
effect(mmap) fn lg_fs_own(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 29 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_own(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the owner key value in the JSON buffer.
effect(mmap) fn lg_find_own(st:int, hay:int, hlen:int) -> int =
  hlen < 29 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_own, hlen - 28, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the authority key literal at buffer offset.
effect(mmap) fn lg_m_auth(b:int, o:int) -> int = (buf_u64(b, o) == 7598258015748579618 && buf_u64(b, o + 8) == 4705736182458382708 && buf_u64(b, o + 16) == 5498419465669724500 && lg_ub(b, o + 24) == 89 && lg_ub(b, o + 25) == 34) ? 1 : 0;
/// Advances the search offset looking for the authority key.
effect(mmap) fn lg_fs_auth(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 26 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_auth(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the authority key value in the JSON buffer.
effect(mmap) fn lg_find_auth(st:int, hay:int, hlen:int) -> int =
  hlen < 26 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_auth, hlen - 25, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the boot_tag key literal at buffer offset.
effect(mmap) fn lg_m_bt(b:int, o:int) -> int = (buf_u64(b, o) == 8243121649779630626 && buf_u64(b, o + 8) == 8030045053520082015 && buf_u64(b, o + 16) == 7809635517437473906 && lg_ub(b, o + 24) == 115 && lg_ub(b, o + 25) == 101) ? 1 : 0;
/// Advances the search offset looking for the boot_tag key.
effect(mmap) fn lg_fs_bt(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 26 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_bt(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the boot_tag key value in the JSON buffer.
effect(mmap) fn lg_find_bt(st:int, hay:int, hlen:int) -> int =
  hlen < 26 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_bt, hlen - 25, (0 - 1) + ((_0 + _1) & 0), st));
/// Matches the fallback key literal at buffer offset.
effect(mmap) fn lg_m_fb(b:int, o:int) -> int = (buf_u64(b, o) == 7161113100310111778 && buf_u64(b, o + 8) == 8030589247586328427 && buf_u64(b, o + 16) == 7358945710745940855 && lg_ub(b, o + 24) == 97 && lg_ub(b, o + 25) == 108 && lg_ub(b, o + 26) == 115 && lg_ub(b, o + 27) == 101) ? 1 : 0;
/// Advances the search offset looking for the fallback key.
effect(mmap) fn lg_fs_fb(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc : ((i + 28 > buf_u64(st, 40)) ? (0 - 1) : (lg_m_fb(buf_u64(st, 32), i) == 1 ? i : (0 - 1)));
/// Locates the fallback key value in the JSON buffer.
effect(mmap) fn lg_find_fb(st:int, hay:int, hlen:int) -> int =
  hlen < 28 ? (0 - 1) : (let _0 = buf_set_u64(st, 32, hay) in let _1 = buf_set_u64(st, 40, hlen) in iterate(lg_fs_fb, hlen - 27, (0 - 1) + ((_0 + _1) & 0), st));

/// Appends stage 1 of the lineage guard report output buffer.
effect(mmap) fn lg_wb_s1(dst:int) -> int =
  let _w0 = buf_set_u64(dst, 0, 7016454783371059835) in
  let _w8 = buf_set_u64(dst, 8, 6873730482050524003) in
  let _w16 = buf_set_u64(dst, 16, 4189038599564259171) in
  let _w24 = buf_set_u64(dst, 24, 4063993095471047200) in
  let _w32 = buf_set_u64(dst, 32, 7365463688404361830) in
  let _w40 = buf_set_u64(dst, 40, 3979266962666828856) in
  let _w48 = buf_set_u64(dst, 48, 3834360310902646066) in
  let _w56 = buf_set_u64(dst, 56, 3545002939697608242) in
  let _w64 = buf_set_u64(dst, 64, 8314045281127772978) in
  let _w72 = buf_set_u64(dst, 72, 8241416272884490100) in
  let _w80 = buf_set_u64(dst, 80, 4189022149637663845) in
  let _w88 = buf_set_u64(dst, 88, 7795577506252136992) in
  let _w96 = buf_set_u64(dst, 96, 8314605285929477999) in
  let _w104 = buf_set_u64(dst, 104, 8243108361132928301) in
  let _w112 = buf_set_u64(dst, 112, 7453295134204982317) in
  let _w120 = buf_set_u64(dst, 120, 8314037903335501689) in
  let _w128 = buf_set_u64(dst, 128, 7364564312854066021) in
  let _w136 = buf_set_u64(dst, 136, 3990808713142363704) in
  let _w144 = buf_set_u64(dst, 144, 4121418388682848358) in
  let _w152 = buf_set_u64(dst, 152, 3918803684471157303) in
  let _w160 = buf_set_u64(dst, 160, 3630292950819680821) in
  let _w168 = buf_set_u64(dst, 168, 7311068618030264881) in
  let _w176 = buf_set_u64(dst, 176, 2322206415573840754) in
  let _w184 = lg_sb(dst, 184, 49) in
  let _w185 = lg_sb(dst, 185, 125) in
  (186) + ((_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80 + _w88 + _w96 + _w104 + _w112 + _w120 + _w128 + _w136 + _w144 + _w152 + _w160 + _w168 + _w176 + _w184 + _w185) & 0);
/// Appends stage 2 of the lineage guard report output buffer.
effect(mmap) fn lg_wb_s2(dst:int) -> int =
  let _w0 = buf_set_u64(dst, 0, 7022916617535300219) in
  let _w8 = buf_set_u64(dst, 8, 7022364572689328500) in
  let _w16 = buf_set_u64(dst, 16, 5931278231056573812) in
  let _w24 = buf_set_u64(dst, 24, 4702707273141669193) in
  let _w32 = buf_set_u64(dst, 32, 2471422052768042830) in
  let _w40 = buf_set_u64(dst, 40, 8386109769616532012) in
  let _w48 = buf_set_u64(dst, 48, 8386112020011708265) in
  let _w56 = buf_set_u64(dst, 56, 5714015841074946661) in
  let _w64 = buf_set_u64(dst, 64, 8391088103670170963) in
  let _w72 = buf_set_u64(dst, 72, 4837464383806600289) in
  let _w80 = buf_set_u64(dst, 80, 5494747002494209601) in
  let _w88 = buf_set_u64(dst, 88, 8008011612818850911) in
  let _w96 = buf_set_u64(dst, 96, 8391720543243824759) in
  let _w104 = buf_set_u64(dst, 104, 4189044144300257128) in
  let _w112 = buf_set_u64(dst, 112, 5642833531928584736) in
  let _w120 = buf_set_u64(dst, 120, 8462108815458982220) in
  let _w128 = buf_set_u64(dst, 128, 7885080995188532082) in
  let _w136 = buf_set_u64(dst, 136, 4121112655830348905) in
  let _w144 = buf_set_u64(dst, 144, 7016997885592351792) in
  let _w152 = buf_set_u64(dst, 152, 3473458629447213619) in
  let _w160 = buf_set_u64(dst, 160, 3473793953935471160) in
  let _w168 = buf_set_u64(dst, 168, 3775201976912339555) in
  let _w176 = buf_set_u64(dst, 176, 3180160577543758180) in
  let _w184 = buf_set_u64(dst, 184, 7453295134204982306) in
  let _w192 = buf_set_u64(dst, 192, 8314037903335513977) in
  let _w200 = buf_set_u64(dst, 200, 8388356097741905765) in
  let _w208 = buf_set_u64(dst, 208, 3760568572043082274) in
  let _w216 = buf_set_u64(dst, 216, 7076106510419769446) in
  let _w224 = buf_set_u64(dst, 224, 3618695301364737591) in
  let _w232 = buf_set_u64(dst, 232, 7089563244300482361) in
  let _w240 = buf_set_u64(dst, 240, 7017791724360709430) in
  let _w248 = lg_sb(dst, 248, 50) in
  let _w249 = lg_sb(dst, 249, 49) in
  let _w250 = lg_sb(dst, 250, 50) in
  let _w251 = lg_sb(dst, 251, 51) in
  let _w252 = lg_sb(dst, 252, 34) in
  let _w253 = lg_sb(dst, 253, 125) in
  (254) + ((_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80 + _w88 + _w96 + _w104 + _w112 + _w120 + _w128 + _w136 + _w144 + _w152 + _w160 + _w168 + _w176 + _w184 + _w192 + _w200 + _w208 + _w216 + _w224 + _w232 + _w240 + _w248 + _w249 + _w250 + _w251 + _w252 + _w253) & 0);
/// Appends stage 3 of the lineage guard report output buffer.
effect(mmap) fn lg_wb_s3(dst:int) -> int =
  let _w0 = buf_set_u64(dst, 0, 8245924292133462651) in
  let _w8 = buf_set_u64(dst, 8, 5630097918225118313) in
  let _w16 = buf_set_u64(dst, 16, 5642833609523549249) in
  let _w24 = buf_set_u64(dst, 24, 8030588984463874380) in
  let _w32 = buf_set_u64(dst, 32, 7021802722313991031) in
  let _w40 = buf_set_u64(dst, 40, 4189038638252716910) in
  let _w48 = buf_set_u64(dst, 48, 2462454642678785568) in
  let _w56 = buf_set_u64(dst, 56, 7738135660106375526) in
  let _w64 = buf_set_u64(dst, 64, 8606223179761808479) in
  let _w72 = buf_set_u64(dst, 72, 7018332503361611123) in
  let _w80 = buf_set_u64(dst, 80, 8243124582117372780) in
  let _w88 = buf_set_u64(dst, 88, 3539893226669304179) in
  let _w96 = lg_sb(dst, 96, 125) in
  (97) + ((_w0 + _w8 + _w16 + _w24 + _w32 + _w40 + _w48 + _w56 + _w64 + _w72 + _w80 + _w88 + _w96) & 0);

/// Validates logistics lineage metadata fields and emits status.
effect(mmap) fn lg_validate(st:int, lb:int, cb:int, kb:int, out_commit:int) -> int =
  let ln = buf_u64(st, 128) in
  let cn = buf_u64(st, 136) in
  let kn = buf_u64(st, 144) in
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
  let _l1 = buf_set_u64(st, 128, l1) in
  let _l2 = buf_set_u64(st, 136, l2) in
  let _l3 = buf_set_u64(st, 144, l3) in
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
  let n1 = buf_u64(st, 128) in
  let n2 = buf_u64(st, 136) in
  let n3 = buf_u64(st, 144) in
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
    let _1 = buf_set_u64(st, 128, n1) in
    let _2 = buf_set_u64(st, 136, n2) in
    let _3 = buf_set_u64(st, 144, n3) in
    lg_run_files(st, b1, b2, b3, out_commit) + ((_1 + _2 + _3) & 0)
  ) :
  argc == 4 ? (
    let fd1 = sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) in
    let n1 = lg_read_fd(st, fd1, b1, 16384) in
    let fd2 = sys_openat(0 - 100, cli_argv_ptr(2), 131072, 0) in
    let n2 = lg_read_fd(st, fd2, b2, 16384) in
    let fd3 = sys_openat(0 - 100, cli_argv_ptr(3), 131072, 0) in
    let n3 = lg_read_fd(st, fd3, b3, 16384) in
    let _1 = buf_set_u64(st, 128, n1) in
    let _2 = buf_set_u64(st, 136, n2) in
    let _3 = buf_set_u64(st, 144, n3) in
    lg_run_files(st, b1, b2, b3, out_commit) + ((_1 + _2 + _3) & 0)
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_lineage_guard\",\"salt\":134841,\"state\":\"ARGS_ERR\"}\n", 84) in
    sys_exit(2 + (w & 0))
  );
