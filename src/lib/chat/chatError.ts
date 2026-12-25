/**
 * A failed turn, in words a planner can act on. The raw error (a provider's
 * JSON, a status code) is kept as `detail` and shown only on request.
 *
 * Messages the app wrote itself (not signed in, model not allowed, budget
 * reached) are already plain and are shown as they are.
 */
export interface ChatErrorView {
  line: string;
  /** The raw error, when it says more than the line. */
  detail: string | null;
  /** Asking again can help. False when the account, not the request, is the cause. */
  retryable: boolean;
}

const ACCOUNT = /isn't enabled|isn't available for your account|budget|must be signed in/i;
const TECHNICAL = /request failed \(\d{3}\)|[{}]|\bstatus\b|\b[45]\d\d\b|TypeError|fetch/i;

export function explainChatError(raw: string): ChatErrorView {
  const text = raw.trim();
  if (ACCOUNT.test(text)) return { line: text, detail: null, retryable: false };
  const status = Number(text.match(/\((\d{3})\)/)?.[1] ?? NaN);
  if (/timed? ?out|deadline|took too long/i.test(text)) {
    return { line: "The answer took too long and was stopped.", detail: text, retryable: true };
  }
  if (status === 429) return { line: "The model is busy right now.", detail: text, retryable: true };
  if (status >= 500) return { line: "The model service did not answer.", detail: text, retryable: true };
  if (status >= 400) return { line: "The model refused this request.", detail: text, retryable: true };
  if (/couldn't continue the plan/i.test(text)) {
    const rest = text.replace(/^[^:]*:\s*/, "");
    return { line: "The plan could not continue.", detail: rest === text ? null : rest, retryable: false };
  }
  if (TECHNICAL.test(text) || text.length > 160) {
    return { line: "This question could not be answered.", detail: text, retryable: true };
  }
  return { line: text, detail: null, retryable: true };
}

/**
 * True when `text` is the question whose turn just failed: it is the
 * thread's last message and an error is showing. Asking it again answers
 * that message instead of adding the question a second time.
 */
export function isFailedQuestion(
  messages: ReadonlyArray<{ role: string; content: string }>,
  error: string | null,
  text: string,
): boolean {
  const last = messages[messages.length - 1];
  return Boolean(error) && last?.role === "user" && last.content === text.trim();
}
