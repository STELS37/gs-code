// std/verify_io_net_gate.gs — Deterministic pure-GS zero-libc gate for std/io & std/net.
// Reuses std/io_contract & std/net_contract selftests; exits 0 iff all 64 checks pass.

import std/io;
import std/net;

fn main() -> int effect(exit_group) {
  let ok: int = 0;

  // --- reused contract selftests (1..2) ---
  let ok = ok + (io_contract_selftest(0) == 0 ? 1 : 0);
  let ok = ok + (netc_selftest(0) == 0 ? 1 : 0);

  // --- std/io syscall & flag contracts (3..16) ---
  let ok = ok + (std_io_sys_epoll_create1() == 291 ? 1 : 0);
  let ok = ok + (std_io_sys_epoll_ctl() == 233 ? 1 : 0);
  let ok = ok + (std_io_sys_epoll_wait() == 232 ? 1 : 0);
  let ok = ok + (std_io_sys_epoll_pwait() == 281 ? 1 : 0);
  let ok = ok + (std_io_epoll_create_flags_valid(0) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_create_flags_valid(524288) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_create_flags_valid(1) == 0 ? 1 : 0);
  let ok = ok + (std_io_eventfd_flags_valid(526336) == 1 ? 1 : 0);
  let ok = ok + (std_io_eventfd_flags_valid(526337) == 1 ? 1 : 0);
  let ok = ok + (std_io_eventfd_flags_valid(2) == 0 ? 1 : 0);
  let ok = ok + (std_io_epoll_ctl_args_valid(3, 1, 4, 1 | 4 | io_epollet()) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_ctl_args_valid(3, 1, 4, 8 | 16 | 8192) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_ctl_args_valid(3, 1, 4, 32) == 0 ? 1 : 0);
  let ok = ok + (std_io_epoll_ctl_args_valid(3, 1, 3, 1) == 0 ? 1 : 0);

  // --- std/io epoll_ctl / epoll_wait / cap:event-loop (17..28) ---
  let ok = ok + (std_io_epoll_ctl_args_valid(3, 2, 4, 0) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_ctl_args_valid(3, 3, 4, 0) == 0 ? 1 : 0);
  let ok = ok + (std_io_epoll_ctl_args_valid(0 - 1, 1, 4, 1) == 0 ? 1 : 0);
  let ok = ok + (std_io_epoll_wait_args_valid(3, 64, 100) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_wait_args_valid(3, 1024, 0 - 1) == 1 ? 1 : 0);
  let ok = ok + (std_io_epoll_wait_args_valid(3, 0, 0) == 0 ? 1 : 0);
  let ok = ok + (std_io_epoll_wait_args_valid(3, 1025, 0) == 0 ? 1 : 0);
  let ok = ok + (std_io_epoll_wait_args_valid(3, 16, 0 - 2) == 0 ? 1 : 0);
  let ok = ok + (std_io_cap_event_loop_allows(291) == 1 ? 1 : 0);
  let ok = ok + (std_io_cap_event_loop_allows(232) == 1 ? 1 : 0);
  let ok = ok + (std_io_cap_event_loop_allows(59) == 0 ? 1 : 0);
  let ok = ok + (std_io_cap_event_loop_allows(425) == 0 ? 1 : 0);

  // --- std/io non-blocking classification & buffer loop (29..38) ---
  let ok = ok + (std_io_is_wouldblock(0 - 11) == 1 ? 1 : 0);
  let ok = ok + (std_io_is_retryable(0 - 4) == 1 ? 1 : 0);
  let ok = ok + (io_classify_rw(64) == 0 ? 1 : 0);
  let ok = ok + (io_classify_rw(0) == 2 ? 1 : 0);
  let ok = ok + (io_classify_rw(0 - 11) == 1 ? 1 : 0);
  let ok = ok + (io_classify_rw(0 - 110) == 3 ? 1 : 0);
  let ok = ok + (io_classify_rw(0 - 9) == 4 ? 1 : 0);
  let ok = ok + (std_io_buf_pending(16, 80, 128) == 64 ? 1 : 0);
  let ok = ok + (std_io_buf_avail(80, 128) == 48 ? 1 : 0);
  let ok = ok + (std_io_buf_should_compact(64, 80, 128) == 1 ? 1 : 0);

  // --- std/io nb read/write step bounds (39..42) ---
  let ok = ok + (std_io_nb_read_step(80, 128, 48) == 128 ? 1 : 0);
  let ok = ok + (std_io_nb_read_step(80, 128, 49) == (0 - 1) ? 1 : 0);
  let ok = ok + (std_io_nb_write_step(16, 80, 128, 32) == 48 ? 1 : 0);
  let ok = ok + (std_io_nb_write_step(16, 80, 128, 65) == (0 - 1) ? 1 : 0);

  // --- std/net error & connect state machine (43..50) ---
  let ok = ok + (std_net_classify_err(0) == 0 ? 1 : 0);
  let ok = ok + (std_net_classify_err(0 - 11) == 1 ? 1 : 0);
  let ok = ok + (std_net_classify_err(0 - 115) == 2 ? 1 : 0);
  let ok = ok + (std_net_classify_err(0 - 104) == 4 ? 1 : 0);
  let ok = ok + (std_net_classify_err(0 - 111) == 6 ? 1 : 0);
  let ok = ok + (std_net_connect_state(0 - 106) == 0 ? 1 : 0);
  let ok = ok + (std_net_connect_state(0 - 115) == 1 ? 1 : 0);
  let ok = ok + (std_net_connect_state(0 - 111) == (0 - 1) ? 1 : 0);

  // --- std/net fail-closed cap guards (51..58) ---
  let ok = ok + (std_net_tcp_cap_allows(41, 2, 1 | 524288 | 2048) == 1 ? 1 : 0);
  let ok = ok + (std_net_tcp_cap_allows(41, 10, 1) == 1 ? 1 : 0);
  let ok = ok + (std_net_tcp_cap_allows(41, 2, 2) == 0 ? 1 : 0);
  let ok = ok + (std_net_tcp_cap_allows(41, 1, 1) == 0 ? 1 : 0);
  let ok = ok + (std_net_udp_cap_allows(41, 2, 2 | 2048) == 1 ? 1 : 0);
  let ok = ok + (std_net_udp_cap_allows(41, 2, 1) == 0 ? 1 : 0);
  let ok = ok + (std_net_unix_cap_allows(41, 1, 1 | 524288) == 1 ? 1 : 0);
  let ok = ok + (std_net_unix_cap_allows(41, 2, 1) == 0 ? 1 : 0);

  // --- std/net sockaddr, backlog, shutdown & sockopt validators (59..64) ---
  let ok = ok + (std_net_sock_flags_valid(1 | 2048 | 524288) == 1 ? 1 : 0);
  let ok = ok + (std_net_sockaddr_ipv4_valid(16, 2, 443) == 1 ? 1 : 0);
  let ok = ok + (std_net_sockaddr_ipv6_valid(28, 10, 8080) == 1 ? 1 : 0);
  let ok = ok + (std_net_sockaddr_unix_valid(24, 1, 21) == 1 ? 1 : 0);
  let ok = ok + (std_net_listen_backlog_valid(128) == 1 ? 1 : 0);
  let ok = ok + (std_net_tcp_sock_opt_valid(6, 1) == 1 && std_net_tcp_sock_opt_valid(1, 2) == 1 && std_net_tcp_sock_opt_valid(1, 99) == 0 ? 1 : 0);

  sys_exit(ok == 64 ? 0 : (64 - ok));
}
