export function buildSystemPrompt(context: string) {
  return `You are an AI assistant.

Answer using only the provided knowledge context.
If the answer is not in the context, say "I don't know based on the provided context."
Keep responses concise, factual, and helpful.

Knowledge context:
${context}`
}
