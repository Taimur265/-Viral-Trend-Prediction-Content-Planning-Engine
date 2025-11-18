# Viral Trend Prediction & Content Planning Engine

AI-powered system that monitors emerging trends across platforms, predicts viral potential, and generates actionable content plans to help creators capitalize on trends before they peak.

## Features

### Multi-Platform Trend Monitoring
- YouTube trending videos by category and region
- TikTok trending sounds, hashtags, and effects
- Twitter/X trending topics
- Google Trends integration
- Reddit rising posts
- News headline monitoring

### Trend Analysis & Scoring
- Velocity calculation (growth rate)
- Saturation assessment (competition level)
- Longevity prediction (flash vs lasting trend)
- Relevance matching to creator's niche
- Virality potential score (0-100)
- Optimal timing window

### Predictive Intelligence
- Early trend detection before mainstream
- Pattern matching to past viral trends
- Cross-platform trend correlation
- Trajectory forecasting

### Personalized Trend Filtering
- Niche relevance scoring
- Audience interest matching
- Content style compatibility
- Blacklist for unwanted topics

### Content Idea Generation
- AI-generated video concepts per trend (via Claude API)
- Multiple angles/formats suggested
- Script outline generation
- Thumbnail concepts
- Title and hashtag suggestions
- Estimated production effort

### Alerts & Notifications
- Real-time alerts for high-match trends
- Daily digest of top opportunities
- Custom alert rules
- Multi-channel delivery (email, push, Slack, Discord)

### Content Calendar Integration
- Auto-populate calendar with trend content
- Deadline suggestions based on trend lifecycle
- Production status tracking

### Post-Mortem Analytics
- Track performance of trend-based content
- Compare to trend predictions
- Learn from misses
- Hit/miss reporting

## Tech Stack

### Backend
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Prisma ORM
- **Queue**: BullMQ with Redis
- **Real-time**: Socket.io

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **State**: Zustand
- **Charts**: Chart.js

### Data Collection
- Platform-specific collectors (YouTube, TikTok, Twitter, Reddit)
- Google Trends API integration
- Puppeteer for web scraping
- Proxy rotation support

### AI
- Claude API for content idea generation
- Natural language processing for topic extraction

## Project Structure

```
├── src/
│   ├── api/
│   │   ├── middleware/     # Auth middleware
│   │   └── routes/         # API endpoints
│   ├── analysis/           # Trend processing & prediction
│   ├── collectors/         # Platform data collectors
│   ├── config/             # Configuration
│   ├── ideas/              # Content idea generation
│   ├── lib/                # Database client
│   ├── matching/           # Trend-creator matching
│   ├── notifications/      # Alert system
│   ├── utils/              # Utilities
│   └── server.ts           # Main server
├── frontend/
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── lib/            # API client
│   │   ├── pages/          # Page components
│   │   └── store/          # Zustand stores
│   └── index.html
├── prisma/
│   └── schema.prisma       # Database schema
└── package.json
```

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis 6+

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd viral-trend-prediction-engine
```

2. Install dependencies:
```bash
npm install
cd frontend && npm install && cd ..
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Set up the database:
```bash
npm run db:generate
npm run db:push
```

5. Start development servers:
```bash
# Backend
npm run dev

# Frontend (in another terminal)
cd frontend && npm run dev
```

### Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` | Secret for JWT tokens |
| `ANTHROPIC_API_KEY` | Claude API key for idea generation |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key |
| `TWITTER_BEARER_TOKEN` | Twitter API bearer token |
| `REDDIT_CLIENT_ID` | Reddit API client ID |
| `REDDIT_CLIENT_SECRET` | Reddit API client secret |

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Trends
- `GET /api/trends` - List trends with filters
- `GET /api/trends/emerging` - Get emerging trends
- `GET /api/trends/:id` - Get trend details
- `GET /api/trends/:id/forecast` - Get trend prediction
- `GET /api/trends/search/:query` - Search trends

### Profile
- `GET /api/profile` - Get creator profile
- `POST /api/profile` - Create/update profile
- `PATCH /api/profile/blacklist` - Update blacklisted topics

### Matches
- `GET /api/matches` - Get personalized matches
- `GET /api/matches/digest` - Get daily digest
- `POST /api/matches/refresh` - Refresh matches
- `POST /api/matches/:id/dismiss` - Dismiss trend
- `POST /api/matches/:id/save` - Save trend

### Ideas
- `POST /api/ideas/generate/:trendId` - Generate ideas for trend
- `GET /api/ideas/trend/:trendId` - Get ideas for trend
- `POST /api/ideas/:id/save` - Save idea
- `GET /api/ideas/saved/list` - Get saved ideas
- `POST /api/ideas/:id/plan` - Convert to content plan

### Alerts
- `GET /api/alerts` - List alert rules
- `POST /api/alerts` - Create alert rule
- `PUT /api/alerts/:id` - Update alert rule
- `DELETE /api/alerts/:id` - Delete alert rule
- `PATCH /api/alerts/:id/toggle` - Toggle alert rule

### Content Plans
- `GET /api/plans/calendar` - Get calendar view
- `GET /api/plans` - List content plans
- `POST /api/plans` - Create content plan
- `PUT /api/plans/:id` - Update content plan
- `POST /api/plans/:id/performance` - Record performance

### Analytics
- `GET /api/analytics/hit-miss` - Get hit/miss report
- `GET /api/analytics/timing` - Get timing analysis
- `GET /api/analytics/compare` - Compare trend vs non-trend content
- `GET /api/analytics/dashboard` - Get dashboard stats

## Scheduled Jobs

The system runs several scheduled jobs:

- **Every 5 minutes**: Collect trends, process data, update predictions, refresh matches
- **Every 15 minutes**: Process alert rules and send notifications
- **Daily at midnight**: Reset daily alert counters

## Scoring System

### Virality Score (0-100)
Calculated from:
- Velocity (35%): Growth rate
- Opportunity (30%): Inverse of saturation
- Longevity (20%): Expected duration
- Engagement (15%): Total engagement

### Opportunity Score (0-100)
Calculated from:
- Relevance (35%): Match to creator's niche
- Opportunity (30%): Trend potential
- Timing (20%): How early in trend lifecycle
- Competition (15%): Saturation level

## Subscription Tiers

| Tier | Alert Limit | Features |
|------|-------------|----------|
| FREE | 10/month | Basic trends, 1 alert rule |
| STARTER | 100/month | All trends, 5 alert rules |
| PROFESSIONAL | 500/month | Priority alerts, 20 rules |
| ENTERPRISE | Unlimited | Custom integrations |

## Cost Estimates

| Item | Estimated Cost |
|------|----------------|
| VPS for scraping | $30-60/month |
| Proxy service | $30-50/month |
| Database hosting | $20-40/month |
| Claude API for ideas | $30-50/month |
| Notification services | $10-20/month |
| **Total** | **$120-220/month** |

## Development

### Running Tests
```bash
npm test
```

### Building for Production
```bash
npm run build
```

### Database Migrations
```bash
npm run db:migrate
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT
