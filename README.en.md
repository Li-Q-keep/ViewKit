# ViewKit

[简体中文](README.md) · **English** · 1.4.0

**Clean, consistent, composable knowledge views for Obsidian.**

ViewKit is a lightweight visual component library for homepages, maps of content (MOCs), and long-term research workspaces. Colored Lucide icons, cards, galleries, lists, navigation, and metrics make existing notes easier to discover, browse, and return to—without introducing another knowledge management system.

[Getting started](#getting-started) · [Research Threads](#research-threads) · [Illustrated flows](#illustrated-flows-and-lists) · [Bases collection views](#select-and-order-properties) · [Create components](#create-components-in-a-note) · [Dynamic queries](#configure-queries) · [FAQ](#faq) · [Installation and releases](docs/Release.md)

<p align="center">
  <img src="docs/screenshots/homepage.png" alt="Research Library gallery with category tabs, covers, document actions, and pagination" width="860">
</p>

*The demo vault contains 10 library notes. Select Papers to see 3 papers, or All to return to the full collection. Gallery, Cards, and List use the same underlying notes.*

## Design philosophy

- **Clean and consistent.** A shared visual language of icons, colors, typography, and layouts makes different types of knowledge feel like part of the same workspace.
- **Composable and Markdown-friendly.** Create components with a visual editor, insert them into a note, save reusable `.view` files, or use native Bases custom views. Ordinary notes remain native Markdown, and knowledge stays in your notes and their properties.
- **Lightweight and fast.** Plugin startup typically takes around **100 ms** in the author's everyday environment; actual performance varies with the device, version, and vault. Queries and rendering are performed on demand, without maintaining a separate full-text index or reading every Markdown file at startup.
- **Utility first, aesthetics in service of clarity.** Search, filters, pagination, navigation, and document access matter more than decorative widgets. ViewKit deliberately avoids adding clocks, music players, Pomodoro timers, and general-purpose calendar widgets simply to fill a dashboard.
- **Built for long-term knowledge and research, not everyday to-dos.** ViewKit focuses on sustained learning, research stages, meaningful progress, and resuming work. For reminders, appointments, time-sensitive tasks, and deadlines, dedicated mobile apps such as TickTick are often a better fit.

## At a glance

| Component or capability | Typical use |
| --- | --- |
| **Research Threads** | Track the state, stage, resume point, milestones, and resources of ongoing research |
| **Flow** | Add illustrated steps, side-by-side comparisons, and reading lists to a note |
| **Collection** | Gallery, Cards, and List layouts for Bases or DQL data, with search, categories, property selection, and pagination |
| **Navigation / Links / Framework / Timeline** | Organize domain maps, knowledge indexes, related documents, and learning paths |
| **Metrics / Heatmap** | Display meaningful counts, aggregates, and date-based activity |
| **Visual editor** | Choose templates, configure data and appearance, and preview components without writing complex code |
| **Inline or reusable components** | Insert a component into one note or share a single configuration across pages |

## Getting started

**[Download a release](https://github.com/Li-Q-keep/ViewKit/releases)**　Only three runtime files are needed. Node.js is not required for installation. Dataview is needed only for dynamic DQL queries; folder-based Research Threads and static components work offline. If no release is available yet, build from source.

### Install in your vault

Download the three individual files from the same release, or extract the plugin archive. Place the `viewkit` folder inside your vault's `.obsidian/plugins/` directory:

```text
.obsidian/plugins/viewkit/
├── main.js
├── manifest.json
└── styles.css
```

Reload Obsidian and enable ViewKit under **Settings → Community plugins**. Enable the core Bases plugin if you want to use Bases custom views.

To update, replace the three files in the existing plugin directory, then disable and re-enable the plugin. On Windows, an existing `ViewKit` directory can be reused; do not install a second copy.

### Explore the demo vault

1. Extract the demo archive and open the **ViewKit Demo** folder containing `.obsidian` and `Start Here.md` as an Obsidian vault. If the release does not include a demo archive, copy the [demo](demo/) directory into an empty directory and install the plugin as described above.
2. Trust the demo vault's plugins only if you are comfortable doing so, then enable ViewKit and Bases.
3. Open [Research Workspace](demo/Research%20Workspace.md) to explore a composable homepage. Metrics and the heatmap are demo snapshots; project cards read actual note properties from `Library/`.
4. Compare [Research Library](demo/Research%20Library.md) and [Focus List.base](demo/Focus%20List.base) to see how the same notes can be presented in different layouts.
5. Explore the knowledge branches in [Information Theory](demo/Information%20Theory.md), then follow [Citation Key](demo/Citation%20Key.md) into a literature note.

None of these pages requires Dataview.

### Choose how to store a component

| Use case | Recommended format | How to embed it |
| --- | --- | --- |
| Knowledge libraries, literature collections, or projects based on note properties | Bases custom view | `![[Focus List.base#Essentials]]` |
| Navigation, metrics, or frameworks used on a single page | Inline code block | Create component → Insert into current note |
| A shared component used across multiple pages | Standalone `.view` file | Use the Insert component reference command |

## Research Threads

**Keep the reason you stopped and the next action in sight.** A note can represent one thread, even if it lives in an Inbox alongside unrelated notes.

```yaml
---
type: project
status: secondary
stage: Validation pending one long-window control
resume: Run the same sequence with a window of 32.
---
```

- **Status** identifies the kind of attention a thread needs. Choose `active` for regular work, `secondary` for occasional work, `waiting` for external dependencies, `paused` for a deliberate break, `incubating` for an early idea, or `archived` for finished work. The older spelling `pause` maps to Paused by default.
- **Stage** accepts a short explanation of where progress stopped. [Click the stage](docs/screenshots/stage-editor.png) to type freely or use an existing suggestion. The filter lists stages currently in use.
- **Resume point** holds a single next action. Set the initial `resume` property when creating a thread. The pencil appends a new step to the research log. The latest explicit step takes precedence over the property. To reuse `remind`, map the resume field to it.

<p align="center">
  <img src="docs/screenshots/light-threads.png" alt="Research Thread cards with status, stage, resume point, milestones, and file links" width="860">
</p>

In the [demo note](demo/Research%20Threads.md), find the project named “窗口更新规则” and open its title to compare the research log in the source note with the resume point displayed on its card.

### Create and manage a thread

Choose **Create component → Research Threads**, or paste this code block into a note:

```viewkit
{"version":1,"type":"collection","preset":"research","columns":2}
```

By default, ViewKit looks for notes with `type: project` throughout the vault. For large vaults, choose an existing project directory. To include scattered notes, add an optional Inbox folder. Replace both paths with folders in your vault.

```viewkit
{"version":1,"type":"collection","preset":"research","folder":"1 Projects/Demo","inboxFolder":"Inbox","columns":2}
```

Choose **New project → Inbox note** to capture an idea. Only notes matching the configured type are included, even in README-only mode. Use **… → New thread in the same folder** on a project card to create independent sibling notes in automatic or typed mode. Filter by folder to see the siblings together. Regular notes and Inbox threads show explicitly linked files. A project README or folder-named note can also collect files in its directory. Link other project notes to connect work across folders.

| Action | Behavior and storage |
| --- | --- |
| Create a thread | Select **+ New project** and review the path. By default, this creates `Project name/README.md`; a single note and a [template](demo/Templates/Research%20Project.md) are also supported. |
| Change status or stage | Click a status or stage, or use **… → Project properties** to update the mapped properties in the source note. |
| Record work and resume later | Use the quick-note icon for findings and next steps, the pencil for a resume point, and the flag to append a milestone. Each has its own latest entry. Adding a finding alone preserves the next action. |
| Associate files | Open the folder action, choose the option to associate other files, then search and select them. Links are written under the related-files section. Removing an association removes only a recognizable standalone wikilink line, not the file itself. |

The same cards are available through **Bases → ViewKit collection → Preset → Research Threads**. Use **Research fields** to map research fields. Include both folders in the [native Base filters](demo/Research%20Threads.base) to see both sources. Switch back to **Default** for a standard collection following selected properties.

Editor previews and Dataview query results are read-only. Check field mappings before editing older notes, especially if a field such as `status` already contains a free-form progress description.

[Field mappings, templates, and write rules](docs/Research.md) · [Shared .view](demo/Research%20Threads.view) · [Bases example](demo/Research%20Threads.base) · [Dark theme](docs/screenshots/dark-threads.png) · [Phone simulation](docs/screenshots/light-phone-threads.png)

## Illustrated flows and lists

Choose **Create component → 图文流程 / 列表**. Write a title, body and caption for each row. Use **添加一行** to add a step or **添加并排对比块** to put a comparison beside the first block. Reorder rows with the arrow buttons. Switch styles without losing content, then insert the block into the current note or copy it.

![Three ordered steps, a comparison and a reading list with local thumbnails](docs/screenshots/light-flow.png)

Paste this example into a note. Set `variant` to `flow` for downward arrows or `list` for thin dividers. A row can hold up to two blocks. They stack in narrow panes. Each block can have its own icon, accent, background and title link.

```viewkit
{
  "version": 1, "type": "flow", "variant": "flow",
  "items": [
    {"title":"Fix the input","description":"Use one sequence for both runs.","caption":"Keep the seed fixed","icon":"sliders-horizontal","color":"blue","background":true},
    {"title":"Short window","description":"Check response time.","compare":{"title":"Long window","description":"Check stability."}},
    {"title":"Compare errors","caption":"Measure both sides of the change point."}
  ]
}
```

Select a local image by filename or add `"image":"Covers/tree.svg"` to a block. Thumbnails load on demand from the vault, always to the left of the text. A missing image shows a placeholder. For branching paths and cycles, use Mermaid.

[Both styles](demo/Flow%20and%20List.md) · [Editor](docs/screenshots/flow-editor.png) · [Dark theme](docs/screenshots/dark-flow.png) · [Phone simulation](docs/screenshots/light-phone-flow.png)

## Select and order properties

ViewKit extends native Bases with a consistent collection view. The same notes can become a cover-based Gallery, detail-rich Cards, or a compact List, with no duplicate data.

Open [Selected Properties.base](demo/Selected%20Properties.base) and select file name, `slides`, `status`, `title`, and `year` in the **Properties** menu. List displays those five columns in the selected order. Other properties, such as `作者` (author) or `topic`, can be selected directly without registering them in Field mapping first.

<p align="center">
  <img src="docs/screenshots/light-selected-properties.png" alt="Five-column List with selected file name, slides, status, title, and year properties" width="860">
</p>

Drag properties to reorder them. Deselecting a property does not delete the underlying note data. Missing values display as `—`; narrow views scroll horizontally within the list, and long links can be inspected on hover. [Dark theme](docs/screenshots/dark-selected-properties.png)

### Two layouts, one set of notes

Open [Library Details.base](demo/Library%20Details.base) and switch between Cards and List:

- **Cards / Gallery:** Clear title, status, description, and document actions, followed by compact metadata separated by dots. Empty fields take up no space; `0` and `false` remain visible.
- **List:** Multiple fields share a single header row for easy comparison. Hover over a regular property value, or tap it on a touch screen, to see its field name. Links still open directly.

<p align="center">
  <img src="docs/screenshots/light-details-cards.png" alt="Compact cards with status beside the title and property values below the description" width="820">
</p>

<p align="center">
  <img src="docs/screenshots/light-details-list.png" alt="The same data in a nine-column List layout" width="820">
</p>

<p align="center">
  <img src="docs/screenshots/light-phone-cards.png" alt="Cards in a simulated narrow phone layout" width="240">
</p>

**Follow properties** is enabled by default. When enabled, Bases determines the selected columns and their order. When disabled, ViewKit uses fixed title, status, and description fields. Both modes share the same typography, icons, and spacing. [Follow properties](docs/screenshots/light-matched-fields.png) · [Fixed fields](docs/screenshots/light-fixed-fields.png)

| Setting | What it controls |
| --- | --- |
| Filter | Which notes enter the collection |
| Properties | Which properties are displayed, and in what order |
| Field mapping | Which property becomes the title, description, cover, etc.; for example, Description → `note.summary` |
| Sort | The initial record order |

### Example: show only icons, titles, and descriptions

1. Create or edit a view in Bases, choose **ViewKit collection**, and set Layout to **List**.
2. Keep **Follow properties** enabled. Check the Icon, Title, and Description mappings. Skip this step if you already use the default field names.
3. In **Properties**, select only `icon`, `title`, and `description`.
4. Select `year` to add a year column, then deselect it to restore the previous view.

<p align="center">
  <img src="docs/screenshots/light-menu.png" alt="Native Bases property menu with icon, title, and description selected in a colored icon list" width="790">
</p>

Icons can still read the `color` property and titles remain clickable. Properties used only for colors or navigation do not need to be shown separately.

If your description field is named `summary`, map Description to `note.summary` and select that property. Selecting only the file name uses it as the title; selecting both the file name and title displays the file name as an additional field. List follows the property order exactly. Cards and Gallery retain their cover, title, status, and link areas, with other selected fields following the configured order and Bases display names.

[List with the menu closed](docs/screenshots/light-list-properties.png) · [Year and formula columns](docs/screenshots/light-formula.png) · [Property mapping details](docs/Bases.md)

### Build the same list from scratch

Create a note under `Library/` and place these properties at the beginning of the file. Quote hexadecimal colors so YAML does not interpret them as comments.

```yaml
---
title: "Universal Source Coding"
description: "Compression and redundancy under unknown distributions"
icon: "book-open"
color: "#527eac"
status: "Reading"
year: 2026
---
```

Create the view through the GUI, or save the following configuration as `Focus List.base`:

```yaml
filters:
  and:
    - file.inFolder("Library")
    - file.ext == "md"
views:
  - type: viewkit-collection
    name: Essentials
    layout: list
    followProperties: true
    order:
      - note.icon
      - note.title
      - note.description
```

Embed it on a separate line in your homepage using `![[Focus List.base#Essentials]]`. To use different property selections for Gallery and List, create two named views in the same Base. Temporary layout switching in the toolbar shares the current property selection.

### Customize collection appearance and search

| Option | Usage |
| --- | --- |
| Category tabs | Defaults to `note.category`. More than 20 categories use a dropdown. Multi-value fields such as tags show the five categories containing the most notes; each note is counted once per category. |
| Title icons / Tint icons | Add an icon to the first title or file name, without duplication if an icon column is selected. Tint controls the subtle icon background; disabling it retains the icon color. Data-only columns do not automatically receive icons. |
| List headers | Automatic shows headers when needed, Hide removes them, and Show always displays them. Headers scroll horizontally with the content. |
| Search fields | Searches visible text columns by default. Specify additional fields, such as `note.title, note.topic, file.name`, including hidden ones. Space-separated keywords must all match. |
| Add mapped properties to cards | Off by default. When enabled, Cards and Gallery may additionally show mapped title, description, status, and cover fields; List still follows the native property selection. |
| Show covers | Select the cover property and enable this in Gallery or Cards. Vault images such as `Covers/divergence.svg` are supported; List shows a clickable path. |
| Link actions | For example, `PDF=note.pdf, Slides=note.slides`; also select those properties. Only valid links produce action buttons. |
| Columns / Density | 1–6 columns with automatic reduction in narrow views; Compact, Default, and Comfortable densities. Cover ratios include 4:1, 3:1, 16:9, 4:3, 1:1, and 1:1.3. |
| Items per page | 1–100 items, rendering only the current page. Temporary toolbar changes affect the current instance; set persistent defaults in the Base view settings. |

## Create components in a note

### Visual editor

1. In editing mode, place the cursor on an empty line. Click the grid icon in the ribbon or run **ViewKit: Create component** from the command palette.
2. Choose a template and the inline code block storage option. Configure items on the left; preview the result and generated Markdown on the right.
3. Select **Insert into current note** or copy the code block to another page. Copying is also available when no writable note is open.
4. Move the cursor outside the code block in Live Preview, or switch to Reading View. Hover over the component's upper-right corner to edit with the sliders icon or refresh with the circular arrow.

<p align="center">
  <img src="docs/screenshots/light-inline-editor.png" alt="Component editor showing metric configuration, live preview, and generated Markdown" width="860">
</p>

| Template | JSON type | Example use |
| --- | --- | --- |
| Navigation grid | `navigation` | [Knowledge library entrance](demo/Views/Library.view) |
| Link panel | `links` | [Curated reading](demo/Views/Curated.view) |
| Framework | `framework` | [Research directions](demo/Views/Frontiers.view), with nested children |
| Metrics | `metrics` | [Reading goals and statistics](demo/Inline%20Components.md), mixing manual and queried values |
| Illustrated flows and lists | `flow` | [Ordered steps and paired comparisons](demo/Flow%20and%20List.md) |
| Timeline | `timeline` | [Literature timeline](demo/Views/Papers.view), displayed in input order |
| Collection | `collection` | [Searchable query index](demo/Views/Knowledge%20Index.view), requires Dataview |
| Research Threads | `collection` + `preset: research` | [Resume research](demo/Research%20Threads.md), using project properties and body records |
| Heatmap | `heatmap` | [Activity distribution](demo/Views/Activity.view), from manual or queried data |

### Copy a navigation component

Paste the following code block into any note in the demo vault. In your own vault, update each link to point to an existing note.

```viewkit
{
  "version": 1,
  "type": "navigation",
  "heading": "Quick Links",
  "columns": 2,
  "tint": true,
  "items": [
    { "title": "Research Library", "icon": "library", "color": "blue", "link": "Research Library.md" },
    { "title": "Information Theory Map", "icon": "network", "color": "green", "link": "Information Theory.md" }
  ]
}
```

### Choose icons and colors

Click the icon next to the icon input. Search for `book`, `folder`, or common Chinese keywords such as “阅读” (reading) and “项目” (project). Press Enter to select the first match. Icons come from Obsidian's current registered icon list.

<p align="center">
  <img src="docs/screenshots/light-icon-picker.png" alt="Lucide icon picker with search, preview, and pagination" width="680">
</p>

Choose a preset color—red, orange, yellow, green, cyan, blue, purple, or pink—or a three- or six-digit hexadecimal color. Icon tint adds a subtle colored background. Bases cards use icon and color values from mapped note properties.

### Share components across notes

Choose standalone `.view` file storage and create, for example, `Views/Library.view`. In another page, use **ViewKit: Insert component reference**, or insert:

```viewkit
path: Views/Library.view
```

- Paths are relative to the vault root, use forward slashes, preserve case, and are not quoted. Update references after moving a file.
- Referencing the same file shares its configuration. Use the copy-from-file or copy-code-block option to make an independent version, then check relative links.
- Inline and standalone components share version 1 JSON. Static items require a non-empty title, with up to 1,000 items and 12 nesting levels. Text is displayed as written; links are specified through link or actions.

## Configure queries

**Dataview is optional and required only for dynamic DQL queries.** ViewKit supports TABLE and simple LIST queries without executing DataviewJS, arbitrary scripts, or HTML.

### Metrics

Choose Metrics, expand an item, and set its value source to a Dataview query. Enter the DQL, select an aggregation, then run the metric test.

| Metric | Query | Aggregation |
| --- | --- | --- |
| Paper count | `LIST FROM "Library" WHERE category = "Papers"` | Row count |
| Notes created today | `LIST WHERE file.cday = date(today)` | Row count |
| Most recent publication year | `TABLE WITHOUT ID year AS value FROM "Library" WHERE category = "Papers" AND year` | Maximum |

First-row value, sum, average, and minimum are also supported. Aggregations other than row count read the value column by default, or another configured result column. [Eight DQL examples](docs/Metrics.md)

### Collections and heatmaps

In the Collection editor, enter the query body and run the query preview.

```dataview
TABLE WITHOUT ID file.link AS link, title, description, category, status, icon, color
FROM "Library"
SORT rank ASC
LIMIT 100
```

Map result columns when their names differ from your fields. The library preset uses a two-column Gallery, index uses a compact List, and spotlight uses three-column Cards with the toolbar hidden. All configured filter conditions must match.

Heatmaps aggregate date-based data in calendar columns starting on Monday, spanning 1–53 weeks (26 weeks by default). Manual records use date (YYYY-MM-DD) and a non-negative value; an omitted value counts as 1. Multiple entries on the same date are added together. Query mode supports mapping date and value columns.

[Dynamic configuration](docs/Data.md) · [Query demo](demo/Dataview%20Examples.md)

## Data access and privacy

- **Local-first.** Standard collections reuse Bases or DQL query results for searching, sorting, and pagination. Research Threads locates projects through metadata and normally reads only the current page's project bodies; searching or filtering research notes, resume points, or milestones may read additional candidate projects.
- **No duplicate storage.** No separate index, vault-wide Markdown scan at startup, or whole-vault monitoring. Bases results are displayed as a flat collection without native group headers or summaries.
- **Remote covers are off by default.** Enabling Load remote HTTPS covers in a trusted Base and showing covers lets the browser request images from their respective servers on demand. Those servers can see the IP address and requested URL. Only HTTPS image paths are accepted, with PNG, JPEG, GIF, WebP, BMP, AVIF, and SVG support and optional query parameters. Fallback covers follow the same rules. Vault images work offline.
- **External documents open on demand.** HTTP(S) documents open only when clicked; ViewKit does not download or cache PDFs. Outside-vault working directories offer a copy-path action on desktop and are hidden on mobile.
- **User-controlled writes.** Configurations and notes are modified only when the user confirms an insertion, creation, or save. No telemetry.

## Mobile and tablet

Use the command palette to find ViewKit and create components. To insert a component, place the cursor in the note's editing mode first. Edit and refresh actions remain visible on touch screens.

Cards are recommended for phone-sized screens. List supports horizontal scrolling for comparing multiple fields, and category tabs can also scroll horizontally. In narrow views, editor controls and previews stack vertically. If clipboard access is unavailable, manually copy the generated Markdown code block.

<p align="center">
  <img src="docs/screenshots/light-phone-list.png" alt="Simulated phone List layout" width="235">
  <img src="docs/screenshots/light-phone-icons.png" alt="Simulated phone icon picker" width="235">
</p>

<p align="center">
  <img src="docs/screenshots/light-tablet-gallery.png" alt="Simulated tablet Gallery layout" width="540">
</p>

*These are desktop-based mobile layout and touch simulations, not tests on physical mobile devices.*

## FAQ

| Issue | Solution |
| --- | --- |
| Only file names appear, or extra columns appear after updating | Review Properties and Field mapping. Disable Follow properties to restore the fixed-field layout. |
| Raw JSON appears instead of a component | Switch to Reading View or move the cursor outside the code block in Live Preview. Verify that the fence language is viewkit. |
| The editor reports that the note has changed | Copy your draft, reopen the note, and verify the original content. Replace nested fences inside lists or blockquotes, or ambiguous duplicate blocks, manually. |
| Covers are missing | Use Cards or Gallery, select the cover property, and enable covers. Vault images are supported; remote images require explicit permission, and PDFs are not covers. A missing or failed mapped coverlink can fall back to cover. |
| Query statistics do not update | Wait for Dataview indexing to finish and refresh. Check folders, property names, result columns, and LIMIT. |
| Large-vault queries are slow | Narrow query scope with FROM, WHERE, and LIMIT. Pagination reduces rendering work, not the cost of producing the query result set. |

## Versions and development

The minimum target version is Obsidian 1.10.0. Development uses the public API type definitions for 1.12.3. ViewKit 1.4.0 was tested on Windows with Obsidian 1.14.4 and 1.15.1, with Dataview 0.5.68. Mobile layouts and touch behavior have been simulated on desktop; physical iOS and Android devices, the minimum version, and third-party themes have not yet been tested.

Use Node.js 22.18. Run `npm ci` and `npm run check` from the source directory. If the default cache is not writable, use `npm.cmd ci --cache "$env:TEMP\viewkit-npm-cache"` in PowerShell. Run `npm run package` to generate the installable plugin and standalone demo vault.

[Installation, GitHub releases, and community submission](docs/Release.md) · [Bases guide](docs/Bases.md) · [Component configuration](docs/Components.md) · [Source overview and troubleshooting](docs/Development.md) · [Source](src/) · [Tests](tests/) · [License](LICENSE)

---

## Support ViewKit ☕

ViewKit is free and open source. If it makes your learning, research, or knowledge management easier, feedback, sharing the project, or leaving a Star on GitHub are always appreciated.

If you would like to buy the author a coffee, you can also scan the Alipay QR code below. Contributions are entirely optional and do not affect access to any feature.

<p align="center">
  <img src="docs/screenshots/alipay.jpg" alt="Alipay donation QR code (Buy me a coffee)" width="180">
</p>

<p align="center"><sub>Thank you for your support!</sub></p>
