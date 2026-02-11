import { createEmbedding, cosineSimilarity } from "./embeddings"
import { getOpenAIErrorDetails } from "./errors"

type KnowledgeItem = {
  id: string
  content: string
  embedding?: number[]
}

const knowledgeBase: KnowledgeItem[] = [
  {
    id: "nextjs",
    content:
      "Next.js is a React framework for building full-stack applications with server-side rendering and API routes.",
  },
  {
    id: "rag",
    content:
      "Retrieval-Augmented Generation combines external knowledge retrieval with large language models.",
  },
  {
    id: "streaming",
    content:
      "Streaming responses improve perceived performance in chat interfaces.",
  },
]

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2)
}

function retrieveContextByKeyword(query: string): string {
  const queryTokens = new Set(tokenize(query))
  if (queryTokens.size === 0) return knowledgeBase[0]?.content ?? ""

  let bestScore = -1
  let bestContent = knowledgeBase[0]?.content ?? ""

  for (const item of knowledgeBase) {
    const contentTokens = new Set(tokenize(item.content))
    let overlap = 0

    for (const token of queryTokens) {
      if (contentTokens.has(token)) {
        overlap += 1
      }
    }

    if (overlap > bestScore) {
      bestScore = overlap
      bestContent = item.content
    }
  }

  return bestContent
}

export async function retrieveContext(query: string) {
  const fallbackContext = retrieveContextByKeyword(query)
  let queryEmbedding: number[] = []

  try {
    queryEmbedding = await createEmbedding(query)
  } catch (error) {
    const details = getOpenAIErrorDetails(error)
    console.warn(
      "Failed to create query embedding. Falling back to keyword retrieval.",
      details ?? error
    )
    return fallbackContext
  }

  if (queryEmbedding.length === 0) {
    return fallbackContext
  }

  // Build embeddings on the fly (zero-cost approach)
  for (const item of knowledgeBase) {
    if (!item.embedding) {
      try {
        item.embedding = await createEmbedding(item.content)
      } catch (error) {
        const details = getOpenAIErrorDetails(error)
        console.warn(
          "Failed to create knowledge base embedding. Falling back to keyword retrieval.",
          details ?? error
        )
        return fallbackContext
      }
    }
  }

  let bestScore = -1
  let bestContent = fallbackContext

  for (const item of knowledgeBase) {
    const score = cosineSimilarity(queryEmbedding, item.embedding ?? [])

    if (score > bestScore) {
      bestScore = score
      bestContent = item.content
    }
  }

  if (bestScore < 0) {
    return fallbackContext
  }

  return bestContent
}
