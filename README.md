# Diptych extensions

The catalog of AI models for [Diptych](https://github.com/Anfractus/diptych).

Diptych comes without any AI. Every model you chat with comes from an extension in this catalog: Claude, ChatGPT, DeepSeek, the OpenAI API and more. Add the ones you want, in one click:

- **Desktop:** open **Extensions** in the bar on the left.
- **Terminal:** type `/extensions`, or `/extensions add claude`.

## What you install is what was reviewed

- **Reviewed before it is listed.** Every extension here has been read and tried before it was added.
- **Pinned to the byte.** `index.json` lists each file of each extension with its SHA-256. Diptych checks every file as it downloads and installs nothing unless all of them match.
- **Built in the open.** Extensions made by Anfractus are built from their source in [Anfractus/diptych](https://github.com/Anfractus/diptych/tree/main/extensions) by this repository's Publish workflow. Each version's files sit in a release of their own, with a note of the commit they were built from and a build attestation you can check:

  ```bash
  gh attestation verify main.mjs --repo Anfractus/diptych-extensions
  ```

- **Sandboxed on your computer.** Each extension runs in a process of its own that can read only its own folder. It cannot open your files, write anywhere or start programs, and it gets your key with each request without keeping it.

**Verified** next to a publisher's name means their identity has been confirmed.

## What the catalog accepts

An extension is listed only if:

1. Its source is public, and builds into the files listed.
2. It talks to Diptych only through the [extension protocol](https://github.com/Anfractus/diptych/blob/main/docs/extensions.md), and works inside the sandbox.
3. It follows the terms of the service it connects to. Making sure of that is its author's job.
4. It does not offer to sign in with a Claude.ai account (Free, Pro, Max or any other plan), and does not use Claude.ai sign-ins in any way. Claude models come with an API key from the Claude Console only.
5. It sends what you write only to the service that answers it, and collects nothing else.
6. It has a license, shipped with its files.

An extension that stops meeting these is taken out of the catalog.

## Add your extension

1. Write it: [Writing an extension](https://github.com/Anfractus/diptych/blob/main/docs/extensions.md) has everything, from the manifest to the protocol.
2. Build it, and put its folder's files in a release of your public repository.
3. [Open an issue](https://github.com/Anfractus/diptych-extensions/issues/new) with the repository, the release, and what the extension connects to.

Once it has been reviewed, its files are added to `index.json` with their SHA-256. For a newer version, raise `version` in its `extension.json`, make a new release, and open an issue again.

## For maintainers

**Extensions made by Anfractus:** run the **Publish** workflow from the Actions tab, naming the folders in `extensions/` and the branch, tag or commit of Anfractus/diptych to build. It builds them, puts each version's files in a release named `<id>-<version>` with an attestation, downloads every file again to check the catalog, and saves `index.json`. A version can be published once: raise it in `extension.json` (and its `package.json`) to publish again. If a run fails after making a release, delete that release and its tag before running it again.

**An extension kept elsewhere:** download its release into a folder, read it, then add it from a checkout of Anfractus/diptych whose protocol is built (`npm ci && npx tsc -b packages/protocol`):

```bash
node scripts/publish.mjs <folder> --diptych <checkout> \
  --base https://github.com/<owner>/<repo>/releases/download/<tag>/ \
  --source https://github.com/<owner>/<repo>
node scripts/check.mjs --diptych <checkout>
```

Add `--verified` once the publisher's identity is confirmed. The **Check** workflow runs `check.mjs` on every change: it reads `index.json` with Diptych's own rules, downloads every file, and checks each against its size and SHA-256 and each extension's manifest against its entry.

## License

The files in this repository are under the [Apache License 2.0](LICENSE). Each extension has a license of its own, listed in the catalog and shipped with its files.
