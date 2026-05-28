"use client";

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import styles from '@/app/Home.module.css';

interface CategoryBarProps {
  categories: string[];
  currentCategory?: string;
}

export default function CategoryBar({ categories, currentCategory }: CategoryBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  const buildUrl = (updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    
    Object.entries(updates).forEach(([k, v]) => {
      if (v === undefined) {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    });

    const queryString = params.toString();
    return queryString ? `/?${queryString}` : '/';
  };

  const handleCategoryClick = (cat: string | undefined, e: React.MouseEvent) => {
    // If not expanded, toggle expansion
    if (!isExpanded) {
      e.preventDefault();
      setIsExpanded(true);
      return;
    }

    // If expanded, let the navigation happen
    // e.stopPropagation not needed here if we let the Link work, 
    // but we'll use router.push for more control in this mixed state
    e.preventDefault();
    router.push(buildUrl({ category: cat, page: '1' }));
  };

  return (
    <div 
      className={`${styles.categoriesBar} ${isExpanded ? styles.expanded : ''}`}
      onClick={() => !isExpanded && setIsExpanded(true)}
    >
      <button 
        onClick={(e) => handleCategoryClick(undefined, e)}
        className={`${styles.categoryPill} ${!currentCategory ? styles.categoryActive : ''}`}
        style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
      >
        All
      </button>
      {categories.map(cat => (
        <button 
          key={cat}
          onClick={(e) => handleCategoryClick(cat, e)}
          className={`${styles.categoryPill} ${currentCategory === cat ? styles.categoryActive : ''}`}
          style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}
