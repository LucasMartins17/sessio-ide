import { Plug } from 'lucide-react';

export function McpPanel() {
  return (
    <section className="side-content" aria-labelledby="mcp-heading">
      <div className="side-header"><h2 id="mcp-heading">MCP</h2></div>
      <div className="side-scroll">
        <div className="planned-content">
          <span className="assistant-icon"><Plug size={18} /></span>
          <h3>MCP registry planned</h3>
          <p>Model Context Protocol servers will be available in a future phase.</p>
        </div>
      </div>
    </section>
  );
}
