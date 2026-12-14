# Pattern: Blast Radius Analysis (GitNexus)

## Context
Before modifying any function, class, method, or public API, check the blast radius using GitNexus to understand what calls it, what it affects, and cross-repo impact. This prevents "I didn't know that changed this" bugs.

## Steps

### 1. Check GitNexus Availability
```bash
# Quick check — fails fast if not installed or no index
gitnexus status 2>/dev/null || echo "GitNexus not available, proceeding with text search"
```

### 2. Single-Repo Blast Radius (Upstream — What Calls This)
```bash
# Replace <repo-name> and <symbol> with actual values
# Repo name must match `gitnexus list` output (e.g., "vault-helper", "ponglike")
gitnexus impact --repo <repo-name> <symbol> --direction upstream
```

**Read the output:**
- `risk: LOW` → Safe to change
- `risk: MEDIUM` → Review callers, add tests
- `risk: HIGH|CRITICAL` → **STOP**, discuss with human before proceeding
- `risk: UNKNOWN` → No callers resolved; confirm with `grep -r "<symbol>"` before treating as safe

### 3. Downstream Blast Radius (What This Affects)
```bash
gitnexus impact --repo <repo-name> <symbol> --direction downstream
```
Use when changing implementation details that might affect callers' behavior.

### 4. Cross-Repo Blast Radius (Group Impact)
```bash
# For changes that might affect other projects in zachs-projects group
gitnexus group impact zachs-projects --target <symbol> [--repo <specific-repo>]
```
Checks extracted contracts (HTTP, gRPC, Thrift, etc.) across all indexed repos.

### 5. Symbol Context (Callers + Dependencies)
```bash
gitnexus context --repo <repo-name> <symbol>
```
Shows both upstream (callers) and downstream (dependencies) in one view.

### 6. Trace Path Between Two Symbols
```bash
gitnexus trace --repo <repo-name> --from <source> --to <target>
```
Useful for understanding execution flow between entry point and target.

### 7. Detect Changes from Git Diff (Pre-Commit / Pre-Push)
```bash
# Compare against main branch
gitnexus detect_changes --repo <repo-name> --scope compare --base-ref main

# Or just working tree changes
gitnexus detect_changes --repo <repo-name> --scope all
```
**If `partial: true` or `truncated: true`** → Re-run; zero impact means unseen, not unaffected.

## Integration with Patternmaker Workflow

### When Adding a Feature (via `gameplay-feature.md` or `procedural-content.md`)
1. **Before modifying existing types**: Run blast radius on any existing types you'll extend
2. **Before modifying presentation/input code**: Check impact on related components
3. **After validation**: Re-run `detect_changes` to confirm no unexpected impact

### When Updating Routes/Patterns (GROW Contract)
After updating `.pattern/ROUTER.md`, `.pattern/context/*.md`, or adding patterns:
```bash
# Re-analyze the repo to update the knowledge graph
gitnexus analyze --index-only

# Verify cross-repo contracts still valid
gitnexus group sync zachs-projects
```

### When Refactoring
1. Run `impact` on every public symbol being changed
2. Run `detect_changes --scope compare --base-ref main` before commit
3. If HIGH/CRITICAL risk → create migration pattern, don't proceed ad-hoc

## Gotchas
- **GitNexus not installed/available**: Fall back to `grep -r "<symbol>" --include="*.cs|*.py|*.rs|*.ts"` and manual review
- **`risk: UNKNOWN` ≠ safe**: Means callers not resolvable (dynamic dispatch, cross-language, property access). Always confirm with text search.
- **Index staleness**: Run `gitnexus status` first; if `STALE` or commits behind, run `gitnexus analyze --index-only` before impact checks
- **FTS/Vector extensions missing**: Keyword search (`query`) degraded; graph tools (`impact`, `context`, `trace`) work fine
- **Symbol ambiguity**: If multiple matches, use `target_uid` from `context` output for precise analysis

## Verify
- [ ] `gitnexus impact --repo <repo> <symbol> --direction upstream` → risk assessed
- [ ] If HIGH/CRITICAL → human discussion documented
- [ ] If UNKNOWN → `grep` confirmation done
- [ ] Cross-repo check via `group impact` if applicable
- [ ] `detect_changes --scope compare --base-ref main` clean before commit

## Debug
- `gitnexus doctor` — check runtime, extensions, index health
- `gitnexus list` — verify repo name and index freshness
- `gitnexus status` — check for staleness, embedding progress
- `gitnexus query --repo <repo> "<concept>"` — semantic search for related code

## Update Scaffold
After blast radius analysis reveals new architectural edges:
- [ ] Update `.pattern/context/architecture.md` with new call graph insights
- [ ] Update `.pattern/context/conventions.md` if new coupling patterns found
- [ ] Add decision to `.pattern/context/decisions.md` if architectural boundary crossed
- [ ] Refresh `.pattern/ROUTER.md` routing index if new patterns emerge
- [ ] Run `gitnexus analyze --index-only` to update knowledge graph
- [ ] Run `gitnexus group sync zachs-projects` to refresh cross-repo contracts
