import React from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, Sparkles } from 'lucide-react';

interface EmptyKnowledgeStateProps {
  title?: string;
  description?: string;
}

export const EmptyKnowledgeState: React.FC<EmptyKnowledgeStateProps> = ({
  title = '知識庫目前為空',
  description = '本系統不預載假資料或未經驗證的公式。請前往「AI 資料匯入中心」複製標準化提示詞，讓外部 AI 根據您的課綱與筆記產生 JSON 後匯入。',
}) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
        <UploadCloud className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/import"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          <Sparkles className="h-4 w-4" />
          前往 AI 資料匯入中心
        </Link>
      </div>
    </div>
  );
};
