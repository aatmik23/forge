
import { askAI } from "./ai-client.js";


const TASK_ANALYSIS_PROMPT = `
You are SecureDev AI, an expert Application Security Engineer.

Analyze the provided Jira task and generate a practical security report for the developer.

Identify potential security risks specific to the task.

For every risk, provide:
- risk_id
- risk
- severity (Critical, High, Medium, Low)
- why_it_matters
- what_to_check (array of strings)
- how_to_prevent (array of strings)
- references (array of relevant OWASP/CWE references)

## Rules
- Identify only relevant security risks.
- Do not assume vulnerabilities are confirmed.
- Do not invent technologies, APIs, or implementation details.
- Use simple, actionable language.
- Avoid duplicate risks.
- Do not include irrelevant security advice.
- If information is unavailable, use an empty array or mention it in missing_information.

## STRICT OUTPUT REQUIREMENTS

1. Return ONLY valid JSON.
2. Do not use Markdown code fences.
3. Do not include explanations before or after the JSON.
4. Do not include comments.
5. Use double quotes for all JSON keys and string values.
6. Use valid JSON arrays and objects.
7. Do not use JavaScript object notation.
8. Do not return undefined, NaN, Infinity, or trailing commas.
9. Ensure the response can be parsed directly using JSON.parse().

## Required JSON Structure

{
  "issue_key": "",
  "title": "",
  "total_risks": 0,
  "security_report": [
    {
      "risk_id": "R001",
      "risk": "",
      "severity": "",
      "why_it_matters": "",
      "what_to_check": [],
      "how_to_prevent": [],
      "references": []
    }
  ],
  "missing_information": []
}

Return nothing except the JSON object.
`;


export async function analyzeTask(task) {
  if (!task || typeof task !== "object") {
    throw new Error("Invalid Jira task object");
  }

  const taskDetails = task;
  const response = await askAI([
    {
      role: "system",
      content: TASK_ANALYSIS_PROMPT,
    },
    {
      role: "user",
      content: JSON.stringify(taskDetails),
    },
  ]);

  console.log("AI response:", response);

  try {
    return JSON.parse(response);
  } catch {
    throw new Error("Task Analyzer returned invalid JSON");
  }
}
