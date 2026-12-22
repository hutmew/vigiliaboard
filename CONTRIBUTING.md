# Contributing to Vigilia Board

## License of contributions

Vigilia Board is licensed under the [Apache License 2.0](LICENSE). Unless you explicitly state otherwise, any contribution you intentionally submit for inclusion is licensed under the same terms, as described in section 5 of the license. You keep the copyright in your work, and you do not need to sign a separate agreement.

## Identify third-party material

If your change copies code, images, fonts, or other material you did not create, state its source and license in the pull request. Material that is not available under the Apache License 2.0 needs a maintainer's approval first.

## Check your change

Run these commands from the repository root before you open a pull request:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run check
bun run build
```
