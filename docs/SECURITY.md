# Security practices

How this repository keeps the app and its users safe. The disclosure policy is in [../SECURITY.md](../SECURITY.md).

## Threat model

Defended:

- Malformed or oversized run files: input text is capped at 2,000,000 bytes and runs at 5,000 cases; invalid JSON and wrong types are rejected with a `RunError`.
- Duplicate case ids are rejected, and case ids such as `__proto__` are handled without prototype pollution because diffs use `Map`.
- Non-finite numbers (for example `1e999`) are rejected.
- Rendering: React escapes all displayed text; the code uses no `dangerouslySetInnerHTML`.
- Hanging URL fetches are aborted after 10 seconds.

Not defended:

- Malicious content inside a run file is not sanitised beyond type checks; it is only displayed as text.
- The URL loader fetches any URL the user enters. The app does not restrict origins and relies on the browser's CORS rules. Size is checked only from the `Content-Length` header when present, then the parsed text length is checked, so a response without that header is read in full before the limit applies.
- Error messages are truncated to 200 characters, but no other redaction is performed.
- No authentication, authorisation or encryption; the app stores nothing.

## Secrets

- No secrets, tokens or credentials in the repository, commit history, logs, prompts or the browser bundle. Anything Vite inlines (`import.meta.env.VITE_*`) is public.
- `gitleaks` runs in `npm run check` and as a dedicated CI job. Its configuration is `.gitleaks.toml`.

## Dependencies

- Runtime dependencies ship to every visitor; `npm audit --omit=dev` fails the gates on a moderate or higher advisory. Development dependencies are limited to the toolchain listed in [STACK.md](STACK.md).
- Dependabot opens weekly updates for npm packages and GitHub Actions.
- Commit the generated `package-lock.json` so installs are reproducible.

## Code

- No `eval`, dynamic `Function` construction or `dangerouslySetInnerHTML`; React escapes rendered text.
- Run input is validated before use and is not written into URLs or storage.

## Deployment

- The Pages workflow deploys only after `npm run check` passes on `main`.
