export const bindings = {
  navy: { name: '月下', ink: '#142942', foil: '#f2daa1', sky: '#345777' },
  russet: { name: '暮色', ink: '#743920', foil: '#ffe0af', sky: '#b46132' },
  jade: { name: '松间', ink: '#15413c', foil: '#ebdaa0', sky: '#377468' },
  plum: { name: '紫藤', ink: '#443049', foil: '#f4dbc1', sky: '#82536b' },
} as const;

export type Binding = keyof typeof bindings;
export type Source = { kind: 'folder' | 'post' | 'book'; id: string };
export type Choice = Source & { name: string };
export type Chapter = { id: string; title: string; body: string };
export type Front = { title: string; author: string; description: string; binding: Binding };
export type Collection = Front & {
  source: Source;
  chapters: Chapter[];
  sync: boolean;
  bookId?: string;
  unavailable?: boolean;
};
export type Contents = { id: string; title: string; offset: number; length: number }[];

export function tableOfContents(chapters: Chapter[]): Contents {
  let offset = 0;
  return chapters.map(({ id, title, body }) => {
    const length = title.length + 1 + body.length;
    const row = { id, title, offset, length };
    offset += length + 2;
    return row;
  });
}
export function chapterText(chapter: Chapter) {
  return chapter.title + '\n' + chapter.body;
}
export function collectionText(chapters: Chapter[]) {
  return chapters.map(chapterText).join('\n\n');
}

export const sample: Collection = {
  title: '在夜车上读书',
  author: 'Ink&Code',
  description: '三个在路上写下的夜晚。',
  binding: 'navy',
  source: { kind: 'folder', id: 'example' },
  sync: false,
  chapters: [
    {
      id: 'station',
      title: '出发前的书店',
      body: '离发车还有四十分钟，我拐进了车站旁边的小书店。\n店主从抽屉里拿出一张过期的车票，夹进我刚买的书。\n“用这个做书签吧。车已经开走了，书还可以慢慢读。”',
    },
    {
      id: 'window',
      title: '一扇会移动的窗',
      body: '车开到海边时，灯一盏接一盏地亮了。窗玻璃上映出两行铅字，刚好叠在远处的渔船上。\n我第一次觉得，书上那些空白的地方，大概是留给窗外的。',
    },
    {
      id: 'dawn',
      title: '天亮以前',
      body: '到站的时候，那张旧车票还停在第十七页。\n我在车票背面写了几行字。等候行李的人散了，站台上只剩清晨的风。\n这趟车上，我读了十七页，写了自己的第一页。',
    },
  ],
};
