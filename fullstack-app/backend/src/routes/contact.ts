import express from 'express';
import db from '../database/database';

const router = express.Router();

// Submit contact form
router.post('/submit', (req, res) => {
  const { name, email, subject, message } = req.body;
  const ip_address = req.ip || req.connection.remoteAddress;
  const user_agent = req.headers['user-agent'];

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const sql = `
    INSERT INTO contact_submissions (name, email, subject, message, ip_address, user_agent)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(sql, [name, email, subject, message, ip_address, user_agent], function(err) {
    if (err) {
      console.error('Error saving contact submission:', err);
      return res.status(500).json({ error: 'Failed to save submission' });
    }
    
    res.json({ 
      success: true, 
      message: 'Thank you for contacting us! We will get back to you soon.',
      id: this.lastID 
    });
  });
});

// Get all contact submissions (admin endpoint - should be protected in production)
router.get('/submissions', (req, res) => {
  const sql = 'SELECT * FROM contact_submissions ORDER BY created_at DESC';
  
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Error fetching submissions:', err);
      return res.status(500).json({ error: 'Failed to fetch submissions' });
    }
    
    res.json(rows);
  });
});

export default router;