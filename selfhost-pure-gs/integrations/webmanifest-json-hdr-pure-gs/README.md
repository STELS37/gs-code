# webmanifest-json-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **W3C Web App Manifest** (`manifest.webmanifest`).

## Checks Implemented
- Control byte rejection (`0x00..0x1F` except HT/LF/CR, plus DEL `0x7F`)
- Pure JSON object framing: balanced `{}`/`[]`, max depth `16`, trailing-comma rejection, string termination, no trailing non-whitespace
- Exact duplicate top-level key rejection
- Required non-empty string `"name"` or `"short_name"`
- Optional `"start_url"`: `/`, `http://`, or `https://` (rejects `javascript:`)
- Optional `"display"` enum: `fullscreen`, `standalone`, `minimal-ui`, `browser`
- Optional `"theme_color"` / `"background_color"`: `#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`
- Optional `"icons"` array of objects with non-empty non-`javascript:` `"src"` and non-empty string `"sizes"`/`"type"`

## Output Header (`s[0..7]`)
`(magic=1464680782 "WMAN", ver=1, err, total=44, passed=44, exp_pass=44, hdr_len=4, flags=16)`

Error codes: `0=OK`, `1=ERR_EMPTY`, `2=ERR_CTRL_BYTE`, `3=ERR_BAD_JSON`, `4=ERR_DUP_TOP_KEY`, `5=ERR_BAD_NAME`, `6=ERR_BAD_START_URL`, `7=ERR_BAD_DISPLAY`, `8=ERR_BAD_COLOR`, `9=ERR_BAD_ICONS`, `10=ERR_BAD_ICON_SRC`, `11=ERR_BAD_ICON_META`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `81306` bytes, SHA-256 `602729f86ed59f1976408302e524ff530d1ee7f855ad5f39ef9c0dce9a57de27`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (13 positive + 31 negative vectors) under `env -i PATH=""`
