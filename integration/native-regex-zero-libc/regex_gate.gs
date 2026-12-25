// Zero-libc GS gate exercising std/regex ABI v1 + PikeVM extensions.
import std/regex

fn main(pos:int, input_len:int, states:int, groups:int, lo:int, hi:int, ch:int, mode:int) -> int =
  let bol = std_regex_anchor_bol_ok(pos) in
  let eol = std_regex_anchor_eol_ok(pos, input_len) in
  let wb  = std_regex_is_word_boundary(std_regex_is_word(ch), std_regex_is_word(32)) in
  let pb  = std_regex_pike_within_budget(input_len, states, groups) in
  let rb  = std_regex_repeat_bounds_valid(lo, hi) in
  let hx  = std_regex_is_hex(ch) in
  let em  = std_regex_is_email_local(ch) in
  let ph  = std_regex_is_phone_char(ch) in
  let mv  = std_regex_match_mode_valid(mode) in
  let op  = std_regex_is_anchor_op(std_regex_op_bol()) in
  bol + eol * 2 + wb * 4 + pb * 8 + rb * 16 + hx * 32 + em * 64 + ph * 128 + mv * 256 + op * 512;
