export const workspaceTemplates: { id: string; label: string; detail: string; files: Record<string, string> }[] = [
  { id: 'empty', label: 'Empty Workspace', detail: 'Start with a blank file tree.', files: {} },
  {
    id: 'javascript', label: 'JavaScript Starter', detail: 'A standalone JavaScript program.',
    files: { 'src/index.js': 'function greet(name) {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(greet("Sessio"));\n' },
  },
  {
    id: 'typescript', label: 'TypeScript Starter', detail: 'A typed function with a sample call.',
    files: { 'src/index.ts': 'function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(greet("Sessio"));\n' },
  },
  {
    id: 'python', label: 'Python Starter', detail: 'A standalone Python script.',
    files: { 'main.py': 'def greet(name: str) -> str:\n    return f"Hello, {name}!"\n\n\nif __name__ == "__main__":\n    print(greet("Sessio"))\n' },
  },
  {
    id: 'web', label: 'HTML & CSS Starter', detail: 'An HTML page with a linked stylesheet.',
    files: {
      'index.html': '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8">\n    <title>Hello, Sessio</title>\n    <link rel="stylesheet" href="styles.css">\n  </head>\n  <body>\n    <main>\n      <h1>Hello, Sessio!</h1>\n      <p>Edit this page and open Preview to see your changes.</p>\n    </main>\n  </body>\n</html>\n',
      'styles.css': 'body {\n  margin: 2rem;\n  font-family: system-ui, sans-serif;\n  background: #101218;\n  color: #f8fafc;\n}\n\nh1 {\n  color: #a78bfa;\n}\n',
    },
  },
];
