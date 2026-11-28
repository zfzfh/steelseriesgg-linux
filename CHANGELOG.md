# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Releases and this changelog are generated automatically from
[Conventional Commits](https://www.conventionalcommits.org/) by release-please.

## [0.1.25](https://github.com/zfzfh/steelseriesgg-linux/compare/v0.1.24...v0.1.25) (2026-11-28)


### Added

* add Apex Pro TKL 2023 Wireless (PID 0x1632) RGB support ([#163](https://github.com/zfzfh/steelseriesgg-linux/issues/163)) ([28377ef](https://github.com/zfzfh/steelseriesgg-linux/commit/28377ef1b687d43394e855afc838bacf40b74375))
* add key mapping verification CLI tool ([#87](https://github.com/zfzfh/steelseriesgg-linux/issues/87)) ([4370fca](https://github.com/zfzfh/steelseriesgg-linux/commit/4370fcae06ca79ee6d78038599557880f0138699))
* add PIDs 0x2290 (Arctis Nova Pro Omni) and 0x1630 (Apex Pro TKL… ([#244](https://github.com/zfzfh/steelseriesgg-linux/issues/244)) ([d74544e](https://github.com/zfzfh/steelseriesgg-linux/commit/d74544ef213eddb4b9b8a9a8acc1af6d9464e142))
* add scripts/capture-device.ps1 USBPcap helper for new-device captures ([dadc47a](https://github.com/zfzfh/steelseriesgg-linux/commit/dadc47a885e88a0c2ebad597537bffda39eba75c))
* **apex-2023:** confirm Gen3 on-board profile read on 0x1628 (fw 1.1… ([#333](https://github.com/zfzfh/steelseriesgg-linux/issues/333)) ([d8007c7](https://github.com/zfzfh/steelseriesgg-linux/commit/d8007c714b102d3fdbf3c08aedace49b84379b66))
* **apex-2023:** improve desktop app, add generic x86-64 compiling ([#307](https://github.com/zfzfh/steelseriesgg-linux/issues/307)) ([689322f](https://github.com/zfzfh/steelseriesgg-linux/commit/689322fdbb7a00739f7a404f31ec8314d5827920))
* **apex-2023:** keep unlisted keys on per-key frames, correct 1.0mm … ([#305](https://github.com/zfzfh/steelseriesgg-linux/issues/305)) ([5b3bcfd](https://github.com/zfzfh/steelseriesgg-linux/commit/5b3bcfd72086262a5bb693d49efd83a938338ecc))
* apply all open PRs — security, perf, tests, refactor, deps ([#226](https://github.com/zfzfh/steelseriesgg-linux/issues/226)) ([edb44fe](https://github.com/zfzfh/steelseriesgg-linux/commit/edb44fe4da04a9d69bc8751f97f10e97e88db089))
* **gui:** add custom lighting mode creator and remove GG Standard / underglow bar ([0023893](https://github.com/zfzfh/steelseriesgg-linux/commit/00238930d7e1fc3dbdeefd0acaa6edc2a57538e7))
* **gui:** add standard color swatches across lighting, gradient, wave, and pattern editors ([511e94a](https://github.com/zfzfh/steelseriesgg-linux/commit/511e94afffe569715c06a5555ecb7afe428b9f73))
* **gui:** add SteelSeries GG-style desktop UI and Apex 3 / multi-device backend ([a829b66](https://github.com/zfzfh/steelseriesgg-linux/commit/a829b66d4b0aab87d672d3f461d7fd60c1fa4c7b))
* **gui:** live lighting panel served by ssgg gui ([#303](https://github.com/zfzfh/steelseriesgg-linux/issues/303)) ([a23bed4](https://github.com/zfzfh/steelseriesgg-linux/commit/a23bed40be78223aa3df9c00fcf4e0734c058743))
* **gui:** render Apex 3 zones underneath dark keycaps and add click-to-order sequence builder ([15681cb](https://github.com/zfzfh/steelseriesgg-linux/commit/15681cba95ea701d40e9f2377191e61a02040afe))
* **headset:** import fork headset work (Nova 7 Gen 2 confirmed, persistent settings, GUI tab) ([#316](https://github.com/zfzfh/steelseriesgg-linux/issues/316)) ([8208f6d](https://github.com/zfzfh/steelseriesgg-linux/commit/8208f6df0a3c045b39791917caf47383bab8482b))
* **keyboards:** enable per-key RGB on the Apex Pro (2024) 0x1640 ([#318](https://github.com/zfzfh/steelseriesgg-linux/issues/318)) ([fb1748f](https://github.com/zfzfh/steelseriesgg-linux/commit/fb1748fc6704a420fb7bb6529a1b547d2d6aedde))
* **mouse:** Rival 3 Gen 2 DPI stages, per-zone colour and hardware results ([#345](https://github.com/zfzfh/steelseriesgg-linux/issues/345)) ([9c5c61e](https://github.com/zfzfh/steelseriesgg-linux/commit/9c5c61e13746f1f90da90eb0432988990fab13cb))
* onboard profile support for Apex 7 (supersedes [#301](https://github.com/zfzfh/steelseriesgg-linux/issues/301)) ([#302](https://github.com/zfzfh/steelseriesgg-linux/issues/302)) ([3d2ae40](https://github.com/zfzfh/steelseriesgg-linux/commit/3d2ae40b00a717df960bd58656edb031fff50404))
* **release:** adopt Keep a Changelog and automate releases with release-please ([1e2c81a](https://github.com/zfzfh/steelseriesgg-linux/commit/1e2c81a2ee7cbd083bd9c4a7bbbbc42e73328aba))
* **release:** keep PKGBUILD pkgver in sync via release-please ([95774b7](https://github.com/zfzfh/steelseriesgg-linux/commit/95774b71e19d6a776d3708d87770568659746c71))
* **rgb:** add pattern animation creator, more presets, and drag multi-zone selection ([d65bf23](https://github.com/zfzfh/steelseriesgg-linux/commit/d65bf23b9042efc18eee9a54d3c6416a9aa22eb7))
* support wired Apex Pro TKL 2023 (0x1628) RGB lighting ([dadc47a](https://github.com/zfzfh/steelseriesgg-linux/commit/dadc47a885e88a0c2ebad597537bffda39eba75c))


### Fixed

* **actuation:** limit live rapid-tap pairs to 5 to match the profile editor ([a97d299](https://github.com/zfzfh/steelseriesgg-linux/commit/a97d299ce1f6cb7f3971683019ee259116ee8a16))
* **apex-2023:** include WIRELESS_2 (0x1630) in per-zone buffer path ([996d5e7](https://github.com/zfzfh/steelseriesgg-linux/commit/996d5e7bef1e27d338fb38f4dd1531ee9bbf2a79))
* **apex-pro-tkl-2023:** use GG's 40-step actuation table ([#311](https://github.com/zfzfh/steelseriesgg-linux/issues/311)) ([f070eea](https://github.com/zfzfh/steelseriesgg-linux/commit/f070eea1e1e57d994192bc00df3aa97e145f34e1))
* **apex3:** eliminate double brightness dimming, boost zone animations to 30fps, and align zone mapping ([de62a0a](https://github.com/zfzfh/steelseriesgg-linux/commit/de62a0a21312ba250944a5789004b413342308cf))
* **audio:** build the audio feature on non-Linux targets without libpulse ([5e53fe1](https://github.com/zfzfh/steelseriesgg-linux/commit/5e53fe163cd4a70e618866a2f211feb0297efb20))
* **build:** disable global sccache wrapper, unavailable in CI ([6d51f38](https://github.com/zfzfh/steelseriesgg-linux/commit/6d51f38aa00aa85fd1dbfb5b7efad2a7cf443b73))
* **ci:** address PR review on release automation ([efdb349](https://github.com/zfzfh/steelseriesgg-linux/commit/efdb34983bdfd1aa49bd4fe01390daee3f52c31f))
* **ci:** create tag and release on manual dispatch when tag is missing ([434a9cd](https://github.com/zfzfh/steelseriesgg-linux/commit/434a9cd39b640029653e81cc5fcadeb6b54abf44))
* **ci:** install rustup in the Arch release container so the build tracks stable rustc ([abd1922](https://github.com/zfzfh/steelseriesgg-linux/commit/abd192259e4e5cb63021f0aa6f595b21e749f788))
* **ci:** push release-please tag with a PAT so release.yml triggers ([bdb29a4](https://github.com/zfzfh/steelseriesgg-linux/commit/bdb29a4caae176cbee478127389a0d83878f880c))
* **deps:** pin oxc to 0.95 to match minify-html and fix release build ([7ae1c46](https://github.com/zfzfh/steelseriesgg-linux/commit/7ae1c4654767123e4980f1ace71292d8afae500f))
* **deps:** update all dependencies ([aafd6dc](https://github.com/zfzfh/steelseriesgg-linux/commit/aafd6dc6f143a7ddfb75f4b08906a97e5323dc5e))
* **deps:** update all dependencies ([fe1724c](https://github.com/zfzfh/steelseriesgg-linux/commit/fe1724c7f0d088475b2a90437793bd229b1b9847))
* **gui:** keep color picker open while dragging and add inline 2D HSV spectrum ([10d4db8](https://github.com/zfzfh/steelseriesgg-linux/commit/10d4db8d21dea038dc75bb018bb0d3541f872326))
* **gui:** match Apex 3's 10 vertical column zones from SteelSeries GG ([bf4b2fe](https://github.com/zfzfh/steelseriesgg-linux/commit/bf4b2fe35e4b8af48704f55f59870c8996650f24))
* **gui:** polish browser preview mode when opened without ssgg-gui ([1de35bd](https://github.com/zfzfh/steelseriesgg-linux/commit/1de35bdfd10322fd09c6acd65c951e994ded6199))
* **headsets:** no ChatMix on the Arctis Nova 5 (0x2232) ([#347](https://github.com/zfzfh/steelseriesgg-linux/issues/347)) ([f2452fb](https://github.com/zfzfh/steelseriesgg-linux/commit/f2452fb5480f78d6918fa623f12f57e0fcd7156d))
* **hid:** implement send_feature_report for non-Unix platforms via hidapi ([a942e92](https://github.com/zfzfh/steelseriesgg-linux/commit/a942e9279e9192a478131004fc10336a2df24b2b))
* implement robust CORS origin validation ([0c2a343](https://github.com/zfzfh/steelseriesgg-linux/commit/0c2a34394c145b2131754205f4b8f30550513841))
* **keyboards:** build the 0x1640 key map with the Apex Pro map and drop its unaddressable Menu key ([88bc309](https://github.com/zfzfh/steelseriesgg-linux/commit/88bc3098176918320338527228d57466aa178b24))
* **keyboards:** make RGB work on Apex Pro TKL Gen 3 (2024) ([#290](https://github.com/zfzfh/steelseriesgg-linux/issues/290)) ([360b6c6](https://github.com/zfzfh/steelseriesgg-linux/commit/360b6c6d7fc7fb6c9636a44ead65c08a1c67cccd))
* **keyboards:** route the Apex 5 (2024) 0x1650 to the Gen 1 0x3A direct frame ([#339](https://github.com/zfzfh/steelseriesgg-linux/issues/339)) ([d031416](https://github.com/zfzfh/steelseriesgg-linux/commit/d03141692acaef85133bdc0512c4e7e6aa23be71))
* **nova-pro:** decode connection and charging from the b7 state byte ([4748655](https://github.com/zfzfh/steelseriesgg-linux/commit/4748655bf549841896579f23b43f51bb3ee594e5))
* **pkgbuild:** reference $srcdir directly in build functions ([c27c030](https://github.com/zfzfh/steelseriesgg-linux/commit/c27c030ecd357ff20df1d4eafe31a9e715cf66dd))
* **pkgbuild:** resolve cargo paths at build time, not parse time ([3f4fa96](https://github.com/zfzfh/steelseriesgg-linux/commit/3f4fa96b2e5e0daa0e6b9ffe9966b41bcef0ff4a))
* **pollrate:** pass null_mut() to CreateFileW hTemplate parameter ([c2358cf](https://github.com/zfzfh/steelseriesgg-linux/commit/c2358cff5e6407209994f8342e50f8eb92fd353c))
* **release:** create tag via GitHub API on workflow_dispatch ([16b8f44](https://github.com/zfzfh/steelseriesgg-linux/commit/16b8f445acf6cf12d66ec7abf9225bfcfb273d85))
* **release:** handle workflow_dispatch versioning and use resolved version throughout ([69f26bd](https://github.com/zfzfh/steelseriesgg-linux/commit/69f26bd3a078c961c9ca54c15c8fa80fea461033))
* remove needless borrow in write_core_props (clippy::needless_borrow) ([df80739](https://github.com/zfzfh/steelseriesgg-linux/commit/df807390937f1c4141cc1a6a03981fdbad655c82))
* **renovate:** automerge maintenance updates without approval ([9c44d1b](https://github.com/zfzfh/steelseriesgg-linux/commit/9c44d1b5d25b36d5b19ab97491a7a47e7e3f3064))
* resolve Windows compilation errors and update per-key RGB API ([99f42e2](https://github.com/zfzfh/steelseriesgg-linux/commit/99f42e2cc309f576e1ba3f2b615b14a0da372eb4))
* **udev:** stop granting /dev/uinput and the input group by default ([#346](https://github.com/zfzfh/steelseriesgg-linux/issues/346)) ([0271954](https://github.com/zfzfh/steelseriesgg-linux/commit/0271954f465b715dc5197c08a611f20f370e4fb2))


### Changed

* **apex-2023:** keep last-sent colour and threshold frames in one SentFrames store ([c570060](https://github.com/zfzfh/steelseriesgg-linux/commit/c5700605308b89b06c8e60f8844d4f615dc631e6))
* bump sysinfo from 0.40.1 to 0.40.3 in the cargo-all group ([#341](https://github.com/zfzfh/steelseriesgg-linux/issues/341)) ([1175995](https://github.com/zfzfh/steelseriesgg-linux/commit/1175995071bb316269d219984d761478804975d4))
* bump the cargo-all group with 4 updates ([#349](https://github.com/zfzfh/steelseriesgg-linux/issues/349)) ([b8e72cb](https://github.com/zfzfh/steelseriesgg-linux/commit/b8e72cbc03d93d1eb2fbdc50d5472ef2480cb4a7))
* bump toml from 1.1.8+spec-1.1.0 to 1.2.0+spec-1.1.0 in the cargo-all group ([#328](https://github.com/zfzfh/steelseriesgg-linux/issues/328)) ([026622f](https://github.com/zfzfh/steelseriesgg-linux/commit/026622ffff6f6446917c093742f4995dcebef9e2))
* fix synchronous file open blocking async diagnostics ([3cc60ef](https://github.com/zfzfh/steelseriesgg-linux/commit/3cc60ef78c1655689ab28c536a4fcab82663e23a))
* resolve audio hang, migrate to rustix, update docs ([fae39d9](https://github.com/zfzfh/steelseriesgg-linux/commit/fae39d90e22bfcea327780395d461024b4de4035))
* update all dependencies ([4b56575](https://github.com/zfzfh/steelseriesgg-linux/commit/4b5657580a73452ac59e52b66b4a4ec7d658f3d4))
* update all dependencies to 0.157 ([#320](https://github.com/zfzfh/steelseriesgg-linux/issues/320)) ([ac30b66](https://github.com/zfzfh/steelseriesgg-linux/commit/ac30b6647b2f0a7c6636277b5821117306aa4d9a))
* update build.rs minifiers to v0.158.0 ([#330](https://github.com/zfzfh/steelseriesgg-linux/issues/330)) ([46aa0cb](https://github.com/zfzfh/steelseriesgg-linux/commit/46aa0cb69009296db9d3603dce77cfbf482aa5e0))
* update dependency rust to v1.100.0 ([0a688f3](https://github.com/zfzfh/steelseriesgg-linux/commit/0a688f3117357834f26b1a0fb7f42120926e772f))
* update dependency rust to v1.99.1 ([a5700a0](https://github.com/zfzfh/steelseriesgg-linux/commit/a5700a0f67cb564a0d53a0205f98e37167b71674))
* update rust crate parking_lot to 0.13.0 ([d38d069](https://github.com/zfzfh/steelseriesgg-linux/commit/d38d069cc8b0cb5bf3df5fbca74b17f3567b35b1))
* update rust crate sysinfo to 0.40.0 ([7267fb3](https://github.com/zfzfh/steelseriesgg-linux/commit/7267fb3e9e5f954503f06e3f32faaf3fb1ca15a8))


### Documentation

* add database-schemas.md (merged engine + prism + sonar schemas) ([9054ce6](https://github.com/zfzfh/steelseriesgg-linux/commit/9054ce6af104b2aa7d93fdb227882b47c78017bb))
* add protocol-keyboard.md with confirmed/experimental command reference ([8271933](https://github.com/zfzfh/steelseriesgg-linux/commit/8271933d6a14ab8cf487ad766190928a9630c618))
* add staleness note for Issue [#6](https://github.com/zfzfh/steelseriesgg-linux/issues/6) in PLAN.md ([142fe5a](https://github.com/zfzfh/steelseriesgg-linux/commit/142fe5af220a6074ac2c68e5fc8768bebcc8345c))
* clarify unverified protocol status and zone mapping for Apex 3 TKL ([07d0139](https://github.com/zfzfh/steelseriesgg-linux/commit/07d013966ed76f7254de07471f3f425edc49ef0f))
* consolidate database schemas into single reference ([32eb2c2](https://github.com/zfzfh/steelseriesgg-linux/commit/32eb2c22b192033bddf700178d5b19e993fec7be))
* consolidate development docs from 10 files to 4 ([2d1f3e1](https://github.com/zfzfh/steelseriesgg-linux/commit/2d1f3e10ebcbc991c68a8e4c1362366b40783fe7))
* escape lone backtick in zone map table cell ([5f33498](https://github.com/zfzfh/steelseriesgg-linux/commit/5f33498b2b55696b9df8263162a50ed6444fb6f3))
* **firmware:** Ghidra pass over GG firmware and engine, correct first-pass notes ([cbea218](https://github.com/zfzfh/steelseriesgg-linux/commit/cbea2180212a7aa912d8b5b28acdd432df97d864))
* fix agnix errors and reduce warnings to 1 ([9ddf684](https://github.com/zfzfh/steelseriesgg-linux/commit/9ddf6849a2f84ae6d863fa421519e1383df78518))
* fix agnix errors and reduce warnings to 1 ([58b8bd9](https://github.com/zfzfh/steelseriesgg-linux/commit/58b8bd9301ad6d4fdb4f236de148a695e4451388))
* fix corrupted table separator rows in database-schemas.md ([cb17b17](https://github.com/zfzfh/steelseriesgg-linux/commit/cb17b173beac9e93bf535d5d04ef2a8f758562f9))
* fix trailing pipe in table separators, clarify PID encoding; add git allowlist to project settings ([e309216](https://github.com/zfzfh/steelseriesgg-linux/commit/e309216e73a7eb1b0a7cdbcc2b4f7a10e54c6165))
* mark Phase 1 and Phase 2 complete in PLAN.md and TODO.md ([2f120c1](https://github.com/zfzfh/steelseriesgg-linux/commit/2f120c1f773e540c20d37507a4ab2bbe0cf5c41b))
* **plan:** mark Apex Pro 2024 0x1640 hardware test done ([#318](https://github.com/zfzfh/steelseriesgg-linux/issues/318)) ([2d0f183](https://github.com/zfzfh/steelseriesgg-linux/commit/2d0f18308a493b98f4cd488dd363963902075b8d))
* **protocol:** Gen 1 0x60 meta_toggle_hid static analysis ([#336](https://github.com/zfzfh/steelseriesgg-linux/issues/336)) ([facf5a0](https://github.com/zfzfh/steelseriesgg-linux/commit/facf5a00a3f6f86dab1d582944415beb02416399))
* prune stale tasks from TODO/PLAN, refocus on Apex 3 TKL RGB ([83f7704](https://github.com/zfzfh/steelseriesgg-linux/commit/83f7704f5d4c5cd61e91611fb09f690e8befdadf))
* reconcile protocol docs and add experimental qualifiers (Phase 6 & 7) ([0750b49](https://github.com/zfzfh/steelseriesgg-linux/commit/0750b498191edfbdab11e6e91f0744a2f172ff5a))
* remove device-pid-registry.md (merged into devices.md) ([017a800](https://github.com/zfzfh/steelseriesgg-linux/commit/017a80076f9c13d595a8d6b5cde28c55b309af52))
* remove device-registry.md (merged into devices.md) ([625458a](https://github.com/zfzfh/steelseriesgg-linux/commit/625458af55ec1296ec98b2fcf0f0c7c3ef5c5789))
* remove engine-db-schema.md (merged into database-schemas.md) ([bcc439f](https://github.com/zfzfh/steelseriesgg-linux/commit/bcc439f2bb28dfdeef1b1feb343ca74fe55b660b))
* remove gg-internal-api.md (GG internals ssgg doesn't use) ([2007f33](https://github.com/zfzfh/steelseriesgg-linux/commit/2007f33397bdc8315d36d4d38834b05859ca1182))
* remove gg-reflection.txt (raw dump, superseded) ([4d8e2e9](https://github.com/zfzfh/steelseriesgg-linux/commit/4d8e2e937ce71327a48df86ad17ec00d488836d3))
* remove preflight-findings.md (findings captured in other docs) ([9abd786](https://github.com/zfzfh/steelseriesgg-linux/commit/9abd7864fe778dfc7391debf97f51f9e0d229adb))
* remove prism-schema.md (merged into database-schemas.md) ([167560a](https://github.com/zfzfh/steelseriesgg-linux/commit/167560aa2dbb9c41fa2a407c6404be2d85e4fbb3))
* remove sonar-schema.md (merged into database-schemas.md) ([1aeac24](https://github.com/zfzfh/steelseriesgg-linux/commit/1aeac24fdd09cddd157313c3fbf36c694c36d881))
* reorganize and expand AGENTS.md with structured module layout ([f504d5e](https://github.com/zfzfh/steelseriesgg-linux/commit/f504d5ed0beb1b8ec9a52815e4f82e6d92c0daa9))
* update AGENTS.md with accurate file map and fix ctxlint errors ([67fb20a](https://github.com/zfzfh/steelseriesgg-linux/commit/67fb20a834a37379fe132db4a9e74c82b1245e04))
* update AI coding guardrails and architecture rules ([#123](https://github.com/zfzfh/steelseriesgg-linux/issues/123)) ([7e30ba6](https://github.com/zfzfh/steelseriesgg-linux/commit/7e30ba6733034639d12db4ac90a48b16ad0a3772))
* update CLAUDE.md/AGENTS.md with comprehensive codebase document… ([#124](https://github.com/zfzfh/steelseriesgg-linux/issues/124)) ([a87927d](https://github.com/zfzfh/steelseriesgg-linux/commit/a87927dddcb7ea5ea10100f49582bcc0c5d24c75))
* update development research docs to match current implementation ([#114](https://github.com/zfzfh/steelseriesgg-linux/issues/114)) ([c4bda02](https://github.com/zfzfh/steelseriesgg-linux/commit/c4bda024c98dcb6e8ac95f0bbdda37c74f31b6fe))

## [0.1.24](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.23...v0.1.24) (2026-11-26)


### Added

* **mouse:** Rival 3 Gen 2 DPI stages, per-zone colour and hardware results ([#345](https://github.com/Ven0m0/steelseriesgg-rs/issues/345)) ([9c5c61e](https://github.com/Ven0m0/steelseriesgg-rs/commit/9c5c61e13746f1f90da90eb0432988990fab13cb))


### Fixed

* **headsets:** no ChatMix on the Arctis Nova 5 (0x2232) ([#347](https://github.com/Ven0m0/steelseriesgg-rs/issues/347)) ([f2452fb](https://github.com/Ven0m0/steelseriesgg-rs/commit/f2452fb5480f78d6918fa623f12f57e0fcd7156d))
* **nova-pro:** decode connection and charging from the b7 state byte ([4748655](https://github.com/Ven0m0/steelseriesgg-rs/commit/4748655bf549841896579f23b43f51bb3ee594e5))
* **udev:** stop granting /dev/uinput and the input group by default ([#346](https://github.com/Ven0m0/steelseriesgg-rs/issues/346)) ([0271954](https://github.com/Ven0m0/steelseriesgg-rs/commit/0271954f465b715dc5197c08a611f20f370e4fb2))


### Changed

* bump the cargo-all group with 4 updates ([#349](https://github.com/Ven0m0/steelseriesgg-rs/issues/349)) ([b8e72cb](https://github.com/Ven0m0/steelseriesgg-rs/commit/b8e72cbc03d93d1eb2fbdc50d5472ef2480cb4a7))
* update all dependencies ([4b56575](https://github.com/Ven0m0/steelseriesgg-rs/commit/4b5657580a73452ac59e52b66b4a4ec7d658f3d4))

## [0.1.23](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.22...v0.1.23) (2026-11-19)


### Fixed

* **keyboards:** route the Apex 5 (2024) 0x1650 to the Gen 1 0x3A direct frame ([#339](https://github.com/Ven0m0/steelseriesgg-rs/issues/339)) ([d031416](https://github.com/Ven0m0/steelseriesgg-rs/commit/d03141692acaef85133bdc0512c4e7e6aa23be71))


### Changed

* bump sysinfo from 0.40.1 to 0.40.3 in the cargo-all group ([#341](https://github.com/Ven0m0/steelseriesgg-rs/issues/341)) ([1175995](https://github.com/Ven0m0/steelseriesgg-rs/commit/1175995071bb316269d219984d761478804975d4))

## [0.1.22](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.21...v0.1.22) (2026-11-15)


### Fixed

* **ci:** install rustup in the Arch release container so the build tracks stable rustc ([abd1922](https://github.com/Ven0m0/steelseriesgg-rs/commit/abd192259e4e5cb63021f0aa6f595b21e749f788))


### Documentation

* **protocol:** Gen 1 0x60 meta_toggle_hid static analysis ([#336](https://github.com/Ven0m0/steelseriesgg-rs/issues/336)) ([facf5a0](https://github.com/Ven0m0/steelseriesgg-rs/commit/facf5a00a3f6f86dab1d582944415beb02416399))

## [0.1.21](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.20...v0.1.21) (2026-11-14)


### Fixed

* **actuation:** limit live rapid-tap pairs to 5 to match the profile editor ([a97d299](https://github.com/Ven0m0/steelseriesgg-rs/commit/a97d299ce1f6cb7f3971683019ee259116ee8a16))
* **audio:** build the audio feature on non-Linux targets without libpulse ([5e53fe1](https://github.com/Ven0m0/steelseriesgg-rs/commit/5e53fe163cd4a70e618866a2f211feb0297efb20))


### Changed

* update dependency rust to v1.100.0 ([0a688f3](https://github.com/Ven0m0/steelseriesgg-rs/commit/0a688f3117357834f26b1a0fb7f42120926e772f))


### Documentation

* **firmware:** Ghidra pass over GG firmware and engine, correct first-pass notes ([cbea218](https://github.com/Ven0m0/steelseriesgg-rs/commit/cbea2180212a7aa912d8b5b28acdd432df97d864))

## [0.1.20](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.19...v0.1.20) (2026-11-11)


### Added

* **apex-2023:** confirm Gen3 on-board profile read on 0x1628 (fw 1.1… ([#333](https://github.com/Ven0m0/steelseriesgg-rs/issues/333)) ([d8007c7](https://github.com/Ven0m0/steelseriesgg-rs/commit/d8007c714b102d3fdbf3c08aedace49b84379b66))

## [0.1.19](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.18...v0.1.19) (2026-11-10)


### Changed

* update build.rs minifiers to v0.158.0 ([#330](https://github.com/Ven0m0/steelseriesgg-rs/issues/330)) ([46aa0cb](https://github.com/Ven0m0/steelseriesgg-rs/commit/46aa0cb69009296db9d3603dce77cfbf482aa5e0))

## [0.1.18](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.17...v0.1.18) (2026-11-09)


### Changed

* bump toml from 1.1.8+spec-1.1.0 to 1.2.0+spec-1.1.0 in the cargo-all group ([#328](https://github.com/Ven0m0/steelseriesgg-rs/issues/328)) ([026622f](https://github.com/Ven0m0/steelseriesgg-rs/commit/026622ffff6f6446917c093742f4995dcebef9e2))

## [0.1.17](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.16...v0.1.17) (2026-11-04)


### Fixed

* **deps:** pin oxc to 0.95 to match minify-html and fix release build ([7ae1c46](https://github.com/Ven0m0/steelseriesgg-rs/commit/7ae1c4654767123e4980f1ace71292d8afae500f))

## [0.1.16](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.15...v0.1.16) (2026-11-04)


### Changed

* update all dependencies to 0.157 ([#320](https://github.com/Ven0m0/steelseriesgg-rs/issues/320)) ([ac30b66](https://github.com/Ven0m0/steelseriesgg-rs/commit/ac30b6647b2f0a7c6636277b5821117306aa4d9a))

## [0.1.15](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.14...v0.1.15) (2026-11-02)


### Added

* **keyboards:** enable per-key RGB on the Apex Pro (2024) 0x1640 ([#318](https://github.com/Ven0m0/steelseriesgg-rs/issues/318)) ([fb1748f](https://github.com/Ven0m0/steelseriesgg-rs/commit/fb1748fc6704a420fb7bb6529a1b547d2d6aedde))


### Fixed

* **keyboards:** build the 0x1640 key map with the Apex Pro map and drop its unaddressable Menu key ([88bc309](https://github.com/Ven0m0/steelseriesgg-rs/commit/88bc3098176918320338527228d57466aa178b24))


### Documentation

* **plan:** mark Apex Pro 2024 0x1640 hardware test done ([#318](https://github.com/Ven0m0/steelseriesgg-rs/issues/318)) ([2d0f183](https://github.com/Ven0m0/steelseriesgg-rs/commit/2d0f18308a493b98f4cd488dd363963902075b8d))

## [0.1.14](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.13...v0.1.14) (2026-11-01)


### Added

* **headset:** import fork headset work (Nova 7 Gen 2 confirmed, persistent settings, GUI tab) ([#316](https://github.com/Ven0m0/steelseriesgg-rs/issues/316)) ([8208f6d](https://github.com/Ven0m0/steelseriesgg-rs/commit/8208f6df0a3c045b39791917caf47383bab8482b))


### Fixed

* **renovate:** automerge maintenance updates without approval ([9c44d1b](https://github.com/Ven0m0/steelseriesgg-rs/commit/9c44d1b5d25b36d5b19ab97491a7a47e7e3f3064))


### Changed

* update rust crate sysinfo to 0.40.0 ([7267fb3](https://github.com/Ven0m0/steelseriesgg-rs/commit/7267fb3e9e5f954503f06e3f32faaf3fb1ca15a8))

## [0.1.13](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.12...v0.1.13) (2026-10-26)


### Changed

* **apex-2023:** keep last-sent colour and threshold frames in one SentFrames store ([c570060](https://github.com/Ven0m0/steelseriesgg-rs/commit/c5700605308b89b06c8e60f8844d4f615dc631e6))

## [0.1.12](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.11...v0.1.12) (2026-10-25)


### Fixed

* **apex-pro-tkl-2023:** use GG's 40-step actuation table ([#311](https://github.com/Ven0m0/steelseriesgg-rs/issues/311)) ([f070eea](https://github.com/Ven0m0/steelseriesgg-rs/commit/f070eea1e1e57d994192bc00df3aa97e145f34e1))

## [0.1.11](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.10...v0.1.11) (2026-10-25)


### Changed

* update rust crate parking_lot to 0.13.0 ([d38d069](https://github.com/Ven0m0/steelseriesgg-rs/commit/d38d069cc8b0cb5bf3df5fbca74b17f3567b35b1))

## [0.1.10](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.9...v0.1.10) (2026-10-21)


### Added

* **apex-2023:** improve desktop app, add generic x86-64 compiling ([#307](https://github.com/Ven0m0/steelseriesgg-rs/issues/307)) ([689322f](https://github.com/Ven0m0/steelseriesgg-rs/commit/689322fdbb7a00739f7a404f31ec8314d5827920))

## [0.1.9](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.8...v0.1.9) (2026-10-21)


### Added

* **apex-2023:** keep unlisted keys on per-key frames, correct 1.0mm … ([#305](https://github.com/Ven0m0/steelseriesgg-rs/issues/305)) ([5b3bcfd](https://github.com/Ven0m0/steelseriesgg-rs/commit/5b3bcfd72086262a5bb693d49efd83a938338ecc))

## [0.1.8](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.7...v0.1.8) (2026-10-21)


### Added

* **gui:** live lighting panel served by ssgg gui ([#303](https://github.com/Ven0m0/steelseriesgg-rs/issues/303)) ([a23bed4](https://github.com/Ven0m0/steelseriesgg-rs/commit/a23bed40be78223aa3df9c00fcf4e0734c058743))
* onboard profile support for Apex 7 (supersedes [#301](https://github.com/Ven0m0/steelseriesgg-rs/issues/301)) ([#302](https://github.com/Ven0m0/steelseriesgg-rs/issues/302)) ([3d2ae40](https://github.com/Ven0m0/steelseriesgg-rs/commit/3d2ae40b00a717df960bd58656edb031fff50404))

## [0.1.7](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.6...v0.1.7) (2026-10-17)


### Changed

* update dependency rust to v1.99.1 ([a5700a0](https://github.com/Ven0m0/steelseriesgg-rs/commit/a5700a0f67cb564a0d53a0205f98e37167b71674))

## [0.1.6](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.5...v0.1.6) (2026-10-15)


### Added

* add scripts/capture-device.ps1 USBPcap helper for new-device captures ([dadc47a](https://github.com/Ven0m0/steelseriesgg-rs/commit/dadc47a885e88a0c2ebad597537bffda39eba75c))
* support wired Apex Pro TKL 2023 (0x1628) RGB lighting ([dadc47a](https://github.com/Ven0m0/steelseriesgg-rs/commit/dadc47a885e88a0c2ebad597537bffda39eba75c))

## [0.1.5](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.4...v0.1.5) (2026-08-26)


### Fixed

* **keyboards:** make RGB work on Apex Pro TKL Gen 3 (2024) ([#290](https://github.com/Ven0m0/steelseriesgg-rs/issues/290)) ([360b6c6](https://github.com/Ven0m0/steelseriesgg-rs/commit/360b6c6d7fc7fb6c9636a44ead65c08a1c67cccd))

## [0.1.4](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.3...v0.1.4) (2026-08-18)


### Fixed

* **build:** disable global sccache wrapper, unavailable in CI ([6d51f38](https://github.com/Ven0m0/steelseriesgg-rs/commit/6d51f38aa00aa85fd1dbfb5b7efad2a7cf443b73))

## [0.1.3](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.2...v0.1.3) (2026-08-18)


### Fixed

* **ci:** create tag and release on manual dispatch when tag is missing ([434a9cd](https://github.com/Ven0m0/steelseriesgg-rs/commit/434a9cd39b640029653e81cc5fcadeb6b54abf44))

## [0.1.2](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.1...v0.1.2) (2026-07-03)


### Changed

* fix synchronous file open blocking async diagnostics ([3cc60ef](https://github.com/Ven0m0/steelseriesgg-rs/commit/3cc60ef78c1655689ab28c536a4fcab82663e23a))

## [0.1.1](https://github.com/Ven0m0/steelseriesgg-rs/compare/v0.1.0...v0.1.1) (2026-06-19)


### Added

* **release:** adopt Keep a Changelog and automate releases with release-please ([1e2c81a](https://github.com/Ven0m0/steelseriesgg-rs/commit/1e2c81a2ee7cbd083bd9c4a7bbbbc42e73328aba))
* **release:** keep PKGBUILD pkgver in sync via release-please ([95774b7](https://github.com/Ven0m0/steelseriesgg-rs/commit/95774b71e19d6a776d3708d87770568659746c71))


### Fixed

* **ci:** address PR review on release automation ([efdb349](https://github.com/Ven0m0/steelseriesgg-rs/commit/efdb34983bdfd1aa49bd4fe01390daee3f52c31f))
* **ci:** push release-please tag with a PAT so release.yml triggers ([bdb29a4](https://github.com/Ven0m0/steelseriesgg-rs/commit/bdb29a4caae176cbee478127389a0d83878f880c))
* **deps:** update all dependencies ([aafd6dc](https://github.com/Ven0m0/steelseriesgg-rs/commit/aafd6dc6f143a7ddfb75f4b08906a97e5323dc5e))
* **pkgbuild:** reference $srcdir directly in build functions ([c27c030](https://github.com/Ven0m0/steelseriesgg-rs/commit/c27c030ecd357ff20df1d4eafe31a9e715cf66dd))
* **pkgbuild:** resolve cargo paths at build time, not parse time ([3f4fa96](https://github.com/Ven0m0/steelseriesgg-rs/commit/3f4fa96b2e5e0daa0e6b9ffe9966b41bcef0ff4a))
* remove needless borrow in write_core_props (clippy::needless_borrow) ([df80739](https://github.com/Ven0m0/steelseriesgg-rs/commit/df807390937f1c4141cc1a6a03981fdbad655c82))


### Documentation

* add database-schemas.md (merged engine + prism + sonar schemas) ([9054ce6](https://github.com/Ven0m0/steelseriesgg-rs/commit/9054ce6af104b2aa7d93fdb227882b47c78017bb))
* clarify unverified protocol status and zone mapping for Apex 3 TKL ([07d0139](https://github.com/Ven0m0/steelseriesgg-rs/commit/07d013966ed76f7254de07471f3f425edc49ef0f))
* consolidate database schemas into single reference ([32eb2c2](https://github.com/Ven0m0/steelseriesgg-rs/commit/32eb2c22b192033bddf700178d5b19e993fec7be))
* consolidate development docs from 10 files to 4 ([2d1f3e1](https://github.com/Ven0m0/steelseriesgg-rs/commit/2d1f3e10ebcbc991c68a8e4c1362366b40783fe7))
* escape lone backtick in zone map table cell ([5f33498](https://github.com/Ven0m0/steelseriesgg-rs/commit/5f33498b2b55696b9df8263162a50ed6444fb6f3))
* fix agnix errors and reduce warnings to 1 ([9ddf684](https://github.com/Ven0m0/steelseriesgg-rs/commit/9ddf6849a2f84ae6d863fa421519e1383df78518))
* fix agnix errors and reduce warnings to 1 ([58b8bd9](https://github.com/Ven0m0/steelseriesgg-rs/commit/58b8bd9301ad6d4fdb4f236de148a695e4451388))
* fix corrupted table separator rows in database-schemas.md ([cb17b17](https://github.com/Ven0m0/steelseriesgg-rs/commit/cb17b173beac9e93bf535d5d04ef2a8f758562f9))
* fix trailing pipe in table separators, clarify PID encoding; add git allowlist to project settings ([e309216](https://github.com/Ven0m0/steelseriesgg-rs/commit/e309216e73a7eb1b0a7cdbcc2b4f7a10e54c6165))
* prune stale tasks from TODO/PLAN, refocus on Apex 3 TKL RGB ([83f7704](https://github.com/Ven0m0/steelseriesgg-rs/commit/83f7704f5d4c5cd61e91611fb09f690e8befdadf))
* remove device-pid-registry.md (merged into devices.md) ([017a800](https://github.com/Ven0m0/steelseriesgg-rs/commit/017a80076f9c13d595a8d6b5cde28c55b309af52))
* remove device-registry.md (merged into devices.md) ([625458a](https://github.com/Ven0m0/steelseriesgg-rs/commit/625458af55ec1296ec98b2fcf0f0c7c3ef5c5789))
* remove engine-db-schema.md (merged into database-schemas.md) ([bcc439f](https://github.com/Ven0m0/steelseriesgg-rs/commit/bcc439f2bb28dfdeef1b1feb343ca74fe55b660b))
* remove gg-internal-api.md (GG internals ssgg doesn't use) ([2007f33](https://github.com/Ven0m0/steelseriesgg-rs/commit/2007f33397bdc8315d36d4d38834b05859ca1182))
* remove gg-reflection.txt (raw dump, superseded) ([4d8e2e9](https://github.com/Ven0m0/steelseriesgg-rs/commit/4d8e2e937ce71327a48df86ad17ec00d488836d3))
* remove preflight-findings.md (findings captured in other docs) ([9abd786](https://github.com/Ven0m0/steelseriesgg-rs/commit/9abd7864fe778dfc7391debf97f51f9e0d229adb))
* remove prism-schema.md (merged into database-schemas.md) ([167560a](https://github.com/Ven0m0/steelseriesgg-rs/commit/167560aa2dbb9c41fa2a407c6404be2d85e4fbb3))
* remove sonar-schema.md (merged into database-schemas.md) ([1aeac24](https://github.com/Ven0m0/steelseriesgg-rs/commit/1aeac24fdd09cddd157313c3fbf36c694c36d881))
* reorganize and expand AGENTS.md with structured module layout ([f504d5e](https://github.com/Ven0m0/steelseriesgg-rs/commit/f504d5ed0beb1b8ec9a52815e4f82e6d92c0daa9))
* update AGENTS.md with accurate file map and fix ctxlint errors ([67fb20a](https://github.com/Ven0m0/steelseriesgg-rs/commit/67fb20a834a37379fe132db4a9e74c82b1245e04))

## [0.1.0](https://github.com/Ven0m0/steelseriesgg-rs/releases/tag/v0.1.0) (2026-05-31)

Initial release of the open-source SteelSeries GG replacement for Linux.

### Added

- Type-safe HID report builder for talking to SteelSeries devices instead of
  hand-written byte arrays.
- RGB lighting control: colors, effects, per-key effects, and zone-to-HID
  mapping.
- Apex keyboard protocol implementation and headset protocol support.
- Device discovery with hot-plug detection and device fingerprinting.
- GameSense-compatible HTTP server on port 27301 with a localhost-only CORS
  policy.
- Profile save/load as TOML and `~/.config/ssgg/config.toml` configuration.
- Runtime diagnostics, RGB validation, and performance management.
- Optional `audio` feature: PulseAudio/PipeWire mixer.
- Optional `sonar` feature: SteelSeries Sonar HTTP integration.
- Experimental `experimental-apex-2023` feature for Apex Pro TKL 2023 direct
  per-key RGB (reverse-engineered, unverified on hardware).
- udev rules and a systemd user unit for installation.
