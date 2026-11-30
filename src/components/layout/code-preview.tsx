export function CodePreview() {
  const lines = [
    <span className="syntax-comment" key="comment">{'// Welcome to Sessio IDE'}</span>,
    '',
    <span key="function"><b>function</b> <strong>greet</strong>(name) {'{'}</span>,
    <span key="return">{'  '}<b>return</b> <em>{'`Hello, ${name}!`'}</em>;</span>,
    '}',
    '',
    <span key="call">console.<strong>log</strong>(<strong>greet</strong>(<em>&quot;developer&quot;</em>));</span>,
    '',
  ];

  return (
    <div className="preview-code">
      {lines.map((line, index) => (
        <div key={index} className={index === 6 ? 'preview-line preview-line-active' : 'preview-line'}>
          <span className="preview-number">{index + 1}</span><code>{line}</code>
        </div>
      ))}
    </div>
  );
}
