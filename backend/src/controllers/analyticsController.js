import { ApiKey, EmailLog, Mailbox } from '../models/index.js';

export async function getOverviewAnalytics(req, res) {
  const workspaceId = req.workspace._id;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

  const [
    totalSent,
    totalFailed,
    totalQueued,
    activeMailboxes,
    totalMailboxes,
    activeApiKeys,
    dailyVolume,
    recentEmails,
  ] = await Promise.all([
    EmailLog.countDocuments({ workspaceId, status: 'sent' }),
    EmailLog.countDocuments({ workspaceId, status: 'failed' }),
    EmailLog.countDocuments({ workspaceId, status: { $in: ['queued', 'processing'] } }),
    Mailbox.countDocuments({ workspaceId, status: 'active' }),
    Mailbox.countDocuments({ workspaceId }),
    ApiKey.countDocuments({ workspaceId, revokedAt: null }),
    EmailLog.aggregate([
      {
        $match: {
          workspaceId,
          createdAt: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            status: '$status',
          },
          count: { $sum: 1 },
        },
      },
    ]),
    EmailLog.find({ workspaceId })
      .select('-htmlBody -textBody')
      .populate('mailboxId', 'label fromEmail provider')
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  // Build continuous 7-day series
  const seriesMap = new Map();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setUTCDate(sevenDaysAgo.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    seriesMap.set(key, {
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      sent: 0,
      failed: 0,
      queued: 0,
    });
  }

  for (const row of dailyVolume) {
    const entry = seriesMap.get(row._id.day);
    if (!entry) continue;
    if (row._id.status === 'sent') entry.sent += row.count;
    else if (row._id.status === 'failed') entry.failed += row.count;
    else entry.queued += row.count;
  }

  const totalAttempts = totalSent + totalFailed;
  const deliveryRate = totalAttempts > 0 ? Math.round((totalSent / totalAttempts) * 1000) / 10 : 100;

  res.json({
    kpis: {
      totalSent,
      totalFailed,
      totalQueued,
      deliveryRate,
      activeMailboxes,
      totalMailboxes,
      activeApiKeys,
    },
    chart: Array.from(seriesMap.values()),
    recentEmails,
    checklist: {
      hasMailbox: totalMailboxes > 0,
      hasApiKey: activeApiKeys > 0,
      hasSentEmail: totalSent > 0 || totalQueued > 0,
    },
  });
}
