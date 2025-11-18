import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ideas } from '../lib/api';

interface SavedIdea {
  id: string;
  notes?: string;
  savedAt: string;
  idea: {
    id: string;
    title: string;
    format: string;
    angle: string;
    description: string;
    productionEffort: string;
    estimatedHours?: number;
    suggestedHashtags: string[];
    trend: {
      id: string;
      displayName: string;
    };
  };
}

export default function Ideas() {
  const [savedIdeas, setSavedIdeas] = useState<SavedIdea[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSavedIdeas();
  }, []);

  async function fetchSavedIdeas() {
    setLoading(true);
    try {
      const response = await ideas.saved();
      setSavedIdeas(response.data.savedIdeas);
    } catch (error) {
      console.error('Failed to fetch saved ideas', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(id: string) {
    try {
      await ideas.removeSaved(id);
      setSavedIdeas(prev => prev.filter(s => s.id !== id));
      toast.success('Idea removed');
    } catch (error) {
      toast.error('Failed to remove idea');
    }
  }

  async function handleCreatePlan(ideaId: string) {
    try {
      await ideas.toPlan(ideaId, {});
      toast.success('Content plan created!');
    } catch (error) {
      toast.error('Failed to create plan');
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
      <h1 className="text-2xl font-bold text-gray-900">Saved Ideas</h1>

      {savedIdeas.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No saved ideas yet.</p>
          <p className="text-sm text-gray-400 mt-2">
            Generate ideas from trends and save them for later.
          </p>
          <Link
            to="/trends"
            className="inline-block mt-4 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
          >
            Browse Trends
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedIdeas.map(saved => (
            <div key={saved.id} className="bg-white shadow rounded-lg p-6">
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-medium text-gray-900">{saved.idea.title}</h3>
                <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded">
                  {saved.idea.format.replace(/_/g, ' ')}
                </span>
              </div>

              <p className="text-sm text-gray-600">{saved.idea.description}</p>

              <div className="mt-3 text-sm">
                <p className="text-gray-500">
                  Trend:{' '}
                  <Link
                    to={`/trends/${saved.idea.trend.id}`}
                    className="text-primary-600 hover:text-primary-500"
                  >
                    {saved.idea.trend.displayName}
                  </Link>
                </p>
                <p className="text-gray-500">Angle: {saved.idea.angle}</p>
                <p className="text-gray-500">
                  Effort: {saved.idea.productionEffort}
                  {saved.idea.estimatedHours && ` (~${saved.idea.estimatedHours}h)`}
                </p>
              </div>

              {saved.idea.suggestedHashtags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {saved.idea.suggestedHashtags.slice(0, 5).map(tag => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {saved.notes && (
                <p className="mt-3 text-sm text-gray-500 italic">
                  Note: {saved.notes}
                </p>
              )}

              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => handleCreatePlan(saved.idea.id)}
                  className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded hover:bg-primary-700"
                >
                  Create Plan
                </button>
                <button
                  onClick={() => handleRemove(saved.id)}
                  className="px-3 py-1.5 text-red-600 text-sm hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
