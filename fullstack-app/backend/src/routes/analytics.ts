import express from 'express';
import db from '../database/database';
import crypto from 'crypto';

const router = express.Router();

// Track page view
router.post('/pageview', (req, res) => {
  const { page_path, referrer } = req.body;
  const ip_address = req.ip || req.connection.remoteAddress;
  const user_agent = req.headers['user-agent'];
  
  // Generate or retrieve session ID
  let session_id = req.cookies?.session_id;
  if (!session_id) {
    session_id = crypto.randomBytes(16).toString('hex');
    res.cookie('session_id', session_id, { 
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true 
    });
  }

  const sql = `
    INSERT INTO page_views (page_path, referrer, ip_address, user_agent, session_id)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.run(sql, [page_path, referrer, ip_address, user_agent, session_id], function(err) {
    if (err) {
      console.error('Error tracking page view:', err);
      return res.status(500).json({ error: 'Failed to track page view' });
    }
    
    res.json({ success: true, id: this.lastID });
  });
});

// Track game interest
router.post('/game-interest', (req, res) => {
  const { game_name, email } = req.body;
  const ip_address = req.ip || req.connection.remoteAddress;

  if (!game_name) {
    return res.status(400).json({ error: 'Game name is required' });
  }

  const sql = `
    INSERT INTO game_interests (game_name, email, ip_address)
    VALUES (?, ?, ?)
  `;

  db.run(sql, [game_name, email || null, ip_address], function(err) {
    if (err) {
      console.error('Error tracking game interest:', err);
      return res.status(500).json({ error: 'Failed to track interest' });
    }
    
    res.json({ success: true, id: this.lastID });
  });
});

// Get analytics summary (admin endpoint)
router.get('/summary', (req, res) => {
  const queries = {
    totalPageViews: 'SELECT COUNT(*) as count FROM page_views',
    uniqueVisitors: 'SELECT COUNT(DISTINCT session_id) as count FROM page_views',
    totalContacts: 'SELECT COUNT(*) as count FROM contact_submissions',
    totalSubscribers: 'SELECT COUNT(*) as count FROM newsletter_subscriptions WHERE is_active = 1',
    popularGames: `
      SELECT game_name, COUNT(*) as interest_count 
      FROM game_interests 
      GROUP BY game_name 
      ORDER BY interest_count DESC 
      LIMIT 5
    `,
    recentContacts: `
      SELECT * FROM contact_submissions 
      ORDER BY created_at DESC 
      LIMIT 10
    `
  };

  const results: Record<string, any> = {};
  let completed = 0;
  const totalQueries = Object.keys(queries).length;

  Object.entries(queries).forEach(([key, sql]) => {
    db.all(sql, [], (err, rows: any[]) => {
      if (err) {
        console.error(`Error in ${key} query:`, err);
        results[key] = null;
      } else {
        results[key] = rows.length === 1 && rows[0]?.count !== undefined ? rows[0].count : rows;
      }
      
      completed++;
      if (completed === totalQueries) {
        res.json(results);
      }
    });
  });
});

export default router;