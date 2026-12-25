import { useState } from "react";
import type { ServiceStatus } from "../../shared/views.ts";
import { call, messageOf } from "../api.ts";

/** Each service with its readiness and a test. `onTested` lets the page pick up a key that was just added. */
export function Connections({ services, onTested }: { services: ServiceStatus[]; onTested: () => Promise<void> }) {
  const [testing, setTesting] = useState("");
  const [result, setResult] = useState("");
  const test = async ({ id, name }: ServiceStatus) => {
    setTesting(id);
    setResult(`Testing ${name}…`);
    try {
      const { message } = await call<{ message: string }>("POST", "/test", { service: id });
      setResult(message);
      await onTested();
    } catch (error) {
      setResult(messageOf(error));
    } finally {
      setTesting("");
    }
  };
  return (
    <>
      <div className="card">
        {services.map((service) => (
          <div className="mrow" key={service.id}>
            <div className="who">
              <b>{service.name}</b>
              <br />
              <span className={`small ${service.ready ? "soft" : "warn"}`}>{service.status}</span>
            </div>
            <button type="button" className="btn" aria-label={`Test ${service.name}`} disabled={testing !== ""} onClick={() => test(service)}>
              Test
            </button>
          </div>
        ))}
      </div>
      <p className="small soft gap" role="status">
        {result}
      </p>
    </>
  );
}
