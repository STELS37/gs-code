# feed-json-v11-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **JSON Feed v1.1** (`https://jsonfeed.org/version/1.1`).

## Checks Implemented
- Control byte rejection (`0x00..0x1F` except HT/LF/CR, plus DEL `0x7F`)
- Pure JSON object framing: balanced `{}`/`[]`, max depth `16`, trailing-comma rejection, string termination, no trailing non-whitespace
- Exact duplicate top-level key rejection
- Required `"version"` equal to `"https://jsonfeed.org/version/1.1"`
- Required non-empty string `"title"`
- Optional `"home_page_url"` / `"feed_url"` must be `http://` or `https://` strings
- Required `"items"` array of objects, each with unique non-empty string `"id"` and at least one string `"content_text"` or `"content_html"`

## Output Header (`s[0..7]`)
`(magic=1246114097 "JF11", ver=1, err, total=44, passed=44, exp_pass=44, hdr_len=4, flags=16)`

Error codes: `0=OK`, `1=ERR_EMPTY`, `2=ERR_CTRL_BYTE`, `3=ERR_BAD_JSON`, `4=ERR_DUP_TOP_KEY`, `5=ERR_BAD_VERSION`, `6=ERR_BAD_TITLE`, `7=ERR_BAD_URL`, `8=ERR_MISSING_ITEMS`, `9=ERR_BAD_ITEM_ID`, `10=ERR_DUP_ITEM_ID`, `11=ERR_BAD_ITEM_CONTENT`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `90602` bytes, SHA-256 `7fc5626f18bbaacb3dc21c6783807832ed9688448f0ce44768d5f37eb22ac1b1`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (13 positive + 31 negative vectors) under `env -i PATH=""`
