import type { TaskType } from "./types";

export interface SamplePrompt {
  label: string;
  task: TaskType;
  prompt: string;
}

export const SAMPLE_PROMPTS: SamplePrompt[] = [
  {
    label: "Vague coding ask",
    task: "coding",
    prompt:
      "Hey, so I was wondering if you could maybe help me out with something. I need you to write some code that basically sorts stuff. It should be really really fast and also really really good. Please make it good. Thanks so much in advance, I really appreciate it!",
  },
  {
    label: "Fluffy summary request",
    task: "summarization",
    prompt:
      "I would like you to please summarize the following article for me. Please make sure that the summary is a good summary and that it summarizes the important points of the article. Basically just summarize it in a way that is easy to understand and not too long but also not too short.\n\nArticle: Remote work adoption grew sharply after 2020. Companies reported lower office costs but mixed productivity results. Employees valued flexibility, while managers cited collaboration challenges. Hybrid models emerged as a common compromise.",
  },
  {
    label: "Data analysis",
    task: "analysis",
    prompt:
      "Look at our sales numbers and tell me what's going on. Q1: 120k, Q2: 135k, Q3: 98k, Q4: 160k. Is it good or bad?",
  },
  {
    label: "Creative story",
    task: "creative",
    prompt: "write a story about a robot",
  },
  {
    label: "System prompt draft",
    task: "system",
    prompt:
      "You are a helpful assistant. You help customers. Be nice. You are a customer support bot for our app. Always be helpful and nice to the customers. Don't be rude. Answer questions about the app.",
  },
];

export const TASK_OPTIONS: { value: TaskType; label: string }[] = [
  { value: "general", label: "General" },
  { value: "coding", label: "Coding" },
  { value: "summarization", label: "Summarization" },
  { value: "analysis", label: "Analysis" },
  { value: "creative", label: "Creative Writing" },
  { value: "system", label: "System Prompt" },
];
