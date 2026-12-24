# SecureDev AI: Jira Security Assistant (Atlassian Forge)

A Forge app that adds a security panel to Jira issues. It:

1. Reads the issue summary, description and labels.
2. Asks an LLM for the security risks, checks and prevention steps for that task.
3. Shows them as a checklist and saves your progress.
4. On **Review Code**, lets an AI agent browse a Bitbucket repository with tool calls and write a security report.

## Architecture

```mermaid
flowchart LR
    U["Developer"] --> UI["Issue panel<br/>(React Custom UI)"]
    UI -->|invoke| R["Resolvers<br/>jira-issue-panel.js"]
    R --> J["Jira REST API"]
    R --> K[("Forge KVS")]
    R --> A["analyzeTask<br/>Llama 3.1 70B"]
    R --> T["testToolCalling<br/>GPT-4o mini"]
    A --> O["OpenRouter"]
    T --> O
    T --> B["Bitbucket Cloud API<br/>(OAuth 2.0)"]
    R --> B
```

## Project structure

| Path | Purpose |
|---|---|
| `manifest.yml` | Modules, OAuth provider, permissions, runtime |
| `src/jira-issue-panel.js` | Issue panel resolvers |
| `src/jira-admin-page.js` | Admin page resolver |
| `src/code-review/bitbucket-service.js` | Bitbucket API access |
| `src/security/ai-client.js` | OpenRouter client |
| `src/security/task-analyzer.js` | Jira task to security report |
| `src/security/test-tool-calling.js` | AI code review agent |
| `src/security/securetyanalyzer.js` | Risk analysis stage (not used yet) |
| `src/security/SecurityCheckGenerator.js` | Check generation stage (not used yet) |
| `src/login.js` | Sample login code with hardcoded credentials |
| `src/Tools/hello-world.js` | Placeholder |
| `static/main-custom-ui/` | React front end built with Vite |

## Setup

You need Node.js, the Forge CLI (logged in), a Jira Cloud site, an OpenRouter API key and a Bitbucket OAuth consumer.

```bash
git clone https://github.com/aatmik23/forge.git
cd forge
npm install

# Build the UI
cd static/main-custom-ui
npm install
npm run build
cd ../..

# Secrets
forge variables set --encrypt OPENROUTER_API_KEY <your-key>

# Deploy, set the Bitbucket client secret, install
forge deploy
forge providers configure
forge install
```

For your own setup:

- If you don't own this Forge app, run `forge register` to get your own app ID.
- Put your OAuth consumer's `clientId` in `manifest.yml`.
- Change `WORKSPACE`, `REPOSITORY` and `BRANCH` in `bitbucket-service.js`. The reviewed repository is currently `ax-12-sv/security-test-project`, branch `main`.

## Usage

1. Open a Jira issue and its **Issue panel**. The analysis runs, or loads from cache.
2. Expand a risk and tick off checks.
3. Click **Test Bitbucket Connection** to authorize Bitbucket.
4. Click **Review Code** for the AI report.
5. Click **Re-analyze** to regenerate the risks. This clears your ticks.

---

## AI tool-calling flow (`testToolCalling`)

The model cannot read the repository itself. It requests a tool, the app runs it, and the result goes back to the model. This repeats until the model answers without requesting a tool, for at most 10 model calls.

| Tool | Runs | Rules |
|---|---|---|
| `get_repository_files` | `getRepositoryFiles()` | Succeeds once per review |
| `read_file({ filePath })` | `getFileContent(filePath)` | File list must be fetched first |

```mermaid
flowchart TD
    S(["testToolCalling(task, checklist)"]) --> M["Build messages:<br/>system prompt + task and checklist"]
    M --> L{"iteration 10 or lower?"}
    L -->|No| X(["Throw: maximum iterations reached"])
    L -->|Yes| C["Call GPT-4o mini<br/>with messages and tools"]
    C --> P["Append AI reply to messages"]
    P --> Q{"Any tool_calls?"}
    Q -->|No| F(["Return final report"])
    Q -->|Yes| N["Take next tool call<br/>and parse JSON arguments"]
    N --> W{"Which tool?"}
    W -->|get_repository_files| G{"Already fetched?"}
    G -->|Yes| E["result = error"]
    G -->|No| H["getRepositoryFiles()"]
    W -->|read_file| I{"File list fetched?"}
    I -->|No| E
    I -->|Yes| V["getFileContent(filePath)"]
    W -->|Unknown| E
    H --> Z["Append tool result to messages"]
    V --> Z
    E --> Z
    Z --> MORE{"More tool calls?"}
    MORE -->|Yes| N
    MORE -->|No| L
```

Errors inside a tool (bad JSON, invalid path, Bitbucket failure) are returned to the model as `{ error }`, so the loop continues.

### Sequence view

```mermaid
sequenceDiagram
    actor Dev
    participant UI as Issue panel
    participant R as testHelloWorld
    participant AI as GPT-4o mini
    participant BB as Bitbucket
    Dev->>UI: Click Review Code
    UI->>R: invoke
    R->>R: Load issue and saved analysis
    R->>AI: Task, checklist, tool definitions
    AI-->>R: Call get_repository_files
    R->>BB: List files
    BB-->>R: File paths
    R->>AI: Tool result
    loop Until enough code is read
        AI-->>R: Call read_file
        R->>BB: Get file
        BB-->>R: Source code
        R->>AI: Tool result
    end
    AI-->>R: Final report
    R-->>UI: message
    UI-->>Dev: Rendered Markdown
```

---

## Function flowcharts: resolvers

### `fetchLabels`

```mermaid
flowchart TD
    A(["invoke fetchLabels, force"]) --> B["GET Jira issue as user"]
    B --> C{"Response OK?"}
    C -->|No| X(["Throw Jira API error"])
    C -->|Yes| D["Read KVS security-KEY"]
    D --> E{"Cached and not forced?"}
    E -->|Yes| F(["Return cached analysis"])
    E -->|No| G["analyzeTask(task)"]
    G --> H["Save to KVS security-KEY"]
    H --> I{"force?"}
    I -->|Yes| J["Delete KVS checklist-KEY"]
    I -->|No| K(["Return analysis"])
    J --> K
```

### `testHelloWorld` (runs the code review)

```mermaid
flowchart TD
    A(["invoke testHelloWorld"]) --> B["GET Jira issue as user"]
    B --> C{"Response OK?"}
    C -->|No| X(["Throw Jira API error"])
    C -->|Yes| D["Read KVS security-KEY"]
    D --> E{"Analysis exists?"}
    E -->|No| F(["Return: run Re-analyze first"])
    E -->|Yes| G["testToolCalling(task, analysis)"]
    G --> H(["Return report as message"])
```

### `saveChecklist` and `getChecklist`

```mermaid
flowchart LR
    A(["saveChecklist"]) --> B["KVS set checklist-KEY"] --> C(["success: true"])
    D(["getChecklist"]) --> E["KVS get checklist-KEY"] --> F(["Saved ticks or empty object"])
```

### Bitbucket test resolvers

```mermaid
flowchart LR
    A(["testBitbucketConnection"]) --> B["getRepository()"] --> C(["name, full_name, description, uuid"])
    D(["testBitbucketFiles"]) --> E["getRepositoryFiles()"] --> F(["success, files"])
    G(["testFetchLoginCode"]) --> H["getFileContent src/login.js"] --> I(["success, filePath, code"])
```

### `getText` (admin page)

```mermaid
flowchart LR
    A(["Admin page loads"]) --> B["invoke getText"] --> C["Log request"] --> D(["Return 'hey coder!'"])
```

## Function flowcharts: Bitbucket service

### `getBitbucketClient` and `ensureConnected`

```mermaid
flowchart TD
    A(["getBitbucketClient"]) --> B["api.asUser with bitbucket provider"]
    B --> C(["ensureConnected"])
    C --> D{"Has credentials?"}
    D -->|Yes| E(["Continue"])
    D -->|No| F["requestCredentials: show consent"]
    F --> G(["Throw: please try again"])
```

### `getRepository`

```mermaid
flowchart LR
    A(["getRepository"]) --> B["Ensure connected"] --> C["GET repository"]
    C --> D{"OK?"}
    D -->|Yes| E(["Return repository JSON"])
    D -->|No| F(["Throw API error"])
```

### `getRepositoryFiles`

```mermaid
flowchart TD
    A(["getRepositoryFiles"]) --> B["Ensure connected"]
    B --> C["GET source listing<br/>max_depth 10, pagelen 100"]
    C --> D{"OK?"}
    D -->|No| X(["Throw files error"])
    D -->|Yes| E["Keep files only, not folders"]
    E --> F{"Next page?"}
    F -->|Yes| C
    F -->|No| G(["Return path and type list"])
```

### `validateFilePath` and `getFileContent`

```mermaid
flowchart TD
    A(["getFileContent(filePath)"]) --> B{"validateFilePath:<br/>non-empty, relative, no backslash,<br/>no empty, . or .. segments?"}
    B -->|No| X(["Throw invalid file path"])
    B -->|Yes| C["Ensure connected"]
    C --> D["URL-encode each segment"]
    D --> E["GET file from branch"]
    E --> F{"OK?"}
    F -->|No| Y(["Throw fetch error"])
    F -->|Yes| G(["Return file text"])
```

## Function flowcharts: AI stages

### `askAI`

```mermaid
flowchart TD
    A(["askAI(messages, temperature 0.2)"]) --> B{"API key set?"}
    B -->|No| X(["Throw key missing"])
    B -->|Yes| C["Call Llama 3.1 70B via OpenRouter"]
    C --> D{"Content returned?"}
    D -->|No| Y(["Throw empty response"])
    D -->|Yes| E(["Return text"])
```

### `analyzeTask`

```mermaid
flowchart TD
    A(["analyzeTask(task)"]) --> B{"Valid object?"}
    B -->|No| X(["Throw invalid task"])
    B -->|Yes| C["askAI: prompt + task JSON"]
    C --> D{"JSON.parse works?"}
    D -->|No| Y(["Throw invalid JSON"])
    D -->|Yes| E(["Return security report"])
```

### `SecurityRiskAnalyzer` (imported but never called)

```mermaid
flowchart LR
    A(["Task analysis"]) --> B["Validate and fill defaults"] --> C["askAI: threat modelling prompt"] --> D["JSON.parse"] --> E(["risk_analysis"])
```

### `SecurityCheckGenerator` (not imported)

```mermaid
flowchart LR
    A(["Risk analysis"]) --> B["Validate and fill defaults"] --> C["askAI with<br/>SECURITY_CHECK_GENERATOR_PROMPT"] --> X(["ReferenceError: constant is not defined"])
```

## Function flowcharts: front end

### `App` on load

```mermaid
flowchart TD
    A(["Panel mounts"]) --> B["fetchAnalysis(false)"]
    A --> C["loadChecklist()"]
    A --> D["Read context: already in popup?"]
    A --> E["Subscribe to JIRA_ISSUE_CHANGED"]
    E -->|Issue changes| F["fetchAnalysis(true)"]
```

### `fetchAnalysis` and `loadChecklist`

```mermaid
flowchart TD
    A(["fetchAnalysis(force)"]) --> B["Set loading, clear error"]
    B --> C["invoke fetchLabels"]
    C --> D{"Success?"}
    D -->|Yes| E["Show data; if forced, collapse risks"]
    D -->|No| F["Show error"]
    E --> G(["Stop loading"])
    F --> G
    H(["loadChecklist"]) --> I["invoke getChecklist"] --> J(["Set ticked items"])
```

### `reviewCode` and `AnalysisPanel`

```mermaid
flowchart TD
    A(["Click Review Code"]) --> B["Panel shows loading"]
    B --> C["invoke testHelloWorld"]
    C --> D{"Message returned?"}
    D -->|Yes| E["Render Markdown report"]
    D -->|No| F["Show error"]
    E --> G(["Close resets panel"])
```

### `toggleCheck`, `toggleRisk`, `getChecklistProgress`

```mermaid
flowchart LR
    A(["toggleCheck"]) --> B["Flip riskId-index"] --> C["Update UI"] --> D["invoke saveChecklist"]
    E(["toggleRisk"]) --> F["Expand or collapse one risk"]
    G(["getChecklistProgress"]) --> H["Count ticked checks"] --> I(["completed and total"])
```

### `openFullView` and `testBitbucket`

```mermaid
flowchart LR
    A(["openFullView"]) --> B["Open max-size modal"] -->|On close| C["loadChecklist()"]
    D(["testBitbucket"]) --> E["invoke testBitbucketConnection"] --> F(["Alert repository name or error"])
```

`helloWorld()` logs and returns `"Hello World!"`. `mount()` in `common.jsx` is an empty stub.

---

## Known issues

- **Ticks get wiped:** any `JIRA_ISSUE_CHANGED` event forces a new analysis, which costs an AI call and deletes checklist progress.
- **Possible timeouts:** the review loop makes several model and Bitbucket calls in one resolver, which can exceed Forge's resolver time limit. Consider an async queue.
- **`SecurityCheckGenerator` would crash:** its prompt is declared as `TASK_ANALYSIS_PROMPT` but used as `SECURITY_CHECK_GENERATOR_PROMPT`.
- **`src/login.js`:** hardcodes `admin` / `admin123` and uses `express`, which is not a dependency. Don't use it in production.
- **Data leaves Atlassian:** issue text and source code are sent to OpenRouter. Check that your organization allows this.
- **Leftover names:** rename `testHelloWorld` and `testToolCalling` to something like `reviewCode` and `runReviewAgent`.
- **Unused dependency:** `@forge/llm`.
