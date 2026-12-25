import { type AnsweringModel, modelKey } from "../../shared/types.ts";
import type { ModelView, ServiceStatus } from "../../shared/views.ts";

export interface ServiceState extends ServiceStatus {
  /** What a model of this service lacks while the service is not ready. */
  needs: string;
}

/** Puts each configured model next to the readiness of its service. */
export function listing(configured: AnsweringModel[], states: ServiceState[]): { models: ModelView[]; services: ServiceStatus[] } {
  const models = configured.map((model): ModelView => {
    const state = states.find((service) => service.id === model.service);
    return {
      ...model,
      key: modelKey(model),
      serviceName: state?.name ?? model.service,
      ready: state?.ready ?? false,
      needs: state?.needs ?? "This service is not available",
    };
  });
  return { models, services: states.map(({ id, name, ready, status }) => ({ id, name, ready, status })) };
}
