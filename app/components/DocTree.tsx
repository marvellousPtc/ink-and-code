/*
 * :file description:
 * :name: /ink-and-code/app/components/DocTree.tsx
 * :author: PTC
 * :copyright: (c) 2026, Tungee
 * :date created: 2026-01-30 15:28:33
 * :last editor: PTC
 * :date last edited: 2026-02-02 14:30:00
 */
'use client';

import { useState, useRef, useEffect, createContext, useContext, useMemo, useCallback } from 'react';
import {
  useCategoryList,
  useArticleList,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  useReorderArticles,
  buildCategoryTree,
  type CategoryTreeNode,
  type ArticleListItem,
} from '@/lib/hooks';
import {
  ChevronRight,
  Folder,
  FolderOpen,
  FileText,
  Trash2,
  FolderPlus,
  FilePlus,
  Search,
  Pencil,
  X,
  Files,
  Loader2,
  GripVertical,
  BookPlus,
} from 'lucide-react';
import { useConfirm } from '@/app/components/ConfirmDialog';
import DocumentActions from './DocumentActions';
import s from './documents.module.css';

// Context for tree state
interface TreeContextValue {
  selectedId: string | null;
  selectedType: 'category' | 'article' | null;
  editingId: string | null;
  editValue: string;
  expandedIds: Set<string>;
  articlesByCategory: Record<string, ArticleListItem[]>;
  draggedArticle: ArticleListItem | null;
  dropTargetInfo: { categoryId: string | null; insertIndex: number } | null;
  onSelect: (id: string, type: 'category' | 'article') => void;
  onStartEdit: (id: string, name: string) => void;
  onEndEdit: (save: boolean) => void;
  onEditChange: (value: string) => void;
  onToggleExpand: (id: string) => void;
  onDeleteCategory: (id: string) => void;
  onDeleteArticle: (id: string) => void;
  onMakeBook: (kind: 'folder' | 'post', id: string) => void;
  creating: boolean;
  searching: boolean;
  onAddCategory: (parentId: string | null) => void;
  onAddArticle: (categoryId: string | null) => void;
  onDragStart: (article: ArticleListItem) => void;
  onDragEnd: () => void;
  onDragOverCategory: (categoryId: string | null) => void;
  onDragOverArticle: (categoryId: string | null, insertIndex: number) => void;
  onDrop: () => void;
}

const TreeContext = createContext<TreeContextValue | null>(null);

// 文章节点（可拖拽）
interface ArticleNodeProps {
  article: ArticleListItem;
  depth: number;
  index: number;
  categoryId: string | null;
}

function ArticleNode({ article, depth, index, categoryId }: ArticleNodeProps) {
  const ctx = useContext(TreeContext)!;
  const isSelected = ctx.selectedId === article.id && ctx.selectedType === 'article';
  const isDragging = ctx.draggedArticle?.id === article.id;
  const paddingLeft = 8 + Math.min(depth, 4) * 15;

  // 检查是否是插入位置
  const isInsertBefore =
    ctx.dropTargetInfo &&
    ctx.dropTargetInfo.categoryId === categoryId &&
    ctx.dropTargetInfo.insertIndex === index &&
    ctx.draggedArticle?.id !== article.id;

  const handleDragStart = (e: React.DragEvent) => {
    // 设置拖拽数据
    e.dataTransfer.setData('text/plain', article.id);
    e.dataTransfer.effectAllowed = 'move';

    // 立即设置拖拽状态
    ctx.onDragStart(article);
  };

  const handleDragEnd = () => {
    ctx.onDragEnd();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';

    // 计算鼠标在元素的上半部分还是下半部分
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const insertIndex = e.clientY < midY ? index : index + 1;

    ctx.onDragOverArticle(categoryId, insertIndex);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.onDrop();
  };

  return (
    <div
      className={s.row}
      data-active={isSelected}
      data-dragging={isDragging}
      data-insert={!!isInsertBefore}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={{ paddingLeft }}
    >
      <button
        type="button"
        className={s.entry}
        draggable={!ctx.searching}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={() => ctx.onSelect(article.id, 'article')}
        title={article.title}
        aria-current={isSelected ? 'page' : undefined}
      >
        <GripVertical size={14} className={s.grip} />
        <FileText size={16} />
        <span>{article.title || '无标题'}</span>
        {!article.published && <small>草稿</small>}
      </button>
      <DocumentActions label={article.title + ' 的更多操作'}>
        <button onClick={() => ctx.onMakeBook('post', article.id)}>
          <BookPlus size={15} />
          预览成书
        </button>
        <button data-danger="" onClick={() => ctx.onDeleteArticle(article.id)}>
          <Trash2 size={15} />
          删除文档
        </button>
      </DocumentActions>
    </div>
  );
}

// 文章列表尾部放置区域
interface ArticleListTailProps {
  categoryId: string | null;
  articlesLength: number;
  depth: number;
}

function ArticleListTail({ categoryId, articlesLength, depth }: ArticleListTailProps) {
  const ctx = useContext(TreeContext)!;
  const paddingLeft = 16 + depth * 16;

  const isInsertHere =
    ctx.dropTargetInfo &&
    ctx.dropTargetInfo.categoryId === categoryId &&
    ctx.dropTargetInfo.insertIndex === articlesLength &&
    ctx.draggedArticle;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    ctx.onDragOverArticle(categoryId, articlesLength);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.onDrop();
  };

  if (!ctx.draggedArticle) return null;

  return (
    <div onDragOver={handleDragOver} onDrop={handleDrop} style={{ paddingLeft }} className="h-4 mx-1 -mt-1">
      {isInsertHere && <div className="h-0.5 mx-2 bg-primary rounded-full animate-pulse" />}
    </div>
  );
}

// 分类节点（可放置）
interface CategoryNodeProps {
  node: CategoryTreeNode;
}

function CategoryNode({ node }: CategoryNodeProps) {
  const ctx = useContext(TreeContext)!;
  const inputRef = useRef<HTMLInputElement>(null);
  const isEditing = ctx.editingId === node.id;
  const isSelected = ctx.selectedId === node.id && ctx.selectedType === 'category';
  const isExpanded = ctx.expandedIds.has(node.id);
  const isDropTarget = ctx.dropTargetInfo?.categoryId === node.id && ctx.dropTargetInfo?.insertIndex === -1;
  const articles = ctx.articlesByCategory[node.id] || [];
  const hasChildren = node.children.length > 0 || articles.length > 0;
  const paddingLeft = 8 + Math.min(node.depth, 4) * 15;

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if (e.key === 'Enter') ctx.onEndEdit(true);
    else if (e.key === 'Escape') {
      e.stopPropagation();
      ctx.onEndEdit(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    ctx.onDragOverCategory(node.id);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.onDrop();
  };

  return (
    <div>
      <div
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={s.row}
        data-active={isSelected}
        data-target={isDropTarget}
        style={{ paddingLeft }}
      >
        {isEditing ? (
          <>
            <FolderOpen size={16} className={s.folder} />
            <input
              ref={inputRef}
              aria-label="文件夹名称"
              className={s.rename}
              value={ctx.editValue}
              onChange={(e) => ctx.onEditChange(e.target.value)}
              onBlur={() => ctx.onEndEdit(true)}
              onKeyDown={handleKeyDown}
            />
          </>
        ) : (
          <>
            <button
              type="button"
              className={s.entry}
              aria-expanded={hasChildren ? isExpanded : undefined}
              aria-label={node.name}
              aria-current={isSelected ? 'true' : undefined}
              title={node.name}
              onClick={() => {
                if (hasChildren) ctx.onToggleExpand(node.id);
                ctx.onSelect(node.id, 'category');
              }}
              onDoubleClick={() => ctx.onStartEdit(node.id, node.name)}
            >
              <ChevronRight
                size={14}
                className={s.chevron}
                style={{ visibility: hasChildren ? 'visible' : 'hidden' }}
              />
              {node.icon ? (
                <i>{node.icon}</i>
              ) : isExpanded && hasChildren ? (
                <FolderOpen size={17} className={s.folder} />
              ) : (
                <Folder size={17} className={s.folder} />
              )}
              <span>{node.name}</span>
              {articles.length > 0 && <small className={s.count}>{articles.length}</small>}
            </button>
            <DocumentActions label={node.name + ' 的更多操作'}>
              <button disabled={ctx.creating} onClick={() => ctx.onAddArticle(node.id)}>
                <FilePlus size={15} />
                新建文档
              </button>
              <button onClick={() => ctx.onAddCategory(node.id)}>
                <FolderPlus size={15} />
                新建子文件夹
              </button>
              <button onClick={() => ctx.onStartEdit(node.id, node.name)}>
                <Pencil size={15} />
                重命名
              </button>
              <button onClick={() => ctx.onMakeBook('folder', node.id)}>
                <BookPlus size={15} />
                制作成书
              </button>
              <button data-danger="" onClick={() => ctx.onDeleteCategory(node.id)}>
                <Trash2 size={15} />
                删除文件夹
              </button>
            </DocumentActions>
          </>
        )}
      </div>
      {isExpanded && (
        <div>
          {node.children.map((child) => (
            <CategoryNode key={child.id} node={child} />
          ))}
          {articles.map((article, index) => (
            <ArticleNode
              key={article.id}
              article={article}
              depth={node.depth + 1}
              index={index}
              categoryId={node.id}
            />
          ))}
          <ArticleListTail categoryId={node.id} articlesLength={articles.length} depth={node.depth + 1} />
        </div>
      )}
    </div>
  );
}

interface DocTreeProps {
  selectedId: string | null;
  selectedType: 'category' | 'article' | null;
  onSelect: (id: string | null, type: 'category' | 'article' | null) => void;
  onAddArticle: (categoryId: string | null) => void;
  onDeleteArticle: (id: string) => void;
  onMakeBook: (kind: 'folder' | 'post', id: string) => void;
  creating: boolean;
  onRemoveSelection: () => void;
}

export default function DocTree({
  selectedId,
  selectedType,
  onSelect,
  onAddArticle,
  onDeleteArticle,
  onMakeBook,
  creating,
  onRemoveSelection,
}: DocTreeProps) {
  const confirm = useConfirm();
  const { data: categories, error: folderError, mutate: refreshCategories } = useCategoryList();
  const {
    data: articlesData,
    error: listError,
    mutate: refreshArticles,
  } = useArticleList({ limit: 1000, showAll: true });
  const { trigger: createCategory, isMutating: addingFolder } = useCreateCategory();
  const { trigger: updateCategory } = useUpdateCategory();
  const { trigger: deleteCategory } = useDeleteCategory();

  const { trigger: reorderArticles } = useReorderArticles();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState('');
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function find(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest('input,textarea,select,dialog'))
      )
        return;
      if (!search.current?.getClientRects().length || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      search.current.focus();
      search.current.select();
    }
    document.addEventListener('keydown', find);
    return () => document.removeEventListener('keydown', find);
  }, []);
  const [draggedArticle, setDraggedArticle] = useState<ArticleListItem | null>(null);
  const [dropTargetInfo, setDropTargetInfo] = useState<{
    categoryId: string | null;
    insertIndex: number;
  } | null>(null);

  const tree = useMemo(() => (categories ? buildCategoryTree(categories) : []), [categories]);
  const articles = useMemo(() => articlesData?.list || [], [articlesData?.list]);

  // 按分类分组文章（按 sortOrder 排序）
  const articlesByCategory = useMemo(() => {
    const map: Record<string, ArticleListItem[]> = { uncategorized: [] };
    const sortedArticles = [...articles].sort((a, b) => a.sortOrder - b.sortOrder);
    sortedArticles.forEach((article) => {
      const catId = article.categoryId || 'uncategorized';
      if (!map[catId]) map[catId] = [];
      map[catId].push(article);
    });
    return map;
  }, [articles]);

  // 搜索过滤
  const filteredArticles = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.trim().toLowerCase();
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt?.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [articles, searchQuery]);

  // Reveal the whole path when opening a nested document, including from search.
  const parentId = selectedType === 'article' ? articles.find((a) => a.id === selectedId)?.categoryId : null;
  useEffect(() => {
    if (!parentId || !categories) return;
    const parents = new Map(categories.map((c) => [c.id, c.parentId]));
    const path = new Set<string>();
    let id: string | null = parentId;
    while (id && !path.has(id)) {
      path.add(id);
      id = parents.get(id) ?? null;
    }
    queueMicrotask(() => setExpandedIds((prev) => new Set([...prev, ...path])));
  }, [parentId, selectedId, categories]);

  const handleToggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleStartEdit = (id: string, name: string) => {
    setEditingId(id);
    setEditValue(name);
  };

  const handleEndEdit = async (save: boolean) => {
    const name = editValue.trim();
    setEditingId(null);
    if (!save || !editingId || !name || categories?.find((c) => c.id === editingId)?.name === name) return;
    setMessage('');
    try {
      await updateCategory({ id: editingId, name });
      await refreshCategories();
    } catch {
      setMessage('重命名失败，请重试');
    }
  };

  const handleAddCategory = async (parentId: string | null) => {
    if (addingFolder) return;
    setMessage('');
    try {
      const result = await createCategory({ name: '新建文件夹', parentId });
      if (!result) return;
      await refreshCategories();
      setSearchQuery('');
      if (parentId) setExpandedIds((prev) => new Set([...prev, parentId]));
      handleStartEdit(result.id, result.name);
    } catch {
      setMessage('创建文件夹失败，请重试');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const confirmed = await confirm({
      title: '删除文件夹',
      description: '确定要删除这个文件夹吗？其中的所有子文件夹和文章都将被永久删除，此操作无法撤销。',
      confirmText: '删除',
      cancelText: '取消',
      variant: 'destructive',
    });
    if (!confirmed) return;
    try {
      setMessage('');
      await deleteCategory({ id });
      const folders = await refreshCategories();
      const selectedFolder = selectedType === 'category' ? selectedId : parentId;
      if (selectedFolder && folders && !folders.some((c) => c.id === selectedFolder)) onRemoveSelection();
      await refreshArticles();
    } catch {
      setMessage('删除文件夹失败，请重试');
    }
  };

  const handleCreateArticle = (categoryId: string | null) => {
    setSearchQuery('');
    onAddArticle(categoryId);
    if (categoryId) setExpandedIds((prev) => new Set([...prev, categoryId]));
  };

  // 拖拽处理
  const handleDragStart = useCallback((article: ArticleListItem) => {
    setDraggedArticle(article);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedArticle(null);
    setDropTargetInfo(null);
  }, []);

  const handleDragOverCategory = useCallback((categoryId: string | null) => {
    setDropTargetInfo({ categoryId, insertIndex: -1 });
  }, []);

  const handleDragOverArticle = useCallback((categoryId: string | null, insertIndex: number) => {
    setDropTargetInfo({ categoryId, insertIndex });
  }, []);

  const handleDrop = useCallback(() => {
    if (!draggedArticle || !dropTargetInfo) {
      handleDragEnd();
      return;
    }

    const targetCategoryId = dropTargetInfo.categoryId === 'uncategorized' ? null : dropTargetInfo.categoryId;
    const sourceCategoryKey = draggedArticle.categoryId || 'uncategorized';
    const targetCategoryKey = dropTargetInfo.categoryId || 'uncategorized';
    const targetArticles = articlesByCategory[targetCategoryKey] || [];

    // 如果是移动到分类（insertIndex === -1），放到末尾
    let insertIndex = dropTargetInfo.insertIndex === -1 ? targetArticles.length : dropTargetInfo.insertIndex;

    // 如果是同分类内移动，需要调整 index
    const isSameCategory = sourceCategoryKey === targetCategoryKey;
    const currentIndex = targetArticles.findIndex((a) => a.id === draggedArticle.id);

    if (isSameCategory && currentIndex !== -1) {
      // 如果向后移动，需要减 1（因为删除当前项后，后面的索引会前移）
      if (insertIndex > currentIndex) {
        insertIndex--;
      }
      // 只有当最终位置和当前位置完全相同时才跳过
      if (insertIndex === currentIndex) {
        handleDragEnd();
        return;
      }
    }

    // 构建新的排序列表
    const newTargetArticles = targetArticles.filter((a) => a.id !== draggedArticle.id);
    const updatedDraggedArticle = { ...draggedArticle, categoryId: targetCategoryId, sortOrder: insertIndex };
    newTargetArticles.splice(insertIndex, 0, updatedDraggedArticle);

    // 生成重排序数据
    const reorderItems = newTargetArticles.map((article, idx) => ({
      id: article.id,
      sortOrder: idx,
      categoryId: targetCategoryId,
    }));

    // 乐观更新：先更新本地状态
    const optimisticData = {
      list: articles.map((article) => {
        if (article.id === draggedArticle.id) {
          // 被拖动的文章：更新 categoryId 和 sortOrder
          const category = categories?.find((folder) => folder.id === targetCategoryId) ?? null;
          return { ...article, category, categoryId: targetCategoryId, sortOrder: insertIndex };
        }
        // 目标分类中的其他文章：更新 sortOrder
        const reorderItem = reorderItems.find((item) => item.id === article.id);
        if (reorderItem) {
          return { ...article, sortOrder: reorderItem.sortOrder, categoryId: reorderItem.categoryId };
        }
        return article;
      }),
      pagination: articlesData?.pagination ?? { page: 1, limit: 1000, total: articles.length, totalPages: 1 },
    };

    // 立即更新本地数据（不重新请求）
    refreshArticles(optimisticData, { revalidate: false });

    // 展开目标分类
    if (targetCategoryId) {
      setExpandedIds((prev) => new Set([...prev, targetCategoryId]));
    }

    // 清除拖拽状态
    handleDragEnd();

    // 异步发送 API 请求，不阻塞 UI
    reorderArticles({ items: reorderItems }).catch(() => {
      setMessage('移动文档失败，请重试');
      // 如果失败，重新获取数据以恢复正确状态
      refreshArticles();
    });
  }, [
    draggedArticle,
    dropTargetInfo,
    articlesByCategory,
    articles,
    articlesData,
    categories,
    refreshArticles,
    reorderArticles,
    handleDragEnd,
  ]);

  const contextValue: TreeContextValue = {
    selectedId,
    selectedType,
    editingId,
    editValue,
    expandedIds,
    articlesByCategory,
    draggedArticle,
    dropTargetInfo,
    onSelect: (id, type) => onSelect(id, type),
    onStartEdit: handleStartEdit,
    onEndEdit: handleEndEdit,
    onEditChange: setEditValue,
    onToggleExpand: handleToggleExpand,
    onDeleteCategory: handleDeleteCategory,
    onDeleteArticle,
    onMakeBook,
    creating,
    searching: !!filteredArticles,
    onAddCategory: handleAddCategory,
    onAddArticle: handleCreateArticle,
    onDragStart: handleDragStart,
    onDragEnd: handleDragEnd,
    onDragOverCategory: handleDragOverCategory,
    onDragOverArticle: handleDragOverArticle,
    onDrop: handleDrop,
  };

  const loose = articlesByCategory.uncategorized;
  const selectedFolder =
    selectedType === 'category' ? categories?.find((item) => item.id === selectedId) : null;
  const parents = new Set(categories?.map((item) => item.parentId));
  const expandable =
    categories?.filter((folder) => articlesByCategory[folder.id]?.length || parents.has(folder.id)) ?? [];
  const expanded = expandable.some((c) => expandedIds.has(c.id));

  return (
    <TreeContext.Provider value={contextValue}>
      <div className={s.tree}>
        <div className={s.controls}>
          <div className={s.search}>
            <Search size={16} />
            <input
              ref={search}
              aria-label="搜索文档或标签"
              aria-keyshortcuts="/"
              placeholder="搜索文档或标签"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
                if (e.key === 'Escape' && searchQuery) {
                  e.stopPropagation();
                  setSearchQuery('');
                }
                if (e.key === 'Enter' && filteredArticles?.length)
                  onSelect(filteredArticles[0].id, 'article');
              }}
            />
            {searchQuery ? (
              <button
                aria-label="清除搜索"
                onClick={() => {
                  setSearchQuery('');
                  search.current?.focus();
                }}
              >
                <X size={15} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
          <div className={s.create}>
            <button
              disabled={creating}
              title={selectedFolder ? '在「' + selectedFolder.name + '」中新建文档' : '新建文档'}
              onClick={() => handleCreateArticle(selectedFolder?.id ?? null)}
            >
              {creating ? <Loader2 size={15} className="animate-spin" /> : <FilePlus size={15} />}
              新建文档
            </button>
            <button disabled={addingFolder} onClick={() => handleAddCategory(null)}>
              {addingFolder ? <Loader2 size={15} className="animate-spin" /> : <FolderPlus size={15} />}
              新建文件夹
            </button>
          </div>
        </div>
        {message && (
          <div className={s.error} role="alert">
            {message}
            <button aria-label="关闭提示" onClick={() => setMessage('')}>
              <X size={14} />
            </button>
          </div>
        )}
        <div className={s.scroll}>
          {folderError || listError ? (
            <div className={s.empty} role="alert">
              加载文档失败
              <button
                onClick={() => {
                  void refreshCategories();
                  void refreshArticles();
                }}
              >
                重试
              </button>
            </div>
          ) : !categories || !articlesData ? (
            <div className={s.empty}>
              <Loader2 className="animate-spin" size={18} aria-label="加载文档中" />
            </div>
          ) : filteredArticles ? (
            <>
              <div className={s.section} role="status">
                搜索结果 · {filteredArticles.length}
              </div>
              {!filteredArticles.length && (
                <div className={s.empty}>
                  没有匹配的文档
                  <button onClick={() => setSearchQuery('')}>返回文档列表</button>
                </div>
              )}
              {filteredArticles.map((article, index) => (
                <ArticleNode
                  key={article.id}
                  article={article}
                  depth={0}
                  index={index}
                  categoryId={article.categoryId}
                />
              ))}
            </>
          ) : (
            <>
              {tree.length > 0 && (
                <>
                  <div className={s.section}>
                    文件夹
                    {expandable.length > 0 && (
                      <button
                        onClick={() => setExpandedIds(new Set(expanded ? [] : expandable.map((c) => c.id)))}
                      >
                        {expanded ? '全部收起' : '全部展开'}
                      </button>
                    )}
                  </div>
                  {tree.map((node) => (
                    <CategoryNode key={node.id} node={node} />
                  ))}
                </>
              )}
              {(loose.length > 0 || draggedArticle) && (
                <>
                  <div className={s.section}>
                    未分类文档<span>{loose.length}</span>
                  </div>
                  {loose.map((article, index) => (
                    <ArticleNode
                      key={article.id}
                      article={article}
                      depth={0}
                      index={index}
                      categoryId="uncategorized"
                    />
                  ))}
                  <ArticleListTail categoryId="uncategorized" articlesLength={loose.length} depth={0} />
                </>
              )}
              {!tree.length && !articles.length && (
                <div className={s.empty}>
                  <Files size={23} strokeWidth={1.5} />
                  暂无文档或文件夹
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </TreeContext.Provider>
  );
}
