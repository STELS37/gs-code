import "std/slice.gs"
// DE2-NEXT-LEGACY-C-OR-SH-GATE-RETIRE-V1 (salts=133381..133400)
// Canonical pure-GS zero-libc CLI replacement for legacy de2_live_services_gs_gate.c.
// Fixes vpn-pool-manager to check live pure-GS /usr/local/libexec/de2-node-myvpn-gs/vpn-pool-manager-gs
// (replacing deleted /usr/local/sbin/vpn-pool-manager.py) and vpn-warp-rules-watchdog to check
// /usr/local/libexec/de2-myvpn-watchdogs-gs/vpn_warp_rules_watchdog.elf.
// Uses lstat + O_NOFOLLOW (131072); never reads secret file contents (.env is lstat-only).
// Return codes: 0 = OK, 1 = FAIL_INVALID, 2 = FAIL_SYMLINK / usage / unknown target.

/// Return the module-unique salt constant for de2_live_services_gs_gate.
fn w33_de2_live_s_5_gs_salt() -> int = 133381;

/// Open a path read-only with O_NOFOLLOW via raw Linux syscall.
effect(openat) fn ls_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Inspect file metadata without following symlinks via lstat syscall.
effect(fs_ro)  fn ls_lstat(p:int, sb:int) -> int = sys_lstat(p, sb);
/// Read bytes from an open file descriptor via raw read syscall.
effect(read)   fn ls_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Write bytes to a file descriptor via raw write syscall.
effect(write)  fn ls_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Close an open file descriptor via raw close syscall.
effect(close)  fn ls_close(fd:int) -> int = sys_close(fd);
/// Allocate an anonymous read-write memory region via mmap syscall.
effect(mmap)   fn ls_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Read a single byte from buffer memory at the given offset.
effect(mmap) fn ls_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Write a single byte into buffer memory and return the next offset.
effect(mmap) fn ls_put(p:int, i:int, b:int) -> int =
  let _w = buf_set_byte(p, i, b & 255) in (_w & 0);

/// Read an unsigned 32-bit little-endian integer from memory.
effect(mmap) fn ls_get_u32_le(p:int, off:int) -> int =
  ls_cb(p, off + 0) |
  (ls_cb(p, off + 1) << 8) |
  (ls_cb(p, off + 2) << 16) |
  (ls_cb(p, off + 3) << 24);

/// Read a signed 64-bit little-endian integer from memory.
effect(mmap) fn ls_get_i64_le(p:int, off:int) -> int =
  buf_u64(p, off);

/// Check whether an st_mode value denotes a regular file.
fn is_reg_file(mode:int) -> int = ((mode / 4096) == 8) ? 1 : 0;
/// Check whether an st_mode value denotes a directory.
fn is_dir_mode(mode:int) -> int = ((mode / 4096) == 4) ? 1 : 0;
/// Check whether an st_mode value denotes a symbolic link.
fn is_symlink_mode(mode:int) -> int = ((mode / 4096) == 10) ? 1 : 0;

/// Evaluate regular-file mode, size, and open status checks.
fn eval_reg_check(mode:int, sz:int, salt:int) -> int =
  salt != 133381 ? 3 :
  is_symlink_mode(mode) == 1 ? 2 :
  is_reg_file(mode) == 0 ? 1 :
  sz <= 0 ? 1 :
  0;

/// Evaluate ELF header magic and regular-file validation checks.
fn eval_elf_check(open_rc:int, mode:int, sz:int, magic_u32:int, n:int, salt:int) -> int =
  salt != 133381 ? 3 :
  open_rc == 2 ? 2 :
  open_rc != 0 ? 1 :
  is_symlink_mode(mode) == 1 ? 2 :
  is_reg_file(mode) == 0 ? 1 :
  sz < 4 ? 1 :
  n != 4 ? 1 :
  magic_u32 != 1179403647 ? 1 :
  0;

/// Evaluate directory mode and accessibility validation checks.
fn eval_dir_check(mode:int, salt:int) -> int =
  salt != 133381 ? 3 :
  is_symlink_mode(mode) == 1 ? 2 :
  is_dir_mode(mode) == 0 ? 1 :
  0;

/// Combine two check status codes preserving the first failure.
fn combine_rc(a:int, b:int) -> int =
  a == 2 ? 2 :
  b == 2 ? 2 :
  a != 0 ? 1 :
  b != 0 ? 1 :
  0;

// 'vpn-pool-manager' (16 bytes)
/// Write the name string for DE2 live-service target 0.
effect(mmap) fn ls_tname_0(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7813586406100332662) in
  let _1 = bslice_put_u64_le(p, 8, 8243108361132928301) in
  let _2 = ls_put(p, 16, 0) in
  16 + ((_0 + _1 + _2) & 0);

// '/usr/local/libexec/de2-node-myvpn-gs/vpn-pool-manager-gs' (56 bytes)
/// Write path 1 for DE2 live-service target 0.
effect(mmap) fn ls_tp1_0(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7165064483209180463) in
  let _1 = bslice_put_u64_le(p, 8, 8675448462125263969) in
  let _2 = bslice_put_u64_le(p, 16, 7939057129177965413) in
  let _3 = bslice_put_u64_le(p, 24, 8103798089319801967) in
  let _4 = bslice_put_u64_le(p, 32, 7957990487735348590) in
  let _5 = bslice_put_u64_le(p, 40, 7020317337889763373) in
  let _6 = bslice_put_u64_le(p, 48, 8315665206313705838) in
  let _7 = ls_put(p, 56, 0) in
  56 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'vpn-warp-rules-watchdog' (23 bytes)
/// Write the name string for DE2 live-service target 1.
effect(mmap) fn ls_tname_1(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8102645844084158582) in
  let _1 = bslice_put_u64_le(p, 8, 8587646943913931309) in
  let _2 = ls_put(p, 16, 97) in
  let _3 = ls_put(p, 17, 116) in
  let _4 = ls_put(p, 18, 99) in
  let _5 = ls_put(p, 19, 104) in
  let _6 = ls_put(p, 20, 100) in
  let _7 = ls_put(p, 21, 111) in
  let _8 = ls_put(p, 22, 103) in
  let _9 = ls_put(p, 23, 0) in
  23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// '/usr/local/libexec/de2-myvpn-watchdogs-gs/vpn_warp_rules_watchdog.elf' (69 bytes)
/// Write path 1 for DE2 live-service target 1.
effect(mmap) fn ls_tp1_1(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7165064483209180463) in
  let _1 = bslice_put_u64_le(p, 8, 8675448462125263969) in
  let _2 = bslice_put_u64_le(p, 16, 7866999535140037477) in
  let _3 = bslice_put_u64_le(p, 24, 8386115018150671993) in
  let _4 = bslice_put_u64_le(p, 32, 7434725447946233955) in
  let _5 = bslice_put_u64_le(p, 40, 7023187071845412723) in
  let _6 = bslice_put_u64_le(p, 48, 8315171538695319666) in
  let _7 = bslice_put_u64_le(p, 56, 8026655212244662111) in
  let _8 = ls_put(p, 64, 103) in
  let _9 = ls_put(p, 65, 46) in
  let _10 = ls_put(p, 66, 101) in
  let _11 = ls_put(p, 67, 108) in
  let _12 = ls_put(p, 68, 102) in
  let _13 = ls_put(p, 69, 0) in
  69 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);

// 'xray-socks-pool-prepare' (23 bytes)
/// Write the name string for DE2 live-service target 2.
effect(mmap) fn ls_tname_2(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7165072171316900472) in
  let _1 = bslice_put_u64_le(p, 8, 3273113553605587819) in
  let _2 = ls_put(p, 16, 112) in
  let _3 = ls_put(p, 17, 114) in
  let _4 = ls_put(p, 18, 101) in
  let _5 = ls_put(p, 19, 112) in
  let _6 = ls_put(p, 20, 97) in
  let _7 = ls_put(p, 21, 114) in
  let _8 = ls_put(p, 22, 101) in
  let _9 = ls_put(p, 23, 0) in
  23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// '/usr/local/libexec/xray-socks-pool.py' (37 bytes)
/// Write path 1 for DE2 live-service target 2.
effect(mmap) fn ls_tp1_2(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7165064483209180463) in
  let _1 = bslice_put_u64_le(p, 8, 8675448462125263969) in
  let _2 = bslice_put_u64_le(p, 16, 3276757348159284069) in
  let _3 = bslice_put_u64_le(p, 24, 8029968109347762035) in
  let _4 = ls_put(p, 32, 111) in
  let _5 = ls_put(p, 33, 108) in
  let _6 = ls_put(p, 34, 46) in
  let _7 = ls_put(p, 35, 112) in
  let _8 = ls_put(p, 36, 121) in
  let _9 = ls_put(p, 37, 0) in
  37 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// 'universal-search-provider-probe' (31 bytes)
/// Write the name string for DE2 live-service target 3.
effect(mmap) fn ls_tname_3(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7022082024104619637) in
  let _1 = bslice_put_u64_le(p, 8, 7521981565278301548) in
  let _2 = bslice_put_u64_le(p, 16, 7306080452898615341) in
  let _3 = ls_put(p, 24, 114) in
  let _4 = ls_put(p, 25, 45) in
  let _5 = ls_put(p, 26, 112) in
  let _6 = ls_put(p, 27, 114) in
  let _7 = ls_put(p, 28, 111) in
  let _8 = ls_put(p, 29, 98) in
  let _9 = ls_put(p, 30, 101) in
  let _10 = ls_put(p, 31, 0) in
  31 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);

// '/srv/projects/universal_search_engine/scripts/probe_sources.py' (62 bytes)
/// Write path 1 for DE2 live-service target 3.
effect(mmap) fn ls_tp1_3(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030604434708001583) in
  let _1 = bslice_put_u64_le(p, 8, 7959320089367635306) in
  let _2 = bslice_put_u64_le(p, 16, 6875977879556290153) in
  let _3 = bslice_put_u64_le(p, 24, 7304671896948270451) in
  let _4 = bslice_put_u64_le(p, 32, 7166123544767194990) in
  let _5 = bslice_put_u64_le(p, 40, 8246143090636646770) in
  let _6 = bslice_put_u64_le(p, 48, 8247620833911333487) in
  let _7 = ls_put(p, 56, 99) in
  let _8 = ls_put(p, 57, 101) in
  let _9 = ls_put(p, 58, 115) in
  let _10 = ls_put(p, 59, 46) in
  let _11 = ls_put(p, 60, 112) in
  let _12 = ls_put(p, 61, 121) in
  let _13 = ls_put(p, 62, 0) in
  62 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);

// '/var/lib/universal-search-provider-probe' (40 bytes)
/// Write path 2 for DE2 live-service target 3.
effect(mmap) fn ls_tp2_3(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7091318039309809199) in
  let _1 = bslice_put_u64_le(p, 8, 8318823020956120367) in
  let _2 = bslice_put_u64_le(p, 16, 7165897045451828321) in
  let _3 = bslice_put_u64_le(p, 24, 7235444497380814184) in
  let _4 = bslice_put_u64_le(p, 32, 7305524082847347301) in
  let _5 = ls_put(p, 40, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// 'webchat-provider' (16 bytes)
/// Write the name string for DE2 live-service target 4.
effect(mmap) fn ls_tname_4(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 3275349929977079159) in
  let _1 = bslice_put_u64_le(p, 8, 8243105097092919920) in
  let _2 = ls_put(p, 16, 0) in
  16 + ((_0 + _1 + _2) & 0);

// '/srv/projects/webchat-provider/router/webchat_router.py' (55 bytes)
/// Write path 1 for DE2 live-service target 4.
effect(mmap) fn ls_tp1_4(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030604434708001583) in
  let _1 = bslice_put_u64_le(p, 8, 7311364692979705194) in
  let _2 = bslice_put_u64_le(p, 16, 8246140895589065570) in
  let _3 = bslice_put_u64_le(p, 24, 8227920824031082095) in
  let _4 = bslice_put_u64_le(p, 32, 7311364688434197871) in
  let _5 = bslice_put_u64_le(p, 40, 8030586039010091874) in
  let _6 = ls_put(p, 48, 117) in
  let _7 = ls_put(p, 49, 116) in
  let _8 = ls_put(p, 50, 101) in
  let _9 = ls_put(p, 51, 114) in
  let _10 = ls_put(p, 52, 46) in
  let _11 = ls_put(p, 53, 112) in
  let _12 = ls_put(p, 54, 121) in
  let _13 = ls_put(p, 55, 0) in
  55 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);

// '/etc/webchat-provider/webchat-provider.env' (42 bytes)
/// Write path 2 for DE2 live-service target 4.
effect(mmap) fn ls_tp2_4(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7090204233780454703) in
  let _1 = bslice_put_u64_le(p, 8, 8030604426083395683) in
  let _2 = bslice_put_u64_le(p, 16, 7311364688433146230) in
  let _3 = bslice_put_u64_le(p, 24, 8246140895589065570) in
  let _4 = bslice_put_u64_le(p, 32, 7290890626561308271) in
  let _5 = ls_put(p, 40, 110) in
  let _6 = ls_put(p, 41, 118) in
  let _7 = ls_put(p, 42, 0) in
  42 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'webchat-ds2api' (14 bytes)
/// Write the name string for DE2 live-service target 5.
effect(mmap) fn ls_tname_5(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 3275349929977079159) in
  let _1 = ls_put(p, 8, 100) in
  let _2 = ls_put(p, 9, 115) in
  let _3 = ls_put(p, 10, 50) in
  let _4 = ls_put(p, 11, 97) in
  let _5 = ls_put(p, 12, 112) in
  let _6 = ls_put(p, 13, 105) in
  let _7 = ls_put(p, 14, 0) in
  14 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// '/srv/projects/webchat-provider/ds2api/ds2api' (44 bytes)
/// Write path 1 for DE2 live-service target 5.
effect(mmap) fn ls_tp1_5(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030604434708001583) in
  let _1 = bslice_put_u64_le(p, 8, 7311364692979705194) in
  let _2 = bslice_put_u64_le(p, 16, 8246140895589065570) in
  let _3 = bslice_put_u64_le(p, 24, 7219114507500090991) in
  let _4 = bslice_put_u64_le(p, 32, 8314822941936267891) in
  let _5 = ls_put(p, 40, 50) in
  let _6 = ls_put(p, 41, 97) in
  let _7 = ls_put(p, 42, 112) in
  let _8 = ls_put(p, 43, 105) in
  let _9 = ls_put(p, 44, 0) in
  44 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// '/etc/webchat-provider/webchat-provider.env' (42 bytes)
/// Write path 2 for DE2 live-service target 5.
effect(mmap) fn ls_tp2_5(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7090204233780454703) in
  let _1 = bslice_put_u64_le(p, 8, 8030604426083395683) in
  let _2 = bslice_put_u64_le(p, 16, 7311364688433146230) in
  let _3 = bslice_put_u64_le(p, 24, 8246140895589065570) in
  let _4 = bslice_put_u64_le(p, 32, 7290890626561308271) in
  let _5 = ls_put(p, 40, 110) in
  let _6 = ls_put(p, 41, 118) in
  let _7 = ls_put(p, 42, 0) in
  42 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'webchat-qwen2api' (16 bytes)
/// Write the name string for DE2 live-service target 6.
effect(mmap) fn ls_tname_6(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 3275349929977079159) in
  let _1 = bslice_put_u64_le(p, 8, 7597679440602429297) in
  let _2 = ls_put(p, 16, 0) in
  16 + ((_0 + _1 + _2) & 0);

// '/srv/projects/webchat-provider/qwen2api/qwen2api-linux-x64' (58 bytes)
/// Write path 1 for DE2 live-service target 6.
effect(mmap) fn ls_tp1_6(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030604434708001583) in
  let _1 = bslice_put_u64_le(p, 8, 7311364692979705194) in
  let _2 = bslice_put_u64_le(p, 16, 8246140895589065570) in
  let _3 = bslice_put_u64_le(p, 24, 8155863229993154159) in
  let _4 = bslice_put_u64_le(p, 32, 3416385355097466231) in
  let _5 = bslice_put_u64_le(p, 40, 7597679440602429297) in
  let _6 = bslice_put_u64_le(p, 48, 8659710104262241325) in
  let _7 = ls_put(p, 56, 54) in
  let _8 = ls_put(p, 57, 52) in
  let _9 = ls_put(p, 58, 0) in
  58 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// '/etc/webchat-provider/webchat-provider.env' (42 bytes)
/// Write path 2 for DE2 live-service target 6.
effect(mmap) fn ls_tp2_6(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7090204233780454703) in
  let _1 = bslice_put_u64_le(p, 8, 8030604426083395683) in
  let _2 = bslice_put_u64_le(p, 16, 7311364688433146230) in
  let _3 = bslice_put_u64_le(p, 24, 8246140895589065570) in
  let _4 = bslice_put_u64_le(p, 32, 7290890626561308271) in
  let _5 = ls_put(p, 40, 110) in
  let _6 = ls_put(p, 41, 118) in
  let _7 = ls_put(p, 42, 0) in
  42 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'tender-backend' (14 bytes)
/// Write the name string for DE2 live-service target 7.
effect(mmap) fn ls_tname_7(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7074436369471137140) in
  let _1 = ls_put(p, 8, 97) in
  let _2 = ls_put(p, 9, 99) in
  let _3 = ls_put(p, 10, 107) in
  let _4 = ls_put(p, 11, 101) in
  let _5 = ls_put(p, 12, 110) in
  let _6 = ls_put(p, 13, 100) in
  let _7 = ls_put(p, 14, 0) in
  14 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// '/srv/projects/tender/backend/app/main.py' (40 bytes)
/// Write path 1 for DE2 live-service target 7.
effect(mmap) fn ls_tp1_7(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030604434708001583) in
  let _1 = bslice_put_u64_le(p, 8, 7310520268049573226) in
  let _2 = bslice_put_u64_le(p, 16, 7161112838418031726) in
  let _3 = bslice_put_u64_le(p, 24, 8102082585815836011) in
  let _4 = bslice_put_u64_le(p, 32, 8750545127730146607) in
  let _5 = ls_put(p, 40, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// '/srv/projects/tender/backend' (28 bytes)
/// Write path 2 for DE2 live-service target 7.
effect(mmap) fn ls_tp2_7(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030604434708001583) in
  let _1 = bslice_put_u64_le(p, 8, 7310520268049573226) in
  let _2 = bslice_put_u64_le(p, 16, 7161112838418031726) in
  let _3 = ls_put(p, 24, 107) in
  let _4 = ls_put(p, 25, 101) in
  let _5 = ls_put(p, 26, 110) in
  let _6 = ls_put(p, 27, 100) in
  let _7 = ls_put(p, 28, 0) in
  28 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'target=' (7 bytes)
/// Write the literal "target=" prefix string into the output buffer.
effect(mmap) fn ls_s_target(p:int) -> int =
  let _0 = ls_put(p, 0, 116) in
  let _1 = ls_put(p, 1, 97) in
  let _2 = ls_put(p, 2, 114) in
  let _3 = ls_put(p, 3, 103) in
  let _4 = ls_put(p, 4, 101) in
  let _5 = ls_put(p, 5, 116) in
  let _6 = ls_put(p, 6, 61) in
  let _7 = ls_put(p, 7, 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// ' status=OK rc=0\n' (16 bytes)
/// Write the literal "OK" status token into the output buffer.
effect(mmap) fn ls_s_ok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 4428012001347007264) in
  let _1 = bslice_put_u64_le(p, 8, 734154236587166543) in
  let _2 = ls_put(p, 16, 0) in
  16 + ((_0 + _1 + _2) & 0);

// ' status=FAIL_INVALID rc=1\n' (26 bytes)
/// Write the invalid-file status label into the output buffer.
effect(mmap) fn ls_s_finv(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 4428012001347007264) in
  let _1 = bslice_put_u64_le(p, 8, 6218988809095823686) in
  let _2 = bslice_put_u64_le(p, 16, 4423504741918133313) in
  let _3 = ls_put(p, 24, 49) in
  let _4 = ls_put(p, 25, 10) in
  let _5 = ls_put(p, 26, 0) in
  26 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// ' status=FAIL_SYMLINK rc=2\n' (26 bytes)
/// Write the symlink-rejected file status label into the output buffer.
effect(mmap) fn ls_s_fsym(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 4428012001347007264) in
  let _1 = bslice_put_u64_le(p, 8, 5573577682614567238) in
  let _2 = bslice_put_u64_le(p, 16, 4423504742035900748) in
  let _3 = ls_put(p, 24, 50) in
  let _4 = ls_put(p, 25, 10) in
  let _5 = ls_put(p, 26, 0) in
  26 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// 'suite=de2-live-services-gs ok=' (30 bytes)
/// Write the "suite=" summary key into the output buffer.
effect(mmap) fn ls_s_suite(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7306032001455846771) in
  let _1 = bslice_put_u64_le(p, 8, 8299401247562935602) in
  let _2 = bslice_put_u64_le(p, 16, 3275072831674020453) in
  let _3 = ls_put(p, 24, 103) in
  let _4 = ls_put(p, 25, 115) in
  let _5 = ls_put(p, 26, 32) in
  let _6 = ls_put(p, 27, 111) in
  let _7 = ls_put(p, 28, 107) in
  let _8 = ls_put(p, 29, 61) in
  let _9 = ls_put(p, 30, 0) in
  30 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// ' fail=' (6 bytes)
/// Write the "fail=" summary key into the output buffer.
effect(mmap) fn ls_s_fail(p:int) -> int =
  let _0 = ls_put(p, 0, 32) in
  let _1 = ls_put(p, 1, 102) in
  let _2 = ls_put(p, 2, 97) in
  let _3 = ls_put(p, 3, 105) in
  let _4 = ls_put(p, 4, 108) in
  let _5 = ls_put(p, 5, 61) in
  let _6 = ls_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

// ' total=8 rc=' (12 bytes)
/// Write the "total=" summary key into the output buffer.
effect(mmap) fn ls_s_total(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 4052514405524403232) in
  let _1 = ls_put(p, 8, 32) in
  let _2 = ls_put(p, 9, 114) in
  let _3 = ls_put(p, 10, 99) in
  let _4 = ls_put(p, 11, 61) in
  let _5 = ls_put(p, 12, 0) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// '\n' (1 bytes)
/// Write a newline byte into the output buffer.
effect(mmap) fn ls_s_nl(p:int) -> int =
  let _0 = ls_put(p, 0, 10) in
  let _1 = ls_put(p, 1, 0) in
  1 + ((_0 + _1) & 0);

// '--all' (5 bytes)
/// Write the CLI mode literal "all" into the scratch buffer.
effect(mmap) fn ls_s_all(p:int) -> int =
  let _0 = ls_put(p, 0, 45) in
  let _1 = ls_put(p, 1, 45) in
  let _2 = ls_put(p, 2, 97) in
  let _3 = ls_put(p, 3, 108) in
  let _4 = ls_put(p, 4, 108) in
  let _5 = ls_put(p, 5, 0) in
  5 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// '--selftest' (10 bytes)
/// Write the CLI mode literal "selftest" into the scratch buffer.
effect(mmap) fn ls_s_selftest(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7310580710873705773) in
  let _1 = ls_put(p, 8, 115) in
  let _2 = ls_put(p, 9, 116) in
  let _3 = ls_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);

// '--check' (7 bytes)
/// Write the CLI mode literal "check" into the scratch buffer.
effect(mmap) fn ls_s_check(p:int) -> int =
  let _0 = ls_put(p, 0, 45) in
  let _1 = ls_put(p, 1, 45) in
  let _2 = ls_put(p, 2, 99) in
  let _3 = ls_put(p, 3, 104) in
  let _4 = ls_put(p, 4, 101) in
  let _5 = ls_put(p, 5, 99) in
  let _6 = ls_put(p, 6, 107) in
  let _7 = ls_put(p, 7, 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// '--file' (6 bytes)
/// Write the check kind literal "file" into the scratch buffer.
effect(mmap) fn ls_s_file(p:int) -> int =
  let _0 = ls_put(p, 0, 45) in
  let _1 = ls_put(p, 1, 45) in
  let _2 = ls_put(p, 2, 102) in
  let _3 = ls_put(p, 3, 105) in
  let _4 = ls_put(p, 4, 108) in
  let _5 = ls_put(p, 5, 101) in
  let _6 = ls_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

// '--elf' (5 bytes)
/// Write the check kind literal "elf" into the scratch buffer.
effect(mmap) fn ls_s_elf(p:int) -> int =
  let _0 = ls_put(p, 0, 45) in
  let _1 = ls_put(p, 1, 45) in
  let _2 = ls_put(p, 2, 101) in
  let _3 = ls_put(p, 3, 108) in
  let _4 = ls_put(p, 4, 102) in
  let _5 = ls_put(p, 5, 0) in
  5 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// 'selftest=PASS targets=8\n' (24 bytes)
/// Write the selftest pass banner string into the output buffer.
effect(mmap) fn ls_s_st_pass(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8391162081330357619) in
  let _1 = bslice_put_u64_le(p, 8, 7022273261228609597) in
  let _2 = bslice_put_u64_le(p, 16, 736406105158412146) in
  let _3 = ls_put(p, 24, 0) in
  24 + ((_0 + _1 + _2 + _3) & 0);

// 'selftest=FAIL targets=8\n' (24 bytes)
/// Write the selftest fail banner string into the output buffer.
effect(mmap) fn ls_s_st_fail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8391162081330357619) in
  let _1 = bslice_put_u64_le(p, 8, 7022273230996063805) in
  let _2 = bslice_put_u64_le(p, 16, 736406105158412146) in
  let _3 = ls_put(p, 24, 0) in
  24 + ((_0 + _1 + _2 + _3) & 0);

// 'unknown_target=' (15 bytes)
/// Write the unknown-target error prefix into the output buffer.
effect(mmap) fn ls_s_unk(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 6876565001518935669) in
  let _1 = ls_put(p, 8, 116) in
  let _2 = ls_put(p, 9, 97) in
  let _3 = ls_put(p, 10, 114) in
  let _4 = ls_put(p, 11, 103) in
  let _5 = ls_put(p, 12, 101) in
  let _6 = ls_put(p, 13, 116) in
  let _7 = ls_put(p, 14, 61) in
  let _8 = ls_put(p, 15, 0) in
  15 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

// 'file=OK\n' (8 bytes)
/// Write the file-check OK status string into the output buffer.
effect(mmap) fn ls_s_fok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 741773688745781606) in
  let _1 = ls_put(p, 8, 0) in
  8 + ((_0 + _1) & 0);

// 'file=FAIL_INVALID\n' (18 bytes)
/// Write the file-check invalid message into the output buffer.
effect(mmap) fn ls_s_finv_m(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5278577467763485030) in
  let _1 = bslice_put_u64_le(p, 8, 5281668301935173452) in
  let _2 = ls_put(p, 16, 68) in
  let _3 = ls_put(p, 17, 10) in
  let _4 = ls_put(p, 18, 0) in
  18 + ((_0 + _1 + _2 + _3 + _4) & 0);

// 'file=FAIL_SYMLINK\n' (18 bytes)
/// Write the file-check symlink message into the output buffer.
effect(mmap) fn ls_s_fsym_m(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5278577467763485030) in
  let _1 = bslice_put_u64_le(p, 8, 5641123903353085772) in
  let _2 = ls_put(p, 16, 75) in
  let _3 = ls_put(p, 17, 10) in
  let _4 = ls_put(p, 18, 0) in
  18 + ((_0 + _1 + _2 + _3 + _4) & 0);

// 'elf=OK\n' (7 bytes)
/// Write the ELF-check OK status string into the output buffer.
effect(mmap) fn ls_s_eok(p:int) -> int =
  let _0 = ls_put(p, 0, 101) in
  let _1 = ls_put(p, 1, 108) in
  let _2 = ls_put(p, 2, 102) in
  let _3 = ls_put(p, 3, 61) in
  let _4 = ls_put(p, 4, 79) in
  let _5 = ls_put(p, 5, 75) in
  let _6 = ls_put(p, 6, 10) in
  let _7 = ls_put(p, 7, 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'elf=FAIL_INVALID\n' (17 bytes)
/// Write the ELF-check invalid message into the output buffer.
effect(mmap) fn ls_s_einv_m(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5496996590116039781) in
  let _1 = bslice_put_u64_le(p, 8, 4920547911383533919) in
  let _2 = ls_put(p, 16, 10) in
  let _3 = ls_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3) & 0);

// 'elf=FAIL_SYMLINK\n' (17 bytes)
/// Write the ELF-check symlink message into the output buffer.
effect(mmap) fn ls_s_esym_m(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5496996590116039781) in
  let _1 = bslice_put_u64_le(p, 8, 5426355193092068191) in
  let _2 = ls_put(p, 16, 10) in
  let _3 = ls_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3) & 0);

// 'usage: de2_live_services_gs_gate [--all|--selftest|--check <name>|--file <path>|--elf <path>]\n' (94 bytes)
/// Write CLI usage instructions into the output buffer.
effect(mmap) fn ls_s_usage(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7214830810248082293) in
  let _1 = bslice_put_u64_le(p, 8, 6874030601412751973) in
  let _2 = bslice_put_u64_le(p, 16, 8315161591619413363) in
  let _3 = bslice_put_u64_le(p, 24, 7310575191740082015) in
  let _4 = bslice_put_u64_le(p, 32, 8965660122813389600) in
  let _5 = bslice_put_u64_le(p, 40, 7310580710873705773) in
  let _6 = bslice_put_u64_le(p, 48, 7307199441096438899) in
  let _7 = bslice_put_u64_le(p, 56, 7308604896375237475) in
  let _8 = bslice_put_u64_le(p, 64, 7308332182881008702) in
  let _9 = bslice_put_u64_le(p, 72, 8952707958319365152) in
  let _10 = bslice_put_u64_le(p, 80, 8087374655127891245) in
  let _11 = ls_put(p, 88, 97) in
  let _12 = ls_put(p, 89, 116) in
  let _13 = ls_put(p, 90, 104) in
  let _14 = ls_put(p, 91, 62) in
  let _15 = ls_put(p, 92, 93) in
  let _16 = ls_put(p, 93, 10) in
  let _17 = ls_put(p, 94, 0) in
  94 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0);


/// Compare one byte position of two NUL-terminated buffer strings.
effect(mmap) fn ls_streq_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = ls_cb(a, i) in
   let cb = ls_cb(b, i) in
   ca != cb ? (let _z = bslice_put_u64_le(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = bslice_put_u64_le(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Compare two NUL-terminated strings in the arena buffer for equality.
effect(mmap) fn ls_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = ls_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, b) in
   let _2 = bslice_put_u64_le(ctx, 16, 1) in
   let c1 = iterate(ls_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Advance one byte while computing the length of a NUL-terminated string.
effect(mmap) fn ls_strlen_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 16) in
  done != 0 ? ctx :
  (let a = buf_u64(ctx, 0) in
   ls_cb(a, i) == 0 ? (let _0 = bslice_put_u64_le(ctx, 8, i) in let _1 = bslice_put_u64_le(ctx, 16, 1) in ctx + ((_0 + _1) & 0)) : ctx);

/// Compute the byte length of a NUL-terminated string in the arena buffer.
effect(mmap) fn ls_strlen(a:int) -> int =
  a == 0 ? 0 :
  (let ctx = ls_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, 256) in
   let _2 = bslice_put_u64_le(ctx, 16, 0) in
   let c1 = iterate(ls_strlen_step, 256, ctx + ((_0 + _1 + _2) & 0)) in
   buf_u64(c1, 8));

/// Write a NUL-terminated buffer string to stdout.
effect(mmap, write) fn ls_emit_cstr(fd:int, p:int) -> int =
  let n = ls_strlen(p) in
  let _w = n > 0 ? ls_write(fd, p, n) : 0 in
  (_w & 0);

/// Write a single ASCII decimal digit to stdout.
effect(mmap, write) fn ls_emit_digit(fd:int, tmp:int, d:int) -> int =
  let _p = ls_put(tmp, 0, 48 + (d % 10)) in
  let _w = ls_write(fd, tmp, 1) in
  ((_p + _w) & 0);

/// Write a single raw byte from a value to stdout.
effect(mmap, write) fn ls_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? ls_write(fd, p, n) : 0 in
  (_w & 0);

/// Run a single file, ELF, or directory check on a target path.
effect(openat, fs_ro, read, close, mmap) fn ls_check_item(path:int, kind:int, sb:int, hdr:int) -> int =
  let lr = ls_lstat(path, sb) in
  lr < 0 ? 1 :
  (let mode_l = ls_get_u32_le(sb, 24) in
   kind == 2 ? eval_dir_check(mode_l, 133381) :
   kind == 0 ? (let sz = ls_get_i64_le(sb, 48) in eval_reg_check(mode_l, sz, 133381)) :
   (is_symlink_mode(mode_l) == 1 ? 2 :
    (is_reg_file(mode_l) == 0 ? 1 :
     (let fd = ls_open_ro_nf(path) in
      let orc = bslice_check_open_rc(fd) in
      orc != 0 ? orc :
      (let sz = ls_get_i64_le(sb, 48) in
       let _z0 = bslice_put_u64_le(hdr, 0, 0) in
       let n = ls_read(fd, hdr, 4) in
       let _c = ls_close(fd) in
       let m = n > 0 ? ls_get_u32_le(hdr, 0) : 0 in
       eval_elf_check(0, mode_l, sz, m, n, 133381) + ((_z0 + _c) & 0))))));

/// Load the target name string for the given target index.
effect(mmap) fn ls_load_tname(idx:int, p:int) -> int =
  idx == 0 ? ls_tname_0(p) :
  idx == 1 ? ls_tname_1(p) :
  idx == 2 ? ls_tname_2(p) :
  idx == 3 ? ls_tname_3(p) :
  idx == 4 ? ls_tname_4(p) :
  idx == 5 ? ls_tname_5(p) :
  idx == 6 ? ls_tname_6(p) :
  ls_tname_7(p);

/// Execute all configured live-service checks for one target index.
effect(openat, fs_ro, read, close, mmap) fn ls_check_target(idx:int, pb:int, sb:int, hdr:int) -> int =
  idx == 0 ? (let _p = ls_tp1_0(pb) in ls_check_item(pb + (_p & 0), 1, sb, hdr)) :
  idx == 1 ? (let _p = ls_tp1_1(pb) in ls_check_item(pb + (_p & 0), 1, sb, hdr)) :
  idx == 2 ? (let _p = ls_tp1_2(pb) in ls_check_item(pb + (_p & 0), 0, sb, hdr)) :
  idx == 3 ? (let _p1 = ls_tp1_3(pb) in let r1 = ls_check_item(pb + (_p1 & 0), 0, sb, hdr) in
              let _p2 = ls_tp2_3(pb) in let r2 = ls_check_item(pb + (_p2 & 0), 2, sb, hdr) in combine_rc(r1, r2)) :
  idx == 4 ? (let _p1 = ls_tp1_4(pb) in let r1 = ls_check_item(pb + (_p1 & 0), 0, sb, hdr) in
              let _p2 = ls_tp2_4(pb) in let r2 = ls_check_item(pb + (_p2 & 0), 0, sb, hdr) in combine_rc(r1, r2)) :
  idx == 5 ? (let _p1 = ls_tp1_5(pb) in let r1 = ls_check_item(pb + (_p1 & 0), 1, sb, hdr) in
              let _p2 = ls_tp2_5(pb) in let r2 = ls_check_item(pb + (_p2 & 0), 0, sb, hdr) in combine_rc(r1, r2)) :
  idx == 6 ? (let _p1 = ls_tp1_6(pb) in let r1 = ls_check_item(pb + (_p1 & 0), 1, sb, hdr) in
              let _p2 = ls_tp2_6(pb) in let r2 = ls_check_item(pb + (_p2 & 0), 0, sb, hdr) in combine_rc(r1, r2)) :
             (let _p1 = ls_tp1_7(pb) in let r1 = ls_check_item(pb + (_p1 & 0), 0, sb, hdr) in
              let _p2 = ls_tp2_7(pb) in let r2 = ls_check_item(pb + (_p2 & 0), 2, sb, hdr) in combine_rc(r1, r2));

/// Run checks for one target index and print its status line.
effect(openat, fs_ro, read, write, close, mmap) fn ls_run_target(idx:int, mem:int) -> int =
  let nb = mem + 0 in
  let pb = mem + 256 in
  let sb = mem + 512 in
  let hdr = mem + 768 in
  let ob = mem + 1024 in
  let nl = ls_load_tname(idx, nb) in
  let rc = ls_check_target(idx, pb, sb, hdr) in
  let fd = rc == 0 ? 1 : 2 in
  let l1 = ls_s_target(ob) in
  let _w1 = ls_emit_b(fd, ob, l1) in
  let _w2 = ls_emit_b(fd, nb, nl) in
  let l3 = rc == 0 ? ls_s_ok(ob) : (rc == 2 ? ls_s_fsym(ob) : ls_s_finv(ob)) in
  let _w3 = ls_emit_b(fd, ob, l3) in
  rc + ((_w1 + _w2 + _w3) & 0);

/// Run live-service gate checks across all registered DE2 targets.
effect(openat, fs_ro, read, write, close, mmap) fn ls_run_all(mem:int) -> int =
  let r0 = ls_run_target(0, mem) in
  let r1 = ls_run_target(1, mem) in
  let r2 = ls_run_target(2, mem) in
  let r3 = ls_run_target(3, mem) in
  let r4 = ls_run_target(4, mem) in
  let r5 = ls_run_target(5, mem) in
  let r6 = ls_run_target(6, mem) in
  let r7 = ls_run_target(7, mem) in
  let ok = (r0 == 0 ? 1 : 0) + (r1 == 0 ? 1 : 0) + (r2 == 0 ? 1 : 0) + (r3 == 0 ? 1 : 0) +
           (r4 == 0 ? 1 : 0) + (r5 == 0 ? 1 : 0) + (r6 == 0 ? 1 : 0) + (r7 == 0 ? 1 : 0) in
  let fail = 8 - ok in
  let sym = (r0 == 2 || r1 == 2 || r2 == 2 || r3 == 2 || r4 == 2 || r5 == 2 || r6 == 2 || r7 == 2) ? 1 : 0 in
  let mrc = sym == 1 ? 2 : (fail > 0 ? 1 : 0) in
  let ob = mem + 1024 in
  let tmp = mem + 1280 in
  let l1 = ls_s_suite(ob) in
  let _w1 = ls_emit_b(1, ob, l1) in
  let _w2 = ls_emit_digit(1, tmp, ok) in
  let l3 = ls_s_fail(ob) in
  let _w3 = ls_emit_b(1, ob, l3) in
  let _w4 = ls_emit_digit(1, tmp, fail) in
  let l5 = ls_s_total(ob) in
  let _w5 = ls_emit_b(1, ob, l5) in
  let _w6 = ls_emit_digit(1, tmp, mrc) in
  let l7 = ls_s_nl(ob) in
  let _w7 = ls_emit_b(1, ob, l7) in
  mrc + ((_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);

/// Check whether the CLI target argument matches target index idx.
effect(mmap) fn ls_match_t(arg:int, nb:int, idx:int) -> int =
  let _n = ls_load_tname(idx, nb) in
  ls_streq(arg, nb + (_n & 0));

/// Find the registered DE2 target index matching a CLI argument.
effect(mmap) fn ls_find_target(arg:int, nb:int) -> int =
  ls_match_t(arg, nb, 0) == 1 ? 0 :
  ls_match_t(arg, nb, 1) == 1 ? 1 :
  ls_match_t(arg, nb, 2) == 1 ? 2 :
  ls_match_t(arg, nb, 3) == 1 ? 3 :
  ls_match_t(arg, nb, 4) == 1 ? 4 :
  ls_match_t(arg, nb, 5) == 1 ? 5 :
  ls_match_t(arg, nb, 6) == 1 ? 6 :
  ls_match_t(arg, nb, 7) == 1 ? 7 :
  (0 - 1);

/// Verify file, ELF, directory, and symlink policy helpers against synthetic inputs.
fn run_policy_selftest() -> int =
  eval_reg_check(33188, 100, 133381) != 0 ? 1 :
  eval_reg_check(33188, 0, 133381) != 1 ? 1 :
  eval_reg_check(41471, 64, 133381) != 2 ? 1 :
  eval_reg_check(16877, 4096, 133381) != 1 ? 1 :
  eval_reg_check(33188, 100, 9999) != 3 ? 1 :
  eval_elf_check(0, 33261, 20528, 1179403647, 4, 133381) != 0 ? 1 :
  eval_elf_check(1, 0, 0, 0, 0, 133381) != 1 ? 1 :
  eval_elf_check(2, 0, 0, 0, 0, 133381) != 2 ? 1 :
  eval_elf_check(0, 41471, 64, 1179403647, 4, 133381) != 2 ? 1 :
  eval_elf_check(0, 33261, 100, 558121282, 4, 133381) != 1 ? 1 :
  eval_elf_check(0, 33261, 100, 1179403647, 3, 133381) != 1 ? 1 :
  eval_elf_check(0, 33261, 20528, 1179403647, 4, 9999) != 3 ? 1 :
  eval_dir_check(16877, 133381) != 0 ? 1 :
  eval_dir_check(33188, 133381) != 1 ? 1 :
  eval_dir_check(41471, 133381) != 2 ? 1 :
  eval_dir_check(16877, 9999) != 3 ? 1 :
  combine_rc(0, 0) != 0 ? 1 :
  combine_rc(0, 1) != 1 ? 1 :
  combine_rc(1, 0) != 1 ? 1 :
  combine_rc(1, 2) != 2 ? 1 :
  combine_rc(2, 0) != 2 ? 1 :
  bslice_check_open_rc(0 - 40) != 2 ? 1 :
  bslice_check_open_rc(0 - 2) != 1 ? 1 :
  bslice_check_open_rc(3) != 0 ? 1 :
  0;

/// Execute the built-in policy selftest suite and print the result.
effect(mmap, write) fn ls_run_selftest(mem:int) -> int =
  let ob = mem + 1024 in
  let rc = run_policy_selftest() in
  let l = rc == 0 ? ls_s_st_pass(ob) : ls_s_st_fail(ob) in
  let _w = ls_emit_b(rc == 0 ? 1 : 2, ob, l) in
  rc + (_w & 0);

/// Print CLI usage help text to stdout.
effect(mmap, write) fn ls_emit_usage(mem:int) -> int =
  let ob = mem + 1024 in
  let l = ls_s_usage(ob) in
  let _w = ls_emit_b(2, ob, l) in
  2 + (_w & 0);

/// Dispatch CLI arguments across all, check, selftest, and target modes.
effect(openat, fs_ro, read, write, close, mmap) fn ls_main() -> int =
  let mem = ls_mmap_rw(8192) in
  let ob = mem + 1024 in
  let lit = mem + 1536 in
  let argc = cli_argc() in
  argc == 1 ? ls_run_all(mem) :
  (let a1 = cli_argv_ptr(1) in
   let _l1 = ls_s_all(lit) in
   (argc == 2 && ls_streq(a1, lit) == 1) ? ls_run_all(mem) :
   (let _l2 = ls_s_selftest(lit) in
    (argc == 2 && ls_streq(a1, lit) == 1) ? ls_run_selftest(mem) :
    (let _l3 = ls_s_check(lit) in
     (argc == 3 && ls_streq(a1, lit) == 1) ?
       (let a2 = cli_argv_ptr(2) in
        let idx = ls_find_target(a2, mem + 0) in
        idx >= 0 ? ls_run_target(idx, mem) :
        (let lu = ls_s_unk(ob) in
         let _w1 = ls_emit_b(2, ob, lu) in
         let _w2 = ls_emit_cstr(2, a2) in
         let ln = ls_s_nl(ob) in
         let _w3 = ls_emit_b(2, ob, ln) in
         2 + ((_w1 + _w2 + _w3) & 0))) :
     (let _l4 = ls_s_file(lit) in
      (argc == 3 && ls_streq(a1, lit) == 1) ?
        (let a2 = cli_argv_ptr(2) in
         let rc = ls_check_item(a2, 0, mem + 512, mem + 768) in
         let fd = rc == 0 ? 1 : 2 in
         let lm = rc == 0 ? ls_s_fok(ob) : (rc == 2 ? ls_s_fsym_m(ob) : ls_s_finv_m(ob)) in
         let _w = ls_emit_b(fd, ob, lm) in
         rc + (_w & 0)) :
      (let _l5 = ls_s_elf(lit) in
       (argc == 3 && ls_streq(a1, lit) == 1) ?
         (let a2 = cli_argv_ptr(2) in
          let rc = ls_check_item(a2, 1, mem + 512, mem + 768) in
          let fd = rc == 0 ? 1 : 2 in
          let lm = rc == 0 ? ls_s_eok(ob) : (rc == 2 ? ls_s_esym_m(ob) : ls_s_einv_m(ob)) in
          let _w = ls_emit_b(fd, ob, lm) in
          rc + (_w & 0)) :
       ls_emit_usage(mem))))));

/// Entry point allocating arena memory and invoking ls_main.
fn main() -> int = ls_main();
