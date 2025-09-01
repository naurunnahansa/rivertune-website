import express from 'express';
import db from '../database/database';

const router = express.Router();

// Simple auth middleware - in production, use proper authentication
const adminAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const adminKey = req.headers['x-admin-key'];
  
  // In production, use environment variable and secure authentication
  if (adminKey !== 'rivertune-admin-2024') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  next();
};

// Get database statistics
router.get('/stats', adminAuth, (req, res) => {
  const stats: any = {};
  
  const queries = [
    {
      name: 'totalContacts',
      sql: 'SELECT COUNT(*) as count FROM contact_submissions'
    },
    {
      name: 'recentContacts',
      sql: 'SELECT COUNT(*) as count FROM contact_submissions WHERE datetime(created_at) > datetime("now", "-7 days")'
    },
    {
      name: 'totalSubscribers',
      sql: 'SELECT COUNT(*) as count FROM newsletter_subscriptions WHERE is_active = 1'
    },
    {
      name: 'totalPageViews',
      sql: 'SELECT COUNT(*) as count FROM page_views'
    },
    {
      name: 'uniqueVisitors',
      sql: 'SELECT COUNT(DISTINCT session_id) as count FROM page_views'
    }
  ];

  let completed = 0;
  
  queries.forEach(query => {
    db.get(query.sql, [], (err, row: any) => {
      if (err) {
        console.error(`Error in ${query.name}:`, err);
        stats[query.name] = 0;
      } else {
        stats[query.name] = row?.count || 0;
      }
      
      completed++;
      if (completed === queries.length) {
        res.json(stats);
      }
    });
  });
});

// Export all data as JSON
router.get('/export', adminAuth, (req, res) => {
  const data: any = {};
  const tables = ['contact_submissions', 'newsletter_subscriptions', 'page_views', 'game_interests'];
  let completed = 0;

  tables.forEach(table => {
    db.all(`SELECT * FROM ${table}`, [], (err, rows) => {
      if (err) {
        console.error(`Error exporting ${table}:`, err);
        data[table] = [];
      } else {
        data[table] = rows;
      }
      
      completed++;
      if (completed === tables.length) {
        res.json(data);
      }
    });
  });
});

export default router;