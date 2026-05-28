"use client";

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import styles from '@/app/Home.module.css';

interface HomeHeaderProps {
  currentCategory?: string;
  sortBy?: string;
  type?: string;
  searchParams: any;
}

export default function HomeHeader({ 
  currentCategory, 
  sortBy, 
  type,
  searchParams 
}: HomeHeaderProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const router = useRouter();
  const params = useSearchParams();

  const buildUrl = (updates: Record<string, string | undefined>) => {
    const newParams = new URLSearchParams(params.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v === undefined) newParams.delete(k);
      else newParams.set(k, v);
    });
    const qs = newParams.toString();
    return qs ? `/?${qs}` : '/';
  };

  const handleFilterClick = (updates: Record<string, string | undefined>, e: React.MouseEvent) => {
    e.preventDefault();
    if (!isExpanded) {
      setIsExpanded(true);
      return;
    }
    router.push(buildUrl(updates));
  };

  const sortOptions = [
    { label: 'Newest', value: 'newest' },
    { label: 'Oldest', value: 'oldest' },
    { label: 'Longest', value: 'longest' },
    { label: 'Shortest', value: 'shortest' },
  ];

  return (
    <div className={styles.sectionHeader}>
      <h1 className={styles.homeTitle}>
        {currentCategory ? `${currentCategory} Selection` : 'Trending'}
      </h1>

      <div 
        className={`${styles.categoriesBar} ${isExpanded ? styles.expanded : ''}`}
        onClick={() => !isExpanded && setIsExpanded(true)}
      >
        <div className={styles.filterGroup}>
          <button 
            className={`${styles.categoryPill} ${!isExpanded ? styles.categoryActive : ''}`}
            onClick={(e) => {
              if (isExpanded) {
                // If already expanded, "Explore" button resets everything
                e.stopPropagation();
                router.push(buildUrl({ type: undefined, category: undefined, sortBy: undefined, page: '1' }));
                setIsExpanded(false);
              }
            }}
          >
            Explore
          </button>
          
          <div className={styles.sortToggle}>
            <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>Sort:</span>
            <span className={styles.currentSortLabel}>
              {sortOptions.find(o => o.value === sortBy)?.label || 'Newest'}
            </span>
          </div>
        </div>

        {isExpanded && (
          <>
            <div className={styles.separatorLine} />
            <div className={styles.filterGroup}>
              {sortOptions.map(opt => (
                <button 
                  key={opt.value}
                  onClick={(e) => handleFilterClick({ sortBy: opt.value, page: '1' }, e)}
                  className={`${styles.categoryPill} ${sortBy === opt.value ? styles.categoryActive : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
