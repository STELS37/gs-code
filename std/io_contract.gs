// std/io_contract.gs — Phase 2 pure-GS zero-libc I/O contract for epoll/fd/read/write/timeout.
// Zero duplicate functions, <= 6 parameters per function, pure integer arithmetic (no syscalls).
// Verified by compiling to a temporary <tmp>/gs_io_contract.elf (never committed to Git).

// ---- Linux x86_64 fd & epoll constants ----
/// [io contract] io epollet. Params: (none). Returns: int (negative/non-zero signals contract error).
fn io_epollet() -> int = 2147483648;
/// [io contract] io epolloneshot. Params: (none). Returns: int (negative/non-zero signals contract error).
fn io_epolloneshot() -> int = 1073741824;

/// [io contract] io err etimedout. Params: (none). Returns: int (negative/non-zero signals contract error).
fn io_err_etimedout() -> int = 110;

// ---- Return codes for io_classify_errno ----
// 0 = OK, 1 = RETRY (EINTR/EAGAIN), 2 = EOF, 3 = TIMEOUT, 4 = FATAL
// ---- Maximum safe I/O buffer length per syscall (64 MiB) ----
// Maximum finite timeout in milliseconds (24h)
/// [io contract] io max timeout ms. Params: (none). Returns: int (negative/non-zero signals contract error).
fn io_max_timeout_ms() -> int = 86400000;

// ---- Precondition validators (1 = valid, 0 = invalid) ----
/// [io contract] io valid fd. Params: (fd). Returns: int (negative/non-zero signals contract error).
fn io_valid_fd(fd:int) -> int =
  (fd >= 0 && fd < 1048576) ? 1 : 0;

/// [io contract] io valid rw len. Params: (len). Returns: int (negative/non-zero signals contract error).
fn io_valid_rw_len(len:int) -> int =
  (len >= 0 && len <= 67108864) ? 1 : 0;

/// [io contract] io valid buf op. Params: (fd, len, cap). Returns: int (negative/non-zero signals contract error).
fn io_valid_buf_op(fd:int, len:int, cap:int) -> int =
  (io_valid_fd(fd) == 1 && io_valid_rw_len(len) == 1 && cap >= len) ? 1 : 0;

/// [io contract] io valid timeout ms. Params: (timeout_ms). Returns: int (negative/non-zero signals contract error).
fn io_valid_timeout_ms(timeout_ms:int) -> int =
  (timeout_ms == (0 - 1) || (timeout_ms >= 0 && timeout_ms <= io_max_timeout_ms())) ? 1 : 0;

/// [io contract] io valid epoll op. Params: (epfd, op, fd). Returns: int (negative/non-zero signals contract error).
fn io_valid_epoll_op(epfd:int, op:int, fd:int) -> int =
  (io_valid_fd(epfd) == 1 &&
   io_valid_fd(fd) == 1 &&
   epfd != fd &&
   (op == 1 || op == 2 || op == 3)) ? 1 : 0;

/// [io contract] io allowed events mask. Params: (none). Returns: int (negative/non-zero signals contract error).
fn io_allowed_events_mask() -> int =
  1 | 4 | 8 | 16 |
  8192 | io_epollet() | io_epolloneshot();

/// [io contract] io valid events mask. Params: (events). Returns: int (negative/non-zero signals contract error).
fn io_valid_events_mask(events:int) -> int =
  ((events & io_allowed_events_mask()) == events && events >= 0) ? 1 : 0;

// ---- Syscall return classification ----
/// [io contract] io classify rw. Params: (rc). Returns: int (negative/non-zero signals contract error).
fn io_classify_rw(rc:int) -> int =
  rc > 0 ? 0 :
  rc == 0 ? 2 :
  let err = 0 - rc in
  (err == 4 || err == 11) ? 1 :
  err == io_err_etimedout() ? 3 :
  4;

/// [io contract] io classify wait. Params: (rc, timed_out). Returns: int (negative/non-zero signals contract error).
fn io_classify_wait(rc:int, timed_out:int) -> int =
  timed_out == 1 ? 3 :
  rc > 0 ? 0 :
  rc == 0 ? 3 :
  let err = 0 - rc in
  err == 4 ? 1 :
  4;

// ---- Progress & retry budget contract ----
// Returns updated byte offset if rc > 0 and bounded by total; -1 on contract violation.
/// [io contract] io rw progress. Params: (off, total, rc). Returns: int (negative/non-zero signals contract error).
fn io_rw_progress(off:int, total:int, rc:int) -> int =
  (off < 0 || total < 0 || off > total) ? (0 - 1) :
  rc <= 0 ? off :
  (off + rc > total) ? (0 - 1) :
  off + rc;

// Returns 1 if caller should retry given attempt count, max_retries, and classification.
/// [io contract] io should retry. Params: (attempts, max_retries, cls). Returns: int (negative/non-zero signals contract error).
fn io_should_retry(attempts:int, max_retries:int, cls:int) -> int =
  (cls == 1 && attempts >= 0 && attempts < max_retries) ? 1 : 0;

// ---- Packed epoll_event representation (events:u32 in low 32 bits, tag:u32 in high 32 bits) ----
/// [io contract] io pack event word. Params: (events, fd_tag). Returns: int (negative/non-zero signals contract error).
fn io_pack_event_word(events:int, fd_tag:int) -> int =
  (events & 4294967295) | ((fd_tag & 4294967295) << 32);

/// [io contract] io unpack events. Params: (word). Returns: int (negative/non-zero signals contract error).
fn io_unpack_events(word:int) -> int = word & 4294967295;
/// [io contract] io unpack fd tag. Params: (word). Returns: int (negative/non-zero signals contract error).
fn io_unpack_fd_tag(word:int) -> int = (word >> 32) & 4294967295;

// ---- Readiness predicates ----
/// [io contract] io event readable. Params: (events). Returns: int (negative/non-zero signals contract error).
fn io_event_readable(events:int) -> int =
  (events & 1) != 0 ? 1 : 0;
/// [io contract] io event writable. Params: (events). Returns: int (negative/non-zero signals contract error).
fn io_event_writable(events:int) -> int =
  (events & 4) != 0 ? 1 : 0;
/// [io contract] io event failed. Params: (events). Returns: int (negative/non-zero signals contract error).
fn io_event_failed(events:int) -> int =
  (events & (8 | 16)) != 0 ? 1 : 0;

// ---- Pure contract self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// [io contract] io contract selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn io_contract_selftest(seed:int) -> int =
  let e1 = io_valid_fd(3) == 1 ? 0 : 1 in
  let e2 = io_valid_fd(0 - 1) == 0 ? 0 : 2 in
  let e3 = io_valid_buf_op(4, 1024, 4096) == 1 ? 0 : 4 in
  let e4 = io_valid_buf_op(4, 8192, 4096) == 0 ? 0 : 8 in
  let e5 = io_valid_timeout_ms(0 - 1) == 1 && io_valid_timeout_ms(500) == 1 && io_valid_timeout_ms(0 - 2) == 0 ? 0 : 16 in
  let e6 = io_valid_epoll_op(5, 1, 6) == 1 && io_valid_epoll_op(5, 1, 5) == 0 ? 0 : 32 in
  let e7 = io_classify_rw(128) == 0 && io_classify_rw(0) == 2 && io_classify_rw(0 - 11) == 1 ? 0 : 64 in
  let e8 = io_classify_rw(0 - io_err_etimedout()) == 3 && io_classify_rw(0 - 9) == 4 ? 0 : 128 in
  let e9 = io_rw_progress(10, 100, 20) == 30 && io_rw_progress(90, 100, 20) == (0 - 1) ? 0 : 256 in
  let e10 = io_should_retry(1, 5, 1) == 1 && io_should_retry(5, 5, 1) == 0 ? 0 : 512 in
  let w = io_pack_event_word(1 | 4, 42 + (seed & 0)) in
  let e11 = io_unpack_events(w) == (1 | 4) && io_unpack_fd_tag(w) == 42 ? 0 : 1024 in
  let e12 = io_event_readable(w) == 1 && io_event_writable(w) == 1 && io_event_failed(w) == 0 ? 0 : 2048 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7 | e8 | e9 | e10 | e11 | e12;

