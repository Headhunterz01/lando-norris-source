# 第三方内容与来源 · Sources and rights

以下记录用于识别本地文件的来源和改动范围。来源链接不代表权利人已授权复制、改编或再分发。这份清单按组件归类，未逐项核实所有作者和许可。

These notes identify source materials and local adaptations. They do not establish permission to copy, modify or redistribute any component. Individual authorship and license terms have not been verified for every file.

| 本地范围 / Paths | 来源与处理 / Origin and adaptations |
| --- | --- |
| `dist/**/index.html`, `dist/vendor/layout.css` | [Lando Norris website](https://landonorris.com/) · [Original stylesheet](https://cdn.prod.website-files.com/67b5a02dc5d338960b17a7e9/css/lando-offbrand.shared.35e32b669.css). Page structure and styles adapted for local routing and responsive layout. |
| `dist/vendor/motion.js` | [OFF+BRAND site bundle](https://lando.itsoffbrand.io/dev-js/lando-by-OFF+BRAND.05.js). Adapted for local paths, WebGL resource management, touch interaction and race transitions. Preserve embedded notices, including [GSAP terms](https://gsap.com/standard-license). |
| `dist/media`, `dist/lite/assets` | Photographs, marks, typefaces and graphics from the reference site and its Webflow CDN. Includes resized local variants. Each item may have a different rights holder. |
| `dist/gl`, `dist/rive/*.riv` | Site models, textures, lighting, font atlases and animations from the reference site and OFF+BRAND asset hosts. Decoder files include [Draco](https://github.com/google/draco) and [Basis Universal](https://github.com/BinomialLLC/basis_universal) components. |
| `dist/rive/*.wasm` | Rive Canvas Lite 2.26.4, [primary runtime](https://unpkg.com/@rive-app/canvas-lite@2.26.4/rive.wasm) and [fallback runtime](https://cdn.jsdelivr.net/npm/@rive-app/canvas-lite@2.26.4/rive_fallback.wasm). The runtime and authored animations are distinct works. |
| `dist/renders`, `dist/courses` | Helmet frames and circuit projections generated locally from the supplied models. These outputs retain dependencies on the source artwork. |

## 使用边界 / Scope

- 本项目只用于个人本地技术研究。仓库内的姓名、肖像、签名、品牌、赛事标识及作品归相应权利人。仓库维护者不代表相关个人或机构。
- 仓库没有统一的开源授权。`UNLICENSED` 表示维护者未通过本项目授予整体使用许可。各组件原有的独立许可及署名要求仍适用。
- 分享前核查素材与软件的授权范围，并检查 Git 历史、分支、发布附件与截图中是否仍包含受限内容。未取得所需许可时，请移除或替换相应内容。
- For private local study. Names, likenesses, signatures, brands and creative works remain with their respective rights holders. No endorsement is implied. Existing component licenses and attribution requirements continue to apply independently.
- Review software, media, commit history, branches, release files and screenshots before sharing. Remove or replace material for which required permissions are missing.

如需更正署名或请求移除内容，请通过原分享渠道向维护者提供文件路径、原作地址、权利关系和希望采取的处理方式。请勿在公开渠道提交身份证明或其他敏感信息。
