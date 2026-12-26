# XMPP XML & SASL Downgrade Guard (`xmpp-sasl-pure-gs`)

Standalone deterministic Pure-GS zero-libc RFC 6120 XMPP XML stream/stanza framing guard, JID validator, and RFC 4422 SASL mechanism downgrade guard.

## Guarantees
- Strict linear `s:ints`, zero recursion, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- **XMPP RFC 6120**: strict `<stream:stream>` / `<message>` / `<presence>` / `<iq>` framing, reject `<!DOCTYPE`, `<!ENTITY` (anti-XXE / billion-laughs), and nested `<?` XML processing instructions, nesting depth cap `<= 8`, control-byte rejection, and balanced-tag verification.
- **JID bounds**: validates `local@domain/resource`, rejects empty JID, control bytes/whitespace, duplicate `@`, empty localpart/domain/resource, leading/trailing dots, and forbidden chars (`< > & ' " :`).
- **SASL RFC 4422**: strict allowlist (`SCRAM-SHA-256`, `SCRAM-SHA-256-PLUS`, `EXTERNAL`), rejects weak downgrade mechanisms (`PLAIN`, `LOGIN`, `CRAM-MD5`, `ANONYMOUS`) when `tls=0`, and validates Base64 alphabet, 4-byte alignment, max length `64`, and `=` padding.
- **ABI**: `region=8192` int32 words (`32768 B`), summary tuple at `s[7936..7943]` (`magic=0x584D5050` `"XMPP"`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xmpp-sasl-pure-gs/xmpp_sasl_pure_gs_gate.gs \
  /tmp/xmpp_sasl_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/xmpp-sasl-pure-gs/SHA256SUMS
```
