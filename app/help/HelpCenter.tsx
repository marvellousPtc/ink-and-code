'use client';

import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { paymentStatus } from '@/lib/offers';
import hub from './guide.module.css';
import styles from '../components/site/site.module.css';

const questions = [
  [
    '阅读与导入',
    '今日阅读怎样安排？',
    '选择 3、10 或 30 分钟，优先接着读，再从待阅文章中挑选较早收藏的内容。每次最多安排三篇，内容不足时会提前结束。初始按每分钟约 260 字估算，之后依据本机翻页用时调整。翻页时保存进度，滚动后用关闭按钮退出会尽量定位到当前句。',
  ],
  [
    '账号与数据',
    '怎么找回访客记录？',
    '未登录时，收藏、粘贴的文章和笔记只存在当前浏览器。可以从书架重读，或在「随手记」里翻开「我的书」搜索。登录不会自动上传访客内容，在「随手记」下方选择「备份本机资料」可下载包含正文和进度的 JSON 文件。「恢复备份」只添加缺失内容，保留本机已有资料。',
  ],
  [
    '阅读与导入',
    '收藏链接和粘贴长文有什么区别？',
    '收藏链接只保留网址与标题。想按时间阅读，请粘贴有权保存的正文，或者登录后从书架导入文件。',
  ],
  [
    '笔记与月刊',
    '怎么回应过去的自己？',
    '在「随手记」里翻开「我的书」，按日期或关键词找出想法，在「后来呢？」下写回答。过往记录也会在今日阅读旁轮换出现。',
  ],
  [
    '笔记与月刊',
    '月刊会公开吗？',
    '月刊默认私密。每月按北京时间自动整理阅读和文稿标题、划线、随手记与回答。可逐页取消收录，再导出 Markdown 或使用浏览器打印为 PDF。选择仅在本次导出中生效。',
  ],

  [
    '引用追踪',
    '专业版现在会收费吗？',
    `${paymentStatus}。登录后可直接使用引用追踪，不用下单或绑定支付方式。保存体验记录是可选的。`,
  ],
  [
    '博客写作',
    '摘录会保存在哪里？',
    '摘录写作工具的内容暂存于当前标签页。登录并确认后，引用的完整原文进入个人阅读空间，摘录和想法进入我的笔记，带出处的私密草稿进入博客工作台。',
  ],
  [
    '阅读与导入',
    '第一次来，从哪里开始？',
    '在首页选择「开始阅读」，点一句原文并保存划线，点「翻到背面」查看刚写下的笔记。也可先写随手记。书封支持拖动和方向键翻面。',
  ],
  [
    '博客写作',
    '一条笔记怎么写成文章？',
    '点开一条笔记，选「从这条笔记写作」。草稿会带上你的想法、原文和出处链接。再次从同一条笔记进入，会打开已有草稿。想对照几本书时，在「我的笔记」勾选多条，再点「整理观点」。',
  ],
  [
    '阅读与导入',
    '怎样导入资料并在另一台设备上接着读？',
    '在私人书架点「导入我的书」，登录后选择文件。用同一账号在手机、平板或电脑浏览器打开阅读空间，选择「继续阅读」或打开同一本书。进度、划线和批注需要联网保存，切换设备后请重新打开书籍获取最新记录。',
  ],
  [
    '笔记与月刊',
    '观点回放怎么玩？',
    '在「我的笔记」选择「观点回放」，先读原文并选择立场，再查看出处、批注和之前的判断。点击「保存判断」会新增一条记录，随后可以生成带出处的写作草稿。打开单条笔记，能看到这句话的历次判断。互动预览里的选择不会保存。',
  ],
  [
    '阅读与导入',
    '支持哪些阅读格式？',
    'PDF 按页阅读，暂不支持加密 PDF、图片文字识别和 PDF 引用追踪。文字版 EPUB 支持宽屏双页、窄屏单页，可点按左右页边或用方向键翻页，进度自动保存。UTF-8 编码的 TXT、Markdown 与 HTML 按提取的正文阅读。',
  ],
  [
    '阅读与导入',
    '以前导入的 EPUB 怎么恢复翻页？',
    '标为「EPUB · 纯文本」的旧书只保存了正文。请在私人书架重新导入原 EPUB，打开「EPUB · 翻页版」。旧书及其进度、笔记会保留在原处，不会自动转到新书。',
  ],
  [
    '笔记与月刊',
    '如何保存划线和笔记？',
    '登录后，在支持文本选择的阅读界面选中文字，添加高亮或笔记。已保存的内容可以在“我的笔记”中查看、筛选和编辑。',
  ],
  [
    '阅读与导入',
    '如何导入个人资料？',
    '登录后在私人书架点「导入我的书」，选文件或粘贴正文，阅读存储说明并确认有权上传。每个账号最多导入 100 份，每份限 8 MB，提取的正文限 50 万字。服务器保存 PDF 原件、EPUB 章节与支持的样式和插图，其他格式只保存正文。请自行备份原文件。',
  ],
  [
    '引用追踪',
    '如何追踪资料换版？',
    '为资料划线后，在「引用追踪」选择资料并建立原版。导入新版正文，查看原文、上下文变化和通过笔记链接关联的稿件。手工复制且未附笔记链接的文字不会被识别。采用新版只更新下次比对依据，笔记、原书和文章保留原样。',
  ],
  [
    '引用追踪',
    '可以追踪 PDF 或扫描件吗？',
    '目前不支持直接比对 PDF、图片或扫描件。可先提取文字，按个人资料导入。',
  ],
  [
    '账号与数据',
    '其他人可以看我的书吗？',
    '私人书架只向上传账号开放。本站不提供公共书库、图书售卖或分享链接。删除书籍会清除相关进度和划线。独立草稿和引用追踪版本需分别管理。',
  ],
  [
    '博客写作',
    '如何把笔记整理成观点？',
    '在“我的笔记”勾选划线，点击“整理观点”，选取不同书中的划线，分为支持、反例与待验证，写下自己的判断后保存为带出处的草稿。未提交的内容会尝试在当前浏览器标签页暂存，关闭标签页后不会保留。',
  ],
  [
    '博客写作',
    '怎么把博客做成一本书？',
    '在「写博客」点「制作成书」选文件夹，或在单篇文章里点「预览成书」。按文档树顺序自动分章，包含子文件夹，跳过图片和空文。每本最多 200 篇、1.5 万段、50 万字，每个账号最多 100 本文集。可直接导出 EPUB 或 PDF。',
  ],
  [
    '博客写作',
    '改了博客，书架上的文集会跟着变吗？',
    '勾选「跟随原稿更新」，下次打开书时就会同步已保存的增删、修改和顺序。原稿全部移除、无法读取或超出限制时，保留上次版本。取消勾选后可保存固定版。已下载的文件不会随原稿变化。',
  ],
  [
    '博客写作',
    '怎么用读书笔记写博客？',
    '登录后点「写博客」，新建文档，再点「引用」选取书架里的划线和笔记。博客草稿仅自己可见，支持导出 Markdown，不会公开发布。',
  ],
  [
    '笔记与月刊',
    '随手记没写完，返回还能继续吗？',
    '随手记、链接和长文分别暂存在当前标签页。返回后会自动恢复，切换输入方式可查看其他草稿。关闭标签页、清理网站数据或明确放弃后可能无法找回，请及时保存。',
  ],
  [
    '博客写作',
    '草稿提示其他位置已更新，怎么处理？',
    '先点「查看最新版本」进行对照。需要保留当前内容时选择「另存为草稿」，会创建一个独立副本。确定只要最新版本时再放弃本地修改。',
  ],
] as const;

const categories = ['全部', ...new Set(questions.map(([type]) => type))];

export default function HelpCenter({ children }: { children: ReactNode }) {
  const [input, setInput] = useState('');
  const [category, setCategory] = useState('全部');
  const query = input.trim().toLowerCase();
  const field = useRef<HTMLInputElement>(null);
  const matches = questions.filter(
    ([type, q, a]) =>
      (category === '全部' || type === category) && [q, a].join(' ').toLowerCase().includes(query),
  );
  function reset() {
    setInput('');
    setCategory('全部');
    field.current?.focus();
  }
  return (
    <div className={styles.surface + ' ' + hub.center}>
      <div className={styles.wrap}>
        <div className={hub.top}>
          <h1>帮助中心</h1>
          <div className={hub.search}>
            <Search size={18} />
            <input
              type="search"
              aria-label="搜索帮助"
              ref={field}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setCategory('全部');
              }}
              placeholder="搜索问题，例如导入、月刊、草稿"
            />
            {input && (
              <button aria-label="清空搜索" onClick={reset}>
                <X size={17} />
              </button>
            )}
          </div>
        </div>
        <div hidden={!!query}>{children}</div>
        <section className={hub.faq} aria-label="常见问题">
          <div className={hub.row}>
            <h2>{query ? '搜索结果' : '常见问题'}</h2>
            <div role="group" aria-label="问题分类">
              {categories.map((item) => (
                <button key={item} aria-pressed={item === category} onClick={() => setCategory(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
          <p role="status" className={matches.length ? 'sr-only' : hub.none}>
            {matches.length ? (
              '找到 ' + matches.length + ' 个问题'
            ) : (
              <>
                没有匹配的问题。<button onClick={reset}>查看全部问题</button>
              </>
            )}
          </p>
          {matches.map(([, q, a]) => (
            <details key={q} className={styles.question}>
              <summary>
                {q}
                <ChevronDown size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
        <nav className={hub.links} aria-label="相关服务">
          <Link href="/clips">摘录写作</Link>
          <Link href="/privacy#books">阅读隐私</Link>
          <Link href="/pricing">版本与价格</Link>
          <Link href="/refund">退款与售后</Link>
          <Link href="/support">联系支持</Link>
        </nav>
      </div>
    </div>
  );
}
