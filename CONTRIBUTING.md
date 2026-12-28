# Contributing

Bug reports and ideas are welcome as issues. This is maintained in spare time, so replies may take a while.

**Reporting a bug:** say which site it happens on, what you expected, and your Firefox and extension versions.

**Sending a change:**

1. For anything bigger than a small fix, open an issue first so we can agree on it.
2. Read [how the code is organised](docs/ARCHITECTURE.md).
3. Add a test when you change a rule, and run `npm test` and `npm run lint`.
4. Try it in Firefox with `npm start`.

Changes that add dependencies, send data anywhere or make colour easier to get on impulse are unlikely to be accepted.

Contributions are released under the [Mozilla Public License 2.0](LICENSE).

## Making a release

1. In a pull request, set the new version in `src/manifest.json` and give it a section in `CHANGELOG.md`.
2. After merging, tag `main` with the same version:

   ```sh
   git switch main && git pull
   git tag v2.2.0 && git push origin v2.2.0
   ```

3. GitHub runs the tests and creates a [release](https://github.com/lucifer955/grayscale-manager/releases) with the ZIP and the notes.
4. Upload that ZIP to addons.mozilla.org and paste in the notes.
