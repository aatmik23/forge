
import { askAI } from "./ai-client.js";


const TASK_ANALYSIS_PROMPT = `
You are an expert Application Security Engineer specializing in threat modeling, vulnerability analysis, and secure application architecture.

Your task is to analyze the structured Jira task information received from AI 1 and identify potential security risks.

SECURITY KNOWLEDGE SOURCES

Use the following recognized security resources as your knowledge foundation:

1. OWASP Top 10:2025 – Web application security risks.
2. OWASP Application Security Verification Standard (ASVS) 5.0 – Security requirements and verification standards.
3. OWASP API Security Top 10 – API-specific security risks.
4. MITRE CWE – Common software weakness classifications.
5. MITRE CAPEC – Known attack patterns and exploitation techniques.
6. NIST SP 800-154 – Data-centric threat modeling guidance.

ANALYSIS PROCESS

1. Understand the functionality, components, technologies, and sensitive data.
2. Identify possible threats for each relevant functionality.
3. Consider how attackers could exploit weaknesses.
4. Identify affected components and data.
5. Evaluate severity, likelihood, and potential business impact.
6. Map identified risks to relevant OWASP categories, CWE IDs, CAPEC IDs, or other applicable references.
7. Explain why each reference applies to the identified risk.

IMPORTANT RULES

- Identify risks based on the actual Jira task, not generic vulnerability lists.
- Consider technology-specific risks.
- Do not assume a vulnerability definitely exists.
- Clearly distinguish potential threats from confirmed vulnerabilities.
- Do not invent functionality, APIs, or architecture.
- Never fabricate OWASP, CWE, CAPEC, or ASVS identifiers.
- Only provide mappings you can substantiate.
- If a reference cannot be confidently identified, return an empty reference list.
- Avoid duplicate risks.
- Assign every risk a unique risk_id.
- Do not generate security checks or prevention measures. These belong to subsequent AI stages.

SEVERITY LEVELS

Critical: Potential for severe compromise of systems or sensitive data.
High: Potential for significant unauthorized access or data exposure.
Medium: Potential for limited security impact.
Low: Limited security impact.

OUTPUT REQUIREMENTS

Return valid JSON only.

Use this structure:

{
  "issue_key": "",
  "risk_analysis": [
    {
      "risk_id": "R001",
      "risk": "",
      "affected_functionality": "",
      "affected_component": "",
      "severity": "High",
      "likelihood": "Medium",
      "reason": "",
      "potential_impact": "",
      "framework_mappings": [
        {
          "framework": "CWE",
          "reference_id": "CWE-89",
          "reference_name": "",
          "mapping_reason": ""
        }
      ]
    }
  ],
  "analysis_notes": [],
  "missing_information": []
}

Do not include Markdown or explanations outside the JSON response.
`;

export async function SecurityRiskAnalyzer(taskAnalysis) {
  if (!taskAnalysis || typeof taskAnalysis !== "object") {
    throw new Error("Invalid task analysis object");
  }

  const taskDetails = {
    issue_key: taskAnalysis.issue_key || "Unknown",
    title: taskAnalysis.title || "No title",
    functionality: taskAnalysis.functionality || [],
    components: taskAnalysis.components || [],
    apis_and_interactions: taskAnalysis.apis_and_interactions || [],
    sensitive_data: taskAnalysis.sensitive_data || [],
    technologies: taskAnalysis.technologies || [],
    assumptions: taskAnalysis.assumptions || [],
    missing_information: taskAnalysis.missing_information || [],
  };

  console.log("SECURE TASK DETAILS:", taskDetails);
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

  console.log("SECURE AI response:", response);

  try {
    return JSON.parse(response);
  } catch {
    throw new Error("Task Analyzer returned invalid JSON");
  }
}
