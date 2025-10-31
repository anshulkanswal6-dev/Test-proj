import { useState } from 'react';
import { useEthers } from '../hooks/useEthers';
import { useContracts } from '../hooks/useContracts';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { truncateAddress } from '../utils/formatters';

export function Settings() {
  const { address, connect } = useEthers();
  const contracts = useContracts();
  const { theme, toggleTheme } = useTheme();
  const [deleting, setDeleting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const handleDeleteAccount = async () => {
    if (!contracts?.userRegistry || !address) return;
    if (!confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      return;
    }
    if (!confirm('This will permanently delete your account and all associated data. Continue?')) {
      return;
    }
    
    setDeleting(true);
    try {
      const tx = await contracts.userRegistry.deleteUser(address);
      await tx.wait();
      alert('Account deleted successfully');
      window.location.reload();
    } catch (error: any) {
      console.error('Error deleting account:', error);
      alert(error?.message || 'Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  const handleDisconnect = () => {
    setDisconnecting(true);
    // Reset wallet connection state
    setTimeout(() => {
      setDisconnecting(false);
      window.location.reload();
    }, 500);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Settings</h1>

      <Card>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
          Wallet Connection
        </h2>
        {address ? (
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Connected Address</p>
              <p className="font-mono text-gray-900 dark:text-gray-100">
                {truncateAddress(address)}
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={handleDisconnect}
              loading={disconnecting}
            >
              Disconnect Wallet
            </Button>
          </div>
        ) : (
          <div>
            <p className="text-gray-600 dark:text-gray-400 mb-4">No wallet connected</p>
            <Button onClick={connect}>Connect Wallet</Button>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">Appearance</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">Theme</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Switch between light and dark mode
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={theme === 'dark'}
              onChange={toggleTheme}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
            <span className="ml-3 text-sm font-medium text-gray-700 dark:text-gray-300">
              {theme === 'dark' ? '🌙 Dark' : '☀️ Light'}
            </span>
          </label>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-red-600 dark:text-red-400 mb-4">Danger Zone</h2>
        <div className="space-y-4">
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100 mb-2">Delete Account</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <Button
              variant="danger"
              onClick={handleDeleteAccount}
              loading={deleting}
              disabled={!address}
            >
              Delete Account
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

