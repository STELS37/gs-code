// Canonical GS Standard Library: std/cli (ABI v1)
// Zero-alloc deterministic CLI flag/option/argument parsing contract primitives:
// --key=val, --flag, -- terminator, duplicate/unknown/overflow rejection.
import std/math

fn std_cli_max_argc() -> int = 128;
fn std_cli_max_arg_len() -> int = 4096;

fn std_cli_ok() -> int = 0;
fn std_cli_err_unknown() -> int = 1;
fn std_cli_err_duplicate() -> int = 2;
fn std_cli_err_overflow() -> int = 3;
fn std_cli_err_missing_val() -> int = 4;

fn std_cli_is_flag_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

fn std_cli_argc_ok(argc:int) -> int =
  (argc >= 0 && argc <= std_cli_max_argc()) ? 1 : 0;

fn std_cli_arg_len_ok(len:int) -> int =
  (len >= 0 && len <= std_cli_max_arg_len()) ? 1 : 0;

fn std_cli_seen_before(mask:int, bit:int) -> int =
  (bit < 0 || bit >= 62) ? 1 : (((mask / (1 << bit)) % 2) != 0 ? 1 : 0);
