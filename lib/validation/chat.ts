import { z } from "zod"

export const chatHistoryMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
})

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(chatHistoryMessageSchema).max(20).optional(),
})

export type ChatRequest = z.infer<typeof chatRequestSchema>
export type ChatHistoryMessage = z.infer<typeof chatHistoryMessageSchema>
