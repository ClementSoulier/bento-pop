'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { WORK_NAME_MAX, type WorkItem } from '@/lib/quiz-works';
import { Notice, type NoticeContent } from '../../Notice';
import { WorkForm } from '../WorkForm';

/** Une œuvre neuve, avec la fiche d'où l'on vient s'il y en a une. */
export function NewWork({ first }: { first: WorkItem | null }) {
  const router = useRouter();
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  return (
    <>
      <Notice notice={notice} className="rounded-xl" />
      <WorkForm
        work={{
          id: null,
          revision: null,
          name: first?.title.slice(0, WORK_NAME_MAX).trim() ?? '',
          items: first ? [first] : [],
          cover: null,
        }}
        steps={[]}
        notify={setNotice}
        onSaved={({ id }) => router.push(`/quiz/oeuvres/${id}`)}
      />
    </>
  );
}
