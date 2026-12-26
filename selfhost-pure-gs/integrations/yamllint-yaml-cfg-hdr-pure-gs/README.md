# yamllint-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **yamllint (`.yamllint` / `.yamllint.yml`)** YAML configuration files.

## Checks Implemented
- Length bounds (`1..256` bytes; rejects empty and oversized inputs) and control-byte rejection (`0x00..0x1F` except HT/LF/CR, plus DEL `0x7F`)
- `LF`/`CRLF` line handling (rejects bare `CR`), blank lines, `#` comment lines and inline comments outside quotes, optional `---` / `...` document markers
- Strict tab rejection in indentation (`ERR_TAB`), even indentation enforcement, and quote balance check (single/double quotes)
- Strict allowlisted top-level keys: `extends`, `yaml-files`, `ignore`, `ignore-from-file`, `rules`, `locale` (rejects unknown keys and duplicate top-level keys via 6-bit mask)
- Value validation: `extends` (non-empty path/preset chars, no internal spaces), `locale` (non-empty locale chars, no internal spaces), `yaml-files` (block `- ` list or inline `[...]`), `ignore` / `ignore-from-file` (scalar/block/list), `rules` (inline `{...}` or nested `key:` entries)

## Output Header (`s[0..7]`)
`(magic=1497910604 "YMLC", ver=1, err, total=44, passed=44, exp_pass=44, hdr_len=4, flags=16)`

Error codes: `0=OK`, `1=ERR_LEN`, `2=ERR_CTRL_BYTE`, `3=ERR_TAB`, `4=ERR_EMPTY_CONFIG`, `5=ERR_DUP_KEY`, `6=ERR_UNKNOWN_KEY`, `7=ERR_MISSING_COLON`, `8=ERR_BAD_INDENT`, `9=ERR_BAD_EXTENDS`, `10=ERR_BAD_LIST`, `11=ERR_BAD_RULE`, `12=ERR_BAD_LOCALE`, `13=ERR_BAD_SYNTAX`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `333642` bytes, SHA-256 `0af7cdc8a9ece73710b42775a1da53ca620c47d046725e3b1e3fa812ac2df33a`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (16 positive + 28 negative vectors) under `env -i PATH=""`
