<div align="center">

<img src="branding/banner.gif" alt="Creppers. Same hiss. Same boom. Way better mood!" width="100%">

[![CurseForge downloads](https://img.shields.io/curseforge/dt/716191?style=for-the-badge&logo=curseforge&logoColor=white&label=CurseForge&labelColor=17451d&color=f16436)](https://www.curseforge.com/minecraft/texture-packs/creppers)
[![Minecraft 1.19.2 to 26.4.1](https://img.shields.io/badge/Minecraft-1.19.2%20%E2%80%93%2026.4.1-68d855?style=for-the-badge&labelColor=17451d)](#supported-versions)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffd24a?style=for-the-badge&labelColor=17451d)](LICENSE)

<a href="https://www.curseforge.com/minecraft/texture-packs/creppers"><img src="branding/badges/curseforge.png" alt="Download on CurseForge" height="40"></a>
<br>
<a href="#supported-versions"><img src="branding/badges/minecraft.png" alt="Minecraft 1.19.2 to 26.4.1" height="40"></a>
<a href="#installation"><img src="branding/badges/no-mods.png" alt="Requires no mods" height="40"></a>
<a href="LICENSE"><img src="branding/badges/license.png" alt="MIT license" height="40"></a>

[Features](#features) · [New names](#new-names) · [Installation](#installation) · [Supported versions](#supported-versions) · [FAQ](#faq) · [Building](#building-from-source) · [Support](#support)

</div>

<a name="about"></a>
<img src="branding/headers/about.gif" alt="About" width="100%">

**Creepers had a rough start. Creppers are doing fine.** This tiny resource pack gives every creeper a smile and a slightly wrong name. They still sneak up on you, they still hiss and they still blow up your house. They just look happy about it.

<a name="features"></a>
<img src="branding/headers/features.gif" alt="Features" width="100%">

<img src="branding/smile.gif" alt="Before: a Creeper that frowns, hisses and explodes. After: a Crepper that smiles, hisses and explodes." width="100%">

- **😊 A smile:** every Crepper is happy to see you. Mob heads smile too, on the wall and on your own head.
- **🥚 Happy eggs:** the spawn egg smiles as well, on 1.21.5 and newer. Before that, spawn eggs had no face.
- **🏷️ A new name:** "Creeper" is now "Crepper" everywhere in the game's English text, from spawn eggs to death messages.
- **🌍 Every version since 1.19.2:** there's a file for [each of them](#supported-versions), up to 26.4.1.
- **🧩 No mods needed:** it's a plain resource pack, so it works with vanilla and with every mod loader.
- **🌐 Works on every server:** only you see it, and nobody else has to install anything.
- **🪶 Tiny:** less than 10 kB.

<a name="new-names"></a>
<img src="branding/headers/new-names.gif" alt="New names" width="100%">

<img src="branding/names.gif" alt="Crepper Head, Crepper Spawn Egg, Crepper Charge, Crepper-shaped, Crepper hisses" width="100%">

| What | Now called |
| --- | --- |
| The mob | **Crepper** |
| Mob head | **Crepper Head** |
| Spawn egg | **Crepper Spawn Egg** |
| Banner pattern | **Crepper Charge**, in all 16 colors |
| Firework star | **Crepper-shaped** |
| Subtitles | **Crepper hisses**, **Crepper hurts** and **Crepper dies** |

<a name="installation"></a>
<img src="branding/headers/installation.gif" alt="Installation" width="100%">

1. Download the file for [your Minecraft version](#supported-versions) from [CurseForge](https://www.curseforge.com/minecraft/texture-packs/creppers). Don't unzip it.
2. In Minecraft, go to **Options → Resource Packs → Open Pack Folder** and put the file in there.
3. Click the arrow on **Creppers** to move it to the selected packs, and press **Done**.

> [!TIP]
> Using another pack that changes creepers? The pack that's higher in the list wins.

<a name="supported-versions"></a>
<img src="branding/headers/supported-versions.gif" alt="Supported versions" width="100%">

| Minecraft | File |
| --- | --- |
| 26.4, 26.4.1 | `creppers-v1.2-26.4.zip` |
| 1.20 up to 26.3 | `creppers-v1.2-1.20-26.3.zip` |
| 1.19.4 | `creppers-v1.2-1.19.4.zip` |
| 1.19.3 | `creppers-v1.2-1.19.3.zip` |
| 1.19.2 | `creppers-v1.2-1.19.2.zip` |

They all do the same. Minecraft just wants to know which versions a pack is made for, and the older versions can't read that from one shared file.

<a name="faq"></a>
<img src="branding/headers/faq.gif" alt="FAQ" width="100%">

**Isn't it spelled "Creeper"?**<br>
Not anymore.

**Are they friendly now?**<br>
No. A resource pack can't change how a mob behaves. Keep your distance.

**Can I use it in my modpack?**<br>
Yes, no need to ask. It's [MIT licensed](LICENSE).

**I play in another language. Does it work?**<br>
The smile does. The new name is only there in English (US).

**Minecraft says the pack is made for another version. What now?**<br>
You probably have the file for a different version. Check the [table](#supported-versions). On a brand-new Minecraft version you can use the newest file until there's an update.

<a name="building-from-source"></a>
<img src="branding/headers/building.gif" alt="Building from source" width="100%">

You only need Python 3.8 or newer.

```bash
git clone https://github.com/ISenseHostility/creppers.git
cd creppers
python3 tools/build.py
```

That puts a zip for every target in `build/`. Add the ID of a target to build only that one, like `python3 tools/build.py 26.4`.

**Project layout**

| Path | What's in it |
| --- | --- |
| [`pack/`](pack) | The resource pack itself: the textures, the English text and the icon |
| [`pack.json`](pack.json) | The version, the description, and the targets: one zip each, with its Minecraft versions, pack formats and changes to the text |
| [`tools/build.py`](tools/build.py) | Builds the zips and writes the `pack.mcmeta` of each |
| [`tools/publish.py`](tools/publish.py) | Uploads the zips to CurseForge |
| [`branding/`](branding) | Logo, banner, diagrams, headers and badges, rendered from code |
| [`curseforge.html`](curseforge.html) | The description of the CurseForge page |

**Adding a Minecraft version**

Look up the new resource pack format, and add the version to the last target in [`pack.json`](pack.json) with the format as its new upper limit. Only make a new target when the English text for creepers changes. Then add it to the options in [`publish-curseforge.yml`](.github/workflows/publish-curseforge.yml) too.

**Publishing**

The [`publish-curseforge`](.github/workflows/publish-curseforge.yml) workflow builds every zip and uploads them to CurseForge with the changes from [`CHANGELOG.md`](CHANGELOG.md).

1. Create an [API token](https://legacy.curseforge.com/account/api-tokens) on CurseForge and save it as a repository secret called `CURSEFORGE_TOKEN` (**Settings → Secrets and variables → Actions**).
2. Set the new `version` in [`pack.json`](pack.json) and describe it in [`CHANGELOG.md`](CHANGELOG.md).
3. Start the workflow on the **Actions** tab. There you can also pick a single file, mark it as a beta or alpha, or do a dry run that uploads nothing.

<a name="support"></a>
<img src="branding/headers/support.gif" alt="Support" width="100%">

Found a Creeper that got away? Open an issue on the [issue tracker](https://github.com/ISenseHostility/creppers/issues), and please include your Minecraft version.

Creppers is © 2022 ISenseHostility, under the [MIT License](LICENSE). It isn't an official Minecraft product, and it isn't approved by or associated with Mojang or Microsoft. The Crepper and its spawn egg are based on Minecraft's own textures, which belong to Mojang.

<img src="branding/footer.gif" alt="Have a blast! They certainly will." width="100%">
