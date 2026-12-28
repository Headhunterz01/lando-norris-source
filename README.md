# LN4 · 赛车网站交互研究

![Node.js 24](https://img.shields.io/badge/Node.js-24-417E38?style=flat-square) ![WebGL 2](https://img.shields.io/badge/WebGL-2-252820?style=flat-square&labelColor=50554A) ![Canvas fallback](https://img.shields.io/badge/Canvas-fallback-CEE94A?style=flat-square) ![Unofficial study](https://img.shields.io/badge/Unofficial-study-51564B?style=flat-square)

用同一顶头盔对比实时 WebGL 与预渲染效果，观察滚动如何控制三维姿态，以及手机上的赛道标记如何避让。

[快速开始](#快速开始) · [体验路线](#体验路线) · [渲染流程](#渲染流程) · [常见问题](#常见问题) · [权利说明](THIRD_PARTY.md) · [English](README.en.md)

<p align="center">
  <img src="dist/renders/turn-0.webp" width="31%" alt="滚动起点的头盔">
  <img src="dist/renders/turn-72.webp" width="31%" alt="滚动中点的头盔">
  <img src="dist/renders/turn-144.webp" width="31%" alt="滚动终点的头盔">
</p>
<p align="center"><sub>On Track · 快速模式实际渲染帧 · 从左到右为滚动进度 0%、50%、100%</sub></p>

> [!IMPORTANT]
> **非官方复刻，仅供个人本地学习与非商业研究。** 项目沿用[参考站点](https://landonorris.com/)的部分代码、设计和媒体，与 Lando Norris、McLaren、Formula 1、OFF+BRAND 及相关品牌无隶属或背书关系。整站再分发授权尚未确认。请保持仓库私有，勿开启 GitHub Pages。

## 快速开始

已有仓库访问权限时，可以直接克隆。

```sh
git clone https://github.com/Headhunterz01/lando-norris-source.git
cd lando-norris-source
```

准备带 npm 的 Node.js（已验证 **24.24.0**）和现代浏览器。若下载 ZIP，请先解压。在含有 [package.json](package.json) 的目录打开终端。无需安装依赖、配置密钥或构建。

```sh
npm run dev
```

看到以下输出后，打开 [本地首页](http://127.0.0.1:8765/)。

```text
LN4 running at http://127.0.0.1:8765
```

加载动画结束后，打开右上角菜单，选择 **Calendar → Track Visualiser**。如果能看到赛道并切换分站，说明页面和本地资源已经加载。按 **Ctrl+C** 停止服务。

**用手机预览**　电脑和手机连接同一可信 Wi-Fi。在电脑运行 `npm run phone`，用手机打开终端打印的局域网地址，默认端口为 8766。该服务没有登录验证，请勿转发到公网，测试后及时关闭。

## 体验路线

| 页面 | 试一试 | 观察什么 |
| --- | --- | --- |
| [首页](http://127.0.0.1:8765/) | 移动指针。手机上点右下角手势按钮，再用手指滑动 | 头盔沿指针轨迹显现。再次点按按钮恢复页面滚动 |
| [On Track](http://127.0.0.1:8765/on-track) | 滚到头盔区域，中途反向滑动 | 旋转角度跟随滚动进度回退 |
| [Calendar](http://127.0.0.1:8765/calendar) | 选吉达站，横拖赛道，再连续切站 | 弯号随视角避让，最终选中行与赛道详情一致 |
| [Off Track](http://127.0.0.1:8765/off-track) | 打开照片，横滑切换，按 Esc 关闭 | 相册回到之前的浏览位置 |
| [Partnerships](http://127.0.0.1:8765/partnerships) | 从页脚进入合作方页面 | 浏览品牌布局。点击外部链接会离开本地站点 |

## 渲染流程

同一页面有多条显示路径。可以先打开 [完整三维](http://127.0.0.1:8765/on-track?mode=full) 和 [快速模式](http://127.0.0.1:8765/on-track?mode=static)，滚到相同位置，对比镜面反射和旋转连续性。

```mermaid
flowchart TD
    A[默认访问] --> B{系统偏好减少动态效果？}
    B -->|是| C[轻量版]
    B -->|否| D{图形能力探测}
    D -->|通过| E[WebGL 2 实时三维]
    D -->|不支持或超时| F[预渲染视角与 Canvas 赛道]
    E -->|模型加载失败或上下文丢失| F
```

| 地址参数 | 适用场景 |
| --- | --- |
| 不加参数 | 按上图自动选择，日常预览推荐 |
| `?mode=full` | 跳过性能探测，尝试完整三维。首次编译着色器可能较慢 |
| `?mode=eco` | 降低分辨率与刷新频率，仍需要 WebGL 2 |
| `?mode=static` | 保留交互，使用预渲染图片与 Canvas，光照和视角变化有差异 |
| `?mode=lite` | 进入简化版，页面和交互与主版本有所不同 |

## 从哪里读代码

```text
lando-norris-source/
├── dist/
│   ├── index.html
│   ├── on-track/   off-track/   calendar/   partnerships/
│   ├── site.js     site.css     kinematics.js
│   ├── helmet-view.js           track-view.js
│   ├── gl/         rive/        vendor/
│   ├── media/      renders/     courses/
│   └── lite/
├── tests/
├── preview.mjs
├── phone-address.mjs
├── package.json
└── THIRD_PARTY.md
```

仓库包含可直接运行的静态快照与本地适配代码。原站后台、内容管理系统和上游构建工程不在其中。

- **输入与页面生命周期**　[site.js](dist/site.js) 管理触控、弹窗、资源恢复与跨屏切站状态。[site.css](dist/site.css) 处理窄屏布局。
- **运动与投影**　从 [kinematics.js](dist/kinematics.js) 的 `pose` 和 `trackLabels` 入手，分别追踪头盔角度和弯号避让。快速模式的绘制入口在 [helmet-view.js](dist/helmet-view.js) 与 [track-view.js](dist/track-view.js)。
- **运行环境**　[preview.mjs](preview.mjs) 提供本地 HTTP 服务，[phone-address.mjs](phone-address.mjs) 选择局域网地址。[vendor](dist/vendor) 中的原站脚本经过本地适配，保留打包形态。

修改后运行 `npm test`。它会检查[赛道标签布局](tests/labels.mjs)和[本地服务响应](tests/preview.mjs)，无需联网。浏览器已抽查 320、390、430 像素宽的手机视口。实体手机的触感、帧率与耗电尚未验证。

## 常见问题

| 现象 | 处理方式 |
| --- | --- |
| 双击 HTML 后只有空白或缺少模型 | 资源使用站点根路径。请启动本地服务，通过 HTTP 访问 |
| 终端显示 `EADDRINUSE` | 运行 `npm run dev -- --port 8787`，改用终端打印的地址 |
| 三维加载慢或图形异常 | 先试 [快速模式](http://127.0.0.1:8765/?mode=static)。若仍异常，检查下载的 `dist/` 是否完整 |
| 手机上某些弯号暂时消失 | 空间不足时会优先保留起点和 DRS，其余弯号可能只显示锚点。横拖旋转可改变可见范围 |
| 手机打不开电脑的地址 | 确认运行的是 `npm run phone`，使用终端给出的局域网地址。手机上的 `127.0.0.1` 指向手机自身 |

## 使用边界与反馈

赛历、成绩和合作信息是静态快照，可能过时或不完整。请以官方渠道为准。请勿以官方身份运营、用于广告或销售、收集用户信息，或作为商业模板分发。

本仓库未授予整站开源许可。公开展示、部署、分发或商业使用前，请逐项核实权利并取得必要许可，或替换相关内容。**署名、私有存储和非商业用途均不能代替授权。** 详见[第三方来源与权利说明](THIRD_PARTY.md)。

请通过原分享渠道联系维护者。反馈故障时附上页面路径、渲染模式、浏览器、视口尺寸和复现步骤。涉及署名或移除请求时，请提供对应文件、原作链接和具体诉求。
