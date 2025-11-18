import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '../lib/prisma';
import {
  ProcessedTrend,
  CreatorProfile,
  ContentFormat,
  ProductionLevel,
} from '@prisma/client';
import { config } from '../config';
import { logger } from '../utils/logger';

interface GeneratedIdeaInput {
  title: string;
  format: ContentFormat;
  angle: string;
  description: string;
  scriptOutline: object;
  talkingPoints: string[];
  hookIdeas: string[];
  thumbnailConcept: string;
  thumbnailElements: string[];
  suggestedTitles: string[];
  suggestedHashtags: string[];
  suggestedKeywords: string[];
  estimatedDuration: number;
  productionEffort: ProductionLevel;
  estimatedHours: number;
  requiredResources: string[];
  targetAudience: string;
  contentWarnings: string[];
}

export class IdeaGenerator {
  private anthropic: Anthropic | null;

  constructor() {
    this.anthropic = config.anthropicApiKey
      ? new Anthropic({ apiKey: config.anthropicApiKey })
      : null;
  }

  async generateIdeasForTrend(
    trendId: string,
    profileId?: string,
    count: number = 5
  ): Promise<string[]> {
    const trend = await prisma.processedTrend.findUnique({
      where: { id: trendId },
    });

    if (!trend) {
      throw new Error(`Trend not found: ${trendId}`);
    }

    const profile = profileId
      ? await prisma.creatorProfile.findUnique({ where: { id: profileId } })
      : null;

    const ideas = await this.generateWithClaude(trend, profile, count);
    const savedIds: string[] = [];

    for (const idea of ideas) {
      try {
        const saved = await prisma.generatedIdea.create({
          data: {
            trendId,
            title: idea.title,
            format: idea.format,
            angle: idea.angle,
            description: idea.description,
            scriptOutline: idea.scriptOutline,
            talkingPoints: idea.talkingPoints,
            hookIdeas: idea.hookIdeas,
            thumbnailConcept: idea.thumbnailConcept,
            thumbnailElements: idea.thumbnailElements,
            suggestedTitles: idea.suggestedTitles,
            suggestedHashtags: idea.suggestedHashtags,
            suggestedKeywords: idea.suggestedKeywords,
            estimatedDuration: idea.estimatedDuration,
            productionEffort: idea.productionEffort,
            estimatedHours: idea.estimatedHours,
            requiredResources: idea.requiredResources,
            targetAudience: idea.targetAudience,
            contentWarnings: idea.contentWarnings,
          },
        });
        savedIds.push(saved.id);
      } catch (error) {
        logger.error('Failed to save generated idea', { error });
      }
    }

    return savedIds;
  }

  private async generateWithClaude(
    trend: ProcessedTrend,
    profile: CreatorProfile | null,
    count: number
  ): Promise<GeneratedIdeaInput[]> {
    if (!this.anthropic) {
      logger.warn('Anthropic API key not configured, generating placeholder ideas');
      return this.generatePlaceholderIdeas(trend, profile, count);
    }

    const prompt = this.buildPrompt(trend, profile, count);

    try {
      const response = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Unexpected response type');
      }

      return this.parseResponse(content.text, trend);
    } catch (error) {
      logger.error('Claude API call failed', { error });
      return this.generatePlaceholderIdeas(trend, profile, count);
    }
  }

  private buildPrompt(
    trend: ProcessedTrend,
    profile: CreatorProfile | null,
    count: number
  ): string {
    const profileContext = profile
      ? `
Creator Profile:
- Primary niches: ${profile.primaryNiches.join(', ')}
- Content formats: ${profile.contentFormats.join(', ')}
- Production level: ${profile.productionLevel}
- Average production time: ${profile.averageProductionDays} days
`
      : '';

    return `Generate ${count} unique content ideas for a trending topic.

Trend Information:
- Name: ${trend.displayName}
- Niches: ${trend.nicheTags.join(', ')}
- Platforms: ${trend.platforms.join(', ')}
- Status: ${trend.status}
- Virality Score: ${trend.viralityScore}
- Category: ${trend.category || 'General'}

${profileContext}

For each idea, provide:
1. Title (catchy, SEO-friendly)
2. Format (LONG_FORM_VIDEO, SHORT_FORM_VIDEO, LIVESTREAM, PODCAST, or BLOG_POST)
3. Angle (unique perspective or approach)
4. Description (2-3 sentences about the content)
5. Script outline (key sections/beats)
6. 3-5 talking points
7. 2-3 hook ideas for the opening
8. Thumbnail concept and key elements
9. 3 alternative titles
10. 5-10 relevant hashtags
11. 5 SEO keywords
12. Estimated duration (minutes)
13. Production effort (LOW, MEDIUM, HIGH)
14. Estimated production hours
15. Required resources (equipment, props, etc.)
16. Target audience
17. Any content warnings

Return as a JSON array with the following structure:
[
  {
    "title": "...",
    "format": "LONG_FORM_VIDEO",
    "angle": "...",
    "description": "...",
    "scriptOutline": {
      "intro": "...",
      "mainPoints": ["..."],
      "conclusion": "..."
    },
    "talkingPoints": ["..."],
    "hookIdeas": ["..."],
    "thumbnailConcept": "...",
    "thumbnailElements": ["..."],
    "suggestedTitles": ["..."],
    "suggestedHashtags": ["..."],
    "suggestedKeywords": ["..."],
    "estimatedDuration": 10,
    "productionEffort": "MEDIUM",
    "estimatedHours": 5,
    "requiredResources": ["..."],
    "targetAudience": "...",
    "contentWarnings": []
  }
]

Focus on creating diverse angles that haven't been overdone. Prioritize ideas that can be produced quickly while still being high-quality and engaging.`;
  }

  private parseResponse(text: string, trend: ProcessedTrend): GeneratedIdeaInput[] {
    try {
      // Extract JSON from response
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error('No JSON array found in response');
      }

      const ideas = JSON.parse(jsonMatch[0]);

      return ideas.map((idea: Record<string, unknown>) => ({
        title: String(idea.title || `${trend.displayName} Content`),
        format: this.validateFormat(idea.format as string),
        angle: String(idea.angle || 'General coverage'),
        description: String(idea.description || ''),
        scriptOutline: (idea.scriptOutline as object) || {},
        talkingPoints: Array.isArray(idea.talkingPoints) ? idea.talkingPoints : [],
        hookIdeas: Array.isArray(idea.hookIdeas) ? idea.hookIdeas : [],
        thumbnailConcept: String(idea.thumbnailConcept || ''),
        thumbnailElements: Array.isArray(idea.thumbnailElements) ? idea.thumbnailElements : [],
        suggestedTitles: Array.isArray(idea.suggestedTitles) ? idea.suggestedTitles : [],
        suggestedHashtags: Array.isArray(idea.suggestedHashtags) ? idea.suggestedHashtags : [],
        suggestedKeywords: Array.isArray(idea.suggestedKeywords) ? idea.suggestedKeywords : [],
        estimatedDuration: Number(idea.estimatedDuration) || 10,
        productionEffort: this.validateProductionLevel(idea.productionEffort as string),
        estimatedHours: Number(idea.estimatedHours) || 5,
        requiredResources: Array.isArray(idea.requiredResources) ? idea.requiredResources : [],
        targetAudience: String(idea.targetAudience || ''),
        contentWarnings: Array.isArray(idea.contentWarnings) ? idea.contentWarnings : [],
      }));
    } catch (error) {
      logger.error('Failed to parse Claude response', { error, text });
      return [];
    }
  }

  private validateFormat(format: string): ContentFormat {
    const validFormats = [
      'LONG_FORM_VIDEO',
      'SHORT_FORM_VIDEO',
      'LIVESTREAM',
      'PODCAST',
      'BLOG_POST',
      'SOCIAL_POST',
      'STORY',
      'REEL',
    ];
    return validFormats.includes(format)
      ? (format as ContentFormat)
      : ContentFormat.LONG_FORM_VIDEO;
  }

  private validateProductionLevel(level: string): ProductionLevel {
    const validLevels = ['LOW', 'MEDIUM', 'HIGH', 'PREMIUM'];
    return validLevels.includes(level)
      ? (level as ProductionLevel)
      : ProductionLevel.MEDIUM;
  }

  private generatePlaceholderIdeas(
    trend: ProcessedTrend,
    profile: CreatorProfile | null,
    count: number
  ): GeneratedIdeaInput[] {
    const ideas: GeneratedIdeaInput[] = [];
    const formats = profile?.contentFormats || [
      ContentFormat.LONG_FORM_VIDEO,
      ContentFormat.SHORT_FORM_VIDEO,
    ];

    const angles = [
      'Deep dive analysis',
      'Quick explainer',
      'Reaction/Commentary',
      'Tutorial/How-to',
      'Comparison/Review',
    ];

    for (let i = 0; i < count; i++) {
      ideas.push({
        title: `${trend.displayName} - ${angles[i % angles.length]}`,
        format: formats[i % formats.length],
        angle: angles[i % angles.length],
        description: `Explore ${trend.displayName} from a ${angles[i % angles.length].toLowerCase()} perspective. Cover key points and provide value to viewers interested in ${trend.nicheTags[0] || 'this topic'}.`,
        scriptOutline: {
          intro: 'Hook viewers with surprising fact or question',
          mainPoints: ['Point 1', 'Point 2', 'Point 3'],
          conclusion: 'Summarize and call to action',
        },
        talkingPoints: [
          `What is ${trend.displayName}`,
          'Why it matters',
          'Key takeaways',
        ],
        hookIdeas: [
          'Open with controversial statement',
          'Start with impressive statistic',
          'Ask thought-provoking question',
        ],
        thumbnailConcept: `Bold text "${trend.displayName}" with expressive face`,
        thumbnailElements: ['Bold text', 'Bright colors', 'Face with expression'],
        suggestedTitles: [
          `${trend.displayName} Explained`,
          `Everything About ${trend.displayName}`,
          `${trend.displayName}: What You Need to Know`,
        ],
        suggestedHashtags: [
          trend.normalizedName,
          ...trend.nicheTags.slice(0, 4),
        ],
        suggestedKeywords: [
          trend.displayName,
          ...trend.nicheTags.slice(0, 4),
        ],
        estimatedDuration: i % 2 === 0 ? 10 : 1,
        productionEffort: ProductionLevel.MEDIUM,
        estimatedHours: 4,
        requiredResources: ['Camera', 'Microphone', 'Editing software'],
        targetAudience: `People interested in ${trend.nicheTags[0] || 'this topic'}`,
        contentWarnings: [],
      });
    }

    return ideas;
  }
}
