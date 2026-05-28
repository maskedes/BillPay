"use client";

import { useState } from 'react';
import styles from './Tags.module.css';
import Link from 'next/link';

interface TagsProps {
  tags: string[];
}

export default function Tags({ tags }: TagsProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!tags || tags.length === 0) return null;

  return (
    <div 
      className={`${styles.container} ${isExpanded ? styles.expanded : ''}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsExpanded(!isExpanded);
      }}
    >
      {tags.map((tag) => (
        <Link key={tag} href={`/?q=${encodeURIComponent(tag)}`} className={styles.tag}>
          #{tag}
        </Link>
      ))}
    </div>
  );
}
