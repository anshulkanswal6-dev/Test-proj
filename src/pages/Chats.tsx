import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEthers } from '../hooks/useEthers';
import { useContracts } from '../hooks/useContracts';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { Loader } from '../components/Loader';
import { formatTime } from '../utils/formatters';
import { ethers } from 'ethers';

interface Chat {
  id: bigint;
  user1: string;
  user2?: string;
  isGroup: boolean;
  members: string[];
  lastMessage?: string;
  lastMessageTime?: bigint;
}

interface Message {
  sender: string;
  content: string;
  timestamp: bigint;
}

export function Chats() {
  const { address } = useEthers();
  const contracts = useContracts();
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showCreateChat, setShowCreateChat] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newChatAddress, setNewChatAddress] = useState('');
  const [groupMembers, setGroupMembers] = useState<string[]>(['']);
  const [friends, setFriends] = useState<string[]>([]);

  useEffect(() => {
    if (address && contracts) {
      loadChats();
      loadFriends();
      const interval = setInterval(() => {
        loadChats();
        if (selectedChat) {
          loadMessages(selectedChat.id);
        }
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [address, contracts, selectedChat]);

  const loadFriends = async () => {
    if (!contracts?.friendSystem || !address) return;
    try {
      const friendsList = await contracts.friendSystem.getFriends(address);
      setFriends(friendsList);
    } catch (error) {
      console.error('Error loading friends:', error);
    }
  };

  const loadChats = async () => {
    if (!contracts?.chats || !address) return;
    try {
      setLoading(true);
      const chatsList = await contracts.chats.getMyChats();
      const chatsWithDetails: Chat[] = [];
      
      for (const chatId of chatsList) {
        try {
          const chat = await contracts.chats.chats(chatId);
          chatsWithDetails.push({
            id: chatId,
            user1: chat.user1,
            user2: chat.user2,
            isGroup: chat.isGroup,
            members: chat.members || [],
          });
        } catch (error) {
          console.error('Error loading chat details:', error);
        }
      }
      
      setChats(chatsWithDetails);
    } catch (error) {
      console.error('Error loading chats:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (chatId: bigint) => {
    if (!contracts?.chats) return;
    try {
      const msgs = await contracts.chats.getMessages(chatId);
      setMessages(msgs.map((msg: any) => ({
        sender: msg.sender,
        content: msg.content,
        timestamp: msg.timestamp,
      })));
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const handleSelectChat = (chat: Chat) => {
    setSelectedChat(chat);
    loadMessages(chat.id);
  };

  const sendMessage = async () => {
    if (!selectedChat || !newMessage.trim() || !contracts?.chats) return;
    
    setSending(true);
    try {
      const tx = await contracts.chats.sendMessage(selectedChat.id, newMessage);
      await tx.wait();
      setNewMessage('');
      loadMessages(selectedChat.id);
    } catch (error: any) {
      console.error('Error sending message:', error);
      alert(error?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const createChat = async () => {
    if (!newChatAddress.trim() || !contracts?.chats) return;
    
    setSending(true);
    try {
      const tx = await contracts.chats.createChat(newChatAddress);
      await tx.wait();
      setShowCreateChat(false);
      setNewChatAddress('');
      loadChats();
    } catch (error: any) {
      console.error('Error creating chat:', error);
      alert(error?.message || 'Failed to create chat');
    } finally {
      setSending(false);
    }
  };

  const createGroupChat = async () => {
    const validMembers = groupMembers.filter(m => m.trim() !== '' && ethers.isAddress(m.trim()));
    if (validMembers.length === 0 || !contracts?.chats) return;
    
    setSending(true);
    try {
      const tx = await contracts.chats.createGroupChat(validMembers);
      await tx.wait();
      setShowCreateGroup(false);
      setGroupMembers(['']);
      loadChats();
    } catch (error: any) {
      console.error('Error creating group chat:', error);
      alert(error?.message || 'Failed to create group chat');
    } finally {
      setSending(false);
    }
  };

  const endChat = async (chatId: bigint) => {
    if (!contracts?.chats) return;
    if (!confirm('Are you sure you want to end this chat session?')) return;
    
    try {
      const tx = await contracts.chats.endChatSession(chatId);
      await tx.wait();
      if (selectedChat?.id === chatId) {
        setSelectedChat(null);
      }
      loadChats();
    } catch (error: any) {
      console.error('Error ending chat:', error);
      alert(error?.message || 'Failed to end chat');
    }
  };

  const exitGroup = async (chatId: bigint) => {
    if (!contracts?.chats) return;
    if (!confirm('Are you sure you want to exit this group?')) return;
    
    try {
      const tx = await contracts.chats.exitGroup(chatId);
      await tx.wait();
      if (selectedChat?.id === chatId) {
        setSelectedChat(null);
      }
      loadChats();
    } catch (error: any) {
      console.error('Error exiting group:', error);
      alert(error?.message || 'Failed to exit group');
    }
  };

  const addMemberToGroup = async (memberAddress: string) => {
    if (!selectedChat || !contracts?.chats || !selectedChat.isGroup) return;
    
    try {
      const tx = await contracts.chats.addMember(selectedChat.id, memberAddress);
      await tx.wait();
      loadChats();
      loadMessages(selectedChat.id);
    } catch (error: any) {
      console.error('Error adding member:', error);
      alert(error?.message || 'Failed to add member');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader size="lg" />
      </div>
    );
  }

  if (chats.length === 0 && friends.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="text-center max-w-md">
          <div className="text-6xl mb-4">💬</div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
            No Chats Yet
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            You have no friends yet. Add friends to start chatting!
          </p>
        </Card>
      </div>
    );
  }

  if (chats.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="text-center max-w-md">
          <div className="text-6xl mb-4">💬</div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
            No Chats Yet
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Create a chat to start messaging!
          </p>
          <div className="flex gap-4 justify-center">
            <Button onClick={() => setShowCreateChat(true)}>1:1 Chat</Button>
            <Button onClick={() => setShowCreateGroup(true)} variant="secondary">Group Chat</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3rem)] gap-4">
      {/* Chat List */}
      <div className="w-80 bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden flex flex-col">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Chats</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCreateChat(true)}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Create 1:1 Chat"
            >
              ➕
            </button>
            <button
              onClick={() => setShowCreateGroup(true)}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Create Group Chat"
            >
              👥
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-hide">
          {chats.map((chat) => {
            const otherMember = chat.isGroup 
              ? `Group (${chat.members?.length || 0} members)`
              : (chat.user1.toLowerCase() === address?.toLowerCase() ? chat.user2 : chat.user1);
            return (
              <motion.div
                key={chat.id.toString()}
                whileHover={{ backgroundColor: 'rgba(59, 130, 246, 0.1)' }}
                onClick={() => handleSelectChat(chat)}
                className={`p-4 border-b border-gray-200 dark:border-gray-700 cursor-pointer ${
                  selectedChat?.id === chat.id ? 'bg-primary-50 dark:bg-primary-900/20' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
                      {otherMember || 'Unknown'}
                    </p>
                    {chat.lastMessage && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                        {chat.lastMessage}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {chat.isGroup && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          exitGroup(chat.id);
                        }}
                        className="text-red-500 hover:text-red-700 text-sm"
                        title="Exit Group"
                      >
                        🚪
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        endChat(chat.id);
                      }}
                      className="text-red-500 hover:text-red-700 text-sm"
                      title="End Chat"
                    >
                      ❌
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Chat Window */}
      <div className="flex-1 bg-white dark:bg-gray-800 rounded-xl shadow-md flex flex-col overflow-hidden">
        {selectedChat ? (
          <>
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-gray-100">
                  {selectedChat.isGroup
                    ? `Group (${selectedChat.members?.length || 0} members)`
                    : selectedChat.user1.toLowerCase() === address?.toLowerCase()
                    ? selectedChat.user2 || 'Unknown'
                    : selectedChat.user1}
                </h3>
                {selectedChat.isGroup && (
                  <div className="flex gap-2 mt-2">
                    <Input
                      placeholder="Add member address"
                      className="text-sm"
                      onKeyPress={(e: any) => {
                        if (e.key === 'Enter' && e.target.value) {
                          addMemberToGroup(e.target.value);
                          e.target.value = '';
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
              <AnimatePresence>
                {messages.map((msg, idx) => {
                  const isMe = msg.sender.toLowerCase() === address?.toLowerCase();
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                          isMe
                            ? 'bg-primary-600 text-white'
                            : 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100'
                        }`}
                      >
                        <p className="text-sm">{msg.content}</p>
                        <p className={`text-xs mt-1 ${isMe ? 'text-primary-100' : 'text-gray-500'}`}>
                          {formatTime(msg.timestamp)}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex gap-2">
              <Input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e: any) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Type a message..."
                className="flex-1"
              />
              <Button onClick={sendMessage} disabled={!newMessage.trim()} loading={sending}>
                Send
              </Button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="text-6xl mb-4">💬</div>
              <p className="text-gray-500 dark:text-gray-400">Select a chat to start messaging</p>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <Modal
        isOpen={showCreateChat}
        onClose={() => setShowCreateChat(false)}
        title="Create 1:1 Chat"
      >
        <div className="space-y-4">
          <Input
            label="Friend Address"
            value={newChatAddress}
            onChange={(e) => setNewChatAddress(e.target.value)}
            placeholder="0x..."
          />
          <Button onClick={createChat} loading={sending} className="w-full" disabled={!newChatAddress.trim()}>
            Create Chat
          </Button>
        </div>
      </Modal>

      <Modal
        isOpen={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        title="Create Group Chat"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Member Addresses
            </label>
            {groupMembers.map((member, idx) => (
              <div key={idx} className="flex gap-2 mb-2">
                <Input
                  value={member}
                  onChange={(e) => {
                    const newMembers = [...groupMembers];
                    newMembers[idx] = e.target.value;
                    setGroupMembers(newMembers);
                  }}
                  placeholder="0x..."
                />
                {idx > 0 && (
                  <button
                    onClick={() => {
                      setGroupMembers(groupMembers.filter((_, i) => i !== idx));
                    }}
                    className="px-3 text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setGroupMembers([...groupMembers, ''])}
              className="mt-2"
            >
              + Add Member
            </Button>
          </div>
          <Button onClick={createGroupChat} loading={sending} className="w-full">
            Create Group Chat
          </Button>
        </div>
      </Modal>
    </div>
  );
}

