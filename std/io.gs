// std/io.gs — Canonical pure-GS zero-libc epoll event loop, non-blocking buffer & byte I/O helpers.
// Reuses std/io_contract.gs (zero duplication) and aligns with src/selfhost/cap-io-policy.gs.

import "std/hdr_status.gs"
import "std/io_contract.gs"
import "std/binary.gs"

// Linux x86_64 I/O & event-loop syscall numbers
/// [io] std io sys clock gettime. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_sys_clock_gettime() -> int = 228;
/// [io] std io sys epoll wait. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_sys_epoll_wait() -> int = 232;
/// [io] std io sys epoll ctl. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_sys_epoll_ctl() -> int = 233;
/// [io] std io sys epoll pwait. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_sys_epoll_pwait() -> int = 281;
/// [io] std io sys eventfd2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_sys_eventfd2() -> int = 290;
/// [io] std io sys epoll create1. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_sys_epoll_create1() -> int = 291;

// Open / epoll / eventfd flags
/// [io] std io epoll cloexec. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_cloexec() -> int = 524288;
/// [io] std io epoll create flags valid. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_create_flags_valid(flags:int) -> int =
  (flags == 0 || flags == 524288) ? 1 : 0;

// Validate eventfd2 flags: subset of EFD_SEMAPHORE(1) | EFD_NONBLOCK(2048) | EFD_CLOEXEC(524288) = 526337.
// Uses positive mask equality instead of bitwise NOT (~) to avoid signed-width quirks.
/// [io] std io eventfd flags valid. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn std_io_eventfd_flags_valid(flags:int) -> int =
  (flags >= 0 && (flags & 526337) == flags) ? 1 : 0;

// Validate epoll_ctl arguments reusing io_valid_epoll_op & io_valid_events_mask.
/// [io] std io epoll ctl args valid. Params: (epfd, op, fd, events). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_ctl_args_valid(epfd:int, op:int, fd:int, events:int) -> int =
  io_valid_epoll_op(epfd, op, fd) == 0 ? 0 :
  (op == 1 || op == 3) ? ((events > 0 && io_valid_events_mask(events) == 1) ? 1 : 0) : 1;

// Validate epoll_wait arguments reusing io_valid_fd & io_valid_timeout_ms.
// maxevents bounded to [1, 1024].
/// [io] std io epoll wait args valid. Params: (epfd, maxevents, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_wait_args_valid(epfd:int, maxevents:int, timeout_ms:int) -> int =
  io_valid_fd(epfd) == 0 ? 0 :
  (maxevents < 1 || maxevents > 1024) ? 0 :
  io_valid_timeout_ms(timeout_ms);

// Hard-denied syscalls across all capability profiles (matches cap-io-policy.gs).
/// [io] std io cap hard denied. Params: (nr). Returns: int (negative/non-zero signals contract error).
fn std_io_cap_hard_denied(nr:int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;

// Fail-closed capability check for cap:event-loop (epoll_create1/ctl/wait/pwait, clock_gettime, close).
/// [io] std io cap event loop allows. Params: (nr). Returns: int (negative/non-zero signals contract error).
fn std_io_cap_event_loop_allows(nr:int) -> int =
  std_io_cap_hard_denied(nr) == 1 ? 0 :
  (nr == 291 || nr == 233 || nr == 232 || nr == 281 || nr == 228 || nr == 3) ? 1 : 0;

// Error classification helpers reusing 11 (EAGAIN/EWOULDBLOCK) and 4 (EINTR).
/// [io] std io is wouldblock. Params: (ret). Returns: int (negative/non-zero signals contract error).
fn std_io_is_wouldblock(ret:int) -> int =
  ret == (0 - 11) ? 1 : 0;

/// [io] std io is retryable. Params: (ret). Returns: int (negative/non-zero signals contract error).
fn std_io_is_retryable(ret:int) -> int =
  (ret == (0 - 11) || ret == (0 - 4)) ? 1 : 0;

// Linear non-blocking buffer accounting helpers.
/// [io] std io buf pending. Params: (head, tail, cap). Returns: int (negative/non-zero signals contract error).
fn std_io_buf_pending(head:int, tail:int, cap:int) -> int =
  (cap <= 0 || head < 0 || tail < head || tail > cap) ? (0 - 1) : (tail - head);

/// [io] std io buf avail. Params: (tail, cap). Returns: int (negative/non-zero signals contract error).
fn std_io_buf_avail(tail:int, cap:int) -> int =
  (cap <= 0 || tail < 0 || tail > cap) ? (0 - 1) : (cap - tail);

// Should compact buffer head back to 0? Returns 1 when empty (head == tail > 0) or head >= cap/2.
/// [io] std io buf should compact. Params: (head, tail, cap). Returns: int (negative/non-zero signals contract error).
fn std_io_buf_should_compact(head:int, tail:int, cap:int) -> int =
  (cap <= 0 || head < 0 || tail < head || tail > cap) ? 0 :
  (head > 0 && (head == tail || head * 2 >= cap)) ? 1 : 0;

// Compute new tail after a non-blocking read syscall result.
// Returns new tail on progress/EOF/WOULDBLOCK/EINTR, or -1 on fatal/overflow.
/// [io] std io nb read step. Params: (tail, cap, ret). Returns: int (negative/non-zero signals contract error).
fn std_io_nb_read_step(tail:int, cap:int, ret:int) -> int =
  (cap <= 0 || tail < 0 || tail > cap) ? (0 - 1) :
  ret > 0 ? (tail + ret <= cap ? tail + ret : (0 - 1)) :
  (ret == 0 || ret == (0 - 11) || ret == (0 - 4)) ? tail : (0 - 1);

// Compute new head after a non-blocking write syscall result.
// Returns new head on progress/WOULDBLOCK/EINTR, or -1 on fatal/underflow.
/// [io] std io nb write step. Params: (head, tail, cap, ret). Returns: int (negative/non-zero signals contract error).
fn std_io_nb_write_step(head:int, tail:int, cap:int, ret:int) -> int =
  (cap <= 0 || head < 0 || tail < head || tail > cap) ? (0 - 1) :
  ret > 0 ? (head + ret <= tail ? head + ret : (0 - 1)) :
  (ret == (0 - 11) || ret == (0 - 4)) ? head : (0 - 1);

// Canonical zero-libc byte & little-endian integer buffer helpers
// (consolidated from duplicated local helpers in std/schema_engine.gs and std/probe_proc.gs).
/// [io] std io ub. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn std_io_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

/// [io] std io wr b. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn std_io_wr_b(p:int, off:int, v:int) -> int =
  let rc = buf_set_byte(p, off, v & 255) in (rc >= 0) ? p : p;

/// [io] std io rd32le. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn std_io_rd32le(p:int, off:int) -> int =
  std_bin_pack_u32_le(std_io_ub(p, off), std_io_ub(p, off + 1), std_io_ub(p, off + 2), std_io_ub(p, off + 3));

/// [io] std io rd64le. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn std_io_rd64le(p:int, off:int) -> int =
  (std_io_rd32le(p, off) & 4294967295) | ((std_io_rd32le(p, off + 4) & 4294967295) << 32);

/// [io] std io wr32le. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn std_io_wr32le(p:int, off:int, v:int) -> int =
  let p1 = std_io_wr_b(p, off, v) in
  let p2 = std_io_wr_b(p1, off + 1, v >> 8) in
  let p3 = std_io_wr_b(p2, off + 2, v >> 16) in
  std_io_wr_b(p3, off + 3, v >> 24);

/// [io] std io wr64le. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn std_io_wr64le(p:int, off:int, v:int) -> int =
  let p1 = std_io_wr32le(p, off, v & 4294967295) in
  std_io_wr32le(p1, off + 4, (v >> 32) & 4294967295);

// --- Contour 4: typed effect zero-copy ByteSlice I/O wrappers ---
effect(read)
/// [io] std io read fd. Params: (fd, buf, off, cap). Returns: int (negative/non-zero signals contract error).
fn std_io_read_fd(fd:int, buf:int, off:int, cap:int) -> int =
  (fd < 0 || off < 0 || cap < 0) ? (0 - 22) : sys_read(fd, buf + off, cap);

effect(write)
/// [io] std io write fd. Params: (fd, buf, off, n). Returns: int (negative/non-zero signals contract error).
fn std_io_write_fd(fd:int, buf:int, off:int, n:int) -> int =
  (fd < 0 || off < 0 || n < 0) ? (0 - 22) : sys_write(fd, buf + off, n);

effect(close)
/// [io] std io close fd. Params: (fd). Returns: int (negative/non-zero signals contract error).
fn std_io_close_fd(fd:int) -> int =
  fd < 0 ? (0 - 9) : sys_close(fd);

effect(mmap, read)
/// [io] std io read slice. Params: (fd, hdr). Returns: int (negative/non-zero signals contract error).
fn std_io_read_slice(fd:int, hdr:int) -> int =
  let ptr = std_io_rd64le(hdr, 0) in
  let len = std_io_rd64le(hdr, 8) in
  (fd < 0 || ptr <= 0 || len < 0) ? (0 - 22) : sys_read(fd, ptr, len);

effect(mmap, write)
/// [io] std io write slice. Params: (fd, hdr). Returns: int (negative/non-zero signals contract error).
fn std_io_write_slice(fd:int, hdr:int) -> int =
  let ptr = std_io_rd64le(hdr, 0) in
  let len = std_io_rd64le(hdr, 8) in
  (fd < 0 || ptr <= 0 || len < 0) ? (0 - 22) : sys_write(fd, ptr, len);

// --- Mission 4.1: canonical typed effect wrappers (fail-closed -22 EINVAL / -38 ENOSYS) ---
effect(openat)
/// [io] std io openat. Params: (dirfd, path, flags, mode). Returns: int (negative/non-zero signals contract error).
fn std_io_openat(dirfd:int, path:int, flags:int, mode:int) -> int =
  (path <= 0 || flags < 0 || mode < 0) ? (0 - 22) : sys_openat(dirfd, path, flags, mode);

effect(mmap)
/// [io] std io mmap rw. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_io_mmap_rw(n:int) -> int =
  n <= 0 ? (0 - 22) : sys_mmap_rw(n);

effect(clock_gettime)
/// [io] std io clock gettime. Params: (clk_id, ts_buf). Returns: int (negative/non-zero signals contract error).
fn std_io_clock_gettime(clk_id:int, ts_buf:int) -> int =
  (clk_id < 0 || clk_id > 15 || ts_buf <= 0) ? (0 - 22) : sys_clock_gettime(clk_id, ts_buf);

effect(poll)
/// [io] std io poll. Params: (fds_buf, nfds, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn std_io_poll(fds_buf:int, nfds:int, timeout_ms:int) -> int =
  (nfds < 0 || nfds > 4096 || (nfds > 0 && fds_buf <= 0) || timeout_ms < (0 - 1)) ? (0 - 22) : sys_poll(fds_buf, nfds, timeout_ms);

// epoll_* wrappers: validated fail-closed (-22 EINVAL), returning -38 (ENOSYS) until S1 lowers sys_epoll_*.
effect(epoll_wait, mem)
/// [io] std io epoll create1. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_create1(flags:int) -> int =
  std_io_epoll_create_flags_valid(flags) == 0 ? (0 - 22) : (0 - 38);

effect(epoll_wait, mem)
/// [io] std io epoll ctl. Params: (epfd, op, fd, ev_buf). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_ctl(epfd:int, op:int, fd:int, ev_buf:int) -> int =
  (io_valid_epoll_op(epfd, op, fd) == 0 || (op != 2 && ev_buf <= 0)) ? (0 - 22) : (0 - 38);

effect(epoll_wait, mem)
/// [io] std io epoll wait. Params: (epfd, ev_buf, maxevents, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn std_io_epoll_wait(epfd:int, ev_buf:int, maxevents:int, timeout_ms:int) -> int =
  (std_io_epoll_wait_args_valid(epfd, maxevents, timeout_ms) == 0 || ev_buf <= 0) ? (0 - 22) : (0 - 38);
