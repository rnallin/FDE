import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders our own Markdown (lessons, report text). Raw HTML is not allowed. */
export function Md({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        table: ({ children }) => (
          <div className="table-wrap">
            <table className="ledger">{children}</table>
          </div>
        ),
      }}
    >
      {children}
    </Markdown>
  );
}
