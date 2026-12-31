'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchStatusImage } from '../services/health_post';

// 認証付きで食事画像を表示する（従来の loading="lazy" 同様、画面に近づいてから取得する）
export function HealthImage({ logId, alt, className }: { logId: number; alt: string; className?: string }) {
  const placeholderRef = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    const observer = new IntersectionObserver(async (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      try {
        const blob = await fetchStatusImage(logId);
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch (err) {
        console.error('食事画像の取得エラー:', err);
        if (active) setFailed(true);
      }
    }, { rootMargin: '200px' });

    if (placeholderRef.current) observer.observe(placeholderRef.current);
    return () => {
      active = false;
      observer.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [logId]);

  if (url) return <img src={url} alt={alt} className={className} />;
  return (
    <div ref={placeholderRef} className="w-full h-full flex items-center justify-center text-[10px] text-[#9ca3af]">
      {failed ? '画像を表示できません' : '読込中...'}
    </div>
  );
}

export function HealthImageLink({ logId, className }: { logId: number; className?: string }) {
  const openImage = async () => {
    // 取得後に開くとポップアップブロックされるため、クリック直後に空タブを開いておく
    const tab = window.open('', '_blank');
    if (!tab) return;
    try {
      const objectUrl = URL.createObjectURL(await fetchStatusImage(logId));
      tab.location.href = objectUrl;
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      console.error('食事画像の取得エラー:', err);
      tab.close();
      alert('画像を表示できませんでした。');
    }
  };

  return (
    <button type="button" onClick={openImage} className={className}>
      画像を表示
    </button>
  );
}
