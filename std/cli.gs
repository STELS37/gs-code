// Canonical GS Standard Library: std/cli (ABI v1)
// Zero-alloc deterministic CLI flag/option/argument parsing contract primitives:
// --key=val, --flag, -- terminator, duplicate/unknown/overflow rejection.
import std/hdr_status
import std/math

fn std_cli_is_flag_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

fn std_cli_argc_ok(argc:int) -> int =
  (argc >= 0 && argc <= 128) ? 1 : 0;

fn std_cli_arg_len_ok(len:int) -> int =
  (len >= 0 && len <= 4096) ? 1 : 0;

fn std_cli_seen_before(mask:int, bit:int) -> int =
  (bit < 0 || bit >= 62) ? 1 : (((mask / (1 << bit)) % 2) != 0 ? 1 : 0);
