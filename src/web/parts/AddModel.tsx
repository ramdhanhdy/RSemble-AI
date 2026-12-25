import { useState } from "react";
import type { ServiceStatus, SettingsView } from "../../shared/views.ts";
import { call, useAction } from "../api.ts";

interface Tested {
  ok: boolean;
  message: string;
  model?: { service: string; modelId: string; name: string };
}

const FIRST = "Test the model before adding it.";

export function AddModel({ services, onAdded }: { services: ServiceStatus[]; onAdded: (settings: SettingsView) => void }) {
  const [service, setService] = useState(services[0]?.id ?? "");
  const [name, setName] = useState("");
  const [tested, setTested] = useState<Tested>();
  const { busy, error, run } = useAction();

  // A test counts only for exactly what was tested.
  const edit = (change: () => void) => {
    change();
    setTested(undefined);
  };
  const test = () =>
    run(async () => {
      setTested(name.trim() ? await call<Tested>("POST", "/test", { service, name }) : { ok: false, message: "Type a model name first." });
    });
  const add = () => run(async () => onAdded(await call<SettingsView>("POST", "/models", tested?.model)));

  return (
    <div className="card">
      <div className="row">
        <select aria-label="Service" value={service} disabled={busy} onChange={(event) => edit(() => setService(event.target.value))}>
          {services.map(({ id, name: label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="text"
          className="grow"
          aria-label="Model name"
          placeholder="Model name or id, e.g. Qwen4 Max"
          value={name}
          disabled={busy}
          onChange={(event) => edit(() => setName(event.target.value))}
        />
      </div>
      <div className="row gap">
        <button type="button" className="btn" disabled={busy} onClick={test}>
          Test
        </button>
        <button type="button" className="btn main" disabled={busy || !tested?.ok} onClick={add}>
          Add
        </button>
        <span className={`small ${error || tested?.ok === false ? "warn" : "soft"}`} role="status">
          {busy ? "Testing…" : error || (tested?.message ?? FIRST)}
        </span>
      </div>
    </div>
  );
}
