# Contributing to Vigilia Board

## Sign the CLA

External contributors must accept the [Contributor License Agreement](CLA.md) before their first pull request can be merged. Maintainers do not merge external contributions without it.

Read the agreement, then post this comment on your pull request from the GitHub account that authored it:

> I have read CLA.md version 1.0 and I accept it for all my past and future contributions to Vigilia Board, including this pull request.

You only need to do this once for each version of the CLA you accept. It also covers any pull requests you opened earlier. If a pull request has several authors, each of them must post the comment. If you contribute on behalf of a company, name the company in the comment and confirm that you are authorized to accept the agreement for it.

### Why a CLA is required

Vigilia Board is published under the [AGPL-3.0](LICENSE). The CLA also lets the maintainer license contributions under other terms, including for closed-source products and hosted services.

You keep the copyright in your work. Versions already released under the AGPL-3.0 stay available under that license. A `Signed-off-by` line does not replace the CLA because it does not grant these rights.

## Identify third-party material

If your change copies code, images, fonts, or other material you did not create, state its source and license in the pull request. Material that you cannot license under the CLA needs a maintainer's approval first.

## Check your change

Run these commands from the repository root before you open a pull request:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run check
bun run build
```
