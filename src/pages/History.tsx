import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useEthers } from '../hooks/useEthers';
import { useContracts } from '../hooks/useContracts';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Loader } from '../components/Loader';
import { formatDate, truncateAddress } from '../utils/formatters';

interface Session {
  id: bigint;
  user1: string;
  user2?: string;
  isGroup: boolean;
  members: string[];
  createdAt: bigint;
  endedAt?: bigint;
}

export function History() {
  const { address } = useEthers();
  const contracts = useContracts();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (contracts && address) {
      loadSessions();
      const interval = setInterval(loadSessions, 10000);
      return () => clearInterval(interval);
    }
  }, [contracts, address]);

  const loadSessions = async () => {
    if (!contracts?.chats || !address) return;
    try {
      setLoading(true);
      const sessionsList = await contracts.chats.getMyChats();
      const sessionsData: Session[] = [];
      
      for (const sessionId of sessionsList) {
        try {
          const session = await contracts.chats.chats(sessionId);
          sessionsData.push({
            id: sessionId,
            user1: session.user1,
            user2: session.user2,
            isGroup: session.isGroup,
            members: session.members || [],
            createdAt: session.createdAt || BigInt(0),
            endedAt: session.endedAt,
          });
        } catch (error) {
          console.error('Error loading session:', error);
        }
      }
      
      setSessions(sessionsData.sort((a, b) => {
        const timeA = Number(a.endedAt || a.createdAt);
        const timeB = Number(b.endedAt || b.createdAt);
        return timeB - timeA;
      }));
    } catch (error) {
      console.error('Error loading sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteSession = async (sessionId: bigint) => {
    if (!contracts?.chats) return;
    if (!confirm('Are you sure you want to delete this session from history?')) return;
    
    try {
      const tx = await contracts.chats.endChatSession(sessionId);
      await tx.wait();
      loadSessions();
    } catch (error: any) {
      console.error('Error deleting session:', error);
      alert(error?.message || 'Failed to delete session');
    }
  };

  if (loading && sessions.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Session History</h1>
      </div>

      {sessions.length === 0 ? (
        <Card className="text-center py-12">
          <div className="text-6xl mb-4">📜</div>
          <p className="text-gray-500 dark:text-gray-400">No chat sessions yet</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const otherMember = session.isGroup
              ? `Group Chat (${session.members?.length || 0} members)`
              : session.user1.toLowerCase() === address?.toLowerCase()
              ? session.user2 || 'Unknown'
              : session.user1;
            
            return (
              <motion.div
                key={session.id.toString()}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-2xl">
                          {session.isGroup ? '👥' : '💬'}
                        </span>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                          {otherMember}
                        </h3>
                      </div>
                      <div className="space-y-1 text-sm text-gray-500 dark:text-gray-400">
                        <p>
                          {session.isGroup ? 'Group Chat' : '1:1 Chat'}
                        </p>
                        <p>Created: {formatDate(session.createdAt)}</p>
                        {session.endedAt && (
                          <p className="text-red-600 dark:text-red-400">
                            Ended: {formatDate(session.endedAt)}
                          </p>
                        )}
                        {session.isGroup && session.members && (
                          <div className="mt-2">
                            <p className="font-medium mb-1">Members:</p>
                            <div className="flex flex-wrap gap-2">
                              {session.members.map((member, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-xs font-mono"
                                >
                                  {truncateAddress(member)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => deleteSession(session.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

