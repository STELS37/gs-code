// std/url_query.gs — strict application/x-www-form-urlencoded query validator (S1-native pure GS)
// Zero heap, bounded pairs & strict %XX.

import std/url
import std/hex
fn urlq_max_len() -> int = 8192;
fn urlq_max_pairs() -> int = 256;

fn urlq_ok() -> int = 0;
fn urlq_err_len() -> int = -1;
fn urlq_err_percent() -> int = -2;
fn urlq_err_pairs() -> int = -3;
fn urlq_err_ctrl() -> int = -4;

fn urlq_hex_val(c: int) -> int = std_hex_nibble_val(c);

fn urlq_len_ok(n: int) -> int =
  (n >= 0 && n <= urlq_max_len()) ? 1 : 0;

fn urlq_pairs_ok(n: int) -> int =
  (n >= 0 && n <= urlq_max_pairs()) ? 1 : 0;
