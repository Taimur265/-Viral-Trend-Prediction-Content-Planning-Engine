import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FireIcon,
  SparklesIcon,
  CalendarIcon,
  BellIcon,
} from '@heroicons/react/24/outline';
import { analytics, matches, trends } from '../lib/api';

interface DashboardStats {
  activeTrends: number;
  urgentMatches: number;
  pendingPlans: number;
  unreadNotifications: number;
}

interface TrendMatch {
  id: string;
  opportunityScore: number;
  urgencyLevel: string;
  recommendedAction: string;
  trend: {
    id: string;
    displayName: string;
    viralityScore: number;
    status: string;
  };
}

interface Trend {
  id: string;
  displayName: string;
  viralityScore: number;
  status: string;
  primaryPlatform: string;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [topMatches, setTopMatches] = useState<TrendMatch[]>([]);
  const [emergingTrends, setEmergingTrends] = useState<Trend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [statsRes, matchesRes, trendsRes] = await Promise.all([
          analytics.dashboard(),
          matches.list({ limit: '5' }),
          trends.emerging(),
        ]);

        setStats(statsRes.data.stats);
        setTopMatches(matchesRes.data.matches);
        setEmergingTrends(trendsRes.data.trends);
      } catch (error) {
        console.error('Failed to fetch dashboard data', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FireIcon className="h-6 w-6 text-orange-500" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Active Trends
                  </dt>
                  <dd className="text-lg font-semibold text-gray-900">
                    {stats?.activeTrends || 0}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <SparklesIcon className="h-6 w-6 text-purple-500" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Urgent Matches
                  </dt>
                  <dd className="text-lg font-semibold text-gray-900">
                    {stats?.urgentMatches || 0}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <CalendarIcon className="h-6 w-6 text-blue-500" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Pending Plans
                  </dt>
                  <dd className="text-lg font-semibold text-gray-900">
                    {stats?.pendingPlans || 0}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <BellIcon className="h-6 w-6 text-yellow-500" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Unread Alerts
                  </dt>
                  <dd className="text-lg font-semibold text-gray-900">
                    {stats?.unreadNotifications || 0}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Matches */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Top Matches</h3>
          </div>
          <ul className="divide-y divide-gray-200">
            {topMatches.length === 0 ? (
              <li className="px-4 py-4 text-sm text-gray-500">
                No matches yet. Complete your profile to get personalized recommendations.
              </li>
            ) : (
              topMatches.map(match => (
                <li key={match.id} className="px-4 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Link
                        to={`/trends/${match.trend.id}`}
                        className="text-sm font-medium text-primary-600 hover:text-primary-500"
                      >
                        {match.trend.displayName}
                      </Link>
                      <p className="text-xs text-gray-500 mt-1">
                        {match.recommendedAction.replace('_', ' ')}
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
                        {match.opportunityScore.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
            <Link
              to="/matches"
              className="text-sm font-medium text-primary-600 hover:text-primary-500"
            >
              View all matches
            </Link>
          </div>
        </div>

        {/* Emerging Trends */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Emerging Trends</h3>
          </div>
          <ul className="divide-y divide-gray-200">
            {emergingTrends.length === 0 ? (
              <li className="px-4 py-4 text-sm text-gray-500">
                No emerging trends detected yet.
              </li>
            ) : (
              emergingTrends.slice(0, 5).map(trend => (
                <li key={trend.id} className="px-4 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Link
                        to={`/trends/${trend.id}`}
                        className="text-sm font-medium text-primary-600 hover:text-primary-500"
                      >
                        {trend.displayName}
                      </Link>
                      <p className="text-xs text-gray-500 mt-1">
                        {trend.primaryPlatform}
                      </p>
                    </div>
                    <span
                      className={`score-badge ${
                        trend.viralityScore >= 70
                          ? 'score-badge-high'
                          : trend.viralityScore >= 50
                          ? 'score-badge-medium'
                          : 'score-badge-low'
                      }`}
                    >
                      {trend.viralityScore.toFixed(0)}
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
            <Link
              to="/trends"
              className="text-sm font-medium text-primary-600 hover:text-primary-500"
            >
              View all trends
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
