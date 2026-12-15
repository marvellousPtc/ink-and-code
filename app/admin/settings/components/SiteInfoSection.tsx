'use client';

import { Globe } from 'lucide-react';
import { AutoSaveField } from './AutoSaveField';

interface SiteInfoData {
  siteName: string | null;
  siteTagline: string | null;
}

interface SiteInfoSectionProps {
  info: SiteInfoData;
  onUpdate: (data: Partial<SiteInfoData>) => Promise<void>;
}

export function SiteInfoSection({ info, onUpdate }: SiteInfoSectionProps) {
  return (
    <div className="inkPanel overflow-hidden">
        <div className="px-6 py-5 border-b border-card-border bg-card flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">个人主页</h2>
        </div>
        
        <div className="p-4 space-y-4">
            <AutoSaveField
                label="主页名称"
                value={info.siteName}
                onSave={async (val) => await onUpdate({ siteName: val })}
                placeholder="我的创作空间"
            />
            
            <AutoSaveField
                label="主页介绍"
                value={info.siteTagline}
                onSave={async (val) => await onUpdate({ siteTagline: val })}
                placeholder="介绍你的创作与关注领域"
            />
        </div>
    </div>
  );
}
