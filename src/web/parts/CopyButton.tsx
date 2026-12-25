import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy answer");
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setLabel("Copied"),
      () => setLabel("Copy blocked by the browser"),
    );
  return (
    <button type="button" className="btn main" onClick={copy}>
      {label}
    </button>
  );
}
