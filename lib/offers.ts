// Preview only. Prices are CNY in fen. No payment or entitlement is created here.
export const product = 'Ink&Code 引用追踪专业版';
export const paymentStatus = '支付暂未开放';
export const offers = [
  { id: 'month', days: 30, fen: 2900 },
  { id: 'year', days: 365, fen: 28800 },
] as const;
export const chooseOffer = (id: unknown) => offers.find((o) => o.id === id) ?? offers[0];
export const price = (fen: number) => '¥' + (fen / 100).toFixed(2).replace(/\.00$/, '');
export const freeFeatures = [
  '今日阅读、私人书架和链接收藏',
  '随手记、划线、回看与追加回答',
  '月刊打印与 Markdown 导出',
  '登录后同步进度、保存草稿',
];
export const proFeatures = [
  '包含个人版全部功能',
  '最多 100 份资料，每份限 50 版',
  '定位受影响的划线和关联稿件',
  '逐条复核，按版本导出报告',
];
