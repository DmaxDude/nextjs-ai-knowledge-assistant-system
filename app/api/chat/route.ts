import { NextResponse } from "next/server"
import { chatRequestSchema } from "@/lib/validation/chat"
import { retrieveContext } from "@/lib/ai/rag"
import { buildSystemPrompt } from "@/lib/ai/prompt"
import { openai } from "@/lib/ai/openai"
import {
  getOpenAIErrorDetails,
  isAuthError,
  isQuotaOrRateLimitError,
} from "@/lib/ai/errors"

export async function POST(req: Request) {
  try {
    const body = await req.json()

    const parsed = chatRequestSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      )
    }

    const { message, history = [] } = parsed.data

    const context = await retrieveContext(message)
    const systemPrompt = buildSystemPrompt(context)

    const conversationHistory = history
      .map((item) => ({
        role: item.role,
        content: item.content.trim(),
      }))
      .filter((item) => item.content.length > 0)

    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        ...conversationHistory,
        { role: "user", content: message },
      ],
      stream: true,
    })

    const encoder = new TextEncoder()

    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content || ""
            controller.enqueue(encoder.encode(text))
          }
        } catch (streamError) {
          const streamErrorDetails = getOpenAIErrorDetails(streamError)
          console.error("Chat stream error:", streamErrorDetails ?? streamError)

          const fallbackMessage = isQuotaOrRateLimitError(streamError)
            ? "\n\n[Error: OpenAI quota exceeded or rate limited while streaming.]"
            : isAuthError(streamError)
              ? "\n\n[Error: OpenAI authentication failed while streaming.]"
              : "\n\n[Error: Response stream interrupted.]"

          controller.enqueue(encoder.encode(fallbackMessage))
        } finally {
          controller.close()
        }
      },
    })

    return new NextResponse(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    })
  } catch (error) {
    const errorDetails = getOpenAIErrorDetails(error)
    console.error("Chat API error:", errorDetails ?? error)

    if (isQuotaOrRateLimitError(error)) {
      return NextResponse.json(
        {
          error:
            "OpenAI quota exceeded or rate limited. Add billing credits, upgrade your plan, or try again later.",
        },
        { status: 429 }
      )
    }

    if (isAuthError(error)) {
      return NextResponse.json(
        { error: "OpenAI authentication failed. Check OPENAI_API_KEY." },
        { status: 401 }
      )
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
