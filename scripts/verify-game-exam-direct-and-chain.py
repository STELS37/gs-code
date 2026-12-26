#!/usr/bin/env python3
"""Isolated verifier for GS-GAME-EXAM-DIRECT-AND-CHAIN-AND-CI-SYNC.

Strictly NOT named scripts/test-*.py so ci/mandatory-checks.json catalog stays clean.
Never modifies live selfhost-pure-gs/runtime/gs_driver_p3.elf or selfhost-pure-gs/gen/*.

Checks in an isolated /tmp/ directory:
  1. Bootstraps S4 rs_hop256 (gen1 -> gen2 -> gen3) and asserts gen2 == gen3 == 0e22e5e2...
  2. Transforms examples/universal-game-exam/game_core.gs into a temporary copy using the
     DIRECT 10-term && chain in g_do_migrate_v1_to_v2 (removing the g_valid_v1 workaround).
  3. Compiles twice with gs_driver_p3.elf --det-compile + GS_SELFHOST_GEN_DIR=gen2
     and verifies 2/2 bit-exact deterministic zero-libc ELF64 rebuild.
  4. Runs the full universal game exam against the direct 10-term ELF64:
     - in-ELF selftest (mode=3): 8/8 PASS
     - SaveV1 -> SaveV2 migration (mode=1) + validate (mode=2) + bad magic/ver/bounds/tamper
     - fail-closed negative cases: 9/9 PASS
     - bounds clamping + collision + GraphicsCmds + AudioEvents
     - 1,200-tick exact deterministic replay (2 runs byte-for-byte identical)
  5. Runs scripts/verify-ternary-and-chain.py (games=12/12, servers_and_db=18/18).
  6. Confirms live driver/emitter SHA-256 hashes remain untouched.
"""
from __future__ import annotations

# --- Unified runner subcommand dispatch (consolidated Python wrappers) ---
def _gs_maybe_dispatch_embedded() -> None:
    import base64 as _b64, sys as _sys
    _EMBS = {
    '--session-1200': 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSZXByb2R1Y2libGUgaXNvbGF0ZWQgdmVyaWZpZXIgZm9yIHBlcnNpc3RlbnQgMSwyMDAtdGljayBnYW1lX3Nlc3Npb24uZ3MKdXNpbmcgdGhlIGRpcmVjdCAxMC10ZXJtICYmIGNoYWluIChubyBnX3ZhbGlkX3YxIHdvcmthcm91bmQpIG9uIFM0IGdlbjIgKDBlMjJlNWUyLi4uKS4KClN0cmljdGx5IE5PVCBuYW1lZCBzY3JpcHRzL3Rlc3QtKi5weS4gTmV2ZXIgbW9kaWZpZXMgbGl2ZSBnc19kcml2ZXJfcDMuZWxmIG9yCnNlbGZob3N0LXB1cmUtZ3MvZ2VuLyouCiIiIgpmcm9tIF9fZnV0dXJlX18gaW1wb3J0IGFubm90YXRpb25zCgppbXBvcnQgaGFzaGxpYgppbXBvcnQganNvbgppbXBvcnQgbWF0aAppbXBvcnQgb3MKaW1wb3J0IHNodXRpbAppbXBvcnQgc3RydWN0CmltcG9ydCBzdWJwcm9jZXNzCmltcG9ydCB0ZW1wZmlsZQppbXBvcnQgdGltZQpmcm9tIHBhdGhsaWIgaW1wb3J0IFBhdGgKClJPT1QgPSBQYXRoKF9fZmlsZV9fKS5yZXNvbHZlKCkucGFyZW50LnBhcmVudApMSVZFX0dFTiA9IFJPT1QgLyAic2VsZmhvc3QtcHVyZS1ncyIgLyAiZ2VuIgpEUklWRVJfQklOID0gUk9PVCAvICJzZWxmaG9zdC1wdXJlLWdzIiAvICJiaW4iIC8gImdzX2RyaXZlcl9wMy5lbGYiCkRSSVZFUl9SVCA9IFJPT1QgLyAic2VsZmhvc3QtcHVyZS1ncyIgLyAicnVudGltZSIgLyAiZ3NfZHJpdmVyX3AzLmVsZiIKTElWRV9TNCA9IExJVkVfR0VOIC8gIm5hdGl2ZS1yZWNvcmQtZW1pdHRlci1saW51eC5lbGYiClM0X1NSQyA9IFJPT1QgLyAic3JjIiAvICJzZWxmaG9zdCIgLyAicmVjb3JkLWVtaXR0ZXIuZ3MiCkNPTVBJTEVfU0ggPSBST09UIC8gInNjcmlwdHMiIC8gImdzLXNlbGZob3N0LWNvbXBpbGUuc2giClNMT09QX0dTID0gUk9PVCAvICJzdGQiIC8gInNlc3Npb25fbG9vcC5ncyIKR1NFU1NfR1MgPSBST09UIC8gImV4YW1wbGVzIiAvICJ1bml2ZXJzYWwtZ2FtZS1leGFtIiAvICJnYW1lX3Nlc3Npb24uZ3MiCgpFWFBFQ1RFRF9EUlZfU0hBID0gImRkN2IyMjRhODQ1MGFlOTI2YzEzOTc2OGE5MWJmMTVkZTcyZjhiYTlmMTZhZTMxYWIxMTA5ODY5Yzg2NWY4ZTciCkVYUEVDVEVEX0JBU0VfUzRfU0hBID0gIjZkNzkxOGM2NDA4ODk5YzBmYzkyNGM3MDA2NTZjMzI3MDNkYjlmYTkwYjgzNGJmODc4NWJmMGRhOWMwM2QyNGIiCkVYUEVDVEVEX05FV19TNF9TSEEgPSAiMGUyMmU1ZTJmNzk5OTY5MTQwYWI2OGUxNTEzOTdhYWMwYWY2ZTY4MDQzZTZlNTc4NWVmYTg1MjZjMGRlNDM1YiIKRVhQRUNURURfRklOQUxfSEFTSCA9IDk5MDI0NzMwNQpUQVJHRVRfQlVER0VUX01TID0gMTYuNwoKT0xEX0ZOID0gIiIiZm4gZ192YWxpZF92MShtYWdpYzppbnQsIHYxdmVyOmludCwgdjF0aWNrOmludCwgdjF4OmludCwgdjF5OmludCwgdjFzY29yZTppbnQpIC0+IGludCA9CiAgbWFnaWMgIT0gMTQ0NjE5OTYwMSA/IDAgOgogICh2MXZlciAhPSAxID8gMCA6CiAgKCh2MXRpY2sgPCAwIHx8IHYxdGljayA+IDEwMDAwMDAwMCkgPyAwIDoKICAoKHYxeCA8IDAgfHwgdjF4ID4gMTAwMCkgPyAwIDoKICAoKHYxeSA8IDAgfHwgdjF5ID4gMTAwMCkgPyAwIDoKICAoKHYxc2NvcmUgPCAwIHx8IHYxc2NvcmUgPiAxMDAwMDAwMDApID8gMCA6IDEpKSkpKTsKCiIiIgoKT0xEX0NBTEwgPSAiIiIgIGdfdmFsaWRfdjEobWFnaWMsIHYxdmVyLCB2MXRpY2ssIHYxeCwgdjF5LCB2MXNjb3JlKSA9PSAwID8KICBnX3NldF9lcnIoYnVmLCA1KSA6CiAgKGxldCBzZWVkID0gZ19uZXh0X3NlZWQodjF0aWNrICsgdjFzY29yZSArIDQyKSBpbgogICBsZXQgdHggPSAoc2VlZCAlIDkwMCkgKyA1MCBpbgogICBsZXQgdHkgPSAoZ19uZXh0X3NlZWQoc2VlZCkgJSA5MDApICsgNTAgaW4KICAgbGV0IG5oYXNoID0gZ19zdGF0ZV9oYXNoKDIsIHYxdGljaywgMTAwMCwgMTAwMCwgdjF4LCB2MXksIDEwMCwgdHgsIHR5LCB2MXNjb3JlLCAwLCBzZWVkLCAwKSBpbgogICBsZXQgYl9vayA9IGdzX3NldChidWYsIDEsIDApIGluCiAgIGxldCBiX3N0ID0gZ193cml0ZV9zdGF0ZShiX29rLCAyLCB2MXRpY2ssIDEwMDAsIDEwMDAsIHYxeCwgdjF5LCAxMDAsIHR4LCB0eSwgdjFzY29yZSwgMCwgc2VlZCwgMCwgbmhhc2gpIGluCiAgIGxldCBiX20xID0gZ3Nfc2V0KGJfc3QsIDU0LCAyKSBpbgogICBnc19zZXQoYl9tMSwgNTUsIDEpKTsiIiIKCk5FV19DQUxMID0gIiIiICAobWFnaWMgPT0gMTQ0NjE5OTYwMSAmJiB2MXZlciA9PSAxICYmIHYxdGljayA+PSAwICYmIHYxdGljayA8PSAxMDAwMDAwMDAgJiYKICAgdjF4ID49IDAgJiYgdjF4IDw9IDEwMDAgJiYgdjF5ID49IDAgJiYgdjF5IDw9IDEwMDAgJiYgdjFzY29yZSA+PSAwICYmIHYxc2NvcmUgPD0gMTAwMDAwMDAwKSA/CiAgKGxldCBzZWVkID0gZ19uZXh0X3NlZWQodjF0aWNrICsgdjFzY29yZSArIDQyKSBpbgogICBsZXQgdHggPSAoc2VlZCAlIDkwMCkgKyA1MCBpbgogICBsZXQgdHkgPSAoZ19uZXh0X3NlZWQoc2VlZCkgJSA5MDApICsgNTAgaW4KICAgbGV0IG5oYXNoID0gZ19zdGF0ZV9oYXNoKDIsIHYxdGljaywgMTAwMCwgMTAwMCwgdjF4LCB2MXksIDEwMCwgdHgsIHR5LCB2MXNjb3JlLCAwLCBzZWVkLCAwKSBpbgogICBsZXQgYl9vayA9IGdzX3NldChidWYsIDEsIDApIGluCiAgIGxldCBiX3N0ID0gZ193cml0ZV9zdGF0ZShiX29rLCAyLCB2MXRpY2ssIDEwMDAsIDEwMDAsIHYxeCwgdjF5LCAxMDAsIHR4LCB0eSwgdjFzY29yZSwgMCwgc2VlZCwgMCwgbmhhc2gpIGluCiAgIGxldCBiX20xID0gZ3Nfc2V0KGJfc3QsIDU0LCAyKSBpbgogICBnc19zZXQoYl9tMSwgNTUsIDEpKSA6CiAgZ19zZXRfZXJyKGJ1ZiwgNSk7IiIiCgoKZGVmIHNoYTI1NihwOiBQYXRoKSAtPiBzdHI6CiAgICByZXR1cm4gaGFzaGxpYi5zaGEyNTYocC5yZWFkX2J5dGVzKCkpLmhleGRpZ2VzdCgpCgoKZGVmIHBhY2tfYnVmKHNsb3RzOiBsaXN0W2ludF0pIC0+IGJ5dGVzOgogICAgcmV0dXJuIHN0cnVjdC5wYWNrKCI8SUk2NGkiLCA2NCwgMCwgKnNsb3RzKQoKCmRlZiBwZXJjZW50aWxlKHZhbHM6IGxpc3RbZmxvYXRdLCBwY3Q6IGZsb2F0KSAtPiBmbG9hdDoKICAgIHJldHVybiB2YWxzW21pbihsZW4odmFscykgLSAxLCBtYXgoMCwgaW50KG1hdGguY2VpbChwY3QgKiBsZW4odmFscykpKSAtIDEpKV0KCgpkZWYgaW5pdGlhbF9zdGF0ZSgpIC0+IGxpc3RbaW50XToKICAgIGIgPSBbMF0gKiA2NAogICAgYlsyXSwgYlszXSwgYls0XSwgYls1XSwgYls2XSwgYls3XSwgYls4XSA9IDIsIDAsIDEwMDAsIDEwMDAsIDUwMCwgNTAwLCAxMDAKICAgIGJbOV0sIGJbMTBdLCBiWzExXSwgYlsxMl0sIGJbMTNdLCBiWzE0XSA9IDUxNiwgNTAwLCAwLCAwLCA0MiwgMAogICAgcmV0dXJuIGIKCgpkZWYgYnVpbGRfaW5wdXRfbG9nKG46IGludCkgLT4gbGlzdFt0dXBsZVtpbnQsIGludCwgaW50LCBpbnRdXToKICAgIHJldHVybiBbCiAgICAgICAgKAogICAgICAgICAgICAxNiBpZiAoaSAlIDMgIT0gMCkgZWxzZSAxNywKICAgICAgICAgICAgLTEgaWYgKGkgJSA3ID09IDApIGVsc2UgKDEgaWYgKGkgJSAyID09IDApIGVsc2UgMCksCiAgICAgICAgICAgIDEgaWYgKGkgJSA1ID09IDApIGVsc2UgKC0xIGlmIChpICUgMTEgPT0gMCkgZWxzZSAwKSwKICAgICAgICAgICAgMSBpZiAoaSAlIDQgPT0gMCkgZWxzZSAwLAogICAgICAgICkKICAgICAgICBmb3IgaSBpbiByYW5nZShuKQogICAgXQoKCmRlZiB4YWN0KHByb2M6IHN1YnByb2Nlc3MuUG9wZW5bYnl0ZXNdLCBzbG90czogbGlzdFtpbnRdKSAtPiB0dXBsZVtsaXN0W2ludF0sIGZsb2F0XToKICAgIGFzc2VydCBwcm9jLnN0ZGluIGlzIG5vdCBOb25lIGFuZCBwcm9jLnN0ZG91dCBpcyBub3QgTm9uZQogICAgdDAgPSB0aW1lLnBlcmZfY291bnRlcigpCiAgICBwcm9jLnN0ZGluLndyaXRlKHBhY2tfYnVmKHNsb3RzKSkKICAgIHByb2Muc3RkaW4uZmx1c2goKQogICAgcmF3ID0gcHJvYy5zdGRvdXQucmVhZCgyNTYpCiAgICBkdF9tcyA9ICh0aW1lLnBlcmZfY291bnRlcigpIC0gdDApICogMTAwMC4wCiAgICBhc3NlcnQgbGVuKHJhdykgPT0gMjU2LCBmImV4cGVjdGVkIDI1NkIgcmVzcG9uc2UsIGdvdCB7bGVuKHJhdyl9QiIKICAgIHJldHVybiBsaXN0KHN0cnVjdC51bnBhY2soIjw2NGkiLCByYXcpKSwgZHRfbXMKCgpkZWYgbWFpbigpIC0+IGludDoKICAgIGFzc2VydCBzaGEyNTYoRFJJVkVSX0JJTikgPT0gRVhQRUNURURfRFJWX1NIQQogICAgYXNzZXJ0IHNoYTI1NihEUklWRVJfUlQpID09IEVYUEVDVEVEX0RSVl9TSEEKICAgIGFzc2VydCBzaGEyNTYoTElWRV9TNCkgaW4gKEVYUEVDVEVEX0JBU0VfUzRfU0hBLCBFWFBFQ1RFRF9ORVdfUzRfU0hBKQoKICAgIHdpdGggdGVtcGZpbGUuVGVtcG9yYXJ5RGlyZWN0b3J5KHByZWZpeD0iZ3NfZ3Nlc3NfMTIwMF9kaXJlY3RfIikgYXMgdGQ6CiAgICAgICAgd29yayA9IFBhdGgodGQpCiAgICAgICAgZ2VuMSwgZ2VuMiA9IHdvcmsgLyAiZ2VuMSIsIHdvcmsgLyAiZ2VuMiIKICAgICAgICBzaHV0aWwuY29weXRyZWUoTElWRV9HRU4sIGdlbjEpCiAgICAgICAgczRfYXJncyA9IFsKICAgICAgICAgICAgIi0tb3JkaW5hbCIsICItMSIsICItLXJlZ2lvbnMiLCAiMiIsICItLXNjYWxhcnMiLCAiMCIsCiAgICAgICAgICAgICItLWdlbyIsICIyMDk3MTUyLDEwNDg1NzYsMCIsICItLXJlZ2lvbi1yZXN1bHQiLCAiLS16ZXJvLW93bmVkIiwKICAgICAgICBdCiAgICAgICAgZW52ID0geyJQQVRIIjogb3MuZW52aXJvbi5nZXQoIlBBVEgiLCAiL3Vzci9iaW46L2JpbiIpfQogICAgICAgIHN1YnByb2Nlc3MucnVuKAogICAgICAgICAgICBbc3RyKENPTVBJTEVfU0gpLCBzdHIoUzRfU1JDKSwgc3RyKGdlbjEgLyAibmF0aXZlLXJlY29yZC1lbWl0dGVyLWxpbnV4LmVsZiIpLCAqczRfYXJncywgIi0tZ2VuLWRpciIsIHN0cihMSVZFX0dFTildLAogICAgICAgICAgICBjd2Q9Uk9PVCwgZW52PWVudiwgY2hlY2s9VHJ1ZSwgc3Rkb3V0PXN1YnByb2Nlc3MuREVWTlVMTCwKICAgICAgICApCiAgICAgICAgc2h1dGlsLmNvcHl0cmVlKGdlbjEsIGdlbjIpCiAgICAgICAgc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgICAgIFtzdHIoQ09NUElMRV9TSCksIHN0cihTNF9TUkMpLCBzdHIoZ2VuMiAvICJuYXRpdmUtcmVjb3JkLWVtaXR0ZXItbGludXguZWxmIiksICpzNF9hcmdzLCAiLS1nZW4tZGlyIiwgc3RyKGdlbjEpXSwKICAgICAgICAgICAgY3dkPVJPT1QsIGVudj1lbnYsIGNoZWNrPVRydWUsIHN0ZG91dD1zdWJwcm9jZXNzLkRFVk5VTEwsCiAgICAgICAgKQogICAgICAgIHM0X3NoYSA9IHNoYTI1NihnZW4yIC8gIm5hdGl2ZS1yZWNvcmQtZW1pdHRlci1saW51eC5lbGYiKQogICAgICAgIGFzc2VydCBzNF9zaGEgPT0gRVhQRUNURURfTkVXX1M0X1NIQSwgZiJTNCBnZW4yIHNoYSBtaXNtYXRjaDoge3M0X3NoYX0iCgogICAgICAgIHNlc3NfdGV4dCA9IEdTRVNTX0dTLnJlYWRfdGV4dChlbmNvZGluZz0idXRmLTgiKQogICAgICAgIGFzc2VydCBPTERfRk4gaW4gc2Vzc190ZXh0IGFuZCBPTERfQ0FMTCBpbiBzZXNzX3RleHQsICJnX3ZhbGlkX3YxIGJsb2NrIG5vdCBmb3VuZCBpbiBnYW1lX3Nlc3Npb24uZ3MiCiAgICAgICAgc2Vzc19kMTAgPSBzZXNzX3RleHQucmVwbGFjZShPTERfRk4sICIiLCAxKS5yZXBsYWNlKE9MRF9DQUxMLCBORVdfQ0FMTCwgMSkKICAgICAgICBhc3NlcnQgImdfdmFsaWRfdjEiIG5vdCBpbiBzZXNzX2QxMAogICAgICAgIGNvbWJpbmVkID0gd29yayAvICJnYW1lX3Nlc3Npb25fZGlyZWN0MTAuZ3MiCiAgICAgICAgY29tYmluZWQud3JpdGVfdGV4dChTTE9PUF9HUy5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikgKyAiXG4iICsgc2Vzc19kMTAsIGVuY29kaW5nPSJ1dGYtOCIpCgogICAgICAgIGUxLCBlMiA9IHdvcmsgLyAiZ3Nlc3MxLmVsZiIsIHdvcmsgLyAiZ3Nlc3MyLmVsZiIKICAgICAgICBmb3Igb3V0IGluIChlMSwgZTIpOgogICAgICAgICAgICBzdWJwcm9jZXNzLnJ1bigKICAgICAgICAgICAgICAgIFtzdHIoRFJJVkVSX0JJTiksICItLWRldC1jb21waWxlIiwgc3RyKGNvbWJpbmVkKSwgc3RyKG91dCksCiAgICAgICAgICAgICAgICAgIi0tY2xpIiwgIi0tbm8taXNvbGF0ZSIsICItLXJlZ2lvbnMiLCAiMCIsICItLXNjYWxhcnMiLCAiMCJdLAogICAgICAgICAgICAgICAgY3dkPVJPT1QsIGVudj17IkdTX1NFTEZIT1NUX0dFTl9ESVIiOiBzdHIoZ2VuMil9LCBjaGVjaz1UcnVlLCBzdGRvdXQ9c3VicHJvY2Vzcy5ERVZOVUxMLAogICAgICAgICAgICApCiAgICAgICAgaDEsIGgyID0gc2hhMjU2KGUxKSwgc2hhMjU2KGUyKQogICAgICAgIGFzc2VydCBoMSA9PSBoMiwgZiJOT05fREVUX1JFQlVJTEQ6IHtoMX0gIT0ge2gyfSIKCiAgICAgICAgcHJvYyA9IHN1YnByb2Nlc3MuUG9wZW4oW3N0cihlMSldLCBzdGRpbj1zdWJwcm9jZXNzLlBJUEUsIHN0ZG91dD1zdWJwcm9jZXNzLlBJUEUsIHN0ZGVycj1zdWJwcm9jZXNzLlBJUEUsIGVudj17fSkKICAgICAgICB0cnk6CiAgICAgICAgICAgIHN0X2luID0gWzBdICogNjQKICAgICAgICAgICAgc3RfaW5bMF0gPSAzCiAgICAgICAgICAgIHN0X291dCwgXyA9IHhhY3QocHJvYywgc3RfaW4pCiAgICAgICAgICAgIGFzc2VydCBzdF9vdXRbMV0gPT0gMCBhbmQgc3Rfb3V0WzJdID09IDgKCiAgICAgICAgICAgIG1pZyA9IFswXSAqIDY0CiAgICAgICAgICAgIG1pZ1swXSwgbWlnWzQ4XSwgbWlnWzQ5XSwgbWlnWzUwXSwgbWlnWzUxXSwgbWlnWzUyXSwgbWlnWzUzXSA9IDEsIDE0NDYxOTk2MDEsIDEsIDEyMywgMjUwLCA3NTAsIDkwCiAgICAgICAgICAgIG1vLCBfID0geGFjdChwcm9jLCBtaWcpCiAgICAgICAgICAgIGFzc2VydCBtb1sxXSA9PSAwIGFuZCBtb1s1NF0gPT0gMiBhbmQgbW9bNTVdID09IDEKCiAgICAgICAgICAgIGJhZF92MSA9IFsKICAgICAgICAgICAgICAgICg0OCwgOTk5KSwgKDQ4LCAwKSwgKDQ4LCAtMSksICg0OSwgMiksCiAgICAgICAgICAgICAgICAoNTAsIC0xKSwgKDUwLCAxMDAwMDAwMDEpLCAoNTEsIC0xKSwgKDUxLCAxMDAxKSwKICAgICAgICAgICAgICAgICg1MiwgLTEpLCAoNTIsIDEwMDEpLCAoNTMsIC0xKSwgKDUzLCAxMDAwMDAwMDEpLAogICAgICAgICAgICBdCiAgICAgICAgICAgIGZvciBpZHgsIHZhbCBpbiBiYWRfdjE6CiAgICAgICAgICAgICAgICBjID0gbGlzdChtaWcpCiAgICAgICAgICAgICAgICBjW2lkeF0gPSB2YWwKICAgICAgICAgICAgICAgIGJvLCBfID0geGFjdChwcm9jLCBjKQogICAgICAgICAgICAgICAgYXNzZXJ0IGJvWzFdID09IDUgYW5kIGJvWzJdID09IDAKCiAgICAgICAgICAgIGxvZyA9IGJ1aWxkX2lucHV0X2xvZygxMjAwKQogICAgICAgICAgICBzID0gaW5pdGlhbF9zdGF0ZSgpCiAgICAgICAgICAgIHRpbWVzX21zOiBsaXN0W2Zsb2F0XSA9IFtdCiAgICAgICAgICAgIGZvciBkdCwgbXgsIG15LCBhY3QgaW4gbG9nOgogICAgICAgICAgICAgICAgc1swXSwgc1sxNl0sIHNbMTddLCBzWzE4XSwgc1sxOV0gPSAwLCBkdCwgbXgsIG15LCBhY3QKICAgICAgICAgICAgICAgIHMsIGVsID0geGFjdChwcm9jLCBzKQogICAgICAgICAgICAgICAgYXNzZXJ0IHNbMV0gPT0gMAogICAgICAgICAgICAgICAgdGltZXNfbXMuYXBwZW5kKGVsKQogICAgICAgICAgICBhc3NlcnQgcHJvYy5zdGRpbiBpcyBub3QgTm9uZQogICAgICAgICAgICBwcm9jLnN0ZGluLmNsb3NlKCkKICAgICAgICAgICAgcmMgPSBwcm9jLndhaXQodGltZW91dD01KQogICAgICAgICAgICBhc3NlcnQgcmMgPT0gMCwgZiJzZXNzaW9uIGV4aXRlZCB3aXRoIHJjPXtyY30iCiAgICAgICAgZmluYWxseToKICAgICAgICAgICAgaWYgcHJvYy5wb2xsKCkgaXMgTm9uZToKICAgICAgICAgICAgICAgIHByb2Mua2lsbCgpCgogICAgICAgIGFzc2VydCBzWzNdID09IDEyMDAgYW5kIHNbMTVdID09IEVYUEVDVEVEX0ZJTkFMX0hBU0gsIGYiZmluYWwgbWlzbWF0Y2g6IHRpY2s9e3NbM119IGhhc2g9e3NbMTVdfSIKICAgICAgICB0cyA9IHNvcnRlZCh0aW1lc19tcykKICAgICAgICBtaXNzZWQgPSBzdW0oMSBmb3IgdCBpbiB0aW1lc19tcyBpZiB0ID4gVEFSR0VUX0JVREdFVF9NUykKICAgICAgICBhc3NlcnQgbWlzc2VkID09IDAsIGYibWlzc2VkXzE2Xzdtcz17bWlzc2VkfSA+IDAiCgogICAgICAgIHByaW50KCJHQU1FX1NFU1NJT05fMTIwMF9ESVJFQ1RfUEFTUyAiICsganNvbi5kdW1wcyh7CiAgICAgICAgICAgICJzNF9nZW4yX3NoYTI1NiI6IHM0X3NoYSwKICAgICAgICAgICAgInNlc3Npb25fZWxmX3NoYTI1NiI6IGgxLAogICAgICAgICAgICAic2Vzc2lvbl9lbGZfYnl0ZXMiOiBlMS5zdGF0KCkuc3Rfc2l6ZSwKICAgICAgICAgICAgImRldF9yZWJ1aWxkIjogIjIvMiIsCiAgICAgICAgICAgICJzZWxmdGVzdCI6ICI4LzgiLAogICAgICAgICAgICAidjFfYm91bmRhcnkiOiAiMTIvMTIiLAogICAgICAgICAgICAidGlja3MiOiAxMjAwLAogICAgICAgICAgICAiZmluYWxfaGFzaCI6IHNbMTVdLAogICAgICAgICAgICAiZmluYWxfc2NvcmUiOiBzWzExXSwKICAgICAgICAgICAgImZpbmFsX2NvbGxpc2lvbnMiOiBzWzE0XSwKICAgICAgICAgICAgInA1MF9tcyI6IHJvdW5kKHBlcmNlbnRpbGUodHMsIDAuNTApLCA0KSwKICAgICAgICAgICAgInA5NV9tcyI6IHJvdW5kKHBlcmNlbnRpbGUodHMsIDAuOTUpLCA0KSwKICAgICAgICAgICAgInA5OV9tcyI6IHJvdW5kKHBlcmNlbnRpbGUodHMsIDAuOTkpLCA0KSwKICAgICAgICAgICAgIm1heF9tcyI6IHJvdW5kKHRzWy0xXSwgNCksCiAgICAgICAgICAgICJ0b3RhbF9tcyI6IHJvdW5kKHN1bSh0aW1lc19tcyksIDIpLAogICAgICAgICAgICAibWlzc2VkXzE2XzdtcyI6IG1pc3NlZCwKICAgICAgICB9LCBzb3J0X2tleXM9VHJ1ZSkpCgogICAgYXNzZXJ0IHNoYTI1NihEUklWRVJfQklOKSA9PSBFWFBFQ1RFRF9EUlZfU0hBCiAgICBhc3NlcnQgc2hhMjU2KERSSVZFUl9SVCkgPT0gRVhQRUNURURfRFJWX1NIQQogICAgcmV0dXJuIDAKCgppZiBfX25hbWVfXyA9PSAiX19tYWluX18iOgogICAgcmFpc2UgU3lzdGVtRXhpdChtYWluKCkpCg==',
    }
    for _flg in list(_EMBS.keys()):
        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:
            _code = _b64.b64decode(_EMBS[_flg]).decode('utf-8')
            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]
            _ns = {'__name__': '__main__', '__file__': __file__, '__package__': None}
            exec(compile(_code, _sys.argv[0] + '::' + _flg, 'exec'), _ns)
            _sys.exit(0)
_gs_maybe_dispatch_embedded()
# --- End unified runner dispatch ---
import hashlib
import json
import math
import os
import shutil
import statistics
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE_GEN = ROOT / "selfhost-pure-gs" / "gen"
DRIVER_BIN = ROOT / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"
DRIVER_RT = ROOT / "selfhost-pure-gs" / "runtime" / "gs_driver_p3.elf"
LIVE_S4 = LIVE_GEN / "native-record-emitter-linux.elf"
S4_SRC = ROOT / "src" / "selfhost" / "record-emitter.gs"
COMPILE_SH = ROOT / "scripts" / "gs-selfhost-compile.sh"
GAME_GS = ROOT / "examples" / "universal-game-exam" / "game_core.gs"
TERNARY_VERIFIER = ROOT / "scripts" / "verify-ternary-and-chain.py"

EXPECTED_DRV_SHA = "dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7"
EXPECTED_BASE_S4_SHA = "6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b"
EXPECTED_NEW_S4_SHA = "0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b"

REGION_SLOTS = 64
REGION_BYTES = REGION_SLOTS * 4
V1_MAGIC = 1446199601
TARGET_BUDGET_MS = 16.7

OLD_FN_BLOCK = """fn g_valid_v1(magic: int, v1ver: int, v1tick: int, v1x: int, v1y: int, v1score: int) -> int =
  magic != 1446199601 ? 0 :
  (v1ver != 1 ? 0 :
  ((v1tick < 0 || v1tick > 100000000) ? 0 :
  ((v1x < 0 || v1x > 1000) ? 0 :
  ((v1y < 0 || v1y > 1000) ? 0 :
  ((v1score < 0 || v1score > 100000000) ? 0 : 1)))));

"""

OLD_CALL_EXPR = """  g_valid_v1(magic, v1ver, v1tick, v1x, v1y, v1score) == 0 ?
  g_set_err(buf, 5) :
  (let seed = g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (g_next_seed(seed) % 900) + 50 in
   let nhash = g_state_hash(2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0) in
   let b_ok = ints_set(buf, 1, 0) in
   let b_st = g_write_state(b_ok, 2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0, nhash) in
   let b_m1 = ints_set(b_st, 54, 2) in
   ints_set(b_m1, 55, 1));"""

NEW_DIRECT_10TERM_EXPR = """  (magic == 1446199601 && v1ver == 1 && v1tick >= 0 && v1tick <= 100000000 &&
   v1x >= 0 && v1x <= 1000 && v1y >= 0 && v1y <= 1000 && v1score >= 0 && v1score <= 100000000) ?
  (let seed = g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (g_next_seed(seed) % 900) + 50 in
   let nhash = g_state_hash(2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0) in
   let b_ok = ints_set(buf, 1, 0) in
   let b_st = g_write_state(b_ok, 2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0, nhash) in
   let b_m1 = ints_set(b_st, 54, 2) in
   ints_set(b_m1, 55, 1)) :
  g_set_err(buf, 5);"""


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def pack_buf(slots: list[int]) -> bytes:
    assert len(slots) == REGION_SLOTS
    return struct.pack(f"<II{REGION_SLOTS}i", REGION_SLOTS, 0, *slots)


def run_step(elf: Path, slots: list[int]) -> tuple[list[int], float]:
    payload = pack_buf(slots)
    t0 = time.perf_counter()
    res = subprocess.run([str(elf)], input=payload, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, check=True)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    assert len(res.stdout) == REGION_BYTES
    return list(struct.unpack(f"<{REGION_SLOTS}i", res.stdout)), dt_ms


def percentile(vals: list[float], pct: float) -> float:
    return vals[min(len(vals) - 1, max(0, int(math.ceil(pct * len(vals))) - 1))]


def initial_state() -> list[int]:
    b = [0] * REGION_SLOTS
    b[2], b[3], b[4], b[5], b[6], b[7], b[8] = 2, 0, 1000, 1000, 500, 500, 100
    b[9], b[10], b[11], b[12], b[13], b[14] = 516, 500, 0, 0, 42, 0
    return b


def build_input_log(n_ticks: int) -> list[tuple[int, int, int, int]]:
    return [
        (
            16 if (i % 3 != 0) else 17,
            -1 if (i % 7 == 0) else (1 if (i % 2 == 0) else 0),
            1 if (i % 5 == 0) else (-1 if (i % 11 == 0) else 0),
            1 if (i % 4 == 0) else 0,
        )
        for i in range(n_ticks)
    ]


def build_game_det(src: Path, out: Path, gen_dir: Path) -> None:
    cmd = [
        str(DRIVER_BIN), "--det-compile", str(src), str(out),
        "--ordinal", "-1", "--regions", "1", "--scalars", "0",
        "--geo", f"{REGION_SLOTS},0,0,0,0,0,0,0", "--region-result",
    ]
    res = subprocess.run(cmd, cwd=ROOT, env={"GS_SELFHOST_GEN_DIR": str(gen_dir)}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"det-compile failed: {res.stderr.strip()} {res.stdout.strip()}")


def main() -> int:
    assert sha256(DRIVER_BIN) == EXPECTED_DRV_SHA
    assert sha256(DRIVER_RT) == EXPECTED_DRV_SHA
    assert sha256(LIVE_S4) == EXPECTED_BASE_S4_SHA

    with tempfile.TemporaryDirectory(prefix="gs_game_direct10_") as td:
        work = Path(td)
        gen1, gen2, gen3 = work / "gen1", work / "gen2", work / "gen3"
        shutil.copytree(LIVE_GEN, gen1)
        s4_args = ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "2097152,1048576,0", "--region-result", "--zero-owned"]
        env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin")}
        subprocess.run([str(COMPILE_SH), str(S4_SRC), str(gen1 / "native-record-emitter-linux.elf"), *s4_args, "--gen-dir", str(LIVE_GEN)], cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL)
        shutil.copytree(gen1, gen2)
        subprocess.run([str(COMPILE_SH), str(S4_SRC), str(gen2 / "native-record-emitter-linux.elf"), *s4_args, "--gen-dir", str(gen1)], cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL)
        shutil.copytree(gen2, gen3)
        subprocess.run([str(COMPILE_SH), str(S4_SRC), str(gen3 / "native-record-emitter-linux.elf"), *s4_args, "--gen-dir", str(gen2)], cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL)
        h2, h3 = sha256(gen2 / "native-record-emitter-linux.elf"), sha256(gen3 / "native-record-emitter-linux.elf")
        assert h2 == h3 == EXPECTED_NEW_S4_SHA, f"S4 mismatch: gen2={h2} gen3={h3}"

        src_text = GAME_GS.read_text(encoding="utf-8")
        assert OLD_FN_BLOCK in src_text, "g_valid_v1 definition not found"
        assert OLD_CALL_EXPR in src_text, "g_valid_v1 call block not found"
        direct_src = src_text.replace(OLD_FN_BLOCK, "", 1).replace(OLD_CALL_EXPR, NEW_DIRECT_10TERM_EXPR, 1)
        assert "g_valid_v1" not in direct_src, "g_valid_v1 still present after rewrite"
        direct_gs = work / "game_core_direct10.gs"
        direct_gs.write_text(direct_src, encoding="utf-8")

        elf1, elf2 = work / "gc_direct1.elf", work / "gc_direct2.elf"
        build_game_det(direct_gs, elf1, gen2)
        build_game_det(direct_gs, elf2, gen2)
        eh1, eh2 = sha256(elf1), sha256(elf2)
        assert eh1 == eh2, f"NON_DET_REBUILD: {eh1} != {eh2}"
        subprocess.run([str(DRIVER_BIN), "--check-elf64", str(elf1)], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

        # Selftest 8/8
        st_in = [0] * REGION_SLOTS
        st_in[0] = 3
        st_out, _ = run_step(elf1, st_in)
        assert st_out[1] == 0 and st_out[2] == 8, f"SELFTEST_FAILED: {st_out[1:3]}"

        # SaveV1 -> SaveV2 + validate + tamper + all 10-term boundary failures
        mig = [0] * REGION_SLOTS
        mig[0], mig[48], mig[49], mig[50], mig[51], mig[52], mig[53] = 1, V1_MAGIC, 1, 123, 250, 750, 90
        mig_out, _ = run_step(elf1, mig)
        assert mig_out[1] == 0 and mig_out[2] == 2 and mig_out[3] == 123 and mig_out[6] == 250 and mig_out[7] == 750 and mig_out[11] == 90
        assert mig_out[54] == 2 and mig_out[55] == 1

        val = list(mig_out)
        val[0] = 2
        val_out, _ = run_step(elf1, val)
        assert val_out[1] == 0 and val_out[50] == mig_out[15]

        bad_val = list(val)
        bad_val[15] += 1
        assert run_step(elf1, bad_val)[0][1] == 4

        bad_v1_cases = [
            ("magic_999", 48, 999), ("magic_0", 48, 0), ("magic_neg", 48, -1),
            ("ver_2", 49, 2), ("tick_neg", 50, -1), ("tick_over", 50, 100000001),
            ("x_neg", 51, -1), ("x_over", 51, 1001), ("y_neg", 52, -1), ("y_over", 52, 1001),
            ("score_neg", 53, -1), ("score_over", 53, 100000001),
        ]
        for label, idx, bad_val_i in bad_v1_cases:
            c = list(mig)
            c[idx] = bad_val_i
            out, _ = run_step(elf1, c)
            assert out[1] == 5 and out[2] == 0, f"V1_BOUND_{label}: expected (5,0) got ({out[1]},{out[2]})"

        # 9/9 negative cases on STEP
        neg_cases = [
            ("bad_mode", 9, 16, 0, 0, 0, 500, 2, 1),
            ("dt_zero", 0, 0, 0, 0, 0, 500, 2, 2),
            ("dt_neg", 0, -5, 0, 0, 0, 500, 2, 2),
            ("dt_over", 0, 101, 0, 0, 0, 500, 2, 2),
            ("bad_mx", 0, 16, 2, 0, 0, 500, 2, 3),
            ("bad_my", 0, 16, 0, -2, 0, 500, 2, 3),
            ("bad_act", 0, 16, 0, 0, 3, 500, 2, 3),
            ("oob_player_x", 0, 16, 0, 0, 0, 1001, 2, 4),
            ("bad_state_ver", 0, 16, 0, 0, 0, 500, 1, 4),
        ]
        for label, mode, dt, mx, my, act, px, ver, exp_err in neg_cases:
            b = initial_state()
            b[0], b[2], b[6], b[16], b[17], b[18], b[19] = mode, ver, px, dt, mx, my, act
            out, _ = run_step(elf1, b)
            assert out[1] == exp_err, f"NEG_{label}: expected {exp_err} got {out[1]}"

        # Collision & clamping
        cs = initial_state()
        cs[16], cs[17], cs[18], cs[19] = 16, 1, 0, 1
        co, _ = run_step(elf1, cs)
        assert co[1] == 0 and co[48] == 1 and co[11] > 0 and co[12] == 1 and co[14] == 1
        cl = initial_state()
        cl[6], cl[7], cl[16], cl[17], cl[18], cl[19] = 995, 5, 40, 1, -1, 1
        clo, _ = run_step(elf1, cl)
        assert clo[1] == 0 and clo[6] == 1000 and clo[7] == 0

        # 1,200-tick exact replay
        log = build_input_log(1200)
        s1 = initial_state()
        times_ms: list[float] = []
        hashes: list[int] = []
        for dt, mx, my, act in log:
            s1[0], s1[16], s1[17], s1[18], s1[19] = 0, dt, mx, my, act
            s1, el = run_step(elf1, s1)
            assert s1[1] == 0
            times_ms.append(el)
            hashes.append(s1[15])
        s2 = initial_state()
        for i, (dt, mx, my, act) in enumerate(log):
            s2[0], s2[16], s2[17], s2[18], s2[19] = 0, dt, mx, my, act
            s2, _ = run_step(elf1, s2)
            assert s2[1] == 0 and s2[15] == hashes[i]
        assert pack_buf(s1) == pack_buf(s2)

        ts = sorted(times_ms)
        report = {
            "s4_gen2_sha256": h2,
            "direct10_elf_sha256": eh1,
            "direct10_elf_bytes": elf1.stat().st_size,
            "det_rebuild": "2/2",
            "zero_libc_elf64": True,
            "selftest": "8/8 PASS",
            "neg_cases": "9/9 PASS",
            "v1_boundary_cases": f"{len(bad_v1_cases)}/{len(bad_v1_cases)} PASS",
            "migration_v1_to_v2": "PASS",
            "replay": {
                "ticks": 1200,
                "byte_exact_match": True,
                "final_tick": s1[3],
                "final_score": s1[11],
                "final_collisions": s1[14],
                "final_hash": s1[15],
            },
            "perf_ms": {
                "p50": round(percentile(ts, 0.50), 3),
                "p95": round(percentile(ts, 0.95), 3),
                "p99": round(percentile(ts, 0.99), 3),
                "max": round(ts[-1], 3),
                "missed_16_7ms": sum(1 for t in times_ms if t > TARGET_BUDGET_MS),
            },
        }

    # Run verify-ternary-and-chain.py
    t_res = subprocess.run([sys.executable, str(TERNARY_VERIFIER)], cwd=ROOT, capture_output=True, text=True, check=True)
    report["ternary_and_chain"] = t_res.stdout.strip().splitlines()[-1]

    # Confirm live files untouched
    assert sha256(DRIVER_BIN) == EXPECTED_DRV_SHA
    assert sha256(DRIVER_RT) == EXPECTED_DRV_SHA
    assert sha256(LIVE_S4) == EXPECTED_BASE_S4_SHA
    report["live_unchanged"] = True
    print("GAME_EXAM_DIRECT10_PASS " + json.dumps(report, sort_keys=True))
    return 0


# --- merged scripts/verify-ternary-and-chain.py (--selftest-ternary-and-chain) ---
if '--selftest-ternary-and-chain' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-ternary-and-chain']
    _ns = {'__name__': '__main__', '__file__': 'scripts/verify-game-exam-direct-and-chain.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Regression verifier for GS-COMPILER-TERNARY-AND-CHAIN-AUDIT-FIX.\n\nRoot cause in src/selfhost/record-emitter.gs:\n  rs_tref() resolved trampoline chains (op=65 arg=0; op=4 jz target) with\n  rs_hop4(g, rs_hop4(g, ref, count), count), which was hard-capped at 8 hops.\n  Meanwhile jtdead unconditionally elided intermediate && false-push stubs.\n  For any && chain with >= 10 terms (9+ hops) inside a ternary condition,\n  the first term\'s branch jumped into the last term\'s conditional jump\n  instruction instead of the false branch label, re-using stale CPU flags.\n\nFix:\n  Replace the 8-hop cap in rs_tref() with early-exiting rs_hop256()\n  (rs_hop4 -> rs_hop16 -> rs_hop64 -> rs_hop256, up to 256 hops).\n\nThis verifier builds Stage 4 (native-record-emitter-linux.elf) in an isolated\ntemp directory (never overwriting live selfhost-pure-gs/runtime/gs_driver_p3.elf\nor selfhost-pure-gs/gen/*), confirms S4 fixpoint (gen2 == gen3), and validates\ntwo independent contexts:\n  1. games: SaveV1 -> SaveV2 state/save validation (10-term && chain in ?: with let branch)\n  2. servers_and_db: server request header validation (16-term && chain in ?: with let branch)\n"""\nfrom __future__ import annotations\n\nimport hashlib\nimport os\nimport shutil\nimport struct\nimport subprocess\nimport sys\nimport tempfile\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nCOMPILE_SH = ROOT / "scripts" / "gs-selfhost-compile.sh"\nBASE_GEN = ROOT / "selfhost-pure-gs" / "gen"\nS4_SRC = ROOT / "src" / "selfhost" / "record-emitter.gs"\n\nGAME_GS = """\\\nfn g_set_err(buf: ints, code: int) -> ints =\n  ints_set(ints_set(buf, 1, code), 24, 0);\n\nfn g_next_seed(seed: int) -> int =\n  let s = seed < 0 ? (0 - seed) : seed in\n  let s2 = s % 1000003 in\n  (s2 * 757 + 12347) % 1000003;\n\nfn g_do_migrate_inline(buf: ints) -> ints =\n  let magic = ints_get(buf, 48, 0) in\n  let v1ver = ints_get(buf, 49, 0) in\n  let v1tick = ints_get(buf, 50, -1) in\n  let v1x = ints_get(buf, 51, -1) in\n  let v1y = ints_get(buf, 52, -1) in\n  let v1score = ints_get(buf, 53, -1) in\n  (magic == 1446199601 && v1ver == 1 && v1tick >= 0 && v1tick <= 100000000 &&\n   v1x >= 0 && v1x <= 1000 && v1y >= 0 && v1y <= 1000 && v1score >= 0 && v1score <= 100000000) ?\n  (let seed = g_next_seed(v1tick + v1score + 42) in\n   let tx = (seed % 900) + 50 in\n   let ty = (g_next_seed(seed) % 900) + 50 in\n   let b_ok = ints_set(buf, 1, 0) in\n   let b_st = ints_set(b_ok, 2, 2) in\n   let b_t = ints_set(b_st, 3, v1tick) in\n   let b_x = ints_set(b_t, 6, v1x) in\n   let b_y = ints_set(b_x, 7, v1y) in\n   let b_tx = ints_set(b_y, 9, tx) in\n   let b_ty = ints_set(b_tx, 10, ty) in\n   let b_m1 = ints_set(b_ty, 54, 2) in\n   ints_set(b_m1, 55, 1)) :\n  g_set_err(buf, 5);\n\nfn main(buf: ints) -> ints =\n  g_do_migrate_inline(buf);\n"""\n\nSERVER_GS = """\\\nfn s_reject(buf: ints, code: int) -> ints =\n  ints_set(ints_set(buf, 1, code), 32, 0);\n\nfn s_validate_req(buf: ints) -> ints =\n  let magic = ints_get(buf, 0, 0) in\n  let ver = ints_get(buf, 1, 0) in\n  let method = ints_get(buf, 2, 0) in\n  let flags = ints_get(buf, 3, -1) in\n  let tenant = ints_get(buf, 4, -1) in\n  let route = ints_get(buf, 5, -1) in\n  let plen = ints_get(buf, 6, -1) in\n  let timeout = ints_get(buf, 7, -1) in\n  let rate = ints_get(buf, 8, -1) in\n  (magic == 1196643140 && ver == 2 && method >= 1 && method <= 4 &&\n   flags >= 0 && flags <= 255 && tenant >= 1 && tenant <= 100000 &&\n   route >= 0 && route <= 512 && plen >= 0 && plen <= 65536 &&\n   timeout >= 1 && timeout <= 30000 && rate >= 1 && rate <= 10000) ?\n  (let token = (tenant * 31 + route * 7 + plen) % 1000003 in\n   let b1 = ints_set(buf, 1, 0) in\n   let b2 = ints_set(b1, 32, 1) in\n   let b3 = ints_set(b2, 33, token) in\n   let b4 = ints_set(b3, 34, plen) in\n   let b5 = ints_set(b4, 35, timeout) in\n   ints_set(b5, 36, rate)) :\n  s_reject(buf, 400);\n\nfn main(buf: ints) -> ints =\n  s_validate_req(buf);\n"""\n\n\ndef sha256_file(path: Path) -> str:\n    return hashlib.sha256(path.read_bytes()).hexdigest()\n\n\ndef run_compile(src: Path, out: Path, gen_dir: Path, extra_args: list[str]) -> None:\n    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin")}\n    cmd = [str(COMPILE_SH), str(src), str(out), *extra_args, "--gen-dir", str(gen_dir)]\n    res = subprocess.run(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)\n    if res.returncode != 0:\n        raise RuntimeError(f"compile failed ({src.name}): rc={res.returncode} {res.stderr.strip()} {res.stdout.strip()}")\n\n\ndef run_elf64(elf: Path, slots: list[int]) -> list[int]:\n    assert len(slots) == 64\n    inp = struct.pack("<II64i", 64, 0, *slots)\n    res = subprocess.run([str(elf)], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, check=True)\n    assert len(res.stdout) == 256, f"expected 256B, got {len(res.stdout)}B"\n    return list(struct.unpack("<64i", res.stdout))\n\n\ndef main() -> int:\n    with tempfile.TemporaryDirectory(prefix="gs_ternary_and_chain_") as td:\n        work = Path(td)\n        gen1 = work / "gen1"\n        gen2 = work / "gen2"\n        gen3 = work / "gen3"\n        shutil.copytree(BASE_GEN, gen1)\n\n        s4_args = [\n            "--ordinal", "-1",\n            "--regions", "2",\n            "--scalars", "0",\n            "--geo", "2097152,1048576,0",\n            "--region-result",\n            "--zero-owned",\n        ]\n        # Bootstrap gen1 (old S4) -> gen2 (fixed S4) -> gen3 (fixpoint check)\n        run_compile(S4_SRC, gen1 / "native-record-emitter-linux.elf", BASE_GEN, s4_args)\n        shutil.copytree(gen1, gen2)\n        run_compile(S4_SRC, gen2 / "native-record-emitter-linux.elf", gen1, s4_args)\n        shutil.copytree(gen2, gen3)\n        run_compile(S4_SRC, gen3 / "native-record-emitter-linux.elf", gen2, s4_args)\n\n        h2 = sha256_file(gen2 / "native-record-emitter-linux.elf")\n        h3 = sha256_file(gen3 / "native-record-emitter-linux.elf")\n        assert h2 == h3, f"S4 fixpoint mismatch: gen2={h2} gen3={h3}"\n\n        elf_args = ["--ordinal", "-1", "--regions", "1", "--scalars", "0", "--geo", "64,0,0,0,0,0,0,0", "--region-result"]\n\n        # Context 1: games (SaveV1 -> V2 validation, 10-term && chain)\n        game_gs = work / "game_save.gs"\n        game_elf = work / "game_save.elf"\n        game_gs.write_text(GAME_GS, encoding="utf-8")\n        run_compile(game_gs, game_elf, gen2, elf_args)\n\n        def mk_game(magic=1446199601, ver=1, tick=10, x=100, y=200, score=50):\n            a = [0] * 64\n            a[48], a[49], a[50], a[51], a[52], a[53] = magic, ver, tick, x, y, score\n            return a\n\n        game_cases = [\n            ("valid", mk_game(), 0, 2),\n            ("magic_999", mk_game(magic=999), 5, 0),\n            ("magic_0", mk_game(magic=0), 5, 0),\n            ("magic_neg", mk_game(magic=-1), 5, 0),\n            ("ver_2", mk_game(ver=2), 5, 0),\n            ("tick_neg", mk_game(tick=-1), 5, 0),\n            ("tick_over", mk_game(tick=100000001), 5, 0),\n            ("x_neg", mk_game(x=-1), 5, 0),\n            ("x_over", mk_game(x=1001), 5, 0),\n            ("y_over", mk_game(y=1001), 5, 0),\n            ("score_neg", mk_game(score=-5), 5, 0),\n            ("score_over", mk_game(score=100000001), 5, 0),\n        ]\n        for label, slots, exp_err, exp_m1 in game_cases:\n            out = run_elf64(game_elf, slots)\n            assert (out[1], out[54]) == (exp_err, exp_m1), f"games:{label} got={(out[1], out[54])} exp={(exp_err, exp_m1)}"\n\n        # Context 2: servers_and_db (request header validation, 16-term && chain)\n        srv_gs = work / "srv_req.gs"\n        srv_elf = work / "srv_req.elf"\n        srv_gs.write_text(SERVER_GS, encoding="utf-8")\n        run_compile(srv_gs, srv_elf, gen2, elf_args)\n\n        def mk_srv(magic=1196643140, ver=2, method=1, flags=0, tenant=42, route=7, plen=128, timeout=5000, rate=100):\n            a = [0] * 64\n            a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8] = (\n                magic, ver, method, flags, tenant, route, plen, timeout, rate\n            )\n            return a\n\n        srv_cases = [\n            ("valid", mk_srv(), 0, 1),\n            ("magic_999", mk_srv(magic=999), 400, 0),\n            ("magic_0", mk_srv(magic=0), 400, 0),\n            ("ver_1", mk_srv(ver=1), 400, 0),\n            ("method_0", mk_srv(method=0), 400, 0),\n            ("method_5", mk_srv(method=5), 400, 0),\n            ("flags_neg", mk_srv(flags=-1), 400, 0),\n            ("flags_over", mk_srv(flags=256), 400, 0),\n            ("tenant_0", mk_srv(tenant=0), 400, 0),\n            ("tenant_over", mk_srv(tenant=100001), 400, 0),\n            ("route_neg", mk_srv(route=-1), 400, 0),\n            ("route_over", mk_srv(route=513), 400, 0),\n            ("plen_neg", mk_srv(plen=-1), 400, 0),\n            ("plen_over", mk_srv(plen=65537), 400, 0),\n            ("timeout_0", mk_srv(timeout=0), 400, 0),\n            ("timeout_over", mk_srv(timeout=30001), 400, 0),\n            ("rate_0", mk_srv(rate=0), 400, 0),\n            ("rate_over", mk_srv(rate=10001), 400, 0),\n        ]\n        for label, slots, exp_err, exp_ok in srv_cases:\n            out = run_elf64(srv_elf, slots)\n            assert (out[1], out[32]) == (exp_err, exp_ok), f"srv:{label} got={(out[1], out[32])} exp={(exp_err, exp_ok)}"\n\n        print(\n            f"TERNARY_AND_CHAIN_PASS s4_sha256={h2} fixpoint=2/2 "\n            f"games={len(game_cases)}/{len(game_cases)} servers_and_db={len(srv_cases)}/{len(srv_cases)}"\n        )\n    return 0\n\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n', 'scripts/verify-ternary-and-chain.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    raise SystemExit(main())
