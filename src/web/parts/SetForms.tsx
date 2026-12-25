import { type FormEvent, type ReactNode, useState } from "react";
import type { SetQuestion } from "../../shared/types.ts";

function FormCard({ onSave, onCancel, children, extra }: { onSave: () => void; onCancel: () => void; children: ReactNode; extra?: ReactNode }) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  return (
    <form className="card" onSubmit={submit}>
      {children}
      <div className="row gap">
        <button type="submit" className="btn main">
          Save
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        {extra}
      </div>
    </form>
  );
}

interface NameProps {
  name: string;
  onSave: (name: string) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export function NameForm({ name, onSave, onCancel, onDelete }: NameProps) {
  const [value, setValue] = useState(name);
  const remove = onDelete && (
    <button type="button" className="link push" onClick={onDelete}>
      Delete this set
    </button>
  );
  return (
    <FormCard onSave={() => onSave(value)} onCancel={onCancel} extra={remove}>
      <input type="text" aria-label="Name of the set" placeholder="Name of the set" value={value} onChange={(event) => setValue(event.target.value)} />
    </FormCard>
  );
}

interface QuestionProps {
  question: SetQuestion;
  onSave: (question: SetQuestion) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export function QuestionForm({ question, onSave, onCancel, onDelete }: QuestionProps) {
  const [value, setValue] = useState(question);
  const remove = onDelete && (
    <button type="button" className="link push" onClick={onDelete}>
      Delete
    </button>
  );
  return (
    <FormCard onSave={() => onSave(value)} onCancel={onCancel} extra={remove}>
      <input
        type="text"
        aria-label="Short title"
        placeholder="Short title"
        value={value.title}
        onChange={(event) => setValue({ ...value, title: event.target.value })}
      />
      <textarea
        className="gap"
        aria-label="Question"
        placeholder="Type or paste the question"
        value={value.question}
        onChange={(event) => setValue({ ...value, question: event.target.value })}
      />
    </FormCard>
  );
}
