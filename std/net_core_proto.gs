// Consolidated pure-GS domain module: std/net_core_proto.gs
// Members: std/ip.gs, std/net-address.gs, std/net.gs

// === begin std/ip.gs ===
// Canonical GS Standard Library: std/ip (ABI v1)
// Strict IPv4/CIDR parse, canonical string format & subnet containment match contracts.
import std/hdr_status
import std/net-address

fn std_ip_cidr_prefix_ok(p:int) -> int = (p >= 0 && p <= 32) ? 1 : 0;
fn std_ip_pack_v4(a:int, b:int, c:int, d:int) -> int =
  ((a & 255) * 16777216) + ((b & 255) * 65536) + ((c & 255) * 256) + (d & 255);
fn std_ip_valid_v4(a:int, b:int, c:int, d:int) -> int =
  (std_net_is_ipv4_octet(a) == 1 && std_net_is_ipv4_octet(b) == 1 &&
   std_net_is_ipv4_octet(c) == 1 && std_net_is_ipv4_octet(d) == 1) ? 1 : 0;
// === end std/ip.gs ===

// === begin std/net-address.gs ===
// Canonical GS Standard Library: std/net-address (ABI v1)
// Scalar contract facade matching src/stdlib/net-address.gs (no duplicated engine).
import std/hdr_status
import std/math

fn std_net_is_ipv4_octet(v:int) -> int =
  (v >= 0 && v <= 255) ? 1 : 0;

fn std_net_is_port(p:int) -> int =
  (p >= 1 && p <= 65535) ? 1 : 0;
// === end std/net-address.gs ===

// === begin std/net.gs ===
// std/net.gs — Pure-GS zero-libc TCP/UDP/Unix socket helpers & typed error results.
// Reuses std/net_contract.gs (zero duplication) and aligns with src/selfhost/cap-io-policy.gs.

import std/hdr_status;
import std/net_contract;
import std/io;

// Linux x86_64 socket syscall numbers
fn std_net_sys_socket() -> int = 41;
fn std_net_sys_connect() -> int = 42;
fn std_net_sys_sendto() -> int = 44;
fn std_net_sys_recvfrom() -> int = 45;
fn std_net_sys_bind() -> int = 49;
fn std_net_sys_getsockname() -> int = 51;
fn std_net_sys_getpeername() -> int = 52;
fn std_net_sys_unlinkat() -> int = 263;
fn std_net_sys_accept4() -> int = 288;
// 0=OK, 1=WOULDBLOCK, 2=INPROGRESS/ALREADY, 3=RETRY(EINTR), 4=RESET, 5=PIPE, 6=REFUSED, 7=TIMEOUT, 8=UNREACH, -1=FATAL
fn std_net_classify_err(ret:int) -> int =
  ret >= 0 ? 0 :
  ret == (0 - 11) ? 1 :
  (ret == (0 - 115) || ret == (0 - 114)) ? 2 :
  ret == (0 - 4) ? 3 :
  ret == (0 - 104) ? 4 :
  ret == (0 - 32) ? 5 :
  ret == (0 - 111) ? 6 :
  ret == (0 - 110) ? 7 :
  (ret == (0 - 101) || ret == (0 - 113)) ? 8 : (0 - 1);

// Classify non-blocking connect() return value (0 or -EISCONN=-106 => 0 established; 1 pending; 2 retry; -1 failed).
fn std_net_connect_state(ret:int) -> int =
  (ret == 0 || ret == (0 - 106)) ? 0 :
  (ret == (0 - 115) || ret == (0 - 114) || ret == (0 - 11)) ? 1 :
  ret == (0 - 4) ? 2 : (0 - 1);

// Base socket type extraction (strips SOCK_NONBLOCK/SOCK_CLOEXEC).
fn std_net_base_sock_type(sock_type:int) -> int =
  sock_type & 15;

// Hard-denied syscalls across all capability profiles.

// Fail-closed capability guard for cap:net-tcp (hardened: socket() requires AF_INET/AF_INET6 + SOCK_STREAM).
fn std_net_tcp_cap_allows(nr:int, domain:int, sock_type:int) -> int =
  std_io_cap_hard_denied(nr) == 1 ? 0 :
  nr == 41 ? (((domain == 2 || domain == 10) && std_net_base_sock_type(sock_type) == 1) ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 54 || nr == 55 || nr == 51 || nr == 52 || nr == 7 || nr == 43 || nr == 72 || nr == 228 || nr == 44 || nr == 45 || nr == 48 || nr == 3) ? 1 : 0;

// Fail-closed capability guard for UDP datagrams (socket() requires AF_INET/AF_INET6 + SOCK_DGRAM).
fn std_net_udp_cap_allows(nr:int, domain:int, sock_type:int) -> int =
  std_io_cap_hard_denied(nr) == 1 ? 0 :
  nr == 41 ? (((domain == 2 || domain == 10) && std_net_base_sock_type(sock_type) == 2) ? 1 : 0) :
  (nr == 49 || nr == 42 || nr == 54 || nr == 55 || nr == 51 || nr == 52 || nr == 44 || nr == 45 || nr == 3) ? 1 : 0;

// Fail-closed capability guard for cap:net-unix (socket() requires AF_UNIX + STREAM/DGRAM).
fn std_net_unix_cap_allows(nr:int, domain:int, sock_type:int) -> int =
  std_io_cap_hard_denied(nr) == 1 ? 0 :
  nr == 41 ? ((domain == 1 && (std_net_base_sock_type(sock_type) == 1 || std_net_base_sock_type(sock_type) == 2)) ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 44 || nr == 45 || nr == 48 || nr == 263 || nr == 3) ? 1 : 0;

// Validate socket creation flags (only SOCK_NONBLOCK(2048) | SOCK_CLOEXEC(524288) | base type(15) = 526351).
// Uses positive mask equality instead of bitwise NOT (~) to avoid signed-width quirks.
fn std_net_sock_flags_valid(sock_type:int) -> int =
  sock_type <= 0 ? 0 :
  (sock_type & 526351) != sock_type ? 0 :
  (std_net_base_sock_type(sock_type) == 1 || std_net_base_sock_type(sock_type) == 2) ? 1 : 0;

// Map kernel AF_* family to std/net_contract logical family (1=UNIX, 2=IPv4, 3=IPv6, 0=invalid).
fn std_net_to_contract_fam(af:int) -> int =
  af == 1 ? 1 :
  af == 2 ? 2 :
  af == 10 ? 3 : 0;

// Sockaddr validators delegating port/bounds checks to std/net_contract where applicable.
fn std_net_sockaddr_ipv4_valid(addrlen:int, family:int, port:int) -> int =
  (addrlen == 16 && family == 2 && (port == 0 || netc_check_port(2, port) == 0)) ? 1 : 0;

fn std_net_sockaddr_ipv6_valid(addrlen:int, family:int, port:int) -> int =
  (addrlen == 28 && family == 10 && (port == 0 || netc_check_port(3, port) == 0)) ? 1 : 0;

// AF_UNIX sockaddr_un: sun_family (2B) + sun_path (1..107B via netc_check_addr_len), addrlen in [3, 110].
fn std_net_sockaddr_unix_valid(addrlen:int, family:int, path_len:int) -> int =
  (family == 1 && netc_check_addr_len(1, path_len) == 0 && addrlen >= 3 && addrlen <= 110) ? 1 : 0;

// Validate listen() backlog [1, 4096].
fn std_net_listen_backlog_valid(backlog:int) -> int =
  (backlog >= 1 && backlog <= 4096) ? 1 : 0;

// Validate shutdown() how parameter (SHUT_RD=0, SHUT_WR=1, SHUT_RDWR=2).
fn std_net_shutdown_how_valid(how:int) -> int =
  (how == 0 || how == 1 || how == 2) ? 1 : 0;

// Allowlisted setsockopt() pairs for pure-GS TCP sockets.
fn std_net_tcp_sock_opt_valid(level:int, optname:int) -> int =
  level == 1 ? ((optname == 2 || optname == 7 || optname == 8 || optname == 9 || optname == 15) ? 1 : 0) :
  level == 6 ? (optname == 1 ? 1 : 0) : 0;

// --- Contour 4: typed effect zero-copy socket wrappers ---
effect(close)
fn std_net_close_sock(fd:int) -> int =
  fd < 0 ? (0 - 9) : sys_close(fd);

effect(mmap, write)
fn std_net_write_slice(fd:int, hdr:int) -> int =
  hdr <= 0 ? (0 - 22) :
  let ptr = std_io_rd64le(hdr, 0) in
  let len = std_io_rd64le(hdr, 8) in
  (fd < 0 || ptr <= 0 || len < 0) ? (0 - 22) : sys_write(fd, ptr, len);

effect(mmap, read)
fn std_net_read_slice(fd:int, hdr:int) -> int =
  hdr <= 0 ? (0 - 22) :
  let ptr = std_io_rd64le(hdr, 0) in
  let len = std_io_rd64le(hdr, 8) in
  (fd < 0 || ptr <= 0 || len < 0) ? (0 - 22) : sys_read(fd, ptr, len);

// --- Mission 4.1: canonical typed effect socket wrappers (fail-closed -22 EINVAL / -38 ENOSYS) ---
effect(socket, mem)
fn std_net_socket(domain:int, sock_type:int, proto:int) -> int =
  (std_net_sock_flags_valid(sock_type) == 0 || (domain != 1 && domain != 2 && domain != 10) || proto < 0) ? (0 - 22) : sys_socket(domain, sock_type, proto);

effect(bind)
fn std_net_bind(fd:int, addr:int, addrlen:int) -> int =
  (fd < 0 || addr <= 0 || addrlen < 3 || addrlen > 128) ? (0 - 22) : sys_bind(fd, addr, addrlen);

effect(listen, mem)
fn std_net_listen(fd:int, backlog:int) -> int =
  (fd < 0 || std_net_listen_backlog_valid(backlog) == 0) ? (0 - 22) : sys_listen(fd, backlog);

effect(connect)
fn std_net_connect(fd:int, addr:int, addrlen:int) -> int =
  (fd < 0 || addr <= 0 || addrlen < 3 || addrlen > 128) ? (0 - 22) : sys_connect(fd, addr, addrlen);

// accept4 wrapper: validated fail-closed (-22 EINVAL), returning -38 (ENOSYS) until S1 lowers sys_accept4.
effect(accept4)
fn std_net_accept4(fd:int, addr:int, addrlen_ptr:int, flags:int) -> int =
  (fd < 0 || (flags != 0 && (flags & 526336) != flags)) ? (0 - 22) : (0 - 38);
// === end std/net.gs ===
