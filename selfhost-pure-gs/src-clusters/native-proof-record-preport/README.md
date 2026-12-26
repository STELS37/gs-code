# native-proof-record-preport

Pure-GS zero-libc pre-port cluster for `src/native-record-buffer.mjs` and `src/native-proof.mjs`.

## Build & Verify

Compiled with:
`scripts/gs-selfhost-compile.sh native_proof_record_preport.gs native_proof_record_preport.elf --regions 0 --scalars 8 --scalar-result`

Run `./build.sh` for double-compile determinism verification (`DET=true`), zero-libc check via `ops_policy_oracle_gs.elf` (`mode=5`, `env -i PATH=""`), and `SHA256SUMS` generation.
Run `python3 verify_parity.py` for differential parity (`47/47`), fail-closed `rc=3` checks (`4/4`) on negative signed scalar inputs, and ELF64 PHDR zero-libc assertions.

## Scalar ABI

8 signed int64 inputs `(mode, a, b, c, d, e, f, g)` -> 1 int64 result:
- `mode=0`: built-in selftest suite (`0 = PASS`)
- `mode=1`: `rb_field_layout_ok(kind_bytes, base, stride, offset)` (`checkedLayout`)
- `mode=2`: `rb_slot_overlap_ok(a_off, a_bytes, b_off, b_bytes, stride)` (`checkedLayout` non-overlap)
- `mode=3`: `rb_record_limit(record_bytes, requested)` (`recordLimit`)
- `mode=4`: `rb_field_addr_evidence(max_records, extent, base, step, offset, bytes)` (`recordAddressEvidence`)
- `mode=5`: `rb_typed_coord_ok(kind_id, max_tag, is_code_unit, is_span_role, coord_count, field_count)` (`checkTypedCoordinates`)
- `mode=6`: `np_proof_admission(has_calls, deps_verified, req_cnt, ens_cnt, is_graph, work_used, max_work)`
- `mode=7`: `np_interface_route(is_total, is_struct_true, has_iter, has_text, has_coll, ensures_ok, cache_hit)`
