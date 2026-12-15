'use client';

import { useEffect } from 'react';
import styles from './components/site/site.module.css';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // 记录错误到控制台（生产环境可以发送到错误追踪服务）
    console.error('Application error:', error);
  }, [error]);

  return <div className={`${styles.surface} ${styles.center}`}><div><h1>页面暂时无法加载</h1><p>请重新尝试，或稍后回来。</p><button onClick={reset} className={styles.button}>重新加载</button></div></div>;
}
