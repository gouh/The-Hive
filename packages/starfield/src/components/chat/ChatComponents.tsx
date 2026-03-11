import { useState, useEffect, useRef } from "react";
import { marked } from "marked";
import hljs from "highlight.js";
import "highlight.js/styles/github-dark-dimmed.css";
import "./chat-styles.css";

const renderer = new marked.Renderer();
renderer.code = ({ text, lang }: { text: string; lang?: string }) => {
  const validLang = lang && hljs.getLanguage(lang) ? lang : "plaintext";
  const highlighted = hljs.highlight(text, { language: validLang }).value;
  return `<div class="ai-code-block" data-lang="${lang || "text"}" data-code="${encodeURIComponent(text)}">
    <pre><code class="hljs language-${validLang}">${highlighted}</code></pre>
  </div>`;
};
marked.use({ renderer, breaks: true, gfm: true });

export function MarkdownContent({ content, className = "" }: { content: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = marked.parse(content || "") as string;

    ref.current.querySelectorAll(".ai-code-block").forEach((el) => {
      const lang = el.getAttribute("data-lang") || "text";
      const code = decodeURIComponent(el.getAttribute("data-code") || "");
      const wrapper = document.createElement("div");
      el.replaceWith(wrapper);
      wrapper.innerHTML = `
        <div style="margin:1.2em 0;border-radius:8px;border:1px solid #2e3448;overflow:hidden;background:#0a0c10;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 14px;background:#1a1e27;border-bottom:1px solid #252a36;">
            <span style="font-family:monospace;font-size:11px;color:#4a5268;text-transform:uppercase;letter-spacing:.05em">${lang}</span>
            <button data-copy-btn style="font-size:11px;color:#8892a4;background:none;border:none;cursor:pointer;padding:2px 8px;border-radius:4px;">
              Copy
            </button>
          </div>
          <pre style="padding:16px;overflow-x:auto;margin:0;"><code class="hljs language-${lang}" style="font-family:JetBrains Mono,monospace;font-size:13px;line-height:1.7;">${hljs.highlight(code, { language: hljs.getLanguage(lang) ? lang : "plaintext" }).value}</code></pre>
        </div>`;

      wrapper.querySelector("[data-copy-btn]")?.addEventListener("click", (e) => {
        navigator.clipboard.writeText(code);
        const btn = e.currentTarget as HTMLButtonElement;
        btn.textContent = "✓ Copied";
        setTimeout(() => (btn.textContent = "Copy"), 2000);
      });
    });
  }, [content]);

  return <div ref={ref} className={`ai-md ${className}`} />;
}

export function ToolCallBlock({ 
  toolName, 
  input, 
  result, 
  status = "done" 
}: { 
  toolName: string; 
  input?: unknown; 
  result?: unknown; 
  status?: "done" | "error" | "running" 
}) {
  const [open, setOpen] = useState(false);
  const statusColor = status === "done" ? "#52e8b2" : status === "error" ? "#ff6b7a" : "#f0b429";
  const statusLabel = status === "done" ? "✓ done" : status === "error" ? "✗ error" : "⏳ running";

  return (
    <div style={{
      margin: "0 0 12px", 
      border: "1px solid rgba(82,232,178,.2)",
      borderRadius: 8, 
      overflow: "hidden", 
      fontFamily: "monospace"
    }}>
      <button 
        onClick={() => setOpen(!open)} 
        style={{
          display: "flex", 
          alignItems: "center", 
          gap: 8, 
          width: "100%",
          padding: "9px 14px", 
          background: "rgba(82,232,178,.06)",
          fontSize: 12, 
          color: "#52e8b2", 
          cursor: "pointer", 
          border: "none"
        }}
      >
        <span>🔧</span>
        <code style={{ fontSize: 12 }}>{toolName}</code>
        <span style={{ marginLeft: "auto", color: statusColor, fontSize: 11 }}>{statusLabel}</span>
      </button>
      {open && (
        <div style={{ background: "#0a0c10", borderTop: "1px solid rgba(82,232,178,.1)" }}>
          {input && (
            <>
              <div style={{
                fontFamily: "system-ui, sans-serif", 
                fontSize: 10, 
                fontWeight: 700,
                letterSpacing: ".1em", 
                textTransform: "uppercase",
                color: "#4a5268", 
                padding: "8px 14px 2px"
              }}>Input</div>
              <pre style={{
                padding: "6px 14px 12px", 
                margin: 0, 
                fontSize: 12, 
                color: "#8892a4",
                whiteSpace: "pre-wrap", 
                wordBreak: "break-all", 
                overflowX: "auto"
              }}>{JSON.stringify(input, null, 2)}</pre>
            </>
          )}
          {result && (
            <>
              <div style={{
                fontFamily: "system-ui, sans-serif", 
                fontSize: 10, 
                fontWeight: 700,
                letterSpacing: ".1em", 
                textTransform: "uppercase",
                color: "#4a5268", 
                padding: "8px 14px 2px"
              }}>Result</div>
              <pre style={{
                padding: "6px 14px 12px", 
                margin: 0, 
                fontSize: 12, 
                color: "#8892a4",
                whiteSpace: "pre-wrap", 
                wordBreak: "break-all", 
                overflowX: "auto"
              }}>{typeof result === "string" ? result : JSON.stringify(result, null, 2)}</pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function ThinkingBlock({ 
  content, 
  defaultOpen = false 
}: { 
  content: string; 
  defaultOpen?: boolean 
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div style={{
      margin: "0 0 12px", 
      border: "1px solid rgba(100, 100, 255, 0.15)",
      borderRadius: 8, 
      overflow: "hidden",
      background: "rgba(100, 100, 255, 0.03)"
    }}>
      <button 
        onClick={() => setOpen(!open)} 
        style={{
          display: "flex", 
          alignItems: "center", 
          gap: 8, 
          width: "100%",
          padding: "8px 12px", 
          background: "rgba(100, 100, 255, 0.05)",
          fontSize: 11, 
          color: "#6666ff", 
          cursor: "pointer", 
          border: "none",
          fontFamily: "system-ui, sans-serif",
          fontWeight: 600,
          opacity: 0.7,
          transition: "opacity 0.2s"
        }}
        onMouseEnter={(e) => e.currentTarget.style.opacity = "1"}
        onMouseLeave={(e) => e.currentTarget.style.opacity = "0.7"}
      >
        <span>💭</span>
        <span>Reasoning</span>
        <span style={{ 
          marginLeft: "auto", 
          transform: open ? "rotate(180deg)" : "none", 
          transition: "transform 0.2s",
          fontSize: 10
        }}>▼</span>
      </button>
      {open && (
        <div style={{
          padding: "10px 12px", 
          background: "rgba(100, 100, 255, 0.02)",
          fontSize: 11, 
          color: "#8888cc", 
          fontStyle: "italic",
          borderTop: "1px solid rgba(100, 100, 255, 0.1)", 
          lineHeight: 1.6,
          fontFamily: "system-ui, sans-serif"
        }}>
          {content}
        </div>
      )}
    </div>
  );
}

export function StreamingCursor() {
  return (
    <span 
      style={{
        display: "inline-block", 
        width: 2, 
        height: "1em",
        background: "#7c9eff", 
        marginLeft: 2, 
        verticalAlign: "middle",
        animation: "blink 1s step-end infinite"
      }} 
      aria-hidden="true" 
    />
  );
}
