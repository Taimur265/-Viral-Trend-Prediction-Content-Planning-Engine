import { useEffect, useState } from 'react';
import { analytics } from '../lib/api';

interface HitMissReport {
  report: Array<{
    contentTitle: string;
    trendName?: string;
    predictedViews?: number;
    actualViews?: number;
    accuracy?: string;
    timingRating?: string;
    performanceRating?: string;
    learnings?: string;
  }>;
  summary: {
    totalContent: number;
    exceeded: number;
    met: number;
    below: number;
    missed: number;
  };
}

interface Comparison {
  trendBased: { count: number; avgViews: number };
  nonTrendBased: { count: number; avgViews: number };
  improvement?: string;
}

export default function Analytics() {
  const [hitMiss, setHitMiss] = useState<HitMissReport | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  async function fetchAnalytics() {
    setLoading(true);
    try {
      const [hitMissRes, compareRes] = await Promise.all([
        analytics.hitMiss(),
        analytics.compare(),
      ]);
      setHitMiss(hitMissRes.data);
      setComparison(compareRes.data);
    } catch (error) {
      console.error('Failed to fetch analytics', error);
    } finally {
      setLoading(false);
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
      <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>

      {/* Summary Cards */}
      {hitMiss && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-white shadow rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-gray-900">
              {hitMiss.summary.totalContent}
            </p>
            <p className="text-sm text-gray-500">Total Content</p>
          </div>
          <div className="bg-white shadow rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-green-600">
              {hitMiss.summary.exceeded}
            </p>
            <p className="text-sm text-gray-500">Exceeded</p>
          </div>
          <div className="bg-white shadow rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">
              {hitMiss.summary.met}
            </p>
            <p className="text-sm text-gray-500">Met</p>
          </div>
          <div className="bg-white shadow rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-yellow-600">
              {hitMiss.summary.below}
            </p>
            <p className="text-sm text-gray-500">Below</p>
          </div>
          <div className="bg-white shadow rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-red-600">
              {hitMiss.summary.missed}
            </p>
            <p className="text-sm text-gray-500">Missed</p>
          </div>
        </div>
      )}

      {/* Comparison */}
      {comparison && (
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Trend-Based vs Non-Trend Content
          </h2>
          <div className="grid grid-cols-2 gap-6">
            <div className="text-center">
              <p className="text-sm text-gray-500">Trend-Based</p>
              <p className="text-2xl font-bold text-primary-600">
                {comparison.trendBased.avgViews.toLocaleString()}
              </p>
              <p className="text-xs text-gray-400">
                avg views ({comparison.trendBased.count} items)
              </p>
            </div>
            <div className="text-center">
              <p className="text-sm text-gray-500">Non-Trend</p>
              <p className="text-2xl font-bold text-gray-600">
                {comparison.nonTrendBased.avgViews.toLocaleString()}
              </p>
              <p className="text-xs text-gray-400">
                avg views ({comparison.nonTrendBased.count} items)
              </p>
            </div>
          </div>
          {comparison.improvement && (
            <p className="text-center mt-4 text-sm">
              Trend-based content performs{' '}
              <span className="font-bold text-green-600">
                {comparison.improvement}%
              </span>{' '}
              better
            </p>
          )}
        </div>
      )}

      {/* Performance Table */}
      {hitMiss && hitMiss.report.length > 0 && (
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">
              Performance History
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Content
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Trend
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Predicted
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Actual
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Timing
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Rating
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {hitMiss.report.map((item, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {item.contentTitle}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.trendName || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.predictedViews?.toLocaleString() || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.actualViews?.toLocaleString() || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.timingRating || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {item.performanceRating && (
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${
                            item.performanceRating === 'EXCEEDED'
                              ? 'bg-green-100 text-green-800'
                              : item.performanceRating === 'MET'
                              ? 'bg-blue-100 text-blue-800'
                              : item.performanceRating === 'BELOW'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {item.performanceRating}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(!hitMiss || hitMiss.report.length === 0) && (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No performance data yet.</p>
          <p className="text-sm text-gray-400 mt-2">
            Publish content and track its performance to see analytics.
          </p>
        </div>
      )}
    </div>
  );
}
