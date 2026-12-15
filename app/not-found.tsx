import Link from 'next/link';
import styles from './components/site/site.module.css';
export default function NotFound() {
  return <div className={`${styles.surface} ${styles.center}`}><div><span className={styles.errorCode}>404</span><h1>这一页，暂未找到。</h1><p>页面可能已移动，或链接不再有效。</p><Link href="/" className={styles.button}>返回首页</Link></div></div>;
}
