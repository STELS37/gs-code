// tools/gs-mcp-fs-index-guard/de3_server_fs_indexd_guard.gs
// DE3-MCP-AND-FS-INDEX-NATIVE-FASTPATH (salt=136940)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for server-fs-indexd.service.
// Verifies SQLite 3 magic header on metadata-v3.sqlite3 and content.sqlite3
// plus readability of /opt/server-fs-index/server_fs_index_v3.py.
// Modes:
//   --selftest
//   (no args)    -> canonical /var/tmp/server-fs-index + server_fs_index_v3.py
//   <index_dir>  -> explicit index directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT, 2=IO_ERR/ARGS_ERR.

/// Perform fsig ub (effect: mmap).
/// Perform fsig sb (effect: mmap).
effect(mmap) fn fsig_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Perform fsig is selftest (effect: mmap).
effect(mmap) fn fsig_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && (buf_u64(p, 8) & 16777215) == 29811) ? 1 : 0;

// Exact 16-byte SQLite format 3 header: "SQLite format 3\0"
/// Perform fsig is sqlite magic (effect: mmap).
effect(mmap) fn fsig_is_sqlite_magic(b:int, n:int) -> int =
  (n >= 16 &&
   buf_u64(b, 0) == 7358993341780611411 &&
   buf_u64(b, 8) == 14390908035101295) ? 1 : 0;

/// Perform fsig check meta db (effect: openat, read, close, mmap).
effect(openat, read, close, mmap) fn fsig_check_meta_db(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "metadata-v3.sqlite3\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (fsig_is_sqlite_magic(buf, n) == 1 ? 0 : 1) + (_c & 0)
  );

/// Perform fsig check content db (effect: openat, read, close, mmap).
effect(openat, read, close, mmap) fn fsig_check_content_db(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "content.sqlite3\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (fsig_is_sqlite_magic(buf, n) == 1 ? 0 : 1) + (_c & 0)
  );

/// Perform fsig check daemon py (effect: openat, read, close).
effect(openat, read, close) fn fsig_check_daemon_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/server-fs-index/server_fs_index_v3.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Perform fsig check root (effect: openat, read, close, mmap, write, exit_group).
effect(openat, read, close, mmap, write, exit_group) fn fsig_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_server_fs_indexd_guard\",\"salt\":136940,\"state\":\"IO_ERR\"}\n", 81) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_meta = fsig_check_meta_db(rfd, buf) in
    let c_cont = c_meta == 0 ? fsig_check_content_db(rfd, buf) : c_meta in
    let _cd = sys_close(rfd) in
    let c_all = (c_cont == 0 && check_opt == 1) ? fsig_check_daemon_py(buf) : c_cont in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_server_fs_indexd_guard\",\"salt\":136940,\"state\":\"PRECHECK_OK\"}\n", 85) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_server_fs_indexd_guard\",\"salt\":136940,\"state\":\"DRIFT\"}\n", 80) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Perform fsig selftest (effect: mmap, write, exit_group).
effect(mmap, write, exit_group) fn fsig_selftest(buf:int) -> int =
  let _0 = buf_set_u64(buf, 0, 7358993341780611411) & 0 in
  let _1 = buf_set_u64(buf, 8, 14390908035101295) & 0 in
  let z = (_0 + _1) & 0 in
  let ok0 = fsig_is_sqlite_magic(buf, 16 + z) in
  let bad0 = fsig_is_sqlite_magic(buf, 15) in
  let _b = fsig_sb(buf, 15, 65) in
  let bad1 = fsig_is_sqlite_magic(buf, 16 + (_b & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_server_fs_indexd_guard\",\"salt\":136940,\"selftest\":\"PASS\"}\n", 81) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_server_fs_indexd_guard\",\"salt\":136940,\"selftest\":\"FAIL\"}\n", 82) in
    sys_exit(1 + (w & 0))
  );

/// Entry point dispatching CLI flags and executing the module workflow.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && fsig_is_selftest(cli_argv_ptr(1)) == 1) ? fsig_selftest(buf) :
  argc == 1 ? fsig_check_root(sys_openat(0 - 100, "/var/tmp/server-fs-index\0", 196608, 0), 1, buf) :
  argc == 2 ? fsig_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_server_fs_indexd_guard\",\"salt\":136940,\"state\":\"ARGS_ERR\"}\n", 83) in
    sys_exit(2 + (w & 0))
  );
