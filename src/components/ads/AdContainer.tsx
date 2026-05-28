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
      <div id={id} className={styles.adContent}>
        {/* Ad script will inject content here based on this ID */}
      </div>
    </div>
  );
}
