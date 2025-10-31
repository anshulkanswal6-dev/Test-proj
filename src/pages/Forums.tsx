import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useEthers } from '../hooks/useEthers';
import { useContracts } from '../hooks/useContracts';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { Loader } from '../components/Loader';
import { formatDate, truncateAddress } from '../utils/formatters';

interface Forum {
  id: bigint;
  creator: string;
  name: string;
  description: string;
  likes: bigint;
  createdAt: bigint;
}

interface ForumPost {
  id: bigint;
  author: string;
  content: string;
  timestamp: bigint;
}

export function Forums() {
  const { address } = useEthers();
  const contracts = useContracts();
  const navigate = useNavigate();
  const [forums, setForums] = useState<Forum[]>([]);
  const [myForums, setMyForums] = useState<Forum[]>([]);
  const [selectedForum, setSelectedForum] = useState<Forum | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'my'>('all');
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });

  useEffect(() => {
    if (contracts) {
      loadForums();
      const interval = setInterval(loadForums, 10000);
      return () => clearInterval(interval);
    }
  }, [contracts]);

  const loadForums = async () => {
    if (!contracts?.forums) return;
    try {
      setLoading(true);
      const allForums = await contracts.forums.getAllForums();
      const forumsData: Forum[] = [];
      
      for (const forumId of allForums) {
        try {
          const forum = await contracts.forums.forums(forumId);
          forumsData.push({
            id: forumId,
            creator: forum.creator,
            name: forum.name,
            description: forum.description,
            likes: forum.likes || BigInt(0),
            createdAt: forum.createdAt || BigInt(0),
          });
        } catch (error) {
          console.error('Error loading forum:', error);
        }
      }
      
      setForums(forumsData);
      
      if (address) {
        const myForumsList = await contracts.forums.getMyForums();
        const myForumsData: Forum[] = [];
        for (const forumId of myForumsList) {
          try {
            const forum = await contracts.forums.forums(forumId);
            myForumsData.push({
              id: forumId,
              creator: forum.creator,
              name: forum.name,
              description: forum.description,
              likes: forum.likes || BigInt(0),
              createdAt: forum.createdAt || BigInt(0),
            });
          } catch (error) {
            console.error('Error loading my forum:', error);
          }
        }
        setMyForums(myForumsData);
      }
    } catch (error) {
      console.error('Error loading forums:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPosts = async (forumId: bigint) => {
    if (!contracts?.forums) return;
    try {
      const postsList = await contracts.forums.getMessages(forumId);
      setPosts(postsList.map((post: any) => ({
        id: post.id,
        author: post.author,
        content: post.content,
        timestamp: post.timestamp,
      })));
    } catch (error) {
      console.error('Error loading posts:', error);
    }
  };

  const createForum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contracts?.forums) return;
    
    try {
      const tx = await contracts.forums.createForum(formData.name, formData.description);
      await tx.wait();
      setShowCreateModal(false);
      setFormData({ name: '', description: '' });
      loadForums();
    } catch (error: any) {
      console.error('Error creating forum:', error);
      alert(error?.message || 'Failed to create forum');
    }
  };

  const deleteForum = async (forumId: bigint) => {
    if (!contracts?.forums) return;
    if (!confirm('Are you sure you want to delete this forum?')) return;
    
    try {
      const tx = await contracts.forums.deleteForum(forumId);
      await tx.wait();
      if (selectedForum?.id === forumId) {
        setSelectedForum(null);
      }
      loadForums();
    } catch (error: any) {
      console.error('Error deleting forum:', error);
      alert(error?.message || 'Failed to delete forum');
    }
  };

  const postMessage = async () => {
    if (!selectedForum || !newPostContent.trim() || !contracts?.forums) return;
    
    try {
      const tx = await contracts.forums.postMessage(selectedForum.id, newPostContent);
      await tx.wait();
      setNewPostContent('');
      loadPosts(selectedForum.id);
    } catch (error: any) {
      console.error('Error posting message:', error);
      alert(error?.message || 'Failed to post message');
    }
  };

  const likeForum = async (forumId: bigint) => {
    if (!contracts?.forums) return;
    
    try {
      const tx = await contracts.forums.likeForum(forumId);
      await tx.wait();
      loadForums();
      if (selectedForum?.id === forumId) {
        loadPosts(forumId);
      }
    } catch (error: any) {
      console.error('Error liking forum:', error);
      alert(error?.message || 'Failed to like forum');
    }
  };

  const handleSelectForum = (forum: Forum) => {
    setSelectedForum(forum);
    loadPosts(forum.id);
  };

  if (loading && forums.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader size="lg" />
      </div>
    );
  }

  if (selectedForum) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setSelectedForum(null)}>
            ← Back
          </Button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {selectedForum.name}
          </h1>
          <div className="w-20"></div>
        </div>

        <Card>
          <div className="mb-6">
            <p className="text-gray-600 dark:text-gray-400 mb-4">{selectedForum.description}</p>
            <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
              <span>By: {truncateAddress(selectedForum.creator)}</span>
              <span>•</span>
              <span>{formatDate(selectedForum.createdAt)}</span>
              <span>•</span>
              <button
                onClick={() => likeForum(selectedForum.id)}
                className="flex items-center gap-1 hover:text-primary-600 transition-colors"
              >
                ❤️ {selectedForum.likes.toString()}
              </button>
            </div>
          </div>

          <div className="space-y-4 mb-6">
            {posts.map((post) => (
              <motion.div
                key={post.id.toString()}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="border-l-4 border-primary-500 pl-4 py-2"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    {truncateAddress(post.author)}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {formatDate(post.timestamp)}
                  </span>
                </div>
                <p className="text-gray-700 dark:text-gray-300">{post.content}</p>
              </motion.div>
            ))}
          </div>

          <div className="flex gap-2">
            <Input
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              onKeyPress={(e: any) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  postMessage();
                }
              }}
              placeholder="Post a message..."
              className="flex-1"
            />
            <Button onClick={postMessage} disabled={!newPostContent.trim()}>
              Post
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Forums</h1>
        <Button onClick={() => setShowCreateModal(true)}>+ Create Forum</Button>
      </div>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'all'
              ? 'border-b-2 border-primary-600 text-primary-600'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          All Forums
        </button>
        <button
          onClick={() => setActiveTab('my')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'my'
              ? 'border-b-2 border-primary-600 text-primary-600'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          My Forums
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(activeTab === 'all' ? forums : myForums).map((forum) => (
          <Card
            key={forum.id.toString()}
            hover
            onClick={() => handleSelectForum(forum)}
            className="cursor-pointer"
          >
            <div className="flex items-start justify-between mb-2">
              <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex-1">
                {forum.name}
              </h3>
              {activeTab === 'my' && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteForum(forum.id);
                  }}
                  className="text-red-500 hover:text-red-700 ml-2"
                  title="Delete Forum"
                >
                  🗑️
                </button>
              )}
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-4 line-clamp-2">
              {forum.description}
            </p>
            <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
              <span>{truncateAddress(forum.creator)}</span>
              <div className="flex items-center gap-4">
                <span>{formatDate(forum.createdAt)}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    likeForum(forum.id);
                  }}
                  className="flex items-center gap-1 hover:text-primary-600 transition-colors"
                >
                  ❤️ {forum.likes.toString()}
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {(activeTab === 'all' ? forums : myForums).length === 0 && (
        <Card className="text-center py-12">
          <div className="text-6xl mb-4">📝</div>
          <p className="text-gray-500 dark:text-gray-400">
            {activeTab === 'all' ? 'No forums yet. Be the first to create one!' : 'You haven\'t created any forums yet.'}
          </p>
        </Card>
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Forum"
      >
        <form onSubmit={createForum} className="space-y-4">
          <Input
            label="Forum Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            placeholder="Enter forum name"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              placeholder="Enter forum description"
              className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
              rows={4}
            />
          </div>
          <Button type="submit" className="w-full" disabled={!formData.name || !formData.description}>
            Create Forum
          </Button>
        </form>
      </Modal>
    </div>
  );
}

