// std/io_contract.gs — Phase 2 pure-GS zero-libc I/O contract for epoll/fd/read/write/timeout.
// Zero duplicate functions, <= 6 parameters per function, pure integer arithmetic (no syscalls).
// Verified by compiling to a temporary /tmp/gs_io_contract.elf (never committed to Git).

// ---- Linux x86_64 fd & epoll constants ----
fn io_fd_stdin() -> int = 0;
fn io_fd_stdout() -> int = 1;
fn io_fd_stderr() -> int = 2;
fn io_fd_max() -> int = 1048576;

fn io_epoll_ctl_add() -> int = 1;
fn io_epoll_ctl_del() -> int = 2;
fn io_epoll_ctl_mod() -> int = 3;

fn io_epollin() -> int = 1;
fn io_epollout() -> int = 4;
fn io_epollerr() -> int = 8;
fn io_epollhup() -> int = 16;
fn io_epollrdhup() -> int = 8192;
fn io_epollet() -> int = 2147483648;
fn io_epolloneshot() -> int = 1073741824;

fn io_err_eintr() -> int = 4;
fn io_err_ebadf() -> int = 9;
fn io_err_eagain() -> int = 11;
fn io_err_epipe() -> int = 32;
fn io_err_econnreset() -> int = 104;
fn io_err_etimedout() -> int = 110;

// ---- Return codes for io_classify_errno ----
// 0 = OK, 1 = RETRY (EINTR/EAGAIN), 2 = EOF, 3 = TIMEOUT, 4 = FATAL
fn io_class_ok() -> int = 0;
fn io_class_retry() -> int = 1;
fn io_class_eof() -> int = 2;
fn io_class_timeout() -> int = 3;
fn io_class_fatal() -> int = 4;

// ---- Maximum safe I/O buffer length per syscall (64 MiB) ----
fn io_max_rw_bytes() -> int = 67108864;
// Maximum finite timeout in milliseconds (24h)
fn io_max_timeout_ms() -> int = 86400000;

// ---- Precondition validators (1 = valid, 0 = invalid) ----
fn io_valid_fd(fd:int) -> int =
  (fd >= 0 && fd < io_fd_max()) ? 1 : 0;

fn io_valid_rw_len(len:int) -> int =
  (len >= 0 && len <= io_max_rw_bytes()) ? 1 : 0;

fn io_valid_buf_op(fd:int, len:int, cap:int) -> int =
  (io_valid_fd(fd) == 1 && io_valid_rw_len(len) == 1 && cap >= len) ? 1 : 0;

fn io_valid_timeout_ms(timeout_ms:int) -> int =
  (timeout_ms == (0 - 1) || (timeout_ms >= 0 && timeout_ms <= io_max_timeout_ms())) ? 1 : 0;

fn io_valid_epoll_op(epfd:int, op:int, fd:int) -> int =
  (io_valid_fd(epfd) == 1 &&
   io_valid_fd(fd) == 1 &&
   epfd != fd &&
   (op == io_epoll_ctl_add() || op == io_epoll_ctl_del() || op == io_epoll_ctl_mod())) ? 1 : 0;

fn io_allowed_events_mask() -> int =
  io_epollin() | io_epollout() | io_epollerr() | io_epollhup() |
  io_epollrdhup() | io_epollet() | io_epolloneshot();

fn io_valid_events_mask(events:int) -> int =
  ((events & io_allowed_events_mask()) == events && events >= 0) ? 1 : 0;

// ---- Syscall return classification ----
fn io_classify_rw(rc:int) -> int =
  rc > 0 ? io_class_ok() :
  rc == 0 ? io_class_eof() :
  let err = 0 - rc in
  (err == io_err_eintr() || err == io_err_eagain()) ? io_class_retry() :
  err == io_err_etimedout() ? io_class_timeout() :
  io_class_fatal();

fn io_classify_wait(rc:int, timed_out:int) -> int =
  timed_out == 1 ? io_class_timeout() :
  rc > 0 ? io_class_ok() :
  rc == 0 ? io_class_timeout() :
  let err = 0 - rc in
  err == io_err_eintr() ? io_class_retry() :
  io_class_fatal();

// ---- Progress & retry budget contract ----
// Returns updated byte offset if rc > 0 and bounded by total; -1 on contract violation.
fn io_rw_progress(off:int, total:int, rc:int) -> int =
  (off < 0 || total < 0 || off > total) ? (0 - 1) :
  rc <= 0 ? off :
  (off + rc > total) ? (0 - 1) :
  off + rc;

// Returns 1 if caller should retry given attempt count, max_retries, and classification.
fn io_should_retry(attempts:int, max_retries:int, cls:int) -> int =
  (cls == io_class_retry() && attempts >= 0 && attempts < max_retries) ? 1 : 0;

// ---- Packed epoll_event representation (events:u32 in low 32 bits, tag:u32 in high 32 bits) ----
fn io_pack_event_word(events:int, fd_tag:int) -> int =
  (events & 4294967295) | ((fd_tag & 4294967295) << 32);

fn io_unpack_events(word:int) -> int = word & 4294967295;
fn io_unpack_fd_tag(word:int) -> int = (word >> 32) & 4294967295;

// ---- Readiness predicates ----
fn io_event_readable(events:int) -> int =
  (events & io_epollin()) != 0 ? 1 : 0;
fn io_event_writable(events:int) -> int =
  (events & io_epollout()) != 0 ? 1 : 0;
fn io_event_failed(events:int) -> int =
  (events & (io_epollerr() | io_epollhup())) != 0 ? 1 : 0;

// ---- Pure contract self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
fn io_contract_selftest(seed:int) -> int =
  let e1 = io_valid_fd(3) == 1 ? 0 : 1 in
  let e2 = io_valid_fd(0 - 1) == 0 ? 0 : 2 in
  let e3 = io_valid_buf_op(4, 1024, 4096) == 1 ? 0 : 4 in
  let e4 = io_valid_buf_op(4, 8192, 4096) == 0 ? 0 : 8 in
  let e5 = io_valid_timeout_ms(0 - 1) == 1 && io_valid_timeout_ms(500) == 1 && io_valid_timeout_ms(0 - 2) == 0 ? 0 : 16 in
  let e6 = io_valid_epoll_op(5, io_epoll_ctl_add(), 6) == 1 && io_valid_epoll_op(5, io_epoll_ctl_add(), 5) == 0 ? 0 : 32 in
  let e7 = io_classify_rw(128) == io_class_ok() && io_classify_rw(0) == io_class_eof() && io_classify_rw(0 - io_err_eagain()) == io_class_retry() ? 0 : 64 in
  let e8 = io_classify_rw(0 - io_err_etimedout()) == io_class_timeout() && io_classify_rw(0 - io_err_ebadf()) == io_class_fatal() ? 0 : 128 in
  let e9 = io_rw_progress(10, 100, 20) == 30 && io_rw_progress(90, 100, 20) == (0 - 1) ? 0 : 256 in
  let e10 = io_should_retry(1, 5, io_class_retry()) == 1 && io_should_retry(5, 5, io_class_retry()) == 0 ? 0 : 512 in
  let w = io_pack_event_word(io_epollin() | io_epollout(), 42 + (seed & 0)) in
  let e11 = io_unpack_events(w) == (io_epollin() | io_epollout()) && io_unpack_fd_tag(w) == 42 ? 0 : 1024 in
  let e12 = io_event_readable(w) == 1 && io_event_writable(w) == 1 && io_event_failed(w) == 0 ? 0 : 2048 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7 | e8 | e9 | e10 | e11 | e12;

fn main(x:int) -> int = io_contract_selftest(x);
