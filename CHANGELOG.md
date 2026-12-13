# Changelog

Notable changes to AI Security Wiki are documented here. This format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.1.0] - 2026-12-12

### MCP server

- Local, read-only MCP server for Node.js 22+ using stdio. It has no hosted HTTP endpoint and makes no runtime web requests, model calls, target scans or writes.
- Ten tools for classifying systems, scoping risks, searching and reading the catalog and references, planning audits, investigating risks, proposing remediations and explaining findings. The [MCP tool contract](docs/mcp.md) also describes the resources and two prompts. Catalog matches are not verified findings.
- [Client setup examples](docs/clients.md) for Claude Code, Codex and other local MCP hosts using the `mcpServers` JSON convention.

### Catalog

- [Machine-readable catalog](data/catalog.json) for the 2026-10-22 Databricks AI Security Framework (DASF) 3.0 snapshot: 97 risks, 73 controls, 804 risk–control links, 13 components and seven deployment patterns.
- [Linked wiki](wiki/index.md) and searchable documentation site, with an [evidence-driven audit guide](guides/evidence-driven-audit.md), an [agent security checklist](guides/agent-security-checklist.md) and portable audit, attack-surface mapping and cybersecurity specialist skills.
- [Source register](wiki/sources.md) and [machine-readable manifest](sources/manifest.json) document provenance and preserve source discrepancies. [Complementary research](wiki/research/index.md) is attributed separately from official DASF records.

[Unreleased]: https://github.com/MathBorgess/ai-security-wiki/compare/v0.1.0...main
[0.1.0]: https://github.com/MathBorgess/ai-security-wiki/releases/tag/v0.1.0
