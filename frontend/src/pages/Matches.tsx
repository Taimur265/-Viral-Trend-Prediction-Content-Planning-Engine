import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { matches } from '../lib/api';

interface TrendMatch {
  id: string;
  relevanceScore: number;
  opportunityScore: number;
  timingScore: number;
  competitionScore: number;
  recommendedAction: string;
  urgencyLevel: string;
  optimalPublishDate?: string;
  reasoning?: string;
  trend: {
    id: string;
    displayName: string;
    viralityScore: number;
    status: string;
    primaryPlatform: string;
  };
}

export default function Matches() {
  const [matchList, setMatchList] = useState<TrendMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchMatches();
  }, []);

  async function fetchMatches() {
    setLoading(true);
    try {
      const response = await matches.list();
      setMatchList(response.data.matches);
    } catch (error) {
      console.error('Failed to fetch matches', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await matches.refresh();
      await fetchMatches();
      toast.success('Matches refreshed!');
    } catch (error) {
      toast.error('Failed to refresh matches');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleDismiss(matchId: string) {
    try {
      await matches.dismiss(matchId);
      setMatchList(prev => prev.filter(m => m.id !== matchId));
      toast.success('Trend dismissed');
    } catch (error) {
      toast.error('Failed to dismiss trend');
    }
  }

  async function handleSave(matchId: string) {
    try {
      await matches.save(matchId);
      toast.success('Trend saved');
    } catch (error) {
      toast.error('Failed to save trend');
    }
  }

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'CRITICAL':
        return 'bg-red-100 text-red-800';
      case 'HIGH':
        return 'bg-orange-100 text-orange-800';
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-800';
      case 'LOW':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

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
        <h1 className="text-2xl font-bold text-gray-900">My Matches</h1>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
        >
          {refreshing ? 'Refreshing...' : 'Refresh Matches'}
        </button>
      </div>

      {matchList.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No matches yet.</p>
          <p className="text-sm text-gray-400 mt-2">
            Complete your profile and we'll find trends that match your niche.
          </p>
          <Link
            to="/profile"
            className="inline-block mt-4 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
          >
            Complete Profile
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {matchList.map(match => (
            <div key={match.id} className="bg-white shadow rounded-lg p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/trends/${match.trend.id}`}
                      className="text-lg font-medium text-primary-600 hover:text-primary-500"
                    >
                      {match.trend.displayName}
                    </Link>
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full ${getUrgencyColor(
                        match.urgencyLevel
                      )}`}
                    >
                      {match.urgencyLevel}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {match.trend.primaryPlatform} • {match.trend.status}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`score-badge ${
                      match.opportunityScore >= 70
                        ? 'score-badge-high'
                        : match.opportunityScore >= 50
                        ? 'score-badge-medium'
                        : 'score-badge-low'
                    }`}
                  >
                    {match.opportunityScore.toFixed(0)}% match
                  </span>
                </div>
              </div>

              {/* Scores */}
              <div className="mt-4 grid grid-cols-4 gap-4 text-center">
                <div>
                  <p className="text-xs text-gray-500">Relevance</p>
                  <p className="text-sm font-medium">{match.relevanceScore.toFixed(0)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Timing</p>
                  <p className="text-sm font-medium">{match.timingScore.toFixed(0)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Competition</p>
                  <p className="text-sm font-medium">{match.competitionScore.toFixed(0)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Virality</p>
                  <p className="text-sm font-medium">{match.trend.viralityScore.toFixed(0)}</p>
                </div>
              </div>

              {/* Recommendation */}
              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-900">
                  {match.recommendedAction.replace(/_/g, ' ')}
                </p>
                {match.reasoning && (
                  <p className="text-sm text-gray-600 mt-1">{match.reasoning}</p>
                )}
                {match.optimalPublishDate && (
                  <p className="text-xs text-gray-500 mt-2">
                    Optimal publish: {new Date(match.optimalPublishDate).toLocaleString()}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="mt-4 flex gap-3">
                <Link
                  to={`/trends/${match.trend.id}`}
                  className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded hover:bg-primary-700"
                >
                  View Trend
                </Link>
                <button
                  onClick={() => handleSave(match.id)}
                  className="px-3 py-1.5 border border-gray-300 text-gray-700 text-sm rounded hover:bg-gray-50"
                >
                  Save
                </button>
                <button
                  onClick={() => handleDismiss(match.id)}
                  className="px-3 py-1.5 text-red-600 text-sm hover:text-red-700"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
