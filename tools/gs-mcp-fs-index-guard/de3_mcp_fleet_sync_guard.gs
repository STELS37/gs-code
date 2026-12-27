// tools/gs-mcp-fs-index-guard/de3_mcp_fleet_sync_guard.gs
// DE3-MCP-AND-FS-INDEX-NATIVE-FASTPATH (salt=136941)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for mcp-webagents-fleet-sync.timer (60s).
// Pure-GS runtime injects O_NOFOLLOW|O_CLOEXEC into every sys_openat, so canonical
// mode opens the three regular leaf files directly under /opt/mcp-webagents/current/
// (resolving the release symlink on the parent component while refusing symlinked leaves).
// Modes:
//   --selftest
//   (no args)       -> canonical /opt/mcp-webagents/current/{release.env,scripts/...}
//   <release_dir>   -> explicit release directory (O_DIRECTORY|O_NOFOLLOW)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT, 2=IO_ERR/ARGS_ERR.

/// Perform mfsg ub (effect: mmap).
effect(mmap) fn mfsg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Perform mfsg sb (effect: mmap).
effect(mmap) fn mfsg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Perform mfsg is selftest (effect: mmap).
effect(mmap) fn mfsg_is_selftest(p:int) -> int =
  (mfsg_ub(p, 0) == 45 && mfsg_ub(p, 1) == 45 && mfsg_ub(p, 2) == 115 &&
   mfsg_ub(p, 3) == 101 && mfsg_ub(p, 4) == 108 && mfsg_ub(p, 5) == 102 &&
   mfsg_ub(p, 6) == 116 && mfsg_ub(p, 7) == 101 && mfsg_ub(p, 8) == 115 &&
   mfsg_ub(p, 9) == 116 && mfsg_ub(p, 10) == 0) ? 1 : 0;

// Checks "MCP_WEBAGENTS_RELEASE_COMMIT=" prefix (29 bytes)
/// Perform mfsg is release env (effect: mmap).
effect(mmap) fn mfsg_is_release_env(b:int, n:int) -> int =
  (n >= 29 &&
   mfsg_ub(b, 0) == 77 && mfsg_ub(b, 1) == 67 && mfsg_ub(b, 2) == 80 &&
   mfsg_ub(b, 3) == 95 && mfsg_ub(b, 4) == 87 && mfsg_ub(b, 5) == 69 &&
   mfsg_ub(b, 6) == 66 && mfsg_ub(b, 7) == 65 && mfsg_ub(b, 8) == 71 &&
   mfsg_ub(b, 9) == 69 && mfsg_ub(b, 10) == 78 && mfsg_ub(b, 11) == 84 &&
   mfsg_ub(b, 12) == 83 && mfsg_ub(b, 13) == 95 && mfsg_ub(b, 14) == 82 &&
   mfsg_ub(b, 15) == 69 && mfsg_ub(b, 16) == 76 && mfsg_ub(b, 17) == 69 &&
   mfsg_ub(b, 18) == 65 && mfsg_ub(b, 19) == 83 && mfsg_ub(b, 20) == 69 &&
   mfsg_ub(b, 21) == 95 && mfsg_ub(b, 22) == 67 && mfsg_ub(b, 23) == 79 &&
   mfsg_ub(b, 24) == 77 && mfsg_ub(b, 25) == 77 && mfsg_ub(b, 26) == 73 &&
   mfsg_ub(b, 27) == 84 && mfsg_ub(b, 28) == 61) ? 1 : 0;

// Checks "#!/" shebang
/// Perform mfsg is shebang (effect: mmap).
effect(mmap) fn mfsg_is_shebang(b:int, n:int) -> int =
  (n >= 3 && mfsg_ub(b, 0) == 35 && mfsg_ub(b, 1) == 33 && mfsg_ub(b, 2) == 47) ? 1 : 0;

/// Perform mfsg chk env fd (effect: openat, read, close, mmap).
effect(openat, read, close, mmap) fn mfsg_chk_env_fd(fd:int, buf:int) -> int =
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 128) in
    let _c = sys_close(fd) in
    (mfsg_is_release_env(buf, n) == 1 ? 0 : 1) + (_c & 0)
  );

/// Perform mfsg chk sh fd (effect: openat, read, close, mmap).
effect(openat, read, close, mmap) fn mfsg_chk_sh_fd(fd:int, buf:int) -> int =
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (mfsg_is_shebang(buf, n) == 1 ? 0 : 1) + (_c & 0)
  );

/// Perform mfsg chk nonempty fd (effect: openat, read, close).
effect(openat, read, close) fn mfsg_chk_nonempty_fd(fd:int, buf:int) -> int =
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Perform mfsg emit result (effect: openat, read, close, mmap, write, exit_group).
effect(openat, read, close, mmap, write, exit_group) fn mfsg_emit_result(c:int) -> int =
  c == 0 ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_mcp_fleet_sync_guard\",\"salt\":136941,\"state\":\"PRECHECK_OK\"}\n", 83) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_mcp_fleet_sync_guard\",\"salt\":136941,\"state\":\"DRIFT\"}\n", 78) in
    sys_exit(1 + (w & 0))
  );

/// Perform mfsg check live (effect: openat, read, close, mmap, write, exit_group).
effect(openat, read, close, mmap, write, exit_group) fn mfsg_check_live(buf:int) -> int =
  let c0 = mfsg_chk_env_fd(sys_openat(0 - 100, "/opt/mcp-webagents/current/release.env\0", 131072, 0), buf) in
  let c1 = c0 == 0 ? mfsg_chk_sh_fd(sys_openat(0 - 100, "/opt/mcp-webagents/current/scripts/fleet-sync-current.sh\0", 131072, 0), buf) : c0 in
  let c2 = c1 == 0 ? mfsg_chk_nonempty_fd(sys_openat(0 - 100, "/opt/mcp-webagents/current/scripts/fleet-topology.py\0", 131072, 0), buf) : c1 in
  mfsg_emit_result(c2);

/// Perform mfsg check root (effect: openat, read, close, mmap, write, exit_group).
effect(openat, read, close, mmap, write, exit_group) fn mfsg_check_root(rfd:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_mcp_fleet_sync_guard\",\"salt\":136941,\"state\":\"IO_ERR\"}\n", 79) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mfsg_chk_env_fd(sys_openat(rfd, "release.env\0", 131072, 0), buf) in
    let c1 = c0 == 0 ? mfsg_chk_sh_fd(sys_openat(rfd, "scripts/fleet-sync-current.sh\0", 131072, 0), buf) : c0 in
    let c2 = c1 == 0 ? mfsg_chk_nonempty_fd(sys_openat(rfd, "scripts/fleet-topology.py\0", 131072, 0), buf) : c1 in
    let _cd = sys_close(rfd) in
    mfsg_emit_result(c2 + (_cd & 0))
  );

/// Perform mfsg selftest (effect: mmap, write, exit_group).
effect(mmap, write, exit_group) fn mfsg_selftest(buf:int) -> int =
  let _0 = mfsg_sb(buf, 0, 35) in
  let _1 = mfsg_sb(buf, 1, 33) in
  let _2 = mfsg_sb(buf, 2, 47) in
  let ok0 = mfsg_is_shebang(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = mfsg_sb(buf, 2, 32) in
  let bad0 = mfsg_is_shebang(buf, 3 + (_3 & 0)) in
  let bad1 = mfsg_is_release_env(buf, 10) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_mcp_fleet_sync_guard\",\"salt\":136941,\"selftest\":\"PASS\"}\n", 79) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_mcp_fleet_sync_guard\",\"salt\":136941,\"selftest\":\"FAIL\"}\n", 80) in
    sys_exit(1 + (w & 0))
  );

/// Entry point dispatching CLI flags and executing the module workflow.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && mfsg_is_selftest(cli_argv_ptr(1)) == 1) ? mfsg_selftest(buf) :
  argc == 1 ? mfsg_check_live(buf) :
  argc == 2 ? mfsg_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_mcp_fleet_sync_guard\",\"salt\":136941,\"state\":\"ARGS_ERR\"}\n", 81) in
    sys_exit(2 + (w & 0))
  );
