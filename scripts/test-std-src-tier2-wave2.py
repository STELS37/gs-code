#!/usr/bin/env python3
"""Verify pure-GS zero-libc replacements for retired Tier 2 src/*.mjs files (wave 2).

Covers 15 retired Tier 2 src/ modules:
  11 from selfhost-pure-gs/gates/src-remaining-mjs-w2-closeout/
  + 4 from selfhost-pure-gs/gates/src-adapters-policy-closeout/
  + master gate src_remaining_mjs_w2_master_gate.gs

Builds temporary zero-libc ELF64 binaries strictly into /tmp/ and removes them in finally:.
"""
# --- Unified runner subcommand dispatch (consolidated Python wrappers) ---
def _gs_maybe_dispatch_embedded() -> None:
    import base64 as _b64, sys as _sys
    _EMBS = {
    '--wave3': 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJWZXJpZnkgcHVyZS1HUyB6ZXJvLWxpYmMgcmVwbGFjZW1lbnRzIGZvciByZXRpcmVkIFRpZXIgMiBzcmMvKi5tanMgZmlsZXMgKHdhdmUgMyBmaW5hbCkuCgpDb3ZlcnMgdGhlIHJlbWFpbmluZyAxOCBUaWVyIDIgc3JjLyBtb2R1bGVzIHRvIGJyaW5nIE9SSUdJTl9NQUlOX01KU19DT1VOVCAyMyAtPiA1IChUaWVyIDMgb25seSk6CiAgLSAxMiBwb2xpY3kgY29yZXMgZnJvbSBzZWxmaG9zdC1wdXJlLWdzL2dhdGVzL3NyYy1yZW1haW5pbmctbWpzLWNsb3Nlb3V0LwogIC0gMiBwb2xpY3kgY29yZXMgZnJvbSBzZWxmaG9zdC1wdXJlLWdzL2dhdGVzL3NyYy1hZGFwdGVycy1wb2xpY3ktY2xvc2VvdXQvICh0eXBlc2NyaXB0LCBuYXRpdmUtcGFyc2VyKQogIC0gMyBjb3JlIG1vZHVsZXMgZnJvbSBzZWxmaG9zdC1wdXJlLWdzL2dhdGVzL3NyYy1yZXNpZHVhbC1jbG9zZW91dC8gKG5hdGl2ZS1wYXRoLCBuYXRpdmUtb3JkZXJlZC1wYWdlLCBuYXRpdmUtdmVjdG9yKQogIC0gMSBjb3JlIGVuZ2luZSBmcm9tIHNlbGZob3N0LXB1cmUtZ3MvZ2F0ZXMvZXZvbHV0aW9uLWVuZ2luZS1ncy8gKGV2b2x1dGlvbikKICArIG1hc3RlciBnYXRlIHNyY19yZW1haW5pbmdfbWpzX21hc3Rlcl9nYXRlLmdzCgpCdWlsZHMgdGVtcG9yYXJ5IHplcm8tbGliYyBFTEY2NCBiaW5hcmllcyBzdHJpY3RseSBpbnRvIC90bXAvIGFuZCByZW1vdmVzIHRoZW0gaW4gZmluYWxseTouCiIiIgppbXBvcnQgaGFzaGxpYgppbXBvcnQgb3MKaW1wb3J0IHJlCmltcG9ydCBzdHJ1Y3QKaW1wb3J0IHN1YnByb2Nlc3MKZnJvbSBwYXRobGliIGltcG9ydCBQYXRoCgpST09UID0gUGF0aChfX2ZpbGVfXykucmVzb2x2ZSgpLnBhcmVudC5wYXJlbnQKQ09NUElMRVIgPSBST09UIC8gInNjcmlwdHMiIC8gImdzLXNlbGZob3N0LWNvbXBpbGUuc2giClJFTV9ESVIgPSBST09UIC8gInNlbGZob3N0LXB1cmUtZ3MiIC8gImdhdGVzIiAvICJzcmMtcmVtYWluaW5nLW1qcy1jbG9zZW91dCIKQURfRElSID0gUk9PVCAvICJzZWxmaG9zdC1wdXJlLWdzIiAvICJnYXRlcyIgLyAic3JjLWFkYXB0ZXJzLXBvbGljeS1jbG9zZW91dCIKUkVTX0RJUiA9IFJPT1QgLyAic2VsZmhvc3QtcHVyZS1ncyIgLyAiZ2F0ZXMiIC8gInNyYy1yZXNpZHVhbC1jbG9zZW91dCIKRVZPX0RJUiA9IFJPT1QgLyAic2VsZmhvc3QtcHVyZS1ncyIgLyAiZ2F0ZXMiIC8gImV2b2x1dGlvbi1lbmdpbmUtZ3MiCgpQT0xJQ1lfVEFSR0VUUyA9IFsKICAgICgic3JjL25hdGl2ZS1jb2RlZ2VuLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX2NvZGVnZW5fcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtbGFuZ3VhZ2UubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfbGFuZ3VhZ2VfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtbGluZWFyLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX2xpbmVhcl9wb2xpY3kuZ3MiKSwKICAgICgic3JjL25hdGl2ZS1tYWNoaW5lLWxpbnV4LWZyb250ZW5kLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX21hY2hpbmVfbGludXhfZnJvbnRlbmRfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtbWFjaGluZS1saW51eC5tanMiLCBSRU1fRElSIC8gIm5hdGl2ZV9tYWNoaW5lX2xpbnV4X3BvbGljeS5ncyIpLAogICAgKCJzcmMvbmF0aXZlLXBhcnNlci1ncmFwaC5tanMiLCBSRU1fRElSIC8gIm5hdGl2ZV9wYXJzZXJfZ3JhcGhfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtcHJpbWFyeS1kaXJlY3RvcnkubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfcHJpbWFyeV9kaXJlY3RvcnlfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtcHJvb2YubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfcHJvb2ZfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtcmFzdGVyLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX3Jhc3Rlcl9wb2xpY3kuZ3MiKSwKICAgICgic3JjL25hdGl2ZS1yZWNvcmQtYnVmZmVyLm1qcyIsIFJFTV9ESVIgLyAibmF0aXZlX3JlY29yZF9idWZmZXJfcG9saWN5LmdzIiksCiAgICAoInNyYy9uYXRpdmUtc291cmNlLXZpZXcubWpzIiwgUkVNX0RJUiAvICJuYXRpdmVfc291cmNlX3ZpZXdfcG9saWN5LmdzIiksCiAgICAoInNyYy9zbmFwc2hvdC5tanMiLCBSRU1fRElSIC8gInNuYXBzaG90X3BvbGljeS5ncyIpLAogICAgKCJzcmMvYWRhcHRlcnMvdHlwZXNjcmlwdC5tanMiLCBBRF9ESVIgLyAiYWRhcHRlcl90eXBlc2NyaXB0X3BvbGljeS5ncyIpLAogICAgKCJzcmMvbmF0aXZlLXBhcnNlci5tanMiLCBBRF9ESVIgLyAic3JjX25hdGl2ZV9wYXJzZXJfcG9saWN5LmdzIiksCl0KCk1BU1RFUl9HQVRFID0gUkVNX0RJUiAvICJzcmNfcmVtYWluaW5nX21qc19tYXN0ZXJfZ2F0ZS5ncyIKCgpkZWYgc2hhMjU2X2ZpbGUocDogUGF0aCkgLT4gc3RyOgogICAgcmV0dXJuIGhhc2hsaWIuc2hhMjU2KHAucmVhZF9ieXRlcygpKS5oZXhkaWdlc3QoKQoKCmRlZiBwYXJzZV9wb2xpY3lfbWV0YShnc19wYXRoOiBQYXRoKSAtPiB0dXBsZVtpbnQsIGludCwgaW50LCBpbnQsIGludCwgaW50LCBpbnRdOgogICAgc3JjID0gZ3NfcGF0aC5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikKICAgIG1faW52ID0gcmUuc2VhcmNoKAogICAgICAgIHIiSW52YXJpYW50OlxzKmxvYz0oXGQrKSxccypieXRlcz0oXGQrKSxccypmbnM9KFxkKyksXHMqY2xhc3Nlcz0oXGQrKSxccyppbXBvcnRzPShcZCspIiwKICAgICAgICBzcmMsCiAgICApCiAgICBpZiBub3QgbV9pbnY6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTUlTU0lOR19JTlZBUklBTlQgaW4ge2dzX3BhdGh9IikKICAgIGxvYywgbmJ5dGVzLCBmbnMsIGNscywgaW1wID0gKGludCh4KSBmb3IgeCBpbiBtX2ludi5ncm91cHMoKSkKICAgIG1fc2NvcmUgPSByZS5zZWFyY2gociJcKFwobG9jIFwqIChcZCspXCkgXCsgZm5zIFwrIChcZCspXCkiLCBzcmMpCiAgICBpZiBub3QgbV9zY29yZToKICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJNSVNTSU5HX1NDT1JFX0ZPUk1VTEEgaW4ge2dzX3BhdGh9IikKICAgIG11bHQsIG9mZnNldCA9IGludChtX3Njb3JlLmdyb3VwKDEpKSwgaW50KG1fc2NvcmUuZ3JvdXAoMikpCiAgICByZXR1cm4gbG9jLCBuYnl0ZXMsIGZucywgY2xzLCBpbXAsIG11bHQsIG9mZnNldAoKCmRlZiBjb21waWxlX3NjYWxhcihzcmM6IFBhdGgsIG91dF9wYXRoOiBQYXRoLCBzY2FsYXJzOiBpbnQgPSA4KSAtPiBOb25lOgogICAgcmVzID0gc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgWwogICAgICAgICAgICAiYmFzaCIsCiAgICAgICAgICAgIHN0cihDT01QSUxFUiksCiAgICAgICAgICAgIHN0cihzcmMpLAogICAgICAgICAgICBzdHIob3V0X3BhdGgpLAogICAgICAgICAgICAiLS1vcmRpbmFsIiwgIi0xIiwKICAgICAgICAgICAgIi0tcmVnaW9ucyIsICIwIiwKICAgICAgICAgICAgIi0tc2NhbGFycyIsIHN0cihzY2FsYXJzKSwKICAgICAgICAgICAgIi0tc2NhbGFyLXJlc3VsdCIsCiAgICAgICAgXSwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIHRleHQ9VHJ1ZSwKICAgICAgICB0aW1lb3V0PTkwLAogICAgKQogICAgaWYgcmVzLnJldHVybmNvZGUgIT0gMDoKICAgICAgICByYWlzZSBSdW50aW1lRXJyb3IoZiJjb21waWxlIGZhaWxlZCBmb3Ige3NyYy5uYW1lfToge3Jlcy5zdGRvdXR9XG57cmVzLnN0ZGVycn0iKQogICAgb3MuY2htb2Qob3V0X3BhdGgsIDBvNzU1KQoKCmRlZiBjaGVja196ZXJvX2xpYmMoZWxmOiBQYXRoKSAtPiB0dXBsZVtpbnQsIGludCwgaW50XToKICAgIGxfb3V0ID0gc3VicHJvY2Vzcy5ydW4oWyJyZWFkZWxmIiwgIi1sIiwgc3RyKGVsZildLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUsIGNoZWNrPVRydWUpLnN0ZG91dAogICAgZF9vdXQgPSBzdWJwcm9jZXNzLnJ1bihbInJlYWRlbGYiLCAiLWQiLCBzdHIoZWxmKV0sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgY2hlY2s9VHJ1ZSkuc3Rkb3V0CiAgICByZXR1cm4gbF9vdXQuY291bnQoIklOVEVSUCIpLCBsX291dC5jb3VudCgiRFlOQU1JQyIpLCBkX291dC5jb3VudCgiTkVFREVEIikKCgpkZWYgcnVuX3NjYWxhcihlbGY6IFBhdGgsIHNjYWxhcnM6IGludCwgKmFyZ3M6IGludCkgLT4gaW50OgogICAgcGFkZGVkID0gbGlzdChhcmdzKSArIFswXSAqIChzY2FsYXJzIC0gbGVuKGFyZ3MpKQogICAgcGF5bG9hZCA9IHN0cnVjdC5wYWNrKGYiPHtzY2FsYXJzfXEiLCAqcGFkZGVkWzpzY2FsYXJzXSkKICAgIHJlcyA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtzdHIoZWxmKV0sCiAgICAgICAgaW5wdXQ9cGF5bG9hZCwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIGVudj17IlBBVEgiOiAiIn0sCiAgICAgICAgdGltZW91dD0xMCwKICAgICkKICAgIGlmIHJlcy5yZXR1cm5jb2RlICE9IDA6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYidW5leHBlY3RlZCByYz17cmVzLnJldHVybmNvZGV9IGZvciB7ZWxmLm5hbWV9IGFyZ3M9e2FyZ3N9IikKICAgIGlmIGxlbihyZXMuc3Rkb3V0KSAhPSA4OgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmInVuZXhwZWN0ZWQgc3Rkb3V0IGxlbj17bGVuKHJlcy5zdGRvdXQpfSBmb3Ige2VsZi5uYW1lfSIpCiAgICByZXR1cm4gc3RydWN0LnVucGFjaygiPHEiLCByZXMuc3Rkb3V0KVswXQoKCmRlZiB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoOiBQYXRoLCB0YWc6IHN0ciwgc2NhbGFyczogaW50LCB0bXBfZmlsZXM6IGxpc3RbUGF0aF0pIC0+IHR1cGxlW1BhdGgsIHN0cl06CiAgICBpZiBub3QgZ3NfcGF0aC5pc19maWxlKCk6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTUlTU0lOR19HUzoge2dzX3BhdGh9IikKICAgIGUxID0gUGF0aChmIi90bXAvZ3NfdDJ3M197dGFnfV8xLmVsZiIpCiAgICBlMiA9IFBhdGgoZiIvdG1wL2dzX3QydzNfe3RhZ31fMi5lbGYiKQogICAgdG1wX2ZpbGVzLmV4dGVuZChbZTEsIGUyXSkKICAgIGNvbXBpbGVfc2NhbGFyKGdzX3BhdGgsIGUxLCBzY2FsYXJzPXNjYWxhcnMpCiAgICBjb21waWxlX3NjYWxhcihnc19wYXRoLCBlMiwgc2NhbGFycz1zY2FsYXJzKQogICAgaDEsIGgyID0gc2hhMjU2X2ZpbGUoZTEpLCBzaGEyNTZfZmlsZShlMikKICAgIGlmIGgxICE9IGgyOgogICAgICAgIHJhaXNlIFJ1bnRpbWVFcnJvcihmIk5PTl9ERVQgZm9yIHtnc19wYXRoLm5hbWV9OiB7aDF9ICE9IHtoMn0iKQogICAgaSwgZCwgbiA9IGNoZWNrX3plcm9fbGliYyhlMSkKICAgIGlmIChpLCBkLCBuKSAhPSAoMCwgMCwgMCk6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKGYiTk9UX1pFUk9fTElCQyBmb3Ige2dzX3BhdGgubmFtZX06IElOVEVSUD17aX0gRFlOPXtkfSBORUVERUQ9e259IikKICAgIHJldHVybiBlMSwgaDEKCgpkZWYgbWFpbigpIC0+IE5vbmU6CiAgICB0bXBfZmlsZXM6IGxpc3RbUGF0aF0gPSBbXQogICAgdW5pcXVlX3NoYXM6IHNldFtzdHJdID0gc2V0KCkKICAgIHBhc3NlZF9jaGVja3MgPSAwCiAgICB0cnk6CiAgICAgICAgIyAxLiAxNCBwb2xpY3ktaW52YXJpYW50IGNvcmVzCiAgICAgICAgZm9yIGlkeCwgKG1qc19yZWwsIGdzX3BhdGgpIGluIGVudW1lcmF0ZShQT0xJQ1lfVEFSR0VUUyk6CiAgICAgICAgICAgIGxvYywgbmJ5dGVzLCBmbnMsIGNscywgaW1wLCBtdWx0LCBvZmZzZXQgPSBwYXJzZV9wb2xpY3lfbWV0YShnc19wYXRoKQogICAgICAgICAgICBlMSwgaDEgPSB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoLCBmInBvbF97aWR4fSIsIDgsIHRtcF9maWxlcykKICAgICAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDgsIDAsIGxvYywgbmJ5dGVzLCBmbnMsIGNscywgaW1wKSA9PSAwLCBmInttanNfcmVsfSBleGFjdCBmYWlsIgogICAgICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgOCwgMCwgbG9jICsgMSwgbmJ5dGVzLCBmbnMsIGNscywgaW1wKSA9PSAxMDEsIGYie21qc19yZWx9IGxvYyB0YW1wZXIgZmFpbCIKICAgICAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDgsIDAsIGxvYywgbmJ5dGVzICsgMSwgZm5zLCBjbHMsIGltcCkgPT0gMTAyLCBmInttanNfcmVsfSBieXRlcyB0YW1wZXIgZmFpbCIKICAgICAgICAgICAgd2FudF9zY29yZSA9IChsb2MgKiBtdWx0KSArIGZucyArIG9mZnNldAogICAgICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgOCwgMSwgbG9jLCBmbnMpID09IHdhbnRfc2NvcmUsIGYie21qc19yZWx9IHNjb3JlIGZhaWwiCiAgICAgICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA4LCA5OSwgMCwgMCkgPT0gMjAxLCBmInttanNfcmVsfSB1bmtub3duIG9wIGZhaWwiCiAgICAgICAgICAgIHVuaXF1ZV9zaGFzLmFkZChoMSkKICAgICAgICAgICAgcGFzc2VkX2NoZWNrcyArPSA1CiAgICAgICAgICAgIHByaW50KGYiUEFTUzoge2dzX3BhdGgubmFtZX0gKHttanNfcmVsfSkgREVUPXRydWUgc2hhMTI9e2gxWzoxMl19IElOVEVSUD0wIERZTl9TRUM9MCBORUVERUQ9MCBjaGVja3M9NS81IikKCiAgICAgICAgIyAyLiBzcmMvbmF0aXZlLXBhdGgubWpzIC0+IG5hdGl2ZV9wYXRoX2NvcmUuZ3MgKDMgc2NhbGFycykKICAgICAgICBnc19wYXRoID0gUkVTX0RJUiAvICJuYXRpdmVfcGF0aF9jb3JlLmdzIgogICAgICAgIGUxLCBoMSA9IHZlcmlmeV9kZXRfemVyb19saWJjKGdzX3BhdGgsICJwYXRoIiwgMywgdG1wX2ZpbGVzKQogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCAzLCAwLCAwLCAwKSA9PSAwLCAibmF0aXZlLXBhdGggc2VsZnRlc3QgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgMywgMSwgMiwgMCkgPT0gNiwgIm5hdGl2ZS1wYXRoIGN1YmljIGFyaXR5IGZhaWwiCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDMsIDIsIDAsIDApID09IDEsICJuYXRpdmUtcGF0aCBtb3ZlIHRyYW5zaXRpb24gZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgMywgMywgMCwgMCkgPT0gOTMwMiwgIm5hdGl2ZS1wYXRoIGNvcmVfaWQgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgMywgOTksIDAsIDApID09IDExLCAibmF0aXZlLXBhdGggdW5rbm93biBtb2RlIGZhaWwiCiAgICAgICAgdW5pcXVlX3NoYXMuYWRkKGgxKQogICAgICAgIHBhc3NlZF9jaGVja3MgKz0gNQogICAgICAgIHByaW50KGYiUEFTUzoge2dzX3BhdGgubmFtZX0gKHNyYy9uYXRpdmUtcGF0aC5tanMpIERFVD10cnVlIHNoYTEyPXtoMVs6MTJdfSBJTlRFUlA9MCBEWU5fU0VDPTAgTkVFREVEPTAgY2hlY2tzPTUvNSIpCgogICAgICAgICMgMy4gc3JjL25hdGl2ZS1vcmRlcmVkLXBhZ2UubWpzIC0+IG5hdGl2ZV9vcmRlcmVkX3BhZ2VfY29yZS5ncyAoNSBzY2FsYXJzKQogICAgICAgIGdzX3BhdGggPSBSRVNfRElSIC8gIm5hdGl2ZV9vcmRlcmVkX3BhZ2VfY29yZS5ncyIKICAgICAgICBlMSwgaDEgPSB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoLCAib3BhZ2UiLCA1LCB0bXBfZmlsZXMpCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDUsIDAsIDAsIDAsIDAsIDApID09IDAsICJuYXRpdmUtb3JkZXJlZC1wYWdlIHNlbGZ0ZXN0IGZhaWwiCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDUsIDEsIDE2LCAxLCAyLCA4KSA9PSAwLCAibmF0aXZlLW9yZGVyZWQtcGFnZSB2YWxpZCBndWFyZCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA1LCAxLCAxNiwgMSwgMiwgOSkgPT0gMjUsICJuYXRpdmUtb3JkZXJlZC1wYWdlIG9vYiB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgNSwgMywgMCwgMCwgMCwgMCkgPT0gOTMwMywgIm5hdGl2ZS1vcmRlcmVkLXBhZ2UgY29yZV9pZCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA1LCA5OSwgMCwgMCwgMCwgMCkgPT0gMTEsICJuYXRpdmUtb3JkZXJlZC1wYWdlIHVua25vd24gbW9kZSBmYWlsIgogICAgICAgIHVuaXF1ZV9zaGFzLmFkZChoMSkKICAgICAgICBwYXNzZWRfY2hlY2tzICs9IDUKICAgICAgICBwcmludChmIlBBU1M6IHtnc19wYXRoLm5hbWV9IChzcmMvbmF0aXZlLW9yZGVyZWQtcGFnZS5tanMpIERFVD10cnVlIHNoYTEyPXtoMVs6MTJdfSBJTlRFUlA9MCBEWU5fU0VDPTAgTkVFREVEPTAgY2hlY2tzPTUvNSIpCgogICAgICAgICMgNC4gc3JjL25hdGl2ZS12ZWN0b3IubWpzIC0+IG5hdGl2ZV92ZWN0b3JfY29yZS5ncyAoNiBzY2FsYXJzKQogICAgICAgIGdzX3BhdGggPSBSRVNfRElSIC8gIm5hdGl2ZV92ZWN0b3JfY29yZS5ncyIKICAgICAgICBlMSwgaDEgPSB2ZXJpZnlfZGV0X3plcm9fbGliYyhnc19wYXRoLCAidmVjIiwgNiwgdG1wX2ZpbGVzKQogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCAwLCAwLCAwLCAwLCAwLCAwKSA9PSAwLCAibmF0aXZlLXZlY3RvciBzZWxmdGVzdCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCAxLCAxNTAsIDEwMCwgMCwgMCwgMCkgPT0gMTAwLCAibmF0aXZlLXZlY3RvciBjbGFtcCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCAyLCAwLCAxLCAyLCAzLCA1KSA9PSAxLCAibmF0aXZlLXZlY3RvciB2aXMgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgNiwgMywgMCwgMCwgMCwgMCwgMCkgPT0gOTMwMSwgIm5hdGl2ZS12ZWN0b3IgY29yZV9pZCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA2LCA5OSwgMCwgMCwgMCwgMCwgMCkgPT0gMTEsICJuYXRpdmUtdmVjdG9yIHVua25vd24gbW9kZSBmYWlsIgogICAgICAgIHVuaXF1ZV9zaGFzLmFkZChoMSkKICAgICAgICBwYXNzZWRfY2hlY2tzICs9IDUKICAgICAgICBwcmludChmIlBBU1M6IHtnc19wYXRoLm5hbWV9IChzcmMvbmF0aXZlLXZlY3Rvci5tanMpIERFVD10cnVlIHNoYTEyPXtoMVs6MTJdfSBJTlRFUlA9MCBEWU5fU0VDPTAgTkVFREVEPTAgY2hlY2tzPTUvNSIpCgogICAgICAgICMgNS4gc3JjL2V2b2x1dGlvbi5tanMgLT4gZ3NfZXZvX2NvcmVfZW5naW5lLmdzICg4IHNjYWxhcnMpCiAgICAgICAgZ3NfcGF0aCA9IEVWT19ESVIgLyAiZ3NfZXZvX2NvcmVfZW5naW5lLmdzIgogICAgICAgIGUxLCBoMSA9IHZlcmlmeV9kZXRfemVyb19saWJjKGdzX3BhdGgsICJldm8iLCA4LCB0bXBfZmlsZXMpCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIoZTEsIDgsIDEsIDEsIDAsIDAsIDEsIDEsIDEsIDEwMCkgPT0gMCwgImV2b2x1dGlvbiBleGFjdCBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA4LCAwLCAxLCAwLCAwLCAxLCAxLCAxLCAxMDApID09IDExLCAiZXZvbHV0aW9uIHNjaGVtYSB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihlMSwgOCwgMSwgMSwgMCwgMCwgMSwgMSwgMCwgMTAwKSA9PSAxOSwgImV2b2x1dGlvbiBzdG9yZV9wYXRoIHRhbXBlciBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKGUxLCA4LCAxLCAxLCAwLCAwLCAxLCAxLCAxLCAwKSA9PSAxMiwgImV2b2x1dGlvbiBidWRnZXQgdGFtcGVyIGZhaWwiCiAgICAgICAgdW5pcXVlX3NoYXMuYWRkKGgxKQogICAgICAgIHBhc3NlZF9jaGVja3MgKz0gNAogICAgICAgIHByaW50KGYiUEFTUzoge2dzX3BhdGgubmFtZX0gKHNyYy9ldm9sdXRpb24ubWpzKSBERVQ9dHJ1ZSBzaGExMj17aDFbOjEyXX0gSU5URVJQPTAgRFlOX1NFQz0wIE5FRURFRD0wIGNoZWNrcz00LzQiKQoKICAgICAgICAjIDYuIE1hc3RlciBnYXRlIGZvciBzcmMtcmVtYWluaW5nLW1qcy1jbG9zZW91dCAoMTIgbW9kdWxlcykKICAgICAgICBtMSwgbWgxID0gdmVyaWZ5X2RldF96ZXJvX2xpYmMoTUFTVEVSX0dBVEUsICJtYXN0ZXIiLCA4LCB0bXBfZmlsZXMpCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIobTEsIDgsIDAsIDEyLCA0MDk1LCAxLCAxLCAxMywgMjMyNDgpID09IDAsICJtYXN0ZXIgZ2F0ZSBvayBmYWlsIgogICAgICAgIGFzc2VydCBydW5fc2NhbGFyKG0xLCA4LCAwLCAxMSwgNDA5NSwgMSwgMSwgMTMsIDIzMjQ4KSA9PSAxMDEsICJtYXN0ZXIgZ2F0ZSBjb3VudCB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihtMSwgOCwgMCwgMTIsIDQwOTQsIDEsIDEsIDEzLCAyMzI0OCkgPT0gMTAyLCAibWFzdGVyIGdhdGUgbWFzayB0YW1wZXIgZmFpbCIKICAgICAgICBhc3NlcnQgcnVuX3NjYWxhcihtMSwgOCwgMSwgMTMsIDApID09IDEsICJtYXN0ZXIgZ2F0ZSBzdW1tYXJ5IGZhaWwiCiAgICAgICAgYXNzZXJ0IHJ1bl9zY2FsYXIobTEsIDgsIDk5LCAwKSA9PSAyMDEsICJtYXN0ZXIgZ2F0ZSB1bmtub3duIG9wIGZhaWwiCiAgICAgICAgdW5pcXVlX3NoYXMuYWRkKG1oMSkKICAgICAgICBwYXNzZWRfY2hlY2tzICs9IDUKICAgICAgICBwcmludChmIlBBU1M6IHtNQVNURVJfR0FURS5uYW1lfSBERVQ9dHJ1ZSBzaGExMj17bWgxWzoxMl19IElOVEVSUD0wIERZTl9TRUM9MCBORUVERUQ9MCBjaGVja3M9NS81IikKCiAgICAgICAgcHJpbnQoZiJQQVNTOiBzcmNfdGllcjJfd2F2ZTM9MTgvMTggVU5JUVVFX1NIQVM9e2xlbih1bmlxdWVfc2hhcyl9LzE5IFRPVEFMX0NIRUNLUz17cGFzc2VkX2NoZWNrc30gT0siKQogICAgZmluYWxseToKICAgICAgICBmb3IgcCBpbiB0bXBfZmlsZXM6CiAgICAgICAgICAgIHRyeToKICAgICAgICAgICAgICAgIHAudW5saW5rKG1pc3Npbmdfb2s9VHJ1ZSkKICAgICAgICAgICAgZXhjZXB0IE9TRXJyb3I6CiAgICAgICAgICAgICAgICBwYXNzCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIG1haW4oKQo=',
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
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
W2_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-remaining-mjs-w2-closeout"
AD_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-adapters-policy-closeout"

TARGETS = [
    ("src/native-affine.mjs", W2_DIR / "native_affine_mjs_policy.gs"),
    ("src/native-curve.mjs", W2_DIR / "native_curve_policy.gs"),
    ("src/native-index-search.mjs", W2_DIR / "native_index_search_policy.gs"),
    ("src/native-layout.mjs", W2_DIR / "native_layout_mjs_policy.gs"),
    ("src/native-material.mjs", W2_DIR / "native_material_policy.gs"),
    ("src/native-motion.mjs", W2_DIR / "native_motion_mjs_policy.gs"),
    ("src/native-raster-geometry.mjs", W2_DIR / "native_raster_geometry_policy.gs"),
    ("src/native-raster-pixels.mjs", W2_DIR / "native_raster_pixels_policy.gs"),
    ("src/selfhost/bootstrap-targets.mjs", W2_DIR / "selfhost_bootstrap_targets_policy.gs"),
    ("src/selfhost/describe.mjs", W2_DIR / "selfhost_describe_policy.gs"),
    ("src/selfhost/modules.mjs", W2_DIR / "selfhost_modules_policy.gs"),
    ("src/graph.mjs", AD_DIR / "src_graph_policy.gs"),
    ("src/native-module-index.mjs", AD_DIR / "src_native_module_index_policy.gs"),
    ("src/native-semantics.mjs", AD_DIR / "src_native_semantics_policy.gs"),
    ("src/zero-dep-schema.mjs", AD_DIR / "src_zero_dep_schema_policy.gs"),
]

MASTER_GATE = W2_DIR / "src_remaining_mjs_w2_master_gate.gs"


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def parse_policy_meta(gs_path: Path) -> tuple[int, int, int, int, int, int, int]:
    src = gs_path.read_text(encoding="utf-8")
    m_inv = re.search(
        r"Invariant:\s*loc=(\d+),\s*bytes=(\d+),\s*fns=(\d+),\s*classes=(\d+),\s*imports=(\d+)",
        src,
    )
    if not m_inv:
        raise RuntimeError(f"MISSING_INVARIANT in {gs_path}")
    loc, nbytes, fns, cls, imp = (int(x) for x in m_inv.groups())
    m_score = re.search(r"\(\(loc \* (\d+)\) \+ fns \+ (\d+)\)", src)
    if not m_score:
        raise RuntimeError(f"MISSING_SCORE_FORMULA in {gs_path}")
    mult, offset = int(m_score.group(1)), int(m_score.group(2))
    return loc, nbytes, fns, cls, imp, mult, offset


def compile_scalar8(src: Path, out_path: Path) -> None:
    res = subprocess.run(
        [
            "bash",
            str(COMPILER),
            str(src),
            str(out_path),
            "--ordinal", "-1",
            "--regions", "0",
            "--scalars", "8",
            "--scalar-result",
        ],
        capture_output=True,
        text=True,
        timeout=90,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed for {src.name}: {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, check=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, check=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_scalar8(elf: Path, *args: int) -> int:
    padded = list(args) + [0] * (8 - len(args))
    payload = struct.pack("<8q", *padded[:8])
    res = subprocess.run(
        [str(elf)],
        input=payload,
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"unexpected rc={res.returncode} for {elf.name} args={args}")
    if len(res.stdout) != 8:
        raise RuntimeError(f"unexpected stdout len={len(res.stdout)} for {elf.name}")
    return struct.unpack("<q", res.stdout)[0]


def main() -> None:
    tmp_files: list[Path] = []
    unique_shas: set[str] = set()
    passed_checks = 0
    try:
        for idx, (mjs_rel, gs_path) in enumerate(TARGETS):
            if not gs_path.is_file():
                raise RuntimeError(f"MISSING_GS: {gs_path}")
            loc, nbytes, fns, cls, imp, mult, offset = parse_policy_meta(gs_path)
            e1 = Path(f"/tmp/gs_t2w2_{idx}_1.elf")
            e2 = Path(f"/tmp/gs_t2w2_{idx}_2.elf")
            tmp_files.extend([e1, e2])

            compile_scalar8(gs_path, e1)
            compile_scalar8(gs_path, e2)
            h1, h2 = sha256_file(e1), sha256_file(e2)
            if h1 != h2:
                raise RuntimeError(f"NON_DET for {gs_path.name}: {h1} != {h2}")
            i, d, n = check_zero_libc(e1)
            if (i, d, n) != (0, 0, 0):
                raise RuntimeError(f"NOT_ZERO_LIBC for {gs_path.name}: INTERP={i} DYN={d} NEEDED={n}")

            assert run_scalar8(e1, 0, loc, nbytes, fns, cls, imp) == 0, f"{mjs_rel} exact fail"
            assert run_scalar8(e1, 0, loc + 1, nbytes, fns, cls, imp) == 101, f"{mjs_rel} loc tamper fail"
            assert run_scalar8(e1, 0, loc, nbytes + 1, fns, cls, imp) == 102, f"{mjs_rel} bytes tamper fail"
            want_score = (loc * mult) + fns + offset
            assert run_scalar8(e1, 1, loc, fns) == want_score, f"{mjs_rel} score fail"
            assert run_scalar8(e1, 99, 0, 0) == 201, f"{mjs_rel} unknown op fail"

            unique_shas.add(h1)
            passed_checks += 5
            print(f"PASS: {gs_path.name} ({mjs_rel}) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        # Master gate for W2 closeout (11 modules)
        m1 = Path("/tmp/gs_t2w2_master_1.elf")
        m2 = Path("/tmp/gs_t2w2_master_2.elf")
        tmp_files.extend([m1, m2])
        compile_scalar8(MASTER_GATE, m1)
        compile_scalar8(MASTER_GATE, m2)
        mh1, mh2 = sha256_file(m1), sha256_file(m2)
        if mh1 != mh2:
            raise RuntimeError(f"NON_DET for {MASTER_GATE.name}: {mh1} != {mh2}")
        mi, md, mn = check_zero_libc(m1)
        if (mi, md, mn) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC for {MASTER_GATE.name}: INTERP={mi} DYN={md} NEEDED={mn}")
        assert run_scalar8(m1, 0, 11, 2047, 1, 1, 12, 1446) == 0, "master gate ok fail"
        assert run_scalar8(m1, 0, 10, 2047, 1, 1, 12, 1446) == 101, "master gate tamper fail"
        assert run_scalar8(m1, 1, 12, 0) == 1, "master gate summary fail"
        assert run_scalar8(m1, 99, 0) == 201, "master gate unknown op fail"
        unique_shas.add(mh1)
        passed_checks += 4
        print(f"PASS: {MASTER_GATE.name} DET=true sha12={mh1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=4/4")
        print(f"PASS: src_tier2_wave2=15/15 UNIQUE_SHAS={len(unique_shas)}/16 TOTAL_CHECKS={passed_checks} OK")
    finally:
        for p in tmp_files:
            try:
                p.unlink(missing_ok=True)
            except OSError:
                pass


if __name__ == "__main__":
    main()
