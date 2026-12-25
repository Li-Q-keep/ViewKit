# ViewKit 安装与发布

## 只想在自己的 Obsidian 使用

已经有同一版本的 `main.js`、`manifest.json`、`styles.css` 时，直接安装即可。前者是编译出的插件，后两者是插件信息和界面样式。安装时无须 Node.js、GitHub 账号或联网。

1. 打开目标库，在资源管理器中进入该库的 `.obsidian/plugins/`。如使用自定义配置文件夹，请将 `.obsidian` 换为实际名称。
2. 创建一个名为 `viewkit` 的文件夹。若已有旧版，先在 Obsidian 的社区插件设置中关闭它。Windows 上已有 `ViewKit` 文件夹时直接复用，避免出现两个副本。
3. 复制同一版本的三个文件，保留原有的其他配置文件。安装包内已有 `viewkit` 目录时，直接将整层目录解压到 `plugins`。不要再套一层文件夹。

```text
你的库/
└── .obsidian/
    └── plugins/
        └── viewkit/
            ├── main.js
            ├── manifest.json
            └── styles.css
```

4. 重新加载 Obsidian，在「设置 → 社区插件」确认信任来源并启用 ViewKit。需要使用集合视图时还要在「核心插件」启用 Bases。只有 DQL 查询和动态统计需要另装 Dataview。
5. 查看社区插件列表中的版本，再打开一个 Base，新建 **ViewKit collection** 视图，选择 **List**。开启 **Follow properties**，试着勾选文件名、slides、status、title 和 year。属性存在于库内时即可选择。字段缺值会显示短横线。

**排错** 如果看不到 ViewKit，先检查是否误放到程序安装目录、文件夹多嵌套一层，或下载到了网页而非文件。查看文件扩展名，确认没有 `.js.txt`。若看到旧版效果，重新加载应用并重新打开 Base。回退时把三个文件一起换回上个版本。

## 从 TypeScript 源码构建

GitHub 的 **Code → Download ZIP** 和 Release 自动生成的 **Source code** 里通常没有 `main.js`。如需即装版，请从 **Releases → Assets** 下载三个附件。源码目录中应能看到 `package.json`、`src/`、`manifest.json`。建议在库外开发，在单独测试库验收。

在该目录打开 PowerShell，使用 Node.js 22.18 或对应的 22.x、24.x 新版。以下命令中 `npm.cmd` 在 macOS 和 Linux 上换成 `npm`。

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run package
```

| 操作 | 结果 |
| --- | --- |
| `npm.cmd ci` | 根据 package-lock.json 安装开发依赖，重建 node_modules |
| `npm.cmd run lint` | 从仓库根目录运行官方 eslint-plugin-obsidianmd 推荐规则，警告也会导致失败 |
| `npm.cmd run check` | 依次执行 ESLint、测试、类型检查、生产构建、发布文件和版本校验 |
| `npm.cmd run package` | 在 dist 下生成 viewkit 和 ViewKit Demo 两个文件夹，复制前者即可安装 |

只需要编译时，在安装依赖后运行 `npm.cmd run build`。三个文件位于插件工程根目录。桌面实测见[开发指南](Development.md)。打包目录用于生成产物，请将日常使用的演示库放到其他位置。

## 上传前自查

- **版本**　首次发布以 `manifest.json` 的版本为准。同步 package、锁文件和两版 README。只在 [versions.json](../versions.json) 中保留能下载到的历史版本及当前候选版本。最低版本发生变化时尤其要检查旧版回退。
- **个人信息**　作者目前写作 ViewKit contributors。若希望显示个人署名，在首次提交前修改 manifest 和自己的版权声明。保留原样例归属。核对 README 中的仓库地址、截图、模板和示例链接。
- **隐私说明**　确认 README 说明了启用远程封面时的访问目标、可写的项目字段、正文与模板行为。上传的演示包请从干净的源码生成，不要直接压缩日常使用的库。
- **安装复验**　把 Release 附件下载到另一个空库，按本页开头的目录结构启用。测试普通集合、三字段 List、科研随记、关联文件，以及禁用 Dataview 后手动指标仍可用。若有条件，在 iOS 和 Android 上复查输入法、剪贴板、返回手势和滚动。
- **构建**　用 `npm.cmd audit --omit=dev` 检查安装所需的依赖，另用 `npm.cmd audit` 评估开发环境的传递依赖。不要把 node_modules 或编译调试用的 source map 放进安装包。

## 首次同步到 GitHub

**确认仓库边界。** 本项目使用插件目录内的独立 Git 仓库。在插件目录运行以下命令，确认根目录就是 ViewKit，远端为你管理的仓库。若显示整个笔记库，请停止暂存并切换到正确的源码仓库。

```powershell
git rev-parse --show-toplevel
git remote -v
git status --short
```

1. 确认 GitHub 仓库可公开访问，默认分支为 main。核对作者署名、许可证、截图及演示内容。插件 ID 为 `viewkit`，首次提交前确认没有重名。发布后保持 ID 不变。
2. 确认根目录有 LICENSE、README.md、manifest.json、versions.json、样式、构建配置、package.json 和锁文件。提交 src、scripts、tests、demo、docs 和 .github/workflows。删除的样例文件也要纳入提交。main.js、dist、node_modules 与本地库设置已在 .gitignore 中排除。
3. 先执行上面的 `npm.cmd run check`。在确认仓库根目录后，暂存并审阅以下变更。

```powershell
git add -A -- .
git diff --cached --stat
git diff --cached --check
git status --short
```

确认没有个人笔记、账号凭据或本地设置，按需检查 `git diff --cached`，然后再执行以下命令。如果远端已有其他提交，先处理分支差异，避免强制推送。

```powershell
git commit -m "Release ViewKit 1.4.0 with thread branches and illustrated flows"
git push -u origin main
```

在 GitHub → Actions 等待 **Check ViewKit** 通过。在仓库首页打开 manifest.json，核对默认分支版本、作者及最低支持版本。

## 在 GitHub 创建 Release

下列两条路线选一条。两种方式都需要让标签与 manifest.json 的版本**完全相同**。例如版本为 `1.4.0`，标签写 `1.4.0`，不要加 `v`。Release 标题可写 ViewKit 1.4.0。

### 路线 A　用仓库中的工作流生成草稿

1. 在 GitHub 仓库启用 Actions，确保工作流有创建 Release 的权限。确认要发布的提交已推送。下面命令适用于第一次给本次提交打标签，已有标签时先核对对应的提交。

```powershell
$version = (Get-Content -LiteralPath manifest.json -Raw | ConvertFrom-Json).version
git tag -a "$version" -m "ViewKit $version"
git push origin "refs/tags/$version"
```

2. 打开 **Actions → Release Obsidian plugin**。工作流会执行干净安装、完整检查、标签核对和构建来源证明，再创建草稿。若失败，查看第一个失败步骤。私有仓库或组织限制可能影响证明权限。
3. 在 **Releases** 打开草稿，写更新说明，确认 Assets 有三个单独的附件 `main.js`、`manifest.json`、`styles.css`，下载到测试库复查。正式版取消预发布标记，再点 **Publish release**。

### 路线 B　完全在 GitHub 网页手动发布

如果不使用标签工作流，先在 Actions 中停用 **Release Obsidian plugin**，避免创建重复草稿。进入 **Releases → Draft a new release**，选择或新建与 manifest 一致的标签，指向已检查的提交。填写说明，上传该提交生产构建得到的三个单独文件。可额外附 ZIP，三个附件仍需保留。核对内容后点击 **Publish release**。操作细节见 [GitHub 官方说明](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。

## 首次提交 Obsidian 社区目录

1. 阅读[开发者政策](https://docs.obsidian.md/community-directory/developer-policies)、[提交要求](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins)与[官方提交流程](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)。确认 GitHub 默认分支和已公开 Release 的版本一致。
2. 访问 [Obsidian Community](https://community.obsidian.md/)，用 Obsidian 账号登录。在个人资料的 **GitHub → Connect** 授权关联维护仓库的 GitHub 账号。
3. 进入 **Plugins → New plugin**，填写完整仓库网址，例如 `https://github.com/Li-Q-keep/ViewKit`。选择 Owner，确认提交。详见[账号与仓库关联](https://docs.obsidian.md/community-directory/set-up-and-claim)。
4. 查看 Manifest、Releases、Source code、Build verification 四类结果。修复错误，重新检查并用递增版本发布。编辑目录说明、选择 **Publish**，待自动审核错误清除后验证能否在 Obsidian 内搜索、安装和启用。[官方 ESLint](https://github.com/obsidianmd/eslint-plugin) 在本机检查代码和元数据，在线系统还会检查实际仓库、附件与构建。

## 后续更新

在源码仓库中先提交本轮代码，确认工作区干净。首次发布当前已设置好的版本时无需再次提高版本。以后可用下面流程发布补丁版本。

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd version patch
npm.cmd run check
```

项目沿用 npm 的提交和标签机制。版本脚本同步 manifest、versions 和两版 README，.npmrc 将标签前缀设置为空。执行 `npm.cmd version patch` 后先检查本地提交及标签，确认第二次检查通过。走路线 A 时执行 `git push origin main`，再读取 `$version` 并执行 `git push origin "refs/tags/$version"`。已有标签无需再次创建。最后核对并发布新草稿。

目录通常只需首次提交。后续在管理页可通过 **Review branch** 预检，或用 **Check for new releases** 请求重新检查。参见[社区目录常见问题](https://docs.obsidian.md/community-directory/faq)。
