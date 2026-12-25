# `std/regex` & Zero-Libc PikeVM Regex Engine (ABI v1)

Linear-time, non-backtracking Thompson NFA / PikeVM regex engine for pure-GS tooling and zero-libc ELF64 binaries (no `libc`, no `malloc`, no Python, no ReDoS).

## `std/regex` (`std/regex.gs`, deps: `std/math`)
- Preserves all ABI v1 constants and functions (`std_regex_max_states=256`, `std_regex_max_input=65536`, `std_regex_max_step_budget=16777216`, `std_regex_is_quantifier`, `std_regex_is_meta`, `std_regex_nfa_op_count`, `std_regex_within_linear_budget`, `std_regex_char_in_range`, `std_regex_is_digit/alpha/word/space`, `std_regex_step_cost`).
- PikeVM extensions:
  - Limits: `std_regex_max_groups=8`, `std_regex_pike_max_slots=16`, `std_regex_max_repeat=128`, `std_regex_pike_max_states=2048`.
  - Opcodes: `split=256`, `match=257`, `any=258`, `bol=259`, `eol=260`, `class=261`, `nclass=262`, `word_bound=263`, `nword_bound=264`, `save_base=265`.
  - Budget & syntax guards: `std_regex_is_meta_ext`, `std_regex_is_anchor_op`, `std_regex_nfa_op_count_bounded`, `std_regex_pike_within_budget`, `std_regex_repeat_bounds_valid`, `std_regex_match_mode_valid`.
  - Anchor semantics: `std_regex_anchor_bol_ok`, `std_regex_anchor_eol_ok`, `std_regex_is_word_boundary`.
  - Domain character classifiers: `std_regex_is_hex_lower`, `std_regex_is_hex`, `std_regex_is_email_local`, `std_regex_is_email_domain`, `std_regex_is_phone_char`, `std_regex_is_uuid_delim`.

## Runtime Engine (`integration/native-regex-zero-libc/`)
- `gs_regex_engine.h`: freestanding (`-nostdlib -fno-builtin -ffreestanding`), fixed-arena PikeVM with:
  - Literals, backslash escapes, `.` (non-newline)
  - Shorthand classes `\d`, `\D`, `\w`, `\W`, `\s`, `\S`
  - Character classes `[...]`, `[^...]`, ranges `a-z`, escapes & shorthands inside classes
  - Anchors `^`, `$`, `\b`, `\B`
  - Alternation `|`, capturing groups `(...)` (up to 8 groups), non-capturing `(?:...)`
  - Quantifiers `*`, `+`, `?`, `{n}`, `{n,}`, `{n,m}` (bounded expansion, fail-closed on budget overflow)
  - Strictly linear `O(states * (input_len + 1))` thread-list simulation with step counter and capture slots (`caps[2*k..2*k+1]`).
- `gs_regex_cli.c` -> `gs_regex_cli.elf`: zero-libc CLI (`--selftest`, `match`, `fullmatch`, `search`).
- `regex_gate.gs` -> `regex_gate.elf`: pure-GS gate compiled with `scripts/gs-build.sh`.

## Verification
Run `./integration/native-regex-zero-libc/run.sh`.
