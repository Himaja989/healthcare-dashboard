import React, { useState, useCallback } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshKey(k => k + 1);
    setTimeout(() => setRefreshing(false), 1000);
  }, []);

  return (
    <div className="flex h-screen bg-neutral-50 overflow-hidden">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <div
        className="flex flex-col flex-1 min-w-0 overflow-hidden transition-all duration-300"
        style={{ marginLeft: collapsed ? '4rem' : '16rem' }}
      >
        <Header onRefresh={handleRefresh} loading={refreshing} />
        <main className="flex-1 overflow-y-auto">
          <div className="p-6 animate-fade-in" key={refreshKey}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
