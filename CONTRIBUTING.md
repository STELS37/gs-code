# Contributing to GS Code

Welcome contributions, experiments and reproducible bug reports. Use GitHub issues and pull requests to discuss changes.

Start with `npm ci`, then `npm test` and `npm run docs`. Changes to the analyzer are best accompanied by a small fixture exhibiting the affected behavior. Include expected edges, source provenance and uncertainty. An unresolved dependency is useful evidence; a guessed edge must not be presented as a proven one.

The generated reference is derived from registered provider descriptors and documented example manifests, and is refreshed automatically on the main branch. New adapters register a descriptor and implementation; no duplicate support inventory is required. The architecture and roadmap explain intended behavior, not a claim that every feature is implemented.

Please distinguish an observed behavior, a specified requirement, a proven property, a tested property and an unresolved assumption. Proposals for alternate languages and verification backends are welcome.

## Licensing

The current project license is described in [LICENSE](LICENSE) and the [README](README.md). Contributions retain their applicable copyright ownership; additional commercial licensing rights for third-party contributions require the relevant rights holders' permission.
