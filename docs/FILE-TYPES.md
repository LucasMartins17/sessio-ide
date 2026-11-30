# File types

Sessio detects extensions and special names case-insensitively. Special names take precedence. Unknown names use Plain text and a generic file icon. The registry records the default language, optional highlighting, comments, indentation, completion, and actions. Changing a filename updates its detected type and capabilities. The editor's manual language choice applies to the open workspace only and affects editing.

| Recognized type | Extensions | Highlighting | Contextual action |
| --- | --- | --- | --- |
| JavaScript | `.js`, `.mjs`, `.cjs`, `.jsx` | CodeMirror | Node.js for `.js`, `.mjs`, `.cjs` |
| TypeScript | `.ts`, `.tsx`, `.mts`, `.cts` | CodeMirror | Node.js type stripping for `.ts`, `.mts`, `.cts` |
| Python | `.py` | CodeMirror | Python |
| Java | `.java` | CodeMirror | JDK planned |
| C | `.c`, `.h` | CodeMirror C++ grammar | C toolchain planned |
| C++ | `.cpp`, `.hpp`, `.cc` | CodeMirror | C++ toolchain planned |
| C# | `.cs` | Stream mode | .NET planned |
| HTML | `.html`, `.htm` | CodeMirror | Preview |
| CSS | `.css` | CodeMirror | Preview |
| SCSS | `.scss` | CodeMirror | Sass planned |
| SQL | `.sql` | CodeMirror | Editing |
| JSON | `.json` | CodeMirror | Validate JSON |
| Markdown | `.md`, `.markdown` | CodeMirror | Preview |
| YAML | `.yaml`, `.yml` | CodeMirror | Editing |
| XML | `.xml` | CodeMirror | Editing |
| PHP | `.php` | CodeMirror | PHP CLI planned |
| Go | `.go` | Stream mode | Go toolchain planned |
| Rust | `.rs` | CodeMirror | Rust toolchain planned |
| Ruby | `.rb` | Stream mode | Ruby runtime planned |
| Shell | `.sh` | Stream mode | Editing |
| PowerShell | `.ps1` | Stream mode | Editing |
| Kotlin | `.kt` | Stream mode | Kotlin toolchain planned |
| Swift | `.swift` | Stream mode | Swift toolchain planned |
| Dart | `.dart` | Stream mode | Dart toolchain planned |
| Vue | `.vue` | CodeMirror | Vue compiler planned |
| Svelte | `.svelte` | CodeMirror extension | Svelte compiler planned |
| Plain text | `.txt` | Plain text | Editing |
| CSV | `.csv` | Plain text | Editing |

Special names include `Dockerfile` (stream highlighting), `Makefile`, `LICENSE`, `README.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore`, `.env`, `.env.example`, `.editorconfig`, and `.dockerignore`. Readme and JSON names use their respective parsers. Plain configuration names have recognition, icons, and local word completion.

Snippets use CodeMirror completions. JavaScript and TypeScript include functions, constants, imports, async functions, loops, conditions, try/catch and console logging. Python includes function and class definitions, loops, conditionals, try/except, imports and print. HTML includes a document scaffold, common elements, and tag closing. CSS includes a rule and a media-query scaffold. Workspace settings control suggestions, bracket pairing, automatic indentation, and font and display preferences. The tab width uses the file type default until overridden.

The file icon system uses original inline SVG badges and a single existing Lucide fallback. Material Icon Theme and Catppuccin Icons were reviewed as MIT-licensed alternatives. The compact drawing covers the registry without shipping either editor theme. [Material Icon Theme license](https://github.com/material-extensions/vscode-material-icon-theme/blob/main/LICENSE) · [Catppuccin Icons license](https://github.com/catppuccin/vscode-icons/blob/main/LICENSE)

## Workspace files

The virtual root supports relative paths up to 240 characters and 12 segments. Paths containing traversal, Windows device names, or trailing periods are rejected. Paths are case-sensitive in the editor, so avoid names that differ only by case when exporting to case-insensitive filesystems. The workspace admits up to 192 files and folders combined, 160,000 UTF-16 code units per file and 2,000,000 across the workspace. Imported text must decode as UTF-8 and fit the 512,000-byte per-file import limit. ZIP preserves empty folders and relative paths. Reloading starts fresh.
