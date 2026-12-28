# Stack Baseline - MRN Contextual Content Editor

## Baseline Snapshot
- Date pinned: 2026-12-28
- Plugin repository: mrnwebdesigns/mrn-contextual-content-editor
- Current plugin version: `0.4.14`
- Intended integration target: WordPress
- Current release model: standalone plugin, optional ACF and theme integrations

## Why This File Exists
This plugin follows MRN QA Engine discovery standards so it can be checked independently from unrelated stack or site work.

## Update Process
1. Update plugin release metadata and version headers.
2. Run `MRN_QA_CODE_ANALYSIS_SCOPE=all mrn-qa run --project-root "$PWD"` from the plugin checkout.
3. Run a separate runtime QA pass against the target site when validating live HTTP, admin, accessibility, or performance behavior.
4. Update `stack.lock` when baseline metadata changes.
