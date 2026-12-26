# dante-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Dante SOCKS server (`sockd.conf`/`danted.conf`) config validator (pivoted from existing `mosdns-yaml-cfg-hdr-pure-gs` and `pdns-recursor-conf-hdr-pure-gs`).

12 allowlisted directives (`logoutput`, `internal`, `external`, `socksmethod`, `clientmethod`, `user.privileged`, `user.unprivileged`, `user.libwrap`, `debug` `0..2`, `timeout.negotiate` `1..300`, `timeout.io` `1..3600`, `resolveprotocol` `udp|tcp|fake`), `#` comments, `LF`/`CRLF`, duplicate rejection via staged pending slot, tab/control-byte/bare-`CR` rejection, 44 deterministic vectors (`MAGIC=0x44414e54`).
