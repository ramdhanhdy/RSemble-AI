import type { AnsweringModel, ModelUse } from "../../shared/types.ts";
import type { ModelView, ServiceStatus } from "../../shared/views.ts";

export interface ModelRequest {
  system?: string;
  prompt: string;
}

export interface StreamOptions {
  signal: AbortSignal;
  /** Called with each new piece of answer text. */
  onText?: (piece: string) => void;
}

export interface TestResult {
  ok: boolean;
  message: string;
  /** The model that answered, with the name to show for it. */
  model?: { service: string; modelId: string; name: string };
}

/** The only door to AI models. The real services and the practice mode both stand behind it. */
export interface ModelGateway {
  /** The configured models and every service, each with whether it is ready. */
  list(configured: AnsweringModel[]): Promise<{ models: ModelView[]; services: ServiceStatus[] }>;
  /** Asks one model for a word. Without a name, the service's own test model is used. */
  test(service: string, name?: string): Promise<TestResult>;
  /** Returns the full answer. Throws a `ModelError` when the model fails, or the signal's reason when stopped. */
  stream(model: ModelUse, request: ModelRequest, options: StreamOptions): Promise<string>;
}

/** A model failure whose message is plain words and safe to show and store. */
export class ModelError extends Error {}
