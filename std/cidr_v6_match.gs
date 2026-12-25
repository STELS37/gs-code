import std/ip
// std/cidr_v6_match.gs — IPv6 CIDR Prefix Bounds & Hi/Lo 64-Bit Containment Contract (Pure-GS)
// Zero-heap prefix matcher over split (hi, lo) u64 halves with strict prefix_len in [0..128].

fn cidr6_ok() -> int = 0;
fn cidr6_err_prefix() -> int = -1;

fn cidr6_validate_prefix(plen: int) -> int =
  plen < 0 || plen > 128 ? cidr6_err_prefix() : cidr6_ok();

fn cidr6_contains_u64(net_hi: int, net_lo: int, addr_hi: int, addr_lo: int, plen: int) -> int =
  plen < 0 || plen > 128 ? cidr6_err_prefix() :
  (plen == 0 ? 1 :
  (plen == 64 ? (net_hi == addr_hi ? 1 : 0) :
  (plen == 128 ? ((net_hi == addr_hi && net_lo == addr_lo) ? 1 : 0) :
  (plen < 64 ? (((net_hi >> (64 - plen)) == (addr_hi >> (64 - plen))) ? 1 : 0) :
   ((net_hi == addr_hi && ((net_lo >> (128 - plen)) == (addr_lo >> (128 - plen)))) ? 1 : 0)))));
