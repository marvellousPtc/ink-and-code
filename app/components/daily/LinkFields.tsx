import { validLink } from '@/lib/journal';

export function linkEntry(url: string, title: string) {
  if (!validLink(url.trim())) throw Error('请填写完整的 http 或 https 网址');
  return { kind: 'link' as const, body: title.trim() || url.trim(), url: url.trim() };
}

export function LinkFields({
  url,
  title,
  pending,
  edit,
}: {
  url: string;
  title: string;
  pending: boolean;
  edit: (fields: { title?: string; url?: string }) => void;
}) {
  return (
    <>
      <input
        className="inkField"
        required
        type="url"
        value={url}
        disabled={pending}
        onChange={(e) => edit({ url: e.target.value })}
        maxLength={2048}
        aria-label="网址"
        placeholder="https://…　仅保存网址和标题"
      />
      <input
        className="inkField"
        value={title}
        disabled={pending}
        maxLength={120}
        aria-label="标题"
        onChange={(e) => edit({ title: e.target.value })}
        placeholder="为链接起个名字（可选）"
      />
    </>
  );
}
