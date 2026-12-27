// Shared mmap/CLI helpers extracted from fleet_watchdog_core.gs
// so fleet_watchdog_core.gs remains a pure Frame-ABI v1 executable (fn solve).

/// Perform fw put64 (effect: mmap).
effect(mmap) fn fw_put64(buf:int, off:int, v:int) -> int = buf_set_u64(buf, off, v) & 0;

/// Perform fw get64 (effect: mmap).
effect(mmap) fn fw_get64(buf:int, off:int) -> int = buf_u64(buf, off);

/// Perform fw is selftest (effect: mmap).
effect(mmap) fn fw_is_selftest(argc:int) -> int =
  argc < 2 ? 0 : (
    let a = cli_argv_ptr(1) in
    (buf_byte(a, 0) & 255) == 45 && (buf_byte(a, 1) & 255) == 45 &&
    (buf_byte(a, 2) & 255) == 115 && (buf_byte(a, 3) & 255) == 101 &&
    (buf_byte(a, 4) & 255) == 108 && (buf_byte(a, 5) & 255) == 102 &&
    (buf_byte(a, 6) & 255) == 116 && (buf_byte(a, 7) & 255) == 101 &&
    (buf_byte(a, 8) & 255) == 115 && (buf_byte(a, 9) & 255) == 116 &&
    (buf_byte(a, 10) & 255) == 0 ? 1 : 0
  );

/// Iterative step helper for fw env next nul.
effect(mmap) fn fw_env_next_nul_step(acc:int, i:int, cfg:int) -> int =
  let done = acc >> 32 in
  done != 0 ? acc : (
    let raw = fw_get64(cfg, 0) in
    let elen = fw_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos >= elen ? ((1 << 32) | pos) : (
      (buf_byte(raw, pos) & 255) == 0 ? ((1 << 32) | pos) : (pos + 1)
    )
  );
