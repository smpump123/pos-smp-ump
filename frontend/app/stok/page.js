'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function StokRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/menu');
  }, [router]);

  return (
    <div className="loading-state">
      <div className="spinner"></div>
      <p>Mengarahkan ke menu Stok...</p>
    </div>
  );
}
