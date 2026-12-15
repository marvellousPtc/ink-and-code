'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { paymentStatus } from '@/lib/offers';
import { ArrowLeft, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { ProfileSection } from './components/ProfileSection';
import { OssConfigSection } from './components/OssConfigSection';
import { ApiTokenSection } from './components/ApiTokenSection';

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  username: string | null;
  bio: string | null;
  headline: string | null;
}

interface SiteConfig {
  siteName: string | null;
  siteTagline: string | null;
  primaryColor: string | null;
  githubUrl: string | null;
  twitterUrl: string | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
  // OSS
  ossRegion: string | null;
  ossBucket: string | null;
  ossAccessKeyId: string | null;
  ossAccessKeySecret: string | null;
  ossDir: string | null;
  ossDomain: string | null;
}

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Data State
  const [tab, setTab] = useState('account');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>({
    siteName: '',
    siteTagline: '',
    primaryColor: '',
    githubUrl: '',
    twitterUrl: '',
    linkedinUrl: '',
    websiteUrl: '',
    ossRegion: '',
    ossBucket: '',
    ossAccessKeyId: '',
    ossAccessKeySecret: '',
    ossDir: '',
    ossDomain: '',
  });

  // OSS Test State
  const [testingOss, setTestingOss] = useState(false);
  const [ossTestResult, setOssTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [profileRes, siteRes] = await Promise.all([
        fetch('/api/user/profile'),
        fetch('/api/user/site-config'),
      ]);

      const profileData = await profileRes.json();
      const siteData = await siteRes.json();

      if (profileData.data) {
        setProfile(profileData.data);
      }

      if (siteData.data) {
        setSiteConfig(siteData.data);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      showMessage('error', '加载数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'authenticated') {
      loadData();
    }
  }, [status, loadData]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  // Update Profile
  const handleUpdateProfile = async (data: Partial<UserProfile>) => {
    try {
      const res = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();

      if (result.code >= 400) {
        throw new Error(result.message);
      }

      setProfile((prev) => (prev ? { ...prev, ...data } : null));
      // Optional: showMessage('success', '已保存'); // AutoSaveField shows its own indicator
    } catch (error) {
      const message = error instanceof Error ? error.message : '保存失败';
      showMessage('error', message);
      throw error;
    }
  };

  // Update Site Config
  const handleUpdateSiteConfig = async (data: Partial<SiteConfig>) => {
    try {
      const res = await fetch('/api/user/site-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();

      if (result.code >= 400) {
        throw new Error(result.message);
      }

      setSiteConfig((prev) => ({ ...prev, ...data }));
    } catch (error) {
      const message = error instanceof Error ? error.message : '保存失败';
      showMessage('error', message);
      throw error;
    }
  };

  // Check Username Availability
  const checkUsernameAvailability = async (username: string) => {
    const res = await fetch(`/api/user/check-username?username=${encodeURIComponent(username)}`);
    const data = await res.json();
    return {
      available: data.data?.available ?? false,
      reason: data.data?.reason ?? '检测失败',
    };
  };

  // Test OSS Connection
  const testOssConnection = async () => {
    if (
      !siteConfig.ossRegion ||
      !siteConfig.ossBucket ||
      !siteConfig.ossAccessKeyId ||
      !siteConfig.ossAccessKeySecret
    ) {
      setOssTestResult({ success: false, message: '请先填写完整的 OSS 配置' });
      return;
    }

    setTestingOss(true);
    setOssTestResult(null);

    try {
      // Ensure backend has latest config (AutoSave should have handled it, but just in case)
      // Actually we rely on what's in DB for the test endpoint mostly, but for "test connection" usually we want to test current inputs.
      // The current implementation of /api/upload/image (GET) uses DB config.
      // So we must ensure it's saved. AutoSave saves on blur.
      // If user just typed and clicked test, onBlur fires.
      // But we can force save here if we want? No, handleUpdateSiteConfig updates DB.
      // We assume it's up to date.

      const res = await fetch('/api/upload/image');
      const data = await res.json();

      setOssTestResult({
        success: data.data?.connected || false,
        message: data.message,
      });
    } catch {
      setOssTestResult({ success: false, message: '测试失败，请检查网络' });
    } finally {
      setTestingOss(false);
    }
  };

  if (status === 'loading' || (status === 'authenticated' && loading)) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">请先登录</h1>
          <Link href="/login?callbackUrl=/admin/settings" className="text-primary hover:underline">
            前往登录
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="desk">
      <div className="max-w-5xl mx-auto">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              aria-label="返回写作"
              className="w-10 h-10 rounded-full border border-card-border bg-card/50 flex items-center justify-center text-muted hover:text-foreground hover:bg-card hover:scale-105 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1>账号设置</h1>
            </div>
          </div>

          <div className="flex gap-4 text-sm">
            <Link className="hover:underline" href="/privacy#books">隐私说明</Link>
            <Link className="hover:underline" href="/checkout?records=1#order">体验记录</Link>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)] items-start">
          <div className="flex md:flex-col gap-1 overflow-x-auto md:sticky md:top-24">
            {[
              ['account', '个人资料'],
              ['services', '服务连接'],
              ['plan', '服务方案'],
            ].map(([key, name]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                aria-pressed={tab === key}
                className={`whitespace-nowrap text-left py-3 px-3 sm:px-4 text-sm rounded-xl ${tab === key ? 'bg-[var(--tint)] text-foreground font-semibold' : 'text-muted hover:bg-secondary'}`}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="min-w-0">
            <div hidden={tab !== 'account'}>
              {profile ? (
                <ProfileSection
                  profile={profile}
                  onUpdate={handleUpdateProfile}
                  checkUsernameAvailability={checkUsernameAvailability}
                />
              ) : (
                <p role="alert">账号资料暂时无法加载</p>
              )}
            </div>
            <div hidden={tab !== 'services'} className="space-y-6">
              <OssConfigSection
                config={siteConfig}
                onUpdate={handleUpdateSiteConfig}
                onTestConnection={testOssConnection}
                testResult={ossTestResult}
                isTesting={testingOss}
              />
              <ApiTokenSection />
            </div>
            <div hidden={tab !== 'plan'} className="inkPanel p-7">
              <h2 className="font-semibold text-2xl mb-4">个人版 · 免费</h2>
              <p className="text-muted mb-6">{paymentStatus}。引用追踪可免费体验，不会自动扣费。</p>
              <Link href="/pricing" className="inkButton">
                版本与价格
              </Link>
              <Link className="lineButton ml-3" href="/support">联系支持</Link>
            </div>
          </div>
        </div>

        {/* Global Toast Message */}
        {message && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-5 fade-in duration-300">
            <div
              className={`flex items-center gap-2 px-5 py-3 rounded-full text-sm font-medium shadow-lg ${
                message.type === 'success'
                  ? 'bg-green-500 text-white shadow-green-500/20'
                  : 'bg-red-500 text-white shadow-red-500/20'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              {message.text}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
