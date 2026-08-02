'use client';

import React from 'react';
import styles from './AdContainer.module.css';

interface AdContainerProps {
  id: string;
  label?: string;
  className?: string;
}

export default function AdContainer({ id, label = "Advertisement", className = "" }: AdContainerProps) {
  return (
    <div className={`${styles.adWrapper} ${className}`}>
      {label && <span className={styles.adLabel}>{label}</span>}
      {/* Ad script will inject content into this div based on its ID */}
      <div id={id} className={styles.adContent} />
    </div>
  );
}
