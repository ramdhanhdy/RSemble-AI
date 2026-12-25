import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const PLUGINS = [remarkGfm];
const COMPONENTS: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="scroll">
      <table>{children}</table>
    </div>
  ),
};

/** Pictures are left out, because showing one would contact another website. */
export function AnswerText({ text }: { text: string }) {
  return (
    <div className="answer">
      <Markdown remarkPlugins={PLUGINS} components={COMPONENTS} disallowedElements={["img"]}>
        {text}
      </Markdown>
    </div>
  );
}
