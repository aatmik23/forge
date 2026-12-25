import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { analyzeTask } from "./security/task-analyzer.js";
import { SecurityRiskAnalyzer } from "./security/securetyanalyzer.js";
import { getRepository, getRepositoryFiles,getFileContent   } from './code-review/bitbucket-service.js';
import {testToolCalling} from './security/test-tool-calling.js';
import { kvs } from '@forge/kvs';


const resolver = new Resolver();



resolver.define('testHelloWorld', async (req) => {
  const key = req.context.extension.issue.key;

  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${key}?fields=summary,description,labels`
  );

  if (!res.ok) {
    throw new Error(`Jira API error: ${res.status}`);
  }

  const data = await res.json();

  const task = {
    key: data.key,
    title: data.fields.summary,
    description: data.fields.description,
    labels: data.fields.labels
  };

  // Saved security analysis, used as the checklist for the code review
  const checklist = await kvs.get(`security-${key}`);

  if (!checklist) {
    return { message: 'No security checklist found. Run Re-analyze first, then Review Code.' };
  }

  const report = await testToolCalling(task, checklist);

  return { message: report };
});

resolver.define('testFetchLoginCode', async () => {
  const code = await getFileContent('src/login.js');

  console.log('Login source code:', code);

  return {
    success: true,
    filePath: 'src/login.js',
    code
  };
});

resolver.define('testBitbucketFiles', async () => {
   try {
    const files = await getRepositoryFiles();

    console.log('Repository files:', files);

    return {
      success: true,
      files
    };
  } catch (error) {
    console.error('File fetching failed:', error);
    throw error;
  }
});

resolver.define('testBitbucketConnection', async () => {
  try {
    const repository = await getRepository();

    console.log('Bitbucket repository:', repository.full_name);

    return {
      success: true,
      name: repository.name,
      full_name: repository.full_name,
      description: repository.description,
      uuid: repository.uuid
    };
  } catch (error) {
    console.error('Bitbucket connection failed:', error);
    throw error;
  }
});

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

// true when the user clicks Re-analyze
const force = req.payload?.force === true;

if (savedResult && !force) {
  console.log("Returning cached analysis");
  return savedResult;
}ZZ

console.log("Running new AI analysis...");

const result = await analyzeTask(task);

console.log("READ RESULT:", JSON.stringify(result));

await kvs.set(`security-${key}`, result);

// Old ticks may not match the new checks, so clear them
if (force) {
  await kvs.delete(`checklist-${key}`);
}

console.log("Analysis saved successfully");




  return result;
});

export const handler = resolver.getDefinitions();