import React from 'react';
import '@/styles/highlight.css';

// To sang cac tu khop voi tu khoa tim kiem, dung chung cho cac trang
export const highlightText = (text: string, keywords: string[] | string): React.ReactNode => {
  const list = (Array.isArray(keywords) ? keywords : [keywords])
    .filter(Boolean)
    // Cum dai dung truoc de duoc to tron ven
    .sort((a, b) => b.length - a.length)
    // Ky tu dac biet (?, (, . ...) duoc hieu la chu thuong
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!text || !list.length) return text;

  // split voi nhom bat: phan tu o vi tri le la phan khop
  return text
    .split(new RegExp(`(${list.join('|')})`, 'gi'))
    .map((part, i) => (i % 2 ? <mark key={i} className="hl-mark">{part}</mark> : part));
};
