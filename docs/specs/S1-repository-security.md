# S1 — Repository security

**Status:** implemented on 2026-12-29

## 1. Context

The repository is public, so anyone can read it, fork it and open pull requests. A review on 2026-12-29 found no leaked data, but several free GitHub protections are off.

| Area | Found |
| --- | --- |
| Secrets in the whole git history | None found by a pattern search |
| Known vulnerabilities (`npm audit`) | None |
| Secret scanning, push protection | On |
| CI token | Read only, and the repository has no Actions secrets |
| Protection of `main` | None: a push can skip CI or rewrite history |
| Dependabot alerts and security updates | Off |
| Code scanning | Not set up |
| Private vulnerability reports, `SECURITY.md` | Off, missing |
| CI actions | Referenced by tag, which their owner can move to other code |

**Out of scope:** changes to the app, signed commits, paid GitHub features, and a public demo.

## 2. Changes

### In the repository

- **`SECURITY.md`:** how to report a problem in private, which version gets fixes (`main`), and what is expected behavior, such as the public passwords of the local seed.
- **`.github/dependabot.yml`:** one grouped pull request a month for npm and one for Actions. For npm, it skips major versions, which can break the project. Security updates are not affected.
- **CI:** actions pinned to a full commit hash, with the version in a comment. Dependabot keeps them current.
- **README:** a short security section that links to `SECURITY.md`.

### In the GitHub settings

| Setting | New value |
| --- | --- |
| Ruleset for `main` | Changes only through a pull request with `checks` and `integration` green. No force push, no deletion, no exceptions. |
| Required approvals | None, because GitHub does not let people approve their own pull requests |
| Dependabot alerts and security updates | On |
| Code scanning | CodeQL default setup |
| Private vulnerability reports | On |
| Actions allowed to run | Only those made by GitHub, the only ones in use |
| CI on pull requests from forks | Needs approval for every outside contributor |
| Wiki and Projects | Off, because they are not used |

## 3. Tasks

1. Add the files and pin the actions.
2. Turn on alerts, code scanning and private reports, and review what they find.
3. Open the pull request, then apply the ruleset and the Actions limits once its CI is green.

## 4. Acceptance criteria

1. Reading the settings back through the GitHub API shows every value in the table.
2. The ruleset for `main` is active, and the pull request shows both checks as required.
3. CI passes with the pinned actions.
4. Code scanning finishes, and each alert is fixed or explained.
5. The Security tab offers a private report form.

## 5. Risks

- **An urgent fix also waits for CI.** The owner can turn the ruleset off in the settings.
- **Dependabot opens pull requests.** Grouping keeps version updates to about two a month; security fixes come separately.
- **Pattern searches can miss an unusual secret.** Push protection covers new commits, for the formats GitHub knows.
