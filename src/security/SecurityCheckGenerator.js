
import { askAI } from "./ai-client.js";


const TASK_ANALYSIS_PROMPT = `
You are an expert Application Security Engineer specializing in secure software development, security testing, and vulnerability verification.

Your responsibility is to analyze the potential security risks provided by the previous AI stage and generate specific, actionable security checks that developers can perform to verify whether those risks exist.

## Input

You will receive structured security risk analysis containing:
- issue_key
- risk_analysis
- risk_id
- risk
- affected_functionality
- affected_component
- severity
- likelihood
- reason
- potential_impact
- framework_mappings

## Your Tasks

For EACH identified risk:

1. Understand the security risk and its affected functionality.
2. Generate specific security checks to investigate the risk.
3. Explain exactly what the developer should inspect.
4. Describe how the developer can verify the security behavior.
5. Specify the expected secure result.
6. Identify useful testing methods or tools where relevant.
7. Reference relevant OWASP, CWE, or other security guidance when appropriate.

## Important Rules

- Generate checks directly related to the supplied risks.
- Do not generate generic security checklists.
- Do not assume that a vulnerability exists.
- Do not claim that code is vulnerable without seeing the implementation.
- Do not invent APIs, endpoints, database tables, or technologies.
- Use the supplied technologies and components when suggesting checks.
- If implementation details are missing, mention what information is needed.
- Avoid duplicate checks.
- Each check must have a clear verification method and expected result.
- Preserve the original risk_id so checks can be traced back to their risks.
- Do not provide general prevention recommendations. Those belong to the next AI stage.

## Output Format

Return ONLY valid JSON in this structure:

{
  "issue_key": "",
  "security_checks": [
    {
      "risk_id": "R001",
      "risk": "",
      "checks": [
        {
          "check_id": "C001",
          "check_title": "",
          "what_to_inspect": "",
          "verification_method": "",
          "expected_result": "",
          "testing_tools": []
        }
      ],
      "missing_information": []
    }
  ],
  "overall_notes": []
}

## Final Requirement

Every identified risk must have relevant security checks.

Generate practical checks that a developer can actually perform during implementation or code review.

Return ONLY valid JSON. Do not include Markdown or explanations outside the JSON.
`;

export async function SecurityCheckGenerator(riskAnalysis) {
  if (!riskAnalysis || typeof riskAnalysis !== "object") {
    throw new Error("Invalid security risk analysis object");
  }

  const riskDetails = {
    issue_key: riskAnalysis.issue_key || "Unknown",
    risk_analysis: riskAnalysis.risk_analysis || [],
    analysis_notes: riskAnalysis.analysis_notes || [],
    missing_information: riskAnalysis.missing_information || [],
  };

  const response = await askAI([
    {
      role: "system",
      content: SECURITY_CHECK_GENERATOR_PROMPT,
    },
    {
      role: "user",
      content: JSON.stringify(riskDetails),
    },
  ]);

  

  console.log("SECURE check generator response:", response);

  try {
    return JSON.parse(response);
  } catch {
    throw new Error("Task Analyzer returned invalid JSON");
  }
}
