import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { alerts } from '../lib/api';

interface AlertRule {
  id: string;
  name: string;
  isActive: boolean;
  minViralityScore: number;
  minRelevanceScore: number;
  nicheTags: string[];
  platforms: string[];
  deliveryChannels: string[];
  maxAlertsPerDay: number;
  alertsSentToday: number;
}

export default function Alerts() {
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newRule, setNewRule] = useState({
    name: '',
    minViralityScore: 70,
    minRelevanceScore: 60,
    deliveryChannels: ['IN_APP', 'EMAIL'],
    maxAlertsPerDay: 10,
  });

  useEffect(() => {
    fetchRules();
  }, []);

  async function fetchRules() {
    setLoading(true);
    try {
      const response = await alerts.list();
      setRules(response.data.rules);
    } catch (error) {
      console.error('Failed to fetch alert rules', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleToggle(ruleId: string) {
    try {
      await alerts.toggle(ruleId);
      setRules(prev =>
        prev.map(r =>
          r.id === ruleId ? { ...r, isActive: !r.isActive } : r
        )
      );
      toast.success('Alert rule updated');
    } catch (error) {
      toast.error('Failed to update rule');
    }
  }

  async function handleDelete(ruleId: string) {
    if (!confirm('Delete this alert rule?')) return;
    try {
      await alerts.delete(ruleId);
      setRules(prev => prev.filter(r => r.id !== ruleId));
      toast.success('Alert rule deleted');
    } catch (error) {
      toast.error('Failed to delete rule');
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const response = await alerts.create(newRule);
      setRules(prev => [response.data.rule, ...prev]);
      setShowCreate(false);
      setNewRule({
        name: '',
        minViralityScore: 70,
        minRelevanceScore: 60,
        deliveryChannels: ['IN_APP', 'EMAIL'],
        maxAlertsPerDay: 10,
      });
      toast.success('Alert rule created');
    } catch (error) {
      toast.error('Failed to create rule');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Alert Rules</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
        >
          Create Rule
        </button>
      </div>

      {/* Create Form */}
      {showCreate && (
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            New Alert Rule
          </h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Name
              </label>
              <input
                type="text"
                required
                value={newRule.name}
                onChange={e =>
                  setNewRule({ ...newRule, name: e.target.value })
                }
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                placeholder="My Alert Rule"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Min Virality Score
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={newRule.minViralityScore}
                  onChange={e =>
                    setNewRule({
                      ...newRule,
                      minViralityScore: parseInt(e.target.value),
                    })
                  }
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Min Relevance Score
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={newRule.minRelevanceScore}
                  onChange={e =>
                    setNewRule({
                      ...newRule,
                      minRelevanceScore: parseInt(e.target.value),
                    })
                  }
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Max Alerts Per Day
              </label>
              <input
                type="number"
                min="1"
                max="50"
                value={newRule.maxAlertsPerDay}
                onChange={e =>
                  setNewRule({
                    ...newRule,
                    maxAlertsPerDay: parseInt(e.target.value),
                  })
                }
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rules List */}
      {rules.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No alert rules yet.</p>
          <p className="text-sm text-gray-400 mt-2">
            Create rules to get notified about matching trends.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rules.map(rule => (
            <div key={rule.id} className="bg-white shadow rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-gray-900">{rule.name}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Virality ≥{rule.minViralityScore} • Relevance ≥
                    {rule.minRelevanceScore} • Max {rule.maxAlertsPerDay}/day
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">
                    {rule.alertsSentToday}/{rule.maxAlertsPerDay} today
                  </span>
                  <button
                    onClick={() => handleToggle(rule.id)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full ${
                      rule.isActive ? 'bg-primary-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                        rule.isActive ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <button
                    onClick={() => handleDelete(rule.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {rule.deliveryChannels.map(channel => (
                  <span
                    key={channel}
                    className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded"
                  >
                    {channel}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
