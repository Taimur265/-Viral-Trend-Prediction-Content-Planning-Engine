import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { trends, ideas } from '../lib/api';

interface Trend {
  id: string;
  displayName: string;
  description?: string;
  viralityScore: number;
  velocityScore: number;
  saturationLevel: number;
  longevityScore: number;
  status: string;
  lifecycle: string;
  primaryPlatform: string;
  platforms: string[];
  nicheTags: string[];
  category?: string;
  totalEngagement: number;
  growthRate: number;
  firstDetectedAt: string;
  predictedPeakDate?: string;
  predictedEndDate?: string;
  thumbnailUrl?: string;
  exampleUrls: string[];
}

interface GeneratedIdea {
  id: string;
  title: string;
  format: string;
  angle: string;
  description: string;
  productionEffort: string;
}

export default function TrendDetail() {
  const { id } = useParams<{ id: string }>();
  const [trend, setTrend] = useState<Trend | null>(null);
  const [trendIdeas, setTrendIdeas] = useState<GeneratedIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchTrend();
  }, [id]);

  async function fetchTrend() {
    if (!id) return;
    setLoading(true);
    try {
      const [trendRes, ideasRes] = await Promise.all([
        trends.get(id),
        ideas.forTrend(id),
      ]);
      setTrend(trendRes.data.trend);
      setTrendIdeas(ideasRes.data.ideas);
    } catch (error) {
      console.error('Failed to fetch trend', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateIdeas() {
    if (!id) return;
    setGenerating(true);
    try {
      const response = await ideas.generate(id, 5);
      setTrendIdeas(response.data.ideas);
      toast.success('Ideas generated!');
    } catch (error) {
      toast.error('Failed to generate ideas');
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (!trend) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Trend not found</p>
        <Link to="/trends" className="text-primary-600 hover:text-primary-500">
          Back to trends
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/trends" className="text-sm text-gray-500 hover:text-gray-700">
            &larr; Back to trends
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            {trend.displayName}
          </h1>
        </div>
        <button
          onClick={handleGenerateIdeas}
          disabled={generating}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
        >
          {generating ? 'Generating...' : 'Generate Ideas'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Scores */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Scores</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Virality</p>
                <div className="flex items-center mt-1">
                  <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                    <div
                      className="bg-primary-600 h-2 rounded-full"
                      style={{ width: `${trend.viralityScore}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{trend.viralityScore.toFixed(0)}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Velocity</p>
                <div className="flex items-center mt-1">
                  <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                    <div
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: `${trend.velocityScore}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{trend.velocityScore.toFixed(0)}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Saturation</p>
                <div className="flex items-center mt-1">
                  <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                    <div
                      className="bg-yellow-500 h-2 rounded-full"
                      style={{ width: `${trend.saturationLevel}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{trend.saturationLevel.toFixed(0)}%</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Longevity</p>
                <div className="flex items-center mt-1">
                  <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${trend.longevityScore}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{trend.longevityScore.toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Generated Ideas */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              Content Ideas
            </h2>
            {trendIdeas.length === 0 ? (
              <p className="text-gray-500 text-sm">
                No ideas generated yet. Click "Generate Ideas" to get AI-powered content suggestions.
              </p>
            ) : (
              <div className="space-y-4">
                {trendIdeas.map(idea => (
                  <div key={idea.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <h3 className="font-medium text-gray-900">{idea.title}</h3>
                      <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded">
                        {idea.format.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">{idea.description}</p>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-gray-500">Angle: {idea.angle}</span>
                      <span className="text-gray-500">
                        Effort: {idea.productionEffort}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Details */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Details</h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-gray-500">Status</dt>
                <dd className="text-sm font-medium text-gray-900">{trend.status}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Lifecycle</dt>
                <dd className="text-sm font-medium text-gray-900">{trend.lifecycle}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Platform</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {trend.primaryPlatform}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Category</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {trend.category || 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Engagement</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {trend.totalEngagement.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">First Detected</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {new Date(trend.firstDetectedAt).toLocaleString()}
                </dd>
              </div>
              {trend.predictedPeakDate && (
                <div>
                  <dt className="text-sm text-gray-500">Predicted Peak</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {new Date(trend.predictedPeakDate).toLocaleString()}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Tags */}
          {trend.nicheTags.length > 0 && (
            <div className="bg-white shadow rounded-lg p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Tags</h2>
              <div className="flex flex-wrap gap-2">
                {trend.nicheTags.map(tag => (
                  <span
                    key={tag}
                    className="px-2 py-1 bg-gray-100 text-gray-600 text-sm rounded"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
