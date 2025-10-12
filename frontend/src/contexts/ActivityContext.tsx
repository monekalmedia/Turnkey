import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export interface Activity {
  id: string;
  action: string;
  time: string;
  timestamp: number;
  type: 'connection' | 'auth' | 'system' | 'user' | 'service';
}

interface ActivityContextType {
  activities: Activity[];
  addActivity: (action: string, type: Activity['type']) => void;
  clearActivities: () => void;
}

const ActivityContext = createContext<ActivityContextType | undefined>(undefined);

export const useActivity = () => {
  const context = useContext(ActivityContext);
  if (!context) {
    throw new Error('useActivity must be used within an ActivityProvider');
  }
  return context;
};

interface ActivityProviderProps {
  children: ReactNode;
}

export const ActivityProvider: React.FC<ActivityProviderProps> = ({ children }) => {
  const [activities, setActivities] = useState<Activity[]>(() => {
    // Load from localStorage on init
    const stored = localStorage.getItem('recentActivities');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return [];
      }
    }
    return [
      { 
        id: '1', 
        action: 'System initialized', 
        time: getRelativeTime(Date.now() - 15 * 60 * 1000),
        timestamp: Date.now() - 15 * 60 * 1000,
        type: 'system' 
      },
    ];
  });

  const addActivity = useCallback((action: string, type: Activity['type']) => {
    const newActivity: Activity = {
      id: Date.now().toString(),
      action,
      time: 'Just now',
      timestamp: Date.now(),
      type,
    };

    setActivities((prev) => {
      const updated = [newActivity, ...prev].slice(0, 20); // Keep only last 20
      localStorage.setItem('recentActivities', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearActivities = useCallback(() => {
    setActivities([]);
    localStorage.removeItem('recentActivities');
  }, []);

  // Update relative times periodically
  React.useEffect(() => {
    const interval = setInterval(() => {
      setActivities((prev) =>
        prev.map((activity) => ({
          ...activity,
          time: getRelativeTime(activity.timestamp),
        }))
      );
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, []);

  return (
    <ActivityContext.Provider value={{ activities, addActivity, clearActivities }}>
      {children}
    </ActivityContext.Provider>
  );
};

function getRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  return `${days} day${days !== 1 ? 's' : ''} ago`;
}

