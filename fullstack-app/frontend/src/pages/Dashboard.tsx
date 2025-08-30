import React from 'react';
import { Layout } from '../components/Layout';
import { useAuth } from '../contexts/AuthContext';
import { Activity, Users, DollarSign, TrendingUp, Calendar, Clock, FileText, Settings } from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();

  const stats = [
    { name: 'Total Revenue', value: '$45,231', change: '+20.1%', changeType: 'positive', icon: DollarSign },
    { name: 'Active Users', value: '2,338', change: '+15.3%', changeType: 'positive', icon: Users },
    { name: 'Conversion Rate', value: '3.24%', change: '-4.5%', changeType: 'negative', icon: TrendingUp },
    { name: 'Avg. Response Time', value: '245ms', change: '+2.3%', changeType: 'neutral', icon: Activity },
  ];

  const recentActivity = [
    { id: 1, user: 'John Doe', action: 'Created new project', time: '2 hours ago', icon: FileText },
    { id: 2, user: 'Jane Smith', action: 'Updated settings', time: '4 hours ago', icon: Settings },
    { id: 3, user: 'Bob Johnson', action: 'Invited team member', time: '6 hours ago', icon: Users },
    { id: 4, user: 'Alice Brown', action: 'Deployed to production', time: '8 hours ago', icon: Activity },
  ];

  return (
    <Layout>
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Dashboard</h1>
            <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
              <Calendar className="w-4 h-4" />
              <span>{new Date().toLocaleDateString()}</span>
            </div>
          </div>
          
          <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Welcome back, {user?.email}
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.name} className="card p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <Icon className="h-6 w-6 text-gray-400 dark:text-gray-500" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                          {stat.name}
                        </dt>
                        <dd className="flex items-baseline">
                          <div className="text-2xl font-semibold text-gray-900 dark:text-white">
                            {stat.value}
                          </div>
                          <div className={`ml-2 flex items-baseline text-sm font-semibold ${
                            stat.changeType === 'positive' ? 'text-green-600 dark:text-green-400' :
                            stat.changeType === 'negative' ? 'text-red-600 dark:text-red-400' :
                            'text-gray-500 dark:text-gray-400'
                          }`}>
                            {stat.change}
                          </div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="card">
              <div className="p-6">
                <h2 className="text-lg font-medium text-gray-900 dark:text-white">Recent Activity</h2>
                <div className="mt-6 flow-root">
                  <ul className="-mb-8">
                    {recentActivity.map((activity, activityIdx) => {
                      const Icon = activity.icon;
                      return (
                        <li key={activity.id}>
                          <div className="relative pb-8">
                            {activityIdx !== recentActivity.length - 1 ? (
                              <span
                                className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200 dark:bg-dark-border"
                                aria-hidden="true"
                              />
                            ) : null}
                            <div className="relative flex space-x-3">
                              <div>
                                <span className="h-8 w-8 rounded-full bg-primary-100 dark:bg-primary-900/20 flex items-center justify-center ring-8 ring-white dark:ring-dark-surface">
                                  <Icon className="h-4 w-4 text-primary-600 dark:text-primary-400" />
                                </span>
                              </div>
                              <div className="flex min-w-0 flex-1 justify-between space-x-4 pt-1.5">
                                <div>
                                  <p className="text-sm text-gray-900 dark:text-gray-200">
                                    <span className="font-medium">{activity.user}</span>{' '}
                                    {activity.action}
                                  </p>
                                </div>
                                <div className="whitespace-nowrap text-right text-sm text-gray-500 dark:text-gray-400 flex items-center">
                                  <Clock className="w-3 h-3 mr-1" />
                                  {activity.time}
                                </div>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="p-6">
                <h2 className="text-lg font-medium text-gray-900 dark:text-white">Quick Actions</h2>
                <div className="mt-6 grid grid-cols-2 gap-4">
                  <button className="btn-primary w-full">
                    Create Project
                  </button>
                  <button className="btn-secondary w-full">
                    Invite Team
                  </button>
                  <button className="btn-secondary w-full">
                    View Reports
                  </button>
                  <button className="btn-secondary w-full">
                    Settings
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};