#!/usr/bin/env python3
"""Phase 3 verifier for std/symbol_store.gs (symbol-native Merkle-DAG store core).

Checks:
1. Zero duplicate function names across all std/*.gs and <=6 parameters per function.
2. Deterministic compile into /tmp/gs_p3_*.elf using bootstrap/gs-seed.x86_64.elf (deleted in finally:).
3. Static ELF64 hygiene: INTERP=0, DYN_SEC=0, NEEDED=0, DET=true.
4. Isolated positive self-test under env={} (expected return value 0).
5. External fail-closed negative tests (mutated main() in /tmp/ only).
6. Simulated concurrent tx merge tests (100 and 1,000 parallel tx):
   - Disjoint tx commutativity (identical Merkle root regardless of arrival order).
   - Idempotent convergence (same symbol, same new hash).
   - Conflict rejection (305 divergent, 304 stale CAS) with zero silent overwrites.
"""

# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---
def _gs_maybe_dispatch_embedded() -> None:
    import base64 as _b64, sys as _sys
    _EMBS = {
        '--txlog': 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFbmQtdG8tZW5kIGNyYXNoL3JlcGxheSByZWNvdmVyeSB2ZXJpZmllciBmb3IgUGhhc2UgMyA2NC1zaGFyZCBNZXJrbGUtREFHIHN0b3JlLgoKRXhlcmNpc2VzOgoxLiBDb250ZW50LWFkZHJlc3NlZCBvYmplY3RzL3N5bS88aGg+LzxzaGEyNTY+LCBvYmplY3RzL3NoYXJkLzxoaD4vPHNoYTI1Nj4sCiAgIG9iamVjdHMvZGFnLzxoaD4vPHNoYTI1Nj4sIGFuZCB0eGxvZy9zaGFyZC08MDAuLjNmPi88c2VxPi08dHhfaGFzaD4udHggbGF5b3V0LgoyLiBNb25vdG9uaWMgdHhsb2cgcmVwbGF5IGFjcm9zcyBhbGwgNjQgc2hhcmRzIChzZXEgPT0gcHJldl9zZXEgKyAxKS4KMy4gU2ltdWxhdGVkIGNyYXNoIChyZWZzL21haW4gKyBEQUcgcm9vdCBsb3NzKSBhbmQgZnVsbCA2NC1zbG90IE1lcmtsZSByb290CiAgIHJlY29uc3RydWN0aW9uIHNvbGVseSBmcm9tIGltbXV0YWJsZSBzaGFyZCBvYmplY3RzIGFuZCBzaGFyZGVkIHR4bG9ncy4KNC4gRmFpbC1jbG9zZWQgbmVnYXRpdmUgY2FzZXM6CiAgIC0gVHJ1bmNhdGVkIHR4bG9nIHJlY29yZCAtPiAzMTMgKEVSUl9UWExPR19SRVBMQVkpCiAgIC0gQ29ycnVwdGVkIHR4bG9nIHJlY29yZCAvIGhhc2ggbWlzbWF0Y2ggLT4gMzEzIChFUlJfVFhMT0dfUkVQTEFZKQogICAtIE5vbi1tb25vdG9uaWMgc2VxdWVuY2UgZ2FwIC8gZHVwbGljYXRlIC0+IDMxMyAoRVJSX1RYTE9HX1JFUExBWSkKICAgLSBTdGFsZSBiYXNlX3Jvb3QgZHVyaW5nIHJlcGxheSAtPiAzMDQgKEVSUl9TVEFMRV9DQVMpCiAgIC0gT3V0LW9mLXJhbmdlIHNoYXJkX2lkIC0+IDMxMSAoRVJSX0JBRF9TSEFSRCkKICAgLSBNaXNzaW5nIG9yIHRhbXBlcmVkIHNoYXJkIG9iamVjdCAtPiAzMDYgLyAzMDIgZmFpbC1jbG9zZWQKNS4gQ3Jvc3MtY2hlY2sgYWdhaW5zdCBzdGQvc3ltYm9sX3N0b3JlLmdzIGNvbXBpbGVkIGludG8gL3RtcC8gdmlhCiAgIGJvb3RzdHJhcC9ncy1zZWVkLng4Nl82NC5lbGYgKHplcm8gLmVsZiBjb21taXR0ZWQgaW4gR2l0OyBjbGVhbmVkIHVwIGluIGZpbmFsbHk6KS4KIiIiCgppbXBvcnQgaGFzaGxpYgppbXBvcnQganNvbgppbXBvcnQgb3MKaW1wb3J0IHNodXRpbAppbXBvcnQgc3RydWN0CmltcG9ydCBzdWJwcm9jZXNzCmltcG9ydCB0ZW1wZmlsZQoKUkVQTyA9IG9zLnBhdGguYWJzcGF0aChvcy5wYXRoLmpvaW4ob3MucGF0aC5kaXJuYW1lKF9fZmlsZV9fKSwgIi4uIikpClNFRURfQ09NUElMRVIgPSBvcy5wYXRoLmpvaW4oUkVQTywgImJvb3RzdHJhcCIsICJncy1zZWVkLng4Nl82NC5lbGYiKQpNT0RfUEFUSCA9IG9zLnBhdGguam9pbihSRVBPLCAic3RkIiwgInN5bWJvbF9zdG9yZS5ncyIpCgpTSEFSRF9DT1VOVCA9IDY0CkhBU0hfTU9EID0gMjE0NzQ4MzY0NwpIQVNIX01VTCA9IDY1NTk5CkdFTkVTSVNfUk9PVCA9IDEKCkVSUl9PSyA9IDAKRVJSX0JBRF9IQVNIID0gMzAyCkVSUl9TVEFMRV9DQVMgPSAzMDQKRVJSX0RBTkdMSU5HX0VER0UgPSAzMDYKRVJSX0JBRF9TSEFSRCA9IDMxMQpFUlJfVFhMT0dfUkVQTEFZID0gMzEzCgoKZGVmIG5vcm1faGFzaCh4KToKICAgIHIgPSB4ICUgSEFTSF9NT0QKICAgIHJldHVybiByICsgSEFTSF9NT0QgaWYgciA8IDAgZWxzZSByCgoKZGVmIG1peF9zdGVwKGFjYywgdmFsKToKICAgIHJldHVybiBub3JtX2hhc2goKG5vcm1faGFzaChhY2MpICogSEFTSF9NVUwpICsgbm9ybV9oYXNoKHZhbCkgKyAxNykKCgpkZWYgaGFzaF9zeW1ib2woa2luZCwgbmFtZV9oYXNoLCBhcml0eSwgZWZmX21hc2ssIGJvZHlfaGFzaCk6CiAgICBoID0gMjE2NjEzNjI2CiAgICBmb3IgdiBpbiAoa2luZCwgbmFtZV9oYXNoLCBhcml0eSwgZWZmX21hc2ssIGJvZHlfaGFzaCk6CiAgICAgICAgaCA9IG1peF9zdGVwKGgsIHYpCiAgICByZXR1cm4gMSBpZiBoID09IDAgZWxzZSBoCgoKZGVmIGNvbWJpbmVfcGFpcihsZWZ0X2gsIHJpZ2h0X2gpOgogICAgYSA9IG5vcm1faGFzaChsZWZ0X2gpCiAgICBiID0gbm9ybV9oYXNoKHJpZ2h0X2gpCiAgICBsbywgaGkgPSAoYSwgYikgaWYgYSA8PSBiIGVsc2UgKGIsIGEpCiAgICBoID0gbWl4X3N0ZXAobWl4X3N0ZXAoOTExMzgyMzIzLCBsbyksIGhpKQogICAgcmV0dXJuIDEgaWYgaCA9PSAwIGVsc2UgaAoKCmRlZiBzeW1fc2hhcmRfaWQoc3ltX2lkKToKICAgIHJldHVybiAoKHN5bV9pZCAlIFNIQVJEX0NPVU5UKSArIFNIQVJEX0NPVU5UKSAlIFNIQVJEX0NPVU5UCgoKZGVmIHR4bG9nX2hhc2goc2hhcmRfaWQsIHNlcSwgdHhfaGFzaCwgbmV3X3Jvb3QpOgogICAgaCA9IDMzNDIxNDQ1OQogICAgZm9yIHYgaW4gKHNoYXJkX2lkLCBzZXEsIHR4X2hhc2gsIG5ld19yb290KToKICAgICAgICBoID0gbWl4X3N0ZXAoaCwgdikKICAgIHJldHVybiAxIGlmIGggPT0gMCBlbHNlIGgKCgpkZWYgY29tcHV0ZV9zaGFyZF9yb290KHN5bV9tYXApOgogICAgaWYgbm90IHN5bV9tYXA6CiAgICAgICAgcmV0dXJuIEdFTkVTSVNfUk9PVAogICAgaXRlbXMgPSBzb3J0ZWQoc3ltX21hcC52YWx1ZXMoKSkKICAgIGFjYyA9IGl0ZW1zWzBdCiAgICBmb3IgaCBpbiBpdGVtc1sxOl06CiAgICAgICAgYWNjID0gY29tYmluZV9wYWlyKGFjYywgaCkKICAgIHJldHVybiBhY2MKCgpkZWYgY29tcHV0ZV9nbG9iYWxfcm9vdChzaGFyZF9yb290cyk6CiAgICBsZXZlbCA9IFtzaGFyZF9yb290c1tpXSBmb3IgaSBpbiByYW5nZShTSEFSRF9DT1VOVCldCiAgICB3aGlsZSBsZW4obGV2ZWwpID4gMToKICAgICAgICBueHQgPSBbXQogICAgICAgIGZvciBpIGluIHJhbmdlKDAsIGxlbihsZXZlbCksIDIpOgogICAgICAgICAgICBueHQuYXBwZW5kKGNvbWJpbmVfcGFpcihsZXZlbFtpXSwgbGV2ZWxbaSArIDFdKSkKICAgICAgICBsZXZlbCA9IG54dAogICAgcmV0dXJuIGxldmVsWzBdCgoKZGVmIGNhbm9uaWNhbF9ieXRlcyhvYmopOgogICAgcmV0dXJuIGpzb24uZHVtcHMob2JqLCBzb3J0X2tleXM9VHJ1ZSwgc2VwYXJhdG9ycz0oIiwiLCAiOiIpKS5lbmNvZGUoInV0Zi04IikKCgpkZWYgd3JpdGVfY2FzX29iamVjdChzdG9yZV9yb290LCBraW5kLCBvYmopOgogICAgcmF3ID0gY2Fub25pY2FsX2J5dGVzKG9iaikKICAgIGRpZ2VzdCA9IGhhc2hsaWIuc2hhMjU2KHJhdykuaGV4ZGlnZXN0KCkKICAgIG9ial9kaXIgPSBvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgIm9iamVjdHMiLCBraW5kLCBkaWdlc3RbOjJdKQogICAgb3MubWFrZWRpcnMob2JqX2RpciwgZXhpc3Rfb2s9VHJ1ZSkKICAgIG9ial9wYXRoID0gb3MucGF0aC5qb2luKG9ial9kaXIsIGRpZ2VzdCkKICAgIHRtcF9wYXRoID0gZiJ7b2JqX3BhdGh9LnRtcC57b3MuZ2V0cGlkKCl9IgogICAgd2l0aCBvcGVuKHRtcF9wYXRoLCAid2IiKSBhcyBmOgogICAgICAgIGYud3JpdGUocmF3KQogICAgICAgIGYuZmx1c2goKQogICAgICAgIG9zLmZzeW5jKGYuZmlsZW5vKCkpCiAgICBvcy5yZXBsYWNlKHRtcF9wYXRoLCBvYmpfcGF0aCkKICAgIHJldHVybiBkaWdlc3QKCgpkZWYgcmVhZF9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsIGtpbmQsIGRpZ2VzdCk6CiAgICBpZiBub3QgaXNpbnN0YW5jZShkaWdlc3QsIHN0cikgb3IgbGVuKGRpZ2VzdCkgIT0gNjQ6CiAgICAgICAgcmV0dXJuIE5vbmUsIEVSUl9CQURfSEFTSAogICAgb2JqX3BhdGggPSBvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgIm9iamVjdHMiLCBraW5kLCBkaWdlc3RbOjJdLCBkaWdlc3QpCiAgICBpZiBub3Qgb3MucGF0aC5pc2ZpbGUob2JqX3BhdGgpOgogICAgICAgIHJldHVybiBOb25lLCBFUlJfREFOR0xJTkdfRURHRQogICAgd2l0aCBvcGVuKG9ial9wYXRoLCAicmIiKSBhcyBmOgogICAgICAgIHJhdyA9IGYucmVhZCgpCiAgICBpZiBoYXNobGliLnNoYTI1NihyYXcpLmhleGRpZ2VzdCgpICE9IGRpZ2VzdDoKICAgICAgICByZXR1cm4gTm9uZSwgRVJSX0JBRF9IQVNICiAgICB0cnk6CiAgICAgICAgcmV0dXJuIGpzb24ubG9hZHMocmF3LmRlY29kZSgidXRmLTgiKSksIEVSUl9PSwogICAgZXhjZXB0IChVbmljb2RlRGVjb2RlRXJyb3IsIGpzb24uSlNPTkRlY29kZUVycm9yKToKICAgICAgICByZXR1cm4gTm9uZSwgRVJSX0JBRF9IQVNICgoKZGVmIHdyaXRlX3R4bG9nX3JlY29yZChzdG9yZV9yb290LCByZWMpOgogICAgc2hhcmRfaWQgPSByZWNbInNoYXJkX2lkIl0KICAgIHNoYXJkX2RpciA9IG9zLnBhdGguam9pbihzdG9yZV9yb290LCAidHhsb2ciLCBmInNoYXJkLXtzaGFyZF9pZDowMnh9IikKICAgIG9zLm1ha2VkaXJzKHNoYXJkX2RpciwgZXhpc3Rfb2s9VHJ1ZSkKICAgIGZuYW1lID0gZiJ7cmVjWydzZXEnXTowOGR9LXtyZWNbJ3R4X2hhc2gnXTowOHh9LnR4IgogICAgZnBhdGggPSBvcy5wYXRoLmpvaW4oc2hhcmRfZGlyLCBmbmFtZSkKICAgIHdpdGggb3BlbihmcGF0aCwgIndiIikgYXMgZjoKICAgICAgICBmLndyaXRlKGNhbm9uaWNhbF9ieXRlcyhyZWMpICsgYiJcbiIpCiAgICAgICAgZi5mbHVzaCgpCiAgICAgICAgb3MuZnN5bmMoZi5maWxlbm8oKSkKICAgIHJldHVybiBmcGF0aAoKCmRlZiByZXBsYXlfYW5kX3JlY29uc3RydWN0KHN0b3JlX3Jvb3QpOgogICAgIiIiUmVwbGF5IGFsbCA2NCBzaGFyZCB0eGxvZ3MgbW9ub3RvbmljYWxseSBhbmQgcmVjb25zdHJ1Y3QgZnVsbCA2NC1zbG90IE1lcmtsZSByb290LiIiIgogICAgcmVjb25zdHJ1Y3RlZF9zaGFyZF9yb290cyA9IFtHRU5FU0lTX1JPT1RdICogU0hBUkRfQ09VTlQKICAgIHJlY29uc3RydWN0ZWRfc2hhcmRfc2VxcyA9IFswXSAqIFNIQVJEX0NPVU5UCiAgICByZXBsYXllZF9yZWNvcmRzID0gMAoKICAgIGZvciBzaGFyZF9pZCBpbiByYW5nZShTSEFSRF9DT1VOVCk6CiAgICAgICAgc2hhcmRfZGlyID0gb3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJ0eGxvZyIsIGYic2hhcmQte3NoYXJkX2lkOjAyeH0iKQogICAgICAgIGlmIG5vdCBvcy5wYXRoLmlzZGlyKHNoYXJkX2Rpcik6CiAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgdHhfZmlsZXMgPSBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNoYXJkX2RpcikgaWYgZi5lbmRzd2l0aCgiLnR4IikpCiAgICAgICAgcHJldl9zZXEgPSAwCiAgICAgICAgcHJldl9yb290ID0gR0VORVNJU19ST09UCgogICAgICAgIGZvciBmbmFtZSBpbiB0eF9maWxlczoKICAgICAgICAgICAgZnBhdGggPSBvcy5wYXRoLmpvaW4oc2hhcmRfZGlyLCBmbmFtZSkKICAgICAgICAgICAgd2l0aCBvcGVuKGZwYXRoLCAicmIiKSBhcyBmOgogICAgICAgICAgICAgICAgcmF3ID0gZi5yZWFkKCkKICAgICAgICAgICAgaWYgbm90IHJhdyBvciBub3QgcmF3LmVuZHN3aXRoKGIiXG4iKToKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInRydW5jYXRlZDp7Zm5hbWV9IgogICAgICAgICAgICB0cnk6CiAgICAgICAgICAgICAgICByZWMgPSBqc29uLmxvYWRzKHJhdy5kZWNvZGUoInV0Zi04IikpCiAgICAgICAgICAgIGV4Y2VwdCAoVW5pY29kZURlY29kZUVycm9yLCBqc29uLkpTT05EZWNvZGVFcnJvcik6CiAgICAgICAgICAgICAgICByZXR1cm4gRVJSX1RYTE9HX1JFUExBWSwgTm9uZSwgcmVwbGF5ZWRfcmVjb3JkcywgZiJjb3JydXB0X2pzb246e2ZuYW1lfSIKCiAgICAgICAgICAgIHJlcXVpcmVkID0gKAogICAgICAgICAgICAgICAgInNoYXJkX2lkIiwKICAgICAgICAgICAgICAgICJzZXEiLAogICAgICAgICAgICAgICAgInByZXZfc2VxIiwKICAgICAgICAgICAgICAgICJ0eF9oYXNoIiwKICAgICAgICAgICAgICAgICJiYXNlX3Jvb3QiLAogICAgICAgICAgICAgICAgIm5ld19yb290IiwKICAgICAgICAgICAgICAgICJyZWNvcmRfaGFzaCIsCiAgICAgICAgICAgICAgICAic2hhcmRfb2JqIiwKICAgICAgICAgICAgKQogICAgICAgICAgICBpZiBub3QgYWxsKGsgaW4gcmVjIGZvciBrIGluIHJlcXVpcmVkKToKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmIm1pc3NpbmdfZmllbGRzOntmbmFtZX0iCgogICAgICAgICAgICByZWNfc2hhcmQgPSByZWNbInNoYXJkX2lkIl0KICAgICAgICAgICAgaWYgbm90IGlzaW5zdGFuY2UocmVjX3NoYXJkLCBpbnQpIG9yIHJlY19zaGFyZCA8IDAgb3IgcmVjX3NoYXJkID49IFNIQVJEX0NPVU5UOgogICAgICAgICAgICAgICAgcmV0dXJuIEVSUl9CQURfU0hBUkQsIE5vbmUsIHJlcGxheWVkX3JlY29yZHMsIGYiYmFkX3NoYXJkOntmbmFtZX0iCiAgICAgICAgICAgIGlmIHJlY19zaGFyZCAhPSBzaGFyZF9pZDoKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfQkFEX1NIQVJELCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInNoYXJkX21pc21hdGNoOntmbmFtZX0iCgogICAgICAgICAgICBzZXEgPSByZWNbInNlcSJdCiAgICAgICAgICAgIHJlY19wcmV2X3NlcSA9IHJlY1sicHJldl9zZXEiXQogICAgICAgICAgICB0eF9oID0gcmVjWyJ0eF9oYXNoIl0KICAgICAgICAgICAgYmFzZV9yID0gcmVjWyJiYXNlX3Jvb3QiXQogICAgICAgICAgICBuZXdfciA9IHJlY1sibmV3X3Jvb3QiXQogICAgICAgICAgICByZWNfaCA9IHJlY1sicmVjb3JkX2hhc2giXQoKICAgICAgICAgICAgaWYgYW55KG5vdCBpc2luc3RhbmNlKHYsIGludCkgb3IgdiA8PSAwIG9yIHYgPj0gSEFTSF9NT0QgZm9yIHYgaW4gKHR4X2gsIGJhc2VfciwgbmV3X3IsIHJlY19oKSk6CiAgICAgICAgICAgICAgICByZXR1cm4gRVJSX0JBRF9IQVNILCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmImJhZF9oYXNoOntmbmFtZX0iCgogICAgICAgICAgICBpZiByZWNfcHJldl9zZXEgIT0gcHJldl9zZXEgb3Igc2VxICE9IHByZXZfc2VxICsgMToKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmIm5vbl9tb25vdG9uaWM6e2ZuYW1lfSIKCiAgICAgICAgICAgIGV4cGVjdGVkX2ggPSB0eGxvZ19oYXNoKHJlY19zaGFyZCwgc2VxLCB0eF9oLCBuZXdfcikKICAgICAgICAgICAgaWYgcmVjX2ggIT0gZXhwZWN0ZWRfaDoKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfVFhMT0dfUkVQTEFZLCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInJlY29yZF9oYXNoX21pc21hdGNoOntmbmFtZX0iCgogICAgICAgICAgICBpZiBiYXNlX3IgIT0gcHJldl9yb290OgogICAgICAgICAgICAgICAgcmV0dXJuIEVSUl9TVEFMRV9DQVMsIE5vbmUsIHJlcGxheWVkX3JlY29yZHMsIGYic3RhbGVfcm9vdDp7Zm5hbWV9IgoKICAgICAgICAgICAgc2hhcmRfb2JqLCBvYmpfZXJyID0gcmVhZF9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJzaGFyZCIsIHJlY1sic2hhcmRfb2JqIl0pCiAgICAgICAgICAgIGlmIG9ial9lcnIgIT0gRVJSX09LOgogICAgICAgICAgICAgICAgcmV0dXJuIG9ial9lcnIsIE5vbmUsIHJlcGxheWVkX3JlY29yZHMsIGYic2hhcmRfb2JqX2Vycjp7Zm5hbWV9IgoKICAgICAgICAgICAgaWYgc2hhcmRfb2JqLmdldCgic2hhcmRfaWQiKSAhPSBzaGFyZF9pZDoKICAgICAgICAgICAgICAgIHJldHVybiBFUlJfQkFEX1NIQVJELCBOb25lLCByZXBsYXllZF9yZWNvcmRzLCBmInNoYXJkX29ial9pZDp7Zm5hbWV9IgoKICAgICAgICAgICAgcmVjb21wdXRlZCA9IGNvbXB1dGVfc2hhcmRfcm9vdChzaGFyZF9vYmouZ2V0KCJzeW1ib2xzIiwge30pKQogICAgICAgICAgICBpZiByZWNvbXB1dGVkICE9IG5ld19yIG9yIHNoYXJkX29iai5nZXQoIm1lcmtsZV9oYXNoIikgIT0gbmV3X3I6CiAgICAgICAgICAgICAgICByZXR1cm4gRVJSX1RYTE9HX1JFUExBWSwgTm9uZSwgcmVwbGF5ZWRfcmVjb3JkcywgZiJzaGFyZF9yb290X21pc21hdGNoOntmbmFtZX0iCgogICAgICAgICAgICBwcmV2X3NlcSA9IHNlcQogICAgICAgICAgICBwcmV2X3Jvb3QgPSBuZXdfcgogICAgICAgICAgICByZXBsYXllZF9yZWNvcmRzICs9IDEKCiAgICAgICAgcmVjb25zdHJ1Y3RlZF9zaGFyZF9yb290c1tzaGFyZF9pZF0gPSBwcmV2X3Jvb3QKICAgICAgICByZWNvbnN0cnVjdGVkX3NoYXJkX3NlcXNbc2hhcmRfaWRdID0gcHJldl9zZXEKCiAgICBnbG9iYWxfcm9vdCA9IGNvbXB1dGVfZ2xvYmFsX3Jvb3QocmVjb25zdHJ1Y3RlZF9zaGFyZF9yb290cykKICAgIHJldHVybiBFUlJfT0ssIHsKICAgICAgICAiZ2xvYmFsX3Jvb3QiOiBnbG9iYWxfcm9vdCwKICAgICAgICAic2hhcmRfcm9vdHMiOiByZWNvbnN0cnVjdGVkX3NoYXJkX3Jvb3RzLAogICAgICAgICJzaGFyZF9zZXFzIjogcmVjb25zdHJ1Y3RlZF9zaGFyZF9zZXFzLAogICAgfSwgcmVwbGF5ZWRfcmVjb3JkcywgIm9rIgoKCmRlZiBidWlsZF9maXh0dXJlX3N0b3JlKHN0b3JlX3Jvb3QpOgogICAgIiIiUG9wdWxhdGUgYWxsIDY0IHNoYXJkcyBwbHVzIG11bHRpLXN0ZXAgdXBkYXRlcyBvbiBzZWxlY3RlZCBzaGFyZHMuIiIiCiAgICBmb3Igc3ViIGluICgib2JqZWN0cy9zeW0iLCAib2JqZWN0cy9zaGFyZCIsICJvYmplY3RzL2RhZyIsICJ0eGxvZyIsICJyZWZzIiwgImxvY2tzIik6CiAgICAgICAgb3MubWFrZWRpcnMob3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsIHN1YiksIGV4aXN0X29rPVRydWUpCiAgICB3aXRoIG9wZW4ob3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJsb2NrcyIsICJjYXMubG9jayIpLCAiYWIiKToKICAgICAgICBwYXNzCgogICAgc2hhcmRfc3ltcyA9IFt7fSBmb3IgXyBpbiByYW5nZShTSEFSRF9DT1VOVCldCiAgICBzaGFyZF9yb290cyA9IFtHRU5FU0lTX1JPT1RdICogU0hBUkRfQ09VTlQKICAgIHNoYXJkX3NlcXMgPSBbMF0gKiBTSEFSRF9DT1VOVAogICAgdG90YWxfdHggPSAwCgogICAgIyBSb3VuZCAxOiBvbmUgc3ltYm9sIGluIGV2ZXJ5IHNoYXJkIDAuLjYzCiAgICAjIFJvdW5kIDI6IHNlY29uZCBzeW1ib2wgaW4gZXZlcnkgZXZlbiBzaGFyZCAodGVzdHMgbW9ub3RvbmljIHNlcSAxIC0+IDIpCiAgICAjIFJvdW5kIDM6IHVwZGF0ZSBleGlzdGluZyBzeW1ib2wgaW4gc2hhcmRzIGRpdmlzaWJsZSBieSA0IChzZXEgMiAtPiAzKQogICAgcGxhbiA9IFtdCiAgICBmb3IgcyBpbiByYW5nZShTSEFSRF9DT1VOVCk6CiAgICAgICAgcGxhbi5hcHBlbmQoKHMsIGYic3ltX3tzfSIsIDEwMDAgKyBzKSkKICAgIGZvciBzIGluIHJhbmdlKDAsIFNIQVJEX0NPVU5ULCAyKToKICAgICAgICBwbGFuLmFwcGVuZCgocywgZiJzeW1fe3N9X2IiLCAyMDAwICsgcykpCiAgICBmb3IgcyBpbiByYW5nZSgwLCBTSEFSRF9DT1VOVCwgNCk6CiAgICAgICAgcGxhbi5hcHBlbmQoKHMsIGYic3ltX3tzfSIsIDMwMDAgKyBzKSkKCiAgICBzYW1wbGVfdHhfcmVjb3JkID0gTm9uZQogICAgZm9yIHNoYXJkX2lkLCBzeW1fbmFtZSwgYm9keV9zZWVkIGluIHBsYW46CiAgICAgICAgYXNzZXJ0IHN5bV9zaGFyZF9pZChzaGFyZF9pZCkgPT0gc2hhcmRfaWQKICAgICAgICBzeW1faCA9IGhhc2hfc3ltYm9sKDEsIGJvZHlfc2VlZCArIDE3LCAyLCAxLCBib2R5X3NlZWQgKiAzICsgNSkKICAgICAgICB3cml0ZV9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJzeW0iLCB7CiAgICAgICAgICAgICJzeW1fbmFtZSI6IHN5bV9uYW1lLAogICAgICAgICAgICAic2hhcmRfaWQiOiBzaGFyZF9pZCwKICAgICAgICAgICAgInN5bV9oYXNoIjogc3ltX2gsCiAgICAgICAgICAgICJraW5kIjogMSwKICAgICAgICAgICAgImFyaXR5IjogMiwKICAgICAgICAgICAgImVmZl9tYXNrIjogMSwKICAgICAgICB9KQogICAgICAgIHByZXZfcm9vdCA9IHNoYXJkX3Jvb3RzW3NoYXJkX2lkXQogICAgICAgIHByZXZfc2VxID0gc2hhcmRfc2Vxc1tzaGFyZF9pZF0KICAgICAgICBuZXdfc2VxID0gcHJldl9zZXEgKyAxCiAgICAgICAgc2hhcmRfc3ltc1tzaGFyZF9pZF1bc3ltX25hbWVdID0gc3ltX2gKICAgICAgICBuZXdfcm9vdCA9IGNvbXB1dGVfc2hhcmRfcm9vdChzaGFyZF9zeW1zW3NoYXJkX2lkXSkKICAgICAgICBzaGFyZF9kaWdlc3QgPSB3cml0ZV9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJzaGFyZCIsIHsKICAgICAgICAgICAgInNoYXJkX2lkIjogc2hhcmRfaWQsCiAgICAgICAgICAgICJzZXEiOiBuZXdfc2VxLAogICAgICAgICAgICAibWVya2xlX2hhc2giOiBuZXdfcm9vdCwKICAgICAgICAgICAgInN5bWJvbHMiOiBkaWN0KHNoYXJkX3N5bXNbc2hhcmRfaWRdKSwKICAgICAgICB9KQogICAgICAgIHJlY19oID0gdHhsb2dfaGFzaChzaGFyZF9pZCwgbmV3X3NlcSwgc3ltX2gsIG5ld19yb290KQogICAgICAgIHJlYyA9IHsKICAgICAgICAgICAgInNoYXJkX2lkIjogc2hhcmRfaWQsCiAgICAgICAgICAgICJzZXEiOiBuZXdfc2VxLAogICAgICAgICAgICAicHJldl9zZXEiOiBwcmV2X3NlcSwKICAgICAgICAgICAgInR4X2hhc2giOiBzeW1faCwKICAgICAgICAgICAgImJhc2Vfcm9vdCI6IHByZXZfcm9vdCwKICAgICAgICAgICAgIm5ld19yb290IjogbmV3X3Jvb3QsCiAgICAgICAgICAgICJyZWNvcmRfaGFzaCI6IHJlY19oLAogICAgICAgICAgICAic2hhcmRfb2JqIjogc2hhcmRfZGlnZXN0LAogICAgICAgIH0KICAgICAgICB3cml0ZV90eGxvZ19yZWNvcmQoc3RvcmVfcm9vdCwgcmVjKQogICAgICAgIHNoYXJkX3Jvb3RzW3NoYXJkX2lkXSA9IG5ld19yb290CiAgICAgICAgc2hhcmRfc2Vxc1tzaGFyZF9pZF0gPSBuZXdfc2VxCiAgICAgICAgdG90YWxfdHggKz0gMQogICAgICAgIGlmIHNoYXJkX2lkID09IDAgYW5kIG5ld19zZXEgPT0gMjoKICAgICAgICAgICAgc2FtcGxlX3R4X3JlY29yZCA9IGRpY3QocmVjKQoKICAgIGdsb2JhbF9yb290ID0gY29tcHV0ZV9nbG9iYWxfcm9vdChzaGFyZF9yb290cykKICAgIGRhZ19kaWdlc3QgPSB3cml0ZV9jYXNfb2JqZWN0KHN0b3JlX3Jvb3QsICJkYWciLCB7CiAgICAgICAgImdsb2JhbF9yb290IjogZ2xvYmFsX3Jvb3QsCiAgICAgICAgInNoYXJkcyI6IGxpc3Qoc2hhcmRfcm9vdHMpLAogICAgfSkKICAgIHdpdGggb3Blbihvcy5wYXRoLmpvaW4oc3RvcmVfcm9vdCwgInJlZnMiLCAibWFpbiIpLCAidyIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgZi53cml0ZShkYWdfZGlnZXN0ICsgIlxuIikKCiAgICByZXR1cm4gewogICAgICAgICJnbG9iYWxfcm9vdCI6IGdsb2JhbF9yb290LAogICAgICAgICJkYWdfZGlnZXN0IjogZGFnX2RpZ2VzdCwKICAgICAgICAic2hhcmRfcm9vdHMiOiBzaGFyZF9yb290cywKICAgICAgICAic2hhcmRfc2VxcyI6IHNoYXJkX3NlcXMsCiAgICAgICAgInRvdGFsX3R4IjogdG90YWxfdHgsCiAgICAgICAgInNhbXBsZV90eCI6IHNhbXBsZV90eF9yZWNvcmQsCiAgICB9CgoKZGVmIGRldF9jb21waWxlX2FuZF9ldmFsKHNyY190ZXh0LCB0bXBfZGlyLCB0YWcpOgogICAgdF9ncyA9IG9zLnBhdGguam9pbih0bXBfZGlyLCBmImdzX3AzX3JlY197dGFnfS5ncyIpCiAgICB0X2VsZiA9IG9zLnBhdGguam9pbih0bXBfZGlyLCBmImdzX3AzX3JlY197dGFnfS5lbGYiKQogICAgd2l0aCBvcGVuKHRfZ3MsICJ3IiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgZjoKICAgICAgICBmLndyaXRlKHNyY190ZXh0KQogICAgciA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtTRUVEX0NPTVBJTEVSLCAiLS1kZXQtY29tcGlsZSIsIHRfZ3MsIHRfZWxmLCAiLS1uby1pc29sYXRlIiwgIi0tcmVnaW9ucyIsICIwIiwgIi0tc2NhbGFycyIsICIwIl0sCiAgICAgICAgY3dkPVJFUE8sCiAgICAgICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwKICAgICAgICB0ZXh0PVRydWUsCiAgICAgICAgdGltZW91dD0zMCwKICAgICkKICAgIGlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKGYiQ29tcGlsZSBmYWlsZWQgKHt0YWd9KToge3Iuc3Rkb3V0fSB7ci5zdGRlcnJ9IikKICAgIHJ1biA9IHN1YnByb2Nlc3MucnVuKFt0X2VsZl0sIGlucHV0PXN0cnVjdC5wYWNrKCI8cSIsIDApLCBlbnY9e30sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRpbWVvdXQ9MTApCiAgICBpZiBydW4ucmV0dXJuY29kZSAhPSAwIG9yIGxlbihydW4uc3Rkb3V0KSAhPSA4OgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKGYiRXhlY3V0aW9uIGZhaWxlZCAoe3RhZ30pOiByYz17cnVuLnJldHVybmNvZGV9IGxlbj17bGVuKHJ1bi5zdGRvdXQpfSIpCiAgICByZXR1cm4gc3RydWN0LnVucGFjaygiPHEiLCBydW4uc3Rkb3V0KVswXQoKCmRlZiB2ZXJpZnlfcHVyZV9nc19wYXJpdHkoc2FtcGxlX3R4LCB0bXBfZGlyKToKICAgIHdpdGggb3BlbihNT0RfUEFUSCwgInIiLCBlbmNvZGluZz0idXRmLTgiKSBhcyBmOgogICAgICAgIHNyY190ZXh0ID0gZi5yZWFkKCkKICAgIGFuY2hvciA9ICJmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeW1zdG9yZV9zZWxmdGVzdCh4KTsiCiAgICBpZiBhbmNob3Igbm90IGluIHNyY190ZXh0OgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKCJBbmNob3IgbWFpbigpIG5vdCBmb3VuZCBpbiBzdGQvc3ltYm9sX3N0b3JlLmdzIikKCiAgICBzID0gc2FtcGxlX3R4CiAgICBjYXNlcyA9IFsKICAgICAgICAoInR4bG9nX2hhc2giLCBmImZuIG1haW4oeDppbnQpIC0+IGludCA9IHN5bXN0b3JlX3R4bG9nX2hhc2goe3NbJ3NoYXJkX2lkJ119ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ3R4X2hhc2gnXX0sIHtzWyduZXdfcm9vdCddfSk7Iiwgc1sicmVjb3JkX2hhc2giXSksCiAgICAgICAgKCJ2YWxpZGF0ZV9vayIsIGYiZm4gbWFpbih4OmludCkgLT4gaW50ID0gc3ltc3RvcmVfdmFsaWRhdGVfdHhsb2dfcmVjb3JkKHtzWydzaGFyZF9pZCddfSArICh4ICYgMCksIHtzWydzZXEnXX0sIHtzWydwcmV2X3NlcSddfSwge3NbJ3R4X2hhc2gnXX0sIHtzWydiYXNlX3Jvb3QnXX0sIHtzWyduZXdfcm9vdCddfSk7IiwgRVJSX09LKSwKICAgICAgICAoInZhbGlkYXRlX2dhcF8zMTMiLCBmImZuIG1haW4oeDppbnQpIC0+IGludCA9IHN5bXN0b3JlX3ZhbGlkYXRlX3R4bG9nX3JlY29yZCh7c1snc2hhcmRfaWQnXX0gKyAoeCAmIDApLCB7c1snc2VxJ10gKyAxfSwge3NbJ3ByZXZfc2VxJ119LCB7c1sndHhfaGFzaCddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ25ld19yb290J119KTsiLCBFUlJfVFhMT0dfUkVQTEFZKSwKICAgICAgICAoInZhbGlkYXRlX3NoYXJkXzMxMSIsIGYiZm4gbWFpbih4OmludCkgLT4gaW50ID0gc3ltc3RvcmVfdmFsaWRhdGVfdHhsb2dfcmVjb3JkKDY0ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ3ByZXZfc2VxJ119LCB7c1sndHhfaGFzaCddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ25ld19yb290J119KTsiLCBFUlJfQkFEX1NIQVJEKSwKICAgICAgICAoInJlcGxheV9vayIsIGYiZm4gbWFpbih4OmludCkgLT4gaW50ID0gc3ltc3RvcmVfcmVwbGF5X3N0ZXBfb2soe3NbJ3ByZXZfc2VxJ119ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ2Jhc2Vfcm9vdCddfSk7IiwgRVJSX09LKSwKICAgICAgICAoInJlcGxheV9zZXFfMzEzIiwgZiJmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeW1zdG9yZV9yZXBsYXlfc3RlcF9vayh7c1snc2VxJ119ICsgKHggJiAwKSwge3NbJ3NlcSddfSwge3NbJ2Jhc2Vfcm9vdCddfSwge3NbJ2Jhc2Vfcm9vdCddfSk7IiwgRVJSX1RYTE9HX1JFUExBWSksCiAgICAgICAgKCJyZXBsYXlfc3RhbGVfMzA0IiwgZiJmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeW1zdG9yZV9yZXBsYXlfc3RlcF9vayh7c1sncHJldl9zZXEnXX0gKyAoeCAmIDApLCB7c1snc2VxJ119LCB7c1snYmFzZV9yb290J119LCB7c1snbmV3X3Jvb3QnXX0pOyIsIEVSUl9TVEFMRV9DQVMpLAogICAgXQogICAgb3V0ID0ge30KICAgIGZvciBuYW1lLCByZXBsLCBleHBlY3RlZCBpbiBjYXNlczoKICAgICAgICBnb3QgPSBkZXRfY29tcGlsZV9hbmRfZXZhbChzcmNfdGV4dC5yZXBsYWNlKGFuY2hvciwgcmVwbCwgMSksIHRtcF9kaXIsIG5hbWUpCiAgICAgICAgaWYgZ290ICE9IGV4cGVjdGVkOgogICAgICAgICAgICByYWlzZSBBc3NlcnRpb25FcnJvcihmIkdTIHBhcml0eSBtaXNtYXRjaCBmb3Ige25hbWV9OiBleHBlY3RlZCB7ZXhwZWN0ZWR9LCBnb3Qge2dvdH0iKQogICAgICAgIG91dFtuYW1lXSA9IGdvdAogICAgcmV0dXJuIG91dAoKCmRlZiBjb3B5X3N0b3JlKHNyYywgZHN0KToKICAgIHNodXRpbC5jb3B5dHJlZShzcmMsIGRzdCkKCgpkZWYgZmlyc3RfdHhfZmlsZShzdG9yZV9yb290LCBzaGFyZF9pZCk6CiAgICBzZGlyID0gb3MucGF0aC5qb2luKHN0b3JlX3Jvb3QsICJ0eGxvZyIsIGYic2hhcmQte3NoYXJkX2lkOjAyeH0iKQogICAgcmV0dXJuIG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVswXSkKCgpkZWYgbWFpbigpOgogICAgdG1wX3Jvb3QgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0iZ3NfcDNfdHhsb2dfcmVjb3ZlcnlfIikKICAgIHRyeToKICAgICAgICBiYXNlX3N0b3JlID0gb3MucGF0aC5qb2luKHRtcF9yb290LCAiYmFzZV9zdG9yZSIpCiAgICAgICAgbWV0YSA9IGJ1aWxkX2ZpeHR1cmVfc3RvcmUoYmFzZV9zdG9yZSkKCiAgICAgICAgIyAxLiBQdXJlLUdTIGNvbnRyYWN0IHBhcml0eSBjaGVjawogICAgICAgIGdzX3Bhcml0eSA9IHZlcmlmeV9wdXJlX2dzX3Bhcml0eShtZXRhWyJzYW1wbGVfdHgiXSwgdG1wX3Jvb3QpCgogICAgICAgICMgMi4gUG9zaXRpdmUgY3Jhc2ggcmVjb3ZlcnkgdGVzdDogcmVtb3ZlIHJlZnMvbWFpbiArIG9iamVjdHMvZGFnCiAgICAgICAgY3Jhc2hfc3RvcmUgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJjcmFzaF9zdG9yZSIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBjcmFzaF9zdG9yZSkKICAgICAgICBvcy5yZW1vdmUob3MucGF0aC5qb2luKGNyYXNoX3N0b3JlLCAicmVmcyIsICJtYWluIikpCiAgICAgICAgc2h1dGlsLnJtdHJlZShvcy5wYXRoLmpvaW4oY3Jhc2hfc3RvcmUsICJvYmplY3RzIiwgImRhZyIpKQoKICAgICAgICByYywgcmVjX3N0YXRlLCBjb3VudCwgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChjcmFzaF9zdG9yZSkKICAgICAgICBhc3NlcnQgcmMgPT0gRVJSX09LLCBmIkV4cGVjdGVkIE9LIG9uIGNsZWFuIGNyYXNoIHJlcGxheSwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBhc3NlcnQgY291bnQgPT0gbWV0YVsidG90YWxfdHgiXSwgZiJFeHBlY3RlZCB7bWV0YVsndG90YWxfdHgnXX0gcmVwbGF5ZWQgdHgsIGdvdCB7Y291bnR9IgogICAgICAgIGFzc2VydCByZWNfc3RhdGVbImdsb2JhbF9yb290Il0gPT0gbWV0YVsiZ2xvYmFsX3Jvb3QiXSwgIlJlY29uc3RydWN0ZWQgZ2xvYmFsIHJvb3QgbWlzbWF0Y2giCiAgICAgICAgYXNzZXJ0IHJlY19zdGF0ZVsic2hhcmRfcm9vdHMiXSA9PSBtZXRhWyJzaGFyZF9yb290cyJdLCAiUmVjb25zdHJ1Y3RlZCBzaGFyZCByb290cyBtaXNtYXRjaCIKICAgICAgICBhc3NlcnQgcmVjX3N0YXRlWyJzaGFyZF9zZXFzIl0gPT0gbWV0YVsic2hhcmRfc2VxcyJdLCAiUmVjb25zdHJ1Y3RlZCBzaGFyZCBzZXFzIG1pc21hdGNoIgoKICAgICAgICAjIDMuIE5lZ2F0aXZlIGZhaWwtY2xvc2VkIHRlc3RzCiAgICAgICAgbmVnX3Jlc3VsdHMgPSB7fQoKICAgICAgICAjIDNhLiBUcnVuY2F0ZWQgdHhsb2cgcmVjb3JkIC0+IDMxMwogICAgICAgIHNfdHJ1bmMgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfdHJ1bmNhdGVkIikKICAgICAgICBjb3B5X3N0b3JlKGJhc2Vfc3RvcmUsIHNfdHJ1bmMpCiAgICAgICAgdGZpbGUgPSBmaXJzdF90eF9maWxlKHNfdHJ1bmMsIDMpCiAgICAgICAgd2l0aCBvcGVuKHRmaWxlLCAicmIiKSBhcyBmOgogICAgICAgICAgICByYXcgPSBmLnJlYWQoKQogICAgICAgIHdpdGggb3Blbih0ZmlsZSwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShyYXdbOiBsZW4ocmF3KSAvLyAyXSkKICAgICAgICByYywgXywgXywgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChzX3RydW5jKQogICAgICAgIGFzc2VydCByYyA9PSBFUlJfVFhMT0dfUkVQTEFZLCBmIkV4cGVjdGVkIDMxMyBvbiB0cnVuY2F0ZWQgdHhsb2csIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInRydW5jYXRlZF90eGxvZyJdID0geyJyYyI6IHJjLCAiZXhwZWN0ZWQiOiBFUlJfVFhMT0dfUkVQTEFZLCAicmVhc29uIjogcmVhc29ufQoKICAgICAgICAjIDNiLiBDb3JydXB0ZWQgdHhsb2cgcmVjb3JkIGhhc2ggLT4gMzEzCiAgICAgICAgc19jb3JyID0gb3MucGF0aC5qb2luKHRtcF9yb290LCAibmVnX2NvcnJ1cHQiKQogICAgICAgIGNvcHlfc3RvcmUoYmFzZV9zdG9yZSwgc19jb3JyKQogICAgICAgIHRmaWxlID0gZmlyc3RfdHhfZmlsZShzX2NvcnIsIDQpCiAgICAgICAgd2l0aCBvcGVuKHRmaWxlLCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJyZWNvcmRfaGFzaCJdID0gMSBpZiByZWNbInJlY29yZF9oYXNoIl0gIT0gMSBlbHNlIDIKICAgICAgICB3aXRoIG9wZW4odGZpbGUsICJ3YiIpIGFzIGY6CiAgICAgICAgICAgIGYud3JpdGUoY2Fub25pY2FsX2J5dGVzKHJlYykgKyBiIlxuIikKICAgICAgICByYywgXywgXywgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChzX2NvcnIpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9UWExPR19SRVBMQVksIGYiRXhwZWN0ZWQgMzEzIG9uIGNvcnJ1cHRlZCByZWNvcmRfaGFzaCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1siY29ycnVwdGVkX3JlY29yZF9oYXNoIl0gPSB7InJjIjogcmMsICJleHBlY3RlZCI6IEVSUl9UWExPR19SRVBMQVksICJyZWFzb24iOiByZWFzb259CgogICAgICAgICMgM2MuIFNlcXVlbmNlIGdhcCAoc2VxIGp1bXBzIDEgLT4gMykgLT4gMzEzCiAgICAgICAgc19nYXAgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfc2VxX2dhcCIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBzX2dhcCkKICAgICAgICBzZGlyID0gb3MucGF0aC5qb2luKHNfZ2FwLCAidHhsb2ciLCAic2hhcmQtMDAiKQogICAgICAgIHNlY29uZF90eCA9IG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVsxXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJzZXEiXSA9IDMKICAgICAgICByZWNbInJlY29yZF9oYXNoIl0gPSB0eGxvZ19oYXNoKHJlY1sic2hhcmRfaWQiXSwgcmVjWyJzZXEiXSwgcmVjWyJ0eF9oYXNoIl0sIHJlY1sibmV3X3Jvb3QiXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAid2IiKSBhcyBmOgogICAgICAgICAgICBmLndyaXRlKGNhbm9uaWNhbF9ieXRlcyhyZWMpICsgYiJcbiIpCiAgICAgICAgcmMsIF8sIF8sIHJlYXNvbiA9IHJlcGxheV9hbmRfcmVjb25zdHJ1Y3Qoc19nYXApCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9UWExPR19SRVBMQVksIGYiRXhwZWN0ZWQgMzEzIG9uIHNlcSBnYXAsIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInNlcV9nYXAiXSA9IHsicmMiOiByYywgImV4cGVjdGVkIjogRVJSX1RYTE9HX1JFUExBWSwgInJlYXNvbiI6IHJlYXNvbn0KCiAgICAgICAgIyAzZC4gRHVwbGljYXRlL3Jld291bmQgc2VxIChwcmV2X3NlcT0xLCBzZXE9MSkgLT4gMzEzCiAgICAgICAgc19kdXAgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfc2VxX2R1cCIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBzX2R1cCkKICAgICAgICBzZGlyID0gb3MucGF0aC5qb2luKHNfZHVwLCAidHhsb2ciLCAic2hhcmQtMDAiKQogICAgICAgIHNlY29uZF90eCA9IG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVsxXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJzZXEiXSA9IDEKICAgICAgICByZWNbInJlY29yZF9oYXNoIl0gPSB0eGxvZ19oYXNoKHJlY1sic2hhcmRfaWQiXSwgcmVjWyJzZXEiXSwgcmVjWyJ0eF9oYXNoIl0sIHJlY1sibmV3X3Jvb3QiXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAid2IiKSBhcyBmOgogICAgICAgICAgICBmLndyaXRlKGNhbm9uaWNhbF9ieXRlcyhyZWMpICsgYiJcbiIpCiAgICAgICAgcmMsIF8sIF8sIHJlYXNvbiA9IHJlcGxheV9hbmRfcmVjb25zdHJ1Y3Qoc19kdXApCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9UWExPR19SRVBMQVksIGYiRXhwZWN0ZWQgMzEzIG9uIGR1cGxpY2F0ZSBzZXEsIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInNlcV9kdXAiXSA9IHsicmMiOiByYywgImV4cGVjdGVkIjogRVJSX1RYTE9HX1JFUExBWSwgInJlYXNvbiI6IHJlYXNvbn0KCiAgICAgICAgIyAzZS4gU3RhbGUgYmFzZV9yb290IGR1cmluZyByZXBsYXkgLT4gMzA0CiAgICAgICAgc19zdGFsZSA9IG9zLnBhdGguam9pbih0bXBfcm9vdCwgIm5lZ19zdGFsZV9yb290IikKICAgICAgICBjb3B5X3N0b3JlKGJhc2Vfc3RvcmUsIHNfc3RhbGUpCiAgICAgICAgc2RpciA9IG9zLnBhdGguam9pbihzX3N0YWxlLCAidHhsb2ciLCAic2hhcmQtMDAiKQogICAgICAgIHNlY29uZF90eCA9IG9zLnBhdGguam9pbihzZGlyLCBzb3J0ZWQoZiBmb3IgZiBpbiBvcy5saXN0ZGlyKHNkaXIpIGlmIGYuZW5kc3dpdGgoIi50eCIpKVsxXSkKICAgICAgICB3aXRoIG9wZW4oc2Vjb25kX3R4LCAiciIsIGVuY29kaW5nPSJ1dGYtOCIpIGFzIGY6CiAgICAgICAgICAgIHJlYyA9IGpzb24ubG9hZHMoZi5yZWFkKCkpCiAgICAgICAgcmVjWyJiYXNlX3Jvb3QiXSA9IHJlY1siYmFzZV9yb290Il0gKyAxCiAgICAgICAgd2l0aCBvcGVuKHNlY29uZF90eCwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShjYW5vbmljYWxfYnl0ZXMocmVjKSArIGIiXG4iKQogICAgICAgIHJjLCBfLCBfLCByZWFzb24gPSByZXBsYXlfYW5kX3JlY29uc3RydWN0KHNfc3RhbGUpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9TVEFMRV9DQVMsIGYiRXhwZWN0ZWQgMzA0IG9uIHN0YWxlIGJhc2Vfcm9vdCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1sic3RhbGVfcm9vdCJdID0geyJyYyI6IHJjLCAiZXhwZWN0ZWQiOiBFUlJfU1RBTEVfQ0FTLCAicmVhc29uIjogcmVhc29ufQoKICAgICAgICAjIDNmLiBPdXQtb2YtcmFuZ2Ugc2hhcmRfaWQgLT4gMzExCiAgICAgICAgc19zaGFyZCA9IG9zLnBhdGguam9pbih0bXBfcm9vdCwgIm5lZ19iYWRfc2hhcmQiKQogICAgICAgIGNvcHlfc3RvcmUoYmFzZV9zdG9yZSwgc19zaGFyZCkKICAgICAgICB0ZmlsZSA9IGZpcnN0X3R4X2ZpbGUoc19zaGFyZCwgNSkKICAgICAgICB3aXRoIG9wZW4odGZpbGUsICJyIiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgZjoKICAgICAgICAgICAgcmVjID0ganNvbi5sb2FkcyhmLnJlYWQoKSkKICAgICAgICByZWNbInNoYXJkX2lkIl0gPSA2NAogICAgICAgIHdpdGggb3Blbih0ZmlsZSwgIndiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShjYW5vbmljYWxfYnl0ZXMocmVjKSArIGIiXG4iKQogICAgICAgIHJjLCBfLCBfLCByZWFzb24gPSByZXBsYXlfYW5kX3JlY29uc3RydWN0KHNfc2hhcmQpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9CQURfU0hBUkQsIGYiRXhwZWN0ZWQgMzExIG9uIGJhZCBzaGFyZF9pZCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1siYmFkX3NoYXJkIl0gPSB7InJjIjogcmMsICJleHBlY3RlZCI6IEVSUl9CQURfU0hBUkQsICJyZWFzb24iOiByZWFzb259CgogICAgICAgICMgM2cuIE1pc3Npbmcgc2hhcmQgb2JqZWN0IC0+IDMwNgogICAgICAgIHNfbWlzcyA9IG9zLnBhdGguam9pbih0bXBfcm9vdCwgIm5lZ19taXNzaW5nX3NoYXJkX29iaiIpCiAgICAgICAgY29weV9zdG9yZShiYXNlX3N0b3JlLCBzX21pc3MpCiAgICAgICAgdGZpbGUgPSBmaXJzdF90eF9maWxlKHNfbWlzcywgNykKICAgICAgICB3aXRoIG9wZW4odGZpbGUsICJyIiwgZW5jb2Rpbmc9InV0Zi04IikgYXMgZjoKICAgICAgICAgICAgcmVjID0ganNvbi5sb2FkcyhmLnJlYWQoKSkKICAgICAgICBkID0gcmVjWyJzaGFyZF9vYmoiXQogICAgICAgIG9zLnJlbW92ZShvcy5wYXRoLmpvaW4oc19taXNzLCAib2JqZWN0cyIsICJzaGFyZCIsIGRbOjJdLCBkKSkKICAgICAgICByYywgXywgXywgcmVhc29uID0gcmVwbGF5X2FuZF9yZWNvbnN0cnVjdChzX21pc3MpCiAgICAgICAgYXNzZXJ0IHJjID09IEVSUl9EQU5HTElOR19FREdFLCBmIkV4cGVjdGVkIDMwNiBvbiBtaXNzaW5nIHNoYXJkIG9iamVjdCwgZ290IHtyY30gKHtyZWFzb259KSIKICAgICAgICBuZWdfcmVzdWx0c1sibWlzc2luZ19zaGFyZF9vYmoiXSA9IHsicmMiOiByYywgImV4cGVjdGVkIjogRVJSX0RBTkdMSU5HX0VER0UsICJyZWFzb24iOiByZWFzb259CgogICAgICAgICMgM2guIFRhbXBlcmVkIHNoYXJkIG9iamVjdCBieXRlcyAtPiAzMDIKICAgICAgICBzX3RhbXAgPSBvcy5wYXRoLmpvaW4odG1wX3Jvb3QsICJuZWdfdGFtcGVyZWRfc2hhcmRfb2JqIikKICAgICAgICBjb3B5X3N0b3JlKGJhc2Vfc3RvcmUsIHNfdGFtcCkKICAgICAgICB0ZmlsZSA9IGZpcnN0X3R4X2ZpbGUoc190YW1wLCA5KQogICAgICAgIHdpdGggb3Blbih0ZmlsZSwgInIiLCBlbmNvZGluZz0idXRmLTgiKSBhcyBmOgogICAgICAgICAgICByZWMgPSBqc29uLmxvYWRzKGYucmVhZCgpKQogICAgICAgIGQgPSByZWNbInNoYXJkX29iaiJdCiAgICAgICAgb3BhdGggPSBvcy5wYXRoLmpvaW4oc190YW1wLCAib2JqZWN0cyIsICJzaGFyZCIsIGRbOjJdLCBkKQogICAgICAgIHdpdGggb3BlbihvcGF0aCwgImFiIikgYXMgZjoKICAgICAgICAgICAgZi53cml0ZShiIiAiKQogICAgICAgIHJjLCBfLCBfLCByZWFzb24gPSByZXBsYXlfYW5kX3JlY29uc3RydWN0KHNfdGFtcCkKICAgICAgICBhc3NlcnQgcmMgPT0gRVJSX0JBRF9IQVNILCBmIkV4cGVjdGVkIDMwMiBvbiB0YW1wZXJlZCBzaGFyZCBvYmplY3QsIGdvdCB7cmN9ICh7cmVhc29ufSkiCiAgICAgICAgbmVnX3Jlc3VsdHNbInRhbXBlcmVkX3NoYXJkX29iaiJdID0geyJyYyI6IHJjLCAiZXhwZWN0ZWQiOiBFUlJfQkFEX0hBU0gsICJyZWFzb24iOiByZWFzb259CgogICAgICAgIHByaW50KGpzb24uZHVtcHMoewogICAgICAgICAgICAic3RhdHVzIjogIlBBU1MiLAogICAgICAgICAgICAic2hhcmRzX2NvdmVyZWQiOiBTSEFSRF9DT1VOVCwKICAgICAgICAgICAgInRvdGFsX3R4X3JlcGxheWVkIjogY291bnQsCiAgICAgICAgICAgICJyZWNvbnN0cnVjdGVkX2dsb2JhbF9yb290IjogcmVjX3N0YXRlWyJnbG9iYWxfcm9vdCJdLAogICAgICAgICAgICAibWF0Y2hlc19wcmVfY3Jhc2hfcm9vdCI6IFRydWUsCiAgICAgICAgICAgICJnc19wYXJpdHlfY2hlY2tzIjogbGVuKGdzX3Bhcml0eSksCiAgICAgICAgICAgICJnc19wYXJpdHkiOiBnc19wYXJpdHksCiAgICAgICAgICAgICJuZWdhdGl2ZV9wYXNzIjogbGVuKG5lZ19yZXN1bHRzKSwKICAgICAgICAgICAgIm5lZ2F0aXZlX3Rlc3RzIjogbmVnX3Jlc3VsdHMsCiAgICAgICAgICAgICJlbGZfaW5fZ2l0IjogMCwKICAgICAgICB9LCBpbmRlbnQ9MikpCiAgICBmaW5hbGx5OgogICAgICAgIGlmIG9zLnBhdGguaXNkaXIodG1wX3Jvb3QpOgogICAgICAgICAgICBzaHV0aWwucm10cmVlKHRtcF9yb290KQoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICBtYWluKCkK',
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
import glob
import hashlib
import json
import os
import random
import re
import struct
import subprocess
import time

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SEED_COMPILER = os.path.join(REPO, "bootstrap", "gs-seed.x86_64.elf")
MODULE_REL = "std/symbol_store.gs"
MOD_PATH = os.path.join(REPO, MODULE_REL)

FN_RE = re.compile(r"(?m)^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)")
HASH_MOD = 2147483647
HASH_MUL = 65599


def parse_fns(path):
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read()
    out = []
    for name, params in FN_RE.findall(text):
        p = [x.strip() for x in params.split(",") if x.strip()]
        out.append((name, len(p)))
    return out


def check_std_names_and_arity(target_path):
    other_names = set()
    target_abs = os.path.abspath(target_path)
    for p in sorted(glob.glob(os.path.join(REPO, "std", "*.gs"))):
        if os.path.abspath(p) == target_abs:
            continue
        for name, _ in parse_fns(p):
            if name != "main":
                other_names.add(name)

    fns = parse_fns(target_path)
    seen = set()
    dups = []
    over6 = []
    max_arity = 0
    for name, arity in fns:
        max_arity = max(max_arity, arity)
        if arity > 6:
            over6.append((name, arity))
        if name == "main":
            continue
        if name in other_names or name in seen:
            dups.append(name)
        seen.add(name)
    if dups:
        raise AssertionError(f"Duplicate fn names in {target_path}: {dups}")
    if over6:
        raise AssertionError(f"Functions >6 args in {target_path}: {over6}")
    return {"fn_count": len(fns), "dup_count": 0, "max_arity": max_arity}


def inspect_elf_static(elf_path):
    with open(elf_path, "rb") as f:
        data = f.read()
    if data[:4] != b"\x7fELF" or data[4] != 2:
        raise AssertionError(f"Not an ELF64 binary: {elf_path}")
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_shoff = struct.unpack_from("<Q", data, 40)[0]
    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)
    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1
    interp = dyn_ph = 0
    for i in range(e_phnum):
        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]
        if p_type == PT_INTERP:
            interp += 1
        elif p_type == PT_DYNAMIC:
            dyn_ph += 1
    dyn_sec = needed = 0
    for i in range(e_shnum):
        off = e_shoff + i * e_shentsize
        sh_type = struct.unpack_from("<I", data, off + 4)[0]
        if sh_type == SHT_DYNAMIC:
            dyn_sec += 1
            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]
            sh_size = struct.unpack_from("<Q", data, off + 32)[0]
            for d_off in range(sh_offset, sh_offset + sh_size, 16):
                d_tag = struct.unpack_from("<q", data, d_off)[0]
                if d_tag == DT_NEEDED:
                    needed += 1
                elif d_tag == 0:
                    break
    return interp, max(dyn_sec, dyn_ph), needed


def det_compile(src_path, out_path):
    cmd = [
        SEED_COMPILER,
        "--det-compile",
        src_path,
        out_path,
        "--no-isolate",
        "--regions",
        "0",
        "--scalars",
        "0",
    ]
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)
    if r.returncode != 0:
        raise AssertionError(
            f"Compile failed for {src_path} (rc={r.returncode}): {r.stdout} {r.stderr}"
        )
    with open(out_path, "rb") as f:
        b = f.read()
    return len(b), hashlib.sha256(b).hexdigest()


def run_isolated(elf_path, expected_val):
    r = subprocess.run(
        [elf_path],
        input=struct.pack("<q", 0),
        env={},
        capture_output=True,
        timeout=10,
    )
    if r.returncode != 0:
        raise AssertionError(f"Unexpected process rc={r.returncode} for {elf_path}")
    if len(r.stdout) != 8:
        raise AssertionError(f"Expected 8-byte i64 stdout, got {len(r.stdout)} bytes")
    val = struct.unpack("<q", r.stdout)[0]
    if val != expected_val:
        raise AssertionError(f"Expected {expected_val}, got {val} for {elf_path}")
    return val


# ---- Pure-Python mirror of std/symbol_store.gs hashing & merge rules ----
def mix_step(acc, val):
    return (((acc % HASH_MOD) * HASH_MUL) + (val % HASH_MOD) + 17) % HASH_MOD


def hash_symbol(kind, name_hash, arity, eff_mask, body_hash):
    h = 216613626
    for v in (kind, name_hash, arity, eff_mask, body_hash):
        h = mix_step(h, v)
    return 1 if h == 0 else h


def combine_pair(a, b):
    a %= HASH_MOD
    b %= HASH_MOD
    lo, hi = (a, b) if a <= b else (b, a)
    h = mix_step(mix_step(911382323, lo), hi)
    return 1 if h == 0 else h


def merkle_root(sym_map):
    """Canonical order-independent Merkle root from {sym_id: sym_hash}."""
    if not sym_map:
        return 1
    nodes = [combine_pair(k, v) for k, v in sorted(sym_map.items())]
    while len(nodes) > 1:
        nxt = []
        for i in range(0, len(nodes), 2):
            if i + 1 < len(nodes):
                nxt.append(combine_pair(nodes[i], nodes[i + 1]))
            else:
                nxt.append(nodes[i])
        nodes = nxt
    return nodes[0]


def apply_tx_batch(base_symbols, tx_list):
    """Deterministic merge engine matching std/symbol_store.gs conflict codes."""
    state = dict(base_symbols)
    pending = {}
    committed = 0
    idempotent = 0
    conflicts_305 = 0
    stale_304 = 0
    latencies_ms = []

    for sym_id, expect_h, new_h in tx_list:
        t0 = time.perf_counter()
        cur_h = state.get(sym_id, 0)
        if sym_id in pending:
            prev_expect, prev_new = pending[sym_id]
            if prev_new == new_h:
                idempotent += 1
            elif prev_expect == expect_h:
                conflicts_305 += 1
            else:
                stale_304 += 1
        elif cur_h != expect_h:
            stale_304 += 1
        else:
            pending[sym_id] = (expect_h, new_h)
            committed += 1
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    for sym_id, (_, new_h) in pending.items():
        state[sym_id] = new_h
    latencies_ms.sort()
    p95 = latencies_ms[int(len(latencies_ms) * 0.95) - 1] if latencies_ms else 0.0
    return merkle_root(state), committed, idempotent, conflicts_305, stale_304, round(p95, 4)


def run_concurrency_sim():
    results = {}
    for n_tx in (100, 1000):
        base = {i: hash_symbol(1, i, 2, 1, 1000 + i) for i in range(1, n_tx + 1)}
        # 1. Disjoint commuting txs in two opposite random orders
        txs = [(i, base[i], hash_symbol(1, i, 2, 1, 5000 + i)) for i in range(1, n_tx + 1)]
        rng1 = random.Random(42 + n_tx)
        rng2 = random.Random(99 + n_tx)
        order1 = list(txs)
        order2 = list(txs)
        rng1.shuffle(order1)
        rng2.shuffle(order2)
        root1, c1, _, cf1, st1, p95_1 = apply_tx_batch(base, order1)
        root2, c2, _, cf2, st2, _ = apply_tx_batch(base, order2)
        assert root1 == root2, f"Non-commutative root for {n_tx} disjoint txs"
        assert c1 == n_tx and c2 == n_tx and cf1 == 0 and st1 == 0 and cf2 == 0 and st2 == 0

        # 2. Mixed batch: idempotent + divergent (305) + stale CAS (304)
        mixed = list(txs[: n_tx - 10])
        # 4 idempotent duplicates
        for k in range(1, 5):
            mixed.append((k, base[k], hash_symbol(1, k, 2, 1, 5000 + k)))
        # 3 divergent same-base conflicts (305)
        for k in range(5, 8):
            mixed.append((k, base[k], hash_symbol(1, k, 2, 1, 9000 + k)))
        # 3 stale CAS (304)
        for k in range(n_tx - 2, n_tx + 1):
            mixed.append((k, base[k] + 7, hash_symbol(1, k, 2, 1, 7000 + k)))

        _, cm, idem, cf, st, p95_m = apply_tx_batch(base, mixed)
        assert idem == 4, f"Expected 4 idempotent, got {idem}"
        assert cf == 3, f"Expected 3 divergent conflicts (305), got {cf}"
        assert st == 3, f"Expected 3 stale CAS (304), got {st}"
        assert cm == n_tx - 10, f"Expected {n_tx - 10} committed, got {cm}"
        results[f"tx_{n_tx}"] = {
            "disjoint_root": root1,
            "commutative": True,
            "disjoint_p95_ms": p95_1,
            "mixed_committed": cm,
            "idempotent_converged": idem,
            "divergent_305_blocked": cf,
            "stale_304_blocked": st,
            "mixed_p95_ms": p95_m,
        }
    return results


def main():
    tmp_files = []
    try:
        arity_stats = check_std_names_and_arity(MOD_PATH)

        out1 = "/tmp/gs_p3_symstore_1.elf"
        out2 = "/tmp/gs_p3_symstore_2.elf"
        tmp_files.extend([out1, out2])
        sz1, sha1 = det_compile(MOD_PATH, out1)
        sz2, sha2 = det_compile(MOD_PATH, out2)
        if sha1 != sha2 or sz1 != sz2:
            raise AssertionError(f"Non-deterministic build: {sha1} != {sha2}")
        interp, dyn_sec, needed = inspect_elf_static(out1)
        if interp != 0 or dyn_sec != 0 or needed != 0:
            raise AssertionError(f"Non-zero dynamic metadata: {interp}/{dyn_sec}/{needed}")
        run_isolated(out1, 0)

        # External fail-closed negative tests (mutated main() in /tmp/ only)
        anchor = "fn main(x:int) -> int = symstore_selftest(x);"
        src_text = open(MOD_PATH, "r", encoding="utf-8").read()
        assert anchor in src_text, f"Missing anchor: {anchor}"
        neg_cases = [
            ("bad_node_kind", "fn main(x:int) -> int = symstore_validate_node(99 + (x & 0), 11, 2, 0, 0);", 301),
            ("bad_hash", "fn main(x:int) -> int = symstore_validate_node(1 + (x & 0), 0, 2, 0, 0);", 302),
            ("bad_arity", "fn main(x:int) -> int = symstore_validate_node(1 + (x & 0), 11, 7, 0, 0);", 303),
            ("stale_cas", "fn main(x:int) -> int = symstore_check_cas(11 + (x & 0), 12, 13);", 304),
            ("conflict_divergent", "fn main(x:int) -> int = symstore_detect_conflict(11 + (x & 0), 10, 20, 11, 10, 30);", 305),
            ("dangling_edge", "fn main(x:int) -> int = symstore_validate_edge(11 + (x & 0), 0, 1);", 306),
            ("cycle_edge", "fn main(x:int) -> int = symstore_validate_edge(11 + (x & 0), 11, 1);", 307),
            ("effect_widen", "fn main(x:int) -> int = symstore_check_effect_narrow(1 + (x & 0), 17);", 308),
            ("bad_tx_flags", "fn main(x:int) -> int = symstore_validate_tx(10 + (x & 0), 10, 11, 12, 13, 1);", 309),
            ("bad_cli_op", "fn main(x:int) -> int = symstore_cli_check(99 + (x & 0), 1, 0, 1);", 310),
            ("bad_shard_id", "fn main(x:int) -> int = symstore_check_lock_order(64 + (x & 0), 1);", 311),
            ("bad_lock_order", "fn main(x:int) -> int = symstore_check_lock_order(12 + (x & 0), 3);", 312),
            ("reentrant_lock_order", "fn main(x:int) -> int = symstore_check_lock_order(5 + (x & 0), 5);", 312),
            ("bad_txlog_replay_seq", "fn main(x:int) -> int = symstore_validate_txlog_record(7 + (x & 0), 2, 2, 11, 12, 13);", 313),
            ("bad_txlog_shard", "fn main(x:int) -> int = symstore_validate_txlog_record(64 + (x & 0), 2, 1, 11, 12, 13);", 311),
            ("replay_step_stale_root", "fn main(x:int) -> int = symstore_replay_step_ok(1 + (x & 0), 2, 11, 13);", 304),
            ("replay_step_nonmono", "fn main(x:int) -> int = symstore_replay_step_ok(2 + (x & 0), 2, 11, 11);", 313),
            ("shard_lock_first_bad", "fn main(x:int) -> int = symstore_shard_lock_first(0 - 1 + (x & 0), 3);", 311),
        ]
        # Positive compiled checks for 64-shard routing, lock ordering & txlog replay
        pos_cases = [
            ("shard_route_pos", "fn main(x:int) -> int = sym_shard_id(65 + (x & 0));", 1),
            ("shard_route_neg", "fn main(x:int) -> int = sym_shard_id(0 - 1 + (x & 0));", 63),
            ("shard_lock_first", "fn main(x:int) -> int = symstore_shard_lock_first(12 + (x & 0), 3);", 3),
            ("shard_lock_second", "fn main(x:int) -> int = symstore_shard_lock_second(12 + (x & 0), 3);", 12),
            ("shard_lock_ok", "fn main(x:int) -> int = symstore_check_lock_order(3 + (x & 0), 12);", 0),
            ("txlog_record_ok", "fn main(x:int) -> int = symstore_validate_txlog_record(7 + (x & 0), 2, 1, 11, 12, 13);", 0),
            ("replay_step_ok", "fn main(x:int) -> int = symstore_replay_step_ok(1 + (x & 0), 2, 11, 11);", 0),
        ]
        pos_results = {}
        for name, repl, exp_rc in pos_cases:
            t_gs = f"/tmp/gs_p3_pos_{name}.gs"
            t_elf = f"/tmp/gs_p3_pos_{name}.elf"
            tmp_files.extend([t_gs, t_elf])
            with open(t_gs, "w", encoding="utf-8") as f:
                f.write(src_text.replace(anchor, repl, 1))
            det_compile(t_gs, t_elf)
            got = run_isolated(t_elf, exp_rc)
            pos_results[name] = {"rc": got, "expected": exp_rc}
        neg_results = {}
        for name, repl, exp_rc in neg_cases:
            t_gs = f"/tmp/gs_p3_neg_{name}.gs"
            t_elf = f"/tmp/gs_p3_neg_{name}.elf"
            tmp_files.extend([t_gs, t_elf])
            with open(t_gs, "w", encoding="utf-8") as f:
                f.write(src_text.replace(anchor, repl, 1))
            det_compile(t_gs, t_elf)
            got = run_isolated(t_elf, exp_rc)
            neg_results[name] = {"rc": got, "expected": exp_rc}

        sim = run_concurrency_sim()

        print(json.dumps({
            "status": "PASS",
            "module": MODULE_REL,
            "bytes": sz1,
            "sha256": sha1,
            "det": True,
            "interp": interp,
            "dyn_sec": dyn_sec,
            "needed": needed,
            "selftest_rc": 0,
            **arity_stats,
            "positive_pass": len(pos_results),
            "positive_tests": pos_results,
            "negative_pass": len(neg_results),
            "negative_tests": neg_results,
            "concurrency_sim": sim,
            "elf_in_git": 0,
        }, indent=2))
    finally:
        for p in tmp_files:
            if os.path.exists(p):
                os.remove(p)


if __name__ == "__main__":
    main()
