"use client";

import Link from 'next/link';
import styles from './TagCloud.module.css';

const POPULAR_TAGS = [
  'Amateur', 'Asian', 'Blowjob', 'Milf', 'POV', 'Creampie', 'Threesome', 
  'Anal', 'Teen', 'Ebony', 'Latina', 'Japanese', 'Hardcore', 'Interracial',
  'Busty', 'Mature', 'Big Ass', 'Big Tits', 'Orgy', 'Bondage', 'Public',
  'Squirt', 'Squirting', 'BDSM', 'Cuckold', 'Gangbang', 'Massage', 'Office',
  'Uniform', 'Doctor', 'Nurse', 'Student', 'Teacher', 'Verified'
];

export default function TagCloud() {
  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Popular Tags</h3>
      <div className={styles.cloud}>
        {POPULAR_TAGS.map((tag) => (
          <Link key={tag} href={`/?q=${encodeURIComponent(tag)}`} className={styles.tag}>
            {tag}
          </Link>
        ))}
      </div>
    </div>
  );
}
