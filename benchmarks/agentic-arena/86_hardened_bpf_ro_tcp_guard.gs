import std/os-fs
import std/tcp_hdr

// Verifies hardened 4f712df7 BPF predicates:
// fs_ro openat(2) mask 0x20643 (132675) == O_NOFOLLOW (131072) and
// net_tcp socket(2) AF_INET with (type & 0xFF) == SOCK_STREAM (1).
// Returns 10 * fs_ro_ok + net_tcp_ok (11 = both allowed).
fn solve(openat_flags:int, sock_type:int) -> int =
  std_osfs_fs_ro_openat_allowed(openat_flags) * 10 +
  tcp_socket_bpf_allowed(2, sock_type);
