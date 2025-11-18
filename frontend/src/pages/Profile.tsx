import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { profile } from '../lib/api';

interface CreatorProfile {
  primaryPlatform: string;
  channelUrl?: string;
  channelName?: string;
  primaryNiches: string[];
  secondaryNiches: string[];
  contentFormats: string[];
  productionLevel: string;
  averageProductionDays: number;
  blacklistedTopics: string[];
  preferredTrendAge: number;
  minimumViralityScore: number;
}

const PLATFORMS = [
  'YOUTUBE',
  'TIKTOK',
  'INSTAGRAM',
  'TWITTER',
  'TWITCH',
  'MULTI_PLATFORM',
];

const NICHES = [
  'gaming',
  'tech',
  'beauty',
  'fitness',
  'food',
  'music',
  'comedy',
  'education',
  'business',
  'lifestyle',
  'sports',
  'news',
  'entertainment',
];

const FORMATS = [
  'LONG_FORM_VIDEO',
  'SHORT_FORM_VIDEO',
  'LIVESTREAM',
  'PODCAST',
  'BLOG_POST',
  'SOCIAL_POST',
];

export default function Profile() {
  const [profileData, setProfileData] = useState<CreatorProfile>({
    primaryPlatform: 'YOUTUBE',
    primaryNiches: [],
    secondaryNiches: [],
    contentFormats: [],
    productionLevel: 'MEDIUM',
    averageProductionDays: 3,
    blacklistedTopics: [],
    preferredTrendAge: 24,
    minimumViralityScore: 50,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [blacklistInput, setBlacklistInput] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    setLoading(true);
    try {
      const response = await profile.get();
      if (response.data.profile) {
        setProfileData(response.data.profile);
      }
    } catch (error) {
      // Profile might not exist yet
      console.log('No profile found');
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await profile.update(profileData);
      toast.success('Profile saved');
    } catch (error) {
      toast.error('Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  function toggleNiche(niche: string, type: 'primary' | 'secondary') {
    const key = type === 'primary' ? 'primaryNiches' : 'secondaryNiches';
    setProfileData(prev => ({
      ...prev,
      [key]: prev[key].includes(niche)
        ? prev[key].filter(n => n !== niche)
        : [...prev[key], niche],
    }));
  }

  function toggleFormat(format: string) {
    setProfileData(prev => ({
      ...prev,
      contentFormats: prev.contentFormats.includes(format)
        ? prev.contentFormats.filter(f => f !== format)
        : [...prev.contentFormats, format],
    }));
  }

  function addBlacklistTopic() {
    if (!blacklistInput.trim()) return;
    setProfileData(prev => ({
      ...prev,
      blacklistedTopics: [...prev.blacklistedTopics, blacklistInput.trim()],
    }));
    setBlacklistInput('');
  }

  function removeBlacklistTopic(topic: string) {
    setProfileData(prev => ({
      ...prev,
      blacklistedTopics: prev.blacklistedTopics.filter(t => t !== topic),
    }));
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
      <h1 className="text-2xl font-bold text-gray-900">Creator Profile</h1>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Platform */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Platform</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Primary Platform
            </label>
            <select
              value={profileData.primaryPlatform}
              onChange={e =>
                setProfileData({ ...profileData, primaryPlatform: e.target.value })
              }
              className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            >
              {PLATFORMS.map(p => (
                <option key={p} value={p}>
                  {p.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Channel URL
            </label>
            <input
              type="url"
              value={profileData.channelUrl || ''}
              onChange={e =>
                setProfileData({ ...profileData, channelUrl: e.target.value })
              }
              className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              placeholder="https://youtube.com/@yourchannel"
            />
          </div>
        </div>

        {/* Niches */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Niches</h2>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Primary Niches
            </label>
            <div className="flex flex-wrap gap-2">
              {NICHES.map(niche => (
                <button
                  key={niche}
                  type="button"
                  onClick={() => toggleNiche(niche, 'primary')}
                  className={`px-3 py-1 text-sm rounded-full ${
                    profileData.primaryNiches.includes(niche)
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {niche}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Secondary Niches
            </label>
            <div className="flex flex-wrap gap-2">
              {NICHES.map(niche => (
                <button
                  key={niche}
                  type="button"
                  onClick={() => toggleNiche(niche, 'secondary')}
                  className={`px-3 py-1 text-sm rounded-full ${
                    profileData.secondaryNiches.includes(niche)
                      ? 'bg-primary-400 text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {niche}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Content Formats */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Content Formats
          </h2>
          <div className="flex flex-wrap gap-2">
            {FORMATS.map(format => (
              <button
                key={format}
                type="button"
                onClick={() => toggleFormat(format)}
                className={`px-3 py-1 text-sm rounded-full ${
                  profileData.contentFormats.includes(format)
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-700'
                }`}
              >
                {format.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Production */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Production</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Production Level
              </label>
              <select
                value={profileData.productionLevel}
                onChange={e =>
                  setProfileData({
                    ...profileData,
                    productionLevel: e.target.value,
                  })
                }
                className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="PREMIUM">Premium</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Avg Production Days
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={profileData.averageProductionDays}
                onChange={e =>
                  setProfileData({
                    ...profileData,
                    averageProductionDays: parseInt(e.target.value),
                  })
                }
                className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Preferences */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Preferences</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Preferred Trend Age (hours)
              </label>
              <input
                type="number"
                min="1"
                max="168"
                value={profileData.preferredTrendAge}
                onChange={e =>
                  setProfileData({
                    ...profileData,
                    preferredTrendAge: parseInt(e.target.value),
                  })
                }
                className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Min Virality Score
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={profileData.minimumViralityScore}
                onChange={e =>
                  setProfileData({
                    ...profileData,
                    minimumViralityScore: parseInt(e.target.value),
                  })
                }
                className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Blacklist */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Blacklisted Topics
          </h2>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={blacklistInput}
              onChange={e => setBlacklistInput(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), addBlacklistTopic())}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              placeholder="Enter topic to blacklist"
            />
            <button
              type="button"
              onClick={addBlacklistTopic}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {profileData.blacklistedTopics.map(topic => (
              <span
                key={topic}
                className="inline-flex items-center px-3 py-1 bg-red-100 text-red-800 text-sm rounded-full"
              >
                {topic}
                <button
                  type="button"
                  onClick={() => removeBlacklistTopic(topic)}
                  className="ml-2 text-red-600 hover:text-red-800"
                >
                  &times;
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
