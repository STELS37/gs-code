// Pure-GS Pillar 1 Native CLI & Syscall ABI Reference Validator (C-FREEZE: zero C).
// Implements docs/NATIVE_CLI_AND_SYSCALL_ABI_SPEC.md over Frame ABI v1 (16 x i32 region).
// Input words:
//   buf[0] = op (0=argv, 1=write, 2=openat_nofollow, 3=read, 4=close, 5=fstat, 6=exit)
//   buf[1] = effect_mask (0..255)
//   buf[2] = argc_or_fd_or_code
//   buf[3] = slice_len (argv total bytes / write len / path len / read cap)
//   buf[4] = openat_flags (checked for O_NOFOLLOW=131072 on op=2)
//   buf[5] = dirfd (checked for AT_FDCWD=-100 or 0..63 on op=2)
// Output words:
//   buf[0] = status (0=OK, negative fail-closed error code -103 / -201..-206)
//   buf[1] = required_effect_mask (0 on error)
//   buf[2] = x86_64 syscall nr (-1 for pure entry framing / error)

fn ret_res(buf: ints, st: int, req: int, nr: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, req) in
  ints_set(b1, 2, nr);

fn val_argv(buf: ints, mask: int, argc: int, total_bytes: int) -> ints =
  (argc < 1 || argc > 64 || total_bytes < 0 || total_bytes > 4096)
    ? ret_res(buf, -201, 0, -1)
    : ret_res(buf, 0, 0, -1);

fn val_write(buf: ints, mask: int, fd: int, slen: int) -> ints =
  (fd < 1 || fd > 63)
    ? ret_res(buf, -202, 0, -1)
    : ((slen < 0 || slen > 65536)
        ? ret_res(buf, -203, 0, -1)
        : (let req = (fd <= 2) ? 2 : 8 in
           ((mask & req) == 0)
             ? ret_res(buf, -205, req, -1)
             : ret_res(buf, 0, req, 1)));

fn val_openat(buf: ints, mask: int, path_len: int, flags: int, dirfd: int) -> ints =
  (dirfd != -100 && (dirfd < 0 || dirfd > 63))
    ? ret_res(buf, -206, 0, -1)
    : ((path_len < 1 || path_len > 4096)
        ? ret_res(buf, -203, 0, -1)
        : (((flags & 131072) == 0)
            ? ret_res(buf, -204, 12, -1)
            : (((mask & 12) == 0)
                ? ret_res(buf, -205, 12, -1)
                : ret_res(buf, 0, 12, 257))));

fn val_read(buf: ints, mask: int, fd: int, cap: int) -> ints =
  (fd < 0 || fd > 63 || fd == 1 || fd == 2)
    ? ret_res(buf, -202, 0, -1)
    : ((cap < 0 || cap > 65536)
        ? ret_res(buf, -203, 0, -1)
        : (let req = (fd == 0) ? 1 : 4 in
           ((mask & req) == 0)
             ? ret_res(buf, -205, req, -1)
             : ret_res(buf, 0, req, 0)));

fn val_close(buf: ints, mask: int, fd: int) -> ints =
  (fd < 0 || fd > 63)
    ? ret_res(buf, -202, 0, -1)
    : (((mask & 76) == 0)
        ? ret_res(buf, -205, 76, -1)
        : ret_res(buf, 0, 76, 3));

fn val_fstat(buf: ints, mask: int, fd: int) -> ints =
  (fd < 0 || fd > 63)
    ? ret_res(buf, -202, 0, -1)
    : (((mask & 12) == 0)
        ? ret_res(buf, -205, 12, -1)
        : ret_res(buf, 0, 12, 5));

fn val_exit(buf: ints, code: int) -> ints =
  (code < 0 || code > 255)
    ? ret_res(buf, -206, 0, -1)
    : ret_res(buf, 0, 0, 60);

fn native_cli_abi_plan(buf: ints) -> ints =
  let op = ints_get(buf, 0, 0) in
  let mask = ints_get(buf, 1, 0) in
  let a2 = ints_get(buf, 2, 0) in
  let a3 = ints_get(buf, 3, 0) in
  let a4 = ints_get(buf, 4, 0) in
  let a5 = ints_get(buf, 5, 0) in
  (mask < 0 || mask > 255)
    ? ret_res(buf, -103, 0, -1)
    : (op == 0 ? val_argv(buf, mask, a2, a3)
      : (op == 1 ? val_write(buf, mask, a2, a3)
      : (op == 2 ? val_openat(buf, mask, a3, a4, a5)
      : (op == 3 ? val_read(buf, mask, a2, a3)
      : (op == 4 ? val_close(buf, mask, a2)
      : (op == 5 ? val_fstat(buf, mask, a2)
      : (op == 6 ? val_exit(buf, a2)
      : ret_res(buf, -206, 0, -1))))))));
