"use client";

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ListFilter, Check } from 'lucide-react';
import styles from './MobileSort.module.css';

const sortOptions = [
  { label: 'Newest', value: 'newest' },
  { label: 'Oldest', value: 'oldest' },
  { label: 'Longest', value: 'longest' },
  { label: 'Shortest', value: 'shortest' },
];

const MobileSort = () => {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentSort = searchParams.get('sortBy') || 'newest';

  const handleSort = (val: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('sortBy', val);
    next.set('page', '1');
    router.push(`/?${next.toString()}`);
    setIsOpen(false);
  };

  return (
    <div className={styles.container}>
      <button 
        className={styles.trigger} 
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Sort content"
      >
        <ListFilter size={18} />
        <span>Sort</span>
      </button>

      {isOpen && (
        <>
          <div className={styles.overlay} onClick={() => setIsOpen(false)} />
          <div className={styles.menu}>
            <div className={styles.header}>
              <h3>Sort By</h3>
            </div>
            {sortOptions.map((opt) => (
              <button 
                key={opt.value} 
                className={`${styles.item} ${currentSort === opt.value ? styles.active : ''}`}
                onClick={() => handleSort(opt.value)}
              >
                <span>{opt.label}</span>
                {currentSort === opt.value && <Check size={16} />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default MobileSort;
