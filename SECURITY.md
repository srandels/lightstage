# Security

Lightstage runs inside Home Assistant and controls devices in people's homes.

Please report a vulnerability privately: use **Report a vulnerability** on the
repository's Security tab. Do not open a public issue for it.

Supported versions: the latest release.

## What you can rely on

- Lightstage installs no extra Python packages on your system.
- It makes no network calls of its own and sends no telemetry.
- A release is exactly the reviewed files at a tagged commit of `main`. The
  one built file in it, the panel, is rebuilt and compared by CI on every
  change. A published release is never changed afterwards.

The rules behind these, and how they are checked, are in
[`docs/design.md`](docs/design.md) under "Supply chain and untrusted input".

## If a release is bad

If a release is found to contain a vulnerability, or code the maintainers did
not write:

1. The release is marked as withdrawn, with a warning at the top of its
   notes. It is not silently replaced.
2. A fixed version is published as a new release.
3. A security advisory on this repository says which versions were affected,
   how to tell if you ran one, and what to do. If unknown code was shipped,
   that includes replacing your Home Assistant long-lived tokens and any
   passwords stored in Home Assistant.

## Things that are not vulnerabilities here

A custom integration runs with the same access as Home Assistant itself.
That is how Home Assistant works, and is the reason for the rules above.
