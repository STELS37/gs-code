# opml-outline-xml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **OPML 2.0 XML** (`<opml version="2.0">/<head>/<body>/<outline>`) headers and outline attributes.

## Checks Implemented
- Control byte rejection (`0x00..0x1F` except HT/LF/CR, plus DEL `0x7F`)
- XXE and active-script guard (case-insensitive `<!ENTITY`, `<!DOCTYPE`, `<script`)
- Optional `<?xml ...?>` declaration validation
- Root `<opml version="2.0">` check
- Required `<head>` and `<body>` with at least one `<outline>`
- Non-empty `text="..."` attribute required on every `<outline>`
- Valid `http://` or `https://` `xmlUrl="..."` required when `type="rss"`
- Balanced tag stack validation (max depth `16`)

## Output Header (`s[0..7]`)
`(magic=1330662732 "OPML", ver=1, err, total=44, passed=44, exp_pass=44, hdr_len=4, flags=16)`

Error codes: `0=OK`, `1=ERR_EMPTY`, `2=ERR_CTRL_BYTE`, `3=ERR_XXE_SCRIPT`, `4=ERR_BAD_XMLDECL`, `5=ERR_BAD_ROOT`, `6=ERR_BAD_VERSION`, `7=ERR_MISSING_SECTION`, `8=ERR_BAD_OUTLINE_TEXT`, `9=ERR_BAD_RSS_XMLURL`, `10=ERR_TAG_BALANCE`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `115930` bytes, SHA-256 `340778005177ead9da5dbd42cf99b7b0ee2916bb91760545ade01e41cf70a08f`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (13 positive + 31 negative vectors) under `env -i PATH=""`
