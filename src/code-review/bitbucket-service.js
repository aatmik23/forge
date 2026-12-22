
import api from '@forge/api';

const WORKSPACE = 'ax-12-sv';
const REPOSITORY = 'security-test-project';
const BRANCH = 'main';

function getBitbucketClient() {
  return api
    .asUser()
    .withProvider('bitbucket', 'bitbucket-api');
}

async function ensureConnected(bitbucket) {
  const connected = await bitbucket.hasCredentials();

  if (!connected) {
    await bitbucket.requestCredentials();
  }
}

export async function getRepository() {
  const bitbucket = getBitbucketClient();

  await ensureConnected(bitbucket);

  const response = await bitbucket.fetch(
    `/2.0/repositories/${WORKSPACE}/${REPOSITORY}`
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Bitbucket API error (${response.status}): ${errorText}`);
  }

  return await response.json();
}

export async function getRepositoryFiles() {
  const bitbucket = getBitbucketClient();

  await ensureConnected(bitbucket);

  const response = await bitbucket.fetch(
    `/2.0/repositories/${WORKSPACE}/${REPOSITORY}/src/${BRANCH}/`
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Bitbucket files error (${response.status}): ${errorText}`);
  }

  const data = await response.json();

  return data.values.map(file => ({
    path: file.path,
    type: file.type
  }));
}

export async function getFileContent(filePath) {
  const bitbucket = getBitbucketClient();

  await ensureConnected(bitbucket);

  const encodedPath = filePath
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

  const response = await bitbucket.fetch(
    `/2.0/repositories/${WORKSPACE}/${REPOSITORY}/src/${BRANCH}/${encodedPath}`
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Failed to fetch ${filePath}: ${response.status} ${errorText}`
    );
  }

  return await response.text();
}