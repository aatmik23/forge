import React, { useEffect, useState } from 'react';
import { events, invoke, Modal, view } from '@forge/bridge';
import ReactMarkdown from 'react-markdown';

const severityColor = {
  Critical: '#dc2626',
  High: '#ea580c',
  Medium: '#ca8a04',
  Low: '#16a34a'
};

const emptyReview = { report: '', loading: false, error: '' };

// Shows the AI code review returned by the testHelloWorld resolver
function AnalysisPanel({ report, loading, error, onClose }) {
  if (!report && !loading && !error) return null;

  return (
    <div style={{
      border: '1px solid #dfe1e6',
      borderLeft: '4px solid #0052cc',
      borderRadius: '8px',
      marginBottom: '20px',
      overflow: 'hidden'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '10px 16px',
        background: '#f4f5f7',
        color: '#172b4d'
      }}>
        <strong>AI Code Security Report</strong>
        {!loading && <button onClick={onClose}>Close</button>}
      </div>

      <div style={{
        padding: '4px 16px',
        maxHeight: '400px',
        overflow: 'auto',
        lineHeight: 1.6,
        overflowWrap: 'anywhere'
      }}>
        {loading && <p>Reviewing repository code...</p>}
        {error && <p style={{ color: '#de350b' }}>{error}</p>}
        {report && <ReactMarkdown>{report}</ReactMarkdown>}
      </div>
    </div>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedRisk, setExpandedRisk] = useState(null);
  const [checkedItems, setCheckedItems] = useState({});
  const [codeReview, setCodeReview] = useState(emptyReview);
  const [isModal, setIsModal] = useState(true);

  // Open this same screen in a large popup
  const openFullView = async () => {
    try {
      const modal = new Modal({
        size: 'max',
        context: { fullView: true },
        onClose: () => loadChecklist() // pick up ticks made in the popup
      });
      await modal.open();
    } catch (err) {
      console.error('Failed to open popup:', err);
    }
  };

  // Run the AI code review
  const reviewCode = async () => {
    setCodeReview({ report: '', loading: true, error: '' });

    try {
      const result = await invoke('testHelloWorld');

      if (!result?.message) {
        throw new Error('No analysis was returned');
      }

      setCodeReview({ report: result.message, loading: false, error: '' });
    } catch (err) {
      console.error('Code analysis failed:', err);
      setCodeReview({
        report: '',
        loading: false,
        error: err.message || 'Code analysis failed'
      });
    }
  };

  // Test the Bitbucket connection
  const testBitbucket = async () => {
    try {
      const result = await invoke('testBitbucketConnection');
      alert(`Connected to: ${result.full_name}`);
    } catch (err) {
      console.error('Bitbucket connection failed:', err);
      alert(err.message);
    }
  };

  // Load checklist progress from KVS
  const loadChecklist = async () => {
    try {
      const savedChecklist = await invoke('getChecklist');
      setCheckedItems(savedChecklist || {});
    } catch (err) {
      console.error('Failed to load checklist:', err);
    }
  };

  const fetchAnalysis = async (force = false) => {
    setLoading(true);
    setError(null);

    try {
      const result = await invoke('fetchLabels', { force });
      setData(result);

      if (force) {
        setExpandedRisk(null);
      }
    } catch (err) {
      console.error('Failed to get task details:', err);
      setError(err.message || 'Failed to fetch security analysis');
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and issue change listener
  useEffect(() => {
    fetchAnalysis(false);
    loadChecklist();

    // Hide the popup button when we are already inside the popup
    view.getContext()
      .then((context) => setIsModal(!!context.extension?.modal?.fullView))
      .catch((err) => console.error('Failed to read context:', err));

    let active = true;
    let subscription;

    events.on('JIRA_ISSUE_CHANGED', () => {
      fetchAnalysis(true);
    }).then((sub) => {
      if (active) {
        subscription = sub;
      } else {
        sub.unsubscribe();
      }
    }).catch((err) => {
      console.error('Event subscription failed:', err);
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const toggleRisk = (riskId) => {
    setExpandedRisk(expandedRisk === riskId ? null : riskId);
  };

  const toggleCheck = async (riskId, index) => {
    const id = `${riskId}-${index}`;
    const updatedChecklist = { ...checkedItems, [id]: !checkedItems[id] };

    setCheckedItems(updatedChecklist);

    try {
      await invoke('saveChecklist', { checklist: updatedChecklist });
    } catch (err) {
      console.error('Failed to save checklist:', err);
    }
  };

  const getChecklistProgress = (risk) => {
    const checks = risk.what_to_check || [];
    const completed = checks.filter(
      (_, index) => checkedItems[`${risk.risk_id}-${index}`]
    ).length;

    return { completed, total: checks.length };
  };

  if (loading && !data) {
    return <div>Loading security analysis...</div>;
  }

  if (error && !data) {
    return (
      <div>
        <p style={{ color: 'red' }}>{error}</p>
        <button onClick={() => fetchAnalysis(false)}>Retry</button>
      </div>
    );
  }

  if (!data) {
    return <div>No security analysis available.</div>;
  }

  // Count only the checks that belong to the current risks
  const totals = (data.security_report || []).reduce(
    (sum, risk) => {
      const { completed, total } = getChecklistProgress(risk);
      return {
        completed: sum.completed + completed,
        total: sum.total + total
      };
    },
    { completed: 0, total: 0 }
  );

  return (
    <div style={{ padding: '16px' }}>

      {/* Header */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '10px'
      }}>
        <h2>Security Analysis</h2>

        {!isModal && (
          <button onClick={openFullView}>⤢ Open full view</button>
        )}

        <button onClick={testBitbucket}>
          Test Bitbucket Connection
        </button>

        <button onClick={reviewCode} disabled={codeReview.loading}>
          {codeReview.loading ? 'Reviewing...' : 'Review Code'}
        </button>

        <button
          onClick={() => fetchAnalysis(true)}
          disabled={loading}
          style={{
            padding: '8px 12px',
            cursor: loading ? 'not-allowed' : 'pointer',
            borderRadius: '6px',
            border: '1px solid #ccc'
          }}
        >
          {loading ? 'Analyzing...' : '↻ Re-analyze'}
        </button>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <AnalysisPanel
        {...codeReview}
        onClose={() => setCodeReview(emptyReview)}
      />

      <h3>{data.title}</h3>
      <p>{data.total_risks} potential security risks identified</p>

      {/* Overall checklist progress */}
      <div style={{
        padding: '12px',
        background: '#f3f4f6',
        color: '#172b4d',
        borderRadius: '8px',
        marginBottom: '20px'
      }}>
        <strong>Security Checklist Progress</strong>
        <p>{totals.completed} / {totals.total} checks completed</p>
        <progress
          value={totals.completed}
          max={totals.total || 1}
          style={{ width: '100%' }}
        />
      </div>

      {/* Security risks */}
      {data.security_report?.map((risk) => {
        const isExpanded = expandedRisk === risk.risk_id;
        const progress = getChecklistProgress(risk);

        return (
          <div
            key={risk.risk_id}
            style={{
              border: '1px solid #ddd',
              borderRadius: '8px',
              padding: '16px',
              marginBottom: '12px'
            }}
          >
            <div
              onClick={() => toggleRisk(risk.risk_id)}
              style={{ cursor: 'pointer' }}
            >
              <h3>{risk.risk}</h3>

              <span style={{
                color: severityColor[risk.severity] || 'gray',
                fontWeight: 'bold'
              }}>
                {risk.severity}
              </span>

              <span style={{ float: 'right' }}>
                {isExpanded ? '−' : '+'}
              </span>

              <p style={{ fontSize: '13px', color: '#666' }}>
                Checklist: {progress.completed}/{progress.total} completed
              </p>
            </div>

            {isExpanded && (
              <div style={{ marginTop: '16px' }}>

                <h4>Why it matters</h4>
                <p>{risk.why_it_matters}</p>

                <h4>Security Checklist</h4>
                {risk.what_to_check?.map((check, index) => {
                  const id = `${risk.risk_id}-${index}`;

                  return (
                    <label
                      key={id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                        padding: '8px 0',
                        cursor: 'pointer',
                        textDecoration: checkedItems[id] ? 'line-through' : 'none',
                        color: checkedItems[id] ? '#888' : 'inherit'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={!!checkedItems[id]}
                        onChange={() => toggleCheck(risk.risk_id, index)}
                      />
                      <span>{check}</span>
                    </label>
                  );
                })}

                <h4>How to prevent</h4>
                <ul>
                  {risk.how_to_prevent?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>

                <h4>References</h4>
                <ul>
                  {risk.references?.map((ref, i) => (
                    <li key={i}>
                      {typeof ref === 'string'
                        ? ref
                        : `${ref.framework}: ${ref.reference_id} - ${ref.reference_name}`}
                    </li>
                  ))}
                </ul>

              </div>
            )}
          </div>
        );
      })}

    </div>
  );
}

export default App;