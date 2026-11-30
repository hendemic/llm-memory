# Vendored @hendemic/ds

`src/` is a verbatim copy of `packages/ds/src` from `hendemic/hendemic-ds` at tag `v0.1.8`
(commit `69b5a4e86a8e38363d88298577e801013ac66502`). Don't edit it here; change the design system
in its own repo and re-copy.

It is vendored so this app builds without a GitHub Packages token. To switch to the published
package: add `@hendemic/ds` (exact version) to `web/package.json` with the `.npmrc` described in the
design system's README, set `GITHUB_PACKAGES_TOKEN` locally and on Railway, then delete this folder,
the aliases in `web/vite.config.ts` and the `paths` in `web/tsconfig.json`. Its runtime dependencies
(`@fontsource-variable/inter`, `@internationalized/date`, `@lucide/vue`) are listed in
`web/package.json` only because of the vendoring and can go at the same time, apart from
`@lucide/vue`, which the app imports too.
