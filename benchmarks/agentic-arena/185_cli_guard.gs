import std/cli

// CLI argc/arg_len bounds + canonical error enum witness.
fn solve(max_argc:int, max_len:int) -> int =
  let pos = std_cli_max_argc() == max_argc && std_cli_max_arg_len() == max_len && std_cli_ok() == 0 in
  let neg = std_cli_err_unknown() == 1 in
  (pos && neg) ? (max_argc + max_len) : -1;
