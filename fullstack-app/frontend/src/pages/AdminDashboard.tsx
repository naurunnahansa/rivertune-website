import React, { useState, useEffect } from 'react';
import { Eye, Download, Users, Mail, MousePointer } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const [adminKey, setAdminKey] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const authenticate = () => {
    if (adminKey) {
      localStorage.setItem('adminKey', adminKey);
      setIsAuthenticated(true);
      loadData();
    }
  };

  const loadData = async () => {
    setLoading(true);
    const key = adminKey || localStorage.getItem('adminKey');
    
    try {
      // Load stats
      const statsRes = await fetch('http://localhost:3000/api/admin/stats', {
        headers: { 'x-admin-key': key || '' }
      });
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }

      // Load contact submissions
      const contactRes = await fetch('http://localhost:3000/api/contact/submissions', {
        headers: { 'x-admin-key': key || '' }
      });
      if (contactRes.ok) {
        setSubmissions(await contactRes.json());
      }

      // Load subscribers
      const subRes = await fetch('http://localhost:3000/api/newsletter/subscribers', {
        headers: { 'x-admin-key': key || '' }
      });
      if (subRes.ok) {
        setSubscribers(await subRes.json());
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportData = async () => {
    const key = adminKey || localStorage.getItem('adminKey');
    
    try {
      const res = await fetch('http://localhost:3000/api/admin/export', {
        headers: { 'x-admin-key': key || '' }
      });
      
      if (res.ok) {
        const data = await res.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rivertune-data-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
      }
    } catch (error) {
      console.error('Error exporting data:', error);
    }
  };

  useEffect(() => {
    const savedKey = localStorage.getItem('adminKey');
    if (savedKey) {
      setAdminKey(savedKey);
      setIsAuthenticated(true);
      loadData();
    }
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 p-8 rounded-lg shadow-xl max-w-md w-full">
          <h2 className="text-2xl font-bold text-white mb-6">Admin Dashboard</h2>
          <input
            type="password"
            placeholder="Enter admin key"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded mb-4"
            onKeyPress={(e) => e.key === 'Enter' && authenticate()}
          />
          <button
            onClick={authenticate}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded"
          >
            Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Rivertune Admin Dashboard</h1>
          <div className="flex gap-4">
            <button
              onClick={loadData}
              className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded flex items-center gap-2"
            >
              <Eye className="w-4 h-4" /> Refresh
            </button>
            <button
              onClick={exportData}
              className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Export Data
            </button>
          </div>
        </div>

        {loading && <div className="text-center py-8">Loading...</div>}

        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
            <div className="bg-gray-800 p-6 rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <Mail className="w-5 h-5 text-purple-400" />
                <h3 className="text-lg font-semibold">Total Contacts</h3>
              </div>
              <p className="text-3xl font-bold">{stats.totalContacts || 0}</p>
              <p className="text-sm text-gray-400">Recent: {stats.recentContacts || 0}</p>
            </div>
            
            <div className="bg-gray-800 p-6 rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <Users className="w-5 h-5 text-blue-400" />
                <h3 className="text-lg font-semibold">Subscribers</h3>
              </div>
              <p className="text-3xl font-bold">{stats.totalSubscribers || 0}</p>
            </div>
            
            <div className="bg-gray-800 p-6 rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <Eye className="w-5 h-5 text-green-400" />
                <h3 className="text-lg font-semibold">Page Views</h3>
              </div>
              <p className="text-3xl font-bold">{stats.totalPageViews || 0}</p>
            </div>
            
            <div className="bg-gray-800 p-6 rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <MousePointer className="w-5 h-5 text-yellow-400" />
                <h3 className="text-lg font-semibold">Unique Visitors</h3>
              </div>
              <p className="text-3xl font-bold">{stats.uniqueVisitors || 0}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold mb-4">Recent Contact Submissions</h2>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {submissions.length === 0 ? (
                <p className="text-gray-400">No submissions yet</p>
              ) : (
                submissions.slice(0, 10).map((sub, idx) => (
                  <div key={idx} className="bg-gray-700 p-4 rounded">
                    <div className="flex justify-between mb-2">
                      <span className="font-semibold">{sub.name}</span>
                      <span className="text-sm text-gray-400">
                        {new Date(sub.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-300 mb-1">{sub.email}</p>
                    <p className="text-sm font-medium mb-1">Subject: {sub.subject}</p>
                    <p className="text-sm text-gray-400">{sub.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold mb-4">Newsletter Subscribers</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {subscribers.length === 0 ? (
                <p className="text-gray-400">No subscribers yet</p>
              ) : (
                subscribers.map((sub, idx) => (
                  <div key={idx} className="bg-gray-700 p-3 rounded flex justify-between items-center">
                    <span>{sub.email}</span>
                    <span className="text-sm text-gray-400">
                      {new Date(sub.subscribed_at).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};