
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

export async function askAI(messages, temperature = 0.2) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("OpenRouter API key is missing");
  }

  const response = await openai.chat.completions.create({
    model: "meta-llama/llama-3.1-70b-instruct",
    messages,
    temperature,
  });

  const content = response.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("AI returned an empty response");
  }

  return content;
}
