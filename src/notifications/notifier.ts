import nodemailer from 'nodemailer';
import Pusher from 'pusher';
import { prisma } from '../lib/prisma';
import {
  DeliveryChannel,
  NotificationType,
  TrendMatch,
  ProcessedTrend,
  AlertRule,
  User,
} from '@prisma/client';
import { config } from '../config';
import { logger } from '../utils/logger';

interface NotificationPayload {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  channels: DeliveryChannel[];
}

export class NotificationService {
  private transporter: nodemailer.Transporter | null = null;
  private pusher: Pusher | null = null;

  constructor() {
    this.initializeServices();
  }

  private initializeServices(): void {
    // Email transporter
    if (config.smtp.host && config.smtp.user) {
      this.transporter = nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.port === 465,
        auth: {
          user: config.smtp.user,
          pass: config.smtp.pass,
        },
      });
    }

    // Pusher for real-time
    if (config.pusher.appId && config.pusher.key && config.pusher.secret) {
      this.pusher = new Pusher({
        appId: config.pusher.appId,
        key: config.pusher.key,
        secret: config.pusher.secret,
        cluster: config.pusher.cluster || 'us2',
        useTLS: true,
      });
    }
  }

  async sendNotification(payload: NotificationPayload): Promise<void> {
    // Save notification to database
    const notification = await prisma.notification.create({
      data: {
        userId: payload.userId,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        data: payload.data || {},
        channels: payload.channels,
        deliveryStatus: {},
      },
    });

    const deliveryStatus: Record<string, string> = {};

    // Send through each channel
    for (const channel of payload.channels) {
      try {
        switch (channel) {
          case DeliveryChannel.EMAIL:
            await this.sendEmail(payload);
            deliveryStatus[channel] = 'sent';
            break;
          case DeliveryChannel.PUSH:
          case DeliveryChannel.IN_APP:
            await this.sendPush(payload);
            deliveryStatus[channel] = 'sent';
            break;
          case DeliveryChannel.SLACK:
            await this.sendSlack(payload);
            deliveryStatus[channel] = 'sent';
            break;
          case DeliveryChannel.DISCORD:
            await this.sendDiscord(payload);
            deliveryStatus[channel] = 'sent';
            break;
          default:
            deliveryStatus[channel] = 'unsupported';
        }
      } catch (error) {
        logger.error(`Failed to send ${channel} notification`, { error });
        deliveryStatus[channel] = 'failed';
      }
    }

    // Update delivery status
    await prisma.notification.update({
      where: { id: notification.id },
      data: { deliveryStatus },
    });
  }

  private async sendEmail(payload: NotificationPayload): Promise<void> {
    if (!this.transporter) {
      logger.warn('Email transporter not configured');
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { email: true, name: true },
    });

    if (!user) return;

    await this.transporter.sendMail({
      from: config.smtp.from,
      to: user.email,
      subject: payload.title,
      html: this.buildEmailTemplate(payload, user.name),
    });
  }

  private buildEmailTemplate(payload: NotificationPayload, userName: string): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #4F46E5; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
            .content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
            .button { background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>${payload.title}</h1>
            </div>
            <div class="content">
              <p>Hi ${userName},</p>
              <p>${payload.message}</p>
              ${payload.data ? `<pre>${JSON.stringify(payload.data, null, 2)}</pre>` : ''}
              <p>
                <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard" class="button">
                  View Dashboard
                </a>
              </p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private async sendPush(payload: NotificationPayload): Promise<void> {
    if (!this.pusher) {
      logger.warn('Pusher not configured');
      return;
    }

    await this.pusher.trigger(`user-${payload.userId}`, 'notification', {
      type: payload.type,
      title: payload.title,
      message: payload.message,
      data: payload.data,
      timestamp: new Date().toISOString(),
    });
  }

  private async sendSlack(_payload: NotificationPayload): Promise<void> {
    // Implement Slack webhook integration
    logger.info('Slack notification placeholder');
  }

  private async sendDiscord(_payload: NotificationPayload): Promise<void> {
    // Implement Discord webhook integration
    logger.info('Discord notification placeholder');
  }

  async processTrendAlerts(): Promise<void> {
    // Get all active alert rules
    const alertRules = await prisma.alertRule.findMany({
      where: {
        isActive: true,
      },
      include: {
        user: true,
      },
    });

    for (const rule of alertRules) {
      try {
        await this.processRuleAlerts(rule);
      } catch (error) {
        logger.error(`Failed to process alerts for rule ${rule.id}`, { error });
      }
    }
  }

  private async processRuleAlerts(
    rule: AlertRule & { user: User }
  ): Promise<void> {
    // Check daily limit
    if (rule.alertsSentToday >= rule.maxAlertsPerDay) {
      return;
    }

    // Get matching trends
    const matches = await prisma.trendMatch.findMany({
      where: {
        profile: {
          userId: rule.userId,
        },
        relevanceScore: { gte: rule.minRelevanceScore },
        alertSentAt: null,
        trend: {
          viralityScore: { gte: rule.minViralityScore },
          status: {
            in: rule.trendStatuses.length > 0
              ? rule.trendStatuses
              : ['EMERGING', 'RISING'],
          },
          ...(rule.platforms.length > 0
            ? { primaryPlatform: { in: rule.platforms } }
            : {}),
          ...(rule.nicheTags.length > 0
            ? { nicheTags: { hasSome: rule.nicheTags } }
            : {}),
        },
      },
      include: {
        trend: true,
      },
      orderBy: {
        opportunityScore: 'desc',
      },
      take: rule.maxAlertsPerDay - rule.alertsSentToday,
    });

    for (const match of matches) {
      await this.sendTrendAlert(rule, match as TrendMatch & { trend: ProcessedTrend });

      // Mark as sent
      await prisma.trendMatch.update({
        where: { id: match.id },
        data: { alertSentAt: new Date() },
      });

      // Increment counter
      await prisma.alertRule.update({
        where: { id: rule.id },
        data: {
          alertsSentToday: { increment: 1 },
          lastAlertSentAt: new Date(),
        },
      });

      // Update user's monthly usage
      await prisma.user.update({
        where: { id: rule.userId },
        data: {
          alertsUsedThisMonth: { increment: 1 },
        },
      });
    }
  }

  private async sendTrendAlert(
    rule: AlertRule,
    match: TrendMatch & { trend: ProcessedTrend }
  ): Promise<void> {
    const title = `Trend Alert: ${match.trend.displayName}`;
    const message = `
New trending opportunity detected!

${match.trend.displayName}
- Virality Score: ${match.trend.viralityScore.toFixed(0)}
- Relevance: ${match.relevanceScore.toFixed(0)}%
- Opportunity: ${match.opportunityScore.toFixed(0)}%
- Recommended Action: ${match.recommendedAction}

${match.reasoning}
    `.trim();

    await this.sendNotification({
      userId: rule.userId,
      type: NotificationType.TREND_ALERT,
      title,
      message,
      data: {
        trendId: match.trend.id,
        matchId: match.id,
        trendName: match.trend.displayName,
        scores: {
          virality: match.trend.viralityScore,
          relevance: match.relevanceScore,
          opportunity: match.opportunityScore,
        },
      },
      channels: rule.deliveryChannels,
    });
  }

  async sendDailyDigest(userId: string): Promise<void> {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId },
    });

    if (!profile) return;

    const topMatches = await prisma.trendMatch.findMany({
      where: {
        profileId: profile.id,
        opportunityScore: { gte: 60 },
      },
      include: {
        trend: true,
      },
      orderBy: {
        opportunityScore: 'desc',
      },
      take: 10,
    });

    if (topMatches.length === 0) return;

    const trendsHtml = topMatches
      .map(
        m =>
          `- ${m.trend.displayName} (Score: ${m.opportunityScore.toFixed(0)})`
      )
      .join('\n');

    await this.sendNotification({
      userId,
      type: NotificationType.DIGEST,
      title: 'Your Daily Trend Digest',
      message: `Here are your top ${topMatches.length} trending opportunities for today:\n\n${trendsHtml}`,
      data: {
        matchIds: topMatches.map(m => m.id),
        trendCount: topMatches.length,
      },
      channels: [DeliveryChannel.EMAIL, DeliveryChannel.IN_APP],
    });
  }

  async resetDailyCounters(): Promise<void> {
    await prisma.alertRule.updateMany({
      data: {
        alertsSentToday: 0,
      },
    });
    logger.info('Reset daily alert counters');
  }
}
