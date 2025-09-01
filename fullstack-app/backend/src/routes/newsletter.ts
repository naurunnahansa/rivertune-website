import express from 'express';
import db from '../database/database';

const router = express.Router();

// Subscribe to newsletter
router.post('/subscribe', (req, res) => {
  const { email } = req.body;

  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }

  const sql = `
    INSERT INTO newsletter_subscriptions (email)
    VALUES (?)
    ON CONFLICT(email) DO UPDATE SET
      is_active = 1,
      unsubscribed_at = NULL
  `;

  db.run(sql, [email], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.json({ 
          success: true, 
          message: 'You are already subscribed to our newsletter!' 
        });
      }
      console.error('Error saving newsletter subscription:', err);
      return res.status(500).json({ error: 'Failed to subscribe' });
    }
    
    res.json({ 
      success: true, 
      message: 'Successfully subscribed to our newsletter!',
      id: this.lastID 
    });
  });
});

// Unsubscribe from newsletter
router.post('/unsubscribe', (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const sql = `
    UPDATE newsletter_subscriptions 
    SET is_active = 0, unsubscribed_at = CURRENT_TIMESTAMP
    WHERE email = ?
  `;

  db.run(sql, [email], function(err) {
    if (err) {
      console.error('Error unsubscribing:', err);
      return res.status(500).json({ error: 'Failed to unsubscribe' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }
    
    res.json({ 
      success: true, 
      message: 'Successfully unsubscribed from newsletter' 
    });
  });
});

// Get all subscribers (admin endpoint)
router.get('/subscribers', (req, res) => {
  const sql = 'SELECT * FROM newsletter_subscriptions ORDER BY subscribed_at DESC';
  
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Error fetching subscribers:', err);
      return res.status(500).json({ error: 'Failed to fetch subscribers' });
    }
    
    res.json(rows);
  });
});

export default router;