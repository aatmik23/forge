import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { analyzeTask } from "./security/task-analyzer.js";
import { SecurityRiskAnalyzer } from "./security/securetyanalyzer.js";
import { kvs } from '@forge/kvs';


const resolver = new Resolver();

resolver.define('saveChecklist', async (req) => {
  const key = req.context.extension.issue.key;
  const checklist = req.payload.checklist;

  await kvs.set(`checklist-${key}`, checklist);

  return { success: true };
});

// Load checklist progress
resolver.define('getChecklist', async (req) => {
  const key = req.context.extension.issue.key;

  const checklist = await kvs.get(`checklist-${key}`);

  return checklist || {};
});

resolver.define('fetchLabels', async (req) => {
  const key = req.context.extension.issue.key;

  console.log(`Fetching labels for issue: ${key}`);

  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,description,labels`);

    if (!res.ok) {
    throw new Error(`Jira API error: ${res.status}`);
  }

  const data = await res.json();
console.log("Jira task data:", data);

const task = {
    key: data.key,
    title: data.fields.summary,
    description: data.fields.description,
    labels: data.fields.labels
  };

  // const result = await analyzeTask(task);

const savedResult = await kvs.get(`security-${key}`);

if (savedResult) {
  console.log("Returning cached analysis");
  return savedResult;
}

console.log("Running new AI analysis...");

const result = await analyzeTask(task);

console.log("READ RESULT:", JSON.stringify(result));

await kvs.set(`security-${key}`, result);

console.log("Analysis saved successfully");




  return result;
});

export const handler = resolver.getDefinitions();
