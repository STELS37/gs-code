# Native CLI version and build-info contract (receipt-absent v1)

This contract describes native GS CLI introspection, not a released language
version, package-manager update mechanism, or release publication result.

## Commands

- Bare `gs --version` writes one human-readable line to stdout. Until a
  verified version receipt is available it says `gs (native CLI) version
  UNKNOWN; use --build-info`.
- Bare `gs --build-info` writes one canonical JSON line conforming to
  `gs-build-info/v1`. Its receipt-absent golden output is
  `tests/vectors/cli_build_info_unknown.json`. Both commands return 0 when
  their entire output was written, 1 when the write returns short or an error, and do not query or
  execute another program.
- These are exact, bare flags. Prefixes and suffixes are not accepted as
  metadata commands; extra arguments and leading diagnostic flags retain the
  previous dispatcher behavior. Existing help output and aliases remain
  byte-identical until the canonical CLI grammar is revised deliberately.

## Meaning of the fields

| Object | Meaning |
| --- | --- |
| `schema` | Output format revision, not the GS language version. |
| `language` | Language version, compatibility profile, and ABI identity. |
| `cli` | Native CLI artifact, actual host target, and package display version if independently established. |
| `compiler` | Compiler implementation version, build identity, and compiler artifact hash; these are not the CLI artifact hash. |
| `provenance` | Verified source commit, seed artifact hash, stage manifest hash, and independent stage verification state. A manifest hash alone does not prove stage reproduction. |
| `targets` | Declared emission support separately from verified execution support, with an evidence receipt. Unknown is not the same as an empty supported-target list. |
| `release` | Release channel and observed publication state, separate from a local verified build. |

Unavailable textual identifiers are `UNKNOWN`; unavailable hashes and target
inventories are JSON null. `NO_VERIFIED_RECEIPT` and `NOT_OBSERVED` are explicit
evidence states, not a claim that the artifact was never built or released.
A package display number, repository tag, environment variable, current working
directory, or a nearby ELF does not establish this binary's exact identity.
The current package display number and historical tags need not denote the
same language/compiler release. The receipt-absent CLI does not infer a value.

## Acceptance and future receipt integration

This milestone only establishes the receipt-absent native display contract.
The independent language version, project toolchain pin, and stage provenance
contracts must define when values can be populated. Verified build receipts
must bind the exact source, seed, stage manifest and reproduction state,
compiler and CLI identities, target evidence and observed release state.
An artifact digest must be computed from the actual artifact rather than
claimed by an unrelated version label. For any unavailable or unverifiable
field, retain the explicit unknown representation.

The gate checks two independent deterministic zero-libc CLI builds, exact
version/JSON golden outputs, no environment-based metadata inference,
unchanged help aliases and legacy invalid-argument/diagnostic behavior. It
does not claim the global CLI size/latency target, compatibility across all
versions, verified stage provenance, available updates, or any install or
distribution behavior.

Track as a bounded part of the existing GS-LANGUAGE-VERSION-CONTRACT and
GS-CLI-CANONICAL-COMMAND-GRAMMAR, alongside stage/project/evidence contracts;
do not infer a new release number or advertise a release channel.
