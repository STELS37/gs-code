// tools/gs-auto-seccomp/seccomp_arg_common.gs — Shared CLI arg/write helpers.

/// Write n bytes from buf to file descriptor fd via sys_write.
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Parse CLI argument at index idx as a signed integer.
fn parse_arg(idx:int) -> int =
  idx >= cli_argc() ? (0 - 1) : (
    let c0 = cli_argv_byte(idx, 0) in
    c0 < 48 || c0 > 57 ? (0 - 1) : (
      let v0 = c0 - 48 in
      let c1 = cli_argv_byte(idx, 1) in
      c1 == 0 ? v0 : (c1 < 48 || c1 > 57 ? (0 - 1) : (
        let v1 = v0 * 10 + (c1 - 48) in
        let c2 = cli_argv_byte(idx, 2) in
        c2 == 0 ? v1 : (c2 < 48 || c2 > 57 ? (0 - 1) : (
          let v2 = v1 * 10 + (c2 - 48) in
          let c3 = cli_argv_byte(idx, 3) in
          c3 == 0 ? v2 : (c3 < 48 || c3 > 57 ? (0 - 1) : (
            let v3 = v2 * 10 + (c3 - 48) in
            let c4 = cli_argv_byte(idx, 4) in
            c4 == 0 ? v3 : (c4 < 48 || c4 > 57 ? (0 - 1) : v3 * 10 + (c4 - 48))
          ))
        ))
      ))
    )
  );
