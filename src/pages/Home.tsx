import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useEthers } from '../hooks/useEthers';
import { useContracts } from '../hooks/useContracts';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Loader } from '../components/Loader';

export function Home() {
  const { address, connect, signer } = useEthers();
  const contracts = useContracts();
  const navigate = useNavigate();
  const [isRegistered, setIsRegistered] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [showForm, setShowForm] = useState(false);
  
  const [formData, setFormData] = useState({
    username: '',
    bio: '',
    pfp: '',
  });

  useEffect(() => {
    checkRegistration();
  }, [address, contracts]);

  const checkRegistration = async () => {
    if (!address || !contracts?.userRegistry) {
      setIsRegistered(null);
      return;
    }

    setIsChecking(true);
    try {
      const registered = await contracts.userRegistry.isRegistered(address);
      setIsRegistered(registered);
      if (registered) {
        navigate('/chats');
      } else {
        setShowForm(true);
      }
    } catch (error) {
      console.error('Error checking registration:', error);
    } finally {
      setIsChecking(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contracts?.userRegistry || !signer) return;

    setIsRegistering(true);
    try {
      const tx = await contracts.userRegistry.registerUser(
        formData.username,
        formData.bio,
        formData.pfp || ''
      );
      await tx.wait();
      setIsRegistered(true);
      navigate('/chats');
    } catch (error: any) {
      console.error('Registration error:', error);
      alert(error?.message || 'Registration failed');
    } finally {
      setIsRegistering(false);
    }
  };

  if (!address) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-2xl mx-auto p-8"
        >
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="text-8xl mb-6"
          >
            🌐
          </motion.div>
          <h1 className="text-5xl font-bold text-gray-900 dark:text-gray-100 mb-4 bg-gradient-to-r from-primary-600 to-purple-600 bg-clip-text text-transparent">
            Welcome to MonSphere
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
            A decentralized social platform built on Monad. Connect your wallet to get started!
          </p>
          <Button size="lg" onClick={connect}>
            Connect Wallet
          </Button>
        </motion.div>
      </div>
    );
  }

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader size="lg" />
      </div>
    );
  }

  if (showForm && !isRegistered) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          <Card>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">
              Create Your Profile
            </h2>
            <form onSubmit={handleRegister} className="space-y-4">
              <Input
                label="Username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                required
                placeholder="Enter your username"
              />
              <Input
                label="Bio"
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                required
                placeholder="Tell us about yourself"
              />
              <Input
                label="Profile Image URL (Optional)"
                value={formData.pfp}
                onChange={(e) => setFormData({ ...formData, pfp: e.target.value })}
                placeholder="https://example.com/image.jpg"
              />
              <Button
                type="submit"
                className="w-full"
                loading={isRegistering}
                disabled={!formData.username || !formData.bio}
              >
                Register
              </Button>
            </form>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader size="lg" />
    </div>
  );
}

