import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { trends } from '../lib/api';

interface Trend {
  id: string;
  displayName: string;
  normalizedName: string;
  viralityScore: number;
  velocityScore: number;
  saturationLevel: number;
  status: string;
  lifecycle: string;
  primaryPlatform: string;
  nicheTags: string[];
  firstDetectedAt: string;
}

export default function Trends() {
  const [trendList, setTrendList] = useState<Trend[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    platform: '',
    status: '',
    minScore: '',
  });

  useEffect(() => {
    fetchTrends();
  }, [filters]);

  async function fetchTrends() {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filters.platform) params.platform = filters.platform;
      if (filters.status) params.status = filters.status;
      if (filters.minScore) params.minScore = filters.minScore;

      const response = await trends.list(params);
      setTrendList(response.data.trends);
    } catch (error) {
      console.error('Failed to fetch trends', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!search.trim()) {
      fetchTrends();
      return;
    }

    setLoading(true);
    try {
      const response = await trends.search(search);
      setTrendList(response.data.trends);
    } catch (error) {
      console.error('Search failed', error);
    } finally {
      setLoading(false);
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'EMERGING':
        return 'bg-green-100 text-green-800';
      case 'RISING':
        return 'bg-blue-100 text-blue-800';
      case 'PEAKING':
        return 'bg-yellow-100 text-yellow-800';
      case 'DECLINING':
        return 'bg-orange-100 text-orange-800';
      case 'DEAD':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Trends</h1>
      </div>

      {/* Search and Filters */}
      <div className="bg-white shadow rounded-lg p-4">
        <form onSubmit={handleSearch} className="flex gap-4 mb-4">
          <div className="flex-1 relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search trends..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <select
            value={filters.platform}
            onChange={e => setFilters({ ...filters, platform: e.target.value })}
            className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="">All Platforms</option>
            <option value="YOUTUBE">YouTube</option>
            <option value="TIKTOK">TikTok</option>
            <option value="TWITTER">Twitter</option>
            <option value="INSTAGRAM">Instagram</option>
            <option value="MULTI_PLATFORM">Multi-Platform</option>
          </select>

          <select
            value={filters.status}
            onChange={e => setFilters({ ...filters, status: e.target.value })}
            className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="">All Status</option>
            <option value="EMERGING">Emerging</option>
            <option value="RISING">Rising</option>
            <option value="PEAKING">Peaking</option>
            <option value="DECLINING">Declining</option>
          </select>

          <select
            value={filters.minScore}
            onChange={e => setFilters({ ...filters, minScore: e.target.value })}
            className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="">Any Score</option>
            <option value="80">80+</option>
            <option value="60">60+</option>
            <option value="40">40+</option>
          </select>
        </div>
      </div>

      {/* Trends Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
        </div>
      ) : trendList.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No trends found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {trendList.map(trend => (
            <Link
              key={trend.id}
              to={`/trends/${trend.id}`}
              className="trend-card"
            >
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-medium text-gray-900 truncate flex-1">
                  {trend.displayName}
                </h3>
                <span
                  className={`ml-2 px-2 py-1 text-xs rounded-full ${getStatusColor(
                    trend.status
                  )}`}
                >
                  {trend.status}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Virality</span>
                  <span className="font-medium">{trend.viralityScore.toFixed(0)}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-primary-600 h-2 rounded-full"
                    style={{ width: `${trend.viralityScore}%` }}
                  />
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Velocity</span>
                  <span className="font-medium">{trend.velocityScore.toFixed(0)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Saturation</span>
                  <span className="font-medium">{trend.saturationLevel.toFixed(0)}%</span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{trend.primaryPlatform}</span>
                  <span>{new Date(trend.firstDetectedAt).toLocaleDateString()}</span>
                </div>
              </div>

              {trend.nicheTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {trend.nicheTags.slice(0, 3).map(tag => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
