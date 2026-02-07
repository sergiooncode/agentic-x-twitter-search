/**
 * Rate Limit Manager for X API
 * Tracks monthly request budget (100 reads/month on free tier)
 */

// Lazy load Prisma to avoid errors when not generated
let prisma: any = null;
async function getPrisma() {
  if (!prisma) {
    try {
      const { prisma: prismaClient } = await import('../db/client.js');
      prisma = prismaClient;
    } catch (error) {
      return null;
    }
  }
  return prisma;
}

interface MonthlyBudget {
  month: string; // Format: "2024-02"
  readsUsed: number;
  readsLimit: number;
  postsUsed: number;
  postsLimit: number;
}

export class RateLimitManager {
  private readsLimit: number;
  private postsLimit: number;
  private warnThreshold: number; // 80%
  private blockThreshold: number; // 95%

  constructor(config?: {
    readsLimit?: number;
    postsLimit?: number;
    warnThreshold?: number;
    blockThreshold?: number;
  }) {
    this.readsLimit = config?.readsLimit ?? parseInt(process.env.MONTHLY_READ_LIMIT || '100', 10);
    this.postsLimit = config?.postsLimit ?? parseInt(process.env.MONTHLY_POST_LIMIT || '500', 10);
    this.warnThreshold = config?.warnThreshold ?? parseInt(process.env.MONTHLY_BUDGET_WARN_THRESHOLD || '80', 10);
    this.blockThreshold = config?.blockThreshold ?? parseInt(process.env.MONTHLY_BUDGET_BLOCK_THRESHOLD || '95', 10);
  }

  /**
   * Get current month string (YYYY-MM)
   */
  private getCurrentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  /**
   * Get current month's budget from database
   */
  async getMonthlyBudget(): Promise<MonthlyBudget> {
    const month = this.getCurrentMonth();
    const prismaClient = await getPrisma();

    if (!prismaClient) {
      // If Prisma not available, return in-memory budget (resets on restart)
      return {
        month,
        readsUsed: 0,
        readsLimit: this.readsLimit,
        postsUsed: 0,
        postsLimit: this.postsLimit,
      };
    }

    try {
      // Try to get from database (would need MonthlyRequestBudget model)
      // For now, count from ApiRequestLog
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const readsUsed = await prismaClient.apiRequestLog.count({
        where: {
          createdAt: {
            gte: startOfMonth,
          },
          statusCode: {
            not: 0, // Exclude failed requests
          },
        },
      });

      return {
        month,
        readsUsed,
        readsLimit: this.readsLimit,
        postsUsed: 0, // TODO: Track posts separately
        postsLimit: this.postsLimit,
      };
    } catch (error) {
      // Silently fail - return in-memory budget if database unavailable
      // Don't log to avoid breaking MCP stdio protocol
      return {
        month,
        readsUsed: 0,
        readsLimit: this.readsLimit,
        postsUsed: 0,
        postsLimit: this.postsLimit,
      };
    }
  }

  /**
   * Check if we can make a read request
   */
  async canMakeReadRequest(): Promise<{ allowed: boolean; reason?: string; budget?: MonthlyBudget }> {
    const budget = await this.getMonthlyBudget();
    const usagePercent = (budget.readsUsed / budget.readsLimit) * 100;

    if (usagePercent >= this.blockThreshold) {
      return {
        allowed: false,
        reason: `Monthly read limit exceeded (${budget.readsUsed}/${budget.readsLimit}). Budget resets on the 1st of next month.`,
        budget,
      };
    }

    if (usagePercent >= this.warnThreshold) {
      return {
        allowed: true,
        reason: `Warning: ${usagePercent.toFixed(1)}% of monthly read budget used (${budget.readsUsed}/${budget.readsLimit})`,
        budget,
      };
    }

    return {
      allowed: true,
      budget,
    };
  }

  /**
   * Check if we can make a post request
   */
  async canMakePostRequest(): Promise<{ allowed: boolean; reason?: string; budget?: MonthlyBudget }> {
    const budget = await this.getMonthlyBudget();
    const usagePercent = (budget.postsUsed / budget.postsLimit) * 100;

    if (usagePercent >= this.blockThreshold) {
      return {
        allowed: false,
        reason: `Monthly post limit exceeded (${budget.postsUsed}/${budget.postsLimit}). Budget resets on the 1st of next month.`,
        budget,
      };
    }

    return {
      allowed: true,
      budget,
    };
  }

  /**
   * Get budget status message
   */
  async getBudgetStatus(): Promise<string> {
    const budget = await this.getMonthlyBudget();
    const readsPercent = (budget.readsUsed / budget.readsLimit) * 100;
    const postsPercent = (budget.postsUsed / budget.postsLimit) * 100;

    return `Monthly Budget: ${budget.readsUsed}/${budget.readsLimit} reads (${readsPercent.toFixed(1)}%), ${budget.postsUsed}/${budget.postsLimit} posts (${postsPercent.toFixed(1)}%)`;
  }
}

