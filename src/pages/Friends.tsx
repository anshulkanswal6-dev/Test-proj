import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useEthers } from '../hooks/useEthers';
import { useContracts } from '../hooks/useContracts';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Loader } from '../components/Loader';
import { truncateAddress } from '../utils/formatters';

interface FriendRequest {
  from: string;
  to: string;
  timestamp: bigint;
}

export function Friends() {
  const { address } = useEthers();
  const contracts = useContracts();
  const [friends, setFriends] = useState<string[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'friends' | 'requests'>('friends');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestAddress, setRequestAddress] = useState('');

  useEffect(() => {
    if (contracts && address) {
      loadData();
      const interval = setInterval(loadData, 5000);
      return () => clearInterval(interval);
    }
  }, [contracts, address]);

  const loadData = async () => {
    if (!contracts?.friendSystem || !address) return;
    try {
      setLoading(true);
      const [friendsList, incoming, outgoing] = await Promise.all([
        contracts.friendSystem.getFriends(address),
        contracts.friendSystem.getIncomingRequests(),
        contracts.friendSystem.getOutgoingRequests(),
      ]);
      
      setFriends(friendsList);
      setIncomingRequests(incoming);
      setOutgoingRequests(outgoing);
    } catch (error) {
      console.error('Error loading friends data:', error);
    } finally {
      setLoading(false);
    }
  };

  const searchUser = async (username: string) => {
    if (!contracts?.friendSystem || !username.trim()) return;
    try {
      const user = await contracts.friendSystem.searchUser(username);
      if (user && user !== '0x0000000000000000000000000000000000000000') {
        setSearchResults([user]);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Error searching user:', error);
      setSearchResults([]);
    }
  };

  const sendFriendRequest = async (toAddress: string) => {
    if (!contracts?.friendSystem) return;
    
    setSendingRequest(true);
    try {
      const tx = await contracts.friendSystem.sendFriendRequest(toAddress);
      await tx.wait();
      setRequestAddress('');
      loadData();
    } catch (error: any) {
      console.error('Error sending friend request:', error);
      alert(error?.message || 'Failed to send friend request');
    } finally {
      setSendingRequest(false);
    }
  };

  const acceptRequest = async (fromAddress: string) => {
    if (!contracts?.friendSystem) return;
    
    try {
      const tx = await contracts.friendSystem.acceptFriendRequest(fromAddress);
      await tx.wait();
      loadData();
    } catch (error: any) {
      console.error('Error accepting request:', error);
      alert(error?.message || 'Failed to accept request');
    }
  };

  const declineRequest = async (fromAddress: string) => {
    if (!contracts?.friendSystem) return;
    
    try {
      const tx = await contracts.friendSystem.declineRequest(fromAddress);
      await tx.wait();
      loadData();
    } catch (error: any) {
      console.error('Error declining request:', error);
      alert(error?.message || 'Failed to decline request');
    }
  };

  const removeFriend = async (friendAddress: string) => {
    if (!contracts?.friendSystem) return;
    if (!confirm('Are you sure you want to remove this friend?')) return;
    
    try {
      const tx = await contracts.friendSystem.removeFriend(friendAddress);
      await tx.wait();
      loadData();
    } catch (error: any) {
      console.error('Error removing friend:', error);
      alert(error?.message || 'Failed to remove friend');
    }
  };

  if (loading && friends.length === 0 && incomingRequests.length === 0 && outgoingRequests.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Friends</h1>
      </div>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveTab('friends')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'friends'
              ? 'border-b-2 border-primary-600 text-primary-600'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          Friends ({friends.length})
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'requests'
              ? 'border-b-2 border-primary-600 text-primary-600'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          Requests ({incomingRequests.length + outgoingRequests.length})
        </button>
      </div>

      {activeTab === 'friends' ? (
        <div className="space-y-4">
          <Card>
            <div className="flex gap-2 mb-4">
              <Input
                value={requestAddress}
                onChange={(e) => setRequestAddress(e.target.value)}
                placeholder="Enter user address to add friend"
                className="flex-1"
              />
              <Button
                onClick={() => sendFriendRequest(requestAddress)}
                loading={sendingRequest}
                disabled={!requestAddress.trim()}
              >
                Add Friend
              </Button>
            </div>
            
            <div className="space-y-2">
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) {
                    searchUser(e.target.value);
                  } else {
                    setSearchResults([]);
                  }
                }}
                placeholder="Search by username..."
              />
              {searchResults.length > 0 && (
                <Card className="mt-2">
                  {searchResults.map((user) => (
                    <div key={user} className="flex items-center justify-between py-2">
                      <span className="font-mono text-sm">{truncateAddress(user)}</span>
                      <Button
                        size="sm"
                        onClick={() => sendFriendRequest(user)}
                        loading={sendingRequest}
                      >
                        Send Request
                      </Button>
                    </div>
                  ))}
                </Card>
              )}
            </div>
          </Card>

          {friends.length === 0 ? (
            <Card className="text-center py-12">
              <div className="text-6xl mb-4">👥</div>
              <p className="text-gray-500 dark:text-gray-400">
                You have no friends yet. Add friends to start chatting!
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {friends.map((friend) => (
                <Card key={friend} hover>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {truncateAddress(friend)}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                        {friend}
                      </p>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => removeFriend(friend)}
                    >
                      Remove
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              Incoming Requests ({incomingRequests.length})
            </h2>
            {incomingRequests.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400">No incoming requests</p>
            ) : (
              <div className="space-y-2">
                {incomingRequests.map((request, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {truncateAddress(request.from)}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                        {request.from}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => acceptRequest(request.from)}
                      >
                        Accept
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => declineRequest(request.from)}
                      >
                        Decline
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              Outgoing Requests ({outgoingRequests.length})
            </h2>
            {outgoingRequests.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400">No outgoing requests</p>
            ) : (
              <div className="space-y-2">
                {outgoingRequests.map((request, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {truncateAddress(request.to)}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                        {request.to}
                      </p>
                    </div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">Pending...</span>
                  </motion.div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

