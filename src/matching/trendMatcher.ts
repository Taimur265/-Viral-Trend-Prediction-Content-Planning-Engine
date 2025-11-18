import { prisma } from '../lib/prisma';
import {
  CreatorProfile,
  ProcessedTrend,
  RecommendedAction,
  UrgencyLevel,
} from '@prisma/client';
import { logger } from '../utils/logger';
import { TrendPredictor } from '../analysis/predictor';

interface MatchScore {
  relevanceScore: number;
  opportunityScore: number;
  timingScore: number;
  competitionScore: number;
  overallScore: number;
}

interface TrendMatchResult {
  trendId: string;
  profileId: string;
  scores: MatchScore;
  recommendedAction: RecommendedAction;
  urgencyLevel: UrgencyLevel;
  optimalPublishDate: Date | null;
  reasoning: string;
}

export class TrendMatcher {
  private predictor: TrendPredictor;

  constructor() {
    this.predictor = new TrendPredictor();
  }

  async matchTrendsForProfile(profileId: string): Promise<TrendMatchResult[]> {
    const profile = await prisma.creatorProfile.findUnique({
      where: { id: profileId },
    });

    if (!profile) {
      logger.warn(`Profile not found: ${profileId}`);
      return [];
    }

    // Get active trends
    const trends = await prisma.processedTrend.findMany({
      where: {
        status: {
          in: ['EMERGING', 'RISING', 'PEAKING'],
        },
        viralityScore: {
          gte: profile.minimumViralityScore,
        },
      },
      orderBy: {
        viralityScore: 'desc',
      },
      take: 100,
    });

    const matches: TrendMatchResult[] = [];

    for (const trend of trends) {
      // Skip blacklisted topics
      if (this.isBlacklisted(trend, profile)) {
        continue;
      }

      const match = await this.calculateMatch(profile, trend);
      if (match.scores.overallScore >= 40) {
        matches.push(match);
      }
    }

    // Sort by overall score
    matches.sort((a, b) => b.scores.overallScore - a.scores.overallScore);

    return matches.slice(0, 50);
  }

  async updateMatchesForAllProfiles(): Promise<void> {
    const profiles = await prisma.creatorProfile.findMany({
      select: { id: true },
    });

    logger.info(`Updating matches for ${profiles.length} profiles`);

    for (const profile of profiles) {
      try {
        const matches = await this.matchTrendsForProfile(profile.id);

        for (const match of matches) {
          await prisma.trendMatch.upsert({
            where: {
              profileId_trendId: {
                profileId: match.profileId,
                trendId: match.trendId,
              },
            },
            create: {
              profileId: match.profileId,
              trendId: match.trendId,
              relevanceScore: match.scores.relevanceScore,
              opportunityScore: match.scores.opportunityScore,
              timingScore: match.scores.timingScore,
              competitionScore: match.scores.competitionScore,
              recommendedAction: match.recommendedAction,
              urgencyLevel: match.urgencyLevel,
              optimalPublishDate: match.optimalPublishDate,
              reasoning: match.reasoning,
            },
            update: {
              relevanceScore: match.scores.relevanceScore,
              opportunityScore: match.scores.opportunityScore,
              timingScore: match.scores.timingScore,
              competitionScore: match.scores.competitionScore,
              recommendedAction: match.recommendedAction,
              urgencyLevel: match.urgencyLevel,
              optimalPublishDate: match.optimalPublishDate,
              reasoning: match.reasoning,
            },
          });
        }
      } catch (error) {
        logger.error(`Failed to update matches for profile ${profile.id}`, { error });
      }
    }
  }

  private isBlacklisted(trend: ProcessedTrend, profile: CreatorProfile): boolean {
    const blacklist = profile.blacklistedTopics.map(t => t.toLowerCase());
    const trendTerms = [
      trend.normalizedName,
      trend.displayName.toLowerCase(),
      ...trend.nicheTags,
      ...(trend.relatedTopics || []),
    ];

    return trendTerms.some(term =>
      blacklist.some(blocked => term.includes(blocked))
    );
  }

  private async calculateMatch(
    profile: CreatorProfile,
    trend: ProcessedTrend
  ): Promise<TrendMatchResult> {
    const relevanceScore = this.calculateRelevance(profile, trend);
    const opportunityScore = this.calculateOpportunity(trend);
    const timingScore = this.calculateTiming(profile, trend);
    const competitionScore = this.calculateCompetition(trend);

    const overallScore =
      relevanceScore * 0.35 +
      opportunityScore * 0.30 +
      timingScore * 0.20 +
      competitionScore * 0.15;

    const prediction = await this.predictor.predictTrend(trend.id);
    const optimalPublishDate = prediction?.optimalContentWindow.start || null;

    const recommendedAction = this.determineAction(overallScore, timingScore, trend);
    const urgencyLevel = this.determineUrgency(timingScore, trend);
    const reasoning = this.generateReasoning(
      { relevanceScore, opportunityScore, timingScore, competitionScore, overallScore },
      trend,
      profile
    );

    return {
      trendId: trend.id,
      profileId: profile.id,
      scores: {
        relevanceScore,
        opportunityScore,
        timingScore,
        competitionScore,
        overallScore,
      },
      recommendedAction,
      urgencyLevel,
      optimalPublishDate,
      reasoning,
    };
  }

  private calculateRelevance(profile: CreatorProfile, trend: ProcessedTrend): number {
    let score = 0;

    // Primary niche match (highest weight)
    const primaryNicheMatches = profile.primaryNiches.filter(niche =>
      trend.nicheTags.includes(niche.toLowerCase())
    ).length;
    score += Math.min(50, primaryNicheMatches * 25);

    // Secondary niche match
    const secondaryNicheMatches = profile.secondaryNiches.filter(niche =>
      trend.nicheTags.includes(niche.toLowerCase())
    ).length;
    score += Math.min(20, secondaryNicheMatches * 10);

    // Platform match
    if (
      trend.platforms.includes(profile.primaryPlatform) ||
      profile.primaryPlatform === 'MULTI_PLATFORM'
    ) {
      score += 20;
    }

    // Content format compatibility
    const formatCompatibility = this.checkFormatCompatibility(profile, trend);
    score += formatCompatibility * 10;

    return Math.min(100, score);
  }

  private calculateOpportunity(trend: ProcessedTrend): number {
    // Higher virality + lower saturation = better opportunity
    const viralityComponent = trend.viralityScore * 0.5;
    const saturationComponent = (100 - trend.saturationLevel) * 0.3;
    const longevityComponent = trend.longevityScore * 0.2;

    return viralityComponent + saturationComponent + longevityComponent;
  }

  private calculateTiming(profile: CreatorProfile, trend: ProcessedTrend): number {
    const trendAgeHours =
      (Date.now() - trend.firstDetectedAt.getTime()) / (1000 * 60 * 60);

    // Check if trend is within creator's preferred age
    if (trendAgeHours <= profile.preferredTrendAge) {
      // Perfect timing
      return 100 - (trendAgeHours / profile.preferredTrendAge) * 20;
    } else if (trendAgeHours <= profile.preferredTrendAge * 2) {
      // Acceptable timing
      return 60 - ((trendAgeHours - profile.preferredTrendAge) / profile.preferredTrendAge) * 30;
    } else {
      // Late
      return Math.max(10, 30 - trendAgeHours / 10);
    }
  }

  private calculateCompetition(trend: ProcessedTrend): number {
    // Lower saturation = better score
    const saturationScore = 100 - trend.saturationLevel;

    // Lifecycle stage affects competition
    let lifecycleBonus = 0;
    switch (trend.lifecycle) {
      case 'EARLY':
        lifecycleBonus = 30;
        break;
      case 'GROWING':
        lifecycleBonus = 20;
        break;
      case 'MAINSTREAM':
        lifecycleBonus = 0;
        break;
      case 'SATURATED':
        lifecycleBonus = -20;
        break;
      case 'FADING':
        lifecycleBonus = -10;
        break;
    }

    return Math.max(0, Math.min(100, saturationScore + lifecycleBonus));
  }

  private checkFormatCompatibility(
    profile: CreatorProfile,
    trend: ProcessedTrend
  ): number {
    // Map trend types to suitable formats
    const formatMap: Record<string, string[]> = {
      HASHTAG: ['SHORT_FORM_VIDEO', 'SOCIAL_POST', 'REEL'],
      SOUND: ['SHORT_FORM_VIDEO', 'REEL'],
      EFFECT: ['SHORT_FORM_VIDEO', 'REEL'],
      TOPIC: ['LONG_FORM_VIDEO', 'PODCAST', 'BLOG_POST'],
      VIDEO: ['LONG_FORM_VIDEO', 'SHORT_FORM_VIDEO'],
      CHALLENGE: ['SHORT_FORM_VIDEO', 'LIVESTREAM'],
      NEWS: ['LONG_FORM_VIDEO', 'LIVESTREAM', 'PODCAST'],
      KEYWORD: ['LONG_FORM_VIDEO', 'BLOG_POST', 'SOCIAL_POST'],
    };

    // Check if profile's formats match trend's suitable formats
    // Note: This is simplified - would need trend type info in ProcessedTrend
    const suitableFormats = formatMap['TOPIC'] || [];
    const matchingFormats = profile.contentFormats.filter(format =>
      suitableFormats.includes(format)
    );

    return Math.min(1, matchingFormats.length / 2);
  }

  private determineAction(
    overallScore: number,
    timingScore: number,
    trend: ProcessedTrend
  ): RecommendedAction {
    if (overallScore >= 80 && timingScore >= 70) {
      return RecommendedAction.CREATE_NOW;
    } else if (overallScore >= 60) {
      return RecommendedAction.PLAN_CONTENT;
    } else if (overallScore >= 40 && trend.lifecycle === 'EARLY') {
      return RecommendedAction.MONITOR;
    } else {
      return RecommendedAction.SKIP;
    }
  }

  private determineUrgency(timingScore: number, trend: ProcessedTrend): UrgencyLevel {
    if (timingScore >= 90 && trend.status === 'EMERGING') {
      return UrgencyLevel.CRITICAL;
    } else if (timingScore >= 70) {
      return UrgencyLevel.HIGH;
    } else if (timingScore >= 50) {
      return UrgencyLevel.MEDIUM;
    } else {
      return UrgencyLevel.LOW;
    }
  }

  private generateReasoning(
    scores: MatchScore,
    trend: ProcessedTrend,
    profile: CreatorProfile
  ): string {
    const parts: string[] = [];

    // Relevance reasoning
    const matchingNiches = profile.primaryNiches.filter(n =>
      trend.nicheTags.includes(n.toLowerCase())
    );
    if (matchingNiches.length > 0) {
      parts.push(`Matches your ${matchingNiches.join(', ')} niche`);
    }

    // Timing reasoning
    if (scores.timingScore >= 80) {
      parts.push('Early opportunity - low competition');
    } else if (scores.timingScore >= 60) {
      parts.push('Good timing window');
    } else {
      parts.push('Trend is maturing');
    }

    // Competition reasoning
    if (scores.competitionScore >= 70) {
      parts.push('Low competition');
    } else if (scores.competitionScore <= 40) {
      parts.push('High competition');
    }

    // Virality reasoning
    if (trend.viralityScore >= 80) {
      parts.push('High viral potential');
    }

    return parts.join('. ') + '.';
  }
}
