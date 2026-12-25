// Turns what a service says when it fails into plain words, with every key and token removed.

export interface Failure {
  service: string;
  status?: number;
  detail: string;
  /** What to say when the service refuses who we are. */
  refused: string;
  secrets: string[];
}

const LOOKS_LIKE_A_KEY = /\b(?:sk|AIza|eyJ|Bearer )[\w.*+/=-]{6,}/g;
const MAX_DETAIL = 300;

export function hideSecrets(text: string, secrets: string[]): string {
  let clean = text;
  for (const secret of secrets) clean = clean.replaceAll(secret, "[hidden]");
  return clean.replace(LOOKS_LIKE_A_KEY, "[hidden]");
}

/** Services answer with JSON. The sentence meant for people sits in its innermost "message". */
function sentenceIn(detail: string): string {
  const message = [...detail.matchAll(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].at(-1)?.[1];
  const sentence = message ? message.replaceAll(/\\n/g, " ").replaceAll("\\", "") : detail;
  return sentence.length > MAX_DETAIL ? `${sentence.slice(0, MAX_DETAIL)}…` : sentence;
}

export const unknownModel = (service: string) => `${service} does not know this model.`;

/** `status` is absent when the service never answered. A 200 means the answer began and failed later. */
export function plainReason({ service, status, detail, refused, secrets }: Failure): string {
  const inDetail = Number(/^(?:.{0,40}\()?(\d{3})\b/.exec(detail)?.[1] ?? /"code"\s*:\s*(\d{3})/.exec(detail)?.[1]);
  const code = status !== undefined && status >= 400 ? status : inDetail;
  if (code === 401 || /api key not valid|oauth/i.test(detail)) return refused;
  if (code === 402) return `${service} says there is no credit left.`;
  if (code === 404 || /not a valid model/i.test(detail)) return unknownModel(service);
  if (code === 429) return `${service} is limiting requests right now. Try again in a few minutes.`;
  if (code >= 500) return `${service} has a problem on its side. Try again later.`;
  const said = sentenceIn(hideSecrets(detail, secrets));
  // "Refused" is only for a service that answered with an error.
  if (code >= 400) return `${service} refused the request: ${said}`;
  if (/connection|network|fetch failed|terminated|socket|ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT/i.test(detail)) {
    if (status === undefined) return `${service} could not be reached. Check the internet connection.`;
    return `The connection to ${service} was lost before the answer finished. Try again.`;
  }
  return said ? `${service} stopped before the answer finished: ${said}` : `${service} did not answer.`;
}
