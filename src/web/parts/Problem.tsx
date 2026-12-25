/** Says what went wrong, when something did. */
export function Problem({ text }: { text: string }) {
  return text ? (
    <p className="warn small gap" role="alert">
      {text}
    </p>
  ) : null;
}
