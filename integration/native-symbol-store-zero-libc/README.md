# Minimal Zero-Libc Symbol Store Index (`Wave C`)

Lightweight pure-GS semantic-graph / symbol-store index smoke kernel built on `std/storage` contracts (`std_storage_fits`, `std_storage_disjoint`, `std_storage_align`, `std_storage_min_object_bytes`).

Prepares incremental retirement of `node:sqlite`, `zlib`, and `crypto` from the symbol index path.

Run:

```sh
sh integration/native-symbol-store-zero-libc/verify.sh
```
