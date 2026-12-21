# Contributing to Lightstage

Thank you for helping. A few rules keep the project safe to install in
people's homes.

## How changes land

- Every change is a pull request to `main`. Direct pushes are blocked for
  everyone, maintainers included.
- A pull request needs passing checks and a maintainer's approval before it
  can merge. Maintainers are listed in [`.github/CODEOWNERS`](.github/CODEOWNERS).
- Checks on a pull request from a fork run only after a maintainer approves
  the run. They have no access to secrets.
- Releases are tags made by a maintainer. Users only ever receive tagged
  releases, never the tip of `main`.

## Before you open a pull request

- For anything larger than a fix, open an issue first and agree the shape.
  Changes to the layout or scene file formats always need an issue: other
  people's homes depend on them.
- Keep a pull request to one change. Add or update tests with it.
- Say in the description how you tested it, and on what kind of lights.

## Dependencies and other things that run in people's homes

Lightstage runs inside Home Assistant with full access to the home, so the
project keeps what it ships very small. The reasons are in
[`docs/design.md`](docs/design.md), "Supply chain and untrusted input". In
short:

- Do not add Python packages. The manifest's `requirements` stays empty.
- Do not add calls out to the network, subprocesses, `eval`, `exec` or
  `pickle` to the integration.
- A new npm package for the panel needs a sentence in the pull request on
  why it is needed and what else was considered. Commit the lockfile and
  the rebuilt panel file.
- In workflows, pin every action to a full commit hash, with the version in
  a comment.
- Code that reads a file from outside (a scan, a plan, a shared scene) comes
  with tests that feed it hostile input.

`python tools/check_repo.py` checks what a machine can check. It runs in
CI; run it yourself before you push.

## Privacy

A layout is a floor plan of a home. Do not attach real layouts, preview files
or screenshots of your plan to issues or pull requests. Reproduce problems
with the example house in the repository.

## AI-assisted contributions

Welcome, on the same terms as any other: you have read the change, you have
run it, and you can answer for it in review.

## Conduct

Be kind and assume good faith. Maintainers may remove comments or block
accounts that make the project unpleasant to take part in.
