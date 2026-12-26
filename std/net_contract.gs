// Canonical GS Standard Library: std/net_contract (ABI v1)
// Pure zero-libc contract for TCP/Unix socket state machine, address/port/MTU
// validation, queue/backpressure limits, timeouts, and fail-closed error codes.
//
// Error codes (fail-closed):
//   0   = OK
//   301 = invalid socket family (1=AF_UNIX, 2=AF_INET, 3=AF_INET6)
//   302 = invalid socket state or illegal state transition
//   303 = invalid port (TCP: 1..65535; Unix: must be 0)
//   304 = invalid MTU (IPv4: 576..9000, IPv6: 1280..9000, Unix: 0 or 64..65536)
//   305 = invalid address/path length (Unix: 1..107, IPv4: 4, IPv6: 16)
//   306 = queue/backpressure limit violation
//   307 = invalid timeout_ms (-1=infinite or 0..300000)
//   308 = forbidden flag or invalid IPv4 octet
//   399 = unknown op

// ---- Families ----
/// [net contract] netc valid family. Params: (fam). Returns: int (negative/non-zero signals contract error).
fn netc_valid_family(fam: int) -> int =
  ((fam == 1) || (fam == 2) || (fam == 3)) ? 1 : 0;

// ---- Socket states ----
// 0=CLOSED, 1=INIT, 2=BOUND, 3=LISTENING, 4=CONNECTING, 5=ESTABLISHED, 6=DRAINING, 7=ERROR

/// [net contract] netc check transition. Params: (from_st, to_st). Returns: int (negative/non-zero signals contract error).
fn netc_check_transition(from_st: int, to_st: int) -> int =
  ((from_st < 0) || (from_st > 7) || (to_st < 0) || (to_st > 7)) ? 302 :
  ((from_st == 0) && (to_st == 1)) ? 0 :
  ((from_st == 1) && ((to_st == 2) || (to_st == 4) || (to_st == 0) || (to_st == 7))) ? 0 :
  ((from_st == 2) && ((to_st == 3) || (to_st == 4) || (to_st == 0) || (to_st == 7))) ? 0 :
  ((from_st == 3) && ((to_st == 6) || (to_st == 0) || (to_st == 7))) ? 0 :
  ((from_st == 4) && ((to_st == 5) || (to_st == 0) || (to_st == 7))) ? 0 :
  ((from_st == 5) && ((to_st == 6) || (to_st == 0) || (to_st == 7))) ? 0 :
  ((from_st == 6) && ((to_st == 0) || (to_st == 7))) ? 0 :
  ((from_st == 7) && (to_st == 0)) ? 0 : 302;

// ---- Port, address length & MTU validators ----
/// [net contract] netc check port. Params: (fam, port). Returns: int (negative/non-zero signals contract error).
fn netc_check_port(fam: int, port: int) -> int =
  (netc_valid_family(fam) == 0) ? 301 :
  (fam == 1) ? ((port == 0) ? 0 : 303) :
  ((port >= 1) && (port <= 65535)) ? 0 : 303;

/// [net contract] netc check addr len. Params: (fam, addr_len). Returns: int (negative/non-zero signals contract error).
fn netc_check_addr_len(fam: int, addr_len: int) -> int =
  (netc_valid_family(fam) == 0) ? 301 :
  (fam == 1) ? (((addr_len >= 1) && (addr_len <= 107)) ? 0 : 305) :
  (fam == 2) ? ((addr_len == 4) ? 0 : 305) :
  ((addr_len == 16) ? 0 : 305);

/// [net contract] netc check addr. Params: (fam, port, addr_len, flags). Returns: int (negative/non-zero signals contract error).
fn netc_check_addr(fam: int, port: int, addr_len: int, flags: int) -> int =
  (flags != 0) ? 308 :
  (netc_valid_family(fam) == 0) ? 301 :
  let pe = netc_check_port(fam, port) in
  (pe != 0) ? pe :
  netc_check_addr_len(fam, addr_len);

/// [net contract] netc check mtu. Params: (fam, mtu). Returns: int (negative/non-zero signals contract error).
fn netc_check_mtu(fam: int, mtu: int) -> int =
  (netc_valid_family(fam) == 0) ? 301 :
  (fam == 1) ? (((mtu == 0) || ((mtu >= 64) && (mtu <= 65536))) ? 0 : 304) :
  (fam == 2) ? (((mtu >= 576) && (mtu <= 9000)) ? 0 : 304) :
  (((mtu >= 1280) && (mtu <= 9000)) ? 0 : 304);

// ---- IPv4 octet + port check ----
/// [net contract] netc is octet. Params: (v). Returns: int (negative/non-zero signals contract error).
fn netc_is_octet(v: int) -> int =
  ((v >= 0) && (v <= 255)) ? 1 : 0;

/// [net contract] netc check ipv4 port. Params: (o0, o1, o2, o3, port). Returns: int (negative/non-zero signals contract error).
fn netc_check_ipv4_port(o0: int, o1: int, o2: int, o3: int, port: int) -> int =
  ((netc_is_octet(o0) == 0) || (netc_is_octet(o1) == 0) ||
   (netc_is_octet(o2) == 0) || (netc_is_octet(o3) == 0)) ? 308 :
  ((port >= 1) && (port <= 65535)) ? 0 : 303;

// ---- Queue / backpressure / timeout limits ----
/// [net contract] netc max timeout ms. Params: (none). Returns: int (negative/non-zero signals contract error).
fn netc_max_timeout_ms() -> int = 300000;

/// [net contract] netc check timeout. Params: (timeout_ms). Returns: int (negative/non-zero signals contract error).
fn netc_check_timeout(timeout_ms: int) -> int =
  ((timeout_ms == (0 - 1)) || ((timeout_ms >= 0) && (timeout_ms <= netc_max_timeout_ms()))) ? 0 : 307;

// Returns:
//   0   = OK (< 80% capacity)
//   1   = SHED_SOFT (80%..99% capacity)
//   2   = REJECT_HARD (>= 100% capacity)
//   306 = invalid queue bounds
//   307 = invalid timeout
//   308 = forbidden flag
/// [net contract] netc check backpressure. Params: (queue_depth, queue_max, timeout_ms, flags). Returns: int (negative/non-zero signals contract error).
fn netc_check_backpressure(queue_depth: int, queue_max: int, timeout_ms: int, flags: int) -> int =
  (flags != 0) ? 308 :
  let te = netc_check_timeout(timeout_ms) in
  (te != 0) ? te :
  ((queue_max <= 0) || (queue_max > 4096) || (queue_depth < 0)) ? 306 :
  (queue_depth >= queue_max) ? 2 :
  ((queue_depth * 100) >= (queue_max * 80)) ? 1 : 0;

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// [net contract] netc selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn netc_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (netc_check_transition(0, 1) == 0 && netc_check_transition(1, 2) == 0 && netc_check_transition(2, 3) == 0) ? 0 : 1 in
  let e2 = (netc_check_transition(0, 5) == 302 && netc_check_transition(7, 5) == 302 && netc_check_transition(7, 0) == 0) ? 0 : 2 in
  let e3 = (netc_check_addr(2, 8080, 4, z) == 0 && netc_check_addr(3, 443, 16, 0) == 0 && netc_check_addr(1, 0, 32, 0) == 0) ? 0 : 4 in
  let e4 = (netc_check_addr(2, 0, 4, 0) == 303 && netc_check_addr(1, 80, 10, 0) == 303 && netc_check_addr(2, 80, 16, 0) == 305) ? 0 : 8 in
  let e5 = (netc_check_addr(4, 80, 4, 0) == 301 && netc_check_addr(2, 80, 4, 1) == 308) ? 0 : 16 in
  let e6 = (netc_check_mtu(2, 1500) == 0 && netc_check_mtu(2, 500) == 304 && netc_check_mtu(3, 1280) == 0 && netc_check_mtu(3, 1000) == 304) ? 0 : 32 in
  let e7 = (netc_check_backpressure(10, 100, 1000, 0) == 0 && netc_check_backpressure(85, 100, 1000, 0) == 1 && netc_check_backpressure(100, 100, 1000, 0) == 2) ? 0 : 64 in
  let e8 = (netc_check_backpressure(10, 0, 1000, 0) == 306 && netc_check_backpressure(10, 100, 0 - 2, 0) == 307 && netc_check_ipv4_port(127, 0, 0, 1, 8080) == 0) ? 0 : 128 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7 | e8;

