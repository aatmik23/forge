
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
    throw new Error('Bitbucket connection required. Please try again.');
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

//all files in the repo



export async function getRepositoryFiles() {
  const bitbucket = getBitbucketClient();

  await ensureConnected(bitbucket);

  let url = `/2.0/repositories/${WORKSPACE}/${REPOSITORY}/src/${BRANCH}/?max_depth=10&pagelen=100`;
  const files = [];

  while (url) {
    const response = await bitbucket.fetch(url);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Bitbucket files error (${response.status}): ${errorText}`);
    }

    const data = await response.json();

    files.push(
      ...data.values
        .filter(item => item.type === 'commit_file')
        .map(item => ({ path: item.path, type: item.type }))
    );

    // "next" is a full URL, but fetch here needs only the path
    url = data.next?.replace('https://api.bitbucket.org', '');
  }

  return files;
}

//validation file path 
function validateFilePath(filePath) {
  if (
    typeof filePath !== 'string' ||
    !filePath.trim() ||
    filePath.startsWith('/') ||
    filePath.includes('\\') ||
    filePath.split('/').some(
      segment => !segment || segment === '.' || segment === '..'
    )
  ) {
    throw new Error('Invalid file path');
  }
}

export async function getFileContent(filePath) {
  validateFilePath(filePath);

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